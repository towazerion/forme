import { tr } from './i18n.ts';

/* Stedy · natif.ts : l'app installée depuis un magasin (Android, plus tard iPhone).
   Le même code tourne dans le navigateur et dans l'app. Ici, ce que la fenêtre intégrée ne sait pas faire seule est confié au téléphone :
   partager, enregistrer un fichier, notifier, garder l'écran allumé, le bouton Retour, la connexion Google.
   Aucune bibliothèque : Capacitor pose lui-même `window.Capacitor` avant le démarrage. Dans un navigateur, rien de tout ça n'existe et rien ne change. */

const C: any = typeof window !== 'undefined' ? (window as any).Capacitor : null;
export const natif = !!(C?.isNativePlatform?.() && C.nativePromise);
/** Adresse publique : les liens envoyés aux autres et les pages légales partent de là, jamais de l'adresse interne de l'app. */
export const PUBLIC_URL = 'https://towazerion.github.io/forme/';
const call = (plugin: string, method: string, o: any = {}): Promise<any> => C.nativePromise(plugin, method, o);
const listen = (plugin: string, ev: string, fn: (d: any) => void) => C.addListener(plugin, ev, fn);

/* ---------- Écran allumé ---------- */
export const natAwake = (on: boolean) => { call('Stedy', 'awake', { on }).catch(() => {}); };

/* ---------- Notifications posées à l'avance : elles sonnent même si le téléphone dort ---------- */
const NOTE: { perm: string; exact: boolean; n: number; ids: number[] } = { perm: 'default', exact: false, n: Math.floor(Date.now() / 1000) % 1000000, ids: [] };
const permOf = (d: any) => { const p = d?.display; NOTE.perm = p === 'granted' ? 'granted' : p === 'denied' ? 'denied' : 'default'; return NOTE.perm; };
const exactOf = (d: any) => { NOTE.exact = d?.exact_alarm === 'granted'; };
/** list : [{ ms, title, body }], ms = dans combien de temps. Remplace ce qui était prévu. */
export function natNotify(list: { ms: number; title: string; body: string }[]) {
  natNotifyClear();
  const now = Date.now(), notifications = list.slice(0, 60).map((x) => ({ id: 1000 + (NOTE.n = (NOTE.n + 1) % 1000000), title: x.title, body: x.body, channelId: 'stedy-minuteur', smallIcon: 'ic_stat_stedy',
    isExactNotification: NOTE.exact, autoCancel: true, schedule: { at: new Date(now + Math.max(300, x.ms)).toISOString(), allowWhileIdle: true } }));
  if (!notifications.length) return;
  NOTE.ids = notifications.map((x) => x.id);
  call('LocalNotifications', 'schedule', { notifications }).catch(() => {});
}
export function natNotifyClear() {
  if (!NOTE.ids.length) return;
  const ids = NOTE.ids; NOTE.ids = []; drop(ids);
}
/** Annule ce qui n'a pas encore sonné, et retire de l'écran ce qui a déjà sonné. */
const drop = (ids: number[]) => { call('LocalNotifications', 'cancel', { notifications: ids.map((id) => ({ id })) }).catch(() => {}); call('LocalNotifications', 'removeDeliveredNotificationsById', { ids }).catch(() => {}); };
/** App relancée après avoir été fermée par le téléphone : les alertes de l'ancienne séance ne sonnent plus. */
const dropOld = () => call('LocalNotifications', 'getPending').then((d) => { const ids = (d?.notifications || []).map((x: any) => Number(x.id)).filter((id: number) => !NOTE.ids.includes(id)); if (ids.length) drop(ids); }).catch(() => {});
async function askNotify() {
  const p = permOf(await call('LocalNotifications', 'requestPermissions'));
  if (p === 'granted') {
    exactOf(await call('LocalNotifications', 'checkExactNotificationSetting').catch(() => null));
    // Android 14 : sans cet accord, la fin du repos peut sonner en retard
    if (!NOTE.exact && confirm(tr('Pour que la fin du repos sonne pile à l\'heure, autorise les alarmes sur l\'écran suivant.'))) exactOf(await call('LocalNotifications', 'changeExactNotificationSetting').catch(() => null));
  }
  return p;
}

