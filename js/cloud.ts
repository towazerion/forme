import { DOUBT, madePub } from './made.ts';
import { reportError } from './errors.ts';
import { tr } from './i18n.ts';
import { feedPhotoTidy, feedPhotoWipe, fairWeeks } from './amis.ts';
import { forget, once, S, addDays, dk, groupOf, round1, save, uid, weekStart } from './core.ts';
import { defaultVis } from './feedlife.ts';
import { CH_TYPES, challengeValue, cleanStr, medalsSummary, myName, profileSummary, social } from './social.ts';
import { earnedBadges, sessionRecords, sessionSets } from './stats.ts';
import { SHOWCASE_NO, keepProfile } from './profile.ts';
import { pushDrop, pushStop } from './push.ts';
import { photoWipe } from './sync.ts';
import { clubPhotosTidy, clubPhotosWipe, dropClubPhoto } from './clublook.ts';
import { toast } from './ui.ts';
import type { CloudOpts } from './types.ts';

/* Stedy · cloud.ts : comptes et social en ligne (Supabase) : la connexion au serveur. Les écrans sont dans friends.ts, la sauvegarde dans sync.ts.
   Tant que CLOUD.url et CLOUD.key sont vides, rien ne part du téléphone : l'app reste 100 % locale.
   Pas de bibliothèque : on parle directement aux API de Supabase (Auth et REST) avec fetch. Ça marche pareil
   dans le navigateur et, plus tard, dans l'app emballée par Capacitor.
   Connexion par code à 6 chiffres reçu par e-mail : pas de lien à rouvrir, donc rien de spécial pour revenir dans l'app.
   Les jetons de connexion et la file d'envoi sont rangés à part (localStorage « forme.cloud ») : jamais dans S,
   donc jamais dans les sauvegardes ni les exports.
   Côté serveur : supabase/schema.sql (lecture limitée par des règles, écriture seulement par des fonctions qui vérifient).
   Mise en route : supabase/README.md.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/** Adresse du projet et clé publique (« anon » ou « publishable ») : Supabase › Project Settings › API.
    Elles sont publiques par nature : la sécurité vient des règles du schéma, pas du secret de la clé. */
export const CLOUD = { url: 'https://oqdaseaorgoovhmfyvpz.supabase.co', key: 'sb_publishable_iwXBjA2jBN4RSPFJe_J8vg_9Gduyy-k',
  // Connexion Google : identifiant client OAuth « Application Web » (Google Cloud › Identifiants), public lui aussi.
  // Vide : le bouton Google n'apparaît pas.
  google: '931958091302-dipbi9m0tdj4uk5al696utkmldtf4snb.apps.googleusercontent.com',
  // Connexion par code e-mail : il faut un service d'envoi (SMTP) réglé dans Supabase. Éteinte en attendant le domaine.
  email: false,
  // Compte obligatoire ? Pour l'instant non (les testeurs sans compte Google ne sont pas bloqués) : l'écran de connexion
  // propose « Continuer sans compte », et seules les fonctions en ligne (amis, sauvegarde) demandent un compte.
  required: false,
  // Fil public (js/public.ts) : préparé en v0.9.49-0.9.50, ouvert le 14 décembre 2026 (v0.9.51). false = tout disparaît de l'app.
  publicFeed: true };
export const CLOUD_STORE = 'forme.cloud';
export const cloudOn = () => !!(CLOUD.url && CLOUD.key);

/** Ce qui part pour le résumé vu par les amis : rang, régularité, records, badges, date de la dernière séance.
    Aucune charge (ni tonnage, ni force max) : celles-là ne partent que dans un lien « Mon résumé » envoyé soi-même.
    Le serveur n'accepte de toute façon que les clés de put_summary (supabase/schema.sql). */
export const SUMMARY_KEYS = ['lv', 'total', 'm28', 'ws', 'rec', 'bd', 'last', 'pw', 'wk', 'w0', 'bl', 'md'];
// v0.10.263 · w0 part en nombre (20261221) : depuis la v0.9.69, safe_json refuse un texte à cet endroit, et TOUT le résumé était rejeté sans bruit (classement et séries à deux figés). weeksOf lit les deux formes.
// pw : séances prévues par semaine ; wk : séances faites, semaine en cours puis les 9 d'avant ; w0 : lundi de la semaine en cours
// (séries à deux et classement de la semaine, js/amis.ts) ; bl : badges gagnés, pour la fiche ami (v0.9.16)
export function cloudSummary(p: any = profileSummary()) {
  const o = {};
  p = { ...p, pw: S.settings.perWeek || 3, wk: fairWeeks(), w0: +weekStart(dk()).replace(/-/g, ''), bl: earnedBadges().filter((b) => !SHOWCASE_NO.has(b)).slice(0, 40),   /* v0.10.112 : pas les badges de tonnage (des charges) */ md: medalsSummary() };   // v0.9.87 · md : médailles des défis
  for (const k of SUMMARY_KEYS) if (p[k] !== undefined) o[k] = p[k];
  return o;
}

/* ---------- État local : session, file d'envoi, dernières données reçues ---------- */
export const cloudState = () => once('cs', cloudStateN);
function cloudStateN(): any {
  let o = null;
  try { o = JSON.parse(cloudRaw()); } catch (e) { /* illisible : on repart de zéro */ }
  if (!o || typeof o !== 'object') o = {};
  if (!Array.isArray(o.queue)) o.queue = [];
  return o;
}
/** v0.10.289 · l'état qui n'a pas pu s'écrire (mémoire pleine, ou refusée par le navigateur) vaut jusqu'à la fermeture. Avant, « Continuer sans compte »
    ne faisait rien et la connexion se perdait aussitôt. Une autre fenêtre a écrit depuis : c'est elle qui compte. */
