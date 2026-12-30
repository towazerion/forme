import { madeHid, madePub } from './made.ts';
import { meetRead, meets, whenTxt, openMeet, looseInvites, okd, meetFull, meetCut } from './meet.ts';
import { thanks, known } from './moves.ts';
import { dayPlan } from './day.ts';
import { duoOf, duoSay, calm, calmTxt, halted, trainedOn, duoMe } from './duo.ts';
import { inSess } from './pace.ts';
import { pl, tr, getLang } from './i18n.ts';
import { FRIEND_WEEKS, avatar, dropSessionPhoto, feedPhotoPath, loadFeedPhotos, minPerKm, ringSvg, weeksOf } from './amis.ts';
import { has3d, musHex, thumb3d } from './demo3d.ts';
import { HUE } from './fx.ts';
import { obj3 } from './objets.ts';
import { cloudCache, cloudMsg, cloudPut, cloudQueue, cloudRpc, cloudState, cloudUser } from './cloud.ts';
import { $, bodySvg, catalogOf, daysBetween, distT, dk, DU, esc, fmtDate, muscleColor, MUSCLES, newExercise, S, smooth, UI, uid, weekStart, CATALOG, addDays, shortGroup } from './core.ts';
import { ACTIONS_FRIENDS, agoTxt, duelProposals, idleDays, nameOf, shareOn, openFriendChallenges, andList, waitingFor, friendsOnly } from './friends.ts';
import { friendLv, levelForFriends, levelForPublic, lvLabel } from './level.ts';
import { go, goTo } from './main.ts';
import { PUB, isAdult, myPub, pubCache, pubOn, reportItem } from './public.ts';
import { emblem, rankOf } from './rank.ts';
import { render } from './render.ts';
import { startSession } from './session.ts';
import { cleanStr, feedNums, medalSvg, chName, challengeState, social, duelOn, duelStart } from './social.ts';
import { BADGES } from './stats.ts';
import { buzz, closeSheet, ic, openChoices, showSheet, toast, unfold } from './ui.ts';
/* =========================================================
   La vie du fil (v0.9.16) : commentaires, cloche des notifications, fiche ami enrichie,
   séance à deux, « Faire cette séance », moments publiés, visibilité de chaque ligne.
   Serveur : comments / add_comment / delete_comment, nudges.kind = 'duo' / duo_invite,
   data.v + sees_event / set_event_vis (supabase/schema.sql, section v0.9.16).
   ========================================================= */

/* ---------- Visibilité : qui voit une ligne du fil ---------- */
export const VIS = { a: { ic: 'users', label: 'Amis et clubs' }, f: { ic: 'user', label: 'Amis' }, m: { ic: 'lock', label: 'Moi' }, p: { ic: 'eye', label: 'Public' } };   // libellés traduits à l'affichage
export const visOf = (e) => (['a', 'f', 'm', 'p'].includes(e?.data?.v) ? e.data.v : 'a');
/** Visibilité des nouvelles lignes (Réglages › Compte) : amis et clubs, amis seulement, ou public (profil public, v0.9.49). */
export const defaultVis = () => (S.settings.feedVis === 'f' ? 'f' : S.settings.feedVis === 'p' && pubOn() && myPub().pub && isAdult() ? 'p' : 'a');   // v0.10.118 : jamais public en dessous de 18 ans, même si le serveur ne le sait pas encore
/** v0.10.309 · Un envoi à la fois, le dernier choix gagne ; refusé ou sans réseau, la puce revient à ce que les autres voient vraiment (elle disait « Moi » pour une séance restée visible). */
const VIS_JOB: Record<string, { want: string; ok: string }> = {};
export async function sendVis(u: string, v: string, was: string) {
  if (VIS_JOB[u]) { VIS_JOB[u].want = v; return; }
  const j = VIS_JOB[u] = { want: v, ok: was };
  try { while (j.ok !== j.want) { const w = j.want; await cloudRpc('set_event_vis', { p_u: u, p_v: w }); j.ok = w; } }
  catch (err) { const o = cloudState(), me = cloudUser()?.id; if (o.cache) { o.cache.feed = o.cache.feed.map((x) => (x.user_id === me && x.data?.u === u ? { ...x, data: { ...x.data, v: j.ok } } : x)); cloudPut(o); render(); refreshPost(); } toast(cloudMsg(err)); }
  finally { delete VIS_JOB[u]; }
}
export function visChip(e) {
  const v = visOf(e), x = VIS[v];
  return `<button class="am-vis-chip" data-action="post-vis" data-id="${esc(e.data?.u || '')}" aria-label="${tr('Visible par : {x}. Changer', { x: tr(x.label) })}">${ic(x.ic)}${tr(x.label)}</button>`;
}

/* ---------- Commentaires : 140 caractères, amis et clubs seulement, supprimables et signalables ---------- */
export const CM_MAX = 140;
export function commentsOf(id, c = cloudCache()) {
  const o = cloudState(), hidden = new Set<any>(o.cmHidden || []), out = new Set<any>(Array.isArray(o.blocked) ? o.blocked : []);   // v0.10.366 : le mot d'une personne que j'ai bloquée ne se lit nulle part
  return (c?.comments || []).filter((x) => x.event_id === id && !hidden.has(x.id) && !out.has(x.user_id)).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
}
export function commentsHTML(e, c, me, full = false) {   // full : le fil entier et le champ (détail d'une séance)
  const list = commentsOf(e.id, c), open = full || UI.cmOpen === e.id, mine = e.user_id === me;
  const shown = open ? list : list.slice(-1);   // fermé : le dernier seulement (v0.9.48)
  const rows = shown.map((x) => {
    const own = x.user_id === me, who = nameOf(x.user_id, c);
    const btn = own || mine
      ? `<button class="plain cm-x" data-action="cm-del" data-id="${x.id}" aria-label="${tr('Supprimer le commentaire')}">${ic('x')}</button>`
      : `<button class="plain cm-x" data-action="cm-report" data-id="${x.id}" aria-label="${tr('Signaler le commentaire de {x}', { x: esc(who) })}">${ic('flag')}</button>`;
    return `<div class="cm-row">${avatar(x.user_id, who, own)}<p class="grow"><b>${esc(own ? tr('Toi') : who)}</b> ${esc(sayShown(x.body, x.user_id === e.user_id))} <small>${agoTxt(x.created_at)}</small></p>${btn}</div>`;
  }).join('');
  const more = !open && list.length > 1 ? `<button class="plain mini cm-more" data-action="cm-open" data-id="${e.id}">${tr('Voir les {n} commentaires', { n: list.length })}</button>` : '';
  const form = open ? `<form class="cm-form" data-cm="${e.id}"><input class="cm-in" maxlength="${CM_MAX}" value="${esc(UI.cmDraft?.[e.id] || '')}" placeholder="${tr('Un mot pour {x}…', { x: esc(mine ? tr('tes amis') : nameOf(e.user_id, c)) })}" aria-label="${tr('Écrire un commentaire')}" enterkeyhint="send" autocomplete="off">
    <button class="primary cm-send" data-action="cm-send" data-id="${e.id}" aria-label="${tr('Envoyer')}">${ic('send')}</button></form>` : '';
  // un mot tout prêt : au-dessus du champ, ou juste après un bravo
  const say = open ? sayHTML(e, c, me) : UI.justCheer === e.id ? sayHTML(e, c, me, true) : '';
  return rows || more || form || say ? `<div class="cm">${rows}${more}${say}${form}</div>` : '';
}
export const cmCount = (id, c) => commentsOf(id, c).length;
/* v0.10.264 · Phrases prêtes : un geste, trois au plus. Toujours enregistrées en français ; l'app les traduit à l'affichage (elles seules, jamais un texte écrit à la main). */
export const SAY = ['Ce record, bravo !', 'Semaine bouclée, bien joué !', 'Ça fait plaisir de te revoir !', 'Belle sortie !', 'J\'y vais aussi aujourd\'hui !', 'Bien joué !', 'La prochaine, on la fait ensemble ?', 'Merci !', 'Et toi, c\'est quand la prochaine ?', 'Semaine bouclée à deux !', 'Merci à vous !', 'Oui, ça marche !', 'Pas cette fois', 'Tu l\'as senti comment, ce record ?', 'Plus facile que prévu !', 'Dur, mais c\'est passé !'];   // toujours ajouter à la fin : les places comptent
/** Une question attend une réponse, pas un merci. */
export const asks = (s) => String(s || '').includes('?');
/** Ai-je répondu à ce mot ? « Merci Karim ! » ne répond pas à la question de Léa ; un rendez-vous proposé depuis répond à une question, et à « Oui, ça marche ! » (v0.10.286). */
export const answered = (x, c = cloudCache(), me = cloudUser()?.id) => { const t = Date.parse(x.created_at), who = cleanStr(nameOf(x.user_id, c), 20); return (c?.comments || []).some((y) => { if (y.event_id !== x.event_id || y.user_id !== me || Date.parse(y.created_at) < t) return false; const m = asks(x.body) && /^Merci (.{1,60}) !$/.exec(String(y.body || '')); return !m || m[1].includes(who); }) || ((asks(x.body) || yesNo(x.body)) && (c?.nudges || []).some((n) => n.kind === 'duo' && n.from_user === me && n.to_user === x.user_id && Date.parse(n.created_at) >= t)); };
/** « Merci ! », « Merci Léa et Tom ! », « merci beaucoup » : la conversation peut s'arrêter là. « Merci, pas samedi » répond à ma question : elle doit arriver. */
export const isThanks = (s) => { const t = String(s || '').trim(); return /^(?:merci|thanks|thank you)(?!\p{L})(?!.*(?:\s\d|[,;!.…]\s*\p{L}|\s(?:mais|pas|non|plutôt|désolée?|but|not|sorry)(?!\p{L})))[^?]{0,23}$/iu.test(t) || /^Merci [^?!.]{1,20} et [^?!.]{1,20} !$/.test(t); };
/** « Merci à toi ! » sous ma séance, alors que j'ai déjà parlé : c'est fini, rien à renvoyer. */
export const closes = (x, c = cloudCache(), me = cloudUser()?.id) => isThanks(x.body) && (c?.comments || []).some((y) => y.event_id === x.event_id && y.user_id === me && Date.parse(y.created_at) < Date.parse(x.created_at));
/** « Oui, ça marche ! » et « Pas cette fois » répondent sans clore : pas de « Merci » en face. */
export const yesNo = (s) => [SAY[11], SAY[12]].includes(s);
/** v0.10.286 · Les mots qui me répondent sous la séance d'un autre, du plus ancien au plus récent, trois jours au plus après mon geste. L'auteur : après mon bravo ou mon mot.
    Un autre ami : s'il répond à ma question ou en pose une juste après moi ; son « Bien joué ! » est pour l'auteur. on : c'est à moi de répondre (personne d'autre n'a parlé entre nous deux). */
