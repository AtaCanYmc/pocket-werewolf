// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ROLES } from '@/config/roles';
import { PlayerView, Room, RoleId } from '@/types/game';
import { createTestDb, TestDb, userId } from './testDb';

let t: TestDb;
let roomId: string;
let ids: string[];

beforeAll(async () => {
  t = await createTestDb();
}, 60_000);
beforeEach(() => t.asAdmin('DELETE FROM rooms; DELETE FROM private.rate_limits'));
afterAll(() => t.db.close());

const OUTSIDER = 50;
const as = (seat: number, name: string, ...args: unknown[]) => t.rpc(userId(seat + 1), name, roomId, ...args);
const view = async (seat: number) => await as(seat, 'get_player_view') as PlayerView;
/** The roles a seat can see, by seat number. */
const rolesSeenBy = async (seat: number) => {
  const { players } = await view(seat);
  return ids.map(id => players.find(p => p.id === id)!.role);
};

/** Starts the first night with roles[n] in seat n. Seat 0 is the host. */
async function startNight(roles: RoleId[], settings: object = {}) {
  const deck = JSON.stringify(roles.map(role => ({ role, count: 1 })));
  const { room } = await t.rpc<{ room: Room }>(userId(1), 'create_room', 'P0', '🐺', deck, JSON.stringify(settings));
  roomId = room.id;
  for (let seat = 1; seat < roles.length; seat++) {
    await t.rpc(userId(seat + 1), 'join_room', room.code, `P${seat}`, '🦇');
  }
  await as(0, 'start_game');
  ids = [];
  for (const [seat, role] of roles.entries()) {
    await t.asAdmin(`UPDATE players SET role = '${role}', team = '${ROLES[role].team}'
      WHERE room_id = '${roomId}' AND session_id = '${userId(seat + 1)}'`);
    ids.push((await t.select<{ id: string }>(
      'SELECT id FROM players WHERE room_id = $1 AND session_id = $2', [roomId, userId(seat + 1)]))[0].id);
  }
  await as(0, 'advance_phase', 'role_reveal');
}

it('holds the last 100 messages of the chat, and everything else that happened', async () => {
  await startNight(['Villager', 'Werewolf', 'Villager', 'Villager']);
  const events = (await view(0)).logs.length;
  await t.asAdmin(`INSERT INTO game_logs (room_id, message, type, target_role, created_at)
    SELECT '${roomId}', 'm' || n, 'chat', CASE WHEN n > 150 THEN 'Werewolf' END, now() + n * interval '1 second' FROM generate_series(1, 160) n;
    INSERT INTO game_logs (room_id, message, type, created_at) VALUES ('${roomId}', 'first', 'info', now() - interval '1 hour')`);
  const messages = async (seat: number) => (await view(seat)).logs.filter(l => l.type === 'chat').map(l => l.message);
  // What someone may not read does not take the place of what they may
  expect(await messages(0)).toEqual(Array.from({ length: 100 }, (_, n) => `m${n + 51}`));
  expect((await messages(1)).at(-1)).toBe('m160');
  const { logs } = await view(0);
  expect(logs).toHaveLength(events + 101);
  expect(logs[0].message).toBe('first');
});

it('shows which people have not reported in lately', async () => {
  await startNight(['Villager', 'Werewolf', 'Villager', 'Villager']);
  const away = async () => (await view(0)).players.filter(p => p.is_away).map(p => p.name).sort();
  await t.asAdmin(`UPDATE players SET joined_at = now() - interval '1 hour'; UPDATE players SET is_bot = true WHERE name = 'P3'`);
  for (const seat of [0, 1, 2]) await as(seat, 'heartbeat');
  expect(await away()).toEqual([]);
  await t.asAdmin(`UPDATE private.player_heartbeats SET seen_at = now() - interval '1 minute' WHERE player_id = '${ids[2]}'`);
  expect(await away()).toEqual(['P2']);
});

const kill = (seat: number, revealed: boolean) =>
  t.asAdmin(`UPDATE players SET is_alive = false, is_revealed = ${revealed} WHERE id = '${ids[seat]}'`);

