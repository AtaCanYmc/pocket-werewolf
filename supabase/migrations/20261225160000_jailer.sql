-- The Jailer locks up one player each night, who can neither act nor be killed until dawn.
ALTER TABLE public.players ADD COLUMN IF NOT EXISTS in_jail BOOLEAN NOT NULL DEFAULT FALSE;
INSERT INTO private.roles (id, team, name) VALUES
    ('Jailer', 'good', 'Gardiyan')
ON CONFLICT (id) DO UPDATE SET team = EXCLUDED.team, name = EXCLUDED.name;

CREATE OR REPLACE FUNCTION private.can_turn(p_alpha public.players, p_target public.players)
RETURNS boolean AS $$
    SELECT p_alpha.role = 'AlphaWolf' AND p_alpha.is_alive AND NOT p_alpha.in_jail
        AND p_target.id <> p_alpha.id AND NOT p_target.is_revealed AND NOT private.can_hunt(p_target)
        AND p_target.id = private.pack_target(p_alpha.room_id, (SELECT round FROM public.rooms WHERE id = p_alpha.room_id))
        AND NOT EXISTS (
            SELECT 1 FROM public.night_actions WHERE actor_id = p_alpha.id AND (result->>'turned')::boolean
        );
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.night_progress(p_room_id uuid, p_round int, OUT required int, OUT completed int) AS $$
    SELECT count(*)::int, (count(*) FILTER (WHERE done))::int
    FROM (
        SELECT EXISTS (
            SELECT 1 FROM public.night_actions a WHERE a.actor_id = p.id AND a.round = p_round
        ) AS done
        FROM public.players p
        WHERE p.room_id = p_room_id AND p.is_alive AND NOT p.in_jail AND (
            p.role IN ('Seer', 'Doctor', 'Bodyguard', 'Sorceress', 'SerialKiller') OR (p.role = 'Cupid' AND p_round = 1)
        )
        UNION ALL
        SELECT EXISTS (
            SELECT 1 FROM public.night_actions
            WHERE room_id = p_room_id AND round = p_round AND action_type = 'werewolf_kill'
        )
        WHERE EXISTS (SELECT 1 FROM public.players p WHERE p.room_id = p_room_id AND private.can_hunt(p) AND NOT p.in_jail)
    ) AS expected;
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.play_bot_night(p_room public.rooms)
RETURNS void AS $$
DECLARE
    bot public.players;
    prey uuid;
    pair uuid[];
    people_hunt constant boolean := EXISTS (
        SELECT 1 FROM public.players p WHERE p.room_id = p_room.id AND NOT p.is_bot AND private.can_hunt(p) AND NOT p.in_jail
    );
BEGIN
    FOR bot IN
        SELECT * FROM public.players p
        WHERE p.room_id = p_room.id AND p.is_bot AND p.is_alive AND NOT p.in_jail AND NOT EXISTS (
            SELECT 1 FROM public.night_actions a WHERE a.actor_id = p.id AND a.round = p_room.round
        )
        ORDER BY p.role = 'DreamWolf' DESC, p.joined_at, p.id
    LOOP
        IF private.can_hunt(bot) THEN
            IF NOT people_hunt THEN
                prey := COALESCE(prey, private.bot_target(bot));
                -- A second Dream Wolf can be the prey; it passes
                PERFORM private.take_night_action(bot, 'werewolf_kill', NULLIF(prey, bot.id));
            END IF;
        ELSIF bot.role IN ('Seer', 'Sorceress') THEN
            PERFORM private.take_night_action(bot,
                CASE bot.role WHEN 'Seer' THEN 'seer_inspect' ELSE 'sorceress_inspect' END, (
                    SELECT p.id FROM public.players p
                    WHERE p.room_id = p_room.id AND p.is_alive AND p.id <> bot.id
                      AND NOT EXISTS (
                          SELECT 1 FROM public.night_actions a WHERE a.actor_id = bot.id AND a.target_id = p.id
                      )
                    ORDER BY random() LIMIT 1
                ));
        ELSIF bot.role = 'SerialKiller' THEN
            PERFORM private.take_night_action(bot, 'serial_kill', private.bot_target(bot));
        ELSIF bot.role = 'Cupid' AND p_room.round = 1 THEN
            SELECT array_agg(id) INTO pair FROM (
                SELECT id FROM public.players WHERE room_id = p_room.id AND is_alive ORDER BY random() LIMIT 2
            ) AS chosen;
            PERFORM private.choose_lovers(bot, pair[1], pair[2]);
        ELSIF bot.role IN ('Doctor', 'Bodyguard') THEN
            PERFORM private.take_night_action(bot,
                CASE bot.role WHEN 'Doctor' THEN 'doctor_heal' ELSE 'bodyguard_guard' END, (
                    SELECT p.id FROM public.players p
                    WHERE p.room_id = p_room.id AND p.is_alive AND (p.id <> bot.id OR (
                        bot.role = 'Doctor' AND COALESCE((p_room.settings->>'allowSelfProtect')::boolean, true)
                    ))
                    -- Often a Mayor who has come forward, as the pack wants them dead
                    ORDER BY random() + CASE WHEN p.role = 'Mayor' AND p.is_revealed THEN 0.5 ELSE 0 END
                        + private.claims_about(bot, p) DESC
                    LIMIT 1
                ));
        END IF;
    END LOOP;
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
        WHERE p.room_id = p_room.id AND p.is_bot AND p.is_alive AND NOT p.in_jail AND p.role = 'Witch'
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

