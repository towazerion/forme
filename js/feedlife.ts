import { FRIEND_WEEKS, avatar, dropSessionPhoto, duoStreak, feedPhotoPath, loadFeedPhotos, minPerKm, myWeeks, weeksOf } from './amis.ts';
import { isCardio } from './cardio.ts';
import { cloudCache, cloudMsg, cloudPut, cloudQueue, cloudRpc, cloudState, cloudUser } from './cloud.ts';
import { $, MUSCLES, S, UI, bodySvg, daysBetween, dk, esc, fmtDate, kg, muscleColor, newExercise, nextTemplate, tplById, uid, weekStart } from './core.ts';
import { ACTIONS_FRIENDS, agoTxt, busy, duelProposals, idleDays, nameOf, shareOn } from './friends.ts';
import { friendLv, levelForFriends, levelForPublic, lvLabel } from './level.ts';
import { go } from './main.ts';
import { PUB, myPub, pubCache, pubOn, reportItem } from './public.ts';
import { emblem, rankOf } from './rank.ts';
import { render } from './render.ts';
import { shortGroup, startSession } from './session.ts';
import { activeDuel, cleanStr, feedNums, medalSvg } from './social.ts';
import { BADGES } from './stats.ts';
import { buzz, closeSheet, ic, openChoices, showSheet, toast, unfold } from './ui.ts';
/* =========================================================
   La vie du fil (v0.9.16) : commentaires, cloche des notifications, fiche ami enrichie,
   séance à deux, « Faire cette séance », moments publiés, visibilité de chaque ligne.
   Serveur : comments / add_comment / delete_comment, nudges.kind = 'duo' / duo_invite,
   data.v + sees_event / set_event_vis (supabase/schema.sql, section v0.9.16).
   ========================================================= */

/* ---------- Visibilité : qui voit une ligne du fil ---------- */
export const VIS = { a: { ic: 'users', label: 'Amis et clubs' }, f: { ic: 'user', label: 'Amis' }, m: { ic: 'lock', label: 'Moi' }, p: { ic: 'eye', label: 'Public' } };
export const visOf = (e) => (['a', 'f', 'm', 'p'].includes(e?.data?.v) ? e.data.v : 'a');
/** Visibilité des nouvelles lignes (Réglages › Compte) : amis et clubs, amis seulement, ou public (profil public, v0.9.49). */
export const defaultVis = () => (S.settings.feedVis === 'f' ? 'f' : S.settings.feedVis === 'p' && pubOn() && myPub().pub ? 'p' : 'a');
export function visChip(e) {
  const v = visOf(e), x = VIS[v];
  return `<button class="am-vis-chip" data-action="post-vis" data-id="${esc(e.data?.u || '')}" aria-label="Visible par : ${x.label}. Changer">${ic(x.ic)}${x.label}</button>`;
}

/* ---------- Commentaires : 140 caractères, amis et clubs seulement, supprimables et signalables ---------- */
export const CM_MAX = 140;
export function commentsOf(id, c = cloudCache()) {
  const hidden = new Set<any>(cloudState().cmHidden || []);
  return (c?.comments || []).filter((x) => x.event_id === id && !hidden.has(x.id)).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
}
export function commentsHTML(e, c, me, full = false) {   // full : le fil entier et le champ (détail d'une séance)
  const list = commentsOf(e.id, c), open = full || UI.cmOpen === e.id, mine = e.user_id === me;
  const shown = open ? list : list.slice(-1);   // fermé : le dernier seulement (v0.9.48)
  const rows = shown.map((x) => {
    const own = x.user_id === me, who = nameOf(x.user_id, c);
    const btn = own || mine
      ? `<button class="plain cm-x" data-action="cm-del" data-id="${x.id}" aria-label="Supprimer le commentaire">${ic('x')}</button>`
      : `<button class="plain cm-x" data-action="cm-report" data-id="${x.id}" aria-label="Signaler le commentaire de ${esc(who)}">${ic('flag')}</button>`;
    return `<div class="cm-row">${avatar(x.user_id, who, own)}<p class="grow"><b>${esc(own ? 'Toi' : who)}</b> ${esc(x.body)} <small>${agoTxt(x.created_at)}</small></p>${btn}</div>`;
  }).join('');
  const more = !open && list.length > 1 ? `<button class="plain mini cm-more" data-action="cm-open" data-id="${e.id}">Voir les ${list.length} commentaires</button>` : '';
  const form = open ? `<form class="cm-form" data-cm="${e.id}"><input class="cm-in" maxlength="${CM_MAX}" placeholder="Un mot pour ${esc(mine ? 'tes amis' : nameOf(e.user_id, c))}…" aria-label="Écrire un commentaire" enterkeyhint="send" autocomplete="off">
    <button class="primary cm-send" data-action="cm-send" data-id="${e.id}" aria-label="Envoyer">${ic('send')}</button></form>` : '';
  return rows || more || form ? `<div class="cm">${rows}${more}${form}</div>` : '';
}
export const cmCount = (id, c) => commentsOf(id, c).length;
export async function sendComment(id, form = null) {
  const f = form || document.querySelector(`.cm-form[data-cm="${id}"]`), inp: any = f?.querySelector('.cm-in');
  const body = String(inp?.value || '').replace(/\s+/g, ' ').replace(/[<>]/g, '').trim().slice(0, CM_MAX);
  if (!body) { inp?.focus(); return; }
  const c = cloudCache(), me = cloudUser()?.id;
  if (!c || !me) return;
  const ev = [...c.feed, ...(c.gfeed || [])].find((e) => e.id === id);
  const tmp = { id: -Date.now(), event_id: id, user_id: me, to_user: ev?.user_id || me, body, created_at: new Date().toISOString() };
  const o = cloudState(); o.cache.comments = [tmp, ...(o.cache.comments || [])]; cloudPut(o);
  if (!f?.closest('#sheet')) UI.cmOpen = id;
  render(); refreshPost(); buzz(10);
  try {
    const nid = await cloudRpc('add_comment', { p_event: id, p_body: body });
    const o2 = cloudState(); o2.cache.comments = (o2.cache.comments || []).map((x) => (x.id === tmp.id ? { ...x, id: +nid || x.id } : x)); cloudPut(o2);
  } catch (e) {
    const o2 = cloudState(); o2.cache.comments = (o2.cache.comments || []).filter((x) => x.id !== tmp.id); cloudPut(o2);
    render(); refreshPost(); toast(e.code === 'too_many' ? 'Beaucoup de commentaires aujourd\'hui : reprends demain' : cloudMsg(e));
  }
}

