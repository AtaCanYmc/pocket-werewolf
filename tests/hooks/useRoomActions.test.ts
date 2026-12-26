import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useRoomActions } from '@/hooks/useRoomActions';
import { addBots, getPlayerView, unblockPlayer, updateDeck } from '@/services/roomService';
import { Player, PlayerView, Room, UserProfile } from '@/types/game';

vi.mock('@/services/roomService');

const room = { id: 'r', status: 'lobby', deck: [{ role: 'Villager', count: 2 }], settings: {} } as unknown as Room;

const lobby = () => {
  const applyView = vi.fn();
  const { result } = renderHook(() => useRoomActions({
    profile: {} as UserProfile, room, me: { id: 'me' } as Player, playerCount: 2, isHost: true,
    setSessionId: vi.fn(), setRoom: vi.fn(), setPlayers: vi.fn(), applyView, clearRoom: vi.fn(), setError: vi.fn()
  }));
  return { applyView, actions: result.current };
};

it.each([
  ['adding bots', addBots, (actions: ReturnType<typeof useRoomActions>) => actions.addBots(1)],
  ['letting someone back in', unblockPlayer, (actions: ReturnType<typeof useRoomActions>) => actions.unblockPlayer('b')]
])('keeps a change to the deck that was made while %s', async (_, request, start) => {
  vi.mocked(request).mockResolvedValue(undefined as never);
  vi.mocked(updateDeck).mockResolvedValue(undefined);
  const view = { room } as PlayerView;
  let answer = () => {};
  vi.mocked(getPlayerView).mockImplementation(() => new Promise(resolve => { answer = () => resolve(view); }));

  const { applyView, actions } = lobby();
  await act(async () => {
    const running = start(actions);
    await vi.waitFor(() => expect(getPlayerView).toHaveBeenCalled());
    await actions.updateDeck([{ role: 'Villager', count: 1 }]);
    answer();
    await running;
  });
  expect(applyView).toHaveBeenLastCalledWith(view, true);

  vi.mocked(getPlayerView).mockReset().mockResolvedValue(view);
  await act(() => start(actions));
  expect(applyView).toHaveBeenLastCalledWith(view, false);
  vi.mocked(getPlayerView).mockReset();
});
