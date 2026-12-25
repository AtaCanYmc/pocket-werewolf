import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Home from '@/components/Home';
import RoomPassword from '@/components/lobby/RoomPassword';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
vi.mock('@/services/gameEngine', () => ({ checkAdminPasswordRequired: () => Promise.resolve(false) }));
beforeEach(() => localStorage.setItem('PW_LANGUAGE', 'en'));

const show = (ui: React.ReactElement, game: object) => {
  vi.mocked(useGame).mockReturnValue(game as ReturnType<typeof useGame>);
  render(<LanguageProvider>{ui}</LanguageProvider>);
};

describe('joining a room with a password', () => {
  it('asks for the password once the room needs one, and says when it is wrong', async () => {
    const joinRoom = vi.fn()
      .mockRejectedValueOnce(new Error('This room needs a password.'))
      .mockRejectedValueOnce(new Error('The room password is wrong.'))
      .mockResolvedValue({});
    show(<Home onOpenSettings={() => {}} />, {
      profile: { name: 'Ada', avatar: '🐺' }, updateProfile: vi.fn(), joinRoom,
      credentials: { url: 'http://x', anonKey: 'k', isConfigured: true }, loading: false, error: null
    });
    fireEvent.click(screen.getByRole('button', { name: 'Join room' }));
    fireEvent.change(screen.getByPlaceholderText('e.g. 9X4B'), { target: { value: 'abcd' } });
    const form = document.querySelector('form')!;
    expect(screen.queryByLabelText('Room password')).toBeNull();

    fireEvent.submit(form);
    fireEvent.change(await screen.findByLabelText('Room password'), { target: { value: 'sun' } });
    expect(screen.getByRole('alert').textContent).toBe('This room needs a password.');
    fireEvent.submit(form);
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('The room password is wrong.'));
    expect(joinRoom.mock.calls).toEqual([['ABCD', '', false], ['ABCD', 'sun', false]]);
  });
});

describe('the password in the lobby', () => {
  it('can be set and removed by the host', async () => {
    const setRoomPassword = vi.fn().mockResolvedValue(true);
    show(<RoomPassword />, { room: { has_password: true }, isHost: true, setRoomPassword });
    const input = screen.getByLabelText<HTMLInputElement>('New password');
    fireEvent.change(input, { target: { value: 'moon' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(input.value).toBe(''));
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(setRoomPassword.mock.calls).toEqual([['moon'], ['']]));
  });

  it('is only a notice for guests', () => {
    show(<RoomPassword />, { room: { has_password: true }, isHost: false });
    expect(screen.getByText('This room has a password')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});
