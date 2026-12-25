import { useEffect } from 'react';

/** Keeps the screen on while active. The browser drops the lock whenever the page is hidden. */
export function useWakeLock(isActive: boolean) {
  useEffect(() => {
    if (!isActive || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | null = null;
    let done = false;
    const keepAwake = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (done) next.release();
        else lock = next;
      } catch {
        // Refused, for example to save battery
      }
    };
    keepAwake();
    document.addEventListener('visibilitychange', keepAwake);
    return () => {
      done = true;
      document.removeEventListener('visibilitychange', keepAwake);
      lock?.release();
    };
  }, [isActive]);
}
