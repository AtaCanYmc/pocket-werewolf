// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ROLES } from '@/config/roles';
import { FinishedGame, GameLog, NightActionResult, Player, PlayerView, Room, RoleId } from '@/types/game';
import { createTestDb, TestDb, userId } from './testDb';

let t: TestDb;
let roomId: string;

beforeAll(async () => {
  t = await createTestDb();
}, 60_000);
beforeEach(() => t.asAdmin('DELETE FROM rooms; DELETE FROM private.rate_limits'));
afterAll(() => t.db.close());

const HOST = 0;
const as = (seat: number, name: string, ...args: unknown[]) => t.rpc(userId(seat + 1), name, roomId, ...args);

const getRoom = async () => (await t.select<Room>('SELECT * FROM rooms WHERE id = $1', [roomId]))[0];
const getPlayer = async (seat: number) =>
  (await t.select<Player>('SELECT * FROM players WHERE room_id = $1 AND session_id = $2', [roomId, userId(seat + 1)]))[0];
const idOf = async (seat: number) => (await getPlayer(seat)).id;
const getLogs = async () =>
  (await t.select<GameLog>('SELECT * FROM game_logs WHERE room_id = $1', [roomId])).map(l => l.message);
const getEvents = async () =>
  (await t.select<GameLog>('SELECT * FROM game_logs WHERE room_id = $1', [roomId])).map(l => l.event);

/** Opens a lobby with one player per role. Seat 0 is the host. */
async function openLobby(roles: RoleId[], settings: object = {}) {
  const deck = JSON.stringify(roles.map(role => ({ role, count: 1 })));
  const { room } = await t.rpc<{ room: Room }>(userId(1), 'create_room', 'P0', '🐺', deck, JSON.stringify(settings));
  roomId = room.id;
  for (let seat = 1; seat < roles.length; seat++) {
    await t.rpc(userId(seat + 1), 'join_room', room.code, `P${seat}`, '🦇');
  }
}

/** Starts a game in the first night, with roles[n] in seat n instead of a random deal. */
async function startNight(roles: RoleId[], settings: object = {}) {
  await openLobby(roles, settings);
  await as(HOST, 'start_game');
  for (const [seat, role] of roles.entries()) {
    await t.asAdmin(`UPDATE players SET role = '${role}', team = '${ROLES[role].team}'
      WHERE room_id = '${roomId}' AND session_id = '${userId(seat + 1)}'`);
  }
  await as(HOST, 'advance_phase', 'role_reveal');
}

const act = async (seat: number, action: string, target: number | null) =>
  await as(seat, 'submit_night_action', action, target === null ? null : await idOf(target)) as NightActionResult;
const vote = async (seat: number, target: number | null) =>
  as(seat, 'submit_vote', target === null ? null : await idOf(target));

/** Goes from dawn to an open vote. */
async function openVoting() {
  await as(HOST, 'advance_phase', 'dawn');
  await as(HOST, 'advance_phase', 'day');
}

/** Moves the deadline of the current phase into the past. */
const runOutTheClock = () =>
  t.asAdmin(`UPDATE rooms SET phase_end_time = clock_timestamp() - interval '1 second' WHERE id = '${roomId}'`);
const LIMITS = { nightDuration: 45, dayDuration: 90, votingDuration: 30 };

describe('speaking turns', () => {
  const villagers: RoleId[] = ['Villager', 'Werewolf', 'Villager', 'Villager', 'Villager'];
  const speakers = async () => (await getRoom()).settings.speakers;
  const ids = (...seats: number[]) => Promise.all(seats.map(idOf));
  const secondsLeft = async () => (new Date((await getRoom()).phase_end_time!).getTime() - Date.now()) / 1000;

  /** Dawn of the first day. The wolf takes P4. */
  async function reachDay(settings: object = {}, prepare = async () => {}) {
    await startNight(villagers, { speakingTurns: true, dayDuration: 90, ...settings });
    // In this database several players can join in the same millisecond
    for (const seat of villagers.keys()) {
      await t.asAdmin(`UPDATE players SET joined_at = now() + interval '${seat} seconds' WHERE session_id = '${userId(seat + 1)}'`);
    }
    await act(1, 'werewolf_kill', 4);
    await as(HOST, 'resolve_night');
    await prepare();
    await as(HOST, 'advance_phase', 'dawn');
  }

  it('give each of the living 45 seconds, then the day its usual time', async () => {
    await reachDay();
    expect(await speakers()).toEqual(await ids(0, 1, 2, 3));
    expect(await secondsLeft()).toBeLessThanOrEqual(45);
    await as(0, 'end_turn', await idOf(0));
    await as(0, 'end_turn', await idOf(0)); // Sent twice
    expect(await speakers()).toEqual(await ids(1, 2, 3));
    await expect(as(2, 'end_turn', await idOf(1))).rejects.toThrow('Only the speaker or the host');
    await as(HOST, 'end_turn', await idOf(1));
    for (const phone of [3, 2]) {
      await runOutTheClock();
      await as(phone, 'expire_phase');
      await as(HOST, 'expire_phase'); // Every phone calls it
    }
    expect(await getRoom()).toMatchObject({ status: 'day', phase_timer_seconds: 90 });
    expect(await speakers()).toBeUndefined();
    await runOutTheClock();
    await as(2, 'expire_phase');
    expect((await getRoom()).status).toBe('voting');
  });

  it('have a clock in a game without time limits, but the day after them has none', async () => {
    await reachDay({ dayDuration: 0 });
    for (const seat of [0, 1, 2, 3]) {
      expect(await secondsLeft()).toBeGreaterThan(40);
      await as(seat, 'end_turn', await idOf(seat));
    }
    expect(await getRoom()).toMatchObject({ status: 'day', phase_end_time: null });
  });

  it('begin with another player the next day, and end when the host opens the vote', async () => {
    await reachDay();
    await as(HOST, 'advance_phase', 'day');
    expect((await getRoom()).status).toBe('voting');
    expect(await speakers()).toBeUndefined();
    for (const seat of [0, 1, 2, 3]) await vote(seat, null);
    await as(HOST, 'resolve_voting');
    await act(1, 'werewolf_kill', null);
    await as(HOST, 'resolve_night');
    await as(HOST, 'advance_phase', 'dawn');
    expect(await speakers()).toEqual(await ids(1, 2, 3, 0));
  });

  it('pass over someone who left, and bots', async () => {
    await reachDay({}, () => t.asAdmin(`UPDATE players SET is_bot = true WHERE session_id = '${userId(3)}'`));
    expect(await speakers()).toEqual(await ids(0, 1, 3));
    await t.asAdmin(`UPDATE players SET is_bot = true WHERE session_id = '${userId(2)}'`);
    await as(HOST, 'end_turn', await idOf(0));
    expect(await speakers()).toEqual(await ids(3));
  });

  it('go on when the speaker leaves', async () => {
    await reachDay();
    await as(HOST, 'end_turn', await idOf(0));
    const next = await ids(2, 3);
    await as(1, 'leave_room');
    expect(await speakers()).toEqual(next);
    expect(await secondsLeft()).toBeGreaterThan(40);
  });

  it('come before a trial, and cannot be set up through the settings', async () => {
    await reachDay({ trial: true });
    await as(HOST, 'advance_phase', 'day');
    const { settings } = await getRoom();
    expect(settings.court).toEqual({ stage: 'accusing' });
    expect(settings.speakers).toBeUndefined();
    await openLobby(villagers);
    await as(HOST, 'update_settings', JSON.stringify({ speakers: ['x'] }));
    expect(await speakers()).toBeUndefined();
  });

  it('are only there with the house rule', async () => {
    await reachDay({ speakingTurns: false });
    expect(await getRoom()).toMatchObject({ status: 'day', phase_timer_seconds: 90 });
    expect(await speakers()).toBeUndefined();
  });
});

describe('phase timers', () => {
  const secondsLeft = async () => {
    const { phase_end_time } = await getRoom();
    return phase_end_time ? (new Date(phase_end_time).getTime() - Date.now()) / 1000 : null;
  };

  it('starts a countdown for each phase from the room settings', async () => {
    await startNight(['Villager', 'Werewolf', 'Villager', 'Villager'], LIMITS);
    expect(await getRoom()).toMatchObject({ status: 'night', phase_timer_seconds: 45 });
    expect(await secondsLeft()).toBeGreaterThan(40);
    expect(await secondsLeft()).toBeLessThanOrEqual(45);

    await runOutTheClock();
    await as(2, 'expire_phase');
    expect(await getRoom()).toMatchObject({ status: 'dawn', phase_end_time: null });

    await as(HOST, 'advance_phase', 'dawn');
    expect(await getRoom()).toMatchObject({ status: 'day', phase_timer_seconds: 90 });
    await runOutTheClock();
    await as(2, 'expire_phase');
    expect(await getRoom()).toMatchObject({ status: 'voting', phase_timer_seconds: 30 });
  });

  it.each([
    ['no durations', {}],
    ['a zero duration', { nightDuration: 0 }],
    ['an invalid duration', { nightDuration: 'soon' }]
  ])('has no limit with %s', async (_, settings) => {
    await startNight(['Villager', 'Werewolf', 'Villager'], settings);
    expect((await getRoom()).phase_end_time).toBeNull();
    await as(HOST, 'expire_phase');
    expect((await getRoom()).status).toBe('night');
  });

  it('does nothing before the deadline, and nothing twice', async () => {
    await startNight(['Villager', 'Werewolf', 'Villager', 'Villager'], LIMITS);
    await as(HOST, 'expire_phase');
    expect((await getRoom()).status).toBe('night');

    await act(1, 'werewolf_kill', 2);
    await runOutTheClock();
    await as(HOST, 'expire_phase');
    await as(3, 'expire_phase');
    expect((await getRoom()).status).toBe('dawn');
    expect((await getPlayer(2)).is_alive).toBe(false);
  });

  it('does not wake the room when a phone calls too early', async () => {
    await startNight(['Villager', 'Werewolf', 'Villager'], LIMITS);
    const before = await getRoom();
    await as(2, 'expire_phase');
    expect(await getRoom()).toEqual(before);
  });

  it('counts the votes that are in when the vote runs out', async () => {
    await startNight(['Villager', 'Werewolf', 'Villager', 'Villager', 'Villager'], LIMITS);
    await runOutTheClock();
    await as(HOST, 'expire_phase');
    await openVoting();
    await vote(0, 4);
    await runOutTheClock();
    await as(1, 'expire_phase');
    expect((await getPlayer(4)).death_reason).toBe('lynched');
    expect(await getRoom()).toMatchObject({ status: 'night', round: 2, phase_timer_seconds: 45 });
  });

  it('holds fire for a Hunter who does not shoot in time', async () => {
    await startNight(['Villager', 'Werewolf', 'Hunter', 'Villager', 'Villager'], LIMITS);
    await act(1, 'werewolf_kill', 2);
    await as(HOST, 'resolve_night');
    expect(await getRoom()).toMatchObject({ status: 'hunter_shot', phase_timer_seconds: 30 });
    await runOutTheClock();
    await as(3, 'expire_phase');
    expect((await getRoom()).status).toBe('dawn');
  });

  it('lets only the host pause, and keeps the time that was left', async () => {
    await startNight(['Villager', 'Werewolf', 'Villager'], LIMITS);
    await expect(as(1, 'set_timer_paused', true)).rejects.toThrow('Only the host');

    await as(HOST, 'set_timer_paused', true);
    const paused = await getRoom();
    expect(paused).toMatchObject({ is_timer_paused: true, phase_end_time: null });
    expect(paused.timer_remaining_ms).toBeGreaterThan(40_000);
    await as(HOST, 'expire_phase');
    expect((await getRoom()).status).toBe('night');

    await t.asAdmin('UPDATE rooms SET timer_remaining_ms = 20000');
    await as(HOST, 'set_timer_paused', false);
    expect(await getRoom()).toMatchObject({ is_timer_paused: false, timer_remaining_ms: 0 });
    expect(await secondsLeft()).toBeGreaterThan(15);
    expect(await secondsLeft()).toBeLessThanOrEqual(20);
  });

  it('refuses a user who is not in the room', async () => {
    await startNight(['Villager', 'Werewolf', 'Villager'], LIMITS);
    await runOutTheClock();
    await expect(as(40, 'expire_phase')).rejects.toThrow('not in this room');
    expect((await getRoom()).status).toBe('night');
  });
});

describe('role catalogue', () => {
  it('matches src/config/roles.ts', async () => {
    const rows = await t.select('SELECT id, team, name FROM private.roles ORDER BY id');
    const expected = Object.values(ROLES).map(({ id, team, name }) => ({ id, team, name }));
    expect(rows).toEqual(expected.sort((a, b) => (a.id < b.id ? -1 : 1)));
  });
});

