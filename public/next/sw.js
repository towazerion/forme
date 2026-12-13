// L'adresse de test /forme/next/ a servi à essayer la v0.9.5 (TypeScript) avant qu'elle remplace l'app principale.
// Ce service worker remplace celui de la version de test sur les téléphones qui l'avaient ouverte :
// il efface ses caches, se désinscrit et renvoie vers l'app principale. Les données (localStorage) ne sont pas touchées.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const scope = new URL(self.registration.scope).pathname;
  for (const k of await caches.keys()) if (k.endsWith(`@${scope}`)) await caches.delete(k);
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(new URL('../', self.registration.scope).href);
})()));
