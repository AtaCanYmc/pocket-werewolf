import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('a new version of the app', () => {
  let app: typeof import('@/utils/appUpdate');
  const install = vi.fn();

  beforeEach(async () => {
    vi.resetModules();
    install.mockClear();
    app = await import('@/utils/appUpdate');
  });

  it('is installed at once outside a game', () => {
    app.updateIsReady(install);
    expect(install).toHaveBeenCalledOnce();
  });

  it.each(['ended', 'lobby', undefined] as const)('waits for the running game to reach: %s', (next) => {
    app.followGame('night');
    app.updateIsReady(install);
    app.followGame('voting');
    expect(install).not.toHaveBeenCalled();
    app.followGame(next);
    app.followGame('lobby');
    expect(install).toHaveBeenCalledOnce();
  });
});

describe('a part of the app that is gone', () => {
  const reload = vi.fn();
  const missPart = async (answer: () => Promise<{ ok: boolean }>) => {
    vi.stubGlobal('fetch', vi.fn(answer));
    await (await import('@/utils/appUpdate')).reloadForMissingPart();
  };

  beforeEach(() => {
    sessionStorage.clear();
    reload.mockClear();
    vi.stubGlobal('location', { pathname: '/', reload });
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('loads the page again, but not again and again', async () => {
    await missPart(async () => ({ ok: true }));
    await missPart(async () => ({ ok: true }));
    expect(reload).toHaveBeenCalledOnce();
  });

  it('keeps the page while the server cannot be reached', async () => {
    await missPart(async () => { throw new TypeError('Failed to fetch'); });
    await missPart(async () => ({ ok: false }));
    expect(reload).not.toHaveBeenCalled();
  });

  it('does not throw or loop when sessionStorage is blocked', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError');
    });
    await missPart(async () => ({ ok: true }));
    expect(reload).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});
