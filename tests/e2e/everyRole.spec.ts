import { Browser, expect, Page, test } from '@playwright/test';
import { ROLES } from '../../src/config/roles';
import { RoleId } from '../../src/types/game';
import { button, openPhone } from './phone';

const NAMES = ['Ada', 'Bora', 'Cem', 'Deniz', 'Ece', 'Fikret', 'Gizem'];

// One role for each phone. Together the three decks hold every role.
const TWO_NIGHTS: RoleId[] = ['Werewolf', 'ShadowWolf', 'Jailer', 'Doctor', 'Witch', 'Survivor', 'SerialKiller'];
const LOVERS: RoleId[] = ['WhiteWolf', 'DreamWolf', 'Bodyguard', 'Mayor', 'Hunter', 'Cupid', 'Medium'];
const ONE_NIGHT: RoleId[] = ['AlphaWolf', 'Sorceress', 'KnowingMinion', 'BlindMinion', 'Seer', 'Jester', 'Villager'];

const ROLE_NAMES: Record<RoleId, string> = {
  Werewolf: 'Werewolf', Villager: 'Villager', Seer: 'Seer', Doctor: 'Doctor', Witch: 'Witch', Hunter: 'Hunter',
  Sorceress: 'Sorceress', BlindMinion: 'Blind Minion', KnowingMinion: 'Knowing Minion', DreamWolf: 'Dream Wolf',
  ShadowWolf: 'Shadow Wolf', AlphaWolf: 'Alpha Wolf', Jester: 'Jester', Survivor: 'Survivor', Bodyguard: 'Bodyguard', Mayor: 'Mayor',
  Medium: 'Medium', Cupid: 'Cupid', SerialKiller: 'Serial Killer', Jailer: 'Jailer', WhiteWolf: 'White Wolf'
};

interface Phone { name: string; page: Page; errors: string[] }
/** Who got which role */
type Cast = Record<RoleId, Phone>;

async function openVillage(browser: Browser): Promise<Phone[]> {
  const host = await openPhone(browser, NAMES[0]);
  await host.page.locator('form').getByRole('button', { name: 'Create room' }).click();
  await expect(button(host.page, 'Start game')).toBeVisible();
  const code = await host.page.evaluate(() => JSON.parse(localStorage.getItem('PW_ACTIVE_ROOM')!).code as string);
  const guests = await Promise.all(NAMES.slice(1).map(async name => {
    const guest = await openPhone(browser, name, `/?code=${code}`);
    await guest.page.locator('form').getByRole('button', { name: 'Enter room' }).click();
    await expect(button(guest.page, 'I am ready')).toBeVisible();
    return guest;
  }));
  // The deck grows with the table, so the host has to see everyone before changing it
  await expect(button(host.page, `Roles (${NAMES.length})`)).toBeVisible();
  return [host, ...guests].map(({ page, errors }, i) => ({ name: NAMES[i], page, errors }));
}

async function chooseDeck(host: Page, deck: RoleId[]) {
  await button(host, /^Roles/).click();
  const sheet = host.getByRole('dialog');
  // First what goes, then what comes: the host sees one role after the other change
  for (const isWanted of [false, true]) {
    for (const role of Object.keys(ROLE_NAMES) as RoleId[]) {
      if (deck.includes(role) !== isWanted) continue;
      const name = ROLE_NAMES[role];
      const add = host.getByRole('button', { name: `Add ${name}`, exact: true });
      const remove = host.getByRole('button', { name: `Remove ${name}`, exact: true });
      const count = sheet.getByRole('listitem').filter({ has: add }).getByRole('status');
      const wanted = Number(isWanted);
      for (let now = Number(await count.textContent()); now !== wanted; now += now < wanted ? 1 : -1) {
        await (now < wanted ? add : remove).click();
        await expect(count).toHaveText(String(now < wanted ? now + 1 : now - 1));
      }
    }
  }
  await button(host, 'Close').click();
}

