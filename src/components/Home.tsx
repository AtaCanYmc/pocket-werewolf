import { useState } from 'react';
import CreateForm from '@/components/home/CreateForm';
import JoinForm from '@/components/home/JoinForm';
import ProfileFields from '@/components/home/ProfileFields';
import ServerNotice from '@/components/home/ServerNotice';
import TvWaiting from '@/components/home/TvWaiting';
import StatsModal from '@/components/modals/StatsModal';
import { HOUSE_RULES } from '@/config/houseRules';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { UserProfile } from '@/types/game';
import { deckFromUrl, forgetDeckLink } from '@/utils/deckLink';
import { haptics } from '@/utils/haptics';
import { playerStats } from '@/utils/playerStats';
import { sizeOf } from '@/utils/savedDecks';
import { hasChosenName } from '@/utils/session';
import { forgetTvLink, isTvLink, tvCodeFromUrl } from '@/utils/tvLink';
import Page from '@/woodcut/Page';
import WolfAndSun from '@/woodcut/WolfAndSun';

interface HomeProps {
  onOpenSettings: () => void;
  onOpenGuide?: () => void;
  onOpenPwaGuide?: () => void;
}

/**
 * The title page: everything needed to get to a table, on one screen. Someone who opens
 * an invitation is only asked for their name.
 */
export default function Home({ onOpenSettings, onOpenGuide, onOpenPwaGuide }: HomeProps) {
  const { profile: savedProfile, updateProfile, credentials, error } = useGame();
  const { t } = useTranslation();
  const [invitedTo] = useState(() => new URLSearchParams(window.location.search).get('code')?.trim().toUpperCase() ?? '');
  const [isInvited, setIsInvited] = useState<boolean>(invitedTo !== '');
  const [isJoining, setIsJoining] = useState<boolean>(isInvited);
  const [joinCode, setJoinCode] = useState<string>(invitedTo);
  // An invented name would look like an answer to the question
  const [profile, setProfile] = useState<UserProfile>(() => isInvited && !hasChosenName() ? { ...savedProfile, name: '' } : savedProfile);
  const [sharedDeck, setSharedDeck] = useState(deckFromUrl);
  const stats = playerStats.use();
  const [showStats, setShowStats] = useState<boolean>(false);
  const [isTv, setIsTv] = useState<boolean>(isTvLink);
  const [waitingTv] = useState(tvCodeFromUrl);

  const links = [
    { label: t('home.guideLink'), open: onOpenGuide },
    { label: stats.played > 0 ? `${t('stats.title')} (${stats.played})` : t('stats.title'), open: () => setShowStats(true) },
    { label: t('home.installLink'), open: onOpenPwaGuide },
    { label: t('home.settingsLink'), open: onOpenSettings }
  ];

  if (isTv) {
    return (
      <TvWaiting
        onBack={() => {
          forgetTvLink();
          setIsTv(false);
        }}
      />
    );
  }

  const actions = (
    <>
      {isJoining ? (
        <JoinForm
          key={String(isInvited)}
          profile={profile}
          code={joinCode}
          onCodeChange={setJoinCode}
          isInvited={isInvited}
          onOpenSettings={onOpenSettings}
          onShowTv={() => setIsTv(true)}
          onBack={() => {
            setIsJoining(false);
            setIsInvited(false);
            if (!profile.name) setProfile({ ...profile, name: savedProfile.name });
          }}
        />
      ) : (
        <CreateForm profile={profile} sharedDeck={sharedDeck} onOpenSettings={onOpenSettings} onJoin={() => setIsJoining(true)} />
      )}
      {!isInvited && <nav className="woodcut-links" aria-label={t('table.menu')}>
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
      </nav>}
    </>
  );

  return (
    <Page phase="menu" actions={actions}>
      <div className="woodcut-title-page">
        <WolfAndSun />
        <h1 className="woodcut-title">{t('app.title')}</h1>
        <p className="woodcut-lead">{isInvited ? t('home.invited', { code: invitedTo }) : t('landing.heroLead')}</p>

        {!credentials.isConfigured ? (
          <button type="button" className="woodcut-notice" onClick={onOpenSettings}>
            {t('home.supabaseWarning')} <u>{t('home.setupBtn')}</u>
          </button>
        ) : error && <p role="alert" className="woodcut-notice">{error}</p>}
        <ServerNotice isInvited={isInvited} onOpenSettings={onOpenSettings} />

        {waitingTv && (
          <p role="status" className="woodcut-notice">
            {t('tv.waitingForRoom', { code: waitingTv, invite: t('lobby.invite'), show: t('tv.openBtn') })}
          </p>
        )}
        {sharedDeck && (
          <section className="woodcut-notice" aria-label={t('sharedDeck.title')}>
            <strong className="block break-words">{sharedDeck.name || t('sharedDeck.title')} ({sizeOf(sharedDeck.deck)})</strong>
            <p>{sharedDeck.deck.map(({ role, count }) => `${count > 1 ? `${count} × ` : ''}${t(`roles.${role}.name`)}`).join(', ')}</p>
            {sharedDeck.rules && (
              <p>
                {[
                  sharedDeck.rules.mode === 'one_night' && t('lobby.mode_one_night'),
                  ...HOUSE_RULES.filter(({ key }) => sharedDeck.rules?.[key] !== undefined)
                    .map(({ key, text }) => `${t(`lobby.${text}`)}: ${t(sharedDeck.rules?.[key] ? 'lobby.settingOn' : 'lobby.settingOff')}`)
                ].filter(Boolean).join(', ')}
              </p>
            )}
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

        <ProfileFields
          profile={profile}
          onChange={setProfile}
          onSave={({ name, avatar }) => updateProfile(name, avatar)}
          question={isInvited ? t('home.nameQuestion') : undefined}
        />
      </div>
      {showStats && <StatsModal onClose={() => setShowStats(false)} />}
    </Page>
  );
}
