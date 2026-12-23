import { describe, expect, it, vi } from 'vitest';
import { SupabaseClient } from '@supabase/supabase-js';
import { ensureSignedIn } from '@/lib/supabase';

function clientWith(session: object | null, error: object | null = null) {
  const signInAnonymously = vi.fn(async () => ({ data: {}, error }));
  const getSession = async () => ({ data: { session } });
  return { client: { auth: { getSession, signInAnonymously } } as unknown as SupabaseClient, signInAnonymously };
}

describe('ensureSignedIn', () => {
  it('keeps a stored session, so a returning player is recognized', async () => {
    const { client, signInAnonymously } = clientWith({ user: { id: 'u' } });
    await ensureSignedIn(client);
    expect(signInAnonymously).not.toHaveBeenCalled();
  });

  it('signs in anonymously when there is no session', async () => {
    const { client, signInAnonymously } = clientWith(null);
    await ensureSignedIn(client);
    expect(signInAnonymously).toHaveBeenCalledOnce();
  });

  it('explains when the project has anonymous sign-ins off', async () => {
    const { client } = clientWith(null, { code: 'anonymous_provider_disabled', message: 'disabled' });
    await expect(ensureSignedIn(client)).rejects.toThrow(/Anonymous sign-ins are off/);
  });
});
