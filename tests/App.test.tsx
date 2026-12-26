import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '@/App';
import CrashGuard from '@/components/common/CrashPage';
import { GameProvider, useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { ToastProvider } from '@/context/ToastContext';
import { errorTexts } from '@/i18n/errorTexts';
import { getSupabaseCredentials } from '@/lib/supabase';
import * as service from '@/services/roomService';
import { Player, PlayerView, Room, RoomStatus } from '@/types/game';
import { reportError } from '@/utils/errorReports';
import { phoneSeats } from '@/utils/phoneSeats';
import { getSavedRoom, saveActiveRoom } from '@/utils/session';
import { tvScreen } from '@/utils/tvScreen';

const supabase = vi.hoisted(() => {
  const channel = { on: () => channel, subscribe: () => channel };
  return { channel: () => channel, removeChannel: () => {}, realtime: { setAuth: async () => {} } };
});
vi.mock('@/services/roomService');
vi.mock('@/lib/supabase', async original => ({ ...await original<object>(), getSupabase: () => supabase, getSupabaseCredentials: vi.fn() }));
vi.mock('@/utils/errorReports', () => ({ notePhase: vi.fn(), reportError: vi.fn() }));
vi.mock('@/utils/measure', () => ({ followGame: vi.fn(), countRoom: vi.fn() }));

// The pages load when they are needed, which takes a while on a busy computer
configure({ asyncUtilTimeout: 10_000 });

const room = { id: 'r', code: 'WOLF', round: 1, settings: {}, deck: [{ role: 'Werewolf', count: 1 }, { role: 'Villager', count: 2 }] };
const people = ['Ada', 'Bora', 'Cem'].map((name, i) => ({
  id: name, name, avatar: '🐺', session_id: `s-${name}`, is_host: i === 0, is_alive: true, is_ready: true, role: i ? null : 'Villager', team: i ? null : 'good'
})) as Player[];

const viewOf = (status: RoomStatus, more: Partial<PlayerView> & { inRoom?: Partial<Room> } = {}): PlayerView => {
  const { inRoom, ...rest } = more;
  return {
    room: { ...room, status, ...inRoom }, players: people, night_actions: [], votes: [], logs: [], votes_cast: 0, can_hunt: false,
    pack_target_id: null, night_progress: null, server_time: new Date().toISOString(), ...rest
  } as unknown as PlayerView;
};

let game: ReturnType<typeof useGame>;
const see = (now: typeof game) => { game = now; };
function Spy() {
  see(useGame());
  return null;
}
const open = () => render(
  <LanguageProvider><CrashGuard><ToastProvider><GameProvider><App /><Spy /></GameProvider></ToastProvider></CrashGuard></LanguageProvider>
);
/** Opens the app in the room that this browser was in. */
const openInRoom = async (view: PlayerView) => {
  saveActiveRoom({ id: 'r', code: 'WOLF', sessionId: 's-Ada' });
  vi.mocked(service.getPlayerView).mockResolvedValue(view);
  open();
  await screen.findByRole('button', { name: 'Menu' });
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  localStorage.clear();
  localStorage.setItem('PW_LANGUAGE', 'en');
  phoneSeats.clear();
  tvScreen.set({ roomId: null });
  vi.mocked(getSupabaseCredentials).mockReturnValue({ url: 'https://abc.supabase.co', key: 'k', isConfigured: true } as ReturnType<typeof getSupabaseCredentials>);
  vi.mocked(service.sendHeartbeat).mockResolvedValue();
  vi.mocked(service.leaveRoom).mockResolvedValue();
});
afterEach(() => { vi.useRealTimers(); });

