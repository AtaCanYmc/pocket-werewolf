import { expect, test } from '@playwright/test';
import type { AxeResults } from 'axe-core';
import { openScene, SCENES } from './scenes';

// The service worker would answer instead of the fixed data
test.use({ serviceWorkers: 'block', deviceScaleFactor: 1, contextOptions: { reducedMotion: 'reduce' } });

// German has the longest words, so it gets the narrowest phone
const PHONES = [
  { width: 320, height: 568, language: 'de' },
  { width: 390, height: 844, language: 'en' },
  { width: 1280, height: 800, language: 'tr' }
] as const;

for (const { width, height, language } of PHONES) {
  for (const scene of SCENES) {
    test(`${scene} at ${width} px looks as before`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openScene(page, scene, language);
      await expect(page).toHaveScreenshot(`${scene}-${width}.png`);
    });
  }
}

/** jsdom, where the other axe tests run, knows no colors and sizes. */
for (const scene of SCENES) {
  test(`${scene} has no accessibility problem in a real browser`, async ({ page }) => {
    await openScene(page, scene, 'en');
    await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
    const { violations } = await page.evaluate(() =>
      (window as unknown as { axe: { run: () => Promise<AxeResults> } }).axe.run());
    expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`)).toEqual([]);
  });
}
