import React, { useEffect, useState } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { Clock, Pause, Play } from 'lucide-react';
import { haptics } from '@/utils/haptics';

// The host ends the phase at zero. The others step in only if that did not happen.
const BACKUP_DELAY_MS = 2000;
const RETRY_MS = 3000;

/**
 * Counts down to the deadline the database set for this phase, so every phone
 * shows the same time. Renders nothing in a phase without a time limit.
 */
export default function PhaseTimer({ isCompact = false }: { isCompact?: boolean }) {
  const { room, isHost, isSpectator, clockOffset, expirePhase, setTimerPaused } = useGame();
  const { t } = useTranslation();
  const [now, setNow] = useState<number>(() => Date.now());

  const isPaused = Boolean(room?.is_timer_paused);
  const deadline = room?.phase_end_time ? Date.parse(room.phase_end_time) : null;
  const isRunning = deadline !== null;

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(interval);
  }, []);

  const remainingMs = Math.max(0, isPaused
    ? room?.timer_remaining_ms ?? 0
    : (deadline ?? 0) - (now + clockOffset));
  const isTimeUp = isRunning && remainingMs === 0;

  useEffect(() => {
    if (!isTimeUp || isSpectator) return;
    let retry: ReturnType<typeof setInterval> | undefined;
    const first = setTimeout(() => {
      expirePhase();
      retry = setInterval(expirePhase, RETRY_MS);
    }, isHost ? 0 : BACKUP_DELAY_MS);
    return () => {
      clearTimeout(first);
      clearInterval(retry);
    };
  }, [isTimeUp, isHost, isSpectator, expirePhase]);

  if (!isRunning && !isPaused) return null;

  const seconds = Math.ceil(remainingMs / 1000);
  const totalMs = (room?.phase_timer_seconds || 1) * 1000;
  const isUrgent = !isPaused && seconds <= 10;
  const label = isPaused ? t('timer.paused') : isTimeUp ? t('timer.timeUp') : t('timer.remaining');

  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

  if (isCompact) {
    return (
      <span className="woodcut-timer">
        <span role="timer" aria-label={label} data-urgent={isUrgent || undefined}>{clock}</span>
        {isHost ? (
          <button
            type="button"
            aria-label={t(isPaused ? 'timer.resume' : 'timer.pause')}
            onClick={() => {
              haptics.tap();
              setTimerPaused(!isPaused);
            }}
          >
            {isPaused ? <Play className="w-5 h-5" fill="currentColor" /> : <Pause className="w-5 h-5" fill="currentColor" />}
          </button>
        ) : isPaused && <Pause className="w-5 h-5" fill="currentColor" aria-hidden="true" />}
      </span>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto flex items-center gap-3 text-left">
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
            <Clock className={`w-3.5 h-3.5 ${isUrgent ? 'text-rose-700 dark:text-rose-500' : ''}`} aria-hidden="true" />
            {label}
          </span>
          <span
            role="timer"
            aria-label={label}
            className={`font-mono font-bold text-sm tabular-nums ${
              isUrgent ? 'text-rose-700 dark:text-rose-500' : 'text-slate-900 dark:text-slate-200'
            }`}
          >
            {clock}
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-slate-300 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full origin-left rounded-full transition-transform duration-300 ease-linear motion-reduce:transition-none ${
              isUrgent ? 'bg-rose-500' : isPaused ? 'bg-slate-500' : 'bg-amber-500'
            }`}
            style={{ transform: `scaleX(${Math.min(1, remainingMs / totalMs)})` }}
          />
        </div>
      </div>

      {isHost && (
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            setTimerPaused(!isPaused);
          }}
          aria-label={t(isPaused ? 'timer.resume' : 'timer.pause')}
          title={t(isPaused ? 'timer.resume' : 'timer.pause')}
          className="touch-target flex-shrink-0 inline-flex items-center justify-center rounded-xl bg-surface-light border border-surface-border text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
        </button>
      )}
    </div>
  );
}
