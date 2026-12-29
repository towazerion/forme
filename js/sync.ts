import { afterLeft } from './care.ts';
import { lossBefore } from './mama.ts';
import { PAGES, canRerender, render } from './render.ts';
import { settleChallenges } from './social.ts';
import { CloudError, cloudFetch, cloudGet, cloudPut, cloudRpc, cloudState, cloudUser, pushLateSummary } from './cloud.ts';
import { APP_VERSION, BAK, DATA_V, KEY, S, convertData, defaults, hydrate, daysBetween, isOutdated, keepBefore, MEM, save, setS, activeFor, UI, beforeAt, dropBefore, importWhy, addDays, dk } from './core.ts';
import { syncDuos } from './duo.ts';
import { logAppError } from './errors.ts';
import { contentSig, merge3, plusOf, popOf, same, withIds } from './merge.ts';
import { trialStart } from './plus.ts';
import { PDB, PHOTOS, loadPhotos } from './progress.ts';
import { LOC, tr } from './i18n.ts';

/* Stedy · sync.ts : avec un compte, les données vivent sur le compte ; chaque téléphone en garde une copie (ouverture
   immédiate, hors ligne). Tout revient sur un nouveau téléphone, sans code, et plusieurs appareils restent d'accord.
   · Synchronisation dans les deux sens (syncNow) : à l'ouverture, au retour dans l'app, 20 s après une modification.
     Si le compte a changé depuis la dernière fois (autre appareil), on le relit et on réunit les deux versions
     élément par élément (merge.ts), puis on renvoie le résultat. Rien n'est écrasé en bloc.
   · « base » (localStorage forme.v3.base) : le dernier état commun au compte et à ce téléphone, qui permet de savoir
     de quel côté vient chaque changement.
   · Restent sur le téléphone : la séance en cours, la date du dernier export, le compte propriétaire (LOCAL_ONLY).
   · Entraînement, nutrition, réglages : envoyés tels quels, protégés par le serveur (Supabase, en Europe).
   · Cycle, grossesse et post-partum (S.cycle) : données de santé, donc envoyées seulement avec l'accord explicite
     de la personne (S.settings.healthCloud : true oui, false non, absent pas encore demandé). Sans accord, elles restent
     sur le téléphone.
   · Photos de progression : dans l'espace de fichiers privé du compte (Supabase Storage, dossier = identifiant du compte).
   · Jusqu'à la v0.9.1, le cycle partait chiffré avec un code de récupération (« vault ») : on sait encore le relire
     pour ceux qui l'ont, mais on ne chiffre plus rien.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

export const VAULT_KEYS = ['cycle'];     // données de santé : seulement avec l'accord (healthCloud)
export const BACKUP_SKIP = ['active'];   // séance en cours : inutile en ligne
/** Ce qui n'a de sens que sur ce téléphone : jamais envoyé, jamais remplacé par le compte. */
export const LOCAL_ONLY = ['active', 'owner', 'lastBackup', 'care', 'outing'];   // care : blessure ou maladie notée (v0.9.44), donnée de santé

/* ---------- Ancien code de récupération (v0.9.0–0.9.1), gardé pour relire les sauvegardes chiffrées : 20 octets au hasard → 32 caractères (sans I, O, 0, 1), par groupes de 4 ---------- */
export const RC_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function rcEncode(bytes) {
  let bits = 0, val = 0, out = '';
  for (const b of bytes) {
    val = (val << 8) | b; bits += 8;
    while (bits >= 5) { out += RC_ABC[(val >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits) out += RC_ABC[(val << (5 - bits)) & 31];
  return out;
}
/** Code tapé (espaces, tirets, minuscules acceptés) → 20 octets, ou null s'il est mal recopié. */
export function rcDecode(str) {
  const s = String(str || '').toUpperCase().replace(/[\s-]/g, '');
  if (s.length !== 32 || [...s].some((ch) => !RC_ABC.includes(ch))) return null;
  const out = []; let bits = 0, val = 0;
  for (const ch of s) {
    val = (val << 5) | RC_ABC.indexOf(ch); bits += 5;
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
  }
  return new Uint8Array(out.slice(0, 20));
}
export const rcNew = () => rcEncode(crypto.getRandomValues(new Uint8Array(20)));
export const rcShow = (c) => (String(c || '').match(/.{1,4}/g) || []).join('-');

/* ---------- Chiffrement ---------- */
export const bytesB64u = (u8) => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const b64uBytes = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export async function vaultKey(code) {
  const raw = rcDecode(code);
  if (!raw) throw new CloudError(0, 'bad_rc');
  // le code est déjà très aléatoire (160 bits) : une empreinte SHA-256 suffit pour en faire une clé
  return crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', raw), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
/** Objet → « v1.iv.chiffré » (texte sûr pour la base). */
export async function vaultSeal(obj, code) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await vaultKey(code), new TextEncoder().encode(JSON.stringify(obj)));
  return `v1.${bytesB64u(iv)}.${bytesB64u(new Uint8Array(ct))}`;
}
/** « v1.iv.chiffré » → objet. Mauvais code (ou bloc abîmé) : erreur « bad_rc ». */
export async function vaultOpen(str, code) {
  const [v, iv, ct] = String(str || '').split('.');
  if (v !== 'v1' || !iv || !ct) throw new CloudError(0, 'bad_rc');
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64uBytes(iv) }, await vaultKey(code), b64uBytes(ct));
    return JSON.parse(new TextDecoder().decode(pt));
  } catch (e) { throw new CloudError(0, 'bad_rc'); }
}

/* ---------- Ce qui part ---------- */
/** Y a-t-il quelque chose de sensible à protéger ? (cycle suivi, ou déjà noté une fois)
    v0.10.278 : « natural » est la valeur par défaut de chacun : « Sauvegarder ton cycle ? » s'ouvrait chez tout le monde, hommes compris, à chaque ouverture. */
export function hasSecret(d = S) {
  const c: any = d.cycle || {};
  return !!(c.on || (c.mode && c.mode !== 'natural') || (c.periods || []).length || Object.keys(c.log || {}).length || c.preg?.due || c.post?.birth);
}
export function backupParts(d = S) {
  const plain = {}, secret = {};
  for (const [k, v] of Object.entries<any>(d)) {
    if (BACKUP_SKIP.includes(k)) continue;
    (VAULT_KEYS.includes(k) ? secret : plain)[k] = v;
  }
  return { plain, secret };
}
/** Accord pour sauvegarder le cycle : true, false, ou null tant qu'on n'a pas demandé. */
export const healthOk = () => (typeof S.settings.healthCloud === 'boolean' ? S.settings.healthCloud : null);
/** Faut-il poser la question ? (connecté, suivi du cycle utilisé, jamais répondu) */
/** v0.10.233 · ce qui n'existe que sur ce téléphone (réglage « garder ici », cycle sans accord, blessure) : à dire avant de le retirer. */
export function onlyHere() {
  const out = [];
  if (S.settings.bodyLocal === true && (S.weights.length || S.measures?.length || Object.keys(S.meals || {}).length)) out.push(tr('tes pesées, mensurations et repas'));
  if (hasSecret() && healthOk() !== true) out.push(tr('ton suivi du cycle'));
  if (S.care && (S.care.sick || (S.care.zones || []).length)) out.push(tr('ta blessure ou maladie notée'));
  if (S.active) out.push(tr('ta séance en cours'));   // v0.10.239 : on peut être ici pendant une séance réduite
  return out;
}
export const healthToAsk = () => !!cloudUser() && hasSecret() && healthOk() === null;

