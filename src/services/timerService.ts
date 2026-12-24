import { callRpc } from '@/lib/supabase';

/** Ends the current phase if its time is up; the database checks the deadline. */
export const expirePhase = (roomId: string): Promise<void> =>
  callRpc('expire_phase', { p_room_id: roomId });

/** Host only: stops the countdown, or continues it with the time that was left. */
export const setTimerPaused = (roomId: string, paused: boolean): Promise<void> =>
  callRpc('set_timer_paused', { p_room_id: roomId, p_paused: paused });
