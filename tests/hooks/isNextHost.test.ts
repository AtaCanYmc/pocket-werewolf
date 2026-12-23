import { describe, expect, it } from 'vitest';
import { RealtimePresenceState } from '@supabase/supabase-js';
import { isNextHost } from '@/hooks/useRealtimeRoom';
import { Player } from '@/types/game';

const players = ['host', 'a', 'b'].map(id => ({ id, session_id: id, is_host: id === 'host' })) as Player[];
const online = (...ids: string[]) =>
  Object.fromEntries(ids.map(id => [id, [{ sessionId: id }]])) as unknown as RealtimePresenceState;

describe('isNextHost', () => {
  it('picks only the first online player when the host is gone', () => {
    expect(isNextHost(players, online('a', 'b'), 'a')).toBe(true);
    expect(isNextHost(players, online('a', 'b'), 'b')).toBe(false);
    expect(isNextHost(players, online('b'), 'b')).toBe(true);
  });

  it('picks nobody while the host is online or presence is unknown', () => {
    expect(isNextHost(players, online('host', 'a'), 'a')).toBe(false);
    expect(isNextHost(players, {}, 'a')).toBe(false);
  });
});
