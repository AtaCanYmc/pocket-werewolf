#!/usr/bin/env node
/**
 * Black-box Playwright playtest runner for Pocket Werewolf.
 *
 * Interacts strictly via visible UI elements and accessibility roles —
 * no localStorage pre-seeding, no direct RPC calls, no source-code bypasses.
 *
 * Usage:
 *   node .claude/skills/playtest/scripts/playtest-session.mjs \
 *     --url http://localhost:5174 \
 *     --viewport 390x844 \
 *     --run-id initial-mobile
 */

import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const getArg = (flag, fallback) => {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
};

const baseUrl = getArg('--url', 'http://localhost:5174');
const viewportArg = getArg('--viewport', '390x844');
const runId = getArg('--run-id', `run-${Date.now()}`);
const maxSteps = Number(getArg('--max-steps', '60'));

const [width, height] = viewportArg.split('x').map(Number);
const outDir = path.resolve('test-results', 'playtest', runId);
const shotsDir = path.join(outDir, 'screenshots');
fs.mkdirSync(shotsDir, { recursive: true });

const startedAt = Date.now();
const elapsedSec = () => Number(((Date.now() - startedAt) / 1000).toFixed(2));

const telemetry = {
  runId,
  baseUrl,
  viewport: { width, height },
  startedAt: new Date(startedAt).toISOString(),
  consoleErrors: [],
  pageErrors: [],
  failedRequests: [],
  timeline: [],
  screenAudits: [],
  gameCompleted: false,
  rematchCompleted: false,
  notes: []
};

async function auditScreen(page, label) {
  const audit = await page.evaluate(() => {
    const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
    const headings = Array.from(document.querySelectorAll('h1, h2, h3'))
      .filter(el => el.offsetParent !== null)
      .map(el => el.textContent?.trim() || '')
      .filter(Boolean);
    const buttons = Array.from(document.querySelectorAll('button, a[href], [role="button"]'))
      .filter(el => {
        const r = el.getBoundingClientRect();
        return el.offsetParent !== null && r.width > 0 && r.height > 0;
      });
    const smallTargets = buttons
      .map(el => {
        const r = el.getBoundingClientRect();
        return {
          text: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40),
          width: Math.round(r.width),
          height: Math.round(r.height)
        };
      })
      .filter(t => t.width < 44 || t.height < 44);
    const bodyText = (document.body.innerText || '').trim().slice(0, 400);
    return {
      overflow,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      headings,
      visibleButtonsCount: buttons.length,
      smallTargets,
      bodySnippet: bodyText
    };
  });

  const shotName = `${String(telemetry.screenAudits.length + 1).padStart(2, '0')}-${label}.png`;
  const shotPath = path.join(shotsDir, shotName);
  await page.screenshot({ path: shotPath, fullPage: false });

  const entry = {
    label,
    elapsedSec: elapsedSec(),
    screenshot: path.relative(process.cwd(), shotPath),
    ...audit
  };
  telemetry.screenAudits.push(entry);
  return entry;
}

function logStep(phase, action, notes = '') {
  telemetry.timeline.push({
    step: telemetry.timeline.length + 1,
    elapsedSec: elapsedSec(),
    phase,
    action,
    notes
  });
  console.log(`[${elapsedSec()}s] ${phase}: ${action}${notes ? ` (${notes})` : ''}`);
}

