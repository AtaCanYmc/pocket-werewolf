// Writes the website of the game to dist-site/: plain pages for the game, each role, the cards
// to print, the setup of a server, the game on a TV and privacy, in each language. Their only script
// sends old invitations on to the game, and tells the game where a visitor came from (site/move.js).
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { build, createServer } from 'vite';

const SITE = 'https://about.pocketwerewolf.com.tr/';
const GAME = 'https://pocketwerewolf.com.tr/';
const OUT = fileURLToPath(new URL('../dist-site/', import.meta.url));
const alias = { '@': fileURLToPath(new URL('../src', import.meta.url)) };
const escape = text => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

await rm(OUT, { recursive: true, force: true });
await build({
  configFile: false, logLevel: 'warn', base: './', publicDir: false,
  css: { postcss: { plugins: [] } },
  build: { outDir: OUT, assetsInlineLimit: 0, rollupOptions: { input: 'site/site.css', output: { assetFileNames: 'assets/[name][extname]' } } }
});

/** Every address of the website, for the sitemap */
const paths = [];
let shortLinks;
const server = await createServer({ configFile: false, logLevel: 'warn', appType: 'custom', server: { middlewareMode: true, ws: false }, optimizeDeps: { noDiscovery: true }, resolve: { alias } });
try {
  const [{ default: Site }, { default: RolePage }, { default: CardsPage }, { default: SetupPage }, { SETUP }, { default: TvPage }, { TV }, { default: PrivacyPage }, { PRIVACY }, { TEXTS }, { ROLE_PAGES }, { pathOf }, { ROLES }] = await Promise.all(
    ['/site/Site.tsx', '/site/RolePage.tsx', '/site/CardsPage.tsx', '/site/SetupPage.tsx', '/site/setup.ts', '/site/TvPage.tsx', '/site/tv.ts', '/site/PrivacyPage.tsx', '/site/privacy.ts', '/site/texts.ts', '/site/roles/index.ts', '/site/parts.tsx', '/src/config/roles.ts'].map(file => server.ssrLoadModule(file))
  );
  const languages = Object.keys(TEXTS);
  const { SOURCES, SHORT_LINKS } = await server.ssrLoadModule('/src/config/sources.ts');
  shortLinks = SHORT_LINKS;
  const move = (await readFile('site/move.js', 'utf8')).replace('(GAME_URL, SOURCES)', `(${JSON.stringify(GAME)}, ${JSON.stringify(SOURCES)})`);

  const writePage = async (language, page, title, description, component, props) => {
    const path = pathOf(language, page);
    const root = '../'.repeat(path.split('/').length - 1) || './';
    const body = renderToStaticMarkup(createElement(component, { language, playUrl: `${GAME}?utm_source=site`, root, ...props }));
    paths.push(path);
    await mkdir(OUT + path, { recursive: true });
    await writeFile(`${OUT}${path}index.html`, `<!DOCTYPE html>
<html lang="${language}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script>
${move}</script>
<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
<meta name="theme-color" content="#0f1a1b">
<link rel="canonical" href="${SITE}${path}">
${languages.map(code => `<link rel="alternate" hreflang="${code}" href="${SITE}${pathOf(code, page)}">`).join('\n')}
<link rel="icon" type="image/svg+xml" href="${root}icons/favicon.svg">
<link rel="apple-touch-icon" href="${root}icons/apple-touch-icon.png">
<link rel="stylesheet" href="${root}assets/site.css">
<meta property="og:type" content="website">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}og.jpg">
<meta name="twitter:card" content="summary_large_image">
</head>
<body>
${body}
</body>
</html>
`);
  };

  for (const language of languages) {
    const { default: { roles, modals, tv, lobby, narrator, roomSound } } = await server.ssrLoadModule(`/src/i18n/locales/${language}.ts`);
    await writePage(language, undefined, TEXTS[language].title, TEXTS[language].description, Site, { roles });
    const { cards } = TEXTS[language];
    await writePage(language, 'cards', cards.tabTitle, cards.lede, CardsPage, { roles });
    await writePage(language, 'setup', SETUP[language].tabTitle, SETUP[language].lede, SetupPage, {});
    const buttons = { invite: lobby.invite, show: tv.openBtn, open: tv.pairBtn, narrator: narrator.title, sound: roomSound.title, on: lobby.settingOn };
    await writePage(language, 'tv', TV[language].tabTitle, TV[language].lede, TvPage, { buttons });
    await writePage(language, 'privacy', PRIVACY[language].tabTitle, PRIVACY[language].lede, PrivacyPage, {});
    for (const role of Object.keys(ROLES)) {
      const title = ROLE_PAGES[language].title.replace('{name}', roles[role].name);
      await writePage(language, role, title, roles[role].desc, RolePage, { role, roles, guide: modals });
    }
  }
} finally {
  await server.close();
}
// Short links such as /ig. GitHub Pages has no redirects, so a page sends visitors on.
for (const [path, source] of shortLinks) {
  await mkdir(OUT + path);
  await writeFile(`${OUT}${path}/index.html`, `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="0; url=../?utm_source=${source}">
<meta name="robots" content="noindex">
<title>Pocket Werewolf</title>
</head>
<body><a href="../?utm_source=${source}">Pocket Werewolf</a></body>
</html>
`);
}
await writeFile(`${OUT}sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map(path => `  <url><loc>${SITE}${path}</loc></url>`).join('\n')}
</urlset>
`);
for (const file of ['icons', 'og.jpg', 'licenses', 'security.txt', '.well-known', 'llms.txt']) await cp(`public/${file}`, OUT + file, { recursive: true, filter: source => !source.endsWith('.DS_Store') });
