import React from 'react';
import ReactDOM from 'react-dom/client';
import App from '@/App';
import { ThemeProvider } from '@/context/ThemeContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { GameProvider } from '@/context/GameContext';
import { detectLanguage, loadTranslations } from '@/i18n/translations';
import { updateIsReady } from '@/utils/appUpdate';
import { registerSW } from 'virtual:pwa-register';
import { ToastProvider } from '@/context/ToastContext';
import './index.css';

// Installs a new version by itself, but not in the middle of a game
const installUpdate = registerSW({
  immediate: true,
  onNeedRefresh: () => updateIsReady(() => installUpdate())
});

// Main Application Entrypoint with Theme, Multi-Language, Toast & Game Providers
const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element not found in DOM');
}

// The first screen needs its texts
await loadTranslations(detectLanguage());

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <ThemeProvider>
      <LanguageProvider>
        <ToastProvider>
          <GameProvider>
            <App />
          </GameProvider>
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>
  </React.StrictMode>
);
