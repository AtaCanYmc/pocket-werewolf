/** Woodcuts for the reels about New Year's Eve. Each one depends only on the frame, like everything in a video. */

const hand = (turns: number, length: number) => {
  const angle = turns * 2 * Math.PI;
  return `M200 200L${200 + Math.sin(angle) * length} ${200 - Math.cos(angle) * length}`;
};

/** A clock that shows some minutes before midnight, or midnight */
export function Clock({ minutesLeft }: { minutesLeft: number }) {
  return (
    <svg viewBox="0 0 400 400" width="760" height="760" aria-hidden="true">
      <circle cx="200" cy="200" r="184" fill="var(--paper)" stroke="var(--ink)" strokeWidth="14" />
      <circle cx="200" cy="200" r="166" fill="none" stroke="var(--ink)" strokeWidth="3" />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d="M200 44V74" stroke={i === 0 ? 'var(--red)' : 'var(--ink)'} strokeWidth={i % 3 === 0 ? 14 : 6} transform={`rotate(${i * 30} 200 200)`} />
      ))}
      <path d={hand(-minutesLeft / 720, 84)} stroke="var(--ink)" strokeWidth="18" />
      <path d={hand(-minutesLeft / 60, 128)} stroke="var(--red)" strokeWidth="10" />
      <circle cx="200" cy="200" r="16" fill="var(--ink)" />
    </svg>
  );
}

/** Between 0 and 1, always the same for the same number, so that every frame can be drawn on its own */
const scatter = (seed: number) => {
  const value = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return value - Math.floor(value);
};

/** Snow for the whole page. It falls in small jumps, as if printed again and again. */
export function Snow({ frame, width, height }: { frame: number; width: number; height: number }) {
  const step = Math.floor(frame / 3);
  return (
    <svg width={width} height={height} style={{ position: 'absolute', inset: 0 }} aria-hidden="true">
      {Array.from({ length: 46 }, (_, i) => {
        const size = 7 + (i % 4) * 4;
        const x = scatter(i) * width;
        const y = (scatter(i + 100) * height + step * (6 + scatter(i + 200) * 12)) % height;
        return (
          <path
            key={i}
            transform={`translate(${x} ${y})`}
            d={`M0 ${-size}V${size}M${-size * 0.87} ${-size / 2}L${size * 0.87} ${size / 2}M${-size * 0.87} ${size / 2}L${size * 0.87} ${-size / 2}`}
            stroke="var(--ink)"
            strokeWidth="4"
          />
        );
      })}
    </svg>
  );
}

/** Three rockets over the hills, which open in steps */
export function Fireworks({ frame }: { frame: number }) {
  const bursts = [{ x: 200, y: 130, r: 118, from: 0 }, { x: 78, y: 250, r: 70, from: 6 }, { x: 318, y: 262, r: 78, from: 12 }];
  return (
    <svg viewBox="0 0 400 400" width="856" height="856" aria-hidden="true">
      {bursts.map(({ x, y, r, from }, burst) => {
        const reach = r * Math.min(1, Math.max(0, Math.floor((frame - from) / 3) + 1) / 4);
        return reach > 0 && (
          <g key={from} transform={`translate(${x} ${y})`} stroke={burst === 0 ? 'var(--red)' : 'var(--ink)'} strokeWidth="6">
            {Array.from({ length: 16 }, (_, i) => (
              <path key={i} d={`M0 ${-reach * 0.3}V${-reach * (i % 2 ? 0.78 : 1)}`} transform={`rotate(${i * 22.5})`} />
            ))}
          </g>
        );
      })}
      <path d="M0 372L70 340L150 366L240 332L330 364L400 344V400H0Z" fill="var(--ink)" />
    </svg>
  );
}

/** A card of tombala, the Turkish bingo of New Year's Eve: three rows with five numbers each */
const TOMBALA = [
  [4, 0, 23, 0, 41, 58, 0, 76, 0],
  [0, 12, 0, 35, 0, 52, 67, 0, 88],
  [9, 0, 27, 39, 0, 0, 61, 0, 90],
];

export function TombalaCard({ covered }: { covered: number }) {
  const numbers = TOMBALA.flat().filter(Boolean);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(9, 92px)', border: '10px solid var(--ink)', transform: 'rotate(-3deg)' }}>
      {TOMBALA.flat().map((number, i) => (
        <div
          key={i}
          style={{
            position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', height: '150px',
            border: '3px solid var(--ink)', background: number ? 'var(--paper)' : 'var(--ink)', fontSize: '52px', fontWeight: 700,
          }}
        >
          {number || ''}
          {number > 0 && (numbers.indexOf(number) * 7) % 15 < covered && (
            <span style={{ position: 'absolute', width: '70px', height: '70px', borderRadius: '50%', background: 'var(--red)' }} />
          )}
        </div>
      ))}
    </div>
  );
}
