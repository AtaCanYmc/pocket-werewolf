import React from 'react';
import ReactDOM from 'react-dom/client';
import App from '@/App';
import { ThemeProvider } from '@/context/ThemeContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { GameProvider } from '@/context/GameContext';
import { detectLanguage, loadTranslations } from '@/i18n/translations';
import { registerSW } from 'virtual:pwa-register';
import { ToastProvider } from '@/context/ToastContext';
import './index.css';

// Automatically register and update service worker on new deployments
registerSW({
  immediate: true,
  onNeedRefresh() {
    window.location.reload();
  },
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
