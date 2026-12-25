import { ReactNode, useEffect } from 'react';
import { Check, Crown } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import NarratorSwitch from '@/components/common/NarratorSwitch';
import RoomSoundSwitch from '@/components/common/RoomSoundSwitch';
import { MayorBadge } from '@/components/game/Mayor';
import RoomScore from '@/components/game/RoomScore';
import SpeakingTurn from '@/components/game/SpeakingTurn';
import VillageEvent from '@/components/game/VillageEvent';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { useWakeLock } from '@/hooks/useWakeLock';
import { Player, Room } from '@/types/game';
import { sound } from '@/utils/audio';
import { DEATH_REASONS, deadAtDawn, describeLog, isWolfVictory, outcomeKey, soloWinner, winnerKey, winningSurvivors } from '@/utils/gameEvents';
import { joinUrl, shortAppUrl } from '@/utils/joinUrl';
import { votersOf, voteWeight } from '@/utils/votes';
import Head from '@/woodcut/Head';
import { PageBody } from '@/woodcut/Page';
import WolfAndSun from '@/woodcut/WolfAndSun';

/**
 * The game on a TV or a tablet that everyone looks at. The database treats it as
 * a spectator, so it knows nothing that the whole village does not know.
 */
export default function TvScreen() {
  const { room, players, votes } = useGame();
  const { t } = useTranslation();
  useWakeLock(true);
  useEffect(() => {
    sound.setMixProfile('tv');
    return () => sound.setMixProfile('mobile');
  }, []);
  if (!room) return null;

  const isLobby = room.status === 'lobby';
  const votesFor = (id: string) => room.status !== 'voting' ? 0 : votes
    .filter(v => v.round === room.round && v.target_id === id)
    .reduce((sum, v) => sum + voteWeight(v.voter_id, players), 0);

  return (
    <PageBody>
      <div className="woodcut-tv">
        <section role="status">{isLobby ? <Invitation room={room} players={players} /> : <News room={room} players={players} />}</section>
        <div>
          <ul className="woodcut-tv-people" data-crowd={players.length > 9 || undefined} aria-label={t('spectator.players')}>
            {players.map(p => (
              <li key={p.id}>
                <Head id={p.id} avatar={p.avatar} isAlive={p.is_alive} />
                <span className="woodcut-tv-name">
                  {p.name}
                  {isLobby && p.is_host && <Crown className="woodcut-tv-icon" role="img" aria-label={t('lobby.host')} />}
                  {isLobby && p.is_ready && <Check className="woodcut-tv-icon" strokeWidth={4} role="img" aria-label={t('lobby.ready')} />}
                </span>
                {/* The database sends a role only once the whole village may know it */}
                {!isLobby && p.role && <span>{t(`roles.${p.role}.name`)}</span>}
                {!p.is_alive && !p.role && <span>{t('gameOver.deadBadge')}</span>}
                {p.is_alive && room.status !== 'ended' && <span className="woodcut-recut contents"><MayorBadge player={p} /></span>}
                {votesFor(p.id) > 0 && <strong className="woodcut-tv-votes">{t('voting.votesBadge', { count: votesFor(p.id) })}</strong>}
              </li>
            ))}
          </ul>
          {isLobby && (
            <div className="woodcut-tv-switches">
              <NarratorSwitch />
              <RoomSoundSwitch />
            </div>
          )}
        </div>
      </div>
    </PageBody>
  );
}

interface TableProps {
  room: Room;
  players: Player[];
}

/** How to get in, large enough to read from the sofa. */
function Invitation({ room, players }: TableProps) {
  const { t } = useTranslation();
  return (
    <>
      <h2 className="woodcut-tv-code"><span className="sr-only">{t('lobby.roomCode')} </span>{room.code}</h2>
      <p>{players.length} {t('lobby.players')}, {players.filter(p => p.is_ready).length} {t('lobby.readyCount')}</p>
      {/* Always dark on light: many cameras cannot read the reverse */}
      <QRCodeSVG value={joinUrl(room.code)} title={t('modals.scanQr')} level="M" marginSize={4} fgColor="#16211f" bgColor="#cbd8d1" className="woodcut-tv-qr" />
      <p>{t('tv.join', { address: shortAppUrl() })}</p>
      {room.has_password && <p><strong>{t('roomPassword.title')}</strong></p>}
    </>
  );
}

/** What is happening now, and what just happened. */
function News({ room, players }: TableProps) {
  const { votesCast, logs } = useGame();
  const { t } = useTranslation();

  if (room.status === 'ended') {
    const survivors = winningSurvivors(room, players);
    return (
      <>
        <Sunrise hasWolf={isWolfVictory(room)} />
        <h2 className="woodcut-title">{t(`gameOver.${winnerKey(room)}`)}</h2>
        <p>{t(`gameOver.${outcomeKey(room, players)}`, { name: soloWinner(room, players) })}</p>
        {survivors && <p>{t('gameOver.survivorWon', { names: survivors })}</p>}
        <RoomScore isShort />
      </>
    );
  }

  if (room.status === 'dawn') {
    const dead = deadAtDawn(room, players);
    return (
      <>
        <Sunrise />
        <h2 className="woodcut-title">{t(dead.length > 0 ? 'dawn.casualtiesTitle' : 'dawn.noCasualtiesTitle')}</h2>
        {dead.map(p => <p key={p.id}><strong>{p.name}</strong><br />{t(DEATH_REASONS[p.death_reason!])}</p>)}
      </>
    );
  }

  // Such as who was hanged. Not the chat, which moves too fast to read from afar.
  const lastEvent = logs.filter(l => l.event && l.type !== 'chat').at(-1);
  const living = players.filter(p => p.is_alive).length;
  let line: ReactNode = t('tv.ownPhone');
  if (room.status === 'voting' && room.settings?.court?.stage !== 'defence') {
    line = t('voting.voted', { count: votesCast, total: votersOf(room, players).length });
  }
  if (room.status === 'day') line = t('day.aliveTitle', { count: living });
  return (
    <>
      <h2 className="woodcut-title">{t(`spectator.phase.${room.status}`, { round: room.round })}</h2>
      <p>{line}</p>
      <SpeakingTurn />
      <VillageEvent />
      {lastEvent && <p className="woodcut-tv-event">{describeLog(lastEvent, t)}</p>}
    </>
  );
}

const Sunrise = ({ hasWolf = false }: { hasWolf?: boolean }) => (
  <div className="woodcut-tv-sun"><WolfAndSun hasWolf={hasWolf} /></div>
);
