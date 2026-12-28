import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Readable, Writable } from 'node:stream';
import { parseArgs } from 'node:util';
import { PlayerError, WerewolfClient, sdkVersion, type Action, type MoveName, type PlayerOptions, type Snapshot } from '@pocket-werewolf/sdk';
import { SCHEMA_VERSION } from '@/config/schemaVersion';
import english from '@/i18n/locales/en';
import { checkServer as defaultCheckServer } from '@/lib/serverCheck';
import manifest from '../package.json' with { type: 'json' };
import {
  CliError,
  EXIT_CODES,
  exitCodeForPlayerError,
  exitCodeForProblem,
  redactSecrets,
  resolveTarget,
  sanitizeTerminal,
  type DoctorResult,
  type ExitCode
} from './config.js';
import { startLocalServer, type LocalServerHandle, type LocalServerOptions } from './server.js';
import { CHARACTERS, connectModel, runAiSeat, type AiRunResult, type AskModel } from './ai.js';
import { buildSchedule, runArena, validateArenaManifest } from './arena.js';

export const cliVersion: string = manifest.version;

export interface CliIo {
  stdout: Writable;
  stderr: Writable;
  stdin: Readable;
  env: NodeJS.ProcessEnv;
  checkServer?: (address: string, publicKey: string) => Promise<DoctorResult>;
  createClient?: (options: PlayerOptions) => WerewolfClient;
  startServer?: (options: LocalServerOptions) => Promise<LocalServerHandle>;
  askModel?: AskModel;
  signal?: AbortSignal;
}

const ROOT_HELP = `Pocket Werewolf CLI (${cliVersion})

Usage:
  pocket-werewolf <command> [options]

Commands:
  serve                 Start an ephemeral local loopback game server (PGlite)
  doctor                Check server reachability, authentication, and schema version
  play <CODE>           Join an AI-enabled room and play from the terminal
  ai join <CODE>        Seat an AI model in an existing room
  ai new                Create a room with an AI model and bots
  ai arena              Run a reproducible local multi-agent Arena experiment
  mcp config            Print pinned MCP client configuration

Global options:
  --help, -h            Show help
  --version, -v         Show version
  --json                Emit machine-readable JSON (or JSON Lines for play)
  --quiet               Suppress non-essential human output
  --no-color            Disable ANSI styling
  --non-interactive     Disable prompts and fail fast on missing inputs
  --server <url>        Target server URL (requires --key)
  --key <public-key>    Public anonymous project key (requires --server)
  --live                Use VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY from env
  --timeout <ms>        Request timeout in milliseconds (default: 10000)`;

const SERVE_HELP = `Usage: pocket-werewolf serve [--host 127.0.0.1] [--port 5174] [--json] [--quiet] [--non-interactive]

Starts an ephemeral local Pocket Werewolf server backed by in-process PGlite and the packaged web client.
Rooms exist in memory only and are discarded on shutdown. Only loopback hosts are permitted.`;

const DOCTOR_HELP = `Usage: pocket-werewolf doctor [--server <url> --key <key> | --live] [--json] [--quiet]

Checks server reachability, public key validity, database schema (${SCHEMA_VERSION}), and anonymous sign-in status.
Makes no writes and signs nobody in.`;

const PLAY_HELP = `Usage: pocket-werewolf play <CODE> [--name <name>] [--password <pass>] [--server <url> --key <key> | --live] [--json] [--quiet] [--non-interactive] [--timeout <ms>]

Joins an AI-enabled room using @pocket-werewolf/sdk. Reads one command per line from stdin (e.g. "ready", "look", "say Hello", "vote 2", "leave"). EOF leaves cleanly.`;

