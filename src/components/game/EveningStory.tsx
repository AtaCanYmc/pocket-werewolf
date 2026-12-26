import { useEffect, useState } from 'react';
import { SharePicture } from '@/components/game/ShareResult';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { getFinishedGames } from '@/services/roomService';
import { Evening, EveningTitle, EveningTitleId, tellEvening } from '@/utils/evening';
import { isWolfVictory, winnerKey } from '@/utils/gameEvents';
import { haptics } from '@/utils/haptics';
import { logger } from '@/utils/logger';
import Sheet from '@/woodcut/Sheet';
import Sign, { SignName } from '@/woodcut/Sign';

const SIGNS: Record<EveningTitleId, SignName> = { liar: 'mask', fooled: 'werewolf_kill', eye: 'seer_inspect', suspect: 'vote', first: 'candle' };

/** Offers the story of the evening from the second game on, because one game needs none. */
export default function EveningStory() {
  const { room, players } = useGame();
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  if (!room || !players.some(p => (p.games ?? 0) > 1)) return null;

  return (
    <section>
      <button
        type="button"
        className="woodcut-button"
        onClick={() => {
          haptics.tap();
          setIsOpen(true);
        }}
      >
        {t('evening.open')}
      </button>
      {isOpen && <EveningSheet roomId={room.id} onClose={() => setIsOpen(false)} />}
    </section>
  );
}

/** One page about all games of a room: who fooled whom, the best moments and the score. */
function EveningSheet({ roomId, onClose }: { roomId: string; onClose: () => void }) {
  const { t } = useTranslation();
  const [evening, setEvening] = useState<Evening | null>(null);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getFinishedGames(roomId)
      .then(games => !cancelled && setEvening(tellEvening(games)))
      .catch((err: unknown) => {
        logger.error('Failed to load the story of the evening:', err);
        if (!cancelled) setHasFailed(true);
      });
    return () => { cancelled = true; };
  }, [roomId]);

  const textOf = ({ id, name, actor = '', count }: EveningTitle) => t(`evening.${id}.text`, { count, actor, target: name });

  return (
    <Sheet title={t('evening.title')} onClose={onClose}>
      {!evening ? <p role="status">{t(hasFailed ? 'evening.failed' : 'evening.loading')}</p> : (
        <>
          <p className="woodcut-ask">{t('evening.subtitle', { count: evening.games.length })}</p>
          {evening.titles.length > 0 && (
            <ul className="woodcut-register" aria-label={t('awards.title')}>
              {evening.titles.map(title => (
                <li key={title.id} className="woodcut-line">
                  <Sign name={SIGNS[title.id]} />
                  <span className="min-w-0 flex-1 py-2">
                    <span className="block text-base font-normal">{t(`evening.${title.id}.name`)}</span>
                    <span className="block break-words">{title.name}</span>
                    <span className="block text-base font-normal">{textOf(title)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="woodcut-story">
            <ol>
              {evening.games.map(({ winner, highlight }, i) => (
                <li key={i}>
                  <h3>{t('evening.game', { game: i + 1, winner: t(`gameOver.${winnerKey({ winner })}`) })}</h3>
                  {highlight && <p>{t(`resultCard.${highlight.key}`, { ...highlight })}</p>}
                </li>
              ))}
            </ol>
          </div>
          <h3 className="woodcut-subtitle">{t('score.title')}</h3>
          <ul className="woodcut-register" aria-label={t('score.title')}>
            {evening.score.map(p => (
              <li key={p.id} className="woodcut-line">
                <span className="woodcut-who">
                  <span className="block break-words">{p.name}</span>
                  <span className="block text-base font-normal">{t('score.games', { count: p.games })}</span>
                </span>
                <span className="woodcut-tag">{t('score.wins', { count: p.wins })}</span>
              </li>
            ))}
          </ul>
          <SharePicture
            heading={t('evening.share')}
            card={{
              isDark: evening.games.filter(isWolfVictory).length * 2 > evening.games.length,
              title: t('evening.title'),
              subtitle: t('evening.subtitle', { count: evening.games.length }),
              highlight: evening.titles[0] ? { title: t(`evening.${evening.titles[0].id}.name`), text: `${evening.titles[0].actor ? '' : `${evening.titles[0].name}: `}${textOf(evening.titles[0])}` } : null,
              players: evening.score.map(p => ({ name: p.name, note: t('score.wins', { count: p.wins }), isAlive: true }))
            }}
          />
        </>
      )}
    </Sheet>
  );
}
