import { useGame } from '@/context/GameContext';
import { currentGameId } from '@/utils/gameEvents';
import { createLocalStore } from '@/utils/localStore';
import { phoneSeats } from '@/utils/phoneSeats';

export type Mark = 'suspect' | 'trust';

interface PlayerNotes {
  /** The game these notes belong to. A new game starts with empty ones. */
  gameId: string;
  marks: Record<string, Mark>;
  text: string;
}

const NEXT_MARK: Record<Mark | 'none', Mark | undefined> = { none: 'suspect', suspect: 'trust', trust: undefined };
const empty: PlayerNotes = { gameId: '', marks: {}, text: '' };

const stores = new Map<number, ReturnType<typeof createLocalStore<PlayerNotes>>>();
/** Everyone who plays on this phone has notes of their own. */
function storeOf(slot: number) {
  const store = stores.get(slot) ?? createLocalStore<PlayerNotes>(slot === 0 ? 'PW_NOTES' : `PW_NOTES_${slot}`, empty);
  stores.set(slot, store);
  return store;
}

/** What this player thinks of the others in the current game. Kept in this browser only. */
export function usePlayerNotes() {
  const { room, logs } = useGame();
  const store = storeOf(phoneSeats.use().active);
  const current = store.use();
  const gameId = currentGameId(room, logs);
  const notes = current.gameId === gameId ? current : { ...empty, gameId };

  return {
    marks: notes.marks,
    text: notes.text,
    setText: (text: string) => store.set({ ...notes, text }),
    /** Goes from no mark to suspect, to trust, and back. */
    cycleMark: (playerId: string) => {
      const marks = { ...notes.marks };
      const next = NEXT_MARK[marks[playerId] ?? 'none'];
      if (next) marks[playerId] = next;
      else delete marks[playerId];
      store.set({ ...notes, marks });
    }
  };
}
