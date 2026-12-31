import { chmodSync, copyFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { rolldown } from 'rolldown';
import { build as viteBuild } from 'vite';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const resolve = { alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) } };
const external = (id) =>
  id === '@pocket-werewolf/sdk' ||
  id.startsWith('@pocket-werewolf/sdk/') ||
  id === '@electric-sql/pglite' ||
  id === 'ws' ||
  id.startsWith('node:');

const libBundle = await rolldown({ input: 'src/index.ts', platform: 'node', resolve, external });
try {
  await libBundle.write({ file: 'dist/index.js', format: 'esm', codeSplitting: false });
} finally {
  await libBundle.close();
}

const binBundle = await rolldown({ input: 'src/bin.ts', platform: 'node', resolve, external });
try {
  await binBundle.write({
    file: 'dist/bin.mjs',
    format: 'esm',
    codeSplitting: false,
    banner: '#!/usr/bin/env node'
  });
} finally {
  await binBundle.close();
}

chmodSync('dist/bin.mjs', 0o755);
for (const file of ['index.d.ts', 'commands.d.ts', 'config.d.ts', 'server.d.ts', 'ai.d.ts', 'arena.d.ts']) {
  copyFileSync('dist/types/packages/cli/src/' + file, 'dist/' + file);
}
copyFileSync('../../supabase/schema.sql', 'dist/schema.sql');
copyFileSync('../../LICENSE', 'dist/LICENSE');

// Build an isolated local web client with no analytics, no hosted overrides, and no PWA SW.
process.chdir(repoRoot);
await viteBuild({
  configFile: false,
  root: repoRoot,
  base: './',
  logLevel: 'error',
  envDir: fileURLToPath(new URL('./dist', import.meta.url)),
  plugins: [
    react(),
    {
      name: 'local-serve-bootstrap',
      transformIndexHtml: () => [{
        tag: 'script',
        injectTo: 'head-prepend',
        children: "window.LOCAL_SUPABASE_URL = location.origin + '/local-supabase';"
      }]
    }
  ],
  define: {
    'import.meta.env.VITE_SUPABASE_URL': 'window.LOCAL_SUPABASE_URL',
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('local'),
    'import.meta.env.VITE_POSTHOG_KEY': JSON.stringify(''),
    'import.meta.env.VITE_APP_VERSION': JSON.stringify('local-serve')
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('../../src', import.meta.url)),
      'virtual:pwa-register': fileURLToPath(new URL('../../tests/pwaRegister.ts', import.meta.url))
    }
  },
  build: {
    outDir: fileURLToPath(new URL('./dist/web', import.meta.url)),
    emptyOutDir: true
  }
});

// The narrator's recordings are larger than the rest of the package. Without them, the phone's own voice reads everything.
rmSync(new URL('./dist/web/narrator', import.meta.url), { recursive: true, force: true });
