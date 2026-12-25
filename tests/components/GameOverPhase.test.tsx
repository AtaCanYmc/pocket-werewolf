import { render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import GameOverPhase from '@/components/game/GameOverPhase';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
beforeEach(() => localStorage.setItem('PW_LANGUAGE', 'en'));

it.each([['good', true, true], ['evil', true, true], ['good', false, false], ['jester', true, false]])(
  'names a Survivor who shares the win: %s, alive: %s', (winner, is_alive, shares) => {
    vi.mocked(useGame).mockReturnValue({
      room: { winner, deck: [] }, nightActions: [], votes: [], logs: [], middleCards: [],
      players: [{ id: '1', name: 'Ada', role: 'Survivor', team: 'neutral', is_alive }]
    } as unknown as ReturnType<typeof useGame>);
    render(<LanguageProvider><GameOverPhase /></LanguageProvider>);
    expect(Boolean(screen.queryByText(/shares the win: Ada/))).toBe(shares);
  });

it('names the Serial Killer who won', () => {
  vi.mocked(useGame).mockReturnValue({
    room: { winner: 'serial_killer', deck: [] }, nightActions: [], votes: [], logs: [], middleCards: [],
    players: [
      { id: '1', name: 'Ada', role: 'SerialKiller', team: 'neutral', is_alive: true },
      { id: '2', name: 'Bora', role: 'Survivor', team: 'neutral', is_alive: true }
    ]
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><GameOverPhase /></LanguageProvider>);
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
    room: { winner, deck: [] }, nightActions: [], votes: [], logs: [], middleCards: [],
    players: [{ id: '1', name: 'Ada', role: 'Jester', team: 'neutral', death_reason: 'lynched' }]
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><GameOverPhase /></LanguageProvider>);
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(title);
  expect(Boolean(screen.queryByText(/Ada wanted to be executed/))).toBe(winner === 'jester');
});

it.each([
  ['good', 'Villager', 'There was no wolf at the table, and the village harmed nobody.'],
  ['draw', 'Villager', 'There was no wolf at the table, and the village executed an innocent.'],
  ['good', 'Werewolf', 'One night was enough: the village caught one of the evil players!']
])('explains a One Night game with cards in the middle: %s, %s', (winner, role, reason) => {
  vi.mocked(useGame).mockReturnValue({
    room: { winner, deck: [], settings: { mode: 'one_night', middleCards: true } }, nightActions: [], votes: [], logs: [], middleCards: ['Werewolf', 'Seer', 'Witch'],
    players: [{ id: '1', name: 'Ada', role: 'Villager', team: 'good', is_alive: true }, { id: '2', name: 'Bora', role, team: role === 'Villager' ? 'good' : 'evil' }]
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><GameOverPhase /></LanguageProvider>);
  expect(screen.getByText(reason)).toBeInTheDocument();
  expect(screen.getByText(/Werewolf, Seer.*, Witch/)).toBeInTheDocument();
});
