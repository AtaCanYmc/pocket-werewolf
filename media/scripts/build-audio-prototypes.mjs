import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ensureAudioStems } from './audio.mjs';
import { AUDIO_SFX_DIR, CACHE_DIR, REPO_ROOT } from './hash.mjs';
import { MAX_PEAK_DB, measureLevels } from './measure.mjs';

const RAW_DIR = join(CACHE_DIR, 'audio', 'raw');
const PROTO_DIR = join(CACHE_DIR, 'audio', 'prototype');
const CAND_DIR = join(PROTO_DIR, 'candidates');
const DOCS_AUDIO_DIR = join(REPO_ROOT, 'docs', 'audio');

const MANIFEST_PATH = join(DOCS_AUDIO_DIR, 'AUDIO_MANIFEST.json');
const GENERATED_AT = new Date().toISOString();

/** Verified CC0 1.0 raw recordings fetched via sfx-sources (--license cc0). */
const RAW_SOURCES = {
  wood_click: { fsId: '321083', prefix: 'fs_321083_', title: 'Wooden Click', license: 'CC0 1.0', url: 'https://freesound.org/s/321083/' },
  door_unlock: { fsId: '422852', prefix: 'fs_422852_', title: 'Door_Unlocking.wav', license: 'CC0 1.0', url: 'https://freesound.org/s/422852/' },
  metal_gate: { fsId: '106116', prefix: 'fs_106116_', title: 'metalgate.wav', license: 'CC0 1.0', url: 'https://freesound.org/s/106116/' },
  page_turn: { fsId: '136778', prefix: 'fs_136778_', title: 'Page Turn', license: 'CC0 1.0', url: 'https://freesound.org/s/136778/' },
  sketchbook_flip: { fsId: '320148', prefix: 'fs_320148_', title: 'Paper Sketchbook Page Flips 1', license: 'CC0 1.0', url: 'https://freesound.org/s/320148/' },
  paper_tear: { fsId: '181773', prefix: 'fs_181773_', title: 'tearing paper4.wav', license: 'CC0 1.0', url: 'https://freesound.org/s/181773/' },
  paper_rip: { fsId: '535361', prefix: 'fs_535361_', title: 'Paper Ripping', license: 'CC0 1.0', url: 'https://freesound.org/s/535361/' },
  door_knock: { fsId: '268500', prefix: 'fs_268500_', title: 'door_knock.wav', license: 'CC0 1.0', url: 'https://freesound.org/s/268500/' },
  door_knock2: { fsId: '244325', prefix: 'fs_244325_', title: 'Knock_on_door.wav', license: 'CC0 1.0', url: 'https://freesound.org/s/244325/' },
  wood_thud: { fsId: '447922', prefix: 'fs_447922_', title: 'Thud on wooden floor', license: 'CC0 1.0', url: 'https://freesound.org/s/447922/' },
  door_rattle: { fsId: '347142', prefix: 'fs_347142_', title: 'Knocking_on_Door_Rattle_knob.wav', license: 'CC0 1.0', url: 'https://freesound.org/s/347142/' },
  frame_drum: { fsId: '345636', prefix: 'fs_345636_', title: 'Frame drum_oneshot_RAW_13.wav', license: 'CC0 1.0', url: 'https://freesound.org/s/345636/' },
  bass_boom: { fsId: '268084', prefix: 'fs_268084_', title: 'Bass Boom', license: 'CC0 1.0', url: 'https://freesound.org/s/268084/' },
  solitary_wolf: { fsId: '500646', prefix: 'fs_500646_', title: 'Cooper Creek solitary wolf howl very clear.wav', license: 'CC0 1.0', url: 'https://freesound.org/s/500646/' },
  distant_wolves: { fsId: '753896', prefix: 'fs_753896_', title: 'Adult and young wolves howling far away', license: 'CC0 1.0', url: 'https://freesound.org/s/753896/' },
  hand_bell: { fsId: '200318', prefix: 'fs_200318_', title: 'Hand Bell.wav', license: 'CC0 1.0', url: 'https://freesound.org/s/200318/' },
  small_bell: { fsId: '503134', prefix: 'fs_503134_', title: 'Small Bell Ringing.wav', license: 'CC0 1.0', url: 'https://freesound.org/s/503134/' },
  cathedral_bell: { fsId: '139110', prefix: 'fs_139110_', title: 'Largest bell ringing at Notre Dame', license: 'CC0 1.0', url: 'https://freesound.org/s/139110/' },
};

