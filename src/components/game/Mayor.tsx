import React, { useState } from 'react';
import { Loader2, Medal } from 'lucide-react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { Player } from '@/types/game';
import { haptics } from '@/utils/haptics';
import { isKnownMayor } from '@/utils/votes';

/** Marks a Mayor who has come forward. Shows nothing for anyone else. */
export function MayorBadge({ player }: { player: Player }) {
  const { t } = useTranslation();
  if (!isKnownMayor(player)) return null;
  return (
    <span className="inline-flex items-center gap-1 flex-shrink-0 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/50 border border-amber-500/40 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
      <Medal className="w-3 h-3" aria-hidden="true" />
      {t('day.mayorBadge')}
    </span>
  );
}

/** Lets a living Mayor come forward during the day. */
export function MayorReveal() {
  const { me, revealMayor } = useGame();
  const { t } = useTranslation();
  const [isSending, setIsSending] = useState(false);
  if (me?.role !== 'Mayor' || !me.is_alive || me.is_revealed) return null;

  const handleReveal = async () => {
    if (!window.confirm(t('day.mayorConfirm'))) return;
    haptics.impact();
    setIsSending(true);
    await revealMayor();
    setIsSending(false);
  };

  return (
    <section className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h3 className="font-gothic font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100">{t('day.mayorTitle')}</h3>
        <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">{t('day.mayorText')}</p>
      </div>
      <button
        type="button"
        disabled={isSending}
        onClick={handleReveal}
        className="touch-target flex-shrink-0 px-5 rounded-xl bg-amber-700 hover:bg-amber-600 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
      >
        {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Medal className="w-4 h-4" aria-hidden="true" />}
        {t('day.mayorBtn')}
      </button>
    </section>
  );
}
