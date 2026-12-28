import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { SupabaseCredentials } from '@/types/game';
import { errorTexts } from '@/i18n/errorTexts';
import { isSecretKey } from '@/lib/serverCheck';
import { logger } from '@/utils/logger';
import { phoneSeats } from '@/utils/phoneSeats';

// The only file of the app that talks to Supabase. What the rest of it needs from the server
// goes through callRpc, callWithoutUser, hasSession and watchRoom, so another server would
// only have to offer those.

/**
 * Builds a link that offers friends this server. The app asks them before it connects.
 */
export function buildSetupShareUrl(url: string, key: string, roomCode?: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  const params = new URLSearchParams();
  params.set('sb_url', url.trim());
  params.set('sb_key', key.trim());
  if (roomCode) params.set('code', roomCode);
  return `${base}?${params.toString()}`;
}

/** Takes the server out of the address, and the room as well when it is on a server the player refused. */
export function forgetServerLink(withRoom = false): void {
  const address = new URL(window.location.href);
  for (const name of ['sb_url', 'sb_key', ...(withRoom ? ['code'] : [])]) address.searchParams.delete(name);
  window.history.replaceState(window.history.state, '', address);
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function parseServerUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.username || parsed.password) return null;
    if (parsed.protocol === 'https:') return parsed;
    if (parsed.protocol === 'http:') {
      const sameOrigin = typeof window !== 'undefined' && parsed.origin === window.location.origin;
      if (LOOPBACK_HOSTS.has(parsed.hostname) || sameOrigin) return parsed;
    }
  } catch {
    // Not an address
  }
  return null;
}

/**
 * The server that a link wants this browser to use, or null when there is nothing to ask. Anyone can
 * write such a link, and whoever runs the server reads all that is sent there, so it only takes
 * effect once the player agrees (src/components/common/ServerQuestion.tsx).
 */
export function serverFromLink(): { url: string; key: string; host: string } | null {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('sb_url') && !params.has('sb_key')) return null;

  const url = params.get('sb_url')?.trim() ?? '';
  const key = params.get('sb_key')?.trim() ?? '';
  const current = getSupabaseCredentials();
  const isNew = url !== current.url || key !== current.key;
  const parsed = parseServerUrl(url);
  if (key && !isSecretKey(key) && isNew && parsed) return { url, key, host: parsed.host };

  forgetServerLink();
  return null;
}

/**
 * Retrieves Supabase configuration credentials from LocalStorage or environment variables.
 */
export function getSupabaseCredentials(): SupabaseCredentials {
  let customUrl: string | null = null;
  let customKey: string | null = null;
  try {
    customUrl = localStorage.getItem('PW_SUPABASE_URL');
    customKey = localStorage.getItem('PW_SUPABASE_KEY');
  } catch {
    // Restricted WebView: fall back to built-in env credentials
  }

  const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

  const url = (customUrl || envUrl || '').trim();
  const key = (customKey || envKey || '').trim();

  const isUrlValid = Boolean(url && parseServerUrl(url));

  return {
    url,
    key,
    isConfigured: Boolean(isUrlValid && key && !isSecretKey(key))
  };
}

/**
 * Saves custom Supabase credentials to LocalStorage and triggers a reload.
 * Returns false without reloading if storage rejects either write.
 */
export function saveSupabaseCredentials(url: string, key: string, onSaved?: () => void): boolean {
  let prevUrl: string | null = null;
  let prevKey: string | null = null;
  try {
    prevUrl = localStorage.getItem('PW_SUPABASE_URL');
    prevKey = localStorage.getItem('PW_SUPABASE_KEY');
    if (url) localStorage.setItem('PW_SUPABASE_URL', url.trim());
    else localStorage.removeItem('PW_SUPABASE_URL');

    if (key) localStorage.setItem('PW_SUPABASE_KEY', key.trim());
    else localStorage.removeItem('PW_SUPABASE_KEY');
  } catch {
    try {
      if (prevUrl !== null) localStorage.setItem('PW_SUPABASE_URL', prevUrl);
      else localStorage.removeItem('PW_SUPABASE_URL');
      if (prevKey !== null) localStorage.setItem('PW_SUPABASE_KEY', prevKey);
      else localStorage.removeItem('PW_SUPABASE_KEY');
    } catch {
      // Storage unavailable
    }
    return false;
  }

  onSaved?.();
  window.location.reload();
  return true;
}

/** Supabase answers every request with this once a project has used more than its plan allows. */
const QUOTA_EXCEEDED = 402;

/** Gives up on a request that hangs, as they do when a phone sleeps or changes networks. */
const REQUEST_TIMEOUT_MS = 10_000;

export function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  if (init.signal) return fetch(input, init);

  const controller = new AbortController();
  // Not cleared when the headers arrive, because the body can hang too. Once the
  // body has been read, the abort does nothing.
  setTimeout(() => controller.abort(new Error('Request timed out')), REQUEST_TIMEOUT_MS);
  return fetch(input, { ...init, signal: controller.signal });
}

/** One client for each person who plays on this phone, as each one is a user of their own. */
const clients = new Map<number, SupabaseClient>();

/**
 * Returns the Supabase client of a person on this phone, by default of the one who holds it.
 */
