import { appendFile, cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { expect, Page, test } from '@playwright/test';

const TYPES: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json'
};

/** A website of its own with the built app, so that publishing a new version disturbs no other test. */
async function publishApp() {
  const folder = await mkdtemp(join(tmpdir(), 'pocket-werewolf-'));
  await cp('dist-e2e', folder, { recursive: true });
  const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url!, 'http://localhost');
    const file = pathname === '/' ? '/index.html' : pathname;
    try {
      const body = await readFile(join(folder, file));
      response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>(resolve => server.listen(0, 'localhost', resolve));
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}`,
    publishNewVersion: () => appendFile(join(folder, 'sw.js'), '\n// A new version\n'),
    close: async () => {
      server.closeAllConnections();
      server.close();
      await rm(folder, { recursive: true });
    }
  };
}

type Marked = Window & { oldPage?: boolean };
const isOldPage = (page: Page) => page.evaluate(() => Boolean((window as Marked).oldPage));

test('a new version waits for the end of the game', async ({ page }) => {
  const app = await publishApp();
  try {
    await page.addInitScript(() => localStorage.setItem('PW_LANGUAGE', 'en'));
    await page.goto(app.url);
    // Only a page that the installed app served has to wait for a new version
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
    await page.locator('form').getByRole('button', { name: 'Create room' }).click();
    await page.getByRole('button', { name: /^Fill \d+ seats with bots$/ }).click();
    await page.getByRole('button', { name: 'Start game' }).first().click();
    await expect(page.getByText('Tap to reveal')).toBeVisible();
    await page.evaluate(() => { (window as Marked).oldPage = true; });

    await app.publishNewVersion();
    // Ask again each time: a request can join a check that began before the new version was there
    await expect.poll(() => page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      await registration.update();
      return Boolean(registration.waiting);
    })).toBe(true);
    await page.waitForTimeout(2000); // Long enough for a reload that must not come
    expect(await isOldPage(page)).toBe(true);

    page.on('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('button', { name: /leave/i }).click();
    // The page may be loading just now
    await expect.poll(() => isOldPage(page).catch(() => true)).toBe(false);
    await expect(page.locator('form').getByRole('button', { name: 'Create room' })).toBeVisible();
  } finally {
    await app.close();
  }
});
