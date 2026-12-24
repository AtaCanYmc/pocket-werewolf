import React, { useState, useEffect, lazy, Suspense } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { useToast } from '@/context/ToastContext';
import Header from '@/components/common/Header';
import Narrator from '@/components/common/Narrator';
import PhaseLoader from '@/components/common/PhaseLoader';
import ToastContainer from '@/components/common/ToastContainer';
import Spectators from '@/components/game/Spectators';
import LoverNote from '@/components/game/LoverNote';
import TutorialTip from '@/components/game/TutorialTip';
import { Notebook } from '@/components/game/PlayerNotes';
import { AwayPlayers, ManagePlayers } from '@/components/game/InactivePlayers';
import { useTabTitle } from '@/hooks/useTabTitle';
import { RoomStatus } from '@/types/game';
import { followGame } from '@/utils/appUpdate';

// Code Splitting & Dynamic Imports for Phase & Modal Components
const GameFrame = lazy(() => import('@/components/game/GameFrame'));
const Home = lazy(() => import('@/components/Home'));
const LobbyView = lazy(() => import('@/components/lobby/LobbyView'));
const RoleRevealPhase = lazy(() => import('@/components/game/RoleRevealPhase'));
const NightPhase = lazy(() => import('@/components/game/NightPhase'));
const HunterShotPhase = lazy(() => import('@/components/game/HunterShotPhase'));
const DawnPhase = lazy(() => import('@/components/game/DawnPhase'));
const DayPhase = lazy(() => import('@/components/game/DayPhase'));
const VotingPhase = lazy(() => import('@/components/game/VotingPhase'));
const GameOverPhase = lazy(() => import('@/components/game/GameOverPhase'));
const SpectatorView = lazy(() => import('@/components/game/SpectatorView'));
const SettingsModal = lazy(() => import('@/components/modals/SettingsModal'));
const RoleGuideModal = lazy(() => import('@/components/modals/RoleGuideModal'));
const PwaGuideModal = lazy(() => import('@/components/modals/PwaGuideModal'));
const ShareModal = lazy(() => import('@/components/modals/ShareModal'));

/** Phases that already have their woodcut page. The others keep the old look for now. */
const PAGES: RoomStatus[] = ['lobby', 'role_reveal', 'night', 'dawn', 'voting'];

const REPO_URL = 'https://github.com/AtaCanYmc/pocket-werewolf';
const FOOTER_LINKS = [
  { href: REPO_URL, label: 'landing.sourceLink' },
  { href: 'https://youtu.be/p_DoCfhigFc', label: 'landing.videoLink' },
  { href: `${REPO_URL}/issues`, label: 'landing.issueLink' },
];

export default function App() {
  const { room, isSpectator, error, connectionLost, resuming, cancelResume } = useGame();
  const { t } = useTranslation();
  const { showError } = useToast();
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(false);
  const [isPwaGuideOpen, setIsPwaGuideOpen] = useState<boolean>(false);
  const [isShareOpen, setIsShareOpen] = useState<boolean>(false);

  // Sync game engine / network errors with Toast notification system
  useEffect(() => {
    if (error) {
      showError(error);
    }
  }, [error, showError]);

  useEffect(() => followGame(room?.status), [room?.status]);
  useTabTitle(room);

  const isMenu = !room && !resuming;
  const isPage = Boolean(room && !isSpectator && PAGES.includes(room.status));
  const isPlaying = room && room.status !== 'lobby' && room.status !== 'ended';

  // Dynamic phase renderer based on active room status
  const renderGameContent = () => {
    if (!room && resuming) {
      return (
        <PhaseLoader label={t('connection.resuming')}>
          <button
            type="button"
            onClick={cancelResume}
            className="touch-target mt-4 px-4 py-2 rounded-xl bg-surface-light border border-surface-border text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            {t('connection.giveUp')}
          </button>
        </PhaseLoader>
      );
    }

    if (!room) {
      return (
        <Home
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenGuide={() => setIsGuideOpen(true)}
          onOpenPwaGuide={() => setIsPwaGuideOpen(true)}
        />
      );
    }

    if (isSpectator) return <SpectatorView />;

    switch (room.status) {
      case 'lobby':
        return <LobbyView onOpenShare={() => setIsShareOpen(true)} />;
      case 'role_reveal':
        return <RoleRevealPhase />;
      case 'night':
        return <NightPhase />;
      case 'hunter_shot':
        return <HunterShotPhase />;
      case 'dawn':
        return <DawnPhase />;
      case 'day':
        return <DayPhase />;
      case 'voting':
        return <VotingPhase />;
      case 'ended':
        return <GameOverPhase />;
      default:
        return <LobbyView onOpenShare={() => setIsShareOpen(true)} />;
    }
  };

  return (
    <div className="min-h-screen min-h-[100dvh] flex flex-col justify-between bg-background text-slate-900 dark:text-slate-100 selection:bg-blood selection:text-white transition-colors duration-300">
      {/* Global Toast Notifications */}
      <ToastContainer />
      <Narrator />

      {/* Top Header Navigation. The pages have a menu of their own. */}
      {!isMenu && !isPage && (
        <Header
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenGuide={() => setIsGuideOpen(true)}
          onOpenShare={() => setIsShareOpen(true)}
        />
      )}

      {room && !isPage && connectionLost && (
        <div role="status" className="sticky top-0 z-40 px-4 py-2 text-center text-xs font-medium bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-200 border-b border-amber-500/40">
          {t('connection.lost')}
        </div>
      )}

      {/* Main Game Phase Content with Suspense Loading */}
      <main className={isMenu || isPage ? 'h-[100dvh] flex flex-col' : 'flex-1 w-full max-w-5xl mx-auto px-2.5 sm:px-6 py-2.5 sm:py-6 flex flex-col'}>
        {isPage ? (
          <Suspense fallback={<PhaseLoader />}>
            <GameFrame
              onOpenSettings={() => setIsSettingsOpen(true)}
              onOpenGuide={() => setIsGuideOpen(true)}
              onOpenShare={() => setIsShareOpen(true)}
            >
              {renderGameContent()}
            </GameFrame>
          </Suspense>
        ) : (
          <>
            <TutorialTip />
            {isPlaying && <LoverNote />}
            {isPlaying && <AwayPlayers />}
            <Suspense fallback={<PhaseLoader />}>
              {renderGameContent()}
              {isPlaying && !isSpectator && <Notebook />}
              {isPlaying && <ManagePlayers />}
              <Spectators />
            </Suspense>
          </>
        )}
      </main>

      {/* Footer */}
      {!isPage && <footer className="w-full border-t border-surface-border px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-x-6">
          <p className="text-center">{t('app.footer')}</p>
          <nav className="flex flex-wrap justify-center gap-x-5">
            {FOOTER_LINKS.map(({ href, label }) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="touch-target inline-flex items-center justify-center hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4"
              >
                {t(label)}
              </a>
            ))}
          </nav>
        </div>
      </footer>}

      {/* Modals wrapped in Suspense */}
      <Suspense fallback={null}>
        {isSettingsOpen && <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />}
        {isGuideOpen && <RoleGuideModal isOpen={isGuideOpen} onClose={() => setIsGuideOpen(false)} />}
        {isPwaGuideOpen && <PwaGuideModal isOpen={isPwaGuideOpen} onClose={() => setIsPwaGuideOpen(false)} />}
        {isShareOpen && <ShareModal isOpen={isShareOpen} onClose={() => setIsShareOpen(false)} />}
      </Suspense>
    </div>
  );
}
