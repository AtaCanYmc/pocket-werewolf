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
    winner VARCHAR(32) DEFAULT NULL, -- 'good' (Villagers), 'evil' (Werewolves), 'jester', 'serial_killer', 'white_wolf', 'draw'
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
    role VARCHAR(50) DEFAULT NULL, -- 'Werewolf', 'Villager', 'Seer', 'Doctor', 'Witch', 'Hunter', 'Sorceress', 'BlindMinion', 'KnowingMinion', 'DreamWolf', 'Jester', 'Bodyguard', 'Mayor', 'Survivor', 'ShadowWolf', 'Medium', 'Cupid', 'SerialKiller', 'AlphaWolf', 'Jailer', 'WhiteWolf'
    team VARCHAR(20) DEFAULT NULL, -- 'good', 'evil', 'neutral'
    death_reason TEXT DEFAULT NULL, -- 'night_kill', 'lynched', 'witch_poison', 'hunter_shot', 'heartbreak'
    death_round INT DEFAULT NULL,
    witch_used_save BOOLEAN DEFAULT FALSE,
    witch_used_kill BOOLEAN DEFAULT FALSE,
    joined_at TIMESTAMPTZ DEFAULT now(),
    is_bot BOOLEAN NOT NULL DEFAULT FALSE,
    is_ai BOOLEAN NOT NULL DEFAULT FALSE,
    lover_id UUID REFERENCES public.players(id) ON DELETE SET NULL, -- Whom Cupid linked them to; secret
    turned_from VARCHAR(50) DEFAULT NULL, -- The role before an Alpha Wolf turned them; secret
    in_jail BOOLEAN NOT NULL DEFAULT FALSE -- In the current night, or the last one by day; secret
);

-- The browser sends these as they are, and every phone in the room loads them again and again.
-- Without a limit, one person could use up the traffic of the whole project.
ALTER TABLE public.rooms DROP CONSTRAINT IF EXISTS rooms_deck_size;
ALTER TABLE public.rooms ADD CONSTRAINT rooms_deck_size CHECK (octet_length(deck::text) <= 8000);
ALTER TABLE public.rooms DROP CONSTRAINT IF EXISTS rooms_settings_size;
ALTER TABLE public.rooms ADD CONSTRAINT rooms_settings_size CHECK (octet_length(settings::text) <= 8000);
ALTER TABLE public.players DROP CONSTRAINT IF EXISTS players_avatar_size;
ALTER TABLE public.players ADD CONSTRAINT players_avatar_size CHECK (octet_length(avatar) <= 64);
ALTER TABLE public.players ADD COLUMN IF NOT EXISTS is_bot BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.players ADD COLUMN IF NOT EXISTS is_ai BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.players ADD COLUMN IF NOT EXISTS lover_id UUID REFERENCES public.players(id) ON DELETE SET NULL;
ALTER TABLE public.players ADD COLUMN IF NOT EXISTS turned_from VARCHAR(50) DEFAULT NULL;
ALTER TABLE public.players ADD COLUMN IF NOT EXISTS in_jail BOOLEAN NOT NULL DEFAULT FALSE;

-- 3. Night Actions Table
CREATE TABLE IF NOT EXISTS public.night_actions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    round INT NOT NULL,
    actor_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
    action_type VARCHAR(50) NOT NULL, -- 'werewolf_kill', 'seer_inspect', 'doctor_heal', 'witch_heal', 'witch_kill', 'sorceress_inspect', 'bodyguard_guard', 'cupid_link', 'serial_kill', 'alpha_turn', 'jail', 'white_kill', 'ghost_victim', 'ghost_suspect'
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

-- What happened, for clients to show in the player's language, such as
-- {"key": "executed", "player": "Ada", "role": "Seer"}. NULL for chat.
ALTER TABLE public.game_logs ADD COLUMN IF NOT EXISTS event JSONB DEFAULT NULL;

-- ==============================================================================
-- Indexes (For Optimized Query Performance)
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_rooms_code ON public.rooms(code);
CREATE INDEX IF NOT EXISTS idx_players_room_id ON public.players(room_id);
CREATE INDEX IF NOT EXISTS idx_players_session_id ON public.players(session_id);
CREATE INDEX IF NOT EXISTS idx_players_room_session ON public.players(room_id, session_id);
CREATE INDEX IF NOT EXISTS idx_night_actions_room_round ON public.night_actions(room_id, round);
CREATE INDEX IF NOT EXISTS idx_votes_room_round ON public.votes(room_id, round);
CREATE INDEX IF NOT EXISTS idx_game_logs_room ON public.game_logs(room_id);
CREATE INDEX IF NOT EXISTS idx_game_logs_room_created ON public.game_logs(room_id, created_at DESC, id DESC);

-- ==============================================================================
-- Row Level Security (RLS) Configuration
-- Nothing is readable or writable unless listed here. Clients read the game
-- through get_player_view() and change it through the functions in sections 7
-- and 8. The two policies below only serve Realtime.
-- ==============================================================================
DO $$
DECLARE
    game_table text;
    operation text;
BEGIN
    FOREACH game_table IN ARRAY ARRAY['rooms', 'players', 'night_actions', 'votes', 'game_logs'] LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', game_table);
        EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', game_table);

        -- Earlier versions of this schema opened every table to everyone
        FOREACH operation IN ARRAY ARRAY['read', 'insert', 'update', 'delete'] LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I',
                'Allow public ' || operation || ' on ' || game_table, game_table);
        END LOOP;
    END LOOP;
END $$;

-- The connection test in Settings queries rooms while signed out, and gets no rows
GRANT SELECT ON public.rooms TO anon, authenticated;
GRANT SELECT ON public.players TO authenticated;

