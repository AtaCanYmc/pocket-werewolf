import { beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import GameFrame from '@/components/game/GameFrame';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

const toggleSound = vi.fn();
const leaveRoom = vi.fn();
const pages = { onOpenShare: vi.fn(), onOpenGuide: vi.fn(), onOpenSettings: vi.fn() };
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

function show(changes: object = {}) {
  const me = { id: 'me', name: 'Ada', role: 'Seer', team: 'good', is_alive: true };
  vi.mocked(useGame).mockReturnValue({
    room: { id: 'r', code: 'WOLF', status: 'night', round: 2, settings: {}, deck: [] }, players: [me], me, isHost: false,
    isSpectator: false, soundEnabled: true, toggleSound, leaveRoom, spectators: [], onlineUsers: [], nightActions: [], votes: [], logs: [], middleCards: [],
    ...changes
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><GameFrame {...pages}><p>The night</p></GameFrame></LanguageProvider>);
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.setItem('PW_LANGUAGE', 'en');
});

it('leads from the menu to the other pages, and closes the menu', () => {
  show();
  for (const [name, open] of [[/^Invite \(WOLF\)/, pages.onOpenShare], ['Roles', pages.onOpenGuide], ['Settings', pages.onOpenSettings]] as const) {
    press('Menu');
    press(name);
    expect(open).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).toBeNull();
  }
  press('Menu');
  press('Mute Sound');
  expect(toggleSound).toHaveBeenCalledOnce();
});

it('leaves a game only when the player is sure', () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  show();
  press('Menu');
  press('Leave Room');
  expect(leaveRoom).not.toHaveBeenCalled();
  confirm.mockReturnValue(true);
  press('Leave Room');
  expect(leaveRoom).toHaveBeenCalledOnce();
});

it('shows the own role during a game, but not to someone who only watches or in the lobby', () => {
  show();
  press('Role');
  expect(screen.getByRole('dialog', { name: 'My role' })).toBeInTheDocument();
  cleanup();
  show({ isSpectator: true, me: null });
  expect(screen.queryByRole('button', { name: 'Role' })).toBeNull();
  cleanup();
  show({ room: { id: 'r', code: 'WOLF', status: 'lobby', settings: {}, deck: [] } });
  expect(screen.queryByRole('button', { name: 'Role' })).toBeNull();
  expect(screen.getByText('WOLF')).toBeInTheDocument();
});

it('says when the server cannot be reached or is full', () => {
  show({ connectionProblem: 'lost' });
  const lost = screen.getByRole('status').textContent;
  cleanup();
  show({ connectionProblem: 'full' });
  expect(screen.getByRole('status').textContent).not.toBe(lost);
  cleanup();
  show();
  expect(screen.queryByRole('status')).toBeNull();
});
