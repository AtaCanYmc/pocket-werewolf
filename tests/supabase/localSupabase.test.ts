// @vitest-environment node
import { createServer, Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createLocalSupabase } from '../../scripts/localSupabase';
import type { PlayerView, Room } from '@/types/game';

// `npm run dev:local` with the client that the app uses
let local: Awaited<ReturnType<typeof createLocalSupabase>>;
let server: Server;
let url: string;
const clients: SupabaseClient[] = [];

async function signIn() {
  const client = createClient(url, 'local', { auth: { persistSession: false } });
  clients.push(client);
  const { data, error } = await client.auth.signInAnonymously();
  expect(error).toBeNull();
  return { client, id: data.user!.id, session: data.session! };
}
const createRoom = async (client: SupabaseClient, name = 'Ada') => {
  const { data, error } = await client.rpc('create_room', { p_name: name, p_avatar: '🐺', p_deck: [], p_settings: {} });
  expect(error).toBeNull();
  return (data as { room: Room }).room;
};

beforeAll(async () => {
  local = await createLocalSupabase();
  server = createServer(local.handle).on('upgrade', local.upgrade).listen(0);
  url = `http://localhost:${(server.address() as AddressInfo).port}`;
}, 30_000);
afterAll(async () => {
  await Promise.all(clients.map(client => client.realtime.disconnect()));
  server.close();
  await local.close();
});

describe('the local server', () => {
  it('signs in, creates a room and shows each player their own view', async () => {
    const [ada, bora] = [await signIn(), await signIn()];
    const room = await createRoom(ada.client);
    await bora.client.rpc('join_room', { p_code: room.code, p_name: 'Bora', p_avatar: '🌙' });
    const { data } = await bora.client.rpc('get_player_view', { p_room_id: room.id });
    expect((data as PlayerView).players.map(p => p.name)).toEqual(['Ada', 'Bora']);
    expect((data as PlayerView).players.map(p => p.session_id)).toContain(bora.id);
  });

  it('answers errors like Supabase', async () => {
    const [ada, stranger] = [await signIn(), await signIn()];
    const room = await createRoom(ada.client);
    const outside = await stranger.client.rpc('get_player_view', { p_room_id: room.id });
    expect(outside).toMatchObject({ status: 400, error: { code: 'P0001', message: 'You are not in this room.' } });
    expect((await ada.client.rpc('verify_admin_password', { input_password: 'x' })).error?.code).toBe('42501');
    expect((await ada.client.rpc('no_such_function')).error?.code).toBe('PGRST202');

    const signedOut = createClient(url, 'local', { auth: { persistSession: false } });
    expect((await signedOut.rpc('get_player_view', { p_room_id: room.id })).status).toBe(401);
  });

  it('takes over a changed schema and keeps the rooms', async () => {
    const { client } = await signIn();
    const room = await createRoom(client);
    await local.applySchema();
    expect((await client.rpc('get_player_view', { p_room_id: room.id })).error).toBeNull();
  });

  it('renews a session for the same user', async () => {
    const { client, id, session } = await signIn();
    const { data } = await client.auth.refreshSession({ refresh_token: session.refresh_token });
    expect(data.user?.id).toBe(id);
  });

  it('tells the players of a room about a change, and nobody else', async () => {
    const [ada, stranger] = [await signIn(), await signIn()];
    const room = await createRoom(ada.client);
    const heard = vi.fn();
    const listen = (client: SupabaseClient) => new Promise<string>(resolve => {
      void client.realtime.setAuth().then(() => client.channel(`room_realtime:${room.id}`, { config: { private: true } })
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${room.id}` }, heard)
        .subscribe(status => resolve(status)));
    });
    expect(await listen(stranger.client)).toBe('CHANNEL_ERROR');
    expect(await listen(ada.client)).toBe('SUBSCRIBED');
    await ada.client.rpc('update_settings', { p_room_id: room.id, p_changes: { runoffVote: true } });
    await vi.waitFor(() => expect(heard).toHaveBeenCalledTimes(1));
  });
});
