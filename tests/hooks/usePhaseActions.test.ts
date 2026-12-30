import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { usePhaseActions } from '@/hooks/usePhaseActions';
import * as engine from '@/services/gameEngine';
import { roomEdits } from '@/utils/roomEdits';
import { GameLog, NightAction, Player, Room, Vote } from '@/types/game';

vi.mock('@/services/gameEngine');
const { sendChatMessage, startGame, submitNightAction, submitVote } = engine;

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

type Actions = ReturnType<typeof usePhaseActions>;
const actionsFor = (props: Partial<Parameters<typeof usePhaseActions>[0]> = {}) => {
  const setError = vi.fn();
  const { result } = renderHook(() => usePhaseActions({
    room, me, isHost: true, setError, setVotes: vi.fn(), setNightActions: vi.fn(), setLogs: vi.fn(), ...props
  }));
  return { result, setError };
};

const HOST_ACTIONS: [string, (a: Actions) => Promise<unknown>, keyof typeof engine, unknown[]][] = [
  ['starts the game', a => a.startGame(), 'startGame', ['r']],
  ['lets the night fall', a => a.advanceToNight(), 'advancePhase', ['r', 'role_reveal', 2]],
  ['ends the night', a => a.resolveNight(), 'resolveNightPhase', ['r', 2]],
  ['starts the day', a => a.advanceToDay(), 'advancePhase', ['r', 'dawn', 2]],
  ['opens the vote', a => a.advanceToVoting(), 'advancePhase', ['r', 'day', 2]],
  ['counts the votes', a => a.resolveVoting(), 'resolveVotingPhase', ['r', 2]],
  ['goes back to the lobby', a => a.resetToLobby(), 'resetToLobby', ['r']],
  ['stops the clock', a => a.setTimerPaused(true), 'setTimerPaused', ['r', true]]
];
const PLAYER_ACTIONS: typeof HOST_ACTIONS = [
  ['links lovers', a => a.linkLovers('a', 'b'), 'linkLovers', ['r', 'a', 'b']],
  ['reveals the Mayor', a => a.revealMayor(), 'revealMayor', ['r']],
  ['jails someone', a => a.jailPlayer('a'), 'jailPlayer', ['r', 'a']],
  ['guesses as a ghost', a => a.guessAsGhost('ghost_victim', 'a'), 'guessAsGhost', ['r', 'ghost_victim', 'a']],
  ['shoots', a => a.submitHunterShot(null), 'resolveHunterShot', ['r', null, 2]],
  ['says a phrase', a => a.sayPhrase('trusts', 'a'), 'sayPhrase', ['r', 'trusts', 'a']],
  ['ends a turn to speak', a => a.endTurn('me'), 'endTurn', ['r', 'me']],
  ['says the last word', a => a.sayLastWord('Bye'), 'sayLastWord', ['r', 'Bye']]
];

