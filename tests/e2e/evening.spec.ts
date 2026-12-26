import { expect, Page, test } from '@playwright/test';
import { button, openPhone } from './phone';

/** Passes at night or in a vote, if this player is asked. The dead are not. */
async function passIfAsked(page: Page) {
  const options = page.locator('main button[aria-pressed]:enabled');
  if (await options.count() > 0) await options.last().click();
}

/** From the role to the last page of a One Night game */
async function playToTheEnd(page: Page) {
  await button(page, 'Start night').click();
  await expect(page.getByRole('heading', { name: 'The village sleeps' })).toBeVisible();
  await passIfAsked(page);
  await button(page, 'Bring dawn').click();
  await button(page, 'Start day discussion').click();
  await button(page, 'Start the vote').click();
  await expect(page.getByRole('heading', { name: 'Who hangs?' })).toBeVisible();
  await passIfAsked(page);
  await button(page, 'Tally votes').click();
  await expect(page.getByRole('heading', { name: 'Who was who' })).toBeVisible();
}

test('two games in one room make a story of the evening', async ({ browser }) => {
  const { page, errors } = await openPhone(browser, 'Ada');
  await page.locator('form').getByRole('button', { name: 'Create room' }).click();
  await button(page, /^House rules/).click();
  await button(page, /^One Night/).click();
  await button(page, 'Close').click();
  // A deck without the Hunter, whose shot would hold up the game
  await button(page, /^Roles/).click();
  await button(page, /\(6 Players\)/).click();
  await button(page, 'Close').click();
  await button(page, /^Fill \d+ seats with bots$/).click();
  await button(page, 'Start game').click();

  await playToTheEnd(page);
  const open = button(page, 'Tell the story of the evening');
  await expect(open).toBeHidden();
  await button(page, 'Rematch').click();
  await playToTheEnd(page);

  await open.click();
  const story = page.getByRole('dialog', { name: 'Story of the evening' });
  await expect(story.getByRole('heading', { name: /^Game \d: / })).toHaveCount(2);
  await expect(story.getByText('Games played: 2')).toHaveCount(1);
  await expect(story.getByRole('link', { name: 'Save' })).toBeVisible();
  expect(errors).toEqual([]);
});
