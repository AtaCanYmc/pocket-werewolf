import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MyRecord from '@/components/game/MyRecord';
import StatsModal from '@/components/modals/StatsModal';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { Player } from '@/types/game';
import { phoneSeats } from '@/utils/phoneSeats';
import { saveActiveRoom } from '@/utils/session';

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

  it('counts for the owner while a guest holds the phone, and shows the guest nothing', () => {
    saveActiveRoom({ id: 'r', code: 'WOLF', sessionId: 'owner' });
    phoneSeats.add('r', { slot: 1, name: 'Guest', sessionId: 'guest', addedAt: 0 });
    phoneSeats.passTo(1);
    const owner = { id: 'a', session_id: 'owner', role: 'Werewolf', team: 'evil', is_alive: false } as Player;
    const guest = { id: 'b', session_id: 'guest', role: 'Seer', team: 'good', is_alive: true } as Player;
    const before = saved().played ?? 0;
    vi.mocked(useGame).mockReturnValue({
      room: { id: 'r', winner: 'good', settings: {} }, me: guest, sessionId: 'guest', players: [owner, guest], nightActions: [],
      logs: [{ id: 'shared', event: { key: 'gameStarted' } }]
    } as unknown as ReturnType<typeof useGame>);
    const { container } = render(<LanguageProvider><MyRecord /></LanguageProvider>);
    expect(container).toBeEmptyDOMElement();
    expect(saved().played).toBe(before + 1);
    expect(saved().roles.Werewolf).toEqual({ played: 1, won: 0 });
    phoneSeats.clear();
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