describe('start_game', () => {
  it('deals every role in the deck once', async () => {
    const roles: RoleId[] = ['Werewolf', 'Seer', 'Doctor', 'Hunter'];
    await openLobby(roles);
    await as(HOST, 'start_game');
    const players = await t.select<Player>('SELECT * FROM players WHERE room_id = $1', [roomId]);
    expect(players.map(p => p.role).sort()).toEqual([...roles].sort());
    for (const p of players) expect(p.team).toBe(ROLES[p.role!].team);
    expect((await getRoom()).status).toBe('role_reveal');
  });

  it('shuffles', async () => {
    const roles: RoleId[] = ['Werewolf', 'Seer', 'Doctor', 'Witch', 'Hunter', 'Villager'];
    await openLobby(roles);
    const deals = new Set<string>();
    for (let i = 0; i < 6; i++) {
      await as(HOST, 'start_game');
      const dealt = await t.select<Player>('SELECT role FROM players WHERE room_id = $1 ORDER BY id', [roomId]);
      deals.add(dealt.map(p => p.role).join());
      await t.asAdmin(`UPDATE rooms SET status = 'lobby'`);
    }
    expect(deals.size).toBeGreaterThan(1);
  });

  it('needs the host, a matching deck and valid roles', async () => {
    await openLobby(['Werewolf', 'Seer', 'Villager']);
    await expect(as(1, 'start_game')).rejects.toThrow(/Only the host/);
    await as(HOST, 'update_deck', JSON.stringify([{ role: 'Werewolf', count: 2 }]));
    await expect(as(HOST, 'start_game')).rejects.toThrow(/one role per player/);
    await as(HOST, 'update_deck', JSON.stringify([{ role: 'Vampire', count: 3 }]));
    await expect(as(HOST, 'start_game')).rejects.toThrow(/invalid role/);
    await as(HOST, 'update_deck', JSON.stringify([{ role: 'Villager', count: 1e9 }]));
    await expect(as(HOST, 'start_game')).rejects.toThrow(/invalid role/);
  });
});

describe('advance_phase', () => {
  it('ignores a repeated click and refuses other players', async () => {
    await startNight(['Werewolf', 'Villager', 'Villager', 'Villager']);
    await as(HOST, 'advance_phase', 'role_reveal');
    expect((await getLogs()).filter(m => m.startsWith('Night 1'))).toHaveLength(1);
    await expect(as(HOST, 'advance_phase', 'night')).rejects.toThrow(/cannot be skipped/);
    await expect(as(1, 'advance_phase', 'night')).rejects.toThrow(/Only the host/);
  });
});

describe('submit_night_action', () => {
  it('accepts an action only from a living player with that role', async () => {
    await startNight(['Werewolf', 'Seer', 'Doctor', 'Villager', 'Villager']);
    await expect(act(3, 'werewolf_kill', 1)).rejects.toThrow(/cannot do this/);
    await expect(act(0, 'seer_inspect', 1)).rejects.toThrow(/cannot do this/);
    await expect(act(0, 'nonsense', 1)).rejects.toThrow(/cannot do this/);
    await expect(act(0, 'werewolf_kill', 0)).rejects.toThrow(/cannot choose/);
    await t.asAdmin(`UPDATE players SET is_alive = false WHERE role = 'Doctor'`);
    await expect(act(2, 'doctor_heal', 1)).rejects.toThrow(/cannot do this/);
    await expect(act(0, 'werewolf_kill', 2)).rejects.toThrow(/cannot choose/);
  });

  it('tells the Seer the truth, once per night', async () => {
    await startNight(['Seer', 'Werewolf', 'Villager', 'Villager']);
    expect(await act(0, 'seer_inspect', 1)).toMatchObject({ targetName: 'P1', isEvil: true });
    await expect(act(0, 'seer_inspect', 2)).rejects.toThrow(/already used/);
  });

  it('tells the Sorceress whether her target is the Seer, once per night', async () => {
    await startNight(['Sorceress', 'Seer', 'Werewolf', 'Villager', 'Villager', 'Villager']);
    expect(await act(0, 'sorceress_inspect', 1)).toEqual({ targetId: await idOf(1), targetName: 'P1', isSeer: true });
    await expect(act(0, 'sorceress_inspect', 2)).rejects.toThrow(/already used/);
    await t.asAdmin('DELETE FROM night_actions');
    expect(await act(0, 'sorceress_inspect', 2)).toEqual({ targetId: await idOf(2), targetName: 'P2', isSeer: false });
  });

  it('follows the self-protect setting', async () => {
    await startNight(['Doctor', 'Werewolf', 'Villager', 'Villager'], { allowSelfProtect: false });
    await expect(act(0, 'doctor_heal', 0)).rejects.toThrow(/cannot choose/);
    await t.asAdmin(`UPDATE rooms SET settings = '{}'`);
    await expect(act(0, 'doctor_heal', 0)).resolves.toBeNull();
  });

  it('wakes the Dream Wolf once a Werewolf has died', async () => {
    await startNight(['DreamWolf', 'Werewolf', 'Villager', 'Villager', 'Villager', 'Villager']);
    await expect(act(0, 'werewolf_kill', 2)).rejects.toThrow(/cannot do this/);
    await t.asAdmin(`UPDATE players SET is_alive = false WHERE role = 'Werewolf'`);
    await expect(act(0, 'werewolf_kill', 2)).resolves.toBeNull();
  });
});

describe('resolve_night', () => {
  it('waits for the pack, the Seer and the Doctor', async () => {
    await startNight(['Werewolf', 'Seer', 'Doctor', 'Witch', 'Villager', 'Villager']);
    await act(0, 'werewolf_kill', 4);
    await act(1, 'seer_inspect', null);
    await expect(as(HOST, 'resolve_night')).rejects.toThrow(/not finished/);
    await act(2, 'doctor_heal', null);
    await as(HOST, 'resolve_night');
    expect(await getRoom()).toMatchObject({ status: 'dawn' });
    expect(await getPlayer(4)).toMatchObject({ is_alive: false, is_revealed: true, death_reason: 'night_kill', death_round: 1 });
  });

  it('waits for a living Sorceress to inspect or pass', async () => {
    await startNight(['Werewolf', 'Sorceress', 'Villager', 'Villager', 'Villager', 'Villager']);
    await act(0, 'werewolf_kill', null);
    await expect(as(HOST, 'resolve_night')).rejects.toThrow(/not finished/);
    await act(1, 'sorceress_inspect', null);
    await as(HOST, 'resolve_night');
    expect((await getRoom()).status).toBe('dawn');
  });

  it('lets the Doctor save the target', async () => {
    await startNight(['Werewolf', 'Doctor', 'Villager', 'Villager']);
    await act(0, 'werewolf_kill', 2);
    await act(1, 'doctor_heal', 2);
    await as(HOST, 'resolve_night');
    expect((await getPlayer(2)).is_alive).toBe(true);
  });

  it('lets the Witch use both potions, each once per game', async () => {
    await startNight(['Werewolf', 'Witch', 'Villager', 'Villager', 'Villager', 'Villager']);
    await expect(act(1, 'witch_heal', 2)).rejects.toThrow(/cannot choose/);
    await act(0, 'werewolf_kill', 2);
    await act(1, 'witch_heal', 2);
    await act(1, 'witch_kill', 3);
    await as(HOST, 'resolve_night');
    expect((await getPlayer(2)).is_alive).toBe(true);
    expect(await getPlayer(3)).toMatchObject({ is_alive: false, death_reason: 'witch_poison' });
    expect(await getPlayer(1)).toMatchObject({ witch_used_save: true, witch_used_kill: true });
    await t.asAdmin(`UPDATE rooms SET status = 'night', round = 2`);
    await expect(act(1, 'witch_kill', 2)).rejects.toThrow(/cannot do this/);
  });

  it('follows the majority of the pack', async () => {
    await startNight(['Werewolf', 'Werewolf', 'Werewolf', ...Array<RoleId>(6).fill('Villager')]);
    await act(0, 'werewolf_kill', 4);
    await act(1, 'werewolf_kill', 5);
    await act(2, 'werewolf_kill', 5);
    await as(HOST, 'resolve_night');
    expect((await getPlayer(4)).is_alive).toBe(true);
    expect((await getPlayer(5)).is_alive).toBe(false);
  });

  it('counts only the current night', async () => {
    await startNight(['Werewolf', ...Array<RoleId>(6).fill('Villager')]);
    await act(0, 'werewolf_kill', 1);
    await as(HOST, 'resolve_night');
    await openVoting();
    for (const seat of [0, 2, 3, 4, 5, 6]) await vote(seat, null);
    await as(HOST, 'resolve_voting');
    expect(await getRoom()).toMatchObject({ status: 'night', round: 2 });
    await act(0, 'werewolf_kill', 2);
    await as(HOST, 'resolve_night');
    expect(await getPlayer(2)).toMatchObject({ is_alive: false, death_round: 2 });
  });

  it('ends the game when the wolves reach parity', async () => {
    await startNight(['Werewolf', 'Villager', 'Villager']);
    await act(0, 'werewolf_kill', 1);
    await as(HOST, 'resolve_night');
    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'evil' });
  });
});

describe('voting', () => {
  async function toVoting(roles: RoleId[], settings: object = {}) {
    await startNight(roles, settings);
    await act(roles.indexOf('Werewolf'), 'werewolf_kill', null);
    await as(HOST, 'resolve_night');
    await openVoting();
  }

  it('executes the top suspect, and the village wins with the last wolf gone', async () => {
    await toVoting(['Villager', 'Werewolf', 'Villager', 'Villager']);
    await vote(0, 1);
    await vote(1, 0);
    await vote(2, 1);
    await expect(as(HOST, 'resolve_voting')).rejects.toThrow(/not voted/);
    await vote(3, 1);
    await as(HOST, 'resolve_voting');
    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'good' });
    expect(await getLogs()).toContain('⚖️ The village made its decision: P1 (Kurtadam) was executed!');
    expect(await getEvents()).toContainEqual({ key: 'executed', player: 'P1', role: 'Werewolf' });
  });

  it('hides the role when the room is set to', async () => {
    await toVoting(['Villager', 'Werewolf', 'Villager', 'Villager'], { revealRoleOnDeath: false });
    for (const seat of [0, 1, 2, 3]) await vote(seat, 1);
    await as(HOST, 'resolve_voting');
    expect((await getPlayer(1)).is_revealed).toBe(false);
    expect(await getLogs()).toContain('⚖️ The village made its decision: P1 was executed!');
    expect(await getEvents()).toContainEqual({ key: 'executed', player: 'P1', role: null });
  });

  it('executes nobody on a tie or when skips match the top count', async () => {
    await toVoting(['Werewolf', 'Villager', 'Villager', 'Villager', 'Villager']);
    await vote(0, 1);
    await vote(1, 0);
    await vote(2, 0);
    await vote(3, 1);
    await vote(4, 2);
    await as(HOST, 'resolve_voting');
    expect((await getLogs()).some(m => m.includes('tie'))).toBe(true);

    await act(0, 'werewolf_kill', null);
    await as(HOST, 'resolve_night');
    await openVoting();
    await vote(0, 1);
    await vote(1, 1);
    await vote(2, null);
    await vote(3, null);
    await vote(4, 0);
    await as(HOST, 'resolve_voting');
    expect((await getLogs()).some(m => m.includes('2 pass votes'))).toBe(true);
    const dead = await t.select('SELECT 1 FROM players WHERE NOT is_alive');
    expect(dead).toHaveLength(0);
  });

  it('counts one changeable vote per living player, only while voting', async () => {
    await startNight(['Werewolf', 'Villager', 'Villager', 'Villager', 'Villager']);
    await expect(vote(1, 0)).rejects.toThrow(/not open/);
    await act(0, 'werewolf_kill', 4);
    await as(HOST, 'resolve_night');
    await openVoting();
    await expect(vote(4, 0)).rejects.toThrow(/Dead players/);
    await expect(vote(1, 4)).rejects.toThrow(/cannot choose/);
    await vote(1, 0);
    await vote(1, 2);
    expect(await t.select('SELECT target_id FROM votes')).toEqual([{ target_id: await idOf(2) }]);
    await as(1, 'submit_vote', null, true);
    expect(await t.select('SELECT 1 FROM votes')).toHaveLength(0);
  });
});

