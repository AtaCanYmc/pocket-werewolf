-- Whoever joins after the game has begun watches it, and can take a seat in the next lobby.

-- People who watch a running game. They hold no seat, and get_player_view() shows
-- them only what the whole village knows.
CREATE TABLE IF NOT EXISTS private.spectators (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL,
    name VARCHAR(50) NOT NULL,
    seen_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (room_id, session_id)
);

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

    IF found_player.id IS NULL THEN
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

        IF found_room.status = 'lobby' THEN
            DELETE FROM private.spectators WHERE room_id = found_room.id AND session_id = caller_id;
            INSERT INTO public.players (room_id, session_id, name, avatar)
            VALUES (found_room.id, caller_id, p_name, p_avatar)
            RETURNING * INTO found_player;
        ELSE
            INSERT INTO private.spectators (room_id, session_id, name)
            VALUES (found_room.id, caller_id, p_name)
            ON CONFLICT (room_id, session_id) DO UPDATE SET name = EXCLUDED.name, seen_at = clock_timestamp();
        END IF;
    ELSIF found_room.status = 'lobby' THEN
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

CREATE OR REPLACE FUNCTION public.heartbeat(p_room_id uuid)
RETURNS void AS $$
    INSERT INTO private.player_heartbeats (player_id, seen_at)
    SELECT id, clock_timestamp() FROM public.players
    WHERE room_id = p_room_id AND session_id = auth.uid()::text
    ON CONFLICT (player_id) DO UPDATE SET seen_at = EXCLUDED.seen_at;

    UPDATE private.spectators SET seen_at = clock_timestamp()
    WHERE room_id = p_room_id AND session_id = auth.uid()::text;
$$ LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp;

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
    ORDER BY joined_at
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

CREATE OR REPLACE FUNCTION public.kick_player(p_room_id uuid, p_player_id uuid)
RETURNS void AS $$
DECLARE
    room public.rooms := private.lock_room_as_host(p_room_id);
    target public.players;
BEGIN
    SELECT * INTO target FROM public.players
    WHERE id = p_player_id AND room_id = p_room_id AND NOT is_host;

    IF target.id IS NULL THEN
        WITH removed AS (
            DELETE FROM private.spectators WHERE id = p_player_id AND room_id = p_room_id
            RETURNING session_id, name
        )
        INSERT INTO private.room_blocks (room_id, session_id, name)
        SELECT p_room_id, session_id, name FROM removed
        ON CONFLICT (room_id, session_id) DO NOTHING;
    ELSIF room.status = 'lobby' THEN
        IF NOT target.is_bot THEN
            INSERT INTO private.room_blocks (room_id, session_id, name)
            VALUES (p_room_id, target.session_id, target.name)
            ON CONFLICT (room_id, session_id) DO NOTHING;
        END IF;
        DELETE FROM public.players WHERE id = target.id;
    ELSIF NOT target.is_bot THEN
        PERFORM private.hand_to_bot(target);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.get_player_view(p_room_id uuid)
RETURNS jsonb AS $$
DECLARE
    caller public.players;
    room public.rooms;
    hunts boolean;
    spectating boolean := false;
BEGIN
    SELECT * INTO caller FROM public.players
    WHERE room_id = p_room_id AND session_id = auth.uid()::text
    ORDER BY joined_at
    LIMIT 1;
    IF caller.id IS NULL THEN
        spectating := EXISTS (
            SELECT 1 FROM private.spectators WHERE room_id = p_room_id AND session_id = auth.uid()::text
        );
        IF NOT spectating THEN
            RAISE EXCEPTION 'You are not in this room.';
        END IF;
        -- From here on every field of caller is NULL for a spectator. A condition on
        -- it is then not true, so whatever it guards stays hidden.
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
        END,

        'blocked_players', (
            SELECT COALESCE(jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name) ORDER BY b.created_at), '[]')
            FROM private.room_blocks b
            WHERE b.room_id = p_room_id AND caller.is_host
        ),

        'spectating', spectating,
        'spectators', (
            SELECT COALESCE(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name) ORDER BY s.name, s.id), '[]')
            FROM private.spectators s
            WHERE s.room_id = p_room_id AND s.seen_at > clock_timestamp() - INTERVAL '25 seconds'
        )
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp;

NOTIFY pgrst, 'reload schema';
