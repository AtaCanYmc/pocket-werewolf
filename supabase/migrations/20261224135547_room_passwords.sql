-- The host can protect a room with a password.

-- Passwords of rooms that have one. Kept out of public.rooms, which members can
-- read, and stored as a salted hash.
CREATE TABLE IF NOT EXISTS private.room_passwords (
    room_id UUID PRIMARY KEY REFERENCES public.rooms(id) ON DELETE CASCADE,
    hash BYTEA NOT NULL
);

DROP FUNCTION IF EXISTS public.join_room(text, text, text);

CREATE OR REPLACE FUNCTION private.hash_room_password(p_room_id uuid, p_password text)
RETURNS bytea AS $$
    SELECT sha256(convert_to(p_room_id::text || ':' || trim(p_password), 'UTF8'));
$$ LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp;

-- Adds a player to a lobby, or reconnects a player who is already in the room.
-- A wrong room password is returned as {"error": ...}, not raised: raising would
-- undo the count of the attempt.
CREATE OR REPLACE FUNCTION public.join_room(
    p_code text,
    p_name text,
    p_avatar text,
    p_room_password text DEFAULT NULL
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
        RAISE EXCEPTION 'Room not found. Please verify the room code.';
    END IF;

    SELECT * INTO found_player FROM public.players
    WHERE room_id = found_room.id AND session_id = caller_id
    ORDER BY joined_at
    LIMIT 1;

    IF found_room.status = 'lobby' THEN
        IF found_player.id IS NULL THEN
            SELECT hash INTO password_hash FROM private.room_passwords WHERE room_id = found_room.id;
            IF password_hash IS NOT NULL THEN
                IF COALESCE(trim(p_room_password), '') = '' THEN
                    RAISE EXCEPTION 'This room needs a password.';
                END IF;
                PERFORM private.limit_rate('room_password', 5, INTERVAL '10 minutes');
                IF private.hash_room_password(found_room.id, p_room_password) <> password_hash THEN
                    RETURN jsonb_build_object('error', 'The room password is wrong.');
                END IF;
            END IF;

            INSERT INTO public.players (room_id, session_id, name, avatar)
            VALUES (found_room.id, caller_id, p_name, p_avatar)
            RETURNING * INTO found_player;
        ELSE
            UPDATE public.players SET name = p_name, avatar = p_avatar
            WHERE id = found_player.id
            RETURNING * INTO found_player;
        END IF;
    ELSIF found_player.id IS NULL THEN
        RAISE EXCEPTION 'Game is already in progress!';
    END IF;

    UPDATE public.rooms SET updated_at = now() WHERE id = found_room.id;

    RETURN jsonb_build_object('room', to_jsonb(found_room), 'player', to_jsonb(found_player));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp;

-- Sets the password that new players need to join, or removes it when it is empty.
CREATE OR REPLACE FUNCTION public.set_room_password(p_room_id uuid, p_password text)
RETURNS void AS $$
BEGIN
    PERFORM private.require_lobby(private.lock_room_as_host(p_room_id));
    IF COALESCE(trim(p_password), '') = '' THEN
        DELETE FROM private.room_passwords WHERE room_id = p_room_id;
    ELSE
        INSERT INTO private.room_passwords (room_id, hash)
        VALUES (p_room_id, private.hash_room_password(p_room_id, p_password))
        ON CONFLICT (room_id) DO UPDATE SET hash = EXCLUDED.hash;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Everything the caller may know about their room, and nothing else. This is the
-- only way for a client to read players, actions, votes and logs, so any new
-- secret has to be filtered here.
CREATE OR REPLACE FUNCTION public.get_player_view(p_room_id uuid)
RETURNS jsonb AS $$
DECLARE
    caller public.players;
    room public.rooms;
    hunts boolean;
BEGIN
    SELECT * INTO caller FROM public.players
    WHERE room_id = p_room_id AND session_id = auth.uid()::text
    ORDER BY joined_at
    LIMIT 1;
    IF caller.id IS NULL THEN
        RAISE EXCEPTION 'You are not in this room.';
    END IF;

    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    hunts := COALESCE(private.can_hunt(caller), false);

    RETURN jsonb_build_object(
        'room', to_jsonb(room) || jsonb_build_object('has_password', EXISTS (
            SELECT 1 FROM private.room_passwords WHERE room_id = p_room_id
        )),
        -- Lets a phone with a wrong clock count down to phase_end_time correctly
        'server_time', clock_timestamp(),

        'players', (
            SELECT jsonb_agg(
                to_jsonb(p)
                || CASE WHEN p.id = caller.id
                    OR room.status = 'ended'
                    OR (NOT p.is_alive AND p.is_revealed)
                    OR (hunts AND p.role = 'Werewolf')
                    OR (caller.role = 'KnowingMinion' AND p.role IN ('Werewolf', 'DreamWolf'))
                THEN '{}'::jsonb ELSE '{"role": null, "team": null}'::jsonb END
                || CASE WHEN p.id = caller.id
                THEN '{}'::jsonb ELSE '{"witch_used_save": null, "witch_used_kill": null}'::jsonb END
                || jsonb_build_object('is_away', private.is_away(p))
                ORDER BY p.joined_at, p.id
            )
            FROM public.players p WHERE p.room_id = p_room_id
        ),

        'night_actions', (
            SELECT COALESCE(jsonb_agg(to_jsonb(a) ORDER BY a.created_at), '[]')
            FROM public.night_actions a
            -- Once the game is over, everyone sees what happened at night
            WHERE a.room_id = p_room_id AND (a.actor_id = caller.id OR room.status = 'ended')
        ),

        'votes', (
            SELECT COALESCE(jsonb_agg(to_jsonb(v) ORDER BY v.created_at), '[]')
            FROM public.votes v
            WHERE v.room_id = p_room_id AND (
                v.voter_id = caller.id
                OR NOT COALESCE((room.settings->>'anonymousVoting')::boolean, false)
            )
        ),
        'votes_cast', (
            SELECT count(*) FROM public.votes WHERE room_id = p_room_id AND round = room.round
        ),

        'logs', (
            SELECT COALESCE(jsonb_agg(to_jsonb(l) ORDER BY l.created_at, l.id), '[]')
            FROM public.game_logs l
            WHERE l.room_id = p_room_id AND (
                l.target_role IS NULL
                OR (l.target_role = 'Werewolf' AND hunts)
                OR (l.target_role = 'Ghost' AND NOT caller.is_alive)
            )
        ),

        'can_hunt', hunts,

        -- Whom the Witch can still save tonight. Not who is attacking them.
        'pack_target_id', CASE
            WHEN room.status = 'night' AND caller.role = 'Witch' AND caller.is_alive AND NOT caller.witch_used_save
            THEN private.pack_target(p_room_id, room.round)
        END,

        'night_progress', CASE
            WHEN room.status = 'night' AND caller.is_host
            THEN (SELECT to_jsonb(n) FROM private.night_progress(p_room_id, room.round) n)
        END
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.join_room(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_room(text, text, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.set_room_password(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_room_password(uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
