import { cloudPut, cloudRpc, cloudState, cloudUser, foreignData } from './cloud.ts';
import { calm } from './duo.ts';
import { friendsOnly } from './friends.ts';
import { getLang, tr } from './i18n.ts';
import { natif } from './natif.ts';
import { canRerender, render } from './render.ts';
import { toast } from './ui.ts';

/* Stedy · push.ts (v0.10.386) : être prévenu hors de l'app quand un ami fait signe.
   À L'ESSAI (v0.10.387) : seulement sur un téléphone où le lien d'essai a été ouvert (?go=notifs ; ?go=notifs-fin l'enlève), ou « essai notifs » cherché dans la loupe (sur iPhone, l'app installée ne voit pas le lien ouvert dans Safari). Ailleurs rien ne s'affiche, rien n'est demandé, rien ne part.
   Pour tout le monde : PUSH.open = true, avec l'accord du propriétaire. Clé vide : éteint partout.
   Quatre sortes, deux messages par jour au plus, jamais entre 21 h et 8 h : c'est le serveur qui compte. Un prénom et une sorte, rien d'autre.
   Rien n'est demandé sans un appui. L'inscription appartient à ce téléphone et à ce compte (forme.cloud › push), jamais aux sauvegardes. */
export const PUSH = { key: 'BOOauGFC2CiDqZCALW011zpcrM8Fp8AYFJQ-xUaOgG8scNX_ir9JLmM-322oPj-RCn2CdZjBvuIb-dugJWOKzU0', open: false };   // clé publique : la clé privée reste sur le serveur
const TRY = 'forme.essai-notifs';
const trying = () => { try { return localStorage.getItem(TRY) === '1'; } catch (e) { return false; } };
const pushOpen = () => !!PUSH.key && (PUSH.open || trying());
const KINDS: [string, string][] = [['friend', 'Demandes d\'ami'], ['meet', 'Séances à deux'], ['nudge', 'Signes'], ['duel', 'Duels']];
/** Ce navigateur sait-il le faire ? Sur iPhone, seulement depuis l'écran d'accueil (sinon PushManager n'existe pas). */
export const pushAble = () => pushOpen() && !natif && !!cloudUser() && !foreignData() && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const st = () => cloudState().push || {};
const put = (d) => { const o = cloudState(); o.push = { ...(o.push || {}), ...d }; cloudPut(o); };
export const pushIsOn = () => pushAble() && !!st().on && Notification.permission === 'granted';
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris'; } catch (e) { return 'Europe/Paris'; } };
/** « Demandes d'ami » coupe aussi « a accepté ton invitation ». */
const offList = () => { const off: string[] = (st().off || []).filter((k) => KINDS.some((x) => x[0] === k)); return off.includes('friend') ? [...off, 'accepted'] : off; };
const reg = async () => (await navigator.serviceWorker.getRegistration()) as any;
async function subscribe(r) {
  const o = { userVisibleOnly: true, applicationServerKey: bytes(PUSH.key) };
  try { return await r.pushManager.subscribe(o); } catch (e: any) {
    if (e?.name !== 'InvalidStateError') throw e;   // inscrit avec une ancienne clé : on recommence
    await (await r.pushManager.getSubscription())?.unsubscribe(); return r.pushManager.subscribe(o);
  }
}
let line: Promise<any> = Promise.resolve();   // un envoi après l'autre : deux réglages changés vite n'arrivent jamais dans le désordre
const send = (sub) => { const who = cloudUser()?.id, p = line.then(() => (cloudUser()?.id === who ? sendNow(sub) : undefined)); line = p.catch(() => {}); return p; };
async function sendNow(sub) {
  const j = sub.toJSON(), a = { p_endpoint: j.endpoint, p_key: j.keys.p256dh, p_auth: j.keys.auth, p_lang: getLang() === 'en' ? 'en' : 'fr', p_tz: zone(), p_off: offList() }, sig = JSON.stringify([a, PUSH.key]);
  if (st().sig === sig && Date.now() - (st().at || 0) < 7 * 864e5) return;
  await cloudRpc('push_on', a); put({ sig, at: Date.now(), ep: j.endpoint });
}
/** Malade, enceinte, en pause : un duel ou une séance proposés s'affichent en « Des nouvelles de tes amis ». Décidé ICI, par le téléphone (sw.js lit ce repère) :
    le serveur ne reçoit rien qui le laisse deviner. */
