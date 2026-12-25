import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ROLES } from '@/config/roles';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { Player, RoleId, Room } from '@/types/game';
import { sound } from '@/utils/audio';
import SecretPage from '@/woodcut/SecretPage';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

function show(role: RoleId, team = ROLES[role].team, status: Room['status'] = 'role_reveal') {
  const me = { id: 'me', name: 'Me', role, team, is_alive: true } as Player;
  const wolf = { id: 'w', name: 'Wanda', role: 'Werewolf', is_alive: true } as Player;
  vi.mocked(useGame).mockReturnValue({ room: { status }, me, players: [me, wolf] } as unknown as ReturnType<typeof useGame>);
  return render(<LanguageProvider><SecretPage /></LanguageProvider>);
}

describe('the page with the own role', () => {
  beforeEach(() => localStorage.setItem('PW_LANGUAGE', 'en'));

  it('is the same for every role while it is closed', () => {
    const closed = (Object.keys(ROLES) as RoleId[]).map(role => {
      const { container, unmount } = show(role);
      const { innerHTML } = container;
      unmount();
      return innerHTML;
    });
    expect(new Set(closed).size).toBe(1);
  });

  it.each(['Seer', 'Witch'] as const)('shows the role only while it is turned: %s', role => {
    const { container } = show(role);
    fireEvent.click(screen.getByRole('button'));
    expect(container).toHaveTextContent(role);
    fireEvent.click(screen.getByRole('button'));
    expect(container.innerHTML).not.toMatch(new RegExp(role, 'i'));
  });

  it('closes when the app loses attention', () => {
    const { container } = show('Seer');
    fireEvent.click(screen.getByRole('button'));
    act(() => { window.dispatchEvent(new Event('blur')); });
    expect(container).not.toHaveTextContent('Seer');
    fireEvent.click(screen.getByRole('button'));
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(container).not.toHaveTextContent('Seer');
  });

  // Someone at the same table must not hear who looks at their role instead of acting
  it('sounds like any other tap at night, and like paper before it', () => {
    const click = vi.spyOn(sound, 'playClick');
    const page = vi.spyOn(sound, 'playPageTurn');
    const { unmount } = show('Seer', undefined, 'night');
    fireEvent.click(screen.getByRole('button'));
    expect([click.mock.calls.length, page.mock.calls.length]).toEqual([1, 0]);
    unmount();
    show('Seer');
    fireEvent.click(screen.getByRole('button'));
    expect([click.mock.calls.length, page.mock.calls.length]).toEqual([1, 1]);
  });

  it('names the wolves to the Minion who knows them, only while it is turned', () => {
    const { container } = show('KnowingMinion');
    expect(container).not.toHaveTextContent('Wanda');
    fireEvent.click(screen.getByRole('button'));
    expect(container).toHaveTextContent('Wanda');
  });
});