CREATE OR REPLACE FUNCTION private.was_prisoner(p_jailer_id uuid, p_target_id uuid, p_day int)
RETURNS boolean AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.night_actions
        WHERE actor_id = p_jailer_id AND target_id = p_target_id AND round = p_day - 1 AND (result->>'jailed')::boolean
    );
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.lock_up(p_room_id uuid, p_day int)
RETURNS void AS $$
BEGIN
    -- Bots choose last, so that they know how the village voted
    INSERT INTO public.night_actions (room_id, round, actor_id, action_type, target_id)
    SELECT p_room_id, p_day, choice.jailer_id, 'jail', choice.target_id
    FROM (
        SELECT j.id AS jailer_id, private.bot_target(j) AS target_id FROM public.players j
        WHERE j.room_id = p_room_id AND p_day > 0 AND j.is_bot AND j.is_alive AND j.role = 'Jailer'
          AND NOT EXISTS (
              SELECT 1 FROM public.night_actions a
              WHERE a.actor_id = j.id AND a.round = p_day AND a.action_type = 'jail'
          )
    ) AS choice
    WHERE choice.target_id IS NOT NULL AND NOT private.was_prisoner(choice.jailer_id, choice.target_id, p_day);

    UPDATE public.night_actions a SET result = '{"jailed": true}'
    FROM public.players j, public.players target
    WHERE a.room_id = p_room_id AND a.round = p_day AND a.action_type = 'jail'
      AND j.id = a.actor_id AND j.is_alive AND j.role = 'Jailer'
      AND target.id = a.target_id AND target.is_alive;

    UPDATE public.players p SET in_jail = EXISTS (
        SELECT 1 FROM public.night_actions a
        WHERE a.room_id = p_room_id AND a.round = p_day AND a.target_id = p.id AND (a.result->>'jailed')::boolean
    )
    WHERE p.room_id = p_room_id;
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
    PERFORM private.lock_up(p_room_id, p_round - 1);
    -- The first night is hard enough to follow without a special rule
    IF p_round > 1 AND (SELECT (settings->>'nightEvents')::boolean FROM public.rooms WHERE id = p_room_id) THEN
        PERFORM private.pick_event(p_room_id, 'night');
    END IF;
    PERFORM private.play_bots(p_room_id);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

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
    IF room.settings->>'mode' = 'one_night' AND dealt && ARRAY['SerialKiller', 'Jailer'] THEN
        RAISE EXCEPTION 'The Serial Killer and the Jailer need more than one night. Take them out of the deck, or play Classic.';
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
        settings = settings - 'pendingHunter' - 'dayEvent' - 'nightEvent', updated_at = now()
    WHERE id = p_room_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.take_night_action(p_player public.players, p_action_type text, p_target_id uuid)