/* ---------- Visuel d'une séance : silhouettes face et dos, muscles travaillés en couleur ---------- */
export function workedFigure(groups) {
  const cols = { f: {}, b: {} };
  for (const g of groups) { const m = MUSCLES[g]; if (!m) continue; for (const v of ['f', 'b']) for (const z of m[v] || []) cols[v][z] = muscleColor(g); }
  if (!Object.keys(cols.f).length && !Object.keys(cols.b).length) return '';
  return `<span class="am-fig" aria-hidden="true">${bodySvg('f', cols.f)}${bodySvg('b', cols.b)}</span>`;
}

/* ---------- Moments publiés (au choix, Réglages › Compte) : promotion de rang, série de semaines ---------- */
export const momentsOn = () => S.settings.postMoments === true;
export function postMoment(share) {
  if (!share || !momentsOn() || !cloudUser() || !shareOn()) return false;
  const v = defaultVis();
  // niveau de force (v0.9.55) : seulement s'il est montré ; « tous » seulement si le niveau est public
  if (share.kind === 'rank') { const lv = levelForFriends(); if (lv == null) return false; return cloudQueue('post_event', { p_kind: 'rank', p_data: { lv, u: `lv${lv}`, v: v === 'p' && levelForPublic() == null ? 'a' : v } }, `mo:lv${lv}`); }
  if (share.kind === 'streak') return cloudQueue('post_event', { p_kind: 'badge', p_data: { s: share.n | 0, u: `st${share.n | 0}${weekStart(dk())}`.slice(0, 24), v } }, `mo:st${share.n}`);
  return false;
}
export function momentCard(e, c, me) {
  const d = e.data || {}, mine = e.user_id === me, who = mine ? 'Tu' : esc(nameOf(e.user_id, c)), cheers = cheersOf(e.id, c);
  // rang : nouveau niveau de force (lv) ou ancienne promotion de rang (lp, avant la v0.9.55)
  const lv = friendLv(d.lv), old = rankOf(+d.lp || 0);
  const art = e.kind === 'rank' ? (lv != null ? emblem(lv, 40) : emblem(old.t, 40)) : `<span class="am-mo-fl">${ic('flame')}</span>`;
  const txt = e.kind === 'rank' ? (lv != null ? `${who} ${mine ? 'passes' : 'passe'} ${esc(lvLabel(lv))} en force` : `${who} ${mine ? 'passes' : 'passe'} ${esc(old.label)}`) : `${who} ${mine ? 'enchaînes' : 'enchaîne'} ${d.s | 0} semaines d'affilée`;
  // v0.9.83 : une ligne, un petit Bravo
  return `<article class="card am-post am-moment" id="post-${e.id}"><div class="am-mo">${art}<span class="grow"><b>${txt}</b><small>${agoTxt(e.created_at)}</small></span>${mine ? visChip(e) : ''}${bravoBtn(e, cheers, me, true)}</div>
    ${commentsHTML(e, c, me)}</article>`;
}

