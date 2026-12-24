import { useState } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';
import { Choice, Lines } from '@/woodcut/Lines';
import { PageBody } from '@/woodcut/Page';

const NOBODY = 'nobody';

/** The Hunter has died and may take someone along. Everyone else waits for the shot. */
export default function HunterShotPhase() {
  const { room, players, me, isHost, submitHunterShot, loading } = useGame();
  const { t } = useTranslation();
  const [sending, setSending] = useState<string | null>(null);
  if (!room || !me) return null;

  const isMyShot = room.settings?.pendingHunter?.hunterId === me.id;
  const living = players.filter(p => p.is_alive);
  const isBusy = sending !== null || loading;

  const shoot = async (targetId: string | null) => {
    if (isBusy) return;
    haptics.impact();
    setSending(targetId ?? NOBODY);
    try {
      await submitHunterShot(targetId);
    } finally {
      setSending(null);
    }
  };

  return (
    <PageBody
      actions={!isMyShot && isHost && (
        <button type="button" className="woodcut-button" disabled={isBusy} onClick={() => shoot(null)}>
          {t('hunter.hostSkipBtn')}
        </button>
      )}
    >
      <h2 className="woodcut-title">{t('hunter.title')}</h2>
      <p className="woodcut-ask">{t(isMyShot ? 'hunter.chooseTarget' : 'hunter.waitingSubtitle')}</p>
      {isMyShot ? (
        <Lines count={living.length + 1} label={t('hunter.chooseTarget')}>
          {living.map(p => (
            <Choice key={p.id} head={p} label={p.name} isSending={sending === p.id} disabled={isBusy} onChoose={() => shoot(p.id)} />
          ))}
          <Choice label={t('hunter.skipBtn')} isSending={sending === NOBODY} disabled={isBusy} onChoose={() => shoot(null)} />
        </Lines>
      ) : (
        <svg className="woodcut-aim" viewBox="0 0 330 330" aria-hidden="true">
          <path fill="none" stroke="var(--ink)" strokeWidth="14" d="M165 45a120 120 0 1 0 1 0ZM165 0V120M165 210V330M0 165H120M210 165H330" />
          <path fill="none" stroke="var(--ink)" strokeWidth="6" d="M165 85a80 80 0 1 0 1 0Z" />
          <circle fill="var(--red)" cx="165" cy="165" r="20" />
        </svg>
      )}
    </PageBody>
  );
}
