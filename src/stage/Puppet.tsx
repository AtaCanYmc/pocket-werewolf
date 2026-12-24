import { memo } from 'react';
import { puppetLook } from '@/stage/puppetParts';

/** Only what the whole village may see. Never pass a player object: it can hold a role. */
interface PuppetProps {
  id: string;
  avatar: string;
  isAlive: boolean;
  /** Looks to the left */
  isMirrored?: boolean;
}

/** A player as a leather shadow puppet. Put the name next to it: the picture is hidden from screen readers. */
function Puppet({ id, avatar, isAlive, isMirrored = false }: PuppetProps) {
  const { headwear, coat, dye } = puppetLook(id, avatar);
  return (
    <svg className="puppet" viewBox="0 -12 112 172" aria-hidden="true" data-fallen={isAlive ? undefined : ''}>
      <g transform={isMirrored ? 'translate(112 0) scale(-1 1)' : undefined}>
        <path fill="var(--figure)" d="M33 82C20 92 14 118 11 160L87 160C85 122 78 94 62 82Z" />
        <path fill={dye} opacity=".85" d="M37 88C27 96 21 120 18 154L80 154C77 122 71 98 59 88Z" />
        <path fill="var(--cloth)" d={coat} />
        <path fill="var(--figure)" d="M36 60C28 40 38 20 56 20C69 20 75 29 75 39L85 52L76 56L78 61L73 63L75 69C73 78 65 80 59 78L60 90L36 90Z" />
        <path fill="var(--cloth)" d="M58 43Q65 37 72 42Q65 47 58 43Z" />
        <circle fill="var(--figure)" cx="66.5" cy="42" r="2" />
        <path fill={dye} stroke="var(--figure)" strokeWidth="4" strokeLinejoin="round" d={headwear} />
        <path fill="var(--figure)" d="M58 94C70 96 82 108 93 116L99 113L98 122L90 125C76 121 62 114 54 105Z" />
        <circle fill="var(--cloth)" cx="58" cy="99" r="2.5" />
      </g>
    </svg>
  );
}

export default memo(Puppet);
