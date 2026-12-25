import { describe, expect, it } from 'vitest';
import { isWinner } from '@/utils/isWinner';
import { addGame, BADGES, hasBadge, PlayerStats, readStats } from '@/utils/playerStats';
import { Player, RoleId, WinnerTeam } from '@/types/game';

const empty: PlayerStats = {
  gameIds: [], played: 0, won: 0, survived: 0, streak: 0, bestStreak: 0, moments: 0, roles: {}, newBadges: []
};
const player = (role: RoleId | null, extra: Partial<Player> = {}) => ({ id: 'me', role, is_alive: true, ...extra }) as Player;
const play = (stats: PlayerStats, id: string, role: RoleId, winner: WinnerTeam, extra: Partial<Player> = {}) =>
  addGame(stats, { id, me: player(role, extra), winner, hadBestMoment: false });

describe('player statistics', () => {
  it('knows who won', () => {
    expect(isWinner(player('Seer'), 'good')).toBe(true);
    expect(isWinner(player('Seer', { is_alive: false }), 'good')).toBe(true);
    expect(isWinner(player('BlindMinion'), 'evil')).toBe(true);
    expect(isWinner(player('BlindMinion'), 'good')).toBe(false);
    expect(isWinner(player('Jester', { death_reason: 'lynched' }), 'jester')).toBe(true);
    expect(isWinner(player('SerialKiller'), 'serial_killer')).toBe(true);
    expect(isWinner(player('SerialKiller'), 'good')).toBe(false);
    expect(isWinner(player('Survivor'), 'serial_killer')).toBe(false);
    expect(isWinner(player('WhiteWolf'), 'white_wolf')).toBe(true);
    expect(isWinner(player('WhiteWolf'), 'evil')).toBe(false);
    // The other Jester of the deck, and one who was only killed at night
    expect(isWinner(player('Jester'), 'jester')).toBe(false);
    expect(isWinner(player('Jester', { death_reason: 'night_kill' }), 'good')).toBe(false);
    expect(isWinner(player('Seer'), 'draw')).toBe(false);
  });

  it('lets a living Survivor win with either side, but not with the Jester', () => {
    expect(isWinner(player('Survivor'), 'good')).toBe(true);
    expect(isWinner(player('Survivor'), 'evil')).toBe(true);
    expect(isWinner(player('Survivor', { is_alive: false }), 'good')).toBe(false);
    expect(isWinner(player('Survivor'), 'jester')).toBe(false);
    expect(play(empty, 'a', 'Survivor', 'good').newBadges).toEqual(['firstGame', 'firstWin']);
  });

  it('counts each game once', () => {
    const once = play(empty, 'a', 'Seer', 'good');
    expect(once).toMatchObject({ played: 1, won: 1, survived: 1, streak: 1, roles: { Seer: { played: 1, won: 1 } } });
    expect(play(once, 'a', 'Seer', 'good')).toBe(once);
  });

  it('ends a streak with a loss and keeps the best one', () => {
    let stats = empty;
    for (const id of ['a', 'b', 'c']) stats = play(stats, id, 'Villager', 'good');
    expect(stats.newBadges).toEqual(['streak']);
    stats = play(stats, 'd', 'Villager', 'evil', { is_alive: false });
    expect(stats).toMatchObject({ streak: 0, bestStreak: 3, won: 3, played: 4, survived: 3, newBadges: [] });
  });

  it('gives badges for the first game, the first win and the Jester', () => {
    const stats = play(empty, 'a', 'Jester', 'jester', { is_alive: false, death_reason: 'lynched' });
    expect(stats.newBadges).toEqual(['firstGame', 'firstWin', 'jester']);
    expect(BADGES.filter(b => hasBadge(stats, b)).map(b => b.id)).toEqual(['firstGame', 'firstWin', 'jester']);
  });

  it('reads a record from another device, without what it cannot count', () => {
    const real = play(play(empty, 'a', 'Seer', 'good'), 'b', 'Werewolf', 'good');
    expect(readStats(JSON.parse(JSON.stringify(real)))).toEqual(real);
    expect(readStats({ played: '9', won: -1, streak: 0.5, gameIds: [1, 'a'], roles: { Seer: { played: 2 }, Dragon: { played: 1 }, Witch: null } }))
      .toEqual({ ...empty, gameIds: ['a'], roles: { Seer: { played: 2, won: 0 }, Witch: { played: 0, won: 0 } } });
    expect(readStats(null)).toBeNull();
  });
});
