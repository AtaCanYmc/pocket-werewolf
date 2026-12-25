-- A bot that trusts all the living votes for one of them instead of passing in every vote.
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