export let backupTimer = 0, backupBusy = null;
/** Après chaque modification : une synchronisation 20 s plus tard (les modifications rapprochées n'en font qu'une). */
export function backupSoon(ms = 20000) {
  if (!cloudUser() || cloudState().restoring) return;
  clearTimeout(backupTimer);
  backupTimer = setTimeout(() => backupNow(), ms);
}

/* ---------- Dernier état commun (base) ---------- */
// fonction et pas constante : core.ts (qui définit KEY) importe ce module, KEY n'existe pas encore à son chargement
export const baseKey = () => KEY + '.base';
export function readBase(uid) {
  try { const b = JSON.parse(localStorage.getItem(baseKey()) || MEM.base || 'null'); return b && b.uid === uid && b.data ? b : null; } catch (e) { return null; }
}
export function writeBase(uid, at, data) {
  const json = JSON.stringify({ uid, at, data });
  // v0.10.106 · mémoire pleine : sans base, chaque synchro donnait raison au compte (programme, réglages, progression de
  // ce téléphone défaits à chaque fois). On libère d'abord les copies de confort (copie d'avant un import ou une
  // connexion, puis la copie du jour), qui comptent moins que la base ; on ne renonce à la base qu'en dernier.
  const drop = [[KEY + '.avant', KEY + '.avant.at', KEY + '.avant.why'], [BAK]];
  for (let i = 0; i <= drop.length; i++) {
    try { localStorage.setItem(baseKey(), json); MEM.base = null; return true; }
    catch (e) { if (i < drop.length) for (const k of drop[i]) { try { localStorage.removeItem(k); } catch (e2) { /* rien */ } } }
  }
  try { localStorage.removeItem(baseKey()); } catch (e2) { /* rien */ }
  MEM.base = json;   // v0.10.233 : au moins jusqu'à la fermeture de l'app
  return false;
}
/** v0.10.233 · ce téléphone n'a plus rien de commun avec le compte (effacé ou remplacé en étant déconnecté) : on oublie le dernier état commun et les
    photos connues. Sinon, à la reconnexion, tout ce qui manque ici passait pour supprimé, et le compte se vidait sur tous les téléphones. */
export function forgetSync() { clearBase(); const o = cloudState(); if (o.photoKnown) { delete o.photoKnown; cloudPut(o); } }
export function clearBase() { MEM.base = null; try { localStorage.removeItem(baseKey()); } catch (e) { /* rien */ } const o = cloudState(); if (o.sent) { delete o.sent; cloudPut(o); } }

/** Ce qui se synchronise : tout, sauf ce qui n'a de sens que sur ce téléphone. */
export function syncable(d) {
  const o: any = {};
  for (const [k, v] of Object.entries<any>(d || {})) if (!LOCAL_ONLY.includes(k) && v !== undefined) o[k] = v;
  return o;
}
/** Ce qui part en ligne : le cycle seulement avec l'accord (donnée de santé). */
export function sendable(d) {
  const o = { ...d };
  if (o.settings?.healthCloud !== true) delete o.cycle;
  if (o.settings?.bodyLocal === true) { for (const k of BODY_KEYS) delete o[k]; o.settings = noPlan(o.settings); }   // v0.9.73 : gardés sur le téléphone
  return o;
}
/** v0.9.73 · poids, mensurations et repas : en ligne par défaut, ou seulement sur ce téléphone (settings.bodyLocal). */
/** v0.10.233 : le poids de départ et le poids visé (settings.plan) aussi sont des poids. */
const noPlan = (s) => { if (!s || s.plan === undefined) return s; const { plan, ...x } = s; return x; };
export const BODY_KEYS = ['weights', 'measures', 'meals', 'water', 'scans', 'mealSets', 'menu'];
/** Ce qui est encore sur le compte, dans une liste (pesées, repas types, règles) ou un journal par jour (repas, eau). */
function stillThere(b, r) {
  if (Array.isArray(b)) return Array.isArray(r) ? b.filter((x) => r.some((y) => (x?.id ?? x?.date ?? x?.s) === (y?.id ?? y?.date ?? y?.s))) : [];
  return Object.fromEntries(Object.entries<any>(b).filter(([k]) => r?.[k] !== undefined).map(([k, v]) => [k, Array.isArray(v) ? stillThere(v, r[k]) : v]));
}
/** Le compte n'a encore rien d'important. */
const thin = (d) => !backupCount(d) && !(d?.weights || []).length && !Object.keys(d?.meals || {}).length;

/** Applique au téléphone le résultat d'une fusion (sans toucher à ce qui reste sur le téléphone). */
export let onSynced: (() => void) | null = null;
export function setOnSynced(fn) { onSynced = fn; }
export function joinPeriods(list) {
  const out = [];
  for (const p of [...list].sort((a, b) => String(a?.s).localeCompare(String(b?.s)))) {
    const last = out[out.length - 1];
    if (last?.s && p?.s && daysBetween(last.s, p.s) < 3) { const e = [last.e, p.e].filter(Boolean).sort().pop(); out[out.length - 1] = { ...p, ...last, ...(e ? { e } : {}) }; }
    else out.push(p);
  }
  return out.length === list.length ? list : out;
}
/** v0.10.233 · programme refait sur un téléphone pendant que l'autre faisait une séance de l'ancien : la fusion gardait les deux (deux rotations, deux
    « Express »). Un côté qui n'a plus aucune séance de la rotation commune l'a refait : les anciennes partent. Les deux l'ont refait : celui d'ici reste.
    Une séance à soi (own) n'est jamais effacée par la fusion : au pire, elle sort de la rotation. */
