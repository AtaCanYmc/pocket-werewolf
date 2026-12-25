import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { AwardId, findAwards } from '@/utils/awards';
import { findHighlight } from '@/utils/highlight';
import Sign, { SignName } from '@/woodcut/Sign';

const SIGNS: Record<AwardId, SignName> = { moment: 'star', eye: 'seer_inspect', mask: 'mask', ghost: 'ghost', suspect: 'vote', first: 'candle' };

/** Titles for the players who stood out in a finished game. */
export default function Awards() {
  const { room, players, nightActions, votes, logs } = useGame();
  const { t } = useTranslation();
  // In a secret vote each player only sees their own votes
  const publicVotes = room?.settings?.anonymousVoting ? [] : votes;
  const awards = findAwards(players, nightActions, publicVotes, room?.winner ?? null, logs);
  const highlight = findHighlight(players, nightActions, logs);
  if (awards.length === 0) return null;

  return (
    <section>
      <h3 className="woodcut-subtitle">{t('awards.title')}</h3>
      <ul className="woodcut-register">
        {awards.map(({ id, playerId, count }) => (
          <li key={id} className="woodcut-line">
            <Sign name={SIGNS[id]} />
            <span className="min-w-0 py-2">
              <span className="block text-base font-normal">{t(`awards.${id}.name`)}</span>
              <span className="block break-words">{players.find(p => p.id === playerId)?.name}</span>
              <span className="block text-base font-normal">
                {id === 'moment' && highlight ? t(`resultCard.${highlight.key}`, { ...highlight }) : t(`awards.${id}.text`, { count })}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
