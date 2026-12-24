import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import NightPhase from '@/components/game/NightPhase';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { ROLES } from '@/config/roles';
import { Player, RoleId } from '@/types/game';
import { sound } from '@/utils/audio';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

const vibrate = vi.fn<(pattern: VibratePattern) => boolean>(() => true);

function renderNight(role: RoleId) {
  const me = { id: 'me', name: 'Me', role, team: ROLES[role].team, is_alive: true } as Player;
  vi.mocked(useGame).mockReturnValue({
    room: { id: 'room-1', round: 1, status: 'night', settings: {} },
    players: [me, { id: 'p1', name: 'Ada', is_alive: true }, { id: 'p2', name: 'Bora', is_alive: true }],
    me,
    isHost: false,
    nightActions: [],
    logs: [],
    canHunt: role === 'Werewolf' || role === 'ShadowWolf',
    packTargetId: null,
    nightProgress: null,
    submitNightAction: vi.fn(),
    linkLovers: vi.fn(),
    loading: false
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><NightPhase /></LanguageProvider>);
}

describe('the night page', () => {
  // Nor see it from across the table: the same title and the same heads in lines of the same number
  it('looks alike for whoever sleeps and whoever hunts, sees or guards', () => {
    localStorage.setItem('PW_LANGUAGE', 'en');
    const shapes = (['Villager', 'Mayor', 'Werewolf', 'Seer', 'Sorceress', 'Bodyguard'] as RoleId[]).map(role => {
      renderNight(role);
      const lines = screen.getAllByRole('button').filter(b => b.className === 'woodcut-line');
      const shape = [screen.getByRole('heading').textContent, ...lines.map(line => line.querySelectorAll('svg').length)];
      cleanup();
      return JSON.stringify(shape);
    });
    expect(new Set(shapes)).toEqual(new Set([JSON.stringify(['The village sleeps', 1, 1, 0])]));
  });
});

describe('a tap at night', () => {
  beforeEach(() => {
    localStorage.setItem('PW_LANGUAGE', 'en');
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
    vibrate.mockClear();
  });
  afterEach(() => { Reflect.deleteProperty(navigator, 'vibrate'); });

  // Someone at the same table must not hear or feel who has a role
  it.each(Object.keys(ROLES) as RoleId[])('sounds and feels the same for everyone: %s', async role => {
    const click = vi.spyOn(sound, 'playClick').mockClear();
    const user = userEvent.setup();
    renderNight(role);
    const target = screen.queryAllByRole('button', { name: /Ada/ })[0]
      ?? screen.getAllByRole('button', { name: /^-?\d+$/ })[0]; // An answer to the puzzle
    await user.click(target);
    expect(vibrate.mock.calls).toEqual([[25]]);
    expect(click).toHaveBeenCalledOnce();

    const pass = screen.queryByRole('button', { name: /Pass/ });
    if (pass) {
      await user.click(pass);
      expect(vibrate.mock.calls).toEqual([[25], [25]]);
      expect(click).toHaveBeenCalledTimes(2);
    }
    cleanup();
  });
});
