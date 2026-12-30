import { useEffect } from 'react';
import Awards from '@/components/game/Awards';
import EveningStory from '@/components/game/EveningStory';
import MatchSummary from '@/components/game/MatchSummary';
import MyRecord from '@/components/game/MyRecord';
import RoomScore from '@/components/game/RoomScore';
import ShareResult from '@/components/game/ShareResult';
import { ROLES } from '@/config/roles';
import { middleCount } from '@/config/houseRules';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { isWolfVictory, outcomeKey, soloWinner, winnerKey, winningSurvivors } from '@/utils/gameEvents';
import { haptics } from '@/utils/haptics';
import Faction from '@/woodcut/Faction';
import Head from '@/woodcut/Head';
import { PageBody } from '@/woodcut/Page';
import WolfAndSun from '@/woodcut/WolfAndSun';

interface GameOverPhaseProps {
  /** Spectators have no room to invite to */
  onOpenShare?: () => void;
}

/** The last page: who won, who was who, and what happened. The next game is one tap away. */
export default function GameOverPhase({ onOpenShare }: GameOverPhaseProps) {
  const { room, players, me, spectators, middleCards, isHost, startGame, resetToLobby, leavePractice, loading } = useGame();
  const { t } = useTranslation();

  const title = t(`gameOver.${winnerKey(room)}`);
  const subtitle = t(`gameOver.${outcomeKey(room, players)}`, { name: soloWinner(room, players) });
  const survivors = winningSurvivors(room, players);
  // The same deck fits only while nobody has left
  const canRematch = (room?.deck ?? []).reduce((sum, item) => sum + item.count, 0) === players.length + middleCount(room?.settings);

  // Whoever has only played with bots gets the way to a game with people
  const isAlone = isHost && spectators.length === 0 && players.every(p => p.is_bot || p.id === me?.id);

  useEffect(() => haptics.impact(), []);

  const press = (action: () => Promise<unknown>) => () => {
    haptics.impact();
    action();
  };

  const playWithFriends = async () => {
    const hasLobby = room?.settings?.tutorial
      ? await leavePractice().then(() => true, () => false)
      : await resetToLobby();
    // Whoever comes while the game is over can only watch. The player has seen what went wrong.
    if (hasLobby) onOpenShare?.();
  };

  return (
    <PageBody
      actions={isAlone ? (
        <>
          <p>{t('gameOver.friendsHint')}</p>
          <div className="woodcut-pair">
            {canRematch && (
              <button type="button" className="woodcut-button" disabled={loading} onClick={press(startGame)}>
                {t('gameOver.playAgainBtn')}
              </button>
            )}
            <button type="button" className="woodcut-button" data-main disabled={loading} onClick={press(playWithFriends)}>
              {t(loading ? 'gameOver.loading' : 'gameOver.friendsBtn')}
            </button>
          </div>
        </>
      ) : isHost ? (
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
      <div className="woodcut-sun"><WolfAndSun hasWolf={isWolfVictory(room)} /></div>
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
              <span className="woodcut-who">
                <span className="block break-words">{p.name}{!p.is_alive && <span className="sr-only"> ({t('gameOver.deadBadge')})</span>}</span>
                <span className="block text-base font-normal">
                  {t(`roles.${role.id}.name`)}{p.turned_from && ` (${t('turned.was', { role: t(`roles.${p.turned_from}.name`) })})`}
                </span>
              </span>
              {p.is_ai && <span className="woodcut-tag">{t('lobby.ai')}</span>}
              <span className="woodcut-tag"><Faction team={p.team ?? role.team} /></span>
            </li>
          );
        })}
      </ul>
      {middleCards.length > 0 && (
        <p className="woodcut-ask"><strong>{t('gameOver.middle')}</strong> {middleCards.map(role => t(`roles.${role}.name`)).join(', ')}</p>
      )}
      <RoomScore />
      <EveningStory />
      <MyRecord />
      <Awards />
      <MatchSummary />
      <ShareResult title={title} subtitle={subtitle} />
    </PageBody>
  );
}
