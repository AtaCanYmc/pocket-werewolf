import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import TownChat from '@/components/game/TownChat';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

it('opens at the newest message, with the words of a bot in the language of the player', () => {
  localStorage.setItem('PW_LANGUAGE', 'tr');
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(500);
  vi.mocked(useGame).mockReturnValue({
    room: { id: 'r' }, me: { id: 'me', is_alive: true }, sendChatMessage: vi.fn(),
    logs: [
      { id: '1', type: 'chat', sender_id: 'a', sender_name: 'Ada', message: 'Hello' },
      { id: '2', type: 'chat', sender_id: 'b', sender_name: 'Bora', message: 'My gut says it is Ada.', event: { key: 'botHunch', player: 'Ada' } }
    ]
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><TownChat /></LanguageProvider>);
  expect(screen.getByText('Hello')).toBeInTheDocument();
  expect(screen.getByText('İçimden bir ses Ada diyor.')).toBeInTheDocument();
  expect(screen.getByRole('log').scrollTop).toBe(500);
});

it('shows the Medium what the dead write, and says so', () => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  vi.mocked(useGame).mockReturnValue({
    room: { id: 'r' }, me: { id: 'me', is_alive: true, role: 'Medium' }, sendChatMessage: vi.fn(),
    logs: [{ id: '1', type: 'chat', sender_id: 'a', sender_name: 'Ada', message: 'It was Bora', target_role: 'Ghost' }]
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><TownChat /></LanguageProvider>);
  expect(screen.getByText('It was Bora')).toBeInTheDocument();
  expect(screen.getByText('Ada (Ghost)')).toBeInTheDocument();
  expect(screen.getByText(/You hear the dead/)).toBeInTheDocument();
});

describe('writing', () => {
  const sendChatMessage = vi.fn();
  const show = (me: object, channel?: 'werewolf') => {
    localStorage.setItem('PW_LANGUAGE', 'en');
    vi.mocked(useGame).mockReturnValue({
      room: { id: 'r' }, me: { id: 'me', avatar: '🐺', ...me }, sendChatMessage,
      logs: [
        { id: '1', type: 'chat', sender_id: 'me', sender_name: 'Me', message: 'In the open' },
        { id: '2', type: 'chat', sender_id: 'b', sender_name: 'Bora', message: 'Tonight Ada', target_role: 'Werewolf' },
        { id: '3', type: 'system', message: 'The sun rises' }
      ]
    } as unknown as ReturnType<typeof useGame>);
    render(<LanguageProvider><TownChat channel={channel} /></LanguageProvider>);
  };
  const box = () => screen.getByRole<HTMLInputElement>('textbox');
  beforeEach(() => { sendChatMessage.mockReset(); });

  it('empties the field only after the message was sent', async () => {
    sendChatMessage.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    show({ is_alive: true });
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    fireEvent.change(box(), { target: { value: ' It is Bora ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled());
    expect(box().value).toBe(' It is Bora ');
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(box().value).toBe(''));
    expect(sendChatMessage.mock.calls).toEqual([['It is Bora', undefined], ['It is Bora', undefined]]);
  });

  it('keeps the words of the pack in the pack', () => {
    show({ is_alive: true });
    expect(screen.queryByText('Tonight Ada')).toBeNull();
    expect(screen.getByText('The sun rises')).toBeInTheDocument();
    cleanup();
    show({ is_alive: true }, 'werewolf');
    expect(screen.getByText('Tonight Ada')).toBeInTheDocument();
    expect(screen.queryByText('In the open')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '🤫' }));
    expect(sendChatMessage).toHaveBeenCalledWith('🤫', 'Werewolf');
  });

  it('tells the dead that they write as ghosts', () => {
    show({ is_alive: false });
    expect(box().placeholder).toBe('Speak from the spirit realm...');
    expect(screen.getByText('Ghost')).toBeInTheDocument();
  });
});