describe('get_player_view: roles', () => {
  it('tells only the lovers about their love, and everyone once the game is over', async () => {
    await startNight(['Cupid', 'Werewolf', 'Villager', 'Villager', 'Villager']);
    await as(0, 'link_lovers', ids[2], ids[3]);
    await as(1, 'submit_night_action', 'werewolf_kill', null);
    await as(0, 'resolve_night');
    const loves = async (seat: number) => {
      const { players } = await view(seat);
      return ids.map(id => players.find(p => p.id === id)!.lover_id);
    };
    expect(await loves(2)).toEqual([null, null, ids[3], null, null]);
    expect(await loves(3)).toEqual([null, null, null, ids[2], null]);
    for (const seat of [0, 1, 4]) expect(await loves(seat)).toEqual([null, null, null, null, null]);
    expect((await view(0)).night_actions.map(a => a.target_id).sort()).toEqual([ids[2], ids[3]].sort());
    expect((await view(2)).night_actions).toEqual([]);
    await t.asAdmin(`UPDATE rooms SET status = 'ended'`);
    expect(await loves(4)).toEqual([null, null, ids[3], ids[2], null]);
  });

  it('shows a villager only their own role', async () => {
    await startNight(['Villager', 'Werewolf', 'Seer', 'Witch']);
    await t.asAdmin(`UPDATE players SET witch_used_kill = true WHERE id = '${ids[3]}'`);
    const { players } = await view(0);
    expect(await rolesSeenBy(0)).toEqual(['Villager', null, null, null]);
    for (const p of players.filter(p => p.id !== ids[0])) {
      expect(p).toMatchObject({ role: null, team: null, witch_used_save: null, witch_used_kill: null });
    }
    expect((await view(3)).players.find(p => p.id === ids[3])!.witch_used_kill).toBe(true);
  });

  it('shows a hunting wolf the Werewolves, but not a sleeping Dream Wolf', async () => {
    await startNight(['Werewolf', 'Werewolf', 'DreamWolf', 'Villager', 'Villager', 'Villager', 'Villager']);
    expect((await rolesSeenBy(0)).slice(0, 4)).toEqual(['Werewolf', 'Werewolf', null, null]);
    expect((await rolesSeenBy(2)).slice(0, 4)).toEqual([null, null, 'DreamWolf', null]);
    expect((await view(2)).can_hunt).toBe(false);

    await kill(0, false);
    expect((await view(2)).can_hunt).toBe(true);
    expect((await rolesSeenBy(2))[1]).toBe('Werewolf');
  });

  it('shows the Shadow Wolf and the Werewolf to each other, and to the Knowing Minion', async () => {
    await startNight(['ShadowWolf', 'Werewolf', 'KnowingMinion', 'Seer', 'Villager', 'Villager', 'Villager']);
    expect((await rolesSeenBy(0)).slice(0, 4)).toEqual(['ShadowWolf', 'Werewolf', null, null]);
    expect((await rolesSeenBy(1)).slice(0, 4)).toEqual(['ShadowWolf', 'Werewolf', null, null]);
    expect((await rolesSeenBy(2)).slice(0, 4)).toEqual(['ShadowWolf', 'Werewolf', 'KnowingMinion', null]);
    expect((await rolesSeenBy(3)).slice(0, 4)).toEqual([null, null, null, 'Seer']);
  });

  it('shows the wolves to the Knowing Minion and not to the Blind Minion', async () => {
    await startNight(['KnowingMinion', 'BlindMinion', 'Werewolf', 'DreamWolf', 'Villager']);
    expect(await rolesSeenBy(0)).toEqual(['KnowingMinion', null, 'Werewolf', 'DreamWolf', null]);
    expect(await rolesSeenBy(1)).toEqual([null, 'BlindMinion', null, null, null]);
  });

  it('shows a dead player’s role only if the room reveals it, and all roles at the end', async () => {
    await startNight(['Villager', 'Werewolf', 'Seer', 'Doctor']);
    await kill(2, false);
    expect((await rolesSeenBy(0))[2]).toBeNull();
    await kill(2, true);
    expect((await rolesSeenBy(0))[2]).toBe('Seer');
    await t.asAdmin(`UPDATE rooms SET status = 'ended'`);
    expect(await rolesSeenBy(0)).toEqual(['Villager', 'Werewolf', 'Seer', 'Doctor']);
  });
});

