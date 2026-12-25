import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

/**
 * The steps of `npm run setup:server`: a Supabase project of one's own for the game, made
 * with the Management API (https://supabase.com/docs/reference/api).
 */

const API = 'https://api.supabase.com';
const GAME = 'https://pocketwerewolf.atacanymc.com.tr/';
const DASHBOARD = 'https://supabase.com/dashboard';

/** Something the person can solve, so the command shows the message without a stack. */
export class SetupError extends Error {
  /** Trying the same again would not help. */
  isFinal = false;
}

/** The part of the world a project should be in, from the clock of this computer. */
export function regionFor(hoursEastOfUtc) {
  if (hoursEastOfUtc <= -3) return 'americas';
  return hoursEastOfUtc < 5 ? 'emea' : 'apac';
}

/** The .env file with the two values of the server. Everything else stays as it is. */
export function withServer(env, url, key) {
  return Object.entries({ VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key }).reduce((text, [name, value]) => {
    const line = `${name}=${value}`;
    const present = new RegExp(`^${name}=.*$`, 'm');
    if (present.test(text)) return text.replace(present, () => line);
    return `${text}${text && !text.endsWith('\n') ? '\n' : ''}${line}\n`;
  }, env);
}

/** The server that .env names now, or null for none and for the placeholder of .env.example. */
function serverIn(env) {
  const url = env.match(/^VITE_SUPABASE_URL=["']?([^"'\s]+)/m)?.[1];
  return url && !url.includes('your-project-id') ? url : null;
}

/**
 * @param {object} io
 * @param {string} io.token A personal access token. It is only sent to the Management API.
 * @param {(question: string) => Promise<string>} io.ask
 * @param {(line: string) => void} io.say
 * @param {typeof fetch} [io.fetch]
 * @param {number} [io.pause] Milliseconds between two looks at a project that is starting
 * @param {string} [io.envFile]
 */
export async function setUpServer({ token, ask, say, fetch = globalThis.fetch, pause = 5000, envFile = '.env' }) {
  async function api(method, path, body) {
    const res = await fetch(`${API}/v1/${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: body && JSON.stringify(body)
    });
    const text = await res.text();
    if (res.ok) return text ? JSON.parse(text) : null;
    let message = text;
    try { message = JSON.parse(text).message ?? text; } catch { /* Not JSON */ }
    const error = new SetupError(res.status === 401
      ? `Supabase does not accept this access token. Create a new one: ${DASHBOARD}/account/tokens`
      : `Supabase answered ${res.status} to "${method} ${path}": ${message}${res.status === 403
        ? `\nThe token may have limited access. Create one with "Create legacy token": ${DASHBOARD}/account/tokens` : ''}`);
    error.isFinal = [401, 403].includes(res.status);
    throw error;
  }

  const isYes = async question => /^y(es)?$/i.test((await ask(`${question} [y/N] `)).trim());

  async function choose(title, options) {
    say(`\n${title}`);
    options.forEach((option, i) => say(`  ${i + 1}. ${option}`));
    for (;;) {
      const index = Number((await ask(`Number (1-${options.length}): `)).trim()) - 1;
      if (options[index]) return index;
    }
  }

  /** Repeats a step that needs a moment on a new project. */
  async function until(what, attempt, tries = 60) {
    for (let i = 1; ; i++) {
      const result = await attempt().catch(err => { if (i === tries || err.isFinal) throw err; return null; });
      if (result) return result;
      if (i === tries) throw new SetupError(`${what} is taking too long. Run this command again in a few minutes and choose the same project.`);
      await new Promise(resolve => setTimeout(resolve, pause));
    }
  }

  async function createProject() {
    const organizations = await api('GET', 'organizations');
    if (organizations.length === 0) throw new SetupError(`Create an organization first, which is free: ${DASHBOARD}/new`);
    const { slug, name } = organizations[organizations.length === 1 ? 0 : await choose('Which organization should own the project?', organizations.map(o => o.name))];

    const { plan } = await api('GET', `organizations/${slug}`);
    if (plan !== 'free' && !await isYes(`\n"${name}" is on the ${plan} plan, where another project can cost money every month. Create it anyway?`)) {
      throw new SetupError('Nothing was created.');
    }
    const region = regionFor(-new Date().getTimezoneOffset() / 60);
    const project = await api('POST', 'projects', {
      name: 'Pocket Werewolf',
      organization_slug: slug,
      // Nothing here needs it again, and the dashboard can set a new one
      db_pass: randomBytes(24).toString('base64url'),
      region_selection: { type: 'smartGroup', code: region }
    });
    say(`\nCreated the project "${project.name}" in "${name}" (${region}).`);
    return project;
  }

  async function installDatabase(ref) {
    const query = sql => api('POST', `projects/${ref}/database/query`, { query: sql });
    const [found] = await query(`SELECT
      EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public') AS has_tables,
      to_regclass('public.night_actions') IS NOT NULL AND to_regclass('public.app_settings') IS NOT NULL AS has_game`);
    // The schema would take over tables like "players" of another app
    if (found.has_tables && !found.has_game) throw new SetupError('This project already belongs to another app. Nothing was changed. Run the command again and create a new project.');
    if (found.has_game && !await isYes('\nThe game is already installed there. Update its database? Running games can break.')) return;
    await query(readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8'));
  }

  /** Supabase retires the older "anon" keys, so they are only for a project without a new one. */
  async function publicKey(ref) {
    const keys = await api('GET', `projects/${ref}/api-keys`);
    const key = keys.find(k => k.type === 'publishable') ?? keys.find(k => k.name === 'anon');
    return key?.api_key ?? (await api('POST', `projects/${ref}/api-keys`, { type: 'publishable', name: 'pocket_werewolf' })).api_key;
  }

  /** Signs in and calls the game like a phone does. It leaves one anonymous user behind. */
  async function testAsPlayer(url, key) {
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch } });
    const { error: signInError } = await client.auth.signInAnonymously();
    if (signInError) throw new SetupError(`Signing in as a player failed: ${signInError.message}`);
    const { error } = await client.rpc('get_player_view', { p_room_id: randomUUID() });
    if (error?.message !== 'You are not in this room.') throw new SetupError(`The game does not answer as it should: ${error?.message}`);
    return true;
  }

  function writeEnv(url, key) {
    const template = existsSync(envFile) ? envFile : new URL('../.env.example', import.meta.url);
    writeFileSync(envFile, withServer(readFileSync(template, 'utf8'), url, key));
  }

  const projects = await api('GET', 'projects');
  const choice = projects.length === 0 ? 0 : await choose('Where should the game live?', ['A new project', ...projects.map(p => `${p.name} (${p.ref})`)]);
  const project = choice === 0 ? await createProject() : projects[choice - 1];
  const { ref } = project;
  if (['INACTIVE', 'PAUSING'].includes(project.status)) {
    throw new SetupError(`This project is paused. Resume it, then run this command again: ${DASHBOARD}/project/${ref}`);
  }

  say('Waiting for the project to be ready. A new one takes a few minutes.');
  await until('The project', async () => {
    const services = await api('GET', `projects/${ref}/health?services=auth,db,rest,realtime`);
    return services.length > 0 && services.every(s => s.status === 'ACTIVE_HEALTHY');
  });

  say('Installing the database of the game.');
  await installDatabase(ref);

  say('Turning on anonymous sign-ins, so that players need no account.');
  await api('PATCH', `projects/${ref}/config/auth`, { external_anonymous_users_enabled: true });

  const url = `https://${ref}.supabase.co`;
  const key = await publicKey(ref);
  say('Testing the server as a player.');
  await until('The test', () => testAsPlayer(url, key), 12);

  const present = existsSync(envFile) ? serverIn(readFileSync(envFile, 'utf8')) : null;
  if (!present || present === url || await isYes(`\n${envFile} uses another server now (${present}). Replace it?`)) {
    writeEnv(url, key);
    say(`Wrote the address and the public key to ${envFile}. "npm run dev" now uses your server.`);
  }

  const link = `${GAME}?${new URLSearchParams({ sb_url: url, sb_key: key })}`;
  say(`\nYour server is ready. Everyone who plays on it opens this link once:\n\n${link}\n`);
  say('The link sets up their phone. It holds only the public key, which is made to be shared.');
  return { url, key, link };
}
