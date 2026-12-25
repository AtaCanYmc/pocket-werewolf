import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const MEDIA_DIR = join(REPO_ROOT, 'media');
export const CACHE_DIR = join(MEDIA_DIR, '.cache');
export const CAPTURES_DIR = join(CACHE_DIR, 'captures');
export const AUDIO_SFX_DIR = join(CACHE_DIR, 'audio', 'sfx');
export const OUT_DIR = join(MEDIA_DIR, 'out');

function collectFiles(targetPath, out = []) {
  const st = statSync(targetPath);
  if (st.isFile()) {
    out.push(targetPath);
    return out;
  }
  if (st.isDirectory()) {
    for (const entry of readdirSync(targetPath).sort()) {
      collectFiles(join(targetPath, entry), out);
    }
  }
  return out;
}

export function hashPaths(relativePaths) {
  const hash = createHash('sha256');
  for (const rel of relativePaths) {
    const abs = join(REPO_ROOT, rel);
    for (const file of collectFiles(abs)) {
      hash.update(file.slice(REPO_ROOT.length));
      hash.update(readFileSync(file));
    }
  }
  return hash.digest('hex').slice(0, 16);
}

export function getCaptureHash() {
  return hashPaths([
    'src/woodcut',
    'src/components',
    'src/config/roles.ts',
    'src/i18n/locales',
    'media/scripts/capture.mjs',
  ]);
}

export function getAudioHash() {
  return hashPaths(['src/utils/sounds.ts', 'media/audio.html', 'media/scripts/audio.mjs']);
}

export function getGitSha() {
  try {
    return execSync('git rev-parse --short HEAD', { cwd: REPO_ROOT, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

export function getAppVersion() {
  const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'package.json'), 'utf8'));
  return pkg.version || '0.0.0';
}
