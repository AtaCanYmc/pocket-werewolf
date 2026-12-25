import { QRCodeSVG } from 'qrcode.react';
import { useGame } from '@/context/GameContext';
import { useTranslation } from '@/context/LanguageContext';
import { useShareLink } from '@/hooks/useShareLink';
import { joinUrl } from '@/utils/joinUrl';
import Sheet from '@/woodcut/Sheet';

/** The code of the room, to read out, to scan or to send. */
export default function ShareModal({ onClose }: { onClose: () => void }) {
  const { room } = useGame();
  const { t } = useTranslation();
  const code = room?.code ?? '';
  const url = joinUrl(code);
  const { canShare, copied, copy, share } = useShareLink({
    title: t('modals.shareTitle'), text: `${t('app.title')} - ${t('lobby.roomCode')} ${code}`, url
  });

  if (!code || !room) return null;

  return (
    <Sheet
      title={t('modals.shareTitle')}
      onClose={onClose}
      actions={
        <>
          {canShare && <button type="button" className="woodcut-button" data-main onClick={share}>{t('modals.shareMobile')}</button>}
          <button type="button" className="woodcut-button" data-main={!canShare || undefined} onClick={copy}>
            {t(copied ? 'modals.copied' : 'modals.copyJoinLink')}
          </button>
        </>
      }
    >
      <div className="woodcut-invitation">
        <strong className="woodcut-code"><span className="sr-only">{t('lobby.roomCode')} </span>{room.code}</strong>
        {/* Always dark on light: many cameras cannot read the reverse */}
        <QRCodeSVG value={url} title={t('modals.scanQr')} level="M" marginSize={4} fgColor="#16211f" bgColor="#cbd8d1" className="woodcut-qr" />
        <p>{t('modals.scanQr')}</p>
        {room.has_password && <p><strong>{t('roomPassword.shareHint')}</strong></p>}
      </div>
    </Sheet>
  );
}
