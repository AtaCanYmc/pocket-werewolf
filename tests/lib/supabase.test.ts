import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { errorTexts } from '@/i18n/errorTexts';
import { callRpc, callWithoutUser, ensureSignedIn, fetchWithTimeout, getSupabaseCredentials, hasSession, saveSupabaseCredentials, serverFromLink, watchRoom } from '@/lib/supabase';

const { channel, supabase } = vi.hoisted(() => {
  const channel = { on: vi.fn(), subscribe: vi.fn() };
  return {
    channel,
    supabase: {
      rpc: vi.fn(),
      auth: { getSession: vi.fn(), signInAnonymously: vi.fn() },
      channel: vi.fn(() => channel),
      removeChannel: vi.fn(async () => 'ok'),
      realtime: { setAuth: vi.fn(async () => {}) }
    }
  };
});
vi.mock('@supabase/supabase-js', () => ({ createClient: () => supabase }));
const { rpc } = supabase;

const useServer = () => {
  localStorage.setItem('PW_SUPABASE_URL', 'https://example.supabase.co');
  localStorage.setItem('PW_SUPABASE_KEY', 'key');
};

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
  beforeEach(() => {
    useServer();
    supabase.auth.getSession.mockResolvedValue({ data: { session: {} }, error: null });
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

describe('callWithoutUser', () => {
  beforeEach(() => { vi.clearAllMocks(); useServer(); });
  afterEach(() => localStorage.clear());

  it('asks without making anyone a user', async () => {
    rpc.mockResolvedValueOnce({ data: true, error: null });
    expect(await callWithoutUser('is_admin_password_required')).toBe(true);
    expect(supabase.auth.signInAnonymously).not.toHaveBeenCalled();
  });

  it('fails when the server refuses', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'no such function' } });
    await expect(callWithoutUser('is_admin_password_required')).rejects.toThrow('no such function');
  });
});

it('knows whether this browser is a user already', async () => {
  useServer();
  supabase.auth.getSession.mockResolvedValueOnce({ data: { session: {} } }).mockResolvedValueOnce({ data: { session: null } });
  expect([await hasSession(), await hasSession()]).toEqual([true, false]);
  localStorage.clear();
});

describe('watchRoom', () => {
  const listener = { onChange: vi.fn(), onLost: vi.fn() };
  const watch = async () => {
    const stop = watchRoom('room-1', listener);
    await Promise.resolve();
    return stop;
  };
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    useServer();
  });
  afterEach(() => localStorage.clear());

  it('joins a private channel, after setting the player’s token', async () => {
    await watch();
    expect(supabase.channel).toHaveBeenCalledWith('room_realtime:room-1', { config: { private: true } });
    expect(supabase.realtime.setAuth.mock.invocationCallOrder[0]).toBeLessThan(channel.subscribe.mock.invocationCallOrder[0]);
  });

  it('tells about changes of the room, and when the channel fails', async () => {
    await watch();
    const [event, filter, report] = channel.on.mock.lastCall!;
    expect([event, filter]).toEqual(['postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: 'id=eq.room-1' }]);
    report();
    expect(listener.onChange).toHaveBeenCalledOnce();
    const answer = channel.subscribe.mock.lastCall![0];
    answer('SUBSCRIBED');
    expect(listener.onLost).not.toHaveBeenCalled();
    answer('CHANNEL_ERROR', new Error('refused'));
    expect(listener.onLost).toHaveBeenCalledOnce();
  });

  it('leaves the channel, and does not join it any more when stopped before the token is set', async () => {
    watchRoom('room-1', listener)();
    await Promise.resolve();
    expect(channel.subscribe).not.toHaveBeenCalled();
    expect(supabase.removeChannel).toHaveBeenCalledWith(channel);
  });

  it('reports the channel as lost when authorizing Realtime fails', async () => {
    supabase.realtime.setAuth.mockRejectedValueOnce(new Error('auth failed'));
    await watch();
    await Promise.resolve();
    expect(listener.onLost).toHaveBeenCalledOnce();
  });
});

