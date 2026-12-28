import { ROLES } from '@/config/roles';
import { playerStats, readStats } from '@/utils/playerStats';
import { MAX_DECK_NAME, MAX_DECKS, NamedDeck, savedDecks } from '@/utils/savedDecks';
import { AVATARS } from '@/utils/session';

export const OLD_ADDRESS_MARK = '#from-old-address=';
const LANGUAGES = ['tr', 'en', 'de', 'fr'];

const isDeck = (value: unknown): value is NamedDeck => {
  const { name, deck } = (value ?? {}) as Partial<NamedDeck>;
  if (typeof name !== 'string' || name.length > MAX_DECK_NAME || !Array.isArray(deck) || deck.length === 0) return false;
  const seen = new Set<string>();
  let total = 0;
  for (const item of deck) {
    if (!item || !Object.hasOwn(ROLES, item.role ?? '') || !Number.isInteger(item.count) || item.count <= 0 || item.count > 40) return false;
    if (seen.has(item.role)) return false;
    seen.add(item.role);
    total += item.count;
  }
  return total <= 40;
};

/**
 * A browser keeps what it stores for each address. src/utils/departure.ts hands it over from the
 * old one behind the #, which no server sees. Anyone can write such a
 * link, so it only fills what is still empty here, and never the address of a server.
 */
export function unpackArrival(): void {
  const { hash, pathname, search } = window.location;
  if (!hash.startsWith(OLD_ADDRESS_MARK)) return;
  window.history.replaceState({}, '', pathname + search);
  try {
    const luggage = JSON.parse(decodeURIComponent(hash.slice(OLD_ADDRESS_MARK.length))) as Record<string, unknown>;
    const keep = (key: string, value: unknown, isValid: (text: string) => boolean) => {
      if (localStorage.getItem(key) === null && typeof value === 'string' && isValid(value)) localStorage.setItem(key, value);
    };
    keep('PW_LANGUAGE', luggage.language, text => LANGUAGES.includes(text));
    keep('PW_PLAYER_NAME', luggage.name, text => text.trim().length > 0 && text.length <= 20);
    keep('PW_PLAYER_AVATAR', luggage.avatar, text => AVATARS.includes(text));

    const stats = readStats(luggage.stats);
    if (stats && stats.played > 0 && playerStats.get().played === 0) playerStats.replace(stats);

    const decks = Array.isArray(luggage.decks) ? luggage.decks.filter(isDeck).slice(0, MAX_DECKS) : [];
    if (decks.length > 0 && savedDecks.get().decks.length === 0) savedDecks.set({ decks });
  } catch {
    // Not a link that the old address made
  }
}