describe('house rules', () => {
  const deck: RoleId[] = ['Villager', 'Werewolf', 'Villager', 'Villager', 'Villager'];

  it('keep everyone alive in a quiet first night, but not in the second', async () => {
    await startNight(deck, { calmFirstNight: true });
    expect((await getRoom()).settings.nightEvent).toBe('nightTruce');
    await act(1, 'werewolf_kill', 4);
    await as(HOST, 'resolve_night');
    expect(await t.select('SELECT 1 FROM players WHERE NOT is_alive')).toHaveLength(0);
    await t.asAdmin(`SELECT private.start_night('${roomId}', 2)`);
    expect((await getRoom()).settings.nightEvent).toBeUndefined();
    await act(1, 'werewolf_kill', 4);
    await as(HOST, 'resolve_night');
    expect((await getPlayer(4)).is_alive).toBe(false);
  });

  it('have no quiet first night in One Night, which has no other', async () => {
    await startNight(deck, { calmFirstNight: true, mode: 'one_night' });
    expect((await getRoom()).settings.nightEvent).toBeUndefined();
  });

  /** Two votes each for P0 and P1, and one for P2. */
  async function tie(settings: object = {}) {
    await startNight(deck, { runoffVote: true, ...settings });
    await act(1, 'werewolf_kill', null);
    await as(HOST, 'resolve_night');
    await openVoting();
    for (const [voter, target] of [[0, 1], [1, 0], [2, 1], [3, 0], [4, 2]]) await vote(voter, target);
    if (Object.keys(settings).length) await runOutTheClock();
    await as(HOST, 'resolve_voting');
  }

  it('vote again after a tie, with the full time and only between the tied', async () => {
    await tie({ votingDuration: 60 });
    const { status, settings, phase_end_time } = await getRoom();
    expect(status).toBe('voting');
    expect(new Set(settings.runoff)).toEqual(new Set([await idOf(0), await idOf(1)]));
    expect(new Date(phase_end_time!).getTime()).toBeGreaterThan(Date.now() + 50_000);
    expect(await getEvents()).toContainEqual({ key: 'runoff', players: 'P0, P1' });
    expect(await t.select('SELECT 1 FROM votes')).toHaveLength(0);
    await expect(vote(3, 2)).rejects.toThrow('You cannot choose this player.');
    for (const voter of [0, 2, 3, 4]) await vote(voter, 1);
    await vote(1, null);
    await as(HOST, 'resolve_voting');
    const room = await getRoom();
    expect(room).toMatchObject({ status: 'ended', winner: 'good' });
    expect(room.settings.runoff).toBeUndefined();
  });

  it('execute nobody if the second vote is a tie too', async () => {
    await tie();
    for (const [voter, target] of [[0, 1], [1, 0], [2, 1], [3, 0], [4, null]]) await vote(voter!, target);
    await as(HOST, 'resolve_voting');
    const room = await getRoom();
    expect(room).toMatchObject({ status: 'night', round: 2 });
    expect(room.settings.runoff).toBeUndefined();
    expect(await getEvents()).toContainEqual({ key: 'voteTied' });
  });

  /** The village condemns P0. */
  async function condemn(settings: object = {}, roles = deck) {
    await startNight(roles, { lastWord: true, ...settings });
    await act(1, 'werewolf_kill', null);
    await as(HOST, 'resolve_night');
    await openVoting();
    for (const voter of [1, 2, 3, 4]) await vote(voter, 0);
    await vote(0, null);
    await as(HOST, 'resolve_voting');
  }

  it('let the condemned say one sentence before the execution', async () => {
    await condemn({ votingDuration: 120 });
    const { status, settings, phase_end_time } = await getRoom();
    expect(status).toBe('voting');
    expect(settings.condemned).toBe(await idOf(0));
    expect(new Date(phase_end_time!).getTime()).toBeLessThan(Date.now() + 46_000);
    expect((await getPlayer(0)).is_alive).toBe(true);
    await expect(vote(1, 2)).rejects.toThrow('Voting is not open.');
    await expect(as(2, 'say_last_word', 'Me too')).rejects.toThrow('Only the condemned');
    await as(0, 'say_last_word', '  It was P1!  ');
    await expect(as(0, 'say_last_word', 'Again')).rejects.toThrow('Only the condemned');
    expect(await getEvents()).toContainEqual({ key: 'lastWord', player: 'P0', words: 'It was P1!' });
    await as(HOST, 'resolve_voting');
    expect(await getPlayer(0)).toMatchObject({ is_alive: false, death_reason: 'lynched' });
    const room = await getRoom();
    expect(room).toMatchObject({ status: 'night', round: 2 });
    expect(room.settings.condemned).toBeUndefined();
  });

  it('execute a condemned who says nothing when the time is up', async () => {
    await condemn({ votingDuration: 60 });
    await runOutTheClock();
    await as(2, 'expire_phase');
    expect((await getPlayer(0)).is_alive).toBe(false);
  });

  it('do not wait for a condemned who has left', async () => {
    await condemn();
    await as(0, 'leave_room');
    expect(await getRoom()).toMatchObject({ status: 'night', round: 2 });
  });

  it('still let a condemned Jester win', async () => {
    await condemn({}, ['Jester', 'Werewolf', 'Villager', 'Villager', 'Villager']);
    expect((await getRoom()).status).toBe('voting');
    await as(HOST, 'resolve_voting');
    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'jester' });
  });
});

describe('the trial', () => {
  const deck: RoleId[] = ['Villager', 'Werewolf', 'Villager', 'Villager', 'Villager'];

  /** The court is open, and nobody has died. */
  async function openCourt(settings: object = {}, roles = deck) {
    await startNight(roles, { trial: true, ...settings });
    await act(1, 'werewolf_kill', null);
    await as(HOST, 'resolve_night');
    await openVoting();
  }
  const court = async () => (await getRoom()).settings.court;
  /** P1 and P2 accuse this seat, and the defence is over. */
  async function toVerdict(seat: number, accusers = [1, 2]) {
    for (const accuser of accusers) await vote(accuser, seat);
    await as(HOST, 'resolve_voting');
  }

  it('begins once a second player supports an accusation', async () => {
    await openCourt({ votingDuration: 120 });
    expect(await court()).toEqual({ stage: 'accusing' });
    await expect(vote(1, 1)).rejects.toThrow('You cannot choose this player.');
    await vote(1, 0);
    expect((await court())?.stage).toBe('accusing');
    await expect(as(HOST, 'resolve_voting')).rejects.toThrow('Some players have not voted yet.');
    await vote(2, 0);
    expect(await court()).toMatchObject({ stage: 'defence', accused: await idOf(0) });
    expect(await getEvents()).toContainEqual({ key: 'accused', player: 'P0', players: 'P1, P2' });
    // 30 seconds to speak, in which nobody judges
    const { phase_end_time } = await getRoom();
    expect(new Date(phase_end_time!).getTime()).toBeLessThan(Date.now() + 31_000);
    await expect(vote(3, 0)).rejects.toThrow('Voting is not open.');
    expect(await t.select('SELECT 1 FROM votes')).toHaveLength(0);
    await runOutTheClock();
    await as(3, 'expire_phase');
    expect((await court())?.stage).toBe('verdict');
    expect(new Date((await getRoom()).phase_end_time!).getTime()).toBeGreaterThan(Date.now() + 100_000);
  });

  it('executes whom more players find guilty than innocent, and the accused has no vote', async () => {
    await openCourt();
    await toVerdict(1, [2, 3]);
    await expect(vote(1, null)).rejects.toThrow('Voting is not open.');
    await expect(vote(0, 2)).rejects.toThrow('You cannot choose this player.');
    for (const seat of [0, 2, 3]) await vote(seat, 1);
    await expect(as(HOST, 'resolve_voting')).rejects.toThrow('Some players have not voted yet.');
    await vote(4, null);
    await as(HOST, 'resolve_voting');
    const room = await getRoom();
    expect(room).toMatchObject({ status: 'ended', winner: 'good' });
    expect(room.settings.court).toBeUndefined();
  });

  it('acquits on a tie, and leaves time for one more trial of someone else', async () => {
    await openCourt();
    await toVerdict(0);
    for (const [seat, target] of [[1, 0], [2, 0], [3, null], [4, null]]) await vote(seat!, target);
    await as(HOST, 'resolve_voting');
    expect(await getEvents()).toContainEqual({ key: 'acquitted', player: 'P0', votes: 2, count: 2 });
    expect(await court()).toEqual({ stage: 'accusing', acquitted: await idOf(0) });
    await expect(vote(1, 0)).rejects.toThrow('You cannot choose this player.');
    await toVerdict(3);
    for (const seat of [0, 1, 2, 4]) await vote(seat, null);
    await as(HOST, 'resolve_voting');
    const room = await getRoom();
    expect(room).toMatchObject({ status: 'night', round: 2 });
    expect(room.settings.court).toBeUndefined();
    expect(await t.select('SELECT 1 FROM players WHERE NOT is_alive')).toHaveLength(0);
  });

  it('goes on with the night if no accusation finds a second voice', async () => {
    await openCourt({ votingDuration: 60 });
    await vote(1, 0);
    await runOutTheClock();
    await as(2, 'expire_phase');
    expect(await getRoom()).toMatchObject({ status: 'night', round: 2 });
    expect(await getEvents()).toContainEqual({ key: 'noTrial' });
  });

  it('gives the convicted a last word if the room plays with it', async () => {
    await openCourt({ lastWord: true });
    await toVerdict(0);
    for (const seat of [1, 2, 3, 4]) await vote(seat, 0);
    await as(HOST, 'resolve_voting');
    const { settings } = await getRoom();
    expect(settings.condemned).toBe(await idOf(0));
    expect(settings.court).toBeUndefined();
    await as(HOST, 'resolve_voting');
    expect(await getPlayer(0)).toMatchObject({ is_alive: false, death_reason: 'lynched' });
  });

  it('does not wait for an accused who leaves', async () => {
    await openCourt();
    for (const seat of [1, 2]) await vote(seat, 3);
    await as(3, 'leave_room');
    expect((await court())?.stage).toBe('verdict');
  });

  it('is judged by bots after the people', async () => {
    await openCourt();
    for (const seat of [3, 4]) await as(seat, 'leave_room');
    await toVerdict(0);
    expect(await t.select('SELECT 1 FROM votes')).toHaveLength(0);
    for (const seat of [1, 2]) await vote(seat, 0);
    expect(await t.select('SELECT 1 FROM votes')).toHaveLength(4);
  });

  it('follows the rule of the day', async () => {
    await openCourt();
    await t.asAdmin(`UPDATE rooms SET settings = settings || '{"dayEvent": "dayMajority"}'`);
    await toVerdict(0);
    for (const [seat, target] of [[1, 0], [2, 0], [3, null]]) await vote(seat!, target);
    await t.asAdmin(`UPDATE rooms SET phase_end_time = clock_timestamp() - interval '1 second'`);
    await as(HOST, 'expire_phase');
    expect((await getPlayer(0)).is_alive).toBe(true);
  });

  it('leaves the usual vote to One Night, and to a village where nobody has died for three rounds', async () => {
    await openCourt({ mode: 'one_night' });
    expect(await court()).toBeUndefined();
    await openCourt();
    await t.asAdmin(`UPDATE rooms SET status = 'day', round = 4, settings = settings - 'court'`);
    await as(HOST, 'advance_phase', 'day');
    expect(await getRoom()).toMatchObject({ status: 'voting' });
    expect(await court()).toBeUndefined();
  });

  it('shows accusations in a secret vote, but not who judged how', async () => {
    await openCourt({ anonymousVoting: true });
    await vote(1, 0);
    const votesSeen = async () => (await as(4, 'get_player_view') as PlayerView).votes.length;
    expect(await votesSeen()).toBe(1);
    await vote(2, 0);
    await as(HOST, 'resolve_voting');
    await vote(1, 0);
    expect(await votesSeen()).toBe(0);
  });

  it('cannot be set up through the settings', async () => {
    await openLobby(deck);
    await as(HOST, 'update_settings', JSON.stringify({ trial: true, court: { stage: 'verdict' } }));
    const { settings } = await getRoom();
    expect(settings.trial).toBe(true);
    expect(settings.court).toBeUndefined();
  });
});

describe('night events', () => {
  const deck: RoleId[] = ['Doctor', 'Werewolf', 'Witch', 'Villager', 'Villager', 'Bodyguard', 'SerialKiller'];

  /** The second night, with this rule. */
  async function secondNight(nightEvent: string) {
    await startNight(deck, { nightEvents: true });
    await t.asAdmin(`UPDATE rooms SET round = 2, settings = settings || '${JSON.stringify({ nightEvent })}'`);
  }
  async function endNight() {
    await as(HOST, 'resolve_night');
    return (await Promise.all(deck.map((_, seat) => getPlayer(seat)))).flatMap((p, seat) => (p.is_alive ? [] : [seat]));
  }

  it('announces a rule from the second night on, never the same twice in a row', async () => {
    await startNight(deck, { nightEvents: true });
    expect((await getRoom()).settings.nightEvent).toBeUndefined();
    const seen: string[] = [];
    for (let night = 2; night < 8; night++) {
      await t.asAdmin(`SELECT private.start_night('${roomId}', ${night})`);
      const { nightEvent } = (await getRoom()).settings;
      expect(['nightTruce', 'nightBloodMoon', 'nightSnow']).toContain(nightEvent);
      expect(nightEvent).not.toBe(seen.at(-1));
      expect(await t.select('SELECT 1 FROM game_logs WHERE round = $1 AND event->>\'key\' = $2', [night, nightEvent])).toHaveLength(1);
      seen.push(nightEvent!);
    }
  });

  it('has none unless the host turned them on, cannot be faked, and forgets the last game', async () => {
    await openLobby(deck, {});
    await as(HOST, 'update_settings', JSON.stringify({ nightEvent: 'nightTruce' }));
    expect((await getRoom()).settings.nightEvent).toBeUndefined();
    await as(HOST, 'start_game');
    await t.asAdmin(`SELECT private.start_night('${roomId}', 2)`);
    expect((await getRoom()).settings.nightEvent).toBeUndefined();
    await t.asAdmin(`UPDATE rooms SET status = 'ended', settings = settings || '{"nightEvent": "nightSnow"}'`);
    await as(HOST, 'start_game');
    expect((await getRoom()).settings.nightEvent).toBeUndefined();
  });

  it('lets nobody kill in a holy night, except with poison', async () => {
    await secondNight('nightTruce');
    await act(1, 'werewolf_kill', 3);
    await act(6, 'serial_kill', 4);
    await act(0, 'doctor_heal', 0);
    await act(5, 'bodyguard_guard', 3);
    await act(2, 'witch_heal', 3);
    await act(2, 'witch_kill', 0);
    expect(await endNight()).toEqual([0]);
    expect(await getPlayer(2)).toMatchObject({ witch_used_save: false, witch_used_kill: true });
  });

  it('heals nobody under a blood moon, and does not use up the potion', async () => {
    await secondNight('nightBloodMoon');
    await act(1, 'werewolf_kill', 3);
    await act(6, 'serial_kill', 4);
    await act(0, 'doctor_heal', 4);
    await act(5, 'bodyguard_guard', null);
    await act(2, 'witch_heal', 3);
    expect(await endNight()).toEqual([3, 4]);
    expect((await getPlayer(2)).witch_used_save).toBe(false);
  });

  it('shows after snow how many of the wolves’ side live, without names', async () => {
    await secondNight('nightSnow');
    await act(1, 'werewolf_kill', 3);
    await act(6, 'serial_kill', null);
    await act(0, 'doctor_heal', 3);
    await act(5, 'bodyguard_guard', null);
    expect(await endNight()).toEqual([]);
    await as(HOST, 'advance_phase', 'dawn');
    expect(await getEvents()).toContainEqual({ key: 'snowTracks', count: 1 });
  });
});

