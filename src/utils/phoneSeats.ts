import { createLocalStore } from '@/utils/localStore';
import { ACTIVE_ROOM_MAX_AGE_MS, ActiveRoom, forgetActiveRoom, getActiveRoom, getSavedRoom } from '@/utils/session';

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
  /**
   * The room the phone is shared in, and its owner's user ID there. Set until the phone is
   * back with its owner. A second tab can be in another room, so this is not the last room.
   */
  room: ActiveRoom | null;
  /** Who holds the phone now */
  active: number;
  guests: Guest[];
}

const NONE: PhoneSeats = { room: null, active: 0, guests: [] };
const store = createLocalStore<PhoneSeats>('PW_PHONE_SEATS', NONE);

// Left over from an earlier evening
if (store.get().guests.some(g => Date.now() - g.addedAt > 4 * ACTIVE_ROOM_MAX_AGE_MS)) store.set(NONE);

/** Whether the phone changed hands in this tab, which then stays in the shared room. */
let changedHands = false;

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
  add: (room: ActiveRoom, guest: Guest): void => {
    const { room: current, guests } = store.get();
    store.set({ room, active: 0, guests: [...(current?.id === room.id ? guests : []), guest] });
  },
  drop: (slots: number[]): void => {
    const { room, active, guests } = store.get();
    const left = guests.filter(g => !slots.includes(g.slot));
    const goesBack = slots.includes(active);
    if (goesBack) changedHands = true;
    // Whoever lost the seat still holds the phone, so the owner has to take it first
    store.set(left.length > 0 || goesBack ? { room, active: goesBack ? 0 : active, guests: left } : NONE);
  },
  passTo: (slot: number): void => {
    changedHands = true;
    store.set({ ...store.get(), active: slot });
  },
  clear: (): void => {
    changedHands = false;
    if (store.get() !== NONE) store.set(NONE);
  }
};

/** Where the one who holds the phone plays, with their user ID. */
export function roomToResume(): ActiveRoom | null {
  const { room, active, guests } = store.get();
  if (room && (active !== 0 || changedHands)) {
    return { ...room, sessionId: guests.find(g => g.slot === active)?.sessionId ?? room.sessionId };
  }
  return getActiveRoom();
}

/** Everyone who plays on this phone, with their user IDs. */
export function sessionsOnPhone(currentSessionId: string): { slot: number; sessionId: string }[] {
  const { room, active, guests } = store.get();
  const owner = active === 0 ? currentSessionId : room?.sessionId ?? '';
  return [{ slot: 0, sessionId: owner }, ...guests];
}

/**
 * The one who holds the phone is no longer in the room. The phone goes back to its owner,
 * or on to a guest if the host removed the owner. An owner who leaves takes the phone along.
 */
export function giveUpSeat(wasRemoved = false): void {
  const { room, active, guests } = store.get();
  if (active !== 0) {
    phoneSeats.drop([active]);
    return;
  }
  const isSharedRoom = changedHands || room?.id === getSavedRoom()?.id;
  if (isSharedRoom && wasRemoved && guests.length > 0) {
    phoneSeats.passTo(guests[0].slot);
    return;
  }
  forgetActiveRoom();
  if (isSharedRoom) phoneSeats.clear();
}