export function toMe(c = cloudCache(), me = cloudUser()?.id) {
  const at = (y) => Date.parse(y.created_at), hid = new Set<any>(cloudState().cmHidden || []), all = (c?.comments || []).filter((y) => !hid.has(y.id)), mine = new Set<any>([...all.filter((y) => y.user_id === me), ...(c?.cheers || []).filter((y) => y.from_user === me)].map((y) => y.event_id)), out: { x: any; e: any; on: boolean }[] = [];
  for (const x of all) {
    if (x.user_id === me || !mine.has(x.event_id) || !known(x.user_id, c)) continue;
    const e = [...(c.feed || []), ...(c.gfeed || [])].find((y) => y.id === x.event_id); if (!e || e.user_id === me || thanksOther(x, e, c, me)) continue;   // « Merci Sofia ! » n'est pas pour moi
    const t = at(x), own = x.user_id === e.user_id, before = all.filter((y) => y.event_id === e.id && at(y) < t).sort((p, q) => at(p) - at(q)), said = before.filter((y) => y.user_id === me).pop();
    const last = Math.max(0, said ? at(said) : 0, ...(own ? cheersOf(e.id, c).filter((y) => y.from_user === me && at(y) < t).map(at) : [])); if (!last || t - last >= 3 * 864e5) continue;
    const q = !!said && asks(said.body) && (own || !SAY.includes(said.body)), on = q || !before.some((y) => y.user_id !== me && y.user_id !== x.user_id && at(y) > last);
    if (!own && (isThanks(x.body) || (SAY.includes(x.body) && !yesNo(x.body)) || !(q || (on && asks(x.body))))) continue;
    out.push({ x, e, on });
  }
  return out.sort((p, q) => at(p.x) - at(q.x));
}
/** Le bouton sous un mot reçu : « Proposer un jour » quand on me propose la prochaine ensemble (sauf si je suis en pause, ou si une proposition est déjà partie), sinon « Répondre ». */
export const replyTo = (x, id, c = cloudCache(), me = cloudUser()?.id) => (x.body === SAY[6] && !calm() && friendsOnly(c).some((f) => f.id === x.user_id) && !meetFull(x.user_id, c, me) ? { btn: tr('Proposer un jour'), act: 'duo-open', d: { id: x.user_id } } : { btn: tr('Répondre'), act: 'post-reply', d: { id: String(id) } }) as { btn: string; act: string; d: Record<string, string> };
/** La question qui attend ma réponse sous cette séance ; jamais celle d'un inconnu du fil public. */
const askedMe = (e, c, me) => (e.user_id === me ? commentsOf(e.id, c).filter((x) => x.user_id !== me && known(x.user_id, c)) : toMe(c, me).filter((y) => y.on && y.e.id === e.id).map((y) => y.x)).filter((x) => asks(x.body) && !answered(x, c, me)).pop();
/** « Combien ? », « Quand ? » : ni oui ni non n'y répond. */
const OPEN = /(?:^|[^\p{L}])(?:comment|combien|quand|où|quoi|qui|pourquoi|quel(?:le)?s?|qu.est|how|what|when|where|who|which|why)(?!\p{L})/iu;
export const sayShown = (s, author = false) => { const t = String(s || ''), m = /^Merci (.{1,50}) !$/.exec(t); return SAY.includes(t) ? tr(t) : m && getLang() !== 'fr' && (m[1].split(' et ').every((n) => Object.values<any>(cloudCache()?.names || {}).some((y) => cleanStr(y, 20) === n)) || (author && m[1].split(' et ').every((n) => /^\p{Lu}/u.test(n)))) ? tr('Merci {x} !', { x: m[1].replace(' et ', ` ${tr('et')} `) }) : t; };
export function sayFor(e, c, me, today = dk(), now = new Date()): string[] {
  const d = e.data || {}, L = [], said = new Set<string>(commentsOf(e.id, c).filter((x) => x.user_id === me).map((x) => x.body)), q = askedMe(e, c, me);
  if (q) return q.body === SAY[13] ? [SAY[14], SAY[15]] : OPEN.test(q.body) ? [] : [SAY[11], SAY[12]];   // v0.10.286 : on m'a posé une question, les phrases y répondent ; une question ouverte s'écrit
  if (e.user_id === me) L.push('Merci !', 'Et toi, c\'est quand la prochaine ?');
  else {
    const f = (c?.friends || []).find((x) => x.id === e.user_id && x.status === 'friend'); if (!f) return [];
    const w = weeksOf(f.sum, today), day = dk(new Date(e.created_at)), rec = recOf(d).length > 0;
    if (backAgain(e, f, c, today)) L.push(SAY[2]);
    if (rec) L.push(SAY[0], SAY[13]);
    if (w && w.wk[0] >= w.pw && f.sum?.last === day) L.push(SAY[1]);
    if (e.kind === 'cardio') L.push(SAY[3]);
    if (day === today && now.getHours() < 20 && !calm(today) && !trainedOn(today) && ['go', 'late'].includes(dayPlan(today)?.k || '')) L.push(SAY[4]);   // « J'y vais aussi aujourd'hui ! », pas à 21 h
    if (!rec) L.push(SAY[5]);
    if (!calm(today)) L.push(SAY[6]);
  }
  return L.filter((x) => !said.has(x)).slice(0, 3);
}
/** v0.10.286 · Cette séance est-elle un retour, après dix jours ou plus ? Un sport noté ou une séance gardée pour soi compte dans ses semaines sans passer par le fil : là, la personne n'était pas partie. */
export function backAgain(e, f, c = cloudCache(), today = dk()) {
  const w = weeksOf(f?.sum, today); if (!w || !['session', 'cardio'].includes(e?.kind)) return false;
  const D = [...new Set<string>((c?.feed || []).filter((x) => x.user_id === e.user_id && ['session', 'cardio'].includes(x.kind)).map((x) => dk(new Date(x.created_at))))], k = dk(new Date(e.created_at)), p = D.filter((x) => x < k).sort().pop(), at = (x) => Math.max(0, Math.round(daysBetween(weekStart(x), weekStart(today)) / 7));
  if (!p) return w.wk[at(k) + 1] === 0 && w.wk[at(k) + 2] === 0 && w.wk.slice(at(k) + 3).some((n) => n > 0);   // sa séance d'avant n'est plus dans le fil : deux semaines vides
  // onze jours entre un mardi et un samedi, à deux séances par semaine : aucune semaine manquée, elle n'était pas partie
  const kept = [...Array(at(p) - at(k) + 1)].every((_, i) => (w.wk[at(k) + i] || 0) + (i ? 0 : daysBetween(k, addDays(weekStart(k), 6))) >= w.pw);
  return daysBetween(p, k) >= 10 && !kept && w.wk.slice(at(k), at(p) + 1).reduce((t, n) => t + n, 0) <= D.filter((x) => x >= weekStart(p) && x <= addDays(weekStart(k), 6)).length;
}
const sayHTML = (e, c, me, ask = false) => { const L = sayFor(e, c, me); return L.length ? `<div class="cm-say">${ask ? `<small>${tr('Un mot avec ?')}</small>` : ''}${L.map((t) => `<button class="chip" data-action="cm-quick" data-id="${e.id}" data-t="${esc(t)}">${esc(tr(t))}</button>`).join('')}</div>` : ''; };
export async function sendComment(id, form = null, text = '') {
  const f = form || document.querySelector(`.cm-form[data-cm="${id}"]`), inp: any = f?.querySelector('.cm-in');
  const body = String(text || inp?.value || '').replace(/\s+/g, ' ').replace(/[<>]/g, '').trim().slice(0, CM_MAX);
  if (!body) { inp?.focus(); return; }
  const c = cloudCache(), me = cloudUser()?.id;
  if (!c || !me) return;
  const ev = [...c.feed, ...(c.gfeed || [])].find((e) => e.id === id);
  const tmp = { id: -Date.now(), event_id: id, user_id: me, to_user: ev?.user_id || me, body, created_at: new Date().toISOString() };
  const o = cloudState(); o.cache.comments = [tmp, ...(o.cache.comments || [])]; cloudPut(o);
  UI.justCheer = null; if (UI.cmDraft && !text) delete UI.cmDraft[id];
  if (!f?.closest('#sheet') && !text) UI.cmOpen = id;
  render(); refreshPost(); buzz(10);
  try {
    const nid = await cloudRpc('add_comment', { p_event: id, p_body: body });
    const o2 = cloudState(); o2.cache.comments = (o2.cache.comments || []).map((x) => (x.id === tmp.id ? { ...x, id: +nid || x.id } : x)); cloudPut(o2);
  } catch (e) {
    const o2 = cloudState(); o2.cache.comments = (o2.cache.comments || []).filter((x) => x.id !== tmp.id); cloudPut(o2);
    if (!text) UI.cmDraft = { ...UI.cmDraft, [id]: body };   // v0.10.309 : pas parti (réseau, refus) : le texte revient dans le champ, il n'est plus à retaper
    render(); refreshPost(); toast(e.code === 'too_many' ? tr('Beaucoup de commentaires aujourd\'hui : reprends demain') : cloudMsg(e));
  }
}

