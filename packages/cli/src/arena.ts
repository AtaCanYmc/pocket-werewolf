import { createHash, randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SCHEMA_VERSION } from '@/config/schemaVersion';
import { connectModel, runAiSeat, type AskModel } from './ai.js';
import { CliError, EXIT_CODES, redactSecrets } from './config.js';
import { startLocalServer, type LocalServerOptions } from './server.js';

const ALLOWED_MANIFEST_KEYS = new Set([
  'schemaVersion', 'backend', 'models', 'bots', 'games', 'concurrency',
  'scheduleSeed', 'limits', 'allowPaid', 'traces'
]);
const ALLOWED_LIMIT_KEYS = new Set(['requests', 'tokens', 'usd', 'seconds']);
const FAKE_MODELS = new Set(['fake/legal', 'fake/timeout', 'fake/invalid']);

export interface ArenaLimits {
  requests: number;
  tokens: number;
  usd: number;
  seconds: number;
}

export interface ArenaManifest {
  schemaVersion: 1;
  backend: 'local';
  models: string[];
  bots: number;
  games: number;
  concurrency: number;
  scheduleSeed: number;
  limits: ArenaLimits;
  allowPaid: boolean;
  traces: boolean;
}

export interface ArenaGameRecord {
  schemaVersion: 1;
  run: string;
  game: number;
  attempt: number;
  model: string;
  name: string;
  status: 'completed' | 'failed' | 'aborted';
  reason: string | null;
  elapsedMs: number;
  finalPhase: string | null;
  requests: number;
  tokens: number;
  moves: number;
  refusals: number;
  fallbacks: number;
  budgetExhausted: boolean;
  usageSource: 'fake' | 'local' | 'provider';
  unknownUsage: boolean;
}

export interface ArenaSummary {
  schemaVersion: 1;
  runId: string;
  scheduled: number;
  completed: number;
  failed: number;
  aborted: number;
  budgetExhausted: boolean;
  totalRequests: number;
  totalTokens: number;
  byModel: Record<string, {
    attempts: number;
    completed: number;
    failed: number;
    requests: number;
    tokens: number;
    moves: number;
    refusals: number;
    fallbacks: number;
  }>;
}

interface Checkpoint {
  schemaVersion: 1;
  manifestHash: string;
  completedGames: number[];
  requestsUsed: number;
  tokensUsed: number;
}

function assertPositiveInt(value: unknown, field: string, min = 1, max = 1_000_000): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_MANIFEST', `${field} must be an integer between ${min} and ${max}.`);
  }
  return value;
}

