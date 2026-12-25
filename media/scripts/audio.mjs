import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';
import { AUDIO_SFX_DIR, CACHE_DIR, getAudioHash, MEDIA_DIR, REPO_ROOT } from './hash.mjs';
import { MAX_PEAK_DB, measureLevels } from './measure.mjs';

const REQUIRED_STEMS = ['night', 'dawn', 'call', 'death', 'village', 'wolves', 'alone', 'tap', 'drum_pulse', 'sonic_logo'];
const TARGET_LUFS = -14;
const PROTO_CAND_DIR = join(CACHE_DIR, 'audio', 'prototype', 'candidates');
const APPROVED_AUDIO_PATH = join(REPO_ROOT, 'docs', 'audio', 'approved-audio.json');

function loadOrganicMap() {
  const fallback = {
    tap: 'ui_wood_tap_a.wav',
    page_turn: 'role_page_turn_b.wav',
    night: 'night_transition_b.wav',
    dawn: 'dawn_transition_b.wav',
    call: 'woodcut_transition_c.wav',
    death: 'execution_impact_c.wav',
    drum_pulse: 'execution_impact_c.wav',
    village: 'village_victory_c.wav',
    wolves: 'wolf_victory_a.wav',
    alone: 'solo_toll_c.wav',
    sonic_logo: 'sonic_logo_a.wav',
  };
  if (!existsSync(APPROVED_AUDIO_PATH)) return fallback;
  try {
    const approved = JSON.parse(readFileSync(APPROVED_AUDIO_PATH, 'utf8')).approved || {};
    const pick = (cat, fb) => (approved[cat]?.candidateId ? `${approved[cat].candidateId}.wav` : fb);
    return {
      tap: pick('ui_wood_tap', fallback.tap),
      page_turn: pick('role_page_turn', fallback.page_turn),
      night: pick('night_transition', fallback.night),
      dawn: pick('dawn_transition', fallback.dawn),
      call: pick('woodcut_transition', fallback.call),
      death: pick('execution_impact', fallback.death),
      drum_pulse: pick('execution_impact', fallback.drum_pulse),
      village: pick('village_victory', fallback.village),
      wolves: pick('wolf_victory', fallback.wolves),
      alone: pick('solo_toll', fallback.alone),
      sonic_logo: pick('sonic_logo', fallback.sonic_logo),
    };
  } catch {
    return fallback;
  }
}

const ORGANIC_MAP = loadOrganicMap();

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

export function mixTrack({ totalFrames, fps, audioCues, voFile = null, outWavPath, audioMode = 'procedural' }) {
  const durationSec = (totalFrames / fps).toFixed(3);
  const rawPath = outWavPath.replace(/\.wav$/, '.raw.wav');

  const inputs = ['-f', 'lavfi', '-t', durationSec, '-i', 'anullsrc=r=48000:cl=stereo'];
  const filters = [];
  const mixLabels = ['[0:a]'];

  audioCues.forEach((cue, i) => {
    const organicFile = audioMode === 'organic' ? ORGANIC_MAP[cue.sound] : null;
    const stemPath = organicFile && existsSync(join(PROTO_CAND_DIR, organicFile))
      ? join(PROTO_CAND_DIR, organicFile)
      : join(AUDIO_SFX_DIR, `${cue.sound === 'page_turn' ? 'call' : cue.sound}.wav`); // The game draws no page turn
    if (!existsSync(stemPath)) throw new Error(`Missing audio stem: ${stemPath}`);
    inputs.push('-i', stemPath);
    const delayMs = Math.round((cue.frame / fps) * 1000);
    const gain = cue.gain ?? 0.9;
    const idx = i + 1;
    filters.push(`[${idx}:a]volume=${gain},adelay=${delayMs}|${delayMs}[c${idx}]`);
    mixLabels.push(`[c${idx}]`);
  });

  let bedOutput;
  if (voFile && existsSync(voFile)) {
    inputs.push('-i', voFile);
    const voIdx = audioCues.length + 1;
    // The effects step back while the voice speaks. The key runs 60 ms ahead, so that a hit does not cover the first word.
    filters.push(`[${voIdx}:a]aresample=48000,aformat=channel_layouts=stereo,apad,asplit[vo][late];[late]atrim=start=0.06,asetpts=PTS-STARTPTS[key]`);
    bedOutput = '[bed];[bed][key]sidechaincompress=threshold=0.01:ratio=12:attack=2:release=200[ducked];[ducked][vo]amix=inputs=2:duration=first:normalize=0';
  }

  const filterComplex = [
    ...filters,
    `${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=first:dropout_transition=0:normalize=0${bedOutput ?? ''},alimiter=limit=0.92[mixed]`,
  ].join(';');

  execFileSync(
    'ffmpeg',
    ['-y', ...inputs, '-filter_complex', filterComplex, '-map', '[mixed]', '-t', durationSec, '-ar', '48000', '-ac', '2', rawPath],
    { stdio: 'pipe' }
  );

  // One pass of loudnorm misses the target by 2 to 3 LU on short, sparse hits, and it lifts the silences.
  // So the whole track gets one gain into a limiter, corrected until it measures right.
  let gainDb = TARGET_LUFS - measureLevels(rawPath).lufs;
  let levels;
  for (let pass = 0; pass < 6; pass++) {
    execFileSync(
      'ffmpeg',
      ['-y', '-i', rawPath, '-af', `volume=${gainDb.toFixed(2)}dB,aresample=192000,alimiter=limit=0.8:level=false,aresample=48000`, '-ac', '2', outWavPath],
      { stdio: 'pipe' }
    );
    levels = measureLevels(outWavPath);
    if (Math.abs(TARGET_LUFS - levels.lufs) <= 0.3) break;
    gainDb += TARGET_LUFS - levels.lufs;
  }

  const { peakDb: maxVolumeDb, meanDb: meanVolumeDb, lufs } = levels;
  if (maxVolumeDb > MAX_PEAK_DB) {
    throw new Error(`Audio clipping detected (${maxVolumeDb} dB > ${MAX_PEAK_DB} dB) in ${outWavPath}`);
  }

  return { maxVolumeDb, meanVolumeDb, lufs, targetLufs: TARGET_LUFS };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await ensureAudioStems({ force: process.argv.includes('--force') });
}
