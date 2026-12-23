// @vitest-environment node
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Player, Room } from '@/types/game';

// Runs the real schema in an in-process Postgres, calling it as Supabase's anon role.
const schema = readFileSync('supabase/schema.sql', 'utf8');
const deck = JSON.stringify([{ role: 'Werewolf', count: 1 }]);
const settings = JSON.stringify({ allowSelfProtect: false });

let db: PGlite;

async function createRoom(session = 'host', password: string | null = null) {
  const { rows } = await db.query<{ result: { room: Room; player: Player } }>(
    'SELECT create_room($1, $2, $3, $4, $5, $6) AS result',
    [session, 'Host', '🐺', deck, settings, password]
  );
  return rows[0].result;
}

async function joinRoom(code: string, session: string, name = 'Guest') {
  const { rows } = await db.query<{ result: { room: Room; player: Player } }>(
    'SELECT join_room($1, $2, $3, $4) AS result',
    [code, session, name, '🦇']
  );
  return rows[0].result;
}

async function asAdmin(sql: string) {
  await db.exec(`RESET ROLE; ${sql}; SET ROLE anon;`);
}

async function count(table: 'rooms' | 'players') {
  const { rows } = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`);
  return rows[0].n;
}

beforeAll(async () => {
  db = new PGlite();
  // What a Supabase project provides before the schema runs
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE PUBLICATION supabase_realtime;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
  `);
  await db.exec(schema);
  await db.exec(schema); // documented as safe to re-run
}, 60_000);

beforeEach(async () => {
  await asAdmin(`DELETE FROM rooms; UPDATE app_settings SET value = '' WHERE key = 'admin_password'`);
});

afterAll(() => db.close());

describe('create_room', () => {
  it('creates the room and its host together', async () => {
    const { room, player } = await createRoom();
    expect(room.code).toMatch(/^[A-HJ-NP-Z2-9]{4}$/);
    expect(room).toMatchObject({ status: 'lobby', round: 1, host_session_id: 'host', settings: { allowSelfProtect: false } });
    expect(player).toMatchObject({ room_id: room.id, is_host: true, is_ready: true, is_alive: true });
  });

  it('leaves no room behind when the host cannot be inserted', async () => {
    await expect(
      db.query('SELECT create_room($1, $2, $3, $4, $5)', ['host', 'x'.repeat(51), '🐺', deck, settings])
    ).rejects.toThrow(/too long/);
    expect(await count('rooms')).toBe(0);
  });

  it('retries when a room code is taken', async () => {
    const { room } = await createRoom();
    await asAdmin(`
      CREATE SEQUENCE attempts;
      CREATE FUNCTION force_collision() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $$
      BEGIN
        IF nextval('public.attempts') <= 2 THEN NEW.code := '${room.code}'; END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER force_collision BEFORE INSERT ON rooms FOR EACH ROW EXECUTE FUNCTION force_collision()
    `);
    try {
      const second = await createRoom('other');
      expect(second.room.code).not.toBe(room.code);
      expect(await count('rooms')).toBe(2);
    } finally {
      await asAdmin('DROP TRIGGER force_collision ON rooms; DROP FUNCTION force_collision; DROP SEQUENCE attempts');
    }
  });

  it('enforces the admin password when one is set', async () => {
    await asAdmin(`UPDATE app_settings SET value = 'hunter2' WHERE key = 'admin_password'`);
    await expect(createRoom()).rejects.toThrow(/admin password/);
    await expect(createRoom('host', 'wrong')).rejects.toThrow(/admin password/);
    expect(await count('rooms')).toBe(0);
    await expect(createRoom('host', 'hunter2')).resolves.toBeDefined();
  });
});

describe('join_room', () => {
  it('adds a guest and accepts an untidy code', async () => {
    const { room } = await createRoom();
    const { player } = await joinRoom(` ${room.code.toLowerCase()} `, 'guest');
    expect(player).toMatchObject({ room_id: room.id, is_host: false, is_ready: false });
  });

  it('updates the same player when a session joins the lobby again', async () => {
    const { room } = await createRoom();
    const first = await joinRoom(room.code, 'guest', 'Old');
    const second = await joinRoom(room.code, 'guest', 'New');
    expect(second.player).toMatchObject({ id: first.player.id, name: 'New' });
    expect(await count('players')).toBe(2);
  });

  it('lets only existing players into a running game', async () => {
    const { room, player } = await createRoom();
    await asAdmin(`UPDATE rooms SET status = 'night'`);
    expect((await joinRoom(room.code, 'host', 'Renamed')).player).toMatchObject({ id: player.id, name: 'Host' });
    await expect(joinRoom(room.code, 'stranger')).rejects.toThrow(/already in progress/);
  });

  it('rejects an unknown code', async () => {
    await expect(joinRoom('ZZZZ', 'guest')).rejects.toThrow(/Room not found/);
  });
});

describe('direct access as anon', () => {
  it('cannot insert rooms or players around the functions', async () => {
    const { room } = await createRoom();
    await expect(
      db.query(`INSERT INTO rooms (code, host_session_id) VALUES ('HACK', 'x')`)
    ).rejects.toThrow(/row-level security/);
    await expect(
      db.query(`INSERT INTO players (room_id, session_id, name) VALUES ($1, 'x', 'x')`, [room.id])
    ).rejects.toThrow(/row-level security/);
  });

  it('cannot call the password check on its own', async () => {
    await expect(db.query(`SELECT verify_admin_password('guess')`)).rejects.toThrow(/permission denied/);
  });
});
