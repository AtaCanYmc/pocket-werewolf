import { execFileSync } from 'node:child_process';

/** The local stack's address and public key, from the Supabase CLI. */
export function readStack(): { url: string; key: string } {
  const [command, ...args] = (process.env.SUPABASE ?? 'supabase').split(' ');
  const output = execFileSync(command, [...args, 'status', '-o', 'env'], { encoding: 'utf8' });
  const read = (name: string) => output.match(new RegExp(`^${name}="?([^"\\n]+)`, 'm'))?.[1] ?? '';
  const stack = { url: read('API_URL'), key: read('ANON_KEY') };
  // These tests create users and rooms, so never let them near a hosted project
  if (!['127.0.0.1', 'localhost'].includes(new URL(stack.url).hostname)) {
    throw new Error('The stack tests only run against a local Supabase.');
  }
  return stack;
}
