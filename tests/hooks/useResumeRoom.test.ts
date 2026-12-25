import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useResumeRoom } from '@/hooks/useResumeRoom';
import { getPlayerView } from '@/services/roomService';
import { PlayerView } from '@/types/game';
import { getActiveRoom, saveActiveRoom } from '@/utils/session';

vi.mock('@/lib/supabase', () => ({ getSupabaseCredentials: () => ({ isConfigured: true }) }));
vi.mock('@/services/roomService', () => ({ getPlayerView: vi.fn() }));

const view = { room: { id: 'room-1' } } as PlayerView;
const onResume = vi.fn();
const start = async () => {
  const hook = renderHook(() => useResumeRoom(onResume));
  await act(async () => {});
  return hook.result;
};

describe('useResumeRoom', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    localStorage.clear();
    window.history.replaceState(null, '', '/');
    saveActiveRoom({ id: 'room-1', code: 'ABCD', sessionId: 'me' });
  });
  afterEach(() => vi.useRealTimers());

  it('returns to the room from before the reload', async () => {
    vi.mocked(getPlayerView).mockResolvedValue(view);
    const result = await start();
    expect(getPlayerView).toHaveBeenCalledWith('room-1');
    expect(onResume).toHaveBeenCalledExactlyOnceWith(view, 'me');
    expect(result.current.resuming).toBe(false);
  });

  it('keeps trying while the server cannot be reached', async () => {
    vi.mocked(getPlayerView).mockRejectedValueOnce(new Error('Failed to fetch')).mockResolvedValue(view);
    const result = await start();
    expect(result.current.resuming).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(onResume).toHaveBeenCalledOnce();
  });

  it('forgets a room the player is no longer in', async () => {
    vi.mocked(getPlayerView).mockRejectedValue(new Error('You are not in this room.'));
    const result = await start();
    expect(result.current.resuming).toBe(false);
    expect(getActiveRoom()).toBeNull();
    expect(onResume).not.toHaveBeenCalled();
  });

  it('stops when the player gives up', async () => {
    vi.mocked(getPlayerView).mockRejectedValue(new Error('Failed to fetch'));
    const result = await start();
    act(() => result.current.cancelResume());
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(getPlayerView).toHaveBeenCalledOnce();
    expect(getActiveRoom()).toBeNull();
  });

  it('takes a used invite out of the address, so it cannot override a later room', () => {
    window.history.replaceState(null, '', '/?code=ABCD&lang=tr');
    saveActiveRoom({ id: 'room-1', code: 'ABCD', sessionId: 'me' });
    expect(window.location.search).toBe('?lang=tr');
    saveActiveRoom({ id: 'room-2', code: 'WXYZ', sessionId: 'me' });
    expect(getActiveRoom()?.id).toBe('room-2');
  });

  it('shows a deck from a link instead of the last room, until the player is in a room again', () => {
    window.history.replaceState(null, '', '/?deck=Werewolf.1&name=Friday');
    expect(getActiveRoom()).toBeNull();
    saveActiveRoom({ id: 'room-2', code: 'WXYZ', sessionId: 'me' });
    expect(window.location.search).toBe('');
    expect(getActiveRoom()?.id).toBe('room-2');
  });

  it('follows an invite to another room, and ignores an old one', () => {
    window.history.replaceState(null, '', '/?code=wxyz');
    expect(getActiveRoom()).toBeNull();
    window.history.replaceState(null, '', '/?code=abcd');
    expect(getActiveRoom()?.id).toBe('room-1');
    vi.advanceTimersByTime(7 * 60 * 60 * 1000);
    expect(getActiveRoom()).toBeNull();
  });
});
