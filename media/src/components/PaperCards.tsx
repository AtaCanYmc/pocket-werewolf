import type { CSSProperties } from 'react';
import { ROLES } from '@/config/roles';
import tr from '@/i18n/locales/tr';
import type { RoleId } from '@/types/game';
import { FACTION_MARKS } from '@/woodcut/cuts';
import RoleCut from '@/woodcut/RoleCut';
import WolfAndSun from '@/woodcut/WolfAndSun';
import { FONTS } from '../tokens';

/** A paper card of the website's page with cards to print (site/CardsPage.tsx), in its proportions of 63 x 88 mm */
export function PaperCard({ role, width, turn = 0 }: { role: RoleId; width: number; turn?: number }) {
  const mm = width / 63;
  const { name, desc } = (tr.roles as unknown as Record<RoleId, { name: string; desc: string }>)[role];
  return (
    <div style={{ ...PAPER, boxSizing: 'border-box', flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', width: `${width}px`, height: `${88 * mm}px`, padding: `${4 * mm}px ${3.5 * mm}px`, border: '3px solid #16211f', textAlign: 'center', transform: `rotate(${turn}deg)` }}>
      <div className="media-role" style={{ flex: 'none', width: `${37 * mm}px`, height: `${52 * mm}px` }}><RoleCut role={role} /></div>
      <p style={{ display: 'flex', alignItems: 'center', gap: `${1.5 * mm}px`, margin: `${2 * mm}px 0 ${mm}px`, fontFamily: FONTS.display, fontSize: `${5.6 * mm}px`, fontWeight: 800, lineHeight: 1 }}>
        <svg viewBox="0 0 24 24" width={4 * mm} height={4 * mm} aria-hidden="true"><path fill="currentColor" d={FACTION_MARKS[ROLES[role].team]} /></svg>
        {name}
      </p>
      <p style={{ margin: 0, fontFamily: FONTS.body, fontSize: `${2.9 * mm}px`, lineHeight: 1.25, textWrap: 'balance' }}>{desc}</p>
    </div>
  );
}

const PAPER = { '--ink': '#000', '--paper': '#fff', '--red': '#a3231f', background: '#fff', color: '#000' } as CSSProperties;

export const CardBack = ({ width, turn = 0 }: { width: number; turn?: number }) => (
  <div className="media-cover" style={{ ...PAPER, boxSizing: 'border-box', flex: 'none', width: `${width}px`, height: `${(width * 88) / 63}px`, padding: `${width / 16}px`, border: '3px solid #16211f', overflow: 'hidden', transform: `rotate(${turn}deg)` }}><WolfAndSun /></div>
);

/** The first page that the website prints */
export const CardSheet = ({ card }: { card: number }) => (
  <div style={{ background: '#fff', border: '6px solid var(--ink)', padding: '20px', display: 'grid', gridTemplateColumns: `repeat(3, ${card}px)` }}>
    {(Object.keys(ROLES) as RoleId[]).slice(0, 9).map(role => <PaperCard key={role} role={role} width={card} />)}
  </div>
);
