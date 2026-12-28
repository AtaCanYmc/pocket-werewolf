import React, { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from 'react';
import { detectLanguage, loadTranslations, SUPPORTED_LANGUAGES, translate } from '@/i18n/translations';
import { LanguageCode, LanguageMeta } from '@/types/game';

interface LanguageContextValue {
  language: LanguageCode;
  setLanguage: (langCode: LanguageCode) => Promise<void>;
  t: (keyPath: string, replacements?: Record<string, string | number>) => string;
  languages: LanguageMeta[];
  currentLanguageMeta: LanguageMeta;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(detectLanguage);
  // The last language asked for, in case an earlier one finishes loading later
  const wanted = useRef(language);

  // Screen readers and browser translation rely on the document language
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = async (langCode: LanguageCode) => {
    wanted.current = langCode;
    try {
      await loadTranslations(langCode);
    } catch {
      return; // Offline and never loaded: stay with the language that works
    }
    if (wanted.current !== langCode) return;
    setLanguageState(langCode);
    try {
      localStorage.setItem('PW_LANGUAGE', langCode);
    } catch {
      // Ignore storage restrictions
    }
  };

  // Translation helper function `t('section.key', { param: 'val' })`
  const t = useCallback((keyPath: string, replacements: Record<string, string | number> = {}): string => {
    return translate(language, keyPath, replacements);
  }, [language]);

  const currentLanguageMeta = SUPPORTED_LANGUAGES.find(l => l.code === language) || SUPPORTED_LANGUAGES[0];

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, languages: SUPPORTED_LANGUAGES, currentLanguageMeta }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useTranslation(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useTranslation must be used within a LanguageProvider');
  }
  return context;
}
