// Түүх ЭЕШ — офлайн ажиллагаа ба өдрийн сануулга
const V = 'tuuh-esh-v3';
const FILES = ['./', 'index.html', 'app.js', 'data.js', 'data2.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('tuuh-esh-v') && k !== V).map(k => caches.delete(k)))));
  self.clients.claim();
});
// Өөрийн файлууд: эхлээд сүлжээ (шинэчлэл авах), тасарвал кэш
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(V).then(c => c.put(e.request, cp)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});

async function remind() {
  let st = {};
  try { const r = await (await caches.open('tuuh-esh-state')).match('state'); if (r) st = await r.json(); } catch (e) {}
  const now = new Date();
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const [h, m] = (st.remindTime || '20:00').split(':').map(Number);
  if (st.day === day && st.done) return;
  if (now.getHours() * 60 + now.getMinutes() < h * 60 + m) return;
  return self.registration.showNotification('📚 Түүх ЭЕШ', { body: 'Өнөөдрийн давтлагаа хийгээрэй — ердөө 20 минут!', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'daily' });
}
self.addEventListener('periodicsync', e => { if (e.tag === 'daily-reminder') e.waitUntil(remind()); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});
