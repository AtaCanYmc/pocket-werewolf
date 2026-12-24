import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    // tests/stack and tests/e2e need a running Supabase, and .claude can hold
    // other checkouts of this repository
    exclude: [...configDefaults.exclude, 'tests/stack/**', 'tests/e2e/**', '.claude/**'],
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  }
});
