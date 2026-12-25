import { createLocalStore } from '@/utils/localStore';
import { forgetActiveRoom, getSavedRoom } from '@/utils/session';

/** Someone without a phone, who plays on this one. */
export interface Guest {
  /** Which of this browser's sign-ins is theirs. The owner of the phone has slot 0. */
  slot: number;
  name: string;
  /** Their Supabase user ID */
  sessionId: string;
  addedAt: number;
}

interface PhoneSeats {
  /** Set while the phone is shared, and until it is back with its owner */
  roomId: string | null;
  /** Who holds the phone now */
  active: number;
  guests: Guest[];
}

const NONE: PhoneSeats = { roomId: null, active: 0, guests: [] };
const store = createLocalStore<PhoneSeats>('PW_PHONE_SEATS', NONE);

// Left over from an earlier room. An invite in a second tab does not end the game in the first.
if (store.get().roomId !== null && store.get().roomId !== getSavedRoom()?.id) store.set(NONE);

export const phoneSeats = {
  get: store.get,
  use: store.use,

  /** The lowest free slot, so that a later guest signs in as the same user as an earlier one. */
  freeSlot: (from = 1): number => {
    const taken = store.get().guests.map(g => g.slot);
    let slot = from;
    while (taken.includes(slot)) slot++;
    return slot;
  },
  add: (roomId: string, guest: Guest): void => {
    const { roomId: current, guests } = store.get();
    store.set({ roomId, active: 0, guests: [...(current === roomId ? guests : []), guest] });
  },
  drop: (slots: number[]): void => {
    const { roomId, active, guests } = store.get();
    const left = guests.filter(g => !slots.includes(g.slot));
    const goesBack = slots.includes(active);
    // Whoever lost the seat still holds the phone, so the owner has to take it first
    store.set(left.length > 0 || goesBack ? { roomId, active: goesBack ? 0 : active, guests: left } : NONE);
  },
  passTo: (slot: number): void => store.set({ ...store.get(), active: slot }),
  clear: (): void => {
    if (store.get() !== NONE) store.set(NONE);
  }
};

/** Everyone who plays on this phone, with their user IDs. */
export function sessionsOnPhone(currentSessionId: string): { slot: number; sessionId: string }[] {
  const { active, guests } = store.get();
  const owner = active === 0 ? currentSessionId : getSavedRoom()?.sessionId ?? '';
  return [{ slot: 0, sessionId: owner }, ...guests];
}

/**
 * The one who holds the phone is no longer in the room. The phone goes back to its owner,
 * or on to a guest if the host removed the owner. An owner who leaves takes the phone along.
 */
export function giveUpSeat(wasRemoved = false): void {
  const { active, guests } = store.get();
  if (active !== 0) {
    phoneSeats.drop([active]);
    return;
  }
  if (wasRemoved && guests.length > 0) {
    phoneSeats.passTo(guests[0].slot);
    return;
  }
  forgetActiveRoom();
  phoneSeats.clear();
}