/* ---------- Bravo (v0.9.83) : un seul geste. Le serveur garde trois sortes de réaction (bravo, force, feu) :
   les anciennes comptent comme un bravo, et toucher le bouton retire la mienne quelle qu'elle soit.
   v0.9.84 : on peut aussi se dire bravo à soi-même (cheer, supabase/schema.sql). ---------- */
export const cheersOf = (id, c) => (c?.cheers || []).filter((x) => x.event_id === id);
export function bravoBtn(e, cheers, me, small = false) {
  const my = cheers.find((x) => x.from_user === me)?.kind, n = cheers.length;
  return `<button class="am-bravo${my ? ' on' : ''}${small ? ' sm' : ''}" data-action="fr-cheer" data-id="${e.id}" data-k="${my || 'bravo'}" aria-pressed="${!!my}"
    aria-label="${my ? 'Retirer ton bravo' : 'Dire bravo'}${n ? ` (${n} bravo${n > 1 ? 's' : ''})` : ''}">${ic('thumb')}${small && n ? n : 'Bravo'}</button>`;
}
/** Qui a dit bravo, moi d'abord : trois ronds au plus. */
export function bravoStack(cheers, c, me) {
  const ids = [...new Set<any>([...cheers.filter((x) => x.from_user === me), ...cheers.filter((x) => x.from_user !== me)].map((x) => x.from_user))].slice(0, 3);
  return ids.length ? `<span class="am-stack" aria-hidden="true">${ids.map((id) => avatar(id, nameOf(id, c), id === me)).join('')}</span>` : '';
}
/** « Toi, Tom et Samir », « Léa t'a dit bravo », « Félicite Tom en premier ». */
export function bravoTxt(cheers, c, me, owner) {
  const others = [...new Set<any>(cheers.filter((x) => x.from_user !== me).map((x) => nameOf(x.from_user, c)))], mine = cheers.some((x) => x.from_user === me);
  const cut = (l) => (l.length > 3 ? [l[0], l[1], `${l.length - 2} autres`] : l);
  const join = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l[l.length - 1]}` : l[0] || '');
  if (owner === me && !mine) return others.length ? `${esc(join(cut(others)))} ${others.length > 1 ? 't\'ont' : 't\'a'} dit bravo` : '';
  const l = [...(mine ? ['Toi'] : []), ...others];
  return l.length ? esc(join(cut(l))) : `Félicite ${esc(nameOf(owner, c))} en premier`;
}
/** Pied d'une séance : Bravo, qui l'a dit, commentaires. */
export function reactBar(e, c, me) {
  const cheers = cheersOf(e.id, c), n = cmCount(e.id, c), txt = bravoTxt(cheers, c, me, e.user_id);
  return `<div class="am-foot">${bravoBtn(e, cheers, me)}${bravoStack(cheers, c, me)}<span class="am-said">${txt}</span>
    <button class="am-cm${UI.cmOpen === e.id ? ' on' : ''}" data-action="cm-open" data-id="${e.id}" aria-label="${n ? `${n} commentaire${n > 1 ? 's' : ''}, commenter` : 'Commenter'}">${ic('chat')}${n ? `<small>${n}</small>` : ''}</button></div>`;
}

/* ---------- Détail d'une séance (v0.9.83) : ouvert en touchant une carte du fil ---------- */
/** « Aujourd'hui », « Hier », « Mardi », puis la date. */
export function dayOf(iso, today = dk()) {
  const k = dk(new Date(iso)), n = daysBetween(k, today);
  if (n <= 0) return 'Aujourd\'hui';
  if (n === 1) return 'Hier';
  const w = fmtDate(k, n < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long' });
  return w.charAt(0).toUpperCase() + w.slice(1);
}
export const exOf = (d) => (Array.isArray(d?.ex) ? d.ex : []).filter((x) => typeof x === 'string').map((x) => cleanStr(x, 32)).filter(Boolean).slice(0, 10);
export const recOf = (d) => (Array.isArray(d?.rn) ? d.rn : []).map((x) => cleanStr(x, 60)).filter(Boolean);
export const groupsOf = (d) => [...new Set<any>((Array.isArray(d?.g) ? d.g : []).map(String))].slice(0, 4);
/** La séance où qu'elle soit : mon fil, un club, ou le fil public. */
export function findPost(id, c = cloudCache()) {
  if (!c) return null;
  const e = [...c.feed, ...(c.gfeed || [])].find((x) => x.id === id);
  if (e) return { e, c, pub: null };
  const rows = [...(PUB.follow?.rows || []), ...(PUB.discover?.rows || [])], r = rows.find((x) => x.id === id);
  return r ? { e: r, c: pubCache(c, rows), pub: r } : null;
}
export function postDetailHTML(e, c, me, pub = null) {
  const d = e.data || {}, mine = e.user_id === me, who = nameOf(e.user_id, c), v = feedNums(d), cardio = e.kind === 'cardio';
  const ex = exOf(d), es = Array.isArray(d.es) ? d.es : [], rn = recOf(d), groups = groupsOf(d), cheers = cheersOf(e.id, c);
  const t = new Date(e.created_at), hm = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
  const big = cardio ? [['Durée', `${v.min} min`], ...(v.km ? [['Distance', `${kg(v.km)} km`], ['Allure', `${minPerKm(v.min, v.km)} /km`]] : [])]
    : [['Durée', `${v.min} min`], ['Séries', v.sets], ...(ex.length ? [['Exercices', ex.length]] : []), ['Records', v.rec]];
  const isRec = (n) => rn.some((r) => r === n || r.startsWith(n));
  const n = cheers.length;
  return `<div class="pd" data-post="${e.id}">
    <div class="am-post-h">${avatar(e.user_id, who, mine)}<span class="grow"><b>${mine ? 'Toi' : esc(who)}</b><small>${dayOf(e.created_at)} à ${hm} · ${cardio ? 'Cardio' : 'Musculation'}</small></span>${mine && d.u ? visChip(e) : ''}</div>
    <h2 class="pd-t">${esc(cleanStr(d.n, 40) || (cardio ? 'Cardio' : 'Séance'))}</h2>
    <div class="pd-big">${big.map(([l, x]) => `<div class="${l === 'Records' && +x ? 'rec' : ''}"><small>${l}</small><b>${esc(String(x))}</b></div>`).join('')}</div>
    ${groups.length ? `<div class="pd-mus">${workedFigure(groups)}<div class="pd-chips">${[...new Set<any>(groups.map(shortGroup))].map((g) => `<span>${esc(g)}</span>`).join('')}</div></div>` : ''}
    ${d.ph && !pub ? `<div class="am-photo" data-ph="${esc(feedPhotoPath(e.user_id, d.u))}" role="img" aria-label="Photo de la séance"></div>` : ''}
    ${mine && d.u && !pub ? (d.ph ? `<button class="plain mini pd-ph-del" data-action="post-photo-del" data-id="${e.id}">Retirer la photo</button>`
      : `<label class="tinted block with-ic pd-ph-add">${ic('camera')}Ajouter une photo<input type="file" accept="image/*" id="post-photo-file" data-id="${e.id}" hidden></label>`) : ''}
    ${ex.length ? `<div class="section-label">Exercices</div><div class="card pd-ex">${ex.map((x, i) => `<div><span class="grow">${esc(x)}</span>${isRec(x) ? '<span class="pd-rec">Record</span>' : ''}${+es[i] ? `<small>${+es[i]} série${+es[i] > 1 ? 's' : ''}</small>` : ''}</div>`).join('')}</div>` : ''}
    ${cardio ? '' : '<p class="small muted pd-note">Les charges ne sont jamais partagées.</p>'}
    ${!mine && e.kind === 'session' && ex.length ? `<button class="primary block with-ic" data-action="post-do" data-id="${e.id}">${ic('play')}Faire cette séance, avec mes charges</button>` : ''}
    <div class="section-label">${n ? `${n} bravo${n > 1 ? 's' : ''}` : 'Bravos'}</div>
    <div class="card pd-bravo">${bravoStack(cheers, c, me)}<span class="grow">${bravoTxt(cheers, c, me, e.user_id) || 'Pas encore de bravo'}</span>${bravoBtn(e, cheers, me)}</div>
    <div class="section-label">Commentaires</div>
    <div class="card pd-cm">${commentsHTML(e, c, me, true)}</div>
    ${mine && d.u ? `<button class="plain block" data-action="fr-unpost" data-id="${esc(d.u)}">Retirer du fil</button>` : ''}
    ${pub && !mine ? `<button class="plain block" data-action="pub-report" data-k="post" data-id="${e.id}">Signaler cette séance</button>` : ''}
  </div>`;
}
export function openPost(id, refresh = false) {
  const f = findPost(id), me = cloudUser()?.id;
  if (!f || !me || !['session', 'cardio'].includes(f.e.kind)) return false;
  if (!refresh) $('#sheet-title').textContent = f.e.kind === 'cardio' ? 'Cardio' : 'Séance';
  $('#sheet-body').innerHTML = postDetailHTML(f.e, f.c, me, f.pub);
  if (!refresh) showSheet();
  loadFeedPhotos($('#sheet-body'));
  return true;
}
/** Après un bravo ou un commentaire : le détail ouvert se met à jour. */
export function refreshPost() {
  const box: any = document.querySelector?.('#sheet-body .pd[data-post]');
  if (box && !$('#sheet')?.hidden) openPost(+box.dataset.post, true);
}
/** « … » d'une carte : ce qui n'a pas sa place sur la carte. */
export function openPostMenu(id) {
  const f = findPost(id), me = cloudUser()?.id;
  if (!f || !me) return;
  const e = f.e, d = e.data || {}, mine = e.user_id === me, items = [];
  if (['session', 'cardio'].includes(e.kind)) items.push({ action: 'post-open', data: { id }, html: '<b>Voir la séance</b>' });
  if (!mine && e.kind === 'session' && exOf(d).length) items.push({ action: 'post-do', data: { id }, html: '<b>Faire cette séance</b><br><span class="small muted">avec tes charges, sans changer ton programme</span>' });
  if (mine && d.u) items.push({ action: 'fr-unpost', data: { id: d.u }, html: '<b>Retirer du fil</b>' });
  if (f.pub && !mine) items.push({ action: 'pub-report', data: { k: 'post', id }, html: '<b>Signaler</b>' });
  openChoices(cleanStr(d.n, 40) || 'Séance', items);
}

/* ---------- « Faire cette séance » et séance à deux ---------- */
/** Séance hors programme à partir de noms d'exercices : mes charges connues, sinon celles du catalogue. */
export function startNamed(name, names) {
  const ex = (Array.isArray(names) ? names : []).map((n) => cleanStr(n, 60)).filter(Boolean).slice(0, 10).map((n) => newExercise(n));
  if (!ex.length) { toast('Pas d\'exercices à reprendre'); return false; }
  startSession(null, { tpl: { id: `x-${uid()}`, name: cleanStr(name, 40) || 'Séance', exercises: ex } });
  return true;
}
/** Ce que j'envoie pour « On s'entraîne ensemble ? » : le nom de la séance et ses exercices, jamais les charges. */
export function duoData(t) {
  return { n: cleanStr(t.name, 40), ex: t.exercises.map((x) => cleanStr(x.name, 32)).slice(0, 8) };
}
export function duoInvites(c = cloudCache(), me = cloudUser()?.id) {
  return (c?.nudges || []).filter((n) => n.kind === 'duo' && n.to_user === me && Date.now() - Date.parse(n.created_at) < 36 * 3600e3);
}
export function openDuo(id) {
  const tpls = S.templates.filter((t) => !isCardio(t) && t.exercises.length), nx = nextTemplate();
  if (!tpls.length) { toast('Crée d\'abord une séance'); return; }
  const list = [...tpls].sort((a, b) => (b.id === nx?.id ? 1 : 0) - (a.id === nx?.id ? 1 : 0));
  openChoices(`S'entraîner avec ${nameOf(id)}`, list.map((t) => ({ action: 'duo-send', data: { id, tpl: t.id },
    html: `<span><b>${esc(t.name)}</b>${t.id === nx?.id ? ' <span class="tag">prévue</span>' : ''}<br><span class="small muted">${t.exercises.length} exercices · ${esc(nameOf(id))} reçoit la liste, sans tes charges</span></span>` })));
}

