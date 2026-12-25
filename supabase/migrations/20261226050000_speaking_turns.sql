-- The house rule of speaking turns: by day the living speak one by one before everybody may
-- talk. settings.speakingTurns turns it on, and settings.speakers has who has yet to speak.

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
        -- The speaker left. A bot does not speak.
        IF EXISTS (SELECT 1 FROM public.players WHERE id::text = room.settings->'speakers'->>0 AND is_bot) THEN
            PERFORM private.next_speaker(room);
        END IF;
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
    ELSIF NEW.status = 'day' AND NEW.settings ? 'speakers' THEN
        -- Each turn has its own time, also in a game without time limits
        seconds := 45;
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
        -- Someone else speaks, or the turns are over
        OR (NEW.status = 'day' AND OLD.settings->'speakers' IS DISTINCT FROM NEW.settings->'speakers')
    )
    EXECUTE FUNCTION private.start_phase_timer();

CREATE OR REPLACE FUNCTION public.update_settings(p_room_id uuid, p_changes jsonb)
RETURNS void AS $$
BEGIN
    PERFORM private.require_lobby(private.lock_room_as_host(p_room_id));
    UPDATE public.rooms
    SET settings = settings || (p_changes - 'pendingHunter' - 'dayEvent' - 'nightEvent' - 'runoff' - 'condemned' - 'court' - 'speakers'), updated_at = now()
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
        settings = settings - 'pendingHunter' - 'dayEvent' - 'nightEvent' - 'runoff' - 'condemned' - 'court' - 'speakers', updated_at = now()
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
        settings = (settings - 'speakers') || CASE WHEN has_trial THEN '{"court": {"stage": "accusing"}}'::jsonb ELSE '{}' END
    WHERE id = p_room.id;
    PERFORM private.play_bots(p_room.id);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- The house rule of speaking turns: gives the word to the next one, or to everybody
-- after the last one. The clock of the day starts again each time.
CREATE OR REPLACE FUNCTION private.next_speaker(p_room public.rooms)
RETURNS void AS $$
    UPDATE public.rooms
    SET settings = (settings - 'speakers') || COALESCE((
        SELECT jsonb_build_object('speakers', jsonb_agg(p.id ORDER BY turn.place))
        FROM jsonb_array_elements_text(p_room.settings->'speakers') WITH ORDINALITY AS turn(id, place)
        JOIN public.players p ON p.id::text = turn.id
        WHERE turn.place > 1 AND p.is_alive AND NOT p.is_bot
        HAVING count(*) > 0
    ), '{}'), updated_at = now()
    WHERE id = p_room.id;
$$ LANGUAGE sql SET search_path = public, pg_temp;

-- Ends the turn of a speaker. Does nothing if someone else is speaking by now, so that
-- a call that is sent twice does not take the word from the next one.
CREATE OR REPLACE FUNCTION public.end_turn(p_room_id uuid, p_speaker_id uuid)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    room public.rooms;
BEGIN
    IF caller.id IS DISTINCT FROM p_speaker_id AND NOT caller.is_host THEN
        RAISE EXCEPTION 'Only the speaker or the host can end this turn.';
    END IF;
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    IF room.status = 'day' AND room.settings->'speakers'->>0 = p_speaker_id::text THEN
        PERFORM private.next_speaker(room);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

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
            IF (room.settings->>'villageEvents')::boolean THEN
                PERFORM private.pick_event(p_room_id, 'day');
            END IF;
            IF room.settings->>'nightEvent' = 'nightSnow' THEN
                PERFORM private.add_log(p_room_id, room.round,
                    format('❄️ Tracks in the snow: %s on the wolves'' side still live.', evil_alive), 'info',
                    jsonb_build_object('key', 'snowTracks', 'count', evil_alive))
                FROM (
                    SELECT count(*) AS evil_alive FROM public.players
                    WHERE room_id = p_room_id AND is_alive AND team = 'evil'
                ) AS tracks;
            END IF;
            -- With the house rule of speaking turns, the living people speak one by one before
            -- everybody may talk. Another one begins each day. Bots do not speak.
            UPDATE public.rooms
            SET status = 'day', updated_at = now(), settings = (settings - 'speakers') || COALESCE((
                SELECT jsonb_build_object('speakers', jsonb_agg(id ORDER BY (seat + people - room.round % people) % people))
                FROM (
                    SELECT id, row_number() OVER (ORDER BY joined_at, id) AS seat, count(*) OVER () AS people
                    FROM public.players
                    WHERE room_id = p_room_id AND is_alive AND NOT is_bot
                ) AS seats
                WHERE (room.settings->>'speakingTurns')::boolean
                HAVING count(*) > 1
            ), '{}')
            WHERE id = p_room_id;
            PERFORM private.play_bots(p_room_id);
        WHEN 'day' THEN
            PERFORM private.open_voting(room);
        ELSE
            RAISE EXCEPTION 'The % phase cannot be skipped.', p_from;
    END CASE;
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
        WHEN 'day' THEN
            IF room.settings ? 'speakers' THEN
                PERFORM private.next_speaker(room);
            ELSE
                PERFORM private.open_voting(room);
            END IF;
        WHEN 'voting' THEN PERFORM private.apply_votes(room);
        WHEN 'hunter_shot' THEN PERFORM private.apply_hunter_shot(room, NULL);
        ELSE NULL;
    END CASE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.end_turn(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.end_turn(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.schema_version()
RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path = '' AS
$$ SELECT 20261226050000 $$;

GRANT EXECUTE ON FUNCTION public.schema_version() TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
