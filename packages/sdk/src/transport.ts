import { randomUUID } from 'node:crypto';
import { AuthClient } from '@supabase/auth-js';
import { PostgrestClient } from '@supabase/postgrest-js';
import { SCHEMA_VERSION } from '@/config/schemaVersion';
import { errorTexts } from '@/i18n/errorTexts';
import { playerActions, type PlayerRpc, type PlayerActions } from '@/services/playerActions';
import { PlayerError } from './errors';

export interface Endpoint {
  server: string;
  publicKey: string;
  timeoutMs?: number;
}

function validate({ server, publicKey, timeoutMs = 10_000 }: Endpoint) {
  const url = URL.canParse(server) ? new URL(server) : null;
  const local = url && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (!url || url.username || url.password || url.search || url.hash ||
      !(url.protocol === 'https:' || (local && url.protocol === 'http:'))) {
    throw new PlayerError('INVALID_INPUT', 'connect', 'Use HTTPS or a loopback HTTP server.');
  }
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 2_147_483_647) {
    throw new PlayerError('INVALID_INPUT', 'connect', 'Invalid timeout.');
  }
  const key = publicKey?.trim();
  if (!key || key.startsWith('sb_secret_')) throw new PlayerError('AUTH', 'connect', 'Supply a public project key.');
  if (key.split('.').length === 3) {
    try {
      const { role } = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString());
      if (role !== 'anon') throw new Error();
    } catch {
      throw new PlayerError('AUTH', 'connect', 'Supply an anonymous project key.');
    }
  }
  return { base: url.href.replace(/\/+$/, ''), key, timeoutMs };
}

/** A fresh anonymous identity for each seat, including seats on the same endpoint. */
export async function connectPlayer(endpoint: Endpoint, signal?: AbortSignal): Promise<{ actions: PlayerActions; joined(): void; dispose(): void }> {
  const { base, key, timeoutMs } = validate(endpoint);
  signal?.throwIfAborted();
  const lifetime = new AbortController();
  let joining = signal;
  const headers = { apikey: key, Authorization: 'Bearer ' + key };
  const request: typeof fetch = (url, options) => {
    const signals = [lifetime.signal, AbortSignal.timeout(timeoutMs)];
    if (joining) signals.push(joining);
    if (options?.signal) signals.push(options.signal);
    const deadline = AbortSignal.any(signals);
    return fetch(url, { ...options, redirect: 'error', signal: deadline }).catch(() => {
      if (lifetime.signal.aborted || joining?.aborted) throw new PlayerError('ABORTED', 'request', 'Request cancelled.');
      if (deadline.aborted) throw new PlayerError('TIMEOUT', 'request', 'Request timed out.', true);
      throw new PlayerError('DISCONNECTED', 'request', 'Failed to fetch', true);
    });
  };
  const db = new PostgrestClient(base + '/rest/v1', { headers, fetch: request });
  const { data: version, error: versionError, status } = await db.rpc('schema_version', {});
  if (versionError && [0, 502, 503, 504].includes(status)) {
    const timeout = /timed out|TimeoutError/i.test(versionError.message);
    throw new PlayerError(timeout ? 'TIMEOUT' : 'DISCONNECTED', 'schema', timeout ? 'Schema request timed out.' : 'Failed to fetch', true);
  }
  if (status === 401 || status === 403) throw new PlayerError('AUTH', 'schema', 'Check the public key.');
  if (version !== SCHEMA_VERSION) {
    throw new PlayerError('SCHEMA', 'schema', `Expected schema ${SCHEMA_VERSION}, found ${typeof version === 'number' ? version : 'unknown'}. Check the server migrations.`);
  }

  const auth = new AuthClient({
    url: base + '/auth/v1', headers, fetch: request, storageKey: randomUUID(),
    persistSession: false, autoRefreshToken: false, detectSessionInUrl: false
  });
  const { data, error } = await auth.signInAnonymously();
  if (signal?.aborted || lifetime.signal.aborted) throw new PlayerError('ABORTED', 'signIn', 'Connection cancelled.');
  if (error || !data.session) {
    const status = error?.status ?? 0;
    if (error && (error.name === 'AuthRetryableFetchError' || [0, 502, 503, 504].includes(status))) {
      const timeout = /timed out|TimeoutError/i.test(error.message);
      throw new PlayerError(timeout ? 'TIMEOUT' : 'DISCONNECTED', 'signIn', timeout ? 'Sign-in timed out.' : 'Failed to fetch', true);
    }
    throw new PlayerError('AUTH', 'signIn', 'Check the public key and enable anonymous sign-in.');
  }

  const rpc: PlayerRpc = async <T>(name: string, params: Record<string, unknown>) => {
    const { data: { session } } = await auth.getSession();
    if (!session) throw new PlayerError('AUTH', name, 'The anonymous session expired.');
    const { data, error, status } = await db.rpc(name, params).setHeader('Authorization', 'Bearer ' + session.access_token);
    if (error) {
      if (lifetime.signal.aborted || joining?.aborted) throw new PlayerError('ABORTED', name, 'Request cancelled.');
      if ([0, 502, 503, 504].includes(status)) {
        const timeout = /timed out|TimeoutError/i.test(error.message);
        throw new PlayerError(timeout ? 'TIMEOUT' : 'DISCONNECTED', name, timeout ? 'Request timed out.' : 'Failed to fetch', true);
      }
      if (status === 402) throw new Error(errorTexts.serverFull);
      if (error.code === 'PGRST202') throw new PlayerError('SCHEMA', name, 'Update the server schema.');
      throw new Error(error.message);
    }
    return data as T;
  };

  return {
    actions: playerActions(rpc, () => {}),
    joined: () => { joining = undefined; },
    dispose: () => lifetime.abort()
  };
}
