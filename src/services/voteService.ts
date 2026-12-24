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

/** Lets the Mayor come forward, so that their vote counts twice. */
export const revealMayor = (roomId: string): Promise<void> =>
  callRpc('reveal_mayor', { p_room_id: roomId });

/**
 * Counts the votes, applies the execution and moves on.
 */
export const resolveVotingPhase = (roomId: string): Promise<void> =>
  callRpc('resolve_voting', { p_room_id: roomId });
