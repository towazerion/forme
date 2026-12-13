'use strict';
/* Forme · sync.js : sauvegarde en ligne du téléphone, avec un compte (formule « mixte »).
   · Entraînement, nutrition, réglages : envoyés tels quels. Protégés par le serveur (Supabase, en Europe),
     mais techniquement lisibles par le service, comme dans la plupart des apps.
   · Cycle, grossesse et post-partum (S.cycle) : chiffrés SUR LE TÉLÉPHONE avant l'envoi (AES-GCM 256 bits),
     avec un code de récupération que seule la personne connaît. Le serveur ne garde qu'un bloc illisible.
     Sans ce code, sur un nouveau téléphone, ces données-là ne peuvent pas revenir : tout le reste revient quand même.
   · Les photos restent sur le téléphone (IndexedDB) pour l'instant.
   Le code de récupération est rangé avec la session (localStorage « forme.cloud ») : jamais dans S, donc jamais
   dans les exports ni dans la sauvegarde elle-même.
   Les fichiers js/*.js se chargent dans l'ordre d'index.html et partagent leurs variables. */

const VAULT_KEYS = ['cycle'];     // chiffré sur le téléphone
const BACKUP_SKIP = ['active'];   // séance en cours : inutile en ligne

/* ---------- Code de récupération : 20 octets au hasard → 32 caractères (sans I, O, 0, 1), par groupes de 4 ---------- */
const RC_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function rcEncode(bytes) {
  let bits = 0, val = 0, out = '';
  for (const b of bytes) {
    val = (val << 8) | b; bits += 8;
    while (bits >= 5) { out += RC_ABC[(val >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits) out += RC_ABC[(val << (5 - bits)) & 31];
  return out;
}
/** Code tapé (espaces, tirets, minuscules acceptés) → 20 octets, ou null s'il est mal recopié. */
function rcDecode(str) {
  const s = String(str || '').toUpperCase().replace(/[\s-]/g, '');
  if (s.length !== 32 || [...s].some((ch) => !RC_ABC.includes(ch))) return null;
  const out = []; let bits = 0, val = 0;
  for (const ch of s) {
    val = (val << 5) | RC_ABC.indexOf(ch); bits += 5;
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
  }
  return new Uint8Array(out.slice(0, 20));
}
const rcNew = () => rcEncode(crypto.getRandomValues(new Uint8Array(20)));
const rcShow = (c) => (String(c || '').match(/.{1,4}/g) || []).join('-');

/* ---------- Chiffrement ---------- */
const bytesB64u = (u8) => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const b64uBytes = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function vaultKey(code) {
  const raw = rcDecode(code);
  if (!raw) throw new CloudError(0, 'bad_rc');
  // le code est déjà très aléatoire (160 bits) : une empreinte SHA-256 suffit pour en faire une clé
  return crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', raw), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
/** Objet → « v1.iv.chiffré » (texte sûr pour la base). */
async function vaultSeal(obj, code) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await vaultKey(code), new TextEncoder().encode(JSON.stringify(obj)));
  return `v1.${bytesB64u(iv)}.${bytesB64u(new Uint8Array(ct))}`;
}
/** « v1.iv.chiffré » → objet. Mauvais code (ou bloc abîmé) : erreur « bad_rc ». */
async function vaultOpen(str, code) {
  const [v, iv, ct] = String(str || '').split('.');
  if (v !== 'v1' || !iv || !ct) throw new CloudError(0, 'bad_rc');
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64uBytes(iv) }, await vaultKey(code), b64uBytes(ct));
    return JSON.parse(new TextDecoder().decode(pt));
  } catch (e) { throw new CloudError(0, 'bad_rc'); }
}

/* ---------- Ce qui part ---------- */
/** Y a-t-il quelque chose de sensible à protéger ? (cycle suivi, ou déjà noté une fois) */
function hasSecret(d = S) {
  const c = d.cycle || {};
  return !!(c.on || c.mode || (c.periods || []).length || Object.keys(c.log || {}).length || c.preg?.due || c.post?.birth);
}
function backupParts(d = S) {
  const plain = {}, secret = {};
  for (const [k, v] of Object.entries(d)) {
    if (BACKUP_SKIP.includes(k)) continue;
    (VAULT_KEYS.includes(k) ? secret : plain)[k] = v;
  }
  return { plain, secret };
}
/** Le code de ce téléphone ; créé la première fois qu'il y a quelque chose à chiffrer (et à noter ensuite). */
function rcEnsure() {
  const o = cloudState();
  if (o.rc || o.vaultLocked) return o.rc || null;
  o.rc = rcNew(); o.rcAck = false; cloudPut(o);
  return o.rc;
}

