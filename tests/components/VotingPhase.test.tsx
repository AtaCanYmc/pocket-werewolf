import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import VotingPhase from '@/components/game/VotingPhase';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

it('offers only the tied players in a second vote, and says why', () => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  const players = ['Ada', 'Bora', 'Cem'].map(name => ({ id: name, name, avatar: '', is_alive: true }));
  vi.mocked(useGame).mockReturnValue({
    room: { id: 'r', status: 'voting', round: 1, settings: { runoffVote: true, runoff: ['Ada', 'Bora'] } },
    players, me: players[2], votes: [], votesCast: 0,
    logs: [{ id: 'l', type: 'lynch', round: 1, message: '', event: { key: 'runoff', players: 'Ada, Bora' } }]
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><VotingPhase /></LanguageProvider>);
  expect(screen.getByText('A tie! The village votes again, only between: Ada, Bora.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Ada/ })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Cem/ })).toBeNull();
});
