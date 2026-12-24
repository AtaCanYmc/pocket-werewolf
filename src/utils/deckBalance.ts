import { ROLES } from '@/config/roles';
import { RoleDeckItem, RoleId } from '@/types/game';

/**
 * How much each role helps the village, from tens of thousands of classic games
 * between normal bots. Fitted by scripts/simulate-decks.mjs; run it again after a
 * rule change.
 */
const BASE = -1.82;
const LOG_SIZE = 1.24;
const WEIGHTS: Record<Exclude<RoleId, 'Villager'>, number> = {
  Werewolf: -2.42,
  Sorceress: -2.48,
  BlindMinion: -2.18,
  KnowingMinion: -2.19,
  DreamWolf: -2.93,
  Seer: 1.82,
  Doctor: 0.48,
  Witch: 0.73,
  Hunter: 0.55,
  Bodyguard: 0.04,
  Mayor: 0.79,
  Jester: 0.43,
  Survivor: -0.1
};

export type DeckVerdict = 'wolves' | 'balanced' | 'village';

const sizeOf = (deck: RoleDeckItem[]) => deck.reduce((sum, item) => sum + item.count, 0);

/** The share of bot games that the village wins against the wolves with this deck. */
export function villageChance(deck: RoleDeckItem[]): number {
  const size = sizeOf(deck);
  const evil = sizeOf(deck.filter(item => ROLES[item.role].team === 'evil'));
  // The first kill would already leave the evil team in the majority. The weights
  // describe games with a vote, so they do not see this.
  if (evil >= size - evil - 1) return 0;
  const score = deck.reduce(
    (sum, { role, count }) => sum + (role === 'Villager' ? 0 : (WEIGHTS[role] ?? 0) * count / Math.sqrt(size)),
    BASE + LOG_SIZE * Math.log(size)
  );
  return 1 / (1 + Math.exp(-score));
}

/** Null when the simulation says nothing about the deck. */
export function judgeDeck(deck: RoleDeckItem[]): DeckVerdict | null {
  const size = sizeOf(deck);
  if (size < 4 || size > 14 || !deck.some(item => item.role === 'Werewolf' && item.count > 0)) return null;
  const chance = villageChance(deck);
  return chance < 0.35 ? 'wolves' : chance > 0.65 ? 'village' : 'balanced';
}

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

/** A random deck for this many players that gives both sides a fair chance. */
export function surpriseDeck(size: number): RoleDeckItem[] {
  const special = Object.values(ROLES).filter(role => role.id !== 'Villager' && role.id !== 'Werewolf');
  let best: RoleDeckItem[] = [];
  let bestDistance = Infinity;
  for (let attempt = 0; attempt < 200 && bestDistance > 0.08; attempt++) {
    const counts = new Map<RoleId, number>([['Werewolf', 1]]);
    const add = (role: RoleId) => counts.set(role, (counts.get(role) ?? 0) + 1);
    if (size >= 7) add(pick<RoleId>(['Werewolf', 'DreamWolf']));
    if (size >= 12) add('Werewolf');
    // Each special role at most once, so that a role claim means something
    const pool = special.filter(role => !counts.has(role.id)).sort(() => Math.random() - 0.5);
    const specials = Math.ceil((size - counts.size) * (0.5 + Math.random() * 0.4));
    pool.slice(0, specials).forEach(role => add(role.id));
    while ([...counts.values()].reduce((a, b) => a + b, 0) < size) add('Villager');
    const deck = [...counts].map(([role, count]) => ({ role, count }));
    if (sizeOf(deck) !== size) continue;
    const distance = Math.abs(villageChance(deck) - 0.5);
    if (distance < bestDistance) [best, bestDistance] = [deck, distance];
  }
  return best;
}