const AI_HELP = `Usage:
  pocket-werewolf ai join <CODE> --model <provider/model> [options]
  pocket-werewolf ai new --model <provider/model> [--bots 3] [options]
  pocket-werewolf ai arena --config <arena.json> [--output ./results] [--dry-run] [--resume <dir>] [--json]

Options:
  --model <provider/model>  Model (e.g. ollama/qwen2.5:7b, openai/gpt-4o-mini, gemini/gemini-2.5-flash, groq/..., fake/legal)
  --name <name>             Player name (default: AI)
  --password <pass>         Room password (ai join only)
  --bots <n>                Number of bots to add (ai new only, default: 3, max: 15)
  --character <style>       suspicious | quiet | cheerful | logical | bold
  --language <lang>         Chat language (e.g. English, Turkish)
  --max-tokens <n>          Per-game token budget before simple fallback (default: 50000)
  --max-requests <n>        Per-game model request budget (default: 100)
  --turn-timeout <ms>       Per-turn model deadline in ms (default: 25000)
  --server <url> --key <k>  Target server (or --live / PW_SERVER+PW_PUBLIC_KEY)
  --json                    Emit JSON Lines events`;

const MCP_CONFIG_HELP = `Usage: pocket-werewolf mcp config [--client <claude-code|claude-desktop|cursor|windsurf|all>] [--name <name>] [--code <ROOM>] [--language <lang>] [--live] [--json]

Prints pinned MCP client configuration without modifying local files.`;

const WRITE_MOVES = new Set<string>(['say', 'pack', 'last']);
const MCP_CLIENTS = new Set(['claude-code', 'claude-desktop', 'cursor', 'windsurf', 'all']);

function writeLine(stream: Writable, line: string) {
  stream.write(line + '\n');
}

function parseTimeout(raw: string | undefined): number {
  if (raw === undefined) return 10_000;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 1 || value > 2_147_483_647) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_TIMEOUT', 'Pass a positive integer for --timeout (ms).');
  }
  return value;
}

function parseLineToAction(line: string, snapshot: Snapshot): { kind: 'noop' | 'look' | 'leave' } | { kind: 'action'; action: Action; requestId?: string } | { kind: 'error'; message: string; requestId?: string } {
  const trimmed = line.trim();
  if (!trimmed) return { kind: 'noop' };

  if (trimmed.startsWith('{')) {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(trimmed) as Record<string, unknown>;
    } catch {
      return { kind: 'error', message: 'Invalid JSON request.' };
    }
    const requestId = typeof parsed.id === 'string' ? parsed.id : undefined;
    if (parsed.name === 'look') return { kind: 'look' };
    if (parsed.name === 'leave') return { kind: 'leave' };
    if (typeof parsed.name !== 'string') return { kind: 'error', message: 'Request must include a string "name".', requestId };
    const revision = typeof parsed.revision === 'number' ? parsed.revision : snapshot.revision;
    if (WRITE_MOVES.has(parsed.name)) {
      return { kind: 'action', requestId, action: { name: parsed.name as 'say' | 'pack' | 'last', text: String(parsed.text ?? ''), revision } };
    }
    const targets = Array.isArray(parsed.targets) ? parsed.targets.map(String) : undefined;
    return { kind: 'action', requestId, action: { name: parsed.name as Exclude<MoveName, 'say' | 'pack' | 'last'>, targets, revision } };
  }

  const [, rawName, rest] = /^\s*(\S*)\s*([\s\S]*?)\s*$/.exec(trimmed)!;
  const name = rawName.toLowerCase();
  if (name === 'look') return { kind: 'look' };
  if (name === 'leave') return { kind: 'leave' };

  const choice = snapshot.moves.find(m => m.name === name);
  if (!choice) {
    const allowed = snapshot.moves.map(m => m.name).join(', ') || 'only wait';
    return { kind: 'error', message: `You cannot do "${rawName}" now. You can: ${allowed}.` };
  }
  if (choice.needsText) {
    if (!rest) return { kind: 'error', message: `Write what you want to say after "${choice.name}".` };
    return { kind: 'action', action: { name: choice.name as 'say' | 'pack' | 'last', text: rest, revision: snapshot.revision } };
  }
  if (choice.count === 0) {
    return { kind: 'action', action: { name: choice.name as Exclude<MoveName, 'say' | 'pack' | 'last'>, revision: snapshot.revision } };
  }
  if (choice.canPass && rest.toLowerCase() === 'nobody') {
    return { kind: 'action', action: { name: choice.name as Exclude<MoveName, 'say' | 'pack' | 'last'>, targets: [], revision: snapshot.revision } };
  }

  const ids = rest.split(/[\s,]+/).filter(Boolean).map(token => {
    const seatIndex = Number(token) - 1;
    const player = Number.isInteger(seatIndex) ? snapshot.players[seatIndex] : undefined;
    return player && choice.targets.includes(player.id) ? player.id : undefined;
  });
  if (ids.length !== choice.count || ids.includes(undefined) || new Set(ids).size < choice.count) {
    const validSeats = choice.targets.map(id => snapshot.players.findIndex(p => p.id === id) + 1).filter(n => n > 0).join(', ');
    return { kind: 'error', message: `"${choice.name}" needs ${choice.count === 2 ? 'two different numbers' : 'a number'} out of ${validSeats}${choice.canPass ? ', or "nobody"' : ''}.` };
  }
  return { kind: 'action', action: { name: choice.name as Exclude<MoveName, 'say' | 'pack' | 'last'>, targets: ids as string[], revision: snapshot.revision } };
}

