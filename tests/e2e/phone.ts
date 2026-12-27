import { Browser, Page } from '@playwright/test';

/**
 * A phone of its own: other storage, so another anonymous user. Without live updates, the server
 * hangs up on it, as Supabase does above the number of connections in the plan.
 */
export async function openPhone(browser: Browser, name: string, path = '/', hasLiveUpdates = true) {
  const context = await browser.newContext();
  const refused = { count: 0 };
  if (!hasLiveUpdates) {
    await context.routeWebSocket(/\/realtime\/v1\//, socket => {
      refused.count += 1;
      void socket.close({ code: 1013 });
    });
  }
  await context.addInitScript(player => {
    localStorage.setItem('PW_LANGUAGE', 'en');
    localStorage.setItem('PW_PLAYER_NAME', player);
  }, name);
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(path);
  await page.locator('#player-name').fill(name);
  return { page, context, errors, refused };
}

export const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).first();
