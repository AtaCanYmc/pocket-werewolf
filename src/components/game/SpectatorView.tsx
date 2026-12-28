import DawnPhase from '@/components/game/DawnPhase';
import GameOverPhase from '@/components/game/GameOverPhase';
import { MayorBadge } from '@/components/game/Mayor';
import SpeakingTurn from '@/components/game/SpeakingTurn';
import VillageEvent from '@/components/game/VillageEvent';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { describeLog } from '@/utils/gameEvents';
import { haptics } from '@/utils/haptics';
import { votersOf, voteWeight } from '@/utils/votes';
import Head from '@/woodcut/Head';
import { PageBody } from '@/woodcut/Page';

const MAX_LOGS = 30;

/** The whole game for someone who only watches: what every villager knows, and nothing to press. */
export default function SpectatorView() {
  const { room, players, votes, votesCast, logs, joinRoom, loading } = useGame();
  const { t } = useTranslation();
  if (!room) return null;

  const phase = t(`spectator.phase.${room.status}`, { round: room.round });
  // These two pages have nothing on them that a spectator may not see
  if (room.status === 'dawn' || room.status === 'ended') {
    return (
      <>
        <p role="status" className="woodcut-ask mx-5">{t('spectator.title')}. {phase}</p>
        {room.status === 'dawn' ? <DawnPhase /> : <GameOverPhase />}
      </>
    );
  }

  const isLobby = room.status === 'lobby';
  const isVoting = room.status === 'voting';
  const votesFor = (id: string) => votes
    .filter(v => v.round === room.round && v.target_id === id)
    .reduce((sum, v) => sum + voteWeight(v.voter_id, players), 0);

  return (
    <PageBody
      actions={isLobby && (
        <button
          type="button"
          className="woodcut-button"
          data-main
          disabled={loading}
          onClick={() => {
            haptics.tap();
            joinRoom(room.code).catch(() => {}); // The error is already on screen
          }}
        >
          {t('spectator.takeSeat')}
        </button>
      )}
    >
      <div role="status"><h2 className="woodcut-title">{phase}</h2></div>
      <p className="woodcut-ask">{t('spectator.title')}. {t(isLobby ? 'spectator.lobbyHint' : 'spectator.hint')}</p>
      {isVoting && room.settings?.court?.stage !== 'defence' && (
        <p className="woodcut-ask">{t('voting.voted', { count: votesCast, total: votersOf(room, players).length })}</p>
      )}
      <SpeakingTurn />
      <VillageEvent />
      <ul className="woodcut-register" aria-label={t('spectator.players')}>
        {players.map(p => (
          <li key={p.id} className="woodcut-line">
            <Head id={p.id} avatar={p.avatar} isAlive={p.is_alive} />
            <span className="woodcut-who">{p.name}</span>
            {p.is_ai && <span className="woodcut-tag">{t('lobby.ai')}</span>}
            {p.is_alive && <span className="woodcut-recut contents"><MayorBadge player={p} /></span>}
            {!p.is_alive && <span className="woodcut-tag">{p.role ? t(`roles.${p.role}.name`) : t('gameOver.deadBadge')}</span>}
            {isVoting && votesFor(p.id) > 0 && <span className="woodcut-tag">{t('voting.votesBadge', { count: votesFor(p.id) })}</span>}
          </li>
        ))}
      </ul>
      {logs.length > 0 && (
        <>
          <h3 className="woodcut-subtitle">{t('spectator.events')}</h3>
          <ol className="space-y-2">
            {logs.slice(-MAX_LOGS).reverse().map(log => (
              <li key={log.id} className="break-words">
                {log.type === 'chat' && <strong>{log.sender_name}: </strong>}
                {describeLog(log, t)}
              </li>
            ))}
          </ol>
        </>
      )}
    </PageBody>
  );
}
