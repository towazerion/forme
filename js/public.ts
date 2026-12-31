import { pl, tr } from './i18n.ts';
import { AV_COLORS, avatar, feedByDay, minPerKm } from './amis.ts';
import { CLOUD, CloudError, cloudBlock, noteBlock, cloudCache, cloudCheer, cloudGet, cloudMsg, cloudPut, cloudRpc, cloudState, cloudUser } from './cloud.ts';
import { $, distT, DU, esc, S, save, UI } from './core.ts';
import { agoTxt, busy, onlineSync } from './friends.ts';
import { friendLv, lvLabel } from './level.ts';
import { profileOf } from './plan.ts';
import { clubEm, dropFile } from './clublook.ts';
import { avatarHTML, heroHTML, monthYear, noteAvs, showcaseHTML } from './profile.ts';
import { emblem } from './rank.ts';
import { render, PAGES } from './render.ts';
import { feedNums } from './social.ts';
import { closeSheet, ic, showSheet, toast } from './ui.ts';
/* Stedy · public.ts : le fil public, préparé en v0.9.49, ouvert en v0.9.51 (CLOUD.publicFeed ; faux = tout disparaît).
   Décisions du 14 décembre 2026 (doc interne du social, « Fil public ») :
   - profil public réservé aux 18 ans et plus (âge du profil de l'app), coupé par défaut, avec un nom public (@pseudo) ;
   - on s'abonne sans accord ; l'amitié reste à double accord ;
   - les inconnus adultes réagissent et commentent une séance publique, sauf si son auteur l'a coupé ;
   - jamais de charges, de poids, de repas ni de cycle, même en public : une ligne publique est la même que pour les amis.
   Côté serveur (supabase/schema.sql, v0.9.49) : set_public, follow, unfollow, public_feed, public_people, public_extras.
   v0.9.50 : fiche d'un profil public (public_profile), mes abonnés (my_follows, drop_follower), signalements précis (report_item),
   modération pour l'équipe de Stedy (mod_queue, mod_action ; un compte devient modérateur dans l'éditeur SQL, table admins),
   photos des séances publiques chargées seulement si on touche « Voir la photo » (bande passante). */

export const HANDLE_RE = /^[a-z0-9_.]{3,20}$/;
export const isAdult = () => (+profileOf().age || 0) >= 18;
/** Le fil public est-il ouvert dans cette version, et pour moi ? */
export const pubOn = () => !!CLOUD.publicFeed && !!cloudUser();
export const pubForMe = () => pubOn() && isAdult();
export function myPub() {
  const p = cloudState().profile || {};
  return { adult: !!p.adult, pub: !!p.pub && !!p.handle, handle: p.handle || '', cm: p.strangers_cm !== false };
}
export const cleanHandle = (s) => String(s || '').trim().toLowerCase().replace(/^@/, '').replace(/\s+/g, '_').normalize('NFD').replace(/[̀-ͯ]/g, '');

