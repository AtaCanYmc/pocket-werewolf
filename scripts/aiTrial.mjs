// Lets an AI play whole games among hard bots and writes down how it did:
// node scripts/aiTrial.mjs --games 1 --model groq/openai/gpt-oss-120b
// node scripts/aiTrial.mjs --games 1 --model sonnet
// A model with a company in its name uses your API key. Any other uses the Claude Code of this
// computer. Both count toward your plan or cost money.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createLocalSupabase } from './localSupabase.ts';
import { loadPlayer, readKeys } from './player/load.mjs';

const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '1' },
    model: { type: 'string', default: 'sonnet' },
    // For each game. Claude stops when it is reached, and the game counts as failed.
    dollars: { type: 'string', default: '3' },
    // For each game of a model behind an API key, which then plays simple moves
    tokens: { type: 'string', default: '150000' }
  }
});

const usesKey = values.model.includes('/');
const local = await createLocalSupabase();
const http = createServer(local.handle).listen(0, 'localhost');
await new Promise(resolve => http.once('listening', resolve));
const server = `http://localhost:${http.address().port}`;
const { modules: [{ hostGame, mergeTurns, readTranscript, seatModel }, { connectModel }], close } = await loadPlayer({ server, key: 'local' }, '/scripts/player/trial.ts', '/scripts/player/model.ts');

let model;
if (usesKey) {
  try {
    model = connectModel(values.model, readKeys());
    await model.check();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

const folder = join('ai-trial', `${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}-${values.model.replaceAll(/[^\w.-]/g, '-')}`);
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
  return { ended, stop: () => claude.kill(), record: () => lines.join('\n'), read: role => readTranscript(lines, role) };
}

/** Seats the model behind the API key in this program. */
function startModel(code) {
  const seat = seatModel({ code, ask: model.ask, maxTokens: Number(values.tokens) });
  return { ...seat, record: () => null };
}

const games = [];
let player;
let isStopped = false;
process.once('SIGINT', () => { isStopped = true; player?.stop(); });
for (let n = 1; n <= Number(values.games) && !isStopped; n++) {
  let result = null;
  let problem = null;
  try {
    result = await hostGame(code => { player = (usesKey ? startModel : startClaude)(code); });
  } catch (err) {
    problem = err.message;
  }
  // Claude may say goodbye, and only then tells what it cost
  const timer = setTimeout(player.stop, problem || usesKey ? 5000 : 60_000);
  await player.ended.catch(err => {
    problem = err.message;
    // A wrong key or name, which the next game would not change
    isStopped = true;
  });
  clearTimeout(timer);
  const record = player.record();
  if (record) await writeFile(join(folder, `game-${n}.jsonl`), record);
  const game = { problem, ...result, ...player.read(result?.role ?? '') };
  if (usesKey && result) game.turns = mergeTurns(result.turns, game.ownPhases, game.simplePhases);
  games.push(game);
  await writeFile(join(folder, 'games.json'), JSON.stringify({ model: values.model, games }, null, 2));
  const onTime = game.turns?.filter(turn => turn.inTime).length;
  const cost = usesKey ? `${game.questions} questions, ${game.tokens} tokens` : `$${game.dollars.toFixed(2)}`;
  console.log(`Game ${n}: ${problem ?? `${game.role}, ${game.hasWon ? 'won' : 'lost'}, ${onTime} of ${game.turns.length} turns in time, ${game.refused.length} of ${game.moves} moves refused`}, ${cost}${game.limits ? `, stopped ${game.limits} times by the limits of your plan` : ''}`);
  if (game.limits > 2) {
    console.log('The limits of your plan distort the result, so the trial ends here. Go on later.');
    break;
  }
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
Cost: ${usesKey ? `${sum(games.map(game => game.questions))} questions, ${sum(games.map(game => game.tokens))} tokens` : `$${sum(games.map(game => game.dollars)).toFixed(2)}`}
Everything is in ${folder}`);
await close();
await local.close();
process.exit();
