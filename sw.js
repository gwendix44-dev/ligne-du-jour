const V = 'ldj-v19';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'base.css', 'components.css', 'screens.css', 'instrument-sans.woff2', 'instrument-serif.woff2', 'plex-mono-400.woff2', 'plex-mono-500.woff2', 'icon.svg', 'icon-192.png',
  'main.js', 'util.js', 'art.js', 'data.js', 'store.js', 'engine.js', 'fx.js', 'ui.js', 'timer.js', 'notify.js', 'voice.js', 'sheets.js', 'work.js',
  'today.js', 'planning.js', 'videos.js', 'stats.js', 'settings.js', 'onboarding.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(hit => {
    const net = fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; }).catch(() => hit || caches.match('index.html'));
    return hit || net;
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { const c = cs[0]; if (c) return c.focus(); return self.clients.openWindow('./'); }));
});
