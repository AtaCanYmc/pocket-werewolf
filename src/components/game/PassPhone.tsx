import { useState } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';
import { phoneSeats, sessionsOnPhone } from '@/utils/phoneSeats';
import Head from '@/woodcut/Head';
import Page from '@/woodcut/Page';
import { pagePhase } from '@/woodcut/pagePhase';
import Sheet from '@/woodcut/Sheet';

/** Says who holds the phone, and hands it to someone else who plays on it. */
export default function PassPhone() {
  const { room, players, me, sessionId } = useGame();
  const { t } = useTranslation();
  const { room: sharedRoom, active, guests } = phoneSeats.use();
  const [isOpen, setIsOpen] = useState<boolean>(false);
  // In the lobby there is nothing to do for a guest
  if (!me || !room || sharedRoom?.id !== room.id || guests.length === 0 || (room.status === 'lobby' && active === 0)) return null;

  const people = sessionsOnPhone(sessionId)
    .flatMap(({ slot, sessionId: id }) => players.filter(p => p.session_id === id).map(player => ({ slot, player })));

  return (
    <>
      <p className="woodcut-hint mx-5">
        {t('sharedPhone.holder', { name: me.name })}{' '}
        <button type="button" onClick={() => { haptics.tap(); setIsOpen(true); }}>{t('sharedPhone.pass')}</button>
      </p>
      {isOpen && (
        <Sheet title={t('sharedPhone.pass')} onClose={() => setIsOpen(false)}>
          <p className="woodcut-ask">{t('sharedPhone.passTo')}</p>
          <div className="woodcut-register">
            {people.filter(({ slot }) => slot !== active).map(({ slot, player }) => (
              <button key={slot} type="button" className="woodcut-line" onClick={() => { haptics.selection(); phoneSeats.passTo(slot); }}>
                <Head id={player.id} avatar={player.avatar} isAlive={player.is_alive} />
                <span className="woodcut-who">{player.name}</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}

/** Covers the game until the phone is in the right hands. Nothing secret is in the page yet. */
export function Handover({ onTaken }: { onTaken: () => void }) {
  const { room, profile } = useGame();
  const { t } = useTranslation();
  const { active, guests } = phoneSeats.use();
  const name = guests.find(g => g.slot === active)?.name ?? profile.name;

  return (
    <Page
      phase={pagePhase(room)}
      actions={
        <button type="button" className="woodcut-button" data-main onClick={() => { haptics.impact(); onTaken(); }}>
          {t('sharedPhone.taken', { name })}
        </button>
      }
    >
      <h1 className="woodcut-title">{name}</h1>
      <p className="woodcut-ask">{t('sharedPhone.handOver', { name })}</p>
    </Page>
  );
}
