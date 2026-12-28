import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import LobbyView from '@/components/lobby/LobbyView';
import RulesSheet from '@/components/lobby/RulesSheet';
import { LanguageProvider } from '@/context/LanguageContext';
import type { Player, Room } from '@/types/game';

const updateSettings = vi.fn();
let mockIsHost = true;

const baseRoom: Room = {
  id: 'r1',
  code: 'WOLF',
  host_session_id: 's1',
  status: 'lobby',
  round: 1,
  deck: [{ role: 'Werewolf', count: 1 }, { role: 'Villager', count: 2 }],
  settings: {},
  winner: null
};

const basePlayers: Player[] = [
  { id: 'p1', room_id: 'r1', session_id: 's1', name: 'Ada', avatar: '🐺', is_host: true, is_ready: true, is_alive: true, is_revealed: false, role: null, team: null, death_reason: null, death_round: null },
  { id: 'p2', room_id: 'r1', session_id: 's2', name: 'Claude', avatar: '🔮', is_host: false, is_ready: true, is_alive: true, is_revealed: false, role: null, team: null, death_reason: null, death_round: null, is_ai: true }
];

vi.mock('@/context/GameContext', () => ({
  useGame: () => ({
    room: baseRoom,
    players: basePlayers,
    me: basePlayers[0],
    isHost: mockIsHost,
    loading: false,
    updateSettings,
    toggleReady: vi.fn(),
    addBots: vi.fn(),
    kickPlayer: vi.fn(),
    removeGuest: vi.fn(),
    startGame: vi.fn(),
    blockedPlayers: []
  })
}));

describe('AI marked seat UI', () => {
  it('renders allowAi switch off by default, toggles for host, and disables for non-host', () => {
    localStorage.setItem('pw_language', 'en');
    mockIsHost = true;
    updateSettings.mockClear();

    const { rerender } = render(
      <LanguageProvider>
        <RulesSheet onClose={vi.fn()} />
      </LanguageProvider>
    );
    const toggle = screen.getByRole('switch', { name: /Allow AI players/i });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(toggle).not.toBeDisabled();

    fireEvent.click(toggle);
    expect(updateSettings).toHaveBeenCalledWith({ allowAi: true });

    mockIsHost = false;
    rerender(
      <LanguageProvider>
        <RulesSheet onClose={vi.fn()} />
      </LanguageProvider>
    );
    expect(screen.getByRole('switch', { name: /Allow AI players/i })).toBeDisabled();
  });

  it('shows the AI badge on marked AI seats in the lobby', () => {
    localStorage.setItem('pw_language', 'en');
    mockIsHost = true;
    render(
      <LanguageProvider>
        <LobbyView onOpenShare={vi.fn()} />
      </LanguageProvider>
    );
    expect(screen.getByText('Claude')).toBeInTheDocument();
    expect(screen.getByText('AI')).toBeInTheDocument();
  });
});
