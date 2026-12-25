import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Spectators from '@/components/game/Spectators';
import SpectatorView from '@/components/game/SpectatorView';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
beforeEach(() => localStorage.setItem('PW_LANGUAGE', 'en'));

const show = (ui: React.ReactElement, game: object) => {
  vi.mocked(useGame).mockReturnValue({ isSpectator: true, isHost: false, nightActions: [], ...game } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider>{ui}</LanguageProvider>);
};
const game = (status: string) => ({
  room: { code: 'ABCD', status, round: 2, deck: [] }, votesCast: 1,
  players: [
    { id: '1', name: 'Ada', is_alive: true, role: null },
    { id: '2', name: 'Leo', is_alive: false, is_revealed: true, role: 'Seer' }
  ],
  votes: [{ round: 1, target_id: '1' }, { round: 2, target_id: '1' }],
  logs: [{ id: 'l', type: 'chat', message: 'It was not me', sender_name: 'Ada', round: 2 }], middleCards: []
});

describe('watching a game', () => {
  it('shows the vote, the dead and the chat, with nothing to press', () => {
    show(<SpectatorView />, game('voting'));
    expect(screen.getByRole('status').textContent).toBe('Day 2: the village votes');
    expect(screen.getByText('Seer')).toBeTruthy();
    expect(screen.getByText(/It was not me/)).toBeTruthy();
    expect(screen.getAllByRole('listitem')[0].textContent).toMatch(/Ada.*1/);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it.each(['role_reveal', 'night', 'hunter_shot', 'dawn', 'day', 'ended'])('has a title and no host controls in %s', (status) => {
    show(<SpectatorView />, game(status));
    expect(screen.getByRole('status').textContent).not.toMatch(/spectator\.|\{/);
    // Everyone may replay a finished game
    expect(screen.queryAllByRole('button').map(b => b.textContent)).toEqual(status === 'ended' ? ['Replay the game'] : []);
  });

  it('offers a seat in the lobby', () => {
    const joinRoom = vi.fn().mockResolvedValue({});
    show(<SpectatorView />, { ...game('lobby'), joinRoom });
    fireEvent.click(screen.getByRole('button', { name: 'Join the game' }));
    expect(joinRoom).toHaveBeenCalledWith('ABCD');
  });
});

describe('the list of spectators', () => {
  const spectators = [{ id: 's1', name: 'Mia' }];

  it('lets only the host remove someone', () => {
    show(<Spectators />, { room: {}, spectators });
    expect(screen.getByText('Mia')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('asks before removing', () => {
    const kickPlayer = vi.fn();
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    show(<Spectators />, { room: {}, spectators, isHost: true, kickPlayer });
    const button = screen.getByRole('button', { name: 'Remove and block: Mia' });
    fireEvent.click(button);
    expect(kickPlayer).not.toHaveBeenCalled();
    fireEvent.click(button);
    expect(kickPlayer).toHaveBeenCalledWith('s1');
  });
});
