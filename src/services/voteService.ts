import { callRpc } from '@/lib/supabase';

/**
 * Submits a vote (targetId: string for player, null for Blank/Skip vote, or isRetract to remove vote).
 */
export const submitVote = (
  roomId: string,
  targetId: string | null,
  isRetract: boolean = false
): Promise<void> =>
  callRpc('submit_vote', { p_room_id: roomId, p_target_id: targetId, p_retract: isRetract });

/**
 * Counts the votes, applies the execution and moves on.
 */
export const resolveVotingPhase = (roomId: string): Promise<void> =>
  callRpc('resolve_voting', { p_room_id: roomId });
