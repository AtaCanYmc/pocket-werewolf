/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Set in vite.config.js; missing in the unit tests */
  readonly VITE_APP_VERSION?: string;
  readonly VITE_SUPABASE_URL?: string;
  /** Without it nothing is measured. See "Measure visits and games" in docs/DEPLOYMENT.md. */
  readonly VITE_POSTHOG_KEY?: string;
}

declare module '*.css';
declare module '*.png';
declare module '*.jpg';
declare module '*.svg';
