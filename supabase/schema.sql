-- ==============================================================================
-- POCKET WEREWOLF - SUPABASE POSTGRESQL SCHEMA
-- BaaS (Backend as a Service) & Realtime Channels Configuration
-- ==============================================================================

-- 1. Rooms Table
CREATE TABLE IF NOT EXISTS public.rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(8) UNIQUE NOT NULL,
    host_session_id TEXT NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'lobby', -- 'lobby', 'role_reveal', 'night', 'hunter_shot', 'dawn', 'day', 'voting', 'ended'
    round INT NOT NULL DEFAULT 1,
    phase_timer_seconds INT DEFAULT 60,
    phase_end_time TIMESTAMPTZ,
    is_timer_paused BOOLEAN DEFAULT FALSE,
    timer_remaining_ms INT DEFAULT 0,
    deck JSONB DEFAULT '[]'::jsonb,
    settings JSONB DEFAULT '{
        "revealRoleOnDeath": true,
        "nightDuration": 45,
        "dayDuration": 90,
        "votingDuration": 45,
        "allowSelfProtect": true,
        "anonymousVoting": false
    }'::jsonb,
    winner VARCHAR(32) DEFAULT NULL, -- 'good' (Villagers), 'evil' (Werewolves), 'draw'
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Players Table
CREATE TABLE IF NOT EXISTS public.players (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL,
    name VARCHAR(50) NOT NULL,
    avatar TEXT DEFAULT '🐺',
    is_host BOOLEAN DEFAULT FALSE,
    is_ready BOOLEAN DEFAULT FALSE,
    is_alive BOOLEAN DEFAULT TRUE,
    is_revealed BOOLEAN DEFAULT FALSE,
    role VARCHAR(50) DEFAULT NULL, -- 'Werewolf', 'Villager', 'Seer', 'Doctor', 'Witch', 'Hunter', 'Sorceress', 'BlindMinion', 'KnowingMinion', 'DreamWolf'
    team VARCHAR(20) DEFAULT NULL, -- 'good', 'evil'
    death_reason TEXT DEFAULT NULL, -- 'night_kill', 'lynched', 'witch_poison', 'hunter_shot'
    death_round INT DEFAULT NULL,
    witch_used_save BOOLEAN DEFAULT FALSE,
    witch_used_kill BOOLEAN DEFAULT FALSE,
    joined_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Night Actions Table
CREATE TABLE IF NOT EXISTS public.night_actions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    round INT NOT NULL,
    actor_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    action_type VARCHAR(50) NOT NULL, -- 'werewolf_kill', 'seer_inspect', 'doctor_heal', 'witch_heal', 'witch_kill', 'sorceress_inspect'
    target_id UUID REFERENCES public.players(id) ON DELETE SET NULL,
    result JSONB DEFAULT NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Votes Table
CREATE TABLE IF NOT EXISTS public.votes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    round INT NOT NULL,
    voter_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    target_id UUID REFERENCES public.players(id) ON DELETE CASCADE, -- NULL indicates a Blank / Skip (Pas) vote
    created_at TIMESTAMPTZ DEFAULT now(),
    CONSTRAINT unique_voter_per_round UNIQUE (room_id, round, voter_id)
);

-- 5. Game Logs & Town Chat Table (Narrative Events & Player Discussion)
CREATE TABLE IF NOT EXISTS public.game_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    round INT NOT NULL DEFAULT 1,
    message TEXT NOT NULL,
    type VARCHAR(32) NOT NULL DEFAULT 'info', -- 'info', 'night_result', 'lynch', 'warning', 'chat'
    sender_id UUID REFERENCES public.players(id) ON DELETE SET NULL,
    sender_name VARCHAR(50) DEFAULT NULL,
    sender_avatar VARCHAR(10) DEFAULT NULL,
    target_role VARCHAR(50) DEFAULT NULL, -- Null is visible to all; 'Werewolf' visible only to wolves
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ==============================================================================
-- Indexes (For Optimized Query Performance)
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_rooms_code ON public.rooms(code);
CREATE INDEX IF NOT EXISTS idx_players_room_id ON public.players(room_id);
CREATE INDEX IF NOT EXISTS idx_players_session_id ON public.players(session_id);
CREATE INDEX IF NOT EXISTS idx_night_actions_room_round ON public.night_actions(room_id, round);
CREATE INDEX IF NOT EXISTS idx_votes_room_round ON public.votes(room_id, round);
CREATE INDEX IF NOT EXISTS idx_game_logs_room ON public.game_logs(room_id);