/* ---------- Visuel d'une séance : silhouettes face et dos, muscles travaillés en couleur ---------- */
export function workedFigure(groups) {
  const cols = { f: {}, b: {} };
  for (const g of groups) { const m = MUSCLES[g]; if (!m) continue; for (const v of ['f', 'b']) for (const z of m[v] || []) cols[v][z] = muscleColor(g); }
  if (!Object.keys(cols.f).length && !Object.keys(cols.b).length) return '';
  return `<span class="am-fig" aria-hidden="true">${bodySvg('f', cols.f)}${bodySvg('b', cols.b)}</span>`;
}

/** v0.10.365 · L'exercice qui illustre une séance : celui du record, sinon le premier que le mannequin sait faire. Lu dans ce qui est déjà partagé, rien de plus. */
export function postEx(d): string {
  const L = exOf(d).filter((n) => catalogOf(n) && has3d(n)), r = recOf(d).map((n) => wholeEx(cleanStr(n, 32).trim()));
  return L.find((n) => r.includes(n)) || L[0] || '';
}
const CARDIO_OBJ: [RegExp, string][] = [[/v[ée]lo|spinning|bik/i, 'velo'], [/corde/i, 'corde'], [/foot|basket|tennis|volley|hand|rugby|padel|ballon/i, 'ballon']];
/** L'image d'une séance : le mannequin, l'objet du cardio, sinon les muscles, sinon des haltères : une séance dont les exercices sont tus ne se remarque pas. */
export function postArt(e): { html: string; hex: string } {
  const d = e.data || {}, n = e.kind === 'cardio' ? '' : postEx(d), g = groupsOf(d);
  if (e.kind === 'cardio') return { html: obj3((CARDIO_OBJ.find(([r]) => r.test(String(d.n || ''))) || [0, 'course'])[1] as string), hex: HUE.calves[0] };
  if (n) return { html: thumb3d(n, 'xl'), hex: musHex(n) };
  return g.length && workedFigure(g) ? { html: workedFigure(g), hex: HUE[MUSCLES[g.find((x) => MUSCLES[x])!]?.c]?.[0] || HUE.quads[0] } : { html: obj3('halteres'), hex: HUE.quads[0] };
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
  const d = e.data || {}, mine = e.user_id === me, who = esc(nameOf(e.user_id, c)), cheers = cheersOf(e.id, c);
  // rang : nouveau niveau de force (lv) ou ancienne promotion de rang (lp, avant la v0.9.55)
  const lv = friendLv(d.lv), old = rankOf(+d.lp || 0);
  const art = e.kind === 'rank' ? (lv != null ? emblem(lv, 40) : emblem(old.t, 40)) : `<span class="am-mo-fl">${ic('flame')}</span>`;
  const l = esc(tr(lv != null ? lvLabel(lv) : old.label)), n = d.s | 0;
  const txt = e.kind === 'rank' ? (lv != null ? (mine ? tr('Tu passes {l} en force', { l }) : tr('{x} passe {l} en force', { x: who, l })) : (mine ? tr('Tu passes {l}', { l }) : tr('{x} passe {l}', { x: who, l })))
    : mine ? tr('Tu enchaînes {n} semaines d\'affilée', { n }) : tr('{x} enchaîne {n} semaines d\'affilée', { x: who, n });
  // v0.9.83 : une ligne, un petit Bravo
  return `<article class="card am-post am-moment" id="post-${e.id}"><div class="am-mo">${art}<span class="grow"><b>${txt}</b><small>${agoTxt(e.created_at)}</small></span>${mine ? visChip(e) : ''}${bravoBtn(e, cheers, me, true, c)}</div>${cheers.some((x) => x.from_user !== me) ? bravoWho(e, cheers, c, me) : ''}
    ${commentsHTML(e, c, me)}</article>`;
}

/* ---------- Bravo (v0.9.83) : un seul geste. Le serveur garde trois sortes de réaction (bravo, force, feu) :
   les anciennes comptent comme un bravo, et toucher le bouton retire la mienne quelle qu'elle soit.
   v0.9.84 : on peut aussi se dire bravo à soi-même (cheer, supabase/schema.sql). ---------- */