/** Validates an Arena JSON manifest offline before any server or model call starts. */
export function validateArenaManifest(raw: unknown): ArenaManifest {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_MANIFEST', 'Arena config must be a JSON object.');
  }
  const obj = raw as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (!ALLOWED_MANIFEST_KEYS.has(key)) {
      throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_MANIFEST', `Unknown arena config field "${key}".`);
    }
  }
  if (obj.schemaVersion !== 1) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_MANIFEST', 'Arena config schemaVersion must be 1.');
  }
  if (obj.backend !== 'local') {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_MANIFEST', 'Arena MVP supports backend "local" only.');
  }
  if (!Array.isArray(obj.models) || obj.models.length < 1 || obj.models.length > 4 || obj.models.some(m => typeof m !== 'string' || !m.includes('/'))) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_MANIFEST', 'models must be an array of 1 to 4 "<provider>/<model>" identifiers.');
  }
  const models = obj.models as string[];
  const bots = assertPositiveInt(obj.bots ?? 3, 'bots', 0, 15);
  if (models.length + bots < 4 || models.length + bots > 40) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_MANIFEST', 'Total players (models + bots) must be between 4 and 40.');
  }
  const games = assertPositiveInt(obj.games, 'games', 1, 1000);
  const concurrency = assertPositiveInt(obj.concurrency ?? 1, 'concurrency', 1, 4);
  const scheduleSeed = assertPositiveInt(obj.scheduleSeed ?? 1, 'scheduleSeed', 0, 2_147_483_647);
  const allowPaid = Boolean(obj.allowPaid ?? false);
  const traces = Boolean(obj.traces ?? false);

  if (!obj.limits || typeof obj.limits !== 'object' || Array.isArray(obj.limits)) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_MANIFEST', 'limits object is required.');
  }
  const lim = obj.limits as Record<string, unknown>;
  for (const key of Object.keys(lim)) {
    if (!ALLOWED_LIMIT_KEYS.has(key)) {
      throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_MANIFEST', `Unknown limits field "${key}".`);
    }
  }
  const requests = assertPositiveInt(lim.requests, 'limits.requests', 1, 1_000_000);
  const tokens = assertPositiveInt(lim.tokens, 'limits.tokens', 1, 100_000_000);
  const seconds = assertPositiveInt(lim.seconds, 'limits.seconds', 1, 86_400);
  if (typeof lim.usd !== 'number' || !Number.isFinite(lim.usd) || lim.usd < 0) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_MANIFEST', 'limits.usd must be a finite non-negative number.');
  }

  for (const spec of models) {
    const provider = spec.split('/')[0];
    if (provider === 'fake') {
      if (!FAKE_MODELS.has(spec)) {
        throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_MANIFEST', `Unsupported fake model "${spec}". Use: ${[...FAKE_MODELS].join(', ')}.`);
      }
      continue;
    }
    if (provider !== 'ollama' && !allowPaid) {
      throw new CliError(EXIT_CODES.CONFIG, 'PAID_OPT_IN_REQUIRED', `Model "${spec}" requires paid opt-in ("allowPaid": true).`);
    }
    if (!['openai', 'gemini', 'groq', 'ollama'].includes(provider)) {
      throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_MANIFEST', `Unsupported provider "${provider}" in "${spec}".`);
    }
  }

  return {
    schemaVersion: 1,
    backend: 'local',
    models,
    bots,
    games,
    concurrency,
    scheduleSeed,
    limits: { requests, tokens, usd: lim.usd, seconds },
    allowPaid,
    traces
  };
}

/** Deterministic PRNG (mulberry32) for seat-order rotation only. SQL role assignment remains random. */
function seededRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildSchedule(manifest: ArenaManifest): { game: number; models: string[] }[] {
  const rng = seededRng(manifest.scheduleSeed);
  const schedule: { game: number; models: string[] }[] = [];
  for (let game = 1; game <= manifest.games; game++) {
    const order = [...manifest.models];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    schedule.push({ game, models: order });
  }
  return schedule;
}

function hashManifest(manifest: ArenaManifest): string {
  return createHash('sha256').update(JSON.stringify(manifest)).digest('hex');
}

function writeAtomic(filePath: string, data: string) {
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, data, { mode: 0o600 });
  renameSync(tmp, filePath);
}

function createModelRunner(spec: string, env: NodeJS.ProcessEnv): { ask: AskModel; usageSource: 'fake' | 'local' | 'provider'; secretKey?: string } {
  if (spec === 'fake/timeout') {
    return {
      usageSource: 'fake',
      ask: (_messages, signal) => new Promise((_resolve, reject) => {
        const fail = () => reject(new Error('Fake model timed out.'));
        const timer = setTimeout(fail, 60_000);
        signal.addEventListener('abort', () => { clearTimeout(timer); fail(); }, { once: true });
      })
    };
  }
  if (spec === 'fake/invalid') {
    return {
      usageSource: 'fake',
      ask: async () => ({ text: 'This is not a legal Werewolf command.', tokens: 10 })
    };
  }
  const connected = connectModel(spec, env);
  return {
    ask: connected.ask,
    usageSource: connected.provider === 'fake' ? 'fake' : connected.provider === 'ollama' ? 'local' : 'provider',
    secretKey: connected.secretKey
  };
}

