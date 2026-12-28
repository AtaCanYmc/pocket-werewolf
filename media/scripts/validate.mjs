import { chromium } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';
import { ensureCaptures } from './capture.mjs';
import { CAPTURES_DIR, getCaptureHash, MEDIA_DIR, REPO_ROOT } from './hash.mjs';

const MATRIX = [
  { composition: 'launch-trailer', langs: ['en', 'tr', 'de'] },
  { composition: 'vertical-trailer-15', langs: ['en', 'tr', 'de'] },
  { composition: 'night-math', langs: ['en', 'tr', 'de'] },
  { composition: 'role-spotlight', role: 'Jester', langs: ['en', 'tr', 'de'] },
  { composition: 'role-spotlight', role: 'WhiteWolf', langs: ['en', 'tr', 'de'] },
  { composition: 'reel-types', langs: ['tr'] },
  { composition: 'reel-confession', langs: ['tr'] },
  { composition: 'reel-hunter', langs: ['tr'] },
  { composition: 'reel-ghost', langs: ['tr'] },
  { composition: 'reel-lovers', langs: ['tr'] },
  { composition: 'reel-tells', langs: ['tr'] },
  { composition: 'reel-evening', langs: ['tr'] },
  { composition: 'reel-narrator', langs: ['tr'] },
  { composition: 'reel-story', langs: ['tr'] },
  { composition: 'reel-countdown', langs: ['tr'] },
  { composition: 'reel-tombala', langs: ['tr'] },
  { composition: 'reel-tv', langs: ['tr'] },
  { composition: 'reel-cards', langs: ['tr'] },
  { composition: 'reel-ai', langs: ['tr'] },
  { composition: 'reel-how-to', langs: ['tr'] },
  { composition: 'post-how-to', langs: ['tr'] },
  { composition: 'post-who', langs: ['tr'] },
  { composition: 'post-riddle', langs: ['tr'] },
  { composition: 'post-jester', langs: ['tr'] },
  { composition: 'post-tv', langs: ['tr'] },
  { composition: 'post-decks', langs: ['tr'] },
  { composition: 'post-print', langs: ['tr'] },
  { composition: 'post-plaques', langs: ['tr'] },
  { composition: 'post-bingo', langs: ['tr'] },
  { composition: 'post-dilemma', langs: ['tr'] },
  { composition: 'post-evening', langs: ['tr'] },
  { composition: 'post-suspects', langs: ['tr'] },
  { composition: 'post-roles', langs: ['tr'] },
  { composition: 'post-tips', langs: ['tr'] },
  { composition: 'post-wolf', langs: ['tr'] },
  { composition: 'post-mixups', langs: ['tr'] },
  { composition: 'post-night', langs: ['tr'] },
  { composition: 'post-excuses', langs: ['tr'] },
  { composition: 'post-cover', langs: ['tr'] },
  { composition: 'stories', langs: ['tr'] },
  { composition: 'thumbnail', format: 'thumb-yt', langs: ['en', 'tr', 'de'] },
];

async function runValidation() {
  const errors = [];

  // 1. License & font integrity check
  const requiredLicenses = [
    'public/licenses/OFL-GrenzeGotisch.txt',
    'public/licenses/OFL-AtkinsonHyperlegible.txt',
  ];
  for (const rel of requiredLicenses) {
    if (!existsSync(join(REPO_ROOT, rel))) {
      errors.push(`Missing font license file: ${rel}`);
    }
  }

  // 2. Capture freshness check
  await ensureCaptures({ languages: ['en', 'tr', 'de'] });
  const manifest = JSON.parse(readFileSync(join(CAPTURES_DIR, 'capture-manifest.json'), 'utf8'));
  if (manifest.captureHash !== getCaptureHash()) {
    errors.push('Capture manifest hash does not match current repository UI.');
  }

  // 3. Overflow & broken image checks across EN, TR, DE
  const viteServer = await createServer({
    configFile: join(MEDIA_DIR, 'vite.config.ts'),
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0, strictPort: false },
  });
  await viteServer.listen();
  const address = viteServer.httpServer.address();
  const browser = await chromium.launch({ headless: true });

  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    for (const item of MATRIX) {
      for (const lang of item.langs) {
        const qs = new URLSearchParams({
          render: '1',
          composition: item.composition,
          lang,
          ...(item.role ? { role: item.role } : {}),
          ...(item.format ? { format: item.format } : {}),
        });
        await page.goto(`http://127.0.0.1:${address.port}/?${qs.toString()}`, { waitUntil: 'networkidle' });
        await page.waitForFunction(() => Boolean(window.__MEDIA_RENDER__));
        const meta = await page.evaluate(() => window.__MEDIA_RENDER__.getMeta());
        await page.setViewportSize({ width: meta.width, height: meta.height });
        await page.evaluate(() => document.fonts.ready);

        const checkFrames = meta.isStills ? Array.from({ length: meta.totalFrames }, (_, f) => f) : [...new Set([0, 95, Math.floor(meta.totalFrames / 2), meta.thumbnailFrame, meta.totalFrames - 1, ...meta.subtitles.map(s => s.startFrame + 10)].filter(f => f < meta.totalFrames))];
        for (const f of checkFrames) {
          await page.evaluate(frame => window.__MEDIA_RENDER__.setFrame(frame), f);
          const result = await page.evaluate(() => window.__MEDIA_RENDER__.checkOverflow());
          if (!result.ok) {
            errors.push(`[${item.composition}/${lang}/f${f}] ${result.issues.join('; ')}`);
          }
        }
      }
    }
  } finally {
    await browser.close();
    await viteServer.close();
  }

  // 4. Production bundle isolation check (if dist/ exists)
  const distDir = join(REPO_ROOT, 'dist');
  if (existsSync(distDir)) {
    const distEntries = readdirSync(distDir);
    if (distEntries.some(name => name.includes('media') || name.includes('trailer'))) {
      errors.push('Production dist/ appears to contain media artifacts.');
    }
  }

  if (errors.length > 0) {
    console.error('[validate] FAILED:\n' + errors.map(e => `  - ${e}`).join('\n'));
    process.exit(1);
  }
  console.log('[validate] PASSED: licenses, capture freshness, EN/TR/DE overflow, and bundle isolation verified.');
}

await runValidation();