-- ==============================================================================
-- Row Level Security (RLS) Configuration
-- Allows public anonymous clients to participate and play seamlessly
-- ==============================================================================
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.night_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read on rooms" ON public.rooms;
CREATE POLICY "Allow public read on rooms" ON public.rooms FOR SELECT USING (true);
-- No INSERT policy: rows are created only by create_room() and join_room().
DROP POLICY IF EXISTS "Allow public insert on rooms" ON public.rooms;
DROP POLICY IF EXISTS "Allow public update on rooms" ON public.rooms;
CREATE POLICY "Allow public update on rooms" ON public.rooms FOR UPDATE USING (true);
DROP POLICY IF EXISTS "Allow public delete on rooms" ON public.rooms;
CREATE POLICY "Allow public delete on rooms" ON public.rooms FOR DELETE USING (true);

DROP POLICY IF EXISTS "Allow public read on players" ON public.players;
CREATE POLICY "Allow public read on players" ON public.players FOR SELECT USING (true);
-- No INSERT policy: rows are created only by create_room() and join_room().
DROP POLICY IF EXISTS "Allow public insert on players" ON public.players;
DROP POLICY IF EXISTS "Allow public update on players" ON public.players;
CREATE POLICY "Allow public update on players" ON public.players FOR UPDATE USING (true);
DROP POLICY IF EXISTS "Allow public delete on players" ON public.players;
CREATE POLICY "Allow public delete on players" ON public.players FOR DELETE USING (true);

DROP POLICY IF EXISTS "Allow public read on night_actions" ON public.night_actions;
CREATE POLICY "Allow public read on night_actions" ON public.night_actions FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow public insert on night_actions" ON public.night_actions;
CREATE POLICY "Allow public insert on night_actions" ON public.night_actions FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Allow public update on night_actions" ON public.night_actions;
CREATE POLICY "Allow public update on night_actions" ON public.night_actions FOR UPDATE USING (true);
DROP POLICY IF EXISTS "Allow public delete on night_actions" ON public.night_actions;
CREATE POLICY "Allow public delete on night_actions" ON public.night_actions FOR DELETE USING (true);

DROP POLICY IF EXISTS "Allow public read on votes" ON public.votes;
CREATE POLICY "Allow public read on votes" ON public.votes FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow public insert on votes" ON public.votes;
CREATE POLICY "Allow public insert on votes" ON public.votes FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Allow public update on votes" ON public.votes;
CREATE POLICY "Allow public update on votes" ON public.votes FOR UPDATE USING (true);
DROP POLICY IF EXISTS "Allow public delete on votes" ON public.votes;
CREATE POLICY "Allow public delete on votes" ON public.votes FOR DELETE USING (true);

DROP POLICY IF EXISTS "Allow public read on game_logs" ON public.game_logs;
CREATE POLICY "Allow public read on game_logs" ON public.game_logs FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow public insert on game_logs" ON public.game_logs;
CREATE POLICY "Allow public insert on game_logs" ON public.game_logs FOR INSERT WITH CHECK (true);

-- ==============================================================================
-- Realtime Publication Setup (Supabase Realtime)
-- ==============================================================================
DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.rooms;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.players;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.night_actions;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.votes;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.game_logs;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- ==============================================================================
-- Automated Stale Rooms Cleanup Stored Procedure
-- Purges abandoned lobbies (> 6 hours) and finished/stale matches (> 24 hours).
-- Cascades automatically to players, actions, votes, and logs.
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_rooms_status_created_at ON public.rooms(status, created_at);

