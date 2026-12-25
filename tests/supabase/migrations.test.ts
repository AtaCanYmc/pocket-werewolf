import { readdirSync, readFileSync } from 'node:fs';
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { SCHEMA_VERSION } from '@/config/schemaVersion';
import { createEmptyProject } from './testDb';

const FOLDER = 'supabase/migrations';
const files = readdirSync(FOLDER).sort();
const migrations = files.map((file) => readFileSync(`${FOLDER}/${file}`, 'utf8'));
const schema = readFileSync('supabase/schema.sql', 'utf8');

/** Everything the schema defines, one line per object, so a mismatch names what differs. */
async function describeDatabase(db: PGlite): Promise<string[]> {
  const { rows } = await db.query<{ line: string }>(`
    WITH roles AS (SELECT unnest(ARRAY['anon', 'authenticated', 'service_role']) AS name),
    tables AS (
      SELECT c.oid, c.oid::regclass::text AS name, c.relrowsecurity
      FROM pg_class c WHERE c.relkind = 'r' AND c.relnamespace IN ('public'::regnamespace, 'private'::regnamespace)
    )
    SELECT 'function ' || pg_get_functiondef(p.oid) AS line
      FROM pg_proc p WHERE p.pronamespace IN ('public'::regnamespace, 'private'::regnamespace)
    UNION ALL
    SELECT format('execute %s %s %s', p.oid::regprocedure, r.name, has_function_privilege(r.name, p.oid, 'EXECUTE'))
      FROM pg_proc p, roles r WHERE p.pronamespace IN ('public'::regnamespace, 'private'::regnamespace)
    UNION ALL
    SELECT format('schema private %s %s', r.name, has_schema_privilege(r.name, 'private', 'USAGE')) FROM roles r
    UNION ALL
    SELECT format('table %s rls=%s', t.name, t.relrowsecurity) FROM tables t
    UNION ALL
    SELECT format('grant %s %s %s %s', t.name, r.name, op, has_table_privilege(r.name, t.oid, op))
      FROM tables t, roles r, unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE']) op
    UNION ALL
    SELECT format('column %s.%s %s notnull=%s default=%s', t.name, a.attname, format_type(a.atttypid, a.atttypmod),
        a.attnotnull, pg_get_expr(d.adbin, d.adrelid))
      FROM tables t JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum > 0 AND NOT a.attisdropped
      LEFT JOIN pg_attrdef d ON d.adrelid = t.oid AND d.adnum = a.attnum
    UNION ALL
    SELECT format('constraint %s %s %s', t.name, c.conname, pg_get_constraintdef(c.oid))
      FROM tables t JOIN pg_constraint c ON c.conrelid = t.oid
    UNION ALL
    SELECT 'index ' || indexdef FROM pg_indexes WHERE schemaname IN ('public', 'private')
    UNION ALL
    SELECT 'trigger ' || pg_get_triggerdef(tg.oid) FROM pg_trigger tg JOIN tables t ON t.oid = tg.tgrelid
      WHERE NOT tg.tgisinternal
    UNION ALL
    SELECT format('view %s %s', c.oid::regclass, pg_get_viewdef(c.oid))
      FROM pg_class c WHERE c.relkind = 'v' AND c.relnamespace IN ('public'::regnamespace, 'private'::regnamespace)
    UNION ALL
    SELECT format('policy %s.%s %s %s %s %s using=%s check=%s', schemaname, tablename, policyname, permissive, cmd, roles, qual, with_check)
      FROM pg_policies
    UNION ALL
    SELECT format('published %s.%s', schemaname, tablename) FROM pg_publication_tables WHERE pubname = 'supabase_realtime'
    UNION ALL
    SELECT 'role ' || r::text FROM private.roles r
    ORDER BY line
  `);
  return rows.map((row) => row.line);
}

async function build(...scripts: string[]): Promise<string[]> {
  const db = await createEmptyProject();
  for (const script of scripts) await db.exec(script);
  const description = await describeDatabase(db);
  await db.close();
  return description;
}

// Each check starts a new Postgres, which can take seconds on a busy CI runner
const TIMEOUT = 30_000;

describe('migrations', { timeout: TIMEOUT }, () => {
  let expected: string[];
  beforeAll(async () => {
    expected = await build(schema);
  }, TIMEOUT);

  it('have unique, ordered versions the Supabase CLI accepts', () => {
    for (const file of files) expect(file).toMatch(/^\d{14}_[a-z0-9_]+\.sql$/);
    const versions = files.map((file) => file.slice(0, 14));
    expect(new Set(versions).size).toBe(versions.length);
  });

  // Raise all three together: the new migration, schema.sql and src/config/schemaVersion.ts
  it('say which version they lead to', async () => {
    const newest = Number(files.at(-1)!.slice(0, 14));
    expect(SCHEMA_VERSION).toBe(newest);
    expect(expected.find((line) => line.includes('FUNCTION public.schema_version'))).toContain(`SELECT ${newest} `);
  });

  it('build the same database as schema.sql', async () => {
    expect(expected.length).toBeGreaterThan(100);
    expect(await build(...migrations)).toEqual(expected);
  });

  // A project set up in the SQL Editor has no migration history, so its first push runs them all
  it('can run on a project that was set up with schema.sql', async () => {
    expect(await build(schema, ...migrations)).toEqual(expected);
  });
});
