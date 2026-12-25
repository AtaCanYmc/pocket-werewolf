import { expect, test } from '@playwright/test';
import { button, openPhone } from './phone';

test('a host puts the room on a TV, by scanning or by typing the code', async ({ browser }) => {
  const openTv = async () => {
    const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
    await page.addInitScript(() => localStorage.setItem('PW_LANGUAGE', 'en'));
    await page.goto('/?tv');
    const code = page.locator('.woodcut-tv-code');
    await expect(code).toHaveText(/^[2-9A-Z]{6}$/);
    return { page, code: await code.innerText() };
  };

  const { page: phone, errors } = await openPhone(browser, 'Ada');
  await phone.locator('form').getByRole('button', { name: 'Create room' }).click();
  await button(phone, 'Invite').click();
  const roomCode = (await phone.locator('.woodcut-code').innerText()).slice(-4);

  // Typed into the invitation page of the room
  const first = await openTv();
  await button(phone, 'Show on a TV').click();
  await phone.getByLabel('Code on the TV').fill('AAAAAA');
  await button(phone, 'Open the room on the TV').click();
  await expect(phone.getByText('No TV is waiting with this code.')).toBeVisible();
  await phone.getByLabel('Code on the TV').fill(first.code.toLowerCase());
  await button(phone, 'Open the room on the TV').click();
  await expect(phone.getByRole('dialog')).toBeHidden();
  await expect(first.page.locator('.woodcut-tv-code')).toContainText(roomCode);
  await expect(first.page.locator('.woodcut-tv-people > li')).toHaveText([/Ada/]);

  // Scanned: the camera opens the address, and the phone returns to its room
  const second = await openTv();
  await phone.goto(`/?tv=${second.code}`);
  await button(phone, 'Open the room on the TV').click();
  await expect(second.page.locator('.woodcut-tv-code')).toContainText(roomCode);
  expect(phone.url()).not.toContain('tv=');

  // A TV finds its room again after a power cut
  await second.page.reload();
  await expect(second.page.locator('.woodcut-tv-code')).toContainText(roomCode);
  expect(errors).toEqual([]);
});
