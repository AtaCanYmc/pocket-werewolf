import { ReactNode } from 'react';
import { RoomStatus } from '@/types/game';
import '@/woodcut/woodcut.css';

interface FrameProps {
  /** Decides whether the page is dark ink on pale paper or the reverse. Without a room it is the menu. */
  phase?: RoomStatus | 'menu';
  children: ReactNode;
}

interface BodyProps {
  children: ReactNode;
  /** Buttons at the bottom, always visible and within reach of a thumb */
  actions?: ReactNode;
}

/** The paper and the ink. A game keeps one frame and changes the body in it. */
export const PageFrame = ({ phase = 'menu', children }: FrameProps) => (
  <div className="woodcut" data-phase={phase}>{children}</div>
);

export const PageBody = ({ children, actions }: BodyProps) => (
  <>
    <div className="woodcut-body">{children}</div>
    {actions && <div className="woodcut-actions">{actions}</div>}
  </>
);

/** A page of the village's almanac. Every screen is one. */
export default function Page({ phase, ...body }: FrameProps & BodyProps) {
  return <PageFrame phase={phase}><PageBody {...body} /></PageFrame>;
}