export function oneProgram(base, local, remote, merged) {
  const by = (d) => new Map<any, any>((d?.templates || []).map((t) => [t.id, t])), bAll = by(base), B = [...bAll.values()].filter((t) => t.rotation && !t.cardio);
  if (!B.length || !Array.isArray(merged?.templates)) return merged;
  // v0.10.278 : « plus aucune de la rotation commune ne tourne », et pas « n'existe plus » : les séances à soi restent, hors rotation.
  // Et une autre a pris sa place : une rotation éteinte à la main n'est pas un programme refait (il l'emportait sur celui de l'autre téléphone)
  const L = by(local), R = by(remote), redone = (m) => !B.some((t) => m.get(t.id)?.rotation) && [...m.values()].some((t) => t.rotation && !bAll.get(t.id)?.rotation), rL = redone(L), rR = redone(R);
  if (!rL && !rR) return merged;
  const both = rL && rR, W = rL ? L : R, off = (t) => (t.own ? { ...t, rotation: false } : null), express = both && merged.templates.some((t) => t.emergency && L.has(t.id));
  const next = merged.templates.map((t) => {
    const w = W.get(t.id);
    if (!both) return w || !bAll.has(t.id) ? t : off(t);
    if (w) return t.cardio || !!t.rotation === !!w.rotation ? t : { ...t, rotation: !!w.rotation };   // la rotation d'ici, sans celle remise en route là-bas
    return t.emergency ? (express ? null : t) : t.rotation || bAll.has(t.id) ? off(t) : t;
  }).filter(Boolean);
  if (!next.some((t) => t.rotation)) return merged;
  if (!both || !merged.settings) return { ...merged, templates: next };
  // ce qui décrit ce programme vient avec lui : son ancien programme, son nombre de séances, ses réponses (3 corps entier et « 4 jours » de l'autre téléphone n'iraient pas ensemble)
  const take = (to, from, keys) => { const o = { ...to }; for (const k of keys) if (from?.[k] === undefined) delete o[k]; else o[k] = from[k]; return o; }, st = take(merged.settings, local.settings, ['prevProg', 'perWeek']);
  if (st.profile) st.profile = take(st.profile, local.settings?.profile, ['days', 'minutes', 'cardio', 'cardioAct', 'cardioLv', 'cardioDays', 'renfoN', 'own', 'focus']);
  return { ...merged, templates: next, settings: st };
}
/** v0.10.311 · Stedy+ ne s'efface pas, il s'arrête (on: false) : absent, c'est qu'un appareil resté en 0.10.310 a repris un fichier ou tout effacé sans le connaître. */
export const keepPlus = (b, l, r, m) => {
  // v0.10.320 : pareil pour les pleins écrans déjà montrés (un appareil resté en arrière les oubliait : l'invitation revenait)
  const pop = m?.settings && popOf(m.settings.plusPop, popOf(l?.settings?.plusPop, r?.settings?.plusPop)); if (pop && JSON.stringify(pop) !== JSON.stringify(m.settings.plusPop)) m = { ...m, settings: { ...m.settings, plusPop: pop } };
  const L = [l, r, b].map((d) => d?.settings?.plus), p = m?.settings && (m.settings.plus || L[0] || L[1]); if (!p) return m;
  // v0.10.315 : quand rien n'a changé ici, la fusion prend l'autre appareil en entier ; l'essai garde quand même son premier jour (un appareil resté en 0.10.314 l'efface du compte)
  const t = [p, ...L].map((x) => x?.trial).filter(Boolean).sort()[0], plus = t && p.trial !== t ? { ...p, trial: t } : p;
  return plus === m.settings.plus ? m : { ...m, settings: { ...m.settings, plus } };
};
/** Listes de mots (allergies) : ajoutées ou retirées de chaque côté, réunies à trois. */
export function words3(base, l, r) {
  if (!Array.isArray(l) && !Array.isArray(r)) return undefined;
  const B = new Set(base || []), L = new Set(l || []), R = new Set(r || []);
  return [...new Set([...(l || []), ...(r || [])])].filter((x) => (L.has(x) && R.has(x)) || !B.has(x));
}
function applyMerged(m) {
  let cycle = m.settings?.healthCloud === true ? (m.cycle || { on: false }) : S.cycle;
  // v0.10.233 : mêmes règles notées à un jour près sur deux téléphones : une seule. Sur une copie : l'objet peut être celui du compte, comparé ensuite
  if (m.settings?.healthCloud === true && Array.isArray(cycle?.periods)) cycle = { ...cycle, periods: joinPeriods(cycle.periods) };
  if (m.settings?.bodyLocal === true) m = { ...m, settings: { ...m.settings, plan: S.settings.plan }, weights: S.weights, measures: S.measures, meals: S.meals, water: S.water, scans: S.scans, mealSets: S.mealSets, menu: S.menu };   // v0.9.73 : jamais remplacés par le compte
  setS(hydrate({ ...m, cycle, active: activeFor(m), owner: S.owner, lastBackup: S.lastBackup, care: S.care, outing: S.outing }));
  lossBefore(); save();
  onSynced?.();
  save();   // v0.10.218 : l'affichage peut noter un badge ; non enregistré, il passait pour supprimé à l'ouverture suivante
}

/** L'accueil gardé en mémoire dit si la sauvegarde passe : refait quand ça change. */
/** v0.10.320 · Le compte a-t-il été relu depuis l'ouverture de l'app (ou son retour à l'écran) ? Sans compte : rien à attendre. Un écran qui ne doit passer qu'une fois l'attend : l'autre téléphone l'a peut-être déjà montré.
    `whenRead` : à refaire dès que c'est lu (plus.ts). Aucun appel de plus : la synchronisation part déjà à l'ouverture et au retour. */
let opened = 0, readOf = -1, readBy = '', onRead: (() => void) | null = null;
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') accountUnread(); });
export const accountRead = () => { const u = cloudUser(); return !u || (readBy === u.id && readOf === opened); };
/** Comme au retour dans l'app : le compte est à relire. */
export const accountUnread = () => { opened++; };
export function whenRead(fn: () => void) { onRead = fn; }
const homeAgain = () => { delete (PAGES as any).home; if (UI.tab === 'home' && canRerender()) render(); };
/** Synchronise maintenant (le nom reste backupNow : appelé partout). Sans réseau : on réessaiera plus tard.
    Si un autre appareil écrit pendant l'échange, le serveur refuse (« conflict ») : on relit, on réunit, on renvoie. */
export function backupNow() {
  if (!cloudUser() || cloudState().restoring || !S.onboarded) return Promise.resolve(false);   // pas l'état vide d'une présentation en cours
  if (isOutdated()) return Promise.resolve(false);   // v0.10.169 : fenêtre restée derrière une version plus récente (autre onglet) : elle n'envoie pas son vieil état
  if (S.owner && S.owner !== cloudUser().id) return Promise.resolve(false);   // v0.9.89 : données d'un autre compte, jamais envoyées dans celui-ci
  if (backupBusy) return backupBusy;
  clearTimeout(backupTimer);
  const wasErr = cloudState().backupErr;
  backupBusy = (async () => {
    for (let i = 0; ; i++) {
      const o = opened;   // une lecture commencée avant le retour à l'écran ne compte pas
      try { const ok = await syncOnce(); if (ok) { readOf = o; readBy = cloudUser()?.id || ''; syncDuos(); if (settleChallenges() && canRerender()) render(); else if (wasErr) homeAgain(); pushLateSummary(); const f = onRead; onRead = null; f?.(); } return ok; }
      catch (e) { if (e?.code !== 'conflict' || i >= 3) throw e; }
    }
  })().catch((e) => { const o = cloudState(); o.backupErr = e.code || 'error'; cloudPut(o); if (!wasErr) homeAgain(); if (!(e instanceof CloudError)) logAppError(e); return false; })   // v0.10.0 : un plantage de la fusion remonte au journal
    .finally(() => { backupBusy = null; });
  return backupBusy;
}

