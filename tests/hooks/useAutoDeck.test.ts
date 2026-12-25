import { renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { useAutoDeck } from '@/hooks/useAutoDeck';
import { RoleDeckItem, Room, RoomSettings } from '@/types/game';
import { tableDeck } from '@/utils/deckBalance';

const saveDeck = vi.fn<(deck: RoleDeckItem[]) => void>();
beforeEach(() => saveDeck.mockClear());
const roomOf = (deckSize: number, settings: RoomSettings = { autoDeck: true }, status = 'lobby') =>
  ({ id: 'r', status, settings, deck: tableDeck(deckSize) }) as Room;
const follow = (room: Room | null, players: number, isHost = true) => renderHook(() => useAutoDeck(room, players, isHost, saveDeck));

it('fits the deck to the players when someone joins or leaves', () => {
  follow(roomOf(6), 7);
  expect(saveDeck).toHaveBeenLastCalledWith(tableDeck(7));
  follow(roomOf(6), 5);
  expect(saveDeck).toHaveBeenLastCalledWith(tableDeck(5));
});

it('adds the cards in the middle, and follows the mode', () => {
  follow(roomOf(6, { autoDeck: true, mode: 'one_night', middleCards: true }), 5);
  expect(saveDeck).toHaveBeenLastCalledWith(tableDeck(8, 'one_night'));
});

it('does not make a deck for fewer than four', () => {
  follow(roomOf(6), 1);
  expect(saveDeck).toHaveBeenLastCalledWith(tableDeck(4));
});

it.each([
  ['a deck that fits', roomOf(6), 6, true],
  ['a deck chosen by hand', roomOf(6, { autoDeck: false }), 7, true],
  ['a room from before', roomOf(6, {}), 7, true],
  ['a running game', roomOf(6, { autoDeck: true }, 'night'), 7, true],
  ['someone else\'s room', roomOf(6), 7, false],
  ['no room', null, 0, false]
])('leaves %s alone', (_, room, players, isHost) => {
  follow(room, players, isHost);
  expect(saveDeck).not.toHaveBeenCalled();
});