async function chooseRules(host: Page, ...rules: RegExp[]) {
  await button(host, /^House rules/).click();
  for (const rule of rules) {
    await button(host, rule).click();
    await expect(button(host, rule)).toHaveAttribute('aria-pressed', 'true');
  }
  await button(host, 'Close').click();
}

/** Starts the game, lets everyone look at their role, and begins the night. */
async function deal(village: Phone[], deck: RoleId[]): Promise<Cast> {
  const host = village[0].page;
  await button(host, 'Start game').click();
  const cast: Partial<Cast> = {};
  await Promise.all(village.map(async phone => {
    const secret = phone.page.locator('.woodcut-secret');
    await expect(secret).toContainText('Tap to reveal');
    for (const role of deck) await expect(secret).not.toContainText(ROLE_NAMES[role]);
    await secret.click();
    await expect(secret).toContainText('Tap to hide');
    const shown = await secret.locator('.woodcut-title').textContent();
    cast[deck.find(role => ROLE_NAMES[role] === shown)!] = phone;
  }));
  expect(Object.keys(cast).sort()).toEqual([...deck].sort());
  return cast as Cast;
}

async function beginNight(village: Phone[]) {
  await button(village[0].page, 'Start night').click();
  await seeTitle(village, 'The village sleeps');
}

/** The line of a player, whatever stands behind the name */
const line = (phone: Phone, target: Phone | 'Pass') =>
  button(phone.page, new RegExp(`^${target === 'Pass' ? target : target.name}`));

async function choose(phone: Phone, target: Phone | 'Pass') {
  await line(phone, target).click();
  await expect(line(phone, target)).toHaveAttribute('aria-pressed', 'true');
}

const see = (phone: Phone, text: string | RegExp) => expect(phone.page.getByText(text).first()).toBeVisible();
const seeTitle = (phones: Phone[], name: string) =>
  Promise.all(phones.map(({ page }) => expect(page.getByRole('heading', { name })).toBeVisible()));
const seeSums = (...phones: Phone[]) => Promise.all(phones.map(phone => see(phone, 'You are asleep.')));

async function vote(village: Phone[], voters: Phone[], target: Phone) {
  await seeTitle(village, 'Who hangs?');
  await Promise.all(voters.map(voter => choose(voter, target)));
  await button(village[0].page, 'Tally votes').click();
}

/** The last page names the winner, and now everyone may know who was who. */
async function seeEnding(village: Phone[], cast: Cast, title: string, changed: Partial<Record<RoleId, string>> = {}) {
  await seeTitle(village, title);
  for (const { page, errors } of village) {
    const entries = page.locator('.woodcut-register').first().getByRole('listitem');
    for (const [role, player] of Object.entries(cast)) {
      const entry = new RegExp(`^${player.name}( \\(Deceased\\))?${(changed[role as RoleId] ?? ROLE_NAMES[role as RoleId]).replace(/[()]/g, '\\$&')}(Werewolf Team|Village Team|Independent)$`);
      await expect(entries.filter({ hasText: entry })).toHaveCount(1);
    }
    expect(errors).toEqual([]);
  }
}

test('the three decks hold every role', () => {
  expect([...new Set([...TWO_NIGHTS, ...LOVERS, ...ONE_NIGHT])].sort()).toEqual(Object.keys(ROLES).sort());
});

