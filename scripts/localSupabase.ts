import { createHmac, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, WebSocket } from 'ws';
import { createEmptyProject } from '../tests/supabase/testDb.ts';

/**
 * The part of Supabase that this game uses, in one Node process, for `npm run dev:local`:
 * anonymous sign-in, calls of database functions, and Realtime for the rows of rooms.
 * The rules are the real ones from supabase/schema.sql, in an in-process Postgres.
 *
 * For development only. The secret is public and the data is gone when the process ends.
 */

const SECRET = 'local development only';
const HOUR = 3600;
const base64 = (data: string | Buffer) => Buffer.from(data).toString('base64url');
const sign = (content: string) => base64(createHmac('sha256', SECRET).update(content).digest());

const createToken = (claims: object) => {
  const content = `${base64('{"alg":"HS256","typ":"JWT"}')}.${base64(JSON.stringify(claims))}`;
  return `${content}.${sign(content)}`;
};

/** The user of a token, or null. A token of an earlier run stays valid, as the browser keeps it. */
function userOf(token = ''): string | null {
  const [head, body, signature] = token.split('.');
  if (!signature || signature !== sign(`${head}.${body}`)) return null;
  const { sub, exp } = JSON.parse(Buffer.from(body, 'base64url').toString());
  return exp > Date.now() / 1000 ? sub : null;
}

function sessionFor(id: string) {
  const now = Math.floor(Date.now() / 1000);
  const user = {
    id, aud: 'authenticated', role: 'authenticated', is_anonymous: true,
    app_metadata: {}, user_metadata: {}, identities: [], created_at: new Date().toISOString()
  };
  return {
    access_token: createToken({ sub: id, role: 'authenticated', aud: 'authenticated', is_anonymous: true, iat: now, exp: now + HOUR }),
    refresh_token: createToken({ sub: id, exp: now + 365 * 24 * HOUR }),
    token_type: 'bearer', expires_in: HOUR, expires_at: now + HOUR, user
  };
}

interface DbFunction {
  returnsNothing: boolean;
  args: Record<string, string>;
}

const readBody = async (req: IncomingMessage) => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return chunks.length > 0 ? JSON.parse(Buffer.concat(chunks).toString()) as Record<string, unknown> : {};
};

export async function createLocalSupabase() {
  const db = await createEmptyProject();
  let functions = new Map<string, DbFunction>();

  /** Also runs again on a changed schema, which keeps the rooms. */
  async function applySchema() {
    await db.exec(readFileSync('supabase/schema.sql', 'utf8'));
    const { rows } = await db.query<{ name: string; returnsNothing: boolean; args: Record<string, string> }>(`
      SELECT p.proname AS name, p.prorettype = 'void'::regtype AS "returnsNothing",
        COALESCE((SELECT jsonb_object_agg(arg, format_type(type, NULL))
          FROM unnest(p.proargnames, p.proargtypes::oid[]) AS a(arg, type)), '{}') AS args
      FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.prokind = 'f'`);
    functions = new Map(rows.map(row => [row.name, row]));
  }
  await applySchema();
  await db.exec(`
    CREATE FUNCTION public.tell_room_changed() RETURNS trigger LANGUAGE plpgsql AS
      $$ BEGIN PERFORM pg_notify('room_changed', NEW.id::text); RETURN NULL; END $$;
    CREATE TRIGGER tell_room_changed AFTER UPDATE ON public.rooms FOR EACH ROW EXECUTE FUNCTION public.tell_room_changed();
  `);

  /** Calls a function as PostgREST does: in a transaction, with the role and the claims of the caller. */
  async function callFunction(user: string | null, name: string, params: Record<string, unknown>) {
    const fn = functions.get(name);
    if (!fn || Object.keys(params).some(arg => !Object.hasOwn(fn.args, arg))) {
      return { status: 404, body: { code: 'PGRST202', message: `Could not find the function public.${name} in the schema cache`, details: null, hint: null } };
    }
    // The names come from the database here, not from the request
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
      if (code !== 'P0001') console.error(`${name}: ${message}`);
      return { status: code === '42501' ? (user ? 403 : 401) : 400, body: { code, message, details: detail, hint } };
    }
  }

  async function answer(req: IncomingMessage): Promise<{ status: number; body?: unknown }> {
    const { pathname, searchParams } = new URL(req.url ?? '/', 'http://localhost');
    const user = userOf(req.headers.authorization?.replace(/^Bearer /, ''));

    if (pathname.startsWith('/rest/v1/rpc/')) return callFunction(user, pathname.slice('/rest/v1/rpc/'.length), await readBody(req));
    // All that "Test connection" in the settings asks for
    if (pathname === '/rest/v1/rooms' && req.method === 'HEAD') return { status: 200 };

    if (pathname === '/auth/v1/settings') return { status: 200, body: { external: { anonymous_users: true } } };
    if (pathname === '/auth/v1/signup') return { status: 200, body: sessionFor(randomUUID()) };
    if (pathname === '/auth/v1/logout') return { status: 204 };
    if (pathname === '/auth/v1/user' && user) return { status: 200, body: sessionFor(user).user };
    if (pathname === '/auth/v1/token' && searchParams.get('grant_type') === 'refresh_token') {
      const id = userOf(String((await readBody(req)).refresh_token));
      return id ? { status: 200, body: sessionFor(id) } : { status: 400, body: { code: 'refresh_token_not_found', message: 'Invalid Refresh Token' } };
    }
    return { status: 404, body: { message: `The local server has no ${req.method} ${pathname}` } };
  }

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const { status, body } = await answer(req).catch((err: Error) => ({ status: 500, body: { message: err.message } }));
    res.writeHead(status, body === undefined ? {} : { 'content-type': 'application/json' });
    res.end(body === undefined ? undefined : JSON.stringify(body));
  }

  // Realtime: only the private channel of a room, and only updates of its row
  const sockets = new WebSocketServer({ noServer: true });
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
      const [joinRef, ref, topic, event, payload] = JSON.parse(data.toString());
      const reply = (status: 'ok' | 'error', response: object = {}) => send(joinRef, ref, topic, 'phx_reply', { status, response });

      if (event === 'phx_leave') leave(topic);
      if (event !== 'phx_join') return reply('ok');

      const roomId = topic.replace('realtime:room_realtime:', '');
      if (!await isMember(userOf(payload.access_token), roomId)) {
        return reply('error', { reason: 'Unauthorized: You do not have permissions to read from this Channel topic' });
      }
      leave(topic);
      const tell = (change: object) => send(null, null, topic, 'postgres_changes', { ids: [1], data: change });
      if (!listeners.has(roomId)) listeners.set(roomId, new Set());
      listeners.get(roomId)!.add(tell);
      joined.set(topic, () => listeners.get(roomId)?.delete(tell));
      reply('ok', { postgres_changes: payload.config.postgres_changes.map((change: object) => ({ id: 1, ...change })) });
    });
    socket.on('close', () => [...joined.keys()].forEach(leave));
  });

  const upgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) =>
    sockets.handleUpgrade(req, socket, head, client => sockets.emit('connection', client, req));

  return { handle, upgrade, applySchema, close: () => { sockets.close(); return db.close(); } };
}
