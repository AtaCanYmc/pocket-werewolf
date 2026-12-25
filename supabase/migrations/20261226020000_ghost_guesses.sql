-- The dead guess whom the wolves will take tonight ('ghost_victim'), and name a suspect by day
-- ('ghost_suspect'); null takes the guess back. The caller says which, so that a call that arrives
-- late cannot turn into the other. get_player_view() shows a guess to nobody else until the end.
CREATE OR REPLACE FUNCTION public.guess_as_ghost(p_room_id uuid, p_guess text, p_target_id uuid)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    room public.rooms;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    IF caller.is_alive OR NOT COALESCE(CASE p_guess
        WHEN 'ghost_victim' THEN room.status = 'night'
        WHEN 'ghost_suspect' THEN room.status IN ('day', 'voting')
    END, false) THEN
        RAISE EXCEPTION 'Only the dead can guess, and only before the answer is known.';
    END IF;
    IF p_target_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.players WHERE id = p_target_id AND room_id = p_room_id AND is_alive
    ) THEN
        RAISE EXCEPTION 'You cannot choose this player.';
    END IF;

    DELETE FROM public.night_actions WHERE actor_id = caller.id AND round = room.round AND action_type = p_guess;
    IF p_target_id IS NOT NULL THEN
        INSERT INTO public.night_actions (room_id, round, actor_id, action_type, target_id)
        VALUES (p_room_id, room.round, caller.id, p_guess, p_target_id);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.guess_as_ghost(uuid, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guess_as_ghost(uuid, text, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.schema_version()
RETURNS bigint LANGUAGE sql IMMUTABLE SET search_path = '' AS
$$ SELECT 20261226020000 $$;

GRANT EXECUTE ON FUNCTION public.schema_version() TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
