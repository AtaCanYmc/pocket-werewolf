import React from 'react';
import { useTranslation } from '@/context/LanguageContext';
import { GameMode, RoleDeckItem } from '@/types/game';
import { judgeDeck } from '@/utils/deckBalance';

const TONES = {
  wolves: { icon: '🐺', style: 'text-rose-700 dark:text-rose-400' },
  balanced: { icon: '⚖️', style: 'text-emerald-700 dark:text-emerald-400' },
  village: { icon: '🏡', style: 'text-amber-800 dark:text-amber-300' }
};

/** Says which side a deck favors, judged from simulated games. */
export default function DeckVerdict({ deck, mode }: { deck: RoleDeckItem[]; mode?: GameMode }) {
  const { t } = useTranslation();
  const verdict = judgeDeck(deck, mode);
  if (!verdict) return null;

  return (
    <div className="mb-3 px-3 py-2 rounded-xl bg-surface-light border border-surface-border text-xs">
      <p role="status" className={`font-semibold ${TONES[verdict].style}`}>
        <span aria-hidden="true">{TONES[verdict].icon}</span> {t(`deckBalance.${verdict}`)}
      </p>
      <p className="text-[11px] text-slate-600 dark:text-slate-400">{t('deckBalance.hint')}</p>
    </div>
  );
}
