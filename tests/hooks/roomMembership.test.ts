import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PRESETS } from '@/config/roles';
import { PRACTICE_BOTS, PRACTICE_DECK } from '@/config/tutorial';
import { useRoomActions } from '@/hooks/useRoomActions';
import { errorTexts } from '@/i18n/errorTexts';
import * as service from '@/services/roomService';
import { Player, PlayerView, Room } from '@/types/game';
import { phoneSeats } from '@/utils/phoneSeats';
import { tvScreen } from '@/utils/tvScreen';

vi.mock('@/services/roomService');
vi.mock('@/utils/measure', () => ({ countRoom: vi.fn() }));

const lobby = { id: 'r', code: 'WOLF', status: 'lobby', deck: [], settings: {} } as unknown as Room;
const me = { id: 'me', session_id: 's-me', is_ready: false } as Player;
const view = { room: lobby } as PlayerView;
const seat = { room: lobby, player: me, session_id: 's-me' };
const refuse = (what: (...args: never[]) => Promise<unknown>, message: string) => vi.mocked(what).mockRejectedValueOnce(new Error(message));

let players: Player[];
let shownRoom: Room | null;
function setUp(changes: Partial<Parameters<typeof useRoomActions>[0]> = {}) {
  const spies = { setSessionId: vi.fn(), applyView: vi.fn(), clearRoom: vi.fn(), setError: vi.fn() };
  const { result } = renderHook(() => useRoomActions({
    profile: { name: 'Ada', avatar: '🐺' }, room: lobby, me, playerCount: 2, isHost: true,
    setRoom: update => { shownRoom = typeof update === 'function' ? update(shownRoom) : update; },
    setPlayers: update => { players = typeof update === 'function' ? update(players) : update; },
    ...spies, ...changes
  }));
  return { ...spies, run: <T>(work: (actions: ReturnType<typeof useRoomActions>) => Promise<T>) => act(() => work(result.current)) };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  localStorage.clear();
  phoneSeats.clear();
  tvScreen.set({ roomId: null });
  players = [me, { id: 'b', is_away: true } as Player];
  shownRoom = lobby;
  vi.mocked(service.createRoom).mockResolvedValue({ room: lobby, player: me });
  vi.mocked(service.joinRoom).mockResolvedValue(seat);
  vi.mocked(service.getPlayerView).mockResolvedValue(view);
  vi.mocked(service.leaveRoom).mockResolvedValue();
});

describe('opening a room', () => {
  it('uses a deck that follows the table, unless someone chose one', async () => {
    const { run, setSessionId, applyView } = setUp({ room: null });
    expect(await run(a => a.createRoom(null, { trial: true }, 'secret'))).toBe(lobby);
    expect(service.createRoom).toHaveBeenLastCalledWith('Ada', '🐺', DEFAULT_PRESETS[1].deck, { trial: true, autoDeck: true }, 'secret');
    expect(setSessionId).toHaveBeenCalledWith('s-me');
    expect(applyView).toHaveBeenCalledWith(view);

    const deck = [{ role: 'Werewolf' as const, count: 1 }];
    await run(a => a.createRoom(deck));
    expect(service.createRoom).toHaveBeenLastCalledWith('Ada', '🐺', deck, {}, undefined);
  });

  it('says why it failed', async () => {
    refuse(service.createRoom, 'No more rooms.');
    const { run, setError, applyView } = setUp({ room: null });
    await expect(run(a => a.createRoom())).rejects.toThrow('No more rooms.');
    expect(setError).toHaveBeenLastCalledWith('No more rooms.');
    expect(applyView).not.toHaveBeenCalled();
  });

  it('starts a practice game with bots, and closes its room if that fails', async () => {
    const { run, applyView, setError } = setUp({ room: null });
    await run(a => a.startPractice());
    expect(vi.mocked(service.createRoom).mock.lastCall![2]).toBe(PRACTICE_DECK);
    expect(service.addBots).toHaveBeenCalledWith('r', PRACTICE_BOTS);
    expect(service.startGame).toHaveBeenCalledWith('r');
    expect(applyView).toHaveBeenCalledOnce();

    refuse(service.startGame, 'Not now.');
    await expect(run(a => a.startPractice())).rejects.toThrow('Not now.');
    expect(service.leaveRoom).toHaveBeenCalledExactlyOnceWith('r');
    expect(setError).toHaveBeenLastCalledWith('Not now.');
    expect(applyView).toHaveBeenCalledOnce();
  });
});

