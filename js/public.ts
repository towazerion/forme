import { avatar, postCard } from './amis.ts';
import { CLOUD, CloudError, cloudCheer, cloudMsg, cloudPut, cloudRpc, cloudState, cloudUser } from './cloud.ts';
import { $, S, UI, esc, save } from './core.ts';
import { busy } from './friends.ts';
import { profileOf } from './plan.ts';
import { render } from './render.ts';
import { closeSheet, ic, showSheet, toast } from './ui.ts';
/* Forme · public.ts : le fil public, préparé (v0.9.49) et coupé tant que CLOUD.publicFeed est faux.
   Décisions du 14 décembre 2026 (docs/social.md, « Fil public ») :
   - profil public réservé aux 18 ans et plus (âge du profil de l'app), coupé par défaut, avec un nom public (@pseudo) ;
   - on s'abonne sans accord ; l'amitié reste à double accord ;
   - les inconnus adultes réagissent et commentent une séance publique, sauf si son auteur l'a coupé ;
   - jamais de charges, de poids, de repas ni de cycle, même en public : une ligne publique est la même que pour les amis.
   Côté serveur (supabase/schema.sql, v0.9.49) : set_public, follow, unfollow, public_feed, public_people, public_extras. */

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
  if (!isAdult()) return `<div class="acc-line pub-line"><span><b>Profil public</b><small>À partir de 18 ans. Tes séances restent entre amis.</small></span></div>`;
  const m = myPub();
  return `<button class="acc-line pub-line" data-action="pub-open"><span><b>Profil public</b><small>${m.pub ? `@${esc(m.handle)} · tes séances « Public » se voient dans Découvrir` : 'Coupé : seuls tes amis et tes clubs te voient'}</small></span>${ic('chevR', 'chev')}</button>`;
}
export function openPub() {
  const m = myPub();
  $('#sheet-title').textContent = 'Profil public';
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:2px 0 12px">Avec un profil public, tout adulte inscrit sur Forme peut te suivre et voir les séances que tu mets en « Public » : leur nom, leur durée, tes séries et tes records. Jamais tes charges, ton poids, tes repas ni ton cycle.</p>
    <label class="switch-row"><span><b>Profil public</b><small>Coupé par défaut. Le recouper remet tes séances publiques en « Amis et clubs ».</small></span><input type="checkbox" class="switch" id="pub-on" ${m.pub ? 'checked' : ''}></label>
    <label class="field" style="margin-top:10px"><span>Nom public (lettres, chiffres, _ et .)</span><input id="pub-handle" maxlength="21" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="ex. lea_fit" value="${esc(m.handle)}"></label>
    <label class="switch-row" style="margin-top:8px"><span><b>Les inconnus peuvent commenter</b><small>Tes amis peuvent toujours commenter.</small></span><input type="checkbox" class="switch" id="pub-cm" ${m.cm ? 'checked' : ''}></label>
    <p class="small muted" style="margin:10px 0">Un commentaire avec un mot interdit est refusé. Tu peux supprimer ceux de tes séances, signaler, bloquer.</p>
    <button class="primary block" data-action="pub-save">Enregistrer</button>`;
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

/* ---------- Fil : Amis, Abonnements, Découvrir ---------- */
export const PUB: any = { follow: null, discover: null, people: null, extras: { cheers: [], comments: [], names: {} }, busy: {} };
export const feedSrc = () => (pubForMe() && ['follow', 'discover'].includes(UI.feedSrc) ? UI.feedSrc : 'friends');
export function feedChips() {
  if (!pubForMe()) return '';
  const s = feedSrc();
  return `<div class="pub-chips" role="tablist">${[['friends', 'Amis'], ['follow', 'Abonnements'], ['discover', 'Découvrir']].map(([k, l]) => `<button role="tab" class="${s === k ? 'on' : ''}" aria-selected="${s === k}" data-action="pub-src" data-k="${k}">${l}</button>`).join('')}</div>`;
}
export async function loadPub(mode, force = false) {
  if (PUB.busy[mode] || (PUB[mode] && !force && Date.now() - PUB[mode].at < 120e3)) return;
  PUB.busy[mode] = true;
  try {
    await syncAdult();
    const [rows, people] = await Promise.all([cloudRpc('public_feed', { p_mode: mode }), mode === 'discover' ? cloudRpc('public_people', { p_limit: 12 }) : null]);
    PUB[mode] = { rows: Array.isArray(rows) ? rows : [], at: Date.now() };
    if (people) PUB.people = Array.isArray(people) ? people : [];
    await loadExtras(PUB[mode].rows.map((r) => r.id));
  } catch (e) { PUB[mode] = { rows: [], at: Date.now(), err: cloudMsg(e) }; }
  PUB.busy[mode] = false;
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
  const anon = Object.fromEntries([...PUB.extras.cheers.map((x) => x.from_user), ...PUB.extras.comments.map((x) => x.user_id)].map((id) => [id, 'Quelqu\'un']));
  return { ...c, feed: rows, names: { ...anon, ...c.names, ...PUB.extras.names, ...Object.fromEntries(rows.map((r) => [r.user_id, r.name])) },
    cheers: byId([...PUB.extras.cheers, ...c.cheers]), comments: byId([...PUB.extras.comments, ...(c.comments || [])]) };
}
export const followBtn = (id, on) => `<button class="${on ? 'plain' : 'pub-follow'} mini" data-action="pub-follow" data-id="${esc(id)}" aria-pressed="${!!on}">${on ? 'Abonné' : 'Suivre'}</button>`;
export function pubFeedHTML(c, me) {
  const mode = feedSrc(), st = PUB[mode];
  if (!st) { loadPub(mode); return '<div class="card"><p class="small muted center">Chargement…</p></div>'; }
  const m = myPub();
  const banner = mode === 'discover' && !m.pub ? `<div class="card pub-banner">${ic('eye')}<span class="grow small">Ton profil est privé. Passe-le en public pour apparaître ici.</span><button class="tinted mini" data-action="pub-open">Activer</button></div>` : '';
  const people = mode === 'discover' && PUB.people?.length ? `<div class="section-label">Profils à suivre</div><div class="pub-people">${PUB.people.map((p) => `<div class="pub-person">${avatar(p.id, p.name)}<b>${esc(p.name)}</b><small>@${esc(p.handle)}${+p.sum?.m28 ? ` · ${+p.sum.m28} séances en 28 j` : ''}</small>${followBtn(p.id, p.following)}</div>`).join('')}</div>` : '';
  const c2 = pubCache(c, st.rows);
  const posts = st.rows.map((r) => postCard(r, c2, me, { pub: r })).join('');
  const empty = mode === 'follow' ? 'Personne encore. Les séances publiques des profils que tu suis apparaîtront ici.' : 'Pas encore de séance publique cette quinzaine.';
  return `${banner}${people}${mode === 'discover' ? '<div class="section-label">Séances publiques</div>' : ''}${st.err ? `<div class="card"><p class="small muted center">${esc(st.err)}</p></div>` : posts || `<div class="card"><p class="small muted center">${empty}</p></div>`}`;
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
  const on = [...(PUB.people || []), ...(PUB.follow?.rows || []), ...(PUB.discover?.rows || [])].find((x) => (x.user_id || x.id) === id)?.following;
  const set = (v) => {
    for (const p of PUB.people || []) if (p.id === id) { p.following = v; p.followers = Math.max(0, +p.followers + (v ? 1 : -1)); }
    for (const m of ['follow', 'discover']) for (const r of PUB[m]?.rows || []) if (r.user_id === id) r.following = v;
  };
  set(!on); render();
  try { await cloudRpc(on ? 'unfollow' : 'follow', { p_user: id }); if (PUB.follow) PUB.follow.at = 0; }
  catch (e) { set(!!on); render(); toast(cloudMsg(e)); }
}

export const ACTIONS_PUBLIC = {
  'pub-open': () => openPub(),
  'pub-save': async (el) => {
    busy(el);
    try {
      const on = (document.getElementById('pub-on') as HTMLInputElement)?.checked, h = (document.getElementById('pub-handle') as HTMLInputElement)?.value, cm = (document.getElementById('pub-cm') as HTMLInputElement)?.checked;
      await savePub(on, h, cm);
      closeSheet(); toast(on ? 'Profil public activé' : 'Profil public coupé'); render();
    } catch (e) { busy(el, false); toast(cloudMsg(e)); }
  },
  'pub-src': (el) => { UI.feedSrc = el.dataset.k; render(); window.scrollTo({ top: 0 }); },
  'pub-follow': (el) => toggleFollow(el.dataset.id),
};
