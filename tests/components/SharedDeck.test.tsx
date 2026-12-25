import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Home from '@/components/Home';
import DeckSheet from '@/components/lobby/DeckSheet';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { RoleDeckItem } from '@/types/game';
import { savedDecks } from '@/utils/savedDecks';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
vi.mock('@/services/gameEngine', () => ({ checkAdminPasswordRequired: async () => false }));

const deck: RoleDeckItem[] = [{ role: 'Werewolf', count: 2 }, { role: 'Jester', count: 1 }];
const createRoom = vi.fn(async () => ({}));

function show(page: React.ReactNode, isHost = true) {
  vi.mocked(useGame).mockReturnValue({
    profile: { name: 'Ada', avatar: '' }, updateProfile: vi.fn(), createRoom, credentials: { isConfigured: true }, loading: false, error: null,
    room: { id: 'r', deck, settings: {} }, players: [], isHost
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider>{page}</LanguageProvider>);
}

beforeEach(() => {
  cleanup();
  localStorage.setItem('PW_LANGUAGE', 'en');
  savedDecks.set({ decks: [] });
  createRoom.mockClear();
  window.history.replaceState({}, '', '/?deck=Werewolf.2-Jester.1&name=Friday');
});

describe('a deck from a link', () => {
  it('is shown and used for the new room, once', async () => {
    show(<Home onOpenSettings={vi.fn()} />);
    expect(screen.getByRole('region', { name: 'A shared deck' })).toHaveTextContent('Friday (3)2 × Werewolf, Jester');
    await userEvent.click(screen.getByRole('button', { name: 'Create a room with this deck' }));
    expect(createRoom).toHaveBeenCalledWith(deck, undefined, '');
    await waitFor(() => expect(window.location.search).toBe(''));
  });

  it('stays in the address when the room could not be opened', async () => {
    createRoom.mockRejectedValueOnce(new Error('offline'));
    show(<Home onOpenSettings={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Create a room with this deck' }));
    expect(window.location.search).toContain('deck=');
  });

  it('can be turned down', async () => {
    show(<Home onOpenSettings={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Use the usual deck' }));
    expect(screen.queryByRole('region', { name: 'A shared deck' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Create room' }));
    expect(createRoom).toHaveBeenCalledWith(undefined, undefined, '');
  });
});

describe('the deck of a room', () => {
  it.each([true, false])('can be shared with its name (host: %s)', async isHost => {
    savedDecks.set({ decks: [{ name: 'Friday', deck: [...deck].reverse() }] });
    const user = userEvent.setup(); // Brings its own clipboard
    show(<DeckSheet onClose={vi.fn()} />, isHost);
    await user.click(screen.getByRole('button', { name: 'Share this deck' }));
    expect(await screen.findByRole('button', { name: 'Copied!' })).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toMatch(/\?deck=Werewolf\.2-Jester\.1&name=Friday$/);
  });
});
