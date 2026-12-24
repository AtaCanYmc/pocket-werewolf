-- A bot that takes over from a Witch keeps the potion she already used that night.

-- A bot Witch acts when the night ends, once the pack's choice is final. She
-- always saves herself, others half of the time, and rarely uses the poison.
CREATE OR REPLACE FUNCTION private.play_bot_witches(p_room public.rooms)
RETURNS void AS $$
DECLARE
    bot public.players;
    victim constant uuid := private.pack_target(p_room.id, p_room.round);
BEGIN
    FOR bot IN
        SELECT * FROM public.players p
        WHERE p.room_id = p_room.id AND p.is_bot AND p.is_alive AND p.role = 'Witch'
          -- A person may have used a potion tonight before the bot took the seat
          AND NOT EXISTS (
              SELECT 1 FROM public.night_actions a WHERE a.actor_id = p.id AND a.round = p_room.round
          )
    LOOP
        IF victim IS NOT NULL AND NOT bot.witch_used_save AND (victim = bot.id OR random() < 0.5) THEN
            PERFORM private.take_night_action(bot, 'witch_heal', victim);
        ELSIF p_room.round > 1 AND NOT bot.witch_used_kill AND random() < 0.25 THEN
            PERFORM private.take_night_action(bot, 'witch_kill', private.bot_target(bot));
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql SET search_path = public, pg_temp;
