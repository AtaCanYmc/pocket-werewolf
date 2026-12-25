import { useCallback, useEffect, useState } from 'react';
import { getSupabaseCredentials } from '@/lib/supabase';
import { getPlayerView } from '@/services/roomService';
import { PlayerView } from '@/types/game';
import { isNotInRoom } from '@/utils/errors';
import { logger } from '@/utils/logger';
import { giveUpSeat, phoneSeats } from '@/utils/phoneSeats';
import { getActiveRoom } from '@/utils/session';

const RETRY_MS = 3000;

/**
 * Returns to the room this browser was in before a reload. Keeps trying while the
 * server cannot be reached, until the player gives up.
 */
export function useResumeRoom(onResume: (view: PlayerView, sessionId: string) => void) {
  const [saved, setSaved] = useState(() => getSupabaseCredentials().isConfigured ? getActiveRoom() : null);

  useEffect(() => {
    if (!saved) return;

    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const attempt = async () => {
      try {
        const view = await getPlayerView(saved.id);
        if (cancelled) return;
        const { active, guests } = phoneSeats.get();
        onResume(view, guests.find(g => g.slot === active)?.sessionId ?? saved.sessionId);
        setSaved(null);
      } catch (err: unknown) {
        if (cancelled) return;
        if (isNotInRoom(err)) {
          giveUpSeat(true);
          setSaved(null);
        } else {
          logger.error('Failed to return to the room:', err);
          retry = setTimeout(attempt, RETRY_MS);
        }
      }
    };
    attempt();

    return () => {
      cancelled = true;
      clearTimeout(retry);
    };
  }, [saved, onResume]);

  const cancelResume = useCallback(() => {
    giveUpSeat();
    setSaved(null);
  }, []);

  return { resuming: saved !== null, cancelResume };
}