RETURNS jsonb AS $$
DECLARE
    room public.rooms;
    target public.players;
    outcome jsonb;
    is_inspection constant boolean := p_action_type IN ('seer_inspect', 'sorceress_inspect');
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_player.room_id;
    IF room.status <> 'night' THEN
        RAISE EXCEPTION 'It is not night.';
    END IF;
    IF p_player.in_jail THEN
        RAISE EXCEPTION 'You are in jail tonight.';
    END IF;

    IF NOT p_player.is_alive OR NOT COALESCE(CASE p_action_type
        WHEN 'werewolf_kill' THEN private.can_hunt(p_player)
        WHEN 'seer_inspect' THEN p_player.role = 'Seer'
        WHEN 'doctor_heal' THEN p_player.role = 'Doctor'
        WHEN 'bodyguard_guard' THEN p_player.role = 'Bodyguard'
        WHEN 'witch_heal' THEN p_player.role = 'Witch' AND NOT p_player.witch_used_save
        WHEN 'witch_kill' THEN p_player.role = 'Witch' AND NOT p_player.witch_used_kill
        WHEN 'sorceress_inspect' THEN p_player.role = 'Sorceress'
        WHEN 'serial_kill' THEN p_player.role = 'SerialKiller'
        WHEN 'alpha_turn' THEN p_player.role = 'AlphaWolf'
    END, false) THEN
        RAISE EXCEPTION 'You cannot do this tonight.';
    END IF;

    -- The same choice again, because the answer got lost on its way to the phone.
    -- Nothing may change, not even the time: the earlier choice decides ties.
    SELECT result INTO outcome FROM public.night_actions
    WHERE room_id = p_player.room_id AND round = room.round AND actor_id = p_player.id
      AND action_type = p_action_type AND target_id IS NOT DISTINCT FROM p_target_id;
    IF FOUND THEN
        RETURN outcome;
    END IF;

    IF is_inspection AND EXISTS (
        SELECT 1 FROM public.night_actions
        WHERE room_id = p_player.room_id AND round = room.round AND actor_id = p_player.id
    ) THEN
        RAISE EXCEPTION 'You have already used your ability tonight.';
    END IF;

    IF p_target_id IS NULL THEN
        outcome := '{"isPass": true}';
    ELSE
        SELECT * INTO target FROM public.players
        WHERE id = p_target_id AND room_id = p_player.room_id AND is_alive;

        IF target.id IS NULL OR NOT (CASE p_action_type
            WHEN 'doctor_heal' THEN
                target.id <> p_player.id OR COALESCE((room.settings->>'allowSelfProtect')::boolean, true)
            -- The save potion only works on someone the pack is attacking
            WHEN 'witch_heal' THEN EXISTS (
                SELECT 1 FROM public.night_actions
                WHERE room_id = p_player.room_id AND round = room.round
                  AND action_type = 'werewolf_kill' AND target_id = target.id
            )
            WHEN 'alpha_turn' THEN private.can_turn(p_player, target)
            ELSE target.id <> p_player.id
        END) THEN
            RAISE EXCEPTION 'You cannot choose this player.';
        END IF;

        IF is_inspection THEN
            outcome := jsonb_build_object('targetId', target.id, 'targetName', target.name)
                || CASE p_action_type
                    -- The Shadow Wolf looks harmless to a Seer
                    WHEN 'seer_inspect' THEN jsonb_build_object('isEvil', target.team = 'evil' AND target.role <> 'ShadowWolf')
                    ELSE jsonb_build_object('isSeer', target.role = 'Seer')
                END;
        END IF;
    END IF;

    UPDATE public.night_actions
    SET target_id = p_target_id, result = outcome, created_at = now()
    WHERE room_id = p_player.room_id AND round = room.round
      AND actor_id = p_player.id AND action_type = p_action_type;
    IF NOT FOUND THEN
        INSERT INTO public.night_actions (room_id, round, actor_id, action_type, target_id, result)
        VALUES (p_player.room_id, room.round, p_player.id, p_action_type, p_target_id, outcome);
    END IF;

    RETURN outcome;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.apply_night(p_room public.rooms)
RETURNS void AS $$
DECLARE
    attack record;
    prey uuid;
    healed uuid[];
    -- Nobody can get to them
    jailed constant uuid[] := ARRAY(SELECT id FROM public.players WHERE room_id = p_room.id AND in_jail);
    poison_target uuid;
    dead uuid[] := '{}';
    victim record;
    couple record;
    is_truce constant boolean := COALESCE(p_room.settings->>'nightEvent' = 'nightTruce', false);
    is_blood_moon constant boolean := COALESCE(p_room.settings->>'nightEvent' = 'nightBloodMoon', false);
BEGIN
    PERFORM private.play_bot_alphas(p_room);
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
        CONTINUE WHEN attack.target_id = ANY(healed) OR attack.target_id = ANY(jailed);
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
        -- An Alpha Wolf can turn whom the pack would have killed, once per game
        IF attack.reason = 'night_kill' AND prey = attack.target_id THEN
            UPDATE public.night_actions SET result = '{"turned": true}'
            WHERE id = (
                SELECT id FROM public.night_actions
                WHERE room_id = p_room.id AND round = p_room.round
                  AND action_type = 'alpha_turn' AND target_id = prey
                ORDER BY created_at, id
                LIMIT 1
            );
            IF FOUND THEN
                UPDATE public.players SET turned_from = role, role = 'Werewolf', team = 'evil' WHERE id = prey;
                CONTINUE;
            END IF;
        END IF;
        dead := dead || prey;
        PERFORM private.kill_player(prey, attack.reason);
    END LOOP;
    IF poison_target IS NOT NULL AND poison_target <> ALL(dead || jailed) THEN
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