export const cheersOf = (id, c) => (c?.cheers || []).filter((x) => x.event_id === id);
/** v0.10.287 · à qui va le bravo, pour le lecteur d'écran (trois « Dire bravo » de suite dans le fil). */
export const bravoLabel = (e, my, me, c = cloudCache()) => (e.user_id === me ? tr(my ? 'Retirer ton bravo' : 'Dire bravo') : tr(my ? 'Retirer ton bravo à {x}' : 'Dire bravo à {x}', { x: esc(nameOf(e.user_id, c)) }));
export function bravoBtn(e, cheers, me, small = false, c = cloudCache()) {
  const my = cheers.find((x) => x.from_user === me)?.kind, n = cheers.length;
  return `<button class="am-bravo${my ? ' on' : ''}${small ? ' sm' : ''}" data-action="fr-cheer" data-id="${e.id}" data-k="${my || 'bravo'}" aria-pressed="${!!my}"
    aria-label="${bravoLabel(e, my, me, c)}${n ? ` ${tr(pl(n) ? '({n} bravos)' : '({n} bravo)', { n })}` : ''}">${ic('thumb')}${small && n ? n : tr('Bravo')}</button>`;
}
/** Qui a dit bravo, dans l'ordre de la liste : trois ronds au plus. */
export function bravoStack(cheers, c, me) {
  const ids = bravoOrder(cheers, c, me).map((x) => x.from_user).slice(0, 3);
  return ids.length ? `<span class="am-stack" aria-hidden="true">${ids.map((id) => avatar(id, nameOf(id, c), id === me)).join('')}</span>` : '';
}
/** « Toi, Tom et Samir », « Léa t'a dit bravo », « Félicite Tom en premier ». */
export function bravoTxt(cheers, c, me, owner) {
  const others = [...new Set<any>(bravoOrder(cheers, c, me).filter((x) => x.from_user !== me).map((x) => nameOf(x.from_user, c)))], mine = cheers.some((x) => x.from_user === me);
  const cut = (l) => (l.length > 3 ? [l[0], l[1], tr('{n} autres', { n: l.length - 2 })] : l);
  const join = (l) => (l.length > 1 ? tr('{a} et {b}', { a: l.slice(0, -1).join(', '), b: l[l.length - 1] }) : l[0] || '');
  if (owner === me && !mine) return others.length ? tr(others.length > 1 ? '{x} t\'ont dit bravo' : '{x} t\'a dit bravo', { x: esc(join(cut(others))) }) : '';
  const l = [...(mine ? [tr('Toi')] : []), ...others];
  return l.length ? esc(join(cut(l))) : tr('Félicite {x} en premier', { x: esc(nameOf(owner, c)) });
}
/** v0.10.345 · qui a dit bravo : sa propre ligne, noms entiers (à côté du bouton, ils étaient coupés) ; elle ouvre la liste. */
const bravoWho = (e, cheers, c, me) => `<button class="am-who" data-action="bravo-list" data-id="${e.id}">${bravoStack(cheers, c, me)}<span class="grow">${bravoTxt(cheers, c, me, e.user_id)}</span>${ic('chevR', 'chev')}</button>`;
/** Moi, puis mes amis, puis les autres ; dans chaque groupe, du premier bravo au dernier. Une personne, une ligne. */
export function bravoOrder(cheers, c, me): any[] {
  const am = new Set<any>(friendsOnly(c).map((f) => f.id)), rk = (x) => (x.from_user === me ? 0 : am.has(x.from_user) ? 1 : 2), seen = new Set<any>();
  return [...cheers].sort((x, y) => rk(x) - rk(y) || Date.parse(x.created_at) - Date.parse(y.created_at)).filter((x) => !seen.has(x.from_user) && seen.add(x.from_user));
}
export const BRAVO_MAX = 10;
export function bravoListHTML(e, c, me) {
  const all = bravoOrder(cheersOf(e.id, c), c, me), am = new Set<any>(friendsOnly(c).map((f) => f.id)), rest = all.length - BRAVO_MAX;
  return `<div class="card bw-list">${all.slice(0, BRAVO_MAX).map((x) => { const n = nameOf(x.from_user, c), mine = x.from_user === me, ami = am.has(x.from_user), in_ = `${avatar(x.from_user, n, mine)}<span class="grow"><b>${esc(n)}</b><small>${ami ? `${tr('Ami')} · ` : ''}${agoTxt(x.created_at)}</small></span>`;
    return ami ? `<button class="bw-row" data-action="fr-open" data-id="${esc(x.from_user)}">${in_}${ic('chevR', 'chev')}</button>` : `<div class="bw-row">${in_}</div>`; }).join('')}</div>${rest > 0 ? `<p class="small muted center">${tr(pl(rest) ? 'et {n} autres' : 'et {n} autre', { n: rest })}</p>` : ''}`;
}
function openBravos(id) {
  const f = findPost(id), me = cloudUser()?.id, n = f ? bravoOrder(cheersOf(id, f.c), f.c, me).length : 0; if (!n || !me) return;
  $('#sheet-title').textContent = tr(pl(n) ? '{n} bravos' : '{n} bravo', { n });
  $('#sheet-body').innerHTML = bravoListHTML(f.e, f.c, me); showSheet();
}
/** v0.10.366 · « La faire » : la séance d'un autre, jamais proposée à quelqu'un de malade, en pause ou enceinte ; elle reste dans le détail. */
const canRedo = (e, me) => e.kind === 'session' && e.user_id !== me && exOf(e.data).length > 0 && !calm();
/** Pied d'une séance : Bravo, qui l'a dit, commentaires. */
export function reactBar(e, c, me) {
  const cheers = cheersOf(e.id, c), n = cmCount(e.id, c), txt = !cheers.length && (UI.allBravo || Date.now() - Date.parse(e.created_at) > 864e5) ? '' : bravoTxt(cheers, c, me, e.user_id);   // « Félicite Julie en premier » : le jour même, pas six jours après, ni sous un « Bravo à tous »
  const last = UI.cmOpen === e.id || UI.justCheer === e.id || e.kind === 'challenge' ? null : commentsOf(e.id, c).filter((x) => x.user_id === me || x.user_id === e.user_id || known(x.user_id, c)).pop(), go = canRedo(e, me);   // v0.10.365 : les boutons sous l'image, puis qui a dit bravo, puis le dernier mot
  return `<div class="am-foot">${bravoBtn(e, cheers, me, false, c)}
    <button class="am-cm${UI.cmOpen === e.id ? ' on' : ''}${go ? ' ico' : ''}" data-action="cm-open" data-id="${e.id}" aria-label="${n ? tr(pl(n) ? '{n} commentaires, commenter' : '{n} commentaire, commenter', { n }) : tr('Commenter')}">${ic('chat')}<span>${n ? tr(pl(n) ? '{n} commentaires' : '{n} commentaire', { n }) : tr('Commenter')}</span>${go && n ? `<b aria-hidden="true">${n}</b>` : ''}</button>${go ? `<button class="am-do" data-action="post-do" data-id="${e.id}">${ic('play')}${tr('La faire')}</button>` : ''}</div>${cheers.length ? bravoWho(e, cheers, c, me) : txt ? `<p class="am-said">${txt}</p>` : ''}
    ${last ? `<button class="am-last" data-action="cm-open" data-id="${e.id}"><b>${esc(last.user_id === me ? tr('Toi') : nameOf(last.user_id, c))}</b> ${esc(sayShown(last.body, last.user_id === e.user_id))}</button>` : ''}`;
}

