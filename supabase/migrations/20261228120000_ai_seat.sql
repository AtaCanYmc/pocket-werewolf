-- Marks AI seats in public.players, gates AI joins behind a host switch (off by default)
-- and a per-room limit of 4, and hands silent AI seats to bots during running games.

ALTER TABLE public.players ADD COLUMN IF NOT EXISTS is_ai BOOLEAN NOT NULL DEFAULT FALSE;

DROP FUNCTION IF EXISTS public.create_room(text, text, jsonb, jsonb, text);
DROP FUNCTION IF EXISTS public.join_room(text, text, text, text, boolean);

CREATE OR REPLACE FUNCTION public.create_room(
    p_name text,
    p_avatar text,
    p_deck jsonb,
    p_settings jsonb,
    p_admin_password text DEFAULT NULL,
    p_is_ai boolean DEFAULT false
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
    room_settings jsonb := COALESCE(p_settings, '{}'::jsonb);
BEGIN
    IF caller_id IS NULL THEN
        RAISE EXCEPTION 'You must be signed in to create a room.';
    END IF;

    IF NOT public.verify_admin_password(p_admin_password) THEN
        RAISE EXCEPTION 'Incorrect admin password. Room creation is restricted.';
    END IF;
    PERFORM private.limit_rate('create_room', 10, INTERVAL '10 minutes');

    IF COALESCE(p_is_ai, false) THEN
        room_settings := room_settings || '{"allowAi": true}'::jsonb;
    END IF;

    -- Retry when the generated code is already taken.
    FOR attempt IN 1..10 LOOP
        -- The first 4 bytes of a v4 UUID are cryptographically random.
        random_bytes := uuid_send(gen_random_uuid());
        SELECT string_agg(substr(alphabet, get_byte(random_bytes, i) % 32 + 1, 1), '')
        INTO new_code
        FROM generate_series(0, 3) AS i;

        INSERT INTO public.rooms (code, host_session_id, deck, settings)
        VALUES (new_code, caller_id, p_deck, room_settings)
        ON CONFLICT (code) DO NOTHING
        RETURNING * INTO new_room;

        EXIT WHEN new_room.id IS NOT NULL;
    END LOOP;

    IF new_room.id IS NULL THEN
        RAISE EXCEPTION 'Could not generate a unique room code. Please try again.';
    END IF;

    INSERT INTO public.players (room_id, session_id, name, avatar, is_host, is_ready, is_ai)
    VALUES (new_room.id, caller_id, p_name, p_avatar, true, true, COALESCE(p_is_ai, false))
    RETURNING * INTO new_player;

    RETURN jsonb_build_object('room', to_jsonb(new_room), 'player', to_jsonb(new_player));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.join_room(
    p_code text,
    p_name text,
    p_avatar text,
    p_room_password text DEFAULT NULL,
    p_watch boolean DEFAULT false,
    p_is_ai boolean DEFAULT false
)
RETURNS jsonb AS $$
DECLARE
    caller_id constant text := auth.uid()::text;
    found_room public.rooms;
    found_player public.players;
    password_hash bytea;
BEGIN
    IF caller_id IS NULL THEN
        RAISE EXCEPTION 'You must be signed in to join a room.';
    END IF;

    -- The row lock serializes joins, so one session cannot join twice at once.
    SELECT * INTO found_room FROM public.rooms
    WHERE code = upper(trim(p_code))
    FOR UPDATE;

    IF NOT FOUND THEN
        PERFORM private.limit_rate('room_code', 20, INTERVAL '10 minutes');
        RETURN jsonb_build_object('error', 'Room not found. Please verify the room code.');
    END IF;

    SELECT * INTO found_player FROM public.players
    WHERE room_id = found_room.id AND session_id = caller_id
    ORDER BY joined_at
    LIMIT 1;

    IF found_player.id IS NULL THEN
        -- After too many wrong codes the right one gets the same answer, or guessing would still work
        IF EXISTS (
            SELECT 1 FROM private.rate_limits
            WHERE user_id = auth.uid() AND action = 'room_code' AND uses >= 20
              AND window_start > clock_timestamp() - INTERVAL '10 minutes'
        ) THEN
            RAISE EXCEPTION 'You are doing this too often. Wait a moment and try again.';
        END IF;
        IF EXISTS (
            SELECT 1 FROM private.room_blocks WHERE room_id = found_room.id AND session_id = caller_id
        ) THEN
            RAISE EXCEPTION 'The host removed you from this room.';
        END IF;

        SELECT hash INTO password_hash FROM private.room_passwords WHERE room_id = found_room.id;
        -- Spectators entered the password when they came in
        IF password_hash IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM private.spectators WHERE room_id = found_room.id AND session_id = caller_id
        ) THEN
            IF COALESCE(trim(p_room_password), '') = '' THEN
                RAISE EXCEPTION 'This room needs a password.';
            END IF;
            PERFORM private.limit_rate('room_password', 5, INTERVAL '10 minutes');
            IF private.hash_room_password(found_room.id, p_room_password) <> password_hash THEN
                RETURN jsonb_build_object('error', 'The room password is wrong.');
            END IF;
        END IF;

        -- A screen for the whole room watches from the lobby on
        IF found_room.status = 'lobby' AND p_watch IS NOT TRUE THEN
            -- As many as a deck can have cards
            IF (SELECT count(*) FROM public.players WHERE room_id = found_room.id) >= 40 THEN
                RAISE EXCEPTION 'This room is full.';
            END IF;
            IF COALESCE(p_is_ai, false) THEN
                IF NOT COALESCE((found_room.settings->>'allowAi')::boolean, false) THEN
                    RAISE EXCEPTION 'AI players are not allowed in this room.';
                END IF;
                IF (SELECT count(*) FROM public.players WHERE room_id = found_room.id AND is_ai) >= 4 THEN
                    RAISE EXCEPTION 'This room already has the maximum number of AI players.';
                END IF;
            END IF;
            DELETE FROM private.spectators WHERE room_id = found_room.id AND session_id = caller_id;
            INSERT INTO public.players (room_id, session_id, name, avatar, is_ai)
            VALUES (found_room.id, caller_id, p_name, p_avatar, COALESCE(p_is_ai, false))
            RETURNING * INTO found_player;
        ELSE
            IF (
                SELECT count(*) FROM private.spectators
                WHERE room_id = found_room.id AND session_id <> caller_id
                  -- Whoever closed the page keeps their row, but takes no place
                  AND seen_at > clock_timestamp() - INTERVAL '25 seconds'
            ) >= 40 THEN
                RAISE EXCEPTION 'This room is full.';
            END IF;
            INSERT INTO private.spectators (room_id, session_id, name)
            VALUES (found_room.id, caller_id, p_name)
            ON CONFLICT (room_id, session_id) DO UPDATE SET name = EXCLUDED.name, seen_at = clock_timestamp();
        END IF;
    ELSIF found_room.status = 'lobby' AND p_watch IS NOT TRUE THEN
        UPDATE public.players SET name = p_name, avatar = p_avatar
        WHERE id = found_player.id
        RETURNING * INTO found_player;
    END IF;

    UPDATE public.rooms SET updated_at = now() WHERE id = found_room.id;

    RETURN jsonb_build_object(
        'room', to_jsonb(found_room),
        -- Null for a spectator
        'player', CASE WHEN found_player.id IS NOT NULL THEN to_jsonb(found_player) END,
        'session_id', caller_id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.create_room(text, text, jsonb, jsonb, text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.join_room(text, text, text, text, boolean, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_room(text, text, jsonb, jsonb, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_room(text, text, text, text, boolean, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION private.hand_to_bot(p_player public.players)
RETURNS void AS $$
BEGIN
    UPDATE public.players
    SET is_bot = true, is_ai = false, session_id = 'bot:' || gen_random_uuid(), avatar = '🤖', is_host = false, is_ready = true
    WHERE id = p_player.id;
    DELETE FROM private.player_heartbeats WHERE player_id = p_player.id;

    IF p_player.is_alive THEN
        PERFORM private.add_log(p_player.room_id, (SELECT round FROM public.rooms WHERE id = p_player.room_id),
            format('🤖 %s is gone. A bot plays on in their place.', p_player.name), 'info',
            jsonb_build_object('key', 'botTookOver', 'player', p_player.name));
    END IF;
    -- The game may have been waiting for this person
    PERFORM private.play_bots(p_player.room_id);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.replace_silent_ai(p_room_id uuid)
RETURNS void AS $$
DECLARE
    room_status text;
    silent_ai public.players;
    next_host uuid;
    replaced boolean := false;
BEGIN
    SELECT status INTO room_status FROM public.rooms WHERE id = p_room_id;
    IF room_status IS NULL OR room_status IN ('lobby', 'ended') THEN
        RETURN;
    END IF;

    FOR silent_ai IN
        SELECT * FROM public.players p
        WHERE p.room_id = p_room_id AND p.is_ai AND NOT p.is_bot AND private.is_away(p)
        ORDER BY p.joined_at, p.id
    LOOP
        IF silent_ai.is_host THEN
            SELECT id INTO next_host FROM public.players
            WHERE room_id = p_room_id AND id <> silent_ai.id AND NOT is_bot
            ORDER BY is_ai, joined_at
            LIMIT 1;
            IF next_host IS NOT NULL THEN
                PERFORM private.make_host(p_room_id, next_host);
            END IF;
        END IF;
        PERFORM private.hand_to_bot(silent_ai);
        replaced := true;
    END LOOP;

    IF replaced THEN
        UPDATE public.rooms SET updated_at = now() WHERE id = p_room_id;
    END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.leave_room(p_room_id uuid)
RETURNS void AS $$
DECLARE
    caller public.players;
    next_host uuid;
BEGIN
    IF EXISTS (
        SELECT 1 FROM private.spectators WHERE room_id = p_room_id AND session_id = auth.uid()::text
    ) THEN
        -- Locks the room, and tells the players that the list of spectators changed
        UPDATE public.rooms SET updated_at = now() WHERE id = p_room_id;
        DELETE FROM private.spectators WHERE room_id = p_room_id AND session_id = auth.uid()::text;
        RETURN;
    END IF;

    caller := private.lock_room_as_member(p_room_id);
    SELECT id INTO next_host FROM public.players
    WHERE room_id = p_room_id AND id <> caller.id AND NOT is_bot
    ORDER BY is_ai, joined_at
    LIMIT 1;

    IF next_host IS NULL THEN
        DELETE FROM public.rooms WHERE id = p_room_id;
        RETURN;
    END IF;

    IF caller.is_host THEN
        PERFORM private.make_host(p_room_id, next_host);
    END IF;
    IF (SELECT status FROM public.rooms WHERE id = p_room_id) = 'lobby' THEN
        DELETE FROM public.players WHERE id = caller.id;
    ELSE
        PERFORM private.hand_to_bot(caller);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.heartbeat(p_room_id uuid)
RETURNS void AS $$
BEGIN
    INSERT INTO private.player_heartbeats (player_id, seen_at)
    SELECT id, clock_timestamp() FROM public.players
    WHERE room_id = p_room_id AND session_id = auth.uid()::text
    ON CONFLICT (player_id) DO UPDATE SET seen_at = EXCLUDED.seen_at;

    UPDATE private.spectators SET seen_at = clock_timestamp()
    WHERE room_id = p_room_id AND session_id = auth.uid()::text;

    IF EXISTS (
        SELECT 1 FROM public.players p
        JOIN public.rooms r ON r.id = p.room_id
        WHERE p.room_id = p_room_id AND p.is_ai AND NOT p.is_bot
          AND r.status NOT IN ('lobby', 'ended') AND private.is_away(p)
    ) THEN
        PERFORM 1 FROM public.rooms WHERE id = p_room_id FOR UPDATE;
        PERFORM private.replace_silent_ai(p_room_id);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.expire_phase(p_room_id uuid)
RETURNS void AS $$
DECLARE
    room public.rooms;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.players WHERE room_id = p_room_id AND session_id = auth.uid()::text
    ) THEN
        RAISE EXCEPTION 'You are not in this room.';
    END IF;

    -- Every phone calls this at the same moment. The first one ends the phase, which
    -- moves the deadline, and this lock changes nothing, so the others send no event.
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id FOR UPDATE;
    IF room.phase_end_time IS NULL OR room.phase_end_time > clock_timestamp() THEN
        RETURN;
    END IF;

    PERFORM private.replace_silent_ai(p_room_id);
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;

    CASE room.status
        WHEN 'night' THEN PERFORM private.apply_night(room);
        WHEN 'day' THEN
            IF room.settings ? 'speakers' THEN
                PERFORM private.next_speaker(room);
            ELSE
                PERFORM private.open_voting(room);
            END IF;
        WHEN 'voting' THEN PERFORM private.apply_votes(room);
        WHEN 'hunter_shot' THEN PERFORM private.apply_hunter_shot(room, NULL);
        ELSE NULL;
    END CASE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.schema_version()
RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path = '' AS
$$ SELECT 20261228120000 $$;

NOTIFY pgrst, 'reload schema';
