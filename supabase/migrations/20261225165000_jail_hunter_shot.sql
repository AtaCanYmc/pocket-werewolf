-- A Hunter who dies at night cannot shoot a prisoner of the Jailer.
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