/* ---------- Détail d'une séance (v0.9.83) : ouvert en touchant une carte du fil ---------- */
/** « Aujourd'hui », « Hier », « Mardi », puis la date. */
export function dayOf(iso, today = dk()) {
  const k = dk(new Date(iso)), n = daysBetween(k, today);
  if (n <= 0) return tr('Aujourd\'hui');
  if (n === 1) return tr('Hier');
  const w = fmtDate(k, n < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long' });
  return w.charAt(0).toUpperCase() + w.slice(1);
}
/** Les noms voyagent coupés à 32 caractères : l'exercice entier du catalogue. v0.10.286 : à l'écran aussi (« Planche sur les genoux (secondes », jamais traduit). */
export const wholeEx = (n: string) => { if (n.length < 30) return n; const all: string[] = Object.values<any>(CATALOG).flat().map((c) => c[0]); return all.includes(n) ? n : all.find((c) => cleanStr(c, 32).trim() === n) || n; };
/** Coupé, ce nom convient à deux exercices, avec haltère ou au poids du corps : à l'écran, seulement ce qui est sûr. */
export const TWIN: Record<string, string> = { 'Soulevé de terre roumain une jam': 'Soulevé de terre roumain une jambe' };
export const exOf = (d) => (Array.isArray(d?.ex) ? d.ex : []).filter((x) => typeof x === 'string').map((x) => cleanStr(x, 32).trim()).filter(Boolean).slice(0, 10).map((x) => TWIN[x] || wholeEx(x));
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
  const big = cardio ? [['Durée', `${v.min} min`], ...(v.km ? [['Distance', distT(v.km)], ['Allure', `${minPerKm(v.min, v.km)} /${DU()}`]] : [])]
    : [['Durée', `${v.min} min`], ...(v.sets ? [['Séries', v.sets]] : []), ...(ex.length ? [['Exercices', ex.length]] : []), ...(v.rec ? [['Records', v.rec]] : [])];
  const isRec = (n) => rn.some((r) => cleanStr(r, 32).trim() === cleanStr(n, 32).trim());
  const n = cheers.length;
  return `<div class="pd" data-post="${e.id}">
    <div class="am-post-h">${avatar(e.user_id, who, mine)}<span class="grow"><b>${mine ? tr('Toi') : esc(who)}</b><small>${tr('{d} à {t}', { d: dayOf(e.created_at), t: hm })} · ${tr(cardio ? 'Cardio' : 'Musculation')}</small></span>${mine && d.u ? visChip(e) : ''}</div>
    <h2 class="pd-t">${esc(tr(cleanStr(d.n, 40) || (cardio ? 'Cardio' : 'Séance')))}</h2>
    <div class="pd-big">${big.map(([l, x]) => `<div class="${l === 'Records' && +x ? 'rec' : ''}"><small>${tr(l)}</small><b>${esc(String(x))}</b></div>`).join('')}</div>
    ${groups.length ? `<div class="pd-mus">${workedFigure(groups)}<div class="pd-chips">${[...new Set<any>(groups.map(shortGroup))].map((g) => `<span>${esc(tr(g))}</span>`).join('')}</div></div>` : ''}
    ${d.ph && !pub ? `<div class="am-photo" data-ph="${esc(feedPhotoPath(e.user_id, d.u))}" role="img" aria-label="${tr('Photo de la séance')}"></div>` : ''}
    ${mine && d.u && !pub ? (d.ph ? `<button class="plain mini pd-ph-del" data-action="post-photo-del" data-id="${e.id}">${tr('Retirer la photo')}</button>`
      : `<label class="tinted block with-ic pd-ph-add">${ic('camera')}${tr('Ajouter une photo')}<input type="file" accept="image/*" id="post-photo-file" data-id="${e.id}" hidden></label>`) : ''}
    ${ex.length ? `<div class="section-label">${tr('Exercices')}</div><div class="card pd-ex">${ex.map((x, i) => `<div><span class="grow">${esc(tr(x))}</span>${isRec(x) ? `<span class="pd-rec">${tr('Record')}</span>` : ''}${+es[i] ? `<small>${tr(pl(+es[i]) ? '{n} séries' : '{n} série', { n: +es[i] })}</small>` : ''}</div>`).join('')}</div>` : ''}
    ${cardio ? '' : `<p class="small muted pd-note">${tr('Les charges ne sont jamais partagées.')}</p>`}
    ${!mine && e.kind === 'session' && ex.length ? `<button class="primary block with-ic" data-action="post-do" data-id="${e.id}">${ic('play')}${tr('Faire cette séance, avec mes charges')}</button>` : ''}
    <div class="section-label">${n ? tr(pl(n) ? '{n} bravos' : '{n} bravo', { n }) : tr('Bravos')}</div>
    <div class="card pd-bravo">${n ? bravoWho(e, cheers, c, me) : `<span class="grow">${bravoTxt(cheers, c, me, e.user_id) || tr('Pas encore de bravo')}</span>`}${bravoBtn(e, cheers, me, false, c)}</div>
    <div class="section-label">${tr('Commentaires')}</div>
    <div class="card pd-cm">${commentsHTML(e, c, me, true)}</div>
    ${mine && d.u ? `<button class="plain block" data-action="fr-unpost" data-id="${esc(d.u)}">${tr('Retirer du fil')}</button>` : ''}
    ${pub && !mine ? `<button class="plain block" data-action="pub-report" data-k="post" data-id="${e.id}">${tr('Signaler cette séance')}</button>` : ''}
  </div>`;
}
export function openPost(id, refresh = false) {
  const f = findPost(id), me = cloudUser()?.id;
  if (!f || !me || !['session', 'cardio'].includes(f.e.kind)) return false;
  if (!refresh) $('#sheet-title').textContent = tr(f.e.kind === 'cardio' ? 'Cardio' : 'Séance');
  $('#sheet-body').innerHTML = postDetailHTML(f.e, f.c, me, f.pub);
  if (!refresh) showSheet();
  loadFeedPhotos($('#sheet-body'));
  return true;
}
/** Après un bravo ou un commentaire : le détail ouvert se met à jour. */
/** v0.10.157 · photo ajoutée ou retirée : notée dans le cache enregistré (cloudCache() en relit une copie, la changer ne servait à rien). */
export function setPostPhoto(p, v) {
  p.e.data.ph = v;
  if (p.pub) return;
  const o = cloudState(), id = p.e.id, fix = (L) => (Array.isArray(L) ? L.map((x) => (x?.id === id && x.data ? { ...x, data: { ...x.data, ph: v } } : x)) : L);
  if (o.cache) { o.cache.feed = fix(o.cache.feed); o.cache.gfeed = fix(o.cache.gfeed); cloudPut(o); }
}
export function refreshPost() {
  const box: any = document.querySelector?.('#sheet-body .pd[data-post]');
  if (box && !$('#sheet')?.hidden) openPost(+box.dataset.post, true);
}
/** « … » d'une carte : ce qui n'a pas sa place sur la carte. */
export function openPostMenu(id) {
  const f = findPost(id), me = cloudUser()?.id;
  if (!f || !me) return;
  const e = f.e, d = e.data || {}, mine = e.user_id === me, items = [];
  if (['session', 'cardio'].includes(e.kind)) items.push({ action: 'post-open', data: { id }, html: `<b>${tr('Voir la séance')}</b>` });
  if (!mine && e.kind === 'session' && exOf(d).length) items.push({ action: 'post-do', data: { id }, html: `<b>${tr('Faire cette séance')}</b><br><span class="small muted">${tr('avec tes charges, sans changer ton programme')}</span>` });
  if (mine && d.u) items.push({ action: 'fr-unpost', data: { id: d.u }, html: `<b>${tr('Retirer du fil')}</b>` });
  if (f.pub && !mine) items.push({ action: 'pub-report', data: { k: 'post', id }, html: `<b>${tr('Signaler')}</b>` });
  openChoices(cleanStr(d.n, 40) || tr('Séance'), items);
}

