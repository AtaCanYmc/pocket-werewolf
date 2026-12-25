-- The house rule of a trial: two players accuse someone, who speaks for 30 seconds, and the
-- others judge. settings.trial turns it on, and settings.court says how far it is.

-- Whom a bot wants dead: a known enemy, else one of the players it does not know to
-- be a friend. That is a guess, which leans towards those who already have votes
-- and, unless the room plays with easy bots, towards the most suspicious. At night
-- the killers prefer the least suspicious instead, as the village may do the rest.
-- So does the Jester, who gains by looking like a wolf.
-- Anonymous votes tell a bot nothing. The pack also likes to attack a known Mayor.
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
      AND (r.status <> 'voting' OR r.settings->'court'->>'acquitted' IS DISTINCT FROM p.id::text)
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

-- Whether a bot finds the accused guilty: by what it knows, else by what was said and by
-- earlier votes. Whoever accused stands by it. In doubt it leans towards guilty.
CREATE OR REPLACE FUNCTION private.bot_condemns(p_bot public.players, p_accused public.players)
RETURNS boolean AS $$
    SELECT CASE
        WHEN p_accused.id = p_bot.lover_id THEN false -- It would die with them
        WHEN k.is_friend IS NOT NULL THEN NOT k.is_friend
        WHEN r.settings->'court'->'accusers' ? p_bot.id::text THEN true
        ELSE random() * 2 - 0.8 + private.claims_about(p_bot, p_accused) + CASE
            WHEN r.settings->>'botLevel' = 'easy' OR COALESCE((r.settings->>'anonymousVoting')::boolean, false) THEN 0
            ELSE private.suspicion(p_accused)
        END > 0
    END
    FROM public.rooms r
    LEFT JOIN private.bot_knows(p_bot) k ON k.player_id = p_accused.id
    WHERE r.id = p_bot.room_id
    ORDER BY k.is_friend
    LIMIT 1;
$$ LANGUAGE sql VOLATILE SET search_path = public, pg_temp;

-- Votes of the bots that have not voted yet, one after the other. Bots that know an
-- enemy go first, so that the others can follow them.
CREATE OR REPLACE FUNCTION private.cast_bot_votes(p_room public.rooms)
RETURNS void AS $$
DECLARE
    bot public.players;
    accused public.players;
BEGIN
    IF p_room.settings->'court'->>'stage' = 'verdict' THEN
        SELECT * INTO accused FROM public.players WHERE id::text = p_room.settings->'court'->>'accused';
    END IF;
    FOR bot IN
        SELECT * FROM public.players p
        WHERE p.room_id = p_room.id AND p.is_bot AND p.is_alive AND p.id IS DISTINCT FROM accused.id AND NOT EXISTS (
            SELECT 1 FROM public.votes v WHERE v.voter_id = p.id AND v.round = p_room.round
        )
        ORDER BY EXISTS (
            SELECT 1 FROM private.bot_knows(p) k JOIN public.players enemy ON enemy.id = k.player_id
            WHERE enemy.is_alive AND NOT k.is_friend
        ) DESC, random()
    LOOP
        INSERT INTO public.votes (room_id, round, voter_id, target_id)
        VALUES (p_room.id, p_room.round, bot.id, CASE
            WHEN accused.id IS NULL THEN private.bot_target(bot)
            WHEN private.bot_condemns(bot, accused) THEN accused.id
        END);
        -- Two bots that agree are enough for a trial, and the others then judge
        IF private.open_trial(p_room.id) THEN
            RETURN;
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Lets the bots do what the current phase waits for. They vote after the people,
-- who can this way lead the vote. A dead bot Hunter shoots. Safe to call again.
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
    ELSIF room.status = 'voting' AND room.settings->'court'->>'stage' = 'defence' THEN
        -- A bot has nothing to say, and neither has an accused who left
        IF EXISTS (SELECT 1 FROM public.players WHERE id::text = room.settings->'court'->>'accused' AND is_bot) THEN
            PERFORM private.open_verdict(p_room_id);
        END IF;
    ELSIF room.status = 'voting' AND NOT EXISTS (
        SELECT 1 FROM public.players p
        WHERE p.room_id = p_room_id AND p.is_alive AND NOT p.is_bot
          AND p.id::text IS DISTINCT FROM room.settings->'court'->>'accused'
          AND NOT EXISTS (SELECT 1 FROM public.votes v WHERE v.voter_id = p.id AND v.round = room.round)
    ) THEN
        PERFORM private.cast_bot_votes(room);
    END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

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
    IF NEW.status = 'voting' AND NEW.settings ? 'condemned' THEN
        seconds := LEAST(seconds, 45);
    ELSIF NEW.status = 'voting' AND NEW.settings->'court'->>'stage' = 'defence' THEN
        seconds := LEAST(seconds, 30);
    END IF;
    NEW.phase_timer_seconds := seconds;
    NEW.phase_end_time := CASE WHEN seconds > 0 THEN clock_timestamp() + make_interval(secs => seconds) END;
    NEW.is_timer_paused := false;
    NEW.timer_remaining_ms := 0;
    RETURN NEW;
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
        -- The last word is short
        OR (NEW.status = 'voting' AND NEW.settings ? 'condemned' AND NOT OLD.settings ? 'condemned')
        -- Each stage of a trial has its own time
        OR (NEW.status = 'voting' AND NEW.settings ? 'court' AND OLD.settings->'court' IS DISTINCT FROM NEW.settings->'court')
    )
    EXECUTE FUNCTION private.start_phase_timer();

