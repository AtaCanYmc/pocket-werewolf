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
