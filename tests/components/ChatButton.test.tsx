import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ChatButton from '@/components/game/ChatButton';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
vi.mock('@/components/game/QuickPhrases', () => ({ default: () => null }));

/** The database sends only the last messages, here from one number to another. */
const receive = (from: number, to: number) => vi.mocked(useGame).mockReturnValue({
  room: { id: 'r' }, me: { id: 'me', is_alive: true }, sendChatMessage: vi.fn(),
  logs: Array.from({ length: to - from + 1 }, (_, n) => ({ id: `${from + n}`, type: 'chat', sender_id: 'a', sender_name: 'Ada', message: `m${from + n}` }))
} as unknown as ReturnType<typeof useGame>);
const page = () => <LanguageProvider><ChatButton /></LanguageProvider>;
const label = () => screen.getAllByRole('button')[0].textContent;

beforeEach(() => localStorage.setItem('PW_LANGUAGE', 'en'));

it('counts new messages even when old ones no longer come along', () => {
  receive(1, 100);
  const { rerender } = render(page());
  expect(label()).not.toContain('(');
  receive(4, 103);
  rerender(page());
  expect(label()).toContain('(3)');

  fireEvent.click(screen.getAllByRole('button')[0]);
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
  fireEvent(screen.queryByRole('dialog', { hidden: true }) ?? document.body, new Event('cancel', { cancelable: true }));
  receive(300, 399);
  rerender(page());
  expect(label()).toContain('(100)');
});

it('counts the first message of a game', () => {
  receive(1, 0);
  const { rerender } = render(page());
  receive(1, 1);
  rerender(page());
  expect(label()).toContain('(1)');
});
