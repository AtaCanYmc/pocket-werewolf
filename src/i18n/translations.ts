import { LanguageCode, LanguageMeta } from '@/types/game';

/**
 * The languages of the app. Their texts are in `locales/`, one file each, and the
 * first screen waits only for the language in use. The service worker still caches
 * all of them in the background: a cached start must not depend on a file that a
 * later deploy has removed.
 */
export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  { code: 'en', name: 'English' },
  { code: 'tr', name: 'Türkçe' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
];

export type TranslationTree = {
  [key: string]: string | TranslationTree;
};

const locales: Record<LanguageCode, () => Promise<{ default: TranslationTree }>> = {
  en: () => import('./locales/en'),
  tr: () => import('./locales/tr'),
  fr: () => import('./locales/fr'),
  de: () => import('./locales/de'),
};

/** The texts loaded so far. */
export const translations: Partial<Record<LanguageCode, TranslationTree>> = {};

export async function loadTranslations(language: LanguageCode): Promise<void> {
  translations[language] ??= (await locales[language]()).default;
}

/** The text under a key such as `lobby.title`, with its placeholders filled in. The key itself if there is none. */
export function translate(language: LanguageCode, keyPath: string, replacements: Record<string, string | number> = {}): string {
  let current: string | TranslationTree | undefined = translations[language];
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

const isSupported = (code: string | null | undefined): code is LanguageCode =>
  SUPPORTED_LANGUAGES.some(l => l.code === code);

/** The language the player chose, else the browser's, else Turkish. */
export function detectLanguage(): LanguageCode {
  try {
    const chosen = localStorage.getItem('PW_LANGUAGE');
    if (isSupported(chosen)) return chosen;
  } catch {
    // Ignore storage restrictions
  }
  const browser = navigator.language?.slice(0, 2);
  return isSupported(browser) ? browser : 'tr';
}