CREATE OR REPLACE FUNCTION public.cleanup_stale_rooms()
RETURNS integer AS $$
DECLARE
    deleted_count integer;
BEGIN
    WITH deleted_rooms AS (
        DELETE FROM public.rooms
        WHERE (status = 'lobby' AND created_at < now() - INTERVAL '6 hours')
           OR (created_at < now() - INTERVAL '24 hours')
        RETURNING id
    )
    SELECT count(*) INTO deleted_count FROM deleted_rooms;
    
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp;

-- ==============================================================================
-- Daily 02:00 AM Game Logs & Maintenance Cleanup
-- Purges old chat logs and game events every day at 02:00 AM (server time).
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.cleanup_daily_game_logs()
RETURNS integer AS $$
DECLARE
    deleted_count integer;
BEGIN
    -- Delete all game logs older than 24 hours
    WITH deleted_logs AS (
        DELETE FROM public.game_logs
        WHERE created_at < now() - INTERVAL '24 hours'
        RETURNING id
    )
    SELECT count(*) INTO deleted_count FROM deleted_logs;
    
    -- Also trigger stale rooms purge
    PERFORM public.cleanup_stale_rooms();
    
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp;

-- Grant execution permissions
GRANT EXECUTE ON FUNCTION public.cleanup_stale_rooms() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cleanup_daily_game_logs() TO anon, authenticated, service_role;

-- Optional pg_cron scheduling at 02:00 AM every night (if pg_cron extension is active)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
        PERFORM cron.unschedule('daily-game-logs-cleanup');
        PERFORM cron.schedule(
            'daily-game-logs-cleanup',
            '0 2 * * *',
            'SELECT public.cleanup_daily_game_logs();'
        );
    END IF;
EXCEPTION
    WHEN OTHERS THEN NULL;
END $$;

