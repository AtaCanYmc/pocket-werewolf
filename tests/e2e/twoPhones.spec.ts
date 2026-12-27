import { Browser, expect, Page, test } from '@playwright/test';
import { button, openPhone } from './phone';

/** Chooses the last option, which is to pass, if this player still has to choose. */
async function passIfAsked(page: Page) {
  const options = page.locator('main button[aria-pressed]:enabled');
  if (await options.count() === 0 || await page.locator('main button[aria-pressed="true"]').count() > 0) return;
  await options.last().click();
}

/** Two phones in the lobby of the same room. The guest came by the invitation link. */
async function openRoom(browser: Browser, hasLiveUpdates = true) {
  const host = await openPhone(browser, 'Ada', '/', hasLiveUpdates);
  await host.page.locator('form').getByRole('button', { name: 'Create room' }).click();
  await expect(button(host.page, 'Start game')).toBeVisible();
  const code = await host.page.evaluate(() => JSON.parse(localStorage.getItem('PW_ACTIVE_ROOM')!).code as string);

  const guest = await openPhone(browser, 'Bora', `/?code=${code}`, hasLiveUpdates);
  await guest.page.locator('form').getByRole('button', { name: 'Enter room' }).click();
  await expect(guest.page.getByText('Ada').first()).toBeVisible();
  await expect(host.page.getByText('Bora').first()).toBeVisible();
  return { host, guest };
}

test('the deck follows the table until the host changes it', async ({ browser }) => {
  const { host, guest } = await openRoom(browser);
  const roles = (count: number) => expect(button(host.page, `Roles (${count})`)).toBeVisible();
  await roles(4);
  await button(host.page, 'Fill 4 seats with bots').click();
  await roles(6);
  await button(host.page, 'Add a bot').click();
  await roles(7);
  await expect(button(guest.page, 'Roles (7)')).toBeVisible();
  await button(host.page, /^Remove.*Bora/).click();
  await roles(6);

  await button(host.page, /^Roles/).click();
  await button(host.page, 'Add Cupid').click();
  await expect(button(host.page, /^Follow the table/)).toHaveAttribute('aria-pressed', 'false');
  await button(host.page, 'Close').click();
  await roles(7);
  await button(host.page, 'Add a bot').click();
  await expect(host.page.getByText('One for each player')).toBeVisible();
  await roles(7);
});

test('everyone gets a turn to speak before the discussion', async ({ browser }) => {
  const { host, guest } = await openRoom(browser);
  await button(host.page, /^House rules/).click();
  // Nobody dies, so both can speak
  await host.page.getByRole('switch', { name: /^Quiet First Night/ }).click();
  await host.page.getByRole('switch', { name: /^A Turn for Everyone/ }).click();
  await button(host.page, 'Close').click();
  await button(guest.page, 'I am ready').click();
  await button(host.page, /^Fill \d+ seats with bots$/).click();
  await button(host.page, 'Start game').click();
  await button(host.page, 'Start night').click();
  for (const { page } of [host, guest]) await expect(page.getByRole('heading', { name: 'The village sleeps' })).toBeVisible();
  await passIfAsked(host.page);
  await passIfAsked(guest.page);
  await button(host.page, 'Bring dawn').click();
  await button(host.page, 'Start day discussion').click();

  await expect(host.page.getByText('It is your turn to speak.')).toBeVisible();
  await expect(guest.page.getByText('Ada is speaking.')).toBeVisible();
  await expect(button(guest.page, 'I am done')).toBeHidden();
  await button(host.page, 'I am done').click();
  await expect(host.page.getByText('Bora is speaking.')).toBeVisible();
  await button(guest.page, 'I am done').click();
  for (const { page } of [host, guest]) await expect(page.getByText(/ speak(ing)?\.$/)).toBeHidden();
  await expect(button(host.page, 'Start the vote')).toBeVisible();
});

