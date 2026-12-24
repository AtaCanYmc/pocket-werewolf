-- Bots fill empty seats: they act at night, vote and take the Hunter's shot, using
-- only what a person in their seat could know.
ALTER TABLE public.players ADD COLUMN IF NOT EXISTS is_bot BOOLEAN NOT NULL DEFAULT FALSE;

-- The players a bot knows something about, and whether they are on its side.
CREATE OR REPLACE FUNCTION private.bot_knows(p_bot public.players)
RETURNS TABLE (player_id uuid, is_friend boolean) AS $$
    -- What it learned at night
    SELECT target_id, CASE p_bot.role
        WHEN 'Seer' THEN NOT (result->>'isEvil')::boolean
        ELSE false
    END
    FROM public.night_actions
    WHERE actor_id = p_bot.id AND target_id IS NOT NULL
      AND (action_type = 'seer_inspect' OR (result->>'isSeer')::boolean)
    UNION
    -- Whoever hunts knows the Werewolves, and the Knowing Minion the Dream Wolves too
    SELECT p.id, true
    FROM public.players p
    WHERE p.room_id = p_bot.room_id AND p.id <> p_bot.id AND (
        (p.role = 'Werewolf' AND private.can_hunt(p_bot))
        OR (p_bot.role = 'KnowingMinion' AND p.role IN ('Werewolf', 'DreamWolf'))
    );
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

-- Whom a bot wants dead: a known enemy, else a random player it does not know to
-- be a friend. In an open vote it leans towards those who already have votes.
CREATE OR REPLACE FUNCTION private.bot_target(p_bot public.players)
RETURNS uuid AS $$
    SELECT p.id
    FROM public.players p
    JOIN public.rooms r ON r.id = p.room_id
    LEFT JOIN private.bot_knows(p_bot) k ON k.player_id = p.id
    WHERE p.room_id = p_bot.room_id AND p.is_alive AND p.id <> p_bot.id
      AND k.is_friend IS NOT TRUE
    ORDER BY k.is_friend IS NOT NULL DESC, random() * 2 + CASE
        WHEN r.status = 'voting' AND NOT COALESCE((r.settings->>'anonymousVoting')::boolean, false)
        THEN (SELECT count(*) FROM public.votes v WHERE v.round = r.round AND v.target_id = p.id)
        ELSE 0
    END DESC
    LIMIT 1;
$$ LANGUAGE sql VOLATILE SET search_path = public, pg_temp;

-- Night actions of the bots that have not acted yet, except the Witch. The pack
-- picks one target together, and leaves the choice to its people if it has any. A
-- Dream Wolf picks first, because the others do not know that it is one of them.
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
        ELSIF bot.role = 'Doctor' THEN
            PERFORM private.take_night_action(bot, 'doctor_heal', (
                SELECT p.id FROM public.players p
                WHERE p.room_id = p_room.id AND p.is_alive
                  AND (p.id <> bot.id OR COALESCE((p_room.settings->>'allowSelfProtect')::boolean, true))
                ORDER BY random() LIMIT 1
            ));
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- A bot Witch acts when the night ends, once the pack's choice is final. She
-- always saves herself, others half of the time, and rarely uses the poison.
CREATE OR REPLACE FUNCTION private.play_bot_witches(p_room public.rooms)
RETURNS void AS $$
DECLARE
    bot public.players;
    victim constant uuid := private.pack_target(p_room.id, p_room.round);
BEGIN
    FOR bot IN
        SELECT * FROM public.players
        WHERE room_id = p_room.id AND is_bot AND is_alive AND role = 'Witch'
    LOOP
        IF victim IS NOT NULL AND NOT bot.witch_used_save AND (victim = bot.id OR random() < 0.5) THEN
            PERFORM private.take_night_action(bot, 'witch_heal', victim);
        ELSIF p_room.round > 1 AND NOT bot.witch_used_kill AND random() < 0.25 THEN
            PERFORM private.take_night_action(bot, 'witch_kill', private.bot_target(bot));
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Votes of the bots that have not voted yet, one after the other. Bots that know an
-- enemy go first, so that the others can follow them.
CREATE OR REPLACE FUNCTION private.cast_bot_votes(p_room public.rooms)
RETURNS void AS $$
DECLARE
    bot public.players;
