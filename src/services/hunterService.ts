import { getSupabase } from '@/lib/supabase';
import { ROLES } from '@/config/roles';
import { Player, PendingHunter, RoomSettings } from '@/types/game';
import { checkWinCondition } from './winCondition';
import { advanceToNight } from './nightService';
import { logger } from '@/utils/logger';

/**
 * Pure helper: returns the first dying Hunter among deadPlayerIds, or null.
 */
export function findDyingHunter(players: Player[], deadPlayerIds: string[]): Player | null {
  if (deadPlayerIds.length === 0) return null;
  const deadSet = new Set(deadPlayerIds);
  return players.find(p => deadSet.has(p.id) && p.role === 'Hunter') || null;
}

/**
 * Resolves the Hunter's final shot, updates casualties, clears pendingHunter,
 * checks win conditions, and transitions to the next phase.
 */
export async function resolveHunterShot(
  roomId: string,
  round: number,
  players: Player[],
  targetId: string | null,
  pendingHunter: PendingHunter,
  settings?: RoomSettings
): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  const revealRole = settings?.revealRoleOnDeath !== false;
  let updatedPlayers = [...players];

  if (targetId) {
    const target = players.find(p => p.id === targetId && p.is_alive);
    if (target) {
      const { error: playerError } = await supabase
        .from('players')
        .update({
          is_alive: false,
          death_reason: 'hunter_shot',
          death_round: round,
          is_revealed: revealRole
        })
        .eq('id', target.id);

      if (playerError) {
        logger.error('Failed to update hunter shot target:', playerError);
        throw playerError;
      }

      const roleDef = target.role ? ROLES[target.role] : null;
      const roleName = roleDef ? roleDef.name : target.role;
      const roleSuffix = revealRole && roleName ? ` (${roleName})` : '';

      await supabase.from('game_logs').insert([
        {
          room_id: roomId,
          round,
          message: `🏹 Hunter's final shot! ${target.name}${roleSuffix} was taken down!`,
          type: pendingHunter.returnTo === 'dawn' ? 'night_result' : 'lynch'
        }
      ]);

      updatedPlayers = updatedPlayers.map(p =>
        p.id === target.id
          ? { ...p, is_alive: false, is_revealed: revealRole, death_reason: 'hunter_shot' }
          : p
      );
    }
  } else {
    await supabase.from('game_logs').insert([
      {
        room_id: roomId,
        round,
        message: '🏹 The Hunter held their fire and spared everyone.',
        type: pendingHunter.returnTo === 'dawn' ? 'night_result' : 'lynch'
      }
    ]);
  }

  const cleanedSettings: RoomSettings = { ...(settings || {}), pendingHunter: null };
  const winResult = checkWinCondition(updatedPlayers);

  if (winResult) {
    const { error } = await supabase
      .from('rooms')
      .update({
        status: 'ended',
        winner: winResult,
        settings: cleanedSettings,
        updated_at: new Date().toISOString()
      })
      .eq('id', roomId);
    if (error) {
      logger.error('Failed to end game after hunter shot:', error);
      throw error;
    }
  } else if (pendingHunter.returnTo === 'dawn') {
    const { error } = await supabase
      .from('rooms')
      .update({
        status: 'dawn',
        settings: cleanedSettings,
        updated_at: new Date().toISOString()
      })
      .eq('id', roomId);
    if (error) {
      logger.error('Failed to transition to dawn after hunter shot:', error);
      throw error;
    }
  } else {
    await supabase
      .from('rooms')
      .update({
        settings: cleanedSettings,
        updated_at: new Date().toISOString()
      })
      .eq('id', roomId);
    await advanceToNight(roomId, pendingHunter.nextRound);
  }
}
