// A player without a browser: npm run player -- ABCD --name Claude
// Reads moves from the keyboard or a pipe and prints what a player in its seat may know.
import './player/localStorage.mjs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';

const USAGE = `Usage: npm run player -- <room code> [--name Claude] [--password <of the room>] [--server <url> --key <anon key>]

Without --server it plays on the local game of "npm run dev:local".`;

const { values, positionals: [code] } = parseArgs({
  allowPositionals: true,
  options: {
    name: { type: 'string', default: 'Claude' },
    password: { type: 'string' },
    server: { type: 'string', default: 'http://localhost:5174/local-supabase' },
    key: { type: 'string', default: 'local' }
  }
});
if (!code) {
  console.error(USAGE);
  process.exit(1);
}
localStorage.setItem('PW_SUPABASE_URL', values.server);
localStorage.setItem('PW_SUPABASE_KEY', values.key);

const vite = await createServer({
  configFile: false, envDir: false, logLevel: 'error', appType: 'custom',
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { middlewareMode: true, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
  resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } }
});
let exitCode = 0;
try {
  const [{ sitDown }, { loadTranslations }] = await Promise.all(
    ['/scripts/player/play.ts', '/src/i18n/translations.ts'].map(file => vite.ssrLoadModule(file)));
  await loadTranslations('en');
  const seat = await sitDown({ code, name: values.name, password: values.password, tell: text => console.log(`${text}\n`) });

  // One move after the other, also when several lines arrive at once
  let last = Promise.resolve();
  const input = createInterface({ input: process.stdin });
  input.on('line', line => { last = last.then(() => seat.type(line)); });
  input.on('close', () => { last = last.then(() => seat.type('leave')); });
  process.on('SIGINT', () => input.close());
  process.on('SIGTERM', () => input.close());
  await seat.finished;
  await last;
} catch (err) {
  console.error(err.message);
  exitCode = 1;
}
await vite.close();
process.exit(exitCode);
