import { useEffect, useEffectEvent, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { useWakeLock } from '@/hooks/useWakeLock';
import { getTvRoom, offerTv } from '@/services/tvService';
import { formatErrorMessage, translateError } from '@/utils/errors';
import { tvUrl } from '@/utils/tvLink';
import Page from '@/woodcut/Page';

const POLL_MS = 3000;
/** The database forgets a code after 15 minutes. */
const NEW_CODE_MS = 14 * 60_000;

/** A TV without a room. The host scans its code with a phone, so nobody types with a remote control. */
export default function TvWaiting({ onBack }: { onBack: () => void }) {
  const { joinRoom } = useGame();
  const { t } = useTranslation();
  const [code, setCode] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  useWakeLock(true);

  const enter = useEffectEvent((roomCode: string) => joinRoom(roomCode, '', true));
  const explain = useEffectEvent((err: unknown) => setNotice(translateError(formatErrorMessage(err), t)));

  useEffect(() => {
    let isOver = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let offeredAt = 0;

    const check = async () => {
      try {
        if (Date.now() - offeredAt > NEW_CODE_MS) {
          const newCode = await offerTv();
          if (isOver) return;
          offeredAt = Date.now();
          setCode(newCode);
        } else {
          const roomCode = await getTvRoom();
          if (isOver) return;
          if (roomCode) {
            // If the room is closed by now, the next host needs a new code
            offeredAt = 0;
            await enter(roomCode);
            return;
          }
        }
        setNotice(null);
      } catch (err: unknown) {
        if (isOver) return;
        explain(err);
      }
      timer = setTimeout(check, POLL_MS);
    };
    check();

    return () => {
      isOver = true;
      clearTimeout(timer);
    };
  }, []);

  return (
    <Page phase="menu">
      <div className="woodcut-tv">
        <section role="status">
          <span className="sr-only">{t('tv.codeLabel')}</span>
          <h1 className="woodcut-tv-code">{code ?? '······'}</h1>
          {/* Always dark on light: many cameras cannot read the reverse */}
          {code && <QRCodeSVG value={tvUrl(code)} title={t('tv.waitScan')} level="M" marginSize={4} fgColor="#16211f" bgColor="#cbd8d1" className="woodcut-tv-qr" />}
        </section>
        <div className="woodcut-tv-steps">
          <h2 className="woodcut-title">{t('tv.waitTitle')}</h2>
          <p>{t('tv.waitScan')}</p>
          <p>{t('tv.waitType', { invite: t('lobby.invite'), show: t('tv.openBtn') })}</p>
          {notice && <p role="alert"><strong>{notice}</strong></p>}
          <button type="button" className="touch-target underline underline-offset-4" onClick={onBack}>{t('home.back')}</button>
        </div>
      </div>
    </Page>
  );
}
