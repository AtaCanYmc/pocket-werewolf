import { callRpc } from '@/lib/supabase';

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