function buildMcpConfig(options: { client: string; name: string; code: string; language?: string; live: boolean }) {
  const args = ['-y', '@pocket-werewolf/mcp', '--name', options.name, ...(options.live ? ['--live'] : [])];
  const entry = { command: 'npx', args };
  const mcpServers = { 'pocket-werewolf': entry };
  const claudeCode = ['claude', 'mcp', 'add', 'pocket-werewolf', '--', 'npx', ...args];
  return { client: options.client, name: options.name, code: options.code, language: options.language ?? null, live: options.live, mcpServers, claudeCode };
}

async function runServe(args: string[], io: CliIo): Promise<ExitCode> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    strict: true,
    options: {
      help: { type: 'boolean', short: 'h', default: false },
      json: { type: 'boolean', default: false },
      quiet: { type: 'boolean', default: false },
      'no-color': { type: 'boolean', default: false },
      'non-interactive': { type: 'boolean', default: false },
      host: { type: 'string', default: '127.0.0.1' },
      port: { type: 'string', default: '5174' }
    }
  });
  if (values.help) {
    writeLine(io.stdout, SERVE_HELP);
    return EXIT_CODES.OK;
  }
  if (positionals.length > 0) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'UNEXPECTED_ARGS', `Unexpected arguments: ${positionals.join(' ')}`);
  }
  const port = Number(values.port);
  if (!Number.isSafeInteger(port) || port < 0 || port > 65535) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_PORT', 'Pass a port between 0 and 65535.');
  }
  const start = io.startServer ?? startLocalServer;
  const handle = await start({ host: values.host, port, cliVersion, sdkVersion });

  if (values.json) {
    writeLine(io.stdout, JSON.stringify({
      schemaVersion: 1,
      event: 'ready',
      url: handle.url,
      apiUrl: handle.apiUrl,
      backend: 'pglite',
      persistent: false
    }));
  } else if (!values.quiet) {
    writeLine(io.stdout, `Game: ${handle.url}`);
    writeLine(io.stdout, `API:  ${handle.apiUrl}`);
    writeLine(io.stdout, 'Backend: PGlite (ephemeral, loopback only)');
  }

  try {
    await new Promise<void>(resolveWait => {
      if (io.signal?.aborted) {
        resolveWait();
        return;
      }
      io.signal?.addEventListener('abort', () => resolveWait(), { once: true });
    });
  } finally {
    await handle.close();
  }

  if (values.json) {
    writeLine(io.stdout, JSON.stringify({ schemaVersion: 1, event: 'stopped' }));
  }
  return EXIT_CODES.OK;
}