let kept: { json: string, was: string | null } | null = null;
function cloudRaw(): string | null {
  let raw: string | null = null; try { raw = localStorage.getItem(CLOUD_STORE); } catch (e) { /* refusé */ }
  if (kept && kept.was !== raw) kept = null;
  return kept ? kept.json : raw;
}
export function cloudPut(o) {
  forget('cs');
  const json = JSON.stringify(o);
  // v0.10.266 : mémoire pleine : on libère les copies de confort, comme pour la base de synchro (sync.ts) ; avant, l'onglet Amis restait sur « Chargement… » sans un mot
  for (const drop of [[], ['forme.v3.avant', 'forme.v3.avant.at', 'forme.v3.avant.why'], ['forme.v3.bak']]) {
    try { for (const k of drop) localStorage.removeItem(k); localStorage.setItem(CLOUD_STORE, json); kept = null; return true; } catch (e) { /* encore plein : la suivante */ }
  }
  let was: string | null = null; try { was = localStorage.getItem(CLOUD_STORE); } catch (e) { /* refusé */ }
  kept = { json, was };
  return false;
}
/** Compte connecté sur ce téléphone : { id, email } ou null. */
let uRaw: string | null = null, uVal: any = null;
export const cloudUser = () => { if (!cloudOn()) return null; const raw = cloudRaw(); if (raw !== uRaw) { uRaw = raw; const u = cloudState().session?.user; uVal = u?.id ? u : null; } return uVal; };

/* ---------- Erreurs : un code court, traduit pour l'écran ---------- */
export class CloudError extends Error {
  status: number;
  code: string;
  constructor(status, code, msg?) { super(msg || code); this.status = status; this.code = code; }
}
export const CLOUD_MSG = {
  cloud_off: 'Le mode en ligne n\'est pas encore ouvert.',
  offline: 'Pas de réseau. Réessaie dans un moment.',
  conflict: 'Un autre appareil vient d\'enregistrer : réessaie.',
  not_signed_in: 'Connecte-toi d\'abord.',
  bad_email: 'Adresse e-mail invalide.',
  bad_code: 'Code incorrect ou expiré.',
  bad_name: 'Ce nom n\'est pas accepté.',
  bad_data: 'Texte refusé : trop long ou caractères non permis.',
  no_profile: 'Choisis d\'abord ton prénom.',
  unknown_code: 'Aucun profil ni club avec ce code.',
  own_code: 'C\'est ton propre code.',
  too_many: 'Limite atteinte. Réessaie plus tard.',
  full: 'C\'est complet.',
  already: 'Déjà membre du club.',
  gone: 'Cette invitation n\'est plus valable.',
  club_busy: 'Ce club a déjà un défi en cours.',
  not_allowed: 'Ce n\'est pas possible.',
  photo_wait: 'Une photo que tu as mise est signalée. Une nouvelle sera possible quand l\'équipe l\'aura regardée.',
  photo_off: 'Une photo que tu as mise a été retirée par l\'équipe. Une nouvelle sera possible dans un mois.',
  unknown_challenge: 'Ce défi n\'existe plus.',
  challenge_over: 'Ce défi est terminé.',
  rate_limit: 'Trop d\'essais. Patiente une minute.',
  bad_rc: 'Code de récupération incorrect. Vérifie chaque caractère.',
  no_vault: 'Rien de chiffré dans ta sauvegarde en ligne.',
  too_big: 'Sauvegarde trop lourde (plus de 3 Mo) : allège tes vieux repas.',
  google_off: 'La connexion Google n\'est pas encore ouverte : utilise ton e-mail.',
  google_fail: 'Connexion Google impossible. Réessaie, ou utilise ton e-mail.',
  bad_words: 'Ce message contient un mot refusé.',
  closed: 'Les commentaires de cette séance sont réservés à ses amis.',
  adult_only: 'Le profil public est réservé aux 18 ans et plus.',
  bad_handle: 'Nom public : 3 à 20 lettres, chiffres, _ ou .',
  handle_taken: 'Ce nom public est déjà pris.',
  not_public: 'Active d\'abord ton profil public.',
  suspended: 'Ton profil public est suspendu pour 30 jours après un signalement.',
};
export const cloudMsg = (e) => tr(CLOUD_MSG[e?.code] || 'Le serveur ne répond pas comme prévu.');   // CLOUD_MSG : clés françaises, traduites à l'affichage
export function cloudCode(status, data) {
  const m = String((data && (data.message || data.msg || data.error_description || data.error_code || data.error)) || '');
  if (/^[a-z_]{3,30}$/.test(m) && CLOUD_MSG[m]) return m;                              // erreur levée par schema.sql
  if (status === 429 || /rate.?limit/i.test(m)) return 'rate_limit';
  const ec = String((data && data.error_code) || '');
  if (ec === 'provider_disabled' || /provider.*(disabled|not enabled)|unsupported provider/i.test(m)) return 'google_off';
  if (/id.?token|nonce|audience/i.test(m + ' ' + ec)) return 'google_fail';
  if (/otp|token.*(expired|invalid)|expired|invalid.*(code|token)/i.test(m)) return 'bad_code';
  return 'error';
}

/* ---------- Requêtes ---------- */
/* v0.10.289 · un réseau peut être là et ne jamais répondre (wifi de salle, parking) : sans limite, la synchro et l'onglet Amis attendaient
   jusqu'à la fermeture de l'app, même une fois le réseau revenu. 25 s pour répondre, plus le temps d'envoyer (4 Ko par seconde suffisent), puis 2 min pour tout recevoir. */
