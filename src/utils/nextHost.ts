import type { Player } from '@/types/game';

/**
 * Whether this player is first in line to replace a host whose phone is gone. The
 * database knows that from the heartbeats, so it also works without Realtime.
 */
export function isNextHost(players: Player[], sessionId: string): boolean {
  if (!players.find(p => p.is_host)?.is_away) return false;
  const nextHost = players.find(p => !p.is_host && !p.is_bot && !p.is_away);
  return nextHost?.session_id === sessionId;
}
