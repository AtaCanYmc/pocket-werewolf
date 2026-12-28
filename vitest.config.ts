import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    // Tests with a database are slow on a busy computer, above all with --coverage
    testTimeout: 20_000,
    // tests/stack and tests/e2e need a running Supabase, and .claude can hold
    // other checkouts of this repository
    exclude: [...configDefaults.exclude, 'tests/stack/**', 'tests/e2e/**', '.claude/**'],
    // Only with --coverage. A .tsx file that no test loads cannot be parsed and counts as
    // empty instead of untested, so give each new one a test. The rules of the game are
    // SQL, which this cannot measure.
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      reporter: ['text-summary', 'html'],
      thresholds: { statements: 85, branches: 85, functions: 85, lines: 85 }
    },
    alias: {
      // Exists only in a build of the app
      'virtual:pwa-register': fileURLToPath(new URL('./tests/pwaRegister.ts', import.meta.url)),
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@pocket-werewolf/sdk': fileURLToPath(new URL('./packages/sdk/src/index.ts', import.meta.url))
    }
  }
});
