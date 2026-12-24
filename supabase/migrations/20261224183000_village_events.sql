-- Village events: a room can let a new rule change the vote every day.
CREATE OR REPLACE FUNCTION private.pick_day_event(p_room public.rooms)
RETURNS void AS $$
DECLARE
    picked record;
BEGIN
    SELECT * INTO picked FROM (VALUES
        (jsonb_build_object('key', 'dayMajority'),
            '📜 By decree, only a majority of the living can execute someone today.'),
        (jsonb_build_object('key', 'dayNoPass'),
            '🔥 The village is furious: passes do not count today.'),
        (jsonb_build_object('key', 'dayLot'),
            '🎲 Fate decides: a tie is broken by lot today.')
    ) AS choices (event, message)
    WHERE event->>'key' IS DISTINCT FROM p_room.settings->>'dayEvent'
    ORDER BY random()
    LIMIT 1;

    UPDATE public.rooms SET settings = settings || jsonb_build_object('dayEvent', picked.event->>'key')
    WHERE id = p_room.id;
    PERFORM private.add_log(p_room.id, p_room.round, picked.message, 'info', picked.event);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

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
            IF (room.settings->>'villageEvents')::boolean THEN
                PERFORM private.pick_day_event(room);
            END IF;
            UPDATE public.rooms SET status = 'day', updated_at = now() WHERE id = p_room_id;
            PERFORM private.play_bots(p_room_id);
        WHEN 'day' THEN
            PERFORM private.open_voting(room);
        ELSE
            RAISE EXCEPTION 'The % phase cannot be skipped.', p_from;
    END CASE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.update_settings(p_room_id uuid, p_changes jsonb)
RETURNS void AS $$
BEGIN
    PERFORM private.require_lobby(private.lock_room_as_host(p_room_id));
    UPDATE public.rooms
    SET settings = settings || (p_changes - 'pendingHunter' - 'dayEvent'), updated_at = now()
    WHERE id = p_room_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.start_game(p_room_id uuid)
RETURNS void AS $$
DECLARE
    room public.rooms := private.lock_room_as_host(p_room_id);
    dealt text[];
    player_count int;
BEGIN
    IF room.status <> 'ended' THEN
        PERFORM private.require_lobby(room);
    END IF;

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
        settings = settings - 'pendingHunter' - 'dayEvent', updated_at = now()
    WHERE id = p_room_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.apply_votes(p_room public.rooms)
RETURNS void AS $$
DECLARE
    skips int;
    top_votes int;
    top_targets uuid[];
    executed public.players;
    role_suffix text;
    day_event text := p_room.settings->>'dayEvent';
BEGIN
    -- Time can run out before the people have voted
    PERFORM private.cast_bot_votes(p_room);

    SELECT COALESCE(sum(private.vote_weight(voter_id)), 0) INTO skips FROM public.votes
    WHERE room_id = p_room.id AND round = p_room.round AND target_id IS NULL;

    SELECT votes, array_agg(target_id) INTO top_votes, top_targets
    FROM (
        SELECT target_id, sum(private.vote_weight(voter_id)) AS votes FROM public.votes
        WHERE room_id = p_room.id AND round = p_room.round AND target_id IS NOT NULL
        GROUP BY target_id
    ) AS tally
    GROUP BY votes
    ORDER BY votes DESC
    LIMIT 1;

    -- The rule of the day, in a room that plays with village events
    IF day_event = 'dayNoPass' THEN
        skips := 0;
    ELSIF day_event = 'dayLot' THEN
        SELECT ARRAY[id] INTO top_targets FROM unnest(top_targets) AS id ORDER BY random() LIMIT 1;
    ELSIF day_event = 'dayMajority' AND top_votes * 2 <= (
        SELECT sum(private.vote_weight(id)) FROM public.players WHERE room_id = p_room.id AND is_alive
    ) THEN
        top_targets := NULL;
    END IF;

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

        -- The Jester wanted this, and wins alone
        IF executed.role = 'Jester' THEN
            UPDATE public.rooms SET status = 'ended', winner = 'jester', updated_at = now() WHERE id = p_room.id;
            RETURN;
        END IF;
    END IF;

    PERFORM private.after_deaths(p_room.id, ARRAY[executed.id], 'night');
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;