describe('callRpc gateway retries', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    rpc.mockReset();
    useServer();
    supabase.auth.getSession.mockResolvedValue({ data: { session: {} }, error: null });
  });
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('retries repeatable calls on HTTP 503 and does not retry HTTP 403', async () => {
    rpc
      .mockResolvedValueOnce({ data: null, error: { message: 'Service Unavailable' }, status: 503 })
      .mockResolvedValueOnce({ data: 'recovered', error: null, status: 200 });
    const recovered = callRpc('submit_vote', {}, { isRepeatable: true });
    await vi.runAllTimersAsync();
    expect(await recovered).toBe('recovered');
    expect(rpc).toHaveBeenCalledTimes(2);

    rpc.mockResolvedValueOnce({ data: null, error: { message: 'Forbidden' }, status: 403 });
    const forbidden = callRpc('submit_vote', {}, { isRepeatable: true }).catch((e: Error) => e.message);
    await vi.runAllTimersAsync();
    expect(await forbidden).toBe('Forbidden');
    expect(rpc).toHaveBeenCalledTimes(3);
  });
});

describe('serverFromLink security edge cases', () => {
  afterEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
  });

  it.each([
    '/?sb_url=javascript:alert(1)&sb_key=abc',
    '/?sb_url=data:text/html,boom&sb_key=abc',
    '/?sb_url=http://evil.example&sb_key=abc',
    '/?sb_url=https://user:pass@evil.example&sb_key=abc',
    '/?sb_url=https://evil.example&sb_key=sb_secret_leaked',
    `/?sb_url=https://evil.example&sb_key=x.${btoa(JSON.stringify({ role: 'service_role' }))}.y`,
    '/?sb_url=https://evil.example&sb_key=',
    '/?sb_url=not-a-url&sb_key=abc',
  ])('rejects and strips unsafe or incomplete server links: %s', href => {
    window.history.replaceState({}, '', href);
    expect(serverFromLink()).toBeNull();
    expect(window.location.search).toBe('');
  });

  it('rejects remote plain HTTP in stored credentials but permits loopback HTTP', () => {
    localStorage.setItem('PW_SUPABASE_URL', 'http://remote.example');
    localStorage.setItem('PW_SUPABASE_KEY', 'key');
    expect(getSupabaseCredentials().isConfigured).toBe(false);

    localStorage.setItem('PW_SUPABASE_URL', 'http://localhost:54321');
    expect(getSupabaseCredentials().isConfigured).toBe(true);
  });

  it('ignores a link that points to the server already configured', () => {
    useServer();
    window.history.replaceState({}, '', '/?sb_url=https://example.supabase.co&sb_key=key');
    expect(serverFromLink()).toBeNull();
    expect(window.location.search).toBe('');
  });

  it('falls back to env credentials when localStorage throws SecurityError', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError');
    });
    vi.stubEnv('VITE_SUPABASE_URL', 'https://env.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'env-key');
    try {
      expect(getSupabaseCredentials()).toEqual({ url: 'https://env.supabase.co', key: 'env-key', isConfigured: true });
    } finally {
      vi.unstubAllEnvs();
      vi.restoreAllMocks();
    }
  });

  it('rolls back and does not reload when saveSupabaseCredentials fails on second write', () => {
    localStorage.setItem('PW_SUPABASE_URL', 'https://old.supabase.co');
    localStorage.setItem('PW_SUPABASE_KEY', 'old-key');
    const originalSetItem = Storage.prototype.setItem;
    let calls = 0;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (k === 'PW_SUPABASE_KEY' && ++calls === 1) throw new DOMException('Quota exceeded', 'QuotaExceededError');
      return originalSetItem.call(this, k, v);
    });
    const onSaved = vi.fn();
    try {
      expect(saveSupabaseCredentials('https://new.supabase.co', 'new-key', onSaved)).toBe(false);
      expect(onSaved).not.toHaveBeenCalled();
      expect(localStorage.getItem('PW_SUPABASE_URL')).toBe('https://old.supabase.co');
      expect(localStorage.getItem('PW_SUPABASE_KEY')).toBe('old-key');
    } finally {
      vi.restoreAllMocks();
    }
  });
});

it('does nothing without a server', async () => {
  vi.clearAllMocks();
  localStorage.clear();
  vi.stubEnv('VITE_SUPABASE_URL', '');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
  try {
    expect(await callWithoutUser('cleanup_daily_game_logs')).toBeNull();
    expect(await hasSession()).toBe(false);
    watchRoom('room-1', { onChange: () => {}, onLost: () => {} })();
    expect(supabase.channel).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
  }
});
