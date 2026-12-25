-- A phone that lost the answer to a night action can send the same action again.
-- The database then answers as before and changes nothing.
CREATE OR REPLACE FUNCTION private.take_night_action(p_player public.players, p_action_type text, p_target_id uuid)
RETURNS jsonb AS $$
DECLARE
    room public.rooms;
    target public.players;
    outcome jsonb;
    is_inspection constant boolean := p_action_type IN ('seer_inspect', 'sorceress_inspect');
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_player.room_id;
    IF room.status <> 'night' THEN
        RAISE EXCEPTION 'It is not night.';
    END IF;

    IF NOT p_player.is_alive OR NOT COALESCE(CASE p_action_type
        WHEN 'werewolf_kill' THEN private.can_hunt(p_player)
        WHEN 'seer_inspect' THEN p_player.role = 'Seer'
        WHEN 'doctor_heal' THEN p_player.role = 'Doctor'
        WHEN 'bodyguard_guard' THEN p_player.role = 'Bodyguard'
        WHEN 'witch_heal' THEN p_player.role = 'Witch' AND NOT p_player.witch_used_save
        WHEN 'witch_kill' THEN p_player.role = 'Witch' AND NOT p_player.witch_used_kill
        WHEN 'sorceress_inspect' THEN p_player.role = 'Sorceress'
        WHEN 'serial_kill' THEN p_player.role = 'SerialKiller'
        WHEN 'alpha_turn' THEN p_player.role = 'AlphaWolf'
    END, false) THEN
        RAISE EXCEPTION 'You cannot do this tonight.';
    END IF;

    -- The same choice again, because the answer got lost on its way to the phone.
    -- Nothing may change, not even the time: the earlier choice decides ties.
    SELECT result INTO outcome FROM public.night_actions
    WHERE room_id = p_player.room_id AND round = room.round AND actor_id = p_player.id
      AND action_type = p_action_type AND target_id IS NOT DISTINCT FROM p_target_id;
    IF FOUND THEN
        RETURN outcome;
    END IF;

    IF is_inspection AND EXISTS (
        SELECT 1 FROM public.night_actions
        WHERE room_id = p_player.room_id AND round = room.round AND actor_id = p_player.id
    ) THEN
        RAISE EXCEPTION 'You have already used your ability tonight.';
    END IF;

    IF p_target_id IS NULL THEN
        outcome := '{"isPass": true}';
    ELSE
        SELECT * INTO target FROM public.players
        WHERE id = p_target_id AND room_id = p_player.room_id AND is_alive;

        IF target.id IS NULL OR NOT (CASE p_action_type
            WHEN 'doctor_heal' THEN
                target.id <> p_player.id OR COALESCE((room.settings->>'allowSelfProtect')::boolean, true)
            -- The save potion only works on someone the pack is attacking
            WHEN 'witch_heal' THEN EXISTS (
                SELECT 1 FROM public.night_actions
                WHERE room_id = p_player.room_id AND round = room.round
                  AND action_type = 'werewolf_kill' AND target_id = target.id
            )
            WHEN 'alpha_turn' THEN private.can_turn(p_player, target)
            ELSE target.id <> p_player.id
        END) THEN
            RAISE EXCEPTION 'You cannot choose this player.';
        END IF;

        IF is_inspection THEN
            outcome := jsonb_build_object('targetId', target.id, 'targetName', target.name)
                || CASE p_action_type
                    -- The Shadow Wolf looks harmless to a Seer
                    WHEN 'seer_inspect' THEN jsonb_build_object('isEvil', target.team = 'evil' AND target.role <> 'ShadowWolf')
                    ELSE jsonb_build_object('isSeer', target.role = 'Seer')
                END;
        END IF;
    END IF;

    UPDATE public.night_actions
    SET target_id = p_target_id, result = outcome, created_at = now()
    WHERE room_id = p_player.room_id AND round = room.round
      AND actor_id = p_player.id AND action_type = p_action_type;
    IF NOT FOUND THEN
        INSERT INTO public.night_actions (room_id, round, actor_id, action_type, target_id, result)
        VALUES (p_player.room_id, room.round, p_player.id, p_action_type, p_target_id, outcome);
    END IF;

    RETURN outcome;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;
