// Service worker do T-Track: rede primeiro, cópia offline como reserva; avisos por Web Push.
// Suba a VERSAO a cada publicação: o app recarrega sozinho quando há versão nova.
const VERSAO = 'ttrack-v5';
const CACHE = VERSAO;
const PRECACHE = [
  './', './index.html', './styles.css', './config.js', './manifest.webmanifest',
  './js/app.js', './js/pk.js', './js/tpc.js', './js/store.js', './js/i18n.js', './js/demo.js',
  './fonts/archivo-latin.woff2',
  './img/hero.jpg', './img/dose.jpg', './img/exame.jpg',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // páginas: rede primeiro, sem cache do navegador; offline cai na cópia
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req, { cache: 'no-store' }).then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)); }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  // arquivos do app: rede primeiro, cópia offline como reserva
  e.respondWith(
    fetch(req, { cache: 'no-store' }).then((res) => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }))
  );
});

// ---------- avisos ----------
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = {}; }
  const lang = (self.navigator.language || 'en').toLowerCase().startsWith('pt') ? 'pt' : 'en';
  const title = d.title || 'T-Track';
  const body = d.body || (lang === 'pt' ? 'Hora da sua aplicação' : 'Time for your dose');
  e.waitUntil(self.registration.showNotification(title, {
    body,
    tag: d.tag || 'dose',
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    data: { url: d.url || './#dose' },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = new URL((e.notification.data && e.notification.data.url) || './#dose', self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.registration.scope) && 'focus' in c) {
          c.postMessage({ type: 'go', url: target });
          return c.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
