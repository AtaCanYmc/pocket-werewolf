// Loads the player with the code of the app in Node, for the programs that need one.
import './localStorage.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { createServer } from 'vite';

// Standard output is for what the player reads, or for the MCP protocol, and never for the logs of the app
console.debug = console.info = console.error;

/** Which server to play on. Without these, the local game of `npm run dev:local`, never the one in `.env`. */
export const SERVER_OPTIONS = {
  server: { type: 'string', default: 'http://localhost:5174/local-supabase' },
  key: { type: 'string', default: 'local' }
};

/** The variables with the API keys, from .env and the terminal */
export function readKeys() {
  let file = {};
  try {
    file = parseEnv(readFileSync(fileURLToPath(new URL('../../.env', import.meta.url)), 'utf8'));
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  return { ...file, ...process.env };
}

/** The modules at these paths, for the server at this address. Call `close` at the end. */
export async function loadPlayer({ server, key }, ...paths) {
  localStorage.setItem('PW_SUPABASE_URL', server);
  localStorage.setItem('PW_SUPABASE_KEY', key);
  const vite = await createServer({
    configFile: false, envDir: false, logLevel: 'error', appType: 'custom',
    root: fileURLToPath(new URL('../..', import.meta.url)),
    server: { middlewareMode: true, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
    resolve: { alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) } }
  });
  const [{ loadTranslations }, ...modules] = await Promise.all(['/src/i18n/translations.ts', ...paths].map(path => vite.ssrLoadModule(path)));
  await loadTranslations('en');
  return { modules, close: () => vite.close() };
}
