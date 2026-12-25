import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import VotesSoFar from '@/components/game/VotesSoFar';
import { LanguageProvider } from '@/context/LanguageContext';
import { GameLog, Player, RoomSettings, Vote } from '@/types/game';

const game = vi.hoisted(() => ({ current: {} as object }));
vi.mock('@/context/GameContext', () => ({ useGame: () => game.current }));

const players = ['Ada', 'Bora', 'Cem'].map((name, i) => ({ id: `p${i}`, name, avatar: '', is_alive: true }) as Player);
const cast = (round: number, voter: number, target: number | null) =>
  ({ id: `${round}-${voter}`, round, voter_id: `p${voter}`, target_id: target === null ? null : `p${target}` }) as Vote;
const votes = [cast(1, 0, 1), cast(1, 2, 1), cast(1, 1, null), cast(2, 0, 2), cast(3, 1, 0)];
const logs = [{ id: 'l', round: 2, type: 'lynch', message: 'The village hanged nobody', event: null }] as unknown as GameLog[];

const show = (round: number, settings: RoomSettings = {}) => {
  game.current = { room: { id: 'r', round, settings }, players, votes, logs };
  render(<LanguageProvider><VotesSoFar /></LanguageProvider>);
};
beforeEach(() => localStorage.setItem('PW_LANGUAGE', 'en'));
afterEach(() => localStorage.clear());

it('tells the earlier rounds, the last one first, but not the vote that is running', async () => {
  show(3);
  fireEvent.click(await screen.findByRole('button', { name: 'Votes so far' }));
  expect(screen.getAllByRole('heading', { name: /^Round/ }).map(h => h.textContent)).toEqual(['Round 2', 'Round 1']);
  expect(screen.getByText('Against Bora: Ada, Cem')).toBeInTheDocument();
  expect(screen.getByText('Passed: Bora')).toBeInTheDocument();
  expect(screen.getByText('The village hanged nobody')).toBeInTheDocument();
  expect(screen.queryByText('Against Ada: Bora')).not.toBeInTheDocument();
});

it('is not there on the first day', () => {
  show(1);
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

it('is not there when the room votes in secret', () => {
  show(3, { anonymousVoting: true });
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
