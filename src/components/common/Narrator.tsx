import { useEffect, useRef } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { describeLog, outcomeKey, soloWinner, winningSurvivors } from '@/utils/gameEvents';
import { useWakeLock } from '@/hooks/useWakeLock';
import { narrator, useNarratorEnabled } from '@/utils/narrator';
import { lineForLog, lineForOutcome } from '@/utils/narratorLines';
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

  // A phone with a locked screen falls silent
  useWakeLock(Boolean(isOn && roomId));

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
      .forEach(l => narrator.speak(describeLog(l, t), language, lineForLog(l, t)));

    if (room.status === before.status) return;
    if (room.status === 'hunter_shot') narrator.speak(t('spectator.phase.hunter_shot'), language, { id: 'hunterTurn' });
    if (room.status === 'ended') {
      const outcome = outcomeKey(room, players);
      const name = soloWinner(room, players);
      narrator.speak(t(`gameOver.${outcome}`, { name }), language, lineForOutcome(outcome, name));
      const names = winningSurvivors(room, players);
      if (names) narrator.speak(t('gameOver.survivorWon', { names }), language, { id: 'survivorWon', after: names });
    }
  }, [room, players, logs, clockOffset, isOn, t, language]);

  return null;
}
