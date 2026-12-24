import React from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';

/** Tells a player whom Cupid linked them to. Only the two lovers know. */
export default function LoverNote() {
  const { room, players, me } = useGame();
  const { t } = useTranslation();
  const lover = players.find(p => p.id === me?.lover_id);

  if (!lover?.is_alive || !me?.is_alive || room?.status === 'ended') return null;

  return (
    <aside className="max-w-2xl w-full mx-auto mb-3 px-3 sm:px-4">
      <p className="p-3 rounded-xl bg-pink-50 dark:bg-pink-950/40 border border-pink-500/40 text-sm leading-relaxed text-pink-900 dark:text-pink-100">
        💘 {t('lover.note', { player: lover.name })}
      </p>
    </aside>
  );
}
