import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { once } from 'node:events';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, resolve, sep } from 'node:path';
import type { Duplex } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { WebSocket, WebSocketServer } from 'ws';
import { SCHEMA_VERSION } from '@/config/schemaVersion';
import { CliError, EXIT_CODES } from './config.js';

const API_PREFIX = '/local-supabase';
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
const MAX_BODY_BYTES = 64 * 1024;
const MAX_WS_CLIENTS = 128;
const MAX_WS_PAYLOAD = 16 * 1024;
const ACCESS_TTL_SEC = 3600;
const REFRESH_TTL_SEC = 24 * 3600;

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8'
};

const SECURITY_HEADERS: Record<string, string> = {
  'x-content-type-options': 'nosniff',
  'content-security-policy': "frame-ancestors 'none'",
  'referrer-policy': 'no-referrer'
};

export interface LocalServerOptions {
  host?: string;
  port?: number;
  schemaPath?: string;
  webDir?: string;
  cliVersion?: string;
  sdkVersion?: string;
}

export interface LocalServerHandle {
  url: string;
  apiUrl: string;
  host: string;
  port: number;
  close: () => Promise<void>;
}

interface DbFunction {
  returnsNothing: boolean;
  args: Record<string, string>;
}

function defaultAssetPath(relativeToDist: string, repoFallback: string): string {
  const packaged = fileURLToPath(new URL(relativeToDist, import.meta.url));
  if (existsSync(packaged)) return packaged;
  const fallback = fileURLToPath(new URL(repoFallback, import.meta.url));
  return fallback;
}

