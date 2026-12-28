// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ROLES } from '@/config/roles';
import { GameLog, NightAction, Player, Room, RoleId, Vote } from '@/types/game';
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
const getEvents = async () =>
  (await t.select<GameLog>('SELECT * FROM game_logs WHERE room_id = $1', [roomId])).map(l => l.event);

async function startNight(roles: RoleId[], settings: object = {}) {
  const deck = JSON.stringify(roles.map(role => ({ role, count: 1 })));
  const { room } = await t.rpc<{ room: Room }>(userId(1), 'create_room', 'P0', '🐺', deck, JSON.stringify(settings));
  roomId = room.id;
  for (let seat = 1; seat < roles.length; seat++) {
    await t.rpc(userId(seat + 1), 'join_room', room.code, `P${seat}`, '🦇');
  }
  await as(HOST, 'start_game');
  for (const [seat, role] of roles.entries()) {
    await t.asAdmin(`UPDATE players SET role = '${role}', team = '${ROLES[role].team}'
      WHERE room_id = '${roomId}' AND session_id = '${userId(seat + 1)}'`);
  }
  await as(HOST, 'advance_phase', 'role_reveal');
}

const act = async (seat: number, action: string, target: number | null, expectedRound?: number) =>
  as(seat, 'submit_night_action', action, target === null ? null : await idOf(target), ...(expectedRound !== undefined ? [expectedRound] : []));

const vote = async (seat: number, target: number | null, expectedRound?: number) =>
  as(seat, 'submit_vote', target === null ? null : await idOf(target), false, ...(expectedRound !== undefined ? [expectedRound] : []));

async function openVoting() {
  await as(HOST, 'advance_phase', 'dawn');
  await as(HOST, 'advance_phase', 'day');
}

describe('delayed round-guarded RPCs', () => {
  it('ignores stale phase transitions and rejects stale votes or night actions from an earlier round', async () => {
    await startNight(['Villager', 'Werewolf', 'Villager', 'Villager', 'Villager', 'Villager']);
    // Round 1 night -> dawn -> day -> voting -> skip -> Round 2 night
    await act(1, 'werewolf_kill', null, 1);
    await as(HOST, 'resolve_night', 1);
    await as(HOST, 'advance_phase', 'dawn', 1);
    await as(HOST, 'advance_phase', 'day', 1);
    for (let seat = 0; seat < 6; seat++) await vote(seat, null, 1);
    await as(HOST, 'resolve_voting', 1);
    expect(await getRoom()).toMatchObject({ status: 'night', round: 2 });

    // Stale Round 1 night action and resolve_night must not affect Round 2
    await expect(act(1, 'werewolf_kill', 2, 1)).rejects.toThrow('It is not night.');
    await as(HOST, 'resolve_night', 1);
    expect(await getRoom()).toMatchObject({ status: 'night', round: 2 });
    const round2Actions = await t.select<NightAction>('SELECT * FROM night_actions WHERE room_id = $1 AND round = 2', [roomId]);
    expect(round2Actions).toHaveLength(0);

    // Advance legitimately into Round 2 voting
    await act(1, 'werewolf_kill', null, 2);
    await as(HOST, 'resolve_night', 2);
    await as(HOST, 'advance_phase', 'dawn', 1); // stale round 1 dawn -> no-op
    expect(await getRoom()).toMatchObject({ status: 'dawn', round: 2 });
    await as(HOST, 'advance_phase', 'dawn', 2);
    await as(HOST, 'advance_phase', 'day', 1); // stale round 1 day -> no-op
    expect(await getRoom()).toMatchObject({ status: 'day', round: 2 });
    await as(HOST, 'advance_phase', 'day', 2);
    expect(await getRoom()).toMatchObject({ status: 'voting', round: 2 });

    // Stale Round 1 vote and resolve_voting must not affect Round 2
    await expect(vote(0, 1, 1)).rejects.toThrow('Voting is not open.');
    await as(HOST, 'resolve_voting', 1);
    expect(await getRoom()).toMatchObject({ status: 'voting', round: 2 });
    const round2Votes = await t.select<Vote>('SELECT * FROM votes WHERE room_id = $1 AND round = 2', [roomId]);
    expect(round2Votes).toHaveLength(0);
  });

  it('ignores a stale Hunter shot carrying an earlier round number', async () => {
    await startNight(['Villager', 'Werewolf', 'Hunter', 'Villager', 'Villager']);
    // Round 1: no kill, skip vote -> Round 2
    await act(1, 'werewolf_kill', null, 1);
    await as(HOST, 'resolve_night', 1);
    await openVoting();
    for (let seat = 0; seat < 5; seat++) await vote(seat, null, 1);
    await as(HOST, 'resolve_voting', 1);

    // Round 2: wolves kill Hunter -> hunter_shot in round 2
    await act(1, 'werewolf_kill', 2, 2);
    await as(HOST, 'resolve_night', 2);
    expect(await getRoom()).toMatchObject({ status: 'hunter_shot', round: 2 });

    // Stale round 1 shot is a no-op; Hunter shot remains pending
    await as(2, 'resolve_hunter_shot', await idOf(3), 1);
    expect(await getRoom()).toMatchObject({ status: 'hunter_shot', round: 2 });
    expect((await getPlayer(3)).is_alive).toBe(true);

    // Round 2 shot succeeds
    await as(2, 'resolve_hunter_shot', await idOf(3), 2);
    expect((await getPlayer(3)).is_alive).toBe(false);
  });
});