function sanitizeJsonlOnResume(filePath: string): ArenaGameRecord[] {
  if (!existsSync(filePath)) return [];
  const raw = readFileSync(filePath, 'utf8');
  const lines = raw.split('\n').filter(Boolean);
  const valid: ArenaGameRecord[] = [];
  const cleanLines: string[] = [];
  for (const line of lines) {
    try {
      const parsed = JSON.parse(line) as ArenaGameRecord;
      if (parsed && parsed.schemaVersion === 1 && typeof parsed.game === 'number') {
        valid.push(parsed);
        cleanLines.push(line);
      }
    } catch {
      // Quarantine torn trailing line on resume by dropping it from the active log
    }
  }
  if (cleanLines.length !== lines.length) {
    writeAtomic(filePath, cleanLines.length > 0 ? cleanLines.join('\n') + '\n' : '');
  }
  return valid;
}

function summarizeRecords(runId: string, scheduled: number, records: ArenaGameRecord[], budgetExhausted: boolean): ArenaSummary {
  const byModel: ArenaSummary['byModel'] = {};
  const gameStatuses = new Map<number, Set<ArenaGameRecord['status']>>();
  let totalRequests = 0;
  let totalTokens = 0;

  for (const r of records) {
    totalRequests += r.requests;
    totalTokens += r.tokens;
    if (!gameStatuses.has(r.game)) gameStatuses.set(r.game, new Set());
    gameStatuses.get(r.game)!.add(r.status);

    const entry = byModel[r.model] ??= { attempts: 0, completed: 0, failed: 0, requests: 0, tokens: 0, moves: 0, refusals: 0, fallbacks: 0 };
    entry.attempts++;
    if (r.status === 'completed') entry.completed++;
    else if (r.status === 'failed') entry.failed++;
    entry.requests += r.requests;
    entry.tokens += r.tokens;
    entry.moves += r.moves;
    entry.refusals += r.refusals;
    entry.fallbacks += r.fallbacks;
  }

  let completed = 0;
  let failed = 0;
  let aborted = 0;
  for (const statuses of gameStatuses.values()) {
    if (statuses.has('failed')) failed++;
    else if (statuses.has('aborted')) aborted++;
    else completed++;
  }

  return {
    schemaVersion: 1,
    runId,
    scheduled,
    completed,
    failed,
    aborted,
    budgetExhausted,
    totalRequests,
    totalTokens,
    byModel
  };
}

export interface RunArenaOptions {
  manifest: ArenaManifest;
  outputDir: string;
  resumeDir?: string;
  env: NodeJS.ProcessEnv;
  cliVersion: string;
  sdkVersion: string;
  signal?: AbortSignal;
  serverOptions?: Partial<LocalServerOptions>;
  tickMs?: number;
  hostPauseMs?: number;
  turnTimeoutMs?: number;
  onEvent?: (event: Record<string, unknown>) => void;
}

