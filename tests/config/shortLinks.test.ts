import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SHORT_LINKS, SOURCES } from '@/config/sources';

describe('the short links', () => {
  it('stand for sources that are counted', () => {
    const counted = new Map(SOURCES);
    for (const [, source] of SHORT_LINKS) expect(counted.get(source)).toBe(source);
  });

  it('are the redirects of the game', () => {
    const rules = readFileSync('public/_redirects', 'utf8').split('\n').filter(line => line.startsWith('/'));
    expect(rules).toEqual(SHORT_LINKS.flatMap(([path, source]) =>
      [`/${path}`, `/${path}/`].map(from => `${from} /?utm_source=${source} 302`)));
  });

  it('are left to the network by the service worker', () => {
    const denied = readFileSync('vite.config.js', 'utf8').match(/navigateFallbackDenylist: \[\/(.+)\/\]/)![1];
    const pattern = new RegExp(denied);
    for (const [path] of SHORT_LINKS) {
      for (const address of [`/${path}`, `/${path}/`, `/${path}?igsh=abc`]) expect(address).toMatch(pattern);
    }
    for (const address of ['/', '/?code=WOLF', '/xylophone']) expect(address).not.toMatch(pattern);
  });
});
