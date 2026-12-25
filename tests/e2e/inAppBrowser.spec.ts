import { expect, test } from '@playwright/test';
import { openScene } from './scenes';

// Only the user agent of the apps. Whether a real app lets go of a link shows on a phone alone.
const AGENTS = {
  'Instagram on an iPhone': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22F76 Instagram 400.0.0.29.70 (iPhone15,4; iOS 18_5; tr_TR)',
  'TikTok on Android': 'Mozilla/5.0 (Linux; Android 15; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36 musical_ly_2024008030 BytedanceWebview/d8a21c6'
};

for (const [app, userAgent] of Object.entries(AGENTS)) {
  test.describe(app, () => {
    test.use({ userAgent, serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

    for (const language of ['en', 'tr', 'de', 'fr'] as const) {
      test(`the notice fits a small phone and leaves room to play (${language})`, async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 640 });
        await openScene(page, 'menu', language);
        await expect(page.locator('.woodcut-aside')).toBeVisible();
        await expect(page.locator('.woodcut-form [data-main]')).toBeInViewport({ ratio: 1 });
        for (const target of await page.locator('.woodcut-aside :is(a, button)').all()) {
          expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      });
    }

    test('stays away after "Stay here", also after a reload', async ({ page }) => {
      await openScene(page, 'menu', 'en');
      await page.getByRole('button', { name: 'Stay here' }).click();
      await expect(page.locator('.woodcut-aside')).toBeHidden();
      await page.reload();
      await expect(page.locator('.woodcut-form')).toBeVisible();
      await expect(page.locator('.woodcut-aside')).toBeHidden();
    });

    test('is not there during a game', async ({ page }) => {
      for (const scene of ['lobby', 'night'] as const) {
        await openScene(page, scene, 'en');
        await expect(page.locator('.woodcut-aside')).toHaveCount(0);
      }
    });
  });
}
