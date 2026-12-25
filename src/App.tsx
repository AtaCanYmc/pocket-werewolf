import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { websiteUrl } from '@/config/website';
import { useToast } from '@/context/ToastContext';
import Narrator from '@/components/common/Narrator';
import PhaseLoader from '@/components/common/PhaseLoader';
import ToastContainer from '@/components/common/ToastContainer';
import { useTabTitle } from '@/hooks/useTabTitle';
import { Handover } from '@/components/game/PassPhone';
import { phoneSeats, roomToResume } from '@/utils/phoneSeats';
import { followGame } from '@/utils/appUpdate';
import { tvScreen } from '@/utils/tvScreen';
import { forgetTvLink, tvCodeFromUrl } from '@/utils/tvLink';
import { pagePhase } from '@/woodcut/pagePhase';
import '@/woodcut/woodcut.css';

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
const TvScreen = lazy(() => import('@/components/game/TvScreen'));
const SettingsModal = lazy(() => import('@/components/modals/SettingsModal'));
const RoleGuideModal = lazy(() => import('@/components/modals/RoleGuideModal'));
const PwaGuideModal = lazy(() => import('@/components/modals/PwaGuideModal'));
const PairTv = lazy(() => import('@/components/modals/PairTv'));
const ShareModal = lazy(() => import('@/components/modals/ShareModal'));

const REPO_URL = 'https://github.com/AtaCanYmc/pocket-werewolf';
const FOOTER_LINKS = [
  { href: REPO_URL, label: 'landing.sourceLink' },
  { href: 'https://youtu.be/p_DoCfhigFc', label: 'landing.videoLink' },
  { href: `${REPO_URL}/issues`, label: 'landing.issueLink' },
];

export default function App() {
  const { room, isSpectator, error, resuming, cancelResume } = useGame();
  const { t, language } = useTranslation();
  const { showError } = useToast();
  const tvRoomId = tvScreen.use().roomId;
  // Starts anew with everyone who gets the phone, and with a reload
  const [isHandedOver, setIsHandedOver] = useState<boolean>(() => {
    const { room: sharedRoom } = phoneSeats.get();
    return sharedRoom === null || sharedRoom.id !== roomToResume()?.id;
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(false);
  const [isPwaGuideOpen, setIsPwaGuideOpen] = useState<boolean>(false);
  // From the QR code of a TV. It waits until this phone is in a room.
  const [scannedTv, setScannedTv] = useState<string | null>(tvCodeFromUrl);
  const [isShareOpen, setIsShareOpen] = useState<boolean>(false);

  // Sync game engine / network errors with Toast notification system
  useEffect(() => {
    if (error) {
      showError(error);
    }
  }, [error, showError]);

  useEffect(() => followGame(room?.status), [room?.status]);
  useTabTitle(room);

  // The browser paints its own bars in the color around the page
  const phase = pagePhase(room);
  const pageRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const paper = getComputedStyle(pageRef.current!).getPropertyValue('--paper').trim();
    document.body.style.backgroundColor = paper;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', paper);
  }, [phase]);

  const isMenu = !room && !resuming;

  // Dynamic phase renderer based on active room status
  const renderGameContent = () => {
    if (!room && resuming) {
      return (
        <PhaseLoader label={t('connection.resuming')}>
          <button
            type="button"
            onClick={cancelResume}
            className="woodcut-button woodcut-small"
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

    if (isSpectator) return tvRoomId === room.id ? <TvScreen /> : <SpectatorView />;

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
    <div ref={pageRef} className="woodcut-root min-h-[100dvh] flex flex-col justify-between" data-phase={phase}>
      {/* Global Toast Notifications */}
      <ToastContainer />
      <Narrator />

      {/* The pages bring their own menu */}
      <main className="h-[100dvh] flex flex-col">
        <Suspense fallback={<PhaseLoader />}>
          {!isHandedOver && (room || resuming) ? <Handover onTaken={() => setIsHandedOver(true)} /> : room ? (
            <GameFrame
              onOpenSettings={() => setIsSettingsOpen(true)}
              onOpenGuide={() => setIsGuideOpen(true)}
              onOpenShare={() => setIsShareOpen(true)}
            >
              {renderGameContent()}
            </GameFrame>
          ) : renderGameContent()}
        </Suspense>
      </main>

      {/* Footer */}
      {isMenu && <footer className="w-full px-5 pt-3 pb-[max(0.75rem,var(--sab))] text-base">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-x-6">
          <p className="text-center">{t('app.footer')}</p>
          <nav className="flex flex-wrap justify-center gap-x-5">
            {[...FOOTER_LINKS, { href: websiteUrl(language, 'privacy'), label: 'landing.privacyLink' }].map(({ href, label }) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="touch-target inline-flex items-center justify-center underline underline-offset-4"
              >
                {t(label)}
              </a>
            ))}
          </nav>
        </div>
      </footer>}

      {/* Modals wrapped in Suspense */}
      <Suspense fallback={null}>
        {isSettingsOpen && <SettingsModal onClose={() => setIsSettingsOpen(false)} />}
        {isGuideOpen && <RoleGuideModal onClose={() => setIsGuideOpen(false)} />}
        {isPwaGuideOpen && <PwaGuideModal onClose={() => setIsPwaGuideOpen(false)} />}
        {scannedTv && room && !isSpectator && isHandedOver && (
          <PairTv
            scannedCode={scannedTv}
            onClose={() => {
              forgetTvLink();
              setScannedTv(null);
            }}
          />
        )}
        {isShareOpen && <ShareModal onClose={() => setIsShareOpen(false)} />}
      </Suspense>
    </div>
  );
}