CREATE OR REPLACE FUNCTION public.update_settings(p_room_id uuid, p_changes jsonb)
RETURNS void AS $$
BEGIN
    PERFORM private.require_lobby(private.lock_room_as_host(p_room_id));
    UPDATE public.rooms
    SET settings = settings || (p_changes - 'pendingHunter' - 'dayEvent' - 'nightEvent' - 'runoff' - 'condemned' - 'court'), updated_at = now()
    WHERE id = p_room_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Deals the deck and opens the role reveal. After a finished game this is the
-- rematch: same players, same deck, same settings.
CREATE OR REPLACE FUNCTION public.start_game(p_room_id uuid)
RETURNS void AS $$
DECLARE
    room public.rooms := private.lock_room_as_host(p_room_id);
    dealt text[];
    player_count int;
    middle int := CASE WHEN room.settings->>'mode' = 'one_night'
        AND (room.settings->>'middleCards')::boolean THEN 3 ELSE 0 END;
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
    IF COALESCE(cardinality(dealt), 0) <> player_count + middle THEN
        IF middle > 0 THEN
            RAISE EXCEPTION 'The deck must have one role per player and three more for the middle.';
        END IF;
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

    DELETE FROM private.middle_cards WHERE room_id = p_room_id;
    IF middle > 0 THEN
        INSERT INTO private.middle_cards (room_id, roles) VALUES (p_room_id, dealt[player_count + 1:]);
    END IF;

    DELETE FROM public.night_actions WHERE room_id = p_room_id;
    DELETE FROM public.votes WHERE room_id = p_room_id;
    DELETE FROM public.game_logs WHERE room_id = p_room_id;
    PERFORM private.add_log(p_room_id, 1, 'A new game has begun. Roles have been distributed!', 'info',
        jsonb_build_object('key', 'gameStarted'));

    UPDATE public.rooms
    SET status = 'role_reveal', round = 1, winner = NULL,
        settings = settings - 'pendingHunter' - 'dayEvent' - 'nightEvent' - 'runoff' - 'condemned' - 'court', updated_at = now()
    WHERE id = p_room_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.open_voting(p_room public.rooms)
RETURNS void AS $$
DECLARE
    -- The house rule of a trial. One Night has a single vote, and two players cannot accuse
    -- a third. After three rounds without a death, the usual vote decides: it can end a tie.
    has_trial boolean := COALESCE((p_room.settings->>'trial')::boolean, false)
        AND p_room.settings->>'mode' IS DISTINCT FROM 'one_night'
        AND (SELECT count(*) FROM public.players WHERE room_id = p_room.id AND is_alive) > 2
        AND p_room.round <= 3 + COALESCE((
            SELECT max(death_round) FROM public.players WHERE room_id = p_room.id
        ), 0);
BEGIN
    IF has_trial THEN
        PERFORM private.add_log(p_room.id, p_room.round,
            '⚖️ The court is open. Who is accused by two players stands trial.', 'info',
            jsonb_build_object('key', 'courtOpens'));
    ELSE
        PERFORM private.add_log(p_room.id, p_room.round,
            'Voting has begun! Cast your vote on the suspect.', 'info',
            jsonb_build_object('key', 'votingOpens'));
    END IF;
    UPDATE public.rooms SET status = 'voting', updated_at = now(),
        settings = CASE WHEN has_trial THEN settings || '{"court": {"stage": "accusing"}}' ELSE settings END
    WHERE id = p_room.id;
    PERFORM private.play_bots(p_room.id);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Announces a rule for this 'day' or 'night', never the same one twice in a row. A day's
