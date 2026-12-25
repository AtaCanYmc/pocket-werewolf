-- Puts a room on a TV with a short code that the host enters on a phone.

-- TVs that wait for a host to give them a room, each under a short code for 15 minutes.
CREATE TABLE IF NOT EXISTS private.tv_codes (
    user_id UUID PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    -- Null until a host has entered the code
    room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE,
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
    DELETE FROM private.tv_codes WHERE created_at < now() - INTERVAL '15 minutes';

    -- Also trigger stale rooms purge
    PERFORM public.cleanup_stale_rooms();
    
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp;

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

REVOKE ALL ON FUNCTION public.offer_tv() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.offer_tv() TO authenticated;
REVOKE ALL ON FUNCTION public.pair_tv(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pair_tv(uuid, text) TO authenticated;
REVOKE ALL ON FUNCTION public.get_tv_room() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_tv_room() TO authenticated;

CREATE OR REPLACE FUNCTION public.schema_version()
RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path = '' AS
$$ SELECT 20261226030000 $$;

GRANT EXECUTE ON FUNCTION public.schema_version() TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
