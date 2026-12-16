/* 離線快取：程式和圖片先用快取，背景再更新；有新版本時由 App 顯示「更新」按鈕 */
const VERSION = 'hy-2.5.1';
const CORE = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'css/base.css', 'css/app.css', 'css/game.css',
  'js/money.js', 'js/store.js', 'js/sync.js', 'js/game.js', 'js/stats.js', 'js/room.js', 'js/app.js',
  'assets/sprites/manifest.json', 'assets/husband-square.jpg', 'assets/wife-square.jpg', 'assets/icon-180.png', 'assets/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' }))))); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // 後端和 Google 登入不快取
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok && /\.(png|jpg|json)$/.test(u.pathname)) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
