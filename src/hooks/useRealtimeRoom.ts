import { useEffect, useCallback, useRef } from 'react';
import { getSupabase } from '@/lib/supabase';
import { claimHost, getPlayerView, sendHeartbeat } from '@/services/roomService';
import { sound } from '@/utils/audio';
import { playsRoomSound } from '@/utils/roomSound';
import { formatErrorMessage, isNotInRoom, isServerFull } from '@/utils/errors';
import { roomEdits } from '@/utils/roomEdits';
import { sessionsOnPhone } from '@/utils/phoneSeats';
import { logger } from '@/utils/logger';
import { Room, Player, PlayerView } from '@/types/game';

interface UseRealtimeRoomProps {
  room: Room | null;
  players: Player[];
  isSpectator: boolean;
  sessionId: string;
  /** `keepEdits` if the host has changed the deck or the rules since the view was asked for. */
  applyView: (view: PlayerView, keepEdits: boolean) => void;
  clearRoom: (wasRemoved: boolean) => void;
  setError: (err: string | null) => void;
  setConnectionProblem: (problem: ConnectionProblem | null) => void;
}

/** Why the last requests failed: no answer, or a server that has used up its plan. */
export type ConnectionProblem = 'lost' | 'full';

/**
 * Whether this player is first in line to replace a host whose phone is gone. The
 * database knows that from the heartbeats, so it also works without Realtime.
 */
export function isNextHost(players: Player[], sessionId: string): boolean {
  if (!players.find(p => p.is_host)?.is_away) return false;
  const nextHost = players.find(p => !p.is_host && !p.is_bot && !p.is_away);
  return nextHost?.session_id === sessionId;
}

/**
 * Plays the sounds for what changed between two views of the same room.
 */
function playChanges(previous: PlayerView, next: PlayerView): void {
  const { status, winner } = next.room;
  // The log also has entries for a quiet night and a vote that spares everyone
  const wasAlive = new Set(previous.players.filter(p => p.is_alive).map(p => p.id));
  const hasDied = next.players.some(p => !p.is_alive && wasAlive.has(p.id));

  // One after the other, in the order of the story: the morning finds the dead, but
  // whoever is hanged dies before the night falls or the game ends
  const isMorning = status === 'dawn';
  if (hasDied) sound.play('death', isMorning ? 0.9 : 0);
  if (status === previous.room.status) {
    // The accused has spoken, and everyone else has to look at their phone again
    const stage = next.room.settings?.court?.stage;
    if (stage === 'verdict' && previous.room.settings?.court?.stage !== stage) sound.play('call');
    return;
  }

  const delay = hasDied && !isMorning ? 1.3 : 0;
  if (status === 'night') sound.play('night', delay);
  else if (isMorning) sound.play('dawn');
  else if (status === 'role_reveal' || status === 'voting') sound.play('call', delay);
  else if (status === 'ended') sound.play(winner === 'good' ? 'village' : winner === 'evil' ? 'wolves' : 'alone', delay);
}

/**
 * How long to wait before asking for the game again. Realtime reports changes at
 * once, so this only catches what it missed: seldom while Realtime works or in a
 * hidden tab, and ever more slowly while the server does not answer, so that a
 * struggling one can recover.
 */
export function pollDelay(failures: number, isHidden: boolean, realtimeWorks: boolean): number {
  const delay = Math.min((realtimeWorks ? 10_000 : 3000) * 2 ** failures, 30_000);
  return isHidden ? Math.max(delay, 15_000) : delay;
}

