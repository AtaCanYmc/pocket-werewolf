-- Two house rules: a first night in which nobody is attacked, and a second vote after a tie.

CREATE OR REPLACE FUNCTION private.start_night(p_room_id uuid, p_round int)
RETURNS void AS $$
DECLARE
    rules jsonb;
BEGIN
    PERFORM private.add_log(p_room_id, p_round,
        format('Night %s falls. The entire village falls into deep sleep...', p_round), 'info',
        jsonb_build_object('key', 'nightFalls'));
    UPDATE public.rooms SET status = 'night', round = p_round, updated_at = now()
    WHERE id = p_room_id;
    PERFORM private.lock_up(p_room_id, p_round - 1);
    SELECT settings INTO rules FROM public.rooms WHERE id = p_room_id;
    IF p_round = 1 AND (rules->>'calmFirstNight')::boolean AND rules->>'mode' IS DISTINCT FROM 'one_night' THEN
        UPDATE public.rooms SET settings = settings || '{"nightEvent": "nightTruce"}' WHERE id = p_room_id;
        PERFORM private.add_log(p_room_id, p_round,
            '🕯️ Holy night: neither the wolves nor a Serial Killer can kill tonight.', 'info',
            jsonb_build_object('key', 'nightTruce'));
    -- The first night is hard enough to follow without a random rule
    ELSIF p_round > 1 AND (rules->>'nightEvents')::boolean THEN
        PERFORM private.pick_event(p_room_id, 'night');
    ELSE
        UPDATE public.rooms SET settings = settings - 'nightEvent' WHERE id = p_room_id AND settings ? 'nightEvent';
    END IF;
    PERFORM private.play_bots(p_room_id);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.bot_target(p_bot public.players)
RETURNS uuid AS $$
    SELECT p.id
    FROM public.players p
    JOIN public.rooms r ON r.id = p.room_id
    LEFT JOIN private.bot_knows(p_bot) k ON k.player_id = p.id
    WHERE p.room_id = p_bot.room_id AND p.is_alive AND p.id <> p_bot.id
      AND p.id IS DISTINCT FROM p_bot.lover_id -- It would die with them
      -- Friends come last, but in a vote a bot chooses one over a pass. The game goes on, so
      -- someone is lying: a Seer finds nothing about a Serial Killer. Passing could go on forever.
      AND (k.is_friend IS NOT TRUE OR r.status = 'voting')
      AND (r.status <> 'voting' OR NOT r.settings ? 'runoff' OR r.settings->'runoff' ? p.id::text)
    ORDER BY k.is_friend IS FALSE DESC, k.is_friend IS TRUE, random() * 2 + private.claims_about(p_bot, p) + CASE
        -- Stands by what it said today
        WHEN EXISTS (
            SELECT 1 FROM public.game_logs l
            WHERE l.room_id = r.id AND l.round = r.round AND l.sender_id = p_bot.id
              AND l.event->>'accused' = p.id::text
        ) THEN 1.5 ELSE 0
    END + CASE
        WHEN COALESCE((r.settings->>'anonymousVoting')::boolean, false) THEN 0
        ELSE (SELECT COALESCE(sum(private.vote_weight(v.voter_id)), 0) FROM public.votes v
              WHERE r.status = 'voting' AND v.round = r.round AND v.target_id = p.id)
            + CASE
                WHEN r.settings->>'botLevel' = 'easy' THEN 0
                -- Old suspicions can make every vote a tie. After three rounds
                -- without a death, start over and follow the others.
                WHEN r.status = 'voting' AND r.round > 3 + COALESCE((
                    SELECT max(death_round) FROM public.players WHERE room_id = r.id
                ), 0) THEN 0
                WHEN r.status = 'night' AND (private.can_hunt(p_bot) OR p_bot.role = 'SerialKiller')
                THEN (p.role = 'Mayor' AND p.is_revealed)::int - private.suspicion(p)
                WHEN p_bot.role = 'Jester' THEN -private.suspicion(p)
                ELSE private.suspicion(p)
            END
    END DESC
    LIMIT 1;
$$ LANGUAGE sql VOLATILE SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.update_settings(p_room_id uuid, p_changes jsonb)
RETURNS void AS $$
BEGIN
    PERFORM private.require_lobby(private.lock_room_as_host(p_room_id));
    UPDATE public.rooms
    SET settings = settings || (p_changes - 'pendingHunter' - 'dayEvent' - 'nightEvent' - 'runoff'), updated_at = now()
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
        settings = settings - 'pendingHunter' - 'dayEvent' - 'nightEvent' - 'runoff', updated_at = now()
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
    IF room.status <> 'voting' THEN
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

DROP TRIGGER IF EXISTS start_phase_timer ON public.rooms;
CREATE TRIGGER start_phase_timer BEFORE UPDATE ON public.rooms
    FOR EACH ROW WHEN (
        OLD.status IS DISTINCT FROM NEW.status
        -- A shot can break the heart of another Hunter, who then gets the full time
        OR (NEW.status = 'hunter_shot' AND OLD.settings->'pendingHunter' IS DISTINCT FROM NEW.settings->'pendingHunter')
        -- So does the second vote after a tie
        OR (NEW.status = 'voting' AND NEW.settings ? 'runoff' AND NOT OLD.settings ? 'runoff')
    )
    EXECUTE FUNCTION private.start_phase_timer();

NOTIFY pgrst, 'reload schema';