function findRawFile(prefix) {
  const files = readdirSync(RAW_DIR);
  const match = files.find(f => f.startsWith(prefix));
  if (!match) throw new Error(`Missing raw CC0 file with prefix ${prefix} in ${RAW_DIR}`);
  return join(RAW_DIR, match);
}

function sha256File(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

function measureAudio(wavPath) {
  const durStr = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', wavPath],
    { encoding: 'utf8' }
  ).trim();
  const durationSec = Number(Number(durStr).toFixed(3));

  const levels = measureLevels(wavPath);

  // Estimate 96 kbps mono AAC (.m4a) PWA footprint
  const m4aTmp = wavPath.replace(/\.wav$/, '.tmp.m4a');
  execFileSync('ffmpeg', ['-y', '-i', wavPath, '-ac', '1', '-c:a', 'aac', '-b:a', '96k', m4aTmp], { stdio: 'pipe' });
  const estimatedM4aBytes = statSync(m4aTmp).size;
  const wavBytes = statSync(wavPath).size;

  return { durationSec, ...levels, wavBytes, estimatedM4aBytes };
}

/**
 * Renders a layered Foley recipe with FFmpeg, aiming at -16 LUFS (TP <= -1.5 dBTP). A short
 * clip with a sharp attack can stay quieter: the Audio Studio evens out the rest on playback.
 */
