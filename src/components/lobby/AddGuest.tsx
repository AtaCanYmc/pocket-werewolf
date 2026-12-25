import { FormEvent, useState } from 'react';
import PrivacyLink from '@/components/PrivacyLink';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { formatErrorMessage, translateError } from '@/utils/errors';
import { haptics } from '@/utils/haptics';
import Sheet from '@/woodcut/Sheet';

/** Adds someone without a phone, who then plays on this one. */
export default function AddGuest({ onClose }: { onClose: () => void }) {
  const { room, addGuest } = useGame();
  const { t } = useTranslation();
  const [name, setName] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState<boolean>(false);
  const needsPassword = Boolean(room?.has_password);

  const add = async (event: FormEvent) => {
    event.preventDefault();
    haptics.tap();
    setIsAdding(true);
    setError(null);
    try {
      await addGuest(name.trim(), password);
      onClose();
    } catch (err: unknown) {
      setError(translateError(formatErrorMessage(err), t));
      setIsAdding(false);
    }
  };

  return (
    <Sheet title={t('sharedPhone.title')} onClose={onClose}>
      <p className="woodcut-ask">{t('sharedPhone.explain')}</p>
      <form className="woodcut-form" onSubmit={add}>
        <label htmlFor="guest-name">{t('sharedPhone.name')}</label>
        <input id="guest-name" type="text" value={name} maxLength={20} autoComplete="off" className="woodcut-input" onChange={e => setName(e.target.value)} />
        <PrivacyLink />
        {needsPassword && (
          <>
            <label htmlFor="guest-password">{t('roomPassword.title')}</label>
            <input id="guest-password" type="password" value={password} maxLength={50} autoComplete="off" className="woodcut-input" onChange={e => setPassword(e.target.value)} />
          </>
        )}
        {error && <p role="alert" className="font-bold">{error}</p>}
        <button type="submit" className="woodcut-button" data-main disabled={isAdding || !name.trim() || (needsPassword && !password.trim())}>
          {t('sharedPhone.add')}
        </button>
      </form>
      <p className="woodcut-hint">{t('sharedPhone.timeHint')}</p>
    </Sheet>
  );
}