export async function runArena(options: RunArenaOptions): Promise<{ runDir: string; summary: ArenaSummary }> {
  const { manifest, env, signal, onEvent = () => {} } = options;
  const manifestHash = hashManifest(manifest);
  const schedule = buildSchedule(manifest);
  const secrets = [env.OPENAI_API_KEY, env.GEMINI_API_KEY, env.GROQ_API_KEY];

  let runDir: string;
  let runId: string;
  let completedGames = new Set<number>();
  let requestsUsed = 0;
  let tokensUsed = 0;
  let existingRecords: ArenaGameRecord[] = [];

  if (options.resumeDir) {
    runDir = resolve(options.resumeDir);
    const cpPath = join(runDir, 'checkpoint.json');
    if (!existsSync(cpPath)) {
      throw new CliError(EXIT_CODES.CONFIG, 'MISSING_CHECKPOINT', `No checkpoint.json found in ${runDir}.`);
    }
    const cp = JSON.parse(readFileSync(cpPath, 'utf8')) as Checkpoint;
    if (cp.manifestHash !== manifestHash) {
      throw new CliError(EXIT_CODES.CONFIG, 'MANIFEST_MISMATCH', 'Resume manifest does not match checkpoint manifestHash.');
    }
    runId = (JSON.parse(readFileSync(join(runDir, 'manifest.json'), 'utf8')) as { runId: string }).runId;
    completedGames = new Set(cp.completedGames);
    requestsUsed = cp.requestsUsed;
    tokensUsed = cp.tokensUsed;
    existingRecords = sanitizeJsonlOnResume(join(runDir, 'games.jsonl'));
  } else {
    runId = `arena-${randomUUID().slice(0, 8)}`;
    runDir = join(resolve(options.outputDir), runId);
    mkdirSync(runDir, { recursive: true, mode: 0o700 });
    writeAtomic(join(runDir, 'manifest.json'), JSON.stringify({
      schemaVersion: 1,
      runId,
      manifestHash,
      config: manifest,
      cliVersion: options.cliVersion,
      sdkVersion: options.sdkVersion,
      expectedSchemaVersion: SCHEMA_VERSION,
      node: process.version,
      platform: process.platform,
      startedAt: new Date().toISOString(),
      reproducibilityNote: 'scheduleSeed controls seat-order rotation only; PostgreSQL role assignment and bot tiebreaking remain random.'
    }, null, 2));
  }

  const gamesPath = join(runDir, 'games.jsonl');
  const errorsPath = join(runDir, 'errors.jsonl');
  const checkpointPath = join(runDir, 'checkpoint.json');
  const summaryPath = join(runDir, 'summary.json');
  const records = [...existingRecords];
  const startedAt = Date.now();
  let budgetExhausted = false;

  const saveCheckpoint = () => {
    writeAtomic(checkpointPath, JSON.stringify({
      schemaVersion: 1,
      manifestHash,
      completedGames: [...completedGames].sort((a, b) => a - b),
      requestsUsed,
      tokensUsed
    } satisfies Checkpoint, null, 2));
    writeAtomic(summaryPath, JSON.stringify(summarizeRecords(runId, manifest.games, records, budgetExhausted), null, 2));
  };
  saveCheckpoint();

  for (const item of schedule) {
    if (completedGames.has(item.game)) continue;
    if (signal?.aborted) break;
    const elapsedSec = (Date.now() - startedAt) / 1000;
    if (requestsUsed >= manifest.limits.requests || tokensUsed >= manifest.limits.tokens || elapsedSec >= manifest.limits.seconds) {
      budgetExhausted = true;
      break;
    }

    onEvent({ event: 'game_start', runId, game: item.game, models: item.models });
    const gameStart = Date.now();
    const server = await startLocalServer({
      host: '127.0.0.1',
      port: 0,
      cliVersion: options.cliVersion,
      sdkVersion: options.sdkVersion,
      ...options.serverOptions
    });
    const remainingSec = Math.max(1, manifest.limits.seconds - (Date.now() - startedAt) / 1000);
    const gameAbort = new AbortController();
    const deadlineTimer = setTimeout(() => gameAbort.abort(), remainingSec * 1000);
    const onOuterAbort = () => gameAbort.abort();
    signal?.addEventListener('abort', onOuterAbort, { once: true });

    try {
      const remainingRequests = Math.max(1, manifest.limits.requests - requestsUsed);
      const remainingTokens = Math.max(1, manifest.limits.tokens - tokensUsed);
      const perSeatRequests = Math.max(1, Math.floor(remainingRequests / item.models.length));
      const perSeatTokens = Math.max(1, Math.floor(remainingTokens / item.models.length));

      const hostModel = createModelRunner(item.models[0], env);
      let resolveRoomCode!: (code: string) => void;
      let rejectRoomCode!: (err: unknown) => void;
      const roomCodeReady = new Promise<string>((res, rej) => { resolveRoomCode = res; rejectRoomCode = rej; });

      const wrapSeat = (seatName: string, modelSpec: string, usageSource: 'fake' | 'local' | 'provider', run: Promise<Awaited<ReturnType<typeof runAiSeat>>>): Promise<ArenaGameRecord> =>
        run.then(res => ({
          schemaVersion: 1 as const,
          run: runId,
          game: item.game,
          attempt: 1,
          model: modelSpec,
          name: seatName,
          status: (gameAbort.signal.aborted && res.finalPhase !== 'ended' ? 'aborted' : 'completed') as 'completed' | 'aborted',
          reason: res.finalPhase === 'ended' ? null : (gameAbort.signal.aborted ? 'aborted' : 'incomplete'),
          elapsedMs: Date.now() - gameStart,
          finalPhase: res.finalPhase,
          requests: res.requests,
          tokens: res.tokens,
          moves: res.moves,
          refusals: res.refusals,
          fallbacks: res.fallbacks,
          budgetExhausted: res.budgetExhausted,
          usageSource,
          unknownUsage: false
        })).catch(err => {
          const msg = redactSecrets(err instanceof Error ? err.message : String(err), secrets);
          appendFileSync(errorsPath, JSON.stringify({ schemaVersion: 1, run: runId, game: item.game, attempt: 1, code: 'SEAT_ERROR', message: msg }) + '\n', { mode: 0o600 });
          return {
            schemaVersion: 1 as const,
            run: runId,
            game: item.game,
            attempt: 1,
            model: modelSpec,
            name: seatName,
            status: 'failed' as const,
            reason: msg,
            elapsedMs: Date.now() - gameStart,
            finalPhase: null,
            requests: 0,
            tokens: 0,
            moves: 0,
            refusals: 0,
            fallbacks: 0,
            budgetExhausted: false,
            usageSource,
            unknownUsage: false
          };
        });

      const hostRun = runAiSeat({
        server: server.apiUrl,
        publicKey: 'local',
        target: { people: item.models.length, bots: manifest.bots },
        name: 'AI-1',
        ask: hostModel.ask,
        model: item.models[0],
        maxRequests: perSeatRequests,
        maxTokens: perSeatTokens,
        turnTimeoutMs: options.turnTimeoutMs ?? 5_000,
        tickMs: options.tickMs ?? 50,
        hostPauseMs: options.hostPauseMs ?? 150,
        signal: gameAbort.signal,
        onJoined: resolveRoomCode
      });
      hostRun.catch(rejectRoomCode);
      const seatPromises: Promise<ArenaGameRecord>[] = [
        wrapSeat('AI-1', item.models[0], hostModel.usageSource, hostRun)
      ];

      if (item.models.length > 1) {
        const roomCode = await roomCodeReady.catch(() => null);
        if (roomCode) {
          for (let i = 1; i < item.models.length; i++) {
            const guestSpec = item.models[i];
            const guestModel = createModelRunner(guestSpec, env);
            const guestName = `AI-${i + 1}`;
            seatPromises.push(wrapSeat(guestName, guestSpec, guestModel.usageSource, runAiSeat({
              server: server.apiUrl,
              publicKey: 'local',
              target: roomCode,
              name: guestName,
              ask: guestModel.ask,
              model: guestSpec,
              maxRequests: perSeatRequests,
              maxTokens: perSeatTokens,
              turnTimeoutMs: options.turnTimeoutMs ?? 5_000,
              tickMs: options.tickMs ?? 50,
              hostPauseMs: options.hostPauseMs ?? 150,
              signal: gameAbort.signal
            })));
          }
        }
      }

      const gameRecords = await Promise.all(seatPromises);
      for (const rec of gameRecords) {
        requestsUsed += rec.requests;
        tokensUsed += rec.tokens;
        records.push(rec);
        appendFileSync(gamesPath, JSON.stringify(rec) + '\n', { mode: 0o600 });
        if (rec.budgetExhausted) budgetExhausted = true;
      }
      if (gameRecords.every(r => r.status !== 'aborted')) {
        completedGames.add(item.game);
      }
      saveCheckpoint();
      onEvent({ event: 'game_end', runId, game: item.game, status: gameRecords[0]?.status });
    } finally {
      clearTimeout(deadlineTimer);
      signal?.removeEventListener('abort', onOuterAbort);
      await server.close().catch(() => {});
    }
  }

  const summary = summarizeRecords(runId, manifest.games, records, budgetExhausted);
  writeAtomic(summaryPath, JSON.stringify(summary, null, 2));
  return { runDir, summary };
}