/** Envoi conditionnel : refusé si le compte a changé depuis la lecture (expect = son heure, ou null s'il était vide).
    Serveur pas encore à jour (fonction absente) : envoi simple, comme avant. */
async function putBackup(args, expect) {
  try { return await cloudRpc('put_backup_if', { ...args, p_expect: expect }); }
  catch (e) { if (e?.status === 404 || /put_backup_if|PGRST202/.test(e?.message || '')) return cloudRpc('put_backup', args); throw e; }
}

/* ---------- v0.10.0 · Taille de la sauvegarde (le serveur refuse au-delà de 3 Mo) ---------- */
export const BACKUP_MAX = 3_000_000, BACKUP_SAFE = 2_850_000;
export const jsonBytes = (d) => { const t = JSON.stringify(d); try { return new TextEncoder().encode(t).length; } catch (e) { return t.length; } };
/** Part utilisée (0 à 1), d'après la dernière synchronisation. */
export const backupShare = () => (cloudState().backupSize || 0) / BACKUP_MAX;
/** « 2,4 Mo » */
export const moTxt = (b) => tr('{n} Mo', { n: (Math.floor(b / 1e5) / 10).toLocaleString(LOC(), { minimumFractionDigits: b >= 1e6 && b % 1e6 ? 1 : 0 }) });   // vers le bas : 2,9 Mo, jamais « 3 Mo sur 3 Mo » avant d'y être
/** Alléger : les repas de plus d'un an deviennent un seul résumé par jour (mêmes calories et protéines, même série).
    Ce qui grossit le plus vite, ce sont les repas (5 à 10 aliments par jour, tous les jours). Rien d'autre n'est touché. */
export function slimMeals(d = S, days = 365, today = new Date()) {
  const cut = new Date(today); cut.setDate(cut.getDate() - days);
  const ck = `${cut.getFullYear()}-${String(cut.getMonth() + 1).padStart(2, '0')}-${String(cut.getDate()).padStart(2, '0')}`;
  let n = 0;
  for (const [k, list] of Object.entries<any>(d.meals || {})) {
    if (k >= ck || !Array.isArray(list) || list.length < 2) continue;
    const sum = (f) => list.reduce((a, m) => a + (m[f] || 0), 0), hasC = list.some((m) => m.c != null);
    const kcal = sum('kcal'), p = sum('p');
    d.meals[k] = [{ id: `sum-${k}`, name: `Journée (${list.length} aliments)`, kcal, bk: kcal, p, bp: p, q: 1, slot: '',
      ...(list.some((m) => m.pu) ? { pu: 1 } : {}), ...(hasC ? { c: sum('c'), bc: sum('c'), f: sum('f'), bf: sum('f') } : {}) }];
    n++;
  }
  return n;
}

