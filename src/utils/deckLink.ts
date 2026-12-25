import { ROLES } from '@/config/roles';
import { RoleDeckItem, RoleId } from '@/types/game';
import { appUrl } from '@/utils/joinUrl';
import { MAX_DECK_NAME, NamedDeck, sizeOf } from '@/utils/savedDecks';

const MAX_CARDS = 40;

/** A link that opens the menu with this deck, such as ?deck=Werewolf.2-Seer.1&name=Friday */
export function deckUrl({ name, deck }: NamedDeck): string {
  const params = new URLSearchParams({ deck: deck.map(item => `${item.role}.${item.count}`).join('-') });
  if (name) params.set('name', name);
  return `${appUrl()}/?${params}`;
}

/** The deck in the address of this page. Anyone can write such a link, so a deck that is not whole counts as none. */
export function deckFromUrl(): NamedDeck | null {
  const params = new URLSearchParams(window.location.search);
  const deck: RoleDeckItem[] = [];
  for (const part of params.get('deck')?.split('-') ?? []) {
    const [, role, count] = /^([A-Za-z]+)\.(\d{1,2})$/.exec(part) ?? [];
    if (!Object.hasOwn(ROLES, role ?? '') || Number(count) < 1 || deck.some(item => item.role === role)) return null;
    deck.push({ role: role as RoleId, count: Number(count) });
  }
  if (deck.length === 0 || sizeOf(deck) > MAX_CARDS) return null;
  return { name: (params.get('name') ?? '').trim().slice(0, MAX_DECK_NAME), deck };
}

/** Takes the deck out of the address, so that it does not come back with the next visit to the menu. */
export function forgetDeckLink(): void {
  const url = new URL(window.location.href);
  url.searchParams.delete('deck');
  url.searchParams.delete('name');
  window.history.replaceState({}, '', url);
}
