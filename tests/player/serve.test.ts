// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable, Writable } from 'node:stream';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WerewolfClient } from '../../packages/sdk/src/index';
import { EXIT_CODES, runCli, startLocalServer, type LocalServerHandle } from '../../packages/cli/src/index';

let tempWeb: string;
let handle: LocalServerHandle;

beforeAll(async () => {
  tempWeb = mkdtempSync(join(tmpdir(), 'pw-serve-web-'));
  writeFileSync(join(tempWeb, 'index.html'), '<!doctype html><script>window.LOCAL_SUPABASE_URL = location.origin + "/local-supabase";</script><div id="root"></div>');
  handle = await startLocalServer({
    host: '127.0.0.1',
    port: 0,
    webDir: tempWeb,
    schemaPath: join(process.cwd(), 'supabase/schema.sql'),
    cliVersion: '0.0.0-test',
    sdkVersion: '0.0.0-sdk'
  });
}, 30_000);

afterAll(async () => {
  await handle?.close();
  if (tempWeb) rmSync(tempWeb, { recursive: true, force: true });
});

describe('startLocalServer security and gameplay', () => {
  it('rejects non-loopback hosts and busy ports', async () => {
    await expect(startLocalServer({ host: '0.0.0.0', port: 0, webDir: tempWeb })).rejects.toMatchObject({
      exitCode: EXIT_CODES.CONFIG,
      code: 'UNSAFE_HOST'
    });
    await expect(startLocalServer({
      host: '127.0.0.1',
      port: handle.port,
      webDir: tempWeb,
      schemaPath: join(process.cwd(), 'supabase/schema.sql')
    })).rejects.toMatchObject({
      exitCode: EXIT_CODES.NETWORK,
      code: 'PORT_IN_USE'
    });
  });

  it('serves web client, health endpoints, and blocks cross-origin, traversal, and oversized payloads', async () => {
    const home = await fetch(handle.url + '/');
    expect(home.status).toBe(200);
    expect(home.headers.get('x-content-type-options')).toBe('nosniff');
    expect(home.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(await home.text()).toContain('LOCAL_SUPABASE_URL');

    const health = await fetch(handle.url + '/healthz');
    expect(health.status).toBe(200);
    expect(await health.json()).toMatchObject({ status: 'ok', backend: 'pglite', persistent: false });

    const ver = await fetch(handle.url + '/version');
    expect(await ver.json()).toMatchObject({ cliVersion: '0.0.0-test', sdkVersion: '0.0.0-sdk' });

    // Cross-origin browser request denied
    const crossOrigin = await fetch(handle.apiUrl + '/auth/v1/settings', {
      headers: { origin: 'https://evil.example' }
    });
    expect(crossOrigin.status).toBe(403);

    // Traversal and direct schema access denied
    const traversal = await fetch(handle.url + '/%2e%2e/schema.sql');
    expect([403, 404]).toContain(traversal.status);

    // Oversized body rejected with 413; malformed JSON rejected with 400
    const tooBig = await fetch(handle.apiUrl + '/rest/v1/rpc/schema_version', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ junk: 'x'.repeat(70_000) })
    });
    expect(tooBig.status).toBe(413);

    const badJson = await fetch(handle.apiUrl + '/rest/v1/rpc/schema_version', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{bad'
    });
    expect(badJson.status).toBe(400);
  });

  it('separates access and refresh token purposes and revokes tokens on logout', async () => {
    const signup = await fetch(handle.apiUrl + '/auth/v1/signup', { method: 'POST', body: '{}' });
    expect(signup.status).toBe(200);
    const session = await signup.json() as { access_token: string; refresh_token: string };

    // Access token cannot be used as refresh token
    const badRefresh = await fetch(handle.apiUrl + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refresh_token: session.access_token })
    });
    expect(badRefresh.status).toBe(400);

    // Refresh token cannot call authenticated RPCs
    const badRpc = await fetch(handle.apiUrl + '/rest/v1/rpc/create_room', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${session.refresh_token}` },
      body: JSON.stringify({ p_name: 'X', p_avatar: '🐺', p_deck: [], p_settings: {} })
    });
    expect(badRpc.status).toBe(401);

    // Logout revokes access token
    const logout = await fetch(handle.apiUrl + '/auth/v1/logout', {
      method: 'POST',
      headers: { authorization: `Bearer ${session.access_token}` }
    });
    expect(logout.status).toBe(204);
    const afterLogout = await fetch(handle.apiUrl + '/auth/v1/user', {
      headers: { authorization: `Bearer ${session.access_token}` }
    });
    expect(afterLogout.status).toBe(404);
  });

  it('runs a two-seat SDK game and shuts down cleanly via CLI serve --json', async () => {
    const host = new WerewolfClient({ server: handle.apiUrl, publicKey: 'local', name: 'Host' });
    const guest = new WerewolfClient({ server: handle.apiUrl, publicKey: 'local', name: 'Guest' });
    try {
      const room = await host.create({ people: 2, bots: 2 });
      const page = await guest.join(room.code);
      expect(page.phase).toBe('lobby');
      expect(await guest.move({ name: 'ready', revision: page.revision })).toMatchObject({ outcome: 'accepted' });
    } finally {
      await Promise.all([host.close(), guest.close()]);
    }

    // CLI serve command emits ready + stopped JSON Lines on abort
    const abort = new AbortController();
    let out = '';
    const stdout = new Writable({
      write(chunk, _enc, cb) {
        out += chunk.toString();
        if (out.includes('"event":"ready"')) abort.abort();
        cb();
      }
    });
    const stderr = new Writable({ write(_c, _e, cb) { cb(); } });
    const code = await runCli(['serve', '--port', '0', '--json'], {
      stdout, stderr, stdin: Readable.from([]), env: {}, signal: abort.signal,
      startServer: opts => startLocalServer({ ...opts, webDir: tempWeb, schemaPath: join(process.cwd(), 'supabase/schema.sql') })
    });
    expect(code).toBe(EXIT_CODES.OK);
    const lines = out.trim().split('\n').map(l => JSON.parse(l));
    expect(lines[0]).toMatchObject({ schemaVersion: 1, event: 'ready', backend: 'pglite', persistent: false });
    expect(lines[1]).toMatchObject({ schemaVersion: 1, event: 'stopped' });
  }, 30_000);
});
