import React, { useState } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import PhaseTimer from '@/components/game/PhaseTimer';
import { Crosshair, Ban, Loader2 } from 'lucide-react';
import { haptics } from '@/utils/haptics';

export default function HunterShotPhase() {
  const { room, players, me, isHost, submitHunterShot, loading } = useGame();
  const { t } = useTranslation();
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  if (!room || !me) return null;

  const pendingHunter = room.settings?.pendingHunter;
  const isMyShot = Boolean(pendingHunter && pendingHunter.hunterId === me.id);
  const alivePlayers = players.filter(p => p.is_alive);

  const handleShoot = async (targetId: string | null) => {
    if (isSubmitting || loading) return;
    setIsSubmitting(true);
    haptics.impact();
    try {
      await submitHunterShot(targetId);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl w-full mx-auto px-3 sm:px-4 py-2 sm:py-4 space-y-4 sm:space-y-5 animate-fade-in">
      <div className="bg-surface border border-amber-500/40 rounded-2xl p-4 sm:p-6 shadow-flat text-center space-y-2">
        <div className="flex items-center justify-center gap-2">
          <Crosshair className="w-5 h-5 text-amber-700 dark:text-amber-400" />
          <span className="text-[11px] sm:text-xs font-mono font-semibold tracking-widest text-amber-700 dark:text-amber-400 uppercase">
            {t('hunter.tag')}
          </span>
        </div>
        <h2 className="font-gothic text-xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          {t('hunter.title')}
        </h2>
        <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          {t('hunter.subtitle')}
        </p>
        <div className="pt-2 empty:hidden">
          <PhaseTimer />
        </div>
      </div>

      {isMyShot ? (
        <div className="bg-surface border border-surface-border rounded-2xl p-4 sm:p-5 shadow-flat space-y-3 sm:space-y-4">
          <p className="text-xs font-medium text-amber-800 dark:text-amber-300 text-center">
            {t('hunter.chooseTarget')}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
            {alivePlayers.map(p => (
              <button
                key={p.id}
                type="button"
                disabled={isSubmitting || loading}
                onClick={() => handleShoot(p.id)}
                className="p-3 rounded-xl border bg-surface-light border-surface-border hover:border-amber-500/60 hover:bg-amber-100 dark:hover:bg-amber-950/20 text-slate-900 dark:text-slate-100 text-left flex items-center justify-between transition-all active:scale-[0.98]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-surface border border-surface-border flex items-center justify-center text-lg flex-shrink-0">
                    {p.avatar || '👤'}
                  </div>
                  <span className="text-xs sm:text-sm font-semibold truncate">{p.name}</span>
                </div>
                <Crosshair className="w-4 h-4 text-amber-700 dark:text-amber-400 flex-shrink-0 ml-2" />
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={isSubmitting || loading}
            onClick={() => handleShoot(null)}
            className="w-full py-3 px-4 rounded-xl bg-surface-light border border-surface-border hover:border-slate-500 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Ban className="w-4 h-4 text-slate-600 dark:text-slate-400" />}
            <span>{t('hunter.skipBtn')}</span>
          </button>
        </div>
      ) : (
        <div className="bg-surface border border-surface-border rounded-2xl p-5 shadow-flat text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-500/30 flex items-center justify-center mx-auto text-2xl">
            🏹
          </div>
          <h3 className="font-gothic font-bold text-base sm:text-lg text-slate-900 dark:text-slate-100">
            {t('hunter.waitingTitle')}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-sm mx-auto">
            {t('hunter.waitingSubtitle')}
          </p>

          {isHost && (
            <button
              type="button"
              disabled={isSubmitting || loading}
              onClick={() => handleShoot(null)}
              className="mt-2 px-4 py-2 rounded-xl bg-surface-light border border-surface-border hover:border-amber-500/50 text-xs text-slate-700 dark:text-slate-300 font-medium inline-flex items-center gap-2 transition-all active:scale-95"
            >
              {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Ban className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />}
              <span>{t('hunter.hostSkipBtn')}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