// The same seven phones play three games, as the local Supabase limits how many people sign in per hour
test('seven phones play every role', async ({ browser }) => {
  test.setTimeout(240_000);
  const village = await openVillage(browser);
  const host = village[0].page;
  const others = (...without: Phone[]) => village.filter(phone => !without.includes(phone));
  await chooseRules(host, /^No limit/);

  await test.step('Jailer, Doctor, Witch, Shadow Wolf, Survivor, Serial Killer', async () => {
    await chooseDeck(host, TWO_NIGHTS);
    const cast = await deal(village, TWO_NIGHTS);
    const { Werewolf, ShadowWolf, Jailer, Doctor, Witch, Survivor, SerialKiller } = cast;
    await beginNight(village);
    await seeSums(Survivor, Jailer);

    // The pack knows and hears each other
    await expect(line(Werewolf, ShadowWolf)).toContainText('Werewolf Ally');
    await button(Werewolf.page, /^Talk to the pack/).click();
    await Werewolf.page.getByRole('textbox').fill('The quiet one');
    await button(Werewolf.page, 'Send').click();
    await button(Werewolf.page, 'Close').click();
    await button(ShadowWolf.page, 'Talk to the pack (1)').click();
    await see(ShadowWolf, 'The quiet one');
    await button(ShadowWolf.page, 'Close').click();

    await choose(Werewolf, SerialKiller);
    await choose(ShadowWolf, SerialKiller);
    await choose(SerialKiller, Doctor);
    await choose(Doctor, Doctor);
    const rescue = button(Witch.page, new RegExp(`^Save ${SerialKiller.name}`));
    await rescue.click();
    await expect(rescue).toHaveAttribute('aria-pressed', 'true');
    await button(host, 'Bring dawn').click();

    await seeTitle(village, 'Nobody died');
    await button(host, 'Start day discussion').click();
    await seeTitle(village, 'Who is lying?');
    await button(Jailer.page, 'Choose tonight’s prisoner').click();
    const cell = Jailer.page.getByRole('dialog').getByRole('button', { name: new RegExp(`^${Doctor.name}`) });
    await cell.click();
    await expect(cell).toHaveAttribute('aria-pressed', 'true');
    await button(Jailer.page, 'Close').click();
    await see(Jailer, `Tonight’s prisoner: ${Doctor.name}`);
    await button(host, 'Start the vote').click();
    await vote(village, village, Werewolf);

    // A phone that still shows the vote would send the next choice as a vote
    await seeTitle(village, 'The village sleeps');
    await see(Werewolf, 'You have perished.');
    await choose(Werewolf, Jailer); // A guess that only this ghost sees
    await see(Witch, 'Whom do you poison tonight?');
    await expect(button(Witch.page, /^Save/)).toBeHidden();
    // The prisoner sleeps, and the pack cannot get to them
    await see(Doctor, 'You are in jail tonight.');
    await seeSums(Doctor);
    await choose(ShadowWolf, Doctor);
    await choose(Witch, ShadowWolf);
    await choose(SerialKiller, Jailer);
    await button(host, 'Bring dawn').click();

    // Both wolves are dead, but the village is not safe yet
    await seeTitle(village, 'Dead at dawn');
    await see(Doctor, 'Stabbed by the Serial Killer');
    await button(host, 'Start day discussion').click();
    await seeTitle(village, 'Who is lying?');
    await button(host, 'Start the vote').click();
    await vote(village, [Doctor, Witch, Survivor, SerialKiller], SerialKiller);

    await seeEnding(village, cast, 'The village wins');
    await see(Survivor, `Survived to the end and shares the win: ${Survivor.name}`);
    await button(host, 'Lobby').click();
  });

  await test.step('White Wolf, Bodyguard, Cupid, Mayor, Medium, Dream Wolf, Hunter', async () => {
    await chooseDeck(host, LOVERS);
    const cast = await deal(village, LOVERS);
    const { WhiteWolf, DreamWolf, Bodyguard, Mayor, Hunter, Cupid, Medium } = cast;
    await beginNight(village);
    await seeSums(DreamWolf, Mayor, Hunter, Medium);
    await choose(WhiteWolf, Mayor);
    await choose(Bodyguard, Mayor);
    await line(Cupid, Mayor).click();
    await line(Cupid, Medium).click();
    await button(Cupid.page, 'Link the two').click();
    await see(Cupid, 'fall in love at dawn');
    await button(host, 'Bring dawn').click();

    await seeTitle(village, 'Dead at dawn');
    await expect(village[0].page.getByRole('listitem')).toHaveCount(1);
    await expect(village[0].page.getByRole('listitem')).toContainText(Bodyguard.name);
    await see(Mayor, `You and ${Medium.name} are in love.`);
    await see(Medium, `You and ${Mayor.name} are in love.`);
    await expect(Hunter.page.getByText('are in love')).toBeHidden();
    await button(host, 'Start day discussion').click();
    await seeTitle(village, 'Who is lying?');

    // The Medium hears the dead, everyone else does not
    for (const { page } of [Bodyguard, Medium, Hunter]) await button(page, /^Chat/).click();
    await Bodyguard.page.getByRole('textbox', { name: /spirit realm/ }).fill('It was dark');
    await button(Bodyguard.page, 'Send').click();
    await see(Medium, 'It was dark');
    // What the living write comes later, so the Hunter would have the message of the dead by now
    await Medium.page.getByRole('textbox').fill('I hear a voice');
    await button(Medium.page, 'Send').click();
    await see(Hunter, 'I hear a voice');
    await expect(Hunter.page.getByText('It was dark')).toBeHidden();
    for (const { page } of [Bodyguard, Medium, Hunter]) await button(page, 'Close').click();

    Mayor.page.once('dialog', dialog => dialog.accept());
    await button(Mayor.page, 'Come forward').click();
    for (const phone of village) await expect(line(phone, Mayor)).toContainText('Mayor · 2 votes');
    await button(host, 'Start the vote').click();
    await seeTitle(village, 'Who hangs?');
    await choose(Mayor, WhiteWolf);
    await expect(line(Hunter, WhiteWolf)).toContainText('Votes: 2');
    await vote(village, others(Bodyguard, Mayor), WhiteWolf);

    await seeTitle(village, 'The village sleeps');
    // The first wolf is dead, so the Dream Wolf wakes up. Cupid's work is done.
    await see(DreamWolf, 'Which villager do you wish to hunt tonight?');
    await seeSums(Cupid);
    await choose(DreamWolf, Hunter);
    await button(host, 'Bring dawn').click();
    await seeTitle(village, 'The last shot');
    await see(Medium, 'The Hunter has fallen');
    await line(Hunter, DreamWolf).click();

    await seeEnding(village, cast, 'The village wins');
    await button(host, 'Lobby').click();
  });

  await test.step('Alpha Wolf, Sorceress, both Minions, Jester', async () => {
    await chooseDeck(host, ONE_NIGHT);
    await chooseRules(host, /^One Night/);
    const cast = await deal(village, ONE_NIGHT);
    const { AlphaWolf, Sorceress, KnowingMinion, BlindMinion, Seer, Jester, Villager } = cast;
    await see(KnowingMinion, `Known Werewolves: ${AlphaWolf.name}`);
    await expect(BlindMinion.page.locator('.woodcut-secret')).not.toContainText(AlphaWolf.name);
    await beginNight(village);
    await seeSums(KnowingMinion, BlindMinion, Jester, Villager);
    await choose(AlphaWolf, Villager);
    const turn = button(AlphaWolf.page, `Turn ${Villager.name} instead of killing them`);
    await turn.click();
    await expect(turn).toHaveAttribute('aria-pressed', 'true');
    await line(Sorceress, Seer).click();
    await see(Sorceress, `${Seer.name} is the Seer`);
    await line(Seer, AlphaWolf).click();
    await see(Seer, `${AlphaWolf.name} is on the side of the wolves`);
    await button(host, 'Bring dawn').click();

    // Nobody died, and only the one who was turned knows why
    await seeTitle(village, 'Nobody died');
    await see(Villager, 'An Alpha Wolf turned you');
    for (const { page } of others(Villager)) await expect(page.getByText('An Alpha Wolf turned you')).toBeHidden();
    await button(host, 'Start day discussion').click();
    await seeTitle(village, 'Who is lying?');
    await button(host, 'Start the vote').click();
    await vote(village, village, Jester);
    await seeEnding(village, cast, 'The Jester wins', { Villager: 'Werewolf (was: Villager)' });
    await see(Jester, `${Jester.name} wanted to be executed all along`);
  });
});