async function createEmptyProject(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    GRANT USAGE ON SCHEMA auth TO PUBLIC;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, is_anonymous boolean NOT NULL DEFAULT false, created_at timestamptz);
    CREATE TABLE auth.sessions (user_id uuid REFERENCES auth.users ON DELETE CASCADE,
      created_at timestamptz, updated_at timestamptz, refreshed_at timestamp);
    CREATE PUBLICATION supabase_realtime;
    CREATE SCHEMA realtime;
    GRANT USAGE ON SCHEMA realtime TO PUBLIC;
    CREATE FUNCTION realtime.topic() RETURNS text LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('realtime.topic', true), '') $$;
    CREATE TABLE realtime.messages (topic text, extension text);
    ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;
    GRANT SELECT, INSERT ON realtime.messages TO anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
  `);
  return db;
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = chunk as Buffer;
    total += buf.length;
    if (total > MAX_BODY_BYTES) {
      throw Object.assign(new Error('Request body too large.'), { httpStatus: 413 });
    }
    chunks.push(buf);
  }
  if (chunks.length === 0) return {};
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Expected a JSON object.');
    }
    return parsed as Record<string, unknown>;
  } catch {
    throw Object.assign(new Error('Invalid JSON body.'), { httpStatus: 400 });
  }
}

/**
 * Starts an ephemeral, loopback-only local Pocket Werewolf server backed by in-process PGlite
 * and the canonical SQL schema. Never binds to shared network interfaces.
 */
export async function startLocalServer(options: LocalServerOptions = {}): Promise<LocalServerHandle> {
  const host = (options.host ?? '127.0.0.1').trim();
  const port = options.port ?? 5174;
  if (!LOOPBACK_HOSTS.has(host)) {
    throw new CliError(EXIT_CODES.CONFIG, 'UNSAFE_HOST', 'Local serve only binds to loopback (127.0.0.1, localhost, or ::1). LAN exposure requires a separate security review.');
  }
  if (!Number.isSafeInteger(port) || port < 0 || port > 65535) {
    throw new CliError(EXIT_CODES.INVALID_ARGS, 'INVALID_PORT', 'Pass a port between 0 and 65535.');
  }

  const schemaPath = options.schemaPath ?? defaultAssetPath('./schema.sql', '../../../supabase/schema.sql');
  const webDir = resolve(options.webDir ?? defaultAssetPath('./web', '../dist/web'));
  if (!existsSync(schemaPath)) {
    throw new CliError(EXIT_CODES.CONFIG, 'MISSING_SCHEMA', 'Packaged schema.sql is missing.');
  }
  if (!existsSync(resolve(webDir, 'index.html'))) {
    throw new CliError(EXIT_CODES.CONFIG, 'MISSING_WEB_ASSETS', 'Packaged web client assets are missing. Run npm run build:packages first.');
  }

  // Per-run random secret: prior sessions from other runs or hosted origins are never accepted.
  const secret = randomBytes(32);
  const revoked = new Set<string>();
  const base64 = (data: string | Buffer) => Buffer.from(data).toString('base64url');
  const sign = (content: string) => base64(createHmac('sha256', secret).update(content).digest());
  const createToken = (claims: object) => {
    const content = `${base64('{"alg":"HS256","typ":"JWT"}')}.${base64(JSON.stringify(claims))}`;
    return `${content}.${sign(content)}`;
  };
  const verifyToken = (token: string | undefined, expectedPurpose: 'access' | 'refresh'): { sub: string; jti: string } | null => {
    if (!token) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [head, body, signature] = parts;
    const expected = sign(`${head}.${body}`);
    const a = Buffer.from(signature);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    try {
      const claims = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as {
        sub?: string; exp?: number; purpose?: string; jti?: string;
      };
      if (!claims.sub || !claims.jti || claims.purpose !== expectedPurpose) return null;
      if (typeof claims.exp !== 'number' || claims.exp <= Date.now() / 1000) return null;
      if (revoked.has(claims.jti)) return null;
      return { sub: claims.sub, jti: claims.jti };
    } catch {
      return null;
    }
  };
  const sessionFor = (id: string) => {
    const now = Math.floor(Date.now() / 1000);
    const user = {
      id, aud: 'authenticated', role: 'authenticated', is_anonymous: true,
      app_metadata: {}, user_metadata: {}, identities: [], created_at: new Date().toISOString()
    };
    return {
      access_token: createToken({ sub: id, jti: randomUUID(), purpose: 'access', role: 'authenticated', aud: 'authenticated', is_anonymous: true, iat: now, exp: now + ACCESS_TTL_SEC }),
      refresh_token: createToken({ sub: id, jti: randomUUID(), purpose: 'refresh', iat: now, exp: now + REFRESH_TTL_SEC }),
      token_type: 'bearer', expires_in: ACCESS_TTL_SEC, expires_at: now + ACCESS_TTL_SEC, user
    };
  };

  const db = await createEmptyProject();
  let functions = new Map<string, DbFunction>();
  try {
    await db.exec(readFileSync(schemaPath, 'utf8'));
    const { rows } = await db.query<{ name: string; returnsNothing: boolean; args: Record<string, string> }>(`
      SELECT p.proname AS name, p.prorettype = 'void'::regtype AS "returnsNothing",
        COALESCE((SELECT jsonb_object_agg(arg, format_type(type, NULL))
          FROM unnest(p.proargnames, p.proargtypes::oid[]) AS a(arg, type)), '{}') AS args
      FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.prokind = 'f'`);
    functions = new Map(rows.map(row => [row.name, row]));
    await db.exec(`
      CREATE FUNCTION public.tell_room_changed() RETURNS trigger LANGUAGE plpgsql AS
        $$ BEGIN PERFORM pg_notify('room_changed', NEW.id::text); RETURN NULL; END $$;
      CREATE TRIGGER tell_room_changed AFTER UPDATE ON public.rooms FOR EACH ROW EXECUTE FUNCTION public.tell_room_changed();
    `);
  } catch (err) {
    await db.close().catch(() => {});
    throw new CliError(EXIT_CODES.OPERATION, 'SCHEMA_INIT_FAILED', `Failed to initialize local database: ${err instanceof Error ? err.message : String(err)}`);
  }

  async function callFunction(user: string | null, name: string, params: Record<string, unknown>) {
    const fn = functions.get(name);
    if (!fn || Object.keys(params).some(arg => !Object.hasOwn(fn.args, arg))) {
      return { status: 404, body: { code: 'PGRST202', message: `Could not find the function public.${name} in the schema cache`, details: null, hint: null } };
    }
    const args = Object.keys(params).map(arg => {
      const type = fn.args[arg];
      const value = type === 'jsonb' ? `nullif($1::jsonb -> '${arg}', 'null')` : `($1::jsonb ->> '${arg}')::${type}`;
      return `${arg} => ${value}`;
    });
    try {
      const result = await db.transaction(async tx => {
        if (user) await tx.query('INSERT INTO auth.users VALUES ($1, true, now()) ON CONFLICT DO NOTHING', [user]);
        await tx.query(`SELECT set_config('request.jwt.claim.sub', $1, true)`, [user ?? '']);
        await tx.exec(`SET LOCAL ROLE ${user ? 'authenticated' : 'anon'}`);
        const call = `public.${name}(${args.join(', ')})`;
        const { rows } = await tx.query<{ result: unknown }>(
          fn.returnsNothing ? `SELECT ${call}` : `SELECT to_jsonb(${call}) AS result`,
          args.length > 0 ? [JSON.stringify(params)] : []);
        return rows[0].result;
      });
      return fn.returnsNothing ? { status: 204 } : { status: 200, body: result ?? null };
    } catch (err) {
      const { code = 'XX000', message, detail = null, hint = null } = err as Error & { code?: string; detail?: string; hint?: string };
      return { status: code === '42501' ? (user ? 403 : 401) : 400, body: { code, message, details: detail, hint } };
    }
  }

  let boundPort = port;
  const allowedHosts = () => new Set([
    `127.0.0.1:${boundPort}`,
    `localhost:${boundPort}`,
    `[::1]:${boundPort}`
  ]);
  const allowedOrigins = () => new Set([
    `http://127.0.0.1:${boundPort}`,
    `http://localhost:${boundPort}`,
    `http://[::1]:${boundPort}`
  ]);

  function checkRequestOrigin(req: IncomingMessage): string | null {
    const reqHost = req.headers.host;
    if (!reqHost || !allowedHosts().has(reqHost)) return 'Untrusted Host header.';
    const origin = req.headers.origin;
    if (origin && !allowedOrigins().has(origin)) return 'Cross-origin request denied.';
    return null;
  }

  const sockets = new WebSocketServer({ noServer: true, maxPayload: MAX_WS_PAYLOAD });
  const listeners = new Map<string, Set<(change: object) => void>>();
  await db.listen('room_changed', roomId => {
    const change = { type: 'UPDATE', schema: 'public', table: 'rooms', commit_timestamp: new Date().toISOString(), columns: [], record: { id: roomId }, old_record: {}, errors: null };
    listeners.get(roomId)?.forEach(tell => tell(change));
  });

  const isMember = async (user: string | null, roomId: string) => user !== null && (await db.query(
    'SELECT 1 FROM public.players WHERE room_id::text = $1 AND session_id = $2', [roomId, user])).rows.length > 0;

  sockets.on('connection', (socket: WebSocket) => {
    const joined = new Map<string, () => void>();
    const leave = (topic: string) => { joined.get(topic)?.(); joined.delete(topic); };
    const send = (...message: unknown[]) => { if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message)); };

    socket.on('message', async data => {
      let frame: unknown;
      try {
        frame = JSON.parse(data.toString());
      } catch {
        socket.close(1003, 'Invalid frame');
        return;
      }
      if (!Array.isArray(frame) || frame.length < 5) {
        socket.close(1003, 'Invalid frame');
        return;
      }
      const [joinRef, ref, topic, event, payload] = frame as [unknown, unknown, string, string, Record<string, unknown>];
      const reply = (status: 'ok' | 'error', response: object = {}) => send(joinRef, ref, topic, 'phx_reply', { status, response });

      if (event === 'phx_leave') leave(topic);
      if (event !== 'phx_join') return reply('ok');

      if (!String(topic).startsWith('realtime:room_realtime:')) {
        return reply('error', { reason: 'Unauthorized: Invalid channel topic' });
      }
      const roomId = String(topic).slice('realtime:room_realtime:'.length);
      const token = verifyToken(typeof payload?.access_token === 'string' ? payload.access_token : undefined, 'access');
      if (!await isMember(token?.sub ?? null, roomId)) {
        return reply('error', { reason: 'Unauthorized: You do not have permissions to read from this Channel topic' });
      }
      leave(topic);
      const tell = (change: object) => send(null, null, topic, 'postgres_changes', { ids: [1], data: change });
      if (!listeners.has(roomId)) listeners.set(roomId, new Set());
      listeners.get(roomId)!.add(tell);
      joined.set(topic, () => listeners.get(roomId)?.delete(tell));
      const changes = Array.isArray((payload?.config as { postgres_changes?: unknown[] } | undefined)?.postgres_changes)
        ? ((payload.config as { postgres_changes: object[] }).postgres_changes).map(change => ({ id: 1, ...change }))
        : [];
      reply('ok', { postgres_changes: changes });
    });
    socket.on('close', () => [...joined.keys()].forEach(leave));
  });

  async function handleApi(req: IncomingMessage, res: ServerResponse, subPath: string, searchParams: URLSearchParams) {
    const authHeader = req.headers.authorization?.replace(/^Bearer /, '');
    const access = verifyToken(authHeader, 'access');
    let status = 404;
    let body: unknown = { message: `The local server has no ${req.method} ${subPath}` };

    try {
      if (subPath.startsWith('/rest/v1/rpc/') && req.method === 'POST') {
        const result = await callFunction(access?.sub ?? null, subPath.slice('/rest/v1/rpc/'.length), await readJsonBody(req));
        status = result.status;
        body = result.body;
      } else if (subPath === '/auth/v1/settings' && req.method === 'GET') {
        status = 200;
        body = { external: { anonymous_users: true } };
      } else if (subPath === '/auth/v1/signup' && req.method === 'POST') {
        await readJsonBody(req);
        status = 200;
        body = sessionFor(randomUUID());
      } else if (subPath === '/auth/v1/logout' && req.method === 'POST') {
        if (access) revoked.add(access.jti);
        status = 204;
        body = undefined;
      } else if (subPath === '/auth/v1/user' && req.method === 'GET') {
        if (access) {
          status = 200;
          body = sessionFor(access.sub).user;
        } else {
          status = 401;
          body = { code: 'bad_jwt', message: 'Invalid or missing access token' };
        }
      } else if (subPath === '/auth/v1/token' && req.method === 'POST' && searchParams.get('grant_type') === 'refresh_token') {
        const parsedBody = await readJsonBody(req);
        const refresh = verifyToken(typeof parsedBody.refresh_token === 'string' ? parsedBody.refresh_token : undefined, 'refresh');
        if (refresh) {
          revoked.add(refresh.jti);
          status = 200;
          body = sessionFor(refresh.sub);
        } else {
          status = 400;
          body = { code: 'refresh_token_not_found', message: 'Invalid Refresh Token' };
        }
      }
    } catch (err) {
      const httpStatus = (err as { httpStatus?: number }).httpStatus;
      status = httpStatus ?? 500;
      body = { message: err instanceof Error ? err.message : 'Internal server error' };
    }

    res.writeHead(status, {
      ...SECURITY_HEADERS,
      'cache-control': 'no-store',
      ...(body !== undefined && { 'content-type': 'application/json; charset=utf-8' })
    });
    res.end(body === undefined ? undefined : JSON.stringify(body));
  }

  function serveStatic(req: IncomingMessage, res: ServerResponse, pathname: string) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, SECURITY_HEADERS).end('Method Not Allowed');
      return;
    }
    let decoded: string;
    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      res.writeHead(400, SECURITY_HEADERS).end('Bad Request');
      return;
    }
    const cleanRel = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
    let target = resolve(webDir, cleanRel);
    if (target !== webDir && !target.startsWith(webDir + sep)) {
      res.writeHead(403, SECURITY_HEADERS).end('Forbidden');
      return;
    }
    if (!existsSync(target) || statSync(target).isDirectory()) {
      // SPA navigation fallback only for paths without a file extension
      if (extname(cleanRel)) {
        res.writeHead(404, SECURITY_HEADERS).end('Not Found');
        return;
      }
      target = resolve(webDir, 'index.html');
    }
    const ext = extname(target).toLowerCase();
    const contentType = MIME_TYPES[ext];
    if (!contentType) {
      res.writeHead(404, SECURITY_HEADERS).end('Not Found');
      return;
    }
    const content = readFileSync(target);
    const cache = cleanRel.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    res.writeHead(200, { ...SECURITY_HEADERS, 'content-type': contentType, 'cache-control': cache });
    res.end(req.method === 'HEAD' ? undefined : content);
  }

  const formattedHost = host.includes(':') ? `[${host}]` : host;
  const server = createServer((req, res) => {
    const originError = checkRequestOrigin(req);
    if (originError) {
      res.writeHead(403, { ...SECURITY_HEADERS, 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: originError }));
      return;
    }
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(req.url ?? '/', `http://${formattedHost}:${boundPort}`);
    } catch {
      res.writeHead(400, { ...SECURITY_HEADERS, 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Malformed request URL.' }));
      return;
    }
    const { pathname, searchParams } = parsedUrl;

    if (pathname === '/healthz' || pathname === '/readyz') {
      res.writeHead(200, { ...SECURITY_HEADERS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ status: 'ok', backend: 'pglite', persistent: false, schemaVersion: SCHEMA_VERSION }));
      return;
    }
    if (pathname === '/version') {
      res.writeHead(200, { ...SECURITY_HEADERS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ cliVersion: options.cliVersion ?? null, sdkVersion: options.sdkVersion ?? null, schemaVersion: SCHEMA_VERSION }));
      return;
    }
    if (pathname === API_PREFIX || pathname.startsWith(API_PREFIX + '/')) {
      const subPath = pathname.slice(API_PREFIX.length) || '/';
      void handleApi(req, res, subPath, searchParams);
      return;
    }
    serveStatic(req, res, pathname);
  });

  server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    if (checkRequestOrigin(req) || sockets.clients.size >= MAX_WS_CLIENTS || !req.url?.startsWith(`${API_PREFIX}/realtime/`)) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }
    sockets.handleUpgrade(req, socket, head, client => sockets.emit('connection', client, req));
  });

  try {
    server.listen(port, host);
    await once(server, 'listening');
  } catch (err) {
    await db.close().catch(() => {});
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'EADDRINUSE') {
      throw new CliError(EXIT_CODES.NETWORK, 'PORT_IN_USE', `Port ${port} is already in use on ${host}. Try --port 0 or another port.`);
    }
    throw new CliError(EXIT_CODES.NETWORK, 'LISTEN_FAILED', `Could not bind ${host}:${port}: ${err instanceof Error ? err.message : String(err)}`);
  }

  boundPort = (server.address() as AddressInfo).port;
  const url = `http://${formattedHost}:${boundPort}`;
  const apiUrl = `${url}${API_PREFIX}`;

  let closed = false;
  const close = async () => {
    if (closed) return;
    closed = true;
    for (const client of sockets.clients) client.terminate();
    sockets.close();
    await new Promise<void>(resolveClose => server.close(() => resolveClose()));
    await db.close();
  };

  return { url, apiUrl, host, port: boundPort, close };
}
