import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import LobbyView from '@/components/lobby/LobbyView';
import { DEFAULT_PRESETS } from '@/config/roles';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { RoleDeckItem } from '@/types/game';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

const updateDeck = vi.fn();
const updateSettings = vi.fn();
const addBots = vi.fn(async () => undefined);

function show({ deck = DEFAULT_PRESETS[1].deck, settings = {}, isHost = true, people = 5 } = {}) {
  const players = Array.from({ length: people }, (_, i) => ({ id: `p${i}`, name: `P${i}`, is_alive: true }));
  vi.mocked(useGame).mockReturnValue({
    room: { id: 'r', code: 'ABCD', status: 'lobby', settings, deck },
    players, me: players[0], isHost, updateDeck, updateSettings, addBots, onlineUsers: [], spectators: [], blockedPlayers: [], logs: []
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><LobbyView onOpenShare={vi.fn()} /></LanguageProvider>);
  fireEvent.click(screen.getByRole('button', { name: /^Roles/ }));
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

  it('judges a deck by the mode of the room', () => {
    show({ deck: DEFAULT_PRESETS[2].deck, settings: { mode: 'one_night' } });
    expect(screen.getByText(/This deck favors the wolves/)).toBeInTheDocument();
  });

  it('says that the Serial Killer does not fit into One Night', () => {
    show({ deck: [...DEFAULT_PRESETS[1].deck, { role: 'SerialKiller', count: 1 }], settings: { mode: 'one_night' } });
    expect(screen.getByText(/The Serial Killer, the Jailer and the White Wolf need more than one night/)).toBeInTheDocument();
  });

  it('asks for three more roles with cards in the middle, and does not judge them', () => {
    const settings = { mode: 'one_night', middleCards: true };
    show({ settings, people: 3 }); // The deck has 6 roles
    expect(screen.getByRole('button', { name: 'Start game' })).toBeEnabled();
    expect(screen.queryByText(/This deck/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Surprise me/ }));
    cleanup();
    show({ settings, people: 6 });
    expect(screen.getAllByText(/three more roles than there are players/)).not.toHaveLength(0);
  });

  it('builds a surprise deck for the people in the room', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: /Surprise me/ }));
    const deck: RoleDeckItem[] = updateDeck.mock.calls[0][0];
    expect(deck.reduce((sum, item) => sum + item.count, 0)).toBe(5);
  });

  it('says when the deck follows the table, and lets the host turn it on and off', () => {
    show({ settings: { autoDeck: true }, people: 6 });
    const follow = screen.getByRole('button', { name: /^Follow the table/ });
    expect(follow).toHaveAttribute('aria-pressed', 'true');
    // The deck is that of a ready-made one, but nobody chose it
    expect(screen.getByRole('button', { name: /\(6 Players\)/ })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(follow);
    expect(updateSettings).toHaveBeenLastCalledWith({ autoDeck: false });
    cleanup();
    show();
    fireEvent.click(screen.getByRole('button', { name: /^Follow the table/ }));
    expect(updateSettings).toHaveBeenLastCalledWith({ autoDeck: true });
  });

  it('fills a small table that the deck follows up to six, and does not start with three', () => {
    show({ settings: { autoDeck: true }, people: 3, deck: DEFAULT_PRESETS[0].deck });
    fireEvent.click(screen.getByRole('button', { name: 'Fill 3 seats with bots' }));
    expect(addBots).toHaveBeenLastCalledWith(3);
    expect(screen.getByText(/Three are too few/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start game' })).toBeDisabled();
  });

  it.each([
    [DEFAULT_PRESETS[1].deck, ['false', 'true', 'false', 'false']],
    [[{ role: 'Werewolf' as const, count: 1 }, { role: 'Villager' as const, count: 5 }], ['false', 'false', 'false', 'false']]
  ])('marks only a preset that matches the deck', (deck, pressed) => {
    show({ deck });
    const presets = screen.getAllByRole('button', { name: /\(\d+ Players?\)/ });
    expect(presets.map(button => button.getAttribute('aria-pressed'))).toEqual(pressed);
  });

  it('keeps a deck in this browser, applies it later and deletes it', () => {
    show({ deck: [{ role: 'Werewolf', count: 1 }, { role: 'Seer', count: 3 }] });
    fireEvent.change(screen.getByRole('textbox', { name: 'Deck name' }), { target: { value: ' Three seers ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save this deck' }));
    expect(screen.getByRole('button', { name: 'Three seers (4)' })).toHaveAttribute('aria-pressed', 'true');
    cleanup();

    show();
    const saved = screen.getByRole('button', { name: 'Three seers (4)' });
    expect(saved).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(saved);
    expect(updateDeck).toHaveBeenCalledWith([{ role: 'Werewolf', count: 1 }, { role: 'Seer', count: 3 }]);

    fireEvent.click(screen.getByRole('button', { name: 'Delete deck: Three seers' }));
    expect(screen.queryByRole('button', { name: 'Three seers (4)' })).toBeNull();
    expect(JSON.parse(localStorage.getItem('PW_DECKS')!).decks).toEqual([]);
  });

  it('replaces a saved deck that has the same name', () => {
    const save = (deck: RoleDeckItem[]) => {
      show({ deck });
      fireEvent.change(screen.getByRole('textbox', { name: 'Deck name' }), { target: { value: 'Friday' } });
      fireEvent.click(screen.getByRole('button', { name: /^(Save this deck|Replace)$/ }));
      cleanup();
    };
    save([{ role: 'Werewolf', count: 1 }]);
    save([{ role: 'Werewolf', count: 2 }]);
    expect(JSON.parse(localStorage.getItem('PW_DECKS')!).decks).toEqual([{ name: 'Friday', deck: [{ role: 'Werewolf', count: 2 }] }]);
  });

  it('shows saved decks only to the host', () => {
    show({ isHost: false });
    expect(screen.queryByText(/My decks/)).toBeNull();
  });
});
