import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import QuickPhrases from '@/components/game/QuickPhrases';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

const show = (isAlive: boolean, sayPhrase = vi.fn()) => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  const me = { id: 'a', name: 'Ada', avatar: '', is_alive: isAlive };
  vi.mocked(useGame).mockReturnValue({
    me, sayPhrase,
    players: [me, { id: 'b', name: 'Bora', avatar: '', is_alive: true }, { id: 'c', name: 'Cem', avatar: '', is_alive: false }]
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><QuickPhrases /></LanguageProvider>);
};

it('says a phrase about another living player, and stays open if it was refused', async () => {
  const sayPhrase = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  show(true, sayPhrase);
  fireEvent.click(screen.getByRole('button', { name: 'I suspect ….' }));
  expect(screen.queryByRole('button', { name: /Ada|Cem/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Bora' }));
  await waitFor(() => expect(sayPhrase).toHaveBeenCalledWith('suspects', 'b'));
  await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Bora' }).disabled).toBe(false));
  fireEvent.click(screen.getByRole('button', { name: 'Bora' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Bora' })).toBeNull());
});

it('is not for the dead, whose chat the living do not see', () => {
  show(false);
  expect(screen.queryByText('Quick phrases')).toBeNull();
});
