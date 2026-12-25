import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import RoomScore from '@/components/game/RoomScore';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

const show = (scores: [string, number?, number?][], isShort = false) => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  vi.mocked(useGame).mockReturnValue({
    players: scores.map(([name, games, wins]) => ({ id: name, name, avatar: '', games, wins }))
  } as unknown as ReturnType<typeof useGame>);
  return render(<LanguageProvider><RoomScore isShort={isShort} /></LanguageProvider>);
};

it('lists people by their wins, without bots', () => {
  show([['Bora', 3, 1], ['Ada', 3, 1], ['Cem', 2, 2], ['Bot']]);
  expect(screen.getAllByRole('listitem').map(li => li.textContent)).toEqual([
    'CemGames played: 2Wins: 2', 'AdaGames played: 3Wins: 1', 'BoraGames played: 3Wins: 1'
  ]);
});

it('names the best three on the TV', () => {
  const { container } = show([['Ada', 4, 0], ['Bora', 4, 3], ['Cem', 4, 1], ['Dila', 4, 2]], true);
  expect(container.textContent).toBe('Score in this room: Bora 3, Dila 2, Cem 1');
});

it('says nothing after a single game', () => {
  expect(show([['Ada', 1, 1], ['Bora', 1, 0]]).container.textContent).toBe('');
});
