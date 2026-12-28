import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';
import { CAPTURES_DIR, getAppVersion, getCaptureHash, getGitSha, REPO_ROOT } from './hash.mjs';

const ROOM = '00000000-0000-4000-8000-000000000000';
const id = seat => `00000000-0000-4000-8000-00000000000${seat + 1}`;
const TIME = '2026-01-01T20:00:00Z';

const CAST = [
  ['Ada', 'Seer', 'good'],
  ['Bora', 'Werewolf', 'evil'],
  ['Cem', 'Doctor', 'good'],
  ['Deniz', 'Hunter', 'good'],
  ['Ece', 'Witch', 'good'],
  ['Fikret', 'Jester', 'neutral'],
  ['Gizem', 'Villager', 'good'],
  ['Hakan', 'WhiteWolf', 'evil'],
];

/** The game that the launch trailer tells: Ada is the wolf, and the village hangs the Jester. */
const STORY_CAST = CAST.map(([name, role, team], seat) =>
  seat === 0 ? [name, 'Werewolf', 'evil'] : seat === 1 ? [name, 'Seer', 'good'] : seat === 7 ? [name, 'Bodyguard', 'good'] : [name, role, team]);
const STORY_VOTES = [[0, 5], [1, 5], [2, 0], [3, 5], [4, 5], [5, 0], [7, 5]];

function buildView({ status, meSeat = 0, meRoleOverride, canHunt = false, onTv = false, isStory = false }) {
  const isOver = status === 'ended';
  const hasDied = ['dawn', 'day', 'voting', 'ended', 'hunter_shot'].includes(status);
  const isTimed = ['night', 'day', 'voting'].includes(status);

  const hangedSeat = isStory ? 5 : 1;
  const players = (isStory ? STORY_CAST : CAST).map(([name, baseRole, baseTeam], seat) => {
    const role = seat === meSeat && meRoleOverride ? meRoleOverride : baseRole;
    const team = seat === meSeat && meRoleOverride
      ? (meRoleOverride === 'Werewolf' || meRoleOverride === 'WhiteWolf' ? 'evil' : meRoleOverride === 'Jester' ? 'neutral' : 'good')
      : baseTeam;
    const isDead = (hasDied && seat === 6) || (isOver && seat === hangedSeat);
    const isKnown = isOver || isDead || (!onTv && seat === meSeat && status !== 'lobby');
    return {
      id: id(seat),
      room_id: ROOM,
      session_id: id(seat),
      name,
      avatar: '',
      is_host: seat === 0,
      is_ready: seat !== 3,
      is_alive: !isDead,
      is_revealed: isDead,
      role: isKnown ? role : null,
      team: isKnown ? team : null,
      death_reason: !isDead ? null : seat === 6 ? 'night_kill' : 'lynched',
      death_round: !isDead ? null : 1,
      is_bot: !isStory && seat === 7,
      is_away: false,
      joined_at: TIME,
    };
  });

  const castVote = (voter, target) => ({
    id: `1-${voter}`,
    room_id: ROOM,
    round: 1,
    voter_id: id(voter),
    target_id: target === null ? null : id(target),
    created_at: TIME,
  });

  const votes = isStory ? STORY_VOTES.map(([voter, target]) => castVote(voter, target)) : [castVote(0, 1), castVote(2, 1), castVote(3, 1), castVote(1, 0), castVote(4, 5), castVote(7, null)];

  const room = {
    id: ROOM,
    code: 'WOLF',
    host_session_id: id(0),
    status,
    round: status === 'ended' && !isStory ? 2 : 1,
    deck: isStory ? STORY_CAST.map(([, role]) => ({ role, count: 1 })) : [
      { role: 'Werewolf', count: 1 },
      { role: 'WhiteWolf', count: 1 },
      { role: 'Seer', count: 1 },
      { role: 'Doctor', count: 1 },
      { role: 'Hunter', count: 1 },
      { role: 'Witch', count: 1 },
      { role: 'Jester', count: 1 },
      { role: 'Villager', count: 1 },
    ],
    settings: {
      revealRoleOnDeath: true,
      ...(status === 'hunter_shot' ? { pending_hunter: { hunterId: id(meSeat), returnTo: 'dawn', nextRound: 2 } } : {}),
    },
    winner: !isOver ? null : isStory ? 'jester' : 'good',
    created_at: TIME,
    updated_at: TIME,
    ...(isTimed ? { is_timer_paused: true, timer_remaining_ms: 48_000, phase_timer_seconds: 60, phase_end_time: null } : {}),
  };

  return {
    room,
    server_time: new Date().toISOString(),
    players,
    night_actions: [],
    votes: status === 'voting' || isOver ? votes : [],
    votes_cast: status === 'voting' ? votes.length : 0,
    logs: hasDied
      ? [{ id: 'log-1', room_id: ROOM, round: 1, message: '', type: 'night_result', event: { key: 'killedAtNight', player: 'Gizem', role: 'Villager' }, created_at: TIME }]
      : [],
    middle_cards: null,
    can_hunt: !onTv && canHunt,
    pack_target_id: null,
    night_progress: !onTv && status === 'night' ? { required: 4, completed: 2 } : null,
    blocked_players: [],
    spectating: onTv,
    spectators: onTv ? [{ id: 'tv', name: 'TV' }] : [],
  };
}

