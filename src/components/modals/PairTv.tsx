import { FormEvent, useState } from 'react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { useToast } from '@/context/ToastContext';
import { errorTexts } from '@/i18n/errorTexts';
import { pairTv } from '@/services/tvService';
import { formatErrorMessage, translateError } from '@/utils/errors';
import { haptics } from '@/utils/haptics';
import { tvUrl } from '@/utils/tvLink';
import Sheet from '@/woodcut/Sheet';

interface PairTvProps {
  /** From the QR code on the TV */
  scannedCode?: string;
  onClose: () => void;
}

/** Puts the room on a TV that shows a code. */
export default function PairTv({ scannedCode = '', onClose }: PairTvProps) {
  const { room, isHost } = useGame();
  const { t } = useTranslation();
  const { showSuccess } = useToast();
  const [code, setCode] = useState<string>(scannedCode);
  const [notice, setNotice] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  if (!room) return null;

  const pair = async (event: FormEvent) => {
    event.preventDefault();
    haptics.tap();
    setIsBusy(true);
    setNotice(null);
    try {
      if (await pairTv(room.id, code)) {
        showSuccess(t('tv.paired'));
        onClose();
        return;
      }
      setNotice(t('tv.codeUnknown'));
    } catch (err: unknown) {
      setNotice(translateError(formatErrorMessage(err), t));
    }
    setIsBusy(false);
  };

  return (
    <Sheet title={t('tv.openBtn')} onClose={onClose}>
      {!isHost ? <p className="woodcut-ask">{translateError(errorTexts.hostOnly, t)}</p> : (
        <form className="woodcut-form" onSubmit={pair}>
          {!scannedCode && <p className="break-words">{t('tv.pairHow', { address: tvUrl().replace(/^https?:\/\//, '') })}</p>}
          <label htmlFor="tv-code">{t('tv.codeLabel')}</label>
          <input
            id="tv-code"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            maxLength={10}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck="false"
            className="woodcut-input text-center"
          />
          {notice && <p role="alert" className="font-bold">{notice}</p>}
          <button type="submit" className="woodcut-button" data-main disabled={isBusy || !code.trim()}>{t('tv.pairBtn')}</button>
          <p className="woodcut-hint">{t('tv.pairHint')}</p>
        </form>
      )}
    </Sheet>
  );
}