-- ==============================================================================
-- 6. System Settings & Admin Security (Configurable via Supabase Dashboard)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.app_settings (
    key TEXT PRIMARY KEY,
    value TEXT,
    description TEXT,
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Seed default admin_password setting (empty by default = room creation is public)
INSERT INTO public.app_settings (key, value, description)
VALUES ('admin_password', '', 'Password required to create rooms. If empty, room creation is public.')
ON CONFLICT (key) DO NOTHING;

-- Enable RLS on app_settings to prevent exposing raw values via public REST API
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- 1. Checks if room creation requires an admin password (returns boolean without exposing password)
CREATE OR REPLACE FUNCTION public.is_admin_password_required()
RETURNS boolean AS $$
DECLARE
    pwd text;
BEGIN
    SELECT value INTO pwd FROM public.app_settings WHERE key = 'admin_password';
    RETURN (pwd IS NOT NULL AND length(trim(pwd)) > 0);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp;

-- 2. Securely verifies the provided admin password inside PostgreSQL
CREATE OR REPLACE FUNCTION public.verify_admin_password(input_password text)
RETURNS boolean AS $$
DECLARE
    actual_pwd text;
BEGIN
    SELECT value INTO actual_pwd FROM public.app_settings WHERE key = 'admin_password';
    
    -- If no password is set in database, verification passes automatically
    IF actual_pwd IS NULL OR length(trim(actual_pwd)) = 0 THEN
        RETURN true;
    END IF;
    
    RETURN (input_password IS NOT NULL AND trim(input_password) = trim(actual_pwd));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp;

-- Clients may ask whether a password is needed; only create_room() may check one.
GRANT EXECUTE ON FUNCTION public.is_admin_password_required() TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.verify_admin_password(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_admin_password(text) TO service_role;

-- ==============================================================================
-- 7. Room Creation and Joining
-- SECURITY DEFINER functions are the only way for clients to insert rooms and
-- players. Each call is one transaction, so a failure leaves nothing behind.
-- ==============================================================================

-- Earlier versions took the session ID from the client, which allowed impersonation.
DROP FUNCTION IF EXISTS public.create_room(text, text, text, jsonb, jsonb, text);
DROP FUNCTION IF EXISTS public.join_room(text, text, text, text);

-- Creates a room with its host player, enforcing the admin password.
CREATE OR REPLACE FUNCTION public.create_room(
    p_name text,
    p_avatar text,
    p_deck jsonb,
    p_settings jsonb,
    p_admin_password text DEFAULT NULL
)
RETURNS jsonb AS $$
DECLARE
    -- 32 characters, so "byte % 32" is unbiased. I, O, 0 and 1 are left out.
    caller_id constant text := auth.uid()::text;
    alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    random_bytes bytea;
    new_code text;
    new_room public.rooms;
    new_player public.players;
BEGIN
    IF caller_id IS NULL THEN
        RAISE EXCEPTION 'You must be signed in to create a room.';
    END IF;

    IF NOT public.verify_admin_password(p_admin_password) THEN
        RAISE EXCEPTION 'Incorrect admin password. Room creation is restricted.';
    END IF;

    -- Retry when the generated code is already taken.
    FOR attempt IN 1..10 LOOP
        -- The first 4 bytes of a v4 UUID are cryptographically random.
        random_bytes := uuid_send(gen_random_uuid());
        SELECT string_agg(substr(alphabet, get_byte(random_bytes, i) % 32 + 1, 1), '')
        INTO new_code
        FROM generate_series(0, 3) AS i;

        INSERT INTO public.rooms (code, host_session_id, deck, settings)
        VALUES (new_code, caller_id, p_deck, p_settings)
        ON CONFLICT (code) DO NOTHING
        RETURNING * INTO new_room;

        EXIT WHEN new_room.id IS NOT NULL;
    END LOOP;

    IF new_room.id IS NULL THEN
        RAISE EXCEPTION 'Could not generate a unique room code. Please try again.';
    END IF;

    INSERT INTO public.players (room_id, session_id, name, avatar, is_host, is_ready)
    VALUES (new_room.id, caller_id, p_name, p_avatar, true, true)
    RETURNING * INTO new_player;

    RETURN jsonb_build_object('room', to_jsonb(new_room), 'player', to_jsonb(new_player));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp;

-- Adds a player to a lobby, or reconnects a player who is already in the room.
CREATE OR REPLACE FUNCTION public.join_room(
    p_code text,
    p_name text,
    p_avatar text
)
RETURNS jsonb AS $$
DECLARE
    caller_id constant text := auth.uid()::text;
    found_room public.rooms;
    found_player public.players;
BEGIN
    IF caller_id IS NULL THEN
        RAISE EXCEPTION 'You must be signed in to join a room.';
    END IF;

    -- The row lock serializes joins, so one session cannot join twice at once.
    SELECT * INTO found_room FROM public.rooms
    WHERE code = upper(trim(p_code))
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Room not found. Please verify the room code.';
    END IF;

    SELECT * INTO found_player FROM public.players
    WHERE room_id = found_room.id AND session_id = caller_id
    ORDER BY joined_at
    LIMIT 1;

    IF found_room.status = 'lobby' THEN
        IF found_player.id IS NULL THEN
            INSERT INTO public.players (room_id, session_id, name, avatar)
            VALUES (found_room.id, caller_id, p_name, p_avatar)
            RETURNING * INTO found_player;
        ELSE
            UPDATE public.players SET name = p_name, avatar = p_avatar
            WHERE id = found_player.id
            RETURNING * INTO found_player;
        END IF;
    ELSIF found_player.id IS NULL THEN
        RAISE EXCEPTION 'Game is already in progress!';
    END IF;

    RETURN jsonb_build_object('room', to_jsonb(found_room), 'player', to_jsonb(found_player));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.create_room(text, text, jsonb, jsonb, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.join_room(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_room(text, text, jsonb, jsonb, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_room(text, text, text) TO authenticated;

-- Make the API pick up the new functions without a restart
NOTIFY pgrst, 'reload schema';


