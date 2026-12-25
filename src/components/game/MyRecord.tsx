import { useEffect } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { currentGameId } from '@/utils/gameEvents';
import { phoneSeats, sessionsOnPhone } from '@/utils/phoneSeats';
import { findHighlight } from '@/utils/highlight';
import { isWinner } from '@/utils/isWinner';
import { BADGES, playerStats } from '@/utils/playerStats';

/** Counts a finished game for the owner of this phone and shows them what it brought. */
export default function MyRecord() {
  const { room, me: holder, players, nightActions, logs, sessionId } = useGame();
  const { t } = useTranslation();
  const stats = playerStats.use();
  const id = currentGameId(room, logs);
  const winner = room?.winner ?? null;
  // A guest can hold the phone when the game ends, but the record is the owner's
  const isOwner = phoneSeats.use().active === 0;
  const ownerId = sessionsOnPhone(sessionId)[0].sessionId;
  const me = isOwner ? holder : players.find(p => p.session_id === ownerId);
  const counts = Boolean(me?.role) && !room?.settings?.tutorial;

  useEffect(() => {
    if (!counts || !me) return;
    playerStats.record({ id, me, winner, hadBestMoment: findHighlight(players, nightActions, logs)?.actorId === me.id });
  }, [counts, id, me, winner, players, nightActions, logs]);

  if (!isOwner || !counts || !me || stats.gameIds.at(-1) !== id || stats.played === 0) return null;

  return (
    <section>
      <h3 className="woodcut-subtitle">{t(isWinner(me, winner) ? 'stats.youWon' : 'stats.youLost')}</h3>
      <p>
        {t('stats.line', { played: stats.played, won: stats.won })}
        {stats.streak > 1 && <> · {t('stats.streakLine', { count: stats.streak })}</>}
      </p>
      {stats.newBadges.length > 0 && (
        <ul className="woodcut-register mt-3">
          {BADGES.filter(b => stats.newBadges.includes(b.id)).map(badge => (
            <li key={badge.id} className="woodcut-line">
              <span className="min-w-0 py-2">
                <span className="block text-base font-normal">{t('stats.newBadge')}</span>
                <span className="block">{t(`stats.badges.${badge.id}.name`)}</span>
              </span>
              <span className="woodcut-seal" aria-hidden="true">✓</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
