import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES } from '@/config/roles';
import { saveActiveRoom } from '@/utils/session';
import type { Player, Room, RoomStatus } from '@/types/game';

const SERVER = 'https://game.supabase.co';
const request = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response());
const sent = () => request.mock.calls.map(([, init]) => JSON.parse(init.body as string));
const events = () => sent().map(({ event }) => event);

const room = (status: RoomStatus, id = 'r1') => ({ id, code: 'WOLF', status }) as Room;
const table = (people: number, bots = 0, games?: number) => Array.from({ length: people + bots }, (_, i) =>
  ({ id: `p${i}`, name: `Ada${i}`, role: 'Seer', is_bot: i >= people, games }) as Player);

// The state of the last game counts, so each test starts with a fresh copy
let measure: typeof import('@/utils/measure');
/** Opens the page at an address, as the source is read at that moment. */
async function open(address: string) {
  window.history.replaceState({}, '', address);
  vi.resetModules();
  measure = await import('@/utils/measure');
}
beforeEach(async () => {
  request.mockClear();
  vi.stubGlobal('fetch', request);
  vi.stubEnv('PROD', true);
  vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test');
  vi.stubEnv('VITE_SUPABASE_URL', SERVER);
  localStorage.clear();
  await open('/');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('what is sent', () => {
  it('names the source only from the list', async () => {
    for (const address of ['/?utm_source=Instagram', '/?utm_source=ig', '/?utm_source=<b>', '/?code=WOLF', '/']) {
      await open(address);
      measure.countVisit('tr');
    }
    expect(sent().map(({ properties }) => properties.source)).toEqual(['instagram', 'instagram', 'other', 'invite', 'other']);
  });

  it('remembers an invitation after joining took it out of the address', async () => {
    await open('/?code=WOLF');
    measure.countVisit('tr');
    saveActiveRoom({ id: 'r1', code: 'WOLF', sessionId: 's1' });
    expect(window.location.search).toBe('');
    measure.countRoom();
    expect(sent().map(({ properties }) => properties.source)).toEqual(['invite', 'invite']);
  });

  it('holds no name, room or role, and stores nothing', async () => {
    await open('/?code=WOLF');
    measure.countVisit('tr');
    measure.countRoom();
    measure.followGame(room('lobby'), table(4));
    measure.followGame(room('role_reveal'), table(4));
    measure.followGame(room('ended'), table(4));
    expect(events()).toEqual(['visit', 'room created', 'game started', 'game finished']);
    // The visitor's number is random, so it can hold "r1" or "p0" by chance
    const facts = JSON.stringify(sent(), (key, value) => key === 'distinct_id' ? undefined : value);
    expect(facts).not.toMatch(/Ada|WOLF|r1|Seer|p0/);
    expect(sent()[2].properties).toEqual({ people: 4, game: 1, source: 'invite', $process_person_profile: false, $geoip_disable: true });
    expect(localStorage.length + sessionStorage.length).toBe(0);
  });
});

/** Everything that may leave the phone. The privacy page in site/privacy.ts names the same facts. */
const ALLOWED: Record<string, string[]> = {
  visit: ['language'],
  'room created': [],
  'game started': ['people', 'game'],
  'game finished': ['people']
};
const ALWAYS = ['source', '$process_person_profile', '$geoip_disable'];

describe('what must never be sent', () => {
  const SECRETS = {
    name: 'Zeynep', code: 'QX7K', room: '5f0c1d2e-room', player: '9a8b7c6d-player', session: '3e4f5a6b-session',
    chat: 'bora is the wolf', token: 'eyJhbGciOi.access.token', refresh: 'refresh-token-1', key: 'sb_publishable_other', campaign: 'zeynep@example.com'
  };

  it.each(Object.keys(ROLES))('keeps the secrets of a game with a %s', async role => {
    localStorage.setItem('sb-game-auth-token', JSON.stringify({ access_token: SECRETS.token, refresh_token: SECRETS.refresh }));
    localStorage.setItem('PW_PLAYER_NAME', SECRETS.name);
    await open(`/?code=${SECRETS.code}&name=${SECRETS.name}&sb_key=${SECRETS.key}&utm_campaign=${SECRETS.campaign}&utm_content=${role}#access_token=${SECRETS.token}`);
    const secretRoom = (status: RoomStatus) => ({
      ...room(status, SECRETS.room), code: SECRETS.code, host_session_id: SECRETS.session, winner: 'evil', deck: [{ role, count: 1 }]
    }) as Room;
    const people = table(4).map(player => ({
      ...player, id: SECRETS.player, session_id: SECRETS.session, name: SECRETS.name, role, last_word: SECRETS.chat
    }) as Player);

    measure.countVisit('tr');
    measure.countRoom();
    for (const status of ['lobby', 'role_reveal', 'night', 'dawn', 'day', 'voting', 'hunter_shot', 'ended'] as const) {
      measure.followGame(secretRoom(status), people);
    }

    expect(events()).toEqual(Object.keys(ALLOWED));
    for (const [url, init] of request.mock.calls) {
      // The address, the headers and the page it came from could carry something too
      expect(url).toBe('https://eu.i.posthog.com/i/v0/e/');
      expect(init).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json' } });
      expect(Object.keys(init.headers as object)).toEqual(['Content-Type']);
      for (const secret of [...Object.values(SECRETS), role]) expect(init.body).not.toContain(secret);
    }
  });

  it('sends only the facts on the list', () => {
    measure.countVisit('tr');
    measure.countRoom();
    for (const status of ['lobby', 'night', 'ended'] as const) measure.followGame(room(status), table(4));
    for (const { event, properties, ...rest } of sent()) {
      expect(Object.keys(rest).sort()).toEqual(['api_key', 'distinct_id']);
      expect(Object.keys(properties).sort()).toEqual([...ALLOWED[event], ...ALWAYS].sort());
    }
  });

  it('gives each opened page a number of its own', async () => {
    measure.countVisit('tr');
    vi.resetModules();
    (await import('@/utils/measure')).countVisit('tr');
    const [first, second] = sent().map(({ distinct_id }) => distinct_id);
    expect(first).not.toBe(second);
  });

  it('is the only file that knows the address of PostHog', () => {
    const files = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    expect(Object.keys(files).length).toBeGreaterThan(50);
    expect(Object.keys(files).filter(path => /posthog\.com/i.test(files[path]))).toEqual(['/src/utils/measure.ts']);
  });
});

describe('who is left out', () => {
  it.each([
    ['the development server', () => vi.stubEnv('PROD', false)],
    ['a build without a key', () => vi.stubEnv('VITE_POSTHOG_KEY', '')],
    ['a server of their own', () => localStorage.setItem('PW_SUPABASE_URL', 'https://mine.supabase.co')],
    ['Do Not Track', () => vi.spyOn(navigator, 'doNotTrack', 'get').mockReturnValue('1')],
    ['Global Privacy Control', () => vi.stubGlobal('navigator', { globalPrivacyControl: true })]
  ])('%s', (_name, prepare) => {
    if (!('doNotTrack' in navigator)) Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => null });
    prepare();
    measure.countVisit('tr');
    expect(request).not.toHaveBeenCalled();
  });
});

