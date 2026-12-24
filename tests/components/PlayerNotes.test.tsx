import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DayPhase from '@/components/game/DayPhase';
import VotingPhase from '@/components/game/VotingPhase';
import { Notebook } from '@/components/game/PlayerNotes';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { Player, RoomStatus } from '@/types/game';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
vi.mock('@/components/game/TownChat', () => ({ default: () => null }));

const players = ['Me', 'Ada', 'Bora'].map(name => ({ id: name, name, role: null, is_alive: true }) as Player);
const submitVote = vi.fn();

function game(status: RoomStatus, gameId: string) {
  vi.mocked(useGame).mockReturnValue({
    room: { id: 'r', round: 1, status, settings: {} }, players, me: players[0], isHost: false, votes: [], votesCast: 0,
    logs: [{ id: gameId, event: { key: 'gameStarted' } }], submitVote
  } as unknown as ReturnType<typeof useGame>);
  return <LanguageProvider>{status === 'day' ? <DayPhase /> : <VotingPhase />}<Notebook /></LanguageProvider>;
}

const card = (name: string) => screen.getByRole('button', { name: new RegExp(name) });

describe('private notes', () => {
  beforeEach(() => localStorage.setItem('PW_LANGUAGE', 'en'));

  it('marks a player as suspect, then trusted, then not at all', async () => {
    render(game('day', 'marks'));
    await userEvent.click(card('Ada'));
    expect(card('Ada')).toHaveTextContent('Suspect');
    await userEvent.click(card('Ada'));
    expect(card('Ada')).toHaveTextContent('Trust');
    await userEvent.click(card('Ada'));
    expect(card('Ada')).not.toHaveTextContent(/Suspect|Trust/);
    expect(card('Me')).toBeDisabled();
  });

  it('keeps the marks and the text for the vote, and sends nothing', async () => {
    const { rerender } = render(game('day', 'keep'));
    await userEvent.click(card('Ada'));
    await userEvent.click(card('Bora'));
    await userEvent.type(screen.getByLabelText('My notes'), 'Ada claims Seer');
    rerender(game('voting', 'keep'));
    expect(card('Ada')).toHaveTextContent('Suspect');
    expect(card('Bora')).toHaveTextContent('Suspect');
    expect(screen.getByLabelText('My notes')).toHaveValue('Ada claims Seer');
    expect(JSON.parse(localStorage.getItem('PW_NOTES') ?? '')).toEqual({
      gameId: 'keep', marks: { Ada: 'suspect', Bora: 'suspect' }, text: 'Ada claims Seer'
    });
    expect(submitVote).not.toHaveBeenCalled();
  });

  it('keeps what another tab wrote', async () => {
    render(game('day', 'tabs'));
    localStorage.setItem('PW_NOTES', JSON.stringify({ gameId: 'tabs', marks: {}, text: 'from the other tab' }));
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'PW_NOTES' })); });
    expect(screen.getByLabelText('My notes')).toHaveValue('from the other tab');
    await userEvent.click(card('Ada'));
    expect(JSON.parse(localStorage.getItem('PW_NOTES') ?? '')).toEqual({
      gameId: 'tabs', marks: { Ada: 'suspect' }, text: 'from the other tab'
    });
  });

  it('starts empty in the next game, also in the same room', async () => {
    const { rerender } = render(game('day', 'first'));
    await userEvent.click(card('Ada'));
    await userEvent.type(screen.getByLabelText('My notes'), 'old');
    rerender(game('day', 'second'));
    expect(card('Ada')).not.toHaveTextContent('Suspect');
    expect(screen.getByLabelText('My notes')).toHaveValue('');
    await userEvent.click(card('Bora'));
    expect(JSON.parse(localStorage.getItem('PW_NOTES') ?? '')).toEqual({ gameId: 'second', marks: { Bora: 'suspect' }, text: '' });
  });
});
