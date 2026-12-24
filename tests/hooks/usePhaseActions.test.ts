import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { usePhaseActions } from '@/hooks/usePhaseActions';
import { submitVote } from '@/services/gameEngine';
import { Player, Room, Vote } from '@/types/game';

vi.mock('@/services/gameEngine', () => ({ submitVote: vi.fn() }));

const room = { id: 'r', round: 2, status: 'voting' } as Room;
const me = { id: 'me' } as Player;
const other: Vote = { id: 'v', room_id: 'r', round: 2, voter_id: 'a', target_id: 'me' };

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
