import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useRealtimeRoom } from '@/hooks/useRealtimeRoom';
import { getPlayerView } from '@/services/roomService';
import { GameLog, PlayerView, Room, RoomStatus } from '@/types/game';
import { sound } from '@/utils/audio';

const { channel, supabase } = vi.hoisted(() => {
  const channel = { on: vi.fn(), subscribe: vi.fn(), presenceState: vi.fn(), track: vi.fn() };
  channel.on.mockReturnValue(channel);
  return {
    channel,
    supabase: {
      channel: vi.fn(() => channel),
      removeChannel: vi.fn(),
      realtime: { setAuth: vi.fn(async () => {}) }
    }
  };
});

vi.mock('@/lib/supabase', () => ({ getSupabase: () => supabase }));
vi.mock('@/services/roomService', () => ({
  getPlayerView: vi.fn(),
  sendHeartbeat: vi.fn(async () => {}),
  claimHost: vi.fn(async () => true)
}));

const room = { id: 'room-1', status: 'day' } as Room;
const viewOf = (status: RoomStatus, logs: Partial<GameLog>[] = []) =>
  ({ room: { ...room, status }, logs }) as PlayerView;

const callbacks = {
  applyView: vi.fn(),
  clearRoom: vi.fn(),
  setError: vi.fn(),
  setConnectionLost: vi.fn(),
  setOnlinePresence: vi.fn()
};
const profile = { name: 'Ada', avatar: '🐺' };
const players: never[] = [];
const presence = {};

/** Renders the hook in room-1 and waits for the first view. */
async function enterRoom(isSpectator = false) {
  const hook = renderHook(({ current }: { current: Room | null }) => useRealtimeRoom({
    room: current, players, isSpectator, onlinePresence: presence, sessionId: 'me', profile, ...callbacks
  }), { initialProps: { current: room as Room | null } });
  await act(async () => {});
  return hook;
}

describe('useRealtimeRoom', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getPlayerView).mockResolvedValue(viewOf('day'));
  });

  it('joins a private channel, after setting the player’s token', async () => {
    await enterRoom();
    expect(supabase.channel).toHaveBeenCalledWith('room_realtime:room-1', {
      config: { private: true, presence: { key: 'me' } }
    });
    expect(supabase.realtime.setAuth.mock.invocationCallOrder[0])
      .toBeLessThan(channel.subscribe.mock.invocationCallOrder[0]);
  });

  it('only polls for a spectator, whom the channel would refuse', async () => {
    await enterRoom(true);
    expect(supabase.channel).not.toHaveBeenCalled();
    expect(callbacks.applyView).toHaveBeenCalledOnce();
  });

  it('plays a sound only when something changed', async () => {
    const nightFall = vi.spyOn(sound, 'playNightFall');
    const gong = vi.spyOn(sound, 'playDeathGong');
    const { result } = await enterRoom();

    vi.mocked(getPlayerView).mockResolvedValue(viewOf('night', [{ id: 'l1', type: 'lynch' }]));
    await act(() => result.current.refreshRoomData('room-1'));
    await act(() => result.current.refreshRoomData('room-1'));
    expect(nightFall).toHaveBeenCalledOnce();
    expect(gong).toHaveBeenCalledOnce();
  });

  it('leaves the room when the player was removed, but not on a network error', async () => {
    const { result } = await enterRoom();
    vi.mocked(getPlayerView).mockRejectedValueOnce(new Error('Failed to fetch'));
    await act(() => result.current.refreshRoomData('room-1'));
    expect(callbacks.clearRoom).not.toHaveBeenCalled();

    vi.mocked(getPlayerView).mockRejectedValueOnce(new Error('You are not in this room.'));
    await act(() => result.current.refreshRoomData('room-1'));
    expect(callbacks.clearRoom).toHaveBeenCalledOnce();
  });

  it('reports a lost connection after two failures, until a request works again', async () => {
    const { result } = await enterRoom();
    vi.mocked(getPlayerView).mockRejectedValue(new Error('Failed to fetch'));
    await act(() => result.current.refreshRoomData('room-1'));
    expect(callbacks.setConnectionLost).not.toHaveBeenCalledWith(true);
    await act(() => result.current.refreshRoomData('room-1'));
    expect(callbacks.setConnectionLost).toHaveBeenLastCalledWith(true);

    vi.mocked(getPlayerView).mockResolvedValue(viewOf('day'));
    await act(() => result.current.refreshRoomData('room-1'));
    expect(callbacks.setConnectionLost).toHaveBeenLastCalledWith(false);
  });

  it('drops an answer that arrives after leaving', async () => {
    const hook = await enterRoom();
    callbacks.applyView.mockClear();
    let answer!: (view: PlayerView) => void;
    vi.mocked(getPlayerView).mockReturnValueOnce(new Promise(resolve => { answer = resolve; }));
    const pending = hook.result.current.refreshRoomData('room-1');
    hook.rerender({ current: null });
    await act(async () => { answer(viewOf('night')); await pending; });
    expect(callbacks.applyView).not.toHaveBeenCalled();
  });
});