describe('village events', () => {
  const deck: RoleId[] = ['Villager', 'Werewolf', 'Villager', 'Villager', 'Villager'];

  /** Opens a vote of five living players on a day with this rule. */
  async function voteOn(dayEvent: string | null) {
    await startNight(deck, { villageEvents: true });
    await act(1, 'werewolf_kill', null);
    await as(HOST, 'resolve_night');
    await openVoting();
    await t.asAdmin(`UPDATE rooms SET settings = settings || '${JSON.stringify({ dayEvent })}'`);
  }
  async function castAll(targets: (number | null)[]) {
    for (const [seat, target] of targets.entries()) await vote(seat, target);
    await as(HOST, 'resolve_voting');
  }
  const deadSeats = async () =>
    (await Promise.all(deck.map((_, seat) => getPlayer(seat)))).flatMap((p, seat) => (p.is_alive ? [] : [seat]));

  it('announces a rule each day, never the same twice in a row', async () => {
    await startNight(deck, { villageEvents: true });
    const seen: string[] = [];
    for (let day = 0; day < 6; day++) {
      await t.asAdmin(`UPDATE rooms SET status = 'dawn'`);
      await as(HOST, 'advance_phase', 'dawn');
      const { dayEvent } = (await getRoom()).settings;
      expect(['dayMajority', 'dayNoPass', 'dayLot']).toContain(dayEvent);
      expect(dayEvent).not.toBe(seen.at(-1));
      seen.push(dayEvent!);
    }
  });

  it('has none unless the host turned them on, and forgets the last game', async () => {
    await startNight(deck);
    await t.asAdmin(`UPDATE rooms SET status = 'dawn'`);
    await as(HOST, 'advance_phase', 'dawn');
    expect((await getRoom()).settings.dayEvent).toBeUndefined();
    await t.asAdmin(`UPDATE rooms SET status = 'ended', settings = settings || '{"dayEvent": "dayLot"}'`);
    await as(HOST, 'start_game');
    expect((await getRoom()).settings.dayEvent).toBeUndefined();
  });

  it('spares someone without a majority of the living', async () => {
    await voteOn('dayMajority');
    await castAll([2, 2, 0, 1, null]);
    expect(await deadSeats()).toEqual([]);
    await voteOn('dayMajority');
    await castAll([2, 2, 0, 2, null]);
    expect(await deadSeats()).toEqual([2]);
  });

  it('ignores passes on a furious day', async () => {
    await voteOn('dayNoPass');
    await castAll([2, null, null, null, null]);
    expect(await deadSeats()).toEqual([2]);
    await voteOn('dayNoPass');
    await castAll([null, null, null, null, null]);
    expect(await deadSeats()).toEqual([]);
  });

  it('breaks a tie by lot, but not one with the passes', async () => {
    await voteOn('dayLot');
    await castAll([2, 3, 3, 2, null]);
    const dead = await deadSeats();
    expect(dead).toHaveLength(1);
    expect([2, 3]).toContain(dead[0]);
    await voteOn('dayLot');
    await castAll([2, 2, null, null, 3]);
    expect(await deadSeats()).toEqual([]);
  });
});

describe('the Bodyguard', () => {
  // The Doctor in seat 3 and the Bodyguard in seat 4
  const ROLES_IN_PLAY: RoleId[] = ['Villager', 'Werewolf', 'Villager', 'Doctor', 'Bodyguard', 'Villager'];
  const aliveSeats = async () => (await Promise.all(ROLES_IN_PLAY.map((_, seat) => getPlayer(seat)))).map(p => p.is_alive);

  it('dies in place of the player they guard', async () => {
    await startNight(ROLES_IN_PLAY);
    await act(1, 'werewolf_kill', 2);
    await act(3, 'doctor_heal', null);
    await expect(as(HOST, 'resolve_night')).rejects.toThrow('not finished');
    await act(4, 'bodyguard_guard', 2);
    await as(HOST, 'resolve_night');
    expect(await aliveSeats()).toEqual([true, true, true, true, false, true]);
    expect(await getPlayer(4)).toMatchObject({ death_reason: 'night_kill' });
  });

  it('survives when nobody attacks that player, or the Doctor heals either of them', async () => {
    for (const [attacked, healed] of [[0, null], [2, 2], [2, 4]] as const) {
      await startNight(ROLES_IN_PLAY);
      await act(1, 'werewolf_kill', attacked);
      await act(3, 'doctor_heal', healed);
      await act(4, 'bodyguard_guard', 2);
      await as(HOST, 'resolve_night');
      expect((await getPlayer(4)).is_alive).toBe(true);
      expect((await getPlayer(2)).is_alive).toBe(true);
      await t.asAdmin('DELETE FROM rooms; DELETE FROM private.rate_limits');
    }
  });

  it('cannot guard themselves, and does not stop the poison', async () => {
    await startNight(['Villager', 'Werewolf', 'Villager', 'Witch', 'Bodyguard', 'Villager']);
    await expect(act(4, 'bodyguard_guard', 4)).rejects.toThrow('You cannot choose this player.');
    await expect(act(0, 'bodyguard_guard', 2)).rejects.toThrow('You cannot do this tonight.');
    await act(1, 'werewolf_kill', null);
    await act(3, 'witch_kill', 2);
    await act(4, 'bodyguard_guard', 2);
    await as(HOST, 'resolve_night');
    expect([(await getPlayer(2)).is_alive, (await getPlayer(4)).is_alive]).toEqual([false, true]);
  });

  it('keeps the order of two Bodyguards when the first one sends the same choice again', async () => {
    await startNight(['Villager', 'Werewolf', 'Villager', 'Bodyguard', 'Bodyguard', 'Villager']);
    const times = () => t.select(`SELECT actor_id, target_id, created_at FROM night_actions
      WHERE room_id = '${roomId}' AND action_type = 'bodyguard_guard' ORDER BY created_at, actor_id`);
    await act(3, 'bodyguard_guard', 0);
    await act(4, 'bodyguard_guard', 0);
    const before = await times();
    expect(before).toHaveLength(2);
    await act(3, 'bodyguard_guard', 0);
    expect(await times()).toEqual(before);
    await act(3, 'bodyguard_guard', 2);
    expect(await times()).not.toEqual(before);
  });

  it('loses only one of two Bodyguards who guard the same player', async () => {
    await startNight(['Villager', 'Werewolf', 'Villager', 'Bodyguard', 'Bodyguard', 'Villager']);
    await act(1, 'werewolf_kill', 2);
    await act(3, 'bodyguard_guard', 2);
    await act(4, 'bodyguard_guard', 2);
    await as(HOST, 'resolve_night');
    expect((await Promise.all([2, 3, 4].map(getPlayer))).filter(p => !p.is_alive)).toHaveLength(1);
    expect((await getPlayer(2)).is_alive).toBe(true);
  });
});

describe('the Mayor', () => {
  // The Mayor in seat 2
  const startDay = async (settings: object = {}) => {
    await startNight(['Villager', 'Werewolf', 'Mayor', 'Villager', 'Villager'], settings);
    await act(1, 'werewolf_kill', null);
    await as(HOST, 'resolve_night');
    await as(HOST, 'advance_phase', 'dawn');
  };

  it('counts once until they come forward, then twice', async () => {
    await startDay();
    await as(HOST, 'advance_phase', 'day');
    for (const [voter, target] of [[0, 1], [2, 1], [1, 3], [3, 0], [4, 3]]) await vote(voter, target);
    await as(HOST, 'resolve_voting');
    expect((await getEvents()).at(-2)).toEqual({ key: 'voteTied' });

    await t.asAdmin('DELETE FROM rooms; DELETE FROM private.rate_limits');
    await startDay();
    await as(2, 'reveal_mayor');
    await as(2, 'reveal_mayor'); // A second tap changes nothing
    expect((await getEvents()).filter(e => e?.key === 'mayorRevealed')).toEqual([{ key: 'mayorRevealed', player: 'P2' }]);
    await as(HOST, 'advance_phase', 'day');
    for (const [voter, target] of [[0, 1], [2, 1], [1, 3], [3, 0], [4, 3]]) await vote(voter, target);
    await as(HOST, 'resolve_voting');
    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'good' });
  });

  it('also skips with two votes', async () => {
    await startDay();
    await as(2, 'reveal_mayor');
    await as(HOST, 'advance_phase', 'day');
    for (const [voter, target] of [[0, 1], [3, 1], [2, null], [1, 0], [4, 4]] as const) await vote(voter, target);
    await as(HOST, 'resolve_voting');
    expect(await getEvents()).toContainEqual({ key: 'voteSkipped', votes: 2 });
  });

  it('can come forward only alive, as the Mayor, and during the day', async () => {
    const refused = 'Only a living Mayor can come forward';
    await startNight(['Villager', 'Werewolf', 'Mayor', 'Villager', 'Villager']);
    await expect(as(2, 'reveal_mayor')).rejects.toThrow(refused);
    await act(1, 'werewolf_kill', 2);
    await as(HOST, 'resolve_night');
    await as(HOST, 'advance_phase', 'dawn');
    await expect(as(2, 'reveal_mayor')).rejects.toThrow(refused);
    await expect(as(3, 'reveal_mayor')).rejects.toThrow(refused);
  });

  it('shows the role to everyone, and keeps it known after death in a room that hides roles', async () => {
    await startDay({ revealRoleOnDeath: false });
    const roleSeenBy = async (seat: number) =>
      (await as(seat, 'get_player_view') as PlayerView).players.find(p => p.name === 'P2')!.role;
    expect(await roleSeenBy(1)).toBeNull();
    await as(2, 'reveal_mayor');
    expect(await roleSeenBy(1)).toBe('Mayor');
    await as(HOST, 'advance_phase', 'day');
    for (const voter of [0, 1, 3, 4]) await vote(voter, 2);
    await vote(2, null);
    await as(HOST, 'resolve_voting');
    expect(await roleSeenBy(1)).toBe('Mayor');
  });
});

describe('the Survivor', () => {
  it('belongs to no side, does not look evil and does not keep the village from winning', async () => {
    await startNight(['Seer', 'Survivor', 'Werewolf', 'Villager', 'Villager']);
    expect((await getPlayer(1)).team).toBe('neutral');
    expect(await act(0, 'seer_inspect', 1)).toMatchObject({ isEvil: false });
    await act(2, 'werewolf_kill', null);
    await as(HOST, 'resolve_night');
    await openVoting();
    for (const seat of [0, 1, 2, 3, 4]) await vote(seat, 2);
    await as(HOST, 'resolve_voting');
    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'good' });
    expect((await getPlayer(1)).is_alive).toBe(true);
  });
});

describe('the Jester', () => {
  const roles: RoleId[] = ['Villager', 'Jester', 'Werewolf', 'Villager', 'Villager', 'Villager'];
  async function toVoting(deal: RoleId[] = roles) {
    await startNight(deal);
    await act(deal.indexOf('Werewolf'), 'werewolf_kill', null);
    await as(HOST, 'resolve_night');
    await openVoting();
  }

  it('wins alone and ends the game when the village executes them', async () => {
    await toVoting();
    for (const seat of roles.keys()) await vote(seat, 1);
    await as(HOST, 'resolve_voting');
    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'jester' });
  });

  it('wins nothing by dying at night', async () => {
    await startNight(roles);
    await act(2, 'werewolf_kill', 1);
    await as(HOST, 'resolve_night');
    expect((await getPlayer(1)).is_alive).toBe(false);
    expect(await getRoom()).toMatchObject({ status: 'dawn', winner: null });
  });

  it('does not look evil to the Seer', async () => {
    await startNight(['Seer', 'Jester', 'Werewolf', 'Villager', 'Villager']);
    expect(await act(0, 'seer_inspect', 1)).toMatchObject({ isEvil: false });
  });

  it('counts among those the wolves must outnumber, but does not keep the village from winning', async () => {
    const deal: RoleId[] = ['Villager', 'Jester', 'Werewolf', 'Villager'];
    await toVoting(deal);
    for (const seat of deal.keys()) await vote(seat, 3);
    await as(HOST, 'resolve_voting');
    // One wolf against a villager and the Jester
    expect(await getRoom()).toMatchObject({ status: 'night', winner: null });
    await act(2, 'werewolf_kill', null);
    await as(HOST, 'resolve_night');
    await openVoting();
    for (const seat of [0, 1, 2]) await vote(seat, 2);
    await as(HOST, 'resolve_voting');
    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'good' });
  });
});

