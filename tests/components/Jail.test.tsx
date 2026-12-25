import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Jail from '@/components/game/Jail';
import NightPhase from '@/components/game/NightPhase';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
const jailPlayer = vi.fn(async () => undefined);
beforeEach(() => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  jailPlayer.mockClear();
});

const jailer = { id: 'me', name: 'Me', role: 'Jailer', team: 'good', is_alive: true };
const show = (nightActions: object[] = [], me: object = jailer) => {
  vi.mocked(useGame).mockReturnValue({
    room: { round: 2, status: 'day', settings: {} }, me, nightActions, jailPlayer, logs: [],
    players: [me, { id: 'ada', name: 'Ada', is_alive: true }, { id: 'bob', name: 'Bob', is_alive: true }, { id: 'cem', name: 'Cem', is_alive: false }]
  } as unknown as ReturnType<typeof useGame>);
};
const showJail = (...args: Parameters<typeof show>) => {
  show(...args);
  return render(<LanguageProvider><Jail /></LanguageProvider>);
};
const jail = (round: number, target_id: string, result?: object) => ({ actor_id: 'me', round, action_type: 'jail', target_id, result });

describe('the jail', () => {
  it('offers the other living players and nobody', async () => {
    showJail();
    await userEvent.click(screen.getByRole('button', { name: 'Choose tonight’s prisoner' }));
    expect(screen.queryByRole('button', { name: 'Cem' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Ada' }));
    expect(jailPlayer).toHaveBeenLastCalledWith('ada');
    await userEvent.click(screen.getByRole('button', { name: 'Nobody' }));
    expect(jailPlayer).toHaveBeenLastCalledWith(null);
  });

  it('shows the choice, and does not offer last night\'s prisoner', async () => {
    showJail([jail(1, 'ada', { jailed: true }), jail(2, 'bob')]);
    await userEvent.click(screen.getByRole('button', { name: 'Tonight’s prisoner: Bob' }));
    expect(screen.getByRole('button', { name: /^Ada/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Bob' })).toHaveAttribute('aria-pressed', 'true');
  });

  it.each([['another role', { role: 'Seer' }], ['a dead Jailer', { is_alive: false }]])('is hidden from %s', (_, me) => {
    expect(showJail([], { ...jailer, ...me }).container).toBeEmptyDOMElement();
  });

  it('gives a prisoner sums instead of a task', () => {
    show([], { ...jailer, role: 'Seer', in_jail: true });
    render(<LanguageProvider><NightPhase /></LanguageProvider>);
    expect(screen.getByText(/You are in jail tonight/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ada' })).toBeNull();
  });
});
