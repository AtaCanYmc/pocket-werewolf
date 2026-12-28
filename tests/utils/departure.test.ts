import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const OLD = 'pocketwerewolf.atacanymc.com.tr';
const NEW = 'https://pocketwerewolf.com.tr/';

/** As after opening the page, because the stores read the browser's storage once. */
async function open(host = OLD, search = '') {
  vi.resetModules();
  const { newAddress } = await import('@/utils/departure');
  return newAddress({ host, search });
}

const stats = { gameIds: ['a'], played: 3, won: 2, survived: 1, streak: 1, bestStreak: 2, moments: 0, roles: { Seer: { played: 3, won: 2 } } };
const decks = [{ name: 'Friday', deck: [{ role: 'Werewolf', count: 1 }, { role: 'Villager', count: 3 }] }];
const room = { id: 'room-1', code: 'ABCD', sessionId: 'me', savedAt: Date.now() };

describe('leaving the old address', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
  });
  afterEach(() => vi.restoreAllMocks());

  it('keeps invitations, decks and the TV in the address', async () => {
    for (const search of ['', '?code=ABCD', '?deck=x&rules=y', '?tv', '?utm_source=instagram', '?internal']) {
      expect(await open(OLD, search)).toBe(NEW + search);
    }
  });

  it('stays at every other address', async () => {
    for (const host of ['pocketwerewolf.com.tr', 'localhost:5174', 'example.com']) expect(await open(host)).toBeNull();
  });

  it('hands over what the new address unpacks', async () => {
    localStorage.setItem('PW_LANGUAGE', 'de');
    localStorage.setItem('PW_PLAYER_NAME', 'Ada');
    localStorage.setItem('PW_PLAYER_AVATAR', '🌙');
    localStorage.setItem('PW_STATS', JSON.stringify(stats));
    localStorage.setItem('PW_DECKS', JSON.stringify({ decks }));
    const target = new URL((await open(OLD, '?code=ABCD'))!);

    localStorage.clear();
    window.history.replaceState({}, '', target.pathname + target.search + target.hash);
    vi.resetModules();
    (await import('@/utils/arrival')).unpackArrival();
    expect(localStorage.getItem('PW_LANGUAGE')).toBe('de');
    expect(localStorage.getItem('PW_PLAYER_NAME')).toBe('Ada');
    expect(localStorage.getItem('PW_PLAYER_AVATAR')).toBe('🌙');
    expect(JSON.parse(localStorage.getItem('PW_STATS')!)).toMatchObject({ played: 3, won: 2, roles: { Seer: { played: 3, won: 2 } } });
    expect(JSON.parse(localStorage.getItem('PW_DECKS')!)).toEqual({ decks });
    expect(window.location.href).toMatch(/\/\?code=ABCD$/);
  });

  // The player in the room is signed in at this address only
  it('stays in a running game, on a shared phone and on a TV that shows a room', async () => {
    localStorage.setItem('PW_ACTIVE_ROOM', JSON.stringify(room));
    expect(await open()).toBeNull();
    localStorage.clear();
    localStorage.setItem('PW_PHONE_SEATS', JSON.stringify({ room, active: 0, guests: [{ slot: 1, name: 'Bora', sessionId: 'b', addedAt: Date.now() }] }));
    expect(await open()).toBeNull();
    localStorage.clear();
    localStorage.setItem('PW_TV', JSON.stringify({ roomId: 'room-1' }));
    expect(await open()).toBeNull();
  });

  it('stays on a server of its own, and without a connection', async () => {
    localStorage.setItem('PW_SUPABASE_URL', 'https://mine.example');
    expect(await open()).toBeNull();
    localStorage.clear();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    expect(await open()).toBeNull();
  });

  it('redirects cleanly even when localStorage throws SecurityError', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError');
    });
    expect(await open(OLD, '?code=ABCD')).toBe(`${NEW}?code=ABCD`);
  });
});
