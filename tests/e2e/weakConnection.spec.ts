import { expect, Page, test } from '@playwright/test';
import { openScene } from './scenes';

test.use({ serviceWorkers: 'block' });

/** Loses the first calls of a database function on their way, and counts all of them. */
async function lose(page: Page, name: string, lost: number, json: unknown = null) {
  const calls = { count: 0 };
  await page.route(`**/rpc/${name}`, route => {
    if (route.request().method() !== 'POST') return route.fallback();
    calls.count += 1;
    if (calls.count <= lost) return route.abort('connectionreset');
    return route.fulfill({ json, headers: { 'access-control-allow-origin': '*' } });
  });
  return calls;
}

test('a lost vote is sent again without another tap', async ({ page }) => {
  await openScene(page, 'voting', 'en');
  const calls = await lose(page, 'submit_vote', 1);
  await page.getByRole('button', { name: /^Bora/ }).click();
  await expect.poll(() => calls.count).toBe(2);
  await expect(page.getByRole('alert')).toBeHidden();
});

test('a message that could not be sent stays in the field', async ({ page }) => {
  await openScene(page, 'day', 'en');
  const calls = await lose(page, 'send_chat_message', 1);
  await page.getByRole('button', { name: /^Chat/ }).click();
  const field = page.getByRole('dialog').getByRole('textbox');
  await field.fill('I saw something');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible();
  await expect(field).toHaveValue('I saw something');
  await expect(page.getByRole('log').getByText('I saw something')).toBeHidden();
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(field).toHaveValue('');
  expect(calls.count).toBe(2);
});
