import { beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import DawnPhase from '@/components/game/DawnPhase';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
const advanceToDay = vi.fn();
const dead = (id: string, death_reason: string, more: object = {}) => ({ id, name: id, avatar: '🐺', is_alive: false, death_round: 2, death_reason, ...more });

function show(players: object[], { isHost = true, settings = {}, deck = [] as object[] } = {}) {
  vi.mocked(useGame).mockReturnValue({
    room: { id: 'r', round: 2, status: 'dawn', settings, deck }, players, isHost, advanceToDay
  } as unknown as ReturnType<typeof useGame>);
  render(<LanguageProvider><DawnPhase /></LanguageProvider>);
}

beforeEach(() => { localStorage.setItem('PW_LANGUAGE', 'en'); });

it('names the dead of this night, how they died, and their role only if the rules reveal it', () => {
  show([
    dead('Ada', 'night_kill', { is_revealed: true, role: 'Seer', team: 'good' }),
    dead('Bora', 'witch_poison', { role: 'Doctor' }),
    dead('Cem', 'night_kill', { death_round: 1 }),
    dead('Deniz', 'lynch'),
    { id: 'Ece', name: 'Ece', is_alive: true }
  ]);
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  const [ada, bora] = screen.getAllByRole('listitem');
  expect(ada).toHaveTextContent(/Ada.*Slain by Werewolves.*Role: Seer/);
  expect(bora).toHaveTextContent(/Bora.*Died from Witch Poison.*Role: stays secret/);
  expect(bora).not.toHaveTextContent('Doctor');
});

it.each([
  ['a normal night', {}, /Doctor’s protection/],
  ['a village with an Alpha Wolf', { deck: [{ role: 'AlphaWolf', count: 1 }] }, /is everyone still who they were/],
  ['a deck that has the Alpha Wolf taken out', { deck: [{ role: 'AlphaWolf', count: 0 }] }, /Doctor’s protection/]
])('explains a night without a death: %s', (_, options, text) => {
  show([], options);
  expect(screen.getByRole('heading', { name: 'Nobody died' })).toBeInTheDocument();
  expect(screen.getByText(text)).toBeInTheDocument();
});

it('does not credit the Doctor for a holy night', () => {
  show([], { settings: { nightEvent: 'nightTruce' } });
  expect(screen.queryByText(/Doctor’s protection/)).toBeNull();
});

it('lets only the host start the day', () => {
  show([]);
  fireEvent.click(screen.getByRole('button', { name: 'Start day discussion' }));
  expect(advanceToDay).toHaveBeenCalledOnce();
  cleanup();
  show([], { isHost: false });
  expect(screen.queryByRole('button')).toBeNull();
});
