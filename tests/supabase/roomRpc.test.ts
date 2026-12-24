// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Player, Room } from '@/types/game';
import { createTestDb, TestDb, userId } from './testDb';

const deck = JSON.stringify([{ role: 'Werewolf', count: 1 }]);
const settings = JSON.stringify({ allowSelfProtect: false });
const HOST = userId(1);
const GUEST = userId(2);

type Membership = { room: Room; player: Player };

let t: TestDb;

const createRoom = (user = HOST, password: string | null = null) =>
  t.rpc<Membership>(user, 'create_room', 'Host', '🐺', deck, settings, password);

const joinRoom = (code: string, user: string, name = 'Guest') =>
  t.rpc<Membership>(user, 'join_room', code, name, '🦇');

async function count(table: 'rooms' | 'players') {
  return (await t.select<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`))[0].n;
}

beforeAll(async () => {
  t = await createTestDb();
}, 60_000);

beforeEach(async () => {
  await t.asAdmin(`DELETE FROM rooms; DELETE FROM private.rate_limits; UPDATE app_settings SET value = '' WHERE key = 'admin_password'`);
});

afterAll(() => t.db.close());

describe('create_room', () => {
  it('creates the room and its host together', async () => {
    const { room, player } = await createRoom();
    expect(room.code).toMatch(/^[A-HJ-NP-Z2-9]{4}$/);
    expect(room).toMatchObject({ status: 'lobby', round: 1, host_session_id: HOST, settings: { allowSelfProtect: false } });
    expect(player).toMatchObject({ room_id: room.id, session_id: HOST, is_host: true, is_ready: true, is_alive: true });
  });

  it('leaves no room behind when the host cannot be inserted', async () => {
    await expect(
      t.rpc(HOST, 'create_room', 'x'.repeat(51), '🐺', deck, settings)
    ).rejects.toThrow(/too long/);
    expect(await count('rooms')).toBe(0);
  });

  it('retries when a room code is taken', async () => {
    const { room } = await createRoom();
    await t.asAdmin(`
      CREATE SEQUENCE attempts;
      CREATE FUNCTION force_collision() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $$
      BEGIN
        IF nextval('public.attempts') <= 2 THEN NEW.code := '${room.code}'; END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER force_collision BEFORE INSERT ON rooms FOR EACH ROW EXECUTE FUNCTION force_collision()
    `);
    try {
      const second = await createRoom(GUEST);
      expect(second.room.code).not.toBe(room.code);
      expect(await count('rooms')).toBe(2);
    } finally {
      await t.asAdmin('DROP TRIGGER force_collision ON rooms; DROP FUNCTION force_collision; DROP SEQUENCE attempts');
    }
  });

  it('enforces the admin password when one is set', async () => {
    await t.asAdmin(`UPDATE app_settings SET value = 'hunter2' WHERE key = 'admin_password'`);
    await expect(createRoom()).rejects.toThrow(/admin password/);
    await expect(createRoom(HOST, 'wrong')).rejects.toThrow(/admin password/);
    expect(await count('rooms')).toBe(0);
    await expect(createRoom(HOST, 'hunter2')).resolves.toBeDefined();
  });
});

describe('rate limits', () => {
  const TOO_OFTEN = /too often/;

  it('stops one user from creating many rooms, until the window has passed', async () => {
    for (let i = 0; i < 10; i++) await createRoom();
    await expect(createRoom()).rejects.toThrow(TOO_OFTEN);
    await expect(createRoom(GUEST)).resolves.toBeTruthy();

    await t.asAdmin(`UPDATE private.rate_limits SET window_start = window_start - interval '10 minutes'`);
    await expect(createRoom()).resolves.toBeTruthy();
  });

  it('stops chat floods without blocking other actions', async () => {
    const { room } = await createRoom();
    for (let i = 0; i < 10; i++) await t.rpc(HOST, 'send_chat_message', room.id, 'hi');
    await expect(t.rpc(HOST, 'send_chat_message', room.id, 'hi')).rejects.toThrow(TOO_OFTEN);
    await expect(t.rpc(HOST, 'set_ready', room.id, true)).resolves.not.toThrow();
  });

  it('stops a flood of actions', async () => {
    const { room } = await createRoom();
    for (let i = 0; i < 60; i++) await t.rpc(HOST, 'set_ready', room.id, i % 2 === 0);
    await expect(t.rpc(HOST, 'set_ready', room.id, true)).rejects.toThrow(TOO_OFTEN);
  });
});

describe('join_room', () => {
  it('adds a guest and accepts an untidy code', async () => {
    const { room } = await createRoom();
    const { player } = await joinRoom(` ${room.code.toLowerCase()} `, GUEST);
    expect(player).toMatchObject({ room_id: room.id, is_host: false, is_ready: false });
  });

  it('updates the same player when a session joins the lobby again', async () => {
    const { room } = await createRoom();
    const first = await joinRoom(room.code, GUEST, 'Old');
    const second = await joinRoom(room.code, GUEST, 'New');
    expect(second.player).toMatchObject({ id: first.player.id, name: 'New' });
    expect(await count('players')).toBe(2);
  });

  it('lets only existing players into a running game', async () => {
    const { room, player } = await createRoom();
    await t.asAdmin(`UPDATE rooms SET status = 'night'`);
    expect((await joinRoom(room.code, HOST, 'Renamed')).player).toMatchObject({ id: player.id, name: 'Host' });
    await expect(joinRoom(room.code, GUEST)).rejects.toThrow(/already in progress/);
  });

  it('rejects an unknown code', async () => {
    await expect(joinRoom('ZZZZ', GUEST)).rejects.toThrow(/Room not found/);
  });
});

describe('direct access by a client', () => {
  it('cannot insert rooms or players around the functions', async () => {
    const { room } = await createRoom();
    await expect(
      t.db.query(`INSERT INTO rooms (code, host_session_id) VALUES ('HACK', 'x')`)
    ).rejects.toThrow(/permission denied/);
    await expect(
      t.db.query(`INSERT INTO players (room_id, session_id, name) VALUES ($1, 'x', 'x')`, [room.id])
    ).rejects.toThrow(/permission denied/);
  });

  it('needs a signed-in user', async () => {
    const { room } = await createRoom();
    await expect(joinRoom(room.code, '')).rejects.toThrow(/must be signed in/);
    await t.db.exec('SET ROLE anon');
    try {
      await expect(joinRoom(room.code, GUEST)).rejects.toThrow(/permission denied/);
    } finally {
      await t.db.exec('SET ROLE authenticated');
    }
  });

  it('cannot call the password check on its own', async () => {
    await expect(t.db.query(`SELECT verify_admin_password('guess')`)).rejects.toThrow(/permission denied/);
  });
});
