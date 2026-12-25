import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Room } from '@/types/game';
import { newPlayer, StackPlayer, until, wait } from './player';

// What PGlite cannot show: real sign-in, the REST API, Realtime, and calls that
// run at the same time on separate database connections.

const DECK = [{ role: 'Werewolf', count: 1 }, { role: 'Villager', count: 4 }];
let host: StackPlayer;
let guests: StackPlayer[];
let outsider: StackPlayer;

const everyone = () => [host, ...guests];
const outcomes = (results: PromiseSettledResult<unknown>[]) => ({
  ok: results.filter((r) => r.status === 'fulfilled').length,
  failed: results.filter((r) => r.status === 'rejected').length
});

async function createRoom(owner = host): Promise<Room> {
  const { room } = await owner.rpc<{ room: Room }>('create_room', {
    p_name: owner.name, p_avatar: '🐺', p_deck: DECK, p_settings: {}
  });
  return room;
}
const join = (player: StackPlayer, code: string) =>
  player.rpc('join_room', { p_code: code, p_name: player.name, p_avatar: '🦇' });

/** A room with all five players, in the first night. */
async function startNight(): Promise<Room> {
  const room = await createRoom();
  for (const guest of guests) await join(guest, room.code);
  await host.rpc('start_game', { p_room_id: room.id });
  await host.rpc('advance_phase', { p_room_id: room.id, p_from: 'role_reveal' });
  return room;
}

/** Changes the room until a listener hears it. Changes start to flow a moment after joining. */
async function pokeUntilHeard(roomId: string, heard: { updates: unknown[] }) {
  for (let i = 0; i < 20 && heard.updates.length === 0; i++) {
    await guests[0].rpc('set_ready', { p_room_id: roomId, p_ready: i % 2 === 0 });
    await wait(500);
  }
}

beforeAll(async () => {
  [host, outsider, ...guests] = await Promise.all(
    ['host', 'outsider', 'g1', 'g2', 'g3', 'g4'].map((name) => newPlayer(name)));
});
afterEach(() => Promise.all([outsider, ...everyone()].map((p) => p.close())));

describe('access through the API', () => {
  it('keeps secret tables closed and shows each player only their own row', async () => {
    const room = await startNight();
    for (const table of ['votes', 'night_actions', 'game_logs']) {
      const { error } = await guests[0].client.from(table).select('*');
      expect(error?.message, table).toMatch(/permission denied/);
    }
    const { data: rows } = await guests[0].client.from('players').select('session_id').eq('room_id', room.id);
    expect(rows).toEqual([{ session_id: guests[0].id }]);

    const { data: hidden } = await outsider.client.from('rooms').select('id').eq('id', room.id);
    expect(hidden).toEqual([]);
    await expect(outsider.view(room.id)).rejects.toThrow('You are not in this room.');

    const { error } = await host.client.from('players').update({ role: 'Seer' }).eq('room_id', room.id);
    expect(error?.message).toMatch(/permission denied/);
  });

  it('tells a villager only their own role', async () => {
    const room = await startNight();
    const views = await Promise.all(everyone().map((p) => p.view(room.id)));
    const villager = views.findIndex((v, i) =>
      v.players.find((p) => p.session_id === everyone()[i].id)!.role === 'Villager');
    const known = views[villager].players.filter((p) => p.role !== null);
    expect(known.map((p) => p.session_id)).toEqual([everyone()[villager].id]);
  });
});

