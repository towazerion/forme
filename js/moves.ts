import { clubMeets } from './clubmeet.ts';
import { weekLog } from './rank.ts';
import { lastWeek, lastWeekTxt, teamEnd } from './after.ts';
import { pl, tr } from './i18n.ts';
import { avatar, weeksOf } from './amis.ts';
import { cloudCache, cloudCheer, cloudPut, cloudState, cloudUser } from './cloud.ts';
import { clubInvites, clubMembers, strangers } from './clubs.ts';
import { S, addDays, daysBetween, dk, esc, weekStart, UI } from './core.ts';
import { dayPlan } from './day.ts';
import { calm, duoAll, fairAsk, lateAfter, nudgeable, tooLate, trainedOn, weekLeft } from './duo.ts';
import { commentsOf, sayShown, asks, answered, isThanks, closes, yesNo, toMe, replyTo, backAgain, SAY } from './feedlife.ts';
import { looseInvites, meetToday, meets, whenTxt, metOn } from './meet.ts';
import { andList, duelProposals, friendsOnly, idleDays, inviteLink, nameOf, nudgedToday, onlineHomeLine, openFriendChallenges } from './friends.ts';
import { pushOffer } from './push.ts';
import { render } from './render.ts';
import { activeChallenges, activeDuel, appUrl, chName, chOvertaken, challengeState, challengeLine, cleanStr, openShareLink, ordSfx, social, spanTxt } from './social.ts';
import { buzz, ic, toast } from './ui.ts';

/* Stedy · moves.ts (v0.10.264) : « À toi de jouer », une à trois choses utiles à faire pour ses amis, chacune en un geste.
   L'onglet Amis se regardait ; il ne demandait rien et ne répondait pas. Chaque ligne est soit une réponse que quelqu'un attend, soit un
   geste qui fera apparaître quelque chose chez l'autre. La liste a une fin : trois gestes par jour, puis elle se tait.
   Rien n'est calculé ailleurs que sur le téléphone, à partir de ce que l'app a déjà reçu. */

export interface Move { k: string; u: string; t: 'reply' | 'soon' | 'give' | 'start'; html: string; btn: string; act: string; d?: Record<string, string>; no?: string; soft?: boolean }
const H48 = 48 * 36e5, DAY = 864e5;
const ago = (iso) => Date.now() - Date.parse(iso || 0);
const b = (x) => `<b>${esc(x)}</b>`;
const SESS = ['session', 'cardio'];

/** Mes gestes du jour : à qui j'ai dit bravo aujourd'hui. */
export function gaveToday(c = cloudCache(), me = cloudUser()?.id, today = dk()) {
  return [...new Set<string>((c?.cheers || []).filter((x) => x.from_user === me && x.to_user !== me && x.to_user && dk(new Date(x.created_at)) === today).map((x) => x.to_user))];
}
/** Ai-je déjà fait un geste vers cette personne depuis « days » jours ? */
function touched(c, me, id, days) {
  const on = (L, to) => (L || []).some((x) => (x.from_user || x.user_id) === me && x[to] === id && ago(x.created_at) < days * DAY);
  return on(c.cheers, 'to_user') || on(c.nudges, 'to_user') || on(c.comments, 'to_user');
}
/** Ami, ou membre d'un de mes clubs : un inconnu du fil public ne se voit pas proposer de « Merci » tout prêt. */
export const known = (id, c = cloudCache()) => friendsOnly(c).some((f) => f.id === id) || (c?.gmembers || []).some((m) => m.user_id === id);
/** Amitié toute neuve : la date où elle a été acceptée ici (journal local), sinon celle de la demande. */
const newFriend = (f) => { const l = (cloudState().loc || []).find((x) => x.k === 'friend' && x.u === f.id); return ago(l?.at || f.since) < 7 * DAY; };

