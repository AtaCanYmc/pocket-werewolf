import { copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const bundle = await rolldown({
  input: 'src/index.ts',
  platform: 'node',
  resolve: { alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) } },
  external: id => id.startsWith('@supabase/')
});
try {
  await bundle.write({ file: 'dist/index.js', format: 'esm', codeSplitting: false });
} finally {
  await bundle.close();
}
for (const file of ['index.d.ts', 'errors.d.ts']) {
  copyFileSync('dist/types/packages/sdk/src/' + file, 'dist/' + file);
}
copyFileSync('../../LICENSE', 'dist/LICENSE');
