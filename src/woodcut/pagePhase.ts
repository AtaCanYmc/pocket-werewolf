import { Room } from '@/types/game';

/** The light of the page. When the village has lost, the last page stays dark. */
export const pagePhase = (room: Room | null) =>
  room?.status === 'ended' && room.winner === 'evil' ? 'night' : room?.status ?? 'menu';
