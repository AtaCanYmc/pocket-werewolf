import { HILLS, RAYS, WOLF } from '@/woodcut/cuts';

/** The title picture, and without the wolf the sunrise. Rays and hills run far past the block, so it fills a screen of any width. */
export default function WolfAndSun({ hasWolf = true }: { hasWolf?: boolean }) {
  return (
    <svg className="woodcut-cover" viewBox="20 40 350 372" aria-hidden="true">
      <path fill="none" stroke="var(--ink)" strokeWidth="5" d={RAYS} />
      <circle fill={hasWolf ? 'var(--red)' : 'var(--ink)'} cx="195" cy="190" r="104" />
      <g fill="var(--paper)" stroke="var(--ink)">
        {hasWolf && <path strokeWidth="4" transform="translate(70 176) scale(1.15)" d={WOLF} />}
        <path stroke="none" d={`${HILLS}V2000H-1700Z`} />
        <path fill="none" strokeWidth="5" d={HILLS} />
      </g>
    </svg>
  );
}