describe('One Night mode', () => {
  const deal: RoleId[] = ['Villager', 'Werewolf', 'Werewolf', 'BlindMinion', 'Villager', 'Villager'];
  async function firstNight(roles = deal, target: number | null = null) {
    await startNight(roles, { mode: 'one_night' });
    for (const [seat, role] of roles.entries()) if (role === 'Werewolf') await act(seat, 'werewolf_kill', target);
  }
  async function voteAll(voters: number[], target: number | null) {
    await openVoting();
    for (const seat of voters) await vote(seat, target);
    await as(HOST, 'resolve_voting');
  }

  it('goes to the vote even when the pack is as large as the village', async () => {
    await firstNight(deal, 0);
    await as(HOST, 'resolve_night');
    expect(await getRoom()).toMatchObject({ status: 'dawn', winner: null });
  });

  it.each([
    ['a wolf is executed, though another is left', 1, 'good'],
    ['a minion is executed', 3, 'good'],
    ['a villager is executed', 4, 'evil'],
    ['the vote is skipped', null, 'evil']
  ])('ends after the only vote: %s', async (_, target, winner) => {
    await firstNight();
    await as(HOST, 'resolve_night');
    await voteAll([0, 1, 2, 3, 4, 5], target);
    expect(await getRoom()).toMatchObject({ status: 'ended', winner, round: 1 });
  });

  it('does not reward the village when the pack kills its own minion', async () => {
    await firstNight(deal, 3);
    await as(HOST, 'resolve_night');
    expect(await getRoom()).toMatchObject({ status: 'dawn', winner: null });
    await voteAll([0, 1, 2, 4, 5], 4);
    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'evil' });
  });

  it('ends at dawn when nobody but the evil team is left', async () => {
    await firstNight(['Werewolf', 'Werewolf', 'Villager'], 2);
    await as(HOST, 'resolve_night');
    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'evil' });
  });

  describe('with cards in the middle', () => {
    /** Who got what is random, so the seats and the middle are dealt again. */
    async function middleNight(roles: RoleId[], middle: RoleId[]) {
      await firstNight(roles);
      await t.asAdmin(`INSERT INTO private.middle_cards SELECT id, ARRAY['${middle.join("','")}'] FROM rooms`);
      await as(HOST, 'resolve_night');
      expect(await getRoom()).toMatchObject({ status: 'dawn', winner: null });
    }
    const honest: RoleId[] = ['Villager', 'Mayor', 'Villager', 'Villager'];
    const middle: RoleId[] = ['Werewolf', 'BlindMinion', 'Villager'];

    it.each([
      ['the village wins if it executes nobody', null, 'good'],
      ['nobody wins if it executes someone', 0, 'draw']
    ])('without a wolf at the table, %s', async (_, target, winner) => {
      await middleNight(honest, middle);
      await voteAll([0, 1, 2, 3], target);
      expect(await getRoom()).toMatchObject({ status: 'ended', winner });
    });

    it('keeps the usual rules when an evil player was dealt', async () => {
      await middleNight(['Villager', 'BlindMinion', 'Mayor', 'Villager'], ['Werewolf', 'Seer', 'Villager']);
      await voteAll([0, 1, 2, 3], null);
      expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'evil' });
    });

    it('deals three roles to the middle, and shows them only at the end', async () => {
      await openLobby(['Villager', 'Seer', 'Werewolf'], { mode: 'one_night', middleCards: true });
      await as(HOST, 'update_deck', JSON.stringify([{ role: 'Villager', count: 4 }, { role: 'Werewolf', count: 1 }, { role: 'Seer', count: 1 }]));
      await as(HOST, 'start_game');
      const [{ roles }] = await t.select<{ roles: RoleId[] }>('SELECT roles FROM private.middle_cards');
      const dealt = (await t.select<Player>('SELECT * FROM players')).map(p => p.role);
      expect(dealt).toHaveLength(3);
      expect([...dealt, ...roles].sort()).toEqual(['Seer', 'Villager', 'Villager', 'Villager', 'Villager', 'Werewolf']);
      const view = async () => (await as(HOST, 'get_player_view') as PlayerView).middle_cards;
      expect(await view()).toBeNull();
      await t.asAdmin("UPDATE rooms SET status = 'ended'");
      expect(await view()).toEqual(roles);
    });

    it('needs three more roles than players', async () => {
      await openLobby(['Villager', 'Seer', 'Werewolf'], { mode: 'one_night', middleCards: true });
      await expect(as(HOST, 'start_game')).rejects.toThrow('three more for the middle');
    });

    it('changes nothing in a Classic game', async () => {
      await openLobby(['Villager', 'Seer', 'Werewolf'], { middleCards: true });
      await as(HOST, 'start_game');
      expect(await t.select('SELECT * FROM private.middle_cards')).toEqual([]);
    });
  });

  it('lets an executed Hunter save the village', async () => {
    await firstNight(['Villager', 'Werewolf', 'Hunter', 'Villager', 'Villager']);
    await as(HOST, 'resolve_night');
    await voteAll([0, 1, 2, 3, 4], 2);
    expect(await getRoom()).toMatchObject({ status: 'hunter_shot', winner: null });
    await as(2, 'resolve_hunter_shot', await idOf(1));
    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'good' });
  });

  it('still lets the Jester win alone', async () => {
    await firstNight(['Villager', 'Werewolf', 'Jester', 'Villager']);
    await as(HOST, 'resolve_night');
    await voteAll([0, 1, 2, 3], 2);
    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'jester' });
  });
});

describe('resolve_hunter_shot', () => {
  it('gives a Hunter killed at night the last shot before a winner is decided', async () => {
    await startNight(['Villager', 'Werewolf', 'Hunter']);
    await act(1, 'werewolf_kill', 2);
    await as(HOST, 'resolve_night');
    expect((await getRoom()).status).toBe('hunter_shot');
    await expect(as(1, 'resolve_hunter_shot', await idOf(0))).rejects.toThrow(/Only the Hunter/);
    await expect(as(HOST, 'resolve_hunter_shot', await idOf(1))).rejects.toThrow(/Only the Hunter/);
    await as(2, 'resolve_hunter_shot', await idOf(1));
    const room = await getRoom();
    expect(room).toMatchObject({ status: 'ended', winner: 'good' });
    expect(room.settings.pendingHunter).toBeUndefined();
  });

  it('lets the host hold fire for an executed Hunter, then night falls', async () => {
    await startNight(['Villager', 'Werewolf', 'Hunter', 'Villager', 'Villager']);
    await act(1, 'werewolf_kill', null);
    await as(HOST, 'resolve_night');
    await openVoting();
    for (const seat of [0, 1, 2, 3, 4]) await vote(seat, 2);
    await as(HOST, 'resolve_voting');
    expect((await getRoom()).settings.pendingHunter).toMatchObject({ returnTo: 'night', nextRound: 2 });
    await as(HOST, 'resolve_hunter_shot', null);
    expect(await getRoom()).toMatchObject({ status: 'night', round: 2 });
  });
});

describe('lobby and membership', () => {
  const lobby: RoleId[] = ['Werewolf', 'Villager', 'Villager'];

  it('keeps host controls with the host, and in the lobby', async () => {
    await openLobby(lobby);
    const victim = await idOf(2);
    await expect(as(1, 'kick_player', victim)).rejects.toThrow(/Only the host/);
    await expect(as(1, 'update_settings', '{}')).rejects.toThrow(/Only the host/);
    await as(HOST, 'update_settings', JSON.stringify({ anonymousVoting: true, pendingHunter: { hunterId: 'x' }, dayEvent: 'dayLot' }));
    const { settings } = await getRoom();
    expect(settings.anonymousVoting).toBe(true);
    expect(settings.pendingHunter).toBeUndefined();
    expect(settings.dayEvent).toBeUndefined();
    await as(HOST, 'kick_player', victim);
    expect(await getPlayer(2)).toBeUndefined();
  });

  it('refuses users who are not in the room', async () => {
    await openLobby(lobby);
    await expect(as(9, 'set_ready', true)).rejects.toThrow(/not in this room/);
  });

  it('hands over when the host leaves and deletes the room after the last player', async () => {
    await openLobby(lobby);
    // PGlite's clock is too coarse to tell apart players who join right after each other
    await t.asAdmin(`UPDATE players SET joined_at = now() + right(name, 1)::int * interval '1 second'`);
    await as(HOST, 'leave_room');
    expect((await getPlayer(1)).is_host).toBe(true);
    expect((await getRoom()).host_session_id).toBe(userId(2));
    await as(1, 'leave_room');
    await as(2, 'leave_room');
    expect(await getRoom()).toBeUndefined();
  });

  it('lets another player take over only from a silent host', async () => {
    await openLobby(lobby);
    await t.asAdmin(`UPDATE players SET joined_at = now() - interval '1 hour'`);
    await as(HOST, 'heartbeat');
    expect(await as(1, 'claim_host')).toBe(false);
    await t.asAdmin(`UPDATE private.player_heartbeats SET seen_at = now() - interval '1 minute'`);
    expect(await as(1, 'claim_host')).toBe(true);
    expect((await getPlayer(HOST)).is_host).toBe(false);
    expect(await as(2, 'claim_host')).toBe(false);
  });

  it('deals a rematch after a finished game, but not during one', async () => {
    await startNight(lobby);
    await expect(as(HOST, 'start_game')).rejects.toThrow(/lobby/);
    await act(0, 'werewolf_kill', 1);
    await as(HOST, 'resolve_night');
    expect((await getRoom()).status).toBe('ended');
    await expect(as(1, 'start_game')).rejects.toThrow(/Only the host/);
    await as(HOST, 'start_game');
    expect(await getRoom()).toMatchObject({ status: 'role_reveal', round: 1, winner: null });
    expect(await getPlayer(1)).toMatchObject({ is_alive: true, is_revealed: false, death_reason: null });
    expect(await t.select('SELECT 1 FROM night_actions WHERE room_id = $1', [roomId])).toEqual([]);
  });

  it('resets only a finished game', async () => {
    await startNight(lobby);
    await as(HOST, 'reset_to_lobby');
    expect((await getRoom()).status).toBe('night');
    await act(0, 'werewolf_kill', 1);
    await as(HOST, 'resolve_night');
    await as(HOST, 'reset_to_lobby');
    expect(await getRoom()).toMatchObject({ status: 'lobby', round: 1, winner: null });
    expect(await getPlayer(1)).toMatchObject({ role: null, is_alive: true });
  });
});

describe('the score of a room', () => {
  const play = async (first: boolean) => {
    if (!first) await as(HOST, 'start_game');
    await t.asAdmin(`UPDATE players SET role = 'Villager', team = 'good' WHERE room_id = '${roomId}';
      UPDATE players SET role = 'Werewolf', team = 'evil' WHERE room_id = '${roomId}' AND name = 'P1';
      UPDATE rooms SET status = 'night' WHERE id = '${roomId}'`);
    await act(1, 'werewolf_kill', 0);
    await as(HOST, 'resolve_night');
    expect((await getRoom()).status).toBe('ended');
  };
  const score = async () => {
    const { players } = await as(HOST, 'get_player_view') as PlayerView;
    return players.sort((a, b) => a.name.localeCompare(b.name)).map(p => [p.games, p.wins]);
  };

  it('adds up over rematches and stays in the lobby', async () => {
    await startNight(['Villager', 'Werewolf', 'Villager']);
    expect(await score()).toEqual([[undefined, undefined], [undefined, undefined], [undefined, undefined]]);
    await play(true);
    expect(await score()).toEqual([[1, 0], [1, 1], [1, 0]]);
    await play(false);
    await as(HOST, 'reset_to_lobby');
    expect(await score()).toEqual([[2, 0], [2, 2], [2, 0]]);
  });

  it('does not count someone who left for a bot', async () => {
    await startNight(['Villager', 'Werewolf', 'Villager']);
    await as(2, 'leave_room');
    await play(true);
    expect(await score()).toEqual([[1, 0], [1, 1], [undefined, undefined]]);
  });

  it('keeps what happened in each finished game, for the people of the room only', async () => {
    const story = (seat: number) => as(seat, 'get_finished_games') as Promise<FinishedGame[]>;
    await startNight(['Villager', 'Werewolf', 'Villager']);
    expect(await story(HOST)).toEqual([]);
    await play(true);
    await as(HOST, 'start_game');
    // The game that is going on stays secret
    expect(await story(2)).toHaveLength(1);
    await play(true);
    await as(HOST, 'reset_to_lobby');

    const games = await story(2);
    expect(games.map(g => g.winner)).toEqual(['evil', 'evil']);
    expect(games[0].players).toContainEqual(expect.objectContaining({ session_id: userId(1), name: 'P0', role: 'Villager', is_alive: false, death_round: 1 }));
    expect(games[0].night_actions).toEqual([expect.objectContaining({ action_type: 'werewolf_kill', round: 1 })]);
    await expect(story(8)).rejects.toThrow('You are not in this room.');
    await expect(t.queryAs(userId(1), 'SELECT * FROM private.finished_games')).rejects.toThrow('permission denied');

    await t.asAdmin(`DELETE FROM rooms WHERE id = '${roomId}'`);
    expect(await t.select('SELECT * FROM private.finished_games')).toEqual([]);
  });

  it.each([[false, 3], [true, 0]])('keeps the votes of a finished game unless they were secret: %s', async (anonymousVoting, count) => {
    await startNight(['Villager', 'Werewolf', 'Villager', 'Villager'], { anonymousVoting });
    await act(1, 'werewolf_kill', 3);
    await as(HOST, 'resolve_night');
    await openVoting();
    for (const seat of [0, 1, 2]) await vote(seat, seat === 1 ? 0 : 1);
    if ((await getRoom()).status !== 'ended') await as(HOST, 'resolve_voting');
    const [game] = await as(HOST, 'get_finished_games') as FinishedGame[];
    expect(game.winner).toBe('good');
    expect(game.votes).toHaveLength(count);
  });
});