describe('cross-role interactions and invariants', () => {
  it('Cupid + Alpha Wolf + Hunter: a turned Hunter dies of heartbreak without firing a Hunter shot', async () => {
    await startNight(['Cupid', 'AlphaWolf', 'Hunter', 'Villager', 'Villager', 'Villager', 'Villager']);
    // Night 1: Cupid links Hunter (2) and Villager (3); AlphaWolf targets Hunter (2) and turns them
    await as(0, 'link_lovers', await idOf(2), await idOf(3));
    await act(1, 'werewolf_kill', 2);
    await act(1, 'alpha_turn', 2);
    await as(HOST, 'resolve_night');

    expect(await getPlayer(2)).toMatchObject({ role: 'Werewolf', team: 'evil', turned_from: 'Hunter', is_alive: true });
    expect((await getPlayer(2)).lover_id).toBe(await idOf(3));

    // Day 1 voting: village lynches Villager (3) -> turned Hunter (2) dies of heartbreak, NOT hunter_shot
    await openVoting();
    for (let seat = 0; seat < 7; seat++) await vote(seat, seat === 3 ? 4 : 3);
    await as(HOST, 'resolve_voting');

    expect(await getPlayer(3)).toMatchObject({ is_alive: false, death_reason: 'lynched' });
    expect(await getPlayer(2)).toMatchObject({ is_alive: false, death_reason: 'heartbreak' });
    expect((await getRoom()).status).not.toBe('hunter_shot');
  });

  it('Cupid + Hunter + Jailer: Hunter dies at night, jailed lover dies of heartbreak, and Hunter shot misses a jailed target', async () => {
    await startNight(['Cupid', 'Werewolf', 'Hunter', 'Jailer', 'Villager', 'Villager', 'Villager']);
    // Night 1: Cupid links Hunter (2) and Villager (4); wolves pass so we reach Day 1
    await as(0, 'link_lovers', await idOf(2), await idOf(4));
    await act(1, 'werewolf_kill', null);
    await as(HOST, 'resolve_night');
    await as(HOST, 'advance_phase', 'dawn');

    // Day 1: Jailer (3) jails Villager (5), skip vote -> Night 2
    await as(3, 'jail_player', await idOf(5));
    await as(HOST, 'advance_phase', 'day');
    for (let seat = 0; seat < 7; seat++) await vote(seat, null);
    await as(HOST, 'resolve_voting');
    expect((await getPlayer(5)).in_jail).toBe(true);

    // Night 2: wolves kill Hunter (2) -> lover (4) dies of heartbreak AND hunter_shot triggers
    await act(1, 'werewolf_kill', 2);
    await as(HOST, 'resolve_night');
    expect((await getRoom()).status).toBe('hunter_shot');
    expect(await getPlayer(2)).toMatchObject({ is_alive: false, death_reason: 'night_kill' });
    expect(await getPlayer(4)).toMatchObject({ is_alive: false, death_reason: 'heartbreak' });

    // Hunter shoots jailed Villager (5) during night -> shot misses, prisoner survives
    await as(2, 'resolve_hunter_shot', await idOf(5), 2);
    expect((await getPlayer(5)).is_alive).toBe(true);
    expect((await getEvents()).some(e => e?.key === 'hunterMissed')).toBe(true);
  });

  it('Bodyguard + Werewolf + Serial Killer: one Bodyguard intercepts only the first attack, letting a second attacker through', async () => {
    await startNight(['Bodyguard', 'Werewolf', 'SerialKiller', 'Villager', 'Villager', 'Villager', 'Villager']);
    await act(0, 'bodyguard_guard', 3);
    await act(1, 'werewolf_kill', 3);
    await act(2, 'serial_kill', 3);
    await as(HOST, 'resolve_night');

    expect(await getPlayer(0)).toMatchObject({ is_alive: false, death_reason: 'night_kill' });
    expect(await getPlayer(3)).toMatchObject({ is_alive: false, death_reason: 'serial_kill' });
  });

  it('Witch + Jailer: a jailed prisoner survives Witch poison', async () => {
    await startNight(['Witch', 'Werewolf', 'Jailer', 'Villager', 'Villager', 'Villager']);
    // Night 1 pass -> Day 1 Jailer jails Villager (3) -> Night 2 Witch poisons Villager (3)
    await act(1, 'werewolf_kill', null);
    await as(HOST, 'resolve_night');
    await as(HOST, 'advance_phase', 'dawn');
    await as(2, 'jail_player', await idOf(3));
    await as(HOST, 'advance_phase', 'day');
    for (let seat = 0; seat < 6; seat++) await vote(seat, null);
    await as(HOST, 'resolve_voting');

    await act(1, 'werewolf_kill', null);
    await act(0, 'witch_kill', 3);
    await as(HOST, 'resolve_night');

    expect((await getPlayer(3)).is_alive).toBe(true);
  });

  it('Jester + Cupid + Hunter: lynching a Jester linked to a Hunter ends immediately as a Jester win', async () => {
    await startNight(['Cupid', 'Werewolf', 'Jester', 'Hunter', 'Villager', 'Villager']);
    await as(0, 'link_lovers', await idOf(2), await idOf(3));
    await act(1, 'werewolf_kill', null);
    await as(HOST, 'resolve_night');
    await openVoting();

    for (let seat = 0; seat < 6; seat++) await vote(seat, seat === 2 ? 4 : 2);
    await as(HOST, 'resolve_voting');

    expect(await getRoom()).toMatchObject({ status: 'ended', winner: 'jester' });
  });

  it('White Wolf + Werewolf + Cupid: betraying a packmate linked to another wolf kills both', async () => {
    await startNight(['Cupid', 'WhiteWolf', 'Werewolf', 'ShadowWolf', 'Villager', 'Villager', 'Villager', 'Villager']);
    // Night 1: Cupid links Werewolf (2) and ShadowWolf (3); pass to reach Night 2 (even round)
    await as(0, 'link_lovers', await idOf(2), await idOf(3));
    await act(1, 'werewolf_kill', null);
    await act(2, 'werewolf_kill', null);
    await act(3, 'werewolf_kill', null);
    await as(HOST, 'resolve_night');
    await openVoting();
    for (let seat = 0; seat < 8; seat++) await vote(seat, null);
    await as(HOST, 'resolve_voting');
    expect((await getRoom()).round).toBe(2);

    // Night 2 (even): White Wolf betrays Werewolf (2) -> ShadowWolf (3) also dies of heartbreak
    await act(1, 'werewolf_kill', null);
    await act(2, 'werewolf_kill', null);
    await act(3, 'werewolf_kill', null);
    await act(1, 'white_kill', 2);
    await as(HOST, 'resolve_night');

    expect(await getPlayer(2)).toMatchObject({ is_alive: false, death_reason: 'night_kill' });
    expect(await getPlayer(3)).toMatchObject({ is_alive: false, death_reason: 'heartbreak' });
  });
});
