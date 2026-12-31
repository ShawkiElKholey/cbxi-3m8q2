// the offline shell. the cache name carries the build's generation so a new deploy can never be
// served out of an old cache, and navigation + gen.json always try the network first.
const VER = 'cukur-1569';
const SHELL = [
    './', './index.html', './manifest.webmanifest',
    './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png',
    // the title screen's own mark: without it the shell opens offline with a broken image
    './brand/cukur-wordmark.png', './brand/wordmark.png', './brand/crest.png', './brand/cukur-logo-transparent.svg',
];

self.addEventListener('install', (e) => {
    e.waitUntil(caches.open(VER).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.keys()
            .then((ks) => Promise.all(ks.filter((k) => k !== VER).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (e) => {
    const r = e.request;
    if (r.method !== 'GET') return;
    let u;
    try { u = new URL(r.url); } catch { return; }
    if (u.origin !== location.origin) return;

    // the page itself and the build number: network first, cache only when the network fails
    if (r.mode === 'navigate' || /\/gen\.json$/.test(u.pathname)) {
        e.respondWith(
            fetch(r).then((res) => {
                const cp = res.clone();
                caches.open(VER).then((c) => c.put(r, cp)).catch(() => {});
                return res;
            }).catch(() => caches.match(r).then((m) => m || caches.match('./index.html')))
        );
        return;
    }

    // everything else (the hashed bundle, fonts, icons): cache first, then network
    e.respondWith(
        caches.match(r).then((m) => m || fetch(r).then((res) => {
            if (res && res.ok) { const cp = res.clone(); caches.open(VER).then((c) => c.put(r, cp)).catch(() => {}); }
            return res;
        }))
    );
});
