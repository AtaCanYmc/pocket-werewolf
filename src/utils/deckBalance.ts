import { DEFAULT_PRESETS, ROLES } from '@/config/roles';
import type { GameMode, RoleDeckItem, RoleId } from '@/types/game';

type Weights = { BASE: number; LOG_SIZE: number } & Record<Exclude<RoleId, 'Villager'>, number>;

/**
 * How much each role helps the village, from tens of thousands of games between
 * normal bots. Fitted by scripts/simulate-decks.mjs; run it again for both modes
 * after a rule change. The Medium has no weight, because dead bots do not write.
 * A win of the White Wolf counts as one of the wolves. Games that the Serial Killer
 * wins do not count for either side.
 */
const WEIGHTS: Record<GameMode, Weights> = {
  classic: {
    BASE: -2.02,
    LOG_SIZE: 1.31,
    Werewolf: -2.51,
    Sorceress: -2.16,
    BlindMinion: -2.01,
    KnowingMinion: -2.24,
    DreamWolf: -2.83,
    ShadowWolf: -3.21,
    AlphaWolf: -3.88,
    WhiteWolf: -1.14,
    Seer: 1.84,
    Doctor: 0.42,
    Witch: 0.69,
    Hunter: 0.45,
    Bodyguard: 0.11,
    Mayor: 0.89,
    Medium: 0,
    Cupid: -0.1,
    Jester: 0.4,
    Survivor: 0.03,
    SerialKiller: -0.54,
    Jailer: 0.39
  },
  // Catching a single evil player is enough here, so more of them help the village
  one_night: {
    BASE: -0.29,
    LOG_SIZE: -0.85,
    Werewolf: 0.77,
    Sorceress: 1.85,
    BlindMinion: 2.12,
    KnowingMinion: 1.44,
    DreamWolf: 1.97,
    ShadowWolf: 0.59,
    AlphaWolf: 0.35,
    Seer: 1.11,
    Doctor: -0.1,
    Witch: -0.11,
    Hunter: 0.74,
    Bodyguard: 0.05,
    Mayor: 0.9,
    Medium: 0,
    Cupid: 0.65,
    Jester: 0.66,
    Survivor: -0.21,
    // Not part of this mode
    SerialKiller: 0,
    Jailer: 0,
    WhiteWolf: 0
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

/** The database does not start a One Night game with one of these. */
const MORE_NIGHTS: RoleId[] = ['SerialKiller', 'Jailer', 'WhiteWolf'];

export const needsMoreNights = (deck: RoleDeckItem[], mode: GameMode = 'classic') =>
  mode === 'one_night' && deck.some(item => MORE_NIGHTS.includes(item.role) && item.count > 0);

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
  if (isTooEvil(deck, mode) || needsMoreNights(deck, mode)) return null;
  const chance = villageChance(deck, mode);
  return chance < 0.35 ? 'wolves' : chance > 0.65 ? 'village' : 'balanced';
}

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

/** A random deck for this many players that gives both sides a fair chance. */
export function surpriseDeck(size: number, mode: GameMode = 'classic'): RoleDeckItem[] {
  const special = Object.values(ROLES).filter(role => role.id !== 'Villager' && role.id !== 'Werewolf'
    // Two threats at once are too much for a small table
    && (size >= 7 || (role.id !== 'SerialKiller' && role.id !== 'WhiteWolf'))
    && (mode === 'classic' || !MORE_NIGHTS.includes(role.id)));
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

/** Fewer do not make a fair game: the first kill would decide it. */
export const SMALLEST_TABLE = 4;

/** The most useful first */
const FAMILIAR: Record<GameMode, RoleId[]> = {
  classic: ['Seer', 'Doctor', 'Hunter', 'Witch', 'Bodyguard', 'Mayor'],
  one_night: ['Seer', 'Hunter', 'Mayor', 'Doctor', 'Bodyguard', 'Witch']
};
const MINIONS: RoleId[] = ['KnowingMinion', 'BlindMinion'];

/**
 * Which villageChance() to look for. Bots won more often as the village than it says when
 * they played the decks below, and most of all at large classic tables.
 */
const aimFor = (size: number, mode: GameMode) =>
  size <= 6 ? 0.5 : mode === 'one_night' ? 0.47 : size <= 12 ? 0.43 : size <= 14 ? 0.39 : 0.28;

/**
 * The deck for this many players when nobody chooses one: always the same for the same
 * number, fair for both sides, and made of roles that are easy to explain.
 */
export function tableDeck(size: number, mode: GameMode = 'classic'): RoleDeckItem[] {
  const preset = DEFAULT_PRESETS.find(({ minPlayers }) => minPlayers === size);
  if (preset && mode === 'classic') return preset.deck;

  const candidates: { deck: RoleDeckItem[]; unfairness: number; plainness: number }[] = [];
  // About a quarter of the table is evil
  for (let evil = Math.max(1, Math.floor(size / 5)); evil <= Math.ceil(size / 3); evil++) {
    for (let minions = 0; minions <= MINIONS.length && minions < evil; minions++) {
      for (let special = 1; special <= FAMILIAR[mode].length && evil + special < size; special++) {
        const deck: RoleDeckItem[] = [
          { role: 'Werewolf', count: evil - minions },
          ...[...MINIONS.slice(0, minions), ...FAMILIAR[mode].slice(0, special)].map(role => ({ role, count: 1 })),
          { role: 'Villager', count: size - evil - special }
        ];
        if (isTooEvil(deck, mode)) continue;
        candidates.push({ deck, unfairness: Math.abs(villageChance(deck, mode) - aimFor(size, mode)), plainness: Math.abs(special - size / 2) });
      }
    }
  }
  // Of the fair ones, the one in which about half of the players have something special to do
  const isFair = (candidate: typeof candidates[number]) => candidate.unfairness <= 0.04;
  candidates.sort((a, b) => Number(isFair(b)) - Number(isFair(a))
    || (isFair(a) ? a.plainness - b.plainness : 0) || a.unfairness - b.unfairness);
  return candidates[0]?.deck ?? [];
}