async function syncOnce() {
  const uid = cloudUser().id, v0 = DATA_V;
  const head = (await cloudGet('backups', 'select=updated_at'))[0] || null;
  let base = readBase(uid);
  // téléphone vidé (données du navigateur effacées, app réinstallée) alors que la base parle de séances :
  // ce n'est pas « tout supprimer », c'est un téléphone neuf → on reprend le compte sans rien effacer
  // (v0.10.274 : sauf si la personne vient d'annuler un import sur un compte neuf : le fichier revenait tout seul)
  if (base && phoneIsEmpty() && !thin(base.data) && !cloudState().undone) base = null;
  // v0.10.169 : copies figées (une séance terminée pendant l'aller-retour ne doit pas entrer dans la base sans être partie)
  const local = JSON.parse(JSON.stringify(syncable(S)));
  let merged = local, online = base ? base.data : null;
  if (head && head.updated_at !== base?.at) {
    // le compte a changé depuis la dernière fois (autre appareil) : on le relit et on réunit
    const b = await cloudBackup();
    online = syncable(b?.data || {});
    // la réponse du dernier envoi s'était perdue (réseau coupé) alors que le compte l'avait reçu : ce qu'il contient vient d'ici, c'est le dernier état
    // commun. Sinon, un repas ajouté puis supprimé, ou corrigé deux fois, revenait du compte (sauf téléphone vidé, ou sans base parce qu'il a repris une vieille copie : il réunit tout)
    const sent = cloudState().sent;
    if (base && sent?.uid === uid && b && sent.h === contentSig(online) && !(phoneIsEmpty() && !thin(online) && !cloudState().undone)) base = { uid, at: b.updated_at, data: online };
    if (isOutdated()) return false;   // v0.10.233 : une autre fenêtre a enregistré pendant la lecture : la base écrite ici aurait menti sur ce que contient le téléphone
    const seen = b?.updated_at || head.updated_at;
    // sans accord pour le cycle, ni ici ni sur le compte : il reste hors de la fusion (et sur ce téléphone)
    // v0.10.233 : sans base, un refus explicite d'ici ne redevient jamais un accord tout seul
    const refused = !base && local.settings?.healthCloud === false, consent = !refused && (local.settings?.healthCloud === true || online.settings?.healthCloud === true);
    // v0.10.169 : le réglage lui-même est réuni d'abord (décoché sur un appareil, il ne fait plus effacer les pesées de l'autre)
    // jamais de départ en ligne par défaut : seul un « décoché » explicite ailleurs depuis la base commune l'emporte
    const bodyLocal = local.settings?.bodyLocal === true && !(base && merge3(base.data?.settings?.bodyLocal, true, online.settings?.bodyLocal, 'local') === false);
    const noCy = (d) => { if (!d || (consent && !bodyLocal)) return d; const c = { ...d }; if (!consent) delete c.cycle; if (bodyLocal) { for (const k of BODY_KEYS) delete c[k]; c.settings = noPlan(c.settings); } return c; };
    // v0.9.70 : les trois versions dans la même unité avant de les réunir (sinon des kg et des lb se mélangent)
    const uOf = (d) => (d?.settings?.unit === 'lb' ? 'lb' : 'kg');
    const unit = merge3(base ? uOf(base.data) : undefined, uOf(local), uOf(online), base ? 'local' : 'remote');
    const inUnit = (d) => { if (!d || uOf(d) === unit) return d; const c = JSON.parse(JSON.stringify(d)); convertData(c, unit); return c; };
    // v0.10.119 : les éléments sans id reçoivent le même id (tiré de leur contenu) dans les trois versions
    // « garder ici » coché puis décoché ailleurs pendant que cet appareil était fermé : le compte a été vidé de ces listes entre-temps, ce qui y manque
    // n'a pas été supprimé (les repas notés ici, que l'autre n'avait pas encore reçus, partaient des deux appareils)
    const l3 = withIds(noCy(inUnit(local))), r3 = withIds(noCy(inUnit(online))); let b3 = withIds(noCy(inUnit(base?.data)));
    const cut = (f) => !!b3 && (online.settings?.[f] || 0) > (base.data?.settings?.[f] || 0);   // plus grand, pas différent : « Repartir de zéro » remet à 0, et là tout doit partir
    if (cut('bodyN')) b3 = { ...b3, ...Object.fromEntries(BODY_KEYS.filter((k) => b3[k]).map((k) => [k, stillThere(b3[k], r3[k])])) };
    if (cut('healthN') && b3.cycle) b3 = { ...b3, cycle: { ...b3.cycle, ...Object.fromEntries(['periods', 'log'].filter((k) => b3.cycle[k]).map((k) => [k, stillThere(b3.cycle[k], r3.cycle?.[k])])) } };   // accord pour le cycle retiré puis redonné : pareil
    // une copie : la fusion rend parfois l'objet du compte lui-même, et les retouches qui suivent faisaient croire qu'elles y étaient déjà
    merged = { ...keepPlus(b3, l3, r3, oneProgram(b3, l3, r3, merge3(b3, l3, r3, base ? 'local' : 'remote'))) };
    // seulement si les mots changent : l'ordre seul (décoché puis recoché) faisait se renvoyer la liste sans fin entre deux téléphones
    const avoid = words3(b3?.settings?.avoid, l3.settings?.avoid, r3.settings?.avoid), set = (l) => [...(l || [])].sort();
    if (avoid && merged.settings && !same(set(avoid), set(merged.settings.avoid))) merged.settings = { ...merged.settings, avoid };
    // « garder ici » vient d'être décoché : un téléphone sans courbe de poids (il n'en a jamais reçu) n'efface pas celle de l'autre ; la plus récente l'emporte
    const planOf = (d) => (d?.settings?.plan?.length ? d.settings.plan : null), was = base?.data?.settings?.bodyLocal === true;
    if (!bodyLocal && merged.settings && (was || online.settings?.bodyLocal === true || cut('bodyN'))) {
      const a = planOf(l3), b = planOf(r3), w = a && b ? (was ? (String(b[0].date) >= String(a[0].date) ? b : a) : null) : a || b;
      if (w) merged.settings = { ...merged.settings, plan: w };
    }
    // coché ici : il le reste (sans base, le « décoché » du compte gagnait, et des listes vides partaient effacer les pesées de tout le monde)
    if (bodyLocal && merged.settings) merged.settings = { ...merged.settings, bodyLocal: true };
    // le compte a été vidé de ces listes par le réglage : leur absence n'est pas une suppression
    if (!bodyLocal && online.settings?.bodyLocal === true) for (const k of BODY_KEYS) if (online[k] === undefined && local[k] !== undefined) merged[k] = local[k];
    if (refused && merged.settings) merged.settings = { ...merged.settings, healthCloud: false };
    if (!consent && local.cycle !== undefined) merged.cycle = local.cycle;
    if (bodyLocal) { for (const k of BODY_KEYS) if (local[k] !== undefined) merged[k] = local[k]; if (local.settings?.plan !== undefined) merged.settings = { ...merged.settings, plan: local.settings.plan }; }
    if (!same(merged, local)) {
      if (DATA_V !== v0) { backupSoon(1500); return false; }   // modifié pendant l'échange : on recommence dans un instant
      applyMerged(merged);
      merged = syncable(S);
    }
    // ce téléphone contient maintenant tout ce que le compte avait : le dernier état commun, c'est cette version du compte
    writeBase(uid, seen, online);
    head.updated_at = seen;
  }
  const out = JSON.parse(JSON.stringify(sendable(merged)));
  const o = cloudState();
  let at = head?.updated_at;
  const size = jsonBytes(out);
  { const s0 = cloudState(); s0.backupSize = size; cloudPut(s0); }
  if (size > BACKUP_SAFE) throw new CloudError(413, 'too_big');   // v0.10.0 : inutile d'envoyer, le serveur refuserait
  if (!head || !same(out, online)) {
    const ok = typeof out.settings?.healthCloud === 'boolean' ? out.settings.healthCloud : null;
    // ancien bloc chiffré en ligne : remplacé par le cycle en clair (accord), effacé (refus), laissé tel quel tant que
    // la question n'a pas été posée, ni si ce téléphone n'a pas pu l'ouvrir (on perdrait l'ancien suivi)
    const vault = ok === null || (ok && o.vaultLocked) ? null : '';
    { const s1 = cloudState(); s1.sent = { uid, h: contentSig(out) }; cloudPut(s1); }   // retenu jusqu'à la réponse
    const r = await putBackup({ p_data: out, p_vault: vault, p_app: APP_VERSION }, head ? head.updated_at : null);
    at = typeof r === 'string' ? r : new Date().toISOString();
  }
  if (isOutdated()) return false;
  writeBase(uid, at, out);
  const n = cloudState(); n.backupAt = at || new Date().toISOString(); n.syncAt = new Date().toISOString(); n.backupErr = ''; delete n.undone; delete n.sent; cloudPut(n);
  return true;
}

/* ---------- Ce qui revient ---------- */
export const cloudBackup = async () => (await cloudGet('backups', 'select=data,vault,app,updated_at'))[0] || null;
/** Ce téléphone n'a encore rien d'important (nouveau téléphone, ou présentation à peine faite). */
export const phoneIsEmpty = () => !S.sessions.length && !S.weights.length && !Object.keys(S.meals || {}).length;
/** v0.10.106 · données privées qui ne comptent pas dans phoneIsEmpty : cycle, grossesse, mensurations. */
export const phoneHasPrivate = () => !!(S.cycle?.on || S.cycle?.periods?.length || S.measures?.length);
/** v0.10.233 · le reste de ce qu'on peut avoir noté sans séance, ni pesée, ni repas : sport, recettes, objectifs, défis solo, fiches… */
export const phoneHasMore = () => phoneHasPrivate() || Object.values(S.activities || {}).some((l: any) => l?.length > 0)
  || ['mob', 'water', 'food', 'recipes', 'favs', 'shop', 'goals', 'skills', 'customEx', 'exMemo', 'scans', 'mealSets', 'menu', 'off'].some((k) => { const v = (S as any)[k]; return v && typeof v === 'object' && (Array.isArray(v) ? v.length : Object.keys(v).length) > 0; });
export const backupCount = (d) => (Array.isArray(d?.sessions) ? d.sessions.length : 0);

