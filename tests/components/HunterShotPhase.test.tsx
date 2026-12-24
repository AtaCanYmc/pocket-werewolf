import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import HunterShotPhase from '@/components/game/HunterShotPhase';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

const submitHunterShot = vi.fn(async () => {});
function show(hunterId: string, isHost = false) {
  const players = [{ id: 'me', name: 'Me', is_alive: false }, { id: 'a', name: 'Ada', is_alive: true }, { id: 'b', name: 'Bora', is_alive: false }];
  vi.mocked(useGame).mockReturnValue({
    room: { settings: { pendingHunter: { hunterId } } }, players, me: players[0], isHost, submitHunterShot, loading: false
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><HunterShotPhase /></LanguageProvider>);
}

describe('the last shot', () => {
  beforeEach(() => {
    localStorage.setItem('PW_LANGUAGE', 'en');
    submitHunterShot.mockClear();
  });

  it('offers the living and nobody to the Hunter, and sends one shot', () => {
    show('me');
    expect(screen.getAllByRole('button').map(b => b.textContent)).toEqual(['Ada', 'Nobody']);
    fireEvent.click(screen.getByRole('button', { name: 'Ada' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nobody' }));
    expect(submitHunterShot.mock.calls).toEqual([['a']]);
  });

  it('names nobody as the Hunter to the others, and only the host can skip', () => {
    show('b');
    expect(screen.queryByRole('button')).toBeNull();
    expect(document.body).not.toHaveTextContent('Bora');
    show('b', true);
    fireEvent.click(screen.getByRole('button', { name: 'Skip the shot' }));
    expect(submitHunterShot.mock.calls).toEqual([[null]]);
  });
});
