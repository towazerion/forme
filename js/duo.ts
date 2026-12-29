import { lastWeek, lastWeekTxt } from './after.ts';
import { pl, tr, getLang } from './i18n.ts';
import { FRIEND_WEEKS, avatar, weekBoard, weeksOf, fairWeeks } from './amis.ts';
import { afterLeft, sickOn } from './care.ts';
import { cloudCache, cloudUser, foreignData, cloudState } from './cloud.ts';
import { S, addDays, daysBetween, dk, esc, save, weekStart } from './core.ts';
import { dayPlan } from './day.ts';
import { friendsOnly, lastDay } from './friends.ts';
import { mamaAlert, mamaQuiet, postRest } from './mama.ts';
import { countedActDays, pauseOn } from './rank.ts';
import { isDay, social, ordSfx } from './social.ts';
import { ic } from './ui.ts';

/* Stedy · duo.ts (v0.10.263) : ce qu'on tient à deux, semaine après semaine.
   · Série à deux : semaines d'affilée où chacun a fait ses séances prévues. Comme la série personnelle, une semaine manquée par mois
     (par l'un ou par l'autre) la garde sans l'allonger. Le compte est retenu (S.social.duos) : il ne s'arrête plus à 10 semaines.
   · Classement de la semaine : la part de SON programme. Au-delà de 100 %, rien ne compte : on n'encourage pas à sauter le repos.
   · calm() : enceinte, jeune maman, malade, en pause ou de retour de maladie : l'app ne demande rien et n'en dit rien aux amis.
   Tout se calcule sur le téléphone, avec les résumés déjà reçus. */

/** Lundi de la version : les amitiés d'avant gardent leurs semaines passées ; les suivantes commencent la semaine où elles se nouent. */
export const DUO_FROM = '2026-12-21';
/** Jours sans séance avant de parler d'absence, au rythme de la personne : 9 pour une séance par semaine, 6 pour deux, 5 pour trois, 4 au-delà. */
export const lateAfter = (pw) => Math.max(4, Math.ceil(7 / Math.max(1, +pw || 3)) + 2);
export const calm = (today = dk()) => mamaQuiet(today) || !!mamaAlert() || !!sickOn() || pauseOn(today) || afterLeft(today) > 0;
/** v0.10.280 · Vraiment à l'arrêt : malade, série en pause, signe d'alerte, repos d'après une naissance ou un arrêt. Enceinte, en reprise ou de retour de maladie, elle s'entraîne : « en pause » serait faux. */
export const halted = (today = dk()) => !!mamaAlert(today) || !!sickOn() || pauseOn(today) || postRest(today);
/** Ma semaine en mode calme, sans objectif ni place : « 2 séances », sinon « en pause » ou « à ton rythme ». Chez moi seulement. */
export const calmTxt = (n: number, today = dk()) => (n ? tr(pl(n) ? '{n} séances' : '{n} séance', { n }) : tr(halted(today) ? 'en pause' : 'à ton rythme'));
/** Jours restants dans la semaine, aujourd'hui compris. */
export const weekLeft = (today = dk()) => 7 - daysBetween(weekStart(today), today);
/** Il manque « need » séances : est-ce encore possible d'ici dimanche, à une par jour ? */
export const canDo = (need, trainedToday, today = dk()) => need <= weekLeft(today) - (trainedToday ? 1 : 0);
/** Peut-on le demander ? Une séance, oui ; deux ou plus, seulement si elles tiennent avec du repos (trois en trois jours, non), au rythme du programme de la personne. */
export const fairAsk = (need, trainedToday, pw, today = dk(), left = weekLeft(today)) => { const days = left - (trainedToday ? 1 : 0); return need <= days && (need <= 1 || need / days <= Math.max(2 / 3, pw / 7 + 0.05)); };
/** Relancer quelqu'un pour sa semaine : si c'est raisonnable, et si la personne n'a pas décroché. */
export function nudgeable({ f, d }, today = dk(), c = cloudCache()) {
  const k = lastDay(f, c), idle = k ? daysBetween(k, today) : 99;
  return d.n > 0 && !d.now && d.b > 0 && fairAsk(d.b, f.sum?.last === today, d.w.pw, today) && idle < lateAfter(d.w.pw);
}
/** Dimanche soir : plus aucun décompte, il est trop tard pour demander quoi que ce soit. */
export const tooLate = (today = dk(), now = new Date()) => weekLeft(today) === 1 && now.getHours() >= 19;
export const trainedOn = (k = dk()) => S.sessions.some((s) => s.date === k) || countedActDays(k, k).length > 0;

