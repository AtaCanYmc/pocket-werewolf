/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Set in vite.config.js; missing in the unit tests */
  readonly VITE_APP_VERSION?: string;
}

declare module '*.css';
declare module '*.png';
declare module '*.jpg';
declare module '*.svg';
