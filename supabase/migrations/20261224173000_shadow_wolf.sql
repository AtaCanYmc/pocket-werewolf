-- The Shadow Wolf hunts with the pack, but a Seer who looks at it finds nothing.
INSERT INTO private.roles (id, team, name) VALUES
    ('ShadowWolf', 'evil', 'Gölge Kurt')
ON CONFLICT (id) DO UPDATE SET team = EXCLUDED.team, name = EXCLUDED.name;

CREATE OR REPLACE FUNCTION private.can_hunt(p_player public.players)
RETURNS boolean AS $$
    SELECT p_player.is_alive AND (
        p_player.role IN ('Werewolf', 'ShadowWolf')
        OR (p_player.role = 'DreamWolf' AND EXISTS (
            SELECT 1 FROM public.players
            WHERE room_id = p_player.room_id AND role IN ('Werewolf', 'ShadowWolf') AND NOT is_alive
        ))
    );
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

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
        (p.role IN ('Werewolf', 'ShadowWolf') AND private.can_hunt(p_bot))
        OR (p_bot.role = 'KnowingMinion' AND p.role IN ('Werewolf', 'ShadowWolf', 'DreamWolf'))
        -- Everyone knows a Mayor who has come forward, and the village can trust them
        OR (p_bot.team = 'good' AND p.role = 'Mayor' AND p.is_revealed)
    );
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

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
                    OR (hunts AND p.role IN ('Werewolf', 'ShadowWolf'))
                    OR (caller.role = 'KnowingMinion' AND p.role IN ('Werewolf', 'ShadowWolf', 'DreamWolf'))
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
