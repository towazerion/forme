'use strict';
/* Forme · cloud.js : comptes et social en ligne (Supabase). EN PRÉPARATION : pas encore branché à l'écran.
   Tant que CLOUD.url et CLOUD.key sont vides, rien ne part du téléphone : l'app reste 100 % locale.
   Pas de bibliothèque : on parle directement aux API de Supabase (Auth et REST) avec fetch. Ça marche pareil
   dans le navigateur et, plus tard, dans l'app emballée par Capacitor.
   Connexion par code à 6 chiffres reçu par e-mail : pas de lien à rouvrir, donc rien de spécial pour revenir dans l'app.
   Les jetons de connexion et la file d'envoi sont rangés à part (localStorage « forme.cloud ») : jamais dans S,
   donc jamais dans les sauvegardes ni les exports.
   Côté serveur : supabase/schema.sql (lecture limitée par des règles, écriture seulement par des fonctions qui vérifient).
   Mise en route : supabase/README.md.
   Les fichiers js/*.js se chargent dans l'ordre d'index.html et partagent leurs variables. */

/** Adresse du projet et clé publique (« anon » ou « publishable ») : Supabase › Project Settings › API.
    Elles sont publiques par nature : la sécurité vient des règles du schéma, pas du secret de la clé. */
const CLOUD = { url: '', key: '' };
const CLOUD_STORE = 'forme.cloud';
const cloudOn = () => !!(CLOUD.url && CLOUD.key);

/** Ce qui part pour le résumé : des totaux, rien d'autre. Même liste dans put_summary (supabase/schema.sql). */
const SUMMARY_KEYS = ['lp', 'total', 'm28', 'ws', 'vol', 'rec', 'bd', 'top'];
function cloudSummary(p = profileSummary()) {
  const o = {};
  for (const k of SUMMARY_KEYS) if (p[k] !== undefined) o[k] = p[k];
  return o;
}

/* ---------- État local : session, file d'envoi, dernières données reçues ---------- */
function cloudState() {
  let o = null;
  try { o = JSON.parse(localStorage.getItem(CLOUD_STORE)); } catch (e) { /* illisible : on repart de zéro */ }
  if (!o || typeof o !== 'object') o = {};
  if (!Array.isArray(o.queue)) o.queue = [];
  return o;
}
function cloudPut(o) { try { localStorage.setItem(CLOUD_STORE, JSON.stringify(o)); } catch (e) { /* stockage plein */ } }
/** Compte connecté sur ce téléphone : { id, email } ou null. */
const cloudUser = () => (cloudOn() && cloudState().session?.user?.id ? cloudState().session.user : null);

/* ---------- Erreurs : un code court, traduit pour l'écran ---------- */
class CloudError extends Error {
  constructor(status, code, msg) { super(msg || code); this.status = status; this.code = code; }
}
const CLOUD_MSG = {
  cloud_off: 'Le mode en ligne n\'est pas encore ouvert.',
  offline: 'Pas de réseau. Réessaie dans un moment.',
  not_signed_in: 'Connecte-toi d\'abord.',
  bad_email: 'Adresse e-mail invalide.',
  bad_code: 'Code incorrect ou expiré.',
  bad_name: 'Ce nom n\'est pas accepté.',
  no_profile: 'Choisis d\'abord ton prénom.',
  unknown_code: 'Aucun profil ni guilde avec ce code.',
  own_code: 'C\'est ton propre code.',
  too_many: 'Limite atteinte. Réessaie plus tard.',
  full: 'C\'est complet.',
  not_allowed: 'Ce n\'est pas possible.',
  unknown_challenge: 'Ce défi n\'existe plus.',
  challenge_over: 'Ce défi est terminé.',
  rate_limit: 'Trop d\'essais. Patiente une minute.',
};
const cloudMsg = (e) => CLOUD_MSG[e?.code] || 'Le serveur ne répond pas comme prévu.';
function cloudCode(status, data) {
  const m = String((data && (data.message || data.msg || data.error_code || data.error)) || '');
  if (/^[a-z_]{3,30}$/.test(m) && CLOUD_MSG[m]) return m;                              // erreur levée par schema.sql
  if (status === 429 || /rate.?limit/i.test(m)) return 'rate_limit';
  if (/otp|token.*(expired|invalid)|expired|invalid.*(code|token)/i.test(m)) return 'bad_code';
  return 'error';
}

