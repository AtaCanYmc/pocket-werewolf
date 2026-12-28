// @vitest-environment node
import { createServer } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { createLocalSupabase } from '../../scripts/localSupabase';
import { WerewolfClient, PlayerError, type PlayerOptions, type Snapshot } from '../../packages/sdk/src/index';

// Two origins using the same schema. Distinct paths also exercise the local proxy prefix.
const local = createLocalSupabase();
const clients: WerewolfClient[] = [];
let first: string;
let second: string;
let fault = '';
let attempts = 0;
const sockets = [0, 1].map(() => createServer(async (req, res) => {
  const table = await local;
  if (req.url?.endsWith('/' + fault) && fault) {
    attempts++;
    if (fault === 'schema_version') {
      res.writeHead(200, { 'content-type': 'application/json' }).end('1');
      return;
    }
    if (fault === 'set_ready') {
      res.destroy();
      return;
    }
    res.writeHead(503).end();
    return;
  }
  await table.handle(req, res);
}));

beforeAll(async () => {
  await local;
  const urls = await Promise.all(sockets.map(async server => {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    return 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  }));
  [first, second] = urls;
}, 30_000);

afterEach(async () => {
  fault = '';
  attempts = 0;
  await Promise.all(clients.splice(0).map(client => client.close()));
  vi.useRealTimers();
});

afterAll(async () => {
  sockets.forEach(server => server.close());
  await (await local).close();
});

function player(name: string, server = first, options: Partial<PlayerOptions> = {}) {
  const client = new WerewolfClient({ server, publicKey: 'local', name, ...options });
  clients.push(client);
  return client;
}

const table = { people: 2, bots: 2 };
const choose = (name: 'ready' | 'unready' | 'next', view: Snapshot) => ({ name, revision: view.revision });

it('keeps concurrent identities, endpoints, roles and choices independent', async () => {
  const [ada, ben, cem, deniz] = [player('Ada'), player('Ben'), player('Cem', second), player('Deniz', second)];
  const [one, two] = await Promise.all([ada.create(table), cem.create(table)]);
  const [guest, other] = await Promise.all([ben.join(one.code), deniz.join(two.code)]);
  const seats = [one, guest, two, other];
  expect(new Set(seats.map(page => page.me.id)).size).toBe(4);
  expect(seats.map(page => page.me.host)).toEqual([true, false, true, false]);
  const updates: Snapshot[] = [];
  const off = ada.subscribe(page => { updates.push(page); page.players.length = 0; });
  const a = await ada.look();
  expect(a.players.some(p => p.id === guest.me.id && p.ai)).toBe(true);
  expect(a.players.some(p => p.id === other.me.id)).toBe(false);
  expect(a.players).toHaveLength(4);
  const waiting = ben.wait({ after: guest.revision, timeoutMs: 3000 });
  const results = await Promise.all([ben.move(choose('ready', guest)), deniz.move(choose('ready', other))]);
  expect(results.map(r => r.outcome)).toEqual(['accepted', 'accepted']);
  expect((await waiting).kind).toBe('changed');
  const [host, another] = await Promise.all([ada.look(), cem.look()]);
  expect(host.players.find(p => p.id === guest.me.id)?.ready).toBe(true);
  expect(another.players.find(p => p.id === other.me.id)?.ready).toBe(true);
  off();
  expect(updates.length).toBeGreaterThan(0);
  expect(await ada.move(choose('next', host))).toMatchObject({ outcome: 'accepted' });
  const [mine, theirs] = await Promise.all([ada.look(), ben.look()]);
  expect(mine.me.role).toBeTruthy();
  expect(theirs.me.role).toBeTruthy();
  expect(mine.players.find(p => p.id === theirs.me.id)?.role).toBeNull();
  expect(theirs.players.find(p => p.id === mine.me.id)?.role).toBeNull();
  for (const page of [mine, theirs]) {
    expect(JSON.stringify(page)).not.toMatch(/session_id|access_token|refresh_token|password|host_session_id/);
    expect(page.moves.every(move => !('run' in move))).toBe(true);
  }
  await Promise.all([ada.close(), ben.close(), cem.close()]);
  expect((await deniz.look()).me.id).toBe(other.me.id);
}, 30_000);

