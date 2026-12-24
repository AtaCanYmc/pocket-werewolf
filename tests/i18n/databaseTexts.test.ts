import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { translations } from '@/i18n/translations';
import { GameLog } from '@/types/game';
import { translateError } from '@/utils/errors';
import { describeLog } from '@/utils/gameEvents';

const schema = readFileSync('supabase/schema.sql', 'utf8');
const client = readFileSync('src/lib/supabase.ts', 'utf8');
const matches = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map((m) => m[1]);

/** A minimal t() for Turkish. */
function t(path: string, replacements: Record<string, string | number> = {}): string {
  let node: unknown = translations.tr;
  for (const key of path.split('.')) node = (node as Record<string, unknown> | undefined)?.[key];
  if (typeof node !== 'string') return path;
  return Object.entries(replacements).reduce((text, [k, v]) => text.replaceAll(`{${k}}`, String(v)), node);
}
const log = (event: GameLog['event']): GameLog =>
  ({ id: '1', room_id: 'r', round: 2, type: 'info', message: 'English text', event });

describe('texts from the database', () => {
  it('has a translation for exactly the events the database logs', () => {
    const logged = new Set(matches(schema, /jsonb_build_object\('key', '(\w+)'/g));
    expect(Object.keys(translations.en!.events).sort()).toEqual([...logged].sort());
  });

  it('has a translation for every error the database and the client throw', () => {
    const thrown = [
      ...matches(schema, /RAISE EXCEPTION '([^']+)'/g).filter((text) => !text.includes('%')),
      ...matches(schema, /jsonb_build_object\('error', '([^']+)'/g),
      ...matches(client, /throw new Error\('([^']+)'/g)
    ];
    expect(thrown.length).toBeGreaterThan(20);
    const known = Object.values(translations.en!.errors);
    expect(thrown.filter((text) => !known.includes(text))).toEqual([]);
  });

  it('shows an event in the language of the player, with the role only if revealed', () => {
    expect(describeLog(log({ key: 'nightFalls' }), t)).toMatch(/^2\. gece/);
    expect(describeLog(log({ key: 'executed', player: 'Ada', role: 'Werewolf' }), t)).toContain('Ada (Kurtadam) infaz');
    expect(describeLog(log({ key: 'executed', player: 'Ada', role: null }), t)).toContain('Ada infaz');
  });

  it('falls back to the stored text for old logs and unknown events', () => {
    expect(describeLog(log(null), t)).toBe('English text');
    expect(describeLog(log({ key: 'fromTheFuture' }), t)).toBe('English text');
  });

  it('translates known errors and keeps the others', () => {
    expect(translateError('Voting is not open.', t)).toBe('Oylama açık değil.');
    expect(translateError('Something else', t)).toBe('Something else');
  });
});
