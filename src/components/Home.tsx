import React, { useState, useEffect } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { AVATARS } from '@/utils/session';
import { checkAdminPasswordRequired } from '@/services/gameEngine';
import { haptics } from '@/utils/haptics';
import { formatErrorMessage, needsRoomPassword, translateError } from '@/utils/errors';
import { deckFromUrl, forgetDeckLink } from '@/utils/deckLink';
import { playerStats } from '@/utils/playerStats';
import { sizeOf } from '@/utils/savedDecks';
import StatsModal from '@/components/modals/StatsModal';
import Head from '@/woodcut/Head';
import Page from '@/woodcut/Page';
import WolfAndSun from '@/woodcut/WolfAndSun';

interface HomeProps {
  onOpenSettings: () => void;
  onOpenGuide?: () => void;
  onOpenPwaGuide?: () => void;
}

/** The title page: everything needed to get to a table, on one screen. */
export default function Home({ onOpenSettings, onOpenGuide, onOpenPwaGuide }: HomeProps) {
  const { profile, updateProfile, createRoom, startPractice, joinRoom, credentials, loading, error } = useGame();
  const { t } = useTranslation();
  const initialJoinCode = new URLSearchParams(window.location.search).get('code')?.toUpperCase() ?? '';
  const [name, setName] = useState<string>(profile.name);
  const [avatar, setAvatar] = useState<string>(profile.avatar);
  const [joinCode, setJoinCode] = useState<string>(initialJoinCode);
  // Set once the database has asked for a password for this code
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [roomPassword, setRoomPassword] = useState<string>('');
  const [isJoining, setIsJoining] = useState<boolean>(Boolean(initialJoinCode));
  const [sharedDeck, setSharedDeck] = useState(deckFromUrl);
  const [showHeads, setShowHeads] = useState<boolean>(false);
  const stats = playerStats.use();
  const [showStats, setShowStats] = useState<boolean>(false);

  // Dynamic Supabase / Env Admin Password Check
  const [requiresAdminPassword, setRequiresAdminPassword] = useState<boolean>(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState<string>(() => sessionStorage.getItem('PW_ADMIN_PASSWORD') || '');
  const [adminPasswordError, setAdminPasswordError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    checkAdminPasswordRequired().then((required) => {
      if (isMounted) setRequiresAdminPassword(required);
    });
    return () => {
      isMounted = false;
    };
  }, [credentials]);

  const handleSaveProfile = () => {
    updateProfile(name, avatar);
  };

  const openRoom = async (open: (adminPassword: string) => Promise<unknown>) => {
    haptics.tap();
    if (!credentials.isConfigured) {
      onOpenSettings();
      return;
    }

    if (requiresAdminPassword && !adminPasswordInput.trim()) {
      setAdminPasswordError(t('home.adminPasswordError'));
      return;
    }

    updateProfile(name, avatar);
    try {
      await open(adminPasswordInput.trim());
      if (requiresAdminPassword) {
        sessionStorage.setItem('PW_ADMIN_PASSWORD', adminPasswordInput.trim());
      }
      setAdminPasswordError(null);
      haptics.success();
    } catch (err: unknown) {
      if (err instanceof Error && err.message.toLowerCase().includes('admin password')) {
        setAdminPasswordError(t('home.adminPasswordError'));
      }
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    openRoom(async (adminPassword) => {
      await createRoom(sharedDeck?.deck, undefined, adminPassword);
      if (sharedDeck) forgetDeckLink();
    });
  };

  const join = async (asTv: boolean) => {
    if (!joinCode.trim()) return;
    haptics.tap();
    if (!credentials.isConfigured) {
      onOpenSettings();
      return;
    }
    updateProfile(name, avatar);
    try {
      await joinRoom(joinCode, roomPassword, asTv);
      haptics.success();
      // Not every TV allows it, and the page works without
      if (asTv) document.documentElement.requestFullscreen?.().catch(() => {});
    } catch (err: unknown) {
      if (needsRoomPassword(err)) {
        setPasswordNotice(translateError(formatErrorMessage(err), t));
        setRoomPassword('');
      }
    }
  };

  const canJoin = !loading && joinCode.trim() !== '' && (passwordNotice === null || roomPassword.trim() !== '');

  const links = [
    { label: t('home.guideLink'), open: onOpenGuide },
    { label: stats.played > 0 ? `${t('stats.title')} (${stats.played})` : t('stats.title'), open: () => setShowStats(true) },
    { label: t('home.installLink'), open: onOpenPwaGuide },
    { label: t('home.settingsLink'), open: onOpenSettings }
  ];

  const actions = (
    <>
      {isJoining ? (
        <form
          className="woodcut-form"
          onSubmit={(e) => {
            e.preventDefault();
            join(false);
          }}
        >
          <label htmlFor="room-code">{t('home.joinSubtitle')}</label>
          <input
            id="room-code"
            type="text"
            value={joinCode}
            onChange={(e) => {
              setJoinCode(e.target.value.toUpperCase());
              setPasswordNotice(null);
              setRoomPassword('');
            }}
            placeholder={t('home.codePlaceholder')}
            maxLength={8}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck="false"
            className="woodcut-input text-center"
          />
          {passwordNotice && (
            <>
              <label htmlFor="room-password">{t('roomPassword.title')}</label>
              <input
                id="room-password"
                type="password"
                autoFocus
                value={roomPassword}
                onChange={(e) => setRoomPassword(e.target.value)}
                maxLength={50}
                autoComplete="off"
                aria-describedby="room-password-notice"
                className="woodcut-input"
              />
              <p id="room-password-notice" role="alert" className="font-bold">{passwordNotice}</p>
            </>
          )}
          <button
            type="submit"
            disabled={!canJoin}
            className="woodcut-button"
            data-main
          >
            {t(loading ? 'home.joiningBtn' : 'home.joinBtn')}
          </button>
          <button type="button" disabled={!canJoin} className="woodcut-button" onClick={() => join(true)}>
            {t('tv.openBtn')}
          </button>
          <button
            type="button"
            className="woodcut-button"
            onClick={() => {
              haptics.tap();
              setIsJoining(false);
            }}
          >
            {t('home.back')}
          </button>
        </form>
      ) : (
        <form onSubmit={handleCreate} className="woodcut-form">
          {requiresAdminPassword && (
            <>
              <label htmlFor="admin-password">{t('home.adminPasswordLabel')}</label>
              <input
                id="admin-password"
                type="password"
                value={adminPasswordInput}
                onChange={(e) => {
                  setAdminPasswordInput(e.target.value);
                  if (adminPasswordError) setAdminPasswordError(null);
                }}
                placeholder={t('home.adminPasswordPlaceholder')}
                autoComplete="current-password"
                aria-describedby={adminPasswordError ? 'admin-password-error' : undefined}
                className="woodcut-input"
              />
              {adminPasswordError && <p id="admin-password-error" role="alert" className="font-bold">{adminPasswordError}</p>}
            </>
          )}
          <button type="submit" disabled={loading} className="woodcut-button" data-main>
            {t(loading ? 'home.creatingBtn' : sharedDeck ? 'sharedDeck.createBtn' : 'home.createBtn')}
          </button>
          <button
            type="button"
            className="woodcut-button"
            onClick={() => {
              haptics.tap();
              setIsJoining(true);
            }}
          >
            {t('home.joinTab')}
          </button>
          <button type="button" disabled={loading} onClick={() => openRoom(startPractice)} className="woodcut-button">
            {t('tutorial.startBtn')}
          </button>
        </form>
      )}
      <nav className="woodcut-links" aria-label={t('table.menu')}>
        {links.map(({ label, open }) => open && (
          <button
            key={label}
            type="button"
            onClick={() => {
              haptics.tap();
              open();
            }}
          >
            {label}
          </button>
        ))}
      </nav>
    </>
  );

  return (
    <Page phase="menu" actions={actions}>
      <div className="woodcut-title-page">
        {!showHeads && <WolfAndSun />}
        <h1 className="woodcut-title">{t('app.title')}</h1>
        <p className="woodcut-lead">{t('landing.heroLead')}</p>

        {(error || !credentials.isConfigured) && (
          <button type="button" className="woodcut-notice" onClick={onOpenSettings}>
            {error || t('home.supabaseWarning')} <u>{t('home.setupBtn')}</u>
          </button>
        )}

        {sharedDeck && (
          <section className="woodcut-notice" aria-label={t('sharedDeck.title')}>
            <strong className="block break-words">{sharedDeck.name || t('sharedDeck.title')} ({sizeOf(sharedDeck.deck)})</strong>
            <p>{sharedDeck.deck.map(({ role, count }) => `${count > 1 ? `${count} × ` : ''}${t(`roles.${role}.name`)}`).join(', ')}</p>
            <button
              type="button"
              className="touch-target underline underline-offset-4"
              onClick={() => {
                haptics.tap();
                forgetDeckLink();
                setSharedDeck(null);
              }}
            >
              {t('sharedDeck.dismiss')}
            </button>
          </section>
        )}

        <div className="woodcut-me">
          <button
            type="button"
            aria-expanded={showHeads}
            aria-label={t('home.changeAvatar')}
            title={t('home.changeAvatar')}
            onClick={() => {
              haptics.tap();
              setShowHeads(!showHeads);
            }}
          >
            <Head id="" avatar={avatar} isAlive />
          </button>
          <label htmlFor="player-name" className="sr-only">{t('home.playerName')}</label>
          <input
            id="player-name"
            type="text"
            value={name}
            maxLength={20}
            autoComplete="nickname"
            onChange={(e) => setName(e.target.value)}
            onBlur={handleSaveProfile}
            placeholder={t('home.enterName')}
            className="woodcut-input"
          />
        </div>
        {showHeads && (
          <div className="woodcut-heads" role="group" aria-label={t('home.changeAvatar')}>
            {AVATARS.map((option, i) => (
              <button
                key={option}
                type="button"
                aria-pressed={avatar === option}
                aria-label={`${i + 1} / ${AVATARS.length}`}
                onClick={() => {
                  haptics.tap();
                  setAvatar(option);
                  setShowHeads(false);
                  updateProfile(name, option);
                }}
              >
                <Head id="" avatar={option} isAlive />
              </button>
            ))}
          </div>
        )}
      </div>
      {showStats && <StatsModal onClose={() => setShowStats(false)} />}
    </Page>
  );
}
