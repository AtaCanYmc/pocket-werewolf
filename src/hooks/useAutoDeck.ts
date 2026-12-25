import { useEffect } from 'react';
import { middleCount } from '@/config/houseRules';
import { RoleDeckItem, Room } from '@/types/game';
import { SMALLEST_TABLE, tableDeck } from '@/utils/deckBalance';
import { isSameDeck } from '@/utils/savedDecks';

/** Keeps the deck of a lobby at one role for each player. Only the host's phone does it, as only the host may change the deck. */
export function useAutoDeck(room: Room | null, playerCount: number, isHost: boolean, saveDeck: (deck: RoleDeckItem[]) => void) {
  useEffect(() => {
    if (!room || !isHost || playerCount === 0 || room.status !== 'lobby' || !room.settings?.autoDeck) return;
    const size = Math.max(SMALLEST_TABLE, playerCount + middleCount(room.settings));
    const deck = tableDeck(size, room.settings.mode);
    if (!isSameDeck(deck, room.deck ?? [])) saveDeck(deck);
  });
}
