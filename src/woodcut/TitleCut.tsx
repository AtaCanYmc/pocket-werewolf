import { WOLF } from '@/woodcut/cuts';

const at = (n: number) => n.toFixed(1);

/** One push of the knife: pointed at both ends, widest just before the middle. */
function gouge(x: number, y: number, angle: number, length: number, width: number): string {
  const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
  const [mx, my] = [x + dx * length * 0.4, y + dy * length * 0.4];
  return `M${at(x)} ${at(y)}Q${at(mx - dy * width)} ${at(my + dx * width)} ${at(x + dx * length)} ${at(y + dy * length)}Q${at(mx + dy * width)} ${at(my - dx * width)} ${at(x)} ${at(y)}Z`;
}

const SUN = { x: 195, y: 190, r: 104 };

/** Long rays widen on their way out and short ones end in a point between them. They run far past the block, and end behind the hills. */
const RAYS = Array.from({ length: 52 }, (_, i) => {
  const angle = (i / 52) * 2 * Math.PI;
  const end = Math.min(1700, Math.sin(angle) > 0 ? 200 / Math.sin(angle) : Infinity);
  if (i % 2) return gouge(SUN.x + 120 * Math.cos(angle), SUN.y + 120 * Math.sin(angle), angle, i % 4 === 1 ? 66 : 44, 5);
  const corner = (radius: number, turn: number) => `${at(SUN.x + radius * Math.cos(angle + turn))} ${at(SUN.y + radius * Math.sin(angle + turn))}`;
  return `M${corner(119, 0)}L${corner(end, -0.014)}L${corner(end, 0.014)}Z`;
}).join('');

/** Nicks around the edge of the sun */
const RIM = Array.from({ length: 72 }, (_, i) => {
  const angle = (i / 72) * 2 * Math.PI;
  return gouge(SUN.x + 99 * Math.cos(angle), SUN.y + 99 * Math.sin(angle), angle + Math.PI, [15, 8, 11][i % 3], 1.8);
}).join('');

// The fur runs from the back of the head down the neck. In the coordinates of WOLF.
const FUR = Array.from({ length: 9 }, (_, row) => {
  const t = (row + 0.6) / 9;
  const nape = [(1 - t) ** 3 * 56 + 3 * (1 - t) ** 2 * t * 24 + 3 * (1 - t) * t * t * 8 + t ** 3 * 6, 78 + 122 * (0.35 * t + 0.65 * t * t)];
  const throat = [146 - 24 * Math.min(1, t * 1.8), 104 + 92 * t];
  return Array.from({ length: 6 }, (_, column) => {
    const across = (column + (row % 2 ? 0.75 : 0.35)) / 6.3;
    const x = nape[0] + (throat[0] - nape[0]) * across;
    const y = nape[1] + (throat[1] - nape[1]) * across;
    return y > 186 ? '' : gouge(x + 3, y, 2.25 - 0.62 * t - 0.25 * across, 17 - 5 * across, 3.6 - 1.4 * across);
  }).join('');
}).join('');

const FACE = [
  'M55 32L60 68L73 55Z', 'M109 24L95 55L114 60Z', // Ears
  'M126 95Q136 84 152 88Q142 98 126 95Z', // Eye
  'M206 107L215 106L224 118L218 126Q208 118 206 107Z', // Nose
  gouge(118, 83, -0.05, 34, 2.4), // Brow
  gouge(160, 97, 0.32, 34, 2.2), gouge(168, 108, 0.24, 28, 2), gouge(166, 119, 0.12, 30, 2), // Muzzle
  gouge(160, 134, 3.5, 26, 2.6), gouge(150, 152, 0.1, 34, 2) // Mouth and jaw
].join('');

const RIDGE = [[-1700, 398], [-1200, 382], [-760, 402], [-420, 378], [-210, 402], [-90, 384], [-5, 400], [36, 382], [92, 398], [150, 378], [226, 396], [296, 384], [400, 392], [520, 378], [700, 402], [980, 380], [1400, 402], [2000, 380]];

function ridgeAt(x: number): number {
  const next = RIDGE.findIndex(([end]) => end >= x);
  const [[x1, y1], [x2, y2]] = [RIDGE[next - 1], RIDGE[next]];
  return y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
}

/** A forest on both sides, as far as the widest screen shows */
const TREES = Array.from({ length: 190 }, (_, i) => {
  const x = -1690 + i * 19 + ((i * 7) % 9);
  if (x > 72 && x < 372) return '';
  const [foot, height] = [ridgeAt(x) + 5, 30 + ((i * 13) % 27)];
  const boughs = [0.42, 0.7, 1].map(part => {
    const [y, half] = [foot - height + height * part * 0.9, 3 + 7 * part];
    return `L${at(x + half)} ${at(y)}L${at(x + half * 0.45)} ${at(y - 1.5)}`;
  });
  const back = [1, 0.7, 0.42].map(part => {
    const [y, half] = [foot - height + height * part * 0.9, 3 + 7 * part];
    return `L${at(x - half * 0.45)} ${at(y - 1.5)}L${at(x - half)} ${at(y)}`;
  });
  return `M${at(x)} ${at(foot - height)}${boughs.join('')}L${at(x + 2)} ${at(foot)}L${at(x - 2)} ${at(foot)}${back.join('')}Z`;
}).join('');

/** The village under the jaws */
const HOUSES = 'M250 394V374L262 360L274 374V394ZM280 391V374L290 362L300 374V391ZM308 390V372L323 356L338 372V390ZM343 393V366H347V356L354 334L361 356V366H365V393Z';
const WINDOWS = 'M259 377H265V385H259ZM287 377H293V384H287ZM315 375H320V382H315ZM326 375H331V382H326ZM351 360H357V368H351Z';

const FIELDS = Array.from({ length: 150 }, (_, i) => {
  const x = -1680 + i * 24;
  return gouge(x, Math.min(409, ridgeAt(x) + 8 + (i % 3) * 4), 0.12 - (i % 2) * 0.2, 26 + (i % 4) * 6, 1.7);
}).join('');

/** The cover of the start page: the wolf over the sleeping village. */
export default function TitleCut() {
  return (
    <svg className="woodcut-cover" viewBox="20 40 350 372" aria-hidden="true">
      <path className="cut-ink woodcut-cover-rays" d={RAYS} />
      {/* It rises from behind the hills, and must not show below them */}
      <clipPath id="above-the-hills"><path d="M-1700 -2000H2000V400H-1700Z" /></clipPath>
      <g clipPath="url(#above-the-hills)">
        <g className="woodcut-cover-sun">
          <circle className="cut-red" cx={SUN.x} cy={SUN.y} r={SUN.r} />
          <path className="cut-paper" d={RIM} />
        </g>
      </g>
      <g className="woodcut-cover-wolf" transform="translate(70 176) scale(1.15)">
        <path className="cut-paper" stroke="var(--ink)" strokeWidth="4" d={WOLF} />
        <path className="cut-ink" d={FUR + FACE} />
        <circle className="cut-paper" cx="141" cy="90.5" r="2.6" />
      </g>
      <path className="cut-paper" d={`M${RIDGE.map(point => point.join(' ')).join('L')}V412H-1700Z`} />
      <path fill="none" stroke="var(--ink)" strokeWidth="4" d={`M${RIDGE.map(point => point.join(' ')).join('L')}`} />
      <path className="cut-ink" d={FIELDS} />
      <path className="cut-ink" stroke="var(--paper)" strokeWidth="3" paintOrder="stroke" d={TREES + HOUSES} />
      <path className="cut-paper" d={WINDOWS} />
    </svg>
  );
}
