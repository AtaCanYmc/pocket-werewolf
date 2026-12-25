import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import VotingPhase from '@/components/game/VotingPhase';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { Court } from '@/types/game';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
beforeEach(() => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  vi.clearAllMocks();
});

const submitVote = vi.fn().mockResolvedValue(undefined);
const resolveVoting = vi.fn();

function show(viewer: string, court: Court, votes: [string, string | null][] = [], settings: object = {}) {
  const players = ['Ada', 'Bora', 'Cem', 'Deniz'].map(name => ({ id: name, name, avatar: '', is_alive: true }));
  vi.mocked(useGame).mockReturnValue({
    room: { id: 'r', status: 'voting', round: 1, settings: { trial: true, court, ...settings } },
    players, me: players.find(p => p.id === viewer), isHost: viewer === 'Ada', submitVote, resolveVoting, nightActions: [], logs: [],
    votes: votes.map(([voter_id, target_id]) => ({ id: voter_id, round: 1, voter_id, target_id })), votesCast: votes.length
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><VotingPhase /></LanguageProvider>);
}

it('shows who accuses whom, and offers neither oneself nor whom the village acquitted', async () => {
  show('Ada', { stage: 'accusing', acquitted: 'Deniz' }, [['Cem', 'Bora']], { anonymousVoting: true });
  expect(screen.getByRole('heading', { name: 'Who stands trial?' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Ada|Deniz/ })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: /Bora.*Accused by Cem/ }));
  expect(submitVote).toHaveBeenCalledWith('Bora', false);
});

it('lets the accused speak before anyone judges', async () => {
  show('Ada', { stage: 'defence', accused: 'Bora' });
  expect(screen.getByText('Bora has the word. Listen before you judge.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Guilty/ })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'To the verdict' }));
  expect(resolveVoting).toHaveBeenCalled();
});

it('asks everyone else for a verdict', async () => {
  show('Ada', { stage: 'verdict', accused: 'Bora' }, [['Cem', 'Bora'], ['Ada', null]]);
  expect(screen.getByText('2 of 3 have voted.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Tally votes' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: /Guilty/ }));
  expect(submitVote).toHaveBeenCalledWith('Bora', false);
});

it('gives the accused no vote', () => {
  show('Bora', { stage: 'verdict', accused: 'Bora' });
  expect(screen.getByText('The others are judging you.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Guilty|Innocent/ })).toBeNull();
});
