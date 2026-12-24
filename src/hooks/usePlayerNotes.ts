import { useSyncExternalStore } from 'react';
import { useGame } from '@/context/GameContext';

export type Mark = 'suspect' | 'trust';

interface PlayerNotes {
  /** The game these notes belong to. A new game starts with empty ones. */
  gameId: string;
  marks: Record<string, Mark>;
  text: string;
}

const STORAGE_KEY = 'PW_NOTES';
const NEXT_MARK: Record<Mark | 'none', Mark | undefined> = { none: 'suspect', suspect: 'trust', trust: undefined };
const listeners = new Set<() => void>();
const empty: PlayerNotes = { gameId: '', marks: {}, text: '' };

function load(): PlayerNotes {
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') };
  } catch {
    return empty;
  }
}

let stored = load();

function save(next: PlayerNotes): void {
  stored = next;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach(notify => notify());
}

// Another tab changed the notes. Without this, the next change here would overwrite them.
window.addEventListener('storage', e => {
  if (e.key !== STORAGE_KEY && e.key !== null) return;
  stored = load();
  listeners.forEach(notify => notify());
});

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
};

/** What this player thinks of the others in the current game. Kept in this browser only. */
export function usePlayerNotes() {
  const { room, logs } = useGame();
  const current = useSyncExternalStore(subscribe, () => stored);
  // A room can play several games, and each one starts with a new log
  const gameId = logs?.find(l => l.event?.key === 'gameStarted')?.id ?? room?.id ?? '';
  const notes = current.gameId === gameId ? current : { ...empty, gameId };

  return {
    marks: notes.marks,
    text: notes.text,
    setText: (text: string) => save({ ...notes, text }),
    /** Goes from no mark to suspect, to trust, and back. */
    cycleMark: (playerId: string) => {
      const marks = { ...notes.marks };
      const next = NEXT_MARK[marks[playerId] ?? 'none'];
      if (next) marks[playerId] = next;
      else delete marks[playerId];
      save({ ...notes, marks });
    }
  };
}
