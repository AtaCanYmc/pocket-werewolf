import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { Player } from '@/types/game';
import Head from '@/woodcut/Head';

/** Who has won how often in this room, best first. Empty until the second game, because one game needs no score. */
function rank(players: Player[]) {
  if (!players.some(p => (p.games ?? 0) > 1)) return [];
  return players.filter(p => p.games).sort((a, b) => (b.wins ?? 0) - (a.wins ?? 0) || a.name.localeCompare(b.name));
}

/** The score of the evening. `isShort` is one line with the best three, for the TV. */
export default function RoomScore({ isShort = false }: { isShort?: boolean }) {
  const { players } = useGame();
  const { t } = useTranslation();
  const ranking = rank(players);
  if (ranking.length === 0) return null;

  if (isShort) {
    return <p>{t('score.title')}: {ranking.slice(0, 3).map(p => `${p.name} ${p.wins}`).join(', ')}</p>;
  }
  return (
    <section>
      <h3 className="woodcut-subtitle">{t('score.title')}</h3>
      <ul className="woodcut-register" aria-label={t('score.title')}>
        {ranking.map(p => (
          <li key={p.id} className="woodcut-line">
            <Head id={p.id} avatar={p.avatar} isAlive />
            <span className="woodcut-who">
              <span className="block break-words">{p.name}</span>
              <span className="block text-base font-normal">{t('score.games', { count: p.games ?? 0 })}</span>
            </span>
            <span className="woodcut-tag">{t('score.wins', { count: p.wins ?? 0 })}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
