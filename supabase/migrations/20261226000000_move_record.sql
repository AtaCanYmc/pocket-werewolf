-- Takes a player's record to another device with a short code.

-- Records on their way to another device, each under a short code for 15 minutes.
-- Nothing in a record says whose it is.
CREATE TABLE IF NOT EXISTS private.record_codes (
    user_id UUID PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    record JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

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

    -- Also trigger stale rooms purge
    PERFORM public.cleanup_stale_rooms();
    
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp;

-- Keeps a copy of the caller's record for 15 minutes and returns the code for it. A new
-- code replaces the last one.
CREATE OR REPLACE FUNCTION public.offer_record(p_record jsonb)
RETURNS text AS $$
DECLARE
    -- Without 0, 1, I and O, which are easy to mix up
    letters text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    random_bytes bytea := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    new_code text := '';
    place int;
BEGIN
    PERFORM private.limit_rate('offer_record', 10, INTERVAL '10 minutes');
    IF jsonb_typeof(p_record) IS DISTINCT FROM 'object' OR octet_length(p_record::text) > 8000 THEN
        RAISE EXCEPTION 'This record cannot be copied.';
    END IF;

    -- Bytes 6 and 8 of such a UUID are not entirely random
    FOREACH place IN ARRAY ARRAY[0, 1, 2, 3, 4, 5, 9, 10] LOOP
        new_code := new_code || substr(letters, get_byte(random_bytes, place) % 32 + 1, 1);
    END LOOP;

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

REVOKE ALL ON FUNCTION public.offer_record(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.offer_record(jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.take_record(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.take_record(text) TO authenticated;

NOTIFY pgrst, 'reload schema';