/* ---------- « Faire cette séance » et séance à deux ---------- */
/** Séance hors programme à partir de noms d'exercices : mes charges connues, sinon celles du catalogue. */
export function startNamed(name, names) {
  const ex = (Array.isArray(names) ? names : []).map((n) => wholeEx(cleanStr(n, 60))).filter(Boolean).slice(0, 10).map((n) => newExercise(n));
  if (!ex.length) { toast(tr('Pas d\'exercices à reprendre')); return false; }
  startSession(null, { tpl: { id: `x-${uid()}`, name: cleanStr(name, 40) || 'Séance', exercises: ex } });
  return true;
}
/** Ce que j'envoie pour « On s'entraîne ensemble ? » : le nom de la séance et ses exercices, jamais les charges, ni (v0.10.313) les exercices choisis pour la santé dans une séance sur mesure gardée. */
export function duoData(t) {
  const hid = madeHid(t); return { n: cleanStr(madePub(t, hid, t), 40), ex: t.exercises.filter((x) => !hid.includes(x.name)).map((x) => cleanStr(x.name, 32)).slice(0, 8) };
}
export function duoInvites(c = cloudCache(), me = cloudUser()?.id) {
  return (c?.nudges || []).filter((n) => n.kind === 'duo' && n.to_user === me && Date.now() - Date.parse(n.created_at) < 36 * 3600e3);
}
/* ---------- Fiche ami (v0.9.83) : série à deux, totaux, dernières séances, trophées ---------- */
export function friendActsHTML(f) {
  const s0 = duelStart(), duel = duelOn(s0, addDays(s0, 6));
  return `<div class="fr-acts">
    <button class="primary with-ic" data-action="duo-open" data-id="${f.id}">${ic('users')}${tr('Rendez-vous')}</button>
    <button class="tinted with-ic" data-action="fr-duel" data-id="${f.id}" ${duel ? 'disabled' : ''}>${ic('swords')}${tr(duel ? (duel.s > dk() ? 'Duel prévu' : 'Duel en cours') : 'Duel')}</button></div>`;
}
/** Série à deux : les deux dernières lignes de semaines côte à côte (vert bouclée, orange en partie, gris rien). */
export function duoCardHTML(f) {
  const theirs = weeksOf(f.sum), mine = duoMe();
  if (!theirs) return '';
  const d = duoOf(f), [, say, warn] = duoSay(d, f), hush = calm() && d.a > 0;
  const cells = (w) => [...Array(FRIEND_WEEKS)].map((_, i) => +w.wk[FRIEND_WEEKS - 1 - i] || 0).map((n) => `<i class="${n >= w.pw ? 'y' : n > 0 ? 'p' : ''}"></i>`).join('');   // toujours 10 cases
  const done = theirs.wk.filter((n) => n >= theirs.pw).length;
  // v0.10.365 : vous deux, face à face ; les dix semaines se déplient
  const side = (id, n, me) => { const [k, g] = me ? d.me : d.them; return `<span class="fd-s${g > 0 && k >= g ? ' full' : ''}"><span class="am-fr-av">${ringSvg(g > 0 && !(me && hush) ? k / g : 0)}${avatar(id, n, me)}</span><b>${me ? tr('Toi') : esc(n)}</b><small>${me && hush ? (d.me[0] || halted() ? calmTxt(d.me[0]) : '&nbsp;') : `${k} / ${g}`}</small></span>`; };
  return `<div class="card fd${warn ? ' warn' : ''}"><p class="fd-t">${tr('Cette semaine')}</p>
    <div class="fd-duo">${side(cloudUser()?.id, 'Toi', true)}<span class="fd-mid"><b>${ic('flame')}${d.n}</b><small>${tr(pl(d.n) ? 'semaines à deux' : 'semaine à deux')}</small></span>${side(f.id, f.name, false)}</div>
    ${d.n && !d.now && !d.lost && !warn ? '' : `<p class="small fd-say${warn ? ' am-warn' : ' muted'}">${say}</p>`}
    <details class="fd-more"><summary>${tr('Vos {n} dernières semaines', { n: FRIEND_WEEKS })}${ic('chevR', 'chev')}</summary>
    <div class="fd-grid" role="img" aria-label="${tr(pl(done) ? '{x} a bouclé {n} semaines sur {t}' : '{x} a bouclé {n} semaine sur {t}', { x: esc(f.name), n: done, t: FRIEND_WEEKS })}"><span>${esc(f.name)}</span>${cells(theirs)}<span>${tr('Toi')}</span>${cells(mine)}</div>
    <p class="fd-l small muted"><span>${tr('il y a {n} sem.', { n: FRIEND_WEEKS })}</span><span>${tr('cette semaine')}</span></p>
    <p class="fd-key small muted"><span><i class="y"></i>${tr('bouclée')}</span><span><i class="p"></i>${tr('en partie')}</span><span><i></i>${tr('rien')}</span></p></details>
  </div>`;
}
export function friendExtrasHTML(f, c = cloudCache()) {
  const s = f.sum || {};
  const last = (c?.feed || []).filter((e) => e.user_id === f.id && ['session', 'cardio'].includes(e.kind)).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 3);
  // v0.10.365 · sa dernière séance en grand, prête à refaire ; les deux d'avant sur une ligne
  const name = (e) => esc(tr(cleanStr(e.data?.n, 40) || (e.kind === 'cardio' ? 'Cardio' : 'Séance')));
  const say = (e) => { const v = feedNums(e.data); return `${dayOf(e.created_at)} · ${v.min} min${e.kind === 'session' ? !v.sets ? '' : ` · ${tr(pl(v.sets) ? '{n} séries' : '{n} série', { n: v.sets })}` : v.km ? ` · ${distT(v.km)}` : ''}`; };
  const e0 = last[0], A = e0 ? postArt(e0) : null;
  const big = e0 ? `<div class="card am-post fr-top"><button class="am-open${A!.html ? ' vis' : ''}"${A!.html ? ` style="--c:${A!.hex}"` : ''} data-action="post-open" data-id="${e0.id}">${A!.html ? `<span class="am-art">${A!.html}</span>` : ''}<span class="am-cap"><span class="am-t">${name(e0)}</span><small class="am-st">${say(e0)}</small></span></button>
    ${canRedo(e0, cloudUser()?.id) ? `<button class="tinted block with-ic" data-action="post-do" data-id="${e0.id}">${ic('play')}${tr('La faire')}</button>` : ''}</div>` : '';
  const recent = last.length ? `<div class="section-label">${tr('Sa dernière séance')}</div>${big}${last.length > 1 ? `<div class="card fr-last">${last.slice(1).map((e) => `<button data-action="post-open" data-id="${e.id}"><span class="grow"><b>${name(e)}</b><small>${say(e)}</small></span>${feedNums(e.data).rec ? `<span class="pd-rec">${tr('Record')}</span>` : ''}${ic('chevR', 'chev')}</button>`).join('')}</div>` : ''}` : '';
  // v0.9.87 · médailles des défis (les 12 dernières, envoyées dans le résumé)
  const md = (Array.isArray(s.md) ? s.md : []).filter((m) => m && typeof m === 'object').slice(-12).reverse();
  const meds = md.length ? `<div class="section-label">${tr('Médailles')}</div><div class="medals">${md.map((m) => `<span class="medal-i">${medalSvg(m.k === 'o' ? 'or' : 'fini', String(m.t || 's').slice(0, 1))}<small>${esc(cleanStr(m.n, 40))}</small><i>${tr(m.k === 'o' ? 'Réussi' : 'Terminé')}</i></span>`).join('')}</div>` : '';
  const bl = (Array.isArray(s.bl) ? s.bl : []).map((id) => BADGES.find((b) => b.id === id)).filter(Boolean);
  const tro = bl.length ? `<div class="section-label">${tr('Trophées')}</div><div class="fr-tro">${bl.slice(-8).reverse().map((b) => `<span class="fr-tro-i" title="${esc(tr(b.desc))}"><span class="badge-ic">${ic(b.ic)}</span><small>${esc(tr(b.name))}</small></span>`).join('')}</div>${bl.length > 8 ? `<p class="small muted">${tr(pl(bl.length - 8) ? 'et {n} autres' : 'et {n} autre', { n: bl.length - 8 })}</p>` : ''}` : '';
  return `${recent}${meds}${tro}`;
}
/** v0.10.365 · Trois chiffres sous le nom : la régularité et les records, jamais les charges. */
export function friendNums(f) {
  const s = f.sum; if (!s) return '';
  const n = (x) => Math.max(0, Math.round(+x || 0)), t = (x, one, many) => `<span><b>${n(x)}</b><small>${tr(pl(n(x)) ? many : one)}</small></span>`;
  return `<div class="fr-nums">${t(s.m28, 'séance en 28 j', 'séances en 28 j')}${n(s.ws) > 1 ? t(s.ws, 'semaine d\'affilée', 'semaines d\'affilée') : ''}${t(s.rec, 'record', 'records')}</div>`;
}
/** Ligne sous le nom : niveau et dernière séance. */
export function friendLine(f) {
  const lv = friendLv(f.sum?.lv), idle = idleDays(f);
  const when = idle == null ? tr('pas encore de séance') : idle === 0 ? tr('séance aujourd\'hui') : idle === 1 ? tr('dernière séance hier') : tr('dernière séance il y a {n} jours', { n: idle });
  return [lv != null ? tr(lvLabel(lv)) : '', when].filter(Boolean).join(' · ');
}

