import { expect, test } from '@playwright/test';
import { openScene } from './scenes';

test.use({ serviceWorkers: 'block' });

test('a page that cannot be drawn offers the way back to the game', async ({ page }) => {
  await openScene(page, 'day', 'en');
  let report: Record<string, string> | undefined;
  await page.route('**/rpc/report_error', route => {
    report = route.request().postDataJSON();
    return route.fulfill({ json: null, headers: { 'access-control-allow-origin': '*' } });
  });
  // An answer that no code expects
  const broken = (url: URL) => url.pathname.endsWith('/rpc/get_player_view');
  await page.route(broken, async route => route.fulfill({
    json: { room: { id: 'x', status: 'day' }, players: [], logs: [null], night_actions: [], votes: [], server_time: new Date().toISOString() },
    headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
  }));

  await expect(page.getByRole('heading', { name: 'The page tore' })).toBeVisible();
  await expect.poll(() => report).toMatchObject({ p_phase: 'day', p_message: expect.stringContaining('TypeError') });

  await page.unroute(broken);
  await page.getByRole('button', { name: 'Back to the game' }).click();
  await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible();
});
