import { CSSProperties, ReactNode } from 'react';
import Head from '@/woodcut/Head';

/** Ruled lines. They get lower, down to a finger's height, so that a whole village fits on a phone. */
export const Lines = ({ count, label, children }: { count: number; label: string; children: ReactNode }) => (
  <div className="woodcut-list" role="group" aria-label={label} style={{ '--lines': count } as CSSProperties}>{children}</div>
);

interface ChoiceProps {
  /** Only what the whole village may see */
  head?: { id: string; avatar: string; is_alive: boolean };
  label: string;
  /** The database has accepted this choice. Leave it out for a line that is not a choice, such as one to mark. */
  isChosen?: boolean;
  /** The choice is on its way */
  isSending?: boolean;
  disabled?: boolean;
  onChoose: () => void;
  children?: ReactNode;
}

export function Choice({ head, label, isChosen, isSending = false, disabled, onChoose, children }: ChoiceProps) {
  return (
    <button type="button" className="woodcut-line" aria-pressed={isChosen} aria-busy={isSending} disabled={disabled} onClick={onChoose}>
      {head ? <Head id={head.id} avatar={head.avatar} isAlive={head.is_alive} /> : <span className="woodcut-head" />}
      <span className="woodcut-name">
        <span>{label}</span>
        {children}
      </span>
    </button>
  );
}
