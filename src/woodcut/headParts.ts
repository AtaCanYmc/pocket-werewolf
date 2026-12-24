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

/** Lines cut into the headwear, as tiles of 12 by 12 */
export const CUTS: string[] = [
  '',
  'M0 3H12M0 9H12',
  'M3 0V12M9 0V12',
  'M-3 9L9 -3M3 15L15 3',
  'M0 6H12M6 0V12',
  'M4 4h4v4h-4z'
];

/** Marks on the face: `ink` adds to it, `cut` is carved out of it */
export const FACES: { ink?: string; cut?: string }[] = [
  {},
  // Beard
  { ink: 'M44 64L74 66L77 78L70 94L58 98L48 86Z', cut: 'M56 78L58 92M64 78L64 92M71 77L69 88' },
  // Spectacles
  { cut: 'M57 43a8 8 0 1 0 16 0a8 8 0 1 0-16 0M57 43L42 40' },
  // Earring
  { cut: 'M41 60a4 4 0 1 0 8 0a4 4 0 1 0-8 0' },
  // Lined cheek
  { cut: 'M50 56L62 60M49 63L61 66M50 70L60 72' }
];

/** The same for the same text on every phone (FNV-1a, then mixed so that every bit counts) */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 0x01000193);
  value = Math.imul(value ^ (value >>> 16), 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35);
  return (value ^ (value >>> 16)) >>> 0;
}

/** How a player looks to everyone, from what everyone knows. */
export function headLook(id: string, avatar: string) {
  const seed = hash(id);
  const chosen = AVATARS.indexOf(avatar);
  return {
    // Bots and avatars of newer versions have no headwear of their own
    headwear: HEADWEAR[chosen >= 0 ? chosen : seed % HEADWEAR.length],
    cut: CUTS[(seed >>> 8) % CUTS.length],
    face: FACES[(seed >>> 16) % FACES.length]
  };
}
