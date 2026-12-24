import { expect, Page, test } from '@playwright/test';
import { button, openPhone } from './phone';

/** The page itself never scrolls: what is below its end would be out of sight. */
async function expectToFit(page: Page, name: string) {
  await expect(button(page, name)).toBeVisible();
  const { bottom, height, hidden } = await button(page, name).evaluate(element => ({
    bottom: element.getBoundingClientRect().bottom,
    height: innerHeight,
    hidden: document.documentElement.scrollHeight - innerHeight
  }));
  expect(bottom, 'above the home bar').toBeLessThanOrEqual(height - 34);
  expect(hidden).toBe(0);
}

test('the installed app fits between the notch and the home bar', async ({ browser }) => {
  const { page, context } = await openPhone(browser, 'Ada');
  const devTools = await context.newCDPSession(page);
  // An iPhone reports these only to an installed app, not to a tab in Safari
  await devTools.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, bottom: 34 } });
  await page.locator('form').getByRole('button', { name: 'Create room' }).click();
  await expectToFit(page, 'Start game');
  // Older iPhones always show a white clock, so what is behind it stays dark
  await expect(page.locator('.woodcut')).toHaveCSS('border-top', '62px solid rgb(15, 26, 27)');
  await expect(page.locator('.woodcut-cut')).toBeHidden();
  await button(page, 'Menu').click();
  await expectToFit(page, 'Close');

  // Held sideways, the notch is beside the page
  await page.setViewportSize({ width: 844, height: 390 });
  await devTools.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 47, right: 47, bottom: 21 } });
  await expect.poll(() => button(page, 'Close').evaluate(element => innerWidth - element.getBoundingClientRect().right))
    .toBeGreaterThanOrEqual(47);
});
