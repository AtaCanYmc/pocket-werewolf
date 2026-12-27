import { resolve } from 'node:path';
import { defineConfig, mergeConfig, Plugin } from 'vite';
import base from './vite.config.js';
import { createLocalSupabase } from './scripts/localSupabase.ts';

const PATH = '/local-supabase';

/** The game with a database of its own in the same process: npm run dev:local */
const localSupabase = (): Plugin => ({
  name: 'local-supabase',
  // Phones open the page under another address than this computer, so the page works it out
  transformIndexHtml: () => [{ tag: 'script', injectTo: 'head-prepend', children: `window.LOCAL_SUPABASE_URL = location.origin + '${PATH}'` }],
  async configureServer(server) {
    const local = await createLocalSupabase();
    server.middlewares.use(PATH, (req, res) => { void local.handle(req, res); });
    server.httpServer?.on('upgrade', (req, socket, head) => {
      if (req.url?.startsWith(`${PATH}/realtime/`)) local.upgrade(req, socket, head);
    });
    server.httpServer?.on('close', () => { void local.close(); });

    const schema = resolve('supabase/schema.sql');
    server.watcher.add(schema).on('change', async file => {
      if (file !== schema) return;
      try {
        await local.applySchema();
        server.config.logger.info('Applied the changed schema.sql');
      } catch (err) {
        server.config.logger.error(`schema.sql: ${(err as Error).message}`);
      }
    });
    server.config.logger.info('\n  Rooms are kept in memory until you stop this command.\n  To play with phones on your Wi-Fi: npm run dev:local -- --host\n  Then open the "Network" address on this computer too, or its invitations lead nowhere.');
  }
});

export default mergeConfig(base, defineConfig({
  plugins: [localSupabase()],
  define: {
    'import.meta.env.VITE_SUPABASE_URL': 'window.LOCAL_SUPABASE_URL',
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('local')
  },
  // Another port than `npm run dev`, because a browser keeps settings and sessions for each address
  // GitHub Codespaces shows the page under an address of its own
  server: { port: 5174, allowedHosts: ['.app.github.dev'] }
}));
