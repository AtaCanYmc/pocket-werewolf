import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import VotingPhase from '@/components/game/VotingPhase';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
beforeEach(() => localStorage.setItem('PW_LANGUAGE', 'en'));

const sayLastWord = vi.fn().mockResolvedValue(undefined);
const resolveVoting = vi.fn();

/** Bora is condemned. */
function show(viewer: 'Ada' | 'Bora', words?: string) {
  const players = ['Ada', 'Bora'].map(name => ({ id: name, name, avatar: '', is_alive: true }));
  vi.mocked(useGame).mockReturnValue({
    room: { id: 'r', status: 'voting', round: 1, settings: { lastWord: true, condemned: 'Bora' } },
    players, me: players.find(p => p.id === viewer), isHost: viewer === 'Ada', votes: [], votesCast: 2, sayLastWord, resolveVoting,
    logs: words ? [{ id: 'l', type: 'lynch', round: 1, message: '', event: { key: 'lastWord', player: 'Bora', words } }] : []
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><VotingPhase /></LanguageProvider>);
}

it('lets only the condemned write a last word', async () => {
  show('Bora');
  await userEvent.type(screen.getByRole('textbox', { name: 'Your last word' }), ' It was Ada! ');
  await userEvent.click(screen.getByRole('button', { name: 'Say it' }));
  expect(sayLastWord).toHaveBeenCalledWith('It was Ada!');
  expect(screen.queryByRole('button', { name: 'Carry out the sentence' })).toBeNull();
});

it('shows it to the others, and the host goes on', async () => {
  show('Ada', 'It was Ada!');
  expect(screen.getByText('“It was Ada!”')).toBeInTheDocument();
  expect(screen.queryByRole('textbox')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Carry out the sentence' }));
  expect(resolveVoting).toHaveBeenCalled();
});
