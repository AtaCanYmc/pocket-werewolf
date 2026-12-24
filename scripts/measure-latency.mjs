// Measures how long a move takes to reach another player: from the tap on one
// client until a second one has been told over Realtime and has loaded the new
// state. Opens a temporary room in the given project and deletes it afterwards;
// the two anonymous users it signs in as remain.
//
//   VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... node scripts/measure-latency.mjs
import { createClient } from '@supabase/supabase-js';

const MOVES = 20;
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = process.env;
if (!url || !key) throw new Error('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function newPlayer(name) {
  const client = createClient(url, key, { auth: { persistSession: false, storageKey: name } });
  const { error } = await client.auth.signInAnonymously();
  if (error) throw error;
  const rpc = async (fn, params) => {
    const result = await client.rpc(fn, params);
    if (result.error) throw new Error(result.error.message);
    return result.data;
  };
  return { client, rpc };
}

const [host, guest] = await Promise.all([newPlayer('host'), newPlayer('guest')]);
const { room } = await host.rpc('create_room', {
  p_name: 'Latency', p_avatar: '⏱️', p_deck: [{ role: 'Werewolf', count: 1 }], p_settings: {}
});
const inRoom = { p_room_id: room.id };

try {
  await guest.rpc('join_room', { p_code: room.code, p_name: 'Latency 2', p_avatar: '⏱️' });

  let heard = () => {};
  await guest.client.realtime.setAuth();
  await new Promise((resolve, reject) => {
    guest.client.channel(`room_realtime:${room.id}`, { config: { private: true } })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${room.id}` }, () => heard())
      .subscribe((status, err) => {
        if (status === 'SUBSCRIBED') resolve();
        else reject(err ?? new Error(status));
      });
  });
  await wait(3000); // Changes start to flow a moment after joining

  const times = [];
  let missed = 0;
  for (let i = 0; i < MOVES; i++) {
    const start = performance.now();
    const told = new Promise((resolve) => { heard = () => resolve(true); });
    await host.rpc('set_ready', { ...inRoom, p_ready: i % 2 === 0 });
    if (await Promise.race([told, wait(5000)])) {
      await guest.rpc('get_player_view', inRoom);
      times.push(performance.now() - start);
    } else {
      missed += 1;
    }
    await wait(500);
  }

  times.sort((a, b) => a - b);
  const at = (share) => Math.round(times[Math.ceil(times.length * share) - 1]);
  console.log(times.length
    ? `${times.length} moves: median ${at(0.5)} ms, 90% within ${at(0.9)} ms, slowest ${at(1)} ms; ${missed} not announced`
    : `None of ${missed} moves was announced over Realtime`);
} finally {
  await guest.rpc('leave_room', inRoom).catch(() => {});
  await host.rpc('leave_room', inRoom);
  await Promise.all([host, guest].map(({ client }) => client.removeAllChannels()));
}
process.exit(0);
