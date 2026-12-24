-- Phase timers that every phone shares, and phases that end by themselves when
-- the time is up.

-- Starts the countdown of a phase that has one. The durations come from the room
-- settings in seconds; 0 or nothing means no limit.
CREATE OR REPLACE FUNCTION private.start_phase_timer()
RETURNS trigger AS $$
DECLARE
    duration jsonb := NEW.settings -> CASE NEW.status
        WHEN 'night' THEN 'nightDuration'
        WHEN 'day' THEN 'dayDuration'
        WHEN 'voting' THEN 'votingDuration'
        WHEN 'hunter_shot' THEN 'votingDuration'
    END;
    seconds int := CASE WHEN jsonb_typeof(duration) = 'number'
        THEN LEAST(GREATEST((duration #>> '{}')::numeric, 0), 3600)::int ELSE 0 END;
BEGIN
    NEW.phase_timer_seconds := seconds;
    NEW.phase_end_time := CASE WHEN seconds > 0 THEN clock_timestamp() + make_interval(secs => seconds) END;
    NEW.is_timer_paused := false;
    NEW.timer_remaining_ms := 0;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS start_phase_timer ON public.rooms;
CREATE TRIGGER start_phase_timer BEFORE UPDATE ON public.rooms
    FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
    EXECUTE FUNCTION private.start_phase_timer();

CREATE OR REPLACE FUNCTION private.open_voting(p_room public.rooms)
RETURNS void AS $$
BEGIN
    DELETE FROM public.votes WHERE room_id = p_room.id;
    PERFORM private.add_log(p_room.id, p_room.round,
        'Voting has begun! Cast your vote on the suspect.', 'info');
    UPDATE public.rooms SET status = 'voting', updated_at = now() WHERE id = p_room.id;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Moves on from a phase that has nothing to resolve. p_from is the phase the
-- host saw, so a repeated or late click does nothing.
CREATE OR REPLACE FUNCTION public.advance_phase(p_room_id uuid, p_from text)
RETURNS void AS $$
DECLARE
    room public.rooms := private.lock_room_as_host(p_room_id);
BEGIN
    IF room.status <> p_from THEN
        RETURN;
    END IF;

    CASE p_from
        WHEN 'role_reveal' THEN
            PERFORM private.start_night(p_room_id, room.round);
        WHEN 'dawn' THEN
            PERFORM private.add_log(p_room_id, room.round,
                format('Day %s: Villagers gather in the town square to discuss suspicions!', room.round), 'info');
            UPDATE public.rooms SET status = 'day', updated_at = now() WHERE id = p_room_id;
        WHEN 'day' THEN
            PERFORM private.open_voting(room);
        ELSE
            RAISE EXCEPTION 'The % phase cannot be skipped.', p_from;
    END CASE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Applies this night's actions. Whoever has not acted passes.
CREATE OR REPLACE FUNCTION private.apply_night(p_room public.rooms)
RETURNS void AS $$
DECLARE
    wolf_target uuid;
    poison_target uuid;
    dead uuid[] := '{}';
    victim record;
BEGIN
    wolf_target := private.pack_target(p_room.id, p_room.round);

    SELECT target_id INTO poison_target FROM public.night_actions
    WHERE room_id = p_room.id AND round = p_room.round
      AND action_type = 'witch_kill' AND target_id IS NOT NULL
    LIMIT 1;

    IF wolf_target IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.night_actions
        WHERE room_id = p_room.id AND round = p_room.round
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
            WHERE actor_id = p.id AND round = p_room.round
              AND action_type = 'witch_heal' AND target_id IS NOT NULL
        ),
        witch_used_kill = p.witch_used_kill OR EXISTS (
            SELECT 1 FROM public.night_actions
            WHERE actor_id = p.id AND round = p_room.round
              AND action_type = 'witch_kill' AND target_id IS NOT NULL
        )
    WHERE p.room_id = p_room.id AND p.role = 'Witch';

    FOR victim IN
        SELECT name FROM public.players WHERE id = ANY(dead) ORDER BY array_position(dead, id)
    LOOP
        PERFORM private.add_log(p_room.id, p_room.round,
            format('☀️ Dawn breaks... %s was brutally murdered during the night!', victim.name), 'night_result');
    END LOOP;
    IF cardinality(dead) = 0 THEN
        PERFORM private.add_log(p_room.id, p_room.round,
            '☀️ Dawn breaks... A peaceful night for the village; no casualties were found!', 'night_result');
    END IF;

    PERFORM private.after_deaths(p_room.id, dead, 'dawn');
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Ends the night once the pack, the Seer, the Doctor and the Sorceress are done.
-- The Witch may act but is not waited for.
CREATE OR REPLACE FUNCTION public.resolve_night(p_room_id uuid)
RETURNS void AS $$
DECLARE
    room public.rooms := private.lock_room_as_host(p_room_id);
    progress record;
BEGIN
    IF room.status <> 'night' THEN
        RETURN;
    END IF;

    SELECT * INTO progress FROM private.night_progress(p_room_id, room.round);
    IF progress.completed < progress.required THEN
        RAISE EXCEPTION 'Some players have not finished their night action yet.';
    END IF;

    PERFORM private.apply_night(room);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Counts the votes cast so far and executes the result.
CREATE OR REPLACE FUNCTION private.apply_votes(p_room public.rooms)
RETURNS void AS $$
DECLARE
    skips int;
    top_votes int;
    top_targets uuid[];
    executed public.players;
    role_suffix text;
BEGIN
    SELECT count(*) INTO skips FROM public.votes
    WHERE room_id = p_room.id AND round = p_room.round AND target_id IS NULL;

    SELECT votes, array_agg(target_id) INTO top_votes, top_targets
    FROM (
        SELECT target_id, count(*) AS votes FROM public.votes
        WHERE room_id = p_room.id AND round = p_room.round AND target_id IS NOT NULL
        GROUP BY target_id
    ) AS tally
    GROUP BY votes
    ORDER BY votes DESC
    LIMIT 1;

    IF skips > 0 AND skips >= COALESCE(top_votes, 0) THEN
        PERFORM private.add_log(p_room.id, p_room.round,
            format('⚖️ The village voted to skip execution (%s pass votes). No one was executed today!', skips), 'lynch');
    ELSIF COALESCE(cardinality(top_targets), 0) <> 1 THEN
        PERFORM private.add_log(p_room.id, p_room.round,
            '⚖️ Voting resulted in a tie or insufficient votes. No one was executed today!', 'lynch');
    ELSE
        SELECT * INTO executed FROM public.players WHERE id = top_targets[1];
        role_suffix := private.kill_player(executed.id, 'lynched');
        PERFORM private.add_log(p_room.id, p_room.round,
            format('⚖️ The village made its decision: %s%s was executed!', executed.name, role_suffix), 'lynch');
    END IF;

    PERFORM private.after_deaths(p_room.id, ARRAY[executed.id], 'night');
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Ends the vote once every living player has voted.
CREATE OR REPLACE FUNCTION public.resolve_voting(p_room_id uuid)
RETURNS void AS $$
DECLARE
    room public.rooms := private.lock_room_as_host(p_room_id);
BEGIN
    IF room.status <> 'voting' THEN
        RETURN;
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.players p
        WHERE p.room_id = p_room_id AND p.is_alive
          AND NOT EXISTS (SELECT 1 FROM public.votes v WHERE v.voter_id = p.id AND v.round = room.round)
    ) THEN
        RAISE EXCEPTION 'Some players have not voted yet.';
    END IF;

    PERFORM private.apply_votes(room);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Applies the dead Hunter's last shot. A NULL target holds fire.
CREATE OR REPLACE FUNCTION private.apply_hunter_shot(p_room public.rooms, p_target_id uuid)
RETURNS void AS $$
DECLARE
    return_to text;
    log_type text;
    target public.players;
    role_suffix text;
BEGIN
    return_to := p_room.settings->'pendingHunter'->>'returnTo';
    log_type := CASE WHEN return_to = 'dawn' THEN 'night_result' ELSE 'lynch' END;

    IF p_target_id IS NULL THEN
        PERFORM private.add_log(p_room.id, p_room.round,
            '🏹 The Hunter held their fire and spared everyone.', log_type);
    ELSE
        SELECT * INTO target FROM public.players
        WHERE id = p_target_id AND room_id = p_room.id AND is_alive;
        IF target.id IS NULL THEN
            RAISE EXCEPTION 'You cannot choose this player.';
        END IF;
        role_suffix := private.kill_player(target.id, 'hunter_shot');
        PERFORM private.add_log(p_room.id, p_room.round,
            format('🏹 Hunter''s final shot! %s%s was taken down!', target.name, role_suffix), log_type);
    END IF;

    PERFORM private.continue_game(p_room.id, return_to);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Takes the Hunter's last shot. The host may hold fire for a Hunter who does not
-- respond.
CREATE OR REPLACE FUNCTION public.resolve_hunter_shot(p_room_id uuid, p_target_id uuid)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    room public.rooms;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    IF room.status <> 'hunter_shot' THEN
        RETURN;
    END IF;

    IF caller.id::text IS DISTINCT FROM room.settings->'pendingHunter'->>'hunterId'
       AND NOT (caller.is_host AND p_target_id IS NULL) THEN
        RAISE EXCEPTION 'Only the Hunter can take this shot.';
    END IF;

    PERFORM private.apply_hunter_shot(room, p_target_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Ends a phase whose time is up, without waiting for anyone. Any member may call
-- it, so a game goes on when the host is away; before the deadline it does nothing.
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

    CASE room.status
        WHEN 'night' THEN PERFORM private.apply_night(room);
        WHEN 'day' THEN PERFORM private.open_voting(room);
        WHEN 'voting' THEN PERFORM private.apply_votes(room);
        WHEN 'hunter_shot' THEN PERFORM private.apply_hunter_shot(room, NULL);
        ELSE NULL;
    END CASE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Stops the countdown, or continues it with the time that was left.
CREATE OR REPLACE FUNCTION public.set_timer_paused(p_room_id uuid, p_paused boolean)
RETURNS void AS $$
DECLARE
    room public.rooms := private.lock_room_as_host(p_room_id);
BEGIN
    IF p_paused AND room.phase_end_time IS NOT NULL THEN
        UPDATE public.rooms
        SET is_timer_paused = true, phase_end_time = NULL,
            timer_remaining_ms = GREATEST(0, extract(epoch FROM room.phase_end_time - clock_timestamp()) * 1000)::int
        WHERE id = p_room_id;
    ELSIF NOT p_paused AND room.is_timer_paused THEN
        UPDATE public.rooms
        SET is_timer_paused = false, timer_remaining_ms = 0,
            phase_end_time = clock_timestamp() + make_interval(secs => room.timer_remaining_ms / 1000.0)
        WHERE id = p_room_id;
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
        'room', to_jsonb(room),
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

DO $$
DECLARE
    signature text;
BEGIN
    FOREACH signature IN ARRAY ARRAY['expire_phase(uuid)', 'set_timer_paused(uuid, boolean)'] LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', signature);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', signature);
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
