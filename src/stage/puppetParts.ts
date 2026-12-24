import { AVATARS } from '@/utils/session';

/**
 * Headwear in the order of AVATARS, so profiles saved with an emoji keep a look of
 * their own. Drawn on a head that spans x 35 to 78 and y 20 to 80, facing right.
 * Nothing here may look like a role: no jester's cap, no witch's hat, no crown.
 */
export const HEADWEAR: string[] = [
  // Fur cap
  'M30 40L26 34L31 30L25 23L32 20L29 11L38 12L40 3L49 7L56 1L62 8L71 5L73 14L81 17L77 24L83 30L77 34L76 39C62 31 46 32 30 40Z',
  // Knitted cap that hangs to the back
  'M36 38C34 24 26 28 21 40L25 48A6 6 0 1 1 14 48L15 38C16 18 34 4 56 8C73 11 80 21 79 33L78 38C64 31 48 31 36 38Z',
  // Swept-back hair
  'M34 62C24 52 20 32 30 18C42 6 66 6 78 22L79 34C70 28 66 24 60 24C62 32 54 38 48 38C46 48 42 58 34 62Z',
  // Brimmed hat
  'M14 36C30 26 36 28 40 26L44 6L68 5L73 25C82 25 92 28 100 34C76 40 38 42 14 36Z',
  // Straw hat
  'M4 40C22 30 32 27 38 24C42 10 68 8 74 23C84 26 98 32 110 40C78 34 38 34 4 40Z',
  // Round helmet with a cheek guard
  'M33 62C24 36 32 8 56 6C76 6 84 20 82 35L66 33L60 40L58 62L48 66Z',
  // Head scarf
  'M34 92C22 70 22 22 54 14C72 11 80 22 78 36C62 26 50 42 50 58C50 74 46 86 34 92ZM34 80L16 98L30 98Z',
  // Hood
  'M22 88C14 50 22 10 58 8C74 8 82 20 80 34C66 24 48 34 46 56C45 72 46 80 48 88Z',
  // Bun
  'M34 58C26 44 30 20 52 16C70 13 78 24 77 37C64 30 48 32 44 60ZM34 26A12 12 0 1 1 22 12A12 12 0 0 1 34 26Z',
  // Cap with a feather
  'M32 40C28 24 36 14 50 13C38 6 26 4 14 -6C34 -8 52 -2 60 12C74 14 80 22 81 31L90 36L78 39C64 33 46 34 32 40Z',
  // Curls
  'M36 66A9 9 0 0 1 26 52A10 10 0 0 1 24 36A10 10 0 0 1 32 21A11 11 0 0 1 48 11A11 11 0 0 1 66 12A10 10 0 0 1 79 24A7 7 0 0 1 77 36C66 30 54 34 50 42C48 52 44 62 36 66Z',
  // Flat cap
  'M30 40C26 20 44 9 62 12C76 14 82 22 82 32L97 38L79 41C64 34 46 34 30 40Z'
];

/** Cut-outs in the coat that let the lamp through */
export const COATS: string[] = [
  'M44.4 104a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0-7.2 0M46.4 118a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0-7.2 0M47.4 132a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0-7.2 0M26 140l6-9 6 9-6 9zM64 140l6-9 6 9-6 9z',
  'M30 112h36v4H30zM27 126h44v4H27zM24 140h52v4H24z',
  'M48 98l7 11-7 11-7-11zM48 126l7 11-7 11-7-11zM27 136a3 3 0 1 0 6 0a3 3 0 1 0-6 0M64 136a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  'M34 100q14 12 28 0l1 5q-15 12-30 0zM30 116q18 13 36 0l1 5q-19 13-38 0zM27 133q21 14 43 0l1 5q-22 14-45 0z',
  'M46 98h5v48h-5zM30 120l10 4v5l-10-4zM68 120l-10 4v5l10-4zM27 136l13 4v5l-13-4zM71 136l-13 4v5l13-4z',
  'M48 104l3 8 8 1-6 6 2 8-7-4-7 4 2-8-6-6 8-1zM28 142l4-6 4 6-4 6zM46 142l4-6 4 6-4 6zM64 142l4-6 4 6-4 6z'
];

/** Dyed leather. Red is left out: it marks a choice. */
export const DYES: string[] = ['#1f6f63', '#c2571a', '#33508f', '#7c3a7a', '#5d6b1e', '#9a5a2e', '#2f7d92', '#a34a72'];

/** The same for the same text on every phone (FNV-1a, then mixed so that every bit counts) */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 0x01000193);
  value = Math.imul(value ^ (value >>> 16), 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35);
  return (value ^ (value >>> 16)) >>> 0;
}

/** How a player looks to everyone, from what everyone knows. */
export function puppetLook(id: string, avatar: string) {
  const seed = hash(id);
  const chosen = AVATARS.indexOf(avatar);
  return {
    // Bots and avatars of newer versions have no headwear of their own
    headwear: HEADWEAR[chosen >= 0 ? chosen : seed % HEADWEAR.length],
    coat: COATS[(seed >>> 8) % COATS.length],
    dye: DYES[(seed >>> 16) % DYES.length]
  };
}
