import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import NightPhase from '@/components/game/NightPhase';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
const submitNightAction = vi.fn(async () => undefined);
beforeEach(() => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  submitNightAction.mockClear();
});

const me = { id: 'me', name: 'Me', role: 'WhiteWolf', team: 'evil', is_alive: true };
const showNight = (round: number, { nightActions = [] as object[], bob = {} } = {}) => {
  vi.mocked(useGame).mockReturnValue({
    room: { round, status: 'night', settings: {} }, me, canHunt: true, nightActions, logs: [], submitNightAction,
    players: [me, { id: 'ada', name: 'Ada', role: null, is_alive: true }, { id: 'bob', name: 'Bob', role: 'Werewolf', is_alive: true, ...bob }]
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><NightPhase /></LanguageProvider>);
};

describe('the White Wolf at night', () => {
  it('can attack only other wolves besides the prey', async () => {
    showNight(2);
    await userEvent.click(screen.getByRole('button', { name: 'Attack another wolf too' }));
    const lines = screen.getByRole('group', { name: 'The White Wolf' });
    expect([...lines.querySelectorAll('button')].map(b => b.textContent)).toEqual(['Bob', 'Nobody']);
    await userEvent.click(lines.querySelector('button')!);
    expect(submitNightAction).toHaveBeenLastCalledWith('white_kill', 'bob');
  });

  it('shows whom it attacks', () => {
    showNight(2, { nightActions: [{ actor_id: 'me', round: 2, action_type: 'white_kill', target_id: 'bob' }] });
    expect(screen.getByRole('button', { name: 'Also attacked tonight: Bob' })).toBeInTheDocument();
  });

  it('has to wait in every other night', () => {
    showNight(1);
    expect(screen.getByText(/In every second night/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /another wolf/ })).toBeNull();
  });

  it('has nothing more to choose as the last wolf', () => {
    showNight(2, { bob: { is_alive: false } });
    expect(screen.queryByRole('button', { name: /another wolf/ })).toBeNull();
  });
});
