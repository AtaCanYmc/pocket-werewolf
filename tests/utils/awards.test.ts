import { describe, expect, it } from 'vitest';
import { NightAction, Player, Vote } from '@/types/game';
import { findAwards } from '@/utils/awards';

const player = (id: string, extra: Partial<Player> = {}) =>
  ({ id, name: id, role: 'Villager', team: 'good', is_alive: true, death_reason: null, death_round: null, ...extra }) as Player;
const vote = (round: number, voter_id: string, target_id: string | null) => ({ round, voter_id, target_id }) as Vote;
const wolf = player('Wolf', { role: 'Werewolf', team: 'evil' });
const minion = player('Minion', { role: 'BlindMinion', team: 'evil' });

describe('findAwards', () => {
  it('gives nothing when nobody stood out', () => {
    expect(findAwards([wolf, player('Ada')], [], [vote(1, 'Ada', 'Wolf')], 'good')).toEqual([]);
  });

  it('rewards the villager who voted against evil most often, but not a tie', () => {
    const votes = [vote(1, 'Ada', 'Wolf'), vote(2, 'Ada', 'Minion'), vote(1, 'Bora', 'Wolf'), vote(1, 'Wolf', 'Minion'), vote(2, 'Wolf', 'Minion')];
    const players = [wolf, minion, player('Ada'), player('Bora')];
    expect(findAwards(players, [], votes, 'good')).toEqual([{ id: 'eye', playerId: 'Ada', count: 2 }]);
    expect(findAwards(players, [], [...votes, vote(2, 'Bora', 'Wolf')], 'good')).toEqual([]);
  });

  it('rewards the one evil winner who never got a vote', () => {
    const votes = [vote(1, 'Ada', 'Minion'), vote(2, 'Ada', null)];
    expect(findAwards([wolf, minion, player('Ada')], [], votes, 'evil')).toEqual([{ id: 'mask', playerId: 'Wolf', count: 2 }]);
    expect(findAwards([wolf, minion, player('Ada')], [], votes, 'good')).toEqual([]);
    expect(findAwards([wolf, player('Ada')], [], votes.slice(0, 1), 'evil')).toEqual([]);
  });

  it('names the villager who was accused most, and the first victim', () => {
    const votes = [vote(1, 'Wolf', 'Ada'), vote(1, 'Bora', 'Ada'), vote(2, 'Wolf', 'Ada')];
    const bora = player('Bora', { is_alive: false, death_reason: 'night_kill', death_round: 1 });
    expect(findAwards([wolf, player('Ada'), bora], [], votes, 'good')).toEqual([
      { id: 'suspect', playerId: 'Ada', count: 3 }, { id: 'first', playerId: 'Bora', count: 1 }
    ]);
  });

  it('rewards the ghost who guessed right most often', () => {
    const guess = (actor_id: string, action_type: string, round: number, target_id: string) => ({ actor_id, action_type, round, target_id }) as NightAction;
    const dead = (id: string, round: number, extra: Partial<Player> = {}) => player(id, { is_alive: false, death_reason: 'lynched', death_round: round, ...extra });
    const cem = dead('Cem', 2, { death_reason: 'night_kill' });
    const turned = player('Deniz', { role: 'Werewolf', team: 'evil', turned_from: 'Villager' });
    const players = [wolf, dead('Minion', 1, { team: 'evil' }), dead('Ada', 1), dead('Bora', 1), cem, turned];
    const ghost = (...guesses: NightAction[]) => findAwards(players, guesses, [], 'evil').filter(a => a.id === 'ghost');
    expect(ghost(guess('Ada', 'ghost_victim', 2, 'Cem'), guess('Ada', 'ghost_suspect', 1, 'Wolf'), guess('Bora', 'ghost_suspect', 1, 'Wolf')))
      .toEqual([{ id: 'ghost', playerId: 'Ada', count: 2 }]);
    // The wrong night, someone who may have turned later, and a wolf who names another wolf
    expect(ghost(guess('Ada', 'ghost_victim', 3, 'Cem'), guess('Bora', 'ghost_suspect', 1, 'Deniz'), guess('Minion', 'ghost_suspect', 1, 'Wolf'))).toEqual([]);
  });

  it('gives a player only their first title', () => {
    const inspect = { action_type: 'seer_inspect', actor_id: 'Ada', target_id: 'Wolf', round: 1, result: { isEvil: true } } as NightAction;
    const votes = [vote(1, 'Ada', 'Wolf'), vote(2, 'Ada', 'Wolf')];
    expect(findAwards([wolf, player('Ada')], [inspect], votes, 'good')).toEqual([{ id: 'moment', playerId: 'Ada', count: 1 }]);
  });
});
