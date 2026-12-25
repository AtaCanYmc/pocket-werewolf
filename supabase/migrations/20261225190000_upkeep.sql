-- Cleans up every night, and forgets anonymous users who have not been seen for 90 days.
-- The nightly job was never set up before: removing a job that did not exist failed silently.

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