for (const hasLiveUpdates of [true, false]) test(`two phones and four bots play a game to the end ${hasLiveUpdates ? 'with' : 'without'} live updates`, async ({ browser }) => {
  const { host, guest } = await openRoom(browser, hasLiveUpdates);
  await button(host.page, /^House rules/).click();
  await button(host.page, /^One Night/).click();
  await button(host.page, 'Close').click();
  // A deck without the Hunter, whose shot would hold up the game
  await button(host.page, /^Roles/).click();
  await button(host.page, /\(6 Players\)/).click();
  await button(host.page, 'Close').click();
  await button(guest.page, 'I am ready').click();
  await button(host.page, /^Fill \d+ seats with bots$/).click();
  await button(host.page, 'Start game').click();

  for (const { page } of [host, guest]) await expect(page.getByText('Tap to reveal')).toBeVisible();
  await button(host.page, 'Start night').click();
  for (const { page } of [host, guest]) await expect(page.getByText('Night 1', { exact: true })).toBeVisible();

  // A phone that is reloaded in the middle of the night comes back to the same game
  await guest.page.reload();
  await expect(guest.page.getByText('Night 1', { exact: true })).toBeVisible();

  // The line at the top is there before the page of the night has loaded
  for (const { page } of [host, guest]) await expect(page.getByRole('heading', { name: 'The village sleeps' })).toBeVisible();
  await passIfAsked(host.page);
  await passIfAsked(guest.page);
  await button(host.page, 'Bring dawn').click();
  await button(host.page, 'Start day discussion').click();

  // What one phone writes, the other one reads. The dead write to a channel of their own.
  for (const { page } of [host, guest]) await button(page, /^Chat/).click();
  const chatBoxes = [host, guest].map(({ page }) => page.getByRole('textbox', { name: /message to the village|spirit realm/ }));
  await Promise.all(chatBoxes.map(box => expect(box).toBeVisible()));
  const hostIsAlive = await host.page.getByRole('textbox', { name: /message to the village/ }).isVisible();
  const [writer, reader] = hostIsAlive ? [host, guest] : [guest, host];
  const message = 'I was asleep all night';
  await writer.page.getByRole('textbox', { name: /message to the village/ }).fill(message);
  await button(writer.page, 'Send').click();
  await expect(reader.page.getByText(message)).toBeVisible();
  for (const { page } of [host, guest]) await button(page, 'Close').click();

  await button(host.page, 'Start the vote').click();
  for (const { page } of [host, guest]) await expect(page.getByRole('heading', { name: 'Who hangs?' })).toBeVisible();
  await passIfAsked(host.page);
  await passIfAsked(guest.page);
  await button(host.page, 'Tally votes').click();

  for (const { page, errors, refused } of [host, guest]) {
    await expect(page.getByRole('heading', { name: 'Who was who' })).toBeVisible();
    // A phone that only asks the server is still connected, so nothing should worry the player
    await expect(page.getByText('Connection lost. Reconnecting...')).toBeHidden();
    expect(errors).toEqual([]);
    expect(refused.count > 0).toBe(!hasLiveUpdates);
  }
});

test('a phone that loses its connection says so and catches up', async ({ browser }) => {
  const { host, guest } = await openRoom(browser);
  await guest.context.setOffline(true);
  const notice = guest.page.getByText('Connection lost. Reconnecting...');
  await expect(notice).toBeVisible({ timeout: 30_000 });

  await button(host.page, /^Fill \d+ seats with bots$/).click();
  await expect(host.page.getByText(/^6 players/)).toBeVisible();

  await guest.context.setOffline(false);
  await expect(notice).toBeHidden({ timeout: 40_000 });
  await expect(guest.page.getByText(/^6 players/)).toBeVisible();
});

test('the guest becomes the host when the phone of the host is gone', async ({ browser }) => {
  const { host, guest } = await openRoom(browser);
  await expect(button(guest.page, 'Start game')).toBeHidden();
  // Closing the browser says no goodbye, like a phone without battery
  await host.context.close();
  await expect(button(guest.page, 'Start game')).toBeVisible({ timeout: 60_000 });
});
