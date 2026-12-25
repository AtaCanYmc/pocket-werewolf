import { callRpc } from '@/lib/supabase';

/** Sentences about another player, by their key under `events` in the translations. */
export const PHRASES = ['suspects', 'trusts', 'botClaimsSeer', 'seerClears', 'asks'] as const;
export type Phrase = typeof PHRASES[number];

/**
 * Sends a chat message. The database fills in the sender and picks the ghost
 * channel for dead players.
 */
export const sendChatMessage = (
  roomId: string,
  message: string,
  targetRole: string | null = null
): Promise<void> =>
  callRpc('send_chat_message', { p_room_id: roomId, p_message: message, p_target_role: targetRole });

/** Says a sentence that everyone reads in their own language and the bots understand. */
export const sayPhrase = (roomId: string, phrase: Phrase, playerId: string): Promise<void> =>
  callRpc('say_phrase', { p_room_id: roomId, p_phrase: phrase, p_player_id: playerId });
