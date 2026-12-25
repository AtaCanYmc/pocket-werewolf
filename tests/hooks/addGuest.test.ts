import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useRoomActions } from '@/hooks/useRoomActions';
import { getPlayerView, joinRoom, leaveRoom } from '@/services/roomService';
import { Player, Room } from '@/types/game';
import { phoneSeats } from '@/utils/phoneSeats';

vi.mock('@/services/roomService', () => ({
  joinRoom: vi.fn(), leaveRoom: vi.fn(), setReady: vi.fn(), getPlayerView: vi.fn(async () => ({}))
}));

const room = { id: 'r', code: 'WOLF' } as Room;
const joined = { room, player: { id: 'p' } as Player, session_id: 'guest' };
const actions = () => renderHook(() => useRoomActions({
  profile: { name: 'Ada', avatar: '' }, room, me: { id: 'a', session_id: 'owner' } as Player, playerCount: 1, isHost: true, setSessionId: vi.fn(), setRoom: vi.fn(),
  setPlayers: vi.fn(), applyView: vi.fn(), clearRoom: vi.fn(), setError: vi.fn()
})).result.current;
const addGuest = async (times = 1) => {
  const { addGuest: add } = actions();
  await act(async () => { await Promise.all(Array.from({ length: times }, () => add('Bora'))); });
};
const slots = () => vi.mocked(joinRoom).mock.calls.map(call => call[5]);

beforeEach(() => {
  vi.mocked(joinRoom).mockReset();
  vi.mocked(leaveRoom).mockClear();
  phoneSeats.clear();
});

it('gives a new person another user when the host removed the last ones', async () => {
  const removed = new Error('The host removed you from this room.');
  vi.mocked(joinRoom).mockRejectedValueOnce(removed).mockRejectedValueOnce(removed).mockResolvedValueOnce(joined);
  await addGuest();
  expect(slots()).toEqual([1, 2, 3]);
  expect(phoneSeats.get().guests).toMatchObject([{ slot: 3, name: 'Bora', sessionId: 'guest' }]);
});

it('does not leave someone watching when the game has started meanwhile', async () => {
  vi.mocked(joinRoom).mockResolvedValueOnce({ ...joined, player: null });
  await expect(addGuest()).rejects.toThrow('This can only be changed in the lobby.');
  expect(leaveRoom).toHaveBeenCalledWith('r', 1);
  expect(phoneSeats.get().guests).toEqual([]);
});

it('lets one guest join after the other, so that no two get the same user', async () => {
  vi.mocked(joinRoom).mockResolvedValueOnce(joined).mockResolvedValueOnce({ ...joined, session_id: 'second' });
  await addGuest(2);
  expect(slots()).toEqual([1, 2]);
  expect(phoneSeats.get().guests).toHaveLength(2);
});

describe('while a second tab shares the phone in another room', () => {
  const elsewhere = { slot: 1, name: 'Cem', sessionId: 'cem', addedAt: Date.now() };
  beforeEach(() => phoneSeats.add({ id: 'other', code: 'ABCD', sessionId: 'owner' }, elsewhere));

  it('keeps the guests there', async () => {
    await expect(addGuest()).rejects.toThrow('already shared in another room');
    expect(phoneSeats.get().guests).toEqual([elsewhere]);
  });

  it('forgets them once that room is over', async () => {
    vi.mocked(getPlayerView).mockRejectedValueOnce(new Error('You are not in this room.'));
    vi.mocked(joinRoom).mockResolvedValueOnce(joined);
    await addGuest();
    expect(phoneSeats.get()).toMatchObject({ room: { id: 'r' }, guests: [{ name: 'Bora' }] });
  });
});

it('takes someone who is still joining along when the owner leaves', async () => {
  vi.mocked(joinRoom).mockResolvedValueOnce(joined);
  const { addGuest: add, leaveRoom: leave } = actions();
  await act(async () => { await Promise.all([add('Bora'), leave()]); });
  expect(leaveRoom).toHaveBeenCalledWith('r', 1);
});
