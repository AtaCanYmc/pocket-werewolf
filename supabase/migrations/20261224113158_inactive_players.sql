-- A bot takes the seat of a person who leaves, or whom the host replaces, during a game.
-- Players see who is not connected.

-- Lets the bots do what the current phase waits for. They vote after the people,
-- who can this way lead the vote. A dead bot Hunter shoots. Safe to call again.
CREATE OR REPLACE FUNCTION private.play_bots(p_room_id uuid)
RETURNS void AS $$
DECLARE
    room public.rooms;
    hunter public.players;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;

    IF room.status = 'night' THEN
        PERFORM private.play_bot_night(room);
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

-- Gives a Hunter among the newly dead a last shot, or continues the game.
CREATE OR REPLACE FUNCTION private.after_deaths(p_room_id uuid, p_dead uuid[], p_next text)
RETURNS void AS $$
DECLARE
    hunter public.players;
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
        WHERE id = p_room_id;
        PERFORM private.play_bots(p_room_id);
    ELSE
        PERFORM private.continue_game(p_room_id, p_next);
    END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Puts a bot in the seat of a person who is gone, so that a running game keeps all
-- of its roles. The bot takes over the name, the role and what the person did.
CREATE OR REPLACE FUNCTION private.hand_to_bot(p_player public.players)
RETURNS void AS $$
BEGIN
    UPDATE public.players
    SET is_bot = true, session_id = 'bot:' || gen_random_uuid(), avatar = '🤖', is_host = false, is_ready = true
    WHERE id = p_player.id;
    DELETE FROM private.player_heartbeats WHERE player_id = p_player.id;

    IF p_player.is_alive THEN
        PERFORM private.add_log(p_player.room_id, (SELECT round FROM public.rooms WHERE id = p_player.room_id),
            format('🤖 %s is gone. A bot plays on in their place.', p_player.name), 'info',
            jsonb_build_object('key', 'botTookOver', 'player', p_player.name));
    END IF;
    -- The game may have been waiting for this person
    PERFORM private.play_bots(p_player.room_id);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Whether a person's browser has not reported in for 25 seconds.
CREATE OR REPLACE FUNCTION private.is_away(p_player public.players)
RETURNS boolean AS $$
    SELECT NOT p_player.is_bot AND COALESCE(
        (SELECT seen_at FROM private.player_heartbeats WHERE player_id = p_player.id), p_player.joined_at
    ) <= clock_timestamp() - INTERVAL '25 seconds';
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

-- Removes a player from the lobby. Once the game has begun, a bot takes the seat.
CREATE OR REPLACE FUNCTION public.kick_player(p_room_id uuid, p_player_id uuid)
RETURNS void AS $$
DECLARE
    room public.rooms := private.lock_room_as_host(p_room_id);
    target public.players;
BEGIN
    SELECT * INTO target FROM public.players
    WHERE id = p_player_id AND room_id = p_room_id AND NOT is_host;

    IF room.status = 'lobby' THEN
        DELETE FROM public.players WHERE id = target.id;
    ELSIF NOT target.is_bot THEN
        PERFORM private.hand_to_bot(target);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Removes the caller, or puts a bot in their seat once the game has begun. A leaving
-- host hands over to the longest-present person, and the last person to leave
-- deletes the room.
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
    IF (SELECT status FROM public.rooms WHERE id = p_room_id) = 'lobby' THEN
        DELETE FROM public.players WHERE id = caller.id;
    ELSE
        PERFORM private.hand_to_bot(caller);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Makes the caller host if the current host has been silent for 25 seconds.
-- Returns whether the caller is the host now.
CREATE OR REPLACE FUNCTION public.claim_host(p_room_id uuid)
RETURNS boolean AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
BEGIN
    IF caller.is_host THEN
        RETURN true;
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.players p
        WHERE p.room_id = p_room_id AND p.is_host AND NOT private.is_away(p)
    ) THEN
        RETURN false;
    END IF;

    PERFORM private.make_host(p_room_id, caller.id);
    PERFORM public.heartbeat(p_room_id);
    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Everything the caller may know about their room, and nothing else. This is the
-- only way for a client to read players, actions, votes and logs, so any new
-- secret has to be filtered here.
CREATE OR REPLACE FUNCTION public.get_player_view(p_room_id uuid)
RETURNS jsonb AS $$
DECLARE
    caller public.players;
    room public.rooms;
    hunts boolean;
BEGIN
    SELECT * INTO caller FROM public.players
    WHERE room_id = p_room_id AND session_id = auth.uid()::text
    ORDER BY joined_at
    LIMIT 1;
    IF caller.id IS NULL THEN
        RAISE EXCEPTION 'You are not in this room.';
    END IF;

    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    hunts := COALESCE(private.can_hunt(caller), false);

    RETURN jsonb_build_object(
        'room', to_jsonb(room),
        -- Lets a phone with a wrong clock count down to phase_end_time correctly
        'server_time', clock_timestamp(),

        'players', (
            SELECT jsonb_agg(
                to_jsonb(p)
                || CASE WHEN p.id = caller.id
                    OR room.status = 'ended'
                    OR (NOT p.is_alive AND p.is_revealed)
                    OR (hunts AND p.role = 'Werewolf')
                    OR (caller.role = 'KnowingMinion' AND p.role IN ('Werewolf', 'DreamWolf'))
                THEN '{}'::jsonb ELSE '{"role": null, "team": null}'::jsonb END
                || CASE WHEN p.id = caller.id
                THEN '{}'::jsonb ELSE '{"witch_used_save": null, "witch_used_kill": null}'::jsonb END
                || jsonb_build_object('is_away', private.is_away(p))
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
                OR (l.target_role = 'Ghost' AND NOT caller.is_alive)
            )
        ),

        'can_hunt', hunts,

        -- Whom the Witch can still save tonight. Not who is attacking them.
        'pack_target_id', CASE
            WHEN room.status = 'night' AND caller.role = 'Witch' AND caller.is_alive AND NOT caller.witch_used_save
            THEN private.pack_target(p_room_id, room.round)
        END,

        'night_progress', CASE
            WHEN room.status = 'night' AND caller.is_host
            THEN (SELECT to_jsonb(n) FROM private.night_progress(p_room_id, room.round) n)
        END
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp;

-- A bot Witch acts when the night ends, once the pack's choice is final. She
-- always saves herself, others half of the time, and rarely uses the poison.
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
        IF victim IS NOT NULL AND NOT bot.witch_used_save AND (victim = bot.id OR random() < 0.5) THEN
            PERFORM private.take_night_action(bot, 'witch_heal', victim);
        ELSIF p_room.round > 1 AND NOT bot.witch_used_kill AND random() < 0.25 THEN
            PERFORM private.take_night_action(bot, 'witch_kill', private.bot_target(bot));
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

NOTIFY pgrst, 'reload schema';
