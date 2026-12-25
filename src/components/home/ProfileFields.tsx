import { useState } from 'react';
import PrivacyLink from '@/components/PrivacyLink';
import { useTranslation } from '@/context/LanguageContext';
import { UserProfile } from '@/types/game';
import { haptics } from '@/utils/haptics';
import { AVATARS } from '@/utils/session';
import Head from '@/woodcut/Head';

interface ProfileFieldsProps {
  profile: UserProfile;
  onChange: (profile: UserProfile) => void;
  /** The profile is complete for now, so it can be kept. */
  onSave: (profile: UserProfile) => void;
  /** Asks for the name above the field instead of only naming it for a screen reader. */
  question?: string;
}

/** The player's name, and the head that opens a choice of others. */
export default function ProfileFields({ profile, onChange, onSave, question }: ProfileFieldsProps) {
  const { t } = useTranslation();
  const [showHeads, setShowHeads] = useState<boolean>(false);

  return (
    <>
      {question && <label htmlFor="player-name" className="woodcut-ask">{question}</label>}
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
          <Head id="" avatar={profile.avatar} isAlive />
        </button>
        {!question && <label htmlFor="player-name" className="sr-only">{t('home.playerName')}</label>}
        <input
          id="player-name"
          type="text"
          value={profile.name}
          maxLength={20}
          autoComplete="nickname"
          onChange={(e) => onChange({ ...profile, name: e.target.value })}
          onBlur={() => onSave(profile)}
          placeholder={t('home.enterName')}
          className="woodcut-input"
        />
      </div>
      <PrivacyLink />
      {showHeads && (
        <div className="woodcut-heads" role="group" aria-label={t('home.changeAvatar')}>
          {AVATARS.map((avatar, i) => (
            <button
              key={avatar}
              type="button"
              aria-pressed={profile.avatar === avatar}
              aria-label={`${i + 1} / ${AVATARS.length}`}
              onClick={() => {
                haptics.tap();
                setShowHeads(false);
                onChange({ ...profile, avatar });
                onSave({ ...profile, avatar });
              }}
            >
              <Head id="" avatar={avatar} isAlive />
            </button>
          ))}
        </div>
      )}
    </>
  );
}