const PHONE_SCENES = [
  { name: 'phone-menu', menu: true },
  { name: 'phone-lobby', status: 'lobby', meSeat: 0 },
  { name: 'phone-role-seer', status: 'role_reveal', meSeat: 0, meRoleOverride: 'Seer', openSecret: true },
  { name: 'phone-role-jester', status: 'role_reveal', meSeat: 0, meRoleOverride: 'Jester', openSecret: true },
  { name: 'phone-role-whitewolf', status: 'role_reveal', meSeat: 0, meRoleOverride: 'WhiteWolf', openSecret: true },
  { name: 'phone-night-wolf', status: 'night', meSeat: 0, meRoleOverride: 'Werewolf', canHunt: true },
  { name: 'phone-night-villager', status: 'night', meSeat: 0, meRoleOverride: 'Villager', canHunt: false },
  { name: 'phone-dawn', status: 'dawn', meSeat: 0 },
  { name: 'phone-voting', status: 'voting', meSeat: 0 },
  { name: 'phone-hunter', status: 'hunter_shot', meSeat: 3, meRoleOverride: 'Hunter' },
  { name: 'phone-end', status: 'ended', meSeat: 0 },
  { name: 'story-night', status: 'night', isStory: true, canHunt: true, tap: 'Gizem' },
  { name: 'story-voting', status: 'voting', isStory: true },
];

const TV_SCENES = [
  { name: 'tv-pair', pair: true },
  { name: 'tv-lobby', status: 'lobby' },
  { name: 'tv-dawn', status: 'dawn' },
  { name: 'tv-voting', status: 'voting' },
  { name: 'story-tv-voting', status: 'voting', isStory: true },
  { name: 'story-tv-end', status: 'ended', isStory: true },
];