/* ---------- Requêtes ---------- */
async function cloudFetch(path, { method = 'GET', body, auth = true, headers = {} } = {}) {
  if (!cloudOn()) throw new CloudError(0, 'cloud_off');
  const bearer = auth ? await cloudToken() : CLOUD.key;
  let res;
  try {
    res = await fetch(CLOUD.url.replace(/\/+$/, '') + path, {
      method,
      headers: { apikey: CLOUD.key, Authorization: `Bearer ${bearer}`, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (e) { throw new CloudError(0, 'offline'); }
  const txt = await res.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = txt; }
  if (!res.ok) throw new CloudError(res.status, cloudCode(res.status, data), (data && data.message) || `HTTP ${res.status}`);
  return data;
}
/** Appelle une fonction d'écriture du schéma (put_summary, request_friend…). */
const cloudRpc = (fn, args = {}) => cloudFetch(`/rest/v1/rpc/${fn}`, { method: 'POST', body: args });
/** Lit une table (les règles du schéma ne renvoient que ce qu'on a le droit de voir). */
const cloudGet = (table, query = 'select=*') => cloudFetch(`/rest/v1/${table}?${query}`);

/* ---------- Connexion par code e-mail ---------- */
const cleanEmail = (s) => String(s || '').trim().toLowerCase();
const validEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail(s));

/** 1re étape : Supabase envoie un code à 6 chiffres (le compte est créé s'il n'existe pas). */
function cloudSendCode(email) {
  if (!validEmail(email)) return Promise.reject(new CloudError(0, 'bad_email'));
  return cloudFetch('/auth/v1/otp', { method: 'POST', body: { email: cleanEmail(email), create_user: true }, auth: false });
}
/** 2e étape : le code tapé ouvre la session, puis le profil est créé (ou son prénom mis à jour). */
async function cloudVerify(email, code, name = myName()) {
  const d = await cloudFetch('/auth/v1/verify', { method: 'POST', body: { type: 'email', email: cleanEmail(email), token: String(code || '').replace(/\D/g, '') }, auth: false });
  cloudSaveSession(d);
  const p = await cloudRpc('set_profile', { p_name: String(name || 'Moi').slice(0, 20) });
  const o = cloudState(); o.profile = p; cloudPut(o);
  cloudPushSummary();
  return p;
}
function cloudSaveSession(d, prev = null) {
  if (!d || !d.access_token || !d.refresh_token) throw new CloudError(0, 'bad_code');
  const o = cloudState();
  const user = d.user ? { id: d.user.id, email: d.user.email } : prev?.user || null;
  o.session = { access: d.access_token, refresh: d.refresh_token, exp: Date.now() + (d.expires_in || 3600) * 1000, user };
  cloudPut(o);
  return o.session;
}
/** Jeton valide pour la prochaine requête ; renouvelé une minute avant son expiration (une seule fois à la fois). */
let cloudRefreshing = null;
async function cloudToken() {
  const s = cloudState().session;
  if (!s) throw new CloudError(401, 'not_signed_in');
  if (Date.now() < s.exp - 60e3) return s.access;
  if (!cloudRefreshing) {
    cloudRefreshing = cloudFetch('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh }, auth: false })
      .then((d) => cloudSaveSession(d, s).access, (e) => {
        if (e.status === 400 || e.status === 401 || e.status === 403) { cloudForget(); throw new CloudError(401, 'not_signed_in'); }
        throw e;
      })
      .finally(() => { cloudRefreshing = null; });
  }
  return cloudRefreshing;
}
/** Oublie la session sur ce téléphone (la file d'envoi aussi : elle appartenait à ce compte). */
function cloudForget() {
  const o = cloudState();
  delete o.session; delete o.profile; delete o.cache; o.queue = [];
  cloudPut(o);
}
async function cloudSignOut() {
  try { await cloudFetch('/auth/v1/logout', { method: 'POST' }); } catch (e) { /* hors ligne : on oublie quand même */ }
  cloudForget();
}
/** Supprime le compte et tout ce qui est en ligne (RGPD). Les données du téléphone restent. */
async function cloudDeleteAccount() {
  await cloudRpc('delete_me');
  cloudForget();
}

/* ---------- File d'envoi : ce qui peut attendre le réseau (résumé, scores, fil) ----------
   Gardée dans forme.cloud, envoyée dès que possible, dans l'ordre. Une même clé remplace l'envoi précédent
   (inutile d'envoyer trois résumés de suite). Un refus définitif du serveur retire l'envoi ; une panne le garde. */
function cloudQueue(fn, args, key = '') {
  if (!cloudUser()) return false;
  const o = cloudState();
  if (key) o.queue = o.queue.filter((q) => q.key !== key);
  o.queue.push({ id: uid(), fn, args, key });
  o.queue = o.queue.slice(-200);
  cloudPut(o);
  cloudFlush();
  return true;
}
let cloudFlushing = null;
function cloudFlush() {
  if (!cloudUser()) return Promise.resolve(0);
  if (cloudFlushing) return cloudFlushing;
  cloudFlushing = (async () => {
    let sent = 0;
    for (let i = 0; i < 200; i++) {
      const q = cloudState().queue[0];
      if (!q) break;
      try { await cloudRpc(q.fn, q.args); sent++; } catch (e) {
        const retry = !e.status || e.status === 401 || e.status === 408 || e.status === 429 || e.status >= 500;
        if (retry) break;
      }
      const o = cloudState();
      if (o.queue[0]?.id === q.id) { o.queue.shift(); cloudPut(o); }
    }
    return sent;
  })().finally(() => { cloudFlushing = null; });
  return cloudFlushing;
}

/* ---------- Ce que l'app envoie ---------- */
const cloudPushSummary = () => cloudQueue('put_summary', { p_data: cloudSummary() }, 'summary');

/** Ligne de fil après une séance : son nom et des totaux. Ni les charges, ni le détail des exercices. */
function cloudSessionEvent(s) {
  if (!s) return null;
  const min = Math.max(1, Math.round((s.duration || 0) / 60));
  if (s.cardio) return { kind: 'cardio', data: { n: cleanStr(s.name, 40), min, km: s.cardio.km ? round1(s.cardio.km) : undefined } };
  return { kind: 'session', data: { n: cleanStr(s.name, 40), min, t: round1(sessionVolume(s) / 1000), rec: sessionRecords(s) } };
}
function cloudPostSession(s) {
  const ev = cloudSessionEvent(s);
  return ev ? cloudQueue('post_event', { p_kind: ev.kind, p_data: ev.data }) : false;
}
/** Défis : le défi lui-même (une fois), puis mon score (remplacé à chaque envoi). */
function cloudPushChallenge(c) {
  if (!cloudQueue('put_challenge', { p_id: c.id, p_t: c.t, p_g: c.g, p_s: c.s, p_e: c.e, p_n: c.n, p_x: c.x || '' }, `ch:${c.id}`)) return false;
  return cloudQueue('set_score', { p_id: c.id, p_value: challengeValue(c) }, `score:${c.id}`);
}

/* ---------- Ce que l'app lit ---------- */
/** Amis et demandes, avec leurs résumés : [{ id, name, code, status: 'friend' | 'sent' | 'received', sum, at }]. */
function cloudFriendList(me, links, people, sums) {
  const who = new Map((people || []).map((p) => [p.id, p])), sum = new Map((sums || []).map((s) => [s.user_id, s]));
  return (links || []).map((l) => {
    const other = l.a === me ? l.b : l.a, p = who.get(other) || {}, s = sum.get(other);
    const status = l.status === 'accepted' ? 'friend' : l.a === me ? 'sent' : 'received';
    return { id: other, name: p.name || 'Un ami', code: p.code || '', status, sum: s ? s.data : null, at: s ? s.updated_at : null };
  }).sort((x, y) => ['received', 'friend', 'sent'].indexOf(x.status) - ['received', 'friend', 'sent'].indexOf(y.status) || x.name.localeCompare(y.name, 'fr'));
}
async function cloudFriends() {
  const me = cloudUser()?.id;
  if (!me) throw new CloudError(401, 'not_signed_in');
  const [links, people, sums] = await Promise.all([
    cloudGet('friendships', 'select=a,b,status,created_at'),
    cloudGet('profiles', 'select=id,name,code'),
    cloudGet('summaries', 'select=user_id,data,updated_at'),
  ]);
  const list = cloudFriendList(me, links, people, sums);
  const o = cloudState(); o.cache = { ...(o.cache || {}), friends: list, at: Date.now() }; cloudPut(o);
  return list;
}
const cloudAddFriend = (code) => cloudRpc('request_friend', { p_code: String(code || '').trim().toUpperCase() });
const cloudAnswerFriend = (id, yes) => cloudRpc('respond_friend', { p_other: id, p_accept: !!yes });
const cloudRemoveFriend = (id) => cloudRpc('remove_friend', { p_other: id });
/** Fil des amis (et le mien), du plus récent au plus ancien. */
const cloudFeed = (limit = 50) => cloudGet('feed', `select=id,user_id,kind,data,created_at&order=created_at.desc&limit=${Math.min(200, Math.max(1, limit | 0))}`);
/** Classement d'un défi : [{ user_id, value, updated_at }], du meilleur au moins bon. */
const cloudBoard = (id) => cloudGet('challenge_members', `select=user_id,value,updated_at&challenge_id=eq.${encodeURIComponent(id)}&order=value.desc`);
const cloudJoinChallenge = (id) => cloudRpc('join_challenge', { p_id: id });
/* Guildes */
const cloudGuilds = () => cloudGet('guilds', 'select=id,name,code,owner,created_at&order=created_at');
const cloudGuildMembers = (id) => cloudGet('guild_members', `select=user_id,role,joined_at&guild_id=eq.${encodeURIComponent(id)}&order=joined_at`);
const cloudCreateGuild = (name) => cloudRpc('create_guild', { p_name: String(name || '').trim() });
const cloudJoinGuild = (code) => cloudRpc('join_guild', { p_code: String(code || '').trim().toUpperCase() });
const cloudLeaveGuild = (id) => cloudRpc('leave_guild', { p_id: id });
const cloudReport = (target, guild = null, reason = '') => cloudRpc('report', { p_target: target, p_guild: guild, p_reason: String(reason).slice(0, 200) });

/* ---------- Démarrage : envoie ce qui attendait, et de nouveau quand le réseau revient ---------- */
function cloudBoot() {
  if (!cloudOn()) return false;
  try { addEventListener('online', () => cloudFlush()); } catch (e) { /* hors navigateur */ }
  if (cloudUser()) cloudPushSummary();
  return true;
}