BEGIN
    FOR bot IN
        SELECT * FROM public.players p
        WHERE p.room_id = p_room.id AND p.is_bot AND p.is_alive AND NOT EXISTS (
            SELECT 1 FROM public.votes v WHERE v.voter_id = p.id AND v.round = p_room.round
        )
        ORDER BY EXISTS (
            SELECT 1 FROM private.bot_knows(p) k JOIN public.players enemy ON enemy.id = k.player_id
            WHERE enemy.is_alive AND NOT k.is_friend
        ) DESC, random()
    LOOP
        INSERT INTO public.votes (room_id, round, voter_id, target_id)
        VALUES (p_room.id, p_room.round, bot.id, private.bot_target(bot));
    END LOOP;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Lets the bots do what the current phase waits for. They vote after the people,
-- who can this way lead the vote. Safe to call again.
CREATE OR REPLACE FUNCTION private.play_bots(p_room_id uuid)
RETURNS void AS $$
DECLARE
    room public.rooms;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;

    IF room.status = 'night' THEN
        PERFORM private.play_bot_night(room);
    ELSIF room.status = 'voting' AND NOT EXISTS (
        SELECT 1 FROM public.players p
        WHERE p.room_id = p_room_id AND p.is_alive AND NOT p.is_bot
          AND NOT EXISTS (SELECT 1 FROM public.votes v WHERE v.voter_id = p.id AND v.round = room.round)
    ) THEN
        PERFORM private.cast_bot_votes(room);
    END IF;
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
    PERFORM private.play_bots(p_room_id);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Gives a Hunter among the newly dead a last shot, or continues the game.
CREATE OR REPLACE FUNCTION private.after_deaths(p_room_id uuid, p_dead uuid[], p_next text)
RETURNS void AS $$
DECLARE
    hunter public.players;
    room public.rooms;
BEGIN
    SELECT * INTO hunter FROM public.players
    WHERE room_id = p_room_id AND id = ANY(p_dead) AND role = 'Hunter'
    ORDER BY joined_at
    LIMIT 1;

    IF hunter.id IS NOT NULL
       AND EXISTS (SELECT 1 FROM public.players WHERE room_id = p_room_id AND is_alive) THEN
        UPDATE public.rooms
        SET status = 'hunter_shot',
            settings = settings || jsonb_build_object('pendingHunter', jsonb_build_object(
                'hunterId', hunter.id,
                'returnTo', p_next,
                'nextRound', CASE WHEN p_next = 'night' THEN round + 1 ELSE round END
            )),
            updated_at = now()
        WHERE id = p_room_id
        RETURNING * INTO room;

        IF hunter.is_bot THEN
            PERFORM private.apply_hunter_shot(room, private.bot_target(hunter));
        END IF;
    ELSE
        PERFORM private.continue_game(p_room_id, p_next);
    END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.open_voting(p_room public.rooms)
RETURNS void AS $$
BEGIN
    DELETE FROM public.votes WHERE room_id = p_room.id;
    PERFORM private.add_log(p_room.id, p_room.round,
        'Voting has begun! Cast your vote on the suspect.', 'info',
        jsonb_build_object('key', 'votingOpens'));
    UPDATE public.rooms SET status = 'voting', updated_at = now() WHERE id = p_room.id;
    PERFORM private.play_bots(p_room.id);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Records a player's night action; a NULL target is a pass. Returns the result to
-- show them, which for an inspection is what they learned. People and bots both
-- act through this function, so the same rules hold for both.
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
        WHEN 'witch_heal' THEN p_player.role = 'Witch' AND NOT p_player.witch_used_save
        WHEN 'witch_kill' THEN p_player.role = 'Witch' AND NOT p_player.witch_used_kill
        WHEN 'sorceress_inspect' THEN p_player.role = 'Sorceress'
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
                    WHEN 'seer_inspect' THEN jsonb_build_object('isEvil', target.team = 'evil')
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

CREATE OR REPLACE FUNCTION public.submit_night_action(p_room_id uuid, p_action_type text, p_target_id uuid)
RETURNS jsonb AS $$
BEGIN
    RETURN private.take_night_action(private.lock_room_as_member(p_room_id), p_action_type, p_target_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Applies this night's actions. Whoever has not acted passes.
CREATE OR REPLACE FUNCTION private.apply_night(p_room public.rooms)
RETURNS void AS $$
DECLARE
    wolf_target uuid;
    poison_target uuid;
    dead uuid[] := '{}';
    victim record;
BEGIN
    PERFORM private.play_bot_witches(p_room);
    wolf_target := private.pack_target(p_room.id, p_room.round);

    SELECT target_id INTO poison_target FROM public.night_actions
    WHERE room_id = p_room.id AND round = p_room.round
      AND action_type = 'witch_kill' AND target_id IS NOT NULL
    LIMIT 1;

    IF wolf_target IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.night_actions
        WHERE room_id = p_room.id AND round = p_room.round
          AND action_type IN ('doctor_heal', 'witch_heal') AND target_id = wolf_target
    ) THEN
        dead := dead || wolf_target;
        PERFORM private.kill_player(wolf_target, 'night_kill');
    END IF;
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

