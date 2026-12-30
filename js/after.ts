import { pl, tr } from './i18n.ts';
import { avatar, weekBoard, weeksOf } from './amis.ts';
import { cloudCache, cloudPut, cloudState, cloudUser } from './cloud.ts';
import { clubMembers, clubWeek } from './clubs.ts';
import { S, UI, addDays, daysBetween, dk, esc, weekStart, aside } from './core.ts';
import { calm, duoAll, duoMe, nudgeable, weekLeft } from './duo.ts';
import { commentsOf } from './feedlife.ts';
import { friendsOnly, nameOf, nudgedToday, onlineSumLine, watched, andList, openFriendChallenges } from './friends.ts';
import { guestEnd } from './guest.ts';
import { meets, EARLY } from './meet.ts';
import { activeChallenges, chGoal, chName, chVal, challengeState, ordSfx, chSpan, social } from './social.ts';
import { ic } from './ui.ts';

/* Stedy · after.ts (v0.10.264) : ce qui se passe avec les autres une fois l'effort fait.
   · Fin de séance, « Avec tes amis » : ce que cette séance change (série à deux, duel, défi, club, place), deux lignes au plus.
   · Le lundi : qui a bouclé la semaine, avec un bravo pour tous. On ne nomme jamais ceux qui ne l'ont pas bouclée. */

