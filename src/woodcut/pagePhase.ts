import { Room } from '@/types/game';
import { isWolfVictory } from '@/utils/gameEvents';

/** The light of the page. When the village has lost, the last page stays dark. */
export const pagePhase = (room: Room | null) =>
  room?.status === 'ended' && isWolfVictory(room) ? 'night' : room?.status ?? 'menu';
