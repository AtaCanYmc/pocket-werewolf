// Takes the pictures of the README again: npm run docs:images
// Needs the browsers of the tests once: npx playwright install chromium webkit
// The pages are the real app. The game in them is the fixed one of tests/e2e/scenes.ts.
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium, devices, webkit } from '@playwright/test';
import { createServer, runnerImport } from 'vite';

const OUT = 'docs/images';
// The app only has to believe that there is a server; the scenes answer for it
process.env.VITE_SUPABASE_URL = 'https://readme.supabase.co';
process.env.VITE_SUPABASE_ANON_KEY = 'readme';

const phone = (engine, device) => ({ engine, options: { ...devices[device], deviceScaleFactor: 2, viewport: { width: 390, height: 844 } } });
const IPHONE = phone('webkit', 'iPhone 15');
const ANDROID = phone('chromium', 'Pixel 7');
const screen = (width, height, deviceScaleFactor = 1.5) => ({ engine: 'chromium', options: { viewport: { width, height }, deviceScaleFactor } });

/** [file, scene, device, on a TV] */
const PICTURES = [
  ['menu', 'menu', IPHONE],
  ['lobby', 'lobby', IPHONE],
  ['role', 'role', IPHONE],
  ['night', 'night', IPHONE],
  ['dawn', 'dawn', ANDROID],
  ['day', 'day', ANDROID],
  ['vote', 'voting', ANDROID],
  ['end', 'end', ANDROID],
  ['tablet', 'end', screen(820, 1180)],
  ['desktop', 'menu', screen(1280, 800)],
  // Not the lobby: its QR code would lead readers to a room of the real game
  ['tv', 'voting', screen(960, 540, 2), true]
];

const { openScene } = (await runnerImport('./tests/e2e/scenes.ts', { logLevel: 'error' })).module;
const server = await createServer({ logLevel: 'error', server: { port: 0 } });
await server.listen();
const browsers = { chromium: await chromium.launch(), webkit: await webkit.launch() };
const shots = {};

async function take([file, scene, { engine, options }, onTv = false]) {
  const context = await browsers[engine].newContext({
    ...options, baseURL: server.resolvedUrls.local[0], serviceWorkers: 'block', reducedMotion: 'reduce'
  });
  const page = await context.newPage();
  await openScene(page, scene, 'en', onTv);
  shots[file] = (await page.screenshot()).toString('base64');
  await context.close();
}

try {
  // The first page makes Vite prepare the packages, which reloads pages that are open meanwhile
  await take(PICTURES[0]);
  await Promise.all(PICTURES.slice(1).map(take));

  // Playwright writes no WebP, but Chromium does
  const page = await browsers.chromium.newPage();
  const toWebp = png => page.evaluate(async data => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
    canvas.getContext('2d').drawImage(image, 0, 0);
    return canvas.toDataURL('image/webp', 0.85).split(',')[1];
  }, png);
  for (const [file] of PICTURES) writeFileSync(`${OUT}/${file}.webp`, Buffer.from(await toWebp(shots[file]), 'base64'));

  // All devices at one table, in the colors of the banner
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.setContent(readFileSync('scripts/readme-devices.html', 'utf8').replace(/\{\{([\w-]+)\}\}/g, (_, file) => `data:image/png;base64,${shots[file]}`));
  await page.evaluate(() => Promise.all([...document.images].map(image => image.decode())));
  writeFileSync(`${OUT}/devices.webp`, Buffer.from(await toWebp((await page.screenshot()).toString('base64')), 'base64'));
  console.log(`Wrote ${PICTURES.length + 1} pictures to ${OUT}/`);
} finally {
  await Promise.all(Object.values(browsers).map(browser => browser.close()));
  await server.close();
}
