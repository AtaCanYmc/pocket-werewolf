/**
 * Whole games between bots on the real database functions, for the scripts that measure
 * the game. Needs Node 22.18 or newer, which reads TypeScript.
 */
import { registerHooks } from 'node:module';
import { availableParallelism } from 'node:os';
import { pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';

const HOST = '00000000-0000-4000-8000-000000000001';
const SRC = pathToFileURL(`${import.meta.dirname}/../src/`).href;

// The same alias as in vite.config.js, so that the scripts can use the code of the app
registerHooks({
  resolve: (specifier, context, next) =>
    next(specifier.startsWith('@/') ? `${SRC}${specifier.slice(2)}.ts` : specifier, context)
});

/** A room of its own in a new database. */
export async function openTable() {
  const { createTestDb } = await import('../tests/supabase/testDb.ts');
  const t = await createTestDb();
  const { room } = await t.rpc(HOST, 'create_room', 'Host', '🐺', '[]', '{}');
  const noLimits = 'DELETE FROM private.rate_limits;';
  const read = async () => (await t.select('SELECT status, winner FROM rooms'))[0];

  return {
    /** Takes a deck as [{ role, count }] and gives every seat to a bot. */
    async setUp(deck, settings) {
      await t.asAdmin(`${noLimits} DELETE FROM players WHERE session_id <> '${HOST}';
        UPDATE rooms SET status = 'lobby', deck = '${JSON.stringify(deck)}'::jsonb, settings = '${JSON.stringify(settings)}';
        UPDATE players SET is_bot = false`);
      await t.rpc(HOST, 'add_bots', room.id, deck.reduce((sum, item) => sum + item.count, 0) - 1);
      await t.asAdmin('UPDATE players SET is_bot = true');
    },

    /** Resolves to the winner, or 'stuck' for a game that does not end. */
    async play() {
      await t.asAdmin(noLimits);
      await t.rpc(HOST, 'start_game', room.id);
      let now = await read();
      for (let step = 0; step < 1000 && now.status !== 'ended'; step++) {
        await t.asAdmin(`${noLimits} UPDATE rooms SET phase_end_time = clock_timestamp() - interval '1 second'`);
        if (['role_reveal', 'dawn'].includes(now.status)) await t.rpc(HOST, 'advance_phase', room.id, now.status);
        else await t.rpc(HOST, 'expire_phase', room.id);
        now = await read();
      }
      return now.status === 'ended' ? now.winner : 'stuck';
    },

    players: () => t.select('SELECT * FROM players')
  };
}

/** Runs the script again in half of the processor's threads, and collects what they post. */
export async function inThreads(script, workerData) {
  const results = [];
  const threads = Math.max(1, Math.floor(availableParallelism() / 2));
  await Promise.all(Array.from({ length: threads }, () => new Promise((resolve, reject) => {
    new Worker(new URL(script), { workerData })
      .on('message', result => results.push(result)).on('error', reject).on('exit', resolve);
  })));
  return results;
}
