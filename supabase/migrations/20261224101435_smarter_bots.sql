-- Bots remember the votes of earlier rounds and suspect players because of them.
-- Votes now stay until the next game.

-- How suspicious a player looks from the votes of earlier rounds, once deaths have
-- revealed who was who. Everyone in the room can work this out, so the score uses
-- nothing else. Positive is suspicious.
CREATE OR REPLACE FUNCTION private.suspicion(p_player public.players)
RETURNS numeric AS $$
    SELECT COALESCE(sum(CASE
        -- Whom the player voted against
        WHEN v.voter_id = p_player.id AND target.team = 'evil' AND target.is_revealed THEN -1
        WHEN v.voter_id = p_player.id AND target.team = 'good' AND target.is_revealed THEN 0.3
        -- Who voted against the player
        WHEN v.target_id = p_player.id AND voter.role = 'Seer' AND voter.is_revealed THEN 1.5
        WHEN v.target_id = p_player.id AND voter.team = 'evil' AND voter.is_revealed THEN -1
        WHEN v.target_id = p_player.id AND voter.team = 'good' AND voter.is_revealed THEN 0.2
    END), 0)
    FROM public.votes v
    JOIN public.rooms r ON r.id = v.room_id
    JOIN public.players voter ON voter.id = v.voter_id
    LEFT JOIN public.players target ON target.id = v.target_id
    WHERE v.room_id = p_player.room_id AND v.round < r.round
      AND p_player.id IN (v.voter_id, v.target_id);
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

-- Whom a bot wants dead: a known enemy, else one of the players it does not know to
-- be a friend. That is a guess, which leans towards those who already have votes
-- and, unless the room plays with easy bots, towards the most suspicious. At night
-- the pack prefers the least suspicious instead, as the village may do the rest.
-- Anonymous votes tell a bot nothing.
CREATE OR REPLACE FUNCTION private.bot_target(p_bot public.players)
RETURNS uuid AS $$
    SELECT p.id
    FROM public.players p
    JOIN public.rooms r ON r.id = p.room_id
    LEFT JOIN private.bot_knows(p_bot) k ON k.player_id = p.id
    WHERE p.room_id = p_bot.room_id AND p.is_alive AND p.id <> p_bot.id
      AND k.is_friend IS NOT TRUE
    ORDER BY k.is_friend IS NOT NULL DESC, random() * 2 + CASE
        WHEN COALESCE((r.settings->>'anonymousVoting')::boolean, false) THEN 0
        ELSE (SELECT count(*) FROM public.votes v
              WHERE r.status = 'voting' AND v.round = r.round AND v.target_id = p.id)
            + CASE
                WHEN r.settings->>'botLevel' = 'easy' THEN 0
                WHEN r.status = 'night' AND private.can_hunt(p_bot) THEN -private.suspicion(p)
                ELSE private.suspicion(p)
            END
    END DESC
    LIMIT 1;
$$ LANGUAGE sql VOLATILE SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.open_voting(p_room public.rooms)
RETURNS void AS $$
BEGIN
    PERFORM private.add_log(p_room.id, p_room.round,
        'Voting has begun! Cast your vote on the suspect.', 'info',
        jsonb_build_object('key', 'votingOpens'));
    UPDATE public.rooms SET status = 'voting', updated_at = now() WHERE id = p_room.id;
    PERFORM private.play_bots(p_room.id);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

NOTIFY pgrst, 'reload schema';
