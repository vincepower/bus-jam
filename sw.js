// Offline play: keeps a copy of the game on the device. The newest version is used whenever the network answers in time.
const CACHE = 'bus-jam-2', WAIT = 3000; // ms to wait for a slow network before using the copy
const FILES = ['./', 'manifest.json', 'assets/icon.svg', 'assets/icon-180.png', 'assets/icon-192.png', 'assets/icon-512.png',
  'assets/icon-maskable-192.png', 'assets/icon-maskable-512.png'];

addEventListener('install', ev => {
  skipWaiting();
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});
// other games share this site's storage, so only ever delete this game's own old copies
addEventListener('activate', ev => ev.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('bus-jam-') && k != CACHE).map(k => caches.delete(k))))
  .then(() => clients.claim())));

addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method != 'GET' || !req.url.startsWith(registration.scope)) return;
  const key = req.mode == 'navigate' ? './' : req, opened = caches.open(CACHE);
  const live = fetch(req.url, { cache: 'no-cache' }).then(async r => {
    if (r.ok && !r.redirected) await (await opened).put(key, r.clone()).catch(() => {}); // a full disk must not lose the page
    return r;
  });
  ev.waitUntil(live.catch(() => {})); // a slow answer still refreshes the copy for next time
  ev.respondWith(opened.then(c => c.match(key)).then(copy => !copy ? live : Promise.race([
    live.then(r => r.ok ? r : copy, () => copy),
    new Promise(done => setTimeout(done, WAIT, copy)),
  ])));
});
