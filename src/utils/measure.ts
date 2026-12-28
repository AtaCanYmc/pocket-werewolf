import { SOURCES } from '@/config/sources';
import { getSupabaseCredentials } from '@/lib/supabase';
import { LanguageCode, Player, Room, RoomStatus } from '@/types/game';

/** PostHog's servers in Frankfurt */
const ADDRESS = 'https://eu.i.posthog.com/i/v0/e/';
/** Fewer people than this are trying the game out with bots. */
const REAL_GAME = 3;

/** New each time the page opens and never stored, so nobody is known again on their next visit. */
const visitor = `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;

/** The last state of a game that this phone hosts */
let last: { roomId: string; status: RoomStatus; people: number } | null = null;

/** Only in a build for production that has a key, on the server it was built for, and for people who have not said no. */
function mayMeasure(): boolean {
  const { doNotTrack, globalPrivacyControl } = navigator as Navigator & { globalPrivacyControl?: boolean };
  return import.meta.env.PROD && Boolean(import.meta.env.VITE_POSTHOG_KEY)
    && doNotTrack !== '1' && !globalPrivacyControl
    && getSupabaseCredentials().url === import.meta.env.VITE_SUPABASE_URL?.trim();
}

/** Read once when the page opens, because joining a room takes the invitation out of the address. */
const source = (() => {
  const address = new URLSearchParams(window.location.search);
  const named = new Map(SOURCES).get(address.get('utm_source')?.toLowerCase() ?? '');
  return named ?? (address.has('code') ? 'invite' : 'other');
})();

const INTERNAL_KEY = 'PW_INTERNAL';

/**
 * The browsers of the people who make the game, so that their visits can be told apart. Opening the
 * game once with ?internal marks a browser, and ?internal=off takes the mark away. It leaves the
 * address at once, or a copied link would mark whoever opens it. Call it only on a page that stays:
 * the old address of the game has to hand the parameter on, as each address stores its own mark.
 */
export function markInternal(): void {
  const url = new URL(window.location.href);
  const mark = url.searchParams.get('internal');
  try {
    if (mark === 'off') localStorage.removeItem(INTERNAL_KEY);
    else if (mark !== null) localStorage.setItem(INTERNAL_KEY, '1');
    else return;
  } catch {
    return;
  }
  url.searchParams.delete('internal');
  window.history.replaceState(window.history.state, '', url);
}

/** Never with a name, a room, a role or anything that was written. The privacy page lists what is sent. */
function send(event: string, facts: Record<string, unknown> = {}): void {
  if (!mayMeasure()) return;
  let isInternal = false;
  try { isInternal = localStorage.getItem(INTERNAL_KEY) !== null; } catch { /* ignore */ }
  fetch(ADDRESS, {
    method: 'POST',
    keepalive: true,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: import.meta.env.VITE_POSTHOG_KEY,
      event,
      distinct_id: visitor,
      properties: { ...facts, source, ...(isInternal && { internal: true }), $process_person_profile: false, $geoip_disable: true }
    })
  }).catch(() => {
    // Blocked or offline. The game does not need it.
  });
}

export const countVisit = (language: LanguageCode): void => send('visit', { language });
export const countRoom = (): void => send('room created');

/** A line of the built app. Any other place could hold a part of an address, such as a room code. */
const BUILT_LINE = /^assets\/[\w.-]+\.js:\d+:\d+$/;

/**
 * A mistake in the code, for PostHog's error tracking. Never with the text of the error, which can
 * quote a name or a room: only the error reports in the project's own database have it. PostHog
 * groups by type and value, so the place in the code stands where it expects the text.
 */
export function countError(error: Error, place: string, phase: string, browser: string): void {
  if (!BUILT_LINE.test(place)) return;
  send('$exception', {
    $exception_list: [{ type: error.name, value: place }],
    version: import.meta.env.VITE_APP_VERSION ?? 'dev', phase, browser
  });
}

/** Call on the host's phone with each new state of the room, so that every game is counted once. */
export function followGame(room: Room, players: Player[]): void {
  const before = last?.roomId === room.id ? last : null;
  const isPlaying = (status: RoomStatus) => status !== 'lobby' && status !== 'ended';
  const hasStarted = before !== null && !isPlaying(before.status) && isPlaying(room.status);
  const hasFinished = before !== null && isPlaying(before.status) && room.status === 'ended';
  // Whoever leaves a game becomes a bot, so the number at its start counts
  const people = before && !hasStarted && room.status !== 'lobby' ? before.people : players.filter(p => !p.is_bot).length;
  last = { roomId: room.id, status: room.status, people };
  if (people < REAL_GAME) return;

  if (hasStarted) send('game started', { people, game: 1 + Math.max(0, ...players.map(p => p.games ?? 0)) });
  if (hasFinished) send('game finished', { people });
}
