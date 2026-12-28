-- Rate-limit failed admin password attempts in create_room() (returning {"error": ...} so the
-- count commits) and replace the room settings blacklist with an explicit allowlist in both
-- create_room() and update_settings().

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

CREATE OR REPLACE FUNCTION public.update_settings(p_room_id uuid, p_changes jsonb)
RETURNS void AS $$
BEGIN
    PERFORM private.require_lobby(private.lock_room_as_host(p_room_id));
    UPDATE public.rooms
    SET settings = settings || private.sanitize_room_settings(p_changes), updated_at = now()
    WHERE id = p_room_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.schema_version()
RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path = '' AS
$$ SELECT 20261228150000 $$;

NOTIFY pgrst, 'reload schema';
