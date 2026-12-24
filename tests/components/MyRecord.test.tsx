import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MyRecord from '@/components/game/MyRecord';
import StatsModal from '@/components/modals/StatsModal';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { Player } from '@/types/game';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

function finish(gameId: string, tutorial = false) {
  const me = { id: 'me', name: 'Me', role: 'Seer', team: 'good', is_alive: true } as Player;
  vi.mocked(useGame).mockReturnValue({
    room: { id: 'r', winner: 'good', settings: { tutorial } }, me, players: [me], nightActions: [],
    logs: [{ id: gameId, event: { key: 'gameStarted' } }]
  } as unknown as ReturnType<typeof useGame>);
  return render(<LanguageProvider><MyRecord /></LanguageProvider>);
}

const saved = () => JSON.parse(localStorage.getItem('PW_STATS') ?? '{}');

describe('my record', () => {
  beforeEach(() => localStorage.setItem('PW_LANGUAGE', 'en'));

  it('counts a game once, also when the end screen opens again', () => {
    const { container, unmount } = finish('one');
    expect(container).toHaveTextContent('You won!');
    expect(container).toHaveTextContent('Games: 1 · Wins: 1');
    expect(screen.getAllByText('New badge')).toHaveLength(2);
    unmount();
    finish('one');
    expect(saved().played).toBe(1);
  });

  it('does not count practice games', () => {
    const { container } = finish('practice', true);
    expect(container).toBeEmptyDOMElement();
    expect(saved().gameIds).not.toContain('practice');
  });

  it('lists the badges and can delete everything', async () => {
    finish('two');
    render(<LanguageProvider><StatsModal onClose={vi.fn()} /></LanguageProvider>);
    expect(screen.getAllByRole('img', { name: 'Earned' })).toHaveLength(2);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await userEvent.click(screen.getByRole('button', { name: 'Delete my record' }));
    expect(saved().played).toBe(0);
    // The end screen of the last game is still open
    expect(saved().gameIds).toContain('two');
    expect(screen.queryByRole('img', { name: 'Earned' })).toBeNull();
  });
});
