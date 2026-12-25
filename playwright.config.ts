import { defineConfig, devices } from '@playwright/test';
import { readStack } from './tests/stack/readStack';

/** Whole games in real browsers, against a running local Supabase: npm run test:e2e */
const { url, key } = readStack();

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 120_000,
  expect: {
    timeout: 15_000,
    toHaveScreenshot: { maxDiffPixelRatio: 0.01 }
  },
  // One set of pictures, made on the Linux of CI. See docs/DEVELOPMENT.md.
  snapshotPathTemplate: '{testDir}/pages/{arg}{ext}',
  fullyParallel: true,
  workers: 3,
  forbidOnly: Boolean(process.env.CI),
  use: {
    ...devices['Pixel 7'],
    baseURL: 'http://localhost:4173',
    actionTimeout: 15_000,
    trace: 'retain-on-failure'
  },
  webServer: {
    // The production build, so that code splitting and the service worker are tested too
    command: 'npx vite build --outDir dist-e2e && npx vite preview --outDir dist-e2e --port 4173 --strictPort',
    url: 'http://localhost:4173',
    env: { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key },
    timeout: 60_000
  }
});