export const CALM_BOX = 'stedy-calme';
export async function pushCalm() {
  if (typeof caches === 'undefined') return;
  try { if (st().on && calm()) await (await caches.open(CALM_BOX)).put('./calme', new Response('1')); else await caches.delete(CALM_BOX); } catch (e) { /* pas de cache */ }
}
/** Toujours depuis un appui. true : c'est allumé. */
export async function pushStart() {
  if (!pushAble()) return false;
  const who = cloudUser().id;
  try {
    const p = await Notification.requestPermission();
    if (p !== 'granted') { toast(tr('Notifications refusées par le téléphone')); return false; }
    const r = await reg(); if (!r) throw new Error('sw');
    const sub = await subscribe(r);
    if (cloudUser()?.id !== who) { await sub.unsubscribe(); return false; }
    put({ sig: '' }); await send(sub);
    if (cloudUser()?.id !== who) { await sub.unsubscribe(); return false; }
    put({ on: 1, no: 1 }); await pushCalm(); toast(tr('C\'est noté : deux messages par jour au plus')); return true;
  } catch (e) { await pushDrop(); toast(tr('Impossible pour l\'instant. Réessaie dans un moment.')); return false; }
}
/** Se désinscrire ici : sur le téléphone d'abord (plus rien ne s'affiche), puis sur le serveur, qui oublie l'adresse. */
export async function pushStop() {
  const ep = st().ep; if (!ep && !st().on) return;
  put({ on: 0, sig: '', ep: '' }); pushCalm();
  await Promise.all([pushDrop(), ep ? cloudRpc('push_off', { p_endpoint: ep }, 4000).catch(() => {}) : 0]);   // hors ligne : l'adresse ne marche plus, le serveur la retire au premier envoi
}
/** Compte quitté sans réseau, ou refusé par le serveur : ce téléphone ne reçoit plus rien pour lui. */
export async function pushDrop() {
  if (typeof caches !== 'undefined') caches.delete(CALM_BOX).catch(() => {});
  try { await (await (await reg())?.pushManager?.getSubscription())?.unsubscribe(); } catch (e) { /* rien à couper */ }
}
/** À chaque synchro : accord retiré dans le téléphone, adresse changée, langue ou fuseau changés. */
export async function pushSync() {
  if (!pushOpen() && cloudUser() && (st().on || st().ep)) return pushStop();   // éteint pour tout le monde : les téléphones inscrits se retirent
  if (!pushAble() || !st().on) return;
  if (Notification.permission !== 'granted') return pushStop();
  try { const r = await reg(); if (!r) return; await pushCalm(); const sub = await r.pushManager.getSubscription() || await subscribe(r); if (st().on) await send(sub); } catch (e) { /* au prochain passage */ }
}
/** Au démarrage : une inscription restée sans compte (déconnexion ratée hors ligne) se retire. */
export const pushTidy = () => { if (PUSH.key && !st().on) pushDrop(); };
/** Lien d'essai ouvert. true : le réglage est là, on peut le montrer. */
export function pushTry(on: boolean) {
  try { if (on) localStorage.setItem(TRY, '1'); else localStorage.removeItem(TRY); } catch (e) { return false; }
  if (!on) { pushStop(); toast(tr('Essai des notifications terminé sur ce téléphone')); return false; }
  if (!cloudUser()) { toast(tr('Connecte-toi, puis recommence')); return false; }
  if (!pushAble()) { toast(tr('Notifications non disponibles ici')); return false; }
  return true;
}
/** Proposé une fois, dans « À toi de jouer », quand il y a un ami. */
export const pushOffer = () => pushAble() && !st().on && !st().no && Notification.permission !== 'denied' && friendsOnly().length > 0;
/** Profil › Ce que voient les autres. */
export function pushHTML() {
  if (!pushAble()) return '';
  const on = pushIsOn(), off = st().off || [];
  return `<label class="switch-row" style="margin-top:8px"><span><b>${tr('Me prévenir hors de l\'app')}</b><small>${tr('Quand un ami te fait signe. Deux messages par jour au plus, jamais la nuit, jamais rien de ta santé.')}</small></span><input type="checkbox" class="switch" data-cloud="push" ${on ? 'checked' : ''}></label>
    ${on ? `<div class="chips" style="margin-top:8px" role="group" aria-label="${tr('Me prévenir hors de l\'app')}">${KINDS.map(([k, l]) => `<button class="chip ${off.includes(k) ? '' : 'on'}" aria-pressed="${!off.includes(k)}" data-action="push-kind" data-k="${k}">${tr(l)}</button>`).join('')}</div>` : ''}`;
}
export async function pushToggle(t) {
  t.disabled = true;
  if (t.checked) await pushStart(); else await pushStop();
  t.disabled = false; t.checked = pushIsOn(); if (canRerender()) render();
}
export const ACTIONS_PUSH = {
  'push-kind': (el) => { const k = el.dataset.k, off = st().off || []; put({ off: off.includes(k) ? off.filter((x) => x !== k) : [...off, k] }); render(); pushSync(); },
  'push-yes': async (el) => { el.disabled = true; if (!await pushStart() && Notification.permission === 'denied') put({ no: 1 }); el.disabled = false; render(); },
  'push-no': () => { put({ no: 1 }); render(); },
};
