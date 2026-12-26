// Lets Claude play whole games among hard bots and writes down how it did:
// node scripts/aiTrial.mjs --games 1 --model sonnet
// Uses the Claude Code of this computer, so every game counts toward your plan or costs money.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createLocalSupabase } from './localSupabase.ts';
import { loadPlayer } from './player/load.mjs';

const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '1' },
    model: { type: 'string', default: 'sonnet' },
    // For each game. Claude stops when it is reached, and the game counts as failed.
    dollars: { type: 'string', default: '3' }
  }
});

const local = await createLocalSupabase();
const http = createServer(local.handle).listen(0, 'localhost');
await new Promise(resolve => http.once('listening', resolve));
const server = `http://localhost:${http.address().port}`;
const { modules: [{ hostGame, readTranscript }], close } = await loadPlayer({ server, key: 'local' }, '/scripts/player/trial.ts');

const folder = join('ai-trial', new Date().toISOString().slice(0, 19).replaceAll(':', '-'));
await mkdir(folder, { recursive: true });
// An empty folder, without the instructions and settings of this project
const cwd = await mkdtemp(join(tmpdir(), 'werewolf-'));

/** Starts Claude with the tools of the game and nothing else. */
function startClaude(code) {
  const mcp = { mcpServers: { 'pocket-werewolf': { command: process.execPath, args: [fileURLToPath(new URL('mcp.mjs', import.meta.url)), '--server', server, '--key', 'local'] } } };
  const claude = spawn('claude', [
    '-p', `Join room ${code} in Pocket Werewolf and play until the game is over. Then leave.`,
    '--model', values.model, '--max-budget-usd', values.dollars,
    '--mcp-config', JSON.stringify(mcp), '--strict-mcp-config', '--allowedTools', 'mcp__pocket-werewolf', '--tools', '',
    '--setting-sources', '', '--no-session-persistence', '--output-format', 'stream-json', '--verbose'
  ], { cwd, stdio: ['ignore', 'pipe', 'inherit'] });
  const lines = [];
  createInterface({ input: claude.stdout }).on('line', line => lines.push(line));
  const ended = new Promise(resolve => {
    claude.once('error', err => { console.error(err.message); resolve(); });
    claude.once('close', resolve);
  });
  return { lines, ended, stop: () => claude.kill() };
}

const games = [];
let claude;
let isStopped = false;
process.once('SIGINT', () => { isStopped = true; claude?.stop(); });
for (let n = 1; n <= Number(values.games) && !isStopped; n++) {
  let result = null;
  let problem = null;
  try {
    result = await hostGame(code => { claude = startClaude(code); });
  } catch (err) {
    problem = err.message;
  }
  // It may say goodbye, and only then tells what it cost
  const timer = setTimeout(claude.stop, problem ? 5000 : 60_000);
  await claude.ended;
  clearTimeout(timer);
  await writeFile(join(folder, `game-${n}.jsonl`), claude.lines.join('\n'));
  const game = { problem, ...result, ...readTranscript(claude.lines, result?.role ?? '') };
  if (!result) game.namedOwnRole = [];
  games.push(game);
  await writeFile(join(folder, 'games.json'), JSON.stringify(games, null, 2));
  const late = game.turns?.filter(turn => !turn.inTime).length;
  console.log(`Game ${n}: ${problem ?? `${game.role}, ${game.hasWon ? 'won' : 'lost'}, ${game.turns.length - late} of ${game.turns.length} turns in time, ${game.refused.length} of ${game.moves} moves refused`}, $${game.dollars.toFixed(2)}`);
}

const played = games.filter(game => !game.problem);
const turns = played.flatMap(game => game.turns);
const inTime = turns.filter(turn => turn.inTime);
const sum = numbers => numbers.reduce((a, b) => a + b, 0);
console.log(`
${played.length} of ${games.length} games finished, ${played.filter(game => game.hasWon).length} won
In time: ${inTime.length} of ${turns.length} turns${turns.length > 0 ? ` (${Math.round(100 * inTime.length / turns.length)}%, the roadmap asks for 95%), ${Math.round(sum(inTime.map(turn => turn.seconds)) / (inTime.length || 1))} seconds on average` : ''}
Refused moves: ${sum(games.map(game => game.refused.length))} of ${sum(games.map(game => game.moves))}
Messages with the name of its own role, to be read by you: ${sum(games.map(game => game.namedOwnRole.length))}
Cost: $${sum(games.map(game => game.dollars)).toFixed(2)}
Everything is in ${folder}`);
await close();
await local.close();
process.exit();
