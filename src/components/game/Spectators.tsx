import React from 'react';
import { Eye, UserMinus } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';

/** Tells the room who is watching. The host can remove them. */
export default function Spectators() {
  const { room, spectators, isHost, kickPlayer } = useGame();
  const { t } = useTranslation();
  if (!room || spectators.length === 0) return null;

  return (
    <section aria-label={t('spectator.listTitle')} className="max-w-3xl w-full mx-auto mt-3 px-3 sm:px-4 text-xs text-slate-600 dark:text-slate-400">
      <h3 className="flex items-center justify-center gap-1.5">
        <Eye className="w-4 h-4" aria-hidden="true" />
        {t('spectator.listTitle')}
      </h3>
      <ul className="flex flex-wrap items-center justify-center gap-x-3">
        {spectators.map(s => (
          <li key={s.id} className="flex items-center min-w-0 text-slate-900 dark:text-slate-100">
            <span className="truncate max-w-[12rem] py-1">{s.name}</span>
            {isHost && (
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  if (window.confirm(t('spectator.confirm', { name: s.name }))) kickPlayer(s.id);
                }}
                aria-label={`${t('lobby.kick')}: ${s.name}`}
                title={t('lobby.kick')}
                className="touch-target inline-flex items-center justify-center text-slate-600 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-400"
              >
                <UserMinus className="w-3.5 h-3.5" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
