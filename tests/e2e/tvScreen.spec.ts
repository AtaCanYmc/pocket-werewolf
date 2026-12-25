import { expect, test } from '@playwright/test';
import { openScene, SCENES } from './scenes';

test.use({ serviceWorkers: 'block', isMobile: false, deviceScaleFactor: 1, contextOptions: { reducedMotion: 'reduce' } });

for (const [width, height] of [[1920, 1080], [1280, 720]]) {
  for (const scene of SCENES.filter(s => s !== 'menu')) for (const seats of [8, 16]) {
    test(`the TV shows the whole ${scene} page with ${seats} players at ${width} x ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openScene(page, scene, 'de', true, seats - 8);
      await expect(page.locator('.woodcut-tv-people > li')).toHaveCount(seats);

      if (process.env.OUT) await page.screenshot({ path: `${process.env.OUT}/tv-${scene}-${seats}-${width}.png` });

      // Nobody scrolls a TV
      const body = await page.locator('.woodcut-body').evaluate(e => ({
        hidden: e.scrollHeight - e.clientHeight, wide: e.scrollWidth - e.clientWidth
      }));
      expect(body).toEqual({ hidden: 0, wide: 0 });

      // The Seer's own phone knows both of these
      if (scene !== 'end') await expect(page.getByText(/Seherin|Werwolf$/)).toHaveCount(0);
    });
  }
}
