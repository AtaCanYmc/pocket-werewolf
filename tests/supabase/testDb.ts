import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

/** An in-process Postgres with what a Supabase project provides before the schema runs. */
export async function createEmptyProject() {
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

/**
 * Runs the real schema in an in-process Postgres and calls it the way a signed-in
 * browser does: as the "authenticated" role, with the user ID in the JWT claims.
 */
export async function createTestDb() {
  const schema = readFileSync('supabase/schema.sql', 'utf8');
  const db = await createEmptyProject();
  await db.exec(schema);
  await db.exec(schema); // documented as safe to re-run
  await db.exec('SET ROLE authenticated');

  /** Calls a public function as the given user, or signed out for an empty ID. */
  async function rpc<T = unknown>(userId: string, name: string, ...args: unknown[]): Promise<T> {
    await db.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [userId]);
    const params = args.map((_, i) => `$${i + 1}`).join(', ');
    const { rows } = await db.query<{ result: T }>(`SELECT public.${name}(${params}) AS result`, args);
    return rows[0]?.result;
  }

  /** Runs SQL as the database owner, for setup no client could do. */
  async function asAdmin(sql: string) {
    await db.exec('RESET ROLE');
    try {
      await db.exec(sql);
    } finally {
      await db.exec('SET ROLE authenticated');
    }
  }

  /** Reads as the database owner, to check the real state behind the policies. */
  async function select<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    await db.exec('RESET ROLE');
    try {
      return (await db.query<T>(sql, params)).rows;
    } finally {
      await db.exec('SET ROLE authenticated');
    }
  }

  /** Runs a query the way the given user could through the API. */
  async function queryAs<T>(userId: string, sql: string, params: unknown[] = []): Promise<T[]> {
    await db.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [userId]);
    return (await db.query<T>(sql, params)).rows;
  }

  return { db, rpc, asAdmin, select, queryAs, applySchema: () => asAdmin(schema) };
}

export type TestDb = Awaited<ReturnType<typeof createTestDb>>;

/** A stable user ID for player number n. */
export const userId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
