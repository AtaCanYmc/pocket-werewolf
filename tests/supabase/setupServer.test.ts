// @vitest-environment node
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { regionFor, setUpServer, withServer } from '../../scripts/setupServer.mjs';
import { createEmptyProject } from './testDb';

// The Management API and a project, as far as the setup uses them, with a real database
const REF = 'abcdefghijklmnopqrst';
const URL_OF_PROJECT = `https://${REF}.supabase.co`;
const project = { ref: REF, name: 'Pocket Werewolf', status: 'ACTIVE_HEALTHY' };
type Request = { method: string; path: string; body?: Record<string, unknown> };

let envFile: string;
beforeEach(() => { envFile = join(mkdtempSync(join(tmpdir(), 'setup-')), '.env'); });

async function run({ projects = [] as object[], plan = 'free', answers = [] as string[], prepare = '', health = 400 } = {}) {
  const db = await createEmptyProject();
  if (prepare) await db.exec(prepare);
  const requests: Request[] = [];
  const said: string[] = [];
  let looks = 0;
  let anonymous = false;

  const answer = async ({ method, path, body }: Request): Promise<[number, unknown]> => {
    switch (`${method} ${path}`) {
      case 'GET /v1/projects': return [200, projects];
      case 'POST /v1/projects': return [201, project];
      case 'GET /v1/organizations': return [200, [{ slug: 'org', name: 'Ada' }]];
      case 'GET /v1/organizations/org': return [200, { plan }];
      case `GET /v1/projects/${REF}/health`: return ++looks < 3 ? [health, { message: 'Not ready' }] : [200, [{ status: 'ACTIVE_HEALTHY' }]];
      case `POST /v1/projects/${REF}/database/query`: return [201, (await db.exec(String(body!.query))).at(-1)!.rows];
      case `PATCH /v1/projects/${REF}/config/auth`: anonymous = body!.external_anonymous_users_enabled === true; return [200, {}];
      case `GET /v1/projects/${REF}/api-keys`: return [200, [
        { name: 'anon', type: 'legacy', api_key: 'old' }, { name: 'default', type: 'secret', api_key: 'sb_secret_x' },
        { name: 'default', type: 'publishable', api_key: 'sb_publishable_x' }
      ]];
      case 'POST /auth/v1/signup': return anonymous
        ? [200, { access_token: 'a', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, user: { id: 'u' } }]
        : [422, { code: 'anonymous_provider_disabled', message: 'Anonymous sign-ins are disabled' }];
      case 'POST /rest/v1/rpc/get_player_view': {
        const { rows } = await db.query<{ ok: boolean }>(`SELECT to_regproc('public.get_player_view') IS NOT NULL AS ok`);
        return [400, { code: 'P0001', message: rows[0].ok ? 'You are not in this room.' : 'missing' }];
      }
    }
    throw new Error(`Unexpected request: ${method} ${path}`);
  };
  const fetch = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input));
    // The token opens the whole account, so it must not reach any other server
    if (url.origin !== 'https://api.supabase.com') expect(JSON.stringify([...new Headers(init.headers)])).not.toContain('token');
    const request = { method: init.method ?? 'GET', path: url.pathname, body: init.body ? JSON.parse(String(init.body)) : undefined };
    requests.push(request);
    const [status, body] = await answer(request);
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  };

  const result = setUpServer({
    token: 'token', fetch, pause: 1, envFile,
    ask: async () => { if (answers.length === 0) throw new Error('Unexpected question'); return answers.shift()!; },
    say: (line: string) => { said.push(line); }
  });
  return { result, requests, said, db, sent: (what: string) => requests.some(r => `${r.method} ${r.path}` === what) };
}

describe('setup:server', () => {
  it('creates a project, installs the game and gives a link for the phones', async () => {
    const { result, said, db } = await run();
    const { link } = await result;
    expect(Object.fromEntries(new URL(link).searchParams)).toEqual({ sb_url: URL_OF_PROJECT, sb_key: 'sb_publishable_x' });
    expect(said.join('\n')).toContain(link);
    expect(said.join('\n')).not.toContain('token');
    expect((await db.query('SELECT 1 FROM private.roles')).rows.length).toBeGreaterThan(0);
    expect(readFileSync(envFile, 'utf8')).toContain(`VITE_SUPABASE_URL=${URL_OF_PROJECT}\n`);
  });

  it('creates nothing on a paid plan without a yes', async () => {
    const { result, sent } = await run({ plan: 'pro', answers: [''] });
    await expect(result).rejects.toThrow('Nothing was created.');
    expect(sent('POST /v1/projects')).toBe(false);
  });

  it('leaves the project of another app alone', async () => {
    const { result, requests, sent } = await run({ projects: [project], answers: ['2'], prepare: 'CREATE TABLE public.players (id int);' });
    await expect(result).rejects.toThrow('belongs to another app');
    expect(requests.filter(r => r.path.endsWith('/query'))).toHaveLength(1);
    expect(sent(`PATCH /v1/projects/${REF}/config/auth`)).toBe(false);
  });

  it('updates a server that has the game', async () => {
    const schema = readFileSync('supabase/schema.sql', 'utf8');
    const { result, sent } = await run({ projects: [project], answers: ['x', '2', 'y'], prepare: schema });
    await result;
    expect(sent('POST /v1/projects')).toBe(false);
  });

  it('stops at once when the token may not do something', async () => {
    const { result, requests } = await run({ health: 403 });
    await expect(result).rejects.toThrow('Not ready');
    expect(requests.filter(r => r.path.endsWith('/health'))).toHaveLength(1);
  });

  it('says how to wake a paused project', async () => {
    const { result } = await run({ projects: [{ ...project, status: 'INACTIVE' }], answers: ['2'] });
    await expect(result).rejects.toThrow(`Resume it, then run this command again: https://supabase.com/dashboard/project/${REF}`);
  });

  it('keeps the server in .env unless told otherwise', async () => {
    const env = 'VITE_SUPABASE_URL=https://other.supabase.co\nVITE_SUPABASE_ANON_KEY=k\n';
    writeFileSync(envFile, env);
    await (await run({ answers: ['n'] })).result;
    expect(readFileSync(envFile, 'utf8')).toBe(env);
  });
});

it('changes only the two values in .env', () => {
  expect(withServer('# mine\nVITE_SUPABASE_URL=a\nOTHER=1', 'u', '$&')).toBe('# mine\nVITE_SUPABASE_URL=u\nOTHER=1\nVITE_SUPABASE_ANON_KEY=$&\n');
});

it('picks a region near the clock of the computer', () => {
  expect([-8, -3, 0, 3, 5.5, 9].map(regionFor)).toEqual(['americas', 'americas', 'emea', 'emea', 'apac', 'apac']);
});
