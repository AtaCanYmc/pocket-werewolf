import { ReactNode, Suspense, useState } from 'react';
import PhaseLoader from '@/components/common/PhaseLoader';
import PhaseTimer from '@/components/game/PhaseTimer';
import Spectators from '@/components/game/Spectators';
import LoverNote from '@/components/game/LoverNote';
import TurnedNote from '@/components/game/TurnedNote';
import TutorialTip from '@/components/game/TutorialTip';
import { Notebook } from '@/components/game/PlayerNotes';
import PassPhone from '@/components/game/PassPhone';
import { AwayPlayers, ManagePlayers } from '@/components/game/InactivePlayers';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';
import { PageFrame } from '@/woodcut/Page';
import { pagePhase } from '@/woodcut/pagePhase';
import SecretPage from '@/woodcut/SecretPage';
import Sheet from '@/woodcut/Sheet';

interface GameFrameProps {
  onOpenSettings: () => void;
  onOpenGuide: () => void;
  onOpenShare: () => void;
  children: ReactNode;
}

/** What stays around the pages of a game: the time, the own role and the menu. */
export default function GameFrame({ onOpenSettings, onOpenGuide, onOpenShare, children }: GameFrameProps) {
  const { room, isSpectator, connectionProblem, soundEnabled, toggleSound, leaveRoom } = useGame();
  const { t } = useTranslation();
  const [sheet, setSheet] = useState<'menu' | 'role' | null>(null);
  if (!room) return null;

  const isPlaying = room.status !== 'lobby' && room.status !== 'ended';
  const hasRound = isPlaying && room.status !== 'role_reveal';
  const close = () => setSheet(null);
  const open = (next: 'menu' | 'role') => {
    haptics.tap();
    setSheet(next);
  };
  const goTo = (openDialog: () => void) => () => {
    close();
    openDialog();
  };

  return (
    <PageFrame phase={pagePhase(room)}>
      {/* The light changes in one hard cut. Safari can leave the last stroke on the page unless it is hidden. */}
      <div
        key={room.status}
        className="woodcut-cut"
        aria-hidden="true"
        onAnimationEnd={event => { event.currentTarget.hidden = true; }}
      />
      <h1 className="sr-only">{t('app.title')}</h1>
      <div className="woodcut-bar">
        <strong>{hasRound ? t(room.status === 'night' ? 'night.nightTag' : 'dawn.dawnTag', { round: room.round || 1 }) : room.code}</strong>
        <PhaseTimer />
        <span className="woodcut-bar-end">
          {hasRound && !isSpectator && <button type="button" onClick={() => open('role')}>{t('table.role')}</button>}
          <button type="button" onClick={() => open('menu')}>{t('table.menu')}</button>
        </span>
      </div>
      <PassPhone />
      {connectionProblem && (
        <p role="status" className="woodcut-notice mx-5">
          {t(connectionProblem === 'full' ? 'errors.serverFull' : 'connection.lost')}
        </p>
      )}
      <div className="woodcut-notices woodcut-recut">
        <TutorialTip />
        {isPlaying && <LoverNote />}
        {isPlaying && <TurnedNote />}
        {isPlaying && <AwayPlayers />}
      </div>
      <Suspense fallback={<div className="woodcut-body woodcut-recut"><PhaseLoader /></div>}>{children}</Suspense>

      {sheet === 'role' && <Sheet title={t('table.myRole')} onClose={close}><SecretPage /></Sheet>}
      {sheet === 'menu' && (
        <Sheet title={t('table.menu')} onClose={close}>
          <button type="button" className="woodcut-line" onClick={goTo(onOpenShare)}>{t('lobby.invite')} ({room.code})</button>
          <button type="button" className="woodcut-line" onClick={goTo(onOpenGuide)}>{t('home.guideLink')}</button>
          <button type="button" className="woodcut-line" onClick={goTo(onOpenSettings)}>{t('home.settingsLink')}</button>
          <button type="button" className="woodcut-line" onClick={toggleSound}>{t(soundEnabled ? 'header.soundOn' : 'header.soundOff')}</button>
          <button
            type="button"
            className="woodcut-line"
            onClick={() => {
              if (window.confirm(t('header.leaveConfirm'))) leaveRoom();
            }}
          >
            {t('header.leave')}
          </button>
          <div className="woodcut-recut woodcut-menu-extras">
            {isPlaying && !isSpectator && <Notebook />}
            {isPlaying && <ManagePlayers />}
            <Spectators />
          </div>
        </Sheet>
      )}
    </PageFrame>
  );
}
