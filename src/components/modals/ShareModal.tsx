import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import Sheet from '@/woodcut/Sheet';

/** The code of the room, to read out, to scan or to send. */
export default function ShareModal({ onClose }: { onClose: () => void }) {
  const { room } = useGame();
  const { t } = useTranslation();
  const [copied, setCopied] = useState<boolean>(false);

  if (!room?.code) return null;

  // Keeps a subpath, such as the one on GitHub Pages
  const joinUrl = `${window.location.href.split('?')[0].replace(/\/$/, '')}/?code=${room.code}`;
  const canShare = typeof Reflect.get(navigator, 'share') === 'function';

  const copyLink = () => {
    navigator.clipboard.writeText(joinUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const share = async () => {
    try {
      await navigator.share({
        title: t('modals.shareTitle'),
        text: `${t('app.title')} - ${t('lobby.roomCode')} ${room.code}`,
        url: joinUrl
      });
    } catch {
      // Closed without sharing
    }
  };

  return (
    <Sheet
      title={t('modals.shareTitle')}
      onClose={onClose}
      actions={
        <>
          {canShare && <button type="button" className="woodcut-button" data-main onClick={share}>{t('modals.shareMobile')}</button>}
          <button type="button" className="woodcut-button" data-main={!canShare || undefined} onClick={copyLink}>
            {t(copied ? 'modals.copied' : 'modals.copyJoinLink')}
          </button>
        </>
      }
    >
      <div className="woodcut-invitation">
        <strong className="woodcut-code"><span className="sr-only">{t('lobby.roomCode')} </span>{room.code}</strong>
        {/* Always dark on light: many cameras cannot read the reverse */}
        <QRCodeSVG value={joinUrl} title={t('modals.scanQr')} level="M" marginSize={4} fgColor="#16211f" bgColor="#cbd8d1" className="woodcut-qr" />
        <p>{t('modals.scanQr')}</p>
        {room.has_password && <p><strong>{t('roomPassword.shareHint')}</strong></p>}
      </div>
    </Sheet>
  );
}
