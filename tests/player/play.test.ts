// @vitest-environment node
import '../../scripts/player/localStorage.mjs';
import { createServer, Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { createLocalSupabase } from '../../scripts/localSupabase';
import { sitDown } from '../../scripts/player/play';
import type { PlayerView, Room } from '@/types/game';

// The program against the server of `npm run dev:local`, with a person as the host
let local: Awaited<ReturnType<typeof createLocalSupabase>>;
let server: Server;
let host: SupabaseClient;

beforeAll(async () => {
  local = await createLocalSupabase();
  server = createServer(local.handle).listen(0);
  const url = `http://localhost:${(server.address() as AddressInfo).port}`;
  localStorage.setItem('PW_SUPABASE_URL', url);
  localStorage.setItem('PW_SUPABASE_KEY', 'local');
  host = createClient(url, 'local', { auth: { persistSession: false } });
  await host.auth.signInAnonymously();
}, 30_000);
afterAll(async () => {
  server.close();
  await local.close();
});

async function rpc<T>(name: string, params: object): Promise<T> {
  const { data, error } = await host.rpc(name, params);
  if (error) throw new Error(error.message);
  return data as T;
}
const createRoom = async () => (await rpc<{ room: Room }>('create_room', {
  p_name: 'Ada', p_avatar: '🐺', p_deck: ['Werewolf', 'Seer', 'Villager', 'Villager'].map(role => ({ role, count: 1 })), p_settings: { allowAi: true }
})).room;

it('joins, hears what others write, plays and leaves its seat to a bot', async () => {
  const room = await createRoom();
  const heard: string[] = [];
  const seat = await sitDown({ code: room.code, name: 'Claude', tell: text => heard.push(text) });
  const view = () => rpc<PlayerView>('get_player_view', { p_room_id: room.id });
  const seated = async () => (await view()).players.find(p => p.name.startsWith('Claude'))!;

  expect((await seated()).name).toBe('Claude');
  expect((await seated()).is_ai).toBe(true);
  expect(heard[0]).toContain('You are 2 Claude');
  await seat.type('ready');
  expect((await seated()).is_ready).toBe(true);

  await rpc('add_bots', { p_room_id: room.id, p_count: 2 });
  await rpc('start_game', { p_room_id: room.id });
  // It notices by itself
  await vi.waitFor(() => expect(heard.at(-1)).toContain('the roles have been dealt'), 8000);
  await seat.type('vote 1');
  expect(heard.at(-1)).toMatch(/^Not done: You cannot do "vote" now/);
  await rpc('send_chat_message', { p_room_id: room.id, p_message: 'Good evening' });
  await vi.waitFor(() => expect(heard.at(-1)).toBe('Ada says: "Good evening"'), 8000);

  await seat.type('leave');
  await seat.finished;
  expect((await seated()).is_bot).toBe(true);
}, 30_000);

it('does not stay to watch a game that has started', async () => {
  const room = await createRoom();
  await rpc('add_bots', { p_room_id: room.id, p_count: 3 });
  await rpc('start_game', { p_room_id: room.id });
  await expect(sitDown({ code: room.code, name: 'Claude', tell: () => {} })).rejects.toThrow('already started');
  expect((await rpc<PlayerView>('get_player_view', { p_room_id: room.id })).spectators).toEqual([]);
});

it('goes when the host removes it', async () => {
  const room = await createRoom();
  const heard: string[] = [];
  const seat = await sitDown({ code: room.code, name: 'Claude', tell: text => heard.push(text) });
  const { players } = await rpc<PlayerView>('get_player_view', { p_room_id: room.id });
  await rpc('kick_player', { p_room_id: room.id, p_player_id: players[1].id });
  await seat.finished;
  expect(heard.at(-1)).toBe('You are no longer in this room.');
}, 15_000);
