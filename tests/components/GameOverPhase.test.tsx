import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import GameOverPhase from '@/components/game/GameOverPhase';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
const onOpenShare = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  localStorage.setItem('PW_LANGUAGE', 'en');
});

it.each([['good', true, true], ['evil', true, true], ['good', false, false], ['jester', true, false]])(
  'names a Survivor who shares the win: %s, alive: %s', (winner, is_alive, shares) => {
    vi.mocked(useGame).mockReturnValue({
      room: { winner, deck: [] }, nightActions: [], votes: [], logs: [], middleCards: [], spectators: [],
      players: [{ id: '1', name: 'Ada', role: 'Survivor', team: 'neutral', is_alive }]
    } as unknown as ReturnType<typeof useGame>);
    render(<LanguageProvider><GameOverPhase onOpenShare={onOpenShare} /></LanguageProvider>);
    expect(Boolean(screen.queryByText(/shares the win: Ada/))).toBe(shares);
  });

it('names the Serial Killer who won', () => {
  vi.mocked(useGame).mockReturnValue({
    room: { winner: 'serial_killer', deck: [] }, nightActions: [], votes: [], logs: [], middleCards: [], spectators: [],
    players: [
      { id: '1', name: 'Ada', role: 'SerialKiller', team: 'neutral', is_alive: true },
      { id: '2', name: 'Bora', role: 'Survivor', team: 'neutral', is_alive: true }
    ]
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><GameOverPhase onOpenShare={onOpenShare} /></LanguageProvider>);
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('The Serial Killer wins');
  expect(screen.getByText('Ada outlived everyone who could have stopped them.')).toBeInTheDocument();
  expect(screen.queryByText(/shares the win/)).toBeNull();
});

it.each([
  ['good', 'The village wins'],
  ['evil', 'The werewolves win'],
  ['jester', 'The Jester wins'],
  ['draw', 'Nobody wins']
])('announces the winner: %s', (winner, title) => {
  vi.mocked(useGame).mockReturnValue({
    room: { winner, deck: [] }, nightActions: [], votes: [], logs: [], middleCards: [], spectators: [],
    players: [{ id: '1', name: 'Ada', role: 'Jester', team: 'neutral', death_reason: 'lynched' }]
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><GameOverPhase onOpenShare={onOpenShare} /></LanguageProvider>);
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(title);
  expect(Boolean(screen.queryByText(/Ada wanted to be executed/))).toBe(winner === 'jester');
});

it.each([
  ['good', 'Villager', 'There was no wolf at the table, and the village harmed nobody.'],
  ['draw', 'Villager', 'There was no wolf at the table, and the village executed an innocent.'],
  ['good', 'Werewolf', 'One night was enough: the village caught one of the evil players!']
])('explains a One Night game with cards in the middle: %s, %s', (winner, role, reason) => {
  vi.mocked(useGame).mockReturnValue({
    room: { winner, deck: [], settings: { mode: 'one_night', middleCards: true } }, nightActions: [], votes: [], logs: [], middleCards: ['Werewolf', 'Seer', 'Witch'], spectators: [],
    players: [{ id: '1', name: 'Ada', role: 'Villager', team: 'good', is_alive: true }, { id: '2', name: 'Bora', role, team: role === 'Villager' ? 'good' : 'evil' }]
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><GameOverPhase onOpenShare={onOpenShare} /></LanguageProvider>);
  expect(screen.getByText(reason)).toBeInTheDocument();
  expect(screen.getByText(/Werewolf, Seer.*, Witch/)).toBeInTheDocument();
});

describe('after a game with bots', () => {
  const leavePractice = vi.fn();
  const resetToLobby = vi.fn();
  const FRIENDS = { name: 'Play with friends' };
  const me = { id: 'me', name: 'Ada', role: 'Villager', team: 'good', is_alive: true };
  const bot = { id: 'b', name: 'Bot', role: 'Werewolf', team: 'evil', is_bot: true };

  function show({ tutorial = false, others = [bot] as object[], isHost = true, spectators = [] as object[] } = {}) {
    vi.mocked(useGame).mockReturnValue({
      room: { winner: 'good', deck: [{ role: 'Villager', count: 1 + others.length }], settings: { tutorial } },
      nightActions: [], votes: [], logs: [], middleCards: [], spectators, players: [me, ...others], me, isHost, leavePractice, resetToLobby
    } as unknown as ReturnType<typeof useGame>);
    render(<LanguageProvider><GameOverPhase onOpenShare={onOpenShare} /></LanguageProvider>);
  }

  it('opens a normal room after practice, and then the invitation', async () => {
    let finish = () => {};
    leavePractice.mockReturnValueOnce(new Promise<void>(resolve => { finish = resolve; }));
    show({ tutorial: true });
    expect(screen.getByRole('button', { name: 'Rematch' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', FRIENDS));
    expect(leavePractice).toHaveBeenCalledOnce();
    expect(onOpenShare).not.toHaveBeenCalled();
    finish();
    await waitFor(() => expect(onOpenShare).toHaveBeenCalledOnce());
    expect(resetToLobby).not.toHaveBeenCalled();
  });

  it('keeps a room that the player has set up', async () => {
    resetToLobby.mockResolvedValueOnce(true);
    show();
    fireEvent.click(screen.getByRole('button', FRIENDS));
    await waitFor(() => expect(onOpenShare).toHaveBeenCalledOnce());
    expect(resetToLobby).toHaveBeenCalledOnce();
    expect(leavePractice).not.toHaveBeenCalled();
  });

  it.each([true, false])('invites nobody if there is no lobby to come to, after practice: %s', async tutorial => {
    leavePractice.mockRejectedValueOnce(new Error('No more rooms.'));
    resetToLobby.mockResolvedValueOnce(false);
    show({ tutorial });
    await act(async () => { fireEvent.click(screen.getByRole('button', FRIENDS)); });
    expect(tutorial ? leavePractice : resetToLobby).toHaveBeenCalledOnce();
    expect(onOpenShare).not.toHaveBeenCalled();
  });

  it.each([
    ['another person plays', { others: [bot, { ...bot, id: 'c', is_bot: false }] }],
    ['someone watches', { spectators: [{ id: 's' }] }],
    ['someone else is the host', { isHost: false }]
  ])('says nothing about friends when %s', (_, changes) => {
    show(changes);
    expect(screen.queryByRole('button', FRIENDS)).toBeNull();
  });
});
