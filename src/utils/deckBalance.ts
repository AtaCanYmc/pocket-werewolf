import { ROLES } from '@/config/roles';
import { GameMode, RoleDeckItem, RoleId } from '@/types/game';

type Weights = { BASE: number; LOG_SIZE: number } & Record<Exclude<RoleId, 'Villager'>, number>;

/**
 * How much each role helps the village, from tens of thousands of games between
 * normal bots. Fitted by scripts/simulate-decks.mjs; run it again for both modes
 * after a rule change.
 */
const WEIGHTS: Record<GameMode, Weights> = {
  classic: {
    BASE: -1.82,
    LOG_SIZE: 1.24,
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
  },
  // Catching a single evil player is enough here, so more of them help the village
  one_night: {
    BASE: 0.01,
    LOG_SIZE: -0.99,
    Werewolf: 0.79,
    Sorceress: 1.91,
    BlindMinion: 2.1,
    KnowingMinion: 1.45,
    DreamWolf: 1.93,
    Seer: 1.31,
    Doctor: -0.05,
    Witch: -0.09,
    Hunter: 0.83,
    Bodyguard: 0.01,
    Mayor: 0.76,
    Jester: 0.62,
    Survivor: -0.05
  }
};

export type DeckVerdict = 'wolves' | 'balanced' | 'village';

const sizeOf = (deck: RoleDeckItem[]) => deck.reduce((sum, item) => sum + item.count, 0);
const evilIn = (deck: RoleDeckItem[]) => sizeOf(deck.filter(item => ROLES[item.role].team === 'evil'));

/**
 * More evil players than the simulated decks had. In a classic game the wolves win
 * with those anyway, but the One Night weights would favor the village.
 */
const isTooEvil = (deck: RoleDeckItem[], mode: GameMode) =>
  mode === 'one_night' && evilIn(deck) > Math.max(1, Math.round(sizeOf(deck) * 0.4));

/** The share of bot games that the village wins against the wolves with this deck. */
export function villageChance(deck: RoleDeckItem[], mode: GameMode = 'classic'): number {
  const size = sizeOf(deck);
  const evil = evilIn(deck);
  // The first kill would already leave the evil team in the majority. The weights
  // describe games with a vote, so they do not see this.
  if (mode === 'classic' && evil >= size - evil - 1) return 0;
  const weights = WEIGHTS[mode];
  const score = deck.reduce(
    (sum, { role, count }) => sum + (role === 'Villager' ? 0 : (weights[role] ?? 0) * count / Math.sqrt(size)),
    weights.BASE + weights.LOG_SIZE * Math.log(size)
  );
  return 1 / (1 + Math.exp(-score));
}

/** Null when the simulation says nothing about the deck. */
export function judgeDeck(deck: RoleDeckItem[], mode: GameMode = 'classic'): DeckVerdict | null {
  const size = sizeOf(deck);
  if (size < 4 || size > 14 || !deck.some(item => item.role === 'Werewolf' && item.count > 0)) return null;
  if (isTooEvil(deck, mode)) return null;
  const chance = villageChance(deck, mode);
  return chance < 0.35 ? 'wolves' : chance > 0.65 ? 'village' : 'balanced';
}

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

/** A random deck for this many players that gives both sides a fair chance. */
export function surpriseDeck(size: number, mode: GameMode = 'classic'): RoleDeckItem[] {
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
    if (sizeOf(deck) !== size || isTooEvil(deck, mode)) continue;
    const distance = Math.abs(villageChance(deck, mode) - 0.5);
    if (distance < bestDistance) [best, bestDistance] = [deck, distance];
  }
  return best;
}
