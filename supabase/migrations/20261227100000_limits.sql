-- Limits for what a browser can store in a room, how many people fit in one, and how often
-- someone can try a room code.

-- The browser sends these as they are, and every phone in the room loads them again and again.
-- Without a limit, one person could use up the traffic of the whole project.
ALTER TABLE public.rooms DROP CONSTRAINT IF EXISTS rooms_deck_size;
ALTER TABLE public.rooms ADD CONSTRAINT rooms_deck_size CHECK (octet_length(deck::text) <= 8000);
ALTER TABLE public.rooms DROP CONSTRAINT IF EXISTS rooms_settings_size;
ALTER TABLE public.rooms ADD CONSTRAINT rooms_settings_size CHECK (octet_length(settings::text) <= 8000);
ALTER TABLE public.players DROP CONSTRAINT IF EXISTS players_avatar_size;
ALTER TABLE public.players ADD CONSTRAINT players_avatar_size CHECK (octet_length(avatar) <= 64);

-- A wrong room code or password is returned as {"error": ...}, not raised: raising
-- would undo the count of the attempt.
CREATE OR REPLACE FUNCTION public.join_room(
    p_code text,
    p_name text,
    p_avatar text,
    p_room_password text DEFAULT NULL,
    p_watch boolean DEFAULT false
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
            DELETE FROM private.spectators WHERE room_id = found_room.id AND session_id = caller_id;
            INSERT INTO public.players (room_id, session_id, name, avatar)
            VALUES (found_room.id, caller_id, p_name, p_avatar)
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

CREATE OR REPLACE FUNCTION public.schema_version()
RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path = '' AS
$$ SELECT 20261227100000 $$;

NOTIFY pgrst, 'reload schema';
