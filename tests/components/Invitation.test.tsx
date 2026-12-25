import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Home from '@/components/Home';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
vi.mock('@/services/gameEngine', () => ({ checkAdminPasswordRequired: () => Promise.resolve(false) }));

const joinRoom = vi.fn().mockResolvedValue({});
const updateProfile = vi.fn();
const openInvitation = (error: string | null = null) => {
  vi.mocked(useGame).mockReturnValue({
    profile: { name: 'SilentWolf42', avatar: '🐺' }, updateProfile, joinRoom,
    credentials: { url: 'http://x', anonKey: 'k', isConfigured: true }, loading: false, error
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><Home onOpenSettings={() => {}} onOpenGuide={() => {}} /></LanguageProvider>);
};
const nameField = () => screen.getByLabelText<HTMLInputElement>('What is your name?');
const join = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Enter room' });

beforeEach(() => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  window.history.replaceState({}, '', '/?code=wolf');
  joinRoom.mockClear();
});
afterEach(() => {
  localStorage.clear();
  window.history.replaceState({}, '', '/');
});

describe('opening an invitation', () => {
  it('asks a new player only for a name, and then joins', async () => {
    openInvitation();
    expect(screen.getByText('You are invited to room WOLF.')).toBeTruthy();
    expect(screen.getAllByRole('textbox')).toEqual([nameField()]);
    expect(nameField().value).toBe('');
    expect(join().disabled).toBe(true);
    expect(screen.getByRole('link', { name: 'How are your name and game kept?' }).getAttribute('href'))
      .toBe('https://about.pocketwerewolf.com.tr/en/privacy/');

    fireEvent.change(nameField(), { target: { value: 'Ada' } });
    fireEvent.click(join());
    await waitFor(() => expect(joinRoom).toHaveBeenCalledWith('WOLF', '', false));
    expect(updateProfile).toHaveBeenCalledWith('Ada', '🐺');
  });

  it('knows the name of someone who has played before', () => {
    localStorage.setItem('PW_PLAYER_NAME', 'SilentWolf42');
    openInvitation();
    expect(nameField().value).toBe('SilentWolf42');
    expect(join().disabled).toBe(false);
  });

  it('leads to the whole menu, with a name to start with', () => {
    openInvitation();
    fireEvent.click(screen.getByRole('button', { name: /^Not this room/ }));
    expect(screen.getByRole('button', { name: 'Create room' })).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>('Player Name').value).toBe('SilentWolf42');
    fireEvent.click(screen.getByRole('button', { name: 'Join room' }));
    expect(screen.getByPlaceholderText<HTMLInputElement>('e.g. 9X4B').value).toBe('WOLF');
  });

  it('says what went wrong without leading a guest to the settings', () => {
    openInvitation('Room not found.');
    expect(screen.getByRole('alert').textContent).toBe('Room not found.');
    expect(screen.queryByText('Configure')).toBeNull();
  });
});
