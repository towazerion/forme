import { CloudError, cloudFetch, cloudGet, cloudPut, cloudRpc, cloudState, cloudUser } from './cloud.ts';
import { APP_VERSION, KEY, S, hydrate, save, setS } from './core.ts';
import { PDB, PHOTOS, loadPhotos } from './progress.ts';

/* Forme · sync.ts : sauvegarde en ligne du téléphone, avec un compte. Tout revient sur un nouveau téléphone, sans code.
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
/** Y a-t-il quelque chose de sensible à protéger ? (cycle suivi, ou déjà noté une fois) */
export function hasSecret(d = S) {
  const c: any = d.cycle || {};
  return !!(c.on || c.mode || (c.periods || []).length || Object.keys(c.log || {}).length || c.preg?.due || c.post?.birth);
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
export const healthToAsk = () => !!cloudUser() && hasSecret() && healthOk() === null;

export let backupTimer = 0, backupBusy = null;
/** Après chaque modification : une sauvegarde 20 s plus tard (les modifications rapprochées n'en font qu'une). */
export function backupSoon(ms = 20000) {
  if (!cloudUser() || cloudState().restoring) return;
  clearTimeout(backupTimer);
  backupTimer = setTimeout(() => backupNow(), ms);
}
/** Envoie la sauvegarde maintenant. Sans réseau : on réessaiera à la prochaine modification ou au retour du réseau. */
export function backupNow() {
  if (!cloudUser() || cloudState().restoring || !S.onboarded) return Promise.resolve(false);   // pas l'état vide d'une présentation en cours
  if (backupBusy) return backupBusy;
  clearTimeout(backupTimer);
  backupBusy = (async () => {
    const { plain }: { plain: any } = backupParts();
    const ok = healthOk();
    if (ok) plain.cycle = S.cycle;
    // ancien bloc chiffré en ligne : on le remplace par le cycle en clair (accord), on l'efface (refus), on n'y touche
    // pas tant que la question n'a pas été posée, ni si ce téléphone n'a pas pu l'ouvrir (on perdrait l'ancien suivi)
    const vault = ok === null || (ok && cloudState().vaultLocked) ? null : '';
    const at = await cloudRpc('put_backup', { p_data: plain, p_vault: vault, p_app: APP_VERSION });
    const o = cloudState(); o.backupAt = typeof at === 'string' ? at : new Date().toISOString(); o.backupErr = ''; cloudPut(o);
    return true;
  })().catch((e) => { const o = cloudState(); o.backupErr = e.code || 'error'; cloudPut(o); return false; })
    .finally(() => { backupBusy = null; });
  return backupBusy;
}

/* ---------- Ce qui revient ---------- */
export const cloudBackup = async () => (await cloudGet('backups', 'select=data,vault,app,updated_at'))[0] || null;
/** Ce téléphone n'a encore rien d'important (nouveau téléphone, ou présentation à peine faite). */
export const phoneIsEmpty = () => !S.sessions.length && !S.weights.length && !Object.keys(S.meals || {}).length;
export const backupCount = (d) => (Array.isArray(d?.sessions) ? d.sessions.length : 0);

/** Remplace les données du téléphone par la sauvegarde en ligne. Une copie de l'état d'avant reste à part. */
export async function restoreBackup(b, code = cloudState().rc) {
  const o = cloudState();
  try { localStorage.setItem(KEY + '.avant', JSON.stringify(S)); } catch (e) { /* stockage plein : tant pis pour la copie */ }
  let cycle = b.data?.cycle || null, locked = false;
  if (!cycle && b.vault) {
    if (code) { try { cycle = (await vaultOpen(b.vault, code)).cycle || null; } catch (e) { locked = true; } } else locked = true;
  }
  const keepAct = S.active;
  const health = b.data?.cycle ? true : S.settings.healthCloud;   // la sauvegarde contient le cycle : l'accord avait été donné
  setS(hydrate({ ...b.data, cycle: cycle || { on: false }, active: keepAct || null }));
  if (typeof health === 'boolean' && typeof S.settings.healthCloud !== 'boolean') S.settings.healthCloud = health;
  o.restoring = false; o.vaultLocked = locked; if (locked) delete o.rc; else if (code) { o.rc = code; o.rcAck = true; }
  o.backupAt = b.updated_at; cloudPut(o);
  save();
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
/** Envoie les photos qui manquent en ligne, rapatrie celles qui manquent ici. Renvoie le nombre de photos reçues. */
export function photoSync() {
  if (!cloudUser()) return Promise.resolve(0);
  if (photoBusy) return photoBusy;
  photoBusy = (async () => {
    const o = cloudState();
    if (o.photoDel?.length) { await photoRemove(o.photoDel); const n = cloudState(); n.photoDel = []; cloudPut(n); }
    const remote = await photoList(), here = new Set<any>(PHOTOS.map((p) => p.id)), there = new Set<any>(remote.map((p) => p.id));
    for (const p of PHOTOS) if (!there.has(p.id)) await photoUp(p);
    let got = 0;
    for (const p of remote) if (!here.has(p.id)) { await PDB.put(await photoDown(p)); got++; }
    if (got) await loadPhotos();
    return got;
  })().catch(() => 0).finally(() => { photoBusy = null; });
  return photoBusy;
}
/** Avant de supprimer le compte : ses photos en ligne d'abord (la base ne peut pas vider l'espace de fichiers). */
export async function photoWipe() {
  const remote = await photoList();
  await photoRemove(remote.map(photoPath));
}

/** Juste après la connexion : rien en ligne → on sauvegarde ; téléphone vide → on reprend ; sinon on demande. */
export async function syncAfterSignIn() {
  const b = await cloudBackup();
  const id = cloudUser()?.id;
  if (S.owner && id && S.owner !== id && !phoneIsEmpty()) return { other: true, backup: b };   // données d'un autre compte : on ne mélange pas
  if (!b) { backupNow(); return 'saved'; }
  if (phoneIsEmpty()) { const r = await restoreBackup(b); return r.locked ? 'restored-locked' : 'restored'; }
  return { ask: b };
}
