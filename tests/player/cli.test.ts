// @vitest-environment node
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { PassThrough, Readable, Writable } from 'node:stream';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createLocalSupabase } from '../../scripts/localSupabase';
import { WerewolfClient } from '../../packages/sdk/src/index';
import {
  EXIT_CODES,
  cliVersion,
  redactSecrets,
  resolveTarget,
  runCli,
  sanitizeTerminal,
  type CliIo
} from '../../packages/cli/src/index';

function captureIo(overrides: Partial<CliIo> = {}) {
  let out = '';
  let err = '';
  const stdout = new Writable({ write(chunk, _enc, cb) { out += chunk.toString(); cb(); } });
  const stderr = new Writable({ write(chunk, _enc, cb) { err += chunk.toString(); cb(); } });
  const stdin = overrides.stdin ?? Readable.from([]);
  const io: CliIo = { stdout, stderr, stdin, env: {}, ...overrides };
  return { io, stdout: () => out, stderr: () => err };
}

describe('CLI help, version, arguments, redaction and terminal safety', () => {
  it('prints help and version in human and JSON modes', async () => {
    const help = captureIo();
    expect(await runCli(['--help'], help.io)).toBe(EXIT_CODES.OK);
    expect(help.stdout()).toContain('Pocket Werewolf CLI');
    expect(help.stdout()).toContain('doctor');
    expect(help.stdout()).toContain('play <CODE>');
    expect(help.stdout()).toContain('mcp config');

    const ver = captureIo();
    expect(await runCli(['--version', '--json'], ver.io)).toBe(EXIT_CODES.OK);
    expect(JSON.parse(ver.stdout())).toMatchObject({ schemaVersion: 1, cliVersion });
  });

  it('rejects unknown commands, unknown flags and extra positionals with exit code 2', async () => {
    const unknown = captureIo();
    expect(await runCli(['bogus'], unknown.io)).toBe(EXIT_CODES.INVALID_ARGS);
    expect(unknown.stderr()).toContain('Unknown command');

    const badFlag = captureIo();
    expect(await runCli(['doctor', '--nope'], badFlag.io)).toBe(EXIT_CODES.INVALID_ARGS);

    const extraPos = captureIo();
    expect(await runCli(['play', 'ABCD', 'EXTRA'], extraPos.io)).toBe(EXIT_CODES.INVALID_ARGS);
  });

  it('enforces target config precedence, atomic pairs and privileged key rejection', () => {
    expect(resolveTarget({}, {}).source).toBe('default');
    expect(resolveTarget({}, { PW_SERVER: 'https://a.supabase.co', PW_PUBLIC_KEY: 'pub-key' })).toMatchObject({
      server: 'https://a.supabase.co', host: 'a.supabase.co', source: 'env'
    });
    expect(resolveTarget(
      { server: 'https://b.supabase.co', key: 'flag-key' },
      { PW_SERVER: 'https://a.supabase.co', PW_PUBLIC_KEY: 'pub-key' }
    )).toMatchObject({ server: 'https://b.supabase.co', source: 'flags' });
    expect(resolveTarget(
      { live: true },
      { VITE_SUPABASE_URL: 'https://live.supabase.co', VITE_SUPABASE_ANON_KEY: 'live-key' }
    )).toMatchObject({ server: 'https://live.supabase.co', source: 'live' });

    expect(() => resolveTarget({ server: 'https://a.supabase.co' }, {})).toThrow(/together/);
    expect(() => resolveTarget({ live: true, server: 'https://a.supabase.co', key: 'k' }, {})).toThrow(/Do not combine/);
    expect(() => resolveTarget({ server: 'http://remote.example', key: 'k' }, {})).toThrow(/HTTPS/);
    expect(() => resolveTarget({ server: 'https://a.supabase.co', key: 'sb_secret_canary123' }, {})).toThrow(/public anonymous/);
  });

  it('redacts canary secrets and strips ANSI and bidi overrides from untrusted terminal text', () => {
    const canary = 'super_secret_key_999';
    const leaked = `Failed with ${canary}, Bearer tok_abc123, sb_secret_xyz, https://u:p@host.example`;
    const clean = redactSecrets(leaked, [canary]);
    expect(clean).not.toContain(canary);
    expect(clean).not.toContain('tok_abc123');
    expect(clean).not.toContain('sb_secret_xyz');
    expect(clean).not.toContain('u:p@');

    const hostile = '\u001b[31mEvil\u001b[0m\u202EName';
    expect(sanitizeTerminal(hostile)).toBe('EvilName');
  });
});

