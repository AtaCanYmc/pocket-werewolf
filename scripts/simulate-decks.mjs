/**
 * Plays bot games with random decks on the real database functions, and fits the
 * weights that src/utils/deckBalance.ts uses to judge a deck in the lobby.
 *
 * Needs Node 22.18 or newer: node scripts/simulate-decks.mjs [seconds]
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

const HOST = '00000000-0000-4000-8000-000000000001';
const GAMES_PER_DECK = 5;
const EXTRA_EVIL = ['Werewolf', 'Sorceress', 'BlindMinion', 'KnowingMinion', 'DreamWolf'];
const GOOD = ['Seer', 'Doctor', 'Witch', 'Hunter', 'Bodyguard', 'Mayor'];

const pick = list => list[Math.floor(Math.random() * list.length)];

/** One to about 40% evil players, some special roles, and villagers for the rest. */
function randomDeck() {
  const size = 4 + Math.floor(Math.random() * 11);
  const evil = 1 + Math.floor(Math.random() * Math.max(1, Math.round(size * 0.4)));
  const roles = ['Werewolf'];
  while (roles.length < evil) roles.push(pick(EXTRA_EVIL));
  if (Math.random() < 0.25) roles.push('Jester');
  if (Math.random() < 0.25) roles.push('Survivor');
  const special = Math.random();
  while (roles.length < size) roles.push(Math.random() < special ? pick(GOOD) : 'Villager');
  return roles.reduce((deck, role) => ({ ...deck, [role]: (deck[role] ?? 0) + 1 }), {});
}

async function play() {
  const { createTestDb } = await import('../tests/supabase/testDb.ts');
  const t = await createTestDb();
  const { room } = await t.rpc(HOST, 'create_room', 'Host', '🐺', '[]', '{}');
  const roomId = room.id;
  const status = async () => (await t.select('SELECT status, winner FROM rooms'))[0];
  const limitsOff = `DELETE FROM private.rate_limits;`;
  const until = Date.now() + workerData.seconds * 1000;

  while (Date.now() < until) {
    const deck = randomDeck();
    const size = Object.values(deck).reduce((a, b) => a + b, 0);
    const items = JSON.stringify(Object.entries(deck).map(([role, count]) => ({ role, count })));
    await t.asAdmin(`${limitsOff} DELETE FROM players WHERE session_id <> '${HOST}';
      UPDATE rooms SET status = 'lobby', deck = '${items}'::jsonb;
      UPDATE players SET is_bot = false`);
    await t.rpc(HOST, 'add_bots', roomId, size - 1);
    await t.asAdmin('UPDATE players SET is_bot = true');
    const wins = {};
    for (let game = 0; game < GAMES_PER_DECK; game++) {
      await t.asAdmin(limitsOff);
      await t.rpc(HOST, 'start_game', roomId);
      let now = await status();
      for (let step = 0; step < 1000 && now.status !== 'ended'; step++) {
        await t.asAdmin(`${limitsOff} UPDATE rooms SET phase_end_time = clock_timestamp() - interval '1 second'`);
        if (['role_reveal', 'dawn'].includes(now.status)) await t.rpc(HOST, 'advance_phase', roomId, now.status);
        else await t.rpc(HOST, 'expire_phase', roomId);
        now = await status();
      }
      const winner = now.status === 'ended' ? now.winner : 'stuck';
      wins[winner] = (wins[winner] ?? 0) + 1;
      if (winner === 'stuck') {
        console.error('A game did not end:', JSON.stringify(deck));
        await t.asAdmin("UPDATE rooms SET status = 'lobby'");
        break;
      }
    }
    parentPort.postMessage({ deck, wins });
  }
}

/** Logistic regression with Newton's method: does the village beat the wolves? */
function fit(results) {
  const roles = [...EXTRA_EVIL, ...GOOD, 'Jester', 'Survivor'];
  const samples = results.map(({ deck, wins }) => {
    const size = Object.values(deck).reduce((a, b) => a + b, 0);
    const good = wins.good ?? 0;
    return { x: [1, Math.log(size), ...roles.map(r => (deck[r] ?? 0) / Math.sqrt(size))], good, games: good + (wins.evil ?? 0) };
  });
  const names = ['BASE', 'LOG_SIZE', ...roles];
  let weights = names.map(() => 0);
  for (let round = 0; round < 12; round++) {
    // The augmented matrix [Hessian | gradient], solved by elimination
    const rows = names.map((_, i) => names.map((_, j) => (i === j ? 1e-3 : 0)).concat(-1e-3 * weights[i]));
    for (const { x, good, games } of samples) {
      const p = 1 / (1 + Math.exp(-x.reduce((sum, v, i) => sum + v * weights[i], 0)));
      rows.forEach((row, i) => {
        x.forEach((v, j) => { row[j] += games * p * (1 - p) * x[i] * v; });
        row[names.length] += (good - games * p) * x[i];
      });
    }
    rows.forEach((pivot, i) => rows.forEach((row, k) => {
      if (k === i) return;
      const factor = row[i] / pivot[i];
      row.forEach((_, j) => { row[j] -= factor * pivot[j]; });
    }));
    weights = weights.map((w, i) => w + rows[i][names.length] / rows[i][i]);
  }
  return Object.fromEntries(names.map((name, i) => [name, Number(weights[i].toFixed(2))]));
}

if (isMainThread) {
  const seconds = Number(process.argv[2] ?? 60);
  const results = [];
  const threads = Math.max(1, Math.floor(availableParallelism() / 2));
  await Promise.all(Array.from({ length: threads }, () => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { seconds } });
    worker.on('message', result => results.push(result)).on('error', reject).on('exit', resolve);
  })));
  const games = results.reduce((sum, { wins }) => sum + Object.values(wins).reduce((a, b) => a + b, 0), 0);
  console.log(`${games} games with ${results.length} decks`);
  console.log(fit(results));
} else {
  await play();
}