/* ---------- Fiche ami (v0.9.83) : série à deux, totaux, dernières séances, trophées ---------- */
export function friendActsHTML(f) {
  const duel = activeDuel();
  return `<div class="fr-acts">
    <button class="tinted with-ic" data-action="fr-duel" data-id="${f.id}" ${duel ? 'disabled' : ''}>${ic('swords')}${duel ? 'Duel en cours' : 'Proposer un duel'}</button>
    <button class="tinted with-ic" data-action="duo-open" data-id="${f.id}">${ic('users')}S'entraîner ensemble</button></div>`;
}
/** Série à deux : les deux dernières lignes de semaines côte à côte (vert bouclée, orange en partie, gris rien). */
export function duoCardHTML(f) {
  const theirs = weeksOf(f.sum), mine = myWeeks();
  if (!theirs) return '';
  const d = duoStreak(mine, theirs);
  const cells = (w) => [...Array(FRIEND_WEEKS)].map((_, i) => +w.wk[FRIEND_WEEKS - 1 - i] || 0).map((n) => `<i class="${n >= w.pw ? 'y' : n > 0 ? 'p' : ''}"></i>`).join('');   // toujours 10 cases
  const done = theirs.wk.filter((n) => n >= theirs.pw).length;
  return `<div class="card fd${d.danger ? ' warn' : ''}">
    <div class="fd-h"><span class="fd-fl">${ic('flame')}</span><span class="grow"><small>Série à deux</small><b>${d.n ? `${d.n} semaine${d.n > 1 ? 's' : ''}` : 'à lancer'}</b></span>
      <span class="fd-now"><small>Cette semaine</small><b>Toi ${d.me[0]}/${d.me[1]} · ${esc(f.name)} ${d.them[0]}/${d.them[1]}</b></span></div>
    <div class="fd-grid" role="img" aria-label="${esc(f.name)} a bouclé ${done} semaine${done > 1 ? 's' : ''} sur ${FRIEND_WEEKS}"><span>${esc(f.name)}</span>${cells(theirs)}<span>Toi</span>${cells(mine)}</div>
    <p class="fd-l small muted"><span>il y a ${FRIEND_WEEKS} sem.</span><span>cette semaine</span></p>
    <p class="fd-key small muted"><span><i class="y"></i>bouclée</span><span><i class="p"></i>en partie</span><span><i></i>rien</span></p>
    ${d.danger ? `<p class="small am-warn">${d.left > 1 ? `Plus que ${d.left} jours` : 'Dernier jour'} pour garder votre série</p>` : ''}
  </div>`;
}
export function friendExtrasHTML(f, c = cloudCache()) {
  const s = f.sum || {};
  const tiles = `<div class="fr-tiles"><div class="card"><b>${+s.m28 || 0}</b><small>séances en 28 j</small></div><div class="card"><b>${+s.rec || 0}</b><small>records</small></div><div class="card"><b>${+s.bd || 0}</b><small>badges</small></div></div>`;
  const last = (c?.feed || []).filter((e) => e.user_id === f.id && ['session', 'cardio'].includes(e.kind)).slice(0, 3);
  const recent = last.length ? `<div class="section-label">Dernières séances</div><div class="card fr-last">${last.map((e) => { const v = feedNums(e.data);
    return `<button data-action="post-open" data-id="${e.id}"><span class="grow"><b>${esc(cleanStr(e.data?.n, 40) || (e.kind === 'cardio' ? 'Cardio' : 'Séance'))}</b><small>${dayOf(e.created_at)} · ${v.min} min${e.kind === 'session' ? ` · ${v.sets} série${v.sets > 1 ? 's' : ''}` : v.km ? ` · ${kg(v.km)} km` : ''}</small></span>${v.rec ? '<span class="pd-rec">Record</span>' : ''}${ic('chevR', 'chev')}</button>`; }).join('')}</div>` : '';
  // v0.9.87 · médailles des défis (les 12 dernières, envoyées dans le résumé)
  const md = (Array.isArray(s.md) ? s.md : []).filter((m) => m && typeof m === 'object').slice(-12).reverse();
  const meds = md.length ? `<div class="section-label">Médailles</div><div class="medals">${md.map((m) => `<span class="medal-i">${medalSvg(m.k === 'o' ? 'or' : 'fini', String(m.t || 's').slice(0, 1))}<small>${esc(cleanStr(m.n, 40))}</small><i>${m.k === 'o' ? 'Réussi' : 'Terminé'}</i></span>`).join('')}</div>` : '';
  const bl = (Array.isArray(s.bl) ? s.bl : []).map((id) => BADGES.find((b) => b.id === id)).filter(Boolean);
  const tro = bl.length ? `<div class="section-label">Trophées</div><div class="fr-tro">${bl.slice(-8).reverse().map((b) => `<span class="fr-tro-i" title="${esc(b.desc)}"><span class="badge-ic">${ic(b.ic)}</span><small>${esc(b.name)}</small></span>`).join('')}</div>${bl.length > 8 ? `<p class="small muted">et ${bl.length - 8} autre${bl.length > 9 ? 's' : ''}</p>` : ''}` : '';
  return `${duoCardHTML(f)}${tiles}${recent}${meds}${tro}`;
}
/** Ligne sous le nom : niveau et dernière séance. */
export function friendLine(f) {
  const lv = friendLv(f.sum?.lv), idle = idleDays(f);
  const when = idle == null ? 'pas encore de séance' : idle === 0 ? 'séance aujourd\'hui' : `dernière séance ${idle === 1 ? 'hier' : `il y a ${idle} jours`}`;
  return [lv != null ? lvLabel(lv) : '', when].filter(Boolean).join(' · ');
}

