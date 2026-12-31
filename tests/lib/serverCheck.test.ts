import { afterEach, describe, expect, it, vi } from 'vitest';
import { SCHEMA_VERSION } from '@/config/schemaVersion';
import { checkServer } from '@/lib/serverCheck';

const URL_OF_PROJECT = 'https://abcd.supabase.co';
const DASHBOARD = 'https://supabase.com/dashboard/project/abcd';
type Answer = [status: number, body?: unknown];
const MISSING: Answer = [404, { code: 'PGRST202', message: 'Could not find the function' }];

/** Answers as a hosted project did in December 2026. */
function serve(answers: { version?: Answer; older?: Answer; settings?: Answer }) {
  const { version = [200, SCHEMA_VERSION], older = MISSING, settings = [200, { external: { anonymous_users: true } }] } = answers;
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const [status, body] = url.endsWith('/schema_version') ? version : url.endsWith('/is_admin_password_required') ? older : settings;
    // Response refuses statuses that only Supabase uses
    return { status, json: async () => body };
  }));
}
afterEach(() => vi.unstubAllGlobals());

describe('checkServer', () => {
  it('finds nothing wrong with a good server, also when its database is newer', async () => {
    serve({ version: [200, SCHEMA_VERSION + 1] });
    expect(await checkServer(` ${URL_OF_PROJECT}/ `, 'key')).toMatchObject({ problem: null, fixUrl: undefined });
    expect(vi.mocked(fetch).mock.calls[0][0]).toBe(`${URL_OF_PROJECT}/rest/v1/rpc/schema_version`);
  });

  it.each([
    ['paused', { version: [540] }, ''],
    ['quotaUsed', { version: [402] }, ''],
    ['wrongKey', { version: [401, { message: 'Invalid API key' }] }, '/settings/api-keys'],
    ['noDatabase', { version: MISSING }, '/sql/new'],
    ['oldDatabase', { version: MISSING, older: [200, false] }, '/sql/new'],
    ['oldDatabase', { version: [200, SCHEMA_VERSION - 1] }, '/sql/new'],
    ['signInsOff', { settings: [200, { external: { anonymous_users: false } }] }, '/auth/providers']
  ] as [string, Parameters<typeof serve>[0], string][])('names %s and links to the page that fixes it', async (problem, answers, page) => {
    serve(answers);
    expect(await checkServer(URL_OF_PROJECT, 'key')).toMatchObject({ problem, fixUrl: DASHBOARD + page });
  });

  it('works in browsers without URL.canParse, such as Safari 16', async () => {
    vi.stubGlobal('URL', Object.assign(class extends URL {}, { canParse: undefined }));
    serve({});
    expect((await checkServer(URL_OF_PROJECT, 'key')).problem).toBeNull();
    expect((await checkServer('https://a b', 'key')).problem).toBe('badAddress');
  });

  it('says when nothing answers', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('Failed to fetch'); });
    expect(await checkServer(URL_OF_PROJECT, 'key')).toMatchObject({ problem: 'unreachable', fixUrl: DASHBOARD });
    // Not every server is a project in the dashboard
    expect((await checkServer('http://localhost:54321', 'key')).fixUrl).toBeUndefined();
  });

  it('does not take an empty answer for an old database', async () => {
    serve({ version: [200, null] });
    expect((await checkServer(URL_OF_PROJECT, 'key')).problem).toBe('unknown');
  });

  it('passes on an answer that it does not know', async () => {
    serve({ version: [503, { message: 'Try again' }] });
    expect(await checkServer(URL_OF_PROJECT, 'key')).toMatchObject({ problem: 'unknown', detail: '503 Try again' });
  });

  it('never sends a secret key or asks a bad address', async () => {
    serve({});
    const serviceRole = `x.${btoa(JSON.stringify({ role: 'service_role' }))}.y`;
    expect((await checkServer(URL_OF_PROJECT, 'sb_secret_x')).problem).toBe('secretKey');
    expect((await checkServer(URL_OF_PROJECT, serviceRole)).problem).toBe('secretKey');
    expect((await checkServer('abcd', 'key')).problem).toBe('badAddress');
    expect((await checkServer('http://remote.example', 'key')).problem).toBe('badAddress');
    expect((await checkServer('https://user:pass@abcd.supabase.co', 'key')).problem).toBe('badAddress');
    expect((await checkServer(URL_OF_PROJECT, '')).problem).toBe('wrongKey');
    expect(fetch).not.toHaveBeenCalled();
  });
});