describe('Realtime', () => {
  it('lets members into the private channel, and tells them about changes and presence', async () => {
    const room = await createRoom();
    await join(guests[0], room.code);
    const [a, b] = await Promise.all([host.listen(room.id), guests[0].listen(room.id)]);
    expect([a.heard.status, b.heard.status]).toEqual(['SUBSCRIBED', 'SUBSCRIBED']);
    await until(() => a.heard.online.length === 2 && b.heard.online.length === 2);

    await pokeUntilHeard(room.id, a.heard);
    expect(a.heard.updates[0]).toMatchObject({ id: room.id });
  });

  it('keeps outsiders out, and tells them nothing on a public channel either', async () => {
    const room = await createRoom();
    await join(guests[0], room.code);
    const refused = await outsider.listen(room.id);
    expect(refused.heard.status).toBe('CHANNEL_ERROR');
    await outsider.close();

    const [member, spy] = await Promise.all([host.listen(room.id), outsider.listen(room.id, false)]);
    await pokeUntilHeard(room.id, member.heard);
    expect(member.heard.updates.length).toBeGreaterThan(0);
    await wait(1000);
    expect(spy.heard).toMatchObject({ updates: [], online: expect.not.arrayContaining(['host']) });
  });

  it('lets a TV watch from the lobby without a seat', async () => {
    // Not the host, who opens almost as many rooms here as the rate limit allows
    const room = await createRoom(guests[0]);
    await outsider.rpc('join_room', { p_code: room.code, p_name: 'TV', p_avatar: '🦇', p_watch: true });
    expect(await outsider.view(room.id)).toMatchObject({ spectating: true, players: [{ name: 'g1' }] });
  });

  it('keeps spectators out of the channel, but tells the players when they come and go', async () => {
    const room = await startNight();
    const { heard } = await host.listen(room.id);
    await pokeUntilHeard(room.id, heard);

    await join(outsider, room.code);
    expect(await outsider.view(room.id)).toMatchObject({ spectating: true, spectators: [{ name: 'outsider' }] });
    expect((await outsider.listen(room.id)).heard.status).toBe('CHANNEL_ERROR');

    await wait(500);
    const before = heard.updates.length;
    await outsider.rpc('leave_room', { p_room_id: room.id });
    await until(() => heard.updates.length > before);
    expect((await host.view(room.id)).spectators).toEqual([]);
  });

  it('does not pass on messages that a member broadcasts', async () => {
    const room = await createRoom();
    await join(guests[0], room.code);
    const [a, b] = await Promise.all([host.listen(room.id), guests[0].listen(room.id)]);
    await until(() => a.heard.online.length === 2);
    await b.channel.send({ type: 'broadcast', event: 'fake', payload: {} });
    await wait(1500);
    expect(a.heard.broadcasts).toBe(0);
  });
});

describe('calls at the same time', () => {
  it('adds each player once, however often they join', async () => {
    const room = await createRoom();
    await Promise.all(guests.flatMap((g) => [join(g, room.code), join(g, room.code), join(g, room.code)]));
    expect((await host.view(room.id)).players).toHaveLength(5);
  });

  it('starts the night once when the host taps many times', async () => {
    const room = await createRoom();
    await Promise.all(guests.map((g) => join(g, room.code)));
    const starts = await Promise.allSettled(Array.from({ length: 5 }, () => host.rpc('start_game', { p_room_id: room.id })));
    expect(outcomes(starts)).toEqual({ ok: 1, failed: 4 });

    await Promise.all(Array.from({ length: 5 }, () =>
      host.rpc('advance_phase', { p_room_id: room.id, p_from: 'role_reveal' })));
    const { room: after, logs } = await host.view(room.id);
    expect(after).toMatchObject({ status: 'night', round: 1 });
    expect(logs.filter((l) => l.event?.key === 'nightFalls')).toHaveLength(1);
  });

  it('counts every vote and applies the result once', async () => {
    const room = await startNight();
    const views = await Promise.all(everyone().map((p) => p.view(room.id)));
    const wolf = everyone()[views.findIndex((v) => v.can_hunt)];
    await wolf.rpc('submit_night_action', { p_room_id: room.id, p_action_type: 'werewolf_kill', p_target_id: null });
    await host.rpc('resolve_night', { p_room_id: room.id });
    await host.rpc('advance_phase', { p_room_id: room.id, p_from: 'dawn' });
    await host.rpc('advance_phase', { p_room_id: room.id, p_from: 'day' });

    const target = views[0].players.find((p) => p.session_id === wolf.id)!.id;
    await Promise.all(everyone().map((p) => p.rpc('submit_vote', { p_room_id: room.id, p_target_id: target })));
    expect((await host.view(room.id)).votes_cast).toBe(5);

    await Promise.all(Array.from({ length: 4 }, () => host.rpc('resolve_voting', { p_room_id: room.id })));
    const { room: after, logs } = await host.view(room.id);
    expect(after).toMatchObject({ status: 'ended', winner: 'good' });
    expect(logs.filter((l) => l.event?.key === 'executed')).toHaveLength(1);
  });

  it('makes exactly one player the new host once the old one is silent', async () => {
    const room = await createRoom();
    await Promise.all(guests.map((g) => join(g, room.code)));
    const claim = () => Promise.all(guests.map((g) => g.rpc<boolean>('claim_host', { p_room_id: room.id })));
    expect(await claim()).toEqual([false, false, false, false]);

    await wait(26_000);
    expect((await claim()).filter(Boolean)).toHaveLength(1);
    expect((await guests[0].view(room.id)).players.filter((p) => p.is_host)).toHaveLength(1);
  }, 60_000);

  it('holds the limit on new rooms', async () => {
    const results = await Promise.allSettled(Array.from({ length: 14 }, () => createRoom(outsider)));
    expect(outcomes(results)).toEqual({ ok: 10, failed: 4 });
  });
});
