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

REVOKE ALL ON FUNCTION public.report_error(text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_error(text, text, text, text, text) TO authenticated;

-- Reports are kept for 30 days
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

    -- Also trigger stale rooms purge
    PERFORM public.cleanup_stale_rooms();
    
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp;

NOTIFY pgrst, 'reload schema';
