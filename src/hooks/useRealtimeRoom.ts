import { useEffect, useCallback, useRef } from 'react';
import { getSupabase } from '@/lib/supabase';
import { claimHost, getPlayerView, sendHeartbeat } from '@/services/roomService';
import { sound } from '@/utils/audio';
import { formatErrorMessage, isNotInRoom } from '@/utils/errors';
import { logger } from '@/utils/logger';
import { Room, Player, PlayerView, UserProfile } from '@/types/game';
import { RealtimePresenceState } from '@supabase/supabase-js';

interface UseRealtimeRoomProps {
  room: Room | null;
  players: Player[];
  isSpectator: boolean;
  onlinePresence: RealtimePresenceState;
  sessionId: string;
  profile: UserProfile;
  applyView: (view: PlayerView) => void;
  clearRoom: () => void;
  setError: (err: string | null) => void;
  setConnectionLost: (lost: boolean) => void;
  setOnlinePresence: React.Dispatch<React.SetStateAction<RealtimePresenceState>>;
}

/**
 * Whether this player is first in line to replace a host who is not online.
 */
export function isNextHost(
  players: Player[],
  onlinePresence: RealtimePresenceState,
  sessionId: string
): boolean {
  const onlineSessionIds = new Set(
    Object.values(onlinePresence).flatMap(entries =>
      (entries as Array<{ sessionId?: string }>).map(entry => entry.sessionId)
    )
  );
  if (onlineSessionIds.size === 0) return false;

  const currentHost = players.find(p => p.is_host);
  if (!currentHost || onlineSessionIds.has(currentHost.session_id)) return false;

  const nextHost = players.find(p => !p.is_host && onlineSessionIds.has(p.session_id));
  return nextHost?.session_id === sessionId;
}

/**
 * Plays the sounds for what changed between two views of the same room.
 */
function playChanges(previous: PlayerView, next: PlayerView): void {
  if (next.room.status !== previous.room.status) {
    if (next.room.status === 'night') sound.playNightFall();
    else if (next.room.status === 'day' || next.room.status === 'dawn') sound.playMorningBell();
    else if (next.room.status === 'ended') sound.playVictory();
  }

  const knownLogs = new Set(previous.logs.map(l => l.id));
  if (next.logs.some(l => !knownLogs.has(l.id) && (l.type === 'lynch' || l.type === 'night_result'))) {
    sound.playDeathGong();
  }
}

/**
 * How long to wait before asking for the game again. Realtime reports changes at
 * once, so this only catches what it missed: seldom in a hidden tab, and ever more
 * slowly while the server does not answer, so that a struggling one can recover.
 */
export function pollDelay(failures: number, isHidden: boolean): number {
  const delay = Math.min(3000 * 2 ** failures, 30_000);
  return isHidden ? Math.max(delay, 15_000) : delay;
}

export function useRealtimeRoom({
  room,
  players,
  isSpectator,
  onlinePresence,
  sessionId,
  profile,
  applyView,
  clearRoom,
  setError,
  setConnectionLost,
  setOnlinePresence
}: UseRealtimeRoomProps) {
  // The room on screen, so an answer that arrives after leaving is dropped
  const activeRoomId = useRef<string | null>(null);
  const lastView = useRef<PlayerView | null>(null);
  const refresh = useRef({ running: false, again: false, failures: 0 });

  // Fetches what this player may know. One request runs at a time, so an older
  // answer cannot overwrite a newer one; calls made meanwhile cause one more.
  const refreshRoomData = useCallback(async (roomId: string) => {
    const state = refresh.current;
    if (state.running) {
      state.again = true;
      return;
    }

    state.running = true;
    try {
      do {
        state.again = false;
        const view = await getPlayerView(roomId);
        if (activeRoomId.current !== roomId) return;
        if (lastView.current?.room.id === roomId) playChanges(lastView.current, view);
        lastView.current = view;
        state.failures = 0;
        setConnectionLost(false);
        applyView(view);
      } while (state.again);
    } catch (err: unknown) {
      logger.error('Error refreshing room data:', err);
      if (activeRoomId.current !== roomId) return;
      // Kicked, or the room was deleted
      if (isNotInRoom(err)) {
        clearRoom();
        setError(formatErrorMessage(err));
        return;
      }
      // One failed request is common on a phone; the next one usually works
      state.failures += 1;
      if (state.failures >= 2) setConnectionLost(true);
    } finally {
      state.running = false;
    }
  }, [applyView, clearRoom, setError, setConnectionLost]);

  // Supabase Realtime Channel Subscription
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase || !room?.id) return;

    const roomId = room.id;
    activeRoomId.current = roomId;

    // The channel is for players only. A spectator follows the game by polling.
    if (isSpectator) {
      refreshRoomData(roomId);
      return () => { activeRoomId.current = null; };
    }

    // Only the room's members may join this channel
    const channel = supabase.channel(`room_realtime:${roomId}`, {
      config: {
        private: true,
        presence: {
          key: sessionId,
        },
      },
    });

    channel
      // Every change to the game updates the room row, so this one event is enough
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
        () => { refreshRoomData(roomId); }
      )
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        setOnlinePresence(state);
      });

    // The channel checks the player's token, so it has to be set before joining
    let cancelled = false;
    supabase.realtime.setAuth()
      .then(() => {
        if (cancelled) return;
        channel.subscribe(async (status, err) => {
          if (status === 'SUBSCRIBED') {
            await channel.track({
              sessionId,
              name: profile.name,
              avatar: profile.avatar,
              onlineAt: new Date().toISOString()
            });
          } else if (err) {
            logger.error('Realtime channel error:', err);
          }
        });
      })
      .catch((err: unknown) => logger.error('Failed to authorize Realtime:', err));

    refreshRoomData(roomId);

    return () => {
      cancelled = true;
      activeRoomId.current = null;
      supabase.removeChannel(channel);
    };
  }, [room?.id, isSpectator, sessionId, profile.name, profile.avatar, refreshRoomData, setOnlinePresence]);

  // Background Heartbeat & Visibility Recovery
  useEffect(() => {
    if (!room?.id) return;

    const roomId = room.id;

    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const scheduleNext = () => {
      if (stopped) return;
      clearTimeout(timer);
      timer = setTimeout(poll, pollDelay(refresh.current.failures, document.visibilityState === 'hidden'));
    };
    const poll = () => { void refreshRoomData(roomId).finally(scheduleNext); };
    scheduleNext();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') poll();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);
    window.addEventListener('online', handleVisibilityChange);

    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
      window.removeEventListener('online', handleVisibilityChange);
    };
  }, [room?.id, refreshRoomData]);

  // Report in, so the database can tell whether the host is still here
  useEffect(() => {
    if (!room?.id) return;

    const roomId = room.id;
    const beat = () => {
      sendHeartbeat(roomId).catch((err: unknown) => logger.debug('Heartbeat failed:', err));
    };

    beat();
    const interval = setInterval(beat, 10000);
    return () => clearInterval(interval);
  }, [room?.id]);

  // Automatic host migration when the current host disappears from Presence for 12s.
  // The database agrees only once the host's heartbeat is stale, so keep asking.
  const shouldClaimHost = isNextHost(players, onlinePresence, sessionId);
  useEffect(() => {
    if (!room?.id || !shouldClaimHost) return;

    const roomId = room.id;
    const claim = () => {
      claimHost(roomId).catch((err: unknown) => logger.error('Failed to auto-migrate host:', err));
    };

    const interval = setInterval(claim, 12000);
    return () => clearInterval(interval);
  }, [room?.id, shouldClaimHost]);

  return { refreshRoomData };
}
