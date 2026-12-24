import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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
