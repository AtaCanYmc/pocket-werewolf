import { describe, expect, it } from 'vitest';
import { isNextHost } from '@/hooks/useRealtimeRoom';
import { Player } from '@/types/game';

/** A room with a host, a bot and two guests, some of whom are away. */
const room = (...away: string[]) => ['host', 'bot', 'a', 'b'].map(id => ({
  id, session_id: id, is_host: id === 'host', is_bot: id === 'bot', is_away: away.includes(id)
})) as Player[];

describe('isNextHost', () => {
  it('picks only the first person who is still there when the host is gone', () => {
    expect(isNextHost(room('host'), 'a')).toBe(true);
    expect(isNextHost(room('host'), 'b')).toBe(false);
    expect(isNextHost(room('host', 'a'), 'b')).toBe(true);
  });

  it('picks nobody while the host is there', () => {
    expect(isNextHost(room('a'), 'b')).toBe(false);
    expect(isNextHost(room(), 'a')).toBe(false);
  });
});
