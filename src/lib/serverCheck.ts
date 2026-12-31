import { SCHEMA_VERSION } from '../config/schemaVersion';

/** What can be wrong with a server of one's own. Each has a text in `serverProblems`. */
export type ServerProblem =
  | 'badAddress' | 'secretKey' | 'unreachable' | 'paused' | 'quotaUsed' | 'wrongKey'
  | 'noDatabase' | 'oldDatabase' | 'signInsOff' | 'unknown';

export interface ServerCheck {
  /** Null if the server is fine. */
  problem: ServerProblem | null;
  latencyMs: number;
  /** The page of the Supabase dashboard where it can be fixed. */
  fixUrl?: string;
  /** What the server said, for a problem without an explanation of its own. */
  detail?: string;
}

/** Where to fix a problem, below the project in the dashboard. */
const FIX_PAGES: Partial<Record<ServerProblem, string>> = {
  secretKey: '/settings/api-keys', wrongKey: '/settings/api-keys',
  noDatabase: '/sql/new', oldDatabase: '/sql/new',
  signInsOff: '/auth/providers', unreachable: '', paused: '', quotaUsed: ''
};

/** The project of an address like https://<ref>.supabase.co. */
export function parseProjectRef(url: string): string | null {
  try {
    return new URL(url.trim()).hostname.match(/^([a-z0-9-]+)\.supabase\.co$/i)?.[1] ?? null;
  } catch {
    return null;
  }
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function isSafeServerUrl(raw: string): boolean {
  if (!/^https?:\/\/[^/]/.test(raw)) return false;
  let parsed: URL;
  try {
    // Not URL.canParse, which Safari 16 and Chrome 119 do not have
    parsed = new URL(raw);
  } catch {
    return false;
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) return false;
  if (parsed.protocol === 'https:') return true;
  const sameOrigin = typeof window !== 'undefined' && parsed.origin === window.location.origin;
  return LOOPBACK_HOSTS.has(parsed.hostname) || sameOrigin;
}

/** Keys that open the whole database. They must never reach a phone. */
export function isSecretKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true;
  try {
    const raw = key.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/');
    if (!raw) return false;
    const padded = raw + '='.repeat((4 - (raw.length % 4)) % 4);
    return (JSON.parse(atob(padded)) as { role?: string }).role === 'service_role';
  } catch {
    return false;
  }
}

/**
 * Finds out what keeps a server from working. Changes nothing there and signs nobody in.
 * Used on the start page, by "Test connection" in the settings and by `npm run doctor`.
 */
export async function checkServer(address: string, publicKey: string): Promise<ServerCheck> {
  const url = address.trim().replace(/\/+$/, '');
  const key = publicKey.trim();
  const start = performance.now();
  let latencyMs = 0;

  const found = (problem: ServerProblem | null, detail?: string): ServerCheck => {
    const ref = parseProjectRef(url);
    const page = problem ? FIX_PAGES[problem] : undefined;
    const fixUrl = ref && page !== undefined ? `https://supabase.com/dashboard/project/${ref}${page}` : undefined;
    return { problem, latencyMs, fixUrl, detail };
  };
  const send = async (path: string, init: RequestInit = {}) => {
    const res = await fetch(`${url}${path}`, {
      ...init,
      headers: { apikey: key, 'content-type': 'application/json' },
      signal: AbortSignal.timeout(10_000)
    });
    const body = await res.json().catch(() => null) as unknown;
    return { status: res.status, body, error: (body ?? {}) as { code?: string; message?: string } };
  };
  const call = (name: string) => send(`/rest/v1/rpc/${name}`, { method: 'POST', body: '{}' });

  if (!isSafeServerUrl(url)) return found('badAddress');
  if (isSecretKey(key)) return found('secretKey');
  if (!key) return found('wrongKey');

  try {
    const version = await call('schema_version');
    latencyMs = Math.round(performance.now() - start);
    if (version.status === 402) return found('quotaUsed');
    if (version.status === 540) return found('paused');
    if (version.status === 401) return found('wrongKey');
    if (version.error.code === 'PGRST202') {
      // Databases from before this function have the other one
      return found((await call('is_admin_password_required')).status === 200 ? 'oldDatabase' : 'noDatabase');
    }
    if (version.status !== 200 || typeof version.body !== 'number') {
      return found('unknown', `${version.status} ${version.error.message ?? ''}`.trim());
    }
    if (version.body < SCHEMA_VERSION) return found('oldDatabase');

    // Without a readable answer, the first room will show whether players can sign in
    const settings = (await send('/auth/v1/settings')).body as { external?: { anonymous_users?: boolean } } | null;
    return found(settings?.external?.anonymous_users === false ? 'signInsOff' : null);
  } catch {
    return found('unreachable');
  }
}
