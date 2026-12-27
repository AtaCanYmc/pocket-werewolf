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

// The new version can take a moment to arrive everywhere
for (let attempt = 1; ; attempt++) {
  const page = await fetch(address, { cache: 'no-store' }).then(answer => answer.text()).catch(error => String(error));
  if (page.includes(entry)) break;
  if (attempt === 12) throw new Error(`${address} does not serve ${entry} after two minutes.`);
  await wait(10_000);
}

const browser = await chromium.launch();
const errors = [];
try {
  const context = await browser.newContext({ locale: 'en-US', serviceWorkers: 'block' });
  // This is no visit of a player
  await context.route(/posthog\.com/, route => route.abort());
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));

  await page.goto(address);
  // The form is a part of its own that loads after the tap. Nothing is sent to the database.
  await page.getByRole('button', { name: 'Create Room' }).first().click({ timeout: 30_000 });
  await page.getByRole('textbox').first().waitFor({ timeout: 30_000 });
  if (errors.length > 0) throw new Error('The page opened, but with errors.');
  console.log(`${address} works with ${entry}.`);
} catch (error) {
  console.error(`::error::${address} does not work. Errors on the page: ${errors.join(', ') || 'none'}`);
  throw error;
} finally {
  await browser.close();
}
