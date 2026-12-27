import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  { ignores: ['dist/**', 'dist-e2e/**', 'dist-lighthouse/**', 'dist-site/**', 'dist-media-app/**', 'coverage/**', 'media/.cache/**', 'media/out/**'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
    ],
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
