import { beforeEach, describe, expect, it, vi } from 'vitest';

const arriveWith = async (luggage: unknown, search = '') => {
  window.history.replaceState({}, '', `/${search}#from-old-address=${encodeURIComponent(JSON.stringify(luggage))}`);
  vi.resetModules();
  const { unpackArrival } = await import('@/utils/arrival');
  unpackArrival();
};
const stored = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null');

const stats = { gameIds: ['a'], played: 3, won: 2, survived: 1, streak: 1, bestStreak: 2, moments: 0, roles: { Seer: { played: 3, won: 2 } } };
const decks = [{ name: 'Friday', deck: [{ role: 'Werewolf', count: 1 }, { role: 'Villager', count: 3 }] }];

describe('arriving from the old address', () => {
  beforeEach(() => localStorage.clear());

  it('unpacks what the browser had there and cleans the address', async () => {
    await arriveWith({ language: 'de', name: 'Ada', avatar: '🌙', stats, decks }, '?code=ABCD');
    expect(localStorage.getItem('PW_LANGUAGE')).toBe('de');
    expect(localStorage.getItem('PW_PLAYER_NAME')).toBe('Ada');
    expect(localStorage.getItem('PW_PLAYER_AVATAR')).toBe('🌙');
    expect(stored('PW_STATS')).toMatchObject({ played: 3, won: 2, roles: { Seer: { played: 3, won: 2 } } });
    expect(stored('PW_DECKS')).toEqual({ decks });
    expect(window.location.href).toMatch(/\/\?code=ABCD$/);
  });

  it('never replaces what is already here', async () => {
    localStorage.setItem('PW_PLAYER_NAME', 'Bora');
    localStorage.setItem('PW_STATS', JSON.stringify({ ...stats, played: 9 }));
    await arriveWith({ name: 'Ada', stats });
    expect(localStorage.getItem('PW_PLAYER_NAME')).toBe('Bora');
    expect(stored('PW_STATS').played).toBe(9);
  });

  it('takes nothing else from a link that someone made up', async () => {
    await arriveWith({
      PW_SUPABASE_URL: 'https://evil.example', language: 'xx', name: 'x'.repeat(500), avatar: '<b>',
      stats: { played: 'many', roles: { Nobody: { played: 5 } } },
      decks: [
        { name: 'Bad', deck: [{ role: 'Nobody', count: 2 }] },
        { name: 'Dup', deck: [{ role: 'Werewolf', count: 2 }, { role: 'Werewolf', count: 1 }] },
        { name: 'Huge', deck: [{ role: 'Werewolf', count: 25 }, { role: 'Villager', count: 25 }] },
        null
      ]
    });
    expect(Object.keys(localStorage)).toEqual([]);
    window.history.replaceState({}, '', '/#from-old-address=%7Bbroken');
    const { unpackArrival } = await import('@/utils/arrival');
    expect(unpackArrival).not.toThrow();
  });
});
