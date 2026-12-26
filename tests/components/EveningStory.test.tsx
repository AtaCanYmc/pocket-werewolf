import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import EveningStory from '@/components/game/EveningStory';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { getFinishedGames } from '@/services/roomService';
import { FinishedGame } from '@/types/game';
import { drawResultCard } from '@/utils/resultCard';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
vi.mock('@/services/roomService', () => ({ getFinishedGames: vi.fn() }));
vi.mock('@/utils/resultCard', () => ({ drawResultCard: vi.fn() }));

const show = (games: number) => {
  vi.mocked(useGame).mockReturnValue({ room: { id: 'room' }, players: [{ id: '1', name: 'Ada', games }] } as unknown as ReturnType<typeof useGame>);
  return render(<LanguageProvider><EveningStory /></LanguageProvider>);
};
const open = () => userEvent.click(screen.getByRole('button', { name: 'Tell the story of the evening' }));

beforeEach(() => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  vi.mocked(drawResultCard).mockResolvedValue(new Blob(['x'], { type: 'image/jpeg' }));
  URL.createObjectURL = vi.fn(() => 'blob:card');
  URL.revokeObjectURL = vi.fn();
});

it('has nothing to tell after one game', () => {
  expect(show(1).container).toBeEmptyDOMElement();
  expect(getFinishedGames).not.toHaveBeenCalled();
});

it('tells the games, the titles and the score, and draws a picture of them', async () => {
  const base = { is_bot: false, is_alive: true, death_reason: null, death_round: null, turned_from: null };
  const game = {
    winner: 'evil', votes: [], logs: [], night_actions: [{ round: 1, actor_id: 'b', action_type: 'seer_inspect', target_id: 'a', result: { isEvil: true } }],
    players: [{ ...base, id: 'a', session_id: 'a', name: 'Ada', role: 'Werewolf', team: 'evil' }, { ...base, id: 'b', session_id: 'b', name: 'Bora', role: 'Seer', team: 'good' }]
  } as FinishedGame;
  vi.mocked(getFinishedGames).mockResolvedValue([game, { ...game, winner: 'good', night_actions: [] }, game]);
  show(3);
  await open();

  expect(await screen.findByText('Game 1: The werewolves win')).toBeInTheDocument();
  expect(screen.getByText('Game 2: The village wins')).toBeInTheDocument();
  expect(screen.getAllByText('Bora saw through Ada on night 1.')).toHaveLength(2);
  expect(screen.getByText('Won 2 times on the wolves’ side.')).toBeInTheDocument();
  expect(await screen.findByRole('link', { name: 'Save' })).toBeInTheDocument();
  expect(vi.mocked(drawResultCard).mock.lastCall?.[0]).toMatchObject({
    isDark: true, title: 'Story of the evening', highlight: { title: 'Best liar', text: 'Ada: Won 2 times on the wolves’ side.' },
    players: [{ name: 'Ada', note: 'Wins: 2' }, { name: 'Bora', note: 'Wins: 1' }]
  });
});

it('says so when the games cannot be loaded', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(getFinishedGames).mockRejectedValue(new Error('offline'));
  show(2);
  await open();
  expect(await screen.findByText(/could not be loaded/)).toBeInTheDocument();
});
