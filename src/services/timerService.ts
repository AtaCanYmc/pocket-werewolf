import { browserActions } from './browserActions';
import { callRpc } from '@/lib/supabase';

/** Host only: stops the countdown, or continues it with the time that was left. */
export const setTimerPaused = (roomId: string, paused: boolean): Promise<void> =>
  callRpc('set_timer_paused', { p_room_id: roomId, p_paused: paused });

export const { expirePhase } = browserActions;
