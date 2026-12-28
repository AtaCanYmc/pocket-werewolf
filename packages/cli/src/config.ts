import { PlayerError } from '@pocket-werewolf/sdk';

export type DoctorProblem =
  | 'badAddress' | 'secretKey' | 'unreachable' | 'paused' | 'quotaUsed' | 'wrongKey'
  | 'noDatabase' | 'oldDatabase' | 'signInsOff' | 'unknown';

export interface DoctorResult {
  problem: DoctorProblem | null;
  latencyMs: number;
  fixUrl?: string;
  detail?: string;
}

export const EXIT_CODES = {
  OK: 0,
  OPERATION: 1,
  INVALID_ARGS: 2,
  CONFIG: 3,
  AUTH: 4,
  NETWORK: 5,
  INCOMPATIBLE: 6,
  BUDGET: 7,
  SIGINT: 130,
  SIGTERM: 143
} as const;

export type ExitCode = (typeof EXIT_CODES)[keyof typeof EXIT_CODES];

export const DEFAULT_LOCAL_SERVER = 'http://localhost:5174/local-supabase';
export const DEFAULT_LOCAL_KEY = 'local';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export class CliError extends Error {
  constructor(
    readonly exitCode: ExitCode,
    readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'CliError';
  }
}

export interface TargetConfig {
  server: string;
  publicKey: string;
  host: string;
  source: 'flags' | 'env' | 'live' | 'default';
}

export interface TargetFlags {
  server?: string;
  key?: string;
  live?: boolean;
}

function isPrivilegedKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true;
  const parts = key.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString()) as { role?: string };
      return payload.role !== 'anon';
    } catch {
      return true;
    }
  }
  return false;
}

export function validateServerUrl(raw: string): URL {
  const trimmed = raw.trim();
  const parsed = URL.canParse(trimmed) ? new URL(trimmed) : null;
  const local = parsed && LOOPBACK_HOSTS.has(parsed.hostname);
  if (!parsed || parsed.username || parsed.password || parsed.search || parsed.hash ||
      !(parsed.protocol === 'https:' || (local && parsed.protocol === 'http:'))) {
    throw new CliError(EXIT_CODES.CONFIG, 'INVALID_SERVER', 'Use an HTTPS server URL or a loopback HTTP URL without credentials or query parameters.');
  }
  return parsed;
}

/**
 * Resolves server URL + public key as an atomic pair from one source.
 * Precedence: flags > PW_SERVER/PW_PUBLIC_KEY > --live (VITE_SUPABASE_*) > loopback default.
 */
export function resolveTarget(flags: TargetFlags, env: NodeJS.ProcessEnv): TargetConfig {
  const flagServer = flags.server?.trim();
  const flagKey = flags.key?.trim();
  if (Boolean(flagServer) !== Boolean(flagKey)) {
    throw new CliError(EXIT_CODES.CONFIG, 'PARTIAL_CONFIG', 'Pass --server and --key together.');
  }
  if (flags.live && flagServer) {
    throw new CliError(EXIT_CODES.CONFIG, 'CONFLICTING_CONFIG', 'Do not combine --live with --server/--key.');
  }

  let server: string;
  let publicKey: string;
  let source: TargetConfig['source'];

  if (flagServer && flagKey) {
    server = flagServer;
    publicKey = flagKey;
    source = 'flags';
  } else if (flags.live) {
    const liveUrl = env.VITE_SUPABASE_URL?.trim();
    const liveKey = env.VITE_SUPABASE_ANON_KEY?.trim();
    if (!liveUrl || !liveKey) {
      throw new CliError(EXIT_CODES.CONFIG, 'MISSING_LIVE_CONFIG', 'Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY for --live.');
    }
    server = liveUrl;
    publicKey = liveKey;
    source = 'live';
  } else {
    const envServer = env.PW_SERVER?.trim();
    const envKey = env.PW_PUBLIC_KEY?.trim();
    if (Boolean(envServer) !== Boolean(envKey)) {
      throw new CliError(EXIT_CODES.CONFIG, 'PARTIAL_CONFIG', 'Set PW_SERVER and PW_PUBLIC_KEY together.');
    }
    if (envServer && envKey) {
      server = envServer;
      publicKey = envKey;
      source = 'env';
    } else {
      server = DEFAULT_LOCAL_SERVER;
      publicKey = DEFAULT_LOCAL_KEY;
      source = 'default';
    }
  }

  const parsed = validateServerUrl(server);
  if (isPrivilegedKey(publicKey)) {
    throw new CliError(EXIT_CODES.AUTH, 'SECRET_KEY', 'Supply a public anonymous project key, never a service or secret key.');
  }
  return {
    server: parsed.href.replace(/\/+$/, ''),
    publicKey,
    host: parsed.host,
    source
  };
}

export function exitCodeForProblem(problem: DoctorProblem | null): ExitCode {
  if (!problem) return EXIT_CODES.OK;
  switch (problem) {
    case 'badAddress': return EXIT_CODES.CONFIG;
    case 'secretKey':
    case 'wrongKey':
    case 'signInsOff': return EXIT_CODES.AUTH;
    case 'unreachable':
    case 'paused':
    case 'quotaUsed': return EXIT_CODES.NETWORK;
    case 'noDatabase':
    case 'oldDatabase': return EXIT_CODES.INCOMPATIBLE;
    default: return EXIT_CODES.OPERATION;
  }
}

export function exitCodeForPlayerError(error: unknown): ExitCode {
  if (error instanceof CliError) return error.exitCode;
  if (error instanceof PlayerError) {
    switch (error.code) {
      case 'INVALID_INPUT': return EXIT_CODES.INVALID_ARGS;
      case 'AUTH':
      case 'AI_DISABLED': return EXIT_CODES.AUTH;
      case 'TIMEOUT':
      case 'DISCONNECTED': return EXIT_CODES.NETWORK;
      case 'SCHEMA': return EXIT_CODES.INCOMPATIBLE;
      default: return EXIT_CODES.OPERATION;
    }
  }
  return EXIT_CODES.OPERATION;
}

/** Strips known secret values, bearer tokens, secret keys and URL userinfo from output. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[] = []): string {
  let clean = text
    .replace(/sb_secret_[A-Za-z0-9._-]+/g, '[REDACTED]')
    .replace(/\b(?:sk|gsk|sbp)_[A-Za-z0-9_-]{12,}\b/g, '[REDACTED]')
    .replace(/\bsk-[A-Za-z0-9_-]{16,}\b/g, '[REDACTED]')
    .replace(/\bAIza[A-Za-z0-9_-]{20,}\b/g, '[REDACTED]')
    .replace(/\beyJhbGciOi[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[REDACTED]')
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]')
    .replace(/(https?:\/\/)[^/\s@]+@/gi, '$1[REDACTED]@');
  for (const secret of secrets) {
    if (secret && secret.length >= 4 && secret !== DEFAULT_LOCAL_KEY) {
      clean = clean.replaceAll(secret, '[REDACTED]');
    }
  }
  return clean;
}

/** Strips ANSI escape sequences and Unicode bidirectional override characters from untrusted text. */
export function sanitizeTerminal(text: string): string {
  return text.replace(/\u001b\[[0-9;?]*[ -/]*[@-~]|\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g, '')
    .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '');
}
