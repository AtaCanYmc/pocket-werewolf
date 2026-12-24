import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import BlockedPlayers from '@/components/lobby/BlockedPlayers';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
beforeEach(() => localStorage.setItem('PW_LANGUAGE', 'en'));

const show = (game: object) => {
  vi.mocked(useGame).mockReturnValue(game as ReturnType<typeof useGame>);
  return render(<LanguageProvider><BlockedPlayers /></LanguageProvider>);
};

it('lets the host allow a removed player back in', async () => {
  const unblockPlayer = vi.fn().mockResolvedValue(undefined);
  show({ isHost: true, blockedPlayers: [{ id: 'b1', name: 'Ada' }, { id: 'b2', name: 'Leo' }], unblockPlayer });
  const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Let back in: Leo' });
  fireEvent.click(button);
  expect(unblockPlayer.mock.calls).toEqual([['b2']]);
  await waitFor(() => expect(button.disabled).toBe(false));
});

it('takes no space when nobody was removed', () => {
  expect(show({ isHost: true, blockedPlayers: [] }).container.textContent).toBe('');
});
