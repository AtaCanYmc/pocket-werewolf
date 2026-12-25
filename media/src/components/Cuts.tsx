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
