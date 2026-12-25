import { describe, expect, it } from 'vitest';
import { GameLog, NightAction, Player, Vote } from '@/types/game';
import { tellStory } from '@/utils/matchStory';

const player = (id: string, death: Partial<Player> = {}) =>
  ({ id, name: `P-${id}`, is_alive: !death.death_reason, ...death }) as Player;
const log = (id: string, round: number, type: GameLog['type'], key: string, name?: string) =>
  ({ id, round, type, message: '', event: { key, player: name, playerId: name?.slice(2) } }) as GameLog;
const t = (key: string) => key;

const game = {
  players: [
    player('a', { death_reason: 'night_kill', death_round: 1 }),
    // The Hunter dies by the vote and shoots; the lover of the first victim dies at dawn
    player('b', { death_reason: 'lynched', death_round: 1 }),
    player('c', { death_reason: 'hunter_shot', death_round: 1 }),
    player('d', { death_reason: 'heartbreak', death_round: 1 }),
    player('e')
  ],
  nightActions: [
    { round: 1, actor_id: 'e', action_type: 'werewolf_kill', target_id: 'a' },
    { round: 2, actor_id: 'e', action_type: 'werewolf_kill', target_id: null }
  ] as NightAction[],
  votes: [{ round: 1, voter_id: 'e', target_id: 'b' }] as Vote[],
  logs: [
    log('1', 1, 'night_result', 'killedAtNight', 'P-a'),
    log('2', 1, 'night_result', 'heartbreak', 'P-d'),
    log('3', 1, 'lynch', 'executed', 'P-b'),
    log('4', 1, 'lynch', 'hunterShot', 'P-c'),
    log('5', 2, 'info', 'nightSnow'),
    log('6', 2, 'night_result', 'quietNight')
  ]
};

describe('tellStory', () => {
  it('tells of a prisoner in the night they were in jail, and not of one who never got there', () => {
    const jail = (round: number, target_id: string, result?: object) => ({ round, actor_id: 'e', action_type: 'jail', target_id, result }) as NightAction;
    const steps = tellStory({ ...game, nightActions: [jail(1, 'b', { jailed: true }), jail(2, 'a')] }, t);
    expect(steps.filter(step => step.lines.some(line => line.sign === 'jail')).map(step => [step.round, step.part])).toEqual([[2, 'night']]);
    expect(Math.max(...steps.map(step => step.round))).toBe(2);
  });

  it('puts each death in the step it happened in, and leaves out empty steps', () => {
    expect(tellStory(game, t).map(({ round, part, dead }) => [round, part, dead])).toEqual([
      [1, 'night', []], [1, 'dawn', ['a', 'd']], [1, 'vote', []], [1, 'verdict', ['b', 'c']],
      [2, 'night', []], [2, 'dawn', []]
    ]);
  });

  it('tells namesakes apart who died at dawn and after the vote', () => {
    const players = ['a', 'b'].map(id => ({ ...player(id, { death_reason: 'heartbreak', death_round: 1 }), name: 'Ada' }));
    const died = (id: string, type: GameLog['type']) => ({ ...log(id, 1, type, 'heartbreak', `P-${id}`) });
    const steps = tellStory({ players, nightActions: [], votes: [], logs: [died('a', 'night_result'), died('b', 'lynch')] }, t);
    expect(steps.map(step => step.dead)).toEqual([['a'], ['b']]);
  });

  it('marks deeds with a sign and a target, but not what was announced', () => {
    const [night, dawn] = tellStory(game, t);
    expect(night.lines).toEqual([{ key: 'werewolf_kill:a', sign: 'werewolf_kill', targetId: 'a', text: 'summary.werewolf_kill' }]);
    expect(dawn.lines.every(line => line.sign === undefined)).toBe(true);
  });
});