/* ---------- Cloche : ce qui m'arrive (réactions, commentaires, relances, propositions) ---------- */
export function notifs(c = cloudCache(), me = cloudUser()?.id) {
  if (!c || !me) return [];
  const out = [], mineEv = new Map<any, any>([...c.feed, ...(c.gfeed || [])].filter((e) => e.user_id === me).map((e) => [e.id, e]));
  const evName = (id) => { const e = mineEv.get(id); return e ? (e.kind === 'rank' ? 'ton niveau' : e.kind === 'badge' ? 'ta série' : `« ${esc(e.data?.n || 'ta séance')} »`) : 'ta séance'; };
  for (const f of c.friends.filter((x) => x.status === 'received')) out.push({ at: f.since || f.at || new Date().toISOString(), ic: 'user', txt: `<b>${esc(f.name)}</b> veut être ton ami`, act: 'am-tab', k: 'feed' });
  const byEv = new Map<any, any>();
  for (const x of c.cheers.filter((y) => y.to_user === me && y.from_user !== me)) { const a = byEv.get(x.event_id) || []; a.push(x); byEv.set(x.event_id, a); }
  for (const [id, list] of byEv) {
    const who = [...new Set<any>(list.map((x) => nameOf(x.from_user, c)))];
    out.push({ at: list.map((x) => x.created_at).sort().pop(), ic: 'heart', txt: `<b>${esc(who.length > 2 ? `${who[0]}, ${who[1]} et ${who.length - 2} autre${who.length > 3 ? 's' : ''}` : who.join(' et '))}</b> ${who.length > 1 ? 'ont' : 'a'} réagi à ${evName(id)}`, act: 'nt-post', id });
  }
  for (const x of (c.comments || []).filter((y) => y.to_user === me && y.user_id !== me)) out.push({ at: x.created_at, ic: 'chat', txt: `<b>${esc(nameOf(x.user_id, c))}</b> a commenté ${evName(x.event_id)} : « ${esc(cleanStr(x.body, 60))} »`, act: 'nt-post', id: x.event_id });
  for (const n of c.nudges.filter((y) => y.to_user === me)) {
    if (n.kind === 'duo') out.push({ at: n.created_at, ic: 'users', txt: `<b>${esc(nameOf(n.from_user, c))}</b> te propose de faire « ${esc(n.data?.n || 'sa séance')} » ensemble`, act: 'duo-go', id: n.id, btn: 'Faire la séance' });
    else if (n.kind === 'club') out.push({ at: n.created_at, ic: 'users', txt: `<b>${esc(nameOf(n.from_user, c))}</b> t'invite dans le club « ${esc(n.data?.n || '')} »`, act: 'club-inv-yes', id: n.id, btn: 'Rejoindre' });
    else out.push({ at: n.created_at, ic: 'bell', txt: `<b>${esc(nameOf(n.from_user, c))}</b> t'attend pour ta prochaine séance`, act: 'go-home' });
  }
  for (const x of duelProposals(c, me)) out.push({ at: x.created_at || new Date().toISOString(), ic: 'swords', txt: `<b>${esc(nameOf(x.owner, c))}</b> te propose un duel`, act: 'am-tab', k: 'challenges' });
  return out.filter((x) => x.at).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 30);
}
export const unreadCount = (list = notifs()) => { const seen = Date.parse(cloudState().notifSeen || 0) || 0; return list.filter((x) => Date.parse(x.at) > seen).length; };
export function bellHTML() {
  const n = unreadCount();
  return `${ic('bell')}${n ? `<span class="bell-n">${n > 9 ? '9+' : n}</span>` : ''}`;
}
export function syncBell() {
  const b = document.getElementById('notif-bell');
  if (!b) return;
  const on = !!(cloudUser() && cloudCache()) && !S.active;
  b.hidden = !on;
  if (!on) return;
  const html = bellHTML(), n = unreadCount();
  if (b.dataset.html !== html) { b.innerHTML = html; b.dataset.html = html; }
  b.setAttribute('aria-label', n ? `Notifications : ${n} nouvelle${n > 1 ? 's' : ''}` : 'Notifications');
}
export function openNotifs() {
  const list = notifs(), seen = Date.parse(cloudState().notifSeen || 0) || 0;
  $('#sheet-title').textContent = 'Notifications';
  $('#sheet-body').innerHTML = list.length ? `<div class="nt-list">${list.map((x) => `<div class="nt-row ${Date.parse(x.at) > seen ? 'new' : ''}">
      <span class="nt-ic">${ic(x.ic)}</span><button class="grow nt-txt" data-action="${x.act}" ${x.id != null ? `data-id="${x.id}"` : ''} ${x.k ? `data-k="${x.k}"` : ''}><span>${x.txt}</span><small>${agoTxt(x.at)}</small></button>
      ${x.btn ? `<button class="primary mini" data-action="${x.act}" data-id="${x.id}">${x.btn}</button>` : ''}</div>`).join('')}</div>`
    : `<div class="nt-empty">${ic('bell')}<p class="small muted">Rien de neuf. Les réactions, commentaires et propositions de tes amis arriveront ici.</p></div>`;
  showSheet();
  const o = cloudState(); o.notifSeen = new Date().toISOString(); cloudPut(o);
  syncBell();
}

