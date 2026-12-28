import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  { ignores: ['packages/*/dist/**'] },
  { ignores: ['dist/**', 'dist-e2e/**', 'dist-lighthouse/**', 'dist-site/**', 'dist-media-app/**', 'coverage/**', 'media/.cache/**', 'media/out/**'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
    ],
  },
  {
    files: ['packages/sdk/src/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['../../**', 'packages/*', '@pocket-werewolf/*/src/**'],
          message: 'Use a declared dependency through its public entry.'
        }, {
          regex: '^@/(?!(config/pace|config/schemaVersion|i18n/errorTexts|i18n/locales/en|i18n/renderText|services/playerActions|types/game|utils/deckBalance|utils/errors|utils/gameEvents|utils/nextHost|utils/votes)$)',
          message: 'Only shared game modules and public package entries belong in the SDK.'
        }]
      }]
    }
  },
  {
    files: ['packages/cli/src/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['../../**', 'packages/*', '@pocket-werewolf/*/src/**'],
          message: 'Use a declared dependency through its public entry.'
        }, {
          regex: '^@/(?!(config/schemaVersion|i18n/locales/en|lib/serverCheck)$)',
          message: 'CLI may only import allowlisted shared modules and @pocket-werewolf/sdk.'
        }]
      }]
    }
  },
  {
    // One door to the server, so that it can be exchanged in one place
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/lib/supabase.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ group: ['@supabase/*'], message: 'Use the functions of src/lib/supabase.ts.' }] }]
    }
  },
);
