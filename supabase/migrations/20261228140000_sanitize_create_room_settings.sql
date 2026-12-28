-- Strips internal phase-state keys from p_settings in create_room(), matching update_settings() and start_game().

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
    room_settings jsonb := COALESCE(p_settings, '{}'::jsonb) - 'pendingHunter' - 'dayEvent' - 'nightEvent' - 'runoff' - 'condemned' - 'court' - 'speakers';
BEGIN
    IF caller_id IS NULL THEN
        RAISE EXCEPTION 'You must be signed in to create a room.';
    END IF;

    IF NOT public.verify_admin_password(p_admin_password) THEN
        RAISE EXCEPTION 'Incorrect admin password. Room creation is restricted.';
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

CREATE OR REPLACE FUNCTION public.schema_version()
RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path = '' AS
$$ SELECT 20261228140000 $$;

NOTIFY pgrst, 'reload schema';