export const ACTIONS_FEEDLIFE = {
  'notif-open': () => openNotifs(),
  // v0.9.83 : une réaction ou un commentaire ouvre le détail de la séance (un moment : la carte dans le fil)
  'nt-post': (el) => { const id = +el.dataset.id; closeSheet(); UI.amisTab = 'feed'; UI.feedAll = true; go('friends');
    setTimeout(() => { if (!openPost(id)) { UI.cmOpen = id; render(); document.getElementById(`post-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }, 350); },
  'post-open': (el) => openPost(+el.dataset.id),
  'post-menu': (el) => openPostMenu(+el.dataset.id),
  'post-photo-del': async (el) => {
    const p = findPost(+el.dataset.id), u = p?.e.data?.u; if (!u) return;
    p.e.data.ph = 0; refreshPost(); render();
    try { await cloudRpc('set_event_photo', { p_u: String(u).slice(0, 24), p_on: false }); } catch (e) { /* hors ligne : l'image manquera */ }
    dropSessionPhoto(u);
  },
  'go-home': () => { closeSheet(); go('home'); },
  'cm-open': (el) => { const id = +el.dataset.id; UI.cmOpen = UI.cmOpen === id ? null : id; unfold(`[data-action="cm-open"][data-id="${id}"]`, () => render()); if (UI.cmOpen) setTimeout(() => (document.querySelector(`.cm-form[data-cm="${id}"] .cm-in`) as any)?.focus(), 60); },
  'cm-send': (el) => sendComment(+el.dataset.id, el.closest('form')),
  'cm-del': async (el) => {
    const id = +el.dataset.id;
    if (!confirm('Supprimer ce commentaire ?')) return;
    const o = cloudState(), prev = o.cache?.comments || [];
    o.cache.comments = prev.filter((x) => x.id !== id); cloudPut(o); render(); refreshPost();
    try { if (id > 0) await cloudRpc('delete_comment', { p_id: id }); } catch (e) { const o2 = cloudState(); o2.cache.comments = prev; cloudPut(o2); render(); refreshPost(); toast(cloudMsg(e)); }
  },
  'cm-report': async (el) => {
    const id = +el.dataset.id, x = (cloudCache()?.comments || []).find((y) => y.id === id);
    if (!x || !confirm('Signaler ce commentaire à l\'équipe de Forme ? Il disparaîtra de ton fil.')) return;
    const o = cloudState(); o.cmHidden = [...(o.cmHidden || []), id].slice(-200); cloudPut(o); render(); refreshPost();
    try { await reportItem('comment', id, null, `commentaire : ${cleanStr(x.body, 150)}`); toast('Signalé, merci'); } catch (e) { toast(cloudMsg(e)); }
  },
  'post-vis': async (el) => {
    const u = el.dataset.id, c = cloudCache(), me = cloudUser()?.id, e = c?.feed.find((x) => x.user_id === me && x.data?.u === u);
    if (!e) return;
    const order = pubOn() && myPub().pub ? ['a', 'f', 'm', 'p'] : ['a', 'f', 'm'], v = order[(Math.max(0, order.indexOf(visOf(e))) + 1) % order.length];
    const o = cloudState(); o.cache.feed = o.cache.feed.map((x) => (x.id === e.id ? { ...x, data: { ...x.data, v } } : x)); cloudPut(o); render(); refreshPost();
    toast(v === 'p' ? 'Publique : visible dans Découvrir et par tes abonnés' : v === 'm' ? 'Visible par toi seul' : v === 'f' ? 'Visible par tes amis seulement' : 'Visible par tes amis et tes clubs');
    try { await cloudRpc('set_event_vis', { p_u: u, p_v: v }); } catch (err) { toast(cloudMsg(err)); }
  },
  'post-do': (el) => {
    const e = findPost(+el.dataset.id)?.e;
    if (!e || S.active) { if (S.active) toast('Termine d\'abord ta séance en cours'); return; }
    if (!confirm(`Faire « ${e.data?.n || 'cette séance'} » ? Elle ne change pas ton programme ; les charges sont les tiennes.`)) return;
    closeSheet();
    if (startNamed(e.data?.n, e.data?.ex)) go('home');
  },
  'fr-duel': (el) => { closeSheet(); ACTIONS_FRIENDS['duel-pick'](el); },
  'duo-open': (el) => openDuo(el.dataset.id),
  'duo-send': async (el) => {
    const t = tplById(el.dataset.tpl), id = el.dataset.id;
    if (!t) return;
    busy(el);
    try { await cloudRpc('duo_invite', { p_other: id, p_data: duoData(t) }); closeSheet(); toast(`Proposé à ${nameOf(id)} : « ${t.name} »`); buzz([30, 40, 60]); }
    catch (e) { busy(el, false); toast(e.code === 'too_many' ? 'Déjà proposé aujourd\'hui' : cloudMsg(e)); }
  },
  'duo-go': (el) => {
    const n = (cloudCache()?.nudges || []).find((x) => String(x.id) === String(el.dataset.id));
    if (!n) return;
    if (S.active) { toast('Termine d\'abord ta séance en cours'); return; }
    closeSheet();
    if (startNamed(n.data?.n, n.data?.ex)) go('home');
  },
};

// Entrée du clavier dans un commentaire : envoie sans recharger la page.
try { document.addEventListener('submit', (ev: any) => { const f = ev.target; if (f?.dataset?.cm) { ev.preventDefault(); sendComment(+f.dataset.cm, f); } }); } catch (e) { /* hors navigateur */ }