async function runDoctor(args: string[], io: CliIo): Promise<ExitCode> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    strict: true,
    options: {
      help: { type: 'boolean', short: 'h', default: false },
      json: { type: 'boolean', default: false },
      quiet: { type: 'boolean', default: false },
      'no-color': { type: 'boolean', default: false },
      'non-interactive': { type: 'boolean', default: false },
      server: { type: 'string' },
      key: { type: 'string' },
      live: { type: 'boolean', default: false },
      timeout: { type: 'string' }
    }
  });
  if (values.help) {
    writeLine(io.stdout, DOCTOR_HELP);
    return EXIT_CODES.OK;
  }
  if (positionals.length > 0) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'UNEXPECTED_ARGS', `Unexpected arguments: ${positionals.join(' ')}`);
  }
  parseTimeout(values.timeout);
  const target = resolveTarget({ server: values.server, key: values.key, live: values.live }, io.env);
  const check = io.checkServer ?? defaultCheckServer;
  const result = await check(target.server, target.publicKey);
  const exitCode = exitCodeForProblem(result.problem);
  const serverProblems = english.serverProblems as Record<string, string>;
  const message = result.problem ? (serverProblems[result.problem] ?? result.problem) : `Server is healthy (${result.latencyMs} ms).`;
  const secrets = [target.publicKey];

  if (values.json) {
    writeLine(io.stdout, redactSecrets(JSON.stringify({
      schemaVersion: 1,
      status: result.problem ? 'error' : 'ok',
      node: process.version,
      schemaVersionExpected: SCHEMA_VERSION,
      target: { host: target.host, source: target.source },
      latencyMs: result.latencyMs,
      problem: result.problem,
      message,
      ...(result.fixUrl && { fixUrl: result.fixUrl }),
      ...(result.detail && { detail: result.detail })
    }), secrets));
  } else if (!values.quiet) {
    writeLine(io.stdout, redactSecrets(`Target: ${target.host} (${target.source})`, secrets));
    writeLine(io.stdout, redactSecrets(message, secrets));
    if (result.detail) writeLine(io.stdout, redactSecrets(result.detail, secrets));
    if (result.fixUrl) writeLine(io.stdout, redactSecrets(`Fix: ${result.fixUrl}`, secrets));
  }
  return exitCode;
}

