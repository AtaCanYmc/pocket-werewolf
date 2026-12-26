-- Keeps what happened in each finished game, so that a room can tell the story of its evening.

-- What happened in each finished game of a room, for the story of the evening. Without the
-- chat, and without the votes if they were secret. Deleted with the room.
CREATE TABLE IF NOT EXISTS private.finished_games (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    game JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_finished_games_room_id ON private.finished_games(room_id);

-- Counts a finished game for every person who played it to the end, and keeps what
-- happened in it. Who won is the same as in isWinner() in src/utils/isWinner.ts.
CREATE OR REPLACE FUNCTION private.count_game()
RETURNS trigger AS $$
BEGIN
    INSERT INTO private.room_scores AS s (room_id, session_id, games, wins)
    SELECT NEW.id, session_id, 1, bool_or(COALESCE(CASE
        WHEN NEW.winner = 'jester' THEN role = 'Jester' AND death_reason = 'lynched'
        WHEN NEW.winner = 'serial_killer' THEN role = 'SerialKiller' AND is_alive
        WHEN role = 'WhiteWolf' THEN is_alive AND NEW.winner = 'white_wolf'
        WHEN role = 'Survivor' THEN is_alive AND NEW.winner IN ('good', 'evil')
        ELSE team = NEW.winner
    END, false))::int
    FROM public.players
    WHERE room_id = NEW.id AND NOT is_bot
    GROUP BY session_id
    ON CONFLICT (room_id, session_id) DO UPDATE SET games = s.games + 1, wins = s.wins + EXCLUDED.wins;

    INSERT INTO private.finished_games (room_id, game) VALUES (NEW.id, jsonb_build_object(
        'winner', NEW.winner,
        'players', (
            SELECT jsonb_agg(jsonb_build_object(
                'id', id, 'session_id', session_id, 'name', name, 'is_bot', is_bot, 'role', role, 'team', team,
                'is_alive', is_alive, 'death_reason', death_reason, 'death_round', death_round, 'turned_from', turned_from
            ) ORDER BY joined_at, id)
            FROM public.players WHERE room_id = NEW.id
        ),
        'night_actions', (
            SELECT COALESCE(jsonb_agg(jsonb_build_object(
                'round', round, 'actor_id', actor_id, 'action_type', action_type, 'target_id', target_id, 'result', result
            ) ORDER BY created_at), '[]')
            FROM public.night_actions WHERE room_id = NEW.id
        ),
        'votes', (
            SELECT COALESCE(jsonb_agg(jsonb_build_object(
                'round', round, 'voter_id', voter_id, 'target_id', target_id
            ) ORDER BY created_at), '[]')
            FROM public.votes
            WHERE room_id = NEW.id AND NOT COALESCE((NEW.settings->>'anonymousVoting')::boolean, false)
        ),
        -- The nights in which nobody could die
        'logs', (
            SELECT COALESCE(jsonb_agg(jsonb_build_object('round', round, 'event', event)), '[]')
            FROM public.game_logs WHERE room_id = NEW.id AND event->>'key' = 'nightTruce'
        )
    ));
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- The finished games of a room, oldest first, for its players and spectators. A game that is
-- still going on is not among them.
CREATE OR REPLACE FUNCTION public.get_finished_games(p_room_id uuid)
RETURNS jsonb AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.players WHERE room_id = p_room_id AND session_id = auth.uid()::text)
        AND NOT EXISTS (SELECT 1 FROM private.spectators WHERE room_id = p_room_id AND session_id = auth.uid()::text)
    THEN
        RAISE EXCEPTION 'You are not in this room.';
    END IF;
    RETURN (
        SELECT COALESCE(jsonb_agg(game ORDER BY id), '[]') FROM private.finished_games WHERE room_id = p_room_id
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.get_finished_games(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_finished_games(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.schema_version()
RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path = '' AS
$$ SELECT 20261226060000 $$;

NOTIFY pgrst, 'reload schema';
