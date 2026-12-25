-- Two players can have the same name, so the events of a shot and of a broken heart also say who died.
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
        role_suffix := private.kill_player(target.id, 'hunter_shot');
        PERFORM private.add_log(p_room.id, p_room.round,
            format('🏹 Hunter''s final shot! %s%s was taken down!', target.name, role_suffix), log_type,
            jsonb_build_object('key', 'hunterShot', 'playerId', target.id,
                'player', target.name, 'role', (SELECT role FROM public.players WHERE id = target.id AND is_revealed)));
    END IF;

    -- A lover of the target dies too, and may be another Hunter
    PERFORM private.after_deaths(p_room.id, private.break_hearts(p_room.id, ARRAY[target.id], return_to), return_to);
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;
