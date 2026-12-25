-- A house rule: whom the village condemns may say one sentence before the execution.

CREATE OR REPLACE FUNCTION private.execute_player(p_room_id uuid, p_player_id uuid)
RETURNS void AS $$
DECLARE
    room public.rooms;
    executed public.players;
    role_suffix text;
BEGIN
    UPDATE public.rooms SET settings = settings - 'condemned' WHERE id = p_room_id RETURNING * INTO room;
    SELECT * INTO executed FROM public.players WHERE id = p_player_id AND room_id = p_room_id;
    role_suffix := private.kill_player(executed.id, 'lynched');
    PERFORM private.add_log(p_room_id, room.round,
        format('⚖️ The village made its decision: %s%s was executed!', executed.name, role_suffix), 'lynch',
        jsonb_build_object('key', 'executed',
            'player', executed.name, 'role', (SELECT role FROM public.players WHERE id = executed.id AND is_revealed)));

    -- The Jester wanted this, and wins alone
    IF executed.role = 'Jester' THEN
        UPDATE public.rooms SET status = 'ended', winner = 'jester', updated_at = now() WHERE id = p_room_id;
    ELSE
        PERFORM private.after_deaths(p_room_id, ARRAY[executed.id], 'night');
    END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.apply_votes(p_room public.rooms)
RETURNS void AS $$
DECLARE
    skips int;
    top_votes int;
    top_targets uuid[];
    day_event text := p_room.settings->>'dayEvent';
BEGIN
    IF p_room.settings ? 'condemned' THEN
        PERFORM private.execute_player(p_room.id, (p_room.settings->>'condemned')::uuid);
        RETURN;
    END IF;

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

    -- The house rule of a second vote, once a day, between those who were tied
    IF cardinality(top_targets) > 1 AND top_votes > skips
        AND (p_room.settings->>'runoffVote')::boolean AND NOT p_room.settings ? 'runoff' THEN
        DELETE FROM public.votes WHERE room_id = p_room.id AND round = p_room.round;
        PERFORM private.add_log(p_room.id, p_room.round,
            format('⚖️ A tie! The village votes again, only between %s.', names), 'lynch',
            jsonb_build_object('key', 'runoff', 'players', names))
        FROM (
            SELECT string_agg(name, ', ' ORDER BY name) AS names FROM public.players WHERE id = ANY(top_targets)
        ) AS tied;
        UPDATE public.rooms
        SET settings = settings || jsonb_build_object('runoff', to_jsonb(top_targets)), updated_at = now()
        WHERE id = p_room.id;
        PERFORM private.play_bots(p_room.id);
        RETURN;
    END IF;
    UPDATE public.rooms SET settings = settings - 'runoff' WHERE id = p_room.id AND settings ? 'runoff';

    -- With nobody left who kills at night, the same tie could come back forever. Two
    -- lovers against the Mayor are enough. After three rounds without a death, fate decides.
    IF cardinality(top_targets) > 1 AND top_votes > skips AND p_room.round > 3 + COALESCE((
        SELECT max(death_round) FROM public.players WHERE room_id = p_room.id
    ), 0) THEN
        PERFORM private.add_log(p_room.id, p_room.round,
            '🎲 Nobody has died for three rounds, so fate breaks the tie.', 'lynch',
            jsonb_build_object('key', 'stalemate'));
        SELECT ARRAY[id] INTO top_targets FROM unnest(top_targets) AS id ORDER BY random() LIMIT 1;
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
        -- The house rule of a last word. The votes stay, and this function runs again after it.
        IF (p_room.settings->>'lastWord')::boolean AND EXISTS (
            SELECT 1 FROM public.players WHERE id = top_targets[1] AND NOT is_bot
        ) THEN
            UPDATE public.rooms
            SET settings = settings || jsonb_build_object('condemned', top_targets[1]), updated_at = now()
            WHERE id = p_room.id;
        ELSE
            PERFORM private.execute_player(p_room.id, top_targets[1]);
        END IF;
        RETURN;
    END IF;

    PERFORM private.after_deaths(p_room.id, ARRAY[]::uuid[], 'night');
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.play_bots(p_room_id uuid)
RETURNS void AS $$
DECLARE
    room public.rooms;
    hunter public.players;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;

    IF room.status = 'night' THEN
        PERFORM private.play_bot_night(room);
    ELSIF room.status = 'day' THEN
        -- A bot Mayor comes forward on the second day, or on the only one
        PERFORM private.announce_mayor(p) FROM public.players p
        WHERE p.room_id = p_room_id AND p.is_bot AND p.is_alive AND p.role = 'Mayor' AND NOT p.is_revealed
          AND (room.round > 1 OR room.settings->>'mode' = 'one_night');
        PERFORM private.bots_talk(room);
    ELSIF room.status = 'hunter_shot' THEN
        SELECT * INTO hunter FROM public.players
        WHERE room_id = p_room_id AND is_bot AND id::text = room.settings->'pendingHunter'->>'hunterId';
        IF hunter.id IS NOT NULL THEN
            PERFORM private.apply_hunter_shot(room, private.bot_target(hunter));
        END IF;
    ELSIF room.status = 'voting' AND room.settings ? 'condemned' THEN
        -- The condemned left. A bot has no last word.
        IF EXISTS (SELECT 1 FROM public.players WHERE id::text = room.settings->>'condemned' AND is_bot) THEN
            PERFORM private.execute_player(p_room_id, (room.settings->>'condemned')::uuid);
        END IF;
    ELSIF room.status = 'voting' AND NOT EXISTS (
        SELECT 1 FROM public.players p
        WHERE p.room_id = p_room_id AND p.is_alive AND NOT p.is_bot
          AND NOT EXISTS (SELECT 1 FROM public.votes v WHERE v.voter_id = p.id AND v.round = room.round)
    ) THEN
        PERFORM private.cast_bot_votes(room);
    END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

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
    IF NEW.status = 'voting' AND NEW.settings ? 'condemned' THEN
        seconds := LEAST(seconds, 45);
    END IF;
    NEW.phase_timer_seconds := seconds;
    NEW.phase_end_time := CASE WHEN seconds > 0 THEN clock_timestamp() + make_interval(secs => seconds) END;
    NEW.is_timer_paused := false;
    NEW.timer_remaining_ms := 0;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.update_settings(p_room_id uuid, p_changes jsonb)
