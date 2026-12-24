import React from 'react';
import { Medal } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { AWARD_ICONS, findAwards } from '@/utils/awards';
import { findHighlight } from '@/utils/highlight';

/** Titles for the players who stood out in a finished game. */
export default function Awards() {
  const { room, players, nightActions, votes } = useGame();
  const { t } = useTranslation();
  // In a secret vote each player only sees their own votes
  const publicVotes = room?.settings?.anonymousVoting ? [] : votes;
  const awards = findAwards(players, nightActions, publicVotes, room?.winner ?? null);
  const highlight = findHighlight(players, nightActions);
  if (awards.length === 0) return null;

  return (
    <section className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 shadow-flat text-left space-y-3">
      <h3 className="font-gothic font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base flex items-center gap-2">
        <Medal className="w-4 h-4 text-amber-700 dark:text-amber-400" />
        <span>{t('awards.title')}</span>
      </h3>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {awards.map(({ id, playerId, count }) => (
          <li key={id} className="p-3 rounded-xl bg-surface-light border border-surface-border flex items-start gap-3">
            <span className="text-2xl leading-none" aria-hidden="true">{AWARD_ICONS[id]}</span>
            <span className="min-w-0">
              <span className="block text-[11px] font-semibold text-amber-800 dark:text-amber-300">{t(`awards.${id}.name`)}</span>
              <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {players.find(p => p.id === playerId)?.name}
              </span>
              <span className="block text-xs text-slate-600 dark:text-slate-400">
                {id === 'moment' && highlight ? t(`resultCard.${highlight.key}`, { ...highlight }) : t(`awards.${id}.text`, { count })}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