-- rule changes the vote, in apply_votes(). A night's rule only changes how the night
-- ends, in apply_night(), so that nobody's screen or choices differ from other nights.
CREATE OR REPLACE FUNCTION private.pick_event(p_room_id uuid, p_time text)
RETURNS void AS $$
DECLARE
    room public.rooms;
    picked record;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;

    SELECT * INTO picked FROM (VALUES
        ('day', jsonb_build_object('key', 'dayMajority'),
            '📜 By decree, only a majority of the living can execute someone today.'),
        ('day', jsonb_build_object('key', 'dayNoPass'),
            '🔥 The village is furious: passes do not count today.'),
        ('day', jsonb_build_object('key', 'dayLot'),
            '🎲 Fate decides: a tie is broken by lot today.'),
        ('night', jsonb_build_object('key', 'nightTruce'),
            '🕯️ Holy night: neither the wolves nor a Serial Killer can kill tonight.'),
        ('night', jsonb_build_object('key', 'nightBloodMoon'),
            '🌕 Blood moon: nobody can be healed tonight.'),
        ('night', jsonb_build_object('key', 'nightSnow'),
            '❄️ It is snowing: the tracks will show in the morning how many on the wolves'' side still live.')
    ) AS choices (time_of_day, event, message)
    WHERE time_of_day = p_time AND event->>'key' IS DISTINCT FROM room.settings->>(p_time || 'Event')
      -- A trial has no passes
      AND NOT (event->>'key' = 'dayNoPass' AND COALESCE((room.settings->>'trial')::boolean, false))
    ORDER BY random()
    LIMIT 1;

    UPDATE public.rooms SET settings = settings || jsonb_build_object(p_time || 'Event', picked.event->>'key')
    WHERE id = p_room_id;
    PERFORM private.add_log(p_room_id, room.round, picked.message, 'info', picked.event);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Casts, changes or (p_retract) removes the caller's vote. A NULL target skips.
