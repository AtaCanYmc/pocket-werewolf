import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pollDelay, useRealtimeRoom } from '@/hooks/useRealtimeRoom';
import { errorTexts } from '@/i18n/errorTexts';
import { getPlayerView } from '@/services/roomService';
import { Player, PlayerView, Room, RoomStatus } from '@/types/game';
import { roomEdits } from '@/utils/roomEdits';
import { sound } from '@/utils/audio';
import { setPlaysRoomSound } from '@/utils/roomSound';

const { channel, supabase } = vi.hoisted(() => {
  const channel = { on: vi.fn(), subscribe: vi.fn() };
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
const viewOf = (status: RoomStatus, { host = 'me', dead = false } = {}) => ({
  room: { ...room, status },
  players: [
    { id: 'p1', session_id: 'me', is_host: host === 'me', is_alive: true },
    { id: 'p2', session_id: 'other', is_host: host === 'other', is_alive: !dead }
  ] as Player[]
}) as PlayerView;

const callbacks = {
  applyView: vi.fn(),
  clearRoom: vi.fn(),
  setError: vi.fn(),
  setConnectionProblem: vi.fn()
};
const players: never[] = [];

/** Renders the hook in room-1 and waits for the first view. */
async function enterRoom(isSpectator = false) {
  const hook = renderHook(({ current }: { current: Room | null }) => useRealtimeRoom({
    room: current, players, isSpectator, sessionId: 'me', ...callbacks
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
    expect(supabase.channel).toHaveBeenCalledWith('room_realtime:room-1', { config: { private: true } });
    expect(supabase.realtime.setAuth.mock.invocationCallOrder[0])
      .toBeLessThan(channel.subscribe.mock.invocationCallOrder[0]);
  });

  it('says when an answer may lack what the host has just changed', async () => {
    let answer: (view: PlayerView) => void = () => {};
    vi.mocked(getPlayerView).mockReturnValueOnce(new Promise(resolve => { answer = resolve; }));
    await enterRoom();
    await roomEdits.save(async () => {});
    await act(async () => answer(viewOf('lobby')));
    expect(callbacks.applyView).toHaveBeenLastCalledWith(expect.anything(), true);
    await act(async () => { window.dispatchEvent(new Event('online')); });
    expect(callbacks.applyView).toHaveBeenLastCalledWith(expect.anything(), false);
  });

  it('only polls for a spectator, whom the channel would refuse', async () => {
    await enterRoom(true);
    expect(supabase.channel).not.toHaveBeenCalled();
    expect(callbacks.applyView).toHaveBeenCalledOnce();
  });

  it('plays a sound only when something changed', async () => {
    const play = vi.spyOn(sound, 'play');
    const { result } = await enterRoom();

    vi.mocked(getPlayerView).mockResolvedValue(viewOf('night', { dead: true }));
    await act(() => result.current.refreshRoomData('room-1'));
    await act(() => result.current.refreshRoomData('room-1'));
    // Whoever was hanged dies before the night falls
    expect(play.mock.calls).toEqual([['death', 0], ['night', 1.3]]);
  });

  it('sounds no drum when the night was quiet', async () => {
    const play = vi.spyOn(sound, 'play');
    const { result } = await enterRoom();
    vi.mocked(getPlayerView).mockResolvedValue(viewOf('dawn'));
    await act(() => result.current.refreshRoomData('room-1'));
    expect(play.mock.calls).toEqual([['dawn']]);
  });

  it.each([['good', 'village'], ['evil', 'wolves'], ['jester', 'alone'], [null, 'alone']])('ends with a sound for the winner: %s', async (winner, name) => {
    const play = vi.spyOn(sound, 'play');
    const { result } = await enterRoom();
    const view = viewOf('ended', { dead: true });
    vi.mocked(getPlayerView).mockResolvedValue({ ...view, room: { ...view.room, winner } as Room });
    await act(() => result.current.refreshRoomData('room-1'));
    expect(play.mock.calls).toEqual([['death', 0], [name, 1.3]]);
  });

  it('leaves the sounds of the room to the host’s phone, unless this one was chosen', async () => {
    const play = vi.spyOn(sound, 'play');
    const { result } = await enterRoom();
    const change = async (status: RoomStatus) => {
      vi.mocked(getPlayerView).mockResolvedValue(viewOf(status, { host: 'other' }));
      await act(() => result.current.refreshRoomData('room-1'));
    };
    await change('night');
    expect(play).not.toHaveBeenCalled();

    setPlaysRoomSound(true);
    await change('day');
    await change('voting');
    expect(play.mock.calls).toEqual([['call', 0]]);
  });

  it('asks less often while requests fail, and at once when the network is back', async () => {
    vi.useFakeTimers();
    try {
      await enterRoom();
      vi.mocked(getPlayerView).mockClear().mockRejectedValue(new Error('Failed to fetch'));
      await act(() => vi.advanceTimersByTimeAsync(3000 + 6000 + 12_000));
      expect(getPlayerView).toHaveBeenCalledTimes(3);
      expect(callbacks.setConnectionProblem).toHaveBeenLastCalledWith('lost');

      vi.mocked(getPlayerView).mockClear().mockResolvedValue(viewOf('day'));
      await act(async () => { window.dispatchEvent(new Event('online')); });
      expect(getPlayerView).toHaveBeenCalledOnce();
      expect(callbacks.setConnectionProblem).toHaveBeenLastCalledWith(null);
      await act(() => vi.advanceTimersByTimeAsync(6000));
      expect(getPlayerView).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops asking after leaving the room', async () => {
    vi.useFakeTimers();
    try {
      const { unmount } = await enterRoom();
      unmount();
      vi.mocked(getPlayerView).mockClear();
      await vi.advanceTimersByTimeAsync(60_000);
      expect(getPlayerView).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    [0, false, false, 3000], [0, true, false, 15_000], [2, false, false, 12_000], [10, false, false, 30_000],
    [0, false, true, 10_000], [0, true, true, 15_000], [1, false, true, 20_000], [10, true, true, 30_000]
  ])('waits after %i failures (hidden: %s, Realtime works: %s) for %i ms', (failures, isHidden, realtimeWorks, delay) => {
    expect(pollDelay(failures, isHidden, realtimeWorks)).toBe(delay);
  });

  describe('while Realtime works', () => {
    const at = (updated_at: string) => ({ ...viewOf('day'), room: { ...room, updated_at } }) as PlayerView;
    /** Realtime reports a change, as it does for the room's channel. */
    const report = () => act(async () => { channel.on.mock.lastCall![2](); });
    const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

    beforeEach(async () => {
      vi.useFakeTimers();
      vi.mocked(getPlayerView).mockResolvedValue(at('1'));
      await enterRoom();
      vi.mocked(getPlayerView).mockResolvedValue(at('2'));
      await report();
      // The wait that began before the first report
      await pass(3000);
      vi.mocked(getPlayerView).mockClear();
    });
    afterEach(() => { vi.useRealTimers(); });

    it('asks every 10 seconds, and at once when a change is reported', async () => {
      await pass(9000);
      expect(getPlayerView).not.toHaveBeenCalled();
      await report();
      expect(getPlayerView).toHaveBeenCalledTimes(1);
      await pass(1000);
      expect(getPlayerView).toHaveBeenCalledTimes(2);
    });

    it('asks every 3 seconds again after a change that was not reported', async () => {
      vi.mocked(getPlayerView).mockResolvedValue(at('3'));
      await pass(10_000);
      expect(getPlayerView).toHaveBeenCalledTimes(1);
      await pass(6000);
      expect(getPlayerView).toHaveBeenCalledTimes(3);
    });

    it('asks every 3 seconds again when the channel fails', async () => {
      channel.subscribe.mock.lastCall![0]('CHANNEL_ERROR');
      await pass(10_000 + 6000);
      expect(getPlayerView).toHaveBeenCalledTimes(3);
    });
  });

  it('does not take a joined channel for one that works', async () => {
    vi.useFakeTimers();
    try {
      await enterRoom();
      channel.subscribe.mock.lastCall![0]('SUBSCRIBED');
      vi.mocked(getPlayerView).mockClear();
      await act(() => vi.advanceTimersByTimeAsync(9000));
      expect(getPlayerView).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('says that the server is full when it refuses requests for that reason', async () => {
    const { result } = await enterRoom();
    vi.mocked(getPlayerView).mockRejectedValue(new Error(errorTexts.serverFull));
    await act(() => result.current.refreshRoomData('room-1'));
    await act(() => result.current.refreshRoomData('room-1'));
    expect(callbacks.setConnectionProblem).toHaveBeenLastCalledWith('full');
    expect(callbacks.clearRoom).not.toHaveBeenCalled();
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
    expect(callbacks.setConnectionProblem).not.toHaveBeenCalledWith('lost');
    await act(() => result.current.refreshRoomData('room-1'));
    expect(callbacks.setConnectionProblem).toHaveBeenLastCalledWith('lost');

    vi.mocked(getPlayerView).mockResolvedValue(viewOf('day'));
    await act(() => result.current.refreshRoomData('room-1'));
    expect(callbacks.setConnectionProblem).toHaveBeenLastCalledWith(null);
  });

  it('says at once that the connection is lost when the browser goes offline', async () => {
    const { unmount } = await enterRoom();
    callbacks.setConnectionProblem.mockClear();
    window.dispatchEvent(new Event('offline'));
    expect(callbacks.setConnectionProblem).toHaveBeenCalledExactlyOnceWith('lost');

    await act(async () => { window.dispatchEvent(new Event('online')); });
    expect(callbacks.setConnectionProblem).toHaveBeenLastCalledWith(null);

    unmount();
    callbacks.setConnectionProblem.mockClear();
    window.dispatchEvent(new Event('offline'));
    expect(callbacks.setConnectionProblem).not.toHaveBeenCalled();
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
