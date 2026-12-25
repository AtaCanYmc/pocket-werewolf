import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Home from '@/components/Home';
import PairTv from '@/components/modals/PairTv';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { ToastProvider } from '@/context/ToastContext';
import { callRpc } from '@/lib/supabase';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
vi.mock('@/services/gameEngine', () => ({ checkAdminPasswordRequired: () => Promise.resolve(false) }));
vi.mock('@/lib/supabase', async original => ({ ...await original<object>(), callRpc: vi.fn() }));
vi.mock('@/lib/serverCheck', () => ({ checkServer: () => Promise.resolve({ problem: null, latencyMs: 1 }) }));

const joinRoom = vi.fn();
const onClose = vi.fn();
const game = (more = {}) => vi.mocked(useGame).mockReturnValue({
  profile: { name: 'Ada', avatar: '🐺' }, joinRoom, room: { id: 'room', code: 'WOLF' }, isHost: true,
  credentials: { isConfigured: true }, loading: false, error: null, ...more
} as unknown as ReturnType<typeof useGame>);
const show = (page: React.ReactNode) => render(<LanguageProvider><ToastProvider>{page}</ToastProvider></LanguageProvider>);
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  vi.mocked(callRpc).mockReset();
  joinRoom.mockReset().mockResolvedValue({});
  onClose.mockReset();
  game();
});
afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
  window.history.replaceState({}, '', '/');
});

describe('a TV without a room', () => {
  let room: string | null;
  let offers: number;
  beforeEach(() => {
    vi.useFakeTimers();
    window.history.replaceState({}, '', '/?tv');
    [room, offers] = [null, 0];
    vi.mocked(callRpc).mockImplementation(name => Promise.resolve(name === 'offer_tv' ? `CODE${++offers}2` : room) as Promise<never>);
  });

  it('shows a code, and opens the room once the host has entered it', async () => {
    show(<Home onOpenSettings={() => {}} />);
    await pass(3000);
    expect(screen.getByRole('status').textContent).toContain('CODE12');
    expect(joinRoom).not.toHaveBeenCalled();
    room = 'WOLF';
    await pass(3000);
    expect(joinRoom).toHaveBeenCalledExactlyOnceWith('WOLF', '', true);
  });

  it('gets a new code before the old one ends, and after a room that is gone', async () => {
    show(<Home onOpenSettings={() => {}} />);
    await pass(14.2 * 60_000);
    expect(screen.getByRole('status').textContent).toContain('CODE22');
    joinRoom.mockRejectedValue(new Error('Room not found. Please verify the room code.'));
    room = 'WOLF';
    await pass(3000);
    expect(screen.getByRole('alert').textContent).toContain('Room not found');
    room = null;
    await pass(3000);
    expect(screen.getByRole('status').textContent).toContain('CODE32');
  });

  it('leads back to the menu', async () => {
    show(<Home onOpenSettings={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('button', { name: 'Create room' })).toBeTruthy();
    expect(window.location.search).toBe('');
  });
});

describe('the phone of the host', () => {
  it('says so if a scanned TV waits and there is no room yet', () => {
    window.history.replaceState({}, '', '/?tv=k7m2qx');
    game({ room: null });
    show(<Home onOpenSettings={() => {}} />);
    expect(screen.getByText(/TV K7M2QX is waiting for your room/)).toBeTruthy();
  });

  it('puts the room on the TV, however the code is typed', async () => {
    vi.mocked(callRpc).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    show(<PairTv onClose={onClose} />);
    fireEvent.change(screen.getByLabelText('Code on the TV'), { target: { value: 'k7m 2qx' } });
    const pair = screen.getByRole<HTMLButtonElement>('button', { name: 'Open the room on the TV' });
    fireEvent.click(pair);
    expect((await screen.findByRole('alert')).textContent).toBe('No TV is waiting with this code.');
    expect(callRpc).toHaveBeenCalledWith('pair_tv', { p_room_id: 'room', p_code: 'K7M2QX' });
    fireEvent.click(pair);
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it('tells everyone else that only the host can do this', () => {
    game({ isHost: false });
    show(<PairTv scannedCode="K7M2QX" onClose={onClose} />);
    expect(screen.getByText('Only the host can do this.')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});
