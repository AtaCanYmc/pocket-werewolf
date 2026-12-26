// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createEmptyProject } from './testDb';

const requests = readdirSync('bruno', { recursive: true, encoding: 'utf8' })
  .filter(file => file.endsWith('.bru'))
  .map(file => ({ file, text: readFileSync(join('bruno', file), 'utf8') }))
  .filter(({ text }) => text.includes('/rest/v1/rpc/'));

describe('the Bruno collection', () => {
  let db: Awaited<ReturnType<typeof createEmptyProject>>;
  beforeAll(async () => {
    db = await createEmptyProject();
    await db.exec(readFileSync('supabase/schema.sql', 'utf8'));
  });
  afterAll(() => db.close());

  it('has requests', () => expect(requests.length).toBeGreaterThan(10));

  it.each(requests)('$file calls a function with its parameters', async ({ text }) => {
    const name = text.match(/\/rpc\/(\w+)/)![1];
    const sent = JSON.parse(text.match(/^body:json \{\n([\s\S]*?)\n\}$/m)![1]);
    const { rows } = await db.query<{ names: string[]; optional: number }>(
      `SELECT proargnames AS names, pronargdefaults AS optional FROM pg_proc
       WHERE pronamespace = 'public'::regnamespace AND proname = $1`, [name]);
    expect(rows).toHaveLength(1);
    const { names, optional } = rows[0];
    expect(names).toEqual(expect.arrayContaining(Object.keys(sent)));
    expect(Object.keys(sent)).toEqual(expect.arrayContaining(names.slice(0, names.length - optional)));
  });
});
