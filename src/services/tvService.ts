import { callRpc } from '@/lib/supabase';

/** Lets this browser wait as a TV for 15 minutes, and returns the code that the host enters. */
export const offerTv = (): Promise<string> => callRpc<string>('offer_tv', {}, { isRepeatable: true });

/** The code of the room that a host put on this TV, or null while it waits. */
export const getTvRoom = (): Promise<string | null> => callRpc<string | null>('get_tv_room', {});

/** Puts the room on the TV with this code. Resolves to false if no TV waits under it. */
export const pairTv = (roomId: string, code: string): Promise<boolean> =>
  callRpc<boolean>('pair_tv', { p_room_id: roomId, p_code: code.toUpperCase().replace(/[^A-Z0-9]/g, '') });
