-- Row Level Security (RLS) Configuration
-- Nothing is readable or writable unless listed here. Clients read the game
-- through get_player_view() and change it through the functions in sections 7
-- and 8. The two policies below only serve Realtime.
DO $$
DECLARE
    game_table text;
    operation text;
BEGIN
    FOREACH game_table IN ARRAY ARRAY['rooms', 'players', 'night_actions', 'votes', 'game_logs'] LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', game_table);
        EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', game_table);

        -- Earlier versions of this schema opened every table to everyone
        FOREACH operation IN ARRAY ARRAY['read', 'insert', 'update', 'delete'] LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I',
                'Allow public ' || operation || ' on ' || game_table, game_table);
        END LOOP;
    END LOOP;
END $$;

-- The connection test in Settings queries rooms while signed out, and gets no rows
GRANT SELECT ON public.rooms TO anon, authenticated;
GRANT SELECT ON public.players TO authenticated;

-- A player's own row, which also lets the policies that follow check membership
DROP POLICY IF EXISTS "Players read their own row" ON public.players;
CREATE POLICY "Players read their own row" ON public.players
    FOR SELECT TO authenticated
    USING (session_id = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "Members read their room" ON public.rooms;
CREATE POLICY "Members read their room" ON public.rooms
    FOR SELECT TO authenticated
    USING (EXISTS (
        SELECT 1 FROM public.players p
        WHERE p.room_id = rooms.id AND p.session_id = (SELECT auth.uid())::text
    ));

-- Realtime (Supabase Realtime)
-- Only rooms is published. Every function that changes a game also updates its
-- room row, and that event tells the clients to fetch their view again.
DO $$
DECLARE
    secret_table text;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'rooms'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.rooms;
    END IF;

    -- Earlier versions of this schema published these too
    FOR secret_table IN
        SELECT tablename FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public'
          AND tablename IN ('players', 'night_actions', 'votes', 'game_logs')
    LOOP
        EXECUTE format('ALTER PUBLICATION supabase_realtime DROP TABLE public.%I', secret_table);
    END LOOP;
END $$;

-- The private channel room_realtime:<room-id> is for the room's members. They may
-- listen and announce their presence, but not broadcast. Realtime refuses a
-- private channel to anyone who cannot read its broadcasts.
DROP POLICY IF EXISTS "Members listen to their room channel" ON realtime.messages;
CREATE POLICY "Members listen to their room channel" ON realtime.messages
    FOR SELECT TO authenticated
    USING (extension IN ('broadcast', 'presence') AND EXISTS (
        SELECT 1 FROM public.players p
        WHERE 'room_realtime:' || p.room_id = (SELECT realtime.topic())
          AND p.session_id = (SELECT auth.uid())::text
    ));

DROP POLICY IF EXISTS "Members announce presence in their room channel" ON realtime.messages;
CREATE POLICY "Members announce presence in their room channel" ON realtime.messages
    FOR INSERT TO authenticated
    WITH CHECK (extension = 'presence' AND EXISTS (
        SELECT 1 FROM public.players p
        WHERE 'room_realtime:' || p.room_id = (SELECT realtime.topic())
          AND p.session_id = (SELECT auth.uid())::text
    ));

CREATE OR REPLACE FUNCTION public.join_room(
    p_code text,
    p_name text,
    p_avatar text
)
RETURNS jsonb AS $$
DECLARE
    caller_id constant text := auth.uid()::text;
    found_room public.rooms;
    found_player public.players;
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
    RETURN caller;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.add_log(p_room_id uuid, p_round int, p_message text, p_type text)
RETURNS void AS $$
    -- clock_timestamp() keeps several logs from one transaction in order
    INSERT INTO public.game_logs (room_id, round, message, type, created_at)
    VALUES (p_room_id, p_round, p_message, p_type, clock_timestamp());
$$ LANGUAGE sql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.pack_target(p_room_id uuid, p_round int)
RETURNS uuid AS $$
    SELECT target_id FROM public.night_actions
    WHERE room_id = p_room_id AND round = p_round
      AND action_type = 'werewolf_kill' AND target_id IS NOT NULL
    GROUP BY target_id
    ORDER BY count(*) DESC, min(created_at)
    LIMIT 1;
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.night_progress(p_room_id uuid, p_round int, OUT required int, OUT completed int) AS $$
    SELECT count(*)::int, (count(*) FILTER (WHERE done))::int
    FROM (
        SELECT EXISTS (
            SELECT 1 FROM public.night_actions a WHERE a.actor_id = p.id AND a.round = p_round
        ) AS done
        FROM public.players p
        WHERE p.room_id = p_room_id AND p.is_alive AND p.role IN ('Seer', 'Doctor', 'Sorceress')
        UNION ALL
        SELECT EXISTS (
            SELECT 1 FROM public.night_actions
            WHERE room_id = p_room_id AND round = p_round AND action_type = 'werewolf_kill'
        )
        WHERE EXISTS (SELECT 1 FROM public.players p WHERE p.room_id = p_room_id AND private.can_hunt(p))
    ) AS expected;
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.resolve_night(p_room_id uuid)
RETURNS void AS $$
DECLARE
    room public.rooms := private.lock_room_as_host(p_room_id);
    progress record;
    wolf_target uuid;
    poison_target uuid;
    dead uuid[] := '{}';
    victim record;
BEGIN
    IF room.status <> 'night' THEN
        RETURN;
    END IF;

    SELECT * INTO progress FROM private.night_progress(p_room_id, room.round);
    IF progress.completed < progress.required THEN
        RAISE EXCEPTION 'Some players have not finished their night action yet.';
    END IF;

    wolf_target := private.pack_target(p_room_id, room.round);

    SELECT target_id INTO poison_target FROM public.night_actions
    WHERE room_id = p_room_id AND round = room.round
      AND action_type = 'witch_kill' AND target_id IS NOT NULL
    LIMIT 1;

    IF wolf_target IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.night_actions
        WHERE room_id = p_room_id AND round = room.round
          AND action_type IN ('doctor_heal', 'witch_heal') AND target_id = wolf_target
    ) THEN
        dead := dead || wolf_target;
        PERFORM private.kill_player(wolf_target, 'night_kill');
    END IF;
    IF poison_target IS NOT NULL AND poison_target <> ALL(dead) THEN
        dead := dead || poison_target;
        PERFORM private.kill_player(poison_target, 'witch_poison');
    END IF;

    -- Each potion works once per game
    UPDATE public.players p
    SET witch_used_save = p.witch_used_save OR EXISTS (
            SELECT 1 FROM public.night_actions
            WHERE actor_id = p.id AND round = room.round
              AND action_type = 'witch_heal' AND target_id IS NOT NULL
        ),
        witch_used_kill = p.witch_used_kill OR EXISTS (
            SELECT 1 FROM public.night_actions
            WHERE actor_id = p.id AND round = room.round
              AND action_type = 'witch_kill' AND target_id IS NOT NULL
        )
    WHERE p.room_id = p_room_id AND p.role = 'Witch';

    FOR victim IN
        SELECT name FROM public.players WHERE id = ANY(dead) ORDER BY array_position(dead, id)
    LOOP
        PERFORM private.add_log(p_room_id, room.round,
            format('☀️ Dawn breaks... %s was brutally murdered during the night!', victim.name), 'night_result');
    END LOOP;
    IF cardinality(dead) = 0 THEN
        PERFORM private.add_log(p_room_id, room.round,
            '☀️ Dawn breaks... A peaceful night for the village; no casualties were found!', 'night_result');
    END IF;

    PERFORM private.after_deaths(p_room_id, dead, 'dawn');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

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
        'room', to_jsonb(room),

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
                ORDER BY p.joined_at, p.id
            )
            FROM public.players p WHERE p.room_id = p_room_id
        ),

        'night_actions', (
            SELECT COALESCE(jsonb_agg(to_jsonb(a) ORDER BY a.created_at), '[]')
            FROM public.night_actions a
            WHERE a.room_id = p_room_id AND a.actor_id = caller.id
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

REVOKE ALL ON FUNCTION public.get_player_view(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_player_view(uuid) TO authenticated;
NOTIFY pgrst, 'reload schema';
