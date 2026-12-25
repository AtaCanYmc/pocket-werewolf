import react from '@vitejs/plugin-react';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, Plugin } from 'vite';

const MEDIA_DIR = fileURLToPath(new URL('.', import.meta.url));
const REPO_ROOT = resolve(MEDIA_DIR, '..');
const CAPTURES_DIR = resolve(MEDIA_DIR, '.cache/captures');
const AUDIO_PROTO_DIR = resolve(MEDIA_DIR, '.cache/audio/prototype');

const MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json',
  '.wav': 'audio/wav',
};

/** Serves freshly captured app screenshots from media/.cache/captures/ at /captures/. */
function serveCaptures(): Plugin {
  return {
    name: 'serve-media-captures',
    configureServer(server) {
      server.middlewares.use('/captures', (req, res, next) => {
        const cleanUrl = (req.url || '/').split('?')[0].replace(/^\/+/, '');
        const fullPath = resolve(CAPTURES_DIR, cleanUrl);
        if (!fullPath.startsWith(CAPTURES_DIR) || !existsSync(fullPath) || !statSync(fullPath).isFile()) {
          next();
          return;
        }
        res.setHeader('Content-Type', MIME[extname(fullPath)] || 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-store');
        createReadStream(fullPath).pipe(res);
      });
      server.middlewares.use('/audio-proto', (req, res, next) => {
        const cleanUrl = (req.url || '/').split('?')[0].replace(/^\/+/, '');
        const fullPath = resolve(AUDIO_PROTO_DIR, cleanUrl);
        if (!fullPath.startsWith(AUDIO_PROTO_DIR) || !existsSync(fullPath) || !statSync(fullPath).isFile()) {
          next();
          return;
        }
        res.setHeader('Content-Type', MIME[extname(fullPath)] || 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-store');
        createReadStream(fullPath).pipe(res);
      });
    },
  };
}

export default defineConfig({
  root: MEDIA_DIR,
  plugins: [react(), serveCaptures()],
  resolve: {
    alias: {
      '@': join(REPO_ROOT, 'src'),
      '@site': join(REPO_ROOT, 'site'),
    },
  },
  server: {
    port: 5179,
    fs: {
      allow: [REPO_ROOT],
    },
  },
});