RETURNS void AS $$
BEGIN
    PERFORM private.require_lobby(private.lock_room_as_host(p_room_id));
    UPDATE public.rooms
    SET settings = settings || (p_changes - 'pendingHunter' - 'dayEvent' - 'nightEvent' - 'runoff' - 'condemned'), updated_at = now()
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
    IF room.settings->>'mode' = 'one_night' AND dealt && ARRAY['SerialKiller', 'Jailer', 'WhiteWolf'] THEN
        RAISE EXCEPTION 'The Serial Killer, the Jailer and the White Wolf need more than one night. Take them out of the deck, or play Classic.';
    END IF;

    UPDATE public.players p
    SET role = r.id, team = r.team, is_alive = true, is_revealed = false,
        death_reason = NULL, death_round = NULL,
        witch_used_save = false, witch_used_kill = false, lover_id = NULL, turned_from = NULL, in_jail = false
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
        settings = settings - 'pendingHunter' - 'dayEvent' - 'nightEvent' - 'runoff' - 'condemned', updated_at = now()
    WHERE id = p_room_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.submit_vote(p_room_id uuid, p_target_id uuid, p_retract boolean DEFAULT false)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    room public.rooms;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    IF room.status <> 'voting' OR room.settings ? 'condemned' THEN
        RAISE EXCEPTION 'Voting is not open.';
    END IF;
    IF NOT caller.is_alive THEN
        RAISE EXCEPTION 'Dead players cannot vote.';
    END IF;

    IF p_retract THEN
        DELETE FROM public.votes
        WHERE room_id = p_room_id AND round = room.round AND voter_id = caller.id;
        RETURN;
    END IF;

    IF p_target_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.players WHERE id = p_target_id AND room_id = p_room_id AND is_alive
          -- After a tie, only between those who were tied
          AND (NOT room.settings ? 'runoff' OR room.settings->'runoff' ? id::text)
    ) THEN
        RAISE EXCEPTION 'You cannot choose this player.';
    END IF;

    INSERT INTO public.votes (room_id, round, voter_id, target_id)
    VALUES (p_room_id, room.round, caller.id, p_target_id)
    ON CONFLICT (room_id, round, voter_id) DO UPDATE SET target_id = EXCLUDED.target_id;
    PERFORM private.play_bots(p_room_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.resolve_voting(p_room_id uuid)
RETURNS void AS $$
DECLARE
    room public.rooms := private.lock_room_as_host(p_room_id);
BEGIN
    IF room.status <> 'voting' THEN
        RETURN;
    END IF;

    IF NOT room.settings ? 'condemned' AND EXISTS (
        SELECT 1 FROM public.players p
        WHERE p.room_id = p_room_id AND p.is_alive
          AND NOT EXISTS (SELECT 1 FROM public.votes v WHERE v.voter_id = p.id AND v.round = room.round)
    ) THEN
        RAISE EXCEPTION 'Some players have not voted yet.';
    END IF;

    PERFORM private.apply_votes(room);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.say_last_word(p_room_id uuid, p_words text)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    room public.rooms;
    words text := left(trim(p_words), 140);
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    IF room.status <> 'voting' OR caller.id::text IS DISTINCT FROM room.settings->>'condemned' OR EXISTS (
        SELECT 1 FROM public.game_logs
        WHERE room_id = p_room_id AND round = room.round AND event->>'key' = 'lastWord'
    ) THEN
        RAISE EXCEPTION 'Only the condemned can have a last word, and only one.';
    END IF;
    IF COALESCE(words, '') = '' THEN
        RETURN;
    END IF;
    PERFORM private.add_log(p_room_id, room.round, format('%s: "%s"', caller.name, words), 'lynch',
        jsonb_build_object('key', 'lastWord', 'player', caller.name, 'words', words));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS start_phase_timer ON public.rooms;
CREATE TRIGGER start_phase_timer BEFORE UPDATE ON public.rooms
    FOR EACH ROW WHEN (
        OLD.status IS DISTINCT FROM NEW.status
        -- A shot can break the heart of another Hunter, who then gets the full time
        OR (NEW.status = 'hunter_shot' AND OLD.settings->'pendingHunter' IS DISTINCT FROM NEW.settings->'pendingHunter')
        -- So does the second vote after a tie
        OR (NEW.status = 'voting' AND NEW.settings ? 'runoff' AND NOT OLD.settings ? 'runoff')
        -- The last word is short
        OR (NEW.status = 'voting' AND NEW.settings ? 'condemned' AND NOT OLD.settings ? 'condemned')
    )
    EXECUTE FUNCTION private.start_phase_timer();

REVOKE ALL ON FUNCTION public.say_last_word(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.say_last_word(uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
