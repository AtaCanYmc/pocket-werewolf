import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { SOURCES } from '@/config/sources';

const GAME = 'https://pocketwerewolf.com.tr/';
const script = readFileSync('site/move.js', 'utf8').replace('(GAME_URL, SOURCES)', `(${JSON.stringify(GAME)}, ${JSON.stringify(SOURCES)})`);

/** Opens a page of the website at an address and gives back where its links lead. */
function open(address: string): string[] {
  window.history.replaceState({}, '', address);
  new Function(script)();
  document.dispatchEvent(new Event('DOMContentLoaded'));
  return [...document.querySelectorAll('a')].map(link => link.getAttribute('href')!);
}

const LINKS = [`${GAME}?utm_source=site`, '../tv/', '#roles', 'https://github.com/AtaCanYmc/pocket-werewolf', 'mailto:help@pocketwerewolf.com.tr'];

describe('the source of a visit to the website', () => {
  beforeEach(() => {
    document.body.innerHTML = LINKS.map(href => `<a href="${href}"></a>`).join('');
  });

  it('goes along to the game and to the other pages, and nowhere else', () => {
    const [game, page, ...others] = open('/roles/?utm_source=ig&fbclid=abc');
    expect(game).toBe(`${GAME}?utm_source=instagram`);
    expect(page).toBe(`${window.location.origin}/tv/?utm_source=instagram`);
    expect(others).toEqual(LINKS.slice(2));
  });

  it('stays "site" without a source from the list', () => {
    for (const address of ['/', '/?utm_source=<b>', '/?utm_source=constructor']) expect(open(address)).toEqual(LINKS);
  });
});
