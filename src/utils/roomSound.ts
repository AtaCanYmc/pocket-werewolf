import { createLocalStore } from '@/utils/localStore';

/**
 * Whether this phone plays the sounds that belong to the whole room, such as the bell
 * at dawn. Around one table, one phone is enough, so by default it is the host's.
 */
const store = createLocalStore<{ choice: boolean | null }>('PW_ROOM_SOUND', { choice: null });

export const playsRoomSound = (isHost: boolean): boolean => store.get().choice ?? isHost;

export const usePlaysRoomSound = (isHost: boolean): boolean => store.use().choice ?? isHost;

export const setPlaysRoomSound = (choice: boolean): void => store.set({ choice });
