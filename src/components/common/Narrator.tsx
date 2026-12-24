import { useEffect, useRef } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { describeLog, outcomeKey, winningSurvivors } from '@/utils/gameEvents';
import { narrator, useNarratorEnabled } from '@/utils/narrator';
import { RoomStatus } from '@/types/game';

/** Older events are not read, such as those a locked phone slept through. */
const FRESH_MS = 15_000;

/** Reads new game events aloud. It sees only what this player's own screen shows. */
export default function Narrator() {
  const { room, players, logs, clockOffset, soundEnabled } = useGame();
  const { t, language } = useTranslation();
  const isOn = useNarratorEnabled() && soundEnabled;
  const roomId = room?.id;
  const heard = useRef<{ roomId: string; status: RoomStatus; logIds: Set<string> } | null>(null);

  useEffect(() => {
    if (!isOn || !roomId) return;
    // iOS allows speech only after a tap on the page, so use the first one after a reload
    const unlock = () => narrator.speak('', language);
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, [isOn, roomId, language]);

  // A phone with a locked screen falls silent. The browser drops the lock whenever the page is hidden.
  useEffect(() => {
    if (!isOn || !roomId || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | null = null;
    let done = false;
    const keepAwake = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (done) next.release();
        else lock = next;
      } catch {
        // Refused, for example to save battery. The narrator works until the screen locks.
      }
    };
    keepAwake();
    document.addEventListener('visibilitychange', keepAwake);
    return () => {
      done = true;
      document.removeEventListener('visibilitychange', keepAwake);
      lock?.release();
    };
  }, [isOn, roomId]);

  // Stop in the middle of a sentence when muted or after leaving the room
  useEffect(() => {
    if (isOn && roomId) return () => narrator.stop();
  }, [isOn, roomId]);

  useEffect(() => {
    const before = heard.current;
    heard.current = room && { roomId: room.id, status: room.status, logIds: new Set(logs.map(l => l.id)) };
    if (!room || !isOn || before?.roomId !== room.id) return;

    const oldest = Date.now() + clockOffset - FRESH_MS;
    logs
      // Bots chat with events too
      .filter(l => l.event && l.type !== 'chat' && !l.target_role && !before.logIds.has(l.id) && Date.parse(l.created_at ?? '') >= oldest)
      .forEach(l => narrator.speak(describeLog(l, t), language));

    if (room.status === before.status) return;
    if (room.status === 'hunter_shot') narrator.speak(t('spectator.phase.hunter_shot'), language);
    if (room.status === 'ended') {
      const jester = players.find(p => p.role === 'Jester' && p.death_reason === 'lynched');
      narrator.speak(t(`gameOver.${outcomeKey(room)}`, { name: jester?.name ?? '' }), language);
      const names = winningSurvivors(room, players);
      if (names) narrator.speak(t('gameOver.survivorWon', { names }), language);
    }
  }, [room, players, logs, clockOffset, isOn, t, language]);

  return null;
}