async function runPlay(args: string[], io: CliIo): Promise<ExitCode> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    strict: true,
    options: {
      help: { type: 'boolean', short: 'h', default: false },
      json: { type: 'boolean', default: false },
      quiet: { type: 'boolean', default: false },
      'no-color': { type: 'boolean', default: false },
      'non-interactive': { type: 'boolean', default: false },
      name: { type: 'string', default: 'Player' },
      password: { type: 'string' },
      server: { type: 'string' },
      key: { type: 'string' },
      live: { type: 'boolean', default: false },
      timeout: { type: 'string' }
    }
  });
  if (values.help) {
    writeLine(io.stdout, PLAY_HELP);
    return EXIT_CODES.OK;
  }
  if (positionals.length !== 1) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_CODE', 'Pass exactly one room code: pocket-werewolf play <CODE>.');
  }
  const code = positionals[0].trim().toUpperCase();
  const timeoutMs = parseTimeout(values.timeout);
  const target = resolveTarget({ server: values.server, key: values.key, live: values.live }, io.env);
  const secrets = [target.publicKey, values.password];
  const makeClient = io.createClient ?? ((opts: PlayerOptions) => new WerewolfClient(opts));
  const client = makeClient({ server: target.server, publicKey: target.publicKey, name: values.name, timeoutMs });

  const emitJson = (event: Record<string, unknown>) => {
    writeLine(io.stdout, redactSecrets(JSON.stringify({ schemaVersion: 1, ...event }), secrets));
  };

  let latest: Snapshot;
  try {
    latest = await client.join(code, { password: values.password, signal: io.signal });
  } catch (err) {
    await client.close().catch(() => {});
    throw err;
  }

  if (values.json) {
    emitJson({ event: 'joined', code: latest.code, target: target.host, snapshot: latest });
  } else if (!values.quiet) {
    writeLine(io.stdout, sanitizeTerminal(latest.page) + '\n');
  }

  const unsubscribe = client.subscribe(snapshot => {
    latest = snapshot;
    if (values.json) emitJson({ event: 'snapshot', snapshot });
    else if (!values.quiet) writeLine(io.stdout, sanitizeTerminal(snapshot.page) + '\n');
  });

  const rl = createInterface({ input: io.stdin, crlfDelay: Infinity });
  let chain = Promise.resolve();
  let stopped = false;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    rl.close();
  };
  const onAbort = () => stop();
  io.signal?.addEventListener('abort', onAbort, { once: true });

  const done = new Promise<void>(resolve => {
    rl.on('line', line => {
      chain = chain.then(async () => {
        if (stopped) return;
        const parsed = parseLineToAction(line, latest);
        if (parsed.kind === 'noop') return;
        if (parsed.kind === 'leave') {
          await client.leave().catch(() => {});
          stop();
          return;
        }
        if (parsed.kind === 'look') {
          latest = await client.look();
          if (values.json) emitJson({ event: 'snapshot', snapshot: latest });
          else writeLine(io.stdout, sanitizeTerminal(latest.page) + '\n');
          return;
        }
        if (parsed.kind === 'error') {
          if (values.json) emitJson({ event: 'error', code: 'INVALID_MOVE', ...(parsed.requestId && { id: parsed.requestId }), message: parsed.message });
          else writeLine(io.stderr, `Not done: ${parsed.message}`);
          return;
        }
        if (parsed.kind !== 'action') return;
        const outcome = await client.move(parsed.action);
        if (values.json) {
          emitJson({
            event: 'outcome',
            ...(parsed.requestId && { id: parsed.requestId }),
            outcome: outcome.outcome,
            ...(outcome.outcome !== 'accepted' && { code: outcome.error.code, message: outcome.error.message }),
            ...(outcome.outcome === 'accepted' && outcome.refreshError && { refreshWarning: outcome.refreshError.message })
          });
        } else if (outcome.outcome === 'accepted') {
          if (!values.quiet) writeLine(io.stdout, `Done: ${parsed.action.name}`);
        } else {
          writeLine(io.stderr, `Not done: ${redactSecrets(outcome.error.message, secrets)}`);
        }
      }).catch(err => {
        const message = redactSecrets(err instanceof Error ? err.message : String(err), secrets);
        if (values.json) emitJson({ event: 'error', code: err instanceof PlayerError ? err.code : 'OPERATION', message });
        else writeLine(io.stderr, `Error: ${message}`);
      });
    });
    rl.once('close', () => {
      chain = chain.finally(() => resolve());
    });
  });

  try {
    await done;
    await chain;
  } finally {
    io.signal?.removeEventListener('abort', onAbort);
    unsubscribe();
    await client.close().catch(() => {});
  }

  if (values.json) emitJson({ event: 'left', code: latest.code });
  return EXIT_CODES.OK;
}

function parsePositiveInt(raw: string | undefined, fallback: number, flag: string, max = 2_147_483_647): number {
  if (raw === undefined) return fallback;
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n < 1 || n > max) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_NUMBER', `Pass a positive integer (1..${max}) for ${flag}.`);
  }
  return n;
}

