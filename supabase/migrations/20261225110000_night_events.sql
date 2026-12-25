-- Events that change the night, as an option next to the village events of the day.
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
    ORDER BY random()
    LIMIT 1;

    UPDATE public.rooms SET settings = settings || jsonb_build_object(p_time || 'Event', picked.event->>'key')
    WHERE id = p_room_id;
    PERFORM private.add_log(p_room_id, room.round, picked.message, 'info', picked.event);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.start_night(p_room_id uuid, p_round int)
RETURNS void AS $$
BEGIN
    PERFORM private.add_log(p_room_id, p_round,
        format('Night %s falls. The entire village falls into deep sleep...', p_round), 'info',
        jsonb_build_object('key', 'nightFalls'));
    UPDATE public.rooms SET status = 'night', round = p_round, updated_at = now()
    WHERE id = p_room_id;
    -- The first night is hard enough to follow without a special rule
    IF p_round > 1 AND (SELECT (settings->>'nightEvents')::boolean FROM public.rooms WHERE id = p_room_id) THEN
        PERFORM private.pick_event(p_room_id, 'night');
    END IF;
    PERFORM private.play_bots(p_room_id);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.play_bot_witches(p_room public.rooms)
RETURNS void AS $$
DECLARE
    bot public.players;
    victim constant uuid := private.pack_target(p_room.id, p_room.round);
BEGIN
    FOR bot IN
        SELECT * FROM public.players p
        WHERE p.room_id = p_room.id AND p.is_bot AND p.is_alive AND p.role = 'Witch'
          -- A person may have used a potion tonight before the bot took the seat
          AND NOT EXISTS (
              SELECT 1 FROM public.night_actions a WHERE a.actor_id = p.id AND a.round = p_room.round
          )
    LOOP
        IF victim IS NOT NULL AND NOT bot.witch_used_save
            AND COALESCE(p_room.settings->>'nightEvent', '') NOT IN ('nightTruce', 'nightBloodMoon') AND (victim = bot.id OR random() < 0.5) THEN
            PERFORM private.take_night_action(bot, 'witch_heal', victim);
        ELSIF p_room.round > 1 AND NOT bot.witch_used_kill AND random() < 0.25 THEN
            PERFORM private.take_night_action(bot, 'witch_kill', private.bot_target(bot));
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.apply_night(p_room public.rooms)
RETURNS void AS $$
DECLARE
    attack record;
    prey uuid;
    healed uuid[];
    poison_target uuid;
    dead uuid[] := '{}';
    victim record;
    couple record;
    is_truce constant boolean := COALESCE(p_room.settings->>'nightEvent' = 'nightTruce', false);
    is_blood_moon constant boolean := COALESCE(p_room.settings->>'nightEvent' = 'nightBloodMoon', false);
BEGIN
    PERFORM private.play_bot_witches(p_room);

    -- Before anyone dies, as love can already kill tonight. With several Cupids, nobody
    -- is linked twice.
    FOR couple IN
        SELECT array_agg(target_id) AS ids FROM public.night_actions
        WHERE room_id = p_room.id AND round = p_room.round
          AND action_type = 'cupid_link' AND target_id IS NOT NULL
        GROUP BY actor_id
        ORDER BY min(created_at), actor_id
    LOOP
        UPDATE public.players
        SET lover_id = CASE WHEN id = couple.ids[1] THEN couple.ids[2] ELSE couple.ids[1] END
        WHERE id = ANY(couple.ids) AND NOT EXISTS (
            SELECT 1 FROM public.players WHERE id = ANY(couple.ids) AND lover_id IS NOT NULL
        );
    END LOOP;

    SELECT target_id INTO poison_target FROM public.night_actions
    WHERE room_id = p_room.id AND round = p_room.round
      AND action_type = 'witch_kill' AND target_id IS NOT NULL
    LIMIT 1;

    SELECT COALESCE(array_agg(target_id), '{}') INTO healed FROM public.night_actions
    WHERE room_id = p_room.id AND round = p_room.round
      AND action_type IN ('doctor_heal', 'witch_heal') AND target_id IS NOT NULL AND NOT is_blood_moon;

    -- First the pack attacks, then every Serial Killer
    FOR attack IN
        SELECT target_id, reason FROM (
            SELECT private.pack_target(p_room.id, p_room.round) AS target_id, 'night_kill' AS reason, NULL::timestamptz AS created_at
            UNION ALL
            SELECT target_id, 'serial_kill', created_at FROM public.night_actions
            WHERE room_id = p_room.id AND round = p_room.round AND action_type = 'serial_kill'
        ) AS attacks
        WHERE target_id IS NOT NULL AND NOT is_truce
        ORDER BY reason = 'serial_kill', created_at, target_id
    LOOP
        CONTINUE WHEN attack.target_id = ANY(healed);
        -- A Bodyguard steps in front of a victim nobody healed. Of several, the first to
        -- choose, and each can do it once.
        prey := COALESCE((
            SELECT actor_id FROM public.night_actions
            WHERE room_id = p_room.id AND round = p_room.round
              AND action_type = 'bodyguard_guard' AND target_id = attack.target_id
              AND actor_id <> ALL(dead) AND attack.target_id <> ALL(dead)
            ORDER BY created_at, actor_id
            LIMIT 1
        ), attack.target_id);
        CONTINUE WHEN prey = ANY(healed || dead);
        dead := dead || prey;
        PERFORM private.kill_player(prey, attack.reason);
    END LOOP;
    IF poison_target IS NOT NULL AND poison_target <> ALL(dead) THEN
        dead := dead || poison_target;
        PERFORM private.kill_player(poison_target, 'witch_poison');
    END IF;

    -- Each potion works once per game. One that could not heal tonight is not used up.
    UPDATE public.players p
    SET witch_used_save = p.witch_used_save OR (NOT is_truce AND NOT is_blood_moon) AND EXISTS (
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

CREATE OR REPLACE FUNCTION public.update_settings(p_room_id uuid, p_changes jsonb)
RETURNS void AS $$
BEGIN
    PERFORM private.require_lobby(private.lock_room_as_host(p_room_id));
    UPDATE public.rooms
    SET settings = settings || (p_changes - 'pendingHunter' - 'dayEvent' - 'nightEvent'), updated_at = now()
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
    IF room.settings->>'mode' = 'one_night' AND 'SerialKiller' = ANY(dealt) THEN
        RAISE EXCEPTION 'The Serial Killer needs more than one night. Take the role out of the deck, or play Classic.';
    END IF;

    UPDATE public.players p
    SET role = r.id, team = r.team, is_alive = true, is_revealed = false,
        death_reason = NULL, death_round = NULL,
        witch_used_save = false, witch_used_kill = false, lover_id = NULL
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
        settings = settings - 'pendingHunter' - 'dayEvent' - 'nightEvent', updated_at = now()
    WHERE id = p_room_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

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
            UPDATE public.rooms SET status = 'day', updated_at = now() WHERE id = p_room_id;
            PERFORM private.play_bots(p_room_id);
        WHEN 'day' THEN
            PERFORM private.open_voting(room);
        ELSE
            RAISE EXCEPTION 'The % phase cannot be skipped.', p_from;
    END CASE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Replaced by pick_event(), which also picks for the night
DROP FUNCTION IF EXISTS private.pick_day_event(public.rooms);

NOTIFY pgrst, 'reload schema';
