/**
 * What ?utm_source= in a link may say, and what it counts as. Instagram may write "ig" in place
 * of what its link says. Used by src/utils/measure.ts, and by the website for its links to the game.
 */
export const SOURCES: [name: string, source: string][] = [
  ['instagram', 'instagram'],
  ['ig', 'instagram'],
  ['youtube', 'youtube'],
  ['tiktok', 'tiktok'],
  ['site', 'site']
];
