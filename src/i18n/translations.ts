import { LanguageCode, LanguageMeta } from '@/types/game';

/**
 * The languages of the app. Their texts are in `locales/`, one file each, and the
 * first screen waits only for the language in use. The service worker still caches
 * all of them in the background: a cached start must not depend on a file that a
 * later deploy has removed.
 */
export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  { code: 'en', name: 'English', flag: '🇬🇧' },
  { code: 'tr', name: 'Türkçe', flag: '🇹🇷' },
  { code: 'fr', name: 'Français', flag: '🇫🇷' },
  { code: 'de', name: 'Deutsch', flag: '🇩🇪' },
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

const isSupported = (code: string | null | undefined): code is LanguageCode =>
  SUPPORTED_LANGUAGES.some(l => l.code === code);

/** The language the player chose, else the browser's, else Turkish. */
export function detectLanguage(): LanguageCode {
  const chosen = localStorage.getItem('PW_LANGUAGE');
  if (isSupported(chosen)) return chosen;
  const browser = navigator.language?.slice(0, 2);
  return isSupported(browser) ? browser : 'tr';
}
