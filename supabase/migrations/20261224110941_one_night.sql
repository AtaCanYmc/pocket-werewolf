-- One Night mode (settings.mode = 'one_night'): one night, one vote, then the game ends.

-- Ends the game if a side has won; otherwise moves on to 'dawn' or the next 'night'.
-- A one-night game never gets to a second night: the village wins if an evil player
-- has died, other than by the pack's own hand, and the evil team wins if not.
CREATE OR REPLACE FUNCTION private.continue_game(p_room_id uuid, p_next text)
RETURNS void AS $$
DECLARE
    alive int;
    evil int;
    evil_caught boolean;
    one_night boolean;
    won_by text;
    current_round int;
BEGIN
    SELECT count(*) FILTER (WHERE is_alive), count(*) FILTER (WHERE is_alive AND team = 'evil'),
        COALESCE(bool_or(NOT is_alive AND team = 'evil' AND death_reason <> 'night_kill'), false)
    INTO alive, evil, evil_caught
    FROM public.players
    WHERE room_id = p_room_id;

    SELECT COALESCE(settings->>'mode' = 'one_night', false) INTO one_night
    FROM public.rooms WHERE id = p_room_id;

    won_by := CASE
        WHEN alive = 0 THEN 'draw'
        WHEN evil = 0 THEN 'good'
        WHEN one_night AND evil_caught THEN 'good'
        WHEN one_night AND p_next = 'dawn' AND evil < alive THEN NULL -- The vote decides
        WHEN one_night OR evil >= alive - evil THEN 'evil'
    END;

    UPDATE public.rooms
    SET status = CASE WHEN won_by IS NOT NULL THEN 'ended' WHEN p_next = 'dawn' THEN 'dawn' ELSE status END,
        winner = won_by,
        settings = settings - 'pendingHunter',
        updated_at = now()
    WHERE id = p_room_id
    RETURNING round INTO current_round;

    IF won_by IS NULL AND p_next = 'night' THEN
        PERFORM private.start_night(p_room_id, current_round + 1);
    END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;

NOTIFY pgrst, 'reload schema';
