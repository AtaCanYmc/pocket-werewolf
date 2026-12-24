-- Hard bots: they act on what others claim in the town chat.
CREATE OR REPLACE FUNCTION private.claims_about(p_bot public.players, p_player public.players)
RETURNS numeric AS $$
    SELECT COALESCE(sum(CASE
        WHEN r.status = 'night' THEN CASE WHEN claimant.id = p_player.id THEN 1.5 ELSE 0 END
        WHEN claimant.id IN (p_player.id, p_bot.id) THEN 0
        WHEN NOT claimant.is_revealed THEN 0.8
        WHEN claimant.role = 'Seer' THEN 3
        ELSE -1
    END), 0)
    FROM public.rooms r
    JOIN public.game_logs l ON l.room_id = r.id AND l.event->>'key' = 'botClaimsSeer'
    JOIN public.players claimant ON claimant.id = l.sender_id
    WHERE r.id = p_bot.room_id AND r.settings->>'botLevel' = 'hard'
      AND p_player.id::text IN (l.event->>'accused', l.sender_id::text);
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.bot_target(p_bot public.players)
RETURNS uuid AS $$
    SELECT p.id
    FROM public.players p
    JOIN public.rooms r ON r.id = p.room_id
    LEFT JOIN private.bot_knows(p_bot) k ON k.player_id = p.id
    WHERE p.room_id = p_bot.room_id AND p.is_alive AND p.id <> p_bot.id
      AND k.is_friend IS NOT TRUE
    ORDER BY k.is_friend IS NOT NULL DESC, random() * 2 + private.claims_about(p_bot, p) + CASE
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

CREATE OR REPLACE FUNCTION private.play_bot_night(p_room public.rooms)
RETURNS void AS $$
DECLARE
    bot public.players;
    prey uuid;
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
