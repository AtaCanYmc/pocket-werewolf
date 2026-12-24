import { createClient, RealtimeChannel } from '@supabase/supabase-js';
import { PlayerView, Room } from '@/types/game';
import { readStack } from './readStack';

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
