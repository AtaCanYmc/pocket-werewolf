import { expect, test } from '@playwright/test';
import { openScene } from './scenes';

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

for (const [width, height] of [[360, 640], [390, 844], [430, 932]]) {
  test.describe(`on a phone of ${width} x ${height}`, () => {
    test.beforeEach(({ page }) => page.setViewportSize({ width, height }));

    test('an open role card shows how to close it', async ({ page }) => {
      await openScene(page, 'role', 'tr');
      await expect(page.locator('.woodcut-secret u')).toBeInViewport({ ratio: 1 });
    });

    test('the chat shows every emoji', async ({ page }) => {
      await openScene(page, 'day', 'en');
      await page.getByRole('button', { name: /^Chat/ }).click();
      for (const emoji of await page.locator('.woodcut-emojis button').all()) await expect(emoji).toBeInViewport({ ratio: 1 });
      await expect(page.locator('.woodcut-emojis button')).toHaveCount(8);
    });

    test('a house rule says On or Off beside its text', async ({ page }) => {
      await openScene(page, 'lobby', 'en');
      await page.getByRole('button', { name: /^House rules/ }).click();
      const rules = page.getByRole('switch');
      await expect(rules.first()).toBeVisible();
      const below = await rules.evaluateAll(all => all
        .filter(rule => rule.lastElementChild!.getBoundingClientRect().top >= rule.firstElementChild!.getBoundingClientRect().bottom)
        .map(rule => rule.textContent));
      expect(below).toEqual([]);
    });
  });
}
