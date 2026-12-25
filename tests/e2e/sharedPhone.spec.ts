import { expect, test } from '@playwright/test';
import { button, openPhone } from './phone';

test('two people play on one phone, and each sees only their own role', async ({ browser }) => {
  const { page, errors } = await openPhone(browser, 'Ada');
  await page.locator('form').getByRole('button', { name: 'Create room' }).click();
  await button(page, 'Someone without a phone?').click();
  await page.getByRole('dialog').getByLabel('Their name').fill('Bora');
  await button(page, 'Add to the room').click();
  await expect(page.getByText(/^2 players/)).toBeVisible();
  await button(page, /^Fill \d+ seats with bots$/).click();
  await button(page, 'Start game').click();
  await expect(page.getByText('Tap to reveal')).toBeVisible();

  const passTo = async (name: string) => {
    await button(page, 'Pass the phone').click();
    await page.getByRole('dialog').getByRole('button', { name }).click();
    // Between the two there is nothing of either on the screen
    await expect(page.getByText('Tap to reveal')).toBeHidden();
    await button(page, `I am ${name}`).click();
    await expect(page.getByText(`${name} has the phone.`)).toBeVisible();
  };
  await passTo('Bora');
  await expect(page.getByText('Tap to reveal')).toBeVisible();
  await expect(button(page, 'Start night')).toBeHidden();

  // A reload asks who holds the phone, and goes on with the same person
  await page.reload();
  await button(page, 'I am Bora').click();
  await expect(page.getByText('Bora has the phone.')).toBeVisible();

  await passTo('Ada');
  await button(page, 'Start night').click();
  await expect(page.getByText('Night 1', { exact: true })).toBeVisible();
  await passTo('Bora');
  await expect(page.getByText('Night 1', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
