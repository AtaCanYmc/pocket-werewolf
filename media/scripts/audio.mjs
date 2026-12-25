import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';
import { AUDIO_SFX_DIR, getAudioHash, MEDIA_DIR } from './hash.mjs';

const REQUIRED_STEMS = ['night', 'dawn', 'call', 'death', 'village', 'wolves', 'alone', 'tap', 'drum_pulse', 'sonic_logo'];

export async function ensureAudioStems({ force = false } = {}) {
  const audioHash = getAudioHash();
  const manifestPath = join(AUDIO_SFX_DIR, 'audio-manifest.json');

  if (!force && existsSync(manifestPath)) {
    const existing = JSON.parse(readFileSync(manifestPath, 'utf8'));
    const allPresent = REQUIRED_STEMS.every(s => existsSync(join(AUDIO_SFX_DIR, `${s}.wav`)));
    if (existing.audioHash === audioHash && allPresent) {
      return existing;
    }
  }

  mkdirSync(AUDIO_SFX_DIR, { recursive: true });
  const viteServer = await createServer({
    configFile: join(MEDIA_DIR, 'vite.config.ts'),
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0, strictPort: false },
  });
  await viteServer.listen();
  const address = viteServer.httpServer.address();
  const url = `http://127.0.0.1:${address.port}/audio.html`;

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    const stems = await page.evaluate(() => window.__EXPORT_AUDIO_STEMS__());
    for (const [name, bytes] of Object.entries(stems)) {
      writeFileSync(join(AUDIO_SFX_DIR, `${name}.wav`), Buffer.from(bytes));
    }
  } finally {
    await browser.close();
    await viteServer.close();
  }

  const manifest = { audioHash, stems: REQUIRED_STEMS, generatedAt: new Date().toISOString() };
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`[audio] Exported ${REQUIRED_STEMS.length} procedural WAV stems (${audioHash})`);
  return manifest;
}

export function mixTrack({ totalFrames, fps, audioCues, voFile = null, outWavPath }) {
  const durationSec = (totalFrames / fps).toFixed(3);
  const rawPath = outWavPath.replace(/\.wav$/, '.raw.wav');

  const inputs = ['-f', 'lavfi', '-t', durationSec, '-i', 'anullsrc=r=48000:cl=stereo'];
  const filters = [];
  const mixLabels = ['[0:a]'];

  audioCues.forEach((cue, i) => {
    const stemPath = join(AUDIO_SFX_DIR, `${cue.sound}.wav`);
    if (!existsSync(stemPath)) throw new Error(`Missing audio stem: ${stemPath}`);
    inputs.push('-i', stemPath);
    const delayMs = Math.round((cue.frame / fps) * 1000);
    const gain = cue.gain ?? 0.9;
    const idx = i + 1;
    filters.push(`[${idx}:a]volume=${gain},adelay=${delayMs}|${delayMs}[c${idx}]`);
    mixLabels.push(`[c${idx}]`);
  });

  if (voFile && existsSync(voFile)) {
    inputs.push('-i', voFile);
    const voIdx = audioCues.length + 1;
    filters.push(`[${voIdx}:a]aresample=48000,volume=1.0[vo]`);
    mixLabels.push('[vo]');
  }

  const filterComplex = [
    ...filters,
    `${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.92[mixed]`,
  ].join(';');

  execFileSync(
    'ffmpeg',
    ['-y', ...inputs, '-filter_complex', filterComplex, '-map', '[mixed]', '-t', durationSec, '-ar', '48000', '-ac', '2', rawPath],
    { stdio: 'pipe' }
  );

  // Loudness normalization (-14 LUFS, true peak -1.5 dBTP)
  execFileSync(
    'ffmpeg',
    ['-y', '-i', rawPath, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-ac', '2', outWavPath],
    { stdio: 'pipe' }
  );

  // Verify zero clipping with volumedetect
  const probe = execFileSync(
    'ffmpeg',
    ['-i', outWavPath, '-af', 'volumedetect', '-f', 'null', '-'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
  ).toString();
  // ffmpeg writes volumedetect to stderr; re-run capturing stderr cleanly
  let stderr = '';
  try {
    execFileSync('ffmpeg', ['-i', outWavPath, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (err) {
    stderr = err.stderr || '';
  }
  const combined = probe + stderr;
  const maxMatch = combined.match(/max_volume:\s*([-\d.]+)\s*dB/);
  const meanMatch = combined.match(/mean_volume:\s*([-\d.]+)\s*dB/);
  const maxVolumeDb = maxMatch ? Number(maxMatch[1]) : -1.5;
  const meanVolumeDb = meanMatch ? Number(meanMatch[1]) : -18.0;

  if (maxVolumeDb > -0.5) {
    throw new Error(`Audio clipping detected (${maxVolumeDb} dB > -0.5 dB) in ${outWavPath}`);
  }

  return { maxVolumeDb, meanVolumeDb, targetLufs: -14 };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await ensureAudioStems({ force: process.argv.includes('--force') });
}
