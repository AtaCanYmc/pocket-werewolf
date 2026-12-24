import { Browser, Page } from '@playwright/test';

/** A phone of its own: other storage, so another anonymous user. */
export async function openPhone(browser: Browser, name: string, path = '/') {
  const context = await browser.newContext();
  await context.addInitScript(player => {
    localStorage.setItem('PW_LANGUAGE', 'en');
    localStorage.setItem('PW_PLAYER_NAME', player);
  }, name);
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(path);
  await page.getByLabel('Player Name').fill(name);
  return { page, context, errors };
}

export const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).first();
