import { useEffect, useState } from 'react';
import { ROLES } from '@/config/roles';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { sound } from '@/utils/audio';
import { haptics } from '@/utils/haptics';
import { nightFeedback } from '@/utils/nightFeedback';
import Faction from '@/woodcut/Faction';
import RoleCut from '@/woodcut/RoleCut';

const PACK = ['Werewolf', 'ShadowWolf', 'AlphaWolf', 'DreamWolf'];

/**
 * A page that shows this player's role while it is turned. Closed, it is the same for
 * everyone and the role is nowhere in the document. It closes when the app loses attention.
 */
export default function SecretPage() {
  const { me, players, room } = useGame();
  const { t } = useTranslation();
  const [isTurned, setIsTurned] = useState<boolean>(false);

  useEffect(() => {
    const close = () => setIsTurned(false);
    window.addEventListener('blur', close);
    document.addEventListener('visibilitychange', close);
    return () => {
      window.removeEventListener('blur', close);
      document.removeEventListener('visibilitychange', close);
    };
  }, []);

  if (!me) return null;
  const role = me.role ? ROLES[me.role] : undefined;
  const wolves = players.filter(p => p.role && PACK.includes(p.role)).map(p => p.name).join(', ');

  return (
    <button
      type="button"
      className="woodcut-secret"
      aria-expanded={isTurned}
      disabled={!role}
      onClick={() => {
        if (room?.status === 'night') {
          nightFeedback();
        } else {
          sound.playPageTurn();
          haptics.selection();
        }
        setIsTurned(!isTurned);
      }}
    >
      {isTurned && role ? (
        <>
          <RoleCut role={role.id} />
          <span className="woodcut-title">{t(`roles.${role.id}.name`)}</span>
          <Faction team={me.team ?? role.team} />
          <span>{t(`roles.${role.id}.desc`)}</span>
          {role.id === 'KnowingMinion' && (
            <strong>{wolves ? `${t('roleReveal.minionWolvesTitle')}: ${wolves}` : t('roleReveal.minionNoWolves')}</strong>
          )}
          <u>{t('roleReveal.tapToConceal')}</u>
        </>
      ) : (
        <>
          <svg className="woodcut-role" viewBox="0 0 330 460" aria-hidden="true">
            <path className="cut-line" d={Array.from({ length: 24 }, (_, i) => `M${i * 34 - 460} 460L${i * 34} 0`).join('')} />
            <path className="cut-paper cut-edge" d="M165 90L265 230L165 370L65 230Z" />
            <path className="cut-ink" d="M130 205a35 35 0 1 1 52 30v20h-24v-34a12 12 0 1 0-6-16ZM158 268h24v24h-24Z" />
            <rect className="cut-none cut-frame" x="4" y="4" width="322" height="452" />
          </svg>
          <strong>{t('roleReveal.tapToReveal')}</strong>
        </>
      )}
    </button>
  );
}
