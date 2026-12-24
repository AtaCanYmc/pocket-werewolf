-- The Serial Killer belongs to no side, kills every night, and wins alone.
INSERT INTO private.roles (id, team, name) VALUES
    ('SerialKiller', 'neutral', 'Seri Katil')
ON CONFLICT (id) DO UPDATE SET team = EXCLUDED.team, name = EXCLUDED.name;

CREATE OR REPLACE FUNCTION private.night_progress(p_room_id uuid, p_round int, OUT required int, OUT completed int) AS $$
    SELECT count(*)::int, (count(*) FILTER (WHERE done))::int
    FROM (
        SELECT EXISTS (
            SELECT 1 FROM public.night_actions a WHERE a.actor_id = p.id AND a.round = p_round
        ) AS done
        FROM public.players p
        WHERE p.room_id = p_room_id AND p.is_alive AND (
            p.role IN ('Seer', 'Doctor', 'Bodyguard', 'Sorceress', 'SerialKiller') OR (p.role = 'Cupid' AND p_round = 1)
        )
        UNION ALL
        SELECT EXISTS (
            SELECT 1 FROM public.night_actions
            WHERE room_id = p_room_id AND round = p_round AND action_type = 'werewolf_kill'
        )
        WHERE EXISTS (SELECT 1 FROM public.players p WHERE p.room_id = p_room_id AND private.can_hunt(p))
    ) AS expected;
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.bot_target(p_bot public.players)
RETURNS uuid AS $$
    SELECT p.id
    FROM public.players p
    JOIN public.rooms r ON r.id = p.room_id
    LEFT JOIN private.bot_knows(p_bot) k ON k.player_id = p.id
    WHERE p.room_id = p_bot.room_id AND p.is_alive AND p.id <> p_bot.id
      AND p.id IS DISTINCT FROM p_bot.lover_id -- It would die with them
      -- To save its lover, a bot votes even for a friend. If it passed, the vote could tie forever.
      AND (k.is_friend IS NOT TRUE OR (p_bot.lover_id IS NOT NULL AND r.status = 'voting'))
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

CREATE OR REPLACE FUNCTION private.play_bot_night(p_room public.rooms)
RETURNS void AS $$
DECLARE
    bot public.players;
    prey uuid;
    pair uuid[];
    people_hunt constant boolean := EXISTS (
        SELECT 1 FROM public.players p WHERE p.room_id = p_room.id AND NOT p.is_bot AND private.can_hunt(p)
    );
BEGIN
    FOR bot IN
        SELECT * FROM public.players p
        WHERE p.room_id = p_room.id AND p.is_bot AND p.is_alive AND NOT EXISTS (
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

CREATE OR REPLACE FUNCTION private.continue_game(p_room_id uuid, p_next text)
RETURNS void AS $$
DECLARE
    alive int;
    evil int;
    killers int;
    evil_caught boolean;
    one_night boolean;
    won_by text;
    current_round int;
BEGIN
    SELECT count(*) FILTER (WHERE is_alive), count(*) FILTER (WHERE is_alive AND team = 'evil'),
        count(*) FILTER (WHERE is_alive AND role = 'SerialKiller'),
        COALESCE(bool_or(NOT is_alive AND team = 'evil' AND death_reason <> 'night_kill'), false)
    INTO alive, evil, killers, evil_caught
    FROM public.players
    WHERE room_id = p_room_id;

    SELECT COALESCE(settings->>'mode' = 'one_night', false) INTO one_night
    FROM public.rooms WHERE id = p_room_id;

    won_by := CASE
        WHEN alive = 0 THEN 'draw'
        WHEN killers >= alive - killers THEN 'serial_killer'
        WHEN killers > 0 THEN NULL
        WHEN evil = 0 THEN 'good'
        WHEN one_night AND evil_caught THEN 'good'
        WHEN one_night AND p_next = 'dawn' AND evil < alive THEN NULL -- The vote decides
        WHEN one_night OR evil >= alive - evil THEN 'evil'
    END;

    UPDATE public.rooms
    SET status = CASE WHEN won_by IS NOT NULL THEN 'ended' WHEN p_next = 'dawn' THEN 'dawn' ELSE status END,
        winner = won_by,
        settings = settings - 'pendingHunter',
        updated_at = now()
    WHERE id = p_room_id
    RETURNING round INTO current_round;

    IF won_by IS NULL AND p_next = 'night' THEN
        PERFORM private.start_night(p_room_id, current_round + 1);
    END IF;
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
        settings = settings - 'pendingHunter' - 'dayEvent', updated_at = now()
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

    IF NOT p_player.is_alive OR NOT COALESCE(CASE p_action_type
        WHEN 'werewolf_kill' THEN private.can_hunt(p_player)
        WHEN 'seer_inspect' THEN p_player.role = 'Seer'
        WHEN 'doctor_heal' THEN p_player.role = 'Doctor'
        WHEN 'bodyguard_guard' THEN p_player.role = 'Bodyguard'
        WHEN 'witch_heal' THEN p_player.role = 'Witch' AND NOT p_player.witch_used_save
        WHEN 'witch_kill' THEN p_player.role = 'Witch' AND NOT p_player.witch_used_kill
        WHEN 'sorceress_inspect' THEN p_player.role = 'Sorceress'
        WHEN 'serial_kill' THEN p_player.role = 'SerialKiller'
    END, false) THEN
        RAISE EXCEPTION 'You cannot do this tonight.';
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
    poison_target uuid;
    dead uuid[] := '{}';
    victim record;
    couple record;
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
      AND action_type IN ('doctor_heal', 'witch_heal') AND target_id IS NOT NULL;

    -- First the pack attacks, then every Serial Killer
    FOR attack IN
        SELECT target_id, reason FROM (
            SELECT private.pack_target(p_room.id, p_room.round) AS target_id, 'night_kill' AS reason, NULL::timestamptz AS created_at
            UNION ALL
            SELECT target_id, 'serial_kill', created_at FROM public.night_actions
            WHERE room_id = p_room.id AND round = p_room.round AND action_type = 'serial_kill'
        ) AS attacks
        WHERE target_id IS NOT NULL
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