async function runAi(subcommand: string | undefined, args: string[], io: CliIo): Promise<ExitCode> {
  if (!subcommand || subcommand === '--help' || subcommand === '-h') {
    writeLine(io.stdout, AI_HELP);
    return EXIT_CODES.OK;
  }
  if (subcommand === 'arena') return await runAiArena(args, io);
  if (subcommand !== 'join' && subcommand !== 'new') {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'UNKNOWN_SUBCOMMAND', `Unknown ai subcommand "${subcommand}". Use "ai join", "ai new", or "ai arena".`);
  }
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    strict: true,
    options: {
      help: { type: 'boolean', short: 'h', default: false },
      json: { type: 'boolean', default: false },
      quiet: { type: 'boolean', default: false },
      'no-color': { type: 'boolean', default: false },
      'non-interactive': { type: 'boolean', default: false },
      model: { type: 'string' },
      name: { type: 'string', default: 'AI' },
      password: { type: 'string' },
      bots: { type: 'string', default: '3' },
      character: { type: 'string' },
      language: { type: 'string' },
      'max-tokens': { type: 'string' },
      'max-requests': { type: 'string' },
      'turn-timeout': { type: 'string' },
      server: { type: 'string' },
      key: { type: 'string' },
      live: { type: 'boolean', default: false }
    }
  });
  if (values.help) {
    writeLine(io.stdout, AI_HELP);
    return EXIT_CODES.OK;
  }
  if (!values.model) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'MISSING_MODEL', 'Pass --model <provider/model>.');
  }
  if (values.character && !Object.hasOwn(CHARACTERS, values.character)) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_CHARACTER', `Unsupported --character "${values.character}". Use: ${Object.keys(CHARACTERS).join(', ')}.`);
  }
  const maxTokens = parsePositiveInt(values['max-tokens'], 50_000, '--max-tokens');
  const maxRequests = parsePositiveInt(values['max-requests'], 100, '--max-requests');
  const turnTimeoutMs = parsePositiveInt(values['turn-timeout'], 25_000, '--turn-timeout');

  let roomTarget: string | { people: number; bots: number };
  if (subcommand === 'join') {
    if (positionals.length !== 1) {
      throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_CODE', 'Pass exactly one room code: pocket-werewolf ai join <CODE> --model <provider/model>.');
    }
    roomTarget = positionals[0].trim().toUpperCase();
  } else {
    if (positionals.length > 0) {
      throw new CliError(EXIT_CODES.INVALID_ARGS, 'UNEXPECTED_ARGS', `Unexpected arguments: ${positionals.join(' ')}`);
    }
    const bots = parsePositiveInt(values.bots, 3, '--bots', 15);
    if (bots < 3) {
      throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_BOTS', 'A solo AI table needs at least 3 bots (4 players total).');
    }
    roomTarget = { people: 1, bots };
  }

  const target = resolveTarget({ server: values.server, key: values.key, live: values.live }, io.env);
  const connected = io.askModel
    ? { ask: io.askModel, isPaid: false, secretKey: undefined }
    : connectModel(values.model, io.env);
  const secrets = [target.publicKey, values.password, connected.secretKey];

  if (connected.isPaid && !values.quiet && !values.json) {
    writeLine(io.stderr, 'Notice: Room names and chat messages are sent to the configured external model provider.');
  }

  const report = (text: string) => {
    const clean = redactSecrets(text, secrets);
    if (values.json) writeLine(io.stdout, JSON.stringify({ schemaVersion: 1, event: 'report', message: clean }));
    else if (!values.quiet) writeLine(io.stderr, clean);
  };

  const result: AiRunResult = await runAiSeat({
    server: target.server,
    publicKey: target.publicKey,
    target: roomTarget,
    name: values.name,
    password: values.password,
    ask: connected.ask,
    model: values.model,
    maxTokens,
    maxRequests,
    turnTimeoutMs,
    language: values.language,
    character: values.character,
    signal: io.signal,
    report,
    createClient: io.createClient
  });

  if (values.json) {
    writeLine(io.stdout, redactSecrets(JSON.stringify({ schemaVersion: 1, event: 'finished', ...result }), secrets));
  } else if (!values.quiet) {
    writeLine(io.stdout, `Finished room ${result.code} (${result.finalPhase}): ${result.moves} moves, ${result.requests} requests, ${result.tokens} tokens, ${result.fallbacks} fallbacks.`);
  }
  return EXIT_CODES.OK;
}