describe('the menu', () => {
  it('opens without a room, with the dialogs behind its links', async () => {
    open();
    for (const [link, title] of [['Settings', 'Settings'], ['Roles', 'Role Guide & Rules']]) {
      fireEvent.click(await screen.findByRole('button', { name: link }));
      expect(await screen.findByRole('dialog', { name: title })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      expect(screen.queryByRole('dialog')).toBeNull();
    }
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(service.getPlayerView).not.toHaveBeenCalled();
  });

  it('leads into a new room, which is remembered for a reload', async () => {
    vi.mocked(service.createRoom).mockResolvedValue({ room: room as unknown as Room, player: people[0] });
    vi.mocked(service.getPlayerView).mockResolvedValue(viewOf('lobby'));
    open();
    await act(async () => { await game.createRoom(); });
    expect(await screen.findByRole('heading', { name: 'The village gathers' })).toBeInTheDocument();
    expect(game).toMatchObject({ isHost: true, me: { name: 'Ada' }, myRole: { id: 'Villager' }, blockedPlayers: [], isSpectator: false });
    expect(getSavedRoom()).toMatchObject({ id: 'r', code: 'WOLF', sessionId: 's-Ada' });
    expect(screen.queryByRole('contentinfo')).toBeNull();
  });
});

describe('the page of a phase', () => {
  it.each<[RoomStatus, string | RegExp]>([
    ['lobby', 'The village gathers'], ['dawn', 'Nobody died'], ['ended', /triumph|village/i]
  ])('is right for "%s"', async (status, title) => {
    await openInRoom(viewOf(status, { inRoom: { winner: 'good' } }));
    expect((await screen.findAllByRole('heading', { name: title })).length).toBeGreaterThan(0);
  });

  it('is a page of its own for every phase', async () => {
    const pages = new Set<string>();
    const all: RoomStatus[] = ['lobby', 'role_reveal', 'night', 'hunter_shot', 'dawn', 'day', 'voting', 'ended'];
    for (const status of all) {
      await openInRoom(viewOf(status));
      const [title] = await screen.findAllByRole('heading', { level: 2 });
      pages.add(title.textContent!);
      cleanup();
    }
    expect(pages.size).toBe(all.length);
    expect(reportError).not.toHaveBeenCalled();
  });

  it('is the one of a TV only on the TV, and another for people who watch', async () => {
    const watching = viewOf('day', { players: people.map(p => ({ ...p, role: null })), spectating: true });
    await openInRoom(watching);
    expect(game.isSpectator).toBe(true);
    const seen = screen.getByRole('main').textContent;
    cleanup();
    tvScreen.set({ roomId: 'r' });
    await openInRoom(watching);
    await waitFor(() => expect(screen.getByRole('main').textContent).not.toBe(seen));
  });
});

describe('a room', () => {
  it('is left for the menu, with the reason, when the host removes the player', async () => {
    await openInRoom(viewOf('lobby'));
    vi.mocked(service.getPlayerView).mockRejectedValue(new Error(errorTexts.notInRoom));
    await act(() => game.refreshRoomData('r'));
    expect(await screen.findByRole('contentinfo')).toBeInTheDocument();
    expect(game.error).toBe(errorTexts.notInRoom);
    expect(getSavedRoom()).toBeNull();
  });

  it('can be given up while the server does not answer', async () => {
    saveActiveRoom({ id: 'r', code: 'WOLF', sessionId: 's-Ada' });
    vi.mocked(service.getPlayerView).mockRejectedValue(new Error('Failed to fetch'));
    open();
    const button = await screen.findByRole('button', { name: 'Go to the home page' });
    fireEvent.click(button);
    expect(await screen.findByRole('contentinfo')).toBeInTheDocument();
    expect(getSavedRoom()).toBeNull();
  });

  it('shows what went wrong in the language of the player', async () => {
    localStorage.setItem('PW_LANGUAGE', 'de');
    open();
    vi.mocked(service.joinRoom).mockRejectedValue(new Error('Failed to fetch'));
    await act(async () => { await game.joinRoom('WOLF').catch(() => {}); });
    expect(game.error).not.toBe(errorTexts.unreachable);
    expect(await screen.findAllByText(game.error!)).not.toHaveLength(0);
  });
});

it('keeps the name and the sound that the player chose', () => {
  open();
  const { soundEnabled } = game;
  act(() => {
    game.updateProfile('Deniz', '🦇');
    game.toggleSound();
  });
  expect(game.profile).toEqual({ name: 'Deniz', avatar: '🦇' });
  expect(localStorage.getItem('PW_PLAYER_NAME')).toBe('Deniz');
  expect(game.soundEnabled).toBe(!soundEnabled);
  act(() => { game.toggleSound(); });
});

describe('a page that cannot be drawn', () => {
  const Broken = (): never => { throw new Error('torn'); };
  const crash = () => render(<LanguageProvider><CrashGuard><Broken /></CrashGuard></LanguageProvider>);

  it('is reported and replaced, instead of staying white', () => {
    crash();
    expect(reportError).toHaveBeenCalledWith(expect.objectContaining({ message: 'torn' }));
    expect(screen.getByRole('heading', { name: 'The page tore' })).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('offers someone in a room the way back, and a way out', () => {
    saveActiveRoom({ id: 'r', code: 'WOLF', sessionId: 's-Ada' });
    crash();
    expect(screen.getByRole('button', { name: 'Back to the game' })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button')[1]);
    expect(getSavedRoom()).toBeNull();
  });
});