describe('say_phrase', () => {
  it('says a sentence about another living player, by day', async () => {
    await startNight(['Werewolf', 'Villager', 'Villager', 'Villager', 'Villager']);
    const [p0, p1, p2] = await t.select<{ id: string }>('SELECT id FROM players ORDER BY name');
    await expect(as(1, 'say_phrase', 'suspects', p0.id)).rejects.toThrow('You cannot write to this channel.');
    await t.asAdmin(`UPDATE rooms SET status = 'day'`);
    await as(1, 'say_phrase', 'suspects', p0.id);
    expect(await t.select(`SELECT sender_name, message, event, target_role FROM game_logs WHERE type = 'chat'`)).toEqual([
      { sender_name: 'P1', message: 'I suspect P0.', event: { key: 'suspects', player: 'P0', accused: p0.id }, target_role: null }
    ]);
    await expect(as(1, 'say_phrase', 'suspects', p1.id)).rejects.toThrow('You cannot choose this player.');
    await expect(as(1, 'say_phrase', 'executed', p0.id)).rejects.toThrow('You cannot choose this player.');
    await t.asAdmin(`UPDATE players SET is_alive = false WHERE id = '${p2.id}'`);
    await expect(as(1, 'say_phrase', 'suspects', p2.id)).rejects.toThrow('You cannot choose this player.');
    await expect(as(2, 'say_phrase', 'suspects', p0.id)).rejects.toThrow('You cannot write to this channel.');
  });
});

describe('send_chat_message', () => {
  it('fills in the sender and keeps the ghost and wolf channels apart', async () => {
    await startNight(['Werewolf', 'Villager', 'Villager', 'Villager', 'Villager']);
    await as(1, 'send_chat_message', '  hello  ');
    await as(0, 'send_chat_message', 'howl', 'Werewolf');
    await expect(as(1, 'send_chat_message', 'psst', 'Werewolf')).rejects.toThrow(/this channel/);
    await t.asAdmin(`UPDATE players SET is_alive = false WHERE name = 'P1'`);
    await as(1, 'send_chat_message', 'boo');
    const chat = await t.select(`SELECT sender_name, message, target_role FROM game_logs WHERE type = 'chat' ORDER BY created_at`);
    expect(chat).toEqual([
      { sender_name: 'P1', message: 'hello', target_role: null },
      { sender_name: 'P0', message: 'howl', target_role: 'Werewolf' },
      { sender_name: 'P1', message: 'boo', target_role: 'Ghost' }
    ]);
  });
});

describe('direct access', () => {
  it('cannot write to any game table', async () => {
    await startNight(['Werewolf', 'Villager', 'Villager']);
    for (const table of ['rooms', 'players', 'night_actions', 'votes', 'game_logs']) {
      await expect(t.queryAs(userId(1), `DELETE FROM ${table}`)).rejects.toThrow(/permission denied/);
      await expect(t.queryAs(userId(1), `UPDATE ${table} SET id = id`)).rejects.toThrow(/permission denied/);
      await expect(t.queryAs(userId(1), `INSERT INTO ${table} DEFAULT VALUES`)).rejects.toThrow(/permission denied/);
    }
  });

  it('cannot reach the private helpers', async () => {
    await expect(t.db.query(`SELECT private.kill_player($1, 'x')`, [userId(1)])).rejects.toThrow(/permission denied/);
    await expect(t.db.query('SELECT * FROM private.roles')).rejects.toThrow(/permission denied/);
  });
});

describe('an inspection', () => {
  it('gives the same answer again, but no second one', async () => {
    await startNight(['Seer', 'Werewolf', 'Villager', 'Villager']);
    const answer = await act(0, 'seer_inspect', 1);
    expect(answer).toMatchObject({ isEvil: true });
    expect(await act(0, 'seer_inspect', 1)).toEqual(answer);
    await expect(act(0, 'seer_inspect', 2)).rejects.toThrow('You have already used your ability tonight.');
    await expect(act(0, 'seer_inspect', null)).rejects.toThrow('You have already used your ability tonight.');
  });
});

describe('the Shadow Wolf', () => {
  it('hunts with the pack, looks harmless to a Seer and wakes a Dream Wolf when it dies', async () => {
    await startNight(['Seer', 'ShadowWolf', 'Werewolf', 'DreamWolf', 'Villager', 'Villager', 'Villager', 'Villager', 'Villager']);
    expect((await getPlayer(1)).team).toBe('evil');
    expect(await act(0, 'seer_inspect', 1)).toMatchObject({ isEvil: false });
    await expect(act(3, 'werewolf_kill', 4)).rejects.toThrow(/cannot do this/);
    await act(1, 'werewolf_kill', 4);
    await act(2, 'werewolf_kill', 4);
    await as(HOST, 'resolve_night');
    expect((await getPlayer(4)).is_alive).toBe(false);

    await openVoting();
    for (const seat of [0, 1, 2, 3, 5, 6, 7, 8]) await vote(seat, 1);
    await as(HOST, 'resolve_voting');
    expect((await getPlayer(1)).is_alive).toBe(false);
    await act(3, 'werewolf_kill', 5);
  });
});

describe('the Alpha Wolf', () => {
  /** The pack of seats 0 and 1 attacks seat 2 */
  const attack = async (roles: RoleId[], settings: object = {}) => {
    await startNight(roles, settings);
    await act(0, 'werewolf_kill', 2);
  };
  const endNight = async () => { await runOutTheClock(); await as(HOST, 'expire_phase'); };
  const DECK: RoleId[] = ['AlphaWolf', 'Werewolf', 'Seer', 'Doctor', 'Bodyguard', 'Villager', 'Villager', 'Villager'];

  it('turns the victim once, who then hunts with the pack and wins with it', async () => {
    await attack(DECK, LIMITS);
    expect(await as(0, 'get_player_view')).toMatchObject({ pack_target_id: await idOf(2) });
    expect(await as(1, 'get_player_view')).toMatchObject({ pack_target_id: null });
    await act(0, 'alpha_turn', 2);
    await endNight();
    expect(await getPlayer(2)).toMatchObject({ is_alive: true, role: 'Werewolf', team: 'evil', turned_from: 'Seer' });
    expect((await getEvents()).map(e => e?.key)).toContain('quietNight');

    // The victim and the pack know, the village does not
    const seen = async (seat: number) => {
      const { players } = await as(seat, 'get_player_view') as PlayerView;
      const turned = await idOf(2);
      return players.filter(p => p.id === turned).map(p => [p.role, p.turned_from])[0];
    };
    expect(await seen(2)).toEqual(['Werewolf', 'Seer']);
    expect(await seen(1)).toEqual(['Werewolf', null]);
    expect(await seen(5)).toEqual([null, null]);

    await openVoting();
    await endNight(); // Nobody votes
    await expect(act(2, 'seer_inspect', 0)).rejects.toThrow('You cannot do this tonight.');
    await act(2, 'werewolf_kill', 5);
    await expect(act(0, 'alpha_turn', 5)).rejects.toThrow('You cannot choose this player.');
  });

  it.each([['Doctor', 3, 'doctor_heal', true], ['Bodyguard', 4, 'bodyguard_guard', false]] as const)(
    'keeps the chance when the %s saves the victim', async (_, seat, action, isSaverAlive) => {
      await attack(DECK, LIMITS);
      await act(0, 'alpha_turn', 2);
      await act(seat, action, 2);
      await endNight();
      expect(await getPlayer(2)).toMatchObject({ is_alive: true, role: 'Seer', turned_from: null });
      expect((await getPlayer(seat)).is_alive).toBe(isSaverAlive);
      await openVoting();
      await endNight();
      await act(0, 'werewolf_kill', 5);
      await act(0, 'alpha_turn', 5);
    });

  it('turns nobody but the victim of the pack, and can change its mind', async () => {
    await attack(DECK, LIMITS);
    for (const [seat, target] of [[0, 5], [1, 2], [2, 2]]) await expect(act(seat, 'alpha_turn', target)).rejects.toThrow();
    await act(0, 'alpha_turn', 2);
    await act(0, 'alpha_turn', null);
    await endNight();
    expect(await getPlayer(2)).toMatchObject({ is_alive: false, role: 'Seer' });
  });

  it('kills whom the pack chose instead, and cannot turn a known Mayor', async () => {
    await attack(['AlphaWolf', 'Werewolf', 'Mayor', 'Villager', 'Villager', 'Villager', 'Villager'], LIMITS);
    await act(0, 'alpha_turn', 2);
    await act(0, 'werewolf_kill', 3);
    await endNight();
    expect(await getPlayer(2)).toMatchObject({ is_alive: true, turned_from: null });
    expect((await getPlayer(3)).is_alive).toBe(false);

    await as(HOST, 'advance_phase', 'dawn');
    await as(2, 'reveal_mayor');
    await as(HOST, 'advance_phase', 'day');
    await endNight();
    await act(0, 'werewolf_kill', 2);
    await expect(act(0, 'alpha_turn', 2)).rejects.toThrow('You cannot choose this player.');
  });

  it('forgets who was turned when a new game starts', async () => {
    await attack(['AlphaWolf', 'Villager', 'Villager', 'Villager'], LIMITS);
    await act(0, 'alpha_turn', 2);
    await endNight();
    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'evil' });
    await as(HOST, 'start_game');
    expect((await getPlayer(2)).turned_from).toBeNull();
  });
});

