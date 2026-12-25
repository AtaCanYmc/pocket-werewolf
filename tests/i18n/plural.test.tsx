import { renderHook } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';
import { LanguageProvider, useTranslation } from '@/context/LanguageContext';
import { loadTranslations } from '@/i18n/translations';

describe('a word beside a number', () => {
  beforeAll(async () => { await Promise.all((['en', 'tr', 'fr', 'de'] as const).map(loadTranslations)); });

  it.each([
    ['en', '1 player, 0 ready', '3 players, 2 ready', '4 roles, 1 player'],
    ['tr', '1 oyuncu, 0 hazır', '3 oyuncu, 2 hazır', '4 rol, 1 oyuncu'],
    ['fr', '1 joueur, 0 prêt', '3 joueurs, 2 prêts', '4 rôles, 1 joueur'],
    ['de', '1 Spieler, 0 bereit', '3 Spieler, 2 bereit', '4 Rollen, 1 Spieler']
  ])('fits it in %s', (language, alone, table, deck) => {
    localStorage.setItem('PW_LANGUAGE', language);
    const { t } = renderHook(useTranslation, { wrapper: LanguageProvider }).result.current;
    expect(t('lobby.headcount', { players: 1, ready: 0 })).toBe(alone);
    expect(t('lobby.headcount', { players: 3, ready: 2 })).toBe(table);
    expect(t('lobby.deckMismatch', { roles: 4, players: 1 })).toBe(deck);
  });
});
