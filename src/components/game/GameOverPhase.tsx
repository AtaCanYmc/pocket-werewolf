import { useEffect } from 'react';
import Awards from '@/components/game/Awards';
import MatchSummary from '@/components/game/MatchSummary';
import MyRecord from '@/components/game/MyRecord';
import ShareResult from '@/components/game/ShareResult';
import { ROLES } from '@/config/roles';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { outcomeKey, winningSurvivors } from '@/utils/gameEvents';
import { haptics } from '@/utils/haptics';
import Faction from '@/woodcut/Faction';
import Head from '@/woodcut/Head';
import { PageBody } from '@/woodcut/Page';
import WolfAndSun from '@/woodcut/WolfAndSun';

/** The last page: who won, who was who, and what happened. The next game is one tap away. */
export default function GameOverPhase() {
  const { room, players, isHost, startGame, resetToLobby, loading } = useGame();
  const { t } = useTranslation();

  const jester = players.find(p => p.role === 'Jester' && p.death_reason === 'lynched');
  const result = {
    evil: { image: ROLES.Werewolf.image, title: 'werewolvesWon' },
    good: { image: ROLES.Villager.image, title: 'villagersWon' },
    jester: { image: ROLES.Jester.image, title: 'jesterWon' },
    draw: { image: null, title: 'nobodyWon' }
  }[room?.winner ?? 'draw'];
  const title = t(`gameOver.${result.title}`);
  const subtitle = t(`gameOver.${outcomeKey(room)}`, { name: jester?.name ?? '' });
  const survivors = winningSurvivors(room, players);
  // The same deck fits only while nobody has left
  const canRematch = (room?.deck ?? []).reduce((sum, item) => sum + item.count, 0) === players.length;

  useEffect(() => haptics.impact(), []);

  const press = (action: () => Promise<unknown>) => () => {
    haptics.impact();
    action();
  };

  return (
    <PageBody
      actions={isHost ? (
        <div className="woodcut-pair">
          <button type="button" className="woodcut-button" data-main={!canRematch || undefined} disabled={loading} onClick={press(resetToLobby)}>
            {t('gameOver.lobbyBtn')}
          </button>
          {canRematch && (
            <button type="button" className="woodcut-button" data-main disabled={loading} onClick={press(startGame)}>
              {t(loading ? 'gameOver.loading' : 'gameOver.playAgainBtn')}
            </button>
          )}
        </div>
      ) : <p>{t('gameOver.waitingHost')}</p>}
    >
      <div className="woodcut-sun"><WolfAndSun hasWolf={room?.winner === 'evil'} /></div>
      <h2 className="woodcut-title">{title}</h2>
      <p className="woodcut-ask">{subtitle}</p>
      {survivors && <p className="woodcut-ask">{t('gameOver.survivorWon', { names: survivors })}</p>}

      <h3 className="woodcut-subtitle">{t('gameOver.allRolesTitle')}</h3>
      <ul className="woodcut-register">
        {players.map(p => {
          const role = ROLES[p.role ?? 'Villager'] ?? ROLES.Villager;
          return (
            <li key={p.id} className="woodcut-line">
              <Head id={p.id} avatar={p.avatar} isAlive={p.is_alive} />
              <span className="min-w-0">
                <span className="block break-words">{p.name}{!p.is_alive && <span className="sr-only"> ({t('gameOver.deadBadge')})</span>}</span>
                <span className="block text-base font-normal">{t(`roles.${role.id}.name`)}</span>
              </span>
              <span className="woodcut-tag"><Faction team={p.team ?? role.team} /></span>
            </li>
          );
        })}
      </ul>
      <div className="woodcut-recut woodcut-chronicle">
        <MyRecord />
        <Awards />
        <MatchSummary />
        <ShareResult image={result.image} title={title} subtitle={subtitle} />
      </div>
    </PageBody>
  );
}
