import { beforeEach, describe, expect, it, vi } from 'vitest';

const { callRpc, session } = vi.hoisted(() => ({ callRpc: vi.fn(async () => {}), session: { current: {} as object | null } }));
vi.mock('@/lib/supabase', () => ({
  callRpc, getSupabase: () => ({ auth: { getSession: async () => ({ data: { session: session.current } }) } })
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
