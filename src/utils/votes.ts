import { Player, Room } from '@/types/game';

/** A Mayor who has come forward. */
export const isKnownMayor = (player?: Player): boolean =>
  Boolean(player?.role === 'Mayor' && player.is_revealed);

/** How many votes the vote of this player counts for, like private.vote_weight() in the database. */
export const voteWeight = (voterId: string, players: Player[]): number =>
  isKnownMayor(players.find(p => p.id === voterId)) ? 2 : 1;

/** Who has a vote now: the living, but nobody judges their own trial. */
export const votersOf = (room: Room, players: Player[]): Player[] =>
  players.filter(p => p.is_alive && !(room.settings?.court?.stage === 'verdict' && p.id === room.settings.court.accused));
