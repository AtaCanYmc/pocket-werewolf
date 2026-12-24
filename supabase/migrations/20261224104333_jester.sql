-- The Jester: an independent role that wins alone when the village executes it.
INSERT INTO private.roles (id, team, name) VALUES ('Jester', 'neutral', 'Soytarı')
ON CONFLICT (id) DO UPDATE SET team = EXCLUDED.team, name = EXCLUDED.name;

-- Whom a bot wants dead: a known enemy, else one of the players it does not know to
-- be a friend. That is a guess, which leans towards those who already have votes
-- and, unless the room plays with easy bots, towards the most suspicious. At night
-- the pack prefers the least suspicious instead, as the village may do the rest.
-- So does the Jester, who gains by looking like a wolf.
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
                WHEN p_bot.role = 'Jester' OR (r.status = 'night' AND private.can_hunt(p_bot)) THEN -private.suspicion(p)
                ELSE private.suspicion(p)
            END
    END DESC
    LIMIT 1;
$$ LANGUAGE sql VOLATILE SET search_path = public, pg_temp;

-- Ends the game if a side has won; otherwise moves on to 'dawn' or the next 'night'.
CREATE OR REPLACE FUNCTION private.continue_game(p_room_id uuid, p_next text)
RETURNS void AS $$
DECLARE
    alive int;
    evil int;
    won_by text;
    current_round int;
BEGIN
    SELECT count(*), count(*) FILTER (WHERE team = 'evil')
    INTO alive, evil
    FROM public.players
    WHERE room_id = p_room_id AND is_alive;

    won_by := CASE
        WHEN alive = 0 THEN 'draw'
        WHEN evil = 0 THEN 'good'
        WHEN evil >= alive - evil THEN 'evil'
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

-- Counts the votes cast so far and executes the result.
CREATE OR REPLACE FUNCTION private.apply_votes(p_room public.rooms)
RETURNS void AS $$
DECLARE
    skips int;
    top_votes int;
    top_targets uuid[];
    executed public.players;
    role_suffix text;
BEGIN
    -- Time can run out before the people have voted
    PERFORM private.cast_bot_votes(p_room);

    SELECT count(*) INTO skips FROM public.votes
    WHERE room_id = p_room.id AND round = p_room.round AND target_id IS NULL;

    SELECT votes, array_agg(target_id) INTO top_votes, top_targets
    FROM (
        SELECT target_id, count(*) AS votes FROM public.votes
        WHERE room_id = p_room.id AND round = p_room.round AND target_id IS NOT NULL
        GROUP BY target_id
    ) AS tally
    GROUP BY votes
    ORDER BY votes DESC
    LIMIT 1;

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

NOTIFY pgrst, 'reload schema';
