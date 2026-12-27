// Seats language models in a room, with your own API keys: npm run ai -- ABCD --model gemini/<model>
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs, parseEnv } from 'node:util';
import { loadPlayer, SERVER_OPTIONS } from './player/load.mjs';

const USAGE = `Usage: npm run ai -- <room code> --model <company>/<model> [--model <another>] [options]
       npm run ai -- --new --model <company>/<model> --model <another> [--bots 4] [options]

--new opens a room in which only the models and bots play, for one game that you can watch.
Companies: openai, gemini, groq, and ollama for models on this computer.
The API keys are read from OPENAI_API_KEY, GEMINI_API_KEY and GROQ_API_KEY, in .env or in the terminal.

Options:
  --name Robo              for each model, in the same order
  --character suspicious   for each model: suspicious, quiet, cheerful, logical or bold
  --language Turkish
  --tokens 150000          the most that each model may use in one game
  --show                   prints the roles and the thoughts of the models
  --password <of the room>
  --server <url> --key <anon key>   instead of the local game of "npm run dev:local"`;

const list = { type: 'string', multiple: true, default: [] };
const { values, positionals: [code] } = parseArgs({
  allowPositionals: true,
  options: {
    model: list, name: list, character: list, new: { type: 'boolean', default: false }, bots: { type: 'string', default: '4' },
    language: { type: 'string' }, tokens: { type: 'string', default: '150000' },
    show: { type: 'boolean', default: false }, password: { type: 'string' }, ...SERVER_OPTIONS
  }
});
const maxTokens = Number(values.tokens);
const bots = Number(values.bots);
const people = values.model.length;
if (Boolean(code) === values.new || people === 0 || !(maxTokens > 0) || (values.new && !(Number.isInteger(bots) && bots >= 0 && people + bots >= 4))) {
  console.error(USAGE);
  process.exit(1);
}

let file = {};
try {
  file = parseEnv(readFileSync(fileURLToPath(new URL('../.env', import.meta.url)), 'utf8'));
} catch (err) {
  if (err.code !== 'ENOENT') throw err;
}

const { modules: [{ connectModel }, { playWithModel, CHARACTERS }], close } = await loadPlayer(values, '/scripts/player/model.ts', '/scripts/player/ai.ts');
let exitCode = 0;
const fail = err => {
  console.error(err.message);
  exitCode = 1;
};
const seats = [];
const leaveAll = () => Promise.all(seats.map(seat => seat.leave().catch(fail)));
try {
  const characters = Object.keys(CHARACTERS);
  const unknown = values.character.find(name => !characters.includes(name));
  if (unknown) throw new Error(`There is no character "${unknown}". There are: ${characters.join(', ')}.`);

  const names = [];
  const models = values.model.map((model, i) => {
    const wanted = (values.name[i] ?? model.split('/').at(-1)).slice(0, 13).trim();
    let name = wanted;
    for (let n = 2; names.includes(name); n++) name = `${wanted} ${n}`;
    names.push(name);
    // Several without a character would all talk alike
    return { name, character: values.character[i] ?? (people > 1 ? characters[i % characters.length] : undefined), ...connectModel(model, { ...file, ...process.env }) };
  });
  for (const { check } of models) await check();
  if (models.some(model => !model.isOnThisComputer)) {
    console.log('The names and the chat of everyone at the table go to the companies behind these models. Tell them before you play.');
  }

  process.on('SIGINT', leaveAll);
  process.on('SIGTERM', leaveAll);
  let room = values.new ? { people, bots } : code;
  for (const [slot, { name, character, ask }] of models.entries()) {
    const say = text => console.log(people > 1 ? `${name}: ${text}` : text);
    const seat = await playWithModel({
      code: room, password: values.password, name, character, slot, ask, maxTokens, language: values.language,
      report: say, reveal: values.show ? text => say(`${text}\n`) : undefined
    });
    // Handled below, but it may fail while the next one sits down
    seat.playing.catch(() => {});
    seats.push(seat);
    room = seat.code;
  }
  if (values.new) {
    // Someone who joins earlier would be a player too many for the deck
    await Promise.race([seats[0].started.then(() => console.log(`The game has begun in room ${room}. To watch it, join that room in the game.`)), seats[0].playing]);
  } else console.log(`${names.join(', ')} sat down. Press Ctrl+C to let them leave.`);
  for (const result of await Promise.allSettled(seats.map(seat => seat.playing))) if (result.status === 'rejected') fail(result.reason);
} catch (err) {
  fail(err);
  await leaveAll();
}
await close();
process.exit(exitCode);
