import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { callRpc, session } = vi.hoisted(() => ({ callRpc: vi.fn(async () => {}), session: { current: {} as object | null } }));
vi.mock('@/lib/supabase', () => ({
  callRpc, getSupabase: () => ({ auth: { getSession: async () => ({ data: { session: session.current } }) } }),
  getSupabaseCredentials: () => ({ url: 'https://game.supabase.co' })
}));

const failure = (message: string, stack = `at x (${window.location.origin}/assets/index-abc.js?v=1:3:14)`) =>
  Object.assign(new TypeError(message), { stack });

// What was sent before counts, so each test starts with a fresh copy
let reports: typeof import('@/utils/errorReports');
beforeEach(async () => {
  callRpc.mockReset();
  session.current = {};
  vi.resetModules();
  reports = await import('@/utils/errorReports');
});

describe('reportError', () => {
  it('says what failed and where, without quoted text or addresses', async () => {
    reports.notePhase('night');
    await reports.reportError(failure('Unexpected "Ada" at https://example.com/?code=WOLF'));
    expect(callRpc).toHaveBeenCalledExactlyOnceWith('report_error', expect.objectContaining({
      p_message: 'TypeError: Unexpected "…" at (address)', p_place: 'assets/index-abc.js:3:14', p_phase: 'night'
    }));
  });

  it('sends the same mistake once, and five at most', async () => {
    await reports.reportError(failure('same'));
    await reports.reportError(failure('same'));
    expect(callRpc).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 9; i++) await reports.reportError(failure(`mistake ${i}`));
    expect(callRpc).toHaveBeenCalledTimes(5);
  });

  it('leaves out lost connections, browser extensions and people without a user', async () => {
    await reports.reportError(failure('Failed to fetch'));
    await reports.reportError(failure('x', 'at y (chrome-extension://abc/z.js:1:1)'));
    await reports.reportError('text');
    session.current = null;
    await reports.reportError(failure('signed out'));
    expect(callRpc).not.toHaveBeenCalled();
  });

  it('never fails itself', async () => {
    callRpc.mockRejectedValue(new Error('no such function'));
    await expect(reports.reportError(failure('x'))).resolves.toBeUndefined();
  });
});

describe('what PostHog learns about an error', () => {
  const request = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response());
  const sent = () => request.mock.calls.map(([, init]) => JSON.parse(init.body as string));
  beforeEach(() => {
    request.mockClear();
    vi.stubGlobal('fetch', request);
    vi.stubEnv('PROD', true);
    vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test');
    vi.stubEnv('VITE_SUPABASE_URL', 'https://game.supabase.co');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it.each([
    'Player Zeynep not found in QX7K',
    "Cannot read properties of undefined (reading 'Zeynep')",
    'Unexpected “Zeynep” in {"code":"QX7K","role":"Seer"}'
  ])('keeps the text to itself: %s', async text => {
    reports.notePhase('night');
    await reports.reportError(failure(text));
    expect(sent()).toHaveLength(1);
    const { event, properties } = sent()[0];
    expect(event).toBe('$exception');
    // The whole list, so that nothing is added without a look at the privacy page
    expect(properties).toEqual({
      $exception_list: [{ type: 'TypeError', value: 'assets/index-abc.js:3:14' }],
      version: expect.any(String), phase: 'night', browser: expect.any(String),
      source: 'other', $process_person_profile: false, $geoip_disable: true
    });
    expect(request.mock.calls[0][1].body).not.toMatch(/Zeynep|QX7K|Seer/);
  });

  it('says nothing about a place that is not a line of the built app', async () => {
    for (const place of ['/?code=QX7K:1:2', '/#from-old-address=Zeynep:1:2', '/src/App.tsx:3:4', '/QX7K:1:2']) {
      await reports.reportError(failure(`at ${place}`, `at x (${window.location.origin}${place})`));
    }
    expect(request).not.toHaveBeenCalled();
  });

  it('counts an error of someone without a user, once', async () => {
    session.current = null;
    await reports.reportError(failure('same'));
    await reports.reportError(failure('same'));
    expect(sent()).toHaveLength(1);
    expect(callRpc).not.toHaveBeenCalled();
  });

  it('sends nothing without a key', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', '');
    await reports.reportError(failure('x'));
    expect(request).not.toHaveBeenCalled();
    expect(callRpc).toHaveBeenCalledOnce();
  });
});
