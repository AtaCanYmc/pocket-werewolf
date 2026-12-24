import React, { useEffect } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { currentGameId } from '@/utils/gameEvents';
import { findHighlight } from '@/utils/highlight';
import { BADGES, isWinner, playerStats } from '@/utils/playerStats';

/** Counts a finished game for this player and shows what it brought. */
export default function MyRecord() {
  const { room, me, players, nightActions, logs } = useGame();
  const { t } = useTranslation();
  const stats = playerStats.use();
  const id = currentGameId(room, logs);
  const winner = room?.winner ?? null;
  const counts = Boolean(me?.role) && !room?.settings?.tutorial;

  useEffect(() => {
    if (!counts || !me) return;
    playerStats.record({ id, me, winner, hadBestMoment: findHighlight(players, nightActions)?.actorId === me.id });
  }, [counts, id, me, winner, players, nightActions]);

  if (!counts || !me || stats.gameIds.at(-1) !== id || stats.played === 0) return null;

  return (
    <section className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 shadow-flat space-y-3">
      <h3 className="font-gothic font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
        {t(isWinner(me, winner) ? 'stats.youWon' : 'stats.youLost')}
      </h3>
      <p className="text-xs text-slate-600 dark:text-slate-400">
        {t('stats.line', { played: stats.played, won: stats.won })}
        {stats.streak > 1 && <> · 🔥 {t('stats.streakLine', { count: stats.streak })}</>}
      </p>
      {stats.newBadges.length > 0 && (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
          {BADGES.filter(b => stats.newBadges.includes(b.id)).map(badge => (
            <li key={badge.id} className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-500/40 flex items-center gap-3">
              <span className="text-2xl" aria-hidden="true">{badge.icon}</span>
              <span className="min-w-0">
                <span className="block text-[11px] text-amber-800 dark:text-amber-300">{t('stats.newBadge')}</span>
                <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">{t(`stats.badges.${badge.id}.name`)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