describe('the browsers of the people who make the game', () => {
  const marks = () => sent().map(({ properties }) => properties.internal);

  it('are marked by one visit, until they are unmarked', async () => {
    for (const address of ['/', '/?internal', '/', '/?internal=off', '/']) {
      await open(address);
      measure.markInternal();
      measure.countVisit('tr');
    }
    expect(marks()).toEqual([undefined, true, true, undefined, undefined]);
    expect(localStorage.length).toBe(0);
  });

  it('mark every event, and pass the mark on to nobody', async () => {
    await open('/?internal&code=WOLF&utm_source=ig');
    // Still there for the old address, which sends the page on before it marks anything
    expect(window.location.search).toBe('?internal&code=WOLF&utm_source=ig');
    measure.markInternal();
    expect(window.location.search).toBe('?code=WOLF&utm_source=ig');
    measure.countVisit('tr');
    measure.countRoom();
    for (const status of ['lobby', 'night', 'ended'] as const) measure.followGame(room(status), table(4));
    expect(marks()).toEqual([true, true, true, true]);
    expect(sent()[0].properties.source).toBe('instagram');
  });
});

describe('followGame', () => {
  const play = (players: Player[], ...states: RoomStatus[]) => states.forEach(status => measure.followGame(room(status), players));

  it('counts each game once, and says which one of the room it is', () => {
    play(table(5), 'lobby', 'lobby', 'role_reveal', 'night', 'night', 'dawn', 'ended', 'ended');
    play(table(5, 0, 1), 'role_reveal', 'night');
    expect(events()).toEqual(['game started', 'game finished', 'game started']);
    expect(sent()[2].properties.game).toBe(2);
  });

  it('counts a game that began before a reload only when it ends', () => {
    play(table(5), 'night', 'day', 'ended');
    expect(events()).toEqual(['game finished']);
  });

  it('counts no game that was over or stopped, or of another room', () => {
    play(table(5), 'ended', 'lobby');
    measure.followGame(room('night', 'r2'), table(5));
    play(table(5), 'lobby');
    expect(request).not.toHaveBeenCalled();
  });

  it('leaves out games with bots for one or two people, but not one that people left', () => {
    play(table(2, 6), 'lobby', 'role_reveal', 'ended', 'lobby');
    expect(request).not.toHaveBeenCalled();
    play(table(3), 'lobby', 'role_reveal');
    play(table(2, 1), 'day', 'ended');
    expect(sent().map(({ event, properties }) => [event, properties.people])).toEqual([['game started', 3], ['game finished', 3]]);
  });

  it('does not disturb the game when it is blocked', async () => {
    request.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(() => measure.countRoom()).not.toThrow();
    await new Promise(resolve => setTimeout(resolve));
  });
});
