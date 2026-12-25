// Takes the place of the service worker of the game that lived here. The old app sends this message
// when no game is running and then loads the page again, which now is the website.
self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('activate', event => event.waitUntil(self.registration.unregister()));