describe('Cupid', () => {
  const link = async (seat: number, first: number | null, second: number | null) =>
    as(seat, 'link_lovers', first === null ? null : await idOf(first), second === null ? null : await idOf(second));
  const endNight = async () => { await runOutTheClock(); await as(HOST, 'expire_phase'); };
  /** Seat 0 is Cupid and seat 1 the Werewolf; seats 2 and 3 fall in love. */
  const start = async (roles: RoleId[] = ['Cupid', 'Werewolf', 'Villager', 'Villager', 'Villager', 'Villager', 'Villager'], settings: object = {}) => {
    await startNight(roles, { ...LIMITS, ...settings });
    await link(0, 2, 3);
  };

  it('links two players at dawn, and both die when the pack kills one', async () => {
    await start();
    expect((await getPlayer(2)).lover_id).toBeNull();
    await act(1, 'werewolf_kill', 2);
    await as(HOST, 'resolve_night');
    expect(await getRoom()).toMatchObject({ status: 'dawn' });
    expect(await getPlayer(2)).toMatchObject({ death_reason: 'night_kill', lover_id: await idOf(3) });
    expect(await getPlayer(3)).toMatchObject({ is_alive: false, death_reason: 'heartbreak', death_round: 1, lover_id: await idOf(2) });
    expect(await getEvents()).toContainEqual(expect.objectContaining({ key: 'heartbreak', player: 'P3', role: 'Villager' }));
  });

  it('leaves the pair alone when someone else dies', async () => {
    await start();
    await act(1, 'werewolf_kill', 4);
    await as(HOST, 'resolve_night');
    expect(await getPlayer(2)).toMatchObject({ is_alive: true, lover_id: await idOf(3) });
    expect(await getPlayer(3)).toMatchObject({ is_alive: true, lover_id: await idOf(2) });
  });

  it('also breaks hearts after an execution', async () => {
    await start();
    await act(1, 'werewolf_kill', null);
    await as(HOST, 'resolve_night');
    await openVoting();
    for (const seat of [0, 1, 4, 5, 6]) await vote(seat, 2);
    await vote(2, null);
    await vote(3, null);
    await as(HOST, 'resolve_voting');
    expect(await getPlayer(2)).toMatchObject({ death_reason: 'lynched' });
    expect(await getPlayer(3)).toMatchObject({ death_reason: 'heartbreak' });
    expect(await getRoom()).toMatchObject({ status: 'night', round: 2 });
  });

  it('lets a Hunter who dies of a broken heart shoot', async () => {
    await start(['Cupid', 'Werewolf', 'Villager', 'Hunter', 'Villager', 'Villager', 'Villager']);
    await act(1, 'werewolf_kill', 2);
    await as(HOST, 'resolve_night');
    expect(await getRoom()).toMatchObject({ status: 'hunter_shot' });
    await as(3, 'resolve_hunter_shot', await idOf(1));
    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'good' });
  });

  it('gives a second Hunter their own shot and the full time when the first hits their lover', async () => {
    await start(['Cupid', 'Werewolf', 'Villager', 'Hunter', 'Hunter', 'Villager', 'Villager', 'Villager']);
    await act(1, 'werewolf_kill', 4);
    await as(HOST, 'resolve_night');
    await runOutTheClock();
    await as(4, 'resolve_hunter_shot', await idOf(2));
    const room = await getRoom();
    expect(room).toMatchObject({ status: 'hunter_shot', settings: { pendingHunter: { hunterId: await idOf(3) } } });
    expect(new Date(room.phase_end_time!).getTime()).toBeGreaterThan(Date.now() + 20_000);
    await as(3, 'resolve_hunter_shot', null);
    expect(await getRoom()).toMatchObject({ status: 'dawn' });
    expect((await getRoom()).settings.pendingHunter).toBeUndefined();
  });

  it('can end the game when the wolf loves a villager', async () => {
    await startNight(['Cupid', 'Werewolf', 'Villager', 'Villager', 'Villager'], LIMITS);
    await link(0, 1, 2);
    await act(1, 'werewolf_kill', 2);
    await as(HOST, 'resolve_night');
    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'good' });
  });

  it('may choose again, pass, or include themselves', async () => {
    await start();
    await link(0, 0, 4);
    expect(await t.select('SELECT target_id FROM night_actions WHERE room_id = $1', [roomId])).toHaveLength(2);
    await link(0, null, null);
    await act(1, 'werewolf_kill', null);
    await as(HOST, 'resolve_night');
    expect(await t.select('SELECT 1 FROM players WHERE room_id = $1 AND lover_id IS NOT NULL', [roomId])).toEqual([]);
  });

  it('refuses anyone else, half a pair, the same player twice and later nights', async () => {
    await startNight(['Cupid', 'Werewolf', 'Villager', 'Villager', 'Villager'], LIMITS);
    await expect(link(1, 2, 3)).rejects.toThrow('You cannot do this tonight.');
    await expect(link(0, 2, null)).rejects.toThrow('You cannot choose this player.');
    await expect(link(0, 2, 2)).rejects.toThrow('You cannot choose this player.');
    await act(1, 'werewolf_kill', null);
    await expect(as(HOST, 'resolve_night')).rejects.toThrow('Some players have not finished');
    await endNight();
    await openVoting();
    await runOutTheClock();
    await as(HOST, 'expire_phase');
    expect(await getRoom()).toMatchObject({ status: 'night', round: 2 });
    await expect(link(0, 2, 3)).rejects.toThrow('You cannot do this tonight.');
    await act(1, 'werewolf_kill', null);
    await as(HOST, 'resolve_night'); // No longer waits for Cupid
    expect(await getRoom()).toMatchObject({ status: 'dawn' });
  });

  it('changes nothing when a Cupid sends the same choice again', async () => {
    await startNight(['Cupid', 'Werewolf', 'Cupid', 'Villager', 'Villager', 'Villager'], LIMITS);
    const rows = () => t.select(`SELECT id, target_id, created_at FROM night_actions
      WHERE room_id = '${roomId}' AND action_type = 'cupid_link' ORDER BY id`);
    for (const [first, second, count] of [[3, 4, 2], [null, null, 1]] as const) {
      await link(0, first, second);
      const before = await rows();
      expect(before).toHaveLength(count);
      await link(0, second, first);
      expect(await rows()).toEqual(before);
    }
    await link(0, 3, 4);
    const before = await rows();
    await link(0, 3, 5);
    expect(await rows()).not.toEqual(before);
  });

  it('links nobody twice when there are two Cupids', async () => {
    await startNight(['Cupid', 'Werewolf', 'Cupid', 'Villager', 'Villager', 'Villager'], LIMITS);
    await link(0, 3, 4);
    // The test database's clock can give both choices the same time
    await t.asAdmin(`UPDATE night_actions SET created_at = created_at - interval '1 second'`);
    await link(2, 4, 5);
    await endNight();
    expect((await getPlayer(3)).lover_id).toBe(await idOf(4));
    expect((await getPlayer(4)).lover_id).toBe(await idOf(3));
    expect((await getPlayer(5)).lover_id).toBeNull();
  });

  it('forgets the pair in the next game', async () => {
    await start(['Cupid', 'Werewolf', 'Villager', 'Villager']);
    await act(1, 'werewolf_kill', 2);
    await as(HOST, 'resolve_night');
    expect(await getRoom()).toMatchObject({ status: 'ended' });
    await as(HOST, 'start_game');
    expect(await t.select('SELECT 1 FROM players WHERE room_id = $1 AND lover_id IS NOT NULL', [roomId])).toEqual([]);
  });
});

describe('Serial Killer', () => {
  const DECK: RoleId[] = ['SerialKiller', 'Werewolf', 'Villager', 'Doctor', 'Bodyguard', 'Villager', 'Villager'];
  const start = (roles = DECK) => startNight(roles, LIMITS);
  const endNight = async () => { await runOutTheClock(); await as(HOST, 'expire_phase'); };
  const kill = (...seats: number[]) => Promise.all(seats.map(async seat =>
    t.asAdmin(`UPDATE players SET is_alive = false, death_reason = 'lynched', death_round = 1 WHERE id = '${await idOf(seat)}'`)));

  it('kills beside the pack, and the dawn waits for it', async () => {
    await start(['SerialKiller', 'Werewolf', 'Villager', 'Villager', 'Villager', 'Villager']);
    await act(1, 'werewolf_kill', 2);
    await expect(as(HOST, 'resolve_night')).rejects.toThrow('have not finished');
    await act(0, 'serial_kill', 3);
    await as(HOST, 'resolve_night');
    expect(await getPlayer(2)).toMatchObject({ is_alive: false, death_reason: 'night_kill' });
    expect(await getPlayer(3)).toMatchObject({ is_alive: false, death_reason: 'serial_kill' });
    expect(await getRoom()).toMatchObject({ status: 'dawn' });
  });

  it('belongs to the Serial Killer only, who cannot choose themselves', async () => {
    await start();
    await expect(act(2, 'serial_kill', 1)).rejects.toThrow('You cannot do this tonight.');
    await expect(act(0, 'werewolf_kill', 1)).rejects.toThrow('You cannot do this tonight.');
    await expect(act(0, 'serial_kill', 0)).rejects.toThrow('You cannot choose this player.');
  });

  it('is stopped by the Doctor and the Bodyguard', async () => {
    await start();
    await act(0, 'serial_kill', 2);
    await act(3, 'doctor_heal', 2);
    await endNight();
    expect(await getPlayer(2)).toMatchObject({ is_alive: true });

    await t.asAdmin(`UPDATE rooms SET status = 'night', round = 2`);
    await act(0, 'serial_kill', 2);
    await act(4, 'bodyguard_guard', 2);
    await endNight();
    expect(await getPlayer(2)).toMatchObject({ is_alive: true });
    expect(await getPlayer(4)).toMatchObject({ is_alive: false, death_reason: 'serial_kill' });
  });

  it('gets through when the Bodyguard has already died for the same player', async () => {
    await start();
    await act(0, 'serial_kill', 2);
    await act(1, 'werewolf_kill', 2);
    await act(4, 'bodyguard_guard', 2);
    await endNight();
    expect(await getPlayer(4)).toMatchObject({ death_reason: 'night_kill' });
    expect(await getPlayer(2)).toMatchObject({ death_reason: 'serial_kill' });
  });

  it('kills nobody twice, and spares the Bodyguard of someone already dead', async () => {
    await start(['SerialKiller', 'Werewolf', 'Villager', 'Villager', 'Villager', 'Villager']);
    await act(0, 'serial_kill', 2);
    await act(1, 'werewolf_kill', 2);
    await endNight();
    expect(await getPlayer(2)).toMatchObject({ death_reason: 'night_kill' });
    expect((await getEvents()).filter(e => e?.key === 'killedAtNight')).toHaveLength(1);
  });

  it('looks harmless to the Seer', async () => {
    await start(['SerialKiller', 'Werewolf', 'Seer', 'Villager', 'Villager']);
    expect(await act(2, 'seer_inspect', 0)).toMatchObject({ isEvil: false });
  });

  it('keeps both sides from winning, and wins alone as one of the last two', async () => {
    await start();
    // No wolf is left, but the village is not safe
    await kill(1);
    await act(0, 'serial_kill', null);
    await endNight();
    expect(await getRoom()).toMatchObject({ status: 'dawn', winner: null });

    await t.asAdmin(`UPDATE rooms SET status = 'night', round = 2`);
    await kill(3, 4, 5);
    await act(0, 'serial_kill', 6);
    await endNight();
    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'serial_killer' });
  });

  it('keeps a pack in the majority from winning', async () => {
    await start(['SerialKiller', 'Werewolf', 'Werewolf', 'Villager', 'Villager']);
    await act(0, 'serial_kill', null);
    await act(1, 'werewolf_kill', 3);
    await act(2, 'werewolf_kill', 3);
    await endNight();
    expect(await getRoom()).toMatchObject({ status: 'dawn', winner: null });
  });

  it('lets the village win once it is gone too', async () => {
    await start();
    await kill(1);
    await act(0, 'serial_kill', null);
    await endNight();
    await openVoting();
    for (const seat of [2, 3, 4, 5, 6]) await vote(seat, 0);
    await vote(0, null);
    await as(HOST, 'resolve_voting');
    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'good' });
  });

  it('does not fit into a One Night game', async () => {
    await openLobby(DECK, { mode: 'one_night' });
    await expect(as(HOST, 'start_game')).rejects.toThrow('need more than one night.');
  });
});

describe('the guesses of the dead', () => {
  const guess = async (seat: number, kind: string, target: number | null) =>
    as(seat, 'guess_as_ghost', kind, target === null ? null : await idOf(target));
  const guesses = () => t.select<{ action_type: string; round: number; target_id: string }>(
    "SELECT action_type, round, target_id FROM night_actions WHERE room_id = $1 AND action_type LIKE 'ghost%' ORDER BY created_at", [roomId]);
  const expire = async () => { await runOutTheClock(); await as(HOST, 'expire_phase'); };
  /** P2 dies in the first night, and it is day */
  const start = async () => {
    await startNight(['Villager', 'Werewolf', 'Villager', 'Villager', 'Villager', 'Seer'], LIMITS);
    await act(1, 'werewolf_kill', 2);
    await expire();
    await as(HOST, 'advance_phase', 'dawn');
  };
  const REFUSED = 'Only the dead can guess';

  it('keeps the last suspect of a day and the last guess of a night', async () => {
    await start();
    await guess(2, 'ghost_suspect', 3);
    await as(HOST, 'advance_phase', 'day');
    await guess(2, 'ghost_suspect', 1); // Also during the vote
    await expire();
    expect((await getRoom()).status).toBe('night');
    await guess(2, 'ghost_victim', 3);
    await guess(2, 'ghost_victim', null); // Taken back
    await guess(2, 'ghost_victim', 4);
    await guess(2, 'ghost_victim', 4); // A repeated call changes nothing
    expect(await guesses()).toEqual([
      { action_type: 'ghost_suspect', round: 1, target_id: await idOf(1) },
      { action_type: 'ghost_victim', round: 2, target_id: await idOf(4) }
    ]);
  });

  it('refuses the living, the wrong time, the dead as a target and unknown guesses', async () => {
    await start();
    await expect(guess(3, 'ghost_suspect', 1)).rejects.toThrow(REFUSED);
    await expect(guess(2, 'ghost_victim', 1)).rejects.toThrow(REFUSED);
    await expect(guess(2, 'werewolf_kill', 1)).rejects.toThrow(REFUSED);
    await expect(guess(2, 'ghost_suspect', 2)).rejects.toThrow('You cannot choose this player.');
    await as(HOST, 'advance_phase', 'day');
    await expire();
    await expect(guess(2, 'ghost_suspect', 1)).rejects.toThrow(REFUSED);
    await expect(guess(3, 'ghost_victim', 1)).rejects.toThrow(REFUSED);
    expect(await guesses()).toEqual([]);
  });

  it('neither counts as a night action nor changes who dies', async () => {
    await start();
    await as(HOST, 'advance_phase', 'day');
    await expire();
    await guess(2, 'ghost_victim', 4);
    expect((await as(HOST, 'get_player_view') as PlayerView).night_progress).toEqual({ required: 2, completed: 0 });
    await act(1, 'werewolf_kill', 3);
    await expire();
    expect((await getPlayer(3)).is_alive).toBe(false);
    expect((await getPlayer(4)).is_alive).toBe(true);
  });
});

