-- Fixes silent AI takeover edge cases:
-- 1. Exclude other silent AI seats from host succession in replace_silent_ai().
-- 2. Acquire room lock before player_heartbeats write in heartbeat() to avoid deadlocks with claim_host().
-- 3. Recheck phase_end_time in expire_phase() after replace_silent_ai().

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

CREATE OR REPLACE FUNCTION public.schema_version()
RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path = '' AS
$$ SELECT 20261228130000 $$;

NOTIFY pgrst, 'reload schema';
