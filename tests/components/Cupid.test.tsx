import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoverNote from '@/components/game/LoverNote';
import NightPhase from '@/components/game/NightPhase';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { NightAction, Player } from '@/types/game';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
vi.mock('@/components/game/DreamMathMinigame', () => ({ default: () => <p>asleep</p> }));

const linkLovers = vi.fn();
const player = (id: string, extra: Partial<Player> = {}) => ({ id, name: id, role: null, is_alive: true, ...extra }) as Player;

function show(ui: React.ReactElement, { round = 1, linked = [] as string[], me = {} as Partial<Player> } = {}) {
  const players = [player('Me', { role: 'Cupid', ...me }), player('Ada'), player('Bora'), player('Cem', { is_alive: false })];
  vi.mocked(useGame).mockReturnValue({
    room: { id: 'r', round, status: 'night', settings: {} }, players, me: players[0],
    nightActions: linked.map(target_id => ({ id: target_id, round: 1, actor_id: 'Me', action_type: 'cupid_link', target_id }) as NightAction),
    linkLovers
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider>{ui}</LanguageProvider>);
}

beforeEach(() => {
  localStorage.setItem('PW_LANGUAGE', 'en');
  linkLovers.mockClear();
});

describe('Cupid', () => {
  it('links two living players, and a third choice replaces the first', async () => {
    show(<NightPhase />);
    const link = screen.getByRole('button', { name: 'Link the two' });
    expect(screen.queryByRole('button', { name: /Cem/ })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /Me/ }));
    expect(link).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: /Ada/ }));
    await userEvent.click(screen.getByRole('button', { name: /Bora/ }));
    expect(screen.getByRole('button', { name: /Me/ })).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(link);
    expect(linkLovers).toHaveBeenLastCalledWith('Ada', 'Bora');
    await userEvent.click(screen.getByRole('button', { name: /Pass/ }));
    expect(linkLovers).toHaveBeenLastCalledWith(null, null);
  });

  it('confirms the saved pair', () => {
    show(<NightPhase />, { linked: ['Ada', 'Bora'] });
    expect(screen.getByRole('status')).toHaveTextContent('Ada and Bora fall in love at dawn.');
    expect(screen.getByRole('button', { name: 'Link the two' })).toBeDisabled();
  });

  it('sleeps after the first night', () => {
    show(<NightPhase />, { round: 2 });
    expect(screen.getByText('asleep')).toBeInTheDocument();
  });
});

describe('the note for lovers', () => {
  it('names the other lover', () => {
    show(<LoverNote />, { me: { lover_id: 'Ada' } });
    expect(screen.getByText(/You and Ada are in love/)).toBeInTheDocument();
  });

  it.each([['nobody is linked', {}], ['both are dead', { lover_id: 'Cem', is_alive: false }]])('is absent when %s', (_, me) => {
    show(<LoverNote />, { me });
    expect(screen.queryByText(/in love/)).toBeNull();
  });
});
