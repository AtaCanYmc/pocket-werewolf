// Runs in the head of every page of the website. The game lived at this address until it got its own.
(game => {
  const query = new URLSearchParams(location.search);
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const readJson = key => { try { return JSON.parse(read(key)); } catch { return null; } };

  // What players of the old address would miss. Sessions stay: a room is played to its end where it began.
  const luggage = {
    language: read('PW_LANGUAGE') ?? undefined,
    name: read('PW_PLAYER_NAME') ?? undefined,
    avatar: read('PW_PLAYER_AVATAR') ?? undefined,
    stats: readJson('PW_STATS') ?? undefined,
    decks: readJson('PW_DECKS')?.decks
  };
  const mark = Object.values(luggage).some(Boolean) ? `#from-old-address=${encodeURIComponent(JSON.stringify(luggage))}` : '';

  // Old invitations and deck links
  if (query.has('code') || query.has('deck')) {
    location.replace(`${game}?${query}${mark}`);
    return;
  }
  addEventListener('DOMContentLoaded', () => {
    for (const link of document.querySelectorAll(`a[href="${game}"]`)) link.href = game + mark;
  });
  // The files of the old app. Other sites share this address, so only its own.
  globalThis.caches?.keys().then(names => {
    for (const name of names) if (name.endsWith('/pocket-werewolf/')) caches.delete(name);
  });
})(GAME_URL);