interface Line { html: string; btn?: string; act?: string; d?: Record<string, string>; feed?: boolean }
const b = (x) => `<b>${esc(x)}</b>`;
const SESS = ['session', 'cardio'];
const attrs = (d) => Object.entries<any>(d || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ');
/** « 2e », « 1re » : la place, au féminin en français. */
const place = (n) => `${n}<sup>${ordSfx(n) === 'er' ? 're' : ordSfx(n)}</sup>`;

/** Avant et après cette séance : on la retire le temps du calcul (un simple « moins un » serait faux si une activité compte déjà ce jour-là). */
export function socialGain(id: string, c = cloudCache(), today = dk()): Line[] {
  if (!cloudUser() || !c || (!friendsOnly(c).length && !(c.guilds || []).length)) return [];
  const me = cloudUser().id, quiet = calm(today);
  const snap = () => ({ mine: duoMe(today), duos: duoAll(c, today), board: weekBoard(c, today), ch: activeChallenges().filter((x) => x.online).map((x) => ({ x, st: challengeState(x, today) as any })),
    clubs: (c.guilds || []).map((g) => ({ g, ms: clubMembers(g, c, me, today) })).filter((x) => x.ms.length > 1).map(({ g, ms }) => ({ g, w: clubWeek(ms, today) })) });
  const now = snap(), all = S.sessions; let old: ReturnType<typeof snap>;
  try { S.sessions = all.filter((s) => s.id !== id); old = aside(snap); } finally { S.sessions = all; }
  const out: Line[] = [], shared = !!UI.summary?.posted && !UI.summary?.unposted;
  const lastOf = (u) => (c.feed || []).find((e) => e.user_id === u && SESS.includes(e.kind));
  // 0 · un rendez-vous tenu
  const rdv = meets(c, me, +new Date(`${today}T00:00`)).filter((m) => m.st === 'ok' && m.day === today && m.at <= Date.now() + EARLY && m.at > Date.now() - 4 * 36e5).pop();   // celui de cette séance, pas celui de ce soir
  const la = rdv && (c.feed || []).some((e) => e.user_id === rdv.u && SESS.includes(e.kind) && Math.abs(Date.parse(e.created_at) - Date.now()) < 2 * 36e5);   // v0.10.286 : sa séance est arrivée ; sinon on ne dit pas « c'est fait » à qui y est allé seul
  if (rdv) out.push({ html: la ? tr('Ton rendez-vous avec {x}, c\'est fait.', { x: b(nameOf(rdv.u, c)) }) : tr('Rendez-vous avec {x} : ta séance est notée.', { x: b(nameOf(rdv.u, c)) }), ...(quiet ? {} : { btn: tr('Remettre ça'), act: 'duo-open', d: { id: rdv.u } }) });
  // 1 · une semaine bouclée à deux
  for (const { f, d } of now.duos) {
    const p = old.duos.find((x) => x.f.id === f.id)?.d; if (!p || p.now || !d.now) continue;
    const e = lastOf(f.id), said = e && commentsOf(e.id, c).some((x) => x.user_id === me && x.body === 'Semaine bouclée à deux !');
    out.push({ html: tr(pl(d.n) ? 'Semaine bouclée avec {x} : {n} semaines à deux.' : 'Semaine bouclée avec {x} : {n} semaine à deux.', { x: b(f.name), n: d.n }), ...(e && !said ? { btn: tr('Lui dire'), act: 'cm-quick', d: { id: String(e.id), t: 'Semaine bouclée à deux !' } } : {}) });
  }
  // 2 · quelqu'un m'attendait
  const wait = (c.nudges || []).find((n) => (n.kind || 'nudge') === 'nudge' && n.to_user === me && friendsOnly(c).some((f) => f.id === n.from_user) && Date.now() - Date.parse(n.created_at) < 30 * 864e5 && !S.sessions.some((s) => s.id !== id && (s.end || 0) > Date.parse(n.created_at)));   // v0.10.286 : ma première séance depuis son signe, un mois au plus
  if (wait && shared) out.push({ html: quiet ? `${tr('{x} pense à toi', { x: b(nameOf(wait.from_user, c)) })}.` : tr('{x} t\'attendait. Ta séance est dans son fil.', { x: b(nameOf(wait.from_user, c)) }), feed: true });
  if (!quiet) {
    // 3 · ma semaine est faite, la sienne peut encore l'être
    if (old.mine.wk[0] < old.mine.pw && now.mine.wk[0] >= now.mine.pw) {
      const sent = nudgedToday(c, me), x = now.duos.filter((y) => nudgeable(y, today, c) && !sent.has(y.f.id)).sort((p, q) => p.d.b - q.d.b || q.d.n - p.d.n)[0];
      if (x) out.push({ html: tr('Ta semaine est faite. {x} en est à {c} sur {d}.', { x: b(x.f.name), c: x.d.them[0], d: x.d.them[1] }), btn: tr('Faire signe'), act: 'fr-nudge', d: { id: x.f.id } });
    }
    // 4 · le duel
    for (const { x, st } of now.ch) if (x.t === 'p' && !st.alone && !st.soon) { const p = old.ch.find((y) => y.x.id === x.id)?.st; if (p && st.v > p.v) out.push({ html: tr('Duel : tu passes de {a} à {b} %. {x} en est à {c} %.', { a: p.v, b: st.v, c: st.other, x: b(x.mine ? nameOf(x.x, c) : x.by || tr('Ton ami')) }) }); }
  }
  // 5 à 7 · défis à plusieurs, club
  for (const { x, st } of now.ch) if (x.t !== 'p' && (x.team || Object.keys(x.peers || {}).length)) { const p = old.ch.find((y) => y.x.id === x.id)?.st; if (p && st.v > p.v && !p.won) out.push({ html: st.won ? tr('« {c} » : c\'est réussi !', { c: esc(chName(x)) }) : tr('« {c} » : {v} sur {g}.', { c: esc(chName(x)), v: `<b>${chVal(x, st.v)}</b>`, g: chGoal(x) }) }); }
  for (const { g, w } of now.clubs) { const p = old.clubs.find((y) => y.g.id === g.id)?.w; if (p && w.done > p.done) out.push({ html: w.now && !p.now ? tr('{x} : objectif de la semaine atteint !', { x: b(g.name) }) : tr('+{n} pour {x} : {a} sur {b} cette semaine.', { n: w.done - p.done, x: b(g.name), a: w.done, b: w.goal }) }); }
  // 8 · une place gagnée (à trois ou plus)
  const r = now.board.find((x) => x.me), q = old.board.find((x) => x.me);
  if (!quiet && r && q && now.board.length > 2 && r.pos < q.pos && weekLeft(today) <= 4) out.push({ html: tr('Tu passes de la {a} à la {b} place cette semaine.', { a: place(q.pos), b: place(r.pos) }) });
  return out.slice(0, 2);
}
/** Sans ami : de temps en temps, à un bon moment, proposer d'inviter quelqu'un (une fois tous les 14 jours au plus). */
function askInvite(today = dk()): Line | null {
  const o = cloudState(), n = S.sessions.length, s = UI.summary, c = cloudCache();
  if (!cloudUser() || !c || (c.friends || []).length || calm(today) || !o.profile?.code) return null;
  const me = duoMe(today), full = me.wk[0] === me.pw;
  if (s.invAsk == null) { s.invAsk = ([3, 10, 25].includes(n) || s.records?.length > 0 || full) && !(o.invAsk && daysBetween(o.invAsk, today) < 14); if (s.invAsk) { o.invAsk = today; cloudPut(o); } }
  return s.invAsk ? { html: tr(full ? 'Semaine bouclée. Tu connais quelqu\'un qui s\'y mettrait ?' : s.records?.length ? 'Nouveau record. Tu connais quelqu\'un qui s\'y mettrait ?' : 'Tu connais quelqu\'un qui s\'y mettrait ?'), btn: tr('Envoyer mon lien'), act: 'fr-send' } : null;
}
/** La carte de l'écran de fin. Sans compte : rien (l'invitation à créer un compte est ailleurs). */
export function sumSocial() {
  const s = UI.summary; if (!s) return ''; if (!cloudUser()) return guestEnd();
  const fr = watched(), L: Line[] = fr ? s.social || [] : [askInvite()].filter(Boolean);
  if (!fr) return `${L.length ? card(L, '') : ''}${onlineSumLine()}`;   // profil public sans ami : la séance est partie, « Ne pas partager » doit rester là
  return card(L.filter((l) => !l.feed || !s.unposted), onlineSumLine());
  function card(lines, foot) {
    if (!lines.length && !foot) return '';
    return `<div class="card sum-soc"><h2 class="with-ic">${ic('users')}${tr(fr ? 'Avec tes amis' : 'Et à deux ?')}</h2>${lines.map((l) => `<div class="gest-row"><span class="grow">${l.html}</span>${l.btn ? `<span class="mv-b"><button class="tinted mini" ${isDone(l) ? 'disabled' : `data-action="${l.act}" ${attrs(l.d)}`}>${isDone(l) ? tr('C\'est envoyé') : l.btn}</button></span>` : ''}</div>`).join('')}${foot}</div>`;
  }
}
/** Le geste proposé est-il déjà parti ? */
function isDone(l: Line) {
  const c = cloudCache(), me = cloudUser()?.id;
  return l.act === 'fr-nudge' ? nudgedToday(c, me).has(l.d.id) : l.act === 'cm-quick' ? commentsOf(+l.d.id, c).some((x) => x.user_id === me && x.body === l.d.t) : false;
}

/** La semaine finie, entre amis : ceux qui l'ont bouclée, et leurs séances pas encore saluées. */
export function lastWeek(c = cloudCache(), me = cloudUser()?.id, today = dk()) {
  if (!c || !me) return null;
  const ws = addDays(weekStart(today), -7), mine = duoMe(today), done = friendsOnly(c).filter((f) => { const w = weeksOf(f.sum, today); return w && w.wk[1] >= w.pw; }).sort((x, y) => x.name.localeCompare(y.name, 'fr'));
  const ids = done.map((f) => (c.feed || []).find((e) => e.user_id === f.id && SESS.includes(e.kind) && dk(new Date(e.created_at)) >= ws && dk(new Date(e.created_at)) < addDays(ws, 7)))
    .filter((e) => e && !(c.cheers || []).some((x) => x.event_id === e.id && x.from_user === me)).map((e) => e.id);
  return { done, ids, me: mine.wk[1] >= mine.pw };
}
const people = (names: string[]) => (names.length === 4 ? tr('{a}, {b}, {c} et {d}', { a: b(names[0]), b: b(names[1]), c: b(names[2]), d: b(names[3]) }) : names.length > 4 ? tr('{a}, {b} et {n} autres', { a: b(names[0]), b: b(names[1]), n: names.length - 2 }) : names.length === 3 ? tr('{a}, {b} et {c}', { a: b(names[0]), b: b(names[1]), c: b(names[2]) }) : names.length === 2 ? tr('{a} et {b}', { a: b(names[0]), b: b(names[1]) }) : b(names[0]));
export function lastWeekTxt(W) {
  if (!W || !W.done.length) return '';
  const n = W.done.map((f) => f.name);
  return W.me ? tr('{x} avez bouclé la semaine.', { x: people([...n.slice(0, 2), ...(n.length > 2 ? [n.length === 3 ? n[2] : tr('{n} autres', { n: n.length - 2 })] : []), tr('toi')]) }) : tr(n.length > 1 ? '{x} ont bouclé la semaine.' : '{x} a bouclé la semaine.', { x: people(n) });
}
/** v0.10.286 · Le défi d'équipe qui vient de finir : ce qu'on a fait ensemble, puis de quoi repartir (d). Avant, un défi raté finissait sans un mot, et l'app reproposait le même.
    Raté : ce qui a été fait plus un, trois au moins, jamais plus que l'ancien. En pause, on ne propose rien et on ne parle que d'une réussite. */
export function teamEnd(c = cloudCache(), me = cloudUser()?.id, today = dk()) {
  const x = c && me ? social().challenges.filter((y) => y.team && !y.guild && y.t === 's' && y.e < today && y.e >= addDays(weekStart(today), -7) && Object.keys(y.peers || {}).length).sort((p, q) => q.e.localeCompare(p.e))[0] : null;
  if (!x || !((+c.at || 0) >= +new Date(`${addDays(x.e, 1)}T00:00`))) return null;   // les scores des autres n'ont pas été relus depuis la fin
  const st: any = challengeState(x, today), len = daysBetween(x.s, x.e) + 1, quiet = calm(today); if (st.v < 1 || (quiet && !st.won)) return null;
  const v = { x: andList(Object.keys(x.peers).map((id) => b(nameOf(id, c)))), v: st.v, g: x.g, d: chSpan(x.s, x.e) }, g = st.won ? x.g : Math.min(x.g, Math.max(3, st.v + 1)), s = weekStart(today);
  const html = st.won ? tr('Avec {x} : {v} séances sur {g}, réussi.', v) : tr(pl(st.v) ? 'Avec {x} : {v} séances sur {g} {d}.' : 'Avec {x} : {v} séance sur {g} {d}.', v), live = activeChallenges();
  const free = !quiet && weekLeft(today) >= 5 && len % 7 === 0 && live.length < 3 && !live.some((y) => y.team && !y.guild) && !openFriendChallenges(c, me).some((y) => y.team);   // quelqu'un a déjà relancé : on le rejoint
  return { id: String(x.id), v: st.v, g: x.g, html, q: free ? st.won ? tr('On remet ça ?') : tr('On repart sur {n} ?', { n: g }) : '', d: free ? { t: 's', g: String(g), s, e: addDays(s, len - 1), team: '1' } : null };
}
/** Lundi et mardi, dans le bilan de la semaine de l'accueil. */
export function weekFriendsRow(today = dk()) {
  const W = lastWeek(cloudCache(), cloudUser()?.id, today), t = lastWeekTxt(W), E = teamEnd(undefined, undefined, today);
  return `${t ? `<div class="wk-row wk-fr">${ic('users')}<span class="grow">${t}</span>${W.ids.length ? `<button class="tinted mini" data-action="mv-all" data-ids="${W.ids.join(',')}">${tr('Bravo')}</button>` : ''}</div>` : ''}${E ? `<div class="wk-row wk-fr">${ic('flag')}<span class="grow">${E.html}${E.q ? ` ${E.q}` : ''}</span>${E.d ? `<button class="tinted mini" data-action="ch-pick" ${attrs(E.d)}>${tr('Proposer')}</button>` : ''}</div>` : ''}`;
}
/** Lundi et mardi, en haut de Défis, à la place d'un classement où tout le monde est à zéro. */
export function lastWeekCard(c, me, today = dk()) {
  if (weekLeft(today) < 6) return '';
  const W = lastWeek(c, me, today), t = lastWeekTxt(W); if (!t) return '';
  return `<div class="section-label">${tr('La semaine dernière')}</div><div class="card lw-card"><div class="lw-faces">${[...(W.me ? [avatar(me, '', true)] : []), ...W.done.slice(0, 7).map((f) => avatar(f.id, f.name))].join('')}</div>
    <div class="gest-row"><span class="grow">${t}</span>${W.ids.length ? `<span class="mv-b"><button class="tinted mini" data-action="mv-all" data-ids="${W.ids.join(',')}">${tr(W.ids.length > 1 ? 'Bravo à tous' : 'Bravo')}</button></span>` : ''}</div></div>`;
}
