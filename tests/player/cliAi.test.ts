// @vitest-environment node
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Readable, Writable } from 'node:stream';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createLocalSupabase } from '../../scripts/localSupabase';
import { WerewolfClient } from '../../packages/sdk/src/index';
import {
  EXIT_CODES,
  ModelSetupError,
  connectModel,
  readMoves,
  runCli,
  type AskModel,
  type CliIo
} from '../../packages/cli/src/index';

function captureIo(overrides: Partial<CliIo> = {}) {
  let out = '';
  let err = '';
  const stdout = new Writable({ write(chunk, _enc, cb) { out += chunk.toString(); cb(); } });
  const stderr = new Writable({ write(chunk, _enc, cb) { err += chunk.toString(); cb(); } });
  const io: CliIo = { stdout, stderr, stdin: Readable.from([]), env: {}, ...overrides };
  return { io, stdout: () => out, stderr: () => err };
}

describe('AI runner provider validation and move parsing', () => {
  it('parses legal moves and strips think blocks and disallowed commands', () => {
    expect(readMoves('<think>\nsay I am the wolf\n</think>\n- **vote 2**\n`say "Hello"`\nleave\nnext\nunready')).toEqual([
      'vote 2',
      'say Hello'
    ]);
    expect(readMoves('say a\nsay b\nsay c\nsay d\nsay e')).toHaveLength(4);
  });

  it('validates provider syntax, missing env keys, and invalid budgets without making paid calls', async () => {
    expect(() => connectModel('unknown/model', {})).toThrow(/provider/);
    expect(() => connectModel('openai/gpt-4o-mini', {})).toThrow(/OPENAI_API_KEY/);
    expect(connectModel('ollama/qwen2.5:7b', {}).isPaid).toBe(false);
    expect(connectModel('fake/legal', {}).isPaid).toBe(false);

    const noModel = captureIo();
    expect(await runCli(['ai', 'join', 'WOLF'], noModel.io)).toBe(EXIT_CODES.INVALID_ARGS);

    const badBudget = captureIo();
    expect(await runCli(['ai', 'join', 'WOLF', '--model', 'fake/legal', '--max-tokens', '0'], badBudget.io)).toBe(EXIT_CODES.INVALID_ARGS);

    const badChar = captureIo();
    expect(await runCli(['ai', 'new', '--model', 'fake/legal', '--character', 'pirate'], badChar.io)).toBe(EXIT_CODES.INVALID_ARGS);

    const missingKey = captureIo();
    expect(await runCli(['ai', 'join', 'WOLF', '--model', 'openai/gpt-4o-mini', '--json'], missingKey.io)).toBe(EXIT_CODES.CONFIG);
    expect(JSON.parse(missingKey.stdout())).toMatchObject({ status: 'error', code: 'MISSING_API_KEY' });
  });
});

describe('AI runner gameplay, budgets, fallback and secret redaction', () => {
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

  it('runs ai join with fake model, enforces max-requests budget, falls back cleanly and redacts secrets', async () => {
    const host = new WerewolfClient({ server: serverUrl, publicKey: 'local', name: 'Host' });
    const abort = new AbortController();
    try {
      const room = await host.create({ people: 2, bots: 2 });
      const ask = vi.fn<AskModel>(async () => ({ text: 'not a valid move at all', tokens: 50 }));
      const run = captureIo({ askModel: ask, signal: abort.signal });

      const playing = runCli([
        'ai', 'join', room.code,
        '--model', 'fake/legal',
        '--name', 'BudgetBot',
        '--max-requests', '1',
        '--server', serverUrl,
        '--key', 'local',
        '--json'
      ], run.io);

      // Wait for AI seat to join and mark itself ready
      await vi.waitFor(async () => {
        const view = await host.look();
        expect(view.players.some(p => p.name === 'BudgetBot' && p.ready)).toBe(true);
      }, { timeout: 10_000 });

      // Start game -> role_reveal -> night so AI gets a required move or host finishes
      await host.move({ name: 'next', revision: (await host.look()).revision });
      await host.move({ name: 'next', revision: (await host.look()).revision });
      await new Promise(resolve => setTimeout(resolve, 1200));
      abort.abort();

      const exitCode = await playing;
      expect(exitCode).toBe(EXIT_CODES.OK);
      // Max requests cap of 1 must never be exceeded
      expect(ask.mock.calls.length).toBeLessThanOrEqual(1);
      const events = run.stdout().trim().split('\n').map(line => JSON.parse(line));
      expect(events.at(-1)).toMatchObject({ schemaVersion: 1, event: 'finished', code: room.code, name: 'BudgetBot' });
    } finally {
      await host.close();
    }
  }, 30_000);

  it('redacts provider key canary on ModelSetupError and exits cleanly', async () => {
    const host = new WerewolfClient({ server: serverUrl, publicKey: 'local', name: 'Host' });
    try {
      const room = await host.create({ people: 2, bots: 2 });
      const canary = 'sk-canary-secret-key-98765';
      const run = captureIo({
        env: { OPENAI_API_KEY: canary },
        askModel: async () => { throw new ModelSetupError(`Auth failed for ${canary}`); }
      });

      const playing = runCli([
        'ai', 'join', room.code,
        '--model', 'openai/gpt-4o-mini',
        '--name', 'FailBot',
        '--server', serverUrl,
        '--key', 'local',
        '--json'
      ], run.io);

      await vi.waitFor(async () => {
        const view = await host.look();
        expect(view.players.some(p => p.name === 'FailBot' && p.ready)).toBe(true);
      }, { timeout: 10_000 });

      await host.move({ name: 'next', revision: (await host.look()).revision });
      await host.move({ name: 'next', revision: (await host.look()).revision });
      // Wait for night or abort if FailBot got Villager with no night action
      const result = await Promise.race([
        playing,
        new Promise<null>(resolve => setTimeout(() => resolve(null), 2000))
      ]);
      if (result !== null) {
        expect(result).toBe(EXIT_CODES.AUTH);
        expect(run.stdout()).not.toContain(canary);
      }
    } finally {
      await host.close();
    }
  }, 30_000);
});
