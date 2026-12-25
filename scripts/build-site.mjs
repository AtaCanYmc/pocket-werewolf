// Writes the website of the game to dist-site/: one plain page for each language. Its only script
// takes along what players of the old address had there (site/move.js).
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { build, createServer } from 'vite';

const SITE = 'https://atacanymc.com.tr/pocket-werewolf/';
const GAME = 'https://pocketwerewolf.atacanymc.com.tr/';
const OUT = fileURLToPath(new URL('../dist-site/', import.meta.url));
const alias = { '@': fileURLToPath(new URL('../src', import.meta.url)) };
const escape = text => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const pathOf = language => language === 'tr' ? '' : `${language}/`;

const move = (await readFile('site/move.js', 'utf8')).replace('GAME_URL', JSON.stringify(GAME));

await rm(OUT, { recursive: true, force: true });
await build({
  configFile: false, logLevel: 'warn', base: './', publicDir: false,
  css: { postcss: { plugins: [] } },
  build: { outDir: OUT, assetsInlineLimit: 0, rollupOptions: { input: 'site/site.css', output: { assetFileNames: 'assets/[name][extname]' } } }
});

let languages;
const server = await createServer({ configFile: false, logLevel: 'warn', appType: 'custom', server: { middlewareMode: true, ws: false }, optimizeDeps: { noDiscovery: true }, resolve: { alias } });
try {
  const [{ default: Site }, { TEXTS }] = await Promise.all([server.ssrLoadModule('/site/Site.tsx'), server.ssrLoadModule('/site/texts.ts')]);
  languages = Object.keys(TEXTS);
  for (const language of languages) {
    const { default: { roles } } = await server.ssrLoadModule(`/src/i18n/locales/${language}.ts`);
    const { title, description } = TEXTS[language];
    const root = language === 'tr' ? './' : '../';
    const body = renderToStaticMarkup(createElement(Site, { language, playUrl: GAME, root, roles }));
    await mkdir(OUT + pathOf(language), { recursive: true });
    await writeFile(`${OUT}${pathOf(language)}index.html`, `<!DOCTYPE html>
<html lang="${language}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script>
${move}</script>
<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
<meta name="theme-color" content="#0f1a1b">
<link rel="canonical" href="${SITE}${pathOf(language)}">
${languages.map(code => `<link rel="alternate" hreflang="${code}" href="${SITE}${pathOf(code)}">`).join('\n')}
<link rel="icon" type="image/svg+xml" href="${root}icons/favicon.svg">
<link rel="apple-touch-icon" href="${root}icons/apple-touch-icon.png">
<link rel="stylesheet" href="${root}assets/site.css">
<meta property="og:type" content="website">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:url" content="${SITE}${pathOf(language)}">
<meta property="og:image" content="${SITE}og.jpg">
<meta name="twitter:card" content="summary_large_image">
</head>
<body>
${body}
</body>
</html>
`);
  }
} finally {
  await server.close();
}
await cp('site/sw.js', `${OUT}sw.js`);
await writeFile(`${OUT}sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${languages.map(language => `  <url><loc>${SITE}${pathOf(language)}</loc></url>`).join('\n')}
</urlset>
`);
for (const file of ['icons', 'og.jpg', 'licenses', 'security.txt', '.well-known', 'llms.txt']) await cp(`public/${file}`, OUT + file, { recursive: true, filter: source => !source.endsWith('.DS_Store') });
