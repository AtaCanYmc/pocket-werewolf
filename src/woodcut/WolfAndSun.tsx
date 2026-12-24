const RAYS = Array.from({ length: 44 }, (_, i) => {
  const angle = (i / 44) * 2 * Math.PI;
  const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
  // Downward rays end behind the hills
  const end = Math.min(i % 2 ? 1600 : 176, dy > 0 ? 210 / dy : Infinity);
  return `M${(195 + 118 * dx).toFixed(1)} ${(190 + 118 * dy).toFixed(1)}L${(195 + end * dx).toFixed(1)} ${(190 + end * dy).toFixed(1)}`;
}).join('');

const HILLS = 'M-1700 404L-1200 380L-760 406L-420 376L-210 405L-90 384L-5 406L40 380L90 400L150 372L230 402L300 374L395 404L520 378L700 406L980 380L1400 406L2000 380';

/** The title picture, and without the wolf the sunrise. Rays and hills run far past the block, so it fills a screen of any width. */
export default function WolfAndSun({ hasWolf = true }: { hasWolf?: boolean }) {
  return (
    <svg className="woodcut-cover" viewBox="20 40 350 372" aria-hidden="true">
      <path fill="none" stroke="var(--ink)" strokeWidth="5" d={RAYS} />
      <circle fill={hasWolf ? 'var(--red)' : 'var(--ink)'} cx="195" cy="190" r="104" />
      <g fill="var(--paper)" stroke="var(--ink)">
        {hasWolf && <path strokeWidth="4" transform="translate(70 176) scale(1.15)" d="M6 200C8 142 24 100 56 78L50 18L84 58L112 8L122 66C150 76 172 98 214 106L224 118L216 130C196 136 176 134 160 134L170 142L180 137L184 146L196 141L198 152C184 164 160 164 142 160C130 172 128 184 130 200Z" />}
        <path stroke="none" d={`${HILLS}V412H-1700Z`} />
        <path fill="none" strokeWidth="5" d={HILLS} />
      </g>
    </svg>
  );
}
