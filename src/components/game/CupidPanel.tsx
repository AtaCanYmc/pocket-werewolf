import React, { useState } from 'react';
import { Ban, Check, HeartHandshake } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { nightFeedback } from '@/utils/nightFeedback';

/** Cupid's choice of two lovers, in the first night. */
export default function CupidPanel() {
  const { room, players, me, nightActions, linkLovers } = useGame();
  const { t } = useTranslation();
  const mine = nightActions.filter(a => a.actor_id === me?.id && a.round === room?.round);
  const linked = mine.flatMap(a => a.target_id ?? []);
  const hasPassed = mine.length > 0 && linked.length === 0;
  const [chosen, setChosen] = useState<string[]>(linked);

  if (!me) return null;

  const nameOf = (id: string) => players.find(p => p.id === id)?.name ?? '?';
  const isSaved = linked.length === 2 && chosen.length === 2 && chosen.every(id => linked.includes(id));

  const toggle = (id: string) => {
    nightFeedback();
    // A third choice replaces the older of the two
    setChosen(ids => (ids.includes(id) ? ids.filter(other => other !== id) : [...ids.slice(-1), id]));
  };
  const link = () => {
    nightFeedback();
    linkLovers(chosen[0], chosen[1]);
  };
  const pass = () => {
    nightFeedback();
    setChosen([]);
    linkLovers(null, null);
  };

  return (
    <section className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 shadow-flat space-y-3 sm:space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-surface-border pb-3">
        <h3 className="flex items-center gap-2 font-gothic font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
          <HeartHandshake className="w-4 h-4 text-pink-700 dark:text-pink-400" />
          <span>{t('night.cupidTitle')}</span>
        </h3>
        <span className="text-xs text-pink-700 dark:text-pink-400 font-mono">{t('night.cupidTargetPrompt')}</span>
      </div>

      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{t('night.cupidSubtitle')}</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
        {players.filter(p => p.is_alive).map(p => {
          const isChosen = chosen.includes(p.id);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => toggle(p.id)}
              aria-pressed={isChosen}
              className={`p-3 rounded-xl border flex items-center justify-between transition-all active:scale-[0.98] ${
                isChosen
                  ? 'bg-pink-50 dark:bg-pink-950/30 text-pink-900 dark:text-pink-100 border-pink-500/60 shadow-flat-sm'
                  : 'bg-surface-light border-surface-border hover:border-slate-600 text-slate-900 dark:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-surface border border-surface-border flex items-center justify-center text-lg flex-shrink-0">
                  {p.avatar || '👤'}
                </span>
                <span className="text-xs sm:text-sm font-semibold truncate">{p.name}</span>
                {p.id === me.id && (
                  <span className="text-[10px] text-pink-700 dark:text-pink-400 font-medium flex-shrink-0">{t('lobby.you')}</span>
                )}
              </span>
              {isChosen && <Check className="w-4 h-4 text-pink-700 dark:text-pink-400 flex-shrink-0 ml-2" />}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <button
          type="button"
          onClick={link}
          disabled={chosen.length !== 2 || isSaved}
          className="touch-target flex-1 py-3 px-4 rounded-xl font-gothic font-bold text-sm transition-all enabled:bg-pink-700 enabled:hover:bg-pink-800 enabled:text-white enabled:active:scale-[0.98] disabled:bg-surface-light disabled:border disabled:border-surface-border disabled:text-slate-600 dark:disabled:text-slate-400"
        >
          {t('night.cupidLinkBtn')}
        </button>
        <button
          type="button"
          onClick={pass}
          aria-pressed={hasPassed}
          className={`touch-target py-3 px-4 rounded-xl border flex items-center justify-center gap-2 text-sm font-bold font-gothic transition-all active:scale-[0.98] ${
            hasPassed
              ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-100 border-amber-500/60'
              : 'bg-surface-light border-surface-border text-slate-700 dark:text-slate-300'
          }`}
        >
          <Ban className="w-4 h-4 text-amber-700 dark:text-amber-400" />
          <span>{t('night.skipActionTitle')}</span>
        </button>
      </div>

      <p role="status" className="text-xs font-medium text-pink-800 dark:text-pink-300 empty:hidden">
        {isSaved && t('night.cupidLinked', { first: nameOf(linked[0]), second: nameOf(linked[1]) })}
      </p>
    </section>
  );
}