/** « Merci Sofia ! » s'adresse à quelqu'un d'autre : tous les mots sont des prénoms, aucun n'est le mien, et une autre personne a réagi. « Merci beaucoup ! » est pour moi. */
function thanksOther(x, e, c, me) {
  const m = /^Merci (?!à vous)(.+) !$/.exec(String(x.body || '')), moi = cleanStr(cloudState().profile?.name, 20), L = m ? m[1].split(' et ') : [];
  if (!m || m[1] === moi || L.includes(moi)) return false;
  const known = new Set(Object.values<any>(c.names || {}).map((n) => cleanStr(n, 20))), autre = (u) => u !== me && u !== e.user_id;
  if (known.has(m[1]) || L.every((n) => known.has(n))) return true;
  return L.every((n) => known.has(n) || /^\p{Lu}/u.test(n)) && (cheersOf(e.id, c).some((y) => autre(y.from_user)) || commentsOf(e.id, c).some((y) => autre(y.user_id)));   // prénom que je ne connais pas
}
/* ---------- Cloche : ce qui m'arrive (réactions, commentaires, relances, propositions) ---------- */
export function notifs(c = cloudCache(), me = cloudUser()?.id) {
  if (!c || !me) return [];
  const out = [], mineEv = new Map<any, any>([...c.feed, ...(c.gfeed || [])].filter((e) => e.user_id === me).map((e) => [e.id, e]));
  const evName = (id) => { const e = mineEv.get(id); return e ? (e.kind === 'rank' ? tr('ton niveau') : e.kind === 'badge' ? tr('ta série') : tr('« {x} »', { x: esc(e.data?.n ? tr(e.data.n) : tr('ta séance')) })) : tr('ta séance'); };
  const b = (x) => `<b>${esc(x)}</b>`;
  // v0.10.264 · ce qui répond : invitation, duel ou défi accepté, défi lancé, ami qui s'est entraîné après mon signe, réponse à mon mot
  for (const x of cloudState().loc || []) {
    const n = b(nameOf(x.u, c)), ch = (c.challenges || []).find((y) => y.id === x.id);
    if (x.k === 'friend') { if (x.id === 'sent') out.push({ at: x.at, ic: 'users', txt: tr('{x} a accepté ton invitation', { x: n }), act: 'fr-open', id: x.u }); }
    else if (x.k === 'noduel') out.push({ at: x.at, ic: 'swords', txt: tr('{x} ne peut pas faire ce duel cette fois', { x: n }), act: 'am-tab', k: 'challenges' });
    else if (ch) out.push({ at: x.at, ic: x.k === 'duel' ? 'swords' : 'flag', txt: x.k === 'duel' ? tr('{x} a accepté ton duel', { x: n }) : tr('{x} a rejoint « {c} »', { x: n, c: esc(chName(ch)) }), act: 'ch-open', id: x.id });
  }
  // v0.10.266 · le résultat d'un duel, pour les deux (réglé le mardi, quand les deux scores sont arrivés)
  for (const d of social().challenges) if (d.t === 'p' && d.md && d.md !== 'rien' && d.e >= addDays(dk(), -10)) {
    const st = challengeState(d) as any, oid = d.mine ? d.x : Object.keys(d.peers || {})[0]; if (st.alone || !oid || (calm() && !st.won)) continue;
    out.push({ at: d.mdAt || new Date(`${addDays(d.e, 2)}T00:00`).toISOString(), ic: 'swords', txt: tr(st.perfect ? 'Duel avec {x} : 100 % chacun, match parfait' : 'Duel avec {x} : {a} % pour toi, {o} % en face', { x: b(nameOf(oid, c)), a: st.v, o: st.other }), act: 'ch-open', id: d.id });
  }
  for (const x of openFriendChallenges(c, me)) out.push({ at: x.created_at, ic: 'flag', txt: tr('{x} a lancé « {c} »', { x: b(nameOf(x.owner, c)), c: esc(chName(x)) }), act: 'am-tab', k: 'challenges', ...(calm() ? {} : { btn: tr('Rejoindre'), bact: 'fr-join', bid: x.id }) });
  const evs = (u) => c.feed.filter((e) => e.user_id === u && ['session', 'cardio'].includes(e.kind)).sort((p, q) => Date.parse(p.created_at) - Date.parse(q.created_at)), saw = new Set();
  for (const n of c.nudges.filter((y) => y.from_user === me && (y.kind || 'nudge') === 'nudge')) {
    const t = Date.parse(n.created_at), e = evs(n.to_user).find((y) => Date.parse(y.created_at) > t); if (!e || Date.parse(e.created_at) - t > 30 * 864e5 || saw.has(e.id)) continue;   // v0.10.286 : la première séance après le signe, un mois au plus (qui a décroché le lit le jour où il revient)
    saw.add(e.id); const did = cheersOf(e.id, c).some((y) => y.from_user === me);
    out.push({ at: e.created_at, ic: 'check', txt: tr('{x} a fait sa séance après ton signe', { x: b(nameOf(n.to_user, c)) }), act: 'nt-post', id: e.id, ...(did ? {} : { btn: tr('Bravo'), bact: 'fr-cheer', bid: e.id, bk: 'bravo' }) });
  }
  const rep = (m) => ({ btn: m.btn, bact: m.act, bid: m.d.id });
  for (const { x, e, on } of toMe(c, me)) out.push({ at: x.created_at, ic: 'chat', txt: tr('{x} t\'a répondu : « {c} »', { x: b(nameOf(x.user_id, c)), c: esc(cleanStr(sayShown(x.body), 60)) }), act: 'nt-post', id: e.id, ...(on && !isThanks(x.body) && !answered(x, c, me) ? rep(replyTo(x, e.id, c, me)) : {}) });
  /** « Merci » : tant que je n'ai rien écrit sous ma séance depuis leur dernier geste, pendant sept jours. */
  const merci = (id, at, who, ids, said = (c.comments || []).some((y) => y.event_id === id && y.user_id === me && y.created_at >= at)) => (Date.now() - Date.parse(at) < 7 * 864e5 && mineEv.has(id) && ids.some((u) => known(u, c)) && !said ? { btn: tr('Merci'), bact: 'cm-quick', bid: id, bt: thanks(who) } : {});
  for (const f of c.friends.filter((x) => x.status === 'received')) out.push({ at: f.since || f.at || new Date().toISOString(), ic: 'user', txt: tr('{x} veut t\'ajouter à ses amis', { x: b(f.name) }), act: 'am-tab', k: 'feed' });
  const byEv = new Map<any, any>();
  for (const x of c.cheers.filter((y) => y.to_user === me && y.from_user !== me && !(c.comments || []).some((z) => z.event_id === y.event_id && z.user_id === y.from_user && z.to_user === me && z.created_at >= y.created_at))) { const a = byEv.get(x.event_id) || []; a.push(x); byEv.set(x.event_id, a); }
  for (const [id, list] of byEv) {
    const who = [...new Set<any>(list.map((x) => nameOf(x.from_user, c)))];
    const names = andList(who);
    out.push({ at: list.map((x) => x.created_at).sort().pop(), ic: 'heart', txt: tr(who.length > 1 ? '{x} ont réagi à {e}' : '{x} a réagi à {e}', { x: b(names), e: evName(id) }), act: 'nt-post', id, ...merci(id, list.map((x) => x.created_at).sort().pop(), who, list.map((x) => x.from_user)) });
  }
  for (const x of (c.comments || []).filter((y) => y.to_user === me && y.user_id !== me)) out.push({ at: x.created_at, ic: 'chat', txt: tr('{x} a commenté {e} : « {c} »', { x: b(nameOf(x.user_id, c)), e: evName(x.event_id), c: esc(cleanStr(sayShown(x.body), 60)) }), act: 'nt-post', id: x.event_id, ...((m) => (m.btn && (asks(x.body) || yesNo(x.body)) ? rep(replyTo(x, x.event_id, c, me)) : m))(merci(x.event_id, x.created_at, [nameOf(x.user_id, c)], [x.user_id], answered(x, c, me) || closes(x, c, me)) as any) });
  const MT = meets(c, me), amis = new Set<any>(c.friends.filter((x) => x.status === 'friend').map((x) => x.id));
  for (const n of c.nudges.filter((y) => y.to_user === me)) {
    if (!amis.has(n.from_user)) continue;
    const md = n.kind === 'duo' ? meetRead(n.data?.n, n.created_at) : null; if (md && meetCut(n, n.from_user)) continue;   // j'ai dit que je ne pouvais plus
    if (md && md.at + 2 * 36e5 < Date.now()) {   // v0.10.266 · passé sans que j'aie répondu : je l'apprends quand même, une semaine
      if (!calm() && Date.now() - md.at < 7 * 864e5 && !c.nudges.some((y) => y.from_user === me && y.to_user === n.from_user && y.kind === 'duo' && (y.data?.n === n.data.n || y.created_at > n.created_at)) && !okd(n.id))
        out.push({ at: n.created_at, ic: 'calendar', txt: tr('{x} t\'avait proposé une séance {d}', { x: b(nameOf(n.from_user, c)), d: md.day === addDays(dk(), -1) ? tr('hier') : md.day === dk() ? tr('aujourd\'hui') : fmtDate(md.day, { weekday: 'long' }) }), act: 'fr-open', id: n.from_user, btn: tr('Proposer un jour'), bact: 'duo-open', bid: n.from_user });
      continue;
    }
    if (md) {   // v0.10.265 · rendez-vous : à moi de répondre, ou réponse à ma proposition
      const m = MT.find((x) => x.u === n.from_user && x.raw === n.data.n), asked = c.nudges.some((y) => y.from_user === me && y.to_user === n.from_user && y.kind === 'duo' && y.data?.n === n.data.n && y.created_at < n.created_at), w = whenTxt(md);
      out.push({ at: n.created_at, ic: 'calendar', txt: asked ? tr('{x} vient {w}', { x: b(nameOf(n.from_user, c)), w }) : tr('{x} te propose « {s} » {w}', { x: b(nameOf(n.from_user, c)), s: esc(tr(md.name)), w }), act: 'fr-open', id: n.from_user, ...(m?.st === 'ask' ? { btn: tr('Je viens'), bact: 'meet-yes', bid: m.id } : m?.st === 'ok' && asked ? { btn: tr('Mon agenda'), bact: 'meet-ics', bid: m.id } : {}) });
    } else if (n.kind === 'duo') out.push({ at: n.created_at, ic: 'users', txt: tr('{x} te propose de faire « {s} » ensemble', { x: b(nameOf(n.from_user, c)), s: esc(n.data?.n ? tr(n.data.n) : tr('sa séance')) }), act: 'fr-open', id: n.from_user, ...(calm() || !looseInvites(c, me).some((y) => y.id === n.id) ? {} : { btn: tr('Faire la séance'), bact: 'duo-go', bid: n.id }) });
    else if (n.kind === 'club') out.push({ at: n.created_at, ic: 'users', txt: tr('{x} t\'invite dans le club « {c} »', { x: b(nameOf(n.from_user, c)), c: esc(n.data?.n || '') }), act: 'club-inv-see', id: n.id, btn: tr('Voir') });
    else out.push({ at: n.created_at, ic: 'bell', txt: tr(calm() ? '{x} pense à toi' : '{x} t\'attend pour ta prochaine séance', { x: b(nameOf(n.from_user, c)) }), act: 'fr-open', id: n.from_user, ...(calm() || !waitingFor(c, me).includes(n) ? {} : { btn: tr('Proposer un jour'), bact: 'duo-open', bid: n.from_user }) });
  }
  if (!calm()) for (const x of duelProposals(c, me)) out.push({ at: x.created_at || new Date().toISOString(), ic: 'swords', txt: tr('{x} te propose un duel', { x: b(nameOf(x.owner, c)) }), act: 'am-tab', k: 'challenges' });
  return out.filter((x) => x.at).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 30);
}
export const unreadCount = (list = notifs()) => { const seen = Date.parse(cloudState().notifSeen || 0) || 0; return list.filter((x) => Date.parse(x.at) > seen).length; };
export function bellHTML(n = unreadCount()) {
  return `${ic('bell')}${n ? `<span class="bell-n">${n > 9 ? '9+' : n}</span>` : ''}`;
}
export function syncBell() {
  const b = document.getElementById('notif-bell');
  if (!b) return;
  const on = !!(cloudUser() && cloudCache()) && !inSess();
  b.hidden = !on;
  if (!on) return;
  const n = unreadCount(), html = bellHTML(n);
  if (b.dataset.html !== html) { b.innerHTML = html; b.dataset.html = html; }
  b.setAttribute('aria-label', n ? tr(pl(n) ? 'Notifications : {n} nouvelles' : 'Notifications : {n} nouvelle', { n }) : tr('Notifications'));
}
export function openNotifs() {
  const list = notifs(), seen = Date.parse(cloudState().notifSeen || 0) || 0;
  $('#sheet-title').textContent = tr('Notifications');
  $('#sheet-body').innerHTML = list.length ? `<div class="nt-list">${list.map((x) => `<div class="nt-row ${Date.parse(x.at) > seen ? 'new' : ''}">
      <span class="nt-ic">${ic(x.ic)}</span><button class="grow nt-txt" data-action="${x.act}" ${x.id != null ? `data-id="${esc(x.id)}"` : ''} ${x.k ? `data-k="${x.k}"` : ''}><span>${x.txt}</span><small>${agoTxt(x.at)}</small></button>
      ${x.btn ? `<button class="${x.bact ? 'tinted' : 'primary'} mini" data-action="${x.bact || x.act}" data-id="${esc(x.bid ?? x.id)}"${x.bk ? ` data-k="${x.bk}"` : ''}${x.bt ? ` data-t="${esc(x.bt)}"` : ''}>${x.btn}</button>` : ''}</div>`).join('')}</div>`
    : `<div class="nt-empty">${ic('bell')}<p class="small muted">${tr('Rien de neuf. Les réactions, commentaires et propositions de tes amis arriveront ici.')}</p></div>`;
  showSheet();
  const o = cloudState(); o.notifSeen = o.seenAt = new Date().toISOString(); cloudPut(o);   // v0.10.264 : un seul « vu » (la cloche lue, l'accueil disait encore « Léa t'encourage »)
  syncBell();
}

