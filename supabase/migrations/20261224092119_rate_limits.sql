-- Limits on how often one user may create rooms, act and chat.

-- How often each user did something lately. See private.limit_rate().
CREATE TABLE IF NOT EXISTS private.rate_limits (
    user_id UUID NOT NULL,
    action TEXT NOT NULL,
    window_start TIMESTAMPTZ NOT NULL,
    uses INT NOT NULL,
    PRIMARY KEY (user_id, action)
);

CREATE OR REPLACE FUNCTION public.cleanup_daily_game_logs()
RETURNS integer AS $$
DECLARE
    deleted_count integer;
BEGIN
    -- Delete all game logs older than 24 hours
    WITH deleted_logs AS (
        DELETE FROM public.game_logs
        WHERE created_at < now() - INTERVAL '24 hours'
        RETURNING id
    )
    SELECT count(*) INTO deleted_count FROM deleted_logs;
    
    DELETE FROM private.rate_limits WHERE window_start < now() - INTERVAL '24 hours';

    -- Also trigger stale rooms purge
    PERFORM public.cleanup_stale_rooms();
    
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp;

-- Creates a room with its host player, enforcing the admin password.
CREATE OR REPLACE FUNCTION public.create_room(
    p_name text,
    p_avatar text,
    p_deck jsonb,
    p_settings jsonb,
    p_admin_password text DEFAULT NULL
)
RETURNS jsonb AS $$
DECLARE
    -- 32 characters, so "byte % 32" is unbiased. I, O, 0 and 1 are left out.
    caller_id constant text := auth.uid()::text;
    alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    random_bytes bytea;
    new_code text;
    new_room public.rooms;
    new_player public.players;
BEGIN
    IF caller_id IS NULL THEN
        RAISE EXCEPTION 'You must be signed in to create a room.';
    END IF;

    IF NOT public.verify_admin_password(p_admin_password) THEN
        RAISE EXCEPTION 'Incorrect admin password. Room creation is restricted.';
    END IF;
    PERFORM private.limit_rate('create_room', 10, INTERVAL '10 minutes');

    -- Retry when the generated code is already taken.
    FOR attempt IN 1..10 LOOP
        -- The first 4 bytes of a v4 UUID are cryptographically random.
        random_bytes := uuid_send(gen_random_uuid());
        SELECT string_agg(substr(alphabet, get_byte(random_bytes, i) % 32 + 1, 1), '')
        INTO new_code
        FROM generate_series(0, 3) AS i;

        INSERT INTO public.rooms (code, host_session_id, deck, settings)
        VALUES (new_code, caller_id, p_deck, p_settings)
        ON CONFLICT (code) DO NOTHING
        RETURNING * INTO new_room;

        EXIT WHEN new_room.id IS NOT NULL;
    END LOOP;

    IF new_room.id IS NULL THEN
        RAISE EXCEPTION 'Could not generate a unique room code. Please try again.';
    END IF;

    INSERT INTO public.players (room_id, session_id, name, avatar, is_host, is_ready)
    VALUES (new_room.id, caller_id, p_name, p_avatar, true, true)
    RETURNING * INTO new_player;

    RETURN jsonb_build_object('room', to_jsonb(new_room), 'player', to_jsonb(new_player));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp;

-- Refuses the caller's request when they already made p_max of them within the
-- window. Requests that fail are rolled back, so they do not count.
CREATE OR REPLACE FUNCTION private.limit_rate(p_action text, p_max int, p_window interval)
RETURNS void AS $$
DECLARE
    total int;
BEGIN
    INSERT INTO private.rate_limits AS r (user_id, action, window_start, uses)
    VALUES (auth.uid(), p_action, clock_timestamp(), 1)
    ON CONFLICT (user_id, action) DO UPDATE SET
        uses = CASE WHEN r.window_start > clock_timestamp() - p_window THEN r.uses + 1 ELSE 1 END,
        window_start = CASE WHEN r.window_start > clock_timestamp() - p_window THEN r.window_start ELSE clock_timestamp() END
    RETURNING uses INTO total;

    IF total > p_max THEN
        RAISE EXCEPTION 'You are doing this too often. Wait a moment and try again.';
    END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Locks the room and returns the caller's player row in it. The update takes the
-- lock and is also the Realtime event that tells the room something changed.
CREATE OR REPLACE FUNCTION private.lock_room_as_member(p_room_id uuid)
RETURNS public.players AS $$
DECLARE
    caller public.players;
BEGIN
    UPDATE public.rooms SET updated_at = now() WHERE id = p_room_id;

    SELECT * INTO caller FROM public.players
    WHERE room_id = p_room_id AND session_id = auth.uid()::text
    ORDER BY joined_at
    LIMIT 1;

    IF caller.id IS NULL THEN
        RAISE EXCEPTION 'You are not in this room.';
    END IF;
    PERFORM private.limit_rate('room_action', 60, INTERVAL '10 seconds');
    RETURN caller;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Sends a chat message. The dead always write to the ghost channel, and only
-- players who can hunt tonight may write to the pack.
CREATE OR REPLACE FUNCTION public.send_chat_message(p_room_id uuid, p_message text, p_target_role text DEFAULT NULL)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    room public.rooms;
    clean_message text := left(trim(p_message), 280);
    channel text;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    IF COALESCE(clean_message, '') = '' THEN
        RETURN;
    END IF;

    IF NOT caller.is_alive THEN
        channel := 'Ghost';
    ELSIF p_target_role IS NOT NULL THEN
        IF p_target_role <> 'Werewolf' OR room.status <> 'night'
           OR NOT COALESCE(private.can_hunt(caller), false) THEN
            RAISE EXCEPTION 'You cannot write to this channel.';
        END IF;
        channel := 'Werewolf';
    END IF;
    PERFORM private.limit_rate('chat', 10, INTERVAL '10 seconds');

    INSERT INTO public.game_logs (room_id, round, message, type, sender_id, sender_name, sender_avatar, target_role)
    VALUES (p_room_id, room.round, clean_message, 'chat', caller.id, caller.name, left(caller.avatar, 10), channel);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;
