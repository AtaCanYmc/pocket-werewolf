import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';

const matchesPackage = (id, packageName) =>
  id === packageName ||
  id.startsWith(`${packageName}/`) ||
  id.endsWith(`/node_modules/${packageName}`) ||
  id.includes(`/node_modules/${packageName}/`);

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      // src/utils/appUpdate.ts decides when a new version is installed
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'icons/*.png'],
      manifest: {
        name: 'Pocket Werewolf',
        short_name: 'Pocket Werewolf',
        description: 'Real-time, mobile-first Pocket Werewolf PWA game',
        theme_color: '#0b0f19',
        background_color: '#0b0f19',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          {
            src: './icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: './icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff2}'],
        // No role uses these pictures
        globIgnores: ['**/node_modules/**/*', '**/roles/{BrutalHunter,ParityHunter,Mason,Villager2}.webp']
      }
    })
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalizedId = id.replaceAll('\\', '/');

          if (matchesPackage(normalizedId, 'react') || matchesPackage(normalizedId, 'react-dom')) {
            return 'vendor-react';
          }

          if (matchesPackage(normalizedId, '@supabase/supabase-js')) {
            return 'vendor-supabase';
          }

          if (
            matchesPackage(normalizedId, 'lucide-react') ||
            matchesPackage(normalizedId, 'clsx') ||
            matchesPackage(normalizedId, 'tailwind-merge') ||
            matchesPackage(normalizedId, 'canvas-confetti') ||
            matchesPackage(normalizedId, 'qrcode.react')
          ) {
            return 'vendor-ui';
          }

          return undefined;
        }
      }
    }
  }
});