/** Remplace les données du téléphone par la sauvegarde en ligne. Une copie de l'état d'avant reste à part. */
export async function restoreBackup(b, code = cloudState().rc) {
  const o = cloudState();
  keepBefore('sync');   // copie de sécurité (v0.10.105 : marquée « synchro », elle ne se propose pas comme annulation d'import)
  let cycle = b.data?.cycle || null, locked = false;
  if (!cycle && b.vault) {
    if (code) { try { cycle = (await vaultOpen(b.vault, code)).cycle || null; } catch (e) { locked = true; } } else locked = true;
  }
  const keepAct = activeFor(b.data);
  const health = b.data?.cycle ? true : S.settings.healthCloud;   // la sauvegarde contient le cycle : l'accord avait été donné
  // v0.10.106 : sauvegarde sans cycle lisible → le cycle suivi sur ce téléphone reste (il ne part jamais sans accord) ;
  // seulement si ce téléphone n'appartient pas à un autre compte
  const mine = !S.owner || S.owner === cloudUser()?.id;
  const plus: any = S.settings.plus, pop = S.settings.plusPop;
  setS(hydrate({ ...b.data, cycle: cycle || (mine && S.cycle?.on ? S.cycle : { on: false }), active: keepAct || null, care: S.care }));
  if (typeof health === 'boolean' && typeof S.settings.healthCloud !== 'boolean') S.settings.healthCloud = health;
  if (mine && plus) { const a: any = S.settings.plus; S.settings.plus = a ? plusOf(undefined, a, a.trial ? { ...plus, trial: a.trial } : plus) : plus; }   // ce téléphone était vide : le premier jour offert est celui du compte, pas celui de qui s'en servait avant   // v0.10.311 : Stedy+ activé juste avant de se connecter (fin de la présentation) reste actif ; v0.10.315 : l'essai, lui, garde le premier jour du compte
  if (mine && pop) S.settings.plusPop = popOf(S.settings.plusPop, pop);
  trialStart();
  o.restoring = false; o.vaultLocked = locked; if (locked) delete o.rc; else if (code) { o.rc = code; o.rcAck = true; }
  o.backupAt = b.updated_at; cloudPut(o);
  lossBefore(); save();
  const id = cloudUser()?.id;
  if (id) writeBase(id, b.updated_at, syncable(b.data || {}));   // le téléphone et le compte sont maintenant pareils
  return { locked };
}
/** Code de récupération tapé sur un nouveau téléphone : ouvre le bloc chiffré et rend le suivi du cycle. */
export async function unlockVault(code) {
  const b = await cloudBackup();
  if (!b?.vault) throw new CloudError(0, 'no_vault');
  const secret = await vaultOpen(b.vault, code);
  S.cycle = secret.cycle || { on: false };
  const o = cloudState(); o.rc = String(code).toUpperCase().replace(/[\s-]/g, ''); o.rcAck = true; o.vaultLocked = false; cloudPut(o);
  save();
  return true;
}
/** Ancien code perdu : on renonce au bloc chiffré en ligne (le cycle de ce téléphone le remplace, selon l'accord). */
export function forgetVault() {
  const o = cloudState(); o.vaultLocked = false; delete o.rc; cloudPut(o);
  return backupNow();
}

/* ---------- Photos de progression : espace de fichiers privé du compte ----------
   Fichier « <compte>/<date>_<id>.jpg ». Sur le téléphone, une photo garde son id : on compare les deux listes.
   cloudState().photoDel : photos supprimées sur le téléphone, pas encore retirées en ligne (pas de réseau). */
export const PHOTO_BUCKET = 'photos';
export const photoPath = (p) => `${cloudUser().id}/${p.date}_${p.id}.jpg`;
export const photoFromName = (n) => { const m = /^(\d{4}-\d{2}-\d{2})_(.+)\.jpg$/.exec(n); return m ? { date: m[1], id: m[2] } : null; };
export async function photoList() {
  const r = await cloudFetch(`/storage/v1/object/list/${PHOTO_BUCKET}`, { method: 'POST', body: { prefix: cloudUser().id + '/', limit: 1000, offset: 0 } });
  return (r || []).map((f) => photoFromName(f.name)).filter(Boolean);
}
export function dataUrlBlob(u) {
  const [head, b64] = String(u).split(',');
  return new Blob([Uint8Array.from(atob(b64 || ''), (c) => c.charCodeAt(0))], { type: (/:(.*?);/.exec(head) || [])[1] || 'image/jpeg' });
}
export async function blobDataUrl(b) {
  const u8 = new Uint8Array(await b.arrayBuffer());
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return `data:${b.type || 'image/jpeg'};base64,${btoa(s)}`;
}
export function photoUp(p) {
  return cloudFetch(`/storage/v1/object/${PHOTO_BUCKET}/${photoPath(p)}`, { method: 'POST', raw: dataUrlBlob(p.data), headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'true' } });
}
export async function photoDown(p) {
  const blob = await cloudFetch(`/storage/v1/object/authenticated/${PHOTO_BUCKET}/${photoPath(p)}`, { blob: true });
  return { id: p.id, date: p.date, data: await blobDataUrl(blob) };
}
export function photoRemove(paths) {
  return paths.length ? cloudFetch(`/storage/v1/object/${PHOTO_BUCKET}`, { method: 'DELETE', body: { prefixes: paths } }) : Promise.resolve();
}
/** Photo supprimée sur le téléphone : on la retire aussi en ligne (plus tard si pas de réseau). */
export function photoForget(p) {
  if (!cloudUser() || !p) return;
  const path = photoPath(p);
  photoRemove([path]).catch(() => { const o = cloudState(); o.photoDel = [...new Set<any>([...(o.photoDel || []), path])]; cloudPut(o); });
}
export let photoBusy = null;
/** Photos présentes à la fois ici et en ligne à la dernière synchronisation (par compte) : sert à reconnaître
    une photo supprimée sur un autre appareil (on la retire ici, au lieu de la renvoyer). */
export function photoKnown(uid) { const k = cloudState().photoKnown; return new Set<any>(k && k.uid === uid ? k.ids : []); }
/** Envoie les photos nouvelles, rapatrie celles d'un autre appareil, applique les suppressions des deux côtés.
    Renvoie le nombre de photos changées ici. */