describe('get_player_view: the night', () => {
  it('shows only the caller’s own actions, also to the host', async () => {
    await startNight(['Villager', 'Werewolf', 'Seer', 'Villager']);
    await as(1, 'submit_night_action', 'werewolf_kill', ids[3]);
    await as(2, 'submit_night_action', 'seer_inspect', ids[1]);
    expect((await view(0)).night_actions).toEqual([]);
    expect((await view(1)).night_actions.map(a => a.action_type)).toEqual(['werewolf_kill']);
    expect((await view(2)).night_actions[0].result).toMatchObject({ isEvil: true });

    // Everyone sees them once the game is over
    await t.asAdmin(`UPDATE rooms SET status = 'ended'`);
    expect((await view(0)).night_actions.map(a => a.action_type)).toEqual(expect.arrayContaining(['werewolf_kill', 'seer_inspect']));
  });

  it('tells a Witch with a save left whom the pack attacks, but not who attacks', async () => {
    await startNight(['Villager', 'Werewolf', 'Witch', 'Villager']);
    await as(1, 'submit_night_action', 'werewolf_kill', ids[3]);
    const witch = await view(2);
    expect(witch.pack_target_id).toBe(ids[3]);
    expect(witch.night_actions).toEqual([]);
    expect((await view(0)).pack_target_id).toBeNull();
    await t.asAdmin('UPDATE players SET witch_used_save = true');
    expect((await view(2)).pack_target_id).toBeNull();
  });

  it('counts every Seer and Doctor for the host only', async () => {
    await startNight(['Villager', 'Werewolf', 'Seer', 'Seer', 'Doctor', 'Witch']);
    await as(1, 'submit_night_action', 'werewolf_kill', null);
    await as(2, 'submit_night_action', 'seer_inspect', null);
    expect((await view(0)).night_progress).toEqual({ required: 4, completed: 2 });
    expect((await view(1)).night_progress).toBeNull();
    await expect(as(0, 'resolve_night')).rejects.toThrow(/not finished/);
  });
});

describe('get_player_view: votes and chat', () => {
  it('hides other votes in an anonymous room but still counts them', async () => {
    await startNight(['Villager', 'Werewolf', 'Villager', 'Villager'], { anonymousVoting: true });
    await t.asAdmin(`UPDATE rooms SET status = 'voting'`);
    await as(1, 'submit_vote', ids[0]);
    await as(2, 'submit_vote', ids[1]);
    const mine = await view(2);
    expect(mine.votes.map(v => v.voter_id)).toEqual([ids[2]]);
    expect(mine.votes_cast).toBe(2);
    await t.asAdmin(`UPDATE rooms SET settings = '{}'`);
    expect((await view(2)).votes).toHaveLength(2);
  });

  it('keeps wolf chat with the pack and ghost chat with the dead', async () => {
    await startNight(['Villager', 'Werewolf', 'Villager', 'Villager']);
    await kill(2, true);
    await as(0, 'send_chat_message', 'hello');
    await as(1, 'send_chat_message', 'howl', 'Werewolf');
    await as(2, 'send_chat_message', 'boo');
    const chat = async (seat: number) =>
      (await view(seat)).logs.filter(l => l.type === 'chat').map(l => l.message).sort();
    expect(await chat(0)).toEqual(['hello']);
    expect(await chat(1)).toEqual(['hello', 'howl']);
    expect(await chat(2)).toEqual(['boo', 'hello']);
  });

  it('lets the Medium read the dead, but not write to them', async () => {
    await startNight(['Medium', 'Werewolf', 'Villager', 'Villager', 'Villager']);
    await kill(2, true);
    await as(2, 'send_chat_message', 'boo');
    await as(0, 'send_chat_message', 'who was it?', 'Ghost').catch(() => {});
    const chat = async (seat: number) => (await view(seat)).logs.filter(l => l.type === 'chat').map(l => l.message);
    expect(await chat(0)).toEqual(['boo']);
    expect(await chat(1)).toEqual([]);
    expect(await chat(2)).toEqual(['boo']);
  });
});

it('shows the guess of a ghost to nobody else, not even a Medium, until the game is over', async () => {
  await startNight(['Medium', 'Werewolf', 'Villager', 'Villager', 'Villager', 'Villager']);
  await kill(2, true);
  await kill(3, true);
  await as(2, 'guess_as_ghost', 'ghost_victim', ids[4]);
  const seen = async (seat: number) => (await view(seat)).night_actions.map(a => a.action_type);
  expect(await seen(2)).toEqual(['ghost_victim']);
  for (const seat of [0, 1, 3, 4]) expect(await seen(seat)).toEqual([]);
  expect((await view(0)).logs.some(l => l.message.includes('P4'))).toBe(false);
  await t.asAdmin(`UPDATE rooms SET status = 'ended'`);
  expect(await seen(0)).toEqual(['ghost_victim']);
});

