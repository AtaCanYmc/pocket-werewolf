import type { LanguageCode } from '@/types/game';
import type { TranslationTree } from './translations';

export function renderText(dictionary: TranslationTree | undefined, language: LanguageCode, keyPath: string, replacements: Record<string, string | number> = {}): string {
  let current: string | TranslationTree | undefined = dictionary;
  for (const key of keyPath.split('.')) {
    current = typeof current === 'object' ? current[key] : undefined;
  }
  if (typeof current !== 'string') return keyPath;

  // Replace placeholders like {count}, {roles}, {players}, {round}
  // {players|player|players} is the word that fits the number of players in this language
  let formatted = current.replace(/\{(\w+)\|([^|}]+)\|([^}]+)\}/g, (_, param: string, one: string, other: string) =>
    new Intl.PluralRules(language).select(Number(replacements[param])) === 'one' ? one : other);
  for (const [param, val] of Object.entries(replacements)) {
    formatted = formatted.replaceAll(`{${param}}`, String(val));
  }
  return formatted;
}