describe('the Jailer', () => {
  const DECK: RoleId[] = ['Jailer', 'Werewolf', 'Seer', 'Witch', 'Villager', 'Villager', 'Villager', 'Villager'];
  const jail = async (target: number | null, seat = 0) => as(seat, 'jail_player', target === null ? null : await idOf(target));
  const expire = async () => { await runOutTheClock(); await as(HOST, 'expire_phase'); };
  /** From the night to the next day */
  const nextDay = async () => { await expire(); await as(HOST, 'advance_phase', 'dawn'); };
  /** From the day to the next night, without an execution */
  const nextNight = async () => { await as(HOST, 'advance_phase', 'day'); await expire(); };
  const start = async (roles = DECK) => { await startNight(roles, LIMITS); await nextDay(); };

  it('keeps the prisoner from acting, and everyone from killing them', async () => {
    await start();
    await jail(4);
    await jail(2); // The last choice counts
    await jail(2); // A second tap changes nothing
    await nextNight();
    expect(await getRoom()).toMatchObject({ status: 'night', round: 2 });
    await expect(act(2, 'seer_inspect', 1)).rejects.toThrow('You are in jail tonight.');
    await act(1, 'werewolf_kill', 2);
    await act(3, 'witch_kill', 2);
    expect(await as(HOST, 'get_player_view')).toMatchObject({ night_progress: { required: 1, completed: 1 } });
    await as(HOST, 'resolve_night');
    expect(await getPlayer(2)).toMatchObject({ is_alive: true, in_jail: true });
    expect((await getEvents()).at(-1)).toEqual({ key: 'quietNight' });

    // Free again in the next night, and not to be locked up twice in a row
    await as(HOST, 'advance_phase', 'dawn');
    await expect(jail(2)).rejects.toThrow('You cannot choose this player.');
    await nextNight();
    expect(await getPlayer(2)).toMatchObject({ in_jail: false });
    await act(2, 'seer_inspect', 1);
    await nextDay();
    await jail(2);
  });

  it('keeps a Hunter who dies that night from shooting the prisoner, but not by day', async () => {
    const shoot = async (hunter: number, target: number) => as(hunter, 'resolve_hunter_shot', await idOf(target));
    await start(['Jailer', 'Werewolf', 'Hunter', 'Hunter', 'Villager', 'Villager', 'Villager', 'Villager']);
    await jail(4);
    await nextNight();
    await act(1, 'werewolf_kill', 2);
    await expire();
    expect(await getRoom()).toMatchObject({ status: 'hunter_shot' });
    await shoot(2, 4);
    expect(await getRoom()).toMatchObject({ status: 'dawn' });
    expect(await getPlayer(4)).toMatchObject({ is_alive: true });
    expect((await getEvents()).at(-1)).toEqual({ key: 'hunterMissed' });

    await as(HOST, 'advance_phase', 'dawn');
    await as(HOST, 'advance_phase', 'day');
    for (const seat of [0, 1, 4]) await vote(seat, 3);
    await expire();
    await shoot(3, 4);
    expect(await getPlayer(4)).toMatchObject({ is_alive: false, death_reason: 'hunter_shot' });
  });

  it('can stop the whole pack, which cannot talk from the jail either', async () => {
    await start();
    await jail(1);
    await nextNight();
    await expect(act(1, 'werewolf_kill', 4)).rejects.toThrow('You are in jail tonight.');
    await expect(as(1, 'send_chat_message', 'Help', 'Werewolf')).rejects.toThrow('You cannot write to this channel.');
    expect(await as(HOST, 'get_player_view')).toMatchObject({ night_progress: { required: 1, completed: 0 } }); // The Seer
  });

  it('locks nobody up once dead', async () => {
    await start();
    await jail(1);
    await as(HOST, 'advance_phase', 'day');
    for (const seat of [1, 2, 3, 4]) await vote(seat, 0);
    await expire();
    expect(await getRoom()).toMatchObject({ status: 'night', round: 2 });
    expect(await getPlayer(1)).toMatchObject({ in_jail: false });
  });

  it('tells only the prisoner', async () => {
    await start();
    await jail(1);
    await nextNight();
    const prisoner = await idOf(1);
    const seen = async (seat: number) =>
      (await as(seat, 'get_player_view') as PlayerView).players.find(p => p.id === prisoner)!.in_jail;
    expect([await seen(1), await seen(0), await seen(4)]).toEqual([true, null, null]);
  });

  it('refuses everyone else, the night, the dead and the Jailer', async () => {
    const refused = 'Only a living Jailer can choose a prisoner';
    await startNight(DECK, LIMITS);
    await expect(jail(1)).rejects.toThrow(refused);
    await act(1, 'werewolf_kill', 4);
    await nextDay();
    await expect(jail(1, 2)).rejects.toThrow(refused);
    await expect(jail(0)).rejects.toThrow('You cannot choose this player.');
    await expect(jail(4)).rejects.toThrow('You cannot choose this player.');
    await jail(1);
    await jail(null);
    await nextNight();
    expect(await getPlayer(1)).toMatchObject({ in_jail: false });
  });

  it('is played by a bot too', async () => {
    // The bot also votes, and the game would end with an only wolf
    await start(['Jailer', 'Werewolf', 'Werewolf', 'Villager', 'Villager', 'Villager', 'Villager', 'Villager']);
    await t.asAdmin(`UPDATE players SET is_bot = true WHERE room_id = '${roomId}' AND role = 'Jailer'`);
    await nextNight();
    expect(await t.select('SELECT 1 FROM players WHERE room_id = $1 AND in_jail', [roomId])).toHaveLength(1);
  });

  it('does not fit into a One Night game', async () => {
    await openLobby(DECK, { mode: 'one_night' });
    await expect(as(HOST, 'start_game')).rejects.toThrow('need more than one night.');
  });
});

describe('the White Wolf', () => {
  const DECK: RoleId[] = ['WhiteWolf', 'Werewolf', 'KnowingMinion', 'Doctor', 'Bodyguard', 'Villager', 'Villager', 'Villager', 'Villager'];
  const expire = async () => { await runOutTheClock(); await as(HOST, 'expire_phase'); };
  /** From one night to the next, without an execution */
  const nextNight = async () => { await expire(); await openVoting(); await expire(); };
  const kill = (seat: number) => t.asAdmin(`UPDATE players SET is_alive = false, death_reason = 'lynched', death_round = 1
    WHERE room_id = '${roomId}' AND session_id = '${userId(seat + 1)}'`);

  it('kills another wolf besides the prey, but only every second night', async () => {
    await startNight(DECK, LIMITS);
    await expect(act(0, 'white_kill', 1)).rejects.toThrow('You cannot do this tonight.');
    await nextNight();
    for (const target of [0, 2, 5]) await expect(act(0, 'white_kill', target)).rejects.toThrow('You cannot choose this player.');
    await expect(act(1, 'white_kill', 0)).rejects.toThrow('You cannot do this tonight.');
    await act(0, 'werewolf_kill', 5);
    await act(0, 'white_kill', 1);
    await expire();
    expect(await getPlayer(5)).toMatchObject({ is_alive: false, death_reason: 'night_kill' });
    expect(await getPlayer(1)).toMatchObject({ is_alive: false, death_reason: 'night_kill' });
  });

  it('can be stopped by the Doctor and the Bodyguard', async () => {
    await startNight(DECK, LIMITS);
    await nextNight();
    await act(0, 'white_kill', 1);
    await act(3, 'doctor_heal', 1);
    await expire();
    expect(await getPlayer(1)).toMatchObject({ is_alive: true });
    await openVoting();
    await expire();
    await nextNight();
    await act(0, 'white_kill', 1);
    await act(4, 'bodyguard_guard', 1);
    await expire();
    expect([(await getPlayer(1)).is_alive, (await getPlayer(4)).is_alive]).toEqual([true, false]);
  });

  it('looks like a Werewolf to the pack and the Knowing Minion', async () => {
    await startNight(DECK);
    const white = await idOf(0);
    const seenBy = async (seat: number) =>
      (await as(seat, 'get_player_view') as PlayerView).players.find(p => p.id === white)!.role;
    expect([await seenBy(0), await seenBy(1), await seenBy(2), await seenBy(5)]).toEqual(['WhiteWolf', 'Werewolf', 'Werewolf', null]);
  });

  it('keeps the pack from winning, and wins alone as one of the last two', async () => {
    await startNight(DECK, LIMITS);
    for (const seat of [2, 3, 4, 5, 6]) await kill(seat);
    await act(0, 'werewolf_kill', 7); // The White Wolf, a Werewolf and a villager are left
    await expire();
    expect(await getRoom()).toMatchObject({ status: 'dawn', winner: null });
    await openVoting();
    await expire();
    await act(0, 'white_kill', 1);
    await expire();
    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'white_wolf' });
    const scores = await t.select<{ session_id: string; wins: number }>('SELECT session_id, wins FROM private.room_scores WHERE wins > 0');
    expect(scores).toEqual([{ session_id: userId(1), wins: 1 }]);
  });

  it('cannot win, or lose, against a Serial Killer whom it loves', async () => {
    await startNight(['WhiteWolf', 'SerialKiller', 'Villager', 'Villager'], LIMITS);
    await t.asAdmin(`UPDATE players SET lover_id = '${await idOf(1)}' WHERE id = '${await idOf(0)}';
      UPDATE players SET lover_id = '${await idOf(0)}' WHERE id = '${await idOf(1)}'`);
    await act(0, 'werewolf_kill', 2);
    await expire();
    expect(await getRoom()).toMatchObject({ status: 'dawn', winner: null });
    await openVoting();
    await expire();
    await act(1, 'serial_kill', 3);
    await expire();
    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'draw' });
  });

  it('leaves the game to the pack once dead, and does not win with it', async () => {
    await startNight(DECK, LIMITS);
    for (const seat of [0, 2, 3, 4, 5, 6]) await kill(seat);
    await act(1, 'werewolf_kill', 7);
    await expire();
    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'evil' });
    const scores = await t.select<{ session_id: string }>('SELECT session_id FROM private.room_scores WHERE wins > 0 ORDER BY session_id');
    expect(scores.map(s => s.session_id)).toEqual([userId(2), userId(3)]);
  });
});

describe('a vote that is always tied', () => {
  /** The Mayor's two votes against those of two lovers, the last evil player among them. */
  const start = async (round: number) => {
    await startNight(['Mayor', 'BlindMinion', 'Villager', 'Werewolf'], LIMITS);
    const [mayor, minion, lover, wolf] = await Promise.all([0, 1, 2, 3].map(idOf));
    await t.asAdmin(`UPDATE players SET is_revealed = true WHERE id = '${mayor}';
      UPDATE players SET lover_id = '${lover}' WHERE id = '${minion}';
      UPDATE players SET lover_id = '${minion}' WHERE id = '${lover}';
      UPDATE players SET is_alive = false, death_reason = 'lynched', death_round = 1 WHERE id = '${wolf}';
      UPDATE rooms SET status = 'voting', round = ${round} WHERE id = '${roomId}'`);
    await vote(0, 1);
    await vote(1, 0);
    await vote(2, 0);
    await as(HOST, 'resolve_voting');
  };

  it('stays a tie for three rounds', async () => {
    await start(4);
    expect(await getRoom()).toMatchObject({ status: 'night', round: 5 });
    expect(await getEvents()).toContainEqual({ key: 'voteTied' });
  });

  it('is then decided by lot, so that the game ends', async () => {
    await start(5);
    expect(await getRoom()).toMatchObject({ status: 'ended' });
    expect(await getEvents()).toContainEqual({ key: 'stalemate' });
  });
});

describe('multi-role production edge cases', () => {
  const expirePhase = async () => { await runOutTheClock(); await as(HOST, 'expire_phase'); };

  it('Jailer blocks both the pack kill and Alpha Wolf conversion on the prisoner', async () => {
    await startNight(['AlphaWolf', 'Jailer', 'Villager', 'Villager'], LIMITS);
    await expirePhase();
    await as(HOST, 'advance_phase', 'dawn');
    await as(1, 'jail_player', await idOf(2));
    await as(HOST, 'advance_phase', 'day');
    await expirePhase();

    // Night 2: AlphaWolf targets & tries to convert the jailed villager (seat 2)
    await act(0, 'werewolf_kill', 2);
    await act(0, 'alpha_turn', 2);
    await as(HOST, 'resolve_night');

    expect(await getPlayer(2)).toMatchObject({ is_alive: true, role: 'Villager', team: 'good', in_jail: true });
  });

  it('Cupid linking Jester with a Werewolf still lets Jester win alone when executed', async () => {
    await startNight(['Werewolf', 'Cupid', 'Jester', 'Villager', 'Villager'], LIMITS);
    await as(1, 'link_lovers', await idOf(0), await idOf(2));
    await act(0, 'werewolf_kill', 3);
    await as(HOST, 'resolve_night');
    await openVoting();
    await vote(0, 2);
    await vote(1, 2);
    await vote(2, null);
    await vote(4, 2);
    await as(HOST, 'resolve_voting');

    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'jester' });
  });

  it('Witch healing and poisoning the same pack victim still kills them by poison', async () => {
    await startNight(['Werewolf', 'Witch', 'Villager', 'Villager'], LIMITS);
    await act(0, 'werewolf_kill', 2);
    await act(1, 'witch_heal', 2);
    await act(1, 'witch_kill', 2);
    await as(HOST, 'resolve_night');

    expect(await getPlayer(2)).toMatchObject({ is_alive: false, death_reason: 'witch_poison' });
  });

  it('resolves cleanly when one lover dies at night while the other lover is jailed', async () => {
    await startNight(['Werewolf', 'Jailer', 'Villager', 'Villager', 'Villager'], LIMITS);
    const [loverA, loverB] = [await idOf(2), await idOf(3)];
    await t.asAdmin(`UPDATE players SET lover_id = '${loverB}' WHERE id = '${loverA}';
      UPDATE players SET lover_id = '${loverA}' WHERE id = '${loverB}'`);
    await expirePhase();
    await as(HOST, 'advance_phase', 'dawn');
    await as(1, 'jail_player', loverB);
    await as(HOST, 'advance_phase', 'day');
    await expirePhase();

    // Night 2: pack kills unjailed loverA while loverB is jailed
    await act(0, 'werewolf_kill', 2);
    await as(HOST, 'resolve_night');

    expect(await getPlayer(2)).toMatchObject({ is_alive: false, death_reason: 'night_kill' });
    expect(await getRoom()).toMatchObject({ status: 'dawn' });
  });
});
