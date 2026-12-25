import { createLocalStore } from '@/utils/localStore';

/** The room that this browser shows on a big screen, for everyone to look at. */
export const tvScreen = createLocalStore<{ roomId: string | null }>('PW_TV', { roomId: null });
