import { useEffect, useState } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { Pause, Play } from 'lucide-react';
import { haptics } from '@/utils/haptics';

// The host ends the phase at zero. The others step in only if that did not happen.
const BACKUP_DELAY_MS = 2000;
const RETRY_MS = 3000;

/**
 * Counts down to the deadline the database set for this phase, so every phone
 * shows the same time. Renders nothing in a phase without a time limit.
 */
export default function PhaseTimer() {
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
  const isUrgent = !isPaused && seconds <= 10;
  const label = isPaused ? t('timer.paused') : isTimeUp ? t('timer.timeUp') : t('timer.remaining');

  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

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
