// Seats a language model in a room, with your own API key: npm run ai -- ABCD --model gemini/<model>
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs, parseEnv } from 'node:util';
import { loadPlayer, SERVER_OPTIONS } from './player/load.mjs';

const USAGE = `Usage: npm run ai -- <room code> --model <company>/<model> [--name Robo] [--language Turkish]
                 [--tokens 150000] [--show] [--password <of the room>] [--server <url> --key <anon key>]

Companies: openai, gemini, groq, and ollama for a model on this computer.
The API key is read from OPENAI_API_KEY, GEMINI_API_KEY or GROQ_API_KEY, in .env or in the terminal.
--tokens is the most that one game may use. --show prints the role and the thoughts of the model.
Without --server it plays on the local game of "npm run dev:local".`;

const { values, positionals: [code] } = parseArgs({
  allowPositionals: true,
  options: {
    model: { type: 'string' }, name: { type: 'string' }, language: { type: 'string' }, tokens: { type: 'string', default: '150000' },
    show: { type: 'boolean', default: false }, password: { type: 'string' }, ...SERVER_OPTIONS
  }
});
const maxTokens = Number(values.tokens);
if (!code || !values.model || !(maxTokens > 0)) {
  console.error(USAGE);
  process.exit(1);
}

let file = {};
try {
  file = parseEnv(readFileSync(fileURLToPath(new URL('../.env', import.meta.url)), 'utf8'));
} catch (err) {
  if (err.code !== 'ENOENT') throw err;
}

const { modules: [{ connectModel }, { playWithModel }], close } = await loadPlayer(values, '/scripts/player/model.ts', '/scripts/player/ai.ts');
let exitCode = 0;
try {
  const { ask, check, isOnThisComputer } = connectModel(values.model, { ...file, ...process.env });
  await check();
  if (!isOnThisComputer) console.log('The names and the chat of everyone at the table go to the company behind this model. Tell them before you play.');
  const { leave, playing } = await playWithModel({
    code, password: values.password, name: values.name ?? values.model.split('/')[0], ask, maxTokens, language: values.language,
    report: console.log, reveal: values.show ? text => console.log(`${text}\n`) : undefined
  });
  console.log('It has taken its seat. Press Ctrl+C to let it leave.');
  const stop = () => { leave().catch(err => console.error(err.message)); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  await playing;
} catch (err) {
  console.error(err.message);
  exitCode = 1;
}
await close();
process.exit(exitCode);
