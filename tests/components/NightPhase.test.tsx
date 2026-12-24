import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import NightPhase from '@/components/game/NightPhase';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { NightActionResult, Player } from '@/types/game';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));

const submitNightAction = vi.fn();
const me = { id: 'me', name: 'Me', role: 'Sorceress', team: 'evil', is_alive: true } as Player;
const players = [
  me,
  { id: 'p1', name: 'Ada', role: 'Seer', team: 'good', is_alive: true },
  { id: 'p2', name: 'Bora', role: 'Villager', team: 'good', is_alive: false }
] as Player[];

function renderNight(result?: NightActionResult, overrides: object = {}) {
  vi.mocked(useGame).mockReturnValue({
    room: { id: 'room-1', round: 1, status: 'night', settings: {} },
    players,
    me,
    isHost: false,
    nightActions: result === undefined ? [] : [{
      id: 'a1', room_id: 'room-1', round: 1, actor_id: me.id,
      action_type: 'sorceress_inspect', target_id: result?.targetId ?? null, result
    }],
    canHunt: false,
    packTargetId: null,
    nightProgress: null,
    submitNightAction,
    resolveNight: vi.fn(),
    loading: false,
    ...overrides
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><NightPhase /></LanguageProvider>);
}

describe('NightPhase for the Sorceress', () => {
  beforeEach(() => {
    localStorage.setItem('PW_LANGUAGE', 'en');
    submitNightAction.mockClear();
  });

  it('offers the other living players and a pass', async () => {
    const user = userEvent.setup();
    renderNight();
    expect(screen.queryByRole('button', { name: /Me|Bora/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: /Ada/ }));
    expect(submitNightAction).toHaveBeenLastCalledWith('sorceress_inspect', 'p1');
    await user.click(screen.getByRole('button', { name: /Pass/ }));
    expect(submitNightAction).toHaveBeenLastCalledWith('sorceress_inspect', null);
  });

  it.each([
    [true, 'is the Seer'],
    [false, 'is not the Seer']
  ])('shows the result and locks the choice (isSeer: %s)', (isSeer, finding) => {
    renderNight({ targetId: 'p1', targetName: 'Ada', isSeer });
    expect(screen.getByText(finding)).toBeTruthy();
    for (const button of screen.getAllByRole('button', { name: /Ada|Pass/ })) {
      expect((button as HTMLButtonElement).disabled).toBe(true);
    }
  });
});

describe('NightPhase for the Bodyguard', () => {
  it('offers the other living players, never the Bodyguard', async () => {
    localStorage.setItem('PW_LANGUAGE', 'en');
    submitNightAction.mockClear();
    const bodyguard = { ...me, role: 'Bodyguard', team: 'good' } as Player;
    renderNight(undefined, { me: bodyguard, players: [bodyguard, ...players.slice(1)] });
    expect(screen.queryByRole('button', { name: /Me|Bora/ })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /Ada/ }));
    expect(submitNightAction).toHaveBeenLastCalledWith('bodyguard_guard', 'p1');
    await userEvent.click(screen.getByRole('button', { name: /Pass/ }));
    expect(submitNightAction).toHaveBeenLastCalledWith('bodyguard_guard', null);
  });
});

describe('NightPhase with what the database worked out', () => {
  beforeEach(() => {
    localStorage.setItem('PW_LANGUAGE', 'en');
    submitNightAction.mockClear();
  });

  it('lets the Witch save the player under attack', async () => {
    const user = userEvent.setup();
    renderNight(undefined, { me: { ...me, role: 'Witch', team: 'good' }, packTargetId: 'p1' });
    await user.click(screen.getByRole('button', { name: /save.*Ada|Ada.*save/i }));
    expect(submitNightAction).toHaveBeenLastCalledWith('witch_heal', 'p1');
  });

  it('keeps the host waiting until every action is in', () => {
    renderNight(undefined, { isHost: true, nightProgress: { required: 3, completed: 2 } });
    expect(screen.getByRole('button', { name: 'Waiting for the night (2/3)' })).toBeDisabled();
  });
});