describe('outside the view', () => {
  beforeEach(() => startNight(['Villager', 'Werewolf', 'Villager', 'Villager']));

  it('refuses someone who is not in the room, or not signed in', async () => {
    await expect(view(OUTSIDER)).rejects.toThrow(/not in this room/);
    await expect(t.rpc('', 'get_player_view', roomId)).rejects.toThrow(/not in this room/);
  });

  it('lets a member read only their room and their own player row', async () => {
    const me = userId(1);
    expect(await t.queryAs(me, 'SELECT id FROM rooms')).toEqual([{ id: roomId }]);
    expect(await t.queryAs(me, 'SELECT id FROM players')).toEqual([{ id: ids[0] }]);
    for (const table of ['night_actions', 'votes', 'game_logs']) {
      await expect(t.queryAs(me, `SELECT * FROM ${table}`)).rejects.toThrow(/permission denied/);
    }
  });

  it('shows an outsider and a signed-out client nothing', async () => {
    expect(await t.queryAs(userId(OUTSIDER), 'SELECT id FROM rooms')).toEqual([]);
    expect(await t.queryAs(userId(OUTSIDER), 'SELECT id FROM players')).toEqual([]);
    await t.db.exec('SET ROLE anon');
    try {
      expect(await t.queryAs('', 'SELECT id FROM rooms')).toEqual([]); // the connection test needs no error here
      await expect(t.queryAs('', 'SELECT id FROM players')).rejects.toThrow(/permission denied/);
    } finally {
      await t.db.exec('SET ROLE authenticated');
    }
  });

  it('publishes only rooms, and touches the room on every action', async () => {
    expect(await t.select(`SELECT tablename FROM pg_publication_tables WHERE pubname = 'supabase_realtime'`))
      .toEqual([{ tablename: 'rooms' }]);
    await t.asAdmin(`UPDATE rooms SET updated_at = 'epoch'`);
    await as(1, 'submit_night_action', 'werewolf_kill', null);
    expect(await t.select(`SELECT 1 FROM rooms WHERE updated_at > 'epoch'`)).toHaveLength(1);
  });

  it('opens the room channel to members only, and never for broadcasting', async () => {
    await t.asAdmin(`INSERT INTO realtime.messages VALUES ('x', 'presence')`);
    await t.db.query(`SELECT set_config('realtime.topic', $1, false)`, [`room_realtime:${roomId}`]);
    const read = (seat: number) => t.queryAs(userId(seat + 1), 'SELECT 1 FROM realtime.messages');
    const send = (seat: number, extension: string) =>
      t.queryAs(userId(seat + 1), `INSERT INTO realtime.messages VALUES ('x', $1)`, [extension]);

    expect(await read(0)).toHaveLength(1);
    await expect(send(0, 'presence')).resolves.toEqual([]);
    await expect(send(0, 'broadcast')).rejects.toThrow(/row-level security/);
    expect(await read(OUTSIDER)).toEqual([]);
    await expect(send(OUTSIDER, 'presence')).rejects.toThrow(/row-level security/);
  });
});

describe('updating an older project', () => {
  it('closes what the previous schema left open', async () => {
    await t.asAdmin(`
      CREATE POLICY "Allow public read on players" ON players FOR SELECT USING (true);
      GRANT ALL ON players, votes TO anon, authenticated;
      ALTER PUBLICATION supabase_realtime ADD TABLE players, votes`);
    await startNight(['Villager', 'Werewolf', 'Villager']);
    expect((await t.queryAs(userId(1), 'SELECT 1 FROM players')).length).toBe(3);

    await t.applySchema();
    expect((await t.queryAs(userId(1), 'SELECT 1 FROM players')).length).toBe(1);
    await expect(t.queryAs(userId(1), 'SELECT 1 FROM votes')).rejects.toThrow(/permission denied/);
    expect(await t.select(`SELECT tablename FROM pg_publication_tables`)).toEqual([{ tablename: 'rooms' }]);
  });
});
