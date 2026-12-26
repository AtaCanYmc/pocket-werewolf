// A player without a browser: npm run player -- ABCD --name Claude
// Reads moves from the keyboard or a pipe and prints what a player in its seat may know.
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { loadPlayer, SERVER_OPTIONS } from './player/load.mjs';

const USAGE = `Usage: npm run player -- <room code> [--name Claude] [--password <of the room>] [--server <url> --key <anon key>]

Without --server it plays on the local game of "npm run dev:local".`;

const { values, positionals: [code] } = parseArgs({
  allowPositionals: true,
  options: { name: { type: 'string', default: 'Claude' }, password: { type: 'string' }, ...SERVER_OPTIONS }
});
if (!code) {
  console.error(USAGE);
  process.exit(1);
}

const { modules: [{ sitDown }], close } = await loadPlayer(values, '/scripts/player/play.ts');
let exitCode = 0;
try {
  const seat = await sitDown({ code, name: values.name, password: values.password, tell: text => console.log(`${text}\n`) });

  // One move after the other, also when several lines arrive at once
  let last = Promise.resolve();
  const input = createInterface({ input: process.stdin });
  input.on('line', line => { last = last.then(() => seat.type(line)); });
  const left = new Promise((resolve, reject) => {
    input.on('close', () => { last = last.then(() => seat.leave()).then(resolve, reject); });
  });
  process.on('SIGINT', () => input.close());
  process.on('SIGTERM', () => input.close());
  await Promise.race([seat.finished, left]);
  await last;
} catch (err) {
  console.error(err.message);
  exitCode = 1;
}
await close();
process.exit(exitCode);