/* ---------- Réglages (Profil › Compte) ---------- */
export function pubSettingsHTML() {
  if (!pubOn()) return '';
  if (!isAdult()) return `<div class="acc-line pub-line"><span><b>${tr('Profil public')}</b><small>${tr('À partir de 18 ans. Tes séances restent entre amis.')}</small></span></div>`;
  const m = myPub();
  return `<button class="acc-line pub-line" data-action="pub-open"><span><b>${tr('Profil public')}</b><small>${m.pub ? `@${esc(m.handle)} · ${tr('tes séances « Public » se voient dans Découvrir')}` : tr('Coupé : seuls tes amis et tes clubs te voient')}</small></span>${ic('chevR', 'chev')}</button>
    ${m.handle ? `<button class="acc-line pub-line" data-action="pub-follows"><span><b>${tr('Abonnés et abonnements')}</b><small>${tr('Qui te suit, qui tu suis')}</small></span>${ic('chevR', 'chev')}</button>` : ''}`;
}
export function openPub() {
  const m = myPub();
  $('#sheet-title').textContent = tr('Profil public');
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:2px 0 12px">${tr('Avec un profil public, tout adulte inscrit sur Stedy peut te suivre et voir les séances que tu mets en « Public » : leur nom, leur durée, tes séries et tes records. Jamais tes charges, ton poids, tes repas ni ton cycle.')}</p>
    <label class="switch-row"><span><b>${tr('Profil public')}</b><small>${tr('Coupé par défaut. Si tu le coupes de nouveau, tes séances publiques repassent en « Amis et clubs ».')}</small></span><input type="checkbox" class="switch" id="pub-on" ${m.pub ? 'checked' : ''}></label>
    <label class="field" style="margin-top:10px"><span>${tr('Nom public (lettres, chiffres, _ et .)')}</span><input id="pub-handle" maxlength="21" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="${tr('ex. lea_fit')}" value="${esc(m.handle)}"></label>
    <label class="switch-row" style="margin-top:8px"><span><b>${tr('Les inconnus peuvent commenter')}</b><small>${tr('Tes amis peuvent toujours commenter.')}</small></span><input type="checkbox" class="switch" id="pub-cm" ${m.cm ? 'checked' : ''}></label>
    <p class="small muted" style="margin:10px 0">${tr('Un commentaire avec un mot interdit est refusé. Tu peux supprimer ceux de tes séances, signaler, bloquer. En activant ton profil public, tu acceptes les {terms}.', { terms: `<a href="conditions.html" target="_blank" rel="noopener">${tr('conditions d\'utilisation')}</a>` })}</p>
    <button class="primary block" data-action="pub-save">${tr('Enregistrer')}</button>`;
  showSheet();
}
export async function savePub(on, handle, cm) {
  const h = cleanHandle(handle);
  if (on && !isAdult()) throw new CloudError(400, 'adult_only');
  if ((on || h) && !HANDLE_RE.test(h)) throw new CloudError(400, 'bad_handle');
  const p = await cloudRpc('set_public', { p_adult: isAdult(), p_pub: !!on, p_handle: h || null, p_strangers_cm: !!cm });
  const o = cloudState(); o.profile = { ...(o.profile || {}), ...(p || {}) }; cloudPut(o);
  if (!on && S.settings.feedVis === 'p') { S.settings.feedVis = 'a'; save(); }
  return p;
}
/** Adulte : le serveur doit le savoir pour ouvrir Découvrir (une fois, sans rien publier). */
export async function syncAdult() {
  if (!pubOn()) return;
  const m = myPub();
  if (m.adult === isAdult()) return;
  try { await savePub(m.pub && isAdult(), m.handle, m.cm); } catch (e) { /* réessayé à la prochaine ouverture */ }
}

/* ---------- Fil : Tout, Amis, Clubs, Découvrir (v0.9.86 : les abonnements entrent dans « Tout ») ---------- */
export const PUB: any = { follow: null, discover: null, people: null, extras: { cheers: [], comments: [], names: {} }, busy: {} };
/** v0.10.118 · déconnexion : rien du fil public ni de la modération de l'ancien compte ne reste pour le suivant. */
export function resetPub() {
  // v0.10.165 : les abonnements de l'ancien compte aussi
  Object.assign(PUB, { follow: null, discover: null, people: null, extras: { cheers: [], comments: [], names: {} }, busy: {}, following: null, followingAt: 0 });
  Object.assign(MOD, { admin: null, checking: false, queue: null });
  UI.cmDraft = undefined;   // v0.10.309 : un commentaire pas parti ne passe pas au compte suivant
}
export function feedTabs(c = cloudCache()) {
  return [['all', 'Tout'], ['friends', 'Amis'], ...((c?.guilds || []).length ? [['clubs', 'Clubs']] : []), ...(pubForMe() ? [['discover', 'Découvrir']] : [])];   // libellés traduits à l'affichage
}
export const feedSrc = (c = cloudCache()) => (feedTabs(c).some(([k]) => k === UI.feedSrc) ? UI.feedSrc : 'all');
/** Seulement s'il y a plus que Tout et Amis (sans club ni fil public, ce serait deux fois la même chose). */
export function feedChips(c = cloudCache()) {
  const tabs = feedTabs(c), s = feedSrc(c);
  if (tabs.length < 3) return '';
  return `<div class="pub-chips" role="tablist">${tabs.map(([k, l]) => `<button role="tab" class="${s === k ? 'on' : ''}" aria-selected="${s === k}" data-action="pub-src" data-k="${k}">${tr(l)}</button>`).join('')}</div>`;
}
export async function loadPub(mode, force = false) {
  if (PUB.busy[mode] || (PUB[mode] && !force && Date.now() - PUB[mode].at < 120e3)) return;
  PUB.busy[mode] = true;
  const who = cloudUser()?.id;
  try {
    await syncAdult();
    const [rows, people] = await Promise.all([cloudRpc('public_feed', { p_mode: mode }), mode === 'discover' ? cloudRpc('public_people', { p_limit: 12 }) : null]);
    if (cloudUser()?.id !== who) return;   // v0.10.165 : déconnecté (ou autre compte) pendant la lecture : rien de l'ancien compte ne revient
    PUB[mode] = { rows: Array.isArray(rows) ? rows : [], at: Date.now() };
    if (people) PUB.people = Array.isArray(people) ? people : [];
    noteAvs([...(Array.isArray(rows) ? rows.map((r) => ({ id: r.user_id, av: r.av, av_v: r.av_v })) : []), ...(PUB.people || [])]);
    await loadExtras(PUB[mode].rows.map((r) => r.id));
  } catch (e) { if (cloudUser()?.id === who) PUB[mode] = { rows: [], at: Date.now(), err: cloudMsg(e) }; }
  finally { PUB.busy[mode] = false; delete (PAGES as any).friends; }   // v0.10.289 : parti sur un autre onglet pendant la lecture, la page gardée disait « Chargement… » au retour, sans fin
  if (UI.tab === 'friends') render();
}
export async function loadExtras(ids) {
  if (!ids.length) return;
  const x = await cloudRpc('public_extras', { p_events: ids.slice(0, 40) }).catch(() => null);
  if (!x) return;
  const keep = new Set<any>(ids);
  PUB.extras = {
    cheers: [...PUB.extras.cheers.filter((c) => !keep.has(c.event_id)), ...(x.cheers || [])],
    comments: [...PUB.extras.comments.filter((c) => !keep.has(c.event_id)), ...(x.comments || [])],
    names: { ...PUB.extras.names, ...(x.names || {}) },
  };
}
export const isPubEvent = (id) => ['follow', 'discover'].some((m) => PUB[m]?.rows.some((r) => r.id === id));
/** Le cache des amis, complété par les lignes publiques : postCard() s'en sert tel quel. */
export function pubCache(c, rows) {
  const byId = (list) => [...new Map<any, any>(list.map((x) => [x.id ?? `${x.event_id}:${x.from_user}`, x])).values()];
  // un inconnu sans prénom connu : « Quelqu'un » (jamais « Un ami »)
  const anon = Object.fromEntries([...PUB.extras.cheers.map((x) => x.from_user), ...PUB.extras.comments.map((x) => x.user_id)].map((id) => [id, tr('Quelqu\'un')]));
  return { ...c, feed: rows, names: { ...anon, ...c.names, ...PUB.extras.names, ...Object.fromEntries(rows.map((r) => [r.user_id, r.name])) },
    cheers: byId([...PUB.extras.cheers, ...c.cheers]), comments: byId([...PUB.extras.comments, ...(c.comments || [])]) };
}
export const followBtn = (id, on) => `<button class="${on ? 'plain' : 'pub-follow'} mini" data-action="pub-follow" data-id="${esc(id)}" aria-pressed="${!!on}">${tr(on ? 'Tu suis' : 'Suivre')}</button>`;
export function pubFeedHTML(c, me) {
  const mode = 'discover';
  loadPub(mode);   // v0.10.165 : rechargé au plus toutes les 2 minutes (et tout de suite après « Suivre ») ; avant, seulement la première fois
  const st = PUB[mode];
  if (!st) { return `<div class="card"><p class="small muted center">${tr('Chargement…')}</p></div>`; }
  const m = myPub();
  const banner = !m.pub ? `<div class="card pub-banner">${ic('eye')}<span class="grow small">${tr('Ton profil est privé. Passe-le en public pour apparaître ici.')}</span><button class="tinted mini" data-action="pub-open">${tr('Activer')}</button></div>` : '';
  const people = PUB.people?.length ? `<div class="section-label">${tr('Profils à suivre')}</div><div class="pub-people">${PUB.people.map((p) => `<div class="pub-person">${avatar(p.id, p.name)}<b>${esc(p.name)}</b><small>@${esc(p.handle)}${+p.sum?.m28 ? ` · ${tr(pl(+p.sum.m28) ? '{n} séances en 28 j' : '{n} séance en 28 j', { n: +p.sum.m28 })}` : ''}</small>${followBtn(p.id, p.following)}</div>`).join('')}</div>` : '';
  const c2 = pubCache(c, st.rows);
  const posts = feedByDay(st.rows, c2, me, (r) => ({ pub: r }));
  return `${banner}${people}<div class="section-label">${tr('Séances publiques')}</div>${st.err ? `<div class="card"><p class="small muted center">${esc(st.err)}</p></div>` : posts || `<div class="card"><p class="small muted center">${tr('Pas encore de séance publique cette quinzaine.')}</p></div>`}`;
}
export function pubCheer(id, k) {
  const me = cloudUser()?.id, row = [...(PUB.follow?.rows || []), ...(PUB.discover?.rows || [])].find((r) => r.id === id);
  if (!me || !row) return;
  const prev = PUB.extras.cheers.slice(), had = prev.find((x) => x.event_id === id && x.from_user === me);
  PUB.extras.cheers = prev.filter((x) => !(x.event_id === id && x.from_user === me));
  if (!had || had.kind !== k) PUB.extras.cheers.unshift({ event_id: id, from_user: me, to_user: row.user_id, kind: k, created_at: new Date().toISOString() });
  render();
  cloudCheer(id, k).catch((e) => { PUB.extras.cheers = prev; render(); toast(cloudMsg(e)); });
}
export async function toggleFollow(id) {
  // v0.10.165 : un double toucher n'envoie pas « suivre » puis « ne plus suivre » en même temps
  if (PUB.busy['f' + id]) return;
  PUB.busy['f' + id] = true;
  const on = [...(PUB.people || []), ...(PUB.follow?.rows || []), ...(PUB.discover?.rows || [])].find((x) => (x.user_id || x.id) === id)?.following;
  const set = (v) => {
    for (const p of PUB.people || []) if (p.id === id) { p.following = v; p.followers = Math.max(0, +p.followers + (v ? 1 : -1)); }
    for (const m of ['follow', 'discover']) for (const r of PUB[m]?.rows || []) if (r.user_id === id) r.following = v;
  };
  set(!on); render();
  try {
    await cloudRpc(on ? 'unfollow' : 'follow', { p_user: id }); if (PUB.follow) PUB.follow.at = 0;
    if (PUB.following) { if (on) PUB.following.delete(id); else PUB.following.add(id); }
  } catch (e) { set(!!on); render(); toast(cloudMsg(e)); }
  finally { delete PUB.busy['f' + id]; }
}

/* ---------- Fiche d'un profil public ---------- */
export const plural = (n, w) => `${n} ${w}${+n > 1 ? 's' : ''}`;
function pubRow(e) {
  const d = e.data || {}, v = feedNums(d);   // v0.9.69 : jamais de texte brut venu d'un autre compte
  const st = e.kind === 'cardio' ? [`${v.min} min`, ...(v.km ? [distT(v.km), `${minPerKm(v.min, v.km)} min/${DU()}`] : [])]
    : [`${v.min} min`, ...(v.sets ? [tr(pl(v.sets) ? '{n} séries' : '{n} série', { n: v.sets })] : []), ...(v.rec ? [tr(pl(v.rec) ? '{n} records' : '{n} record', { n: v.rec })] : [])];
  return `<div class="pub-row"><span class="grow"><b>${esc(tr(d.n || (e.kind === 'cardio' ? 'Cardio' : 'Séance')))}</b><small>${agoTxt(e.created_at)} · ${esc(st.join(' · '))}</small></span>${d.rec ? ic('trophy') : ''}</div>`;
}
export function pubProfileHTML(p) {
  const me = cloudUser()?.id, mine = p.id === me, s = p.sum || {};
  const facts = [+s.m28 ? tr(pl(+s.m28) ? '{n} séances en 28 jours' : '{n} séance en 28 jours', { n: +s.m28 }) : '', +s.ws > 1 ? tr('{n} semaines d\'affilée', { n: +s.ws }) : ''].filter(Boolean);
  noteAvs([p]);
  return `<div class="pub-prof">${heroHTML({ ...p, line: p.since ? tr('membre depuis {d}', { d: monthYear(p.since) }) : '' }, avatar(p.id, p.name, mine, 'xl'))}
      <p class="pub-counts"><span>${tr(pl(+p.followers || 0) ? '{n} abonnés' : '{n} abonné', { n: `<b>${+p.followers || 0}</b>` })}</span><span>${tr(pl(+p.following || 0) ? '{n} abonnements' : '{n} abonnement', { n: `<b>${+p.following || 0}</b>` })}</span></p>
      ${facts.length ? `<p class="small muted">${facts.join(' · ')}</p>` : ''}
      ${friendLv(p.lvl) != null ? `<p class="pub-lv">${emblem(friendLv(p.lvl), 28)}<span>${tr('Niveau de force')} <b>${tr(lvLabel(p.lvl))}</b></span></p>` : ''}
      ${mine ? '' : `<div class="pub-prof-act">${p.friend ? `<span class="pub-tag">${tr('Ami')}</span>` : ''}${followBtn(p.id, p.i_follow)}</div>`}</div>
    ${showcaseHTML(p.showcase, tr(mine ? 'Ma vitrine' : 'Sa vitrine'))}
    <div class="section-label">${tr('Séances publiques · 30 jours')}</div>
    ${(p.events || []).length ? `<div class="card pub-rows">${p.events.map(pubRow).join('')}</div>` : `<div class="card"><p class="small muted center">${tr('Pas de séance publique ce mois-ci.')}</p></div>`}
    ${mine ? '' : `<div class="pub-prof-foot"><button class="plain mini" data-action="pub-report" data-k="profile" data-id="${esc(p.id)}">${tr('Signaler')}</button><button class="plain mini danger" data-action="pub-block" data-id="${esc(p.id)}" data-n="${esc(p.name)}">${tr('Bloquer')}</button></div>`}`;
}
/** v0.10.165 · feuille qui attend le serveur : marquée, pour qu'une réponse lente n'écrase pas une autre fiche ouverte entre-temps (boutons Bloquer/Signaler sur la mauvaise personne). */
let pubGen = 0;
function sheetWait() { const g = String(++pubGen); $('#sheet-body').innerHTML = `<p class="small muted center" data-g="${g}">${tr('Chargement…')}</p>`; showSheet(); return g; }
const sheetStill = (g) => !$('#sheet')?.hidden && !!$('#sheet-body')?.querySelector?.(`[data-g="${g}"]`);
export async function openPubProfile(id) {
  $('#sheet-title').textContent = tr('Profil');
  const g = sheetWait();
  try {
    const p = await cloudRpc('public_profile', { p_user: id });
    if (!sheetStill(g)) return;
    $('#sheet-body').innerHTML = p ? pubProfileHTML(p) : `<p class="small muted center">${tr('Ce profil n\'est plus public.')}</p>`;
  } catch (e) { if (sheetStill(g)) $('#sheet-body').innerHTML = `<p class="small muted center">${esc(cloudMsg(e))}</p>`; }
}

/* ---------- Mes abonnés et abonnements ---------- */
export function followsHTML(f) {
  const line = (p, btn) => `<div class="pub-row">${avatar(p.id, p.name)}<button class="grow pub-who" data-action="pub-profile" data-id="${esc(p.id)}"><b>${esc(p.name)}</b><small>@${esc(p.handle || '')}</small></button>${btn}</div>`;
  const a = f.followers || [], b = f.following || [];
  return `<div class="section-label">${tr('Abonnés · {n}', { n: a.length })}</div>
    ${a.length ? `<div class="card pub-rows">${a.map((p) => line(p, `<button class="plain mini" data-action="pub-drop" data-id="${esc(p.id)}" data-n="${esc(p.name)}">${tr('Retirer')}</button>`)).join('')}</div>` : `<div class="card"><p class="small muted center">${tr('Personne ne te suit encore.')}</p></div>`}
    <div class="section-label">${tr('Abonnements · {n}', { n: b.length })}</div>
    ${b.length ? `<div class="card pub-rows">${b.map((p) => line(p, `<button class="plain mini" data-action="pub-unfollow" data-id="${esc(p.id)}">${tr('Ne plus suivre')}</button>`)).join('')}</div>` : `<div class="card"><p class="small muted center">${tr('Tu ne suis personne. Va voir Découvrir.')}</p></div>`}`;
}
export async function openFollows() {
  $('#sheet-title').textContent = tr('Abonnés et abonnements');
  const g = sheetWait();
  try { const f = await cloudRpc('my_follows', {}) || {}; if (sheetStill(g)) $('#sheet-body').innerHTML = followsHTML(f); }
  catch (e) { if (sheetStill(g)) $('#sheet-body').innerHTML = `<p class="small muted center">${esc(cloudMsg(e))}</p>`; }
}

/* ---------- Signaler : un commentaire, une séance, un profil (le serveur retrouve l'auteur) ---------- */
export const reportItem = (kind, ref, target = null, reason = '') => cloudRpc('report_item', { p_kind: kind, p_ref: ref ?? null, p_target: target, p_reason: String(reason).slice(0, 200) });

/* ---------- Modération (équipe de Stedy) ---------- */
export const MOD: any = { admin: null, checking: false, queue: null };
/** Une fois par lancement, et seulement pour un compte connecté : suis-je modérateur ? */
export function modCheck() {
  if (MOD.admin !== null || MOD.checking || !cloudUser()) return null;
  MOD.checking = true;
  return cloudRpc('is_admin', {}).then((v) => { MOD.admin = v === true; if (MOD.admin) render(); }, () => { MOD.admin = false; }).finally(() => { MOD.checking = false; });
}
export function modLineHTML() {
  modCheck();
  return MOD.admin ? `<button class="acc-line pub-line" data-action="mod-open"><span><b>${tr('Modération')}</b><small>${tr('Signalements à traiter (équipe de Stedy)')}</small></span>${ic('chevR', 'chev')}</button>` : '';
}
const KIND_TXT = { comment: 'Commentaire', post: 'Séance', profile: 'Profil', guild: 'Club' };   // libellés traduits à l'affichage
export function modHTML(q) {
  if (!q.length) return `<div class="card"><p class="small muted center">${tr('Aucun signalement à traiter.')}</p></div>`;
  return q.map((r) => `<div class="card mod-item">
      <div class="mod-h"><span class="pub-tag">${KIND_TXT[r.kind] ? tr(KIND_TXT[r.kind]) : r.kind}</span><small>${agoTxt(r.at)} · ${tr(pl(+r.n || 1) ? '{n} signalements' : '{n} signalement', { n: +r.n || 1 })}${+r.past ? ` · ${tr('déjà sanctionné {n} fois', { n: +r.past })}` : ''}</small></div>
      <p><b>${esc(r.name || tr('Compte supprimé'))}</b>${r.handle ? ` <small class="muted">@${esc(r.handle)}</small>` : ''}${r.ban && new Date(r.ban) > new Date() ? ` <small class="muted">· ${tr('suspendu')}</small>` : ''}</p>
      ${r.body ? `<blockquote>${esc(r.body)}</blockquote>` : r.kind === 'comment' ? `<p class="small muted">${tr('Commentaire déjà supprimé.')}</p>` : ''}
      ${r.post ? `<p class="small">${tr('Séance « {x} »', { x: esc(r.post) })}</p>` : ''}
      ${r.kind === 'profile' ? `<div class="mod-prof">${r.av === 'photo' ? avatarHTML(r.target, '?', AV_COLORS[0], false, 'mod') : ''}${r.bio ? `<blockquote>${esc(r.bio)}</blockquote>` : `<p class="small muted">${tr('Pas de bio.')}</p>`}</div>` : ''}
      ${r.kind === 'guild' ? `<div class="mod-prof">${r.club?.photo ? clubEm({ id: r.club.id, photo: r.club.photo, color: 0 }, 'gl-em') : ''}<p class="small muted">${r.club ? tr('Club « {x} »', { x: esc(r.club.name) }) : tr('Club supprimé')}</p></div>` : ''}
      ${r.reason && !(r.body && r.reason.startsWith('commentaire :')) ? `<p class="small muted">${tr('Motif : {x}', { x: esc(r.reason) })}</p>` : ''}
      <div class="mod-act"><button class="plain mini" data-action="mod-do" data-id="${r.id}" data-k="dismiss">${tr('Rien à faire')}</button>
        ${['comment', 'post', 'profile'].includes(r.kind) || (r.kind === 'guild' && r.club?.photo) ? `<button class="tinted mini" data-action="mod-do" data-id="${r.id}" data-k="remove">${tr(r.kind === 'guild' ? 'Retirer la photo du club' : r.kind === 'comment' ? 'Supprimer' : r.kind === 'post' ? 'Retirer du public' : 'Retirer photo, bio et nom public')}</button>` : ''}
        ${r.target ? `<button class="tinted mini danger" data-action="mod-do" data-id="${r.id}" data-k="suspend">${tr('Suspendre 30 j')}</button>` : ''}</div>
    </div>`).join('');
}
export async function openMod() {
  $('#sheet-title').textContent = tr('Modération');
  const g = sheetWait();
  try { MOD.queue = await cloudRpc('mod_queue', {}) || []; if (!sheetStill(g)) return; noteAvs(MOD.queue.filter((r) => r.kind === 'profile').map((r) => ({ id: r.target, av: r.av, av_v: r.av_v }))); $('#sheet-body').innerHTML = `<p class="small muted" style="margin:2px 0 10px">${tr('Un commentaire signalé par 3 personnes est déjà caché du fil public. « Suspendre » coupe le profil public 30 jours et retire ses séances publiques.')}</p>${modHTML(MOD.queue)}`; }
  catch (e) { if (sheetStill(g)) $('#sheet-body').innerHTML = `<p class="small muted center">${esc(cloudMsg(e))}</p>`; }
}

/* ---------- Suivre un ami (v0.9.52) : possible s'il a un profil public ---------- */
/** Ceux que je suis (lu dans « follows », règle « lire mes abonnements »), gardé 2 minutes. */
export async function loadFollowing(force = false) {
  if (!force && PUB.following && Date.now() - PUB.followingAt < 120e3) return PUB.following;
  const me = cloudUser()?.id;
  const rows = await cloudGet('follows', `select=followee&follower=eq.${me}`).catch(() => null);
  if (cloudUser()?.id !== me) return new Set<any>();   // v0.10.165 : autre compte entre-temps
  if (Array.isArray(rows)) { PUB.following = new Set<any>(rows.map((r) => r.followee)); PUB.followingAt = Date.now(); }
  return PUB.following || new Set<any>();
}
export function friendFollowHTML(f) {
  if (!pubForMe()) return '';
  if (!f.handle) return `<p class="small muted fr-follow-note">${tr('{x} n\'a pas de profil public : tu vois déjà ses séances dans le fil Amis.', { x: esc(f.name) })}</p>`;
  return `<div class="fr-follow"><button class="pub-who grow" data-action="pub-profile" data-id="${esc(f.id)}"><b>@${esc(f.handle)}</b><small>${tr('Profil public · voir ses abonnés')}</small></button>${followBtn(f.id, PUB.following?.has(f.id))}</div>`;
}
export async function refreshFollowBtn(id) {
  const on = (await loadFollowing()).has(id);
  const el = document.querySelector(`#sheet [data-action="pub-follow"][data-id="${id}"]`);
  if (el) el.outerHTML = followBtn(id, on);
}

