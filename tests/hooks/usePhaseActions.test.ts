import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { usePhaseActions } from '@/hooks/usePhaseActions';
import { sendChatMessage, startGame, submitVote } from '@/services/gameEngine';
import { roomEdits } from '@/utils/roomEdits';
import { GameLog, Player, Room, Vote } from '@/types/game';

vi.mock('@/services/gameEngine', () => ({ startGame: vi.fn(), submitVote: vi.fn(), sendChatMessage: vi.fn() }));

const room = { id: 'r', round: 2, status: 'voting' } as Room;
const me = { id: 'me' } as Player;
const other: Vote = { id: 'v', room_id: 'r', round: 2, voter_id: 'a', target_id: 'me' };

it('starts the game only after the last change to the deck is saved', async () => {
  let save = () => {};
  void roomEdits.save(() => new Promise(resolve => { save = resolve; }));
  const { result } = renderHook(() => usePhaseActions({
    room, me, isHost: true, setVotes: vi.fn(), setError: vi.fn(), setNightActions: vi.fn(), setLogs: vi.fn()
  }));
  await act(async () => {
    const starting = result.current.startGame();
    await new Promise(resolve => setTimeout(resolve));
    expect(startGame).not.toHaveBeenCalled();
    save();
    await starting;
  });
  expect(startGame).toHaveBeenCalledExactlyOnceWith('r');
});

describe('a vote', () => {
  let votes: Vote[];
  const setVotes = vi.fn((update: React.SetStateAction<Vote[]>) => { votes = typeof update === 'function' ? update(votes) : update; });
  const setError = vi.fn();
  const vote = (target: string | null, isRetract = false) => {
    const { result } = renderHook(() => usePhaseActions({
      room, me, isHost: false, setVotes, setError, setNightActions: vi.fn(), setLogs: vi.fn()
    }));
    return act(() => result.current.submitVote(target, isRetract));
  };

  beforeEach(() => {
    votes = [other];
    setVotes.mockClear();
  });

  it('is shown once the database has accepted it, and can be taken back', async () => {
    vi.mocked(submitVote).mockImplementation(async () => { expect(votes).toEqual([other]); });
    await vote('a');
    expect(votes).toEqual([other, expect.objectContaining({ voter_id: 'me', target_id: 'a', round: 2 })]);
    vi.mocked(submitVote).mockResolvedValue(undefined);
    await vote(null, true);
    expect(votes).toEqual([other]);
  });

  it('never looks as if it had been cast when the database refuses it', async () => {
    vi.mocked(submitVote).mockRejectedValueOnce(new Error('Voting is not open.'));
    await vote('a');
    expect(setVotes).not.toHaveBeenCalled();
    expect(setError).toHaveBeenLastCalledWith(expect.stringContaining('Voting is not open.'));
  });
});

describe('a chat message', () => {
  const send = async () => {
    let logs: GameLog[] = [];
    const seen: number[] = [];
    const setLogs = (update: React.SetStateAction<GameLog[]>) => {
      logs = typeof update === 'function' ? update(logs) : update;
      seen.push(logs.length);
    };
    const { result } = renderHook(() => usePhaseActions({
      room, me, isHost: false, setLogs, setError: vi.fn(), setNightActions: vi.fn(), setVotes: vi.fn()
    }));
    return { isSent: await act(() => result.current.sendChatMessage('Hello')), seen };
  };

  it('is shown at once, and disappears if it could not be sent', async () => {
    vi.mocked(sendChatMessage).mockResolvedValueOnce(undefined);
    expect(await send()).toEqual({ isSent: true, seen: [1] });
    vi.mocked(sendChatMessage).mockRejectedValueOnce(new Error('Failed to fetch'));
    expect(await send()).toEqual({ isSent: false, seen: [1, 0] });
  });
});
