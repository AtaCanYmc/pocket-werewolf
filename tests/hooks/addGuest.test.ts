import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { useRoomActions } from '@/hooks/useRoomActions';
import { joinRoom, leaveRoom } from '@/services/roomService';
import { Player, Room } from '@/types/game';
import { phoneSeats } from '@/utils/phoneSeats';

vi.mock('@/services/roomService', () => ({
  joinRoom: vi.fn(), leaveRoom: vi.fn(), setReady: vi.fn(), getPlayerView: vi.fn(async () => ({}))
}));

const room = { id: 'r', code: 'WOLF' } as Room;
const joined = { room, player: { id: 'p' } as Player, session_id: 'guest' };
const addGuest = async (times = 1) => {
  const { result } = renderHook(() => useRoomActions({
    profile: { name: 'Ada', avatar: '' }, room, me: { id: 'a', session_id: 'owner' } as Player, isHost: true, setSessionId: vi.fn(), setRoom: vi.fn(),
    setPlayers: vi.fn(), applyView: vi.fn(), clearRoom: vi.fn(), setError: vi.fn()
  }));
  await act(async () => { await Promise.all(Array.from({ length: times }, () => result.current.addGuest('Bora'))); });
};
const slots = () => vi.mocked(joinRoom).mock.calls.map(call => call[5]);

beforeEach(() => {
  vi.mocked(joinRoom).mockReset();
  phoneSeats.clear();
});

it('gives a new person another user when the host removed the last one', async () => {
  vi.mocked(joinRoom).mockRejectedValueOnce(new Error('The host removed you from this room.')).mockResolvedValueOnce(joined);
  await addGuest();
  expect(slots()).toEqual([1, 2]);
  expect(phoneSeats.get().guests).toMatchObject([{ slot: 2, name: 'Bora', sessionId: 'guest' }]);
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
