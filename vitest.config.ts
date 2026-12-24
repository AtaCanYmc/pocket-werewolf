import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    // tests/stack needs a running Supabase (see vitest.stack.config.ts), and
    // .claude can hold other checkouts of this repository
    exclude: [...configDefaults.exclude, 'tests/stack/**', '.claude/**'],
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  }
});
