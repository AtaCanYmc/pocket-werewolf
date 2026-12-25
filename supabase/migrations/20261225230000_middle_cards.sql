-- A house rule for One Night: three roles more than there are players, which stay in the middle.

-- The three roles that nobody got in a One Night game with cards in the middle.
-- Secret until the game is over.
CREATE TABLE IF NOT EXISTS private.middle_cards (
    room_id UUID PRIMARY KEY REFERENCES public.rooms(id) ON DELETE CASCADE,
    roles TEXT[] NOT NULL
);

CREATE OR REPLACE FUNCTION private.continue_game(p_room_id uuid, p_next text)
RETURNS void AS $$
DECLARE
    alive int;
    evil int;
    killers int;
    white_wolves int;
    evil_caught boolean;
    one_night boolean;
    no_evil_dealt boolean;
    executed boolean;
    won_by text;
    current_round int;
BEGIN
    SELECT count(*) FILTER (WHERE is_alive), count(*) FILTER (WHERE is_alive AND team = 'evil'),
        count(*) FILTER (WHERE is_alive AND role = 'SerialKiller'),
        count(*) FILTER (WHERE is_alive AND role = 'WhiteWolf'),
        COALESCE(bool_or(NOT is_alive AND team = 'evil' AND death_reason <> 'night_kill'), false),
        NOT COALESCE(bool_or(team = 'evil'), false),
        COALESCE(bool_or(death_reason = 'lynched'), false)
    INTO alive, evil, killers, white_wolves, evil_caught, no_evil_dealt, executed
    FROM public.players
    WHERE room_id = p_room_id;

    SELECT COALESCE(settings->>'mode' = 'one_night', false) INTO one_night
    FROM public.rooms WHERE id = p_room_id;

    won_by := CASE
        WHEN alive = 0 THEN 'draw'
        -- Whoever wants to be the last one alive keeps every other side from winning
        WHEN killers > 0 AND white_wolves > 0 THEN CASE
            -- As the last two and lovers, neither can outlive the other
            WHEN alive = 2 AND EXISTS (
                SELECT 1 FROM public.players p JOIN public.players lover ON lover.id = p.lover_id
                WHERE p.room_id = p_room_id AND p.is_alive AND lover.is_alive
            ) THEN 'draw'
        END
        WHEN killers >= alive - killers THEN 'serial_killer'
        WHEN white_wolves >= alive - white_wolves THEN 'white_wolf'
        WHEN killers > 0 OR white_wolves > 0 THEN NULL
        WHEN no_evil_dealt AND EXISTS (SELECT 1 FROM private.middle_cards WHERE room_id = p_room_id) THEN CASE
            WHEN p_next = 'dawn' THEN NULL -- The village has to find out by itself
            WHEN executed THEN 'draw'
            ELSE 'good'
        END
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
    middle int := CASE WHEN room.settings->>'mode' = 'one_night'
        AND (room.settings->>'middleCards')::boolean THEN 3 ELSE 0 END;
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
    IF COALESCE(cardinality(dealt), 0) <> player_count + middle THEN
        IF middle > 0 THEN
            RAISE EXCEPTION 'The deck must have one role per player and three more for the middle.';
        END IF;
        RAISE EXCEPTION 'The deck must have exactly one role per player.';
    END IF;
    IF room.settings->>'mode' = 'one_night' AND dealt && ARRAY['SerialKiller', 'Jailer', 'WhiteWolf'] THEN
        RAISE EXCEPTION 'The Serial Killer, the Jailer and the White Wolf need more than one night. Take them out of the deck, or play Classic.';
    END IF;

    UPDATE public.players p
    SET role = r.id, team = r.team, is_alive = true, is_revealed = false,
        death_reason = NULL, death_round = NULL,
        witch_used_save = false, witch_used_kill = false, lover_id = NULL, turned_from = NULL, in_jail = false
    FROM (
        SELECT id, row_number() OVER (ORDER BY id) AS seat
        FROM public.players WHERE room_id = p_room_id
    ) AS seats
    JOIN private.roles r ON r.id = dealt[seats.seat]
    WHERE p.id = seats.id;

    DELETE FROM private.middle_cards WHERE room_id = p_room_id;
    IF middle > 0 THEN
        INSERT INTO private.middle_cards (room_id, roles) VALUES (p_room_id, dealt[player_count + 1:]);
    END IF;

    DELETE FROM public.night_actions WHERE room_id = p_room_id;
    DELETE FROM public.votes WHERE room_id = p_room_id;
    DELETE FROM public.game_logs WHERE room_id = p_room_id;
    PERFORM private.add_log(p_room_id, 1, 'A new game has begun. Roles have been distributed!', 'info',
        jsonb_build_object('key', 'gameStarted'));

    UPDATE public.rooms
    SET status = 'role_reveal', round = 1, winner = NULL,
        settings = settings - 'pendingHunter' - 'dayEvent' - 'nightEvent' - 'runoff' - 'condemned', updated_at = now()
    WHERE id = p_room_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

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
                    OR (hunts AND private.in_pack(p.role))
                    OR (caller.role = 'KnowingMinion' AND (private.in_pack(p.role) OR p.role = 'DreamWolf'))
                THEN CASE
                    -- The pack must not know who will turn on it
                    WHEN p.role = 'WhiteWolf' AND p.id <> caller.id AND NOT p.is_revealed AND room.status <> 'ended'
                    THEN '{"role": "Werewolf"}'::jsonb ELSE '{}'::jsonb END
                ELSE '{"role": null, "team": null}'::jsonb END
                || CASE WHEN p.id = caller.id
                THEN '{}'::jsonb ELSE '{"witch_used_save": null, "witch_used_kill": null}'::jsonb END
                || CASE WHEN p.id = caller.id OR room.status = 'ended'
                THEN '{}'::jsonb ELSE '{"lover_id": null, "turned_from": null, "in_jail": null}'::jsonb END
                || jsonb_build_object('is_away', private.is_away(p))
                || COALESCE((
                    SELECT jsonb_build_object('games', s.games, 'wins', s.wins) FROM private.room_scores s
                    WHERE s.room_id = p_room_id AND s.session_id = p.session_id
                ), '{}')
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
                -- The Medium hears the dead, but cannot answer them
                OR (l.target_role = 'Ghost' AND (NOT caller.is_alive OR caller.role = 'Medium'))
            )
        ),

        'middle_cards', CASE
            WHEN room.status = 'ended' THEN (SELECT to_jsonb(roles) FROM private.middle_cards WHERE room_id = p_room_id)
        END,

        'can_hunt', hunts,

        -- Whom the Witch can still save tonight, not who is attacking them, and whom an Alpha Wolf can turn
        'pack_target_id', CASE
            WHEN room.status = 'night' AND caller.is_alive
                AND (caller.role = 'AlphaWolf' OR caller.role = 'Witch' AND NOT caller.witch_used_save)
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