export const ACTIONS_FEEDLIFE = {
  'notif-open': () => openNotifs(),
  // v0.9.83 : une réaction ou un commentaire ouvre le détail de la séance (un moment : la carte dans le fil)
  'nt-post': (el) => { const id = +el.dataset.id; closeSheet(); UI.amisTab = 'feed'; UI.feedAll = true; goTo('friends');
    setTimeout(() => { if (!openPost(id)) { UI.cmOpen = id; render(); document.getElementById(`post-${id}`)?.scrollIntoView({ behavior: smooth(), block: 'center' }); } }, 350); },
  'post-open': (el) => openPost(+el.dataset.id),
  // v0.10.269 : la séance s'ouvre sur les commentaires, champ prêt ; un niveau, une série ou un défi réussi n'a pas de fiche : sa carte dans le fil, champ ouvert
  'post-reply': (el) => { if (!openPost(+el.dataset.id)) { UI.feedSrc = 'all'; ACTIONS_FEEDLIFE['nt-post'](el); setTimeout(() => (document.querySelector(`.cm-form[data-cm="${+el.dataset.id}"] .cm-in`) as any)?.focus({ preventScroll: true }), 450); return; } setTimeout(() => { document.querySelector('#sheet-body .pd-cm')?.scrollIntoView({ block: 'center' }); (document.querySelector('#sheet-body .cm-in') as any)?.focus({ preventScroll: true }); }, 320); },
  'bravo-list': (el) => openBravos(+el.dataset.id),
  'post-menu': (el) => openPostMenu(+el.dataset.id),
  'post-photo-del': async (el) => {
    const p = findPost(+el.dataset.id), u = p?.e.data?.u; if (!u) return;
    setPostPhoto(p, 0); refreshPost(); render();
    try { await cloudRpc('set_event_photo', { p_u: String(u).slice(0, 24), p_on: false }); } catch (e) { /* hors ligne : l'image manquera */ }
    dropSessionPhoto(u);
  },
  'go-home': () => { closeSheet(); go('home'); },
  'cm-open': (el) => { const id = +el.dataset.id; UI.cmOpen = UI.cmOpen === id ? null : id; unfold(`[data-action="cm-open"][data-id="${id}"]`, () => render()); if (UI.cmOpen) setTimeout(() => (document.querySelector(`.cm-form[data-cm="${id}"] .cm-in`) as any)?.focus(), 60); },
  'cm-quick': (el) => { if (el.closest('.nt-row')) { el.disabled = true; el.textContent = tr('C\'est envoyé'); }
    sendComment(+el.dataset.id, null, el.dataset.t); if (el.closest('.gest-row,.mv-line,.nt-row')) toast(tr('Envoyé : « {t} »', { t: sayShown(el.dataset.t) })); },
  'cm-send': (el) => sendComment(+el.dataset.id, el.closest('form')),
  'cm-del': async (el) => {
    const id = +el.dataset.id;
    if (!(id > 0)) { toast(tr('Envoi en cours, réessaie dans un instant')); return; }   // v0.10.139 : pas encore sur le serveur, il reviendrait
    if (!confirm(tr('Supprimer ce commentaire ?'))) return;
    const o = cloudState(), prev = o.cache?.comments || [];
    o.cache.comments = prev.filter((x) => x.id !== id); cloudPut(o);
    if (PUB.extras?.comments) PUB.extras.comments = PUB.extras.comments.filter((x) => x.id !== id);   // v0.10.118 : sous un post public aussi
    render(); refreshPost();
    try { if (id > 0) await cloudRpc('delete_comment', { p_id: id }); } catch (e) { const o2 = cloudState(); o2.cache.comments = prev; cloudPut(o2); render(); refreshPost(); toast(cloudMsg(e)); }
  },
  'cm-report': async (el) => {
    const id = +el.dataset.id, x = [...(cloudCache()?.comments || []), ...(PUB.extras?.comments || [])].find((y) => y.id === id);   // v0.10.118 : commentaires sous les posts publics (Découvrir, abonnements) aussi
    if (!x || !confirm(tr('Signaler ce commentaire à l\'équipe de Stedy ? Il disparaîtra de ton fil.'))) return;
    const o = cloudState(); o.cmHidden = [...(o.cmHidden || []), id].slice(-200); cloudPut(o); render(); refreshPost();
    try { await reportItem('comment', id, null, `commentaire : ${cleanStr(x.body, 150)}`); toast(tr('Signalé, merci')); } catch (e) { toast(cloudMsg(e)); }
  },
  'post-vis': async (el) => {
    const u = el.dataset.id, c = cloudCache(), me = cloudUser()?.id, e = c?.feed.find((x) => x.user_id === me && x.data?.u === u);
    if (!e) return;
    const order = pubOn() && myPub().pub && isAdult() ? ['a', 'f', 'm', 'p']   // v0.10.139 : jamais « Public » en dessous de 18 ans (comme defaultVis)
      : ['a', 'f', 'm'], v = order[(Math.max(0, order.indexOf(visOf(e))) + 1) % order.length];
    const o = cloudState(); o.cache.feed = o.cache.feed.map((x) => (x.id === e.id ? { ...x, data: { ...x.data, v } } : x)); cloudPut(o); render(); refreshPost();
    toast(tr(v === 'p' ? 'Publique : visible dans Découvrir et par tes abonnés' : v === 'm' ? 'Visible par toi seul' : v === 'f' ? 'Visible par tes amis seulement' : 'Visible par tes amis et tes clubs'));
    sendVis(u, v, visOf(e));
  },
  'post-do': (el) => {
    const e = findPost(+el.dataset.id)?.e;
    if (!e || S.active) { if (S.active) toast(tr('Termine d\'abord ta séance en cours')); return; }
    if (!confirm(tr('Faire « {x} » ? Elle ne change pas ton programme ; les charges sont les tiennes.', { x: e.data?.n ? tr(e.data.n) : tr('cette séance') }))) return;
    closeSheet();
    if (startNamed(e.data?.n, e.data?.ex)) go('home');
  },
  'fr-duel': (el) => { closeSheet(); ACTIONS_FRIENDS['duel-pick'](el); },
  'duo-open': (el) => openMeet(el.dataset.id),
  'duo-go': (el) => {
    const n = (cloudCache()?.nudges || []).find((x) => String(x.id) === String(el.dataset.id));
    if (!n) return;
    if (S.active) { toast(tr('Termine d\'abord ta séance en cours')); return; }
    closeSheet();
    if (startNamed(n.data?.n, n.data?.ex)) go('home');
  },
};

// Entrée du clavier dans un commentaire : envoie sans recharger la page.
try { document.addEventListener('submit', (ev: any) => { const f = ev.target; if (f?.dataset?.cm) { ev.preventDefault(); sendComment(+f.dataset.cm, f); } }); } catch (e) { /* hors navigateur */ }