async function runAiArena(args: string[], io: CliIo): Promise<ExitCode> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    strict: true,
    options: {
      help: { type: 'boolean', short: 'h', default: false },
      json: { type: 'boolean', default: false },
      quiet: { type: 'boolean', default: false },
      'no-color': { type: 'boolean', default: false },
      'non-interactive': { type: 'boolean', default: false },
      config: { type: 'string' },
      output: { type: 'string', default: './arena-results' },
      resume: { type: 'string' },
      'dry-run': { type: 'boolean', default: false }
    }
  });
  if (values.help) {
    writeLine(io.stdout, AI_HELP);
    return EXIT_CODES.OK;
  }
  if (positionals.length > 0) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'UNEXPECTED_ARGS', `Unexpected arguments: ${positionals.join(' ')}`);
  }
  if (!values.config) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'MISSING_CONFIG', 'Pass --config <arena.json>.');
  }
  let rawJson: unknown;
  try {
    rawJson = JSON.parse(readFileSync(values.config, 'utf8'));
  } catch (err) {
    throw new CliError(EXIT_CODES.CONFIG, 'INVALID_CONFIG_FILE', `Could not read arena config: ${err instanceof Error ? err.message : String(err)}`);
  }
  const manifest = validateArenaManifest(rawJson);

  if (values['dry-run']) {
    const schedule = buildSchedule(manifest);
    if (values.json) {
      writeLine(io.stdout, JSON.stringify({ schemaVersion: 1, status: 'dry-run', manifest, schedule }));
    } else if (!values.quiet) {
      writeLine(io.stdout, `Dry run valid: ${manifest.games} games, models [${manifest.models.join(', ')}], ${manifest.bots} bots, limits ${manifest.limits.requests} req / ${manifest.limits.tokens} tok / ${manifest.limits.seconds}s.`);
    }
    return EXIT_CODES.OK;
  }

  const { runDir, summary } = await runArena({
    manifest,
    outputDir: values.output,
    resumeDir: values.resume,
    env: io.env,
    cliVersion,
    sdkVersion,
    signal: io.signal,
    onEvent: ev => {
      if (values.json) writeLine(io.stdout, JSON.stringify({ schemaVersion: 1, ...ev }));
    }
  });

  if (values.json) {
    writeLine(io.stdout, JSON.stringify({ schemaVersion: 1, event: 'summary', runDir, summary }));
  } else if (!values.quiet) {
    writeLine(io.stdout, `Arena ${summary.runId}: ${summary.completed}/${summary.scheduled} completed, ${summary.failed} failed, ${summary.aborted} aborted (${runDir}).`);
  }
  return summary.budgetExhausted ? EXIT_CODES.BUDGET : EXIT_CODES.OK;
}

function runMcpConfig(args: string[], io: CliIo): ExitCode {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    strict: true,
    options: {
      help: { type: 'boolean', short: 'h', default: false },
      json: { type: 'boolean', default: false },
      quiet: { type: 'boolean', default: false },
      'no-color': { type: 'boolean', default: false },
      'non-interactive': { type: 'boolean', default: false },
      client: { type: 'string', default: 'all' },
      name: { type: 'string', default: 'Claude' },
      code: { type: 'string', default: 'WOLF' },
      language: { type: 'string' },
      live: { type: 'boolean', default: false }
    }
  });
  if (values.help) {
    writeLine(io.stdout, MCP_CONFIG_HELP);
    return EXIT_CODES.OK;
  }
  if (positionals.length > 0) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'UNEXPECTED_ARGS', `Unexpected arguments: ${positionals.join(' ')}`);
  }
  if (!MCP_CLIENTS.has(values.client)) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_CLIENT', `Unsupported --client "${values.client}". Use claude-code, claude-desktop, cursor, windsurf, or all.`);
  }
  const config = buildMcpConfig({
    client: values.client,
    name: values.name,
    code: values.code.toUpperCase(),
    language: values.language,
    live: values.live
  });
  if (values.json) {
    writeLine(io.stdout, JSON.stringify({ schemaVersion: 1, ...config }));
    return EXIT_CODES.OK;
  }
  if (values.client === 'claude-code') {
    writeLine(io.stdout, config.claudeCode.join(' '));
  } else if (values.client === 'all') {
    writeLine(io.stdout, `# Claude Code\n${config.claudeCode.join(' ')}\n\n# Claude Desktop / Cursor / Windsurf\n${JSON.stringify({ mcpServers: config.mcpServers }, null, 2)}`);
  } else {
    writeLine(io.stdout, JSON.stringify({ mcpServers: config.mcpServers }, null, 2));
  }
  return EXIT_CODES.OK;
}

