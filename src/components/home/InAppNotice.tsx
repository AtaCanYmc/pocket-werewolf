import { useState } from 'react';
import { useTranslation } from '@/context/LanguageContext';
import { useShareLink } from '@/hooks/useShareLink';
import { haptics } from '@/utils/haptics';
import { addressToTakeAlong, browserLink } from '@/utils/inAppBrowser';
import Sheet from '@/woodcut/Sheet';

const STAYS_KEY = 'PW_STAYS_IN_APP';
const STEPS = ['inApp.step1', 'inApp.step2', 'inApp.step3'];

/** How to get from the browser inside an app to the one of the phone. */
export function OpenInBrowser({ app, onClose }: { app: string; onClose: () => void }) {
  const { t } = useTranslation();
  const address = addressToTakeAlong();
  const { copied, copy } = useShareLink({ title: t('app.title'), text: '', url: address });
  return (
    <Sheet
      title={t('inApp.open')}
      onClose={onClose}
      actions={
        <>
          <a href={browserLink(address, app)} className="woodcut-button" data-main>{t('inApp.open')}</a>
          <button type="button" className="woodcut-button" onClick={copy}>
            <span aria-live="polite">{t(copied ? 'modals.copied' : 'inApp.copy')}</span>
          </button>
        </>
      }
    >
      <p>{t('inApp.byHand', { app })}</p>
      <ol className="woodcut-steps mt-4">
        {STEPS.map(step => <li key={step}>{t(step)}</li>)}
      </ol>
    </Sheet>
  );
}

/**
 * A line on the start page for someone who came from a link in Instagram, Facebook or TikTok. A player
 * is known only to the browser they entered the room with, so the time to change it is before that.
 */
export default function InAppNotice({ app, onOpen }: { app: string; onOpen: () => void }) {
  const { t } = useTranslation();
  const [stays, setStays] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(STAYS_KEY) !== null;
    } catch {
      return false;
    }
  });
  if (stays) return null;
  return (
    <section className="woodcut-aside" aria-label={t('inApp.open')}>
      <p>{t('inApp.notice', { app })}</p>
      <div className="woodcut-links">
        {/* The steps lie under the browser, for a phone on which the link does nothing */}
        <a href={browserLink(addressToTakeAlong(), app)} onClick={onOpen}><strong>{t('inApp.open')}</strong></a>
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            try { sessionStorage.setItem(STAYS_KEY, '1'); } catch { /* ignore */ }
            setStays(true);
          }}
        >
          {t('inApp.stay')}
        </button>
      </div>
    </section>
  );
}
