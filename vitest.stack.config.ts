import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';

/** Tests against a real local Supabase: npm run test:stack */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/stack/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  }
});