export const netWait = (size = 0) => 25e3 + Math.round(size / 4);
const waiting = new Set<{ end: number, stop: () => void }>();
function netLimit(ms0: number) {
  const c = typeof AbortController === 'function' ? new AbortController() : null, j = { end: 0, stop: () => c?.abort() };
  let t: any = 0;
  const more = (ms: number) => { clearTimeout(t); j.end = Date.now() + ms; t = setTimeout(j.stop, ms); };
  waiting.add(j); more(ms0);
  return { signal: c?.signal, more, done: () => { clearTimeout(t); waiting.delete(j); } };
}
/** De retour dans l'app : ce qui attend depuis trop longtemps (téléphone en veille) est abandonné. Rend le nombre d'attentes coupées. */
export function cloudLate(now = Date.now()) { const l = [...waiting].filter((j) => now >= j.end); for (const j of l) j.stop(); return l.length; }
export async function cloudFetch(path: string, { method = 'GET', body, raw, blob = false, auth = true, headers = {}, wait = 0 }: CloudOpts = {}) {   // raw : fichier à envoyer ; blob : fichier à recevoir
  if (!cloudOn()) throw new CloudError(0, 'cloud_off');
  const bearer = auth ? await cloudToken() : CLOUD.key;
  const send: any = raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined, lim = netLimit(wait || netWait(send?.size || send?.length || 0));
  let res, txt;
  try {
    res = await fetch(CLOUD.url.replace(/\/+$/, '') + path, {
      method,
      headers: { apikey: CLOUD.key, Authorization: `Bearer ${bearer}`, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: send, signal: lim.signal,
    });
    lim.more(120e3);
    if (blob && res.ok) return await res.blob();
    txt = await res.text();
  } catch (e) { throw new CloudError(0, 'offline'); }   // coupé pendant la réponse : aussi « pas de réseau »
  finally { lim.done(); }
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = txt; }
  if (!res.ok) throw new CloudError(res.status, cloudCode(res.status, data), (data && data.message) || `HTTP ${res.status}`);
  return data;
}
/** Appelle une fonction d'écriture du schéma (put_summary, request_friend…). */
export const cloudRpc = (fn, args = {}, wait = 0) => cloudFetch(`/rest/v1/rpc/${fn}`, { method: 'POST', body: args, wait });
/** Aperçu d'une invitation (sans compte) : prénom de l'invitant, ou club (nom, membres, défi en cours). */
export const cloudInvitePreview = (kind, code) => cloudFetch('/rest/v1/rpc/invite_preview', { method: 'POST', body: { p_kind: kind, p_code: code }, auth: false });
/** Lit une table (les règles du schéma ne renvoient que ce qu'on a le droit de voir). */
export const cloudGet = (table, query = 'select=*') => cloudFetch(`/rest/v1/${table}?${query}`);

/* ---------- Connexion par code e-mail ---------- */
export const cleanEmail = (s) => String(s || '').trim().toLowerCase();
export const validEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail(s));

/** 1re étape : Supabase envoie un code à 6 chiffres (le compte est créé s'il n'existe pas). */
export function cloudSendCode(email) {
  if (!validEmail(email)) return Promise.reject(new CloudError(0, 'bad_email'));
  return cloudFetch('/auth/v1/otp', { method: 'POST', body: { email: cleanEmail(email), create_user: true }, auth: false });
}
/** 2e étape : le code tapé ouvre la session, puis le profil est créé (ou son prénom mis à jour). */
export async function cloudVerify(email, code, name = myName()) {   // name null : se reconnecter sans changer de pseudo
  const d = await cloudFetch('/auth/v1/verify', { method: 'POST', body: { type: 'email', email: cleanEmail(email), token: String(code || '').replace(/\D/g, '') }, auth: false });
  return cloudFinishSignIn(d, name);
}
/** Session ouverte (code e-mail ou Google) : le profil est repris, ou créé s'il n'existe pas, puis la session est rangée.
    Dans cet ordre : rangée d'abord, un réseau coupé pendant la lecture laissait connecté à moitié (écran fermé, sauvegarde du compte jamais reprise).
    name : pseudo à imposer. null : garder celui du compte ; s'il n'y en a pas encore, prendre fallback. */
export async function cloudFinishSignIn(d, name, fallback = '') {
  if (!d?.access_token || !d.refresh_token || !d.user?.id) throw new CloudError(0, 'bad_code');
  const as = { auth: false, headers: { Authorization: `Bearer ${d.access_token}` } };
  // v0.9.89 : une lecture en échec n'est pas « pas de profil » (sinon le pseudo choisi serait remplacé par le prénom Google)
  const known = name ? null : (await cloudFetch(`/rest/v1/profiles?select=${PROFILE_COLS}&id=eq.${d.user.id}`, as))[0];
  const row = known || await cloudFetch('/rest/v1/rpc/set_profile', { method: 'POST', body: { p_name: cleanStr(name || fallback || (foreignData(d.user.id) ? '' : myName()) || 'Moi', 20) || 'Moi' }, ...as });
  cloudSaveSession(d);
  const p = known ? await withAdult(row) : row;
  const o = cloudState(); o.profile = p; cloudPut(o);
  if ((!known && !name) || Date.now() - Date.parse(p.created_at) < 36e5) keepProfile(p);   // compte tout neuf (une heure : le premier essai a pu créer le profil, puis perdre le réseau)
  cloudPushFresh();
  return p;
}
/** Ma ligne de profil, complétée de ma majorité déclarée (lue par le serveur, plus dans la table). */
export async function withAdult(p) {
  if (!p) return p;
  const a = await cloudRpc('i_am_adult').catch(() => null);
  return { ...p, adult: typeof a === 'boolean' ? a : !!(p.adult ?? cloudState().profile?.adult) };
}
/* ---------- Connexion avec Google ----------
   Bouton officiel de Google (Google Identity Services, chargé par friends.ts) : il s'ouvre dans l'app, sans redirection,
   ce qui marche aussi dans l'app installée sur l'écran d'accueil. Google renvoie un jeton signé (JWT) que Supabase
   vérifie et échange contre une session. Le « nonce » empêche de rejouer un jeton volé : Google reçoit son empreinte,
   Supabase la valeur d'origine. */