-- A player's own row, which also lets the policies that follow check membership
DROP POLICY IF EXISTS "Players read their own row" ON public.players;
CREATE POLICY "Players read their own row" ON public.players
    FOR SELECT TO authenticated
    USING (session_id = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "Members read their room" ON public.rooms;
CREATE POLICY "Members read their room" ON public.rooms
    FOR SELECT TO authenticated
    USING (EXISTS (
        SELECT 1 FROM public.players p
        WHERE p.room_id = rooms.id AND p.session_id = (SELECT auth.uid())::text
    ));

-- ==============================================================================
-- Realtime (Supabase Realtime)
-- Only rooms is published. Every function that changes a game also updates its
-- room row, and that event tells the clients to fetch their view again.
-- ==============================================================================
DO $$
DECLARE
    secret_table text;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'rooms'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.rooms;
    END IF;

    -- Earlier versions of this schema published these too
    FOR secret_table IN
        SELECT tablename FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public'
          AND tablename IN ('players', 'night_actions', 'votes', 'game_logs')
    LOOP
        EXECUTE format('ALTER PUBLICATION supabase_realtime DROP TABLE public.%I', secret_table);
    END LOOP;
END $$;

-- The private channel room_realtime:<room-id> is for the room's members. They may
-- listen and announce their presence, but not broadcast. Realtime refuses a
-- private channel to anyone who cannot read its broadcasts.
DROP POLICY IF EXISTS "Members listen to their room channel" ON realtime.messages;
CREATE POLICY "Members listen to their room channel" ON realtime.messages
    FOR SELECT TO authenticated
    USING (extension IN ('broadcast', 'presence') AND EXISTS (
        SELECT 1 FROM public.players p
        WHERE 'room_realtime:' || p.room_id = (SELECT realtime.topic())
          AND p.session_id = (SELECT auth.uid())::text
    ));

DROP POLICY IF EXISTS "Members announce presence in their room channel" ON realtime.messages;
CREATE POLICY "Members announce presence in their room channel" ON realtime.messages
    FOR INSERT TO authenticated
    WITH CHECK (extension = 'presence' AND EXISTS (
        SELECT 1 FROM public.players p
        WHERE 'room_realtime:' || p.room_id = (SELECT realtime.topic())
          AND p.session_id = (SELECT auth.uid())::text
    ));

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
    
    DELETE FROM private.rate_limits WHERE window_start < now() - INTERVAL '24 hours';
    DELETE FROM private.error_reports WHERE last_seen < now() - INTERVAL '30 days';
    DELETE FROM private.record_codes WHERE created_at < now() - INTERVAL '15 minutes';
    DELETE FROM private.tv_codes WHERE created_at < now() - INTERVAL '15 minutes';

    -- Also trigger stale rooms purge
    PERFORM public.cleanup_stale_rooms();
    
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp;

-- Grant execution permissions
GRANT EXECUTE ON FUNCTION public.cleanup_stale_rooms() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cleanup_daily_game_logs() TO anon, authenticated, service_role;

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
DROP FUNCTION IF EXISTS public.create_room(text, text, jsonb, jsonb, text);
-- The same, or the versions before p_is_ai / p_watch
DROP FUNCTION IF EXISTS public.join_room(text, text, text, text, boolean);
DROP FUNCTION IF EXISTS public.join_room(text, text, text, text);
-- Before rooms could have a password
DROP FUNCTION IF EXISTS public.join_room(text, text, text);

-- Creates a room with its host player, enforcing the admin password.
CREATE OR REPLACE FUNCTION public.create_room(
    p_name text,
    p_avatar text,
    p_deck jsonb,
    p_settings jsonb,
    p_admin_password text DEFAULT NULL,
    p_is_ai boolean DEFAULT false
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
    room_settings jsonb := private.sanitize_room_settings(p_settings);
BEGIN
    IF caller_id IS NULL THEN
        RAISE EXCEPTION 'You must be signed in to create a room.';
    END IF;

    -- Return an error object instead of raising so the failed attempt is committed in rate_limits.
    IF NOT public.verify_admin_password(p_admin_password) THEN
        PERFORM private.limit_rate('admin_password', 5, INTERVAL '10 minutes');
        RETURN jsonb_build_object('error', 'Incorrect admin password. Room creation is restricted.');
    END IF;
    IF EXISTS (
        SELECT 1 FROM private.rate_limits
        WHERE user_id = auth.uid() AND action = 'admin_password' AND uses >= 5
          AND window_start > clock_timestamp() - INTERVAL '10 minutes'
    ) THEN
        RAISE EXCEPTION 'You are doing this too often. Wait a moment and try again.';
    END IF;
    PERFORM private.limit_rate('create_room', 10, INTERVAL '10 minutes');

    IF COALESCE(p_is_ai, false) THEN
        room_settings := room_settings || '{"allowAi": true}'::jsonb;
    END IF;

    -- Retry when the generated code is already taken.
    FOR attempt IN 1..10 LOOP
        -- The first 4 bytes of a v4 UUID are cryptographically random.
        random_bytes := uuid_send(gen_random_uuid());
        SELECT string_agg(substr(alphabet, get_byte(random_bytes, i) % 32 + 1, 1), '')
        INTO new_code
        FROM generate_series(0, 3) AS i;

        INSERT INTO public.rooms (code, host_session_id, deck, settings)
        VALUES (new_code, caller_id, p_deck, room_settings)
        ON CONFLICT (code) DO NOTHING
        RETURNING * INTO new_room;

        EXIT WHEN new_room.id IS NOT NULL;
    END LOOP;

    IF new_room.id IS NULL THEN
        RAISE EXCEPTION 'Could not generate a unique room code. Please try again.';
    END IF;

    INSERT INTO public.players (room_id, session_id, name, avatar, is_host, is_ready, is_ai)
    VALUES (new_room.id, caller_id, p_name, p_avatar, true, true, COALESCE(p_is_ai, false))
    RETURNING * INTO new_player;

    RETURN jsonb_build_object('room', to_jsonb(new_room), 'player', to_jsonb(new_player));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp;

-- Adds a player to a lobby, or reconnects a player who is already in the room.
-- Anyone else who comes after the game has begun becomes a spectator.
-- A wrong room code or password is returned as {"error": ...}, not raised: raising
-- would undo the count of the attempt.
CREATE OR REPLACE FUNCTION public.join_room(
    p_code text,
    p_name text,
    p_avatar text,
    p_room_password text DEFAULT NULL,
    p_watch boolean DEFAULT false,
    p_is_ai boolean DEFAULT false
)
RETURNS jsonb AS $$
DECLARE
    caller_id constant text := auth.uid()::text;
    found_room public.rooms;
    found_player public.players;
    password_hash bytea;
BEGIN
    IF caller_id IS NULL THEN
        RAISE EXCEPTION 'You must be signed in to join a room.';
    END IF;

    -- The row lock serializes joins, so one session cannot join twice at once.
    SELECT * INTO found_room FROM public.rooms
    WHERE code = upper(trim(p_code))
    FOR UPDATE;

    IF NOT FOUND THEN
        PERFORM private.limit_rate('room_code', 20, INTERVAL '10 minutes');
        RETURN jsonb_build_object('error', 'Room not found. Please verify the room code.');
    END IF;

    SELECT * INTO found_player FROM public.players
    WHERE room_id = found_room.id AND session_id = caller_id
    ORDER BY joined_at
    LIMIT 1;

    IF found_player.id IS NULL THEN
        -- After too many wrong codes the right one gets the same answer, or guessing would still work
        IF EXISTS (
            SELECT 1 FROM private.rate_limits
            WHERE user_id = auth.uid() AND action = 'room_code' AND uses >= 20
              AND window_start > clock_timestamp() - INTERVAL '10 minutes'
        ) THEN
            RAISE EXCEPTION 'You are doing this too often. Wait a moment and try again.';
        END IF;
        IF EXISTS (
            SELECT 1 FROM private.room_blocks WHERE room_id = found_room.id AND session_id = caller_id
        ) THEN
            RAISE EXCEPTION 'The host removed you from this room.';
        END IF;

        SELECT hash INTO password_hash FROM private.room_passwords WHERE room_id = found_room.id;
        -- Spectators entered the password when they came in
        IF password_hash IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM private.spectators WHERE room_id = found_room.id AND session_id = caller_id
        ) THEN
            IF COALESCE(trim(p_room_password), '') = '' THEN
                RAISE EXCEPTION 'This room needs a password.';
            END IF;
            PERFORM private.limit_rate('room_password', 5, INTERVAL '10 minutes');
            IF private.hash_room_password(found_room.id, p_room_password) <> password_hash THEN
                RETURN jsonb_build_object('error', 'The room password is wrong.');
            END IF;
        END IF;

        -- A screen for the whole room watches from the lobby on
        IF found_room.status = 'lobby' AND p_watch IS NOT TRUE THEN
            -- As many as a deck can have cards
            IF (SELECT count(*) FROM public.players WHERE room_id = found_room.id) >= 40 THEN
                RAISE EXCEPTION 'This room is full.';
            END IF;
            IF COALESCE(p_is_ai, false) THEN
                IF NOT COALESCE((found_room.settings->>'allowAi')::boolean, false) THEN
                    RAISE EXCEPTION 'AI players are not allowed in this room.';
                END IF;
                IF (SELECT count(*) FROM public.players WHERE room_id = found_room.id AND is_ai) >= 4 THEN
                    RAISE EXCEPTION 'This room already has the maximum number of AI players.';
                END IF;
            END IF;
            DELETE FROM private.spectators WHERE room_id = found_room.id AND session_id = caller_id;
            INSERT INTO public.players (room_id, session_id, name, avatar, is_ai)
            VALUES (found_room.id, caller_id, p_name, p_avatar, COALESCE(p_is_ai, false))
            RETURNING * INTO found_player;
        ELSE
            IF (
                SELECT count(*) FROM private.spectators
                WHERE room_id = found_room.id AND session_id <> caller_id
                  -- Whoever closed the page keeps their row, but takes no place
                  AND seen_at > clock_timestamp() - INTERVAL '25 seconds'
            ) >= 40 THEN
                RAISE EXCEPTION 'This room is full.';
            END IF;
            INSERT INTO private.spectators (room_id, session_id, name)
            VALUES (found_room.id, caller_id, p_name)
            ON CONFLICT (room_id, session_id) DO UPDATE SET name = EXCLUDED.name, seen_at = clock_timestamp();
        END IF;
    ELSIF found_room.status = 'lobby' AND p_watch IS NOT TRUE THEN
        UPDATE public.players SET name = p_name, avatar = p_avatar
        WHERE id = found_player.id
        RETURNING * INTO found_player;
    END IF;

    UPDATE public.rooms SET updated_at = now() WHERE id = found_room.id;

    RETURN jsonb_build_object(
        'room', to_jsonb(found_room),
        -- Null for a spectator
        'player', CASE WHEN found_player.id IS NOT NULL THEN to_jsonb(found_player) END,
        'session_id', caller_id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.create_room(text, text, jsonb, jsonb, text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.join_room(text, text, text, text, boolean, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_room(text, text, jsonb, jsonb, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_room(text, text, text, text, boolean, boolean) TO authenticated;

-- ==============================================================================
-- 8. Game Rules
-- Clients change game state only through the public functions below. Each one
-- identifies the caller with auth.uid() and locks the room row first, so calls
-- for the same room run one at a time.
-- Helpers live in the "private" schema, which the API does not expose.
-- ==============================================================================
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;

CREATE OR REPLACE FUNCTION private.sanitize_room_settings(p_settings jsonb)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
    -- Let oversized payloads pass through so the rooms_settings_size CHECK constraint rejects them.
    SELECT CASE
        WHEN octet_length(COALESCE(p_settings, '{}'::jsonb)::text) > 8000 THEN p_settings
        ELSE COALESCE(
            (
                SELECT jsonb_object_agg(key, value)
                FROM jsonb_each(CASE WHEN jsonb_typeof(p_settings) = 'object' THEN p_settings ELSE '{}'::jsonb END)
                WHERE key = ANY (ARRAY[
                    'mode', 'revealRoleOnDeath', 'nightDuration', 'dayDuration', 'votingDuration',
                    'allowSelfProtect', 'anonymousVoting', 'villageEvents', 'nightEvents',
                    'calmFirstNight', 'runoffVote', 'lastWord', 'middleCards', 'trial',
                    'speakingTurns', 'botLevel', 'allowAi', 'autoDeck', 'tutorial'
                ])
            ),
            '{}'::jsonb
        )
    END;
$$;

-- Mirrors src/config/roles.ts; tests/supabase/gameRules.test.ts compares the two.
CREATE TABLE IF NOT EXISTS private.roles (
    id TEXT PRIMARY KEY,
    team TEXT NOT NULL,
    name TEXT NOT NULL
);
INSERT INTO private.roles (id, team, name) VALUES
    ('Werewolf', 'evil', 'Kurtadam'),
    ('Villager', 'good', 'Köylü'),
    ('Seer', 'good', 'Gözcü (Kahin)'),
    ('Doctor', 'good', 'Doktor'),
    ('Witch', 'good', 'Cadı'),
    ('Hunter', 'good', 'Avcı'),
    ('Sorceress', 'evil', 'Büyücü'),
    ('BlindMinion', 'evil', 'Kör Minyon'),
    ('KnowingMinion', 'evil', 'Bilen Minyon'),
    ('DreamWolf', 'evil', 'Rüya Kurdu'),
    ('Jester', 'neutral', 'Soytarı'),
    ('Bodyguard', 'good', 'Muhafız'),
    ('Mayor', 'good', 'Muhtar'),
    ('Survivor', 'neutral', 'Hayatta Kalan'),
    ('SerialKiller', 'neutral', 'Seri Katil'),
    ('ShadowWolf', 'evil', 'Gölge Kurt'),
    ('AlphaWolf', 'evil', 'Alfa Kurt'),
    ('Medium', 'good', 'Medyum'),
    ('Cupid', 'good', 'Aşk Tanrısı'),
    ('Jailer', 'good', 'Gardiyan'),
    ('WhiteWolf', 'evil', 'Beyaz Kurt')
ON CONFLICT (id) DO UPDATE SET team = EXCLUDED.team, name = EXCLUDED.name;

-- When each player's browser last reported in. Kept out of public.players so a
-- heartbeat does not send a Realtime event to the whole room.
CREATE TABLE IF NOT EXISTS private.player_heartbeats (
    player_id UUID PRIMARY KEY REFERENCES public.players(id) ON DELETE CASCADE,
    seen_at TIMESTAMPTZ NOT NULL
);

-- Passwords of rooms that have one. Kept out of public.rooms, which members can
-- read, and stored as a salted hash.
CREATE TABLE IF NOT EXISTS private.room_passwords (
    room_id UUID PRIMARY KEY REFERENCES public.rooms(id) ON DELETE CASCADE,
    hash BYTEA NOT NULL
);

-- Users the host removed from the lobby. They cannot join that room again until
-- the host lifts the block. The name is for the host's list.
CREATE TABLE IF NOT EXISTS private.room_blocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL,
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (room_id, session_id)
);

-- People who watch a running game. They hold no seat, and get_player_view() shows
-- them only what the whole village knows.
CREATE TABLE IF NOT EXISTS private.spectators (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL,
    name VARCHAR(50) NOT NULL,
    seen_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (room_id, session_id)
);

-- How many games each person played and won in a room, until the room is deleted.
CREATE TABLE IF NOT EXISTS private.room_scores (
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL,
    games INT NOT NULL,
    wins INT NOT NULL,
    PRIMARY KEY (room_id, session_id)
);

-- What happened in each finished game of a room, for the story of the evening. Without the
-- chat, and without the votes if they were secret. Deleted with the room.
CREATE TABLE IF NOT EXISTS private.finished_games (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
    game JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_finished_games_room_id ON private.finished_games(room_id);

-- The three roles that nobody got in a One Night game with cards in the middle.
-- Secret until the game is over.
CREATE TABLE IF NOT EXISTS private.middle_cards (
    room_id UUID PRIMARY KEY REFERENCES public.rooms(id) ON DELETE CASCADE,
    roles TEXT[] NOT NULL
);

-- How often each user did something lately. See private.limit_rate().
CREATE TABLE IF NOT EXISTS private.rate_limits (
    user_id UUID NOT NULL,
    action TEXT NOT NULL,
    window_start TIMESTAMPTZ NOT NULL,
    uses INT NOT NULL,
    PRIMARY KEY (user_id, action)
);

-- Mistakes in the app that happened on players' devices. One row for the same mistake,
-- without anything about who it was or which room, so there is no user or room ID.
CREATE TABLE IF NOT EXISTS private.error_reports (
    message TEXT NOT NULL,
    place TEXT NOT NULL,
    version TEXT NOT NULL,
    phase TEXT NOT NULL,
    browser TEXT NOT NULL,
    times INT NOT NULL DEFAULT 1,
    first_seen TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    last_seen TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (message, place, version, phase, browser)
);

-- Records on their way to another device, each under a short code for 15 minutes.
-- Nothing in a record says whose it is.
CREATE TABLE IF NOT EXISTS private.record_codes (
    user_id UUID PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    record JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- TVs that wait for a host to give them a room, each under a short code for 15 minutes.
CREATE TABLE IF NOT EXISTS private.tv_codes (
    user_id UUID PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    -- Null until a host has entered the code
    room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- ------------------------------------------------------------------------------
-- Helpers
-- ------------------------------------------------------------------------------

-- Refuses the caller's request when they already made p_max of them within the
-- window. Requests that fail are rolled back, so they do not count.
CREATE OR REPLACE FUNCTION private.limit_rate(p_action text, p_max int, p_window interval)
RETURNS void AS $$
DECLARE
    total int;
BEGIN
    INSERT INTO private.rate_limits AS r (user_id, action, window_start, uses)
    VALUES (auth.uid(), p_action, clock_timestamp(), 1)
    ON CONFLICT (user_id, action) DO UPDATE SET
        uses = CASE WHEN r.window_start > clock_timestamp() - p_window THEN r.uses + 1 ELSE 1 END,
        window_start = CASE WHEN r.window_start > clock_timestamp() - p_window THEN r.window_start ELSE clock_timestamp() END
    RETURNING uses INTO total;

    IF total > p_max THEN
        RAISE EXCEPTION 'You are doing this too often. Wait a moment and try again.';
    END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.hash_room_password(p_room_id uuid, p_password text)
RETURNS bytea AS $$
    SELECT sha256(convert_to(p_room_id::text || ':' || trim(p_password), 'UTF8'));
$$ LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp;

-- Locks the room and returns the caller's player row in it. The update takes the
-- lock and is also the Realtime event that tells the room something changed.
CREATE OR REPLACE FUNCTION private.lock_room_as_member(p_room_id uuid)
RETURNS public.players AS $$
DECLARE
    caller public.players;
BEGIN
    UPDATE public.rooms SET updated_at = now() WHERE id = p_room_id;

    SELECT * INTO caller FROM public.players
    WHERE room_id = p_room_id AND session_id = auth.uid()::text
    ORDER BY joined_at
    LIMIT 1;

    IF caller.id IS NULL THEN
        RAISE EXCEPTION 'You are not in this room.';
    END IF;
    PERFORM private.limit_rate('room_action', 60, INTERVAL '10 seconds');
    RETURN caller;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Locks the room and returns it, if the caller is its host.
CREATE OR REPLACE FUNCTION private.lock_room_as_host(p_room_id uuid)
RETURNS public.rooms AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    locked_room public.rooms;
BEGIN
    IF NOT caller.is_host THEN
        RAISE EXCEPTION 'Only the host can do this.';
    END IF;
    SELECT * INTO locked_room FROM public.rooms WHERE id = p_room_id;
    RETURN locked_room;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.require_lobby(p_room public.rooms)
RETURNS void AS $$
BEGIN
    IF p_room.status <> 'lobby' THEN
        RAISE EXCEPTION 'This can only be changed in the lobby.';
    END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

DROP FUNCTION IF EXISTS private.add_log(uuid, int, text, text);
-- Records a game event. p_message is the English text, for clients that do not
-- know the event.
CREATE OR REPLACE FUNCTION private.add_log(p_room_id uuid, p_round int, p_message text, p_type text, p_event jsonb)
RETURNS void AS $$
    -- clock_timestamp() keeps several logs from one transaction in order
    INSERT INTO public.game_logs (room_id, round, message, type, event, created_at)
    VALUES (p_room_id, p_round, p_message, p_type, p_event, clock_timestamp());
$$ LANGUAGE sql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.make_host(p_room_id uuid, p_player_id uuid)
RETURNS void AS $$
BEGIN
    UPDATE public.players SET is_host = (id = p_player_id)
    WHERE room_id = p_room_id AND is_host IS DISTINCT FROM (id = p_player_id);

    UPDATE public.rooms SET updated_at = now(), host_session_id = (
        SELECT session_id FROM public.players WHERE id = p_player_id
    )
    WHERE id = p_room_id;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- The wolves that wake up together from the first night on. A Dream Wolf joins them later, unknown to them.
CREATE OR REPLACE FUNCTION private.in_pack(p_role text)
RETURNS boolean AS $$
    SELECT COALESCE(p_role IN ('Werewolf', 'ShadowWolf', 'AlphaWolf', 'WhiteWolf'), false);
$$ LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp;

-- A Dream Wolf hunts with the pack once a regular Werewolf has died.
CREATE OR REPLACE FUNCTION private.can_hunt(p_player public.players)
RETURNS boolean AS $$
    SELECT p_player.is_alive AND (
        private.in_pack(p_player.role)
        OR (p_player.role = 'DreamWolf' AND EXISTS (
            SELECT 1 FROM public.players
            WHERE room_id = p_player.room_id AND private.in_pack(role) AND NOT is_alive
        ))
    );
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

-- The pack's most chosen target in a night; the earliest choice breaks a tie.
CREATE OR REPLACE FUNCTION private.pack_target(p_room_id uuid, p_round int)
RETURNS uuid AS $$
    SELECT target_id FROM public.night_actions
    WHERE room_id = p_room_id AND round = p_round
      AND action_type = 'werewolf_kill' AND target_id IS NOT NULL
    GROUP BY target_id
    ORDER BY count(*) DESC, min(created_at)
    LIMIT 1;
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

-- Whether this Alpha Wolf can turn this player tonight: whom the pack attacks, once per game.
-- A Mayor who has come forward stays the Mayor, as everyone would see the new role.
CREATE OR REPLACE FUNCTION private.can_turn(p_alpha public.players, p_target public.players)
RETURNS boolean AS $$
    SELECT p_alpha.role = 'AlphaWolf' AND p_alpha.is_alive AND NOT p_alpha.in_jail
        AND p_target.id <> p_alpha.id AND NOT p_target.is_revealed AND NOT private.can_hunt(p_target)
        AND p_target.id = private.pack_target(p_alpha.room_id, (SELECT round FROM public.rooms WHERE id = p_alpha.room_id))
        AND NOT EXISTS (
            SELECT 1 FROM public.night_actions WHERE actor_id = p_alpha.id AND (result->>'turned')::boolean
        );
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

-- How many night actions dawn waits for, and how many are in: one for the whole
-- pack and one for each other role that acts every night. The Witch is not waited for.
CREATE OR REPLACE FUNCTION private.night_progress(p_room_id uuid, p_round int, OUT required int, OUT completed int) AS $$
    SELECT count(*)::int, (count(*) FILTER (WHERE done))::int
    FROM (
        SELECT EXISTS (
            SELECT 1 FROM public.night_actions a WHERE a.actor_id = p.id AND a.round = p_round
        ) AS done
        FROM public.players p
        WHERE p.room_id = p_room_id AND p.is_alive AND NOT p.in_jail AND (
            p.role IN ('Seer', 'Doctor', 'Bodyguard', 'Sorceress', 'SerialKiller') OR (p.role = 'Cupid' AND p_round = 1)
        )
        UNION ALL
        SELECT EXISTS (
            SELECT 1 FROM public.night_actions
            WHERE room_id = p_room_id AND round = p_round AND action_type = 'werewolf_kill'
        )
        WHERE EXISTS (SELECT 1 FROM public.players p WHERE p.room_id = p_room_id AND private.can_hunt(p) AND NOT p.in_jail)
    ) AS expected;
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

-- Marks a player dead and returns the role suffix for the log, e.g. " (Doktor)",
-- which is empty when the room hides roles on death.
CREATE OR REPLACE FUNCTION private.kill_player(p_player_id uuid, p_reason text)
RETURNS text AS $$
DECLARE
    reveal boolean;
    role_name text;
BEGIN
    UPDATE public.players p
    SET is_alive = false,
        death_reason = p_reason,
        death_round = r.round,
        -- A Mayor who has come forward stays known
        is_revealed = p.is_revealed OR COALESCE((r.settings->>'revealRoleOnDeath')::boolean, true)
    FROM public.rooms r
    WHERE p.id = p_player_id AND r.id = p.room_id
    RETURNING p.is_revealed, (SELECT name FROM private.roles WHERE id = p.role)
    INTO reveal, role_name;

    RETURN CASE WHEN reveal AND role_name IS NOT NULL THEN ' (' || role_name || ')' ELSE '' END;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- ------------------------------------------------------------------------------
-- Bots
-- A bot is a player without a browser: nobody can sign in as its session_id. It
-- acts inside the calls of the people in the room, and decides only from what a
-- person in its seat could know. bot_knows() is the one place that looks at
-- other players' roles.
-- ------------------------------------------------------------------------------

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
      -- A Seer who was turned has changed sides, so what they saw no longer matters
      AND (action_type = 'seer_inspect' AND p_bot.role = 'Seer' OR (result->>'isSeer')::boolean)
    UNION
    -- Whoever hunts knows the Werewolves, and the Knowing Minion the Dream Wolves too
    SELECT p.id, true
    FROM public.players p
    WHERE p.room_id = p_bot.room_id AND p.id <> p_bot.id AND (
        (private.in_pack(p.role) AND private.can_hunt(p_bot))
        OR (p_bot.role = 'KnowingMinion' AND (private.in_pack(p.role) OR p.role = 'DreamWolf'))
        -- Everyone knows a Mayor who has come forward, and the village can trust them
        OR (p_bot.team = 'good' AND p.role = 'Mayor' AND p.is_revealed)
    );
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

-- How suspicious a player looks from the votes of earlier rounds, once deaths have
-- revealed who was who. Everyone in the room can work this out, so the score uses
-- nothing else. Positive is suspicious.
CREATE OR REPLACE FUNCTION private.suspicion(p_player public.players)
RETURNS numeric AS $$
    SELECT COALESCE(sum(CASE
        -- Whom the player voted against
        WHEN v.voter_id = p_player.id AND target.team = 'evil' AND target.is_revealed THEN -1
        WHEN v.voter_id = p_player.id AND target.team = 'good' AND target.is_revealed THEN 0.3
        -- Who voted against the player
        WHEN v.target_id = p_player.id AND voter.role = 'Seer' AND voter.is_revealed THEN 1.5
        WHEN v.target_id = p_player.id AND voter.team = 'evil' AND voter.is_revealed THEN -1
        WHEN v.target_id = p_player.id AND voter.team = 'good' AND voter.is_revealed THEN 0.2
    END), 0)
    FROM public.votes v
    JOIN public.rooms r ON r.id = v.room_id
    JOIN public.players voter ON voter.id = v.voter_id
    LEFT JOIN public.players target ON target.id = v.target_id
    WHERE v.room_id = p_player.room_id AND v.round < r.round
      AND p_player.id IN (v.voter_id, v.target_id);
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

-- How many votes a player's vote counts for: two for a Mayor who has come forward.
CREATE OR REPLACE FUNCTION private.vote_weight(p_player_id uuid)
RETURNS int AS $$
    SELECT CASE WHEN role = 'Mayor' AND is_revealed THEN 2 ELSE 1 END
    FROM public.players WHERE id = p_player_id;
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

-- Tells the village who its Mayor is.
CREATE OR REPLACE FUNCTION private.announce_mayor(p_mayor public.players)
RETURNS void AS $$
BEGIN
    UPDATE public.players SET is_revealed = true WHERE id = p_mayor.id;
    PERFORM private.add_log(p_mayor.room_id, (SELECT round FROM public.rooms WHERE id = p_mayor.room_id),
        format('🎖️ %s is the Mayor! From now on their vote counts twice.', p_mayor.name), 'info',
        jsonb_build_object('key', 'mayorRevealed', 'player', p_mayor.name));
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- How much a bot doubts a player for what was said in the chat, below zero for trust.
-- Hard bots listen to everyone. Normal bots listen to people, who say it with a quick
-- phrase, but not to each other. By day the bot weighs whom others accuse and defend;
-- at night it looks for the Seer, whom the pack hunts and the Doctor protects.
CREATE OR REPLACE FUNCTION private.claims_about(p_bot public.players, p_player public.players)
RETURNS numeric AS $$
    SELECT COALESCE(sum(CASE
        WHEN r.status = 'night' THEN CASE WHEN said.speaker_id = p_player.id AND said.is_claim THEN 1.5 ELSE 0 END
        WHEN said.speaker_id IN (p_player.id, p_bot.id) THEN 0
        WHEN NOT said.is_claim THEN CASE WHEN said.is_revealed THEN 0 ELSE 0.3 END
        WHEN NOT said.is_revealed THEN 0.8
        WHEN said.role = 'Seer' THEN 3
        ELSE -1
    END * CASE WHEN r.status <> 'night' AND said.key IN ('seerClears', 'trusts') THEN -1 ELSE 1 END), 0)
    FROM public.rooms r
    -- Only the last word of each speaker about each player, so that repeating it changes nothing
    CROSS JOIN LATERAL (
        SELECT DISTINCT ON (speaker.id, l.event->>'accused')
            speaker.id AS speaker_id, speaker.role, speaker.is_revealed, l.event->>'accused' AS about,
            l.event->>'key' AS key, l.event->>'key' IN ('botClaimsSeer', 'seerClears') AS is_claim
        FROM public.game_logs l JOIN public.players speaker ON speaker.id = l.sender_id
        WHERE l.room_id = r.id AND l.event->>'key' IN ('botClaimsSeer', 'seerClears', 'suspects', 'trusts')
          AND (r.settings->>'botLevel' = 'hard'
               OR (COALESCE(r.settings->>'botLevel', 'normal') = 'normal' AND NOT speaker.is_bot))
        ORDER BY speaker.id, l.event->>'accused', l.created_at DESC
    ) said
    WHERE r.id = p_bot.room_id AND p_player.id::text IN (said.about, said.speaker_id::text);
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

-- Whom a bot wants dead: a known enemy, else one of the players it does not know to
-- be a friend. That is a guess, which leans towards those who already have votes
-- and, unless the room plays with easy bots, towards the most suspicious. At night
-- the killers prefer the least suspicious instead, as the village may do the rest.
-- So does the Jester, who gains by looking like a wolf.
-- Anonymous votes tell a bot nothing. The pack also likes to attack a known Mayor.
CREATE OR REPLACE FUNCTION private.bot_target(p_bot public.players)
RETURNS uuid AS $$
    SELECT p.id
    FROM public.players p
    JOIN public.rooms r ON r.id = p.room_id
    LEFT JOIN private.bot_knows(p_bot) k ON k.player_id = p.id
    WHERE p.room_id = p_bot.room_id AND p.is_alive AND p.id <> p_bot.id
      AND p.id IS DISTINCT FROM p_bot.lover_id -- It would die with them
      -- Friends come last, but in a vote a bot chooses one over a pass. The game goes on, so
      -- someone is lying: a Seer finds nothing about a Serial Killer. Passing could go on forever.
      AND (k.is_friend IS NOT TRUE OR r.status = 'voting')
      AND (r.status <> 'voting' OR NOT r.settings ? 'runoff' OR r.settings->'runoff' ? p.id::text)
      AND (r.status <> 'voting' OR r.settings->'court'->>'acquitted' IS DISTINCT FROM p.id::text)
    ORDER BY k.is_friend IS FALSE DESC, k.is_friend IS TRUE, random() * 2 + private.claims_about(p_bot, p) + CASE
        -- Stands by what it said today
        WHEN EXISTS (
            SELECT 1 FROM public.game_logs l
            WHERE l.room_id = r.id AND l.round = r.round AND l.sender_id = p_bot.id
              AND l.event->>'accused' = p.id::text
        ) THEN 1.5 ELSE 0
    END + CASE
        WHEN COALESCE((r.settings->>'anonymousVoting')::boolean, false) THEN 0
        ELSE (SELECT COALESCE(sum(private.vote_weight(v.voter_id)), 0) FROM public.votes v
              WHERE r.status = 'voting' AND v.round = r.round AND v.target_id = p.id)
            + CASE
                WHEN r.settings->>'botLevel' = 'easy' THEN 0
                -- Old suspicions can make every vote a tie. After three rounds
                -- without a death, start over and follow the others.
                WHEN r.status = 'voting' AND r.round > 3 + COALESCE((
                    SELECT max(death_round) FROM public.players WHERE room_id = r.id
                ), 0) THEN 0
                WHEN r.status = 'night' AND (private.can_hunt(p_bot) OR p_bot.role = 'SerialKiller')
                THEN (p.role = 'Mayor' AND p.is_revealed)::int - private.suspicion(p)
                WHEN p_bot.role = 'Jester' THEN -private.suspicion(p)
                ELSE private.suspicion(p)
            END
    END DESC
    LIMIT 1;
$$ LANGUAGE sql VOLATILE SET search_path = public, pg_temp;

-- Whether a bot finds the accused guilty: by what it knows, else by what was said and by
-- earlier votes. Whoever accused stands by it. In doubt it leans towards guilty.
CREATE OR REPLACE FUNCTION private.bot_condemns(p_bot public.players, p_accused public.players)
RETURNS boolean AS $$
    SELECT CASE
        WHEN p_accused.id = p_bot.lover_id THEN false -- It would die with them
        WHEN k.is_friend IS NOT NULL THEN NOT k.is_friend
        WHEN r.settings->'court'->'accusers' ? p_bot.id::text THEN true
        ELSE random() * 2 - 0.8 + private.claims_about(p_bot, p_accused) + CASE
            WHEN r.settings->>'botLevel' = 'easy' OR COALESCE((r.settings->>'anonymousVoting')::boolean, false) THEN 0
            ELSE private.suspicion(p_accused)
        END > 0
    END
    FROM public.rooms r
    LEFT JOIN private.bot_knows(p_bot) k ON k.player_id = p_accused.id
    WHERE r.id = p_bot.room_id
    ORDER BY k.is_friend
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
    pair uuid[];
    people_hunt constant boolean := EXISTS (
        SELECT 1 FROM public.players p WHERE p.room_id = p_room.id AND NOT p.is_bot AND private.can_hunt(p) AND NOT p.in_jail
    );
BEGIN
    FOR bot IN
        SELECT * FROM public.players p
        WHERE p.room_id = p_room.id AND p.is_bot AND p.is_alive AND NOT p.in_jail AND NOT EXISTS (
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
            IF bot.role = 'WhiteWolf' AND p_room.round % 2 = 0 THEN
                PERFORM private.take_night_action(bot, 'white_kill', (
                    SELECT p.id FROM public.players p
                    WHERE p.room_id = p_room.id AND p.is_alive AND p.id <> bot.id AND private.in_pack(p.role)
                      AND p.id IS DISTINCT FROM bot.lover_id
                    ORDER BY random() LIMIT 1
                ));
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
        ELSIF bot.role = 'SerialKiller' THEN
            PERFORM private.take_night_action(bot, 'serial_kill', private.bot_target(bot));
        ELSIF bot.role = 'Cupid' AND p_room.round = 1 THEN
            SELECT array_agg(id) INTO pair FROM (
                SELECT id FROM public.players WHERE room_id = p_room.id AND is_alive ORDER BY random() LIMIT 2
            ) AS chosen;
            PERFORM private.choose_lovers(bot, pair[1], pair[2]);
        ELSIF bot.role IN ('Doctor', 'Bodyguard') THEN
            PERFORM private.take_night_action(bot,
                CASE bot.role WHEN 'Doctor' THEN 'doctor_heal' ELSE 'bodyguard_guard' END, (
                    SELECT p.id FROM public.players p
                    WHERE p.room_id = p_room.id AND p.is_alive AND (p.id <> bot.id OR (
                        bot.role = 'Doctor' AND COALESCE((p_room.settings->>'allowSelfProtect')::boolean, true)
                    ))
                    -- Often a Mayor who has come forward, as the pack wants them dead
                    ORDER BY random() + CASE WHEN p.role = 'Mayor' AND p.is_revealed THEN 0.5 ELSE 0 END
                        + private.claims_about(bot, p) DESC
                    LIMIT 1
                ));
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Bot Alpha Wolves decide last, once the pack has chosen. Half of the time they wait.
CREATE OR REPLACE FUNCTION private.play_bot_alphas(p_room public.rooms)
RETURNS void AS $$
DECLARE
    bot public.players;
    victim public.players;
BEGIN
    SELECT * INTO victim FROM public.players WHERE id = private.pack_target(p_room.id, p_room.round);
    FOR bot IN
        SELECT * FROM public.players p
        WHERE p.room_id = p_room.id AND p.is_bot AND private.can_turn(p, victim)
          -- A person may have decided tonight before the bot took the seat
          AND NOT EXISTS (
              SELECT 1 FROM public.night_actions a
              WHERE a.actor_id = p.id AND a.round = p_room.round AND a.action_type = 'alpha_turn'
          )
    LOOP
        IF random() < 0.5 THEN
            PERFORM private.take_night_action(bot, 'alpha_turn', victim.id);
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
        SELECT * FROM public.players p
        WHERE p.room_id = p_room.id AND p.is_bot AND p.is_alive AND NOT p.in_jail AND p.role = 'Witch'
          -- A person may have used a potion tonight before the bot took the seat
          AND NOT EXISTS (
              SELECT 1 FROM public.night_actions a WHERE a.actor_id = p.id AND a.round = p_room.round
          )
    LOOP
        IF victim IS NOT NULL AND NOT bot.witch_used_save
            AND COALESCE(p_room.settings->>'nightEvent', '') NOT IN ('nightTruce', 'nightBloodMoon') AND (victim = bot.id OR random() < 0.5) THEN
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
    accused public.players;
BEGIN
    IF p_room.settings->'court'->>'stage' = 'verdict' THEN
        SELECT * INTO accused FROM public.players WHERE id::text = p_room.settings->'court'->>'accused';
    END IF;
    FOR bot IN
        SELECT * FROM public.players p
        WHERE p.room_id = p_room.id AND p.is_bot AND p.is_alive AND p.id IS DISTINCT FROM accused.id AND NOT EXISTS (
            SELECT 1 FROM public.votes v WHERE v.voter_id = p.id AND v.round = p_room.round
        )
        ORDER BY EXISTS (
            SELECT 1 FROM private.bot_knows(p) k JOIN public.players enemy ON enemy.id = k.player_id
            WHERE enemy.is_alive AND NOT k.is_friend
        ) DESC, random()
    LOOP
        INSERT INTO public.votes (room_id, round, voter_id, target_id)
        VALUES (p_room.id, p_room.round, bot.id, CASE
            WHEN accused.id IS NULL THEN private.bot_target(bot)
            WHEN private.bot_condemns(bot, accused) THEN accused.id
        END);
        -- Two bots that agree are enough for a trial, and the others then judge
        IF private.open_trial(p_room.id) THEN
            RETURN;
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- What the bots say when the day begins: up to three of them, once a day. Each line
-- comes from what the bot may know. Evil bots sometimes pose as the Seer, so that a
-- claim is never proof.
CREATE OR REPLACE FUNCTION private.bots_talk(p_room public.rooms)
RETURNS void AS $$
DECLARE
    bot public.players;
    target public.players;
    victim text;
    line jsonb;
    said text[] := '{}';
    is_easy boolean := COALESCE(p_room.settings->>'botLevel' = 'easy', false);
    is_secret boolean := COALESCE((p_room.settings->>'anonymousVoting')::boolean, false);
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.game_logs l JOIN public.players p ON p.id = l.sender_id
        WHERE l.room_id = p_room.id AND l.round = p_room.round AND l.event IS NOT NULL AND p.is_bot
    ) THEN
        RETURN;
    END IF;
    SELECT name INTO victim FROM public.players
    WHERE room_id = p_room.id AND death_round = p_room.round ORDER BY random() LIMIT 1;

    FOR bot IN
        SELECT * FROM public.players p
        WHERE p.room_id = p_room.id AND p.is_bot AND p.is_alive
        ORDER BY p.role = 'Seer' AND EXISTS (
            SELECT 1 FROM private.bot_knows(p) k JOIN public.players enemy ON enemy.id = k.player_id
            WHERE enemy.is_alive AND NOT k.is_friend
        ) DESC, random()
        LIMIT 3
    LOOP
        -- In a subquery, so that the random choice is made once and not per row
        SELECT * INTO target FROM public.players WHERE id = (SELECT private.bot_target(bot));
        line := CASE
            WHEN target.id IS NOT NULL AND (
                (bot.role = 'Seer' AND EXISTS (
                    SELECT 1 FROM private.bot_knows(bot) k WHERE k.player_id = target.id AND NOT k.is_friend))
                OR (bot.team = 'evil' AND NOT is_easy AND random() < 0.15)
            ) THEN jsonb_build_object('key', 'botClaimsSeer', 'player', target.name, 'accused', target.id)
            WHEN NOT is_secret AND random() < 0.6 AND (
                SELECT count(*) FROM public.votes v
                WHERE v.room_id = p_room.id AND v.round = p_room.round - 1 AND v.target_id = bot.id
            ) >= 2 THEN jsonb_build_object('key', 'botDefends')
            WHEN target.id IS NOT NULL AND NOT is_secret AND NOT is_easy AND private.suspicion(target) >= 0.5
            THEN jsonb_build_object('key', 'botSuspectsVotes', 'player', target.name, 'accused', target.id)
            -- Not everyone may be clueless
            WHEN target.id IS NOT NULL AND ('botWatches' = ANY(said) OR random() < 0.5)
            THEN jsonb_build_object('key', 'botHunch', 'player', target.name, 'accused', target.id)
            WHEN victim IS NOT NULL AND NOT 'botMourns' = ANY(said) AND random() < 0.5
            THEN jsonb_build_object('key', 'botMourns', 'player', victim)
            ELSE jsonb_build_object('key', 'botWatches')
        END;
        INSERT INTO public.game_logs (room_id, round, message, type, sender_id, sender_name, sender_avatar, event, created_at)
        VALUES (p_room.id, p_room.round, CASE line->>'key'
            WHEN 'botClaimsSeer' THEN format('I am the Seer. %s is on the side of the wolves!', line->>'player')
            WHEN 'botDefends' THEN 'You voted for me yesterday, but you have the wrong one!'
            WHEN 'botSuspectsVotes' THEN format('Look at the past votes. I do not trust %s.', line->>'player')
            WHEN 'botHunch' THEN format('My gut says it is %s.', line->>'player')
            WHEN 'botMourns' THEN format('Poor %s. Someone here did this!', line->>'player')
            ELSE 'I have no idea yet. What do you all think?'
        END, 'chat', bot.id, bot.name, left(bot.avatar, 10), line, clock_timestamp());
        said := said || (line->>'key');
    END LOOP;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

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
    ELSIF room.status = 'day' THEN
        -- The speaker left. A bot does not speak.
        IF EXISTS (SELECT 1 FROM public.players WHERE id::text = room.settings->'speakers'->>0 AND is_bot) THEN
            PERFORM private.next_speaker(room);
        END IF;
        -- A bot Mayor comes forward on the second day, or on the only one
        PERFORM private.announce_mayor(p) FROM public.players p
        WHERE p.room_id = p_room_id AND p.is_bot AND p.is_alive AND p.role = 'Mayor' AND NOT p.is_revealed
          AND (room.round > 1 OR room.settings->>'mode' = 'one_night');
        PERFORM private.bots_talk(room);
    ELSIF room.status = 'hunter_shot' THEN
        SELECT * INTO hunter FROM public.players
        WHERE room_id = p_room_id AND is_bot AND id::text = room.settings->'pendingHunter'->>'hunterId';
        IF hunter.id IS NOT NULL THEN
            PERFORM private.apply_hunter_shot(room, private.bot_target(hunter));
        END IF;
    ELSIF room.status = 'voting' AND room.settings ? 'condemned' THEN
        -- The condemned left. A bot has no last word.
        IF EXISTS (SELECT 1 FROM public.players WHERE id::text = room.settings->>'condemned' AND is_bot) THEN
            PERFORM private.execute_player(p_room_id, (room.settings->>'condemned')::uuid);
        END IF;
    ELSIF room.status = 'voting' AND room.settings->'court'->>'stage' = 'defence' THEN
        -- A bot has nothing to say, and neither has an accused who left
        IF EXISTS (SELECT 1 FROM public.players WHERE id::text = room.settings->'court'->>'accused' AND is_bot) THEN
            PERFORM private.open_verdict(p_room_id);
        END IF;
    ELSIF room.status = 'voting' AND NOT EXISTS (
        SELECT 1 FROM public.players p
        WHERE p.room_id = p_room_id AND p.is_alive AND NOT p.is_bot
          AND p.id::text IS DISTINCT FROM room.settings->'court'->>'accused'
          AND NOT EXISTS (SELECT 1 FROM public.votes v WHERE v.voter_id = p.id AND v.round = room.round)
    ) THEN
        PERFORM private.cast_bot_votes(room);
    END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Whether this Jailer held the player in the night before this day. Nobody can be held twice in a row.
CREATE OR REPLACE FUNCTION private.was_prisoner(p_jailer_id uuid, p_target_id uuid, p_day int)
RETURNS boolean AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.night_actions
        WHERE actor_id = p_jailer_id AND target_id = p_target_id AND round = p_day - 1 AND (result->>'jailed')::boolean
    );
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

-- Opens the jail and locks up whom the living Jailers chose on this day. The night has to be open.
CREATE OR REPLACE FUNCTION private.lock_up(p_room_id uuid, p_day int)
RETURNS void AS $$
BEGIN
    -- Bots choose last, so that they know how the village voted
    INSERT INTO public.night_actions (room_id, round, actor_id, action_type, target_id)
    SELECT p_room_id, p_day, choice.jailer_id, 'jail', choice.target_id
    FROM (
        SELECT j.id AS jailer_id, private.bot_target(j) AS target_id FROM public.players j
        WHERE j.room_id = p_room_id AND p_day > 0 AND j.is_bot AND j.is_alive AND j.role = 'Jailer'
          AND NOT EXISTS (
              SELECT 1 FROM public.night_actions a
              WHERE a.actor_id = j.id AND a.round = p_day AND a.action_type = 'jail'
          )
    ) AS choice
    WHERE choice.target_id IS NOT NULL AND NOT private.was_prisoner(choice.jailer_id, choice.target_id, p_day);

    UPDATE public.night_actions a SET result = '{"jailed": true}'
    FROM public.players j, public.players target
    WHERE a.room_id = p_room_id AND a.round = p_day AND a.action_type = 'jail'
      AND j.id = a.actor_id AND j.is_alive AND j.role = 'Jailer'
      AND target.id = a.target_id AND target.is_alive;

    UPDATE public.players p SET in_jail = EXISTS (
        SELECT 1 FROM public.night_actions a
        WHERE a.room_id = p_room_id AND a.round = p_day AND a.target_id = p.id AND (a.result->>'jailed')::boolean
    )
    WHERE p.room_id = p_room_id;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.start_night(p_room_id uuid, p_round int)
RETURNS void AS $$
DECLARE
    rules jsonb;
BEGIN
    PERFORM private.add_log(p_room_id, p_round,
        format('Night %s falls. The entire village falls into deep sleep...', p_round), 'info',
        jsonb_build_object('key', 'nightFalls'));
    UPDATE public.rooms SET status = 'night', round = p_round, updated_at = now()
    WHERE id = p_room_id;
    PERFORM private.lock_up(p_room_id, p_round - 1);
    SELECT settings INTO rules FROM public.rooms WHERE id = p_room_id;
    IF p_round = 1 AND (rules->>'calmFirstNight')::boolean AND rules->>'mode' IS DISTINCT FROM 'one_night' THEN
        UPDATE public.rooms SET settings = settings || '{"nightEvent": "nightTruce"}' WHERE id = p_room_id;
        PERFORM private.add_log(p_room_id, p_round,
            '🕯️ Holy night: neither the wolves nor a Serial Killer can kill tonight.', 'info',
            jsonb_build_object('key', 'nightTruce'));
    -- The first night is hard enough to follow without a random rule
    ELSIF p_round > 1 AND (rules->>'nightEvents')::boolean THEN
        PERFORM private.pick_event(p_room_id, 'night');
    ELSE
        UPDATE public.rooms SET settings = settings - 'nightEvent' WHERE id = p_room_id AND settings ? 'nightEvent';
    END IF;
    PERFORM private.play_bots(p_room_id);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Ends the game if a side has won; otherwise moves on to 'dawn' or the next 'night'.
-- A one-night game never gets to a second night: the village wins if an evil player
-- has died, other than by the pack's own hand, and the evil team wins if not.
-- With cards in the middle, there may be no evil player at all. Then the village wins if
-- it executes nobody, and otherwise nobody wins.
-- Neither side wins while a Serial Killer lives, who needs to be half of the living.
-- start_game() keeps that role out of one-night games.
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

-- Whoever loses the one Cupid linked them to dies too. Returns those players.
CREATE OR REPLACE FUNCTION private.break_hearts(p_room_id uuid, p_dead uuid[], p_next text)
RETURNS uuid[] AS $$
DECLARE
    lover public.players;
    role_suffix text;
    broken uuid[] := '{}';
BEGIN
    FOR lover IN
        SELECT * FROM public.players
        WHERE room_id = p_room_id AND is_alive AND lover_id = ANY(p_dead)
        ORDER BY joined_at, id
    LOOP
        role_suffix := private.kill_player(lover.id, 'heartbreak');
        PERFORM private.add_log(p_room_id, (SELECT round FROM public.rooms WHERE id = p_room_id),
            format('💔 %s%s died of a broken heart.', lover.name, role_suffix),
            CASE WHEN p_next = 'dawn' THEN 'night_result' ELSE 'lynch' END,
            jsonb_build_object('key', 'heartbreak', 'playerId', lover.id,
                'player', lover.name, 'role', (SELECT role FROM public.players WHERE id = lover.id AND is_revealed)));
        broken := broken || lover.id;
    END LOOP;
    RETURN broken;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Gives a Hunter among the newly dead a last shot, or continues the game.
CREATE OR REPLACE FUNCTION private.after_deaths(p_room_id uuid, p_dead uuid[], p_next text)
RETURNS void AS $$
DECLARE
    hunter public.players;
BEGIN
    p_dead := p_dead || private.break_hearts(p_room_id, p_dead, p_next);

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
    SET is_bot = true, is_ai = false, session_id = 'bot:' || gen_random_uuid(), avatar = '🤖', is_host = false, is_ready = true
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

-- Replaces any AI player that has been silent for 25 seconds during a running game with a bot.
CREATE OR REPLACE FUNCTION private.replace_silent_ai(p_room_id uuid)
RETURNS void AS $$
DECLARE
    room_status text;
    silent_ai public.players;
    next_host uuid;
    replaced boolean := false;
BEGIN
    SELECT status INTO room_status FROM public.rooms WHERE id = p_room_id;
    IF room_status IS NULL OR room_status IN ('lobby', 'ended') THEN
        RETURN;
    END IF;

    FOR silent_ai IN
        SELECT * FROM public.players p
        WHERE p.room_id = p_room_id AND p.is_ai AND NOT p.is_bot AND private.is_away(p)
        ORDER BY p.joined_at, p.id
    LOOP
        IF silent_ai.is_host THEN
            SELECT p2.id INTO next_host FROM public.players p2
            WHERE p2.room_id = p_room_id AND p2.id <> silent_ai.id AND NOT p2.is_bot
              AND NOT (p2.is_ai AND private.is_away(p2))
            ORDER BY p2.is_ai, p2.joined_at
            LIMIT 1;
            IF next_host IS NOT NULL THEN
                PERFORM private.make_host(p_room_id, next_host);
            END IF;
        END IF;
        PERFORM private.hand_to_bot(silent_ai);
        replaced := true;
    END LOOP;

    IF replaced THEN
        UPDATE public.rooms SET updated_at = now() WHERE id = p_room_id;
    END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Whether a person's browser has not reported in for 25 seconds.
CREATE OR REPLACE FUNCTION private.is_away(p_player public.players)
RETURNS boolean AS $$
    SELECT NOT p_player.is_bot AND COALESCE(
        (SELECT seen_at FROM private.player_heartbeats WHERE player_id = p_player.id), p_player.joined_at
    ) <= clock_timestamp() - INTERVAL '25 seconds';
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

-- Starts the countdown of a phase that has one. The durations come from the room
-- settings in seconds; 0 or nothing means no limit.
CREATE OR REPLACE FUNCTION private.start_phase_timer()
RETURNS trigger AS $$
DECLARE
    duration jsonb := NEW.settings -> CASE NEW.status
        WHEN 'night' THEN 'nightDuration'
        WHEN 'day' THEN 'dayDuration'
        WHEN 'voting' THEN 'votingDuration'
        WHEN 'hunter_shot' THEN 'votingDuration'
    END;
    seconds int := CASE WHEN jsonb_typeof(duration) = 'number'
        THEN LEAST(GREATEST((duration #>> '{}')::numeric, 0), 3600)::int ELSE 0 END;
BEGIN
    IF NEW.status = 'voting' AND NEW.settings ? 'condemned' THEN
        seconds := LEAST(seconds, 45);
    ELSIF NEW.status = 'voting' AND NEW.settings->'court'->>'stage' = 'defence' THEN
        seconds := LEAST(seconds, 30);
    ELSIF NEW.status = 'day' AND NEW.settings ? 'speakers' THEN
        -- Each turn has its own time, also in a game without time limits
        seconds := 45;
    END IF;
    NEW.phase_timer_seconds := seconds;
    NEW.phase_end_time := CASE WHEN seconds > 0 THEN clock_timestamp() + make_interval(secs => seconds) END;
    NEW.is_timer_paused := false;
    NEW.timer_remaining_ms := 0;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS start_phase_timer ON public.rooms;
CREATE TRIGGER start_phase_timer BEFORE UPDATE ON public.rooms
    FOR EACH ROW WHEN (
        OLD.status IS DISTINCT FROM NEW.status
        -- A shot can break the heart of another Hunter, who then gets the full time
        OR (NEW.status = 'hunter_shot' AND OLD.settings->'pendingHunter' IS DISTINCT FROM NEW.settings->'pendingHunter')
        -- So does the second vote after a tie
        OR (NEW.status = 'voting' AND NEW.settings ? 'runoff' AND NOT OLD.settings ? 'runoff')
        -- The last word is short
        OR (NEW.status = 'voting' AND NEW.settings ? 'condemned' AND NOT OLD.settings ? 'condemned')
        -- Each stage of a trial has its own time
        OR (NEW.status = 'voting' AND NEW.settings ? 'court' AND OLD.settings->'court' IS DISTINCT FROM NEW.settings->'court')
        -- Someone else speaks, or the turns are over
        OR (NEW.status = 'day' AND OLD.settings->'speakers' IS DISTINCT FROM NEW.settings->'speakers')
    )
    EXECUTE FUNCTION private.start_phase_timer();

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

DROP TRIGGER IF EXISTS count_game ON public.rooms;
CREATE TRIGGER count_game AFTER UPDATE ON public.rooms
    FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'ended')
    EXECUTE FUNCTION private.count_game();

-- ------------------------------------------------------------------------------
-- Lobby and membership
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_ready(p_room_id uuid, p_ready boolean)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
BEGIN
    UPDATE public.players SET is_ready = p_ready WHERE id = caller.id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.update_deck(p_room_id uuid, p_deck jsonb)
RETURNS void AS $$
BEGIN
    PERFORM private.require_lobby(private.lock_room_as_host(p_room_id));
    UPDATE public.rooms SET deck = p_deck, updated_at = now() WHERE id = p_room_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.update_settings(p_room_id uuid, p_changes jsonb)
RETURNS void AS $$
BEGIN
    PERFORM private.require_lobby(private.lock_room_as_host(p_room_id));
    UPDATE public.rooms
    SET settings = settings || private.sanitize_room_settings(p_changes), updated_at = now()
    WHERE id = p_room_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Sets the password that new players need to join, or removes it when it is empty.
CREATE OR REPLACE FUNCTION public.set_room_password(p_room_id uuid, p_password text)
RETURNS void AS $$
BEGIN
    PERFORM private.require_lobby(private.lock_room_as_host(p_room_id));
    IF COALESCE(trim(p_password), '') = '' THEN
        DELETE FROM private.room_passwords WHERE room_id = p_room_id;
    ELSE
        INSERT INTO private.room_passwords (room_id, hash)
        VALUES (p_room_id, private.hash_room_password(p_room_id, p_password))
        ON CONFLICT (room_id) DO UPDATE SET hash = EXCLUDED.hash;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Removes a player from the lobby and keeps them from coming back. Once the game
-- has begun, a bot takes the seat instead, and nobody is blocked: the person may
-- only have lost their connection. A spectator is always blocked.
CREATE OR REPLACE FUNCTION public.kick_player(p_room_id uuid, p_player_id uuid)
RETURNS void AS $$
DECLARE
    room public.rooms := private.lock_room_as_host(p_room_id);
    target public.players;
BEGIN
    SELECT * INTO target FROM public.players
    WHERE id = p_player_id AND room_id = p_room_id AND NOT is_host;

    IF target.id IS NULL THEN
        WITH removed AS (
            DELETE FROM private.spectators WHERE id = p_player_id AND room_id = p_room_id
            RETURNING session_id, name
        )
        INSERT INTO private.room_blocks (room_id, session_id, name)
        SELECT p_room_id, session_id, name FROM removed
        ON CONFLICT (room_id, session_id) DO NOTHING;
    ELSIF room.status = 'lobby' THEN
        IF NOT target.is_bot THEN
            INSERT INTO private.room_blocks (room_id, session_id, name)
            VALUES (p_room_id, target.session_id, target.name)
            ON CONFLICT (room_id, session_id) DO NOTHING;
        END IF;
        DELETE FROM public.players WHERE id = target.id;
    ELSIF NOT target.is_bot THEN
        PERFORM private.hand_to_bot(target);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Lets a removed player join again. p_block_id comes from get_player_view().
CREATE OR REPLACE FUNCTION public.unblock_player(p_room_id uuid, p_block_id uuid)
RETURNS void AS $$
BEGIN
    PERFORM private.lock_room_as_host(p_room_id);
    DELETE FROM private.room_blocks WHERE id = p_block_id AND room_id = p_room_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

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

-- Removes the caller, or puts a bot in their seat once the game has begun. A leaving
-- host hands over to the longest-present person, and the last person to leave
-- deletes the room.
CREATE OR REPLACE FUNCTION public.leave_room(p_room_id uuid)
RETURNS void AS $$
DECLARE
    caller public.players;
    next_host uuid;
BEGIN
    IF EXISTS (
        SELECT 1 FROM private.spectators WHERE room_id = p_room_id AND session_id = auth.uid()::text
    ) THEN
        -- Locks the room, and tells the players that the list of spectators changed
        UPDATE public.rooms SET updated_at = now() WHERE id = p_room_id;
        DELETE FROM private.spectators WHERE room_id = p_room_id AND session_id = auth.uid()::text;
        RETURN;
    END IF;

    caller := private.lock_room_as_member(p_room_id);
    SELECT id INTO next_host FROM public.players
    WHERE room_id = p_room_id AND id <> caller.id AND NOT is_bot
    ORDER BY is_ai, joined_at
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

-- Records that the caller's browser is still in the room, and hands any silent AI seat to a bot.
CREATE OR REPLACE FUNCTION public.heartbeat(p_room_id uuid)
RETURNS void AS $$
DECLARE
    needs_takeover boolean := EXISTS (
        SELECT 1 FROM public.players p
        JOIN public.rooms r ON r.id = p.room_id
        WHERE p.room_id = p_room_id AND p.is_ai AND NOT p.is_bot
          AND r.status NOT IN ('lobby', 'ended') AND private.is_away(p)
    );
BEGIN
    -- Acquire room lock before writing player_heartbeats to match claim_host() lock order
    IF needs_takeover THEN
        PERFORM 1 FROM public.rooms WHERE id = p_room_id FOR UPDATE;
    END IF;

    INSERT INTO private.player_heartbeats (player_id, seen_at)
    SELECT id, clock_timestamp() FROM public.players
    WHERE room_id = p_room_id AND session_id = auth.uid()::text
    ON CONFLICT (player_id) DO UPDATE SET seen_at = EXCLUDED.seen_at;

    UPDATE private.spectators SET seen_at = clock_timestamp()
    WHERE room_id = p_room_id AND session_id = auth.uid()::text;

    IF needs_takeover THEN
        PERFORM private.replace_silent_ai(p_room_id);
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

-- ------------------------------------------------------------------------------
-- Match flow
-- ------------------------------------------------------------------------------

-- Deals the deck and opens the role reveal. After a finished game this is the
-- rematch: same players, same deck, same settings.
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
        settings = settings - 'pendingHunter' - 'dayEvent' - 'nightEvent' - 'runoff' - 'condemned' - 'court' - 'speakers', updated_at = now()
    WHERE id = p_room_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION private.open_voting(p_room public.rooms)
RETURNS void AS $$
DECLARE
    -- The house rule of a trial. One Night has a single vote, and two players cannot accuse
    -- a third. After three rounds without a death, the usual vote decides: it can end a tie.
    has_trial boolean := COALESCE((p_room.settings->>'trial')::boolean, false)
        AND p_room.settings->>'mode' IS DISTINCT FROM 'one_night'
        AND (SELECT count(*) FROM public.players WHERE room_id = p_room.id AND is_alive) > 2
        AND p_room.round <= 3 + COALESCE((
            SELECT max(death_round) FROM public.players WHERE room_id = p_room.id
        ), 0);
BEGIN
    IF has_trial THEN
        PERFORM private.add_log(p_room.id, p_room.round,
            '⚖️ The court is open. Who is accused by two players stands trial.', 'info',
            jsonb_build_object('key', 'courtOpens'));
    ELSE
        PERFORM private.add_log(p_room.id, p_room.round,
            'Voting has begun! Cast your vote on the suspect.', 'info',
            jsonb_build_object('key', 'votingOpens'));
    END IF;
    UPDATE public.rooms SET status = 'voting', updated_at = now(),
        settings = (settings - 'speakers') || CASE WHEN has_trial THEN '{"court": {"stage": "accusing"}}'::jsonb ELSE '{}' END
    WHERE id = p_room.id;
    PERFORM private.play_bots(p_room.id);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Before events could change the night
DROP FUNCTION IF EXISTS private.pick_day_event(public.rooms);

-- Announces a rule for this 'day' or 'night', never the same one twice in a row. A day's
-- rule changes the vote, in apply_votes(). A night's rule only changes how the night
-- ends, in apply_night(), so that nobody's screen or choices differ from other nights.
CREATE OR REPLACE FUNCTION private.pick_event(p_room_id uuid, p_time text)
RETURNS void AS $$
DECLARE
    room public.rooms;
    picked record;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;

    SELECT * INTO picked FROM (VALUES
        ('day', jsonb_build_object('key', 'dayMajority'),
            '📜 By decree, only a majority of the living can execute someone today.'),
        ('day', jsonb_build_object('key', 'dayNoPass'),
            '🔥 The village is furious: passes do not count today.'),
        ('day', jsonb_build_object('key', 'dayLot'),
            '🎲 Fate decides: a tie is broken by lot today.'),
        ('night', jsonb_build_object('key', 'nightTruce'),
            '🕯️ Holy night: neither the wolves nor a Serial Killer can kill tonight.'),
        ('night', jsonb_build_object('key', 'nightBloodMoon'),
            '🌕 Blood moon: nobody can be healed tonight.'),
        ('night', jsonb_build_object('key', 'nightSnow'),
            '❄️ It is snowing: the tracks will show in the morning how many on the wolves'' side still live.')
    ) AS choices (time_of_day, event, message)
    WHERE time_of_day = p_time AND event->>'key' IS DISTINCT FROM room.settings->>(p_time || 'Event')
      -- A trial has no passes
      AND NOT (event->>'key' = 'dayNoPass' AND COALESCE((room.settings->>'trial')::boolean, false))
    ORDER BY random()
    LIMIT 1;

    UPDATE public.rooms SET settings = settings || jsonb_build_object(p_time || 'Event', picked.event->>'key')
    WHERE id = p_room_id;
    PERFORM private.add_log(p_room_id, room.round, picked.message, 'info', picked.event);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- The house rule of speaking turns: gives the word to the next one, or to everybody
-- after the last one. The clock of the day starts again each time.
CREATE OR REPLACE FUNCTION private.next_speaker(p_room public.rooms)
RETURNS void AS $$
    UPDATE public.rooms
    SET settings = (settings - 'speakers') || COALESCE((
        SELECT jsonb_build_object('speakers', jsonb_agg(p.id ORDER BY turn.place))
        FROM jsonb_array_elements_text(p_room.settings->'speakers') WITH ORDINALITY AS turn(id, place)
        JOIN public.players p ON p.id::text = turn.id
        WHERE turn.place > 1 AND p.is_alive AND NOT p.is_bot
        HAVING count(*) > 0
    ), '{}'), updated_at = now()
    WHERE id = p_room.id;
$$ LANGUAGE sql SET search_path = public, pg_temp;

-- Ends the turn of a speaker. Does nothing if someone else is speaking by now, so that
-- a call that is sent twice does not take the word from the next one.
CREATE OR REPLACE FUNCTION public.end_turn(p_room_id uuid, p_speaker_id uuid)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    room public.rooms;
BEGIN
    IF caller.id IS DISTINCT FROM p_speaker_id AND NOT caller.is_host THEN
        RAISE EXCEPTION 'Only the speaker or the host can end this turn.';
    END IF;
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    IF room.status = 'day' AND room.settings->'speakers'->>0 = p_speaker_id::text THEN
        PERFORM private.next_speaker(room);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Moves on from a phase that has nothing to resolve. p_from is the phase the
-- host saw, so a repeated or late click does nothing.
CREATE OR REPLACE FUNCTION public.advance_phase(p_room_id uuid, p_from text, p_expected_round int DEFAULT NULL)
RETURNS void AS $$
DECLARE
    room public.rooms := private.lock_room_as_host(p_room_id);
BEGIN
    IF room.status <> p_from OR (p_expected_round IS NOT NULL AND room.round <> p_expected_round) THEN
        RETURN;
    END IF;

    CASE p_from
        WHEN 'role_reveal' THEN
            PERFORM private.start_night(p_room_id, room.round);
        WHEN 'dawn' THEN
            PERFORM private.add_log(p_room_id, room.round,
                format('Day %s: Villagers gather in the town square to discuss suspicions!', room.round), 'info',
                jsonb_build_object('key', 'dayBegins'));
            IF (room.settings->>'villageEvents')::boolean THEN
                PERFORM private.pick_event(p_room_id, 'day');
            END IF;
            IF room.settings->>'nightEvent' = 'nightSnow' THEN
                PERFORM private.add_log(p_room_id, room.round,
                    format('❄️ Tracks in the snow: %s on the wolves'' side still live.', evil_alive), 'info',
                    jsonb_build_object('key', 'snowTracks', 'count', evil_alive))
                FROM (
                    SELECT count(*) AS evil_alive FROM public.players
                    WHERE room_id = p_room_id AND is_alive AND team = 'evil'
                ) AS tracks;
            END IF;
            -- With the house rule of speaking turns, the living people speak one by one before
            -- everybody may talk. Another one begins each day. Bots do not speak.
            UPDATE public.rooms
            SET status = 'day', updated_at = now(), settings = (settings - 'speakers') || COALESCE((
                SELECT jsonb_build_object('speakers', jsonb_agg(id ORDER BY (seat + people - room.round % people) % people))
                FROM (
                    SELECT id, row_number() OVER (ORDER BY joined_at, id) AS seat, count(*) OVER () AS people
                    FROM public.players
                    WHERE room_id = p_room_id AND is_alive AND NOT is_bot
                ) AS seats
                WHERE (room.settings->>'speakingTurns')::boolean
                HAVING count(*) > 1
            ), '{}')
            WHERE id = p_room_id;
            PERFORM private.play_bots(p_room_id);
        WHEN 'day' THEN
            PERFORM private.open_voting(room);
        ELSE
            RAISE EXCEPTION 'The % phase cannot be skipped.', p_from;
    END CASE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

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
    IF p_player.in_jail THEN
        RAISE EXCEPTION 'You are in jail tonight.';
    END IF;

    IF NOT p_player.is_alive OR NOT COALESCE(CASE p_action_type
        WHEN 'werewolf_kill' THEN private.can_hunt(p_player)
        WHEN 'seer_inspect' THEN p_player.role = 'Seer'
        WHEN 'doctor_heal' THEN p_player.role = 'Doctor'
        WHEN 'bodyguard_guard' THEN p_player.role = 'Bodyguard'
        WHEN 'witch_heal' THEN p_player.role = 'Witch' AND NOT p_player.witch_used_save
        WHEN 'witch_kill' THEN p_player.role = 'Witch' AND NOT p_player.witch_used_kill
        WHEN 'sorceress_inspect' THEN p_player.role = 'Sorceress'
        WHEN 'serial_kill' THEN p_player.role = 'SerialKiller'
        WHEN 'alpha_turn' THEN p_player.role = 'AlphaWolf'
        WHEN 'white_kill' THEN p_player.role = 'WhiteWolf' AND room.round % 2 = 0
    END, false) THEN
        RAISE EXCEPTION 'You cannot do this tonight.';
    END IF;

    -- The same choice again, because the answer got lost on its way to the phone.
    -- Nothing may change, not even the time: the earlier choice decides ties.
    SELECT result INTO outcome FROM public.night_actions
    WHERE room_id = p_player.room_id AND round = room.round AND actor_id = p_player.id
      AND action_type = p_action_type AND target_id IS NOT DISTINCT FROM p_target_id;
    IF FOUND THEN
        RETURN outcome;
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
            WHEN 'alpha_turn' THEN private.can_turn(p_player, target)
            WHEN 'white_kill' THEN target.id <> p_player.id AND private.in_pack(target.role)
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

CREATE OR REPLACE FUNCTION public.submit_night_action(
    p_room_id uuid,
    p_action_type text,
    p_target_id uuid,
    p_expected_round int DEFAULT NULL
)
RETURNS jsonb AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
BEGIN
    IF p_expected_round IS NOT NULL AND (SELECT round FROM public.rooms WHERE id = p_room_id) <> p_expected_round THEN
        RAISE EXCEPTION 'It is not night.';
    END IF;
    RETURN private.take_night_action(caller, p_action_type, p_target_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Records whom Cupid links in the first night; two NULLs are a pass. They become lovers
-- when the night ends. People and bots both go through here.
CREATE OR REPLACE FUNCTION private.choose_lovers(p_cupid public.players, p_first_id uuid, p_second_id uuid)
RETURNS void AS $$
DECLARE
    room public.rooms;
    chosen constant uuid[] := array_remove(ARRAY[p_first_id, p_second_id], NULL);
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_cupid.room_id;
    IF room.status <> 'night' THEN
        RAISE EXCEPTION 'It is not night.';
    END IF;
    IF NOT p_cupid.is_alive OR p_cupid.role IS DISTINCT FROM 'Cupid' OR room.round <> 1 THEN
        RAISE EXCEPTION 'You cannot do this tonight.';
    END IF;
    IF cardinality(chosen) > 0 AND (
        SELECT count(*) FROM public.players
        WHERE room_id = p_cupid.room_id AND is_alive AND id = ANY(chosen)
    ) <> 2 THEN
        RAISE EXCEPTION 'You cannot choose this player.';
    END IF;

    -- The same choice again changes nothing, not even the time: with two Cupids the earlier choice counts
    IF COALESCE((
        SELECT array_agg(target_id ORDER BY target_id) = (SELECT array_agg(id ORDER BY id)
            FROM unnest(CASE WHEN cardinality(chosen) = 0 THEN ARRAY[NULL::uuid] ELSE chosen END) AS id)
        FROM public.night_actions WHERE actor_id = p_cupid.id AND round = room.round
    ), false) THEN
        RETURN;
    END IF;

    DELETE FROM public.night_actions WHERE actor_id = p_cupid.id AND round = room.round;
    INSERT INTO public.night_actions (room_id, round, actor_id, action_type, target_id, result)
    SELECT room.id, room.round, p_cupid.id, 'cupid_link', target, CASE WHEN target IS NULL THEN '{"isPass": true}'::jsonb END
    FROM unnest(CASE WHEN cardinality(chosen) = 0 THEN ARRAY[NULL::uuid] ELSE chosen END) AS target;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.link_lovers(p_room_id uuid, p_first_id uuid, p_second_id uuid)
RETURNS void AS $$
BEGIN
    PERFORM private.choose_lovers(private.lock_room_as_member(p_room_id), p_first_id, p_second_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Applies this night's actions. Whoever has not acted passes.
CREATE OR REPLACE FUNCTION private.apply_night(p_room public.rooms)
RETURNS void AS $$
DECLARE
    attack record;
    prey uuid;
    healed uuid[];
    -- Nobody can get to them
    jailed constant uuid[] := ARRAY(SELECT id FROM public.players WHERE room_id = p_room.id AND in_jail);
    poison_target uuid;
    dead uuid[] := '{}';
    victim record;
    couple record;
    is_truce constant boolean := COALESCE(p_room.settings->>'nightEvent' = 'nightTruce', false);
    is_blood_moon constant boolean := COALESCE(p_room.settings->>'nightEvent' = 'nightBloodMoon', false);
BEGIN
    PERFORM private.play_bot_alphas(p_room);
    PERFORM private.play_bot_witches(p_room);

    -- Before anyone dies, as love can already kill tonight. With several Cupids, nobody
    -- is linked twice.
    FOR couple IN
        SELECT array_agg(target_id) AS ids FROM public.night_actions
        WHERE room_id = p_room.id AND round = p_room.round
          AND action_type = 'cupid_link' AND target_id IS NOT NULL
        GROUP BY actor_id
        ORDER BY min(created_at), actor_id
    LOOP
        UPDATE public.players
        SET lover_id = CASE WHEN id = couple.ids[1] THEN couple.ids[2] ELSE couple.ids[1] END
        WHERE id = ANY(couple.ids) AND NOT EXISTS (
            SELECT 1 FROM public.players WHERE id = ANY(couple.ids) AND lover_id IS NOT NULL
        );
    END LOOP;

    SELECT target_id INTO poison_target FROM public.night_actions
    WHERE room_id = p_room.id AND round = p_room.round
      AND action_type = 'witch_kill' AND target_id IS NOT NULL
    LIMIT 1;

    SELECT COALESCE(array_agg(target_id), '{}') INTO healed FROM public.night_actions
    WHERE room_id = p_room.id AND round = p_room.round
      AND action_type IN ('doctor_heal', 'witch_heal') AND target_id IS NOT NULL AND NOT is_blood_moon;

    -- First the pack attacks, then every White Wolf, then every Serial Killer
    FOR attack IN
        SELECT target_id, action, CASE action WHEN 'serial_kill' THEN 'serial_kill' ELSE 'night_kill' END AS reason FROM (
            SELECT private.pack_target(p_room.id, p_room.round) AS target_id, 'werewolf_kill' AS action, NULL::timestamptz AS created_at
            UNION ALL
            SELECT target_id, action_type, created_at FROM public.night_actions
            WHERE room_id = p_room.id AND round = p_room.round AND action_type IN ('white_kill', 'serial_kill')
        ) AS attacks
        WHERE target_id IS NOT NULL AND NOT is_truce
        ORDER BY action <> 'werewolf_kill', action = 'serial_kill', created_at, target_id
    LOOP
        CONTINUE WHEN attack.target_id = ANY(healed) OR attack.target_id = ANY(jailed);
        -- A Bodyguard steps in front of a victim nobody healed. Of several, the first to
        -- choose, and each can do it once.
        prey := COALESCE((
            SELECT actor_id FROM public.night_actions
            WHERE room_id = p_room.id AND round = p_room.round
              AND action_type = 'bodyguard_guard' AND target_id = attack.target_id
              AND actor_id <> ALL(dead) AND attack.target_id <> ALL(dead)
            ORDER BY created_at, actor_id
            LIMIT 1
        ), attack.target_id);
        CONTINUE WHEN prey = ANY(healed || dead);
        -- An Alpha Wolf can turn whom the pack would have killed, once per game
        IF attack.action = 'werewolf_kill' AND prey = attack.target_id THEN
            UPDATE public.night_actions SET result = '{"turned": true}'
            WHERE id = (
                SELECT id FROM public.night_actions
                WHERE room_id = p_room.id AND round = p_room.round
                  AND action_type = 'alpha_turn' AND target_id = prey
                ORDER BY created_at, id
                LIMIT 1
            );
            IF FOUND THEN
                UPDATE public.players SET turned_from = role, role = 'Werewolf', team = 'evil' WHERE id = prey;
                CONTINUE;
            END IF;
        END IF;
        dead := dead || prey;
        PERFORM private.kill_player(prey, attack.reason);
    END LOOP;
    IF poison_target IS NOT NULL AND poison_target <> ALL(dead || jailed) THEN
        dead := dead || poison_target;
        PERFORM private.kill_player(poison_target, 'witch_poison');
    END IF;

    -- Each potion works once per game. One that could not heal tonight is not used up.
    UPDATE public.players p
    SET witch_used_save = p.witch_used_save OR (NOT is_truce AND NOT is_blood_moon) AND EXISTS (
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

-- Ends the night once the pack, the Seer, the Doctor, the Bodyguard, the Sorceress
-- and, in the first night, Cupid are done.
-- The Witch may act but is not waited for.
CREATE OR REPLACE FUNCTION public.resolve_night(p_room_id uuid, p_expected_round int DEFAULT NULL)
RETURNS void AS $$
DECLARE
    room public.rooms := private.lock_room_as_host(p_room_id);
    progress record;
BEGIN
    IF room.status <> 'night' OR (p_expected_round IS NOT NULL AND room.round <> p_expected_round) THEN
        RETURN;
    END IF;

    SELECT * INTO progress FROM private.night_progress(p_room_id, room.round);
    IF progress.completed < progress.required THEN
        RAISE EXCEPTION 'Some players have not finished their night action yet.';
    END IF;

    PERFORM private.apply_night(room);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- A Jailer chooses by day whom to lock up in the coming night; null lets everyone go free.
CREATE OR REPLACE FUNCTION public.jail_player(p_room_id uuid, p_target_id uuid)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    room public.rooms;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    IF caller.role IS DISTINCT FROM 'Jailer' OR NOT caller.is_alive OR room.status NOT IN ('day', 'voting') THEN
        RAISE EXCEPTION 'Only a living Jailer can choose a prisoner, and only during the day.';
    END IF;
    IF p_target_id IS NOT NULL AND (
        p_target_id = caller.id OR private.was_prisoner(caller.id, p_target_id, room.round)
        OR NOT EXISTS (SELECT 1 FROM public.players WHERE id = p_target_id AND room_id = p_room_id AND is_alive)
    ) THEN
        RAISE EXCEPTION 'You cannot choose this player.';
    END IF;

    DELETE FROM public.night_actions WHERE actor_id = caller.id AND round = room.round AND action_type = 'jail';
    INSERT INTO public.night_actions (room_id, round, actor_id, action_type, target_id)
    VALUES (p_room_id, room.round, caller.id, 'jail', p_target_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- The dead guess whom the wolves will take tonight ('ghost_victim'), and name a suspect by day
-- ('ghost_suspect'); null takes the guess back. The caller says which, so that a call that arrives
-- late cannot turn into the other. get_player_view() shows a guess to nobody else until the end.
CREATE OR REPLACE FUNCTION public.guess_as_ghost(p_room_id uuid, p_guess text, p_target_id uuid)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    room public.rooms;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    IF caller.is_alive OR NOT COALESCE(CASE p_guess
        WHEN 'ghost_victim' THEN room.status = 'night'
        WHEN 'ghost_suspect' THEN room.status IN ('day', 'voting')
    END, false) THEN
        RAISE EXCEPTION 'Only the dead can guess, and only before the answer is known.';
    END IF;
    IF p_target_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.players WHERE id = p_target_id AND room_id = p_room_id AND is_alive
    ) THEN
        RAISE EXCEPTION 'You cannot choose this player.';
    END IF;

    DELETE FROM public.night_actions WHERE actor_id = caller.id AND round = room.round AND action_type = p_guess;
    IF p_target_id IS NOT NULL THEN
        INSERT INTO public.night_actions (room_id, round, actor_id, action_type, target_id)
        VALUES (p_room_id, room.round, caller.id, p_guess, p_target_id);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Lets the Mayor come forward during the day. Everyone then knows the role, and the
-- Mayor's vote counts twice for the rest of the game.
CREATE OR REPLACE FUNCTION public.reveal_mayor(p_room_id uuid)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
BEGIN
    IF caller.role IS DISTINCT FROM 'Mayor' OR NOT caller.is_alive
       OR (SELECT status FROM public.rooms WHERE id = p_room_id) <> 'day' THEN
        RAISE EXCEPTION 'Only a living Mayor can come forward, and only during the day.';
    END IF;
    IF NOT caller.is_revealed THEN
        PERFORM private.announce_mayor(caller);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Casts, changes or (p_retract) removes the caller's vote. A NULL target skips.
CREATE OR REPLACE FUNCTION public.submit_vote(
    p_room_id uuid,
    p_target_id uuid,
    p_retract boolean DEFAULT false,
    p_expected_round int DEFAULT NULL
)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    room public.rooms;
    court jsonb;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    court := room.settings->'court';
    IF room.status <> 'voting' OR (p_expected_round IS NOT NULL AND room.round <> p_expected_round)
       OR room.settings ? 'condemned' OR court->>'stage' = 'defence'
       OR court->>'accused' = caller.id::text THEN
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
          -- After a tie, only between those who were tied
          AND (NOT room.settings ? 'runoff' OR room.settings->'runoff' ? id::text)
          -- In a trial, first an accusation of someone else who was not acquitted today, then
          -- the verdict: the accused for guilty, nobody for innocent
          AND CASE court->>'stage'
              WHEN 'accusing' THEN id <> caller.id AND id::text IS DISTINCT FROM court->>'acquitted'
              WHEN 'verdict' THEN id::text = court->>'accused'
              ELSE true
          END
    ) THEN
        RAISE EXCEPTION 'You cannot choose this player.';
    END IF;

    INSERT INTO public.votes (room_id, round, voter_id, target_id)
    VALUES (p_room_id, room.round, caller.id, p_target_id)
    ON CONFLICT (room_id, round, voter_id) DO UPDATE SET target_id = EXCLUDED.target_id;
    PERFORM private.open_trial(p_room_id);
    PERFORM private.play_bots(p_room_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- ---- The Trial, a house rule. settings.court says where it is, while status stays 'voting':
-- 'accusing' until two players name the same person, 'defence' while that person speaks, and
-- 'verdict' while the others judge. An acquittal leaves time for one more trial that day.

-- Puts on trial whom two players accuse. Returns whether it did.
CREATE OR REPLACE FUNCTION private.open_trial(p_room_id uuid)
RETURNS boolean AS $$
DECLARE
    room public.rooms;
    accused public.players;
    accusers jsonb;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    IF room.status <> 'voting' OR room.settings->'court'->>'stage' IS DISTINCT FROM 'accusing' THEN
        RETURN false;
    END IF;
    SELECT * INTO accused FROM public.players WHERE id = (
        SELECT target_id FROM public.votes
        WHERE room_id = p_room_id AND round = room.round AND target_id IS NOT NULL
        GROUP BY target_id HAVING count(*) > 1 LIMIT 1
    );
    IF accused.id IS NULL THEN
        RETURN false;
    END IF;

    SELECT jsonb_agg(voter_id) INTO accusers FROM public.votes
    WHERE room_id = p_room_id AND round = room.round AND target_id = accused.id;
    PERFORM private.add_log(p_room_id, room.round,
        format('⚖️ %s stands trial, accused by %s.', accused.name, names), 'lynch',
        jsonb_build_object('key', 'accused', 'player', accused.name, 'players', names))
    FROM (
        SELECT string_agg(name, ', ' ORDER BY name) AS names FROM public.players WHERE accusers ? id::text
    ) AS voices;
    DELETE FROM public.votes WHERE room_id = p_room_id AND round = room.round;
    UPDATE public.rooms SET updated_at = now(), settings = jsonb_set(settings, '{court}',
        settings->'court' || jsonb_build_object('stage', 'defence', 'accused', accused.id, 'accusers', accusers))
    WHERE id = p_room_id;
    PERFORM private.play_bots(p_room_id);
    RETURN true;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- The accused has spoken, and the others judge.
CREATE OR REPLACE FUNCTION private.open_verdict(p_room_id uuid)
RETURNS void AS $$
BEGIN
    PERFORM private.add_log(p_room_id, r.round, format('⚖️ The village judges %s: guilty or innocent?', p.name), 'info',
        jsonb_build_object('key', 'verdictOpens', 'player', p.name))
    FROM public.rooms r JOIN public.players p ON p.id::text = r.settings->'court'->>'accused'
    WHERE r.id = p_room_id;
    UPDATE public.rooms SET updated_at = now(), settings = jsonb_set(settings, '{court,stage}', '"verdict"')
    WHERE id = p_room_id;
    PERFORM private.play_bots(p_room_id);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Ends the current stage of the court.
CREATE OR REPLACE FUNCTION private.apply_court(p_room public.rooms)
RETURNS void AS $$
DECLARE
    court jsonb := p_room.settings->'court';
    accused public.players;
    guilty int;
    innocent int;
    is_guilty boolean;
    day_event text := p_room.settings->>'dayEvent';
BEGIN
    IF court->>'stage' = 'defence' THEN
        PERFORM private.open_verdict(p_room.id);
        RETURN;
    END IF;

    -- Time can run out before the people have voted
    PERFORM private.cast_bot_votes(p_room);

    IF court->>'stage' = 'accusing' THEN
        IF (SELECT settings->'court'->>'stage' FROM public.rooms WHERE id = p_room.id) IS DISTINCT FROM 'accusing' THEN
            RETURN; -- The bots brought someone to trial
        END IF;
        PERFORM private.add_log(p_room.id, p_room.round,
            '⚖️ No accusation found a second voice. No one was executed today!', 'lynch',
            jsonb_build_object('key', 'noTrial'));
    ELSE
        SELECT * INTO accused FROM public.players WHERE id::text = court->>'accused';
        SELECT COALESCE(sum(private.vote_weight(voter_id)) FILTER (WHERE target_id IS NOT NULL), 0),
               COALESCE(sum(private.vote_weight(voter_id)) FILTER (WHERE target_id IS NULL), 0)
        INTO guilty, innocent
        FROM public.votes WHERE room_id = p_room.id AND round = p_room.round;

        is_guilty := guilty > innocent;
        IF day_event = 'dayLot' AND guilty = innocent AND guilty > 0 THEN
            is_guilty := random() < 0.5;
        ELSIF day_event = 'dayMajority' THEN
            is_guilty := guilty * 2 > (
                SELECT sum(private.vote_weight(id)) FROM public.players WHERE room_id = p_room.id AND is_alive
            );
        END IF;

        IF is_guilty THEN
            UPDATE public.rooms SET settings = settings - 'court' WHERE id = p_room.id;
            PERFORM private.condemn(p_room.id, accused.id);
            RETURN;
        END IF;
        PERFORM private.add_log(p_room.id, p_room.round,
            format('⚖️ %s was acquitted (guilty: %s, innocent: %s).', accused.name, guilty, innocent), 'lynch',
            jsonb_build_object('key', 'acquitted', 'player', accused.name, 'votes', guilty, 'count', innocent));
        IF NOT court ? 'acquitted' THEN
            DELETE FROM public.votes WHERE room_id = p_room.id AND round = p_room.round;
            UPDATE public.rooms SET updated_at = now(), settings = jsonb_set(settings, '{court}',
                jsonb_build_object('stage', 'accusing', 'acquitted', accused.id))
            WHERE id = p_room.id;
            PERFORM private.play_bots(p_room.id);
            RETURN;
        END IF;
    END IF;

    UPDATE public.rooms SET settings = settings - 'court' WHERE id = p_room.id;
    PERFORM private.after_deaths(p_room.id, ARRAY[]::uuid[], 'night');
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- What the village decided. Goes on with the night, the shot of a Hunter or the end.
CREATE OR REPLACE FUNCTION private.execute_player(p_room_id uuid, p_player_id uuid)
RETURNS void AS $$
DECLARE
    room public.rooms;
    executed public.players;
    role_suffix text;
BEGIN
    UPDATE public.rooms SET settings = settings - 'condemned' WHERE id = p_room_id RETURNING * INTO room;
    SELECT * INTO executed FROM public.players WHERE id = p_player_id AND room_id = p_room_id;
    role_suffix := private.kill_player(executed.id, 'lynched');
    PERFORM private.add_log(p_room_id, room.round,
        format('⚖️ The village made its decision: %s%s was executed!', executed.name, role_suffix), 'lynch',
        jsonb_build_object('key', 'executed',
            'player', executed.name, 'role', (SELECT role FROM public.players WHERE id = executed.id AND is_revealed)));

    -- The Jester wanted this, and wins alone
    IF executed.role = 'Jester' THEN
        UPDATE public.rooms SET status = 'ended', winner = 'jester', updated_at = now() WHERE id = p_room_id;
    ELSE
        PERFORM private.after_deaths(p_room_id, ARRAY[executed.id], 'night');
    END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Executes a player, after the house rule of a last word if the room plays with it. The
-- votes stay, and apply_votes() runs again after the last word. A bot has none.
CREATE OR REPLACE FUNCTION private.condemn(p_room_id uuid, p_player_id uuid)
RETURNS void AS $$
BEGIN
    IF (SELECT (settings->>'lastWord')::boolean FROM public.rooms WHERE id = p_room_id)
        AND EXISTS (SELECT 1 FROM public.players WHERE id = p_player_id AND NOT is_bot) THEN
        UPDATE public.rooms
        SET settings = settings || jsonb_build_object('condemned', p_player_id), updated_at = now()
        WHERE id = p_room_id;
    ELSE
        PERFORM private.execute_player(p_room_id, p_player_id);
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
    day_event text := p_room.settings->>'dayEvent';
BEGIN
    IF p_room.settings ? 'condemned' THEN
        PERFORM private.execute_player(p_room.id, (p_room.settings->>'condemned')::uuid);
        RETURN;
    END IF;
    IF p_room.settings ? 'court' THEN
        PERFORM private.apply_court(p_room);
        RETURN;
    END IF;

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

    -- The house rule of a second vote, once a day, between those who were tied
    IF cardinality(top_targets) > 1 AND top_votes > skips
        AND (p_room.settings->>'runoffVote')::boolean AND NOT p_room.settings ? 'runoff' THEN
        DELETE FROM public.votes WHERE room_id = p_room.id AND round = p_room.round;
        PERFORM private.add_log(p_room.id, p_room.round,
            format('⚖️ A tie! The village votes again, only between %s.', names), 'lynch',
            jsonb_build_object('key', 'runoff', 'players', names))
        FROM (
            SELECT string_agg(name, ', ' ORDER BY name) AS names FROM public.players WHERE id = ANY(top_targets)
        ) AS tied;
        UPDATE public.rooms
        SET settings = settings || jsonb_build_object('runoff', to_jsonb(top_targets)), updated_at = now()
        WHERE id = p_room.id;
        PERFORM private.play_bots(p_room.id);
        RETURN;
    END IF;
    UPDATE public.rooms SET settings = settings - 'runoff' WHERE id = p_room.id AND settings ? 'runoff';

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
        PERFORM private.condemn(p_room.id, top_targets[1]);
        RETURN;
    END IF;

    PERFORM private.after_deaths(p_room.id, ARRAY[]::uuid[], 'night');
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Ends the vote once every living player has voted.
CREATE OR REPLACE FUNCTION public.resolve_voting(p_room_id uuid, p_expected_round int DEFAULT NULL)
RETURNS void AS $$
DECLARE
    room public.rooms := private.lock_room_as_host(p_room_id);
BEGIN
    IF room.status <> 'voting' OR (p_expected_round IS NOT NULL AND room.round <> p_expected_round) THEN
        RETURN;
    END IF;

    IF NOT room.settings ? 'condemned' AND room.settings->'court'->>'stage' IS DISTINCT FROM 'defence' AND EXISTS (
        SELECT 1 FROM public.players p
        WHERE p.room_id = p_room_id AND p.is_alive
          AND p.id::text IS DISTINCT FROM room.settings->'court'->>'accused'
          AND NOT EXISTS (SELECT 1 FROM public.votes v WHERE v.voter_id = p.id AND v.round = room.round)
    ) THEN
        RAISE EXCEPTION 'Some players have not voted yet.';
    END IF;

    PERFORM private.apply_votes(room);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- One sentence from the player whom the village is about to execute
CREATE OR REPLACE FUNCTION public.say_last_word(p_room_id uuid, p_words text)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    room public.rooms;
    words text := left(trim(p_words), 140);
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    IF room.status <> 'voting' OR caller.id::text IS DISTINCT FROM room.settings->>'condemned' OR EXISTS (
        SELECT 1 FROM public.game_logs
        WHERE room_id = p_room_id AND round = room.round AND event->>'key' = 'lastWord'
    ) THEN
        RAISE EXCEPTION 'Only the condemned can have a last word, and only one.';
    END IF;
    IF COALESCE(words, '') = '' THEN
        RETURN;
    END IF;
    PERFORM private.add_log(p_room_id, room.round, format('%s: "%s"', caller.name, words), 'lynch',
        jsonb_build_object('key', 'lastWord', 'player', caller.name, 'words', words));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Applies the dead Hunter's last shot. A NULL target holds fire.
CREATE OR REPLACE FUNCTION private.apply_hunter_shot(p_room public.rooms, p_target_id uuid)
RETURNS void AS $$
DECLARE
    return_to text;
    log_type text;
    target public.players;
    role_suffix text;
BEGIN
    return_to := p_room.settings->'pendingHunter'->>'returnTo';
    log_type := CASE WHEN return_to = 'dawn' THEN 'night_result' ELSE 'lynch' END;

    IF p_target_id IS NULL THEN
        PERFORM private.add_log(p_room.id, p_room.round,
            '🏹 The Hunter held their fire and spared everyone.', log_type,
            jsonb_build_object('key', 'hunterHeldFire'));
    ELSE
        SELECT * INTO target FROM public.players
        WHERE id = p_target_id AND room_id = p_room.id AND is_alive;
        IF target.id IS NULL THEN
            RAISE EXCEPTION 'You cannot choose this player.';
        END IF;
        -- The night is not over yet, and nobody can reach a prisoner. The log does not say who it was.
        IF return_to = 'dawn' AND target.in_jail THEN
            target := NULL;
            PERFORM private.add_log(p_room.id, p_room.round,
                '🏹 The Hunter fired one last shot, but hit nobody.', log_type,
                jsonb_build_object('key', 'hunterMissed'));
        ELSE
            role_suffix := private.kill_player(target.id, 'hunter_shot');
            PERFORM private.add_log(p_room.id, p_room.round,
                format('🏹 Hunter''s final shot! %s%s was taken down!', target.name, role_suffix), log_type,
                jsonb_build_object('key', 'hunterShot', 'playerId', target.id,
                    'player', target.name, 'role', (SELECT role FROM public.players WHERE id = target.id AND is_revealed)));
        END IF;
    END IF;

    -- A lover of the target dies too, and may be another Hunter
    PERFORM private.after_deaths(p_room.id, private.break_hearts(p_room.id, ARRAY[target.id], return_to), return_to);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Takes the Hunter's last shot. The host may hold fire for a Hunter who does not
-- respond.
CREATE OR REPLACE FUNCTION public.resolve_hunter_shot(
    p_room_id uuid,
    p_target_id uuid,
    p_expected_round int DEFAULT NULL
)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    room public.rooms;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    IF room.status <> 'hunter_shot' OR (p_expected_round IS NOT NULL AND room.round <> p_expected_round) THEN
        RETURN;
    END IF;

    IF caller.id::text IS DISTINCT FROM room.settings->'pendingHunter'->>'hunterId'
       AND NOT (caller.is_host AND p_target_id IS NULL) THEN
        RAISE EXCEPTION 'Only the Hunter can take this shot.';
    END IF;

    PERFORM private.apply_hunter_shot(room, p_target_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Ends a phase whose time is up, without waiting for anyone. Any member may call
-- it, so a game goes on when the host is away; before the deadline it does nothing.
CREATE OR REPLACE FUNCTION public.expire_phase(p_room_id uuid)
RETURNS void AS $$
DECLARE
    room public.rooms;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.players WHERE room_id = p_room_id AND session_id = auth.uid()::text
    ) THEN
        RAISE EXCEPTION 'You are not in this room.';
    END IF;

    -- Every phone calls this at the same moment. The first one ends the phase, which
    -- moves the deadline, and this lock changes nothing, so the others send no event.
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id FOR UPDATE;
    IF room.phase_end_time IS NULL OR room.phase_end_time > clock_timestamp() THEN
        RETURN;
    END IF;

    PERFORM private.replace_silent_ai(p_room_id);
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    -- Replacing a silent AI may have advanced the phase and started a new deadline
    IF room.phase_end_time IS NULL OR room.phase_end_time > clock_timestamp() THEN
        RETURN;
    END IF;

    CASE room.status
        WHEN 'night' THEN PERFORM private.apply_night(room);
        WHEN 'day' THEN
            IF room.settings ? 'speakers' THEN
                PERFORM private.next_speaker(room);
            ELSE
                PERFORM private.open_voting(room);
            END IF;
        WHEN 'voting' THEN PERFORM private.apply_votes(room);
        WHEN 'hunter_shot' THEN PERFORM private.apply_hunter_shot(room, NULL);
        ELSE NULL;
    END CASE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Stops the countdown, or continues it with the time that was left.
CREATE OR REPLACE FUNCTION public.set_timer_paused(p_room_id uuid, p_paused boolean)
RETURNS void AS $$
DECLARE
    room public.rooms := private.lock_room_as_host(p_room_id);
BEGIN
    IF p_paused AND room.phase_end_time IS NOT NULL THEN
        UPDATE public.rooms
        SET is_timer_paused = true, phase_end_time = NULL,
            timer_remaining_ms = GREATEST(0, extract(epoch FROM room.phase_end_time - clock_timestamp()) * 1000)::int
        WHERE id = p_room_id;
    ELSIF NOT p_paused AND room.is_timer_paused THEN
        UPDATE public.rooms
        SET is_timer_paused = false, timer_remaining_ms = 0,
            phase_end_time = clock_timestamp() + make_interval(secs => room.timer_remaining_ms / 1000.0)
        WHERE id = p_room_id;
    END IF;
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
        witch_used_save = false, witch_used_kill = false, lover_id = NULL, turned_from = NULL, in_jail = false
    WHERE room_id = p_room_id;

    DELETE FROM public.night_actions WHERE room_id = p_room_id;
    DELETE FROM public.votes WHERE room_id = p_room_id;
    DELETE FROM public.game_logs WHERE room_id = p_room_id;

    UPDATE public.rooms SET status = 'lobby', round = 1, winner = NULL, updated_at = now()
    WHERE id = p_room_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Sends a chat message. The dead always write to the ghost channel, and only
-- players who can hunt tonight may write to the pack.
CREATE OR REPLACE FUNCTION public.send_chat_message(p_room_id uuid, p_message text, p_target_role text DEFAULT NULL)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    room public.rooms;
    clean_message text := left(trim(p_message), 280);
    channel text;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    IF COALESCE(clean_message, '') = '' THEN
        RETURN;
    END IF;

    IF NOT caller.is_alive THEN
        channel := 'Ghost';
    ELSIF p_target_role IS NOT NULL THEN
        IF p_target_role <> 'Werewolf' OR room.status <> 'night' OR caller.in_jail
           OR NOT COALESCE(private.can_hunt(caller), false) THEN
            RAISE EXCEPTION 'You cannot write to this channel.';
        END IF;
        channel := 'Werewolf';
    END IF;
    PERFORM private.limit_rate('chat', 10, INTERVAL '10 seconds');

    INSERT INTO public.game_logs (room_id, round, message, type, sender_id, sender_name, sender_avatar, target_role)
    VALUES (p_room_id, room.round, clean_message, 'chat', caller.id, caller.name, left(caller.avatar, 10), channel);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Says one of a few sentences about another player, which everyone reads in their own
-- language and the bots understand. Lies are part of the game, so anyone can claim to be the Seer.
CREATE OR REPLACE FUNCTION public.say_phrase(p_room_id uuid, p_phrase text, p_player_id uuid)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    room public.rooms;
    target public.players;
    line jsonb;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    IF NOT caller.is_alive OR room.status NOT IN ('dawn', 'day', 'voting') THEN
        RAISE EXCEPTION 'You cannot write to this channel.';
    END IF;
    SELECT * INTO target FROM public.players
    WHERE id = p_player_id AND room_id = p_room_id AND is_alive AND id <> caller.id;
    line := CASE p_phrase
        WHEN 'suspects' THEN jsonb_build_object('key', 'suspects')
        WHEN 'trusts' THEN jsonb_build_object('key', 'trusts')
        WHEN 'botClaimsSeer' THEN jsonb_build_object('key', 'botClaimsSeer')
        WHEN 'seerClears' THEN jsonb_build_object('key', 'seerClears')
        WHEN 'asks' THEN jsonb_build_object('key', 'asks')
    END;
    IF target.id IS NULL OR line IS NULL THEN
        RAISE EXCEPTION 'You cannot choose this player.';
    END IF;
    PERFORM private.limit_rate('chat', 10, INTERVAL '10 seconds');

    INSERT INTO public.game_logs (room_id, round, message, type, sender_id, sender_name, sender_avatar, event, created_at)
    VALUES (p_room_id, room.round, format(CASE p_phrase
        WHEN 'suspects' THEN 'I suspect %s.'
        WHEN 'trusts' THEN 'I trust %s.'
        WHEN 'botClaimsSeer' THEN 'I am the Seer. %s is on the side of the wolves!'
        WHEN 'seerClears' THEN 'I am the Seer. %s is not on the side of the wolves.'
        ELSE '%s, what do you know?'
    END, target.name), 'chat', caller.id, caller.name, left(caller.avatar, 10),
        line || jsonb_build_object('player', target.name, 'accused', target.id), clock_timestamp());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- ------------------------------------------------------------------------------
-- Reading the game
-- ------------------------------------------------------------------------------

-- Everything the caller may know about their room, and nothing else. This is the
-- only way for a client to read players, actions, votes and logs, so any new
-- secret has to be filtered here.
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

-- A random code of up to 8 letters and digits, to read out or type in.
CREATE OR REPLACE FUNCTION private.short_code(p_length int)
RETURNS text AS $$
DECLARE
    -- Without 0, 1, I and O, which are easy to mix up
    letters constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    random_bytes constant bytea := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    -- Bytes 6 and 8 of such a UUID are not entirely random
    places constant int[] := ARRAY[0, 1, 2, 3, 4, 5, 9, 10];
    new_code text := '';
BEGIN
    FOR n IN 1..p_length LOOP
        new_code := new_code || substr(letters, get_byte(random_bytes, places[n]) % 32 + 1, 1);
    END LOOP;
    RETURN new_code;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

-- Keeps a copy of the caller's record for 15 minutes and returns the code for it. A new
-- code replaces the last one.
CREATE OR REPLACE FUNCTION public.offer_record(p_record jsonb)
RETURNS text AS $$
DECLARE
    new_code text := private.short_code(8);
BEGIN
    PERFORM private.limit_rate('offer_record', 10, INTERVAL '10 minutes');
    IF jsonb_typeof(p_record) IS DISTINCT FROM 'object' OR octet_length(p_record::text) > 8000 THEN
        RAISE EXCEPTION 'This record cannot be copied.';
    END IF;

    DELETE FROM private.record_codes WHERE created_at < clock_timestamp() - INTERVAL '15 minutes';
    INSERT INTO private.record_codes (user_id, code, record) VALUES (auth.uid(), new_code, p_record)
    ON CONFLICT (user_id) DO UPDATE SET code = EXCLUDED.code, record = EXCLUDED.record, created_at = clock_timestamp();
    RETURN new_code;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- The record under a code, or NULL. A wrong code raises nothing, so that it counts for the limit.
CREATE OR REPLACE FUNCTION public.take_record(p_code text)
RETURNS jsonb AS $$
BEGIN
    PERFORM private.limit_rate('take_record', 10, INTERVAL '10 minutes');
    RETURN (
        SELECT record FROM private.record_codes
        WHERE code = p_code AND created_at > clock_timestamp() - INTERVAL '15 minutes'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Lets this browser wait as a TV, and returns the code that the host enters on a phone. A new
-- code replaces the last one.
CREATE OR REPLACE FUNCTION public.offer_tv()
RETURNS text AS $$
DECLARE
    new_code text := private.short_code(6);
BEGIN
    PERFORM private.limit_rate('offer_tv', 10, INTERVAL '10 minutes');
    DELETE FROM private.tv_codes WHERE created_at < clock_timestamp() - INTERVAL '15 minutes';
    INSERT INTO private.tv_codes (user_id, code) VALUES (auth.uid(), new_code)
    ON CONFLICT (user_id) DO UPDATE SET code = EXCLUDED.code, room_id = NULL, created_at = clock_timestamp();
    RETURN new_code;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Puts the host's room on the TV with this code. False if no TV waits under it: a wrong code
-- raises nothing, so that it counts for the limit.
CREATE OR REPLACE FUNCTION public.pair_tv(p_room_id uuid, p_code text)
RETURNS boolean AS $$
DECLARE
    tv_id uuid;
BEGIN
    PERFORM private.lock_room_as_host(p_room_id);
    PERFORM private.limit_rate('pair_tv', 10, INTERVAL '10 minutes');

    UPDATE private.tv_codes SET room_id = p_room_id
    WHERE code = p_code AND created_at > clock_timestamp() - INTERVAL '15 minutes'
      -- A player's own page would show their role to everyone
      AND NOT EXISTS (SELECT 1 FROM public.players WHERE room_id = p_room_id AND session_id = user_id::text)
    RETURNING user_id INTO tv_id;
    IF tv_id IS NULL THEN
        RETURN false;
    END IF;

    -- A spectator gets in without the password. The host may have removed this TV before.
    DELETE FROM private.room_blocks WHERE room_id = p_room_id AND session_id = tv_id::text;
    INSERT INTO private.spectators (room_id, session_id, name) VALUES (p_room_id, tv_id::text, 'TV')
    ON CONFLICT (room_id, session_id) DO UPDATE SET seen_at = clock_timestamp();
    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- The code of the room that a host put on this TV, or NULL while it waits.
CREATE OR REPLACE FUNCTION public.get_tv_room()
RETURNS text AS $$
    SELECT r.code FROM private.tv_codes c JOIN public.rooms r ON r.id = c.room_id
    WHERE c.user_id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp;

-- Counts a mistake in the app. Anyone can call this, so what it stores is limited.
CREATE OR REPLACE FUNCTION public.report_error(
    p_message text, p_place text, p_version text, p_phase text, p_browser text
)
RETURNS void AS $$
BEGIN
    PERFORM private.limit_rate('error_report', 10, INTERVAL '1 hour');

    UPDATE private.error_reports SET times = times + 1, last_seen = clock_timestamp()
    WHERE message = left(p_message, 300) AND place = left(p_place, 200) AND version = left(p_version, 40)
      AND phase = left(p_phase, 20) AND browser = left(p_browser, 40);
    IF FOUND OR (SELECT count(*) FROM private.error_reports) >= 1000 THEN
        RETURN;
    END IF;

    INSERT INTO private.error_reports AS r (message, place, version, phase, browser)
    VALUES (left(p_message, 300), left(p_place, 200), left(p_version, 40), left(p_phase, 20), left(p_browser, 40))
    ON CONFLICT (message, place, version, phase, browser) DO UPDATE
    SET times = r.times + 1, last_seen = clock_timestamp();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Only signed-in players may call the functions above
DO $$
DECLARE
    signature text;
BEGIN
    FOREACH signature IN ARRAY ARRAY[
        'set_ready(uuid, boolean)',
        'update_deck(uuid, jsonb)',
        'update_settings(uuid, jsonb)',
        'set_room_password(uuid, text)',
        'kick_player(uuid, uuid)',
        'unblock_player(uuid, uuid)',
        'add_bots(uuid, int)',
        'leave_room(uuid)',
        'heartbeat(uuid)',
        'claim_host(uuid)',
        'start_game(uuid)',
        'advance_phase(uuid, text, int)',
        'submit_night_action(uuid, text, uuid, int)',
        'link_lovers(uuid, uuid, uuid)',
        'resolve_night(uuid, int)',
        'reveal_mayor(uuid)',
        'jail_player(uuid, uuid)',
        'guess_as_ghost(uuid, text, uuid)',
        'submit_vote(uuid, uuid, boolean, int)',
        'resolve_voting(uuid, int)',
        'say_last_word(uuid, text)',
        'end_turn(uuid, uuid)',
        'offer_record(jsonb)',
        'take_record(text)',
        'offer_tv()',
        'pair_tv(uuid, text)',
        'get_tv_room()',
        'resolve_hunter_shot(uuid, uuid, int)',
        'expire_phase(uuid)',
        'set_timer_paused(uuid, boolean)',
        'reset_to_lobby(uuid)',
        'send_chat_message(uuid, text, text)',
        'say_phrase(uuid, text, uuid)',
        'get_player_view(uuid)',
        'get_finished_games(uuid)',
        'report_error(text, text, text, text, text)'
    ] LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', signature);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', signature);
    END LOOP;
END $$;

-- Make the API pick up the new functions without a restart

-- ==============================================================================
-- 9. Nightly Upkeep
-- ==============================================================================
-- Players sign in without an account, so everyone who ever opened the app stays in auth.users.
-- Someone who comes back after this gets a new user; their record is kept in their browser.
CREATE OR REPLACE FUNCTION private.forget_old_users()
RETURNS integer AS $$
DECLARE
    v_deleted integer;
BEGIN
    DELETE FROM auth.users u
    WHERE u.is_anonymous
      AND u.created_at < now() - INTERVAL '90 days'
      AND NOT EXISTS (
          SELECT 1 FROM auth.sessions s
          WHERE s.user_id = u.id
            AND greatest(s.created_at, s.updated_at, s.refreshed_at) > now() - INTERVAL '90 days')
      AND NOT EXISTS (SELECT 1 FROM public.players p WHERE p.session_id = u.id::text);
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    RETURN v_deleted;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp;
REVOKE EXECUTE ON FUNCTION private.forget_old_users() FROM PUBLIC, anon, authenticated;

-- Every night at 02:00 UTC. A Postgres without pg_cron still cleans up when someone opens a room.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
        CREATE EXTENSION IF NOT EXISTS pg_cron;
        -- Replaces the job of this name if there is one
        PERFORM cron.schedule(
            'daily-game-logs-cleanup',
            '0 2 * * *',
            'SELECT public.cleanup_daily_game_logs(); SELECT private.forget_old_users();'
        );
    END IF;
END $$;

-- The version of this schema: the last file in supabase/migrations/. Raise it with every migration.
CREATE OR REPLACE FUNCTION public.schema_version()
RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path = '' AS
$$ SELECT 20261228170000 $$;

GRANT EXECUTE ON FUNCTION public.schema_version() TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
