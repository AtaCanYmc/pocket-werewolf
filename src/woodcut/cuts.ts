import { Team } from '@/types/game';

// Cuts that a page and the picture to share have in common

export const RAYS = Array.from({ length: 44 }, (_, i) => {
  const angle = (i / 44) * 2 * Math.PI;
  const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
  // Downward rays end behind the hills
  const end = Math.min(i % 2 ? 1600 : 176, dy > 0 ? 210 / dy : Infinity);
  return `M${(195 + 118 * dx).toFixed(1)} ${(190 + 118 * dy).toFixed(1)}L${(195 + end * dx).toFixed(1)} ${(190 + end * dy).toFixed(1)}`;
}).join('');

export const HILLS = 'M-1700 404L-1200 380L-760 406L-420 376L-210 405L-90 384L-5 406L40 380L90 400L150 372L230 402L300 374L395 404L520 378L700 406L980 380L1400 406L2000 380';

/** Drawn moved by 70, 176 and enlarged by 1.15 */
export const WOLF = 'M6 200C8 142 24 100 56 78L50 18L84 58L112 8L122 66C150 76 172 98 214 106L224 118L216 130C196 136 176 134 160 134L170 142L180 137L184 146L196 141L198 152C184 164 160 164 142 160C130 172 128 184 130 200Z';

/** A tooth for the pack, a roof for the village, a bell for those who play alone */
export const FACTION_MARKS: Record<Team, string> = {
  evil: 'M3 3H21L12 22Z',
  good: 'M12 2L23 13H19V22H5V13H1Z',
  neutral: 'M12 1L14 4Q20 6 20 13L22 18H2L4 13Q4 6 10 4ZM9 20H15L12 23Z'
};