CREATE OR REPLACE FUNCTION public.submit_vote(p_room_id uuid, p_target_id uuid, p_retract boolean DEFAULT false)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    room public.rooms;
    court jsonb;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    court := room.settings->'court';
    IF room.status <> 'voting' OR room.settings ? 'condemned' OR court->>'stage' = 'defence'
       OR court->>'accused' = caller.id::text THEN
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
          -- In a trial, first an accusation of someone else who was not acquitted today, then
          -- the verdict: the accused for guilty, nobody for innocent
          AND CASE court->>'stage'
              WHEN 'accusing' THEN id <> caller.id AND id::text IS DISTINCT FROM court->>'acquitted'
              WHEN 'verdict' THEN id::text = court->>'accused'
              ELSE true
          END
    ) THEN
        RAISE EXCEPTION 'You cannot choose this player.';
    END IF;

    INSERT INTO public.votes (room_id, round, voter_id, target_id)
    VALUES (p_room_id, room.round, caller.id, p_target_id)
    ON CONFLICT (room_id, round, voter_id) DO UPDATE SET target_id = EXCLUDED.target_id;
    PERFORM private.open_trial(p_room_id);
    PERFORM private.play_bots(p_room_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Puts on trial whom two players accuse. Returns whether it did.
CREATE OR REPLACE FUNCTION private.open_trial(p_room_id uuid)
RETURNS boolean AS $$
DECLARE
    room public.rooms;
    accused public.players;
    accusers jsonb;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    IF room.status <> 'voting' OR room.settings->'court'->>'stage' IS DISTINCT FROM 'accusing' THEN
        RETURN false;
    END IF;
    SELECT * INTO accused FROM public.players WHERE id = (
        SELECT target_id FROM public.votes
        WHERE room_id = p_room_id AND round = room.round AND target_id IS NOT NULL
        GROUP BY target_id HAVING count(*) > 1 LIMIT 1
    );
    IF accused.id IS NULL THEN
        RETURN false;
    END IF;

    SELECT jsonb_agg(voter_id) INTO accusers FROM public.votes
    WHERE room_id = p_room_id AND round = room.round AND target_id = accused.id;
    PERFORM private.add_log(p_room_id, room.round,
        format('⚖️ %s stands trial, accused by %s.', accused.name, names), 'lynch',
        jsonb_build_object('key', 'accused', 'player', accused.name, 'players', names))
    FROM (
        SELECT string_agg(name, ', ' ORDER BY name) AS names FROM public.players WHERE accusers ? id::text
    ) AS voices;
    DELETE FROM public.votes WHERE room_id = p_room_id AND round = room.round;
    UPDATE public.rooms SET updated_at = now(), settings = jsonb_set(settings, '{court}',
        settings->'court' || jsonb_build_object('stage', 'defence', 'accused', accused.id, 'accusers', accusers))
    WHERE id = p_room_id;
    PERFORM private.play_bots(p_room_id);
    RETURN true;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- The accused has spoken, and the others judge.
CREATE OR REPLACE FUNCTION private.open_verdict(p_room_id uuid)
RETURNS void AS $$
BEGIN
    PERFORM private.add_log(p_room_id, r.round, format('⚖️ The village judges %s: guilty or innocent?', p.name), 'info',
        jsonb_build_object('key', 'verdictOpens', 'player', p.name))
    FROM public.rooms r JOIN public.players p ON p.id::text = r.settings->'court'->>'accused'
    WHERE r.id = p_room_id;
    UPDATE public.rooms SET updated_at = now(), settings = jsonb_set(settings, '{court,stage}', '"verdict"')
    WHERE id = p_room_id;
    PERFORM private.play_bots(p_room_id);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Ends the current stage of the court.
CREATE OR REPLACE FUNCTION private.apply_court(p_room public.rooms)
RETURNS void AS $$
DECLARE
    court jsonb := p_room.settings->'court';
    accused public.players;
    guilty int;
    innocent int;
    is_guilty boolean;
    day_event text := p_room.settings->>'dayEvent';
BEGIN
    IF court->>'stage' = 'defence' THEN
        PERFORM private.open_verdict(p_room.id);
        RETURN;
    END IF;

    -- Time can run out before the people have voted
    PERFORM private.cast_bot_votes(p_room);

    IF court->>'stage' = 'accusing' THEN
        IF (SELECT settings->'court'->>'stage' FROM public.rooms WHERE id = p_room.id) IS DISTINCT FROM 'accusing' THEN
            RETURN; -- The bots brought someone to trial
        END IF;
        PERFORM private.add_log(p_room.id, p_room.round,
            '⚖️ No accusation found a second voice. No one was executed today!', 'lynch',
            jsonb_build_object('key', 'noTrial'));
    ELSE
        SELECT * INTO accused FROM public.players WHERE id::text = court->>'accused';
        SELECT COALESCE(sum(private.vote_weight(voter_id)) FILTER (WHERE target_id IS NOT NULL), 0),
               COALESCE(sum(private.vote_weight(voter_id)) FILTER (WHERE target_id IS NULL), 0)
        INTO guilty, innocent
        FROM public.votes WHERE room_id = p_room.id AND round = p_room.round;

        is_guilty := guilty > innocent;
        IF day_event = 'dayLot' AND guilty = innocent AND guilty > 0 THEN
            is_guilty := random() < 0.5;
        ELSIF day_event = 'dayMajority' THEN
            is_guilty := guilty * 2 > (
                SELECT sum(private.vote_weight(id)) FROM public.players WHERE room_id = p_room.id AND is_alive
            );
        END IF;

        IF is_guilty THEN
            UPDATE public.rooms SET settings = settings - 'court' WHERE id = p_room.id;
            PERFORM private.condemn(p_room.id, accused.id);
            RETURN;
        END IF;
        PERFORM private.add_log(p_room.id, p_room.round,
            format('⚖️ %s was acquitted (guilty: %s, innocent: %s).', accused.name, guilty, innocent), 'lynch',
            jsonb_build_object('key', 'acquitted', 'player', accused.name, 'votes', guilty, 'count', innocent));
        IF NOT court ? 'acquitted' THEN
            DELETE FROM public.votes WHERE room_id = p_room.id AND round = p_room.round;
            UPDATE public.rooms SET updated_at = now(), settings = jsonb_set(settings, '{court}',
                jsonb_build_object('stage', 'accusing', 'acquitted', accused.id))
            WHERE id = p_room.id;
            PERFORM private.play_bots(p_room.id);
            RETURN;
        END IF;
    END IF;

    UPDATE public.rooms SET settings = settings - 'court' WHERE id = p_room.id;
    PERFORM private.after_deaths(p_room.id, ARRAY[]::uuid[], 'night');
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Executes a player, after the house rule of a last word if the room plays with it. The
-- votes stay, and apply_votes() runs again after the last word. A bot has none.
CREATE OR REPLACE FUNCTION private.condemn(p_room_id uuid, p_player_id uuid)
RETURNS void AS $$
BEGIN
    IF (SELECT (settings->>'lastWord')::boolean FROM public.rooms WHERE id = p_room_id)
        AND EXISTS (SELECT 1 FROM public.players WHERE id = p_player_id AND NOT is_bot) THEN
        UPDATE public.rooms
        SET settings = settings || jsonb_build_object('condemned', p_player_id), updated_at = now()
        WHERE id = p_room_id;
    ELSE
        PERFORM private.execute_player(p_room_id, p_player_id);
    END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Counts the votes cast so far and executes the result.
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
    IF p_room.settings ? 'court' THEN
        PERFORM private.apply_court(p_room);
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
        PERFORM private.condemn(p_room.id, top_targets[1]);
        RETURN;
    END IF;

    PERFORM private.after_deaths(p_room.id, ARRAY[]::uuid[], 'night');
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

    IF NOT room.settings ? 'condemned' AND room.settings->'court'->>'stage' IS DISTINCT FROM 'defence' AND EXISTS (
        SELECT 1 FROM public.players p
        WHERE p.room_id = p_room_id AND p.is_alive
          AND p.id::text IS DISTINCT FROM room.settings->'court'->>'accused'
          AND NOT EXISTS (SELECT 1 FROM public.votes v WHERE v.voter_id = p.id AND v.round = room.round)
    ) THEN
        RAISE EXCEPTION 'Some players have not voted yet.';
    END IF;

    PERFORM private.apply_votes(room);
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
                    OR p.is_revealed -- The dead, if the room shows their roles, and a known Mayor
                    OR (hunts AND private.in_pack(p.role))
                    OR (caller.role = 'KnowingMinion' AND (private.in_pack(p.role) OR p.role = 'DreamWolf'))
                THEN CASE
                    -- The pack must not know who will turn on it
                    WHEN p.role = 'WhiteWolf' AND p.id <> caller.id AND NOT p.is_revealed AND room.status <> 'ended'
                    THEN '{"role": "Werewolf"}'::jsonb ELSE '{}'::jsonb END
                ELSE '{"role": null, "team": null}'::jsonb END
                || CASE WHEN p.id = caller.id
                THEN '{}'::jsonb ELSE '{"witch_used_save": null, "witch_used_kill": null}'::jsonb END
                || CASE WHEN p.id = caller.id OR room.status = 'ended'
                THEN '{}'::jsonb ELSE '{"lover_id": null, "turned_from": null, "in_jail": null}'::jsonb END
                || jsonb_build_object('is_away', private.is_away(p))
                || COALESCE((
                    SELECT jsonb_build_object('games', s.games, 'wins', s.wins) FROM private.room_scores s
                    WHERE s.room_id = p_room_id AND s.session_id = p.session_id
                ), '{}')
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
                -- An accusation is made out loud, as it needs a second voice. The verdict stays secret.
                OR (room.status = 'voting' AND room.settings->'court'->>'stage' = 'accusing' AND v.round = room.round)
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
                -- The Medium hears the dead, but cannot answer them
                OR (l.target_role = 'Ghost' AND (NOT caller.is_alive OR caller.role = 'Medium'))
            )
        ),

        'middle_cards', CASE
            WHEN room.status = 'ended' THEN (SELECT to_jsonb(roles) FROM private.middle_cards WHERE room_id = p_room_id)
        END,

        'can_hunt', hunts,

        -- Whom the Witch can still save tonight, not who is attacking them, and whom an Alpha Wolf can turn
        'pack_target_id', CASE
            WHEN room.status = 'night' AND caller.is_alive
                AND (caller.role = 'AlphaWolf' OR caller.role = 'Witch' AND NOT caller.witch_used_save)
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

CREATE OR REPLACE FUNCTION public.schema_version()
RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path = '' AS
$$ SELECT 20261226040000 $$;

GRANT EXECUTE ON FUNCTION public.schema_version() TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
