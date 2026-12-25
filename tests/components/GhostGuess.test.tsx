import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GhostSuspect, GhostVictim } from '@/components/game/GhostGuess';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
const guessAsGhost = vi.fn(async () => undefined);
beforeEach(() => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  guessAsGhost.mockClear();
});

const ghost = { id: 'me', name: 'Me', is_alive: false };
const show = (page: React.ReactElement, nightActions: object[] = [], me: object = ghost) => {
  vi.mocked(useGame).mockReturnValue({
    room: { round: 2, settings: {} }, me, nightActions, guessAsGhost,
    players: [me, { id: 'ada', name: 'Ada', is_alive: true }, { id: 'bob', name: 'Bob', is_alive: true },
      { id: 'cem', name: 'Cem', is_alive: false, death_reason: 'night_kill', death_round: 2 }]
  } as unknown as ReturnType<typeof useGame>);
  return render(<LanguageProvider>{page}</LanguageProvider>);
};
const guess = (action_type: string, target_id: string, round = 2) => ({ actor_id: 'me', round, action_type, target_id });

describe('the guesses of a ghost', () => {
  it('offers the living at night, and takes a guess back with a second tap', async () => {
    show(<GhostVictim />, [guess('ghost_victim', 'ada')]);
    expect(screen.queryByRole('button', { name: 'Cem' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Ada' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Bob' }));
    expect(guessAsGhost).toHaveBeenLastCalledWith('ghost_victim', 'bob');
    await userEvent.click(screen.getByRole('button', { name: 'Ada' }));
    expect(guessAsGhost).toHaveBeenLastCalledWith('ghost_victim', null);
  });

  it('asks for a suspect by day', async () => {
    show(<GhostSuspect />);
    await userEvent.click(screen.getByRole('button', { name: 'Name your suspect' }));
    await userEvent.click(screen.getByRole('button', { name: 'Bob' }));
    expect(guessAsGhost).toHaveBeenLastCalledWith('ghost_suspect', 'bob');
  });

  it('shows the suspect, and says so when the ghost foresaw the victim', () => {
    show(<GhostSuspect />, [guess('ghost_suspect', 'bob'), guess('ghost_victim', 'cem')]);
    expect(screen.getByRole('button', { name: 'Your suspect: Bob' })).toBeInTheDocument();
    expect(screen.getByText(/You were right/)).toBeInTheDocument();
  });

  it('is silent about a wrong guess and an old one', () => {
    show(<GhostSuspect />, [guess('ghost_victim', 'ada'), guess('ghost_victim', 'cem', 1)]);
    expect(screen.queryByText(/You were right/)).toBeNull();
  });

  it('is hidden from the living', () => {
    expect(show(<><GhostVictim /><GhostSuspect /></>, [], { ...ghost, is_alive: true }).container).toBeEmptyDOMElement();
  });
});
