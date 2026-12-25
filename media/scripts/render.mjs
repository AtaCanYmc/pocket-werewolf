import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';
import { ensureAudioStems, mixTrack } from './audio.mjs';
import { ensureCaptures } from './capture.mjs';
import { CACHE_DIR, getAppVersion, getGitSha, MEDIA_DIR, OUT_DIR } from './hash.mjs';
import { resolveVoiceover } from './vo.mjs';

const WORKERS = 4;

function parseArgs(argv) {
  const map = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        map[key] = true;
      } else {
        map[key] = next;
        i++;
      }
    }
  }
  return {
    composition: map.composition || 'launch-trailer',
    format: map.format || '',
    lang: map.lang || 'en',
    role: map.role || 'Jester',
    vo: map.vo || 'none',
    audioMode: map['audio-mode'] || 'organic',
    out: map.out || '',
    stillOnly: Boolean(map['still-only']),
  };
}

function formatSrtTime(sec) {
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const secs = Math.floor(sec % 60);
  const ms = Math.round((sec - Math.floor(sec)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function buildSrt(subtitles, fps) {
  return subtitles
    .map((cue, idx) => `${idx + 1}\n${formatSrtTime(cue.startFrame / fps)} --> ${formatSrtTime(cue.endFrame / fps)}\n${cue.text}\n`)
    .join('\n');
}

async function openPage(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => Boolean(window.__MEDIA_RENDER__));
  // Force-load both latin and latin-ext font subsets before frame 0
  await page.evaluate(async () => {
    await Promise.allSettled([
      document.fonts.load('800 96px "Grenze Gotisch"', 'Pocket Werewolf ğşıİöüçÄÖÜßéè'),
      document.fonts.load('700 36px "Atkinson Hyperlegible"', 'Pocket Werewolf ğşıİöüçÄÖÜßéè'),
      document.fonts.load('400 36px "Atkinson Hyperlegible"', 'Pocket Werewolf ğşıİöüçÄÖÜßéè'),
    ]);
    await document.fonts.ready;
  });
  return page;
}

export async function renderComposition(opts) {
  mkdirSync(OUT_DIR, { recursive: true });
  const captureManifest = await ensureCaptures({ languages: [opts.lang] });
  await ensureAudioStems();

  const viteServer = await createServer({
    configFile: join(MEDIA_DIR, 'vite.config.ts'),
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0, strictPort: false },
  });
  await viteServer.listen();
  const address = viteServer.httpServer.address();

  const qs = new URLSearchParams({
    render: '1',
    composition: opts.composition,
    lang: opts.lang,
    role: opts.role,
    ...(opts.format ? { format: opts.format } : {}),
  });
  const url = `http://127.0.0.1:${address.port}/?${qs.toString()}`;

  // Each frame depends only on its number, so several browsers draw them side by side
  const browsers = await Promise.all(Array.from({ length: WORKERS }, () => chromium.launch({ headless: true })));
  const outName = opts.out || `${opts.composition}-${opts.lang}`;

  try {
    const pages = await Promise.all(browsers.map(browser => openPage(browser, url)));
    const [page] = pages;
    const meta = await page.evaluate(() => window.__MEDIA_RENDER__.getMeta());
    await Promise.all(pages.map(each => each.setViewportSize({ width: meta.width, height: meta.height })));

    // Overflow gate on key frames before rendering
    const sampleFrames = [...new Set([0, meta.thumbnailFrame, Math.floor(meta.totalFrames / 2), meta.totalFrames - 1])];
    for (const f of sampleFrames) {
      await page.evaluate(frame => window.__MEDIA_RENDER__.setFrame(frame), f);
      const check = await page.evaluate(() => window.__MEDIA_RENDER__.checkOverflow());
      if (!check.ok) {
        throw new Error(`Overflow/asset gate failed on ${outName} frame ${f}: ${check.issues.join('; ')}`);
      }
    }

    if (meta.isStills) {
      for (let f = 0; f < meta.totalFrames; f++) {
        await page.evaluate(frame => window.__MEDIA_RENDER__.setFrame(frame), f);
        const check = await page.evaluate(() => window.__MEDIA_RENDER__.checkOverflow());
        if (!check.ok) throw new Error(`Overflow/asset gate failed on ${outName} picture ${f + 1}: ${check.issues.join('; ')}`);
        await page.screenshot({ path: join(OUT_DIR, `${outName}-${f + 1}.jpg`), type: 'jpeg', quality: 95 });
      }
      console.log(`[render] Done: ${outName} (${meta.totalFrames} pictures, ${meta.width}x${meta.height})`);
      return;
    }

    // Export thumbnail still
    await page.evaluate(frame => window.__MEDIA_RENDER__.setFrame(frame), meta.thumbnailFrame);
    const thumbPath = join(OUT_DIR, `${outName}.thumb.jpg`);
    await page.screenshot({ path: thumbPath, type: 'jpeg', quality: 92 });

    // Export SRT subtitles
    const srtPath = join(OUT_DIR, `${outName}.srt`);
    if (meta.subtitles.length > 0) {
      writeFileSync(srtPath, buildSrt(meta.subtitles, meta.fps), 'utf8');
    }

    let audioStats = null;
    const mp4Path = join(OUT_DIR, `${outName}.mp4`);

    if (!opts.stillOnly && meta.totalFrames > 1) {
      const recording = meta.voiceover && join(MEDIA_DIR, 'vo', meta.voiceover);
      if (recording && !existsSync(recording)) {
        throw new Error(`Missing voice recording: ${recording}. See docs/marketing/VOICEOVER_SCRIPTS.md.`);
      }
      const voFile = recording || await resolveVoiceover({
        provider: opts.vo,
        lang: opts.lang,
        clipId: outName,
        text: meta.subtitles.map(s => s.text).join(' '),
      });

      const wavPath = join(CACHE_DIR, 'audio', `${outName}.wav`);
      mkdirSync(join(CACHE_DIR, 'audio'), { recursive: true });
      audioStats = mixTrack({
        totalFrames: meta.totalFrames,
        fps: meta.fps,
        audioCues: meta.audioCues,
        voFile,
        outWavPath: wavPath,
        audioMode: opts.audioMode,
      });

      const ffmpeg = spawn('ffmpeg', [
        '-y',
        '-f', 'image2pipe',
        '-vcodec', 'png',
        '-r', String(meta.fps),
        '-i', 'pipe:0',
        '-i', wavPath,
        '-c:v', 'libx264',
        '-pix_fmt', 'yuv420p',
        '-crf', '18',
        '-preset', 'medium',
        '-c:a', 'aac',
        '-b:a', '192k',
        '-movflags', '+faststart',
        '-shortest',
        mp4Path,
      ], { stdio: ['pipe', 'ignore', 'pipe'] });

      let ffmpegErr = '';
      ffmpeg.stderr.on('data', chunk => { ffmpegErr += chunk.toString(); });

      for (let f = 0; f < meta.totalFrames; f += pages.length) {
        const shots = await Promise.all(pages.slice(0, meta.totalFrames - f).map(async (each, i) => {
          await each.evaluate(frame => window.__MEDIA_RENDER__.setFrame(frame), f + i);
          return each.screenshot({ type: 'png' });
        }));
        for (const buf of shots) {
          if (!ffmpeg.stdin.write(buf)) await once(ffmpeg.stdin, 'drain');
        }
      }
      ffmpeg.stdin.end();
      const [code] = await once(ffmpeg, 'close');
      if (code !== 0) {
        throw new Error(`ffmpeg exited with code ${code}: ${ffmpegErr.slice(-500)}`);
      }
    }

    const manifest = {
      outName,
      gitSha: getGitSha(),
      appVersion: getAppVersion(),
      captureHash: captureManifest.captureHash,
      composition: opts.composition,
      format: opts.format || `${meta.width}x${meta.height}`,
      lang: opts.lang,
        role: opts.role,
      fps: meta.fps,
      totalFrames: meta.totalFrames,
      durationSec: Number((meta.totalFrames / meta.fps).toFixed(2)),
      width: meta.width,
      height: meta.height,
      audioStats,
      voProvider: meta.voiceover ? 'recorded' : opts.vo,
      outputs: {
        mp4: opts.stillOnly ? null : `${outName}.mp4`,
        srt: meta.subtitles.length > 0 ? `${outName}.srt` : null,
        thumb: `${outName}.thumb.jpg`,
      },
      renderedAt: new Date().toISOString(),
    };
    writeFileSync(join(OUT_DIR, `${outName}.manifest.json`), JSON.stringify(manifest, null, 2));
    console.log(`[render] Done: ${outName} (${manifest.durationSec}s, ${meta.width}x${meta.height})`);
    return manifest;
  } finally {
    await Promise.all(browsers.map(browser => browser.close()));
    await viteServer.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const opts = parseArgs(process.argv.slice(2));
  await renderComposition(opts);
}
