// Service worker : l'app s'ouvre tout de suite depuis le téléphone, même avec un mauvais réseau.
// Une nouvelle version (VERSION changée) se télécharge en arrière-plan, puis l'app propose « Mettre à jour ».
// À chaque mise en ligne : monter APP_VERSION dans js/core.js (0.4.0 → 0.4.1…) et reprendre le même numéro ici.
const VERSION = 'forme-0.9.4';   // même numéro que APP_VERSION (js/core.js)
const FONTS = 'forme-fonts';
const FILES = ['./', 'index.html', 'styles.css', 'js/foods.js', 'js/rank.js', 'js/core.js', 'js/ui.js', 'js/home.js', 'js/nutrition.js', 'js/session.js', 'js/cardio.js', 'js/cycle.js', 'js/mama.js', 'js/stats.js', 'js/plan.js', 'js/progress.js', 'js/share.js', 'js/qr.js', 'js/social.js', 'js/cloud.js', 'js/sync.js', 'js/friends.js', 'js/amis.js', 'js/settings.js', 'js/fx.js', 'js/render.js', 'js/main.js', 'js/ciqual.js', 'manifest.webmanifest', 'fonts/inter-latin.woff2', 'icons/icon.svg', 'icons/app-icon.svg', 'icons/app-192.png', 'icons/app-512.png', 'icons/rangs/bronze.webp', 'icons/rangs/argent.webp', 'icons/rangs/or.webp', 'icons/rangs/platine.webp', 'icons/rangs/diamant.webp', 'icons/rangs/elite.webp', 'icons/rangs/bronze.bin', 'icons/rangs/argent.bin', 'icons/rangs/or.bin', 'icons/rangs/platine.bin', 'icons/rangs/diamant.bin', 'icons/rangs/elite.bin', 'icons/lumi.bin'];

self.addEventListener('install', (e) => {
  // cache: 'reload' : on prend les fichiers frais sur le serveur, pas une vieille copie du navigateur
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

// La page demande d'appliquer la nouvelle version (bouton « Mettre à jour »).
self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); });

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== FONTS && k !== 'forme-feed').map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Toucher la notification de fin de repos ramène sur l'app.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => (list[0] ? list[0].focus() : self.clients.openWindow('./'))));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);

  // Police Inter (Google Fonts) : cache d'abord, pour qu'elle marche hors ligne.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then((c) => c.match(e.request).then((hit) => hit || fetch(e.request).then((res) => { c.put(e.request, res.clone()); return res; }))));
    return;
  }
  if (url.origin !== self.location.origin) return;

  // Fichiers de l'app : la version enregistrée d'abord (ouverture instantanée), le réseau sinon.
  e.respondWith(
    caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true }).then((hit) => hit
      || fetch(e.request).then((res) => { if (res.ok) c.put(e.request, res.clone()); return res; })
        .catch(() => c.match('./')))),
  );
});
