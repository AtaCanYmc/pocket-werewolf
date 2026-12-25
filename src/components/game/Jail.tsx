import { useState } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';
import { Choice, Lines } from '@/woodcut/Lines';
import Sheet from '@/woodcut/Sheet';

const NOBODY = 'nobody';

/** Lets a living Jailer choose by day whom to lock up in the coming night. */
export default function Jail() {
  const { room, players, me, nightActions, jailPlayer } = useGame();
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  // The choice that the database has not answered yet
  const [sending, setSending] = useState<string | null>(null);
  if (!room || me?.role !== 'Jailer' || !me.is_alive) return null;

  const jailed = nightActions.filter(a => a.actor_id === me.id && a.action_type === 'jail');
  const choice = jailed.find(a => a.round === room.round);
  const last = jailed.find(a => a.round === room.round - 1 && a.result?.jailed);
  const others = players.filter(p => p.is_alive && p.id !== me.id);
  const prisoner = others.find(p => p.id === choice?.target_id);

  const choose = async (targetId: string | null) => {
    if (sending !== null) return;
    haptics.selection();
    setSending(targetId ?? NOBODY);
    await jailPlayer(targetId);
    setSending(null);
  };
  const isChosen = (targetId: string | null) => sending === null && choice !== undefined && choice.target_id === targetId;

  return (
    <div className="woodcut-hint">
      <button type="button" onClick={() => setIsOpen(true)}>
        {prisoner ? t('jail.chosen', { name: prisoner.name }) : t('jail.open')}
      </button>
      {isOpen && (
        <Sheet title={t('jail.title')} onClose={() => setIsOpen(false)}>
          <p className="woodcut-ask">{t('jail.ask')}</p>
          <Lines count={others.length + 1} label={t('jail.title')}>
            {others.map(p => (
              <Choice
                key={p.id}
                head={p}
                label={p.name}
                isChosen={isChosen(p.id)}
                isSending={sending === p.id}
                disabled={p.id === last?.target_id}
                onChoose={() => choose(p.id)}
              >
                {p.id === last?.target_id && <span className="woodcut-tag">{t('jail.lastNight')}</span>}
              </Choice>
            ))}
            <Choice label={t('jail.nobody')} isChosen={isChosen(null)} isSending={sending === NOBODY} onChoose={() => choose(null)} />
          </Lines>
        </Sheet>
      )}
    </div>
  );
}
