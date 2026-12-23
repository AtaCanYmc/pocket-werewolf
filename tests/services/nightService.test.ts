import { describe, it, expect } from 'vitest';
import { checkNightActionsStatus, isDreamWolfAwake } from '@/services/nightService';
import { Player, NightAction } from '@/types/game';

function createMockPlayer(overrides: Partial<Player>): Player {
  return {
    id: 'p-' + Math.random().toString(36).substr(2, 6),
    room_id: 'room-1',
    session_id: 'sess-1',
    name: 'Player',
    avatar: '🐺',
    is_host: false,
    is_ready: true,
    is_alive: true,
    is_revealed: false,
    role: 'Villager',
    team: 'good',
    death_reason: null,
    death_round: null,
    ...overrides
  };
}

describe('checkNightActionsStatus', () => {
  it('correctly tracks status when all required living roles complete their actions', () => {
    const wolf = createMockPlayer({ id: 'wolf-1', role: 'Werewolf', team: 'evil', is_alive: true });
    const seer = createMockPlayer({ id: 'seer-1', role: 'Seer', team: 'good', is_alive: true });
    const doctor = createMockPlayer({ id: 'doctor-1', role: 'Doctor', team: 'good', is_alive: true });
    const villager = createMockPlayer({ id: 'vill-1', role: 'Villager', team: 'good', is_alive: true });

    const players = [wolf, seer, doctor, villager];

    const actions: NightAction[] = [
      { id: '1', room_id: 'room-1', round: 1, actor_id: wolf.id, action_type: 'werewolf_kill', target_id: villager.id },
      { id: '2', room_id: 'room-1', round: 1, actor_id: seer.id, action_type: 'seer_inspect', target_id: wolf.id },
      { id: '3', room_id: 'room-1', round: 1, actor_id: doctor.id, action_type: 'doctor_heal', target_id: villager.id }
    ];

    const result = checkNightActionsStatus(players, actions, 1);
    expect(result.allCompleted).toBe(true);
    expect(result.totalRequired).toBe(3);
    expect(result.totalCompleted).toBe(3);
    expect(result.wolfDone).toBe(true);
    expect(result.seerDone).toBe(true);
    expect(result.doctorDone).toBe(true);
  });

  it('reports allCompleted: false if the Seer has not submitted inspection', () => {
    const wolf = createMockPlayer({ id: 'wolf-1', role: 'Werewolf', team: 'evil', is_alive: true });
    const seer = createMockPlayer({ id: 'seer-1', role: 'Seer', team: 'good', is_alive: true });
    const players = [wolf, seer];

    const actions: NightAction[] = [
      { id: '1', room_id: 'room-1', round: 1, actor_id: wolf.id, action_type: 'werewolf_kill', target_id: seer.id }
    ];

    const result = checkNightActionsStatus(players, actions, 1);
    expect(result.allCompleted).toBe(false);
    expect(result.wolfDone).toBe(true);
    expect(result.seerDone).toBe(false);
    expect(result.totalRequired).toBe(2);
    expect(result.totalCompleted).toBe(1);
  });

  it('waits for a living Sorceress to inspect or pass', () => {
    const sorceress = createMockPlayer({ id: 'sorc-1', role: 'Sorceress', team: 'evil' });
    expect(checkNightActionsStatus([sorceress], [], 1)).toMatchObject({
      allCompleted: false, sorceressDone: false, totalRequired: 1, totalCompleted: 0
    });

    const pass: NightAction = {
      id: '1', room_id: 'room-1', round: 1, actor_id: sorceress.id, action_type: 'sorceress_inspect', target_id: null
    };
    expect(checkNightActionsStatus([sorceress], [pass], 1)).toMatchObject({
      allCompleted: true, sorceressDone: true, totalRequired: 1, totalCompleted: 1
    });
    expect(checkNightActionsStatus([sorceress], [pass], 2).allCompleted).toBe(false);
    expect(checkNightActionsStatus([sorceress, { ...sorceress, id: 'sorc-2' }], [pass], 1).allCompleted).toBe(false);
    expect(checkNightActionsStatus([{ ...sorceress, is_alive: false }], [], 1).allCompleted).toBe(true);
  });

  it('does not require dead roles to act', () => {
    const wolf = createMockPlayer({ id: 'wolf-1', role: 'Werewolf', team: 'evil', is_alive: true });
    const deadSeer = createMockPlayer({ id: 'seer-1', role: 'Seer', team: 'good', is_alive: false });
    const players = [wolf, deadSeer];

    const actions: NightAction[] = [
      { id: '1', room_id: 'room-1', round: 1, actor_id: wolf.id, action_type: 'werewolf_kill', target_id: null }
    ];

    const result = checkNightActionsStatus(players, actions, 1);
    expect(result.allCompleted).toBe(true);
    expect(result.totalRequired).toBe(1);
    expect(result.totalCompleted).toBe(1);
    expect(result.seerDone).toBe(true);
  });
});

describe('isDreamWolfAwake', () => {
  it('isDreamWolfAwake returns false when all Werewolves are alive and true when one dies', () => {
    const allAlive: Player[] = [
      { id: 'w1', room_id: 'r1', session_id: 's1', name: 'W1', avatar: '🐺', is_host: false, is_ready: true, is_alive: true, is_revealed: false, role: 'Werewolf', team: 'evil', death_reason: null, death_round: null },
      { id: 'dw1', room_id: 'r1', session_id: 's2', name: 'DW1', avatar: '🌙', is_host: false, is_ready: true, is_alive: true, is_revealed: false, role: 'DreamWolf', team: 'evil', death_reason: null, death_round: null }
    ];
    expect(isDreamWolfAwake(allAlive)).toBe(false);

    const oneDead: Player[] = [
      { ...allAlive[0], is_alive: false },
      allAlive[1]
    ];
    expect(isDreamWolfAwake(oneDead)).toBe(true);
    expect(checkNightActionsStatus(oneDead, [], 2).wolfDone).toBe(false);
  });
});
