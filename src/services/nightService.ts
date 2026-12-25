import { callRpc } from '@/lib/supabase';
import { NightActionType, NightActionResult } from '@/types/game';

/**
 * Submits or updates a night action; a null target is a pass. Resolves to the
 * result the database computed, which for an inspection is what the player learned.
 */
export const submitNightAction = (
  roomId: string,
  actionType: NightActionType,
  targetId: string | null
): Promise<NightActionResult> =>
  callRpc<NightActionResult>('submit_night_action', {
    p_room_id: roomId,
    p_action_type: actionType,
    p_target_id: targetId
  }, { isRepeatable: true });

/** Cupid links two players in the first night; two nulls are a pass. */
export const linkLovers = (roomId: string, firstId: string | null, secondId: string | null): Promise<void> =>
  callRpc('link_lovers', { p_room_id: roomId, p_first_id: firstId, p_second_id: secondId }, { isRepeatable: true });

/**
 * Applies the night's actions and moves on to dawn, the Hunter's shot or the end.
 */
export const resolveNightPhase = (roomId: string): Promise<void> =>
  callRpc('resolve_night', { p_room_id: roomId }, { isRepeatable: true });
