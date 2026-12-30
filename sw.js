// Service worker : l'app s'ouvre tout de suite depuis le téléphone, même avec un mauvais réseau.
// Une nouvelle version (VERSION changée) se télécharge en arrière-plan, puis l'app propose « Mettre à jour ».
// VERSION et FILES sont écrits à la construction (vite.config.ts) : VERSION = APP_VERSION de js/core.ts,
// FILES = tous les fichiers produits. Ne rien changer ici à la main.
const VERSION = 'forme-dev';
const FILES = ['./'];
// Plusieurs copies de l'app peuvent vivre sur le même site (/forme/ et la version de test /forme/next/) :
// chacune a ses propres caches (nom suffixé par son dossier) et ne touche jamais à ceux de l'autre.
const SCOPE = new URL(self.registration.scope).pathname;
const CACHE = `${VERSION}@${SCOPE}`;
// v0.10.392 : les images fixes des exercices (vig/<série>/…) ne changent jamais : gardées à part, d'une version de l'app à l'autre, au fil de ce qu'on regarde. Une nouvelle série remplace l'ancienne.
const VIG = `${SCOPE}vig/`, VIGS = `stedy-vig@${SCOPE}`, SERIE = '2';
// v0.10.393 : la page dit sa langue ; une mise à jour ne télécharge plus les textes et la table d'aliments de l'autre (un quart du poids). Rien de dit (première installation) : tout.
const AUTRE = { fr: /assets\/(?:i18n-en|foodsen)-/, en: /assets\/(?:ciqual|foodsca)-/ }, NOTE = `stedy-langue@${SCOPE}`;
const langue = () => caches.open(NOTE).then((c) => c.match('./langue')).then((r) => (r ? r.text() : '')).catch(() => '');
const OLD = /^forme-\d+\.\d+\.\d+$/;   // caches des versions d'avant (sans dossier) : ceux de /forme/

self.addEventListener('install', (e) => {
  // cache: 'reload' : on prend les fichiers frais sur le serveur, pas une vieille copie du navigateur.
  // v0.9.72 : la page d'accueil doit être là ; un autre fichier manquant ne bloque plus l'installation (il viendra du réseau)
  // v0.10.246 : un fichier dont le nom porte son empreinte (assets/…-Dl4AdSN.js) ne change jamais : repris de la version d'avant, sinon du navigateur
  const HASHED = /^(?:\.\/)?assets\/.+-[\w-]{8}\.(js|css|bin|webp|png)$/;
  const kept = async (f) => { for (const k of await caches.keys()) if (k !== CACHE && k.startsWith('forme-')) { const r = await (await caches.open(k)).match(f); if (r) return r; } return null; };
  // les autres : le navigateur demande s'ils ont changé (réponse vide si non)
  const get = (c, f) => (HASHED.test(f) ? kept(f).then((r) => (r ? c.put(f, r) : c.add(f))) : c.add(new Request(f, { cache: 'no-cache' })));
  // v0.10.170 : le JS et le CSS de l'app aussi (sans eux, la nouvelle version ne démarrait pas : écran blanc) ; images et données restent facultatives
  const must = (f) => /\.(js|css)$/.test(f);
  e.waitUntil(Promise.all([caches.open(CACHE), langue()]).then(([c, l]) => get(c, './').then(() => Promise.all(FILES.filter((f) => f !== './' && !AUTRE[l]?.test(f)).map((f) => (must(f) ? get(c, f) : get(c, f).catch(() => null)))))));
});

// La page demande d'appliquer la nouvelle version (bouton « Mettre à jour »).
self.addEventListener('message', (e) => {
  if (e.data === 'skip') self.skipWaiting();
  const l = e.data?.langue; if (l !== 'fr' && l !== 'en') return;
  // sa langue est notée, et tout ce qu'il lui faut est là pour s'ouvrir sans réseau (elle vient peut-être de changer)
  e.waitUntil(caches.open(NOTE).then((c) => c.put('./langue', new Response(l))).catch(() => null).then(() => caches.open(CACHE))
    .then((c) => Promise.all(FILES.filter((f) => AUTRE[l === 'fr' ? 'en' : 'fr'].test(f)).map((f) => c.match(f).then((r) => r || c.add(f)).catch(() => null)))).catch(() => null));
});

self.addEventListener('activate', (e) => {
  // v0.10.190 : jamais un cache qui ne commence pas par « forme- » (ceux des autres apps du même domaine restent intacts)
  const mine = (k) => k.startsWith('forme-') && (k.endsWith(`@${SCOPE}`) || (OLD.test(k) && !/\/next\/$/.test(SCOPE)));
  // 'forme-fonts' : l'ancien cache de Google Fonts (la police est dans l'app depuis longtemps)
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => (k !== CACHE && mine(k)) || k === 'forme-fonts').map((k) => caches.delete(k))))
    .then(() => caches.open(VIGS)).then((c) => c.keys().then((L) => Promise.all(L.filter((r) => !new URL(r.url).pathname.startsWith(`${VIG}${SERIE}/`)).map((r) => c.delete(r))))).catch(() => null)
    .then(() => self.clients.claim()));
});

// Toucher la notification de fin de repos ramène sur l'app.
// v0.10.386 : un ami a fait signe (js/push.ts). Il faut toujours afficher quelque chose : un message muet fait retirer l'accord par le téléphone.
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json() || {}; } catch (x) { /* illisible : message neutre */ }
  const txt = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');
  e.waitUntil(caches.has('stedy-calme').catch(() => false).then((calme) => {   // malade, enceinte, en pause : ce téléphone tait un duel ou une séance proposés
    const mute = calme && !!d.soft;
    return self.registration.showNotification(mute ? 'Stedy' : txt(d.title, 40) || 'Stedy', { body: mute ? txt(d.soft, 80) : txt(d.body, 120), tag: mute ? 'stedy-ami' : txt(d.tag, 30) || 'stedy-ami', icon: './icons/app-192.png', data: { go: mute ? 'amis' : txt(d.go, 10) } });
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const go = ['amis', 'defis'].includes(e.notification.data?.go) ? e.notification.data.go : '';
  // v0.10.170 : une fenêtre de CETTE app (pas une autre page du même site)
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => { const mine = list.find((c) => c.url.startsWith(self.registration.scope)); if (!mine) return self.clients.openWindow(go ? `./?go=${go}` : './'); if (go) mine.postMessage({ go }); return mine.focus(); }));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);

  if (url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE)) return;   // pas les fichiers d'une autre copie de l'app
  if (url.pathname.startsWith(`${SCOPE}next/`)) return;   // l'ancienne adresse de test (elle se nettoie toute seule : public/next/)

  if (url.pathname.startsWith(VIG)) {
    e.respondWith(caches.open(VIGS).then((c) => c.match(e.request).then((hit) => hit || fetch(e.request).then((res) => { if (res.ok) c.put(e.request, res.clone()).catch(() => null); return res; }))).catch(() => fetch(e.request)));
    return;
  }

  // Fichiers de l'app : la version enregistrée d'abord (ouverture instantanée), le réseau sinon.
  e.respondWith(
    caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true }).then((hit) => hit
      || fetch(e.request).then((res) => { if (res.ok) c.put(e.request, res.clone()); return res; })
        // hors ligne : une page de l'app retombe sur l'accueil ; une image ou un script manquant reste une erreur (pas du HTML à sa place)
        .catch(() => (e.request.mode === 'navigate' ? c.match('./') : Response.error())))),
  );
});