describe('from practice to a game with friends', () => {
  it('opens a room with the usual rules, and closes the practice game', async () => {
    sessionStorage.setItem('PW_ADMIN_PASSWORD', 'secret');
    vi.mocked(service.createRoom).mockResolvedValue({ room: { ...lobby, id: 'new' }, player: me });
    refuse(service.leaveRoom, 'Failed to fetch');
    const { run, applyView, setError } = setUp();
    await run(a => a.leavePractice());
    sessionStorage.clear();
    expect(service.createRoom).toHaveBeenCalledExactlyOnceWith('Ada', '🐺', DEFAULT_PRESETS[1].deck, { autoDeck: true }, 'secret');
    expect(applyView).toHaveBeenCalledOnce();
    expect(service.leaveRoom).toHaveBeenCalledExactlyOnceWith('r');
    expect(setError).toHaveBeenCalledExactlyOnceWith(null);
  });

  it('stays in the practice game if there is no new room', async () => {
    refuse(service.createRoom, 'No more rooms.');
    const { run, setError } = setUp();
    await expect(run(a => a.leavePractice())).rejects.toThrow('No more rooms.');
    expect(service.leaveRoom).not.toHaveBeenCalled();
    expect(setError).toHaveBeenLastCalledWith('No more rooms.');
  });
});

describe('joining a room', () => {
  it('shows the room, and leaves a missing password to the form', async () => {
    const { run, applyView, setError } = setUp({ room: null });
    expect(await run(a => a.joinRoom('WOLF', 'pw'))).toBe(lobby);
    expect(service.joinRoom).toHaveBeenCalledWith('WOLF', 'Ada', '🐺', 'pw', false);
    expect(applyView).toHaveBeenCalledWith(view);

    refuse(service.joinRoom, errorTexts.roomPasswordNeeded);
    await expect(run(a => a.joinRoom('WOLF'))).rejects.toThrow();
    expect(setError).toHaveBeenLastCalledWith(null);
    refuse(service.joinRoom, 'Room not found.');
    await expect(run(a => a.joinRoom('NONE'))).rejects.toThrow();
    expect(setError).toHaveBeenLastCalledWith('Room not found.');
  });

  it('shows the page of a TV only to a TV without a seat', async () => {
    const { run } = setUp({ room: null });
    await run(a => a.joinRoom('WOLF', undefined, true));
    expect(service.joinRoom).toHaveBeenCalledWith('WOLF', 'TV', '🐺', undefined, true);
    expect(tvScreen.get().roomId).toBeNull();
    vi.mocked(service.joinRoom).mockResolvedValue({ ...seat, player: null });
    await run(a => a.joinRoom('WOLF', undefined, true));
    expect(tvScreen.get().roomId).toBe('r');
  });
});

describe('a guest on this phone', () => {
  const guest = { room: lobby, player: { id: 'g' } as Player, session_id: 's-g' };

  it('gets a seat and is ready, and can be removed', async () => {
    vi.mocked(service.joinRoom).mockResolvedValue(guest);
    const { run, applyView } = setUp();
    await run(a => a.addGuest('Bora'));
    const [{ slot }] = phoneSeats.get().guests;
    expect(phoneSeats.get().guests).toEqual([expect.objectContaining({ name: 'Bora', sessionId: 's-g' })]);
    expect(service.setReady).toHaveBeenCalledWith('r', true, slot);
    expect(applyView).toHaveBeenCalledOnce();

    await run(a => a.removeGuest(slot));
    expect(service.leaveRoom).toHaveBeenCalledWith('r', slot);
    expect(phoneSeats.get().guests).toEqual([]);
  });

  it('gets the next place when the host removed the one who had it', async () => {
    refuse(service.joinRoom, errorTexts.removedFromRoom);
    vi.mocked(service.joinRoom).mockResolvedValue(guest);
    await setUp().run(a => a.addGuest('Bora'));
    const slots = vi.mocked(service.joinRoom).mock.calls.map(call => call[5]!);
    expect(slots).toEqual([slots[0], slots[0] + 1]);
    expect(phoneSeats.get().guests[0].slot).toBe(slots[1]);
  });

  it('does not stay to watch when the game has started meanwhile', async () => {
    vi.mocked(service.joinRoom).mockResolvedValue({ ...guest, player: null });
    await expect(setUp().run(a => a.addGuest('Bora'))).rejects.toThrow(errorTexts.lobbyOnly);
    expect(service.leaveRoom).toHaveBeenCalledWith('r', expect.any(Number));
    expect(phoneSeats.get().guests).toEqual([]);
  });

  it('cannot join while the guests of another tab still play', async () => {
    phoneSeats.add({ id: 'other', code: 'DOGS', sessionId: 's-me' }, { slot: 1, name: 'Cem', sessionId: 's-c', addedAt: 0 });
    vi.mocked(service.joinRoom).mockResolvedValue(guest);
    await expect(setUp().run(a => a.addGuest('Bora'))).rejects.toThrow(errorTexts.phoneSharedElsewhere);
    refuse(service.getPlayerView, 'Failed to fetch');
    await expect(setUp().run(a => a.addGuest('Bora'))).rejects.toThrow('Failed to fetch');
    expect(service.joinRoom).not.toHaveBeenCalled();
    // That room is gone
    refuse(service.getPlayerView, errorTexts.notInRoom);
    await setUp().run(a => a.addGuest('Bora'));
    expect(phoneSeats.get().guests.map(g => g.name)).toEqual(['Bora']);
  });

  it('keeps the seat if only the picture of the room fails, and says why removing failed', async () => {
    vi.mocked(service.joinRoom).mockResolvedValue(guest);
    refuse(service.setReady, 'Failed to fetch');
    const { run, setError } = setUp();
    await run(a => a.addGuest('Bora'));
    refuse(service.leaveRoom, 'Not now.');
    await run(a => a.removeGuest(phoneSeats.get().guests[0].slot));
    expect(phoneSeats.get().guests).toHaveLength(1);
    expect(setError).toHaveBeenLastCalledWith('Not now.');
  });

  it('leaves before the owner of the phone does', async () => {
    vi.mocked(service.joinRoom).mockResolvedValue(guest);
    const { run, clearRoom } = setUp();
    await run(a => a.addGuest('Bora'));
    const { slot } = phoneSeats.get().guests[0];
    vi.mocked(service.leaveRoom).mockClear();
    await run(a => a.leaveRoom());
    expect(vi.mocked(service.leaveRoom).mock.calls).toEqual([['r', slot], ['r']]);
    expect(clearRoom).toHaveBeenCalledOnce();
  });
});

