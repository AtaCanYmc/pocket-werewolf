import { describe, it, expect, vi } from 'vitest';
import { createRoom, joinRoom, shuffleDeck } from '@/services/roomService';
import { RoleDeckItem } from '@/types/game';

const rpc = vi.fn();
vi.mock('@/lib/supabase', () => ({
  ensureSignedIn: async () => {},
  getSupabase: () => ({
    rpc,
    from: () => ({ delete: () => ({ eq: () => ({ lt: async () => ({}) }), lt: async () => ({}) }) })
  })
}));

describe('createRoom and joinRoom', () => {
  it('returns the room and player from the database', async () => {
    const membership = { room: { id: 'r' }, player: { id: 'p' } };
    rpc.mockResolvedValueOnce({ data: membership, error: null });
    await expect(joinRoom('ABCD', 'Name', '🐺')).resolves.toEqual(membership);
  });

  it('throws database errors as Error instances, which Home relies on', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'Incorrect admin password.' } });
    const err = await createRoom('Name', '🐺', []).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toBe('Incorrect admin password.');
  });

  it('asks for a schema update when the functions are missing', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: 'PGRST202', message: 'Could not find the function' } });
    await expect(joinRoom('ABCD', 'Name', '🐺')).rejects.toThrow(/schema is out of date/);
  });
});

describe('shuffleDeck', () => {
  it('flattens and shuffles roles correctly for players', () => {
    const deck: RoleDeckItem[] = [
      { role: 'Werewolf', count: 2 },
      { role: 'Seer', count: 1 },
      { role: 'Doctor', count: 1 },
      { role: 'Villager', count: 2 }
    ];

    const shuffled = shuffleDeck(deck, 6);
    expect(shuffled).toHaveLength(6);
    expect(shuffled.filter(r => r === 'Werewolf')).toHaveLength(2);
    expect(shuffled.filter(r => r === 'Seer')).toHaveLength(1);
    expect(shuffled.filter(r => r === 'Doctor')).toHaveLength(1);
    expect(shuffled.filter(r => r === 'Villager')).toHaveLength(2);
  });

  it('throws an error if deck size is smaller than player count', () => {
    const deck: RoleDeckItem[] = [
      { role: 'Werewolf', count: 1 },
      { role: 'Villager', count: 2 }
    ];

    expect(() => shuffleDeck(deck, 5)).toThrowError(/less than player count/);
  });
});