/** Série à deux. memo : « lundi|semaines|mois du joker|record », ce qui est déjà gravé ; me, th : { wk : 10 semaines, pw } calées sur cette semaine. */
export function duoState(memo, me, th, origin, cacheDay, today = dk()) {
  const w0 = weekStart(today), oldest = addDays(w0, -7 * (FRIEND_WEEKS - 1));
  const ok = (w) => { const i = Math.round(daysBetween(w, w0) / 7); return me.wk[i] >= me.pw && th.wk[i] >= th.pw; };   // semaine absente : faux
  const M = /^(\d{4}-\d\d-\d\d)\|(\d{1,4})\|(\d{4}-\d\d|-)\|(\d{1,4})$/.exec(String(memo || ''));
  let s = M && isDay(M[1]) && M[1] < w0 && addDays(M[1], 7) >= oldest ? { w: M[1], n: +M[2], j: M[3], b: +M[4] } : { w: addDays(oldest, -7), n: 0, j: '-', b: M ? +M[4] : 0 };
  if (s.w < origin) s = { ...s, n: 0, j: '-' };   // amitié renouée
  const step = (w) => {
    const m = addDays(w, 6).slice(0, 7); s = { ...s, w };
    if (w < origin) return;
    if (ok(w)) s.n++; else if (s.n > 0 && s.j !== m) s.j = m; else s.n = 0;
    s.b = Math.max(s.b, s.n);
  };
  const lim = addDays(weekStart(cacheDay), -14);   // on ne grave qu'une semaine finie depuis deux semaines, vue par des résumés reçus depuis
  while (addDays(s.w, 7) < lim && addDays(s.w, 7) < w0) step(addDays(s.w, 7));
  const g = { ...s };
  while (addDays(s.w, 7) < w0) step(addDays(s.w, 7));   // les dernières semaines se recalculent : une séance envoyée en retard compte encore
  const now = ok(w0), keep = `${g.w}|${g.n}|${g.j}|${s.b}`;   // le record, lui, se retient tout de suite
  return { memo: keep, n: s.n + (now ? 1 : 0), best: Math.max(s.b, s.n + (now ? 1 : 0)), now, joker: s.j !== addDays(w0, 6).slice(0, 7) };
}
/** Première semaine qui compte pour cette amitié (la même date sur les deux téléphones). */
export function duoOrigin(f) {
  const k = String(f?.since || '').slice(0, 10), w = isDay(k) ? weekStart(k) : '';
  return w && w >= DUO_FROM ? w : addDays(DUO_FROM, -63);
}
export const duoMe = (today = dk()) => ({ wk: fairWeeks(today), pw: S.settings.perWeek || 3 });
/** Où j'en suis avec cet ami : semaines, joker, ce qu'il reste à faire à chacun. null : sa version n'envoie pas ses semaines. */
export function duoOf(f, c = cloudCache(), today = dk(), me = duoMe(today)) {
  const th = weeksOf(f?.sum, today); if (!th) return null;
  const st = duoState(social().duos?.[f.id], me, th, duoOrigin(f), dk(new Date(Math.min(c?.at || Date.now(), Date.parse(f.at) || Infinity))), today);   // v0.10.266 : on ne grave que les semaines couvertes par SON résumé, pas par ma lecture
  const a = Math.max(0, me.pw - me.wk[0]), b = Math.max(0, th.pw - th.wk[0]), left = weekLeft(today);
  const okMe = canDo(a, trainedOn(today), today), okTh = canDo(b, f.sum?.last === today, today), lost = !st.now && !(okMe && okTh);
  return { ...st, a, b, left, lost, okMe, okTh, me: [me.wk[0], me.pw], them: [th.wk[0], th.pw], w: th, danger: st.n > 0 && !st.now && !lost && !st.joker && left <= 3 };
}
/** Toutes mes séries à deux : à garder d'abord, puis les plus longues. */
export function duoAll(c = cloudCache(), today = dk()) {
  const me = duoMe(today);
  return friendsOnly(c).map((f) => ({ f, d: duoOf(f, c, today, me) })).filter((x) => x.d)
    .sort((x, y) => +y.d.danger - +x.d.danger || y.d.n - x.d.n || y.d.best - x.d.best || x.f.name.localeCompare(y.f.name, 'fr'));
}
/** Après chaque synchro : grave les semaines finies, oublie les personnes qui ne sont plus amies. */
export function syncDuos(c = cloudCache(), today = dk()) {
  if (!c || !cloudUser() || foreignData() || !(Date.now() - Date.parse(cloudState().syncAt || '') < 3600e3)) return false;
  const o = social(), old = o.duos || {}, out: Record<string, string> = {}, me = duoMe(today), fr = friendsOnly(c);
  if (!fr.length && Object.keys(old).length) return false;   // liste vide : peut-être une lecture ratée, on ne jette rien
  for (const f of fr) { const d = duoOf(f, c, today, me); const m = d ? d.memo : old[f.id]; if (m) out[f.id] = m; }
  if (JSON.stringify(out) === JSON.stringify(old)) return false;
  o.duos = out; save(); return true;
}
/** Ce qu'on en dit : [titre, phrase, à garder ?]. Jamais de reproche, jamais de demande un jour de repos ou en mode calme. */
export function duoSay(d, f, today = dk()): [string, string, boolean] {
  const x = esc(f.name), title = d.n ? tr(pl(d.n) ? '{n} semaines avec {x}' : '{n} semaine avec {x}', { n: d.n, x }) : tr('Avec {x}', { x });
  const week = tr('Cette semaine : toi {a}/{b}, {x} {c}/{d}', { a: d.me[0], b: d.me[1], x, c: d.them[0], d: d.them[1] });
  if (d.now) return [title, tr('Semaine bouclée à deux.'), false];
  if (d.a && calm(today)) return [title, halted(today) ? tr(d.n || d.best ? 'En pause : ça reprendra à ton retour.' : 'En pause pour l\'instant.') : `${tr('À ton rythme')}${d.me[0] ? ` · ${tr(pl(d.me[0]) ? '{n} séances cette semaine' : '{n} séance cette semaine', { n: d.me[0] })}` : ''}`, false];
  if (d.n && d.lost) return [title, d.joker ? tr(pl(d.n) ? 'Semaine incomplète : le joker du mois garde vos {n} semaines.' : 'Semaine incomplète : le joker du mois garde votre semaine.', { n: d.n }) : tr(pl(d.best) ? 'On repart ensemble lundi. Record : {n} semaines.' : 'On repart ensemble lundi. Record : {n} semaine.', { n: d.best }), false];
  if (d.danger && d.n > 1 && !tooLate(today) && fairAsk(d.a, trainedOn(today), d.me[1], today) && fairAsk(d.b, f.sum?.last === today, d.them[1], today)) {
    const j = tr(d.left === 1 ? 'aujourd\'hui' : 'd\'ici dimanche'), mine = d.a && !calm(today) && ['go', 'late'].includes(dayPlan(today)?.k || 'go');
    if (mine && d.b) return [title, tr(pl(d.a) ? 'Pour garder vos {n} semaines : {a} séances pour toi et {b} pour {x} {j}.' : 'Pour garder vos {n} semaines : {a} séance pour toi et {b} pour {x} {j}.', { n: d.n, j, a: d.a, b: d.b, x }), true];
    if (mine) return [title, tr(pl(d.a) ? 'Pour garder vos {n} semaines : encore {a} séances pour toi {j}.' : 'Pour garder vos {n} semaines : encore {a} séance pour toi {j}.', { n: d.n, j, a: d.a }), true];
    if (d.b && !d.a) return [title, tr(pl(d.b) ? 'Pour garder vos {n} semaines : encore {b} séances pour {x} {j}.' : 'Pour garder vos {n} semaines : encore {b} séance pour {x} {j}.', { n: d.n, j, b: d.b, x }), true];
  }
  if (d.n) return [title, week, false];
  if (calm(today)) return [title, week, false];
  if (d.best > 1) return [title, tr('Record : {n} semaines. Une semaine bouclée à deux la relance.', { n: d.best }), false];
  return [title, d.lost ? tr('Bouclez tous les deux la même semaine, et ça commence.') : week, false];
}
export function duoRow({ f, d }, me, today = dk()) {
  const [t, s, warn] = duoSay(d, f, today);
  const plain = !!d.n && !warn && s.startsWith(tr('Cette semaine : toi {a}/{b}, {x} {c}/{d}', { a: d.me[0], b: d.me[1], x: esc(f.name), c: d.them[0], d: d.them[1] }));   // le classement, juste au-dessus, le dit déjà
  return `<button class="duo-row${warn ? ' warn' : ''}" data-action="fr-open" data-id="${esc(f.id)}"><span class="am-pod">${avatar(me, '', true)}${avatar(f.id, f.name)}</span>
    <span class="grow"><b>${t}</b>${plain ? '' : `<small>${s}</small>`}</span>${d.n ? `<span class="duo-n">${ic('flame')}</span>` : ic('chevR', 'chev')}</button>`;
}
/** Sous le classement ouvert : ce qu'il me reste, quand c'est raisonnable de le dire. */
export function weekSay(rows, today = dk()) {
  const left = weekLeft(today), mine = rows.find((r) => r.me), need = mine ? Math.max(0, mine.goal - mine.done) : 0;
  const say = !mine || (need && calm(today)) ? '' : rows.every((r) => !r.done) && left > 5 ? tr('Nouvelle semaine : tout le monde repart ensemble.') : calm(today) ? '' : !need ? tr('Ta semaine est faite, bien joué.')
    : ['go', 'late'].includes(dayPlan(today)?.k || 'go') && fairAsk(need, trainedOn(today), mine.goal, today) && !tooLate(today) ? tr(pl(need) ? 'Encore {n} séances pour boucler ta semaine.' : 'Encore {n} séance pour boucler ta semaine.', { n: need }) : '';
  return say;
}
/** v0.10.286 · Amis › Défis, « Cette semaine » : ma place en une ligne, le classement entier s'ouvre d'un geste (« Classement », dans le Fil, ouvre le même). À deux, les deux scores ; à zéro, qui est en tête plutôt qu'un zéro. */
export function weekBlock(c, me, today = dk()) {
  const rows = weekBoard(c, today), r = rows.find((x) => x.me), zero = rows.every((x) => !x.done);
  if (rows.length < 2 || !r || (zero && weekLeft(today) >= 6 && !!lastWeekTxt(lastWeek(c, me, today)))) return '';   // lundi matin : la semaine finie suffit, pas un classement de zéros
  const names = (L) => (L.length > 2 ? tr('{n} amis', { n: L.length }) : L.map((x) => esc(x.name)).join(` ${tr('et')} `)), pair = rows.filter((x) => !x.me && !x.quiet && x.pos === r.pos), o = rows.find((x) => !x.me), n = { p: `${r.pos}<sup>${getLang() !== 'en' && r.pos === 1 && S.settings.profile?.sex === 'f' ? 're' : ordSfx(r.pos)}</sup>`, a: r.done, b: r.goal, x: names(pair) };
  const txt = r.quiet ? tr('Cette semaine : {x}', { x: calmTxt(r.done, today) }) : zero ? tr(weekLeft(today) > 5 ? 'Nouvelle semaine : tout le monde repart ensemble.' : 'Classement de la semaine') : rows.length < 3 ? tr('Cette semaine : toi {a}/{b}, {x} {c}/{d}', { ...n, x: esc(o.name), c: o.done, d: o.goal })
    : !r.done ? tr('Cette semaine : {x} en tête', { x: names(rows.filter((x) => x.pos === 1 && !x.quiet)) }) : tr(pair.length ? 'Cette semaine : tu es {p} avec {x}, {a}/{b}' : 'Cette semaine : tu es {p}, {a}/{b}', n);
  return `<button class="ch-line wk-one" data-action="am-board">${ic('trophy')}<span class="grow">${txt}</span>${ic('chevR', 'chev')}</button>`;
}
/** Amis › Défis, « Semaines à deux » (v0.10.265 : « série » voulait déjà dire autre chose à la salle). */
export function duoBlock(c, me, today = dk()) {
  const duos = duoAll(c, today); if (!duos.length) return '';
  // v0.10.367 : trois visages ; la phrase entière quand une série est en jeu, et dans la fiche. En pause ou malade : rien à relancer
  const quiet = calm(today), R = duos.slice(0, 3).map(({ f, d }) => ({ f, d, say: duoSay(d, f, today) })), hot = R.find((x) => x.say[2]);
  const sub = (d) => (d.n ? `${ic('flame')}${d.n}` : quiet ? calmTxt(0, today) : d.best > 0 ? tr('à relancer') : `${d.them[0]} / ${d.them[1]}`);
  return `<div class="card duo-card"><div class="duo-h">${ic('flame')}<b>${tr('Semaines à deux')}</b></div><div class="duo-3">${R.map(({ f, d, say: [t, s, warn] }) => `<button class="${warn ? 'warn' : ''}" data-action="fr-open" data-id="${esc(f.id)}">${avatar(f.id, f.name)}<b>${esc(f.name)}</b><small${d.n ? ' class="on"' : ''}>${sub(d)}</small><span class="sr-only">${t}. ${s}</span></button>`).join('')}</div>
      ${hot ? `<p class="small duo-hot"><b>${esc(hot.f.name)}</b> · ${hot.say[1]}</p>` : ''}
      ${duos.length > 3 ? `<button class="plain block mini" data-action="am-duos">${tr('Voir tout ({n})', { n: duos.length })}</button>` : ''}</div>`;
}
/** Une ligne du classement. La place n'est écrite qu'à partir de trois personnes, jamais à zéro ; semaine bouclée : une coche. */
export function boardRow(r, n, av = avatar(r.id, r.name, r.me)) {
  if (r.quiet) return `<div class="am-lb-row me quiet"><span class="pos">·</span>${av}<span class="grow">${esc(r.name)}</span><span class="pts">${calmTxt(r.done)}</span></div>`;
  const pos = r.ratio >= 1 ? `<span class="pos ok">${ic('check')}</span>` : `<span class="pos">${n > 2 && r.done ? r.pos : '·'}</span>`;
  const ami = !r.me && !!cloudCache()?.friends?.some((f) => f.id === r.id && f.status === 'friend'), tag = ami ? 'button' : 'div';
  return `<${tag} class="am-lb-row ${r.me ? 'me' : ''}"${ami ? ` data-action="fr-open" data-id="${esc(r.id)}"` : ''}>${pos}${av}<span class="grow">${esc(r.name)}</span>
    <span class="am-bar" aria-hidden="true"><i style="width:${Math.round(r.ratio * 100)}%"></i></span><span class="pts" aria-label="${tr(pl(r.done) ? '{a} séances sur {b}' : '{a} séance sur {b}', { a: r.done, b: r.goal })}">${r.done}/${r.goal}</span></${tag}>`;
}
