import React from 'react';
import ReactDOM from 'react-dom/client';
import App from '@/App';
import CrashGuard from '@/components/common/CrashPage';
import ServerQuestion from '@/components/common/ServerQuestion';
import { LanguageProvider } from '@/context/LanguageContext';
import { GameProvider } from '@/context/GameContext';
import { detectLanguage, loadTranslations } from '@/i18n/translations';
import { reloadForMissingPart, updateIsReady } from '@/utils/appUpdate';
import { unpackArrival } from '@/utils/arrival';
import { newAddress } from '@/utils/departure';
import { watchForErrors } from '@/utils/errorReports';
import { countVisit, markInternal } from '@/utils/measure';
import { registerSW } from 'virtual:pwa-register';
import { ToastProvider } from '@/context/ToastContext';
import './index.css';

// Installs a new version by itself, but not in the middle of a game
const installUpdate = registerSW({
  immediate: true,
  onNeedRefresh: () => updateIsReady(() => installUpdate())
});

window.addEventListener('vite:preloadError', () => { void reloadForMissingPart(); });

// Main Application Entrypoint with Multi-Language, Toast & Game Providers
const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element not found in DOM');
}

const moveTo = newAddress(window.location);
if (moveTo) {
  window.location.replace(moveTo);
  await new Promise(() => {}); // Nothing more happens on this page
}

watchForErrors();
unpackArrival();
markInternal();

// The first screen needs its texts. Without them there is no page that could say so.
const language = detectLanguage();
try {
  await loadTranslations(language);
} catch (error) {
  const [message, action] = {
    en: ['The game could not be loaded. Check your connection.', 'Load again'],
    tr: ['Oyun yüklenemedi. Bağlantını kontrol et.', 'Yeniden yükle'],
    de: ['Das Spiel konnte nicht geladen werden. Prüfe deine Verbindung.', 'Neu laden'],
    fr: ['Le jeu n’a pas pu être chargé. Vérifiez votre connexion.', 'Recharger']
  }[language];
  const button = document.createElement('button');
  button.textContent = action;
  button.style.cssText = 'display: block; min-height: 44px; margin-top: 1rem; text-decoration: underline';
  button.onclick = () => window.location.reload();
  rootElement.style.padding = '2rem';
  rootElement.append(message, button);
  throw error;
}

countVisit(language);

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <LanguageProvider>
      <CrashGuard>
        <ServerQuestion>
          <ToastProvider>
            <GameProvider>
              <App />
            </GameProvider>
          </ToastProvider>
        </ServerQuestion>
      </CrashGuard>
    </LanguageProvider>
  </React.StrictMode>
);
