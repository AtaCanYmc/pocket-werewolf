import { memo, useId } from 'react';
import { headLook } from '@/woodcut/headParts';

/** Only what the whole village may see. Never pass a player object: it can hold a role. */
interface HeadProps {
  id: string;
  avatar: string;
  isAlive: boolean;
}

/** A player as a carved profile. Put the name next to it: the picture is hidden from screen readers. */
function Head({ id, avatar, isAlive }: HeadProps) {
  const patternId = useId();
  const { headwear, cut, face } = headLook(id, avatar);
  return (
    <svg className="woodcut-head" viewBox="0 -8 112 106" aria-hidden="true" data-dead={isAlive ? undefined : ''}>
      <defs>
        <pattern id={patternId} width="12" height="12" patternUnits="userSpaceOnUse">
          <path fill="none" stroke="var(--paper)" strokeWidth="2.5" d={cut} />
        </pattern>
      </defs>
      <path fill="currentColor" d="M36 60C28 40 38 20 56 20C69 20 75 29 75 39L85 52L76 56L78 61L73 63L75 69C73 78 65 80 59 78L62 98L32 98Z" />
      {face.ink && <path fill="currentColor" d={face.ink} />}
      <path fill="var(--paper)" d="M58 43Q65 37 72 42Q65 47 58 43Z" />
      <circle fill="currentColor" cx="66.5" cy="42" r="2" />
      {face.cut && <path fill="none" stroke="var(--paper)" strokeWidth="2.5" d={face.cut} />}
      <path fill="currentColor" stroke="var(--paper)" strokeWidth="3" strokeLinejoin="round" d={headwear} />
      <path fill={`url(#${patternId})`} d={headwear} />
      {!isAlive && <path className="woodcut-strike" d="M14 92L98 4M14 4L98 92" />}
    </svg>
  );
}

export default memo(Head);
