import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CACHE_DIR, REPO_ROOT } from './hash.mjs';
import { MAX_PEAK_DB, measureLevels } from './measure.mjs';

const APPROVED_PATH = join(REPO_ROOT, 'docs', 'audio', 'approved-audio.json');
const MANIFEST_PATH = join(REPO_ROOT, 'docs', 'audio', 'AUDIO_MANIFEST.json');
const CAND_DIR = join(CACHE_DIR, 'audio', 'prototype', 'candidates');
const PUBLIC_SOUNDS_DIR = join(REPO_ROOT, 'public', 'sounds');

const approved = JSON.parse(readFileSync(APPROVED_PATH, 'utf8')).approved;
mkdirSync(PUBLIC_SOUNDS_DIR, { recursive: true });

const TARGET_PEAK_DB = -1;

const GAME_MAP = [
  { gameId: 'tap', category: 'ui_wood_tap' },
  { gameId: 'page_turn', category: 'role_page_turn' },
  { gameId: 'night', category: 'night_transition' },
  { gameId: 'dawn', category: 'dawn_transition' },
  { gameId: 'call', category: 'woodcut_transition' },
  { gameId: 'death', category: 'execution_impact' },
  { gameId: 'wolves', category: 'wolf_victory' },
  { gameId: 'village', category: 'village_victory' },
  { gameId: 'alone', category: 'solo_toll' },
];

function sha256File(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

function encodeM4a(srcPath, destPath) {
  const encode = filter => execFileSync(
    'ffmpeg',
    ['-y', '-i', srcPath, '-af', filter, '-ar', '48000', '-ac', '1', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', destPath],
    { stdio: 'pipe' }
  );
  const normalize = 'loudnorm=I=-14:TP=-1.5:LRA=11';
  encode(normalize);

  // Resampling and AAC raise the peaks of a sharp attack above the limit of loudnorm
  let { peakDb: maxDb } = measureLevels(destPath);
  if (maxDb > TARGET_PEAK_DB) {
    encode(`${normalize},volume=${(TARGET_PEAK_DB - maxDb).toFixed(2)}dB`);
    ({ peakDb: maxDb } = measureLevels(destPath));
  }
  if (maxDb > MAX_PEAK_DB) {
    throw new Error(`Clipping detected in ${destPath}: true peak ${maxDb} dB`);
  }
  return { bytes: statSync(destPath).size, maxDb, sha256: sha256File(destPath) };
}

const gameAssets = {};
let totalBytes = 0;

for (const { gameId, category } of GAME_MAP) {
  const candidateId = approved[category]?.candidateId;
  if (!candidateId) throw new Error(`No approved candidate for ${category}`);
  const wavPath = join(CAND_DIR, `${candidateId}.wav`);
  if (!existsSync(wavPath)) throw new Error(`Missing candidate WAV: ${wavPath}`);
  const outPath = join(PUBLIC_SOUNDS_DIR, `${gameId}.m4a`);
  const info = encodeM4a(wavPath, outPath);
  totalBytes += info.bytes;
  gameAssets[gameId] = {
    file: `public/sounds/${gameId}.m4a`,
    approvedCandidateId: candidateId,
    license: 'CC0 1.0',
    ...info,
  };
  console.log(`[export-game-audio] ${gameId}.m4a <- ${candidateId} (${(info.bytes / 1024).toFixed(1)} KB, peak ${info.maxDb} dB)`);
}

if (totalBytes > 500 * 1024) {
  throw new Error(`Total public/sounds/ size (${(totalBytes / 1024).toFixed(1)} KB) exceeded 500 KB budget`);
}

// Write public/sounds/LICENSE.txt
writeFileSync(
  join(PUBLIC_SOUNDS_DIR, 'LICENSE.txt'),
  `Pocket Werewolf — In-Game Audio Assets License\n\nAll .m4a audio files in this directory are derived exclusively from\nCC0 1.0 Universal (Public Domain Dedication) recordings sourced from Freesound.\nThey may be freely used, modified, and redistributed under GPL-3.0 or CC0 1.0.\n\nFull provenance, source URLs, and SHA-256 hashes are tracked in:\ndocs/audio/AUDIO_MANIFEST.json\n`,
  'utf8'
);

// Update docs/audio/AUDIO_MANIFEST.json with exported game assets
const manifest = existsSync(MANIFEST_PATH) ? JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')) : {};
manifest.gameAssets = gameAssets;
manifest.gameAssetsTotalBytes = totalBytes;
manifest.gameAssetsExportedAt = new Date().toISOString();
writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));

console.log(`[export-game-audio] Done: ${GAME_MAP.length} files, total ${(totalBytes / 1024).toFixed(1)} KB (< 500 KB budget)`);