/** Quelqu'un attend ma réponse : demande d'ami, rendez-vous, séance proposée, duel, club. */
export function replies(c = cloudCache(), me = cloudUser()?.id, today = dk(), now = new Date()): Move[] {
  if (!c || !me) return [];
  const out: Move[] = [], quiet = calm(today);
  // 1 à 4 · quelqu'un attend ma réponse
  for (const f of (c.friends || []).filter((x) => x.status === 'received')) out.push({ k: `req-${f.id}`, u: f.id, t: 'reply', html: tr('{x} veut t\'ajouter à ses amis', { x: b(f.name) }), btn: tr('Accepter'), act: 'fr-accept', d: { id: f.id }, no: 'fr-refuse' });
  for (const m of meets(c, me, +now)) if (m.st === 'ask') out.push({ k: `meet-${m.id}`, u: m.u, t: 'reply', html: tr('{x} te propose « {s} » {w}', { x: b(nameOf(m.u, c)), s: esc(tr(m.name)), w: whenTxt(m, today) }), btn: tr('Je viens'), act: 'meet-yes', d: { id: m.id } });
  if (!quiet) for (const n of looseInvites(c, me)) out.push({ k: `duo-${n.id}`, u: n.from_user, t: 'reply', html: tr('{x} te propose de faire « {s} » ensemble', { x: b(nameOf(n.from_user, c)), s: esc(n.data?.n ? tr(cleanStr(n.data.n, 40)) : tr('sa séance')) }), btn: tr('Faire la séance'), act: 'duo-go', d: { id: String(n.id) } });
  if (!quiet) for (const x of duelProposals(c, me)) out.push({ k: `duel-${x.id}`, u: x.owner, t: 'reply', html: `${tr('{x} te propose un duel', { x: b(nameOf(x.owner, c)) })} · ${spanTxt(x.s, x.e)}`, btn: tr('Accepter'), act: 'fr-join', d: { id: x.id }, no: 'duel-no' });
  for (const n of clubInvites(c, me)) out.push({ k: `club-${n.id}`, u: n.from_user, t: 'reply', html: tr('{x} t\'invite dans le club « {c} »', { x: b(nameOf(n.from_user, c)), c: esc(cleanStr(n.data?.n, 30)) }), btn: tr('Voir'), act: 'club-inv-see' });
  return out;
}
/** Tout ce qu'il y aurait à faire, dans l'ordre d'utilité. now : pour les tests. */
export function allMoves(c = cloudCache(), me = cloudUser()?.id, today = dk(), now = new Date()): Move[] {
  if (!c || !me) return [];
  const out: Move[] = [], fr = friendsOnly(c), quiet = calm(today), left = weekLeft(today), late = tooLate(today, now), nudged = nudgedToday(c, me);
  const mineSaid = (id) => (c.cheers || []).some((x) => x.event_id === id && x.from_user === me);
  const of = (id) => (c.feed || []).filter((e) => e.user_id === id);
  out.push(...replies(c, me, today, now));
  // 5 · une amitié toute neuve
  for (const f of fr) if (newFriend(f) && !touched(c, me, f.id, 30)) {
    const e = of(f.id).find((x) => SESS.includes(x.kind));
    if (quiet && !e) continue;
    out.push({ k: `new-${f.id}`, soft: true, u: f.id, t: 'soon', html: tr(e ? '{x} vient d\'arriver. Dis-lui bonjour d\'un bravo.' : '{x} vient d\'arriver. Et si vous vous entraîniez ensemble ?', { x: b(f.name) }), ...(e ? { btn: tr('Bravo'), act: 'fr-cheer', d: { id: String(e.id), k: 'bravo' } } : { btn: tr('Proposer'), act: 'duo-open', d: { id: f.id } }) });
  }
  // v0.10.386 · être prévenu hors de l'app : proposé une fois (js/push.ts, éteint pour l'instant)
  if (!quiet && pushOffer()) out.push({ k: 'push-ask', soft: true, u: '#', t: 'soon', html: tr('Te prévenir quand un ami te fait signe ?'), btn: tr('Oui'), act: 'push-yes', no: 'push-no' });
  // v0.10.388 · un rendez-vous de club sans ma réponse (js/clubmeet.ts)
  if (!quiet) for (const m of clubMeets('', c, me, +now)) if (m.said == null && !m.off && m.at > +now) out.push({ k: `cmeet-${m.id}`, soft: true, u: m.by, t: 'soon', html: tr('{x} propose « {s} » au club, {w}', { x: b(nameOf(m.by, c)), s: esc(tr(m.name)), w: whenTxt(m, today) }), btn: tr('Je viens'), act: 'rdv-yes', d: { id: m.id }, no: 'rdv-no' });
  // 8 · un mot sous une de mes séances, resté sans réponse
  const mine = [...(c.feed || []), ...(c.gfeed || [])].filter((e) => e.user_id === me), says: Move[] = [];
  for (const e of mine) {
    const L = commentsOf(e.id, c).filter((x) => x.user_id !== me && known(x.user_id, c) && ago(x.created_at) < 7 * DAY && !answered(x, c, me) && !closes(x, c, me)), last = L.filter((x) => asks(x.body)).pop() || L.pop();   // une question passe avant un compliment arrivé après elle
    if (last && !says.some((m) => m.k === `say-${last.id}`)) says.push({ k: `say-${last.id}`, soft: true, u: last.user_id, t: 'soon', html: tr('{x} : « {c} »', { x: b(nameOf(last.user_id, c)), c: esc(cleanStr(sayShown(last.body), 60)) }), ...(asks(last.body) || yesNo(last.body) ? replyTo(last, e.id, c, me) : { btn: tr('Merci'), act: 'cm-quick', d: { id: String(e.id), t: thanks([nameOf(last.user_id, c)]) } }) });
  }
  // v0.10.286 · on m'a répondu sous la séance d'un autre : une ligne par conversation, la question d'abord
  const back = new Map<any, any>(); for (const { x, e, on } of toMe(c, me)) if (on && !isThanks(x.body) && ago(x.created_at) < 3 * DAY && !answered(x, c, me) && (asks(x.body) || !asks(back.get(e.id)?.body))) back.set(e.id, x);
  for (const [id, x] of back) says.push({ k: `say-${x.id}`, soft: true, u: x.user_id, t: 'soon', html: tr('{x} : « {c} »', { x: b(nameOf(x.user_id, c)), c: esc(cleanStr(sayShown(x.body), 60)) }), ...replyTo(x, id, c, me) });
  // ce qui attend une réponse d'abord : une question restait derrière le « Solide ! » de quelqu'un d'autre
  out.push(...says.filter((x) => x.act !== 'cm-quick'), ...says.filter((x) => x.act === 'cm-quick'));
  // le défi d'équipe fini : ce qu'on a fait, et de quoi repartir (js/after.ts)
  const end = quiet ? null : teamEnd(c, me, today);
  if (end?.d) out.push({ k: `re-${end.id}`, u: '#', t: 'start', html: `${end.html} ${end.q}`, btn: tr('Proposer'), act: 'ch-pick', d: end.d, soft: true });
  // 6, 7 · une série à deux à garder
  const duos = duoAll(c, today);
  // une seule relance : la personne à qui il manque le moins, puis la plus longue série
  if (!late && left <= 3) { const x = duos.filter((y) => !y.d.a && nudgeable(y, today, c) && !nudged.has(y.f.id)).sort((p, q) => p.d.b - q.d.b || q.d.n - p.d.n)[0], { f, d } = x || ({} as any);
    if (x) out.push({ k: `keep-${f.id}-${weekStart(today)}`, soft: true, u: f.id, t: 'soon', html: tr(pl(d.b) ? '{x} est à {b} séances de votre {n} semaine à deux.' : '{x} est à une séance de votre {n} semaine à deux.', { b: d.b, x: b(f.name), n: `${d.n + 1}<sup>${ordSfx(d.n + 1)}</sup>` }), btn: tr('Faire signe'), act: 'fr-nudge', d: { id: f.id } });
  }
  if (!late && !quiet && !trainedOn(today) && ['go', 'late'].includes(dayPlan(today)?.k || '')) {
    const x = duos.find(({ d }) => d.n > 0 && !d.now && d.a > 0 && !d.lost && left <= 4 && fairAsk(d.a, false, d.me[1], today)) || duos.find(({ d }) => !d.n && d.a === 1 && !d.b);   // la toute première : l'autre a fini sa semaine, il me reste une séance
    if (x) out.push({ k: `mine-${x.f.id}`, u: x.f.id, t: 'soon', html: tr(x.d.n || x.d.best ? 'Ta séance du jour compte pour toi et {x}.' : 'Ta séance du jour boucle ta première semaine avec {x}.', { x: b(x.f.name) }), btn: tr('Ma séance'), act: 'go-home' });
  }
  // 9 à 11 · donner : trois gestes par jour, puis la liste se tait
  const gave = gaveToday(c, me, today).length + (c.nudges || []).filter((n) => n.from_user === me && dk(new Date(n.created_at)) === today && n.kind !== 'club').length;
  if (gave < 3) {
    const hello = (id) => (c.comments || []).some((x) => x.event_id === id && x.user_id === me && x.body === SAY[2]), news = (c.feed || []).filter((e) => e.user_id !== me && ago(e.created_at) < H48 && !mineSaid(e.id) && !hello(e.id) && fr.some((f) => f.id === e.user_id));
    const bravo = (e, html) => out.push({ k: `yay-${e.id}`, u: e.user_id, t: 'give', html, btn: tr('Bravo'), act: 'fr-cheer', d: { id: String(e.id), k: 'bravo' }, soft: true });
    const x = (e) => b(nameOf(e.user_id, c));
    // v0.10.286 · quelqu'un revient après dix jours ou plus : on l'accueille, sans jamais dire combien de temps
    for (const e of news) if (backAgain(e, fr.find((f) => f.id === e.user_id), c, today)) out.push({ k: `back-${e.id}`, u: e.user_id, t: 'give', html: tr('{x} est de retour', { x: x(e) }), btn: tr('Ça fait plaisir !'), act: 'cm-quick', d: { id: String(e.id), t: SAY[2] }, soft: true });
    for (const e of news) if (SESS.includes(e.kind) && Array.isArray(e.data?.rn) && e.data.rn.length) bravo(e, tr('{x} a battu un record : {r}', { x: x(e), r: esc(tr(cleanStr(e.data.rn[0], 60))) }));
    for (const f of fr) { const w = weeksOf(f.sum, today), e = news.find((y) => y.user_id === f.id && SESS.includes(y.kind)); if (e && w && w.wk[0] >= w.pw && f.sum?.last === dk(new Date(e.created_at))) bravo(e, tr('{x} a bouclé sa semaine', { x: b(f.name) })); }
    const t0 = news.find((e) => e.kind === 'challenge' && e.data?.w && e.data.t === 'e' && social().challenges.some((x) => x.id === e.data.id)), team = t0 ? news.filter((e) => e.kind === 'challenge' && e.data?.w && e.data.id === t0.data.id) : [];   // réussi ensemble : un seul bravo, pour tous
    if (team.length > 1) out.push({ k: `team-${team[0].data.id || team[0].id}`, u: '*', t: 'give', html: tr('« {c} » : réussi, à vous tous !', { c: esc(cleanStr(team[0].data.n, 60)) }), btn: tr('Bravo à tous'), act: 'mv-all', d: { ids: team.map((e) => e.id).join(',') }, soft: true });
    for (const e of news) if (e.kind === 'challenge' && e.data?.w && !(team.length > 1 && team.includes(e))) bravo(e, tr('{x} a réussi « {c} »', { x: x(e), c: esc(cleanStr(e.data.n, 60)) }));
    for (const e of news) if (e.kind === 'rank' || e.kind === 'badge') bravo(e, e.kind === 'badge' ? tr('{x} enchaîne {n} semaines d\'affilée', { x: x(e), n: e.data?.s | 0 }) : tr('{x} passe un cap en force', { x: x(e) }));
    const yest = addDays(today, -1), rest: any[] = [...new Map<any, any>(news.filter((e) => SESS.includes(e.kind) && dk(new Date(e.created_at)) >= yest).sort((x, y) => String(x.created_at).localeCompare(String(y.created_at))).map((e) => [e.user_id, e])).values()];   // une séance par ami
    if (rest.length >= 2) out.push({ k: `all-${today}`, u: '*', t: 'give', html: tr('{n} amis se sont entraînés depuis hier', { n: rest.length }), btn: tr('Bravo à tous'), act: 'mv-all', d: { ids: rest.slice(0, 10).map((e) => e.id).join(',') }, soft: true });
    else if (rest.length === 1) { const e = rest[0], day = dk(new Date(e.created_at)), two = metOn(e.user_id, day, c, me) && S.sessions.some((s) => Math.abs((s.end || 0) - Date.parse(e.created_at)) < 2 * 36e5);   // v0.10.286 : j'y étais, elle ne me l'apprend pas
      bravo(e, two ? tr('Séance à deux avec {x}', { x: x(e) }) : tr('{x} a fait « {s} »', { x: x(e), s: esc(tr(cleanStr(e.data?.n, 40)) || tr('sa séance')) })); }
    // l'absence se juge au rythme de chacun ; jamais lundi et mardi, jamais après trois semaines
    if (left <= 5) for (const f of fr) {
      const w = weeksOf(f.sum, today), idle = idleDays(f, c);
      if (!w || idle == null || idle < lateAfter(w.pw) || idle >= 21 || (+f.sum?.total || 0) < 4 || w.wk[0] >= w.pw || touched(c, me, f.id, 7)) continue;
      out.push({ k: `miss-${f.id}`, u: f.id, t: 'give', html: tr('Pas de séance pour {x} depuis {n} jours', { x: b(f.name), n: idle }), btn: tr('Faire signe'), act: 'fr-nudge', d: { id: f.id }, soft: true });
    }
  }
  // 12 à 14 · lancer quelque chose
  if (!quiet) {
    const early = left >= 5, duel = activeDuel(today), ended = social().challenges.filter((x) => x.t === 'p' && x.e < today && x.e >= addDays(weekStart(today), -1)).sort((x, y) => y.e.localeCompare(x.e))[0];
    const foe = ended ? (ended.mine ? ended.x : Object.keys(ended.peers || {})[0]) : '';
    if (early && !duel && ended && !challengeState(ended, today).alone && fr.some((f) => f.id === foe)) out.push({ k: `again-${ended.id}`, u: foe, t: 'start', html: tr('Duel contre {x} terminé. On remet ça ?', { x: b(nameOf(foe, c)) }), btn: tr('Revanche'), act: 'duel-pick', d: { id: foe }, soft: true });
    // v0.10.286 · mon défi d'équipe n'a encore personne : le lendemain, de quoi écrire (deux jours, puis plus rien)
    const solo = dk(new Date(+c.at || 0)) === today && social().challenges.find((y) => y.team && y.mine && y.online && !y.guild && y.e >= today && !Object.keys(y.peers || {}).length && daysBetween(y.at || today, today) >= 1 && daysBetween(y.s, today) < 5);
    if (solo && fr.length) out.push({ k: `solo-${solo.id}`, u: fr.length === 1 ? fr[0].id : '#', t: 'start', html: fr.length === 1 ? tr('{x} n\'a pas encore rejoint « {c} ».', { x: b(fr[0].name), c: esc(chName(solo)) }) : tr('Personne n\'a encore rejoint « {c} ».', { c: esc(chName(solo)) }), btn: tr(fr.length === 1 ? 'Lui écrire' : 'Leur écrire'), act: 'ch-tell', d: { id: solo.id }, soft: true });
    const live = activeChallenges().length;
    if (live < 3) for (const x of openFriendChallenges(c, me).filter((y) => daysBetween(today, y.e) >= 3)) out.push({ k: `join-${x.id}`, u: x.owner, t: 'start', html: tr('{x} a lancé « {c} »', { x: b(nameOf(x.owner, c)), c: esc(chName(x)) }), btn: tr('Rejoindre'), act: 'fr-join', d: { id: x.id }, soft: true });
    if (early && !duel && !live && !end?.d) { const f = fr.filter((y) => (idleDays(y, c) ?? 99) <= 7 && weeksOf(y.sum, today)).sort((x, y) => (idleDays(x, c) ?? 99) - (idleDays(y, c) ?? 99))[0];
      // v0.10.276 : un duel, c'est pour deux personnes qui tiennent leur semaine ; sinon on additionne (sans dire pourquoi à l'autre)
      const T = f && teamAim(f, today);
      if (T) out.push({ k: 'try-team', u: f.id, t: 'start', html: tr(fr.length > 1 ? 'En équipe avec {x} : {n} séances en deux semaines ? Tes autres amis pourront vous rejoindre.' : 'Avec {x} : {n} séances à vous deux en deux semaines ?', { x: b(f.name), n: T.g }), btn: tr('Proposer'), act: 'ch-pick', d: { t: 's', g: String(T.g), s: T.s, e: T.e, team: '1' }, soft: true });
      else if (f) out.push({ k: 'try-duel', u: f.id, t: 'start', html: tr('Un duel avec {x} cette semaine ? Chacun sur son programme.', { x: b(f.name) }), btn: tr('Proposer'), act: 'duel-pick', d: { id: f.id }, soft: true }); }
  }
  // un membre de mon club qui s'entraîne, et que je n'ai pas en ami
  if (!quiet) for (const g of c.guilds || []) { const m = strangers(clubMembers(g, c, me, today), c).filter((x) => x.w && x.w.wk[0] + x.w.wk[1] > 0).sort((x, y) => y.w.wk[0] - x.w.wk[0])[0]; if (m) out.push({ k: `add-${m.id}`, u: m.id, t: 'start', html: tr('{x} est dans {c} avec toi. L\'ajouter à tes amis ?', { x: b(m.name), c: esc(g.name) }), btn: tr('Ajouter'), act: 'fr-add-id', d: { id: m.id }, soft: true }); }
  // compte sans ami : inviter, deux jours, puis plus rien pendant deux semaines
  if (!quiet && !fr.length && !(c.friends || []).length && cloudState().profile?.code && !(cloudState().inv && daysBetween(cloudState().inv, today) < 14)) out.push({ k: 'try-invite', u: '#', t: 'start', html: tr('Entraîne-toi avec quelqu\'un que tu connais'), btn: tr('Envoyer mon lien'), act: 'fr-send', soft: true });
  // 15 · assez d'amis actifs pour un club
  if (!quiet && !(c.guilds || []).length && !clubInvites(c, me).length) { const L = clubFriends(c, today); if (L.length > 1) out.push({ k: 'try-club', u: '#', t: 'start', html: tr('Avec {x}, vous avez de quoi faire un club : un objectif commun chaque semaine.', { x: nameList(L.map((f) => f.name)) }), btn: tr('Voir'), act: 'club-quick', soft: true }); }
  return out;
}
/** Amis actifs depuis deux semaines, à réunir dans un club. */
export const clubFriends = (c = cloudCache(), today = dk()) => friendsOnly(c).filter((f) => (idleDays(f, c) ?? 99) <= 14 && !!weeksOf(f.sum, today)).sort((x, y) => (idleDays(x, c) ?? 99) - (idleDays(y, c) ?? 99) || x.name.localeCompare(y.name, 'fr'));
/** Une ligne ignorée deux jours s'efface ; « Un duel ? » ne revient pas avant une semaine. seen : { clé : premier jour montré }. */
const stale = (m: Move, seen, today) => { const s = seen?.[m.k]; if (!m.soft || !s) return false; const n = daysBetween(s, today); const back = BACK[m.k]; return back ? n >= 2 && n < back : n >= 2; };
/** L'un des deux n'a pas bouclé l'une de ses deux dernières semaines : un objectif commun, d'après ce que chacun fait vraiment. null : le duel convient. */
export function teamAim(f, today = dk()) {
  const w = weeksOf(f.sum, today), log = weekLog(today).filter((x) => x.we < today).slice(-4), L2 = log.slice(-2); if (!w || !L2.length) return null;
  if (L2.every((x) => x.n >= x.goal) && [1, 2].every((i) => (w.wk[i] ?? 0) >= w.pw)) return null;
  const mean = (A) => (A.length ? A.reduce((n, x) => n + x, 0) / A.length : 0), mineN = Math.max(1, mean(log.map((x) => Math.min(x.n, x.goal)))), his = Math.max(1, mean([1, 2, 3, 4].map((i) => w.wk[i]).filter((x) => x != null).map((x) => Math.min(x, w.pw))));
  // une de plus que d'habitude, jamais plus que les deux programmes réunis (13 séances demandées à deux personnes qui en ont 3 par semaine)
  const s = addDays(weekStart(today), 7); return { g: Math.max(3, Math.min(2 * ((S.settings.perWeek || 3) + w.pw), Math.round(2 * (mineN + his)) + 1)), s, e: addDays(s, 13) };
}
const BACK: Record<string, number> = { 'try-duel': 7, 'try-team': 7, 'try-club': 14, 'try-invite': 14 };
/** Ce qu'on montre : trois lignes au plus, une par ami, une seule relance, une seule proposition de lancer. */
export function moves(c = cloudCache(), me = cloudUser()?.id, today = dk(), now = new Date(), all = allMoves(c, me, today, now)): Move[] {
  const seen = cloudState().play?.seen || {}, who = new Set<string>(), one = new Set<string>(), out: Move[] = [];
  for (const m of all) {
    if (stale(m, seen, today) || who.has(m.u)) continue;
    const kind = m.k.startsWith('miss-') ? 'miss' : m.t === 'start' ? 'start' : ''; if (kind && one.has(kind)) continue;
    who.add(m.u); if (kind) one.add(kind); out.push(m); if (out.length === 3) break;
  }
  return out;
}
/** Retient le premier jour où une ligne a été vue (60 clés au plus). */
function markSeen(L: Move[], today = dk()) {
  const o = cloudState(), p = o.play || {}, seen = p.seen || {}; let ch = false;
  for (const m of L) if (m.soft && (!seen[m.k] || (BACK[m.k] && daysBetween(seen[m.k], today) >= BACK[m.k]))) { seen[m.k] = today; ch = true; }
  if (ch) { o.play = { ...p, seen: Object.fromEntries(Object.entries<any>(seen).sort((x, y) => String(y[1]).localeCompare(String(x[1]))).slice(0, 60)) }; cloudPut(o); }
}
const attrs = (d) => Object.entries<any>(d || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ');
const nameList = (L) => andList(L.map(b));
/** Amis › Fil : la carte. Rien à faire et rien fait aujourd'hui : pas de carte. */
export function movesCard(c = cloudCache(), me = cloudUser()?.id, top = 0) {   // top : la première séance du fil, juste dessous, porte déjà son Bravo
  // ce qui est déjà dit juste au-dessus (bandeau à deux) ou juste dessous (la première séance du fil) laisse sa place à la ligne suivante ; « Faire signe » reste : le bandeau n'a pas de bouton pour ça
  const said = (m) => m.k === 'try-invite' || (!!top && m.k === `yay-${top}`) || (!!UI.duoTop && m.u === UI.duoTop && m.k.startsWith('mine-')), all = moves(c, me, undefined, undefined, allMoves(c, me).filter((m) => !said(m))), L = all.slice(0, all.some((m) => m.t === 'reply') ? 3 : 2),   // deux lignes, trois si quelqu'un attend : le fil reste visible
     gave = gaveToday(c, me); UI.allBravo = false;
  if (!L.length) return gave.length && !moves(c, me).length ? `<p class="small muted center mv-end">${tr('C\'est tout pour aujourd\'hui.')} ${tr(gave.length > 1 ? '{x} ont eu ton bravo.' : '{x} a eu ton bravo.', { x: nameList(gave.map((id) => nameOf(id, c))) })}</p>` : '';
  markSeen(L); UI.allBravo = L.some((m) => m.act === 'mv-all');   // « Félicite Léa en premier » se tait dessous
  return `<div class="section-label mv-h">${tr('À toi de jouer')}</div><div class="card mv-card">${L.map((m) => `<div class="gest-row">${m.u === '*' || m.u === '#' ? `<span class="mv-ic">${ic('users')}</span>` : friendsOnly(c).some((f) => f.id === m.u) ? `<button class="av-btn" data-action="fr-open" data-id="${esc(m.u)}" aria-label="${esc(nameOf(m.u, c))}">${avatar(m.u, nameOf(m.u, c))}</button>` : avatar(m.u, nameOf(m.u, c))}
      <span class="grow">${m.html}</span><span class="mv-b"><button class="${m.t === 'reply' ? 'primary' : 'tinted'} mini" data-action="${m.act}" ${attrs(m.d)}>${m.btn}</button>${m.no ? `<button class="plain mini mv-no" data-action="${m.no}" ${attrs(m.d)} aria-label="${m.u === '#' ? tr('Non merci') : tr('Refuser : {x}', { x: esc(nameOf(m.u, c)) })}">${ic('x')}</button>` : ''}</span></div>`).join('')}</div>`;
}
/** Quelque chose attend une réponse de moi : point sur l'onglet Amis. */
export const movesWait = () => !!cloudUser() && replies().length > 0;

/** Accueil : une seule ligne sociale, la plus utile. invite : sans compte, l'appel discret.
    v0.10.266 : un geste avant une phrase. « Karim et Sofia ont fait leur séance » passait devant le bravo à leur donner. */
export function homeSocial(invite: () => string) {
  const c = cloudUser() && cloudCache(); if (!c) return challengeLine() || invite();
  const rdv = meetToday(); if (rdv) return rdv;
  const today = dk(), seen = cloudState().play?.seen || {}, all = allMoves(c), L = moves(c, undefined, undefined, undefined, all), get = (t) => L.find((m) => m.t === t) || all.find((m) => m.t === t && !stale(m, seen, today));
  const show = (m) => { markSeen([m]); return moveLine(m); };
  const due = new Set(meets(c).filter((m) => m.st === 'ask' && m.day === today).map((m) => `h-meet-${m.id}`));   // le jour même, elle revient
  // une réponse attendue reste deux jours ici ; ensuite la carte, la cloche et le point rouge suffisent
  const rep = all.filter((m) => m.t === 'reply').map((m) => ({ ...m, k: `h-${m.k}`, soft: true })).find((m) => !stale(m, seen, today) || due.has(m.k)); if (rep) return show(rep);
  // v0.10.286 · une question, un bravo reçu, un autre mot, puis le défi qu'un ami vient de lancer (deux jours ici, comme les autres réponses)
  const word = all.find((m) => m.k.startsWith('say-') && !stale(m, seen, today));
  const me = onlineHomeLine('moi', word && word.act !== 'cm-quick' ? () => show(word) : undefined); if (me) return me;
  if (word) return show(word);
  const join = all.filter((m) => m.k.startsWith('join-')).map((m) => ({ ...m, k: `h-${m.k}` })).find((m) => !stale(m, seen, today)); if (join) return show(join);
  const soon = get('soon') || L.find((m) => m.k === 'try-invite'); if (soon) return show(soon);
  // la personne invitée attend sans le savoir (une semaine au plus)
  const sent = !friendsOnly(c).length && (c.friends || []).find((f) => f.status === 'sent' && ago(f.since) < 7 * DAY);
  if (sent) return moveLine({ k: 'sent', u: sent.id, t: 'soon', html: tr('{x} n\'a pas encore accepté ta demande.', { x: b(sent.name) }), btn: tr('Prévenir'), act: 'fr-ping', d: { id: sent.id } });
  const back = all.find((m) => m.k.startsWith('back-') && !stale(m, seen, today)); if (back) return show(back);   // un retour passe avant le bilan du lundi
  // lundi et mardi : ceux qui ont bouclé la semaine
  if (weekLeft(today) >= 6) { const W = lastWeek(c), t = lastWeekTxt(W); if (t && W.ids.length) return moveLine({ k: 'lw', u: '*', t: 'give', html: t, btn: tr('Bravo'), act: 'mv-all', d: { ids: W.ids.join(',') } }); }
  if (!calm() && chOvertaken().length) return challengeLine();
  const give = get('give'); if (give) return show(give);
  return onlineHomeLine('eux') || challengeLine();
}
/** « Ta séance du jour compte… » : sans bouton, « Démarrer » est juste au-dessus. */
const moveLine = (m: Move) => `<div class="ch-line soc-line mv-line"><button class="grow mv-go" data-action="friends-open" data-k="feed">${m.html}</button>${m.act === 'go-home' ? '' : `<button class="tinted mini" data-action="${m.act}" ${attrs(m.d)}>${m.btn}</button>`}</div>`;

/** Sous une séance : « Merci Léa ! ». Toujours enregistré en français, comme les autres phrases prêtes. */
export const thanks = (names: string[]) => (names.some((n) => ['Quelqu\'un', 'Un ami', tr('Quelqu\'un'), tr('Un ami')].includes(n)) ? 'Merci !' : names.length > 2 ? 'Merci à vous !' : `Merci ${names.map((n) => cleanStr(n, 20)).join(' et ')} !`);

/* ---------- Le premier ami : son lien, tout de suite ---------- */
/** Ouvre la feuille de partage du téléphone ; sans elle, copie. true : parti (ou copié). */
export async function shareText(text: string, url = '') {
  const nav: any = globalThis.navigator || {};
  if (nav.share) { try { await nav.share(url ? { text, url } : { text }); return true; } catch (e) { return false; } }
  try { await nav.clipboard.writeText(url ? `${text} ${url}` : text); toast(tr('Message copié : colle-le où tu veux')); return true; } catch (e) { toast(tr('Copie impossible ici')); return false; }
}
export function firstFriendHTML(c) {
  const sent = (c?.friends || []).filter((f) => f.status === 'sent'), at = cloudState().inv, code = cloudState().profile?.code;
  if (sent.length) return `<div class="card social-card ff-card"><b>${tr(sent.length > 1 ? '{x} doivent encore accepter' : '{x} doit encore accepter', { x: sent.map((f) => esc(f.name)).join(', ') })}</b><p class="small muted">${tr('Dès que c\'est fait, vous verrez vos semaines, et vos semaines à deux commencent.')}</p>
    <button class="primary block with-ic" data-action="fr-ping" data-id="${esc(sent[0].id)}">${ic('share')}${tr('Prévenir {x}', { x: esc(sent[0].name) })}</button>${more()}</div>`;
  const n = at ? daysBetween(at, dk()) : -1;
  return `<div class="card social-card ff-card"><b>${tr(n >= 0 ? 'Ton lien est parti' : 'Entraîne-toi avec quelqu\'un')}</b>
    <p class="small muted">${n >= 0 ? `${n === 0 ? tr('Envoyé aujourd\'hui.') : n === 1 ? tr('Envoyé hier.') : tr('Envoyé il y a {n} jours.', { n })} ${tr('Quand la personne aura son compte, sa demande arrive ici.')}` : tr('Choisis une personne, pas dix. Vous verrez vos semaines, et vos semaines à deux commencent.')}</p>
    <button class="primary block with-ic" data-action="fr-send" ${code ? '' : 'disabled'}>${ic('share')}${tr(n >= 0 ? 'Le renvoyer' : 'Envoyer mon lien')}</button>${more()}</div>`;
  function more() { return `<div class="ff-more"><button class="plain mini" data-action="fr-add">${tr('J\'ai un code')}</button><button class="plain mini" data-action="fr-mycode">${tr('Mon code')}</button></div>`; }
}

export const ACTIONS_MOVES: Record<string, (el: any) => any> = {
  /** Bravo à tous : la dernière séance de chacun, l'une après l'autre ; un refus n'arrête pas les autres. */
  'mv-all': async (el) => {
    const c = cloudCache(), me = cloudUser()?.id; if (!c || !me) return;
    const ids = String(el.dataset.ids || '').split(',').map(Number).filter((id) => id && !c.cheers.some((x) => x.event_id === id && x.from_user === me));
    const o = cloudState(), at = new Date().toISOString();
    for (const id of ids) o.cache.cheers.unshift({ event_id: id, from_user: me, to_user: [...c.feed, ...(c.gfeed || [])].find((e) => e.id === id)?.user_id, kind: 'bravo', created_at: at });
    cloudPut(o); buzz([20, 30, 20]); render();
    let bad = 0;
    for (const id of ids) { try { if ((await cloudCheer(id, 'bravo')) == null) await cloudCheer(id, 'bravo'); } catch (e) { bad++; const q = cloudState(); q.cache.cheers = q.cache.cheers.filter((x) => !(x.event_id === id && x.from_user === me)); cloudPut(q); } }
    if (bad) { render(); toast(tr(pl(bad) ? '{n} bravos ne sont pas partis : réessaie' : '{n} bravo n\'est pas parti : réessaie', { n: bad })); }
  },
  'fr-send': async () => {
    const code = cloudState().profile?.code; if (!code) return;
    if (!(globalThis.navigator as any)?.share) { openShareLink({ title: tr('Inviter un ami'), url: inviteLink(code), text: tr('Je m\'entraîne avec Stedy. Tu me rejoins ?'), note: tr('Ton ami ouvre le lien, crée son compte, et tu reçois sa demande.') }); }
    else if (!(await shareText(tr('Je m\'entraîne avec Stedy. Tu me rejoins ?'), inviteLink(code)))) return;
    const o = cloudState(); o.inv = dk(); cloudPut(o); render();
  },
  'ch-tell': (el) => { const x = social().challenges.find((y) => y.id === el.dataset.id); if (x) shareText(tr('J\'ai lancé « {c} » dans Stedy. Tu en es ? C\'est dans l\'onglet Amis.', { c: chName(x) }), appUrl()); },
  'fr-ping': () => shareText(tr('C\'est bon, je suis sur Stedy. Accepte ma demande dans l\'onglet Amis !'), appUrl()),
  'fr-write': (el) => writeTo(el.dataset.id, el.dataset.k),
};
/** « Lui écrire » : le seul geste qui touche quelqu'un qui n'ouvre plus l'app. Après trois semaines, on prend des nouvelles, sans parler d'entraînement. */
export function writeTo(id: string, k = '') {
  const n = nameOf(id, undefined, true);
  return shareText(k === 'care' ? tr('Salut {x}, ça va ? Ça me ferait plaisir de te voir un de ces jours.', { x: n }) : tr('Salut {x}, je m\'entraîne cette semaine. On y va ensemble ?', { x: n }));
}
/** Après « Faire signe » : la personne n'ouvre peut-être plus l'app. */
export const nudgeSent = (id: string) => toast(tr('Message envoyé : « Je t\'attends pour ta prochaine séance »'), () => writeTo(id), tr('Lui écrire'));
