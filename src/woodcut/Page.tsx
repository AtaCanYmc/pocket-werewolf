import { ReactNode } from 'react';
import { RoomStatus } from '@/types/game';
import '@/woodcut/woodcut.css';

interface PageProps {
  /** Decides whether the page is dark ink on pale paper or the reverse. Without a room it is the menu. */
  phase?: RoomStatus | 'menu';
  children: ReactNode;
  /** Buttons at the bottom, always visible and within reach of a thumb */
  actions?: ReactNode;
}

/** A page of the village's almanac. Every screen is one. */
export default function Page({ phase = 'menu', children, actions }: PageProps) {
  return (
    <div className="woodcut" data-phase={phase}>
      <div className="woodcut-body">{children}</div>
      {actions && <div className="woodcut-actions">{actions}</div>}
    </div>
  );
}
