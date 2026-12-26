import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CreateForm from '@/components/home/CreateForm';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { checkAdminPasswordRequired } from '@/services/gameEngine';
import { SharedDeck } from '@/utils/savedDecks';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
vi.mock('@/services/gameEngine', () => ({ checkAdminPasswordRequired: vi.fn() }));

const createRoom = vi.fn();
const startPractice = vi.fn();
const updateProfile = vi.fn();
const onOpenSettings = vi.fn();
const onJoin = vi.fn();
const PASSWORD = /^Admin Password/;
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

function show({ needsPassword = false, isConfigured = true, sharedDeck = null as SharedDeck | null } = {}) {
  vi.mocked(checkAdminPasswordRequired).mockResolvedValue(needsPassword);
  vi.mocked(useGame).mockReturnValue({ createRoom, startPractice, updateProfile, credentials: { isConfigured }, loading: false } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><CreateForm profile={{ name: 'Ada', avatar: '🐺' }} sharedDeck={sharedDeck} onOpenSettings={onOpenSettings} onJoin={onJoin} /></LanguageProvider>);
}

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  localStorage.setItem('PW_LANGUAGE', 'en');
});

it('opens a room and keeps the name, or leads to the room of someone else', async () => {
  show();
  press('Create room');
  await waitFor(() => expect(createRoom).toHaveBeenCalledExactlyOnceWith(undefined, undefined, ''));
  expect(updateProfile).toHaveBeenCalledWith('Ada', '🐺');
  press('Join room');
  expect(onJoin).toHaveBeenCalledOnce();
});

it('opens the settings when the game has no server', () => {
  show({ isConfigured: false });
  press('Create room');
  expect(onOpenSettings).toHaveBeenCalledOnce();
  expect(createRoom).not.toHaveBeenCalled();
});

it('asks for the password of the server, and remembers only the right one', async () => {
  show({ needsPassword: true });
  const field = await screen.findByLabelText(PASSWORD);
  press('Create room');
  expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect admin password');
  expect(createRoom).not.toHaveBeenCalled();

  createRoom.mockRejectedValueOnce(new Error('Incorrect admin password!'));
  fireEvent.change(field, { target: { value: 'wrong' } });
  expect(screen.queryByRole('alert')).toBeNull();
  press('Create room');
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(sessionStorage.getItem('PW_ADMIN_PASSWORD')).toBeNull();

  fireEvent.change(field, { target: { value: ' right ' } });
  press('Create room');
  await waitFor(() => expect(sessionStorage.getItem('PW_ADMIN_PASSWORD')).toBe('right'));
  expect(createRoom).toHaveBeenLastCalledWith(undefined, undefined, 'right');
});

it('opens a room with a deck from a link', async () => {
  const sharedDeck = { name: 'Friday', deck: [{ role: 'Werewolf', count: 1 }], rules: { trial: true } } as unknown as SharedDeck;
  show({ sharedDeck });
  fireEvent.submit(screen.getAllByRole('button')[0].closest('form')!);
  await waitFor(() => expect(createRoom).toHaveBeenCalledWith(sharedDeck.deck, sharedDeck.rules, ''));
});