export function photoSync() {
  if (!cloudUser()) return Promise.resolve(0);
  if (S.owner && S.owner !== cloudUser().id) return Promise.resolve(0);   // v0.10.169 : photos d'un autre compte jamais envoyées dans celui-ci
  if (photoBusy) return photoBusy;
  photoBusy = (async () => {
    const uid = cloudUser().id;
    const o = cloudState();
    if (o.photoDel?.length) { await photoRemove(o.photoDel); const n = cloudState(); n.photoDel = []; cloudPut(n); }
    const remote = await photoList();
    // plus aucune photo ici alors qu'il y en avait (téléphone vidé, app réinstallée) : téléphone neuf, on reprend tout
    // v0.10.233 : la liste s'oublie tout de suite : téléchargement coupé en route, la suite passait pour supprimée et partait du compte
    if (!PHOTOS.length) { const n = cloudState(); if (n.photoKnown) { delete n.photoKnown; cloudPut(n); } }
    const known = PHOTOS.length ? photoKnown(uid) : new Set<any>();
    const here = new Set<any>(PHOTOS.map((p) => p.id)), there = new Set<any>(remote.map((p) => p.id));
    let changed = 0;
    for (const p of PHOTOS) {
      if (there.has(p.id)) continue;
      if (known.has(p.id)) { await PDB.del(p.id); changed++; }   // supprimée sur un autre appareil
      else await photoUp(p);                                      // nouvelle ici
    }
    const gone = [];
    for (const p of remote) {
      if (here.has(p.id)) continue;
      if (known.has(p.id)) gone.push(photoPath(p));               // supprimée ici (hors ligne à ce moment-là)
      else { await PDB.put(await photoDown(p)); changed++; }      // prise sur un autre appareil
    }
    await photoRemove(gone);
    if (changed) await loadPhotos();
    const n = cloudState(); n.photoKnown = { uid, ids: PHOTOS.map((p) => p.id) }; cloudPut(n);
    return changed;
  })().catch(() => 0).finally(() => { photoBusy = null; });
  return photoBusy;
}
/** « Effacer » avec un compte : le compte est vidé lui aussi (sauvegarde remise à neuf, photos retirées). */
export async function cloudWipeData() {
  const uid = cloudUser().id;
  await photoWipe();
  const d0 = defaults(); if (S.settings.plus) d0.settings = { ...d0.settings, plus: S.settings.plus, ...(S.settings.plusSeen ? { plusSeen: S.settings.plusSeen } : {}), ...(S.settings.plusPop ? { plusPop: S.settings.plusPop } : {}), ...(S.settings.spendGift ? { spendGift: S.settings.spendGift } : {}) } as any;   // v0.10.315 : ni l'abonnement ni l'essai ne sont des données à effacer
  const fresh = sendable(syncable(d0));
  const r = await cloudRpc('put_backup', { p_data: fresh, p_vault: '', p_app: APP_VERSION });
  const at = typeof r === 'string' ? r : new Date().toISOString();
  writeBase(uid, at, fresh);
  const o = cloudState(); o.photoKnown = { uid, ids: [] }; o.photoDel = []; o.backupAt = at; cloudPut(o);
}
/** Avant de supprimer le compte : ses photos en ligne d'abord (la base ne peut pas vider l'espace de fichiers). */
export async function photoWipe() {
  for (let i = 0; i < 50; i++) {   // v0.9.74 : au-delà de 1 000 photos, on continue jusqu'à tout retirer
    const remote = await photoList();
    if (remote.length) await photoRemove(remote.map(photoPath));
    if (remote.length < 1000) return;
  }
}

/** v0.10.321 : le premier résultat offert déjà ouvert ici ne se redonne pas avec un vieux fichier : le jour le plus ancien des deux */
const giftOf = (o) => { const g = [S.settings.spendGift, o?.spendGift].filter((x) => typeof x === 'string').sort()[0]; return g ? { spendGift: g, ...(S.settings.spendFrom ? { spendFrom: S.settings.spendFrom } : {}) } : {}; };
/** v0.10.274 · remplace les données de ce téléphone par celles d'un fichier. Rend true (annulable), false (pas de place pour
    la copie d'avant) ou null (pas de place pour le fichier : rien n'a changé). Un fichier illisible lève une erreur avant tout. */
export function importState(d): boolean | null {
  // v0.9.69 : le compte et la séance en cours restent ceux de ce téléphone ; les zones ménagées aussi, sauf s'il n'en a aucune
  // (les séances allégées qui restent après une maladie d'ici, elles, ne se perdent pas)
  // v0.10.169 : les accords de ce téléphone (cycle en ligne, poids et repas gardés ici) ne viennent jamais d'un fichier
  const C = S.care, F = d.care && typeof d.care === 'object' && !Array.isArray(d.care) ? { ...d.care, ...(d.care.sick?.s >= addDays(dk(), -21) ? {} : { sick: null }) } : null;   // une maladie notée il y a des mois dans un vieux fichier ne revient pas
  const next = hydrate({ ...d, owner: S.owner, active: activeFor(d), care: !F ? C : { ...(C?.zones?.length || C?.sick ? C : { ...C, ...F, ...(C?.after > 0 && (afterLeft() || !(F.after > 0)) ? { after: C.after, at: C.at } : { after: F.after, at: F.at }) }), ...(F.hid || C?.hid ? { hid: { ...F.hid, ...C?.hid } } : {}), neckOk: C?.neckOk },   // v0.10.314 : les exercices à taire (hid) des deux côtés ; v0.10.318 : la réponse à la question du cou, elle, ne vient jamais d'un fichier (c'est peut-être celle de quelqu'un d'autre)
    settings: { ...(d.settings && typeof d.settings === 'object' ? d.settings : {}), healthN: S.settings.healthN, bodyN: S.settings.bodyN, plus: S.settings.plus, plusFree: S.settings.plusFree, plusSeen: S.settings.plusSeen, plusPop: S.settings.plusPop, ...giftOf(d.settings), healthCloud: S.settings.healthCloud, bodyLocal: S.settings.bodyLocal } });
  const was = copyRead(), put = () => { try { localStorage.setItem(KEY, JSON.stringify(next)); return true; } catch (e) { return false; } };
  let kept = keepBefore(importWhy(), brought(next));   // v0.10.82 : l'import s'annule (Réglages › Données) ; avec un compte aussi
  if (!put()) { dropBefore(); kept = false; if (!put()) { copyBack(was); return null; } }   // la copie d'avant prenait la place (avant : « Fichier invalide »)
  if (!cloudUser()) forgetSync();   // v0.10.233 : à la reconnexion, le fichier et le compte sont réunis (avant : les séances absentes du fichier partaient du compte)
  setS(next); lossBefore(); save();
  return kept;
}
/* Annuler un import. Avec un compte, ce téléphone a pu recevoir entre-temps ce qu'un autre appareil avait noté (même avant l'import) : remettre
   la copie telle quelle l'effaçait du compte. La copie retient donc ce que le fichier avait apporté (imp) : tout ce qui n'était ni dans la copie ni
   dans le fichier a été noté depuis, ici ou ailleurs, et reste. */
/** Ce qui se note au fil des jours : listes (et la clé d'un élément), ou journaux rangés par jour (clé vide). */
const NOTED: [string, string][] = [['sessions', 'id'], ['weights', 'date'], ['measures', 'date'], ['goals', 'id'], ['skills', 'id'], ['recipes', 'id'], ['mealSets', 'id'], ['off', 'id'], ['social.challenges', 'id'], ['cycle.periods', 's'],
  ['cycle.log', ''], ['meals', ''], ['activities', ''], ['mob', ''], ['water', ''], ['food', '']];
