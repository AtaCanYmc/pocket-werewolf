// @vitest-environment node
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable, Writable } from 'node:stream';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  EXIT_CODES,
  buildSchedule,
  runArena,
  runCli,
  validateArenaManifest,
  type ArenaManifest
} from '../../packages/cli/src/index';

let tempDir: string;

beforeAll(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'pw-arena-test-'));
  writeFileSync(join(tempDir, 'valid.json'), JSON.stringify({
    schemaVersion: 1,
    backend: 'local',
    models: ['fake/legal', 'fake/invalid'],
    bots: 2,
    games: 2,
    concurrency: 1,
    scheduleSeed: 42,
    limits: { requests: 100, tokens: 50_000, usd: 0, seconds: 60 },
    allowPaid: false,
    traces: false
  }));
});

afterAll(() => {
  if (tempDir) rmSync(tempDir, { recursive: true, force: true });
});

describe('Arena manifest validation and dry-run', () => {
  const base: ArenaManifest = {
    schemaVersion: 1,
    backend: 'local',
    models: ['fake/legal', 'fake/invalid'],
    bots: 2,
    games: 2,
    concurrency: 1,
    scheduleSeed: 42,
    limits: { requests: 50, tokens: 10_000, usd: 0, seconds: 60 },
    allowPaid: false,
    traces: false
  };

  it('rejects unknown fields, invalid player counts, and unapproved paid models', () => {
    expect(() => validateArenaManifest({ ...base, unexpected: true })).toThrow(/Unknown arena config/);
    expect(() => validateArenaManifest({ ...base, models: ['fake/legal'], bots: 2 })).toThrow(/between 4 and 40/);
    expect(() => validateArenaManifest({ ...base, models: ['openai/gpt-4o-mini'], bots: 3 })).toThrow(/allowPaid/);
    expect(validateArenaManifest({ ...base, models: ['openai/gpt-4o-mini'], bots: 3, allowPaid: true }).allowPaid).toBe(true);
  });

  it('produces deterministic seat rotation for a given scheduleSeed and supports --dry-run', async () => {
    expect(buildSchedule(base)).toEqual(buildSchedule(base));

    let out = '';
    const stdout = new Writable({ write(c, _e, cb) { out += c.toString(); cb(); } });
    const stderr = new Writable({ write(_c, _e, cb) { cb(); } });
    const code = await runCli(['ai', 'arena', '--config', join(tempDir, 'valid.json'), '--dry-run', '--json'], {
      stdout, stderr, stdin: Readable.from([]), env: {}
    });
    expect(code).toBe(EXIT_CODES.OK);
    const parsed = JSON.parse(out);
    expect(parsed).toMatchObject({ schemaVersion: 1, status: 'dry-run' });
    expect(parsed.schedule).toHaveLength(2);
  });
});

describe('Arena execution, artifacts, and resume', () => {
  it('runs two fake-model games, writes versioned artifacts, quarantines torn JSONL, and resumes cleanly', async () => {
    const webDir = mkdtempSync(join(tmpdir(), 'pw-arena-web-'));
    writeFileSync(join(webDir, 'index.html'), '<!doctype html><div id="root"></div>');
    const outDir = join(tempDir, 'results');
    const manifest = validateArenaManifest(JSON.parse(readFileSync(join(tempDir, 'valid.json'), 'utf8')));

    try {
      const first = await runArena({
        manifest,
        outputDir: outDir,
        env: {},
        cliVersion: '0.0.0-test',
        sdkVersion: '0.0.0-sdk',
        serverOptions: { webDir, schemaPath: join(process.cwd(), 'supabase/schema.sql') },
        tickMs: 25,
        hostPauseMs: 50,
        turnTimeoutMs: 2000
      });

      expect(first.summary.scheduled).toBe(2);
      expect(first.summary.completed + first.summary.failed + first.summary.aborted).toBe(2);
      expect(Object.keys(first.summary.byModel).sort()).toEqual(['fake/invalid', 'fake/legal']);

      const savedManifest = JSON.parse(readFileSync(join(first.runDir, 'manifest.json'), 'utf8'));
      expect(savedManifest).toMatchObject({ schemaVersion: 1, runId: first.summary.runId });
      expect(savedManifest.reproducibilityNote).toContain('scheduleSeed');

      // Simulate crash: append a torn JSONL line and remove game 2 from checkpoint, then resume
      appendFileSync(join(first.runDir, 'games.jsonl'), '{"schemaVersion":1,"broken":');
      const cpPath = join(first.runDir, 'checkpoint.json');
      const cp = JSON.parse(readFileSync(cpPath, 'utf8'));
      cp.completedGames = [1];
      writeFileSync(cpPath, JSON.stringify(cp, null, 2));

      const resumed = await runArena({
        manifest,
        outputDir: outDir,
        resumeDir: first.runDir,
        env: {},
        cliVersion: '0.0.0-test',
        sdkVersion: '0.0.0-sdk',
        serverOptions: { webDir, schemaPath: join(process.cwd(), 'supabase/schema.sql') },
        tickMs: 25,
        hostPauseMs: 50,
        turnTimeoutMs: 2000
      });
      const finalCp = JSON.parse(readFileSync(cpPath, 'utf8'));
      expect(finalCp.completedGames).toEqual([1, 2]);
      expect(resumed.summary.runId).toBe(first.summary.runId);
      // Verify games.jsonl has no corrupt lines after resume
      const lines = readFileSync(join(first.runDir, 'games.jsonl'), 'utf8').trim().split('\n');
      expect(() => lines.map(l => JSON.parse(l))).not.toThrow();

      // Resuming with a different manifest fails closed
      await expect(runArena({
        manifest: { ...manifest, games: 5 },
        outputDir: outDir,
        resumeDir: first.runDir,
        env: {},
        cliVersion: '0.0.0-test',
        sdkVersion: '0.0.0-sdk'
      })).rejects.toMatchObject({ code: 'MANIFEST_MISMATCH' });
    } finally {
      rmSync(webDir, { recursive: true, force: true });
    }
  }, 120_000);
});