describe('CLI doctor and mcp config', () => {
  it('maps server problems to documented exit codes and redacts secrets in JSON output', async () => {
    const ok = captureIo({
      checkServer: async () => ({ problem: null, latencyMs: 12 })
    });
    expect(await runCli(['doctor', '--json', '--server', 'https://ok.supabase.co', '--key', 'canary_pub_key_42'], ok.io)).toBe(EXIT_CODES.OK);
    const parsedOk = JSON.parse(ok.stdout());
    expect(parsedOk).toMatchObject({ schemaVersion: 1, status: 'ok', target: { host: 'ok.supabase.co', source: 'flags' }, latencyMs: 12 });
    expect(ok.stdout()).not.toContain('canary_pub_key_42');

    const oldDb = captureIo({
      checkServer: async () => ({ problem: 'oldDatabase', latencyMs: 8, fixUrl: 'https://supabase.com/dashboard/project/x/sql/new' })
    });
    expect(await runCli(['doctor', '--json'], oldDb.io)).toBe(EXIT_CODES.INCOMPATIBLE);
    expect(JSON.parse(oldDb.stdout())).toMatchObject({ status: 'error', problem: 'oldDatabase' });

    const offline = captureIo({
      checkServer: async () => ({ problem: 'unreachable', latencyMs: 0, detail: 'Bearer secret_tok_777' })
    });
    expect(await runCli(['doctor', '--json'], offline.io)).toBe(EXIT_CODES.NETWORK);
    expect(offline.stdout()).not.toContain('secret_tok_777');
  });

  it('prints pinned MCP configuration as JSON or client format without writing files', async () => {
    const cursor = captureIo();
    expect(await runCli(['mcp', 'config', '--client', 'cursor', '--name', 'Ada', '--json'], cursor.io)).toBe(EXIT_CODES.OK);
    const payload = JSON.parse(cursor.stdout());
    expect(payload).toMatchObject({
      schemaVersion: 1,
      client: 'cursor',
      mcpServers: { 'pocket-werewolf': { command: 'npx', args: ['-y', '@pocket-werewolf/mcp', '--name', 'Ada'] } }
    });

    const claude = captureIo();
    expect(await runCli(['mcp', 'config', '--client', 'claude-code', '--live'], claude.io)).toBe(EXIT_CODES.OK);
    expect(claude.stdout().trim()).toBe('claude mcp add pocket-werewolf -- npx -y @pocket-werewolf/mcp --name Claude --live');

    const invalid = captureIo();
    expect(await runCli(['mcp', 'config', '--client', 'unknown'], invalid.io)).toBe(EXIT_CODES.INVALID_ARGS);
  });
});

describe('CLI play against local SQL', () => {
  const local = createLocalSupabase();
  let serverUrl: string;
  const httpServer = createServer(async (req, res) => {
    await (await local).handle(req, res);
  });

  beforeAll(async () => {
    await local;
    httpServer.listen(0, '127.0.0.1');
    await once(httpServer, 'listening');
    serverUrl = 'http://127.0.0.1:' + (httpServer.address() as AddressInfo).port;
  }, 30_000);

  afterAll(async () => {
    httpServer.close();
    await (await local).close();
  });

  it('joins an AI-enabled room, executes piped commands in JSON Lines mode, and leaves cleanly on EOF', async () => {
    const host = new WerewolfClient({ server: serverUrl, publicKey: 'local', name: 'Host' });
    try {
      const room = await host.create({ people: 2, bots: 2 });
      const stdin = new PassThrough();
      stdin.write(JSON.stringify({ id: 'req-1', name: 'ready' }) + '\n');
      stdin.write('leave\n');
      stdin.end();

      const run = captureIo({ stdin });
      const code = await runCli(
        ['play', room.code, '--name', 'CliAda', '--server', serverUrl, '--key', 'local', '--json'],
        run.io
      );
      expect(code).toBe(EXIT_CODES.OK);
      const events = run.stdout().trim().split('\n').map(line => JSON.parse(line));
      expect(events.some(e => e.event === 'joined' && e.code === room.code)).toBe(true);
      expect(events.some(e => e.event === 'outcome' && e.id === 'req-1' && e.outcome === 'accepted')).toBe(true);
      expect(events.some(e => e.event === 'left' && e.code === room.code)).toBe(true);

      // Host confirms CLI seat cleanly left the room
      const after = await host.look();
      expect(after.players.some(p => p.name === 'CliAda')).toBe(false);
    } finally {
      await host.close();
    }
  }, 30_000);
});
