import React, { useEffect, useState } from 'react';
import { GraduationCap, X } from 'lucide-react';
import { tutorialStep } from '@/config/tutorial';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';

/** In a practice game, explains what is going on and what to do next. */
export default function TutorialTip() {
  const { room, me, nightActions, votes } = useGame();
  const { t } = useTranslation();
  // The room whose tips the player has closed
  const [closedRoomId, setClosedRoomId] = useState<string | null>(null);

  const step = room?.settings?.tutorial && me && closedRoomId !== room.id
    ? tutorialStep({ room, me, nightActions, votes })
    : null;

  // The buttons are at the end of the page and the tip is at the top. Within a phase
  // the page stays put, so that the Seer sees what they learned.
  const phase = step ? room?.status : undefined;
  useEffect(() => {
    if (phase) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [phase]);

  if (!room || !step) return null;

  return (
    <aside
      aria-label={t('tutorial.title')}
      className="max-w-2xl w-full mx-auto mb-3 px-3 sm:px-4"
    >
      <div className="flex items-start gap-3 p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-500/40">
        <GraduationCap className="w-5 h-5 mt-0.5 flex-shrink-0 text-indigo-700 dark:text-indigo-300" aria-hidden="true" />
        <div role="status" className="flex-1 min-w-0 space-y-1 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
          <p>{t(`tutorial.steps.${step.tip}`)}</p>
          {step.next && (
            <p className="text-xs font-semibold text-indigo-800 dark:text-indigo-300">
              {t('tutorial.next', { button: t(step.next) })}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setClosedRoomId(room.id)}
          aria-label={t('tutorial.close')}
          title={t('tutorial.close')}
          className="touch-target -m-2 flex-shrink-0 inline-flex items-center justify-center text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
}
