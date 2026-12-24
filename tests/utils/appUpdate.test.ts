import { beforeEach, describe, expect, it, vi } from 'vitest';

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
