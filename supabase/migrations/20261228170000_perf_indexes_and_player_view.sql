-- Phase 3 performance optimization:
-- 1. Composite indexes for hot per-poll/heartbeat predicates and log ordering.
-- 2. Replace 2N correlated per-player subqueries in get_player_view() with LEFT JOINs.

CREATE INDEX IF NOT EXISTS idx_players_room_session ON public.players(room_id, session_id);
CREATE INDEX IF NOT EXISTS idx_game_logs_room_created ON public.game_logs(room_id, created_at DESC, id DESC);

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
                || jsonb_build_object(
                    'is_away',
                    NOT p.is_bot AND COALESCE(h.seen_at, p.joined_at) <= clock_timestamp() - INTERVAL '25 seconds'
                )
                || CASE WHEN s.session_id IS NOT NULL
                    THEN jsonb_build_object('games', s.games, 'wins', s.wins)
                    ELSE '{}'::jsonb END
                ORDER BY p.joined_at, p.id
            )
            FROM public.players p
            LEFT JOIN private.player_heartbeats h ON h.player_id = p.id
            LEFT JOIN private.room_scores s ON s.room_id = p_room_id AND s.session_id = p.session_id
            WHERE p.room_id = p_room_id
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
                -- An accusation is made out loud, as it needs a second voice. The verdict stays secret.
                OR (room.status = 'voting' AND room.settings->'court'->>'stage' = 'accusing' AND v.round = room.round)
            )
        ),
        'votes_cast', (
            SELECT count(*) FROM public.votes WHERE room_id = p_room_id AND round = room.round
        ),

        'logs', (
            SELECT COALESCE(jsonb_agg(seen.entry ORDER BY seen.created_at, seen.id), '[]')
            FROM (
                SELECT to_jsonb(l) AS entry, l.created_at, l.id, l.type,
                    row_number() OVER (PARTITION BY l.type = 'chat' ORDER BY l.created_at DESC, l.id DESC) AS nth
                FROM public.game_logs l
                WHERE l.room_id = p_room_id AND (
                    l.target_role IS NULL
                    OR (l.target_role = 'Werewolf' AND hunts)
                    -- The Medium hears the dead, but cannot answer them
                    OR (l.target_role = 'Ghost' AND (NOT caller.is_alive OR caller.role = 'Medium'))
                )
            ) AS seen
            -- Every phone loads this again and again, so a long chat must not come along whole
            WHERE seen.type <> 'chat' OR seen.nth <= 100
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

CREATE OR REPLACE FUNCTION public.schema_version()
RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path = '' AS
$$ SELECT 20261228170000 $$;

GRANT EXECUTE ON FUNCTION public.schema_version() TO anon, authenticated, service_role;
