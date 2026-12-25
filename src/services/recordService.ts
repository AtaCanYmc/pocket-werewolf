import { callRpc } from '@/lib/supabase';
import { PlayerStats, readStats } from '@/utils/playerStats';

/** Keeps a copy of the record in the database for 15 minutes and returns the code for it. */
export function offerRecord(stats: PlayerStats): Promise<string> {
  return callRpc<string>('offer_record', { p_record: stats });
}

/** The record under a code, or null if there is none (any more). */
export async function takeRecord(code: string): Promise<PlayerStats | null> {
  return readStats(await callRpc<unknown>('take_record', { p_code: code.toUpperCase().replace(/[^A-Z0-9]/g, '') }));
}