function getSupabase(slot: number = phoneSeats.get().active): SupabaseClient | null {
  const { url, key, isConfigured } = getSupabaseCredentials();

  if (!isConfigured) {
    return null;
  }

  let client = clients.get(slot);
  if (!client) {
    client = createClient(url, key, {
      auth: {
        ...(slot > 0 && { storageKey: `pw-guest-${slot}-${new URL(url).host}` }),
        persistSession: true,
        autoRefreshToken: true,
      },
      global: { fetch: fetchWithTimeout },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
    clients.set(slot, client);
  }

  return client;
}

/**
 * Signs the browser in anonymously unless it already has a stored session.
 * The resulting user ID is the player's identity across reloads.
 */
export async function ensureSignedIn(supabase: SupabaseClient): Promise<void> {
  const { data } = await supabase.auth.getSession();
  if (data.session) return;

  const { error } = await supabase.auth.signInAnonymously();
  if (!error) return;
  if (error.status === QUOTA_EXCEEDED) throw new Error(errorTexts.serverFull);
  if (error.code === 'anonymous_provider_disabled') {
    throw new Error('Anonymous sign-ins are off in your Supabase project. Turn them on in the Authentication settings.');
  }
  throw error;
}

/** The waits before a repeated call, long enough for a phone to change networks. */
const REPEAT_DELAYS_MS = [700, 2000];
/**
 * Only a call that failed quickly is repeated, so the last repeat leaves within 5 seconds
 * of the first try. After a request that hung, the game may be a night further, where the
 * same choice would mean something else. The player is told instead.
 */
const REPEAT_UNTIL_MS = 3000;
/** No answer at all, or none from the database: nobody knows whether the call arrived. */
const isLost = (status: number) => [0, 502, 503, 504].includes(status);

/**
 * Calls a database function as the signed-in player.
 * Database errors are rethrown as Error instances with the message intact.
 *
 * Pass `isRepeatable` if running the function twice in a row does the same as running
 * it once. A call that got lost on a weak connection is then sent again. The next
 * call of that function waits for it, or an old choice could replace a newer one.
 *
 * The phone can go to someone else while a call waits, so the caller is settled here.
 */
export function callRpc<T = void>(
  name: string,
  params: Record<string, unknown>,
  { isRepeatable = false, slot = phoneSeats.get().active }: { isRepeatable?: boolean; slot?: number } = {}
): Promise<T> {
  if (!isRepeatable) return send<T>(slot, name, params, false);
  const queue = `${slot} ${name}`;
  const call = (lastCalls.get(queue) ?? Promise.resolve()).then(() => send<T>(slot, name, params, true));
  lastCalls.set(queue, call.catch(() => {}));
  return call;
}

/** The last repeatable call of each function and person, settled or not. Never rejects. */
const lastCalls = new Map<string, Promise<unknown>>();

async function send<T>(slot: number, name: string, params: Record<string, unknown>, isRepeatable: boolean): Promise<T> {
  const supabase = getSupabase(slot);
  if (!supabase) throw new Error('Supabase is not configured!');
  await ensureSignedIn(supabase);

  const start = Date.now();
  let { data, error, status } = await supabase.rpc(name, params);
  for (const delay of isRepeatable ? REPEAT_DELAYS_MS : []) {
    if (!error || !isLost(status) || Date.now() - start > REPEAT_UNTIL_MS) break;
    await new Promise(resolve => setTimeout(resolve, delay));
    ({ data, error, status } = await supabase.rpc(name, params));
  }
  if (error) {
    if (status === QUOTA_EXCEEDED) throw new Error(errorTexts.serverFull);
    // PGRST202: the function does not exist, so the project runs an older schema
    if (error.code === 'PGRST202') {
      throw new Error('Your Supabase schema is out of date. Run supabase/schema.sql again in the SQL Editor.');
    }
    throw new Error(error.message);
  }
  return data as T;
}

/** Calls a function that needs no player, and makes nobody a user for it. Null without a server. */
export async function callWithoutUser<T = void>(name: string): Promise<T | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc(name);
  if (error) throw new Error(error.message);
  return data as T;
}

/** Whether this browser is a user of the server already. */
export async function hasSession(): Promise<boolean> {
  const answer = await getSupabase()?.auth.getSession();
  return Boolean(answer?.data.session);
}

/**
 * Tells about every change of a room until the returned function is called. Only its players may
 * listen. Changes can get lost, and `onLost` is not certain to be called, so ask for the room as well.
 */
export function watchRoom(roomId: string, { onChange, onLost }: { onChange: () => void; onLost: () => void }): () => void {
  const supabase = getSupabase();
  if (!supabase) return () => {};

  const channel = supabase.channel(`room_realtime:${roomId}`, { config: { private: true } });
  // Every change to the game updates the room row, so this one event is enough
  channel.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` }, onChange);

  // The channel checks the player's token, so it has to be set before joining
  let stopped = false;
  supabase.realtime.setAuth()
    .then(() => {
      if (stopped) return;
      channel.subscribe((status, err) => {
        if (status !== 'SUBSCRIBED') onLost();
        if (err) logger.error('Realtime channel error:', err);
      });
    })
    .catch((err: unknown) => {
      logger.error('Failed to authorize Realtime:', err);
      if (!stopped) onLost();
    });

  return () => {
    stopped = true;
    void supabase.removeChannel(channel);
  };
}
