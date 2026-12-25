-- Quick phrases in the chat, which everyone reads in their own language and the bots understand.

-- How much a bot doubts a player for what was said in the chat, below zero for trust.
-- Hard bots listen to everyone. Normal bots listen to people, who say it with a quick
-- phrase, but not to each other. By day the bot weighs whom others accuse and defend;
-- at night it looks for the Seer, whom the pack hunts and the Doctor protects.
CREATE OR REPLACE FUNCTION private.claims_about(p_bot public.players, p_player public.players)
RETURNS numeric AS $$
    SELECT COALESCE(sum(CASE
        WHEN r.status = 'night' THEN CASE WHEN said.speaker_id = p_player.id AND said.is_claim THEN 1.5 ELSE 0 END
        WHEN said.speaker_id IN (p_player.id, p_bot.id) THEN 0
        WHEN NOT said.is_claim THEN CASE WHEN said.is_revealed THEN 0 ELSE 0.3 END
        WHEN NOT said.is_revealed THEN 0.8
        WHEN said.role = 'Seer' THEN 3
        ELSE -1
    END * CASE WHEN r.status <> 'night' AND said.key IN ('seerClears', 'trusts') THEN -1 ELSE 1 END), 0)
    FROM public.rooms r
    -- Only the last word of each speaker about each player, so that repeating it changes nothing
    CROSS JOIN LATERAL (
        SELECT DISTINCT ON (speaker.id, l.event->>'accused')
            speaker.id AS speaker_id, speaker.role, speaker.is_revealed, l.event->>'accused' AS about,
            l.event->>'key' AS key, l.event->>'key' IN ('botClaimsSeer', 'seerClears') AS is_claim
        FROM public.game_logs l JOIN public.players speaker ON speaker.id = l.sender_id
        WHERE l.room_id = r.id AND l.event->>'key' IN ('botClaimsSeer', 'seerClears', 'suspects', 'trusts')
          AND (r.settings->>'botLevel' = 'hard'
               OR (COALESCE(r.settings->>'botLevel', 'normal') = 'normal' AND NOT speaker.is_bot))
        ORDER BY speaker.id, l.event->>'accused', l.created_at DESC
    ) said
    WHERE r.id = p_bot.room_id AND p_player.id::text IN (said.about, said.speaker_id::text);
$$ LANGUAGE sql STABLE SET search_path = public, pg_temp;

-- Says one of a few sentences about another player, which everyone reads in their own
-- language and the bots understand. Lies are part of the game, so anyone can claim to be the Seer.
CREATE OR REPLACE FUNCTION public.say_phrase(p_room_id uuid, p_phrase text, p_player_id uuid)
RETURNS void AS $$
DECLARE
    caller public.players := private.lock_room_as_member(p_room_id);
    room public.rooms;
    target public.players;
    line jsonb;
BEGIN
    SELECT * INTO room FROM public.rooms WHERE id = p_room_id;
    IF NOT caller.is_alive OR room.status NOT IN ('dawn', 'day', 'voting') THEN
        RAISE EXCEPTION 'You cannot write to this channel.';
    END IF;
    SELECT * INTO target FROM public.players
    WHERE id = p_player_id AND room_id = p_room_id AND is_alive AND id <> caller.id;
    line := CASE p_phrase
        WHEN 'suspects' THEN jsonb_build_object('key', 'suspects')
        WHEN 'trusts' THEN jsonb_build_object('key', 'trusts')
        WHEN 'botClaimsSeer' THEN jsonb_build_object('key', 'botClaimsSeer')
        WHEN 'seerClears' THEN jsonb_build_object('key', 'seerClears')
        WHEN 'asks' THEN jsonb_build_object('key', 'asks')
    END;
    IF target.id IS NULL OR line IS NULL THEN
        RAISE EXCEPTION 'You cannot choose this player.';
    END IF;
    PERFORM private.limit_rate('chat', 10, INTERVAL '10 seconds');

    INSERT INTO public.game_logs (room_id, round, message, type, sender_id, sender_name, sender_avatar, event, created_at)
    VALUES (p_room_id, room.round, format(CASE p_phrase
        WHEN 'suspects' THEN 'I suspect %s.'
        WHEN 'trusts' THEN 'I trust %s.'
        WHEN 'botClaimsSeer' THEN 'I am the Seer. %s is on the side of the wolves!'
        WHEN 'seerClears' THEN 'I am the Seer. %s is not on the side of the wolves.'
        ELSE '%s, what do you know?'
    END, target.name), 'chat', caller.id, caller.name, left(caller.avatar, 10),
        line || jsonb_build_object('player', target.name, 'accused', target.id), clock_timestamp());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;
REVOKE ALL ON FUNCTION public.say_phrase(uuid, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.say_phrase(uuid, text, uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
