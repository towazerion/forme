// Service worker : l'app s'ouvre tout de suite depuis le téléphone, même avec un mauvais réseau.
// Une nouvelle version (VERSION changée) se télécharge en arrière-plan, puis l'app propose « Mettre à jour ».
// VERSION et FILES sont écrits à la construction (vite.config.ts) : VERSION = APP_VERSION de js/core.ts,
// FILES = tous les fichiers produits. Ne rien changer ici à la main.
const VERSION = 'forme-0.9.5';
const FONTS = 'forme-fonts';
const FILES = ["./","assets/ciqual-DRJunT51.js","assets/index-D9XIQYHd.css","assets/index-sy7Zuzjt.js","confidentialite.html","fonts/inter-latin.woff2","icons/app-192.png","icons/app-512.png","icons/app-icon.svg","icons/icon.svg","icons/lumi.bin","icons/rangs/argent.bin","icons/rangs/argent.webp","icons/rangs/bronze.bin","icons/rangs/bronze.webp","icons/rangs/diamant.bin","icons/rangs/diamant.webp","icons/rangs/elite.bin","icons/rangs/elite.webp","icons/rangs/or.bin","icons/rangs/or.webp","icons/rangs/platine.bin","icons/rangs/platine.webp","index.html","manifest.webmanifest"];
// Plusieurs copies de l'app peuvent vivre sur le même site (/forme/ et la version de test /forme/next/) :
// chacune a ses propres caches (nom suffixé par son dossier) et ne touche jamais à ceux de l'autre.
const SCOPE = new URL(self.registration.scope).pathname;
const CACHE = `${VERSION}@${SCOPE}`;
const OLD = /^forme-\d+\.\d+\.\d+$/;   // caches des versions d'avant (sans dossier) : ceux de /forme/

self.addEventListener('install', (e) => {
  // cache: 'reload' : on prend les fichiers frais sur le serveur, pas une vieille copie du navigateur
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

// La page demande d'appliquer la nouvelle version (bouton « Mettre à jour »).
self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); });

self.addEventListener('activate', (e) => {
  const mine = (k) => k.endsWith(`@${SCOPE}`) || (OLD.test(k) && !/\/next\/$/.test(SCOPE));
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && mine(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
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
  if (url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE)) return;   // pas les fichiers d'une autre copie de l'app

  // Fichiers de l'app : la version enregistrée d'abord (ouverture instantanée), le réseau sinon.
  e.respondWith(
    caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true }).then((hit) => hit
      || fetch(e.request).then((res) => { if (res.ok) c.put(e.request, res.clone()); return res; })
        .catch(() => c.match('./')))),
  );
});
