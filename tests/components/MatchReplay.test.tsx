import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
import MatchSummary from '@/components/game/MatchSummary';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
beforeEach(() => localStorage.setItem('PW_LANGUAGE', 'en'));
beforeAll(() => {
  // jsdom has no dialogs
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
});

it('walks through the game, forward, back and from the start', () => {
  vi.mocked(useGame).mockReturnValue({
    room: { settings: {} }, votes: [],
    players: [
      { id: 'a', name: 'Ada', role: 'Seer', avatar: '', is_alive: false, death_reason: 'night_kill', death_round: 1 },
      { id: 'b', name: 'Bob', role: 'Werewolf', avatar: '', is_alive: true }
    ],
    nightActions: [{ round: 1, actor_id: 'b', action_type: 'werewolf_kill', target_id: 'a' }],
    logs: [{ id: '1', round: 1, type: 'night_result', message: '', event: { key: 'killedAtNight', player: 'Ada' } }]
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><MatchSummary /></LanguageProvider>);

  fireEvent.click(screen.getByRole('button', { name: 'Replay the game' }));
  const replay = within(screen.getByRole('dialog'));
  const status = () => replay.getByRole('status').textContent;
  const ada = () => replay.getAllByText('Ada', { exact: false }).at(-1)?.closest('li')?.textContent;

  expect(status()).toMatch(/Night 1Step 1 of 2Bob hunted Ada/);
  expect(ada()).not.toMatch(/dead/i);
  expect(replay.getByRole<HTMLButtonElement>('button', { name: 'Back' }).disabled).toBe(true);

  fireEvent.click(replay.getByRole('button', { name: 'Next' }));
  expect(status()).toMatch(/Dawn of day 1.*Ada was killed/);
  expect(replay.getByText('Seer').closest('li')?.textContent).toMatch(/\(.+\)/);

  fireEvent.click(replay.getByRole('button', { name: 'From the start' }));
  expect(status()).toMatch(/Night 1/);
});
