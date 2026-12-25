// Runs in the head of every page of the website.
((game, sources) => {
  const query = new URLSearchParams(location.search);

  // The game once lived at the first address of these pages, which GitHub redirects here, so old
  // invitations and deck links go on to the game.
  if (query.has('code') || query.has('deck')) {
    location.replace(`${game}?${query}`);
    return;
  }

  // Who came from Instagram and then opens the game still came from Instagram. Every link takes the
  // source along, so nothing is stored. Without one, the links to the game say "site".
  const source = new Map(sources).get(query.get('utm_source')?.toLowerCase());
  if (!source) return;
  document.addEventListener('DOMContentLoaded', () => {
    for (const link of document.querySelectorAll('a[href]:not([href^="#"])')) {
      const url = new URL(link.href);
      if (url.origin !== location.origin && url.origin !== new URL(game).origin) continue;
      url.searchParams.set('utm_source', source);
      link.href = url.href;
    }
  }, { once: true });
})(GAME_URL, SOURCES);
