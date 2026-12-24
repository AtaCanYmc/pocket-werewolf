import { describe, expect, it } from 'vitest';
import { translations } from '@/i18n/translations';

/** Every text in a locale by its dotted key. */
function flatten(node: object, prefix = ''): Record<string, string> {
  return Object.assign({}, ...Object.entries(node).map(([key, value]) =>
    typeof value === 'string' ? { [prefix + key]: value } : flatten(value, `${prefix}${key}.`)));
}
const placeholders = (text: string) => (text.match(/\{+\w+\}+/g) ?? []).sort();

const english = flatten(translations.en!);

describe.each(['tr', 'fr', 'de'] as const)('translations: %s', (locale) => {
  const texts = flatten(translations[locale]!);

  it('has the same keys as English', () => {
    expect(Object.keys(texts).sort()).toEqual(Object.keys(english).sort());
  });

  it('uses the same placeholders as English', () => {
    for (const [key, text] of Object.entries(texts)) {
      expect([key, placeholders(text)]).toEqual([key, placeholders(english[key] ?? '')]);
    }
  });
});

it('writes placeholders as {name}, which is what t() replaces', () => {
  expect(Object.values(english).filter(text => text.includes('{{'))).toEqual([]);
});

it('has no emojis: the woodcut pages use the signs in src/woodcut/Sign.tsx', () => {
  const texts = Object.values(translations).flatMap(tree => Object.values(flatten(tree!)));
  expect(texts.filter(text => /\p{Extended_Pictographic}/u.test(text))).toEqual([]);
});