CREATE OR REPLACE FUNCTION public.jail_player(p_room_id uuid, p_target_id uuid)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    room public.rooms;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    IF caller.role IS DISTINCT FROM 'Jailer' OR NOT caller.is_alive OR room.status NOT IN ('day', 'voting') THEN
        RAISE EXCEPTION 'Only a living Jailer can choose a prisoner, and only during the day.';
    END IF;
    IF p_target_id IS NOT NULL AND (
        p_target_id = caller.id OR private.was_prisoner(caller.id, p_target_id, room.round)
        OR NOT EXISTS (SELECT 1 FROM public.players WHERE id = p_target_id AND room_id = p_room_id AND is_alive)
    ) THEN
        RAISE EXCEPTION 'You cannot choose this player.';
    END IF;

    DELETE FROM public.night_actions WHERE actor_id = caller.id AND round = room.round AND action_type = 'jail';
    INSERT INTO public.night_actions (room_id, round, actor_id, action_type, target_id)
    VALUES (p_room_id, room.round, caller.id, 'jail', p_target_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.send_chat_message(p_room_id uuid, p_message text, p_target_role text DEFAULT NULL)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    room public.rooms;
    clean_message text := left(trim(p_message), 280);
    channel text;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    IF COALESCE(clean_message, '') = '' THEN
        RETURN;
    END IF;

    IF NOT caller.is_alive THEN
        channel := 'Ghost';
    ELSIF p_target_role IS NOT NULL THEN
        IF p_target_role <> 'Werewolf' OR room.status <> 'night' OR caller.in_jail
           OR NOT COALESCE(private.can_hunt(caller), false) THEN
            RAISE EXCEPTION 'You cannot write to this channel.';
        END IF;
        channel := 'Werewolf';
    END IF;
    PERFORM private.limit_rate('chat', 10, INTERVAL '10 seconds');

    INSERT INTO public.game_logs (room_id, round, message, type, sender_id, sender_name, sender_avatar, target_role)
    VALUES (p_room_id, room.round, clean_message, 'chat', caller.id, caller.name, left(caller.avatar, 10), channel);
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
                    OR p.is_revealed -- The dead, if the room shows their roles, and a known Mayor
                    OR (hunts AND p.role IN ('Werewolf', 'ShadowWolf', 'AlphaWolf'))
                    OR (caller.role = 'KnowingMinion' AND p.role IN ('Werewolf', 'ShadowWolf', 'AlphaWolf', 'DreamWolf'))
                THEN '{}'::jsonb ELSE '{"role": null, "team": null}'::jsonb END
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

CREATE OR REPLACE FUNCTION public.reset_to_lobby(p_room_id uuid)
RETURNS void AS $$
DECLARE
    room public.rooms := private.lock_room_as_host(p_room_id);
BEGIN
    IF room.status <> 'ended' THEN
        RETURN;
    END IF;

    UPDATE public.players
    SET role = NULL, team = NULL, is_alive = true, is_revealed = false, is_ready = is_bot,
        death_reason = NULL, death_round = NULL,
        witch_used_save = false, witch_used_kill = false, lover_id = NULL, turned_from = NULL, in_jail = false
    WHERE room_id = p_room_id;

    DELETE FROM public.night_actions WHERE room_id = p_room_id;
    DELETE FROM public.votes WHERE room_id = p_room_id;
    DELETE FROM public.game_logs WHERE room_id = p_room_id;

    UPDATE public.rooms SET status = 'lobby', round = 1, winner = NULL, updated_at = now()
    WHERE id = p_room_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.jail_player(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.jail_player(uuid, uuid) TO authenticated;
NOTIFY pgrst, 'reload schema';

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
        -- The night is not over yet, and nobody can reach a prisoner. The log does not say who it was.
        IF return_to = 'dawn' AND target.in_jail THEN
            target := NULL;
            PERFORM private.add_log(p_room.id, p_room.round,
                '🏹 The Hunter fired one last shot, but hit nobody.', log_type,
                jsonb_build_object('key', 'hunterMissed'));
        ELSE
            role_suffix := private.kill_player(target.id, 'hunter_shot');
            PERFORM private.add_log(p_room.id, p_room.round,
                format('🏹 Hunter''s final shot! %s%s was taken down!', target.name, role_suffix), log_type,
                jsonb_build_object('key', 'hunterShot', 'playerId', target.id,
                    'player', target.name, 'role', (SELECT role FROM public.players WHERE id = target.id AND is_revealed)));
        END IF;
    END IF;

    -- A lover of the target dies too, and may be another Hunter
    PERFORM private.after_deaths(p_room.id, private.break_hearts(p_room.id, ARRAY[target.id], return_to), return_to);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;
