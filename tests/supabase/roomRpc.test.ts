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

  it('enforces and rate-limits the admin password when one is set', async () => {
    await t.asAdmin(`UPDATE app_settings SET value = 'hunter2' WHERE key = 'admin_password'`);
    await expect(createRoom()).resolves.toMatchObject({ error: expect.stringMatching(/admin password/) });
    await expect(createRoom(HOST, 'wrong')).resolves.toMatchObject({ error: expect.stringMatching(/admin password/) });
    expect(await count('rooms')).toBe(0);
    await expect(createRoom(HOST, 'hunter2')).resolves.toMatchObject({ room: { status: 'lobby' } });

    // Five wrong attempts lock out even the right password until the 10-minute window passes
    for (let i = 0; i < 5; i++) {
      await expect(createRoom(GUEST, 'wrong')).resolves.toMatchObject({ error: expect.stringMatching(/admin password/) });
    }
    await expect(createRoom(GUEST, 'wrong')).rejects.toThrow(/too often/);
    await expect(createRoom(GUEST, 'hunter2')).rejects.toThrow(/too often/);

    await t.asAdmin(`UPDATE private.rate_limits SET window_start = window_start - interval '10 minutes'`);
    await expect(createRoom(GUEST, 'hunter2')).resolves.toMatchObject({ room: { status: 'lobby' } });
  });

  it('allowlists config keys and strips internal or unknown settings on create and update', async () => {
    const poisoned = JSON.stringify({
      allowSelfProtect: false,
      pendingHunter: { hunterId: 'fake' },
      court: { stage: 'verdict' },
      futureInternalFlag: true
    });
    const { room } = await t.rpc<Membership>(HOST, 'create_room', 'Host', '🐺', deck, poisoned, null);
    expect(room.settings).toEqual({ allowSelfProtect: false });

    await t.rpc(HOST, 'update_settings', room.id, JSON.stringify({
      anonymousVoting: true,
      condemned: 'fake',
      arbitraryInjectedKey: 123
    }));
    const [stored] = await t.select<{ settings: Record<string, unknown> }>(`SELECT settings FROM rooms WHERE id = $1`, [room.id]);
    expect(stored.settings).toEqual({ allowSelfProtect: false, anonymousVoting: true });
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

describe('a record on its way to another device', () => {
  const OTHER = userId(8);
  const record = { played: 3, won: 1 };

  it('is found under its code by another user, and more than once', async () => {
    const code = await t.rpc<string>(HOST, 'offer_record', JSON.stringify(record));
    expect(code).toMatch(/^[2-9A-HJ-NP-Z]{8}$/);
    expect(await t.rpc(OTHER, 'take_record', code)).toEqual(record);
    expect(await t.rpc(OTHER, 'take_record', code)).toEqual(record); // The answer may get lost on the way
    expect(await t.rpc(OTHER, 'take_record', 'AAAAAAAA')).toBeNull();
  });

  it('is gone after 15 minutes, and when a new code replaces the old one', async () => {
    const first = await t.rpc<string>(HOST, 'offer_record', JSON.stringify(record));
    const second = await t.rpc<string>(HOST, 'offer_record', JSON.stringify(record));
    expect(await t.rpc(OTHER, 'take_record', first)).toBeNull();
    await t.asAdmin("UPDATE private.record_codes SET created_at = now() - interval '16 minutes'");
    expect(await t.rpc(OTHER, 'take_record', second)).toBeNull();
    await t.asAdmin('SELECT public.cleanup_daily_game_logs()');
    expect(await t.select('SELECT * FROM private.record_codes')).toEqual([]);
  });

  it('cannot be large, and codes cannot be guessed at will', async () => {
    await expect(t.rpc(HOST, 'offer_record', JSON.stringify({ a: 'x'.repeat(9000) }))).rejects.toThrow('cannot be copied');
    await expect(t.rpc(HOST, 'offer_record', '[]')).rejects.toThrow('cannot be copied');
    for (let n = 0; n < 10; n++) await t.rpc(OTHER, 'take_record', 'AAAAAAAA');
    await expect(t.rpc(OTHER, 'take_record', 'AAAAAAAA')).rejects.toThrow('too often');
  });
});

describe('report_error', () => {
  const report = (user = HOST, message = 'TypeError: x') => t.rpc(user, 'report_error', message, 'assets/index.js:1:2', '2.20.0', 'night', 'Safari on iOS');
  const reports = () => t.select<{ message: string; times: number }>('SELECT message, times FROM private.error_reports');
  beforeEach(() => t.asAdmin('DELETE FROM private.error_reports'));

  it('counts the same mistake in one row', async () => {
    await report();
    await report(GUEST);
    expect(await reports()).toEqual([{ message: 'TypeError: x', times: 2 }]);
  });

  it('keeps a user from filling the table', async () => {
    await report(HOST, 'x'.repeat(5000));
    expect((await reports())[0].message).toHaveLength(300);
    for (let i = 0; i < 9; i++) await report(HOST, `Error ${i}`);
    await expect(report(HOST, 'one more')).rejects.toThrow(/too often/);
  });

  it('stores no more than 1000 different mistakes, and still counts those', async () => {
    await report();
    await t.asAdmin(`INSERT INTO private.error_reports (message, place, version, phase, browser)
      SELECT 'Error ' || n, '', '', '', '' FROM generate_series(1, 999) n`);
    await report(HOST, 'another');
    await report();
    expect(await reports()).toHaveLength(1000);
    expect(await reports()).toContainEqual({ message: 'TypeError: x', times: 2 });
  });

  it('shows the reports to nobody, and forgets them after 30 days', async () => {
    await report();
    await expect(t.queryAs(HOST, 'SELECT * FROM private.error_reports')).rejects.toThrow(/permission denied/);
    await t.asAdmin(`UPDATE private.error_reports SET last_seen = now() - interval '31 days'`);
    await t.rpc(HOST, 'cleanup_daily_game_logs');
    expect(await reports()).toEqual([]);
  });
});

describe('forget_old_users', () => {
  const user = (n: number) => `00000000-0000-4000-9000-00000000000${n}`;

  it('deletes only anonymous users whom nobody has seen for 90 days', async () => {
    const { room } = await createRoom();
    await t.asAdmin(`
      INSERT INTO auth.users VALUES
        ('${user(1)}', true, now() - interval '91 days'),
        ('${user(2)}', true, now() - interval '89 days'),
        ('${user(3)}', true, now() - interval '1 year'),
        ('${user(4)}', false, now() - interval '1 year'),
        ('${HOST}', true, now() - interval '1 year');
      INSERT INTO auth.sessions VALUES
        ('${user(1)}', now() - interval '91 days', now() - interval '91 days', NULL),
        ('${user(3)}', now() - interval '1 year', now() - interval '1 year', now() - interval '2 days');
    `);
    await t.asAdmin('SELECT private.forget_old_users()');
    const left = await t.select<{ id: string }>('SELECT id FROM auth.users ORDER BY id');
    expect(left.map(row => row.id).sort()).toEqual([user(2), user(3), user(4), HOST].sort());
    await expect(t.queryAs(HOST, 'SELECT private.forget_old_users()')).rejects.toThrow(/permission denied/);
    await t.asAdmin('DELETE FROM auth.users');
    expect(room.id).toBeTruthy();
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

  it('gives nobody else a seat in a running game', async () => {
    const { room, player } = await createRoom();
    await t.asAdmin(`UPDATE rooms SET status = 'night'`);
    expect((await joinRoom(room.code, HOST, 'Renamed')).player).toMatchObject({ id: player.id, name: 'Host' });
    expect((await joinRoom(room.code, GUEST)).player).toBeNull();
    expect(await count('players')).toBe(1);
  });

  it('rejects an unknown code', async () => {
    expect(await joinRoom('ZZZZ', GUEST)).toEqual({ error: 'Room not found. Please verify the room code.' });
  });
});

describe('limits', () => {
  const big = 'x'.repeat(9000);

  it('refuses a deck, settings or a picture that no app would send', async () => {
    const junk = JSON.stringify([{ role: 'Villager', count: 1, junk: big }]);
    await expect(t.rpc(HOST, 'create_room', 'Host', '🐺', junk, settings)).rejects.toThrow('rooms_deck_size');
    await expect(t.rpc(HOST, 'create_room', 'Host', '🐺', deck, JSON.stringify({ junk: big }))).rejects.toThrow('rooms_settings_size');
    await expect(t.rpc(HOST, 'create_room', 'Host', big, deck, settings)).rejects.toThrow('players_avatar_size');

    const { room } = await createRoom();
    await expect(t.rpc(HOST, 'update_deck', room.id, junk)).rejects.toThrow('rooms_deck_size');
    await expect(t.rpc(HOST, 'update_settings', room.id, JSON.stringify({ junk: big }))).rejects.toThrow('rooms_settings_size');
    await expect(t.rpc(GUEST, 'join_room', room.code, 'Guest', big)).rejects.toThrow('players_avatar_size');
  });

  it('seats 40 people and lets 40 more watch', async () => {
    const { room } = await createRoom();
    for (let n = 2; n <= 40; n++) await joinRoom(room.code, userId(n));
    await expect(joinRoom(room.code, userId(41))).rejects.toThrow('This room is full.');
    expect((await joinRoom(room.code, GUEST)).player).toMatchObject({ session_id: GUEST });

    await t.asAdmin(`UPDATE rooms SET status = 'night'`);
    for (let n = 41; n <= 80; n++) await joinRoom(room.code, userId(n));
    await expect(joinRoom(room.code, userId(81))).rejects.toThrow('This room is full.');
    expect((await joinRoom(room.code, userId(80))).player).toBeNull();

    // Those who closed the page make room for others
    await t.asAdmin(`UPDATE private.spectators SET seen_at = seen_at - interval '1 minute'`);
    expect((await joinRoom(room.code, userId(81))).player).toBeNull();
  });

  it('stops someone who guesses room codes, even at the right one', async () => {
    const { room } = await createRoom();
    const mine = await createRoom(GUEST);
    for (let i = 0; i < 20; i++) expect(await joinRoom('ZZZZ', GUEST)).toHaveProperty('error');
    await expect(joinRoom('ZZZZ', GUEST)).rejects.toThrow('too often');
    await expect(joinRoom(room.code, GUEST)).rejects.toThrow('too often');
    // Their own room and other people are not affected
    expect(await joinRoom(mine.room.code, GUEST)).toHaveProperty('player');
    expect(await joinRoom(room.code, userId(3))).toHaveProperty('player');

    await t.asAdmin(`UPDATE private.rate_limits SET window_start = window_start - interval '10 minutes'`);
    expect((await joinRoom(room.code, GUEST)).player).toMatchObject({ session_id: GUEST });
  });
});

describe('a room password', () => {
  const join = (code: string, user: string, password: string | null = null) =>
    t.rpc<Membership | { error: string }>(user, 'join_room', code, 'Guest', '🦇', password);
  const WRONG = { error: 'The room password is wrong.' };

  it('is needed by new players only', async () => {
    const { room } = await createRoom();
    await join(room.code, GUEST);
    await t.rpc(HOST, 'set_room_password', room.id, ' moon ');

    await expect(join(room.code, userId(3))).rejects.toThrow('This room needs a password.');
    await expect(join(room.code, userId(3), '  ')).rejects.toThrow('This room needs a password.');
    expect(await join(room.code, userId(3), 'sun')).toEqual(WRONG);
    expect(await count('players')).toBe(2);
    expect(await join(room.code, userId(3), 'moon ')).toHaveProperty('player');
    // Someone who is in the room already comes back without it
    expect(await join(room.code, GUEST)).toHaveProperty('player');

    await t.rpc(HOST, 'set_room_password', room.id, '');
    expect(await join(room.code, userId(4))).toHaveProperty('player');
  });

  it('counts wrong attempts of a user, and then refuses even the right one', async () => {
    const { room } = await createRoom();
    await t.rpc(HOST, 'set_room_password', room.id, 'moon');
    for (let i = 0; i < 5; i++) expect(await join(room.code, GUEST, `guess ${i}`)).toEqual(WRONG);
    await expect(join(room.code, GUEST, 'moon')).rejects.toThrow('too often');
    expect(await join(room.code, userId(3), 'moon')).toHaveProperty('player');
    await t.asAdmin(`UPDATE private.rate_limits SET window_start = window_start - interval '10 minutes'`);
    expect(await join(room.code, GUEST, 'moon')).toHaveProperty('player');
  });

  it('is set by the host in the lobby, and never shown', async () => {
    const { room } = await createRoom();
    await join(room.code, GUEST);
    await expect(t.rpc(GUEST, 'set_room_password', room.id, 'x')).rejects.toThrow('Only the host can do this.');
    const view = async () => await t.rpc<{ room: Room }>(GUEST, 'get_player_view', room.id);
    expect((await view()).room.has_password).toBe(false);
    await t.rpc(HOST, 'set_room_password', room.id, 'moonlight');
    const seen = await view();
    expect(seen.room.has_password).toBe(true);
    expect(JSON.stringify(seen)).not.toMatch(/moonlight|hash/);
    expect(JSON.stringify(await t.select('SELECT * FROM private.room_passwords'))).not.toContain('moonlight');
    await expect(t.db.query('SELECT * FROM private.room_passwords')).rejects.toThrow(/permission denied/);

    await t.asAdmin(`UPDATE rooms SET status = 'night'`);
    await expect(t.rpc(HOST, 'set_room_password', room.id, 'x')).rejects.toThrow('This can only be changed in the lobby.');
  });
});

describe('a player the host removed', () => {
  type View = { players: Player[]; blocked_players: { id: string; name: string }[] };
  const view = (user: string, roomId: string) => t.rpc<View>(user, 'get_player_view', roomId);

  it('cannot come back until the host allows it', async () => {
    const { room } = await createRoom();
    const { player } = await joinRoom(room.code, GUEST);
    await joinRoom(room.code, userId(3));
    await t.rpc(HOST, 'kick_player', room.id, player.id);

    await expect(joinRoom(room.code, GUEST, 'New name')).rejects.toThrow('The host removed you from this room.');
    // Another room, and other players, are not affected
    await joinRoom((await createRoom(userId(4))).room.code, GUEST);
    await joinRoom(room.code, userId(5));

    const { blocked_players: blocked } = await view(HOST, room.id);
    expect(blocked).toEqual([{ id: expect.any(String), name: 'Guest' }]);
    expect((await view(userId(3), room.id)).blocked_players).toEqual([]);
    await expect(t.rpc(userId(3), 'unblock_player', room.id, blocked[0].id)).rejects.toThrow('Only the host can do this.');
    // The host of another room cannot lift it either
    const other = await createRoom(userId(6));
    await t.rpc(userId(6), 'unblock_player', other.room.id, blocked[0].id);
    await expect(joinRoom(room.code, GUEST)).rejects.toThrow('removed you');

    await t.rpc(HOST, 'unblock_player', room.id, blocked[0].id);
    expect((await view(HOST, room.id)).blocked_players).toEqual([]);
    expect(await joinRoom(room.code, GUEST)).toHaveProperty('player');
  });

  it('stays out even with the password, and the block list stays private', async () => {
    const { room } = await createRoom();
    const { player } = await joinRoom(room.code, GUEST);
    await t.rpc(HOST, 'set_room_password', room.id, 'moon');
    await t.rpc(HOST, 'kick_player', room.id, player.id);
    await expect(t.rpc(GUEST, 'join_room', room.code, 'Guest', '🦇', 'moon')).rejects.toThrow('removed you');
    await expect(t.db.query('SELECT * FROM private.room_blocks')).rejects.toThrow(/permission denied/);
    expect(JSON.stringify((await view(HOST, room.id)).blocked_players)).not.toContain(GUEST);
  });

  it('is not blocked for leaving, for being replaced during a game, or for being a bot', async () => {
    const { room } = await createRoom();
    await joinRoom(room.code, GUEST);
    await t.rpc(GUEST, 'leave_room', room.id);
    const { player } = await joinRoom(room.code, GUEST);
    await t.rpc(HOST, 'add_bots', room.id, 1);
    const bot = (await view(HOST, room.id)).players.find(p => p.is_bot)!;
    await t.rpc(HOST, 'kick_player', room.id, bot.id);
    await t.asAdmin(`UPDATE rooms SET status = 'day'`);
    await t.rpc(HOST, 'kick_player', room.id, player.id);
    expect((await view(HOST, room.id)).blocked_players).toEqual([]);
    await t.asAdmin(`UPDATE rooms SET status = 'lobby'`);
    expect(await joinRoom(room.code, GUEST)).toHaveProperty('player');
  });
});

describe('a spectator', () => {
  const WATCHER = userId(9);
  type View = {
    players: Player[]; spectating: boolean; spectators: { id: string; name: string }[];
    logs: { message: string }[]; votes: unknown[]; night_actions: unknown[]; blocked_players: { id: string }[];
    can_hunt: boolean; pack_target_id: string | null; night_progress: unknown;
  };
  const view = (user: string, roomId: string) => t.rpc<View>(user, 'get_player_view', roomId);
  const names = async (roomId: string) => (await view(HOST, roomId)).spectators.map(s => s.name);

  /** A running night with every role in play and one spectator. */
  async function watchedNight() {
    const { room } = await createRoom();
    for (const n of [2, 3, 4]) await joinRoom(room.code, userId(n), `P${n}`);
    await t.asAdmin(`UPDATE rooms SET status = 'night', round = 1;
      UPDATE players SET role = 'Werewolf', team = 'evil' WHERE session_id = '${userId(1)}';
      UPDATE players SET role = 'Witch', team = 'good' WHERE session_id = '${userId(2)}';
      UPDATE players SET role = 'Seer', team = 'good' WHERE session_id = '${userId(3)}';
      UPDATE players SET role = 'KnowingMinion', team = 'evil' WHERE session_id = '${userId(4)}'`);
    await joinRoom(room.code, WATCHER, 'Watcher');
    return room;
  }

  it('can watch from the lobby without a seat, as a TV does', async () => {
    const { room } = await createRoom();
    const watch = (user: string, password: string | null = null) =>
      t.rpc<Membership>(user, 'join_room', room.code, 'TV', '🦇', password, true);

    expect((await watch(WATCHER)).player).toBeNull();
    expect(await view(WATCHER, room.id)).toMatchObject({ spectating: true, players: [{ name: 'Host' }] });
    expect(await names(room.id)).toEqual(['TV']);

    // A player who asks for it keeps the seat
    expect((await watch(HOST)).player).toMatchObject({ name: 'Host' });
    expect((await view(HOST, room.id)).spectating).toBe(false);

    // It can still take a seat
    expect((await joinRoom(room.code, WATCHER, 'Mia')).player).toMatchObject({ name: 'Mia' });
    expect(await names(room.id)).toEqual([]);
  });

  it('needs the password and is kept out by a block when it watches from the lobby', async () => {
    const { room } = await createRoom();
    await t.rpc(HOST, 'set_room_password', room.id, 'moon');
    const watch = (password: string | null) => t.rpc(WATCHER, 'join_room', room.code, 'TV', '🦇', password, true);
    await expect(watch(null)).rejects.toThrow('This room needs a password.');
    await watch('moon');
    await t.rpc(HOST, 'kick_player', room.id, (await view(HOST, room.id)).spectators[0].id);
    await expect(watch('moon')).rejects.toThrow('The host removed you from this room.');
  });

  it('learns nothing the village does not know', async () => {
    const room = await watchedNight();
    const target = (await view(HOST, room.id)).players.find(p => p.name === 'P3')!.id;
    await t.rpc(HOST, 'submit_night_action', room.id, 'werewolf_kill', target);
    await t.rpc(HOST, 'send_chat_message', room.id, 'pack secret', 'Werewolf');
    await t.asAdmin(`INSERT INTO game_logs (room_id, round, message, type, target_role) SELECT id, 1, 'ghost secret', 'chat', 'Ghost' FROM rooms`);

    const seen = await view(WATCHER, room.id);
    expect(seen).toMatchObject({
      spectating: true, night_actions: [], can_hunt: false, pack_target_id: null, night_progress: null, blocked_players: []
    });
    expect(seen.players).toHaveLength(4);
    for (const player of seen.players) {
      expect(player).toMatchObject({ role: null, team: null, witch_used_save: null, witch_used_kill: null });
    }
    expect(JSON.stringify(seen)).not.toContain('secret');

    // Public once the village sees it
    await t.asAdmin(`UPDATE players SET is_alive = false, is_revealed = true WHERE id = '${target}'`);
    const roles = (await view(WATCHER, room.id)).players.map(p => [p.name, p.role]).sort();
    expect(roles).toEqual([['Host', null], ['P2', null], ['P3', 'Seer'], ['P4', null]]);
  });

  it('sees who voted for whom only when the village does', async () => {
    const room = await watchedNight();
    await t.asAdmin(`UPDATE rooms SET status = 'voting'`);
    await t.rpc(HOST, 'submit_vote', room.id, null, false);
    expect((await view(WATCHER, room.id)).votes).toHaveLength(1);
    await t.asAdmin(`UPDATE rooms SET settings = settings || '{"anonymousVoting": true}'`);
    expect((await view(WATCHER, room.id)).votes).toEqual([]);
  });

  it('cannot act in the game', async () => {
    const room = await watchedNight();
    for (const [name, ...args] of [
      ['submit_night_action', 'werewolf_kill', null], ['submit_vote', null, false], ['send_chat_message', 'hi', null],
      ['claim_host'], ['expire_phase'], ['kick_player', (await view(HOST, room.id)).players.find(p => !p.is_host)!.id], ['start_game']
    ] as [string, ...unknown[]][]) {
      await expect(t.rpc(WATCHER, name, room.id, ...args), name).rejects.toThrow('You are not in this room.');
    }
    // The tables stay closed too
    expect(await t.queryAs(WATCHER, 'SELECT id FROM rooms')).toEqual([]);
    await expect(t.db.query('SELECT * FROM private.spectators')).rejects.toThrow(/permission denied/);
  });

  it('takes a seat in the next lobby, without entering the password again', async () => {
    const room = await watchedNight();
    await t.asAdmin(`UPDATE rooms SET status = 'ended'`);
    expect((await joinRoom(room.code, WATCHER, 'Watcher')).player).toBeNull();
    expect(await names(room.id)).toEqual(['Watcher']);
    await t.rpc(HOST, 'reset_to_lobby', room.id);
    await t.rpc(HOST, 'set_room_password', room.id, 'moon');
    expect((await joinRoom(room.code, WATCHER, 'Watcher')).player).toMatchObject({ name: 'Watcher', is_host: false });
    expect(await names(room.id)).toEqual([]);
    expect((await view(WATCHER, room.id)).spectating).toBe(false);
  });

  it('needs the password to come in', async () => {
    const { room } = await createRoom();
    await t.rpc(HOST, 'set_room_password', room.id, 'moon');
    await t.asAdmin(`UPDATE rooms SET status = 'day'`);
    await expect(joinRoom(room.code, WATCHER)).rejects.toThrow('This room needs a password.');
    await expect(view(WATCHER, room.id)).rejects.toThrow('You are not in this room.');
    await t.rpc(WATCHER, 'join_room', room.code, 'Watcher', '🦇', 'moon');
    expect((await view(WATCHER, room.id)).spectating).toBe(true);
  });

  it('is listed while present, and can leave or be removed', async () => {
    const room = await watchedNight();
    await t.asAdmin(`UPDATE private.spectators SET seen_at = seen_at - interval '25 seconds'`);
    expect(await names(room.id)).toEqual([]);
    await t.rpc(WATCHER, 'heartbeat', room.id);
    expect(await names(room.id)).toEqual(['Watcher']);

    // The room row has to change, because that is what tells the players' phones
    await t.asAdmin(`UPDATE rooms SET updated_at = 'epoch'`);
    await t.rpc(WATCHER, 'leave_room', room.id);
    expect(await t.select(`SELECT 1 FROM rooms WHERE updated_at > 'epoch'`)).toHaveLength(1);
    await expect(view(WATCHER, room.id)).rejects.toThrow('You are not in this room.');
    expect(await count('players')).toBe(4);

    await joinRoom(room.code, WATCHER, 'Watcher');
    await t.rpc(HOST, 'kick_player', room.id, (await view(HOST, room.id)).spectators[0].id);
    await expect(joinRoom(room.code, WATCHER)).rejects.toThrow('The host removed you from this room.');
    expect((await view(HOST, room.id)).blocked_players).toHaveLength(1);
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

  it('cannot call the password check or private helpers on its own', async () => {
    await expect(t.db.query(`SELECT verify_admin_password('guess')`)).rejects.toThrow(/permission denied/);
    await expect(t.db.query(`SELECT private.sanitize_room_settings('{}'::jsonb)`)).rejects.toThrow(/permission denied/);
    // Every function in private.* must remain uncallable by anon and authenticated
    const leaked = await t.select<{ fn: string; role: string }>(`
      SELECT p.oid::regprocedure::text AS fn, r.role
      FROM pg_proc p
      CROSS JOIN (VALUES ('anon'), ('authenticated')) AS r(role)
      WHERE p.pronamespace = 'private'::regnamespace
        AND has_schema_privilege(r.role, 'private', 'USAGE')
    `);
    expect(leaked).toEqual([]);
  });
});

describe('a TV that a host pairs with a phone', () => {
  const TV = userId(3);

  it('shows the room without a seat, and without its password', async () => {
    const { room } = await createRoom();
    await t.rpc(HOST, 'set_room_password', room.id, 'secret');
    const code = await t.rpc<string>(TV, 'offer_tv');
    expect(code).toMatch(/^[2-9A-HJ-NP-Z]{6}$/);
    expect(await t.rpc(TV, 'get_tv_room')).toBeNull();

    expect(await t.rpc(HOST, 'pair_tv', room.id, code)).toBe(true);
    expect(await t.rpc(TV, 'get_tv_room')).toBe(room.code);
    const joined = await t.rpc<{ player: Player | null }>(TV, 'join_room', room.code, 'TV', '', null, true);
    expect(joined.player).toBeNull();
    expect(await t.rpc(TV, 'get_player_view', room.id)).toMatchObject({ spectating: true, spectators: [{ name: 'TV' }] });
    expect(await count('players')).toBe(1);
  });

  it('is for the host only, and never on a player\'s own screen', async () => {
    const { room } = await createRoom();
    await joinRoom(room.code, GUEST);
    const code = await t.rpc<string>(TV, 'offer_tv');
    await expect(t.rpc(GUEST, 'pair_tv', room.id, code)).rejects.toThrow('Only the host');
    await expect(t.rpc(TV, 'pair_tv', room.id, code)).rejects.toThrow('not in this room');
    expect(await t.rpc(HOST, 'pair_tv', room.id, await t.rpc<string>(GUEST, 'offer_tv'))).toBe(false);
    expect(await t.rpc(TV, 'get_tv_room')).toBeNull();
  });

  it('can come back after the host removed it', async () => {
    const { room } = await createRoom();
    await t.rpc(HOST, 'pair_tv', room.id, await t.rpc<string>(TV, 'offer_tv'));
    const { spectators } = await t.rpc<{ spectators: { id: string }[] }>(HOST, 'get_player_view', room.id);
    await t.rpc(HOST, 'kick_player', room.id, spectators[0].id);
    await expect(t.rpc(TV, 'join_room', room.code, 'TV', '', null, true)).rejects.toThrow('removed you');

    expect(await t.rpc(HOST, 'pair_tv', room.id, await t.rpc<string>(TV, 'offer_tv'))).toBe(true);
    await t.rpc(TV, 'join_room', room.code, 'TV', '', null, true);
  });

  it('waits for 15 minutes, and only a few codes can be tried', async () => {
    const { room } = await createRoom();
    const first = await t.rpc<string>(TV, 'offer_tv');
    const second = await t.rpc<string>(TV, 'offer_tv');
    expect(await t.rpc(HOST, 'pair_tv', room.id, first)).toBe(false);
    await t.asAdmin("UPDATE private.tv_codes SET created_at = now() - interval '16 minutes'");
    expect(await t.rpc(HOST, 'pair_tv', room.id, second)).toBe(false);
    await t.asAdmin('SELECT public.cleanup_daily_game_logs()');
    expect(await t.select('SELECT * FROM private.tv_codes')).toEqual([]);

    for (let n = 0; n < 8; n++) await t.rpc(HOST, 'pair_tv', room.id, 'AAAAAA');
    await expect(t.rpc(HOST, 'pair_tv', room.id, 'AAAAAA')).rejects.toThrow('too often');
  });

  it('strips internal phase-state keys from p_settings in create_room', async () => {
    const { room } = await t.rpc<Membership>(
      HOST, 'create_room', 'Host', '🐺', '[]',
      JSON.stringify({
        pendingHunter: { hunterId: 'x' },
        dayEvent: 'x',
        nightEvent: 'x',
        runoff: ['x'],
        condemned: 'x',
        court: { stage: 'verdict' },
        speakers: ['x'],
        allowAi: true
      })
    );
    expect(room.settings).toEqual({ allowAi: true });
  });
});