describe('an action', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it.each([...HOST_ACTIONS, ...PLAYER_ACTIONS])('%s in the database, and shows why it was refused', async (_, act_, service, args) => {
    const { result, setError } = actionsFor();
    await act(async () => { await act_(result.current); });
    expect(engine[service]).toHaveBeenCalledExactlyOnceWith(...args);
    expect(setError).not.toHaveBeenCalledWith(expect.any(String));

    vi.mocked(engine[service] as () => Promise<unknown>).mockRejectedValueOnce(new Error('Not now.'));
    await act(async () => { await act_(result.current); });
    expect(setError).toHaveBeenLastCalledWith('Not now.');
    expect(result.current.phaseLoading).toBe(false);
  });

  it.each(HOST_ACTIONS)('that %s is only for the host', async (_, act_, service) => {
    const { result } = actionsFor({ isHost: false });
    await act(async () => { await act_(result.current); });
    expect(engine[service]).not.toHaveBeenCalled();
  });

  it('says whether the room is a lobby again', async () => {
    const { result } = actionsFor();
    await act(async () => { expect(await result.current.resetToLobby()).toBe(true); });
    vi.mocked(engine.resetToLobby).mockRejectedValueOnce(new Error('Not now.'));
    await act(async () => { expect(await result.current.resetToLobby()).toBe(false); });
  });

  it('does nothing without a room', async () => {
    const { result } = actionsFor({ room: null });
    await act(async () => {
      for (const [, act_] of [...HOST_ACTIONS, ...PLAYER_ACTIONS]) await act_(result.current);
      await result.current.submitVote('a');
      await result.current.submitNightAction('seer_inspect', 'a');
      await result.current.expirePhase();
      expect(await result.current.sendChatMessage('Hello')).toBe(false);
    });
    for (const service of Object.values(engine)) if (vi.isMockFunction(service)) expect(service).not.toHaveBeenCalled();
  });

  it('tells whether a phrase was said', async () => {
    const { result } = actionsFor();
    expect(await act(() => result.current.sayPhrase('asks', 'a'))).toBe(true);
    vi.mocked(engine.sayPhrase).mockRejectedValueOnce(new Error('Not now.'));
    expect(await act(() => result.current.sayPhrase('asks', 'a'))).toBe(false);
  });

  it('does not bother the player when the end of a phase, which every phone asks for, fails', async () => {
    vi.mocked(engine.expirePhase).mockRejectedValueOnce(new Error('Failed to fetch'));
    const { result, setError } = actionsFor({ isHost: false });
    await act(() => result.current.expirePhase());
    expect(engine.expirePhase).toHaveBeenCalledWith('r');
    expect(setError).not.toHaveBeenCalled();
  });
});

describe('an action at night', () => {
  let actions: NightAction[];
  const setNightActions = (update: React.SetStateAction<NightAction[]>) => { actions = typeof update === 'function' ? update(actions) : update; };
  const earlier = { id: 'old', actor_id: 'me', round: 1, action_type: 'seer_inspect', target_id: 'a' } as NightAction;

  beforeEach(() => {
    actions = [earlier];
    vi.resetAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('is shown at once, and gets its result from the database', async () => {
    vi.mocked(submitNightAction).mockImplementation(async () => {
      expect(actions).toEqual([earlier, expect.objectContaining({ target_id: 'b', round: 2, result: null })]);
      return { isEvil: true };
    });
    const { result } = actionsFor({ setNightActions });
    await act(() => result.current.submitNightAction('seer_inspect', 'b'));
    expect(actions).toEqual([earlier, expect.objectContaining({ target_id: 'b', result: { isEvil: true } })]);
  });

  it('replaces an earlier choice of the same night, also with nobody', async () => {
    vi.mocked(submitNightAction).mockResolvedValue({ isPass: true });
    const { result } = actionsFor({ setNightActions });
    await act(() => result.current.submitNightAction('doctor_heal', 'b'));
    await act(() => result.current.submitNightAction('doctor_heal', null));
    expect(actions).toEqual([earlier, expect.objectContaining({ target_id: null, result: { isPass: true } })]);
  });

  it('disappears when the database refuses it', async () => {
    vi.mocked(submitNightAction).mockRejectedValue(new Error('You are in jail.'));
    const { result, setError } = actionsFor({ setNightActions });
    await act(() => result.current.submitNightAction('doctor_heal', 'b'));
    expect(actions).toEqual([earlier]);
    expect(setError).toHaveBeenLastCalledWith('You are in jail.');
  });
});

it.each([
  ['the living to everyone', true, undefined, null],
  ['the dead to the other dead', false, undefined, 'Ghost'],
  ['a wolf to the pack', true, 'Werewolf', 'Werewolf']
])('shows a message of %s in the right place', async (_, is_alive, target, shown) => {
  let logs: GameLog[] = [];
  vi.mocked(sendChatMessage).mockResolvedValue(undefined);
  const { result } = actionsFor({
    me: { ...me, is_alive } as Player, setLogs: update => { logs = typeof update === 'function' ? update(logs) : update; }
  });
  expect(await act(() => result.current.sendChatMessage('  Hello ', target))).toBe(true);
  expect(logs).toEqual([expect.objectContaining({ message: 'Hello', target_role: shown })]);
  // The database finds out by itself who is dead
  expect(sendChatMessage).toHaveBeenLastCalledWith('r', 'Hello', target ?? null);
  expect(await act(() => result.current.sendChatMessage('   '))).toBe(false);
});
