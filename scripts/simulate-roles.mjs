/**
 * Plays bot games with balanced decks for 7 to 12 players, and writes how each role fares
 * to src/config/roleFigures.ts. Run it again after a change to a role or to the bots.
 *
 * Needs Node 22.18 or newer: node scripts/simulate-roles.mjs [seconds]
 */
import { writeFile } from 'node:fs/promises';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { inThreads, openTable } from './botGames.mjs';

const GAMES_PER_DECK = 3;
const { ROLES } = await import('../src/config/roles.ts');

const pick = list => list[Math.floor(Math.random() * list.length)];

/** A deck with this role in which the village wins 40 to 60 percent, so that no role is seldom dealt. */
function balancedDeckWith(wanted, villageChance) {
  for (;;) {
    const size = 7 + Math.floor(Math.random() * 6);
    const counts = new Map([['Werewolf', 1]]);
    const add = role => counts.set(role, (counts.get(role) ?? 0) + 1);
    const evil = 2 + Math.floor(Math.random() * (size / 5));
    if (wanted !== 'Werewolf') add(wanted);
    const evilNow = () => [...counts].reduce((sum, [role, count]) => sum + (ROLES[role].team === 'evil' ? count : 0), 0);
    while (evilNow() < evil) add(Math.random() < 0.5 ? 'Werewolf' : pick(others('evil').filter(role => !counts.has(role))));
    if (Math.random() < 0.3) add(pick(others('neutral').filter(role => !counts.has(role))));
    const special = 0.4 + Math.random() * 0.5;
    const free = others('good').filter(role => !counts.has(role)).sort(() => Math.random() - 0.5);
    while ([...counts.values()].reduce((a, b) => a + b, 0) < size) add(Math.random() < special && free.length > 0 ? free.pop() : 'Villager');
    const deck = [...counts].map(([role, count]) => ({ role, count }));
    if (Math.abs(villageChance(deck) - 0.5) <= 0.1) return deck;
  }
}
const others = team => Object.values(ROLES).filter(role => role.team === team && !['Werewolf', 'Villager'].includes(role.id)).map(role => role.id);

if (isMainThread) {
  const games = await inThreads(import.meta.url, { seconds: Number(process.argv[2] ?? 60) });
  const figures = Object.fromEntries(Object.keys(ROLES).map(role => [role, { seats: 0, wins: 0, survives: 0, firstNight: 0 }]));
  for (const seat of games.flat()) {
    const figure = figures[seat.role];
    figure.seats += 1;
    for (const key of ['wins', 'survives', 'firstNight']) figure[key] += Number(seat[key]);
  }
  // Before a game with few seats of a role passes for a measurement
  const rare = Object.keys(figures).filter(role => figures[role].seats < 1000);
  if (rare.length > 0) console.warn('Too few games with', rare.join(', '), '- let it run longer.');
  const percent = ({ seats, ...counts }) => Object.entries(counts).map(([key, count]) => `${key}: ${Math.round(count / seats * 100)}`).join(', ');
  console.table(figures);
  await writeFile(new URL('../src/config/roleFigures.ts', import.meta.url), `import { RoleId } from '@/types/game';

/**
 * How a role fared in ${games.length.toLocaleString('en')} Classic games between normal bots, in percent, with balanced
 * decks for 7 to 12 players. Written by scripts/simulate-roles.mjs. Someone whom an Alpha
 * Wolf turned counts for the role they were dealt.
 */
export const ROLE_FIGURES: Record<RoleId, { wins: number; survives: number; firstNight: number }> = {
${Object.entries(figures).map(([role, figure]) => `  ${role}: { ${percent(figure)} }`).join(',\n')}
};
`);
} else {
  const { villageChance } = await import('../src/utils/deckBalance.ts');
  const { isWinner } = await import('../src/utils/isWinner.ts');
  const table = await openTable();
  const until = Date.now() + workerData.seconds * 1000;
  while (Date.now() < until) {
    await table.setUp(balancedDeckWith(pick(Object.keys(ROLES)), villageChance), {});
    for (let game = 0; game < GAMES_PER_DECK; game++) {
      const winner = await table.play();
      if (winner === 'stuck') throw new Error('A game did not end.');
      parentPort.postMessage((await table.players()).map(player => ({
        role: player.turned_from ?? player.role,
        wins: isWinner(player, winner),
        survives: player.is_alive,
        firstNight: player.death_round === 1 && player.death_reason !== 'lynched' && player.death_reason !== 'hunter_shot'
      })));
    }
  }
}