/* ---------- Photos des séances publiques : à la demande ---------- */
export const PUB_PHOTOS = new Set<string>();

export const ACTIONS_PUBLIC = {
  'pub-open': () => openPub(),
  'pub-save': async (el) => {
    busy(el);
    try {
      const on = (document.getElementById('pub-on') as HTMLInputElement)?.checked, h = (document.getElementById('pub-handle') as HTMLInputElement)?.value, cm = (document.getElementById('pub-cm') as HTMLInputElement)?.checked;
      await savePub(on, h, cm);
      closeSheet(); toast(tr(on ? 'Profil public activé' : 'Profil public coupé')); render();
    } catch (e) { busy(el, false); toast(cloudMsg(e)); }
  },
  'pub-src': (el) => { UI.feedSrc = el.dataset.k; render(); window.scrollTo({ top: 0 }); },
  'pub-follow': async (el) => {
    const inSheet = !!el.closest('#sheet');
    if (inSheet) {   // depuis une fiche : le bouton change tout de suite, même hors des listes chargées
      const on = el.getAttribute('aria-pressed') === 'true';
      const id = el.dataset.id;
      el.outerHTML = followBtn(id, !on);
      try {
        await cloudRpc(on ? 'unfollow' : 'follow', { p_user: id });
        for (const m of ['follow', 'discover']) if (PUB[m]) PUB[m].at = 0;
        if (PUB.following) { if (on) PUB.following.delete(id); else PUB.following.add(id); }
        toast(tr(on ? 'Tu ne suis plus ce profil' : 'Tu suis ce profil : ses séances publiques arrivent dans Abonnements'));
      } catch (e) { refreshFollowBtn(id); toast(cloudMsg(e)); }
      return;
    }
    toggleFollow(el.dataset.id);
  },
  'pub-profile': (el) => openPubProfile(el.dataset.id),
  'pub-follows': () => openFollows(),
  'pub-unfollow': async (el) => {
    busy(el);
    try { await cloudRpc('unfollow', { p_user: el.dataset.id }); if (PUB.follow) PUB.follow.at = 0; openFollows(); } catch (e) { busy(el, false); toast(cloudMsg(e)); }
  },
  'pub-drop': async (el) => {
    if (!confirm(tr('Retirer {x} de tes abonnés ? Cette personne pourra te suivre de nouveau, sauf si tu la bloques.', { x: el.dataset.n }))) return;
    busy(el);
    try { await cloudRpc('drop_follower', { p_user: el.dataset.id }); openFollows(); } catch (e) { busy(el, false); toast(cloudMsg(e)); }
  },
  'pub-report': async (el) => {
    const k = el.dataset.k;
    if (!confirm(tr(k === 'post' ? 'Signaler cette séance à l\'équipe de Stedy ?' : 'Signaler ce profil à l\'équipe de Stedy ?'))) return;
    try { await reportItem(k, k === 'post' ? +el.dataset.id : null, k === 'profile' ? el.dataset.id : null, k === 'post' ? 'séance publique' : 'profil public'); toast(tr('Signalé, merci')); }
    catch (e) { toast(cloudMsg(e)); }
  },
  'pub-block': async (el) => {
    if (!confirm(tr('Bloquer {x} ? Vous ne vous verrez plus : plus d\'abonnement ni de commentaire entre vous.', { x: el.dataset.n }))) return;
    try {
      await cloudBlock(el.dataset.id); noteBlock(el.dataset.id);
      for (const m of ['follow', 'discover']) if (PUB[m]) PUB[m].rows = PUB[m].rows.filter((r) => r.user_id !== el.dataset.id);
      if (PUB.people) PUB.people = PUB.people.filter((p) => p.id !== el.dataset.id);
      closeSheet(); toast(tr('Bloqué')); await onlineSync(true); render();
    } catch (e) { toast(cloudMsg(e)); }
  },
  'pub-photo': (el) => { PUB_PHOTOS.add(el.dataset.full || el.dataset.ph); render(); },
  'mod-open': () => openMod(),
  'mod-do': async (el) => {
    const k = el.dataset.k;
    if (k === 'suspend' && !confirm(tr('Suspendre ce compte 30 jours (profil public coupé, ses séances publiques retirées, plus de commentaires chez les inconnus) ?'))) return;
    busy(el);
    try { const r = (MOD.queue || []).find((x) => x.id === +el.dataset.id); if (k !== 'dismiss' && r?.kind === 'guild' && r.club?.photo) await dropFile(r.club.id, r.club.photo);   // avant de classer : ensuite l'équipe n'y a plus accès
      await cloudRpc('mod_action', { p_report: +el.dataset.id, p_action: k }); toast(tr(k === 'dismiss' ? 'Classé' : 'Fait')); openMod(); } catch (e) { busy(el, false); toast(e?.code === 'gone' ? tr('Déjà traité') : cloudMsg(e)); if (e?.code === 'gone') openMod(); }
  },
};
