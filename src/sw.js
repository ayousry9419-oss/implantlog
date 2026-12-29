// Offline shell. Patient data never passes through here: it stays in localStorage.
const CACHE = 'implants-__VERSION__';
const FILES = ['./', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('implants-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') {
    // Newest page when the network answers quickly, the saved one otherwise.
    e.respondWith((async () => {
      const saved = await caches.match('./');
      const net = fetch(r).then(async res => { if (res.ok) await (await caches.open(CACHE)).put('./', res.clone()); return res.ok || !saved ? res : saved; });
      if (!saved) return net;
      return Promise.race([net.catch(() => saved), new Promise(ok => setTimeout(() => ok(saved), 2500))]);
    })());
  } else e.respondWith(caches.match(r).then(hit => hit || fetch(r)));
});