it('leaves the page of the room even if the server does not answer', async () => {
  refuse(service.leaveRoom, 'Failed to fetch');
  const { run, clearRoom } = setUp();
  await run(a => a.leaveRoom());
  expect(clearRoom).toHaveBeenCalledOnce();
});

describe('in the lobby', () => {
  it('shows at once who is ready, and takes it back if it was not saved', async () => {
    const { run } = setUp({ isHost: false });
    await run(a => a.toggleReady());
    expect(service.setReady).toHaveBeenCalledWith('r', true);
    expect(players[0].is_ready).toBe(true);
    players = [me];
    refuse(service.setReady, 'Failed to fetch');
    await run(a => a.toggleReady());
    expect(players[0].is_ready).toBe(false);
  });

  it('removes a player from the lobby, but hands their seat to a bot during a game', async () => {
    await setUp().run(a => a.kickPlayer('b'));
    expect(service.kickPlayer).toHaveBeenCalledWith('r', 'b');
    expect(players.map(p => p.id)).toEqual(['me']);
    players = [me, { id: 'b', is_away: true } as Player];
    await setUp({ room: { ...lobby, status: 'day' } }).run(a => a.kickPlayer('b'));
    expect(players[1]).toMatchObject({ is_bot: true, is_away: false });
  });

  it('knows whether the room has a password only after it was saved', async () => {
    const { run, setError } = setUp();
    expect(await run(a => a.setRoomPassword('moon'))).toBe(true);
    expect(shownRoom!.has_password).toBe(true);
    refuse(service.setRoomPassword, 'Too short.');
    expect(await run(a => a.setRoomPassword(' '))).toBe(false);
    expect(shownRoom!.has_password).toBe(true);
    expect(setError).toHaveBeenLastCalledWith('Too short.');
    expect(await run(a => a.setRoomPassword(' '))).toBe(true);
    expect(shownRoom!.has_password).toBe(false);
  });

  it('stops following the table when the host changes the deck by hand', async () => {
    const deck = [{ role: 'Seer' as const, count: 1 }];
    // One role for each of two players, so that the deck does not change by itself
    shownRoom = { ...lobby, deck: [{ role: 'Villager', count: 2 }], settings: { autoDeck: true, trial: true } };
    const { run } = setUp({ room: shownRoom });
    await run(a => a.updateDeck(deck));
    expect(service.updateSettings).toHaveBeenCalledWith('r', { autoDeck: false });
    expect(service.updateDeck).toHaveBeenLastCalledWith('r', deck);
    expect(shownRoom).toMatchObject({ deck, settings: { autoDeck: false, trial: true } });
  });

  type Actions = ReturnType<typeof useRoomActions>;
  const HOST_ACTIONS: [string, (a: Actions) => Promise<unknown>, keyof typeof service][] = [
    ['adding bots', a => a.addBots(2), 'addBots'], ['removing someone', a => a.kickPlayer('b'), 'kickPlayer'],
    ['letting someone back in', a => a.unblockPlayer('x'), 'unblockPlayer'], ['the password', a => a.setRoomPassword('x'), 'setRoomPassword'],
    ['the deck', a => a.updateDeck([]), 'updateDeck'], ['the rules', a => a.updateSettings({ trial: true }), 'updateSettings']
  ];
  it.each(HOST_ACTIONS)('leaves %s to the host, who sees why it failed', async (_, start, name) => {
    await setUp({ isHost: false }).run(start);
    expect(service[name]).not.toHaveBeenCalled();
    refuse(service[name] as () => Promise<unknown>, 'Not now.');
    const { run, setError } = setUp();
    await run(start);
    expect(setError).toHaveBeenLastCalledWith('Not now.');
  });
});
