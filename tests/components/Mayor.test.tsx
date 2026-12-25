import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DayPhase from '@/components/game/DayPhase';
import VotingPhase from '@/components/game/VotingPhase';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { Player, RoomStatus } from '@/types/game';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
vi.mock('@/components/game/TownChat', () => ({ default: () => null }));

const revealMayor = vi.fn(async () => {});
const player = (id: string, name: string, extra: Partial<Player> = {}) =>
  ({ id, name, role: null, is_alive: true, is_revealed: false, ...extra }) as Player;

function renderPhase(status: RoomStatus, mayor: Partial<Player>, isMe: boolean) {
  const players = [player('m', 'Mia', mayor), player('a', 'Ada'), player('b', 'Bora')];
  const vote = (voter_id: string, target_id: string | null) => ({ id: voter_id, room_id: 'r', round: 1, voter_id, target_id });
  vi.mocked(useGame).mockReturnValue({
    room: { id: 'r', round: 1, status, settings: {} }, players, me: players[isMe ? 0 : 1], isHost: false,
    votes: [vote('m', 'b'), vote('a', 'm'), vote('b', null)], votesCast: 3, nightActions: [], revealMayor
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider>{status === 'day' ? <DayPhase /> : <VotingPhase />}</LanguageProvider>);
}

describe('the Mayor', () => {
  beforeEach(() => {
    localStorage.setItem('PW_LANGUAGE', 'en');
    revealMayor.mockClear();
  });

  it('comes forward only after confirming', async () => {
    renderPhase('day', { role: 'Mayor' }, true);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    await userEvent.click(screen.getByRole('button', { name: 'Come forward' }));
    expect(revealMayor).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Come forward' }));
    expect(revealMayor).toHaveBeenCalledOnce();
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('Mayor · 2 votes')).toBeNull();
  });

  it.each([
    ['anyone else', { role: null }, false],
    ['a Mayor who already did', { role: 'Mayor', is_revealed: true }, true],
    ['a dead Mayor', { role: 'Mayor', is_alive: false }, true]
  ] as const)('gives no button to %s', (_, mayor, isMe) => {
    renderPhase('day', mayor, isMe);
    expect(screen.queryByRole('button', { name: 'Come forward' })).toBeNull();
  });

  it('is marked and counts twice in the vote once known', () => {
    renderPhase('voting', { role: 'Mayor', is_revealed: true }, false);
    expect(screen.getByText('Mayor · 2 votes')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Bora/ }).textContent).toMatch(/votes: 2/i);
  });

  it('counts once while only they know it', () => {
    renderPhase('voting', { role: 'Mayor' }, true);
    expect(screen.getByRole('button', { name: /Bora/ }).textContent).toMatch(/votes: 1/i);
  });
});
