import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupabaseClient } from '@supabase/supabase-js';
import { errorTexts } from '@/i18n/errorTexts';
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

it('says that the server is full when nobody can sign in for that reason', async () => {
  const { client } = clientWith(null, { status: 402, message: 'Service restricted' });
  await expect(ensureSignedIn(client)).rejects.toThrow(errorTexts.serverFull);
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

  describe('on a weak connection', () => {
    const lost = { data: null, error: { message: 'TypeError: Failed to fetch' }, status: 0 };
    beforeEach(() => { vi.useFakeTimers(); rpc.mockReset(); });
    afterEach(() => { vi.useRealTimers(); });
    const call = async (isRepeatable: boolean) => {
      const result = callRpc('submit_vote', {}, { isRepeatable }).catch((e: Error) => e.message);
      await vi.runAllTimersAsync();
      return result;
    };

    it('repeats a lost call that is safe to repeat', async () => {
      rpc.mockResolvedValueOnce(lost).mockResolvedValueOnce({ data: 'ok', error: null, status: 200 });
      expect(await call(true)).toBe('ok');
      expect(rpc).toHaveBeenCalledTimes(2);
    });

    it('gives up after three times', async () => {
      rpc.mockResolvedValue(lost);
      expect(await call(true)).toMatch(/Failed to fetch/);
      expect(rpc).toHaveBeenCalledTimes(3);
    });

    it('does not repeat what must happen once, or what the database refused', async () => {
      rpc.mockResolvedValue(lost);
      await call(false);
      expect(rpc).toHaveBeenCalledTimes(1);
      rpc.mockResolvedValue({ data: null, error: { message: 'Voting is not open.' }, status: 400 });
      expect(await call(true)).toBe('Voting is not open.');
      expect(rpc).toHaveBeenCalledTimes(2);
    });

    it('sends a newer choice after the repeated older one, also when that one fails', async () => {
      const sent: unknown[] = [];
      rpc.mockImplementation(async (_name: string, { target }: { target: string }) => {
        sent.push(target);
        return target === 'old' ? lost : { data: target, error: null, status: 200 };
      });
      const old = callRpc('submit_vote', { target: 'old' }, { isRepeatable: true }).catch(() => 'failed');
      const newer = callRpc('submit_vote', { target: 'new' }, { isRepeatable: true });
      await vi.runAllTimersAsync();
      expect([await old, await newer]).toEqual(['failed', 'new']);
      expect(sent).toEqual(['old', 'old', 'old', 'new']);
    });

    it('does not repeat a request that hung, because the game may have moved on', async () => {
      rpc.mockImplementation(() => new Promise(resolve => setTimeout(() => resolve(lost), 10_000)));
      await call(true);
      expect(rpc).toHaveBeenCalledTimes(1);
    });
  });

  it('says that the server is full once the plan is used up', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'Service restricted' }, status: 402 });
    await expect(callRpc('get_player_view', {}, { isRepeatable: true })).rejects.toThrow(errorTexts.serverFull);
  });

  it('asks for a schema update when the function is missing', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: 'PGRST202', message: 'Could not find the function' } });
    await expect(callRpc('join_room', {})).rejects.toThrow(/schema is out of date/);
  });
});
