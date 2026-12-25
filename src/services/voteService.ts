import { callRpc } from '@/lib/supabase';
import { GhostGuessType } from '@/types/game';

/**
 * Submits a vote (targetId: string for player, null for Blank/Skip vote, or isRetract to remove vote).
 */
export const submitVote = (
  roomId: string,
  targetId: string | null,
  isRetract: boolean = false
): Promise<void> =>
  callRpc('submit_vote', { p_room_id: roomId, p_target_id: targetId, p_retract: isRetract }, { isRepeatable: true });

/** Lets the Mayor come forward, so that their vote counts twice. */
export const revealMayor = (roomId: string): Promise<void> =>
  callRpc('reveal_mayor', { p_room_id: roomId }, { isRepeatable: true });

/** The Jailer chooses by day whom to lock up in the coming night; null lets everyone go free. */
export const guessAsGhost = (roomId: string, guess: GhostGuessType, targetId: string | null): Promise<void> =>
  callRpc('guess_as_ghost', { p_room_id: roomId, p_guess: guess, p_target_id: targetId }, { isRepeatable: true });

export const jailPlayer = (roomId: string, targetId: string | null): Promise<void> =>
  callRpc('jail_player', { p_room_id: roomId, p_target_id: targetId }, { isRepeatable: true });

/** Passes the word on. Changes nothing if this player has already finished. */
export const endTurn = (roomId: string, speakerId: string): Promise<void> =>
  callRpc('end_turn', { p_room_id: roomId, p_speaker_id: speakerId });

/** One sentence from the player whom the village is about to execute. */
export const sayLastWord = (roomId: string, words: string): Promise<void> =>
  callRpc('say_last_word', { p_room_id: roomId, p_words: words });

/**
 * Counts the votes, applies the execution and moves on.
 */
export const resolveVotingPhase = (roomId: string): Promise<void> =>
  callRpc('resolve_voting', { p_room_id: roomId }, { isRepeatable: true });
