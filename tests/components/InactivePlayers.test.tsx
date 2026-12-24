import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { AwayPlayers, ManagePlayers } from '@/components/game/InactivePlayers';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
beforeEach(() => localStorage.setItem('PW_LANGUAGE', 'en'));

const kickPlayer = vi.fn();
const people = [
  { id: '1', name: 'Me', is_alive: true, is_away: true },
  { id: '2', name: 'Gone', is_alive: true, is_away: true },
  { id: '3', name: 'Here', is_alive: true, is_away: false },
  { id: '4', name: 'Dead', is_alive: false, is_away: true },
  { id: '5', name: 'Robot', is_alive: true, is_away: false, is_bot: true }
];
function show(isHost: boolean, room: object = { status: 'night' }) {
  vi.mocked(useGame).mockReturnValue({ room, players: people, me: people[0], isHost, kickPlayer } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><AwayPlayers /><ManagePlayers /></LanguageProvider>);
}

it('tells everyone who is away, without a button for guests', () => {
  show(false);
  expect(screen.getAllByRole('listitem').map(li => li.textContent)).toEqual(['Gone is not connected.']);
  expect(screen.queryByRole('button')).toBeNull();
});

it('offers to replace a dead Hunter whose shot the game waits for', () => {
  show(true, { status: 'hunter_shot', settings: { pendingHunter: { hunterId: '4' } } });
  expect(screen.getByRole('button', { name: 'Put in a bot: Dead' })).toBeTruthy();
});

it('lets the host replace a living person, after a question', () => {
  show(true);
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
  const button = screen.getByRole('button', { name: 'Put in a bot: Gone' });
  fireEvent.click(button);
  expect(kickPlayer).not.toHaveBeenCalled();
  fireEvent.click(button);
  expect(kickPlayer).toHaveBeenCalledWith('2');
  expect(screen.getAllByText(/^(Here|Dead|Robot|Me)$/).map(e => e.textContent)).toEqual(['Here']);
  confirm.mockRestore();
});
