import { GameLog, NightAction, Player, Room, Vote } from '@/types/game';
import { rightGuesses } from '@/utils/ghostGuesses';
import { findHighlight } from '@/utils/highlight';

export type AwardId = 'moment' | 'eye' | 'mask' | 'ghost' | 'suspect' | 'first';

export interface Award {
  id: AwardId;
  playerId: string;
  /** What the award counts, such as votes */
  count: number;
}

/**
 * Titles for a finished game, at most one per player. A tie gives no title, so that
 * nobody feels passed over. Pass no votes when the room votes in secret.
 */
export function findAwards(players: Player[], nightActions: NightAction[], votes: Vote[], winner: Room['winner'], logs: GameLog[] = []): Award[] {
  // Whoever an Alpha Wolf turned may not have been evil yet when the votes were cast
  const teamOf = new Map(players.map(p => [p.id, p.turned_from ? null : p.team]));
  const awards: Award[] = [];
  const give = (id: AwardId, candidates: Player[], score: (player: Player) => number, minimum: number) => {
    const ranked = candidates
      .map(player => ({ player, count: score(player) }))
      .sort((a, b) => b.count - a.count);
    const [best, second] = ranked;
    if (!best || best.count < minimum || best.count === second?.count) return;
    if (awards.some(award => award.playerId === best.player.id)) return;
    awards.push({ id, playerId: best.player.id, count: best.count });
  };
  const votesAgainst = (player: Player) => votes.filter(v => v.target_id === player.id).length;

  const highlight = findHighlight(players, nightActions, logs);
  if (highlight) awards.push({ id: 'moment', playerId: highlight.actorId, count: 1 });

  give('eye', players.filter(p => p.team === 'good'),
    p => votes.filter(v => v.voter_id === p.id && v.target_id && teamOf.get(v.target_id) === 'evil').length, 2);

  // An evil winner whom the village never voted for, although it had the chance
  const votedRounds = new Set(votes.map(v => v.round)).size;
  const unnoticed = players.filter(p => p.team === 'evil' && p.is_alive && votesAgainst(p) === 0);
  if (winner === 'evil' && votedRounds >= 2 && unnoticed.length === 1) {
    awards.push({ id: 'mask', playerId: unnoticed[0].id, count: votedRounds });
  }

  give('ghost', players, p => rightGuesses(p, nightActions, players), 1);

  give('suspect', players.filter(p => p.team === 'good'), votesAgainst, 3);

  const firstNight = players.filter(p => p.death_round === 1 && (p.death_reason === 'night_kill' || p.death_reason === 'serial_kill'));
  if (firstNight.length === 1 && !awards.some(a => a.playerId === firstNight[0].id)) {
    awards.push({ id: 'first', playerId: firstNight[0].id, count: 1 });
  }
  return awards;
}