function renderRecipe(id, durationSec, layers, rawPaths) {
  const outWav = join(CAND_DIR, `${id}.wav`);
  const rawMix = join(CAND_DIR, `${id}.raw.wav`);
  const inputs = ['-f', 'lavfi', '-t', String(durationSec), '-i', 'anullsrc=r=48000:cl=stereo'];
  const filters = [];
  const labels = ['[0:a]'];

  layers.forEach((layer, idx) => {
    const file = rawPaths[layer.source];
    if (!file) throw new Error(`Unknown source key: ${layer.source}`);
    inputs.push('-i', file);
    const i = idx + 1;
    const chain = [];
    if (layer.trimStart != null || layer.trimEnd != null) {
      const start = layer.trimStart ?? 0;
      const end = layer.trimEnd != null ? `:end=${layer.trimEnd}` : '';
      chain.push(`atrim=start=${start}${end},asetpts=PTS-STARTPTS`);
    }
    if (layer.rate && layer.rate !== 1) {
      chain.push(`asetrate=48000*${layer.rate},aresample=48000`);
    } else {
      chain.push('aresample=48000');
    }
    if (layer.hp) chain.push(`highpass=f=${layer.hp}`);
    if (layer.lp) chain.push(`lowpass=f=${layer.lp}`);
    if (layer.eq) chain.push(layer.eq);
    if (layer.fadeIn) chain.push(`afade=t=in:st=0:d=${layer.fadeIn}`);
    if (layer.fadeOutStart != null && layer.fadeOutDur) {
      chain.push(`afade=t=out:st=${layer.fadeOutStart}:d=${layer.fadeOutDur}`);
    }
    chain.push(`volume=${layer.gain ?? 1.0}`);
    const delayMs = Math.round((layer.at ?? 0) * 1000);
    if (delayMs > 0) chain.push(`adelay=${delayMs}|${delayMs}`);
    filters.push(`[${i}:a]${chain.join(',')}[l${i}]`);
    labels.push(`[l${i}]`);
  });

  const tailFadeStart = Math.max(0.02, durationSec - 0.04);
  const filterComplex = [
    ...filters,
    `${labels.join('')}amix=inputs=${labels.length}:duration=first:dropout_transition=0:normalize=0,afade=t=in:st=0:d=0.005,afade=t=out:st=${tailFadeStart.toFixed(3)}:d=0.04,alimiter=limit=0.89[out]`,
  ].join(';');

  execFileSync('ffmpeg', ['-y', ...inputs, '-filter_complex', filterComplex, '-map', '[out]', '-t', String(durationSec), '-ar', '48000', '-ac', '2', rawMix], { stdio: 'pipe' });
  execFileSync('ffmpeg', ['-y', '-i', rawMix, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s24le', outWav], { stdio: 'pipe' });

  const stats = measureAudio(outWav);
  if (stats.peakDb > MAX_PEAK_DB) {
    throw new Error(`Clipping detected on ${id}: peak ${stats.peakDb} dB`);
  }
  return { outWav, stats };
}

const CATEGORIES = [
  {
    id: 'ui_wood_tap',
    name: 'Wooden UI Click',
    currentSound: 'tap',
    previewCapture: 'phone-night-wolf',
    privacyCritical: true,
    candidates: [
      {
        id: 'ui_wood_tap_a',
        label: 'A · Dry Hardwood Click',
        recipeNote: 'Single clean hardwood click trimmed tight (95 ms, HPF 160 Hz)',
        durationSec: 0.12,
        layers: [{ source: 'wood_click', trimStart: 0, trimEnd: 0.11, hp: 160, gain: 1.0 }],
      },
      {
        id: 'ui_wood_tap_b',
        label: 'B · Printing Block Tap',
        recipeNote: 'Short oak door knock transient pitched up slightly (130 ms)',
        durationSec: 0.14,
        layers: [{ source: 'door_knock2', trimStart: 0.05, trimEnd: 0.18, rate: 1.25, hp: 180, lp: 4200, gain: 1.0 }],
      },
      {
        id: 'ui_wood_tap_c',
        label: 'C · Muted Wood Thock',
        recipeNote: 'Warm low-key wood thud trimmed short for discreet night tapping (120 ms)',
        durationSec: 0.13,
        layers: [{ source: 'wood_thud', trimStart: 0.0, trimEnd: 0.12, rate: 1.35, hp: 140, lp: 2800, gain: 0.9 }],
      },
    ],
  },
  {
    id: 'role_page_turn',
    name: 'Parchment Role Reveal',
    currentSound: 'tap',
    previewCapture: 'phone-role-seer',
    privacyCritical: true,
    candidates: [
      {
        id: 'role_page_turn_a',
        label: 'A · Heavy Rag Page Turn',
        recipeNote: 'Crisp single thick almanac page turn (420 ms, HPF 180 Hz)',
        durationSec: 0.45,
        layers: [{ source: 'page_turn', trimStart: 0.15, trimEnd: 0.58, hp: 180, lp: 7500, gain: 1.0 }],
      },
      {
        id: 'role_page_turn_b',
        label: 'B · Almanac Flip + Soft Wood Settle',
        recipeNote: 'Sketchbook page flip layered with quiet hardwood settle at 240 ms',
        durationSec: 0.48,
        layers: [
          { source: 'sketchbook_flip', trimStart: 0.2, trimEnd: 0.65, hp: 200, lp: 7000, gain: 0.9 },
          { source: 'wood_click', trimStart: 0, trimEnd: 0.1, at: 0.24, hp: 180, lp: 2400, gain: 0.45 },
        ],
      },
      {
        id: 'role_page_turn_c',
        label: 'C · Dry Parchment Slide',
        recipeNote: 'Subtle crisp paper turn with warmer low-pass for quiet table play',
        durationSec: 0.42,
        layers: [{ source: 'page_turn', trimStart: 0.2, trimEnd: 0.6, rate: 0.92, hp: 160, lp: 5200, gain: 0.9 }],
      },
    ],
  },
  {
    id: 'night_transition',
    name: 'Night Transition',
    currentSound: 'night',
    previewCapture: 'phone-night-wolf',
    privacyCritical: false,
    candidates: [
      {
        id: 'night_transition_a',
        label: 'A · Oak Door + Iron Latch + Frame Drum',
        recipeNote: '3-layer Foley: heavy wood knock (0s), iron door unlock/bolt (0.14s), muted frame drum tail (0.06s)',
        durationSec: 1.1,
        layers: [
          { source: 'door_knock', trimStart: 0.05, trimEnd: 0.65, hp: 60, lp: 3800, gain: 0.95 },
          { source: 'door_unlock', trimStart: 0.0, trimEnd: 0.45, at: 0.14, hp: 260, lp: 6500, gain: 0.7 },
          { source: 'frame_drum', trimStart: 0.0, trimEnd: 1.0, at: 0.06, rate: 0.85, hp: 45, lp: 900, gain: 0.6 },
        ],
      },
      {
        id: 'night_transition_b',
        label: 'B · Heavy Knock + Iron Gate Bolt',
        recipeNote: 'Minimal eerie 2-layer: deep oak knock + dry metal gate latch',
        durationSec: 0.95,
        layers: [
          { source: 'door_knock2', trimStart: 0.04, trimEnd: 0.65, rate: 0.88, hp: 70, gain: 1.0 },
          { source: 'metal_gate', trimStart: 0.1, trimEnd: 0.7, at: 0.22, hp: 300, lp: 5500, gain: 0.55 },
        ],
      },
      {
        id: 'night_transition_c',
        label: 'C · Door Rattle & Deep Wood Shut',
        recipeNote: 'Wood thud + subtle doorknob rattle resonance (1.0s)',
        durationSec: 1.05,
        layers: [
          { source: 'wood_thud', trimStart: 0.0, trimEnd: 0.4, rate: 0.8, hp: 55, gain: 1.0 },
          { source: 'door_rattle', trimStart: 0.1, trimEnd: 0.95, at: 0.08, hp: 180, lp: 4500, gain: 0.65 },
        ],
      },
    ],
  },
  {
    id: 'dawn_transition',
    name: 'Dawn Transition',
    currentSound: 'dawn',
    previewCapture: 'phone-dawn',
    privacyCritical: false,
    candidates: [
      {
        id: 'dawn_transition_a',
        label: 'A · Watchman Double Hardwood Knock',
        recipeNote: 'Two crisp rising hardwood knocks (0s, 0.21s) echoing the original dawn rhythm',
        durationSec: 0.9,
        layers: [
          { source: 'door_knock2', trimStart: 0.04, trimEnd: 0.35, rate: 1.08, hp: 140, gain: 0.95 },
          { source: 'door_knock2', trimStart: 0.04, trimEnd: 0.45, at: 0.21, rate: 1.18, hp: 140, gain: 1.0 },
        ],
      },
      {
        id: 'dawn_transition_b',
        label: 'B · Latch Open + Soft Antique Bell',
        recipeNote: 'Morning iron latch release (0s) into single gentle small bell chime (0.18s)',
        durationSec: 1.2,
        layers: [
          { source: 'door_unlock', trimStart: 0.0, trimEnd: 0.35, hp: 220, gain: 0.75 },
          { source: 'small_bell', trimStart: 0.1, trimEnd: 1.05, at: 0.18, hp: 300, lp: 7000, fadeOutStart: 0.65, fadeOutDur: 0.3, gain: 0.8 },
        ],
      },
      {
        id: 'dawn_transition_c',
        label: 'C · Three-Tap Watchman Clapper',
        recipeNote: 'Three dry wood clicks brightening slightly on the final strike',
        durationSec: 0.95,
        layers: [
          { source: 'wood_click', trimStart: 0, trimEnd: 0.12, at: 0.0, rate: 0.95, hp: 150, gain: 0.85 },
          { source: 'wood_click', trimStart: 0, trimEnd: 0.12, at: 0.14, rate: 1.05, hp: 150, gain: 0.95 },
          { source: 'door_knock2', trimStart: 0.04, trimEnd: 0.4, at: 0.28, rate: 1.2, hp: 160, gain: 1.0 },
        ],
      },
    ],
  },
  {
    id: 'execution_impact',
    name: 'Execution / Death Impact',
    currentSound: 'death',
    previewCapture: 'phone-voting',
    privacyCritical: false,
    candidates: [
      {
        id: 'execution_impact_a',
        label: 'A · Frame Drum + Hardwood Stamp + Iron',
        recipeNote: '3-layer Foley: taut frame drum body + sharp wood snap (phone clarity) + subtle iron latch ring',
        durationSec: 1.6,
        layers: [
          { source: 'frame_drum', trimStart: 0.0, trimEnd: 1.55, hp: 40, gain: 1.0 },
          { source: 'wood_thud', trimStart: 0.0, trimEnd: 0.35, hp: 220, lp: 4500, gain: 0.75 },
          { source: 'metal_gate', trimStart: 0.05, trimEnd: 0.6, at: 0.02, hp: 400, lp: 5000, gain: 0.3 },
        ],
      },
      {
        id: 'execution_impact_b',
        label: 'B · Pure Deep Frame Drum Toll',
        recipeNote: 'Unadulterated single raw frame drum strike with natural skin decay',
        durationSec: 1.65,
        layers: [{ source: 'frame_drum', trimStart: 0.0, trimEnd: 1.6, rate: 0.92, hp: 38, gain: 1.0 }],
      },
      {
        id: 'execution_impact_c',
        label: 'C · Wood Block + Cathedral Bell Toll',
        recipeNote: 'Heavy wood block strike layered with dark distant Notre Dame bell overtone',
        durationSec: 1.8,
        layers: [
          { source: 'wood_thud', trimStart: 0.0, trimEnd: 0.4, rate: 0.85, hp: 80, gain: 0.95 },
          { source: 'cathedral_bell', trimStart: 0.3, trimEnd: 2.0, at: 0.04, hp: 100, lp: 3200, fadeOutStart: 1.2, fadeOutDur: 0.5, gain: 0.7 },
        ],
      },
    ],
  },
  {
    id: 'wolf_victory',
    name: 'Wolf Victory',
    currentSound: 'wolves',
    previewCapture: 'phone-end',
    privacyCritical: false,
    candidates: [
      {
        id: 'wolf_victory_a',
        label: 'A · Solitary Wild Wolf (Cooper Creek)',
        recipeNote: 'Clean field recording of solitary wild wolf howl + subtle low frame drum bed',
        durationSec: 2.8,
        layers: [
          { source: 'solitary_wolf', trimStart: 1.2, trimEnd: 3.9, hp: 140, lp: 6500, fadeIn: 0.08, fadeOutStart: 2.2, fadeOutDur: 0.5, gain: 1.0 },
          { source: 'frame_drum', trimStart: 0.0, trimEnd: 1.6, at: 0.0, rate: 0.82, hp: 40, lp: 600, gain: 0.45 },
        ],
      },
      {
        id: 'wolf_victory_b',
        label: 'B · Distant Pack Howl',
        recipeNote: 'Real distant wolves howling in chorus (3.0s, natural outdoor air)',
        durationSec: 3.0,
        layers: [
          { source: 'distant_wolves', trimStart: 0.2, trimEnd: 3.15, hp: 160, lp: 6800, fadeIn: 0.08, fadeOutStart: 2.4, fadeOutDur: 0.55, gain: 1.0 },
        ],
      },
      {
        id: 'wolf_victory_c',
        label: 'C · Oak Door Slam into Solitary Wolf',
        recipeNote: 'Heavy oak door/drum hit (0s) opening into solitary wild wolf howl (0.35s)',
        durationSec: 3.0,
        layers: [
          { source: 'frame_drum', trimStart: 0.0, trimEnd: 1.2, rate: 0.85, hp: 45, gain: 0.8 },
          { source: 'solitary_wolf', trimStart: 1.2, trimEnd: 3.8, at: 0.35, hp: 150, lp: 6500, fadeIn: 0.06, fadeOutStart: 2.1, fadeOutDur: 0.5, gain: 1.0 },
        ],
      },
    ],
  },
  {
    id: 'village_victory',
    name: 'Village Victory',
    currentSound: 'village',
    previewCapture: 'phone-end',
    privacyCritical: false,
    candidates: [
      {
        id: 'village_victory_a',
        label: 'A · Antique Hand Bell Rising Triad',
        recipeNote: 'Real antique hand bell resampled into warm ascending 3-note triad (root, M3, P5)',
        durationSec: 2.2,
        layers: [
          { source: 'hand_bell', trimStart: 0.1, trimEnd: 1.3, at: 0.0, rate: 1.0, hp: 220, lp: 7000, fadeOutStart: 0.8, fadeOutDur: 0.4, gain: 0.8 },
          { source: 'hand_bell', trimStart: 0.1, trimEnd: 1.3, at: 0.22, rate: 1.2599, hp: 220, lp: 7000, fadeOutStart: 0.8, fadeOutDur: 0.4, gain: 0.85 },
          { source: 'hand_bell', trimStart: 0.1, trimEnd: 1.5, at: 0.44, rate: 1.4983, hp: 220, lp: 7000, fadeOutStart: 1.0, fadeOutDur: 0.5, gain: 0.95 },
        ],
      },
      {
        id: 'village_victory_b',
        label: 'B · Dawn Knocks + Small Bell Relief',
        recipeNote: 'Two warm wood knocks opening into a bright small brass bell shimmer',
        durationSec: 2.1,
        layers: [
          { source: 'door_knock2', trimStart: 0.04, trimEnd: 0.3, at: 0.0, rate: 1.1, hp: 150, gain: 0.7 },
          { source: 'small_bell', trimStart: 0.15, trimEnd: 1.85, at: 0.2, hp: 260, lp: 7500, fadeOutStart: 1.2, fadeOutDur: 0.55, gain: 0.95 },
        ],
      },
      {
        id: 'village_victory_c',
        label: 'C · Warm Cathedral Dawn Chord',
        recipeNote: 'Distant cathedral bell + bright hand bell octave overtone',
        durationSec: 2.3,
        layers: [
          { source: 'cathedral_bell', trimStart: 0.25, trimEnd: 2.2, at: 0.0, rate: 1.12, hp: 120, lp: 4500, fadeOutStart: 1.5, fadeOutDur: 0.65, gain: 0.75 },
          { source: 'hand_bell', trimStart: 0.1, trimEnd: 1.6, at: 0.3, rate: 1.33, hp: 260, lp: 7000, fadeOutStart: 1.0, fadeOutDur: 0.5, gain: 0.85 },
        ],
      },
    ],
  },
  {
    id: 'solo_toll',
    name: 'Solo Victory / Draw',
    currentSound: 'alone',
    previewCapture: 'phone-end',
    privacyCritical: false,
    candidates: [
      {
        id: 'solo_toll_a',
        label: 'A · Single Cathedral Bell',
        recipeNote: 'One distant Notre Dame toll that nobody answers (2.0s)',
        durationSec: 2.0,
        layers: [
          { source: 'cathedral_bell', trimStart: 0.25, trimEnd: 2.25, hp: 120, lp: 3600, fadeIn: 0.01, fadeOutStart: 1.4, fadeOutDur: 0.6, gain: 1.0 },
        ],
      },
      {
        id: 'solo_toll_b',
        label: 'B · Frame Drum under a Dark Bell',
        recipeNote: 'Muted frame drum beat (0s) under a slowed, darker cathedral toll (0.12s)',
        durationSec: 2.4,
        layers: [
          { source: 'frame_drum', trimStart: 0.0, trimEnd: 1.6, rate: 0.85, hp: 45, lp: 900, gain: 0.7 },
          { source: 'cathedral_bell', trimStart: 0.25, trimEnd: 2.2, at: 0.12, rate: 0.86, hp: 90, lp: 2800, fadeOutStart: 1.5, fadeOutDur: 0.7, gain: 0.85 },
        ],
      },
      {
        id: 'solo_toll_c',
        label: 'C · Falling Hand Bells',
        recipeNote: 'Two antique hand bell strikes, the second one lower (0s, 0.42s), like the falling chime of the original',
        durationSec: 2.3,
        layers: [
          { source: 'hand_bell', trimStart: 0.1, trimEnd: 1.4, hp: 200, lp: 5500, fadeOutStart: 0.8, fadeOutDur: 0.5, gain: 0.75 },
          { source: 'hand_bell', trimStart: 0.1, trimEnd: 1.6, at: 0.42, rate: 0.7937, hp: 180, lp: 4500, fadeOutStart: 1.1, fadeOutDur: 0.7, gain: 0.9 },
        ],
      },
    ],
  },
  {
    id: 'woodcut_transition',
    name: 'Cinematic Woodcut Transition',
    currentSound: 'call',
    previewCapture: 'tv-lobby',
    privacyCritical: false,
    candidates: [
      {
        id: 'woodcut_transition_a',
        label: 'A · Knife on Rag Paper + Press Stamp',
        recipeNote: '2-layer Foley synced to 4-step KnifeWipe: crisp paper tear (0s) + wood stamp (0.16s)',
        durationSec: 0.45,
        layers: [
          { source: 'paper_tear', trimStart: 0.05, trimEnd: 0.35, hp: 260, lp: 8500, gain: 0.95 },
          { source: 'wood_thud', trimStart: 0.0, trimEnd: 0.24, at: 0.16, rate: 1.15, hp: 120, gain: 0.9 },
        ],
      },
      {
        id: 'woodcut_transition_b',
        label: 'B · Fast Almanac Page Whip + Desk Hit',
        recipeNote: 'Snappy page rip + crisp hardwood click stop (0.40s)',
        durationSec: 0.42,
        layers: [
          { source: 'paper_rip', trimStart: 0.05, trimEnd: 0.32, hp: 280, lp: 8000, gain: 0.9 },
          { source: 'door_knock2', trimStart: 0.04, trimEnd: 0.24, at: 0.15, rate: 1.1, hp: 140, gain: 0.85 },
        ],
      },
      {
        id: 'woodcut_transition_c',
        label: 'C · Iron Latch Scrape + Wood Stop',
        recipeNote: 'Metallic press latch snap into low wood thud (0.45s)',
        durationSec: 0.45,
        layers: [
          { source: 'door_unlock', trimStart: 0.0, trimEnd: 0.3, hp: 300, gain: 0.8 },
          { source: 'wood_thud', trimStart: 0.0, trimEnd: 0.26, at: 0.14, rate: 0.95, hp: 90, gain: 0.95 },
        ],
      },
    ],
  },
  {
    id: 'sonic_logo',
    name: 'Pocket Werewolf Sonic Logo',
    currentSound: 'wolves',
    previewCapture: 'phone-menu',
    privacyCritical: false,
    candidates: [
      {
        id: 'sonic_logo_a',
        label: 'A · Almanac Page, Drum & Solitary Wolf',
        recipeNote: 'Rag page turn (0s) -> 0.22s silence -> oak knock + frame drum (0.48s) -> wild solitary wolf howl (0.72s–2.65s)',
        durationSec: 2.7,
        layers: [
          { source: 'page_turn', trimStart: 0.15, trimEnd: 0.45, at: 0.0, hp: 200, lp: 7000, gain: 0.85 },
          { source: 'door_knock', trimStart: 0.05, trimEnd: 0.5, at: 0.48, hp: 90, gain: 0.9 },
          { source: 'frame_drum', trimStart: 0.0, trimEnd: 1.5, at: 0.48, rate: 0.85, hp: 40, gain: 0.85 },
          { source: 'solitary_wolf', trimStart: 1.2, trimEnd: 3.1, at: 0.72, hp: 150, lp: 6500, fadeIn: 0.06, fadeOutStart: 1.45, fadeOutDur: 0.45, gain: 0.95 },
        ],
      },
      {
        id: 'sonic_logo_b',
        label: 'B · Watchman Stamp & Distant Pack',
        recipeNote: 'Two hardwood knocks (0s, 0.14s) -> iron latch lock (0.42s) -> distant pack howl + drum tail (0.58s–2.65s)',
        durationSec: 2.7,
        layers: [
          { source: 'wood_click', trimStart: 0, trimEnd: 0.11, at: 0.0, hp: 160, gain: 0.85 },
          { source: 'wood_click', trimStart: 0, trimEnd: 0.11, at: 0.14, rate: 1.08, hp: 160, gain: 0.9 },
          { source: 'door_unlock', trimStart: 0.0, trimEnd: 0.35, at: 0.42, hp: 260, gain: 0.8 },
          { source: 'frame_drum', trimStart: 0.0, trimEnd: 1.4, at: 0.56, rate: 0.88, hp: 42, gain: 0.7 },
          { source: 'distant_wolves', trimStart: 0.3, trimEnd: 2.35, at: 0.58, hp: 160, lp: 6500, fadeIn: 0.08, fadeOutStart: 1.55, fadeOutDur: 0.48, gain: 0.95 },
        ],
      },
      {
        id: 'sonic_logo_c',
        label: 'C · Woodcut Blade, Drum & Dark Bell',
        recipeNote: 'Paper/blade slice (0s) -> deep frame drum toll (0.34s) -> cathedral bell overtone + faint wolf trail (0.56s–2.7s)',
        durationSec: 2.75,
        layers: [
          { source: 'paper_tear', trimStart: 0.05, trimEnd: 0.34, at: 0.0, hp: 280, lp: 8000, gain: 0.85 },
          { source: 'frame_drum', trimStart: 0.0, trimEnd: 1.6, at: 0.34, rate: 0.84, hp: 40, gain: 0.95 },
          { source: 'cathedral_bell', trimStart: 0.3, trimEnd: 2.2, at: 0.56, hp: 120, lp: 3600, fadeOutStart: 1.35, fadeOutDur: 0.55, gain: 0.55 },
          { source: 'solitary_wolf', trimStart: 1.4, trimEnd: 3.3, at: 0.65, hp: 180, lp: 5800, fadeIn: 0.12, fadeOutStart: 1.4, fadeOutDur: 0.5, gain: 0.75 },
        ],
      },
    ],
  },
];

mkdirSync(CAND_DIR, { recursive: true });
mkdirSync(DOCS_AUDIO_DIR, { recursive: true });

await ensureAudioStems();

const previous = existsSync(MANIFEST_PATH) ? JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')) : {};
const rawPaths = {};
const rawManifest = {};
for (const [key, info] of Object.entries(RAW_SOURCES)) {
  const filePath = findRawFile(info.prefix);
  rawPaths[key] = filePath;
  rawManifest[key] = {
    ...info,
    tier: 'game_cc0',
    downloadedAt: previous.rawSources?.[key]?.downloadedAt ?? statSync(filePath).mtime.toISOString(),
    sha256: sha256File(filePath),
  };
}

const catalog = { generatedAt: GENERATED_AT, targetLufs: -16, categories: [] };
for (const cat of CATEGORIES) {
  const renderedCandidates = [];
  for (const cand of cat.candidates) {
    const { outWav, stats } = renderRecipe(cand.id, cand.durationSec, cand.layers, rawPaths);
    const sourceKeys = [...new Set(cand.layers.map(l => l.source))];
    renderedCandidates.push({
      id: cand.id,
      label: cand.label,
      file: `/audio-proto/candidates/${cand.id}.wav`,
      recipeNote: cand.recipeNote,
      ...stats,
      sha256: sha256File(outWav),
      license: 'CC0 1.0',
      sources: sourceKeys.map(k => ({
        key: k,
        title: rawManifest[k].title,
        url: rawManifest[k].url,
        license: rawManifest[k].license,
      })),
    });
  }
  catalog.categories.push({
    id: cat.id,
    name: cat.name,
    currentSound: cat.currentSound,
    currentLevels: measureLevels(join(AUDIO_SFX_DIR, `${cat.currentSound}.wav`)),
    previewCapture: cat.previewCapture,
    privacyCritical: cat.privacyCritical,
    candidates: renderedCandidates,
  });
  console.log(`[proto-audio] Built ${cat.id} (${renderedCandidates.length} candidates)`);
}

writeFileSync(join(PROTO_DIR, 'catalog.json'), JSON.stringify(catalog, null, 2));
writeFileSync(
  MANIFEST_PATH,
  JSON.stringify({ ...previous, generatedAt: GENERATED_AT, licensePolicy: 'CC0 1.0 / Public Domain only for in-game assets', rawSources: rawManifest, prototypeCategories: catalog.categories }, null, 2)
);
console.log(`[proto-audio] Wrote catalog.json and docs/audio/AUDIO_MANIFEST.json (${CATEGORIES.length * 3} candidates, 0 clipping)`);
