/**
 * What ?utm_source= in a link may say, and what it counts as. Instagram may write "ig" in place
 * of what its link says. Used by src/utils/measure.ts, and by the website for its links to the game.
 */
export const SOURCES: [name: string, source: string][] = [
  ['instagram', 'instagram'],
  ['ig', 'instagram'],
  ['youtube', 'youtube'],
  ['tiktok', 'tiktok'],
  ['x', 'x'],
  ['linkedin', 'linkedin'],
  ['site', 'site']
];

/**
 * Short links such as /ig, on the game and on the website, and the source each one stands for.
 * The game's are also in public/_redirects and in navigateFallbackDenylist of vite.config.js.
 */
export const SHORT_LINKS: [path: string, source: string][] = [
  ['ig', 'instagram'],
  ['tt', 'tiktok'],
  ['yt', 'youtube'],
  ['x', 'x'],
  ['ln', 'linkedin']
];
