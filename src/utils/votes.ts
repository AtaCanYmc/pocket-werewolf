import { Player } from '@/types/game';

/** A Mayor who has come forward. */
export const isKnownMayor = (player?: Player): boolean =>
  Boolean(player?.role === 'Mayor' && player.is_revealed);

/** How many votes the vote of this player counts for, like private.vote_weight() in the database. */
export const voteWeight = (voterId: string, players: Player[]): number =>
  isKnownMayor(players.find(p => p.id === voterId)) ? 2 : 1;