-- Casts, changes or (p_retract) removes the caller's vote. A NULL target skips.
CREATE OR REPLACE FUNCTION public.submit_vote(p_room_id uuid, p_target_id uuid, p_retract boolean DEFAULT false)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    room public.rooms;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    IF room.status <> 'voting' THEN
        RAISE EXCEPTION 'Voting is not open.';
    END IF;
    IF NOT caller.is_alive THEN
        RAISE EXCEPTION 'Dead players cannot vote.';
    END IF;

    IF p_retract THEN
        DELETE FROM public.votes
        WHERE room_id = p_room_id AND round = room.round AND voter_id = caller.id;
        RETURN;
    END IF;

    IF p_target_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.players WHERE id = p_target_id AND room_id = p_room_id AND is_alive
    ) THEN
        RAISE EXCEPTION 'You cannot choose this player.';
    END IF;

    INSERT INTO public.votes (room_id, round, voter_id, target_id)
    VALUES (p_room_id, room.round, caller.id, p_target_id)
    ON CONFLICT (room_id, round, voter_id) DO UPDATE SET target_id = EXCLUDED.target_id;
    PERFORM private.play_bots(p_room_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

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
    END IF;

    PERFORM private.after_deaths(p_room.id, ARRAY[executed.id], 'night');
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Adds bots to the lobby, as many as asked for or as there are names left.
CREATE OR REPLACE FUNCTION public.add_bots(p_room_id uuid, p_count int DEFAULT 1)
RETURNS void AS $$
BEGIN
    PERFORM private.require_lobby(private.lock_room_as_host(p_room_id));

    INSERT INTO public.players (room_id, session_id, name, avatar, is_ready, is_bot, joined_at)
    SELECT p_room_id, 'bot:' || gen_random_uuid(), free.name, '🤖', true, true, clock_timestamp()
    FROM (
        SELECT name FROM unnest(ARRAY['Ada', 'Bruno', 'Cleo', 'Dara', 'Ezra', 'Freya', 'Gus', 'Hana',
            'Igor', 'Juno', 'Kaya', 'Leo', 'Mira', 'Nico', 'Otis']) AS name
        WHERE name NOT IN (SELECT p.name FROM public.players p WHERE p.room_id = p_room_id)
        ORDER BY random()
        LIMIT GREATEST(COALESCE(p_count, 1), 1)
    ) AS free;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'There is no room for another bot.';
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Removes the caller. A leaving host hands over to the longest-present person, and
-- the last person to leave deletes the room.
CREATE OR REPLACE FUNCTION public.leave_room(p_room_id uuid)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    next_host uuid;
BEGIN
    SELECT id INTO next_host FROM public.players
    WHERE room_id = p_room_id AND id <> caller.id AND NOT is_bot
    ORDER BY joined_at
    LIMIT 1;

    IF next_host IS NULL THEN
        DELETE FROM public.rooms WHERE id = p_room_id;
        RETURN;
    END IF;

    IF caller.is_host THEN
        PERFORM private.make_host(p_room_id, next_host);
    END IF;
    DELETE FROM public.players WHERE id = caller.id;
    -- The bots may have been waiting for this person
    PERFORM private.play_bots(p_room_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Returns a finished game to the lobby with the same players.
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
        witch_used_save = false, witch_used_kill = false
    WHERE room_id = p_room_id;

    DELETE FROM public.night_actions WHERE room_id = p_room_id;
    DELETE FROM public.votes WHERE room_id = p_room_id;
    DELETE FROM public.game_logs WHERE room_id = p_room_id;

    UPDATE public.rooms SET status = 'lobby', round = 1, winner = NULL, updated_at = now()
    WHERE id = p_room_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.add_bots(uuid, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_bots(uuid, int) TO authenticated;

NOTIFY pgrst, 'reload schema';
