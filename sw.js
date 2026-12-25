// Copyright (c) 2026 Oleksii Popov. All Rights Reserved. Unauthorized copying, modification, or distribution is strictly prohibited.
const CACHE = 'system-trainer-shell-v33';
// Локальные пути относительные (./): сайт живёт в подпапке GitHub Pages (https://<user>.github.io/ai-trainer/)
// CDN-скрипты (React, ReactDOM, htm) тоже в предкэше. Стили — готовый ./app.css (Tailwind больше не грузится с CDN),
// тексты — ./i18n.ru.js и ./i18n.en.js: оба словаря в предкэше, чтобы смена языка RU ↔ EN работала офлайн.
const SHELL = ['./app.css', './i18n.ru.js', './i18n.en.js'];
const PRECACHE_URLS = [
  './', './index.html', './manifest.webmanifest', './icon.svg', ...SHELL,
  ...Array.from({ length: 10 }, (_, i) => './assets/bg_' + (i + 1) + '.webp'),
  // аватарки профиля (256 px WebP): m/f × ранги 1–3 × sl/nr/gl, в предкэше, чтобы «Профиль» и шапка работали офлайн
  ...['m', 'f'].flatMap(g => [1, 2, 3].flatMap(r => ['sl', 'nr', 'gl'].map(u => './assets/avatars/' + g + '_r' + r + '_' + u + '.webp'))),
  'https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js',
  'https://cdn.jsdelivr.net/npm/htm@3.1.1/dist/htm.umd.js'
];
const CDN = ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net'];
// app.css и словари меняются вместе с index.html, поэтому идут тем же путём Network First (иначе новый index + старые тексты)
const isShell = p => SHELL.some(s => p.endsWith(s.slice(1)));
const NET_TIMEOUT = 2000;

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.allSettled(PRECACHE_URLS.map(u =>
        // чужие домены: no-cors (как у <script src>), ответ opaque кладём в кэш через put
        /^https?:/.test(u) ? fetch(u, { mode: 'no-cors' }).then(r => c.put(u, r)) : c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network First с таймаутом: свежий index.html из сети, а при плохой связи через 2 с — из кэша.
function networkFirst(e, key) {
  key = key || './index.html';
  const net = fetch(e.request.url, { cache: 'no-cache' }).then(r => {
    if (r && r.ok) {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(key, copy));
    }
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  const timeout = new Promise(res => setTimeout(res, NET_TIMEOUT, null));
  return Promise.race([net, timeout])
    .then(r => r || caches.match(key).then(c => c || net))
    .catch(() => caches.match(key).then(c => c || Response.error()));
}

// Cache First: из кэша, при промахе — сеть с дозаписью в кэш.
function cacheFirst(req) {
  return caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r && (r.ok || r.type === 'opaque')) {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
    }
    return r;
  }));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // version.json: никогда не из кэша и не в кэш — всегда напрямую в сеть (честная проверка сервера)
  if (url.origin === location.origin && url.pathname.endsWith('/version.json')) {
    e.respondWith(fetch(e.request));
    return;
  }
  // Gemini и любые внешние API (googleapis.com и прочие чужие хосты, кроме CDN библиотек) не трогаем
  if (/(^|\.)googleapis\.com$/.test(url.hostname)) return;
  if (url.origin !== location.origin && !CDN.includes(url.hostname)) return;

  if (req.mode === 'navigate' || (url.origin === location.origin && url.pathname.endsWith('/index.html'))) {
    e.respondWith(networkFirst(e));
    return;
  }
  if (url.origin === location.origin && isShell(url.pathname)) {
    e.respondWith(networkFirst(e, '.' + url.pathname.slice(url.pathname.lastIndexOf('/'))));
    return;
  }
  // Папка картинок (в подпапке Pages путь вида /ai-trainer/assets/...) — Cache First
  if (url.origin === location.origin && url.pathname.includes('/assets/')) {
    e.respondWith(cacheFirst(req));
    return;
  }
  e.respondWith(cacheFirst(req)); // CDN-скрипты, иконки, manifest
});
