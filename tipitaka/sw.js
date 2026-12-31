// Offline support for the web version: app files are refreshed in the background, text packs are kept once read.
const V = 'tipitaka-24';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(['./', 'index.html', 'css/app.css', 'js/app.js', 'js/ai.js', 'js/orb.js', 'js/home.js', 'js/first.js', 'js/covers.js', 'first/rows.js', 'img/grain.webp', 'js/voice.js', 'js/companion.js', 'js/live.js', 'js/mic.js', 'js/shell.js', 'js/i18n.js', 'js/pali.js', 'js/sources.js', 'js/config.js', 'js/topics.js', 'data/books.json', 'icon-64.png', 'icon-180.png']))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V && x.startsWith('tipitaka-')).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || (u.origin !== location.origin && !/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))) return;
  const data = u.pathname.includes('/data/') || u.pathname.endsWith('.woff2') || u.hostname.includes('gstatic');
  e.respondWith(caches.open(V).then(async c => { const hit = await c.match(e.request); const net = () => fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }); if (hit) { if (!data) e.waitUntil(net().catch(() => {})); return hit; } return net(); }));
});