export function useRealtimeRoom({
  room,
  players,
  isSpectator,
  sessionId,
  applyView,
  clearRoom,
  setError,
  setConnectionProblem
}: UseRealtimeRoomProps) {
  // The room on screen, so an answer that arrives after leaving is dropped
  const activeRoomId = useRef<string | null>(null);
  const lastView = useRef<PlayerView | null>(null);
  const refresh = useRef({ running: false, again: false, failures: 0 });
  // Only a change that arrived proves that Realtime works: a channel can be joined
  // before changes flow, or stay open without passing them on
  const realtime = useRef({ works: false, changes: 0 });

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
        const mayLackEdits = roomEdits.watch();
        const view = await getPlayerView(roomId);
        if (activeRoomId.current !== roomId) return;
        const isHost = view.players.some(p => p.is_host && sessionsOnPhone(sessionId).some(s => s.sessionId === p.session_id));
        if (lastView.current?.room.id === roomId && playsRoomSound(isHost)) playChanges(lastView.current, view);
        lastView.current = view;
        state.failures = 0;
        setConnectionProblem(null);
        applyView(view, mayLackEdits());
      } while (state.again);
    } catch (err: unknown) {
      logger.error('Error refreshing room data:', err);
      if (activeRoomId.current !== roomId) return;
      // Kicked, or the room was deleted
      if (isNotInRoom(err)) {
        clearRoom(true);
        setError(formatErrorMessage(err));
        return;
      }
      // One failed request is common on a phone; the next one usually works
      state.failures += 1;
      if (state.failures >= 2) setConnectionProblem(isServerFull(err) ? 'full' : 'lost');
    } finally {
      state.running = false;
    }
  }, [sessionId, applyView, clearRoom, setError, setConnectionProblem]);

  // Supabase Realtime Channel Subscription
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase || !room?.id) return;

    const roomId = room.id;
    activeRoomId.current = roomId;
    realtime.current.works = false;

    // The channel is for players only. A spectator follows the game by polling.
    if (isSpectator) {
      refreshRoomData(roomId);
      return () => { activeRoomId.current = null; };
    }

    // Only the room's members may join this channel
    const channel = supabase.channel(`room_realtime:${roomId}`, {
      config: { private: true }
    });

    channel
      // Every change to the game updates the room row, so this one event is enough
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
        () => {
          realtime.current.works = true;
          realtime.current.changes += 1;
          refreshRoomData(roomId);
        }
      );

    // The channel checks the player's token, so it has to be set before joining
    let cancelled = false;
    supabase.realtime.setAuth()
      .then(() => {
        if (cancelled) return;
        channel.subscribe((status, err) => {
          if (status !== 'SUBSCRIBED') realtime.current.works = false;
          if (err) logger.error('Realtime channel error:', err);
        });
      })
      .catch((err: unknown) => logger.error('Failed to authorize Realtime:', err));

    refreshRoomData(roomId);

    return () => {
      cancelled = true;
      activeRoomId.current = null;
      supabase.removeChannel(channel);
    };
  }, [room?.id, isSpectator, refreshRoomData]);

  // Background Heartbeat & Visibility Recovery
  useEffect(() => {
    if (!room?.id) return;

    const roomId = room.id;

    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const scheduleNext = () => {
      if (stopped) return;
      clearTimeout(timer);
      timer = setTimeout(poll, pollDelay(
        refresh.current.failures, document.visibilityState === 'hidden', realtime.current.works
      ));
    };
    const poll = async () => {
      const { changes } = realtime.current;
      const before = lastView.current?.room.updated_at;
      await refreshRoomData(roomId);
      // Found a change that Realtime did not report
      if (lastView.current?.room.updated_at !== before && realtime.current.changes === changes) {
        realtime.current.works = false;
      }
      scheduleNext();
    };
    scheduleNext();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') void poll();
    };
    const handleOffline = () => setConnectionProblem('lost');

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);
    window.addEventListener('online', handleVisibilityChange);
    window.addEventListener('offline', handleOffline);

    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
      window.removeEventListener('online', handleVisibilityChange);
      window.removeEventListener('offline', handleOffline);
    };
  }, [room?.id, refreshRoomData, setConnectionProblem]);

  // Report in, so the database can tell whether the host is still here
  useEffect(() => {
    if (!room?.id) return;

    const roomId = room.id;
    const beat = () => {
      // Also for those who wait for the phone, or the room would call them away
      for (const { slot } of sessionsOnPhone('')) {
        sendHeartbeat(roomId, slot).catch((err: unknown) => logger.debug('Heartbeat failed:', err));
      }
    };

    beat();
    const interval = setInterval(beat, 10000);
    return () => clearInterval(interval);
  }, [room?.id]);

  // Automatic host migration, 12 seconds after the database has called the host away,
  // so that a phone that was only locked for a moment keeps the role
  const claimant = sessionsOnPhone(sessionId).find(s => isNextHost(players, s.sessionId))?.slot;
  useEffect(() => {
    if (!room?.id || claimant === undefined) return;

    const roomId = room.id;
    const claim = () => {
      claimHost(roomId, claimant).catch((err: unknown) => logger.error('Failed to auto-migrate host:', err));
    };

    const interval = setInterval(claim, 12000);
    return () => clearInterval(interval);
  }, [room?.id, claimant]);

  return { refreshRoomData };
}