let backupTimer = 0, backupBusy = null;
/** Après chaque modification : une sauvegarde 20 s plus tard (les modifications rapprochées n'en font qu'une). */
function backupSoon(ms = 20000) {
  if (!cloudUser() || cloudState().restoring) return;
  clearTimeout(backupTimer);
  backupTimer = setTimeout(() => backupNow(), ms);
}
/** Envoie la sauvegarde maintenant. Sans réseau : on réessaiera à la prochaine modification ou au retour du réseau. */
function backupNow() {
  if (!cloudUser() || cloudState().restoring || !S.onboarded) return Promise.resolve(false);   // pas l'état vide d'une présentation en cours
  if (backupBusy) return backupBusy;
  clearTimeout(backupTimer);
  backupBusy = (async () => {
    const { plain, secret } = backupParts();
    // téléphone qui n'a pas encore le code de la sauvegarde en ligne : null garde le bloc chiffré déjà en ligne
    const vault = cloudState().vaultLocked ? null : hasSecret() ? await vaultSeal(secret, rcEnsure()) : '';
    const at = await cloudRpc('put_backup', { p_data: plain, p_vault: vault, p_app: APP_VERSION });
    const o = cloudState(); o.backupAt = typeof at === 'string' ? at : new Date().toISOString(); o.backupErr = ''; cloudPut(o);
    return true;
  })().catch((e) => { const o = cloudState(); o.backupErr = e.code || 'error'; cloudPut(o); return false; })
    .finally(() => { backupBusy = null; });
  return backupBusy;
}

/* ---------- Ce qui revient ---------- */
const cloudBackup = async () => (await cloudGet('backups', 'select=data,vault,app,updated_at'))[0] || null;
/** Ce téléphone n'a encore rien d'important (nouveau téléphone, ou présentation à peine faite). */
const phoneIsEmpty = () => !S.sessions.length && !S.weights.length && !Object.keys(S.meals || {}).length;
const backupCount = (d) => (Array.isArray(d?.sessions) ? d.sessions.length : 0);

/** Remplace les données du téléphone par la sauvegarde en ligne. Une copie de l'état d'avant reste à part. */
async function restoreBackup(b, code = cloudState().rc) {
  const o = cloudState();
  try { localStorage.setItem(KEY + '.avant', JSON.stringify(S)); } catch (e) { /* stockage plein : tant pis pour la copie */ }
  let cycle = null, locked = false;
  if (b.vault) {
    if (code) { try { cycle = (await vaultOpen(b.vault, code)).cycle || null; } catch (e) { locked = true; } } else locked = true;
  }
  const keepAct = S.active;
  S = hydrate({ ...b.data, cycle: cycle || { on: false }, active: keepAct || null });
  o.restoring = false; o.vaultLocked = locked; if (locked) delete o.rc; else if (code) { o.rc = code; o.rcAck = true; }
  o.backupAt = b.updated_at; cloudPut(o);
  save();
  return { locked };
}
/** Code de récupération tapé sur un nouveau téléphone : ouvre le bloc chiffré et rend le suivi du cycle. */
async function unlockVault(code) {
  const b = await cloudBackup();
  if (!b?.vault) throw new CloudError(0, 'no_vault');
  const secret = await vaultOpen(b.vault, code);
  S.cycle = secret.cycle || { on: false };
  const o = cloudState(); o.rc = String(code).toUpperCase().replace(/[\s-]/g, ''); o.rcAck = true; o.vaultLocked = false; cloudPut(o);
  save();
  return true;
}
/** Code perdu : on renonce au bloc chiffré en ligne ; un nouveau code protégera la suite. */
function forgetVault() {
  const o = cloudState(); o.vaultLocked = false; delete o.rc; cloudPut(o);
  rcEnsure();
  return backupNow();
}

/** Juste après la connexion : rien en ligne → on sauvegarde ; téléphone vide → on reprend ; sinon on demande. */
async function syncAfterSignIn() {
  const b = await cloudBackup();
  const id = cloudUser()?.id;
  if (S.owner && id && S.owner !== id && !phoneIsEmpty()) return { other: true, backup: b };   // données d'un autre compte : on ne mélange pas
  if (!b) { backupNow(); return 'saved'; }
  if (phoneIsEmpty()) { const r = await restoreBackup(b); return r.locked ? 'restored-locked' : 'restored'; }
  return { ask: b };
}
