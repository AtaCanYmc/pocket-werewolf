import { ReactNode } from 'react';
import { RoomStatus } from '@/types/game';
import '@/stage/stage.css';

interface StageProps {
  /** Decides the light. Without a room, the lamp of the lobby burns. */
  phase?: RoomStatus;
  /** Round, time and the like, along the top of the cloth */
  hud?: ReactNode;
  /** What stands before the lamp */
  children: ReactNode;
  /** Text and actions, within reach of a thumb */
  edge: ReactNode;
}

/** The one place where the whole game happens. */
export default function Stage({ phase = 'lobby', hud, children, edge }: StageProps) {
  return (
    <div className="stage" data-phase={phase}>
      <div className="stage-cloth">
        {hud && <div className="stage-hud">{hud}</div>}
        {children}
      </div>
      <div className="stage-edge">{edge}</div>
    </div>
  );
}
