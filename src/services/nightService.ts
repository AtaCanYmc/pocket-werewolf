import { callRpc } from '@/lib/supabase';
import { Player, NightAction, NightActionType, NightActionResult } from '@/types/game';

export interface NightStatusResult {
  allCompleted: boolean;
  totalRequired: number;
  totalCompleted: number;
  wolfDone: boolean;
  seerDone: boolean;
  doctorDone: boolean;
  sorceressDone: boolean;
}

/**
 * Submits or updates a night action; a null target is a pass. Resolves to the
 * result the database computed, which for an inspection is what the player learned.
 */
export const submitNightAction = (
  roomId: string,
  actionType: NightActionType,
  targetId: string | null
): Promise<NightActionResult> =>
  callRpc<NightActionResult>('submit_night_action', {
    p_room_id: roomId,
    p_action_type: actionType,
    p_target_id: targetId
  });

/**
 * Applies the night's actions and moves on to dawn, the Hunter's shot or the end.
 */
export const resolveNightPhase = (roomId: string): Promise<void> =>
  callRpc('resolve_night', { p_room_id: roomId });

/**
 * Pure helper: DreamWolf wakes up once at least one regular Werewolf has died.
 */
export function isDreamWolfAwake(players: Player[]): boolean {
  return players.some(p => p.role === 'Werewolf' && !p.is_alive);
}

/**
 * Evaluates whether all required living night roles have submitted their night actions.
 * Mirrors the check in resolve_night(), which has the final say.
 */
export function checkNightActionsStatus(
  players: Player[],
  actions: NightAction[],
  round: number
): NightStatusResult {
  const alivePlayers = players.filter(p => p.is_alive);
  const dreamWolfAwake = isDreamWolfAwake(players);

  const livingWolves = alivePlayers.filter(
    p => p.role === 'Werewolf' || (p.role === 'DreamWolf' && dreamWolfAwake)
  );
  const livingSeer = alivePlayers.find(p => p.role === 'Seer');
  const livingDoctor = alivePlayers.find(p => p.role === 'Doctor');
  const livingSorceresses = alivePlayers.filter(p => p.role === 'Sorceress');

  // Werewolf pack requires at least 1 action (attack or pass) submitted by living wolves
  const wolfDone = livingWolves.length === 0 || actions.some(
    a => a.round === round && a.action_type === 'werewolf_kill'
  );

  // Seer requires 1 inspection
  const seerDone = !livingSeer || actions.some(
    a => a.round === round && a.actor_id === livingSeer.id && a.action_type === 'seer_inspect'
  );

  // Doctor requires 1 protection
  const doctorDone = !livingDoctor || actions.some(
    a => a.round === round && a.actor_id === livingDoctor.id && a.action_type === 'doctor_heal'
  );

  // Every Sorceress requires 1 inspection
  const sorceressDone = livingSorceresses.every(s => actions.some(
    a => a.round === round && a.actor_id === s.id && a.action_type === 'sorceress_inspect'
  ));

  let totalRequired = 0;
  let totalCompleted = 0;

  if (livingWolves.length > 0) {
    totalRequired++;
    if (wolfDone) totalCompleted++;
  }
  if (livingSeer) {
    totalRequired++;
    if (seerDone) totalCompleted++;
  }
  if (livingDoctor) {
    totalRequired++;
    if (doctorDone) totalCompleted++;
  }
  if (livingSorceresses.length > 0) {
    totalRequired++;
    if (sorceressDone) totalCompleted++;
  }

  const allCompleted = (totalRequired === 0) || (totalCompleted >= totalRequired);

  return {
    allCompleted,
    totalRequired,
    totalCompleted,
    wolfDone,
    seerDone,
    doctorDone,
    sorceressDone
  };
}