export async function cloudNonce() {
  const raw = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw)));
  return { raw, hashed: Array.from(h, (b) => b.toString(16).padStart(2, '0')).join('') };
}
/** Prénom inscrit dans le jeton Google (pour proposer un pseudo à un nouveau compte). Rien d'autre n'en est lu. */
export function googleName(jwt) {
  try {
    const b = String(jwt).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const p = JSON.parse(decodeURIComponent(escape(atob(b + '='.repeat((4 - b.length % 4) % 4)))));
    return cleanStr(p.given_name || p.name || '', 20);
  } catch (e) { return ''; }
}
/** typed : pseudo tapé sur l'écran de compte (sinon le prénom Google). Un compte existant garde toujours le sien. */
export async function cloudGoogle(idToken, nonce, typed = '') {
  const d = await cloudFetch('/auth/v1/token?grant_type=id_token', { method: 'POST', body: { provider: 'google', id_token: idToken, nonce }, auth: false });
  return cloudFinishSignIn(d, null, typed || googleName(idToken));
}
export function cloudSaveSession(d, prev = null) {
  if (!d || !d.access_token || !d.refresh_token) throw new CloudError(0, 'bad_code');
  const o = cloudState();
  const user = d.user ? { id: d.user.id, email: d.user.email } : prev?.user || null;
  o.session = { access: d.access_token, refresh: d.refresh_token, exp: Date.now() + (d.expires_in || 3600) * 1000, at: Date.now(), user };
  if (o.lost) {   // après deux semaines, les vieilles publications ne partent plus d'un coup dans le fil
    if (user && o.lost.id === user.id && Array.isArray(o.lost.queue) && Date.now() - o.lost.at < 14 * 864e5) o.queue = [...o.lost.queue, ...o.queue].slice(-200);
    delete o.lost;
  }
  cloudPut(o);
  return o.session;
}
/** Jeton valide pour la prochaine requête ; renouvelé une minute avant son expiration (une seule fois à la fois). */
export let cloudRefreshing = null;
export async function cloudToken() {
  const s = cloudState().session;
  if (!s) throw new CloudError(401, 'not_signed_in');
  if (Date.now() < s.exp - 60e3 && Date.now() >= (s.at ?? s.exp - 36e5) - 60e3) return s.access;   // l'heure a reculé (voyage, horloge corrigée) : le jeton est peut-être déjà périmé pour le serveur
  if (!cloudRefreshing) {
    // v0.10.274 · une autre fenêtre a renouvelé le jeton pendant la demande : le sien sert ici (son refus à elle ne déconnecte personne). Elle s'est déconnectée : on ne rouvre rien
    const other = () => { const n = cloudState().session; if (!n) throw new CloudError(401, 'not_signed_in'); return n.refresh !== s.refresh ? n.access : null; };
    cloudRefreshing = cloudFetch('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh }, auth: false })
      .then((d) => other() || cloudSaveSession(d, s).access, (e) => {
        const a = other(); if (a) return a;
        if (e.status === 400 || e.status === 401 || e.status === 403) { cloudLost(); throw new CloudError(401, 'not_signed_in'); }
        throw e;
      })
      .finally(() => { cloudRefreshing = null; });
  }
  return cloudRefreshing;
}
/** v0.10.274 · session refusée par le serveur (la personne n'a rien demandé) : on retient de quel compte il s'agit et ce qui
    attendait d'être envoyé. Rendu à la reconnexion au MÊME compte seulement (cloudSaveSession), oublié pour tout autre. */
function cloudLost() {
  const o = cloudState(), id = o.session?.user?.id, queue = o.queue;
  cloudForget();
  if (!id) return;
  const n = cloudState(); n.lost = { id, at: Date.now(), queue: queue.filter((q) => q.key !== 'summary') }; cloudPut(n);   // le résumé est refait après la relecture du compte : le vieux passerait devant
  toast(tr('Tu as été déconnecté de ton compte. Tes données restent sur ce téléphone.'));
}
/** « Effacer » en étant déconnecté : ce qui attendait d'être publié ne partira pas non plus à la reconnexion. */
export const dropLost = () => { const o = cloudState(); if (o.lost) { delete o.lost; cloudPut(o); } };
/** Oublie la session sur ce téléphone, et tout ce qui appartenait à ce compte : file d'envoi, code de récupération
    (un autre compte connecté ensuite ne doit jamais chiffrer avec), état de la sauvegarde. */
export function cloudForget() {
  const o = cloudState(); if (o.push?.on || o.push?.ep) pushDrop();
  clubPhotosWipe();
  for (const k of ['session', 'profile', 'cache', 'rc', 'rcAck', 'vaultLocked', 'backupAt', 'backupErr', 'backupSize', 'seenAt', 'sharedOnce', 'restoring', 'photoDel',
    'notifSeen', 'syncAt', 'cmHidden', 'photoTidyAt', 'play', 'loc', 'inv', 'invAsk', 'meetOk', 'cant', 'noadd', 'feedAt', 'lost', 'undone', 'guest', 'pend', 'push']) delete o[k];   // v0.9.89 : rien de l'ancien compte ne reste pour le suivant
  o.queue = [];
  cloudPut(o);
}
export async function cloudSignOut() {
  await pushStop();   // tant que la session est là : le serveur oublie l'adresse de ce téléphone
  try { await cloudFetch('/auth/v1/logout?scope=local', { method: 'POST' }); } catch (e) { /* hors ligne : on oublie quand même */ }
  cloudForget();
}
/** Supprime le compte et tout ce qui est en ligne (RGPD). Les données du téléphone restent. */
export async function cloudDeleteAccount() {
  await photoWipe();
  await feedPhotoWipe();
  await cloudFetch(`/storage/v1/object/avatars`, { method: 'DELETE', body: { prefixes: [`${cloudUser().id}/a.jpg`] } }).catch(() => {});
  for (const g of cloudCache()?.guilds || []) await dropClubPhoto(g).catch(() => {});
  await cloudRpc('delete_me');
  cloudForget();
}

/* ---------- File d'envoi : ce qui peut attendre le réseau (résumé, scores, fil) ----------
   Gardée dans forme.cloud, envoyée dès que possible, dans l'ordre. Une même clé remplace l'envoi précédent
   (inutile d'envoyer trois résumés de suite). Un refus définitif du serveur retire l'envoi ; une panne le garde. */
/** Retire de la file ce qui n'est pas encore parti. */
export function cloudUnqueue(...keys: string[]) { const o = cloudState(); o.queue = o.queue.filter((q) => !keys.includes(q.key)); cloudPut(o); }
export function cloudQueue(fn, args, key = '') {
  if (!cloudUser()) return false;
  const o = cloudState();
  if (key) o.queue = o.queue.filter((q) => q.key !== key);
  o.queue.push({ id: uid(), fn, args, key });
  o.queue = o.queue.slice(-200);
  cloudPut(o);
  cloudFlush();
  return true;
}
export let cloudFlushing = null;
// v0.10.186 : élément de la file en cours d'envoi (« Ne pas partager » pendant ce temps : il faut quand même l'effacer côté serveur)
let cloudSendingId = null;
export function cloudFlush() {
  if (!cloudUser()) return Promise.resolve(0);
  if (cloudFlushing) return cloudFlushing;
  cloudFlushing = (async () => {
    let sent = 0;
    for (let i = 0; i < 200; i++) {
      const q = cloudState().queue[0];
      if (!q) break;
      cloudSendingId = q.id;
      // v0.10.289 : une séance publiée n'a pas de deuxième essai sans risque (le serveur l'ajoute à chaque fois) : 2 min pour répondre, sinon elle paraissait 3 ou 4 fois chez les amis sur un réseau très lent
      try { await cloudRpc(q.fn, q.args, q.fn === 'post_event' ? 12e4 : 0); sent++; } catch (e) {
        cloudSendingId = null;
        const retry = !e.status || e.status === 401 || e.status === 408 || e.status === 429 || e.status >= 500;
        if (retry) break;
        if (q.fn === 'put_summary') reportError(new Error(`put_summary refusé : ${e.code || e.status}`));   // v0.10.263 : un refus définitif du résumé se voit au journal (il est resté invisible des semaines)
        // v0.9.90 : un défi refusé par le serveur ne reste pas marqué « en ligne » sans rien dire
        if (q.fn === 'put_challenge' || q.fn === 'join_challenge') {
          const c = social().challenges.find((x) => x.id === q.args?.p_id);
          if (c) { c.online = false; c.err = String(e.message || e.code || 'refusé').slice(0, 40); save(); toast(tr('Défi « {n} » : pas pu être partagé ({m})', { n: String(c.n).slice(0, 30), m: cloudMsg(e) })); }
        }
      }
      cloudSendingId = null;
      const o = cloudState();
      if (o.queue[0]?.id === q.id) { o.queue.shift(); cloudPut(o); }
    }
    return sent;
  })().finally(() => { cloudFlushing = null; });
  return cloudFlushing;
}

/* ---------- Ce que l'app envoie ---------- */
/** v0.10.169 · données d'un autre compte sur ce téléphone (avant le choix « Un autre compte ») : ni résumé ni scores calculés dessus. */
export const foreignData = (id = cloudUser()?.id) => !!S.owner && S.owner !== id;
/** v0.10.266 · envoi automatique : seulement si ce téléphone a relu le compte depuis moins d'un jour. Sinon il attend la synchro : une tablette restée fermée envoyait ses vieilles semaines, et l'ami perdait la série à deux. */
export function cloudPushFresh() { if (Date.now() - Date.parse(cloudState().syncAt || '') < 864e5) return cloudPushSummary(); lateSummary = true; return false; }
export const cloudPushSummary = () => (foreignData() ? false : cloudQueue('put_summary', { p_data: cloudSummary() }, 'summary'));

/** Ligne de fil après une séance : son nom, sa durée, le nombre de séries et de records, les exercices faits. Jamais les charges
    ni les répétitions. hide (v0.10.278) : exercices mis à la place d'un autre par une zone ménagée ou une grossesse ; ils ne partent pas (« Squat sur chaise » au lieu de la presse disait la blessure). « u » : l'identifiant de la séance sur le téléphone (pour pouvoir la retirer). */
export function cloudSessionEvent(s, hide: string[] = []) {
  if (!s) return null;
  const min = Math.max(1, Math.round((s.duration || 0) / 60)), u = String(s.id || '').slice(0, 24);
  const v = defaultVis();   // qui voit la ligne (js/feedlife.ts)
  if (s.cardio) return { kind: 'cardio', data: { n: cleanStr(s.name, 40), min, km: s.cardio.km ? round1(s.cardio.km) : undefined, u, v } };
  const seen = hide.length ? { ...s, results: s.results.filter((r) => !hide.includes(r.name)) } : s;   // le total de séries et les records ne comptent que ce qui est montré (« Séries 20 » pour 17 listées)
  const done = s.results.filter((r) => r.outcome !== 'skip');
  const g = [...new Set<any>((done.length ? done : s.results).filter((r) => !hide.includes(r.name)).map((r) => groupOf(r.name)).filter(Boolean))].slice(0, 4);   // v0.10.309 : sans le groupe d'un exercice remplacé pour la santé (« Quadriceps » sans aucun exercice en face le laissait deviner)
  // v0.10.314 : on ne sait pas quoi taire (autre appareil), ou rien ne peut se montrer : son nom et sa durée, pas un nombre de séries faux
  if (hide.includes(DOUBT) || (hide.length && !done.some((r) => !hide.includes(r.name)))) return { kind: 'session', data: { n: cleanStr(madePub(s, hide), 40), min, u, v } };
  const rn = s.results.filter((r) => r.record && !hide.includes(r.name)).map((r) => cleanStr(r.name, 60)).slice(0, 3);
  // ex : noms des exercices faits (sans charges), pour « Faire cette séance » chez un ami
  const ex = [...new Set<any>(done.filter((r) => !hide.includes(r.name)).map((r) => cleanStr(r.name, 32)).filter(Boolean))].slice(0, 8);
  // v0.9.83 · es : séries par exercice (même ordre que ex), pour le détail d'une séance ; toujours sans charges
  const es = ex.map((n) => done.filter((r) => cleanStr(r.name, 32) === n).reduce((t, r) => t + (r.sets || 0), 0));
  const data: any = { n: cleanStr(madePub(s, hide), 40), min, sets: sessionSets(seen), rec: sessionRecords(seen), g, rn: rn.length ? rn : undefined, ex: ex.length ? ex : undefined, es: ex.length ? es : undefined, u, v };
  if (JSON.stringify(data).length > 640) delete data.es;   // le serveur refuse une ligne de 1000 octets : es est le premier sacrifié
  return { kind: 'session', data };
}
export function cloudPostSession(s, hide: string[] = []) {
  const ev = cloudSessionEvent(s, hide);
  return ev ? cloudQueue('post_event', { p_kind: ev.kind, p_data: ev.data }, `ev:${ev.data.u}`) : false;
}
/** Cette séance est-elle dans mon fil : partie (d'après la dernière lecture), ou en attente d'envoi ? */
export function isPosted(id) {
  const u = String(id).slice(0, 24), o = cloudState(), me = cloudUser()?.id;
  return !!me && (o.queue.some((q) => q.key === `ev:${u}`) || [...(o.cache?.feed || []), ...(o.cache?.gfeed || [])].some((e) => e.user_id === me && e.data?.u === u));
}
/** « Ne pas partager » : encore dans la file → on l'en retire ; déjà parti → on demande au serveur de l'effacer. */
export function cloudUnpost(id) {
  const o = cloudState(), key = `ev:${String(id).slice(0, 24)}`, before = o.queue.length;
  const sending = o.queue.some((q) => q.key === key && q.id === cloudSendingId);
  o.queue = o.queue.filter((q) => q.key !== key);
  if (Array.isArray(o.lost?.queue)) o.lost.queue = o.lost.queue.filter((q) => q.key !== key);   // v0.10.274 : déconnecté entre-temps : elle ne part pas non plus à la reconnexion
  cloudPut(o);
  if (o.queue.length < before && !sending) return true;
  return cloudQueue('delete_event', { p_u: String(id).slice(0, 24) }, `del:${key}`);
}
/** Défis : le défi lui-même (une fois), puis mon score (remplacé à chaque envoi). */
export function cloudPushChallenge(c) {
  if (foreignData()) return false;   // v0.10.186 : un score calculé sur les séances d'un autre compte ne part pas
  if (c.t && !CH_TYPES[c.t]) return false;   // sorte de défi plus récente que cette version : ne pas envoyer un faux score
  if (!cloudQueue('put_challenge', { p_id: c.id, p_t: c.t, p_g: c.g, p_s: c.s, p_e: c.e, p_n: c.n, p_x: c.x || '', p_team: !!c.team, ...(c.guild ? { p_guild: c.guild } : {}) }, `ch:${c.id}`)) return false;
  return cloudQueue('set_score', { p_id: c.id, p_value: challengeValue(c) }, `score:${c.id}`);
}
/** Mes scores de défis en ligne, après une séance (seulement les défis déjà envoyés). */
export function cloudPushScores() {
  if (foreignData()) return;
  for (const c of social().challenges) if (c.online && c.t !== 'v' && CH_TYPES[c.t] && dk() <= addDays(c.e, 1)) cloudQueue('set_score', { p_id: c.id, p_value: challengeValue(c) }, `score:${c.id}`);
}

/* ---------- Ce que l'app lit ---------- */
/** Amis et demandes, avec leurs résumés : [{ id, name, code, status: 'friend' | 'sent' | 'received', sum, at }]. */
/** Colonnes de profil lues (v0.9.53 : bio, photo, objectif montré, vitrine, date d'arrivée). */
// v0.9.74 : « adult » n'est plus lisible dans la table (schema.sql) ; ma propre majorité vient de i_am_adult()
export const PROFILE_COLS = 'id,name,code,pub,handle,strangers_cm,bio,av,av_v,show_goal,goal,per_week,showcase,lvl,created_at';
export function cloudFriendList(me, links, people, sums) {
  const who = new Map<any, any>((people || []).map((p) => [p.id, p])), sum = new Map<any, any>((sums || []).map((s) => [s.user_id, s]));
  return (links || []).map((l) => {
    const other = l.a === me ? l.b : l.a, p = who.get(other) || {}, s = sum.get(other);
    const status = l.status === 'accepted' ? 'friend' : l.a === me ? 'sent' : 'received';
    // v0.10.192 : ami sans pseudo : repli dans la langue de l'app (liste refaite à chaque synchro, jamais envoyée)
    return { id: other, name: p.name || tr('Un ami'), code: p.code || '', handle: p.pub && p.handle ? p.handle : '', status,
      bio: p.bio || '', goal: p.show_goal ? p.goal || '' : '', per_week: p.show_goal ? +p.per_week || 0 : 0, showcase: p.showcase || [], joined: p.created_at || null, sum: s ? s.data : null, at: s ? s.updated_at : null, since: l.created_at || null };
  }).sort((x, y) => ['received', 'friend', 'sent'].indexOf(x.status) - ['received', 'friend', 'sent'].indexOf(y.status) || x.name.localeCompare(y.name, 'fr'));
}
export const cloudAddFriend = (code) => cloudRpc('request_friend', { p_code: String(code || '').trim().toUpperCase() });
export const cloudAnswerFriend = (id, yes) => cloudRpc('respond_friend', { p_other: id, p_accept: !!yes });
export const cloudRemoveFriend = (id) => cloudRpc('remove_friend', { p_other: id });
/** Fil des amis (et le mien), du plus récent au plus ancien. */
export const cloudFeed = (limit = 50) => cloudGet('feed', `select=id,user_id,kind,data,created_at&order=created_at.desc&limit=${Math.min(200, Math.max(1, limit | 0))}`);
export const cloudJoinChallenge = (id) => cloudRpc('join_challenge', { p_id: id });
/** Encouragements visibles : reçus, donnés, et ceux des autres sur le fil de mes amis. */
export const cloudCheers = () => cloudGet('cheers', 'select=event_id,from_user,to_user,kind,created_at&order=created_at.desc&limit=500');
export const cloudCheer = (eventId, kind) => cloudRpc('cheer', { p_event: eventId, p_kind: kind });
/** Relances reçues et envoyées (30 derniers jours au plus, nettoyées par le serveur). */
export const cloudNudges = () => cloudGet('nudges', 'select=id,from_user,to_user,kind,data,created_at&order=created_at.desc&limit=100');
/** Commentaires des lignes du fil que je vois (v0.9.16). */
export const cloudComments = () => cloudGet('comments', 'select=id,event_id,user_id,to_user,body,created_at&order=created_at.desc&limit=500');
export const cloudNudge = (id) => cloudRpc('nudge', { p_other: id });
export const cloudBlock = (id) => cloudRpc('block_user', { p_other: id });
/** v0.10.366 · Retenu sur ce téléphone : les commentaires des amis communs ne filtrent pas encore une personne bloquée côté serveur. */
export const noteBlock = (id) => { const o = cloudState(); o.blocked = [...new Set([...(Array.isArray(o.blocked) ? o.blocked : []), String(id)])]; cloudPut(o); };
/** Défis en ligne que je peux voir : les miens, ceux où je suis, ceux lancés par mes amis. */
export const cloudChallenges = () => cloudGet('challenges', 'select=id,owner,t,g,s,e,n,x,team,guild,created_at&order=e.desc&limit=100');
export const cloudMembers = () => cloudGet('challenge_members', 'select=challenge_id,user_id,value,updated_at&limit=1000');

/** Tout ce que l'écran Amis montre, en une fois, gardé en cache pour l'affichage hors ligne. */
export async function cloudRefresh() {
  const me = cloudUser()?.id;
  if (!me) throw new CloudError(401, 'not_signed_in');
  const [links, people, sums, feed, cheers, nudges, chs, members, guilds, gm, comments] = await Promise.all([
    cloudGet('friendships', 'select=a,b,status,created_at'),
    cloudGet('profiles', `select=${PROFILE_COLS}`),
    cloudGet('summaries', 'select=user_id,data,updated_at'),
    cloudFeed(120), cloudCheers(), cloudNudges(), cloudChallenges(), cloudMembers(),
    cloudGuilds().catch(() => []), cloudGuildMembers().catch(() => []), cloudComments().catch(() => []),
  ]);
  // v0.9.90 : le fil de mes amis et le mien se lisent à part : avec plusieurs clubs actifs, les 120 dernières lignes
  // toutes sources confondues pouvaient ne plus contenir aucune séance d'ami
  const fids = [me, ...(links || []).filter((l) => l.status === 'accepted').map((l) => (l.a === me ? l.b : l.a))].slice(0, 150);
  // v0.10.388 : rendez-vous de mes clubs (js/clubmeet.ts). Tables pas encore posées sur le serveur : on ne redemande que six heures après
  const was = cloudState().cache || {}, noMeets = Date.now() - (+was.cmNo || 0) < 6 * 36e5;
  const [ffeed, invited, cmeets] = await Promise.all([
    cloudGet('feed', `select=id,user_id,kind,data,created_at&user_id=in.(${fids.join(',')})&order=created_at.desc&limit=80`).catch(() => null),
    cloudRpc('invite_count').catch(() => null),   // parrainage (badge Recruteur)
    !guilds?.length || noMeets ? null : cloudGet('club_meets', `select=id,guild_id,by_user,n,at,off,club_goers(user_id,yes)&at=gt.${new Date(Date.now() - 2 * 36e5).toISOString()}&order=at&limit=20`).catch((e) => (e?.status === 404 ? 404 : was.cmeets)),
  ]);
  const friends = cloudFriendList(me, links, people, sums);
  // le serveur montre aussi le fil des membres de mes clubs : l'onglet Fil garde mes amis et moi, les clubs ont le leur
  const mine = new Set<any>([me, ...friends.filter((f) => f.status === 'friend').map((f) => f.id)]);
  const all = feed || [];
  const cache = { friends, names: Object.fromEntries((people || []).map((p) => [p.id, p.name])), codes: Object.fromEntries((people || []).filter((p) => p.code && p.id !== me && (gm || []).some((g) => g.user_id === p.id)).map((p) => [p.id, p.code])),   // v0.10.266 : ajouter en ami un membre de son club
    avs: Object.fromEntries((people || []).filter((p) => p.av).map((p) => [p.id, [p.av, +p.av_v || 0]])),
    me: await withAdult((people || []).find((p) => p.id === me)) || cloudState().profile || null,
    feed: ffeed ? [...new Map([...ffeed.filter((e) => mine.has(e.user_id)), ...all.filter((e) => mine.has(e.user_id))].map((e) => [e.id, e])).values()].sort((x, y) => (x.created_at < y.created_at ? 1 : -1)).slice(0, 100) : all.filter((e) => mine.has(e.user_id)), cheers: cheers || [], nudges: nudges || [], challenges: chs || [], members: members || [],
    guilds: guilds || [], gmembers: gm || [], ...(cmeets === 404 ? { cmNo: Date.now() } : noMeets ? { cmNo: was.cmNo } : Array.isArray(cmeets) ? { cmeets } : {}), comments: comments || [], gfeed: all.filter((e) => ['session', 'cardio'].includes(e.kind)).slice(0, 80),
    sums: Object.fromEntries((sums || []).map((x) => [x.user_id, x.data])), invited: typeof invited === 'number' ? invited : cloudState().cache?.invited || 0, at: Date.now() };
  // v0.9.90 : prénoms de ceux qui réagissent à mes séances publiques sans être amis (sinon « Quelqu'un »)
  const unknown = [...new Set<string>([...cache.cheers.filter((x) => x.to_user === me).map((x) => x.from_user), ...cache.comments.filter((x) => x.to_user === me).map((x) => x.user_id)])].filter((id) => id && id !== me && !cache.names[id]).slice(0, 100);
  if (unknown.length) { const r = await cloudRpc('public_names', { p_ids: unknown }).catch(() => null); for (const x of Array.isArray(r) ? r : []) if (x?.id && x.name) cache.names[x.id] = x.name; }
  // v0.10.186 : compte changé pendant le rafraîchissement : les amis, le fil et le profil de l'ancien compte ne sont pas rangés chez le nouveau
  if (cloudUser()?.id !== me) throw new CloudError(401, 'not_signed_in');
  const o = cloudState(); o.loc = cloudLoc(o.cache, cache, me, o.loc); o.cache = cache; if (cache.me) o.profile = cache.me; cloudPut(o);
  clubPhotosTidy(cache.guilds).catch(() => {});
  feedPhotoTidy().catch(() => {});   // v0.9.76 : photos de séances qui ne sont plus dans le fil (une fois par jour)
  return cache;
}
export const cloudCache = () => cloudState().cache || null;
/** v0.10.385 · Duel refusé. Le serveur ne connaît que « membre, avec un score » : qui refuse y entre avec 0,01, un score que l'app ne calcule jamais (toujours un entier).
    Seul celui qui a proposé le duel peut le lire. Pas de raison, ni envoyée ni devinée. */
export const DUEL_NO = 0.01;
export const saidNo = (m) => +m?.value === DUEL_NO;
/** v0.10.264 · ce que le serveur ne date pas : une invitation acceptée, un duel accepté, un défi rejoint. On compare ce qu'on savait à ce
    qu'on vient de lire ; sans lecture d'avant (premier démarrage, autre compte), on n'en déduit rien. 30 lignes au plus, 14 jours. */
export function cloudLoc(old, now, me, log = [], at = Date.now()) {
  const gap = at - (+old?.at || 0), L = (Array.isArray(log) ? log : []).filter((x) => x && at - Date.parse(x.at) < 14 * 864e5), iso = new Date(old?.at && gap > 864e5 ? +old.at + 864e5 : at).toISOString();   // lecture d'avant vieille de plus d'un jour : pas « à l'instant »
  if (!old || !Array.isArray(old.friends) || gap > 14 * 864e5) return L;   // rouvert après deux semaines : ce n'est plus une nouvelle
  const add = (k, id, u) => { if (!L.some((x) => x.k === k && x.id === id && x.u === u)) L.unshift({ k, id, u, at: iso }); };
  for (const f of now.friends || []) if (f.status === 'friend') { const p = old.friends.find((x) => x.id === f.id); if (p && p.status !== 'friend') add('friend', p.status, f.id); }
  const mk = (m) => `${m.challenge_id}|${m.user_id}|${saidNo(m) ? 1 : 0}`, had = new Set((old.members || []).map(mk)), known = new Set((old.challenges || []).map((x) => x.id));
  for (const m of now.members || []) {
    if (m.user_id === me || had.has(mk(m))) continue;
    const c = (now.challenges || []).find((x) => x.id === m.challenge_id); if (c && c.owner === me && !c.guild && (known.has(c.id) || Date.parse(c.created_at) > (+old.at || 0) - 3e5)) {
      const k = c.t !== 'p' ? 'join' : saidNo(m) ? 'noduel' : 'duel', i = L.findIndex((x) => x.id === c.id && x.u === m.user_id && x.k !== k); if (i >= 0) L.splice(i, 1);   // il a changé d'avis : la dernière réponse compte
      add(k, c.id, m.user_id);
    }
  }
  // refus annulé (« Annuler ») : il n'est plus dans le duel, et moi si
  const inn = (id, u) => (now.members || []).some((m) => m.challenge_id === id && m.user_id === u);
  for (let i = L.length - 1; i >= 0; i--) if (L[i].k === 'noduel' && inn(L[i].id, me) && !inn(L[i].id, L[i].u)) L.splice(i, 1);
  return L.slice(0, 30);
}

/* Clubs (« guilds » côté serveur) : seulement ceux dont je suis membre, et leurs membres */
export const cloudGuilds = () => cloudGet('guilds', 'select=id,name,code,owner,color,icon,photo,photo_by,created_at&order=created_at').catch((e) => { if (e?.status !== 400) throw e; return cloudGet('guilds', 'select=id,name,code,owner,color,created_at&order=created_at'); });   // serveur pas encore à jour : les clubs, sans leur icône
export const cloudGuildMembers = () => cloudGet('guild_members', 'select=guild_id,user_id,role,joined_at&order=joined_at&limit=500');
export const cloudCreateGuild = (name) => cloudRpc('create_guild', { p_name: String(name || '').trim() });
export const cloudRenameGuild = (id, name) => cloudRpc('rename_guild', { p_guild: id, p_name: String(name || '').trim() });
export const cloudGuildLook = (id, color, icon = '', photo = '') => cloudRpc('set_guild_look', { p_guild: id, p_color: color | 0, p_icon: icon, p_photo: photo });
export const cloudGuildCode = (id) => cloudRpc('new_guild_code', { p_guild: id });
export const cloudKick = (id, user) => cloudRpc('kick_member', { p_guild: id, p_user: user });
export const cloudJoinGuild = (code) => cloudRpc('join_guild', { p_code: String(code || '').trim().toUpperCase() });
export const cloudLeaveGuild = (id) => cloudRpc('leave_guild', { p_id: id });
export const cloudReport = (target, guild = null, reason = '') => cloudRpc('report', { p_target: target, p_guild: guild, p_reason: String(reason).slice(0, 200) });

let lateSummary = false;
export const lateOnline = () => { lateSummary = true; };
export function pushLateSummary() { if (lateSummary) { lateSummary = false; cloudPushSummary(); cloudPushScores(); } }
/* ---------- Démarrage : envoie ce qui attendait, et de nouveau quand le réseau revient ---------- */
export function cloudBoot() {
  if (!cloudOn()) return false;
  try { addEventListener('online', () => cloudFlush()); } catch (e) { /* hors navigateur */ }
  // v0.10.263 : appareil resté fermé plus d'un jour : son résumé attend la synchro (sinon les amis voyaient un instant de vieilles semaines)
  // v0.10.289 : calculé une fois l'écran affiché (0,15 s de moins avant « Démarrer » avec trois ans de séances sur un téléphone lent)
  setTimeout(() => { if (cloudUser()) cloudPushFresh(); }, 600);
  return true;
}

/**
 * v0.9.62 · « Effacer » avec un compte : je quitte les défis encore en cours (mon score n'y retombe pas à zéro
 * pour les autres) et, si je le choisis, mes publications du fil disparaissent (photos comprises).
 * Rend la liste des défis quittés.
 */
export async function resetOnline(pubs = false, today = dk()) {
  const me = cloudUser()?.id;
  if (!me) return [];
  const [chs, members] = await Promise.all([cloudChallenges(), cloudMembers()]);
  const open = new Set<string>((chs || []).filter((c) => c.e >= today).map((c) => c.id));
  const left = [...new Set<string>((members || []).filter((m) => m.user_id === me && open.has(m.challenge_id)).map((m) => m.challenge_id))];
  for (const id of left) await cloudRpc('leave_challenge', { p_id: id }).catch(() => {});
  if (pubs) {
    await feedPhotoWipe().catch(() => {});
    try { await cloudRpc('delete_my_feed'); }
    catch (e) {
      // serveur pas encore à jour : une ligne à la fois (celles des séances)
      const mine = await cloudGet('feed', `select=data&user_id=eq.${me}&limit=1000`).catch(() => []);
      for (const u of new Set<string>((mine || []).map((x) => x.data?.u).filter(Boolean))) await cloudRpc('delete_event', { p_u: u }).catch(() => {});
    }
  }
  const o = cloudState(); if (o.cache) { o.cache.feed = (o.cache.feed || []).filter((x) => !pubs || x.user_id !== me); cloudPut(o); }
  o.queue = (o.queue || []).filter((q) => !String(q.key || '').startsWith('score:') && !String(q.key || '').startsWith('ev:')); cloudPut(o);
  return left;
}
