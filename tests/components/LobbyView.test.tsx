import { beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import LobbyView from '@/components/lobby/LobbyView';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { phoneSeats } from '@/utils/phoneSeats';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

const does = { toggleReady: vi.fn(), addBots: vi.fn(), kickPlayer: vi.fn(), removeGuest: vi.fn(), updateSettings: vi.fn(), startGame: vi.fn() };
const onOpenShare = vi.fn();
const people = [
  { id: 'h', name: 'Ada', session_id: 's-h', is_host: true, is_ready: true },
  { id: 'b', name: 'Bora', session_id: 's-b', is_away: true },
  { id: 'c', name: 'Bot Cem', session_id: 's-c', is_bot: true, is_ready: true }
];
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

function show({ me = 0, seats = 3, loading = false, ready = false } = {}) {
  const players = people.map((p, i) => i === me ? { ...p, is_ready: ready || p.is_ready } : p);
  vi.mocked(useGame).mockReturnValue({
    room: { id: 'r', code: 'WOLF', status: 'lobby', settings: {}, deck: [{ role: 'Werewolf', count: 1 }, { role: 'Villager', count: seats - 1 }] },
    players, me: players[me], isHost: me === 0, loading, spectators: [], blockedPlayers: [], logs: [], ...does
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><LobbyView onOpenShare={onOpenShare} /></LanguageProvider>);
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  localStorage.setItem('PW_LANGUAGE', 'en');
  phoneSeats.clear();
});

it('lets the host start, invite, and choose how clever the bots are', () => {
  show();
  press('Start game');
  expect(does.startGame).toHaveBeenCalledOnce();
  press('Invite');
  expect(onOpenShare).toHaveBeenCalledOnce();
  expect(screen.getByRole('button', { name: /^Normal/ })).toHaveAttribute('aria-pressed', 'true');
  press(/^Hard/);
  expect(does.updateSettings).toHaveBeenCalledWith({ botLevel: 'hard' });
  cleanup();
  show({ loading: true });
  expect(screen.getByRole('button', { name: 'Starting...' })).toBeDisabled();
});

it('does not start while seats are empty, and fills them with bots', async () => {
  show({ seats: 5 });
  expect(screen.getByRole('button', { name: 'Start game' })).toBeDisabled();
  expect(screen.getByText(/5 roles for 3 players/)).toBeInTheDocument();
  press('Fill 2 seats with bots');
  expect(does.addBots).toHaveBeenLastCalledWith(2);
  // Not twice while the first are on their way
  expect(screen.getByRole('button', { name: 'Add a bot' })).toBeDisabled();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Add a bot' })).toBeEnabled());
  press('Add a bot');
  expect(does.addBots).toHaveBeenLastCalledWith(1);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Add a bot' })).toBeEnabled());
});

it('lets the others only say whether they are ready', async () => {
  show({ me: 1 });
  expect(screen.queryByRole('button', { name: /Start game|Add a bot|Remove/ })).toBeNull();
  press('I am ready');
  expect(does.toggleReady).toHaveBeenCalledOnce();
  await waitFor(() => expect(screen.getByRole('button', { name: 'I am ready' })).toBeEnabled());
  cleanup();
  show({ me: 1, ready: true });
  expect(screen.getByRole('button', { name: 'Not ready after all' })).toBeInTheDocument();
});

it('blocks a player whom the host removes, but not a guest of this phone', () => {
  phoneSeats.add({ id: 'r', code: 'WOLF', sessionId: 's-h' }, { slot: 4, name: 'Bora', sessionId: 's-b', addedAt: Date.now() });
  show();
  press('Remove and block: Bora');
  expect(does.removeGuest).toHaveBeenCalledWith(4);
  expect(does.kickPlayer).not.toHaveBeenCalled();
  press('Remove bot: Bot Cem');
  expect(does.kickPlayer).toHaveBeenCalledWith('c');
  expect(screen.queryByRole('button', { name: /: Ada$/ })).toBeNull();
});

it.each([['house rules', /^House rules/], ['roles', /^Roles/]])('opens and closes the page of the %s', (_, name) => {
  show();
  press(name);
  expect(screen.getByRole('dialog', { name })).toBeInTheDocument();
  press('Close');
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('lets the host change the mode and a rule, and the others read them', () => {
  show();
  press(/House rules/);
  press(/^One Night/);
  expect(does.updateSettings).toHaveBeenLastCalledWith({ mode: 'one_night' });
  fireEvent.click(screen.getByRole('switch', { name: /^Trial/ }));
  expect(does.updateSettings).toHaveBeenLastCalledWith({ trial: true });
  cleanup();
  show({ me: 1 });
  press(/House rules/);
  expect(screen.getByRole('switch', { name: /^Trial/ })).toBeDisabled();
});

it('adds and removes roles one by one', () => {
  const updateDeck = vi.fn();
  show();
  vi.mocked(useGame).mockReturnValue({ ...vi.mocked(useGame)(), updateDeck });
  press(/^Roles/);
  press('Add Seer');
  expect(updateDeck).toHaveBeenLastCalledWith(expect.arrayContaining([{ role: 'Villager', count: 2 }, { role: 'Seer', count: 1 }]));
  press('Remove Villager');
  expect(updateDeck.mock.lastCall![0]).toContainEqual({ role: 'Villager', count: 1 });
});
