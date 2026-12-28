import { RoleDeckItem, RoomSettings } from '@/types/game';
import { createLocalStore } from '@/utils/localStore';

export interface NamedDeck {
  name: string;
  deck: RoleDeckItem[];
}

/** What a link carries: a deck, and the rules if they are not the usual ones. */
export interface SharedDeck extends NamedDeck {
  rules?: RoomSettings;
}

export const MAX_DECKS = 12;
export const MAX_DECK_NAME = 30;

/** The decks a host keeps in this browser. */
export const savedDecks = createLocalStore<{ decks: NamedDeck[] }>('PW_DECKS', { decks: [] });

export const sizeOf = (deck: RoleDeckItem[]) => deck.reduce((sum, item) => sum + item.count, 0);

export const isSameDeck = (a: RoleDeckItem[], b: RoleDeckItem[]) =>
  a.length === b.length && sizeOf(a) === sizeOf(b) && a.every(item => b.some(other => other.role === item.role && other.count === item.count));
