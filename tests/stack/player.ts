import { execFileSync } from 'node:child_process';
import { createClient, RealtimeChannel } from '@supabase/supabase-js';
import { PlayerView, Room } from '@/types/game';

/** The local stack's address and public key, from the Supabase CLI. */
function readStack(): { url: string; key: string } {
  const [command, ...args] = (process.env.SUPABASE ?? 'supabase').split(' ');
  const output = execFileSync(command, [...args, 'status', '-o', 'env'], { encoding: 'utf8' });
  const read = (name: string) => output.match(new RegExp(`^${name}="?([^"\\n]+)`, 'm'))?.[1] ?? '';
  const stack = { url: read('API_URL'), key: read('ANON_KEY') };
  // These tests create users and rooms, so never let them near a hosted project
  if (!['127.0.0.1', 'localhost'].includes(new URL(stack.url).hostname)) {
    throw new Error('The stack tests only run against a local Supabase.');
  }
  return stack;
}
const { url, key } = readStack();

export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Waits until a check passes, for things that arrive over Realtime. */
export async function until(check: () => boolean, timeout = 10_000): Promise<void> {
  const deadline = Date.now() + timeout;
  while (!check()) {
    if (Date.now() > deadline) throw new Error('Timed out waiting');
    await wait(25);
  }
}

/** A browser of its own: signed in anonymously, with its own Realtime connection. */
export async function newPlayer(name: string) {
  const client = createClient(url, key, { auth: { persistSession: false, storageKey: name } });
  const { data, error } = await client.auth.signInAnonymously();
  if (error) throw error;

  async function rpc<T = unknown>(fn: string, params: Record<string, unknown>): Promise<T> {
    const result = await client.rpc(fn, params);
    if (result.error) throw new Error(result.error.message);
    return result.data as T;
  }

  /** Joins a room's channel the way useRealtimeRoom does. Resolves to the status Realtime answered with. */
  async function listen(roomId: string, isPrivate = true) {
    const heard = { updates: [] as Partial<Room>[], broadcasts: 0, online: [] as string[], status: '' };
    const channel: RealtimeChannel = client.channel(`room_realtime:${roomId}`, {
      config: { private: isPrivate, presence: { key: name } }
    });
    channel
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
        ({ new: row }) => { heard.updates.push(row as Partial<Room>); })
      .on('broadcast', { event: '*' }, () => { heard.broadcasts += 1; })
      .on('presence', { event: 'sync' }, () => { heard.online = Object.keys(channel.presenceState()).sort(); });
    await client.realtime.setAuth();
    channel.subscribe(async (status) => {
      heard.status ||= status;
      if (status === 'SUBSCRIBED') await channel.track({ name });
    });
    await until(() => heard.status !== '', 15_000);
    return { heard, channel };
  }

  return {
    name,
    id: data.user!.id,
    client,
    rpc,
    listen,
    view: (roomId: string) => rpc<PlayerView>('get_player_view', { p_room_id: roomId }),
    close: () => client.removeAllChannels()
  };
}
export type StackPlayer = Awaited<ReturnType<typeof newPlayer>>;
