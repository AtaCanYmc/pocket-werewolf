import { FormEvent, useEffect, useState } from 'react';
import { checkAdminPasswordRequired } from '@/services/gameEngine';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { UserProfile } from '@/types/game';
import { forgetDeckLink } from '@/utils/deckLink';
import { haptics } from '@/utils/haptics';
import { SharedDeck } from '@/utils/savedDecks';

interface CreateFormProps {
  profile: UserProfile;
  sharedDeck: SharedDeck | null;
  onOpenSettings: () => void;
  onJoin: () => void;
}

/** Opens a room or a practice game, or leads to the room of someone else. */
export default function CreateForm({ profile, sharedDeck, onOpenSettings, onJoin }: CreateFormProps) {
  const { updateProfile, createRoom, startPractice, credentials, loading } = useGame();
  const { t } = useTranslation();
  // Whoever runs the Supabase project can ask for a password
  const [requiresAdminPassword, setRequiresAdminPassword] = useState<boolean>(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState<string>(() => {
    try {
      return sessionStorage.getItem('PW_ADMIN_PASSWORD') || '';
    } catch {
      return '';
    }
  });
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

    updateProfile(profile.name, profile.avatar);
    try {
      await open(adminPasswordInput.trim());
      if (requiresAdminPassword) {
        try { sessionStorage.setItem('PW_ADMIN_PASSWORD', adminPasswordInput.trim()); } catch { /* ignore */ }
      }
      setAdminPasswordError(null);
      haptics.success();
    } catch (err: unknown) {
      if (err instanceof Error && err.message.toLowerCase().includes('admin password')) {
        setAdminPasswordError(t('home.adminPasswordError'));
      }
    }
  };

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    openRoom(async (adminPassword) => {
      await createRoom(sharedDeck?.deck, sharedDeck?.rules, adminPassword);
      if (sharedDeck) forgetDeckLink();
    });
  };

  return (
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
      <div className="woodcut-pair">
        <button
          type="button"
          className="woodcut-button"
          onClick={() => {
            haptics.tap();
            onJoin();
          }}
        >
          {t('home.joinTab')}
        </button>
        <button type="button" disabled={loading} onClick={() => openRoom(startPractice)} className="woodcut-button">
          {t('tutorial.startBtn')}
        </button>
      </div>
    </form>
  );
}