const inPath = (d, p: string) => p.split('.').reduce((o, k) => o?.[k], d);
export function notedKeys(d): string[] {
  d = withIds(d);
  const c = d.care || {}, out = NOTED.flatMap(([p, id]) => {
    const v = inPath(d, p) || {};
    return id ? (Array.isArray(v) ? v.map((x) => `${p} ${x?.[id]}`) : []) : Object.entries<any>(v).flatMap(([k, x]) => (Array.isArray(x) ? x.map((y) => `${p} ${k} ${y?.id}`) : [`${p} ${k}`]));
  });
  return [...out, ...(Array.isArray(c.zones) ? c.zones.map((z) => `zone ${z.z} ${z.s}`) : []), ...(c.sick ? [`sick ${c.sick.s}`] : []), ...(c.after > 0 ? ['after'] : [])];
}
/** Ce que next apporte par rapport à l'état actuel. */
const brought = (next) => { const had = new Set(notedKeys(S)); return notedKeys(next).filter((k) => !had.has(k)); };
const copyKeys = () => ['', '.at', '.why'].map((k) => KEY + '.avant' + k), copyRead = () => copyKeys().map((k) => localStorage.getItem(k));
const copyBack = (was) => { try { copyKeys().forEach((k, i) => { if (was[i] != null) localStorage.setItem(k, was[i]); }); } catch (e) { dropBefore(); } };
/** Ajoute à prev ce que now contient en plus et qui n'est pas dans `no`. */
function addNoted(prev, now, no: Set<string>) {
  for (const [p, id] of NOTED) {
    const from = inPath(now, p); if (!from || typeof from !== 'object') continue;
    const path = p.split('.'), last = path.pop(), into = () => path.reduce((o, k) => (o[k] ||= {}), prev);
    if (id) {
      const add = from.filter((x) => !no.has(`${p} ${x?.[id]}`)); if (!add.length) continue;
      const o = into(), by = p === 'sessions' ? 'date' : id; o[last] = [...(Array.isArray(o[last]) ? o[last] : []), ...add];
      if (by !== 'id') o[last].sort((a, b) => String(a[by]).localeCompare(String(b[by])));
    } else for (const [k, x] of Object.entries<any>(from)) {
      if (!Array.isArray(x)) { if (!no.has(`${p} ${k}`)) { const o = into(); o[last] = { ...o[last], [k]: x }; } continue; }
      const add = x.filter((y) => !no.has(`${p} ${k} ${y?.id}`)); if (add.length) { const o = into(); o[last] = { ...o[last], [k]: [...(o[last]?.[k] || []), ...add] }; }
    }
  }
  return prev;
}
/** Remet les données d'avant l'import ; l'état actuel prend la place de la copie. false : pas de place pour les deux, rien n'a changé. Copie illisible : erreur avant tout. */
export function undoImport(): boolean {
  const at = beforeAt(), { imp, ...prev } = JSON.parse(localStorage.getItem(KEY + '.avant'));
  if (!at || !Array.isArray(prev.sessions) || !Array.isArray(prev.templates)) throw new Error('format');
  const u = (d) => (d.settings?.unit === 'lb' ? 'lb' : 'kg'), now: any = { ...withIds(S) };
  // v0.10.105 : copie d'une version d'avant (sans imp) : seulement les séances terminées après la copie
  if (!Array.isArray(imp)) for (const k of Object.keys(now)) if (k === 'sessions') now.sessions = now.sessions.filter((s) => +s.end > at); else if (k !== 'settings') delete now[k];
  if (u(prev) !== u(S)) { const o = { settings: { unit: u(S) }, sessions: JSON.parse(JSON.stringify(now.sessions)), off: JSON.parse(JSON.stringify(now.off || [])) }; convertData(o, u(prev)); now.sessions = o.sessions; if (now.off) now.off = o.off; }   // fichier en livres : les séances faites depuis, et les notes sans l'app, reviennent en kilos
  const no = new Set<string>(Array.isArray(imp) ? imp : []), c = S.care;
  const care = c && { ...c, zones: (c.zones || []).filter((z) => !no.has(`zone ${z.z} ${z.s}`)), sick: c.sick && no.has(`sick ${c.sick.s}`) ? null : c.sick, after: no.has('after') ? 0 : c.after };   // la zone d'un fichier repart avec lui
  // les accords de ce téléphone (cycle en ligne, poids et repas gardés ici) restent ceux d'aujourd'hui, jamais ceux de la copie
  const next = hydrate({ ...addNoted({ ...prev }, now, new Set([...notedKeys(prev), ...no])), settings: { ...prev.settings, healthN: S.settings.healthN, bodyN: S.settings.bodyN, plus: S.settings.plus, plusFree: S.settings.plusFree, plusSeen: S.settings.plusSeen, plusPop: S.settings.plusPop, ...giftOf(prev.settings), healthCloud: S.settings.healthCloud, bodyLocal: S.settings.bodyLocal }, owner: S.owner, active: activeFor(prev), care });
  // l'état remis d'abord, puis la copie : jamais plus de place qu'il n'en faut à la fin
  const was = copyRead(), imp2 = brought(next); dropBefore();
  let ok = true; try { localStorage.setItem(KEY, JSON.stringify(next)); ok = keepBefore(importWhy(), imp2); } catch (e) { ok = false; }
  if (!ok) { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* save() libérera de la place */ } copyBack(was); return false; }
  setS(next); save();
  if (cloudUser() && phoneIsEmpty()) { const o = cloudState(); o.undone = true; cloudPut(o); }   // voir syncOnce
  return true;
}
/** Juste après la connexion : rien en ligne → on sauvegarde ; téléphone vide → on reprend ; sinon on demande. */
export async function syncAfterSignIn() {
  const id = cloudUser()?.id;
  // v0.9.89 : le contrôle « autre compte » passe avant tout appel réseau (une lecture en échec ne doit jamais laisser
  // les données d'un autre compte partir dans celui-ci)
  // v0.10.106 : aussi quand l'autre compte n'a noté que son cycle ou ses mensurations (sinon elles partaient dans ce compte-ci)
  const other = !!(S.owner && id && S.owner !== id && (!phoneIsEmpty() || phoneHasMore() || PHOTOS.length > 0));
  const b = await cloudBackup();
  if (other) return { other: true, backup: b };   // données d'un autre compte : on ne mélange pas
  if (id && S.owner !== id) { forgetSync(); if (S.owner) { delete S.settings.plus; delete S.settings.plusFree; delete S.settings.plusSeen; delete S.settings.plusPop; delete S.settings.plusGift; delete S.settings.spendGift; delete S.settings.spendFrom; trialStart(); } S.owner = id; save(); }   // v0.10.315 : le Stedy+ et l'essai d'un autre compte ne passent pas à celui-ci
  if (!b) { await backupNow(); return 'saved'; }
  if (phoneIsEmpty() && !phoneHasMore()) { const r = await restoreBackup(b); return r.locked ? 'restored-locked' : 'restored'; }
  // ce téléphone et le compte ont chacun des données : on les réunit (une copie de ce téléphone reste à part)
  // copie de sécurité (v0.10.105 : marquée « synchro », elle ne se propose pas comme annulation d'import) ; v0.10.274 : même compte et dernier état
  // commun connu : une synchro ordinaire, l'import d'avant la déconnexion reste annulable (14 jours promis)
  if (!(beforeAt() && readBase(id))) keepBefore('sync');
  await backupNow();
  return 'merged';
}
