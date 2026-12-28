/**
 * Opens the game that was just deployed in a real browser: node scripts/checkLive.mjs <address> <folder of the build>
 * A server can answer with a page that stays empty, which no check of its status notices.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const [address, folder] = process.argv.slice(2);
const entry = /assets\/index-[\w-]+\.js/.exec(readFileSync(join(folder, 'index.html'), 'utf8'))?.[0];
if (!address || !entry) throw new Error('Usage: node scripts/checkLive.mjs <address> <folder of the build>');

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// The new version can take a moment to arrive everywhere (HTML and hashed entry bundle).
const entryUrl = new URL(entry, address.endsWith('/') ? address : `${address}/`).href;
for (let attempt = 1; ; attempt++) {
  const html = await fetch(address, { cache: 'no-store' }).then(answer => answer.text()).catch(() => '');
  const asset = html.includes(entry)
    ? await fetch(entryUrl, { cache: 'no-store' }).catch(() => null)
    : null;
  if (asset?.ok && /javascript/i.test(asset.headers.get('content-type') ?? '')) break;
  if (attempt === 12) throw new Error(`${address} does not serve ${entry} after two minutes.`);
  await wait(10_000);
}

const browser = await chromium.launch();
const errors = [];
try {
  for (let attempt = 1; attempt <= 2; attempt++) {
    errors.length = 0;
    const context = await browser.newContext({ locale: 'en-US', serviceWorkers: 'block' });
    // This is no visit of a player
    await context.route(/posthog\.com/, route => route.abort());
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(`pageerror: ${error.message}`));
    page.on('requestfailed', req => {
      if (!/posthog\.com/.test(req.url())) errors.push(`requestfailed: ${req.url()} (${req.failure()?.errorText ?? 'unknown'})`);
    });
    page.on('response', res => {
      if (res.status() >= 400 && !/posthog\.com/.test(res.url())) errors.push(`http ${res.status()}: ${res.url()}`);
    });
    page.on('console', msg => {
      if (msg.type() === 'error' && !/posthog\.com|ERR_FAILED/.test(msg.text())) errors.push(`console: ${msg.text()}`);
    });

    try {
      await page.goto(address, { waitUntil: 'domcontentloaded' });
      // The form is a part of its own that loads after the tap. Nothing is sent to the database.
      await page.getByRole('button', { name: 'Create Room' }).first().click({ timeout: 30_000 });
      await page.getByRole('textbox').first().waitFor({ timeout: 30_000 });
      if (errors.length > 0) throw new Error('The page opened, but with errors.');
      console.log(`${address} works with ${entry}.`);
      break;
    } catch (error) {
      const title = await page.title().catch(() => '');
      await context.close();
      if (attempt < 2) {
        await wait(5_000);
        continue;
      }
      console.error(`::error::${address} does not work (title: ${title || 'empty'}). Errors on the page: ${errors.join('; ') || 'none'}`);
      throw error;
    } finally {
      await context.close().catch(() => {});
    }
  }
} finally {
  await browser.close();
}
