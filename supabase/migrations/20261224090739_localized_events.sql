-- Game events as data, so that each phone can show them in its own language.

ALTER TABLE public.game_logs ADD COLUMN IF NOT EXISTS event JSONB DEFAULT NULL;

DROP FUNCTION IF EXISTS private.add_log(uuid, int, text, text);

-- Records a game event. p_message is the English text, for clients that do not
-- know the event.
CREATE OR REPLACE FUNCTION private.add_log(p_room_id uuid, p_round int, p_message text, p_type text, p_event jsonb)
RETURNS void AS $$
    -- clock_timestamp() keeps several logs from one transaction in order
    INSERT INTO public.game_logs (room_id, round, message, type, event, created_at)
    VALUES (p_room_id, p_round, p_message, p_type, p_event, clock_timestamp());
$$ LANGUAGE sql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.start_night(p_room_id uuid, p_round int)
RETURNS void AS $$
BEGIN
    PERFORM private.add_log(p_room_id, p_round,
        format('Night %s falls. The entire village falls into deep sleep...', p_round), 'info',
        jsonb_build_object('key', 'nightFalls'));
    UPDATE public.rooms SET status = 'night', round = p_round, updated_at = now()
    WHERE id = p_room_id;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Deals the deck and opens the role reveal.
CREATE OR REPLACE FUNCTION public.start_game(p_room_id uuid)
RETURNS void AS $$
DECLARE
    room public.rooms := private.lock_room_as_host(p_room_id);
    dealt text[];
    player_count int;
BEGIN
    PERFORM private.require_lobby(room);

    IF EXISTS (
        SELECT 1 FROM jsonb_array_elements(room.deck) AS item
        LEFT JOIN private.roles r ON r.id = item->>'role'
        WHERE r.id IS NULL OR COALESCE((item->>'count')::int, -1) NOT BETWEEN 0 AND 50
    ) THEN
        RAISE EXCEPTION 'The deck contains an invalid role or count.';
    END IF;

    -- gen_random_uuid() is cryptographically random, unlike random()
    SELECT array_agg(item->>'role' ORDER BY gen_random_uuid()) INTO dealt
    FROM jsonb_array_elements(room.deck) AS item,
         generate_series(1, (item->>'count')::int);

    SELECT count(*) INTO player_count FROM public.players WHERE room_id = p_room_id;
    IF player_count < 3 THEN
        RAISE EXCEPTION 'At least 3 players are needed to start.';
    END IF;
    IF COALESCE(cardinality(dealt), 0) <> player_count THEN
        RAISE EXCEPTION 'The deck must have exactly one role per player.';
    END IF;

    UPDATE public.players p
    SET role = r.id, team = r.team, is_alive = true, is_revealed = false,
        death_reason = NULL, death_round = NULL,
        witch_used_save = false, witch_used_kill = false
    FROM (
        SELECT id, row_number() OVER (ORDER BY id) AS seat
        FROM public.players WHERE room_id = p_room_id
    ) AS seats
    JOIN private.roles r ON r.id = dealt[seats.seat]
    WHERE p.id = seats.id;

    DELETE FROM public.night_actions WHERE room_id = p_room_id;
    DELETE FROM public.votes WHERE room_id = p_room_id;
    DELETE FROM public.game_logs WHERE room_id = p_room_id;
    PERFORM private.add_log(p_room_id, 1, 'A new game has begun. Roles have been distributed!', 'info',
        jsonb_build_object('key', 'gameStarted'));

    UPDATE public.rooms
    SET status = 'role_reveal', round = 1, winner = NULL,
        settings = settings - 'pendingHunter', updated_at = now()
    WHERE id = p_room_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.open_voting(p_room public.rooms)
RETURNS void AS $$
BEGIN
    DELETE FROM public.votes WHERE room_id = p_room.id;
    PERFORM private.add_log(p_room.id, p_room.round,
        'Voting has begun! Cast your vote on the suspect.', 'info',
        jsonb_build_object('key', 'votingOpens'));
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
                format('Day %s: Villagers gather in the town square to discuss suspicions!', room.round), 'info',
                jsonb_build_object('key', 'dayBegins'));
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
            format('☀️ Dawn breaks... %s was brutally murdered during the night!', victim.name), 'night_result',
            jsonb_build_object('key', 'killedAtNight', 'player', victim.name));
    END LOOP;
    IF cardinality(dead) = 0 THEN
        PERFORM private.add_log(p_room.id, p_room.round,
            '☀️ Dawn breaks... A peaceful night for the village; no casualties were found!', 'night_result',
            jsonb_build_object('key', 'quietNight'));
    END IF;

    PERFORM private.after_deaths(p_room.id, dead, 'dawn');
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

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
            format('⚖️ The village voted to skip execution (%s pass votes). No one was executed today!', skips), 'lynch',
            jsonb_build_object('key', 'voteSkipped', 'votes', skips));
    ELSIF COALESCE(cardinality(top_targets), 0) <> 1 THEN
        PERFORM private.add_log(p_room.id, p_room.round,
            '⚖️ Voting resulted in a tie or insufficient votes. No one was executed today!', 'lynch',
            jsonb_build_object('key', 'voteTied'));
    ELSE
        SELECT * INTO executed FROM public.players WHERE id = top_targets[1];
        role_suffix := private.kill_player(executed.id, 'lynched');
        PERFORM private.add_log(p_room.id, p_room.round,
            format('⚖️ The village made its decision: %s%s was executed!', executed.name, role_suffix), 'lynch',
            jsonb_build_object('key', 'executed',
                'player', executed.name, 'role', (SELECT role FROM public.players WHERE id = executed.id AND is_revealed)));
    END IF;

    PERFORM private.after_deaths(p_room.id, ARRAY[executed.id], 'night');
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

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
            '🏹 The Hunter held their fire and spared everyone.', log_type,
            jsonb_build_object('key', 'hunterHeldFire'));
    ELSE
        SELECT * INTO target FROM public.players
        WHERE id = p_target_id AND room_id = p_room.id AND is_alive;
        IF target.id IS NULL THEN
            RAISE EXCEPTION 'You cannot choose this player.';
        END IF;
        role_suffix := private.kill_player(target.id, 'hunter_shot');
        PERFORM private.add_log(p_room.id, p_room.round,
            format('🏹 Hunter''s final shot! %s%s was taken down!', target.name, role_suffix), log_type,
            jsonb_build_object('key', 'hunterShot',
                'player', target.name, 'role', (SELECT role FROM public.players WHERE id = target.id AND is_revealed)));
    END IF;

    PERFORM private.continue_game(p_room.id, return_to);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

NOTIFY pgrst, 'reload schema';