it('rejects conflicting joins and stale actions, cancels waits and ends old generations', async () => {
  const host = player('Host');
  const guest = player('Guest');
  const opened = host.create(table);
  await expect(host.create(table)).rejects.toMatchObject({ code: 'BUSY' });
  const room = await opened;
  const page = await guest.join(room.code);
  const abort = new AbortController();
  const pending = guest.wait({ after: page.revision, signal: abort.signal });
  abort.abort();
  await expect(pending).rejects.toMatchObject({ code: 'ABORTED' });
  expect(await guest.wait({ after: page.revision, timeoutMs: 5 })).toEqual({ kind: 'idle' });
  const move = choose('ready', page);
  const results = await Promise.all([guest.move(move), guest.move(move)]);
  expect(results[0].outcome).toBe('accepted');
  expect(results[1]).toMatchObject({ outcome: 'rejected', error: { code: 'STALE_VIEW' } });
  const waiting = guest.wait({ after: (await guest.look()).revision });
  const gone = expect(waiting).rejects.toBeInstanceOf(PlayerError);
  await guest.leave();
  await gone;
  const again = await guest.join(room.code);
  expect(again.me.id).not.toEqual(page.me.id);
  expect(await guest.move(move)).toMatchObject({ error: { code: 'STALE_VIEW' } });
  await Promise.all([guest.close(), guest.close()]);
  expect(guest.status).toBe('closed');
  await expect(guest.look()).rejects.toMatchObject({ code: 'CLOSED' });
  expect((await host.look()).players.some(p => p.id === again.me.id)).toBe(false);
});

it('fails an old schema before authentication, then permits another attempt', async () => {
  const client = player('Ada');
  fault = 'schema_version';
  await expect(client.create(table)).rejects.toMatchObject({ code: 'SCHEMA' });
  expect(client.status).toBe('idle');
  fault = '';
  expect((await client.create(table)).me.host).toBe(true);
});

it('never resubmits an unacknowledged action and reconnects by reading', async () => {
  const host = player('Host');
  const guest = player('Guest');
  const page = await guest.join((await host.create(table)).code);
  fault = 'set_ready';
  const result = await guest.move(choose('ready', page));
  expect(result).toMatchObject({ outcome: 'unknown' });
  expect(attempts).toBe(1);
  fault = '';
  expect((await guest.look()).me.id).toBe(page.me.id);
  expect(guest.status).toBe('joined');
});

it('rejects an already cancelled join and an untrusted endpoint before taking a seat', async () => {
  const abort = new AbortController();
  abort.abort();
  await expect(player('Ada').join('WOLF', { signal: abort.signal })).rejects.toMatchObject({ code: 'ABORTED' });
  await expect(player('Ada', 'http://example.org').join('WOLF')).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  await expect(player('Ada', first, { publicKey: 'sb_secret_nope' }).join('WOLF')).rejects.toMatchObject({ code: 'AUTH' });
  const serviceJwt = 'e30.' + Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url') + '.sig';
  await expect(player('Ada', first, { publicKey: serviceJwt }).join('WOLF')).rejects.toMatchObject({ code: 'AUTH' });
});

it('distinguishes AI-disabled rooms, transient sign-in outages, offline close and phase races', async () => {
  const { createClient } = await import('@supabase/supabase-js');
  const human = createClient(first, 'local', { auth: { persistSession: false } });
  await human.auth.signInAnonymously();
  const { data: created, error } = await human.rpc('create_room', {
    p_name: 'Human', p_avatar: '🐺',
    p_deck: [{ role: 'Werewolf', count: 1 }, { role: 'Villager', count: 3 }],
    p_settings: { allowAi: false }
  });
  expect(error).toBeNull();
  await expect(player('Ada').join(created.room.code)).rejects.toMatchObject({ code: 'AI_DISABLED' });

  fault = 'signup';
  await expect(player('Ada').create(table)).rejects.toMatchObject({ code: 'DISCONNECTED', retryable: true });
  fault = '';

  const host = player('Host');
  const guest = player('Guest');
  const room = await host.create(table);
  const page = await guest.join(room.code);
  expect(await guest.move(choose('ready', page))).toMatchObject({ outcome: 'accepted' });

  fault = 'get_player_view';
  await expect(guest.look()).rejects.toMatchObject({ code: 'DISCONNECTED', retryable: true });
  expect(guest.status).toBe('reconnecting');
  fault = '';
  const latest = await guest.look();
  expect(guest.status).toBe('joined');

  expect(await host.move(choose('next', await host.look()))).toMatchObject({ outcome: 'accepted' });
  expect(await guest.move(choose('unready', latest))).toMatchObject({ outcome: 'rejected', error: { code: 'STALE_VIEW' } });

  fault = 'leave_room';
  await expect(guest.close()).rejects.toMatchObject({ code: 'DISCONNECTED' });
  expect(guest.status).toBe('closed');
  await expect(guest.look()).rejects.toMatchObject({ code: 'CLOSED' });
});
