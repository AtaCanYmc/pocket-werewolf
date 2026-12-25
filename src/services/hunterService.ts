import { callRpc } from '@/lib/supabase';

/**
 * Takes the Hunter's final shot; a null target holds fire. The host may only hold fire.
 */
export const resolveHunterShot = (roomId: string, targetId: string | null): Promise<void> =>
  callRpc('resolve_hunter_shot', { p_room_id: roomId, p_target_id: targetId }, {
    // Holding fire twice could take the shot of a second Hunter as well
    isRepeatable: targetId !== null
  });
