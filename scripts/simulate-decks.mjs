/**
 * Plays bot games with random decks on the real database functions, and fits the
 * weights that src/utils/deckBalance.ts uses to judge a deck in the lobby.
 *
 * Needs Node 22.18 or newer: node scripts/simulate-decks.mjs [seconds] [classic|one_night]
 */
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { inThreads, openTable } from './botGames.mjs';

const GAMES_PER_DECK = 5;
const EXTRA_EVIL = ['Werewolf', 'Sorceress', 'BlindMinion', 'KnowingMinion', 'DreamWolf', 'ShadowWolf', 'AlphaWolf'];
const GOOD = ['Seer', 'Doctor', 'Witch', 'Hunter', 'Bodyguard', 'Mayor', 'Cupid', 'Jailer'];

const pick = list => list[Math.floor(Math.random() * list.length)];

/** One to about 40% evil players, some special roles, and villagers for the rest. */
function randomDeck() {
  const size = 4 + Math.floor(Math.random() * 11);
  const evil = 1 + Math.floor(Math.random() * Math.max(1, Math.round(size * 0.4)));
  const roles = ['Werewolf'];
  while (roles.length < evil) roles.push(pick(EXTRA_EVIL));
  if (Math.random() < 0.25) roles.push('Jester');
  if (Math.random() < 0.25) roles.push('Survivor');
  if (workerData.mode === 'classic' && size >= 5 && Math.random() < 0.25) roles.push('SerialKiller');
  if (workerData.mode === 'classic' && size >= 5 && Math.random() < 0.2) roles.push('WhiteWolf');
  const special = Math.random();
  while (roles.length < size) roles.push(Math.random() < special ? pick(GOOD.filter(role => role !== 'Jailer' || workerData.mode === 'classic')) : 'Villager');
  return roles.reduce((deck, role) => ({ ...deck, [role]: (deck[role] ?? 0) + 1 }), {});
}

async function play() {
  const table = await openTable();
  const until = Date.now() + workerData.seconds * 1000;

  while (Date.now() < until) {
    const deck = randomDeck();
    await table.setUp(Object.entries(deck).map(([role, count]) => ({ role, count })), { mode: workerData.mode });
    const wins = {};
    for (let game = 0; game < GAMES_PER_DECK; game++) {
      const winner = await table.play();
      wins[winner] = (wins[winner] ?? 0) + 1;
      if (winner === 'stuck') {
        console.error('A game did not end:', JSON.stringify(deck));
        break;
      }
    }
    parentPort.postMessage({ deck, wins });
  }
}

const ROLES = [...EXTRA_EVIL, ...GOOD, 'Jester', 'Survivor', 'SerialKiller', 'WhiteWolf'];
const NAMES = ['BASE', 'LOG_SIZE', ...ROLES];

function toSample({ deck, wins }) {
  const size = Object.values(deck).reduce((a, b) => a + b, 0);
  const good = wins.good ?? 0;
  // The village loses to a White Wolf as well
  const lost = (wins.evil ?? 0) + (wins.white_wolf ?? 0);
  return { x: [1, Math.log(size), ...ROLES.map(r => (deck[r] ?? 0) / Math.sqrt(size))], good, games: good + lost };
}
const chance = (x, weights) => 1 / (1 + Math.exp(-x.reduce((sum, v, i) => sum + v * weights[i], 0)));

/** Logistic regression with Newton's method: does the village beat the wolves? */
function fit(samples) {
  let weights = NAMES.map(() => 0);
  for (let round = 0; round < 12; round++) {
    // The augmented matrix [Hessian | gradient], solved by elimination
    const rows = NAMES.map((_, i) => NAMES.map((_, j) => (i === j ? 1e-3 : 0)).concat(-1e-3 * weights[i]));
    for (const { x, good, games } of samples) {
      const p = chance(x, weights);
      rows.forEach((row, i) => {
        x.forEach((v, j) => { row[j] += games * p * (1 - p) * x[i] * v; });
        row[NAMES.length] += (good - games * p) * x[i];
      });
    }
    rows.forEach((pivot, i) => rows.forEach((row, k) => {
      if (k === i) return;
      const factor = row[i] / pivot[i];
      row.forEach((_, j) => { row[j] -= factor * pivot[j]; });
    }));
    weights = weights.map((w, i) => w + rows[i][NAMES.length] / rows[i][i]);
  }
  return weights;
}

/** Fits on four fifths of the decks and compares the rest with what happened. */
function check(samples) {
  const weights = fit(samples.filter((_, i) => i % 5 !== 0));
  const groups = [[0, 0.35], [0.35, 0.5], [0.5, 0.65], [0.65, 1]].map(([from, to]) => {
    const group = samples.filter(({ x }, i) => i % 5 === 0 && chance(x, weights) >= from && chance(x, weights) < to);
    const games = group.reduce((sum, s) => sum + s.games, 0);
    const percent = value => Math.round(value / games * 100);
    return {
      predicted: percent(group.reduce((sum, s) => sum + chance(s.x, weights) * s.games, 0)),
      actual: percent(group.reduce((sum, s) => sum + s.good, 0)),
      games
    };
  });
  console.log('Village wins in percent, for decks that the fit did not see:');
  console.table(groups);
}

if (isMainThread) {
  const seconds = Number(process.argv[2] ?? 60);
  const mode = process.argv[3] ?? 'classic';
  const results = await inThreads(import.meta.url, { seconds, mode });
  const games = results.reduce((sum, { wins }) => sum + Object.values(wins).reduce((a, b) => a + b, 0), 0);
  console.log(`${games} ${mode} games with ${results.length} decks`);
  const share = (role, winner) => {
    const all = results.filter(({ deck }) => deck[role]).flatMap(({ wins }) => Object.entries(wins));
    const sum = list => list.reduce((total, [, count]) => total + count, 0);
    return Math.round(sum(all.filter(([name]) => name === winner)) / sum(all) * 100);
  };
  if (mode === 'classic') {
    for (const role of ['SerialKiller', 'WhiteWolf']) {
      console.log(`With ${role}, in percent:`, Object.fromEntries(['good', 'evil', 'serial_killer', 'white_wolf', 'jester', 'draw'].map(w => [w, share(role, w)])));
    }
  }
  const samples = results.map(toSample);
  check(samples);
  const weights = fit(samples);
  console.log(Object.fromEntries(NAMES.map((name, i) => [name, Number(weights[i].toFixed(2))])));
} else {
  await play();
}
