import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupabaseClient } from '@supabase/supabase-js';
import { callRpc, ensureSignedIn, fetchWithTimeout, getSupabase } from '@/lib/supabase';

function clientWith(session: object | null, error: object | null = null) {
  const signInAnonymously = vi.fn(async () => ({ data: {}, error }));
  const getSession = async () => ({ data: { session } });
  return { client: { auth: { getSession, signInAnonymously } } as unknown as SupabaseClient, signInAnonymously };
}

describe('ensureSignedIn', () => {
  it('keeps a stored session, so a returning player is recognized', async () => {
    const { client, signInAnonymously } = clientWith({ user: { id: 'u' } });
    await ensureSignedIn(client);
    expect(signInAnonymously).not.toHaveBeenCalled();
  });

  it('signs in anonymously when there is no session', async () => {
    const { client, signInAnonymously } = clientWith(null);
    await ensureSignedIn(client);
    expect(signInAnonymously).toHaveBeenCalledOnce();
  });

  it('explains when the project has anonymous sign-ins off', async () => {
    const { client } = clientWith(null, { code: 'anonymous_provider_disabled', message: 'disabled' });
    await expect(ensureSignedIn(client)).rejects.toThrow(/Anonymous sign-ins are off/);
  });
});

describe('fetchWithTimeout', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('gives up on a request that never answers', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', (_: string, init: RequestInit) => new Promise((_resolve, reject) => {
      init.signal!.addEventListener('abort', () => reject(init.signal!.reason));
    }));
    const outcome = expect(fetchWithTimeout('https://example.com')).rejects.toThrow('Request timed out');
    await vi.advanceTimersByTimeAsync(10_000);
    await outcome;
  });

  it('also gives up when the answer starts but never ends', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', async (_: string, init: RequestInit) => new Response(new ReadableStream({
      start: (body) => init.signal!.addEventListener('abort', () => body.error(init.signal!.reason))
    })));
    const outcome = expect(fetchWithTimeout('https://example.com').then(r => r.text())).rejects.toThrow('Request timed out');
    await vi.advanceTimersByTimeAsync(10_000);
    await outcome;
  });
});

describe('callRpc', () => {
  const rpc = vi.fn();
  beforeEach(() => {
    localStorage.setItem('PW_SUPABASE_URL', 'https://example.supabase.co');
    localStorage.setItem('PW_SUPABASE_KEY', 'key');
    const supabase = getSupabase()!;
    vi.spyOn(supabase.auth, 'getSession').mockResolvedValue({ data: { session: {} }, error: null } as never);
    vi.spyOn(supabase, 'rpc').mockImplementation(rpc);
  });
  afterEach(() => localStorage.clear());

  it('returns what the function returned', async () => {
    rpc.mockResolvedValueOnce({ data: { room: 'r' }, error: null });
    await expect(callRpc('join_room', { p_code: 'ABCD' })).resolves.toEqual({ room: 'r' });
  });

  it('throws database errors as Error instances, which Home relies on', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'Incorrect admin password.' } });
    const err = await callRpc('create_room', {}).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toBe('Incorrect admin password.');
  });

  it('asks for a schema update when the function is missing', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: 'PGRST202', message: 'Could not find the function' } });
    await expect(callRpc('join_room', {})).rejects.toThrow(/schema is out of date/);
  });
});