async function clickFirstVisible(page, regexes) {
  for (const re of regexes) {
    const loc = page.getByRole('button', { name: re });
    const count = await loc.count();
    for (let i = 0; i < count; i++) {
      const btn = loc.nth(i);
      if (await btn.isVisible() && await btn.isEnabled()) {
        const label = (await btn.innerText().catch(() => '')) || (await btn.getAttribute('aria-label')) || re.toString();
        await btn.click();
        return label.trim();
      }
    }
  }
  return null;
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: width <= 500,
    hasTouch: width <= 500
  });

  await context.tracing.start({ screenshots: true, snapshots: true, sources: false });
  const page = await context.newPage();

  page.on('console', msg => {
    if (msg.type() === 'error') {
      telemetry.consoleErrors.push({ elapsedSec: elapsedSec(), text: msg.text() });
    }
  });
  page.on('pageerror', err => {
    telemetry.pageErrors.push({ elapsedSec: elapsedSec(), message: err.message });
  });
  page.on('requestfailed', req => {
    telemetry.failedRequests.push({
      elapsedSec: elapsedSec(),
      url: req.url(),
      failure: req.failure()?.errorText || 'unknown'
    });
  });

  try {
    // 1. Cold load — First Impression
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    logStep('Home', 'Loaded landing page');
    await auditScreen(page, 'home-initial');

    // 2. Enter name & create room (strictly via visible inputs/buttons)
    const nameInput = page.locator('input[type="text"], input:not([type])').first();
    await nameInput.waitFor({ state: 'visible', timeout: 10000 });
    await nameInput.fill('Deniz');
    logStep('Home', 'Entered player name');

    const createClicked = await clickFirstVisible(page, [
      /oda kur|create room|new room|yeni oda|başla|start/i
    ]);
    if (!createClicked) {
      throw new Error('Could not find Create Room button on Home screen');
    }
    logStep('Home', `Clicked "${createClicked}"`);

    // Wait for lobby
    await page.waitForTimeout(1500);
    await auditScreen(page, 'lobby-initial');
    logStep('Lobby', 'Reached lobby', `Home-to-lobby in ${elapsedSec()}s`);

    // 3. Add bots via visible UI until Start Game is enabled
    for (let i = 0; i < 6; i++) {
      const startBtn = page.getByRole('button', { name: /oyunu başlat|start game/i }).first();
      if (await startBtn.isVisible().catch(() => false) && await startBtn.isEnabled().catch(() => false)) {
        break;
      }
      const added = await clickFirstVisible(page, [
        /fill \d+ seats with bots|bot ekle|add a bot|add bot|\+ bot/i
      ]);
      if (!added) break;
      logStep('Lobby', `Clicked "${added}"`);
      await page.waitForTimeout(400);
    }

    await auditScreen(page, 'lobby-with-bots');

    // 4. Start game
    const started = await clickFirstVisible(page, [/oyunu başlat|start game/i]);
    if (!started) {
      throw new Error('Could not click Start Game in Lobby');
    }
    logStep('Lobby', `Clicked "${started}"`);
    await page.waitForTimeout(1200);
    await auditScreen(page, 'role-reveal');

    // 5. Play through phases dynamically using ONLY visible UI
    const seenScreens = new Set();
    for (let step = 0; step < maxSteps; step++) {
      await page.waitForTimeout(900);
      const bodyText = await page.evaluate(() => document.body.innerText || '');

      // Check for Game Over
      if (/tekrar oyna|play again|rematch|oyun bitti|game over|kazandı|won/i.test(bodyText)) {
        if (!seenScreens.has('game-over')) {
          seenScreens.add('game-over');
          await auditScreen(page, 'game-over');
          telemetry.gameCompleted = true;
          logStep('GameOver', 'Reached Game Over screen');
        }
        const rematch = await clickFirstVisible(page, [/tekrar oyna|play again|rematch|lobiye dön|back to lobby/i]);
        if (rematch) {
          logStep('GameOver', `Clicked "${rematch}"`);
          await page.waitForTimeout(1200);
          await auditScreen(page, 'after-rematch');
          telemetry.rematchCompleted = true;
        }
        break;
      }

      // Capture representative phase screenshots once
      if (/gece|night/i.test(bodyText) && !seenScreens.has('night')) {
        seenScreens.add('night');
        await auditScreen(page, 'night-phase');
      } else if (/şafak|dawn|sabah/i.test(bodyText) && !seenScreens.has('dawn')) {
        seenScreens.add('dawn');
        await auditScreen(page, 'dawn-phase');
      } else if (/gündüz|day|tartışma|discuss/i.test(bodyText) && !seenScreens.has('day')) {
        seenScreens.add('day');
        await auditScreen(page, 'day-phase');
      } else if (/oylama|voting|vote|oy ver/i.test(bodyText) && !seenScreens.has('voting')) {
        seenScreens.add('voting');
        await auditScreen(page, 'voting-phase');
      }

      // Try obvious progression / action buttons in priority order
      const clicked = await clickFirstVisible(page, [
        /rolü gör|reveal role|kartı aç|göster|show role/i,
        /hazırım|i'm ready|ready|devam|continue|anladım|got it|tamam/i,
        /geceyi başlat|start night|güne geç|start day|oylamayı başlat|start voting|oylamaya geç/i,
        /pas geç|skip|pass|ateş etme|hold fire/i,
        /onayla|confirm|oy ver|vote|seç|choose|öldür|kill|koru|protect|incele|inspect/i
      ]);

      if (clicked) {
        logStep('Gameplay', `Clicked "${clicked}"`);
        continue;
      }

      // If no obvious action button, try selecting a player target button inside main
      const targetClicked = await page.evaluate(() => {
        const main = document.querySelector('main') || document.body;
        const btns = Array.from(main.querySelectorAll('button'))
          .filter(b => b.offsetParent !== null && !b.disabled);
        const candidate = btns.find(b => {
          const t = (b.innerText || '').trim();
          return t.length > 0 && t.length < 30 && !/ayar|setting|ses|sound|sohbet|chat|not|note|yardım|help|çık|leave|kapat|close/i.test(t);
        });
        if (candidate) {
          candidate.click();
          return (candidate.innerText || '').trim();
        }
        return null;
      });

      if (targetClicked) {
        logStep('Gameplay', `Selected target "${targetClicked}"`);
      } else {
        logStep('Gameplay', 'Waiting for bots / phase timer');
      }
    }
  } catch (err) {
    telemetry.notes.push(`Run error: ${err.message}`);
    await auditScreen(page, 'error-state').catch(() => {});
  } finally {
    const tracePath = path.join(outDir, 'trace.zip');
    await context.tracing.stop({ path: tracePath });
    telemetry.tracePath = path.relative(process.cwd(), tracePath);
    telemetry.totalDurationSec = elapsedSec();
    fs.writeFileSync(path.join(outDir, 'telemetry.json'), JSON.stringify(telemetry, null, 2));
    await browser.close();
  }

  console.log(`\nPlaytest finished in ${telemetry.totalDurationSec}s. Game completed: ${telemetry.gameCompleted}, Rematch: ${telemetry.rematchCompleted}`);
  console.log(`Telemetry: ${path.relative(process.cwd(), path.join(outDir, 'telemetry.json'))}`);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
