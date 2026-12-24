import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import LobbyView from '@/components/lobby/LobbyView';
import { DEFAULT_PRESETS } from '@/config/roles';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { RoleDeckItem } from '@/types/game';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

const updateDeck = vi.fn();

function show({ deck = DEFAULT_PRESETS[1].deck, settings = {}, isHost = true, people = 5 } = {}) {
  const players = Array.from({ length: people }, (_, i) => ({ id: `p${i}`, name: `P${i}`, is_alive: true }));
  vi.mocked(useGame).mockReturnValue({
    room: { id: 'r', code: 'ABCD', status: 'lobby', settings, deck },
    players, me: players[0], isHost, updateDeck, onlineUsers: [], spectators: [], blockedPlayers: [], logs: []
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><LobbyView onOpenShare={vi.fn()} /></LanguageProvider>);
}

describe('the deck in the lobby', () => {
  beforeEach(() => {
    localStorage.setItem('PW_LANGUAGE', 'en');
    updateDeck.mockClear();
  });

  it('tells everyone whether the deck is balanced', () => {
    show({ isHost: false });
    expect(screen.getByText(/This deck is balanced/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Surprise me/ })).toBeNull();
  });

  it('offers nothing for One Night games, which were not measured', () => {
    show({ settings: { mode: 'one_night' } });
    expect(screen.queryByText(/This deck/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Surprise me/ })).toBeNull();
  });

  it('builds a surprise deck for the people in the room', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: /Surprise me/ }));
    const deck: RoleDeckItem[] = updateDeck.mock.calls[0][0];
    expect(deck.reduce((sum, item) => sum + item.count, 0)).toBe(5);
  });

  it.each([
    [DEFAULT_PRESETS[1].deck, ['false', 'true', 'false', 'false']],
    [[{ role: 'Werewolf' as const, count: 1 }, { role: 'Villager' as const, count: 5 }], ['false', 'false', 'false', 'false']]
  ])('marks only a preset that matches the deck', (deck, pressed) => {
    show({ deck });
    const presets = screen.getAllByRole('button', { name: /\(\d+ Players?\)/ });
    expect(presets.map(button => button.getAttribute('aria-pressed'))).toEqual(pressed);
  });
});
