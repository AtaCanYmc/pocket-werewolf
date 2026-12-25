import { expect, Page, test } from '@playwright/test';
import { openScene, SCENES } from './scenes';

test.use({ serviceWorkers: 'block', isMobile: false, deviceScaleFactor: 1, contextOptions: { reducedMotion: 'reduce' } });

/** Everything is on the screen, and no text is at the edge that some TVs cut off. */
async function expectToFit(page: Page) {
  // Nobody scrolls a TV
  const body = await page.locator('.woodcut-body').evaluate(e => ({
    hidden: e.scrollHeight - e.clientHeight, wide: e.scrollWidth - e.clientWidth
  }));
  expect(body).toEqual({ hidden: 0, wide: 0 });

  // Some TVs cut off the edge of the picture
  const cutOff = await page.locator('.woodcut').evaluate(woodcut => [...woodcut.querySelectorAll('*')].filter(e => {
    const box = e.getBoundingClientRect();
    const isText = [...e.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
    if (!isText || box.width <= 1) return false;
    const range = document.createRange();
    range.selectNodeContents(e);
    const { left, right, top, bottom } = range.getBoundingClientRect();
    const [x, y] = [innerWidth * 0.05 - 1, innerHeight * 0.05 - 1];
    return left < x || right > innerWidth - x || top < y || bottom > innerHeight - y;
  }).map(e => e.textContent));
  expect(cutOff).toEqual([]);
}

// Android TV lays out pages at 960 x 540, whatever the TV can show
for (const [width, height] of [[1920, 1080], [1280, 720], [960, 540]]) {
  for (const language of ['tr', 'en', 'de', 'fr'] as const) {
    test(`a TV that waits for a room fits at ${width} x ${height} in ${language}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openScene(page, 'menu', language);
      await page.route(/\/rpc\/offer_tv$/, route => route.fulfill({ json: 'WMQ8WM', headers: { 'access-control-allow-origin': '*' } }));
      await page.goto('/?tv');
      const code = (await page.locator('.woodcut-tv-qr').boundingBox())!;
      expect(code.height, 'large enough to scan from the sofa').toBeGreaterThan(height * 0.3);
      if (process.env.OUT) await page.screenshot({ path: `${process.env.OUT}/tv-waiting-${language}-${width}.png` });
      await expectToFit(page);
      const inColumn = await page.locator('.woodcut-tv > section').evaluate(e => e.scrollWidth <= e.clientWidth);
      expect(inColumn, 'the code stays clear of the words beside it').toBe(true);
    });
  }

  for (const scene of SCENES.filter(s => s !== 'menu')) for (const seats of [8, 16]) {
    test(`the TV shows the whole ${scene} page with ${seats} players at ${width} x ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openScene(page, scene, 'de', true, seats - 8);
      await expect(page.locator('.woodcut-tv-people > li')).toHaveCount(seats);

      // The real address is longer than the one of the test server
      if (scene === 'lobby') await page.locator('.woodcut-tv > section > p').last().evaluate((line, address) => {
        line.textContent = line.textContent!.replace(address, 'pocketwerewolf.atacanymc.com.tr');
      }, new URL(page.url()).host);
      if (scene === 'lobby') {
        const code = (await page.locator('.woodcut-tv-qr').boundingBox())!;
        expect(code.width).toBeCloseTo(code.height, 0);
        expect(code.height, 'large enough to scan from the sofa').toBeGreaterThan(height * 0.3);
      }

      if (process.env.OUT) await page.screenshot({ path: `${process.env.OUT}/tv-${scene}-${seats}-${width}.png` });

      await expectToFit(page);

      // The Seer's own phone knows both of these
      if (scene !== 'end') await expect(page.getByText(/Seherin|Werwolf$/)).toHaveCount(0);
    });
  }
}
