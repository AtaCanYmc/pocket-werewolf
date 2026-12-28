import type { ReactNode } from 'react';
import type { RoleId } from '@/types/game';
import Head from '@/woodcut/Head';
import RoleCut from '@/woodcut/RoleCut';
import type { CAST } from '../cast';
import { FONTS } from '../tokens';

export function Title({ children, size = 150 }: { children: ReactNode; size?: number }) {
  return (
    <h1 style={{ margin: 0, fontFamily: FONTS.display, fontSize: `${size}px`, fontWeight: 800, lineHeight: 0.95, textWrap: 'balance' }}>
      {children}
    </h1>
  );
}

/** A player that is a language model: a head of iron, cut like the others and seen from the front */
export const AiHead = ({ width }: { width: number }) => (
  <svg viewBox="0 0 112 106" width={width} height={Math.round((width * 106) / 112)} aria-hidden="true" style={{ display: 'block', flex: 'none' }}>
    <path fill="var(--ink)" d="M54 4h4v12h26v18h8v24h-8v18H66v10h16v20H30V86h16V76H28V58h-8V34h8V16h26z" />
    <circle cx="56" cy="6" r="6" fill="var(--red)" />
    <path fill="var(--paper)" d="M36 30h40v16H36zM38 58h36v3H38zM38 65h36v3H38zM36 92h40v3H36z" />
    <circle cx="46" cy="38" r="5" fill="var(--red)" />
    <circle cx="66" cy="38" r="5" fill="var(--red)" />
  </svg>
);

/** A head as wide as its box, because the game gives it a fixed size. */
export function BigHead({ who, width, isAlive = true }: { who: (typeof CAST)[number]; width: number; isAlive?: boolean }) {
  return (
    <div className="media-head" style={{ width: `${width}px`, height: `${Math.round((width * 106) / 112)}px`, flex: 'none' }}>
      <Head id={who.id} avatar="" isAlive={isAlive} />
    </div>
  );
}

export const RoleCard = ({ role, height, border = 8 }: { role: RoleId; height: number; border?: number }) => (
  <div className="media-role" style={{ width: `${Math.round((height * 330) / 460)}px`, height: `${height}px`, border: `${border}px solid var(--ink)`, boxSizing: 'border-box', overflow: 'hidden' }}>
    <RoleCut role={role} />
  </div>
);
