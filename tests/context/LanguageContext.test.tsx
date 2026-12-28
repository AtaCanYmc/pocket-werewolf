import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LanguageProvider, useTranslation } from '@/context/LanguageContext';
import * as translationsModule from '@/i18n/translations';
import { detectLanguage, translations } from '@/i18n/translations';
import * as appUpdate from '@/utils/appUpdate';

function Probe() {
  const { t, setLanguage } = useTranslation();
  return (
    <>
      <p>{t('gameOver.deadBadge')} / {t('no.such.key')}</p>
      <button onClick={() => { setLanguage('de'); setLanguage('fr'); }}>switch</button>
    </>
  );
}

beforeEach(() => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  render(<LanguageProvider><Probe /></LanguageProvider>);
});

it('shows a missing text as its key', () => {
  expect(screen.getByText('Deceased / no.such.key')).toBeInTheDocument();
});

it('downloads a language when it is chosen, and keeps the last choice', async () => {
  delete translations.de;
  delete translations.fr;
  await userEvent.click(screen.getByRole('button'));
  expect(await screen.findByText(/^Décédé/)).toBeInTheDocument();
  expect(document.documentElement.lang).toBe('fr');
  expect(localStorage.getItem('PW_LANGUAGE')).toBe('fr');
});

it('still switches languages when localStorage throws SecurityError', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Denied', 'SecurityError');
  });
  await userEvent.click(screen.getByRole('button'));
  expect(await screen.findByText(/^Décédé/)).toBeInTheDocument();
  expect(document.documentElement.lang).toBe('fr');
  vi.restoreAllMocks();
});

it('detectLanguage checks navigator.languages before falling back to Turkish', () => {
  localStorage.removeItem('PW_LANGUAGE');
  const origLang = Object.getOwnPropertyDescriptor(Navigator.prototype, 'language');
  const origLangs = Object.getOwnPropertyDescriptor(Navigator.prototype, 'languages');
  try {
    Object.defineProperty(navigator, 'language', { value: 'it-IT', configurable: true });
    Object.defineProperty(navigator, 'languages', { value: ['it-IT', 'it', 'en-US'], configurable: true });
    expect(detectLanguage()).toBe('en');

    Object.defineProperty(navigator, 'languages', { value: ['it-IT', 'es-ES'], configurable: true });
    expect(detectLanguage()).toBe('tr');
  } finally {
    if (origLang) Object.defineProperty(Navigator.prototype, 'language', origLang);
    else Reflect.deleteProperty(navigator, 'language');
    if (origLangs) Object.defineProperty(Navigator.prototype, 'languages', origLangs);
    else Reflect.deleteProperty(navigator, 'languages');
  }
});

it('persists the chosen language and triggers reloadForMissingPart when a locale chunk fails to load', async () => {
  vi.spyOn(translationsModule, 'loadTranslations').mockRejectedValue(new Error('404'));
  const reload = vi.spyOn(appUpdate, 'reloadForMissingPart').mockResolvedValue();
  try {
    await userEvent.click(screen.getByRole('button'));
    expect(localStorage.getItem('PW_LANGUAGE')).toBe('fr');
    expect(reload).toHaveBeenCalledTimes(1);
  } finally {
    vi.restoreAllMocks();
  }
});
