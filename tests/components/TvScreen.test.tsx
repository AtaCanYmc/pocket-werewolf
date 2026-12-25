import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TvScreen from '@/components/game/TvScreen';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
beforeEach(() => localStorage.setItem('PW_LANGUAGE', 'en'));

const show = (status: string, room: object = {}) => {
  vi.mocked(useGame).mockReturnValue({
    isSpectator: true, isHost: false, soundEnabled: true, votesCast: 1,
    room: { id: 'r', code: 'ABCD', status, round: 2, deck: [], ...room },
    players: [
      { id: '1', name: 'Ada', is_alive: true, role: null, is_host: true, is_ready: true },
      { id: '2', name: 'Leo', is_alive: false, is_revealed: true, role: 'Seer', death_round: 2, death_reason: 'night_kill' }
    ],
    votes: [{ round: 1, target_id: '1' }, { round: 2, target_id: '1' }],
    logs: [
      { id: 'a', type: 'lynch', round: 2, message: '', event: { key: 'voteTied' } },
      { id: 'b', type: 'chat', round: 2, message: 'It was not me', sender_name: 'Ada' }
    ]
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><TvScreen /></LanguageProvider>);
};
const text = () => screen.getByRole('status').textContent;

describe('the TV screen', () => {
  it('invites people in the lobby', () => {
    show('lobby', { has_password: true });
    expect(screen.getByRole('heading').textContent).toContain('ABCD');
    expect(screen.getByTitle(/Scan with your phone/)).toBeTruthy();
    expect(text()).toContain('localhost');
    expect(text()).toMatch(/password/i);
    expect(screen.queryByRole('button', { name: /join/i })).toBeNull();
  });

  it('shows the votes of this round and the last event, but not the chat', () => {
    show('voting');
    expect(text()).toContain('Day 2: the village votes');
    expect(screen.getAllByRole('listitem')[0].textContent).toMatch(/Ada.*1/);
    expect(text()).toMatch(/tie/i);
    expect(screen.queryByText(/It was not me/)).toBeNull();
  });

  it('names the dead at dawn', () => {
    show('dawn');
    expect(text()).toMatch(/Dead at dawn.*Leo.*Slain by Werewolves/);
  });

  it.each(['role_reveal', 'night', 'hunter_shot', 'day', 'ended'])('has a title and nothing to press in %s', (status) => {
    show(status, { winner: 'good' });
    expect(text()).not.toMatch(/\w+\.\w+\.|\{/);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
