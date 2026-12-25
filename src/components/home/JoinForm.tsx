import { useState } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { UserProfile } from '@/types/game';
import { formatErrorMessage, needsRoomPassword, translateError } from '@/utils/errors';
import { haptics } from '@/utils/haptics';

interface JoinFormProps {
  profile: UserProfile;
  code: string;
  onCodeChange: (code: string) => void;
  /** The code came with an invitation, so there is nothing to ask but the name. */
  isInvited: boolean;
  onOpenSettings: () => void;
  onBack: () => void;
  /** Without a code, the TV gets its room from the host's phone. */
  onShowTv: () => void;
}

/** Enters a room, and asks for its password only when the database does. */
export default function JoinForm({ profile, code, onCodeChange, isInvited, onOpenSettings, onBack, onShowTv }: JoinFormProps) {
  const { updateProfile, joinRoom, credentials, loading } = useGame();
  const { t } = useTranslation();
  // Set once the database has asked for a password for this code
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [password, setPassword] = useState<string>('');

  const join = async (asTv: boolean) => {
    haptics.tap();
    if (!credentials.isConfigured) {
      onOpenSettings();
      return;
    }
    updateProfile(profile.name, profile.avatar);
    try {
      await joinRoom(code, password, asTv);
      haptics.success();
      // Not every TV allows it, and the page works without
      if (asTv) document.documentElement.requestFullscreen?.().catch(() => {});
    } catch (err: unknown) {
      if (needsRoomPassword(err)) {
        setPasswordNotice(translateError(formatErrorMessage(err), t));
        setPassword('');
      }
    }
  };

  const canJoin = !loading && code.trim() !== '' && (passwordNotice === null || password.trim() !== '');

  return (
    <form
      className="woodcut-form"
      onSubmit={(e) => {
        e.preventDefault();
        join(false);
      }}
    >
      {!isInvited && (
        <>
          <label htmlFor="room-code">{t('home.joinSubtitle')}</label>
          <input
            id="room-code"
            type="text"
            value={code}
            onChange={(e) => {
              onCodeChange(e.target.value.toUpperCase());
              setPasswordNotice(null);
              setPassword('');
            }}
            placeholder={t('home.codePlaceholder')}
            maxLength={8}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck="false"
            className="woodcut-input text-center"
          />
        </>
      )}
      {passwordNotice && (
        <>
          <label htmlFor="room-password">{t('roomPassword.title')}</label>
          <input
            id="room-password"
            type="password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            maxLength={50}
            autoComplete="off"
            aria-describedby="room-password-notice"
            className="woodcut-input"
          />
          <p id="room-password-notice" role="alert" className="font-bold">{passwordNotice}</p>
        </>
      )}
      <button type="submit" disabled={!canJoin || (isInvited && !profile.name.trim())} className="woodcut-button" data-main>
        {t(loading ? 'home.joiningBtn' : 'home.joinBtn')}
      </button>
      {!isInvited && (
        <button type="button" disabled={code.trim() !== '' && !canJoin} className="woodcut-button" onClick={() => code.trim() ? join(true) : onShowTv()}>
          {t('tv.openBtn')}
        </button>
      )}
      <button
        type="button"
        className={isInvited ? 'touch-target underline underline-offset-4' : 'woodcut-button'}
        onClick={() => {
          haptics.tap();
          onBack();
        }}
      >
        {t(isInvited ? 'home.otherOptions' : 'home.back')}
      </button>
    </form>
  );
}
