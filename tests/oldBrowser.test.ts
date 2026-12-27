import { readFileSync } from 'node:fs';
import { Linter } from 'eslint';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// The script in index.html, which runs before the app
const script = /<div id="root"><\/div>\s*<script>([\s\S]*?)<\/script>/.exec(readFileSync('index.html', 'utf8'))![1];

beforeEach(() => { document.body.innerHTML = '<div id="root"></div>'; });
afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

/** The script sees this instead of the real Object, which the test itself needs. */
const open = (object: object = Object) => new Function('Object', script)(object);
const openInOldBrowser = () => open({});

it('can be read by the oldest browsers', () => {
  expect(new Linter().verify(script, { languageOptions: { ecmaVersion: 5, sourceType: 'script' } })).toEqual([]);
});

it('leaves the page to the app in a browser that can run it', () => {
  open();
  expect(document.body.innerHTML).toBe('<div id="root"></div>');
});

it.each([['tr-TR', 'Tarayıcın'], ['en-US', 'Your browser'], ['de', 'Dein Browser'], ['fr-CA', 'Ton navigateur'], ['ja', 'Tarayıcın']])('tells an old browser in %s what to do instead of starting the app', (language, start) => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue(language);
  openInOldBrowser();
  expect(document.getElementById('root')).toBeNull();
  expect(document.querySelector('h1')!.textContent).toContain(start);
  expect(document.querySelector('p')!.textContent).not.toBe('');
});

it.each([
  ['refuses the storage', () => { throw new Error('denied'); }],
  ['has none', () => null]
])('tells a browser that %s how to allow it', (_, storage) => {
  vi.spyOn(window, 'localStorage', 'get').mockImplementation(storage as unknown as () => Storage);
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('en');
  open();
  expect(document.getElementById('root')).toBeNull();
  expect(document.querySelector('p')!.textContent).toContain('Allow cookies');
  vi.restoreAllMocks();
});

it('uses the language chosen in the game, and works without the storage', () => {
  localStorage.setItem('PW_LANGUAGE', 'de');
  openInOldBrowser();
  expect(document.documentElement.lang).toBe('de');

  document.body.innerHTML = '<div id="root"></div>';
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied'); });
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr');
  openInOldBrowser();
  expect(document.documentElement.lang).toBe('fr');
});
