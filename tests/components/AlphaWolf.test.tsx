import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import NightPhase from '@/components/game/NightPhase';
import TurnedNote from '@/components/game/TurnedNote';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
const submitNightAction = vi.fn(async () => undefined);
beforeEach(() => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  submitNightAction.mockClear();
});

const me = { id: 'me', name: 'Me', role: 'AlphaWolf', team: 'evil', is_alive: true };
const showNight = (nightActions: object[] = [], ada: object = {}) => {
  vi.mocked(useGame).mockReturnValue({
    room: { round: 2, status: 'night', settings: {} }, me, canHunt: true, packTargetId: 'ada', nightActions, logs: [], submitNightAction,
    players: [me, { id: 'ada', name: 'Ada', role: null, is_alive: true, ...ada }, { id: 'bob', name: 'Bob', role: 'Werewolf', is_alive: true }]
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><NightPhase /></LanguageProvider>);
};
const turn = () => screen.queryByRole('button', { name: /^Turn Ada/ });

describe('the Alpha Wolf at night', () => {
  it('can turn the victim of the pack', async () => {
    showNight();
    await userEvent.click(turn()!);
    expect(submitNightAction).toHaveBeenLastCalledWith('alpha_turn', 'ada');
  });

  it('takes the choice back with a second tap', async () => {
    showNight([{ actor_id: 'me', round: 2, action_type: 'alpha_turn', target_id: 'ada' }]);
    expect(turn()!.getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(turn()!);
    expect(submitNightAction).toHaveBeenLastCalledWith('alpha_turn', null);
  });

  it.each([
    ['after it turned someone', [{ actor_id: 'me', round: 1, action_type: 'alpha_turn', target_id: 'bob', result: { turned: true } }], {}],
    ['for a known Mayor', [], { role: 'Mayor', is_revealed: true }],
    ['for another wolf', [], { role: 'Werewolf' }]
  ])('has no such choice %s', (_, actions, ada) => {
    showNight(actions, ada);
    expect(turn()).toBeNull();
  });
});

it('tells only the living who were turned', () => {
  const show = (player: object, status = 'day') => {
    vi.mocked(useGame).mockReturnValue({ room: { status }, me: { ...me, ...player } } as unknown as ReturnType<typeof useGame>);
    const { container } = render(<LanguageProvider><TurnedNote /></LanguageProvider>);
    return container.textContent;
  };
  expect(show({ turned_from: 'Seer' })).toMatch(/An Alpha Wolf turned you/);
  expect(show({})).toBe('');
  expect(show({ turned_from: 'Seer', is_alive: false })).toBe('');
  expect(show({ turned_from: 'Seer' }, 'ended')).toBe('');
});