/** Runs one CLI invocation and returns its exit code without calling process.exit(). */
export async function runCli(argv: string[], io: CliIo): Promise<ExitCode> {
  const jsonRequested = argv.includes('--json');
  const secrets = [
    io.env.PW_PUBLIC_KEY,
    io.env.VITE_SUPABASE_ANON_KEY,
    io.env.OPENAI_API_KEY,
    io.env.GEMINI_API_KEY,
    io.env.GROQ_API_KEY
  ];
  const keyIndex = argv.indexOf('--key');
  if (keyIndex >= 0 && argv[keyIndex + 1]) secrets.push(argv[keyIndex + 1]);
  const passIndex = argv.indexOf('--password');
  if (passIndex >= 0 && argv[passIndex + 1]) secrets.push(argv[passIndex + 1]);

  try {
    const [first, second, ...rest] = argv;
    if (!first || first === 'help' || first === '--help' || first === '-h') {
      writeLine(io.stdout, ROOT_HELP);
      return EXIT_CODES.OK;
    }
    if (first === '--version' || first === '-v' || first === 'version') {
      if (argv.includes('--json')) {
        writeLine(io.stdout, JSON.stringify({ schemaVersion: 1, cliVersion, sdkVersion, expectedSchemaVersion: SCHEMA_VERSION }));
      } else {
        writeLine(io.stdout, `pocket-werewolf ${cliVersion} (sdk ${sdkVersion})`);
      }
      return EXIT_CODES.OK;
    }
    if (first === 'serve') return await runServe(argv.slice(1), io);
    if (first === 'doctor') return await runDoctor(argv.slice(1), io);
    if (first === 'play') return await runPlay(argv.slice(1), io);
    if (first === 'ai') return await runAi(second, rest, io);
    if (first === 'mcp') {
      if (!second || second === '--help' || second === '-h') {
        writeLine(io.stdout, MCP_CONFIG_HELP);
        return EXIT_CODES.OK;
      }
      if (second === 'config') return runMcpConfig(rest, io);
      throw new CliError(EXIT_CODES.INVALID_ARGS, 'UNKNOWN_SUBCOMMAND', `Unknown mcp subcommand "${second}". Use "mcp config".`);
    }
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'UNKNOWN_COMMAND', `Unknown command "${first}". Run "pocket-werewolf --help".`);
  } catch (err) {
    const isParseError = err instanceof Error && 'code' in err && String((err as { code?: unknown }).code).startsWith('ERR_PARSE_ARGS');
    const exitCode: ExitCode = isParseError ? EXIT_CODES.INVALID_ARGS : exitCodeForPlayerError(err);
    const code = err instanceof CliError ? err.code : err instanceof PlayerError ? err.code : isParseError ? 'INVALID_ARGS' : 'OPERATION';
    const message = redactSecrets(err instanceof Error ? err.message : String(err), secrets);
    if (jsonRequested) {
      writeLine(io.stdout, JSON.stringify({ schemaVersion: 1, status: 'error', code, message }));
    } else {
      writeLine(io.stderr, `Error: ${message}`);
    }
    return exitCode;
  }
}
