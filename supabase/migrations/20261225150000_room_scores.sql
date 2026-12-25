-- How many games each person played and won in a room, until the room is deleted.
CREATE TABLE IF NOT EXISTS private.room_scores (
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL,
    games INT NOT NULL,
    wins INT NOT NULL,
    PRIMARY KEY (room_id, session_id)
);

-- Counts a finished game for every person who played it to the end. Who won is the
-- same as in isWinner() in src/utils/isWinner.ts.
CREATE OR REPLACE FUNCTION private.count_game()
RETURNS trigger AS $$
BEGIN
    INSERT INTO private.room_scores AS s (room_id, session_id, games, wins)
    SELECT NEW.id, session_id, 1, bool_or(COALESCE(CASE
        WHEN NEW.winner = 'jester' THEN role = 'Jester' AND death_reason = 'lynched'
        WHEN NEW.winner = 'serial_killer' THEN role = 'SerialKiller' AND is_alive
        WHEN role = 'Survivor' THEN is_alive AND NEW.winner IN ('good', 'evil')
        ELSE team = NEW.winner
    END, false))::int
    FROM public.players
    WHERE room_id = NEW.id AND NOT is_bot
    GROUP BY session_id
    ON CONFLICT (room_id, session_id) DO UPDATE SET games = s.games + 1, wins = s.wins + EXCLUDED.wins;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS count_game ON public.rooms;
CREATE TRIGGER count_game AFTER UPDATE ON public.rooms
    FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'ended')
    EXECUTE FUNCTION private.count_game();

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
                    OR (hunts AND p.role IN ('Werewolf', 'ShadowWolf', 'AlphaWolf'))
                    OR (caller.role = 'KnowingMinion' AND p.role IN ('Werewolf', 'ShadowWolf', 'AlphaWolf', 'DreamWolf'))
                THEN '{}'::jsonb ELSE '{"role": null, "team": null}'::jsonb END
                || CASE WHEN p.id = caller.id
                THEN '{}'::jsonb ELSE '{"witch_used_save": null, "witch_used_kill": null}'::jsonb END
                || CASE WHEN p.id = caller.id OR room.status = 'ended'
                THEN '{}'::jsonb ELSE '{"lover_id": null, "turned_from": null}'::jsonb END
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
