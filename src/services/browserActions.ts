import { callRpc, callWithoutUser } from '@/lib/supabase';
import { logger } from '@/utils/logger';
import { playerActions } from './playerActions';

/**
 * Opportunistically purges stale lobbies (> 6 hours), rooms and logs (> 24 hours).
 * Runs in the background without blocking client execution.
 */
function cleanupStaleRooms(): void {
  callWithoutUser('cleanup_daily_game_logs')
    .catch((err: unknown) => logger.debug('Opportunistic stale rooms cleanup notice:', err));
}

export const browserActions = playerActions(callRpc, cleanupStaleRooms);
