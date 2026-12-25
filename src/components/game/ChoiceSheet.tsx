import { useState } from 'react';
import { useTranslation } from '@/context/LanguageContext';
import { Player } from '@/types/game';
import { Choice, Lines } from '@/woodcut/Lines';
import Sheet from '@/woodcut/Sheet';

const NOBODY = 'nobody';

interface ChoiceSheetProps {
  /** On the button that opens the sheet */
  label: string;
  title: string;
  ask: string;
  targets: Player[];
  /** What the database has accepted: a player, null for nobody, undefined for no choice yet */
  chosenId: string | null | undefined;
  /** Someone who cannot be chosen now, and why */
  excluded?: { id: string; reason: string };
  onChoose: (targetId: string | null) => Promise<void>;
}

/** A small button for a choice besides the main one of the page, so that the page looks like everyone else's. */
export default function ChoiceSheet({ label, title, ask, targets, chosenId, excluded, onChoose }: ChoiceSheetProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  // The choice that the database has not answered yet
  const [sending, setSending] = useState<string | null>(null);

  const choose = async (targetId: string | null) => {
    if (sending !== null) return;
    setSending(targetId ?? NOBODY);
    await onChoose(targetId);
    setSending(null);
  };
  const stateOf = (targetId: string | null) => ({
    isChosen: sending === null && chosenId === targetId,
    isSending: sending === (targetId ?? NOBODY),
    onChoose: () => choose(targetId)
  });

  return (
    <div className="woodcut-hint">
      <button type="button" onClick={() => setIsOpen(true)}>{label}</button>
      {isOpen && (
        <Sheet title={title} onClose={() => setIsOpen(false)}>
          <p className="woodcut-ask">{ask}</p>
          <Lines count={targets.length + 1} label={title}>
            {targets.map(p => (
              <Choice key={p.id} head={p} label={p.name} disabled={p.id === excluded?.id} {...stateOf(p.id)}>
                {p.id === excluded?.id && <span className="woodcut-tag">{excluded.reason}</span>}
              </Choice>
            ))}
            <Choice label={t('jail.nobody')} {...stateOf(null)} />
          </Lines>
        </Sheet>
      )}
    </div>
  );
}
