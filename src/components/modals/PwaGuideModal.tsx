import { useState, useEffect } from 'react';
import { useTranslation } from '@/context/LanguageContext';
import { haptics } from '@/utils/haptics';
import { getAssetPath } from '@/config/roles';
import Sheet from '@/woodcut/Sheet';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

const GUIDES = [
  { title: 'pwa.iosTitle', steps: ['pwa.iosStep1', 'pwa.iosStep2', 'pwa.iosStep3'] },
  { title: 'pwa.androidTitle', steps: ['pwa.androidStep1', 'pwa.androidStep2'] },
  { title: 'pwa.desktopTitle', steps: ['pwa.desktopStep1'] }
];

export default function PwaGuideModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as NavigatorWithStandalone).standalone === true
    );
  });
  const [installSuccess, setInstallSuccess] = useState<boolean>(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    haptics.impact();
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallSuccess(true);
        setDeferredPrompt(null);
      }
    } catch {}
  };

  const isDone = isInstalled || installSuccess;

  return (
    <Sheet
      title={t('pwa.title')}
      onClose={onClose}
      actions={deferredPrompt && !isDone && (
        <button type="button" className="woodcut-button" data-main onClick={handleInstallClick}>{t('pwa.installNowBtn')}</button>
      )}
    >
      <div className="flex items-center gap-4">
        <img src={getAssetPath('icons/icon-192.png')} alt="" width={64} height={64} />
        <p>{isDone ? <strong>{t('pwa.installedBadge')}</strong> : t('pwa.footerHint')}</p>
      </div>
      <div className="woodcut-devices">
        {GUIDES.map(({ title, steps }) => (
          <section key={title}>
            <h3 className="woodcut-subtitle">{t(title)}</h3>
            <ol className="woodcut-steps">
              {steps.map(step => <li key={step}>{t(step)}</li>)}
            </ol>
          </section>
        ))}
      </div>
    </Sheet>
  );
}
