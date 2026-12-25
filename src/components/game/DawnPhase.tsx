import { ROLES } from '@/config/roles';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';
import Faction from '@/woodcut/Faction';
import Head from '@/woodcut/Head';
import { PageBody } from '@/woodcut/Page';
import WolfAndSun from '@/woodcut/WolfAndSun';

/** What the village is told about a death of the night */
const REASONS: Record<string, string> = {
  night_kill: 'dawn.wolfKillReason',
  witch_poison: 'dawn.witchKillReason',
  hunter_shot: 'dawn.hunterKillReason',
  heartbreak: 'dawn.heartbreakReason',
  serial_kill: 'dawn.serialKillReason'
};

export default function DawnPhase() {
  const { room, players, isHost, advanceToDay } = useGame();
  const { t } = useTranslation();
  if (!room) return null;

  const dead = players.filter(p => !p.is_alive && p.death_round === (room.round || 1) && p.death_reason && REASONS[p.death_reason]);

  return (
    <PageBody
      actions={isHost ? (
        <button
          type="button"
          className="woodcut-button"
          data-main
          onClick={() => {
            haptics.impact();
            advanceToDay();
          }}
        >
          {t('dawn.advanceDayBtn')}
        </button>
      ) : <p>{t('dawn.waitingHost')}</p>}
    >
      {dead.length < 3 && <div className="woodcut-sun"><WolfAndSun hasWolf={false} /></div>}
      {dead.length === 0 ? (
        <>
          <h2 className="woodcut-title">{t('dawn.noCasualtiesTitle')}</h2>
          {/* On a holy night nobody had to be saved */}
          <p className="woodcut-ask">{t(room.settings?.nightEvent === 'nightTruce' ? 'events.quietNight' : 'dawn.noCasualtiesSubtitle')}</p>
        </>
      ) : (
        <>
          <h2 className="woodcut-title">{t('dawn.casualtiesTitle')}</h2>
          <ul className="woodcut-dead">
            {dead.map(p => {
              // The database sends the role only if the rules of the room reveal it
              const role = p.is_revealed && p.role ? ROLES[p.role] : undefined;
              return (
                <li key={p.id}>
                  <Head id={p.id} avatar={p.avatar} isAlive={false} />
                  <div className="min-w-0">
                    <h3 className="break-words">{p.name}</h3>
                    <p>{t(REASONS[p.death_reason!])}</p>
                    <p>
                      {t('dawn.realRole')} <strong>{role ? t(`roles.${role.id}.name`) : t('dawn.hiddenRole')}</strong>
                    </p>
                    {role && <Faction team={p.team ?? role.team} />}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </PageBody>
  );
}
