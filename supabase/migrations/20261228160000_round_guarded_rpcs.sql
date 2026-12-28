-- Adds optional p_expected_round guards to round-sensitive gameplay RPCs so delayed or retried
-- calls from an earlier round cannot modify or resolve a later round.

DROP FUNCTION IF EXISTS public.advance_phase(uuid, text);
DROP FUNCTION IF EXISTS public.submit_night_action(uuid, text, uuid);
DROP FUNCTION IF EXISTS public.resolve_night(uuid);
DROP FUNCTION IF EXISTS public.submit_vote(uuid, uuid, boolean);
DROP FUNCTION IF EXISTS public.resolve_voting(uuid);
DROP FUNCTION IF EXISTS public.resolve_hunter_shot(uuid, uuid);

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

DO $$
DECLARE
    signature text;
BEGIN
    FOREACH signature IN ARRAY ARRAY[
        'advance_phase(uuid, text, int)',
        'submit_night_action(uuid, text, uuid, int)',
        'resolve_night(uuid, int)',
        'submit_vote(uuid, uuid, boolean, int)',
        'resolve_voting(uuid, int)',
        'resolve_hunter_shot(uuid, uuid, int)'
    ] LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', signature);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', signature);
    END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.schema_version()
RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path = '' AS
$$ SELECT 20261228160000 $$;

NOTIFY pgrst, 'reload schema';
