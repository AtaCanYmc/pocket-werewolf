/**
 * Deterministic 4-step woodcut knife-stroke transition driven purely by frame number.
 * Mirrors @keyframes woodcut-cut (0.4s steps(4, end)) without CSS wall-clock drift.
 */
interface KnifeWipeProps {
  /** Local frame since the cut began. Transition runs over frames 0..durationFrames. */
  localFrame: number;
  durationFrames?: number;
  direction?: 'up' | 'down' | 'left' | 'right';
}

export function KnifeWipe({ localFrame, durationFrames = 12, direction = 'up' }: KnifeWipeProps) {
  if (localFrame < 0 || localFrame >= durationFrames) return null;

  const step = Math.min(3, Math.floor((localFrame / durationFrames) * 4));
  const pct = step * 25;

  let clipPath = `inset(0 0 ${pct}% 0)`;
  if (direction === 'down') clipPath = `inset(${pct}% 0 0 0)`;
  else if (direction === 'left') clipPath = `inset(0 ${pct}% 0 0)`;
  else if (direction === 'right') clipPath = `inset(0 0 0 ${pct}%)`;

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 30,
        background: 'var(--ink)',
        clipPath,
        pointerEvents: 'none',
      }}
    />
  );
}
