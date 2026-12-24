-- Bots speak in the town chat when the day begins, and stand by what they said when they vote.

CREATE OR REPLACE FUNCTION private.bot_target(p_bot public.players)
RETURNS uuid AS $$
    SELECT p.id
    FROM public.players p
    JOIN public.rooms r ON r.id = p.room_id
    LEFT JOIN private.bot_knows(p_bot) k ON k.player_id = p.id
    WHERE p.room_id = p_bot.room_id AND p.is_alive AND p.id <> p_bot.id
      AND k.is_friend IS NOT TRUE
    ORDER BY k.is_friend IS NOT NULL DESC, random() * 2 + CASE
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
                WHEN r.status = 'night' AND private.can_hunt(p_bot)
                THEN (p.role = 'Mayor' AND p.is_revealed)::int - private.suspicion(p)
                WHEN p_bot.role = 'Jester' THEN -private.suspicion(p)
                ELSE private.suspicion(p)
            END
    END DESC
    LIMIT 1;
$$ LANGUAGE sql VOLATILE SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.bots_talk(p_room public.rooms)
RETURNS void AS $$
DECLARE
    bot public.players;
    target public.players;
    victim text;
    line jsonb;
    said text[] := '{}';
    is_easy boolean := COALESCE(p_room.settings->>'botLevel' = 'easy', false);
    is_secret boolean := COALESCE((p_room.settings->>'anonymousVoting')::boolean, false);
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.game_logs l JOIN public.players p ON p.id = l.sender_id
        WHERE l.room_id = p_room.id AND l.round = p_room.round AND l.event IS NOT NULL AND p.is_bot
    ) THEN
        RETURN;
    END IF;
    SELECT name INTO victim FROM public.players
    WHERE room_id = p_room.id AND death_round = p_room.round ORDER BY random() LIMIT 1;

    FOR bot IN
        SELECT * FROM public.players p
        WHERE p.room_id = p_room.id AND p.is_bot AND p.is_alive
        ORDER BY p.role = 'Seer' AND EXISTS (
            SELECT 1 FROM private.bot_knows(p) k JOIN public.players enemy ON enemy.id = k.player_id
            WHERE enemy.is_alive AND NOT k.is_friend
        ) DESC, random()
        LIMIT 3
    LOOP
        -- In a subquery, so that the random choice is made once and not per row
        SELECT * INTO target FROM public.players WHERE id = (SELECT private.bot_target(bot));
        line := CASE
            WHEN target.id IS NOT NULL AND (
                (bot.role = 'Seer' AND EXISTS (
                    SELECT 1 FROM private.bot_knows(bot) k WHERE k.player_id = target.id AND NOT k.is_friend))
                OR (bot.team = 'evil' AND NOT is_easy AND random() < 0.15)
            ) THEN jsonb_build_object('key', 'botClaimsSeer', 'player', target.name, 'accused', target.id)
            WHEN NOT is_secret AND random() < 0.6 AND (
                SELECT count(*) FROM public.votes v
                WHERE v.room_id = p_room.id AND v.round = p_room.round - 1 AND v.target_id = bot.id
            ) >= 2 THEN jsonb_build_object('key', 'botDefends')
            WHEN target.id IS NOT NULL AND NOT is_secret AND NOT is_easy AND private.suspicion(target) >= 0.5
            THEN jsonb_build_object('key', 'botSuspectsVotes', 'player', target.name, 'accused', target.id)
            -- Not everyone may be clueless
            WHEN target.id IS NOT NULL AND ('botWatches' = ANY(said) OR random() < 0.5)
            THEN jsonb_build_object('key', 'botHunch', 'player', target.name, 'accused', target.id)
            WHEN victim IS NOT NULL AND NOT 'botMourns' = ANY(said) AND random() < 0.5
            THEN jsonb_build_object('key', 'botMourns', 'player', victim)
            ELSE jsonb_build_object('key', 'botWatches')
        END;
        INSERT INTO public.game_logs (room_id, round, message, type, sender_id, sender_name, sender_avatar, event, created_at)
        VALUES (p_room.id, p_room.round, CASE line->>'key'
            WHEN 'botClaimsSeer' THEN format('I am the Seer. %s is on the side of the wolves!', line->>'player')
            WHEN 'botDefends' THEN 'You voted for me yesterday, but you have the wrong one!'
            WHEN 'botSuspectsVotes' THEN format('Look at the past votes. I do not trust %s.', line->>'player')
            WHEN 'botHunch' THEN format('My gut says it is %s.', line->>'player')
            WHEN 'botMourns' THEN format('Poor %s. Someone here did this!', line->>'player')
            ELSE 'I have no idea yet. What do you all think?'
        END, 'chat', bot.id, bot.name, left(bot.avatar, 10), line, clock_timestamp());
        said := said || (line->>'key');
    END LOOP;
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
    ELSIF room.status = 'voting' AND NOT EXISTS (
        SELECT 1 FROM public.players p
        WHERE p.room_id = p_room_id AND p.is_alive AND NOT p.is_bot
          AND NOT EXISTS (SELECT 1 FROM public.votes v WHERE v.voter_id = p.id AND v.round = room.round)
    ) THEN
        PERFORM private.cast_bot_votes(room);
    END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;