/* ---------- Fichiers et partage ---------- */
const b64 = (blob: Blob) => new Promise<string>((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => ko(r.error); r.readAsDataURL(blob); });
const safe = (n: string) => (n || 'stedy').replace(/[^\w.-]+/g, '-').slice(-80);
/** Les fichiers partagés passent par un dossier privé de l'app : vidé à chaque ouverture, et dès que la personne efface ses données (forgetLocal, core.ts). */
export function natWipe() { if (natif) call('Filesystem', 'rmdir', { path: 'partage', directory: 'CACHE', recursive: true }).catch(() => {}); }
const gone = () => new DOMException('annulé', 'AbortError');
async function natShare(d: any = {}) {
  const files: string[] = [];
  for (const f of d.files || []) files.push((await call('Filesystem', 'writeFile', { path: `partage/${safe(f.name)}`, data: await b64(f), directory: 'CACHE', recursive: true })).uri);
  let r: any;
  try { r = await call('Share', 'share', { title: d.title, text: d.text, url: d.url, ...(files.length ? { files } : {}) }); }
  catch (e: any) { throw /cancel/i.test(String(e?.message)) ? gone() : e; }
  if (!r?.activityType) throw gone();   // feuille refermée sans choisir d'app : rien n'est enregistré, il ne faut pas dire le contraire
}

/* ---------- Connexion Google par le téléphone (la fenêtre de Google est interdite dans une app) ---------- */
export const natGoogle = (clientId: string, nonce: string): Promise<{ credential: string }> => call('Stedy', 'google', { clientId, nonce });

/** Une fois, au démarrage. back : ferme ce qui est ouvert et répond true, ou false s'il n'y a rien à fermer. say : un petit message à l'écran. */
export function natBoot(back: () => boolean, say: (t: string) => void) {
  if (!natif) return;
  natWipe(); dropOld();
  const nav: any = navigator, w: any = window;
  nav.share = natShare; nav.canShare = () => true;
  w.Notification = class { static get permission() { return NOTE.perm; } static requestPermission() { return askNotify(); } };
  call('LocalNotifications', 'checkPermissions').then(permOf).catch(() => {});
  const exact = () => { call('LocalNotifications', 'checkExactNotificationSetting').then(exactOf).catch(() => {}); };
  exact(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') exact(); });   // réglage changé dans le téléphone
  call('LocalNotifications', 'createChannel', { id: 'stedy-minuteur', name: tr('Fin de repos'), importance: 4, visibility: 1, vibration: true }).catch(() => {});
  // un fichier « téléchargé » passe par la feuille de partage : agenda, Drive, e-mail, Fichiers
  // (la règle de sécurité de l'app interdit de relire une adresse blob: : on garde le fichier au moment où elle est créée)
  const made = new Map<string, Blob>(), mk = URL.createObjectURL.bind(URL), rm = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (o: any) => { const u = mk(o); if (o instanceof Blob) made.set(u, o); return u; };
  URL.revokeObjectURL = (u: string) => { made.delete(u); rm(u); };
  const give = (a: HTMLAnchorElement) => {
    const x = a.download ? made.get(a.href) : null; if (!x) return false;
    natShare({ files: [new File([x], a.download, { type: x.type })] }).catch((e) => { if (e?.name !== 'AbortError') say(tr('Fichier impossible à créer : vérifie la place libre, puis réessaie')); });
    return true;
  };
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
    if (!give(this)) click.call(this);
  };
  // le doigt sur un lien « Enregistrer » n'appelle pas click() : on l'attrape ici
  document.addEventListener('click', (e) => { const a = (e.target as Element)?.closest?.('a[download]') as HTMLAnchorElement | null; if (a && give(a)) e.preventDefault(); }, true);
  // les pages légales s'ouvrent dans le navigateur, sans quitter l'app
  const out = (u: string) => new URL(u, PUBLIC_URL).href;
  document.addEventListener('click', (e) => { const a = (e.target as Element)?.closest?.('a[target="_blank"]') as HTMLAnchorElement | null, h = a?.getAttribute('href'); if (a && h && !/^[a-z]+:/i.test(h)) a.href = out(h); }, true);
  const open = window.open.bind(window);
  w.open = (u: string, ...r: any[]) => open(/^[a-z]+:/i.test(u) ? u : out(u), ...r);
  // heure et batterie : claires sur le thème sombre, foncées sur le clair
  let was = '';
  const bars = () => { const style = document.documentElement.classList.contains('dark') ? 'DARK' : 'LIGHT'; if (style === was) return; was = style; call('SystemBars', 'setStyle', { style }).then(() => call('Stedy', 'theme', { dark: style === 'DARK' })).catch(() => {}); };
  bars(); new MutationObserver(bars).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  listen('App', 'backButton', () => { if (!back()) call('App', 'minimizeApp').catch(() => {}); });
}
