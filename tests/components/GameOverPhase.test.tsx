import { render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import GameOverPhase from '@/components/game/GameOverPhase';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
beforeEach(() => localStorage.setItem('PW_LANGUAGE', 'en'));

it.each([['good', true, true], ['evil', true, true], ['good', false, false], ['jester', true, false]])(
  'names a Survivor who shares the win: %s, alive: %s', (winner, is_alive, shares) => {
    vi.mocked(useGame).mockReturnValue({
      room: { winner, deck: [] }, nightActions: [], votes: [], logs: [],
      players: [{ id: '1', name: 'Ada', role: 'Survivor', team: 'neutral', is_alive }]
    } as unknown as ReturnType<typeof useGame>);
    render(<LanguageProvider><GameOverPhase /></LanguageProvider>);
    expect(Boolean(screen.queryByText(/shares the win: Ada/))).toBe(shares);
  });

it.each([
  ['good', 'VILLAGERS TRIUMPH!'],
  ['evil', 'WEREWOLVES TRIUMPH!'],
  ['jester', 'THE JESTER WINS!'],
  ['draw', 'NOBODY WON!']
])('announces the winner: %s', (winner, title) => {
  vi.mocked(useGame).mockReturnValue({
    room: { winner, deck: [] }, nightActions: [], votes: [], logs: [],
    players: [{ id: '1', name: 'Ada', role: 'Jester', team: 'neutral', death_reason: 'lynched' }]
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><GameOverPhase /></LanguageProvider>);
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(title);
  expect(Boolean(screen.queryByText(/Ada wanted to be executed/))).toBe(winner === 'jester');
});
