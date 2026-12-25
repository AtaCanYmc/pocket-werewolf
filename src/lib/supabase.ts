import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { SupabaseCredentials } from '@/types/game';

/**
 * Extracts the Supabase project ref from a URL like https://<ref>.supabase.co.
 */
export function parseProjectRef(url: string): string | null {
  try {
    const host = new URL(url.trim()).hostname;
    const match = host.match(/^([a-z0-9-]+)\.supabase\.co$/i);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

/**
 * Builds a shareable 1-click setup URL that auto-configures Supabase credentials for friends.
 */
export function buildSetupShareUrl(url: string, key: string, roomCode?: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  const params = new URLSearchParams();
  params.set('sb_url', url.trim());
  params.set('sb_key', key.trim());
  if (roomCode) params.set('code', roomCode);
  return `${base}?${params.toString()}`;
}

function importCredentialsFromUrl(): void {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  const sbUrl = params.get('sb_url')?.trim();
  const sbKey = params.get('sb_key')?.trim();
  if (!sbUrl || !sbKey) return;

  try {
    const parsed = new URL(sbUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      localStorage.setItem('PW_SUPABASE_URL', sbUrl);
      localStorage.setItem('PW_SUPABASE_KEY', sbKey);
    }
  } catch {
    // Ignore invalid URL
  }

  params.delete('sb_url');
  params.delete('sb_key');
  const remaining = params.toString();
  const cleanUrl = `${window.location.pathname}${remaining ? `?${remaining}` : ''}${window.location.hash}`;
  window.history.replaceState({}, '', cleanUrl);
}

/**
 * Retrieves Supabase configuration credentials from LocalStorage or environment variables.
 */
export function getSupabaseCredentials(): SupabaseCredentials {
  importCredentialsFromUrl();
  const customUrl = localStorage.getItem('PW_SUPABASE_URL');
  const customKey = localStorage.getItem('PW_SUPABASE_KEY');

  const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

  const url = (customUrl || envUrl || '').trim();
  const key = (customKey || envKey || '').trim();

  let isUrlValid = false;
  if (url) {
    try {
      const parsed = new URL(url);
      isUrlValid = parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      isUrlValid = false;
    }
  }

  return {
    url,
    key,
    isConfigured: Boolean(isUrlValid && key)
  };
}

/**
 * Saves custom Supabase credentials to LocalStorage and triggers a reload.
 */
export function saveSupabaseCredentials(url: string, key: string): void {
  if (url) localStorage.setItem('PW_SUPABASE_URL', url.trim());
  else localStorage.removeItem('PW_SUPABASE_URL');

  if (key) localStorage.setItem('PW_SUPABASE_KEY', key.trim());
  else localStorage.removeItem('PW_SUPABASE_KEY');

  window.location.reload();
}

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

let supabaseInstance: SupabaseClient | null = null;

/**
 * Returns the singleton Supabase client instance if configured.
 */
export function getSupabase(): SupabaseClient | null {
  const { url, key, isConfigured } = getSupabaseCredentials();

  if (!isConfigured) {
    return null;
  }

  if (!supabaseInstance) {
    supabaseInstance = createClient(url, key, {
      auth: {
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
  }

  return supabaseInstance;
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
 */
export function callRpc<T = void>(
  name: string,
  params: Record<string, unknown>,
  { isRepeatable = false }: { isRepeatable?: boolean } = {}
): Promise<T> {
  if (!isRepeatable) return send<T>(name, params, false);
  const call = (lastCalls.get(name) ?? Promise.resolve()).then(() => send<T>(name, params, true));
  lastCalls.set(name, call.catch(() => {}));
  return call;
}

/** The last repeatable call of each function, settled or not. Never rejects. */
const lastCalls = new Map<string, Promise<unknown>>();

async function send<T>(name: string, params: Record<string, unknown>, isRepeatable: boolean): Promise<T> {
  const supabase = getSupabase();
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
    // PGRST202: the function does not exist, so the project runs an older schema
    if (error.code === 'PGRST202') {
      throw new Error('Your Supabase schema is out of date. Run supabase/schema.sql again in the SQL Editor.');
    }
    throw new Error(error.message);
  }
  return data as T;
}

/**
 * Reads the project's public auth settings. Unknown counts as enabled, so a
 * failed lookup never blocks an otherwise working connection.
 */
async function isAnonymousSignInEnabled(url: string, key: string): Promise<boolean> {
  try {
    const res = await fetch(`${url.replace(/\/+$/, '')}/auth/v1/settings`, { headers: { apikey: key } });
    if (!res.ok) return true;
    const settings = await res.json() as { external?: { anonymous_users?: boolean } };
    return settings.external?.anonymous_users !== false;
  } catch {
    return true;
  }
}

export interface SupabaseTestResult {
  ok: boolean;
  latencyMs: number;
  schemaMissing?: boolean;
  anonymousSignInOff?: boolean;
  error?: string;
}

/**
 * Tests connectivity against a Supabase project URL and anon key without mutating saved state.
 */
export async function testSupabaseConnection(url: string, key: string): Promise<SupabaseTestResult> {
  const cleanUrl = url.trim();
  const cleanKey = key.trim();

  let isUrlValid = false;
  if (cleanUrl) {
    try {
      const parsed = new URL(cleanUrl);
      isUrlValid = parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      isUrlValid = false;
    }
  }

  if (!isUrlValid || !cleanKey) {
    return { ok: false, latencyMs: 0, error: 'Invalid URL or API key' };
  }

  const start = performance.now();
  try {
    const client = createClient(cleanUrl, cleanKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    const { error } = await client.from('rooms').select('id', { head: true }).limit(1);
    const latencyMs = Math.round(performance.now() - start);
    if (error) {
      const msg = error.message || '';
      const schemaMissing =
        error.code === '42P01' ||
        error.code === 'PGRST205' ||
        msg.includes('does not exist') ||
        msg.includes('Could not find the table');
      return { ok: false, latencyMs, schemaMissing, error: msg };
    }
    if (!(await isAnonymousSignInEnabled(cleanUrl, cleanKey))) {
      return { ok: false, latencyMs, anonymousSignInOff: true };
    }
    return { ok: true, latencyMs };
  } catch (err: unknown) {
    const latencyMs = Math.round(performance.now() - start);
    return {
      ok: false,
      latencyMs,
      error: err instanceof Error ? err.message : 'Connection failed',
    };
  }
}
