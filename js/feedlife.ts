import { FRIEND_WEEKS, avatar, reactedTxt, weeksOf } from './amis.ts';
import { isCardio } from './cardio.ts';
import { cloudCache, cloudMsg, cloudPut, cloudQueue, cloudRpc, cloudState, cloudUser } from './cloud.ts';
import { $, MUSCLES, S, UI, bodySvg, dk, esc, muscleColor, newExercise, nextTemplate, tplById, uid, weekStart } from './core.ts';
import { ACTIONS_FRIENDS, CHEERS, agoTxt, busy, duelProposals, nameOf, shareOn } from './friends.ts';
import { friendLv, levelForFriends, levelForPublic, lvLabel } from './level.ts';
import { go } from './main.ts';
import { myPub, pubOn, reportItem } from './public.ts';
import { emblem, rankOf } from './rank.ts';
import { render } from './render.ts';
import { startSession } from './session.ts';
import { activeDuel, cleanStr } from './social.ts';
import { BADGES } from './stats.ts';
import { buzz, closeSheet, ic, openChoices, showSheet, toast } from './ui.ts';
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
export function commentsHTML(e, c, me) {
  const list = commentsOf(e.id, c), open = UI.cmOpen === e.id, mine = e.user_id === me;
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
export async function sendComment(id) {
  const f = document.querySelector(`.cm-form[data-cm="${id}"]`), inp: any = f?.querySelector('.cm-in');
  const body = String(inp?.value || '').replace(/\s+/g, ' ').replace(/[<>]/g, '').trim().slice(0, CM_MAX);
  if (!body) { inp?.focus(); return; }
  const c = cloudCache(), me = cloudUser()?.id;
  if (!c || !me) return;
  const ev = [...c.feed, ...(c.gfeed || [])].find((e) => e.id === id);
  const tmp = { id: -Date.now(), event_id: id, user_id: me, to_user: ev?.user_id || me, body, created_at: new Date().toISOString() };
  const o = cloudState(); o.cache.comments = [tmp, ...(o.cache.comments || [])]; cloudPut(o);
  UI.cmOpen = id; render(); buzz(10);
  try {
    const nid = await cloudRpc('add_comment', { p_event: id, p_body: body });
    const o2 = cloudState(); o2.cache.comments = (o2.cache.comments || []).map((x) => (x.id === tmp.id ? { ...x, id: +nid || x.id } : x)); cloudPut(o2);
  } catch (e) {
    const o2 = cloudState(); o2.cache.comments = (o2.cache.comments || []).filter((x) => x.id !== tmp.id); cloudPut(o2);
    render(); toast(e.code === 'too_many' ? 'Beaucoup de commentaires aujourd\'hui : reprends demain' : cloudMsg(e));
  }
}

/* ---------- Visuel d'une séance : silhouettes face et dos, muscles travaillés en couleur ---------- */
export function workedFigure(groups) {
  const cols = { f: {}, b: {} };
  for (const g of groups) { const m = MUSCLES[g]; if (!m) continue; for (const v of ['f', 'b']) for (const z of m[v] || []) cols[v][z] = muscleColor(g); }
  if (!Object.keys(cols.f).length && !Object.keys(cols.b).length) return '';
  return `<div class="am-fig" aria-hidden="true">${bodySvg('f', cols.f)}${bodySvg('b', cols.b)}</div>`;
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
  const d = e.data || {}, mine = e.user_id === me, who = mine ? 'Tu' : esc(nameOf(e.user_id, c));
  // rang : nouveau niveau de force (lv) ou ancienne promotion de rang (lp, avant la v0.9.55)
  const lv = friendLv(d.lv), old = rankOf(+d.lp || 0);
  const art = e.kind === 'rank' ? (lv != null ? emblem(lv, 54) : emblem(old.t, 54)) : `<span class="am-mo-fl">${ic('flame')}</span>`;
  const txt = e.kind === 'rank' ? (lv != null ? `${who} ${mine ? 'passes' : 'passe'} ${esc(lvLabel(lv))} en force` : `${who} ${mine ? 'passes' : 'passe'} ${esc(old.label)}`) : `${who} ${mine ? 'enchaînes' : 'enchaîne'} ${d.s | 0} semaines d'affilée`;
  return `<article class="card am-post am-moment"><div class="am-mo">${art}<span class="grow"><b>${txt}</b><small>${agoTxt(e.created_at)}</small></span>${mine ? visChip(e) : ''}</div>
    ${reactBar(e, c, me)}${commentsHTML(e, c, me)}</article>`;
}
/** Réactions + bouton commentaire, communs aux séances et aux moments. */
export function reactBar(e, c, me) {
  const mine = e.user_id === me, cheers = c.cheers.filter((x) => x.event_id === e.id), my = cheers.find((x) => x.from_user === me)?.kind;
  // v0.9.48 : réactions en icônes groupées (le nom en bulle d'aide et pour les lecteurs d'écran), commentaires à droite
  const react = Object.entries<any>(CHEERS).map(([k, x]) => {
    const n = cheers.filter((y) => y.kind === k).length, lab = `${x.label}${n ? ` : ${n}` : ''}`;
    return mine ? `<span class="am-rb ${n ? '' : 'zero'}" title="${x.label}" aria-label="${lab}">${ic(x.ic)}${n ? `<small>${n}</small>` : ''}</span>`
      : `<button class="am-rb ${my === k ? 'on' : ''}" data-action="fr-cheer" data-id="${e.id}" data-k="${k}" aria-pressed="${my === k}" title="${x.label}" aria-label="${lab}">${ic(x.ic)}${n ? `<small>${n}</small>` : ''}</button>`;
  }).join('');
  const n = cmCount(e.id, c);
  const said = reactedTxt(cheers, c, me);
  return `<div class="am-foot"><span class="am-rx">${react}</span><button class="am-cm ${UI.cmOpen === e.id ? 'on' : ''}" data-action="cm-open" data-id="${e.id}" aria-label="Commenter${n ? ` (${n} commentaire${n > 1 ? 's' : ''})` : ''}">${ic('chat')}${n ? `${n}` : 'Commenter'}</button></div>
    ${said ? `<div class="am-said">${said}</div>` : ''}`;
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

/* ---------- Fiche ami : régularité, trophées, duel, séance à deux ---------- */
export function friendExtrasHTML(f) {
  const s = f.sum || {}, w = weeksOf(s);
  const reg = w ? `<div class="section-label">Régularité · ${FRIEND_WEEKS} semaines</div>
    <div class="fr-reg" role="img" aria-label="Séances faites sur prévues, semaine par semaine">${[...w.wk].reverse().map((n) => `<i style="--h:${Math.round(Math.min(1, n / w.pw) * 100)}%" class="${n >= w.pw ? 'full' : ''}"></i>`).join('')}</div>
    <p class="small muted fr-reg-l"><span>il y a ${FRIEND_WEEKS} sem.</span><span>cette semaine</span></p>` : '';
  const bl = (Array.isArray(s.bl) ? s.bl : []).map((id) => BADGES.find((b) => b.id === id)).filter(Boolean);
  const tro = bl.length ? `<div class="section-label">Trophées</div><div class="fr-tro">${bl.slice(-8).reverse().map((b) => `<span class="fr-tro-i" title="${esc(b.desc)}"><span class="badge-ic">${ic(b.ic)}</span><small>${esc(b.name)}</small></span>`).join('')}</div>${bl.length > 8 ? `<p class="small muted">et ${bl.length - 8} autre${bl.length > 9 ? 's' : ''}</p>` : ''}` : '';
  const duel = activeDuel();
  return `${reg}${tro}<div class="fr-acts">
    <button class="tinted with-ic" data-action="fr-duel" data-id="${f.id}" ${duel ? 'disabled' : ''}>${ic('swords')}${duel ? 'Duel en cours' : 'Proposer un duel'}</button>
    <button class="tinted with-ic" data-action="duo-open" data-id="${f.id}">${ic('users')}S'entraîner ensemble</button></div>`;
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
  'nt-post': (el) => { closeSheet(); UI.amisTab = 'feed'; UI.cmOpen = +el.dataset.id; UI.feedAll = true; go('friends'); setTimeout(() => document.getElementById(`post-${el.dataset.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 350); },
  'go-home': () => { closeSheet(); go('home'); },
  'cm-open': (el) => { const id = +el.dataset.id; UI.cmOpen = UI.cmOpen === id ? null : id; render(); if (UI.cmOpen) setTimeout(() => (document.querySelector(`.cm-form[data-cm="${id}"] .cm-in`) as any)?.focus(), 60); },
  'cm-send': (el) => sendComment(+el.dataset.id),
  'cm-del': async (el) => {
    const id = +el.dataset.id;
    if (!confirm('Supprimer ce commentaire ?')) return;
    const o = cloudState(), prev = o.cache?.comments || [];
    o.cache.comments = prev.filter((x) => x.id !== id); cloudPut(o); render();
    try { if (id > 0) await cloudRpc('delete_comment', { p_id: id }); } catch (e) { const o2 = cloudState(); o2.cache.comments = prev; cloudPut(o2); render(); toast(cloudMsg(e)); }
  },
  'cm-report': async (el) => {
    const id = +el.dataset.id, x = (cloudCache()?.comments || []).find((y) => y.id === id);
    if (!x || !confirm('Signaler ce commentaire à l\'équipe de Forme ? Il disparaîtra de ton fil.')) return;
    const o = cloudState(); o.cmHidden = [...(o.cmHidden || []), id].slice(-200); cloudPut(o); render();
    try { await reportItem('comment', id, null, `commentaire : ${cleanStr(x.body, 150)}`); toast('Signalé, merci'); } catch (e) { toast(cloudMsg(e)); }
  },
  'post-vis': async (el) => {
    const u = el.dataset.id, c = cloudCache(), me = cloudUser()?.id, e = c?.feed.find((x) => x.user_id === me && x.data?.u === u);
    if (!e) return;
    const order = pubOn() && myPub().pub ? ['a', 'f', 'm', 'p'] : ['a', 'f', 'm'], v = order[(Math.max(0, order.indexOf(visOf(e))) + 1) % order.length];
    const o = cloudState(); o.cache.feed = o.cache.feed.map((x) => (x.id === e.id ? { ...x, data: { ...x.data, v } } : x)); cloudPut(o); render();
    toast(v === 'p' ? 'Publique : visible dans Découvrir et par tes abonnés' : v === 'm' ? 'Visible par toi seul' : v === 'f' ? 'Visible par tes amis seulement' : 'Visible par tes amis et tes clubs');
    try { await cloudRpc('set_event_vis', { p_u: u, p_v: v }); } catch (err) { toast(cloudMsg(err)); }
  },
  'post-do': (el) => {
    const c = cloudCache(), e = c?.feed.find((x) => x.id === +el.dataset.id);
    if (!e || S.active) { if (S.active) toast('Termine d\'abord ta séance en cours'); return; }
    if (!confirm(`Faire « ${e.data?.n || 'cette séance'} » ? Elle ne change pas ton programme ; les charges sont les tiennes.`)) return;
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
try { document.addEventListener('submit', (ev: any) => { const f = ev.target; if (f?.dataset?.cm) { ev.preventDefault(); sendComment(+f.dataset.cm); } }); } catch (e) { /* hors navigateur */ }
