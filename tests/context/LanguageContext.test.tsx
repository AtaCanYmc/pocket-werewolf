import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LanguageProvider, useTranslation } from '@/context/LanguageContext';
import { translations } from '@/i18n/translations';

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