async function captureScene(context, baseUrl, lang, scene, outPath, onTv) {
  const page = await context.newPage();
  const meSeat = scene.meSeat ?? 0;
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const expires = Math.floor(Date.now() / 1000) + 36_000;
  const user = { id: id(meSeat), aud: 'authenticated', is_anonymous: true, app_metadata: {}, user_metadata: {}, created_at: TIME };
  const token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: id(meSeat), role: 'authenticated', exp: expires })}.c2ln`;

  const view = scene.menu || scene.pair ? null : buildView({
    status: scene.status,
    meSeat,
    meRoleOverride: scene.meRoleOverride,
    canHunt: scene.canHunt,
    isStory: scene.isStory,
    onTv,
  });

  await page.route(/\/(auth|rest)\/v1\//, route => {
    const url = route.request().url();
    const json = url.includes('/auth/v1/')
      ? { access_token: token, refresh_token: 'r', token_type: 'bearer', expires_in: 36_000, user }
      : url.endsWith('/offer_tv') ? 'KMN7P4' : (!scene.menu && url.endsWith('/get_player_view') ? view : null);
    route.fulfill({
      json,
      headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
    });
  });
  await page.routeWebSocket(/\/realtime\/v1\//, () => {});

  await page.addInitScript(([language, roomJson, tvJson]) => {
    localStorage.clear();
    localStorage.setItem('PW_LANGUAGE', language);
    localStorage.setItem('PW_PLAYER_NAME', 'Ada');
    localStorage.setItem('PW_PLAYER_AVATAR', '🐺');
    if (tvJson) localStorage.setItem('PW_TV', tvJson);
    if (roomJson) localStorage.setItem('PW_ACTIVE_ROOM', JSON.stringify({ ...JSON.parse(roomJson), savedAt: Date.now() }));
  }, [
    lang,
    scene.menu || scene.pair ? '' : JSON.stringify({ id: ROOM, code: 'WOLF', sessionId: onTv ? 'tv' : id(meSeat) }),
    onTv && !scene.pair ? JSON.stringify({ roomId: ROOM }) : '',
  ]);

  await page.goto(scene.pair ? `${baseUrl}?tv` : baseUrl);
  await page.locator(scene.menu ? '.woodcut-form' : scene.pair ? '.woodcut-tv-qr' : '.woodcut-body :is(.woodcut-title, .woodcut-tv-code)').first().waitFor({ timeout: 20_000 });
  if (scene.openSecret) {
    await page.locator('.woodcut-secret').click();
    await page.locator('.woodcut-role').first().waitFor({ timeout: 10_000 });
  }
  if (scene.tap) await page.getByRole('button', { name: scene.tap }).first().click();
  if (onTv && scene.status === 'lobby') {
    await page.locator('.woodcut-tv > section > p').last().evaluate((line, host) => {
      line.textContent = line.textContent.replace(host, 'pocketwerewolf.com.tr');
    }, new URL(baseUrl).host);
  }
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: outPath });
  await page.close();
}

export async function ensureCaptures({ languages = ['en', 'tr'], force = false } = {}) {
  const captureHash = getCaptureHash();
  const manifestPath = join(CAPTURES_DIR, 'capture-manifest.json');

  if (!force && existsSync(manifestPath)) {
    const existing = JSON.parse(readFileSync(manifestPath, 'utf8'));
    const hasLangs = languages.every(l => existing.languages?.includes(l));
    const allFilesExist = existing.files?.every(f => existsSync(join(CAPTURES_DIR, f)));
    if (existing.captureHash === captureHash && hasLangs && allFilesExist) {
      return existing;
    }
  }

  mkdirSync(CAPTURES_DIR, { recursive: true });
  const viteServer = await createServer({
    root: REPO_ROOT,
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0, strictPort: false },
  });
  await viteServer.listen();
  const address = viteServer.httpServer.address();
  const baseUrl = `http://127.0.0.1:${address.port}/`;

  const browser = await chromium.launch({ headless: true });
  const files = [];

  try {
    const phoneCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      serviceWorkers: 'block',
      reducedMotion: 'reduce',
    });
    const tvCtx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
      serviceWorkers: 'block',
      reducedMotion: 'reduce',
    });

    for (const lang of languages) {
      const langDir = join(CAPTURES_DIR, lang);
      mkdirSync(langDir, { recursive: true });
      for (const scene of PHONE_SCENES) {
        const rel = `${lang}/${scene.name}.png`;
        await captureScene(phoneCtx, baseUrl, lang, scene, join(CAPTURES_DIR, rel), false);
        files.push(rel);
      }
      for (const scene of TV_SCENES) {
        const rel = `${lang}/${scene.name}.png`;
        await captureScene(tvCtx, baseUrl, lang, scene, join(CAPTURES_DIR, rel), true);
        files.push(rel);
      }
      console.log(`[capture] Captured ${PHONE_SCENES.length + TV_SCENES.length} screens for ${lang}`);
    }

    await phoneCtx.close();
    await tvCtx.close();
  } finally {
    await browser.close();
    await viteServer.close();
  }

  const manifest = {
    captureHash,
    gitSha: getGitSha(),
    appVersion: getAppVersion(),
    capturedAt: new Date().toISOString(),
    languages,
    files,
  };
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  return manifest;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const langIdx = args.indexOf('--langs');
  const languages = langIdx >= 0 ? args[langIdx + 1].split(',') : ['en', 'tr', 'de'];
  const force = args.includes('--force');
  const manifest = await ensureCaptures({ languages, force });
  console.log(`[capture] Ready (${manifest.captureHash}, ${manifest.files.length} files)`);
}
