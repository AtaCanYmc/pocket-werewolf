import { renderText } from './renderText';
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
  return renderText(translations[language], language, keyPath, replacements);
}

const isSupported = (code: string | null | undefined): code is LanguageCode =>
  SUPPORTED_LANGUAGES.some(l => l.code === code);

/** The language the player chose, else the first supported browser language, else Turkish. */
export function detectLanguage(): LanguageCode {
  try {
    const chosen = localStorage.getItem('PW_LANGUAGE');
    if (isSupported(chosen)) return chosen;
  } catch {
    // Ignore storage restrictions
  }
  const preferred = [...(navigator.languages ?? []), navigator.language];
  for (const tag of preferred) {
    const code = tag?.slice(0, 2).toLowerCase();
    if (isSupported(code)) return code;
  }
  return 'tr';
}
