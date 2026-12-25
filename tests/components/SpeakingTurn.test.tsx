import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import SpeakingTurn from '@/components/game/SpeakingTurn';
import { LanguageProvider } from '@/context/LanguageContext';
import { Player, Room } from '@/types/game';

const game = vi.hoisted(() => ({ current: {} as object }));
vi.mock('@/context/GameContext', () => ({ useGame: () => game.current }));

const endTurn = vi.fn().mockResolvedValue(undefined);
const players = ['Ada', 'Bora', 'Cem'].map(name => ({ id: name, name }) as Player);
const show = (viewer: string | null, speakers: string[] | undefined, status: Room['status'] = 'day') => {
  game.current = { room: { id: 'r', status, settings: { speakers } }, players, me: players.find(p => p.id === viewer) ?? null, isHost: viewer === 'Ada', endTurn };
  render(<LanguageProvider><SpeakingTurn /></LanguageProvider>);
};
beforeEach(() => localStorage.setItem('PW_LANGUAGE', 'en'));
afterEach(() => { localStorage.clear(); endTurn.mockClear(); });

it('tells the speaker, who can finish', async () => {
  show('Bora', ['Bora', 'Cem']);
  expect(await screen.findByText('It is your turn to speak.')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Next: Cem');
  fireEvent.click(screen.getByRole('button', { name: 'I am done' }));
  expect(endTurn).toHaveBeenCalledWith('Bora');
});

it('lets the host go on to the next speaker', async () => {
  show('Ada', ['Bora']);
  expect(await screen.findByText('Bora is speaking.')).toBeInTheDocument();
  expect(screen.getByRole('status')).not.toHaveTextContent('Next');
  fireEvent.click(screen.getByRole('button', { name: 'Next speaker' }));
  expect(endTurn).toHaveBeenCalledWith('Bora');
});

it.each([['another player', 'Cem'], ['the TV', null]])('only shows %s who speaks', async (_, viewer) => {
  show(viewer, ['Bora']);
  expect(await screen.findByText('Bora is speaking.')).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

it.each([['when the turns are over', undefined, 'day'], ['at another time', ['Bora'], 'voting']] as const)('shows nothing %s', (_, speakers, status) => {
  show('Bora', speakers as string[] | undefined, status);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});
