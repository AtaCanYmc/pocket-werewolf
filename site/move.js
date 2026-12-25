// Runs in the head of every page of the website. The game once lived at the first address of these
// pages, which GitHub redirects here, so old invitations and deck links go on to the game.
(game => {
  const query = new URLSearchParams(location.search);
  if (query.has('code') || query.has('deck')) location.replace(`${game}?${query}`);
})(GAME_URL);
