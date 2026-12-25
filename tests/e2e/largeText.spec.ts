import { expect, Page, test } from '@playwright/test';
import { openScene, Scene, SCENES } from './scenes';

// Text at 200%, set in the browser. Zooming in to 200% gives a page of the same shape.
test.use({
  serviceWorkers: 'block',
  contextOptions: { reducedMotion: 'reduce' },
  launchOptions: { args: ['--blink-settings=defaultFontSize=32'] }
});

const DIALOGS: Record<string, [Scene, string | RegExp]> = {
  'the deck': ['lobby', /^Rollen/],
  'the house rules': ['lobby', /^Hausregeln/],
  'the form for a guest': ['lobby', 'Jemand ohne Handy?'],
  'the invitation': ['lobby', /^Einladen/],
  'the menu of a game': ['day', 'Menü'],
  'the chat': ['day', /^Chat/],
  'the replay': ['end', 'Spiel noch einmal ansehen'],
  'the settings': ['menu', 'Einstellungen'],
  'the role guide': ['menu', 'Rollen'],
  'the record': ['menu', /^Meine Bilanz/]
};

/** Maximilian has no phone and plays on Ada's. The IDs are those of the scenes. */
const SHARED_PHONE = {
  room: { id: '00000000-0000-4000-8000-000000000000', code: 'WOLF', sessionId: '00000000-0000-4000-8000-000000000001' },
  active: 0,
  guests: [{ slot: 1, name: 'Maximilian', sessionId: '00000000-0000-4000-8000-000000000002', addedAt: Date.now() }]
};

const SIZES = [[320, 568], [390, 844], [844, 390]];

/** Nothing sticks out at the side, no text is cut off, and what to do next can be reached. */
async function expectNothingLost(page: Page) {
  const lost = await page.evaluate(async () => {
    await document.fonts.ready;
    const root = document.querySelector('dialog[open]') ?? document.querySelector('main')!;
    const name = (element: Element) => `${element.tagName} "${element.textContent?.slice(0, 30)}"`;
    return [...root.querySelectorAll('*')].flatMap(element => {
      const { left, right, width } = element.getBoundingClientRect();
      // Rows that scroll sideways may be wider
      if (!width || element.closest('svg, .sr-only, .overflow-x-auto')) return [];
      if (left < -1 || right > innerWidth + 1) return [`${name(element)} sticks out`];
      const isCut = getComputedStyle(element).overflow === 'hidden' && element.scrollWidth > element.clientWidth + 1;
      if (isCut && !element.matches('.woodcut-sun')) return [`${name(element)} is cut off`];
      const isWide = element.matches('.woodcut-body') && element.scrollWidth > element.clientWidth + 1;
      return isWide ? [`${name(element)} is wider than its page`] : [];
    });
  });
  expect(lost).toEqual([]);
}

for (const [width, height] of SIZES) {
  test.describe(`text at 200% on ${width} x ${height}`, () => {
    test.beforeEach(({ page }) => page.setViewportSize({ width, height }));

    for (const scene of SCENES) {
      test(scene, async ({ page }) => {
        await openScene(page, scene, 'de');
        await expectNothingLost(page);
        const last = page.locator('.woodcut-actions button').last();
        await last.scrollIntoViewIfNeeded();
        await expect(last).toBeInViewport({ ratio: 0.99 });
      });
    }

    test('an invitation', async ({ page }) => {
      await openScene(page, 'menu', 'de');
      await page.goto('/?code=WOLF');
      await expect(page.getByText('Du bist in den Raum WOLF eingeladen.')).toBeAttached();
      await expectNothingLost(page);
      const join = page.getByRole('button', { name: 'Raum beitreten' });
      await join.scrollIntoViewIfNeeded();
      await expect(join).toBeInViewport({ ratio: 0.99 });
    });

    test('a phone that two people share', async ({ page }) => {
      await page.addInitScript(guest => localStorage.setItem('PW_PHONE_SEATS', JSON.stringify(guest)), SHARED_PHONE);
      await openScene(page, 'day', 'de');
      await expectNothingLost(page);
      await page.getByRole('button', { name: 'Ich bin Ada' }).click();
      await page.getByRole('button', { name: 'Handy weitergeben' }).click();
      await expect(page.getByRole('dialog').getByRole('button', { name: 'Maximilian' })).toBeVisible();
      await expectNothingLost(page);
    });

    for (const [title, [scene, button]] of Object.entries(DIALOGS)) {
      test(title, async ({ page }) => {
        await openScene(page, scene, 'de');
        await page.getByRole('button', { name: button }).first().click();
        await expect(page.getByRole('dialog')).toBeVisible();
        await expectNothingLost(page);
        await expect(page.getByRole('dialog').getByRole('button', { name: 'Schließen' })).toBeInViewport({ ratio: 0.99 });
      });
    }
  });
}
