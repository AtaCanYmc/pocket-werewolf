import type { LanguageCode } from '@/types/game';

/** A page of the website. It is in Turkish at its root, and in the other languages one level below. */
export const websiteUrl = (language: LanguageCode, page: 'setup' | 'privacy') =>
  `https://about.pocketwerewolf.com.tr/${language === 'tr' ? '' : `${language}/`}${page}/`;
