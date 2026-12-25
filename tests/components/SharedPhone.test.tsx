import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PassPhone, { Handover } from '@/components/game/PassPhone';
import AddGuest from '@/components/lobby/AddGuest';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { phoneSeats } from '@/utils/phoneSeats';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

const addGuest = vi.fn();
const onClose = vi.fn();
const players = [['a', 'Ada'], ['b', 'Bora'], ['c', 'Can']].map(([id, name]) => ({ id, session_id: id, name, avatar: '', is_alive: true }));

function show(page: React.ReactNode, room: object) {
  vi.mocked(useGame).mockReturnValue({
    room: { id: 'r', ...room }, players, me: players[0], sessionId: 'a', profile: { name: 'Ada' }, addGuest
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider>{page}</LanguageProvider>);
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.setItem('PW_LANGUAGE', 'en');
  phoneSeats.clear();
});

describe('a shared phone', () => {
  it('offers itself only to those who play on it', async () => {
    phoneSeats.add({ id: 'r', code: 'WOLF', sessionId: 'a' }, { slot: 1, name: 'Bora', sessionId: 'b', addedAt: 0 });
    show(<PassPhone />, { status: 'night' });
    await userEvent.click(screen.getByRole('button', { name: 'Pass the phone' }));
    expect(screen.queryByRole('button', { name: 'Can' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Bora' }));
    expect(phoneSeats.get().active).toBe(1);
  });

  it('names the next person on the page in between', () => {
    phoneSeats.add({ id: 'r', code: 'WOLF', sessionId: 'a' }, { slot: 1, name: 'Bora', sessionId: 'b', addedAt: 0 });
    phoneSeats.passTo(1);
    show(<Handover onTaken={vi.fn()} />, { status: 'night' });
    expect(screen.getByRole('button', { name: 'I am Bora' })).toBeInTheDocument();
  });

  it('asks a guest for the room password, and says when it is wrong', async () => {
    addGuest.mockRejectedValueOnce(new Error('The room password is wrong.')).mockResolvedValueOnce(undefined);
    show(<AddGuest onClose={onClose} />, { status: 'lobby', has_password: true });
    await userEvent.type(screen.getByLabelText('Their name'), 'Bora');
    const add = screen.getByRole('button', { name: 'Add to the room' });
    expect(add).toBeDisabled();
    await userEvent.type(document.querySelector('#guest-password')!, 'moon');
    await userEvent.click(add);
    expect(screen.getByRole('alert')).toHaveTextContent('The room password is wrong.');
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(add);
    expect(addGuest).toHaveBeenLastCalledWith('Bora', 'moon');
    expect(onClose).toHaveBeenCalled();
  });
});
