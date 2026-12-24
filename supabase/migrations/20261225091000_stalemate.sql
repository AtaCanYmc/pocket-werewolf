-- Breaks a tie by lot once three rounds have passed without a death, as it could come back forever.
CREATE OR REPLACE FUNCTION private.apply_votes(p_room public.rooms)
RETURNS void AS $$
DECLARE
    skips int;
    top_votes int;
    top_targets uuid[];
    executed public.players;
    role_suffix text;
    day_event text := p_room.settings->>'dayEvent';
BEGIN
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
