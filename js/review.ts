import { plusTag, plusDot } from './plusui.ts';
import { afterLeft, careLoad, careZones, recovLeft, sickOn, zonesTxt } from './care.ts';
import { CARDIO, heartBar, heartMinutes } from './cardio.ts';
import { cycleRedFlag } from './cycle.ts';
import { $, BU, MUSCLES, S, U, UI, actsOf, addDays, avg7, bodySvg, bwN, catalogOf, daysBetween, distT, dk, duringRender, esc, fmtDate, fmtMin, fromKey, groupOf, kcalGoalOf, kcalOf, ld, muscleBadge, muscleColor, norm, nutritionAdvice, protOf, repsAt, stagnation, timed, topW, weekStart, z2, shortGroup } from './core.ts';
import { calm, halted } from './duo.ts';
import { foodNoted } from './foodlog.ts';
import { lumi } from './home.ts';
import { LOC, nf, pl, tr } from './i18n.ts';
import { goalsOn } from './lifts.ts';
import { mamaMode, mamaModeAt, mamaNoGoal, mamaOn } from './mama.ts';
import { hourTxt } from './meet.ts';
import { isMinor, profileOf } from './plan.ts';
import { plusAsk, plusOn } from './plus.ts';
import { pauseOn, weekLog, weekPaused } from './rank.ts';
import { comeback, cutOf, deloadDue, deloadOn, e1rm } from './session.ts';
import { MUSCLE_RANGE, cardioKm, counted, lowMuscles, monthStart, muscleRange, periodStats, plannedSets, programGroups, setCredit, yearToShare } from './stats.ts';
import { unfold, buzz, ic, showSheet, srSay } from './ui.ts';
/* Stedy · review.ts (v0.10.311) : « Bilan du mois » et « Bilan de l'année » (Stedy+).
   Gratuit : la phrase, les séances, le temps, les records ; pour l'année, la première page, les mois et l'image à partager. Stedy+ : le détail.
   Rien n'est stocké : tout se recalcule des séances, repas et pesées. Une seule lecture de l'historique par bilan.
   Règles : un mois calme n'est jamais un reproche ; grossesse et après une naissance : aucune charge comparée, aucun poids ; avant 18 ans : pas de poids ;
   malade, en pause, zone ménagée, retour d'absence, semaine légère : aucune action ne pousse à en faire plus. */

type Prog = { n: string; a: number; b: number; p: number; k: 'kg' | 'lest' | 'reps' | 's' };
type ExRow = { name: string; days: number; sets: number; prog: Prog | null };
const cap1 = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const dayMonth = (d: string) => fmtDate(d, { day: 'numeric', month: 'long', year: undefined });   // l'année est déjà en titre
const nSes = (n: number) => tr(pl(n) ? '{n} séances' : '{n} séance', { n });
const nRec = (n: number) => tr(pl(n) ? '{n} records' : '{n} record', { n });
const monthName = (k: string, year = false) => fromKey(k).toLocaleDateString(LOC(), { month: 'long', ...(year ? { year: 'numeric' } : {}) });
/** Un jour de grossesse, ou d'après une naissance, dans la période : on ne compare ni charges ni poids. */
export const mamaIn = (from: string, to: string) => { for (let d = from; d < to; d = addDays(d, 7)) if (mamaModeAt(d)) return true; return !!mamaModeAt(to); };

/** Ce qui a été fait dans une période, exercice par exercice, et ce qui a monté. Référence : le meilleur d'avant la période ; à défaut, la première des trois séances (ou plus) de la période, comme pour la carte de l'année.
    Avec charge : force estimée. Lesté : le lest (la formule ne voit pas le corps). Sans charge : les répétitions, ou les secondes. Assistance : pas de comparaison. */
export function reviewEx(from: string, to: string): ExRow[] {
  const M = new Map<string, any>();
  for (const s of S.sessions) {
    if (s.date > to) continue; const now = s.date >= from;
    for (const r of s.results || []) {
      if (!counted(r)) continue;
      const k = norm(r.name); let x = M.get(k);
      if (!x) M.set(k, x = { name: r.name, bw: !!catalogOf(r.name)?.bw, held: timed(r.name), days: new Set(), sets: 0, was: {}, first: {}, best: {}, d1: '' });
      if (now) { x.name = r.name; x.days.add(s.date); x.sets += r.sets || 0; }
      const ok = r.outcome === 'done' || r.outcome === 'easy', v: Record<string, number> = {};
      if (r.w > 0 && !x.bw && !x.held) { const e = e1rm(r); if (e) v.kg = e; } else if (r.w > 0 && ok) v.lest = topW(r); else if (!(r.w < 0) && ok) v[x.held ? 's' : 'reps'] = repsAt(r);
      for (const [u, n] of Object.entries(v)) if (n > 0) {
        if (!now) x.was[u] = Math.max(x.was[u] || 0, n);
        else { x.best[u] = Math.max(x.best[u] || 0, n); if (!x.d1 || s.date < x.d1) { x.d1 = s.date; x.first = {}; } if (s.date === x.d1) x.first[u] = Math.max(x.first[u] || 0, n); }
      }
    }
  }
  return [...M.values()].filter((x) => x.days.size).map((x) => {
    let prog: Prog | null = null;
    for (const k of ['kg', 'lest', 's', 'reps'] as const) {
      const b = x.best[k], a = x.was[k] || (x.days.size > 2 && !Object.keys(x.was).length ? x.first[k] : 0); if (!b || !a) continue;
      const p = Math.round(((b - a) / a) * 100); if (b > a && p > 0 && p < 400) prog = { n: x.name, a, b, p, k }; break;
    }
    return { name: x.name, days: x.days.size, sets: x.sets, prog };
  });
}
const rises = (L: ExRow[]) => L.map((x) => x.prog).filter(Boolean).sort((a, b) => b.p - a.p) as Prog[];
/** « 62,5 → 66 kg », « +5 → +10 kg », « 8 → 11 reps ». */
export const progTxt = (g: Prog) => (g.k === 'kg' ? `${ld(Math.round(g.a * 2) / 2)} → ${ld(Math.round(g.b * 2) / 2)} ${U()}` : g.k === 'lest' ? `+${ld(g.a)} → +${ld(g.b)} ${U()}` : `${g.a} → ${g.b} ${g.k === 's' ? 's' : tr('reps')}`);

/** Séances de cardio et sorties d'une période (même compte que la carte « Cardio »). */
export function cardioIn(from: string, to: string) {
  const L = S.sessions.filter((s) => s.cardio && s.date >= from && s.date <= to), A = Object.keys(S.activities || {}).filter((d) => d >= from && d <= to).flatMap((d) => actsOf(d).filter((a) => a?.out || CARDIO[a?.sport]));
  return { n: L.length + A.length, min: Math.round(L.reduce((t, s) => t + (s.duration || 0), 0) / 60) + A.reduce((t, a) => t + (+a.min || 0), 0), km: cardioKm(from, to) };
}

/* ---------- Le mois ---------- */
export type MonthDeep = ReturnType<typeof monthDeep>;
export function monthDeep(day = dk(), today = dk()) {
  const ms = monthStart(day), end = addDays(monthStart(addDays(ms, 31)), -1), to = end < today ? end : today, cur = to !== end || end === today;
  const pms = monthStart(addDays(ms, -1)), pend = addDays(ms, -1), same = addDays(pms, daysBetween(ms, to)), pto = cur && same < pend ? same : pend;
  const st = periodStats(ms, to), prev = periodStats(pms, pto), ss = S.sessions.filter((s) => s.date >= ms && s.date <= to), first = S.sessions.reduce((m, s) => (!m || s.date < m ? s.date : m), '');
  const mama = mamaIn(ms, to), quiet = mama || weekPaused(ms, to) || (cur && calm(today)), ex = reviewEx(ms, to), up = mama ? [] : rises(ex);
  // séries par semaine : le mois ramené à 7 jours, compté depuis la toute première séance
  const from = first > ms ? first : ms, days = Math.max(7, daysBetween(from, to) + 1), raw: Record<string, number> = {}, sets: Record<string, number> = {};
  for (const s of ss) for (const r of s.results || []) if (counted(r)) for (const [k, v] of setCredit(r.name, r.sets || 0)) raw[k] = (raw[k] || 0) + v;
  for (const k of Object.keys(raw)) sets[k] = Math.round((raw[k] * 7) / days);
  const groups = Object.keys(raw).length ? Object.keys(MUSCLE_RANGE).filter((g) => sets[g] || programGroups().includes(g)) : [];
  // une semaine appartient au mois de son jeudi
  const weeks = weekLog(today).filter((w) => { const j = addDays(w.ws, 3); return j >= ms && j <= end; });
  const late = ss.some((s) => s.back || s.recov || s.deload || s.soft);   // charges allégées exprès par l'app
  // poids : deux moyennes de 7 jours, à une semaine au moins d'écart ; jamais avant 18 ans, enceinte ou après une naissance
  const W = S.weights.filter((w) => w.date >= addDays(ms, -6) && w.date <= to).map((w) => w.date).sort(), wOff = mama || mamaNoGoal(today) || isMinor(profileOf());
  const w0 = W.length ? avg7(W[0] > ms ? W[0] : ms) : null, w1 = W.length ? avg7(W[W.length - 1]) : null, weight = !wOff && w0 != null && w1 != null && daysBetween(W[0], W[W.length - 1]) >= 7 ? { a: w0, b: w1, n: W.filter((d) => d >= ms).length } : null;
  const fd = Array.from({ length: daysBetween(ms, to) + 1 }, (_, i) => addDays(ms, i)).filter((d) => foodNoted(d, today)), av = (f) => Math.round(fd.reduce((t, d) => t + f(d), 0) / fd.length);
  const food = fd.length >= 4 ? { n: fd.length, kcal: av(kcalOf), aim: av(kcalGoalOf), prot: av(protOf) } : null;
  const live = cur || (ms === monthStart(addDays(monthStart(today), -1)) && +today.slice(8) <= 10);   // le mois en cours, ou celui qui vient de finir : il reste quelque chose à décider
  const acts = Object.keys(S.activities || {}).filter((d) => d >= ms && d <= to).flatMap((d) => actsOf(d).filter((a) => a && a.sport !== 'work'));   // un mois de sorties ou de tennis sans séance n'est pas un mois vide
  return { ms, end, to, cur, live, acts: { n: acts.length, min: acts.reduce((t, a) => t + (+a.min || 0), 0) }, st, prev, pms, first, mama, quiet, late, ex, up, days, sets, groups, weeks, weight, food, cardio: cardioIn(ms, to), heart: Math.round((heartMinutes(ms, to) * 7) / days) };
}
/** L'essentiel du mois, en une phrase. Un mois calme se dit gentiment, une baisse ne se dit pas. */
export function monthSay(M: MonthDeep) {
  const n = M.st.n, done = M.weeks.filter((w) => w.status !== 'current');
  if (!n && M.acts.n) return tr(pl(M.acts.n) ? '{n} activités, {t} en tout : bouger, ça compte.' : '{n} activité, {t} en tout : bouger, ça compte.', { n: M.acts.n, t: fmtMin(M.acts.min * 60) });
  if (!n) return tr(M.cur ? (M.quiet ? 'Un mois calme pour l\'instant. Tu reprendras quand ce sera le bon moment.' : 'Pas encore de séance ce mois-ci : une seule suffit pour le lancer.') : 'Un mois calme. Ça arrive, et ça n\'efface rien de ce que tu as construit.');
  if (M.quiet) return tr(pl(n) ? '{n} séances, à ton rythme : c\'est ce qu\'il fallait.' : '{n} séance, à ton rythme : c\'est ce qu\'il fallait.', { n });
  if (M.first >= M.ms) return tr(pl(n) ? 'Ton premier mois : {n} séances. Les bases sont posées.' : 'Ton premier mois : {n} séance. C\'est parti.', { n });
  if (done.length >= 3 && done.every((w) => w.status === 'full')) return tr('Toutes tes semaines à l\'objectif, avec {x}.', { x: M.st.rec ? tr('{a} et {b}', { a: nSes(n), b: nRec(M.st.rec) }) : nSes(n) });
  if (n > M.prev.n && M.prev.n) return tr(M.cur ? '{x} : {d} de plus qu\'au même moment en {m}.' : '{x} : {d} de plus qu\'en {m}.', { x: nSes(n), d: n - M.prev.n, m: monthName(M.pms) });
  if (M.st.rec) return tr(pl(M.st.rec) ? '{x}, et {n} records battus.' : '{x}, et {n} record battu.', { x: nSes(n), n: M.st.rec });
  if (M.up.length) return tr(pl(M.up.length) ? '{x}, et {n} exercices en progrès.' : '{x}, et {n} exercice en progrès.', { x: nSes(n), n: M.up.length });
  return tr('{x} et {t} d\'entraînement : tu entretiens tes acquis.', { x: nSes(n), t: fmtMin(M.st.min * 60) });
}
/** Exercices de la rotation qui ne montent plus, d'après la règle de l'app (session.ts). Rien quand c'est l'app ou la santé qui retient les charges. */
function stuckNow(): string[] {
  if (calm() || cutOf() || deloadOn() || recovLeft()) return [];
  const Z = careZones();
  return [...new Set<string>(S.templates.filter((t) => t.rotation).flatMap((t) => (t.exercises || []).map((x) => x.name)))].filter((n) => (!Z.length || !careLoad(n, Z).l) && stagnation(n));
}
type Act = { ic: string; t: string; d: string; a: string; v?: Record<string, string> };
/** Une à trois choses à faire, dans l'ordre : la santé, puis ce qui aide le plus. Chacune mène à un écran qui existe déjà. */
export function monthActs(M: MonthDeep, stuck = stuckNow(), today = dk()): Act[] {
  const L: Act[] = [], home = { tab: 'home' }, Z = careZones(today);
  if (sickOn()) return [{ ic: 'shield', t: tr('Te remettre d\'abord'), d: `${tr(sickOn().k === 'light' ? 'Une séance douce ou une marche, si tu te sens d\'attaque.' : 'Du repos pour l\'instant.')} ${tr('Au retour, tes deux premières séances seront allégées.')}`, a: 'sick-open' }];
  if (mamaMode(today)) return [{ ic: 'heart', t: tr('Avancer à ton rythme'), d: tr('L\'accueil te propose chaque jour ce qui convient en ce moment.'), a: 'goto', v: home }, ...(mamaOn() ? [{ ic: 'calendar', t: tr('Noter comment tu te sens'), d: tr('Tes séances en tiennent compte.'), a: 'cycle-open' }] : [])];
  // avant 18 ans : la balance ne donne pas de chose à faire, sauf un vrai signal (trop peu mangé, règles absentes)
  const minor = isMinor(profileOf()), N: any = nutritionAdvice(), food = N && (N.low || N.lock || ((!minor || N.tone === 'warn') && /^(?:kcal-|cycle-open|goal-set)/.test(N.action || '')));
  if (food) L.push(N.action === 'cycle-open' ? { ic: 'calendar', t: tr('Faire le point sur ton cycle'), d: N.text, a: 'cycle-open' } : { ic: 'food', t: tr(N.low ? 'Manger assez' : 'Ajuster tes calories'), d: N.text, a: 'goto', v: { tab: 'food' } });
  if (Z.length) L.push({ ic: 'shield', t: tr('Ménager {z}', { z: zonesTxt(Z) }), d: tr('Tes séances s\'adaptent. Dis-le quand ça va mieux.'), a: 'care-open' });
  if (pauseOn(today) || comeback(today) || recovLeft() || afterLeft(today)) L.push({ ic: 'play', t: tr('Reprendre en douceur'), d: recovLeft() ? tr(recovLeft() > 1 ? 'Tes {n} prochaines séances sont allégées. Ensuite, tu reprends comme avant.' : 'Ta prochaine séance est allégée. Ensuite, tu reprends comme avant.', { n: recovLeft() }) : tr(comeback(today) ? 'L\'app allège ta première séance, puis te fait remonter vite.' : 'Ta série est en pause. Reprends quand c\'est le bon moment.'), a: 'goto', v: home });
  const free = !Z.length && !calm(today) && !comeback(today) && !recovLeft() && !deloadOn(today), light = free && deloadDue(today);
  const push = free && !N?.low && !cycleRedFlag(today);   // rien de plus lourd ni de plus long quand quelque chose retient, ni quand on mange trop peu ou que les règles ont disparu
  if (push && M.cur && !M.st.n) L.push({ ic: 'play', t: tr('Faire une séance'), d: tr('Elle t\'attend sur l\'accueil, déjà prête.'), a: 'goto', v: home });
  const wk = M.weeks.filter((w) => w.status !== 'current' && w.status !== 'pause'), miss = wk.filter((w) => w.n < w.goal).length;
  if (deloadOn(today)) L.push({ ic: 'history', t: tr('Finir ta semaine légère'), d: tr('Tes charges habituelles reviennent juste après.'), a: 'goto', v: home });
  if (light) L.push({ ic: 'history', t: tr('Une semaine légère'), d: tr('Tu enchaînes les semaines : alléger 7 jours aide à repartir.'), a: 'deload-ask' });
  if (push && stuck.length) L.push({ ic: 'up', t: tr('Débloquer {x}', { x: tr(stuck[0]) }), d: tr('Pas de progrès depuis 4 séances : la prochaine te proposera d\'alléger ou d\'en changer.'), a: 'ex-sheet', v: { name: stuck[0] } });
  if (push && wk.length && miss * 2 >= wk.length) L.push({ ic: 'calendar', t: tr('Choisir tes jours'), d: tr('Des jours fixes aident à tenir, et une séance manquée se décale.'), a: 'days-open' });
  // des muscles un peu justes : seulement si les séances ont été faites (sinon c'est la séance qui manque, pas les séries)
  // … ni quand une semaine légère est proposée ; le plus loin du conseillé d'abord, à deux séries près
  const gap = (g) => muscleRange(g)[0] - (M.sets[g] || 0), plan = plannedSets(), low = push && !light && M.days >= 21 && !(miss * 2 >= wk.length && wk.length) ? lowMuscles(M.sets, M.groups).filter((g) => gap(g) > 1 && (plan[g] || 0) < muscleRange(g)[0]).sort((a, b) => gap(b) - gap(a)) : [];
  if (low.length && low.length < M.groups.length) L.push({ ic: 'target', t: tr('Un peu plus pour : {g}', { g: tr(low[0]) }), d: tr('{a} séries par semaine en moyenne, {b} à {c} conseillées.', { a: M.sets[low[0]] || 0, b: muscleRange(low[0])[0], c: muscleRange(low[0])[1] }), a: 'mv-open', v: { g: low[0] } });
  if (push && !M.cardio.n) L.push({ ic: 'steps', t: tr('Une marche par semaine'), d: tr('Vingt minutes suffisent pour commencer, à ton allure.'), a: 'out-open' });
  if (push && !light && M.up[0]?.k === 'kg' && !goalsOn().some((g) => !g.done) && !minor && !(+profileOf().age >= 65)) L.push({ ic: 'flag', t: tr('Viser une charge'), d: tr('{x} monte bien : fixe-toi un but, l\'app suit où tu en es.', { x: tr(M.up[0].n) }), a: 'lg-new', v: { name: M.up[0].n } });
  if (!food && !M.food && !minor) L.push({ ic: 'food', t: tr('Noter trois jours de repas'), d: tr('De quoi voir si tu manges assez pour tes séances.'), a: 'goto', v: { tab: 'food' } });
  if (!L.length) L.push({ ic: 'check', t: tr('Ne rien changer'), d: tr('Tout se tient : refais le même mois.'), a: 'goto', v: home });
  return L.slice(0, 3);
}
const actRow = (x: Act) => `<button class="food-row bm-act" data-action="${x.a}"${Object.entries(x.v || {}).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')}><span class="learn-ic">${ic(x.ic)}</span><span class="grow"><b>${esc(x.t)}</b><small>${esc(x.d)}</small></span>${ic('chevR', 'chev')}</button>`;
const exRow = (n: string, end: string) => `<button class="list-item as-row" data-action="ex-sheet" data-name="${esc(n)}">${muscleBadge(groupOf(n), 28)}<span class="grow my-ex-n">${esc(tr(n))}</span>${end}${ic('chevR', 'chev')}</button>`;
const progEnd = (g: Prog) => `<span class="my-ex-v"><b>${progTxt(g)}</b><small>+${g.p}${tr(' %')}</small></span>`;
const timeB = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}<small>h</small>${z2(min % 60)}` : `${min}<small>min</small>`);
const tile = (v: string | number, l: string, good = false) => `<div class="stat ${good ? 'good' : ''}"><b>${v}</b><span>${l}</span></div>`;
/** Les parties du bilan complet : titre et résumé (visibles par tous), contenu (Stedy+). Une partie sans donnée n'existe pas. */
export function monthParts(M: MonthDeep): { ic: string; t: string; s: string; h: string }[] {
  const P = [], stuck = M.live ? stuckNow() : [], some = M.ex.length > 0;
  if (M.mama && some) { const L = [...M.ex].sort((a, b) => b.days - a.days); P.push({ ic: 'dumbbell', t: tr('Ce que tu as travaillé'), s: tr(pl(L.length) ? '{n} exercices' : '{n} exercice', { n: L.length }), h: L.slice(0, 5).map((x) => exRow(x.name, `<span class="my-ex-v">${nSes(x.days)}</span>`)).join('') }); }
  if (!M.mama && some) P.push({ ic: 'up', t: tr('Ce qui monte'), s: M.up.length ? tr(pl(M.up.length) ? '{n} exercices ont progressé' : '{n} exercice a progressé', { n: M.up.length }) : tr('Tes charges, exercice par exercice'),
    h: M.up.length ? `${M.up.slice(0, UI.bmAll ? 99 : 5).map((g) => exRow(g.n, progEnd(g))).join('')}${M.up.length > 5 ? `<button class="plain block mini" data-action="bm-all" aria-expanded="${!!UI.bmAll}">${UI.bmAll ? tr('Voir moins') : tr('Voir les {n} exercices', { n: M.up.length })}</button>` : ''}<p class="small muted bm-foot">${tr('Force max estimée, comparée à ton meilleur niveau d\'avant.')}</p>`
      : `<p class="bm-p">${tr(M.late ? 'L\'app a allégé tes charges exprès ce mois-ci : la suite remonte.' : 'Pas de nouveau maximum ce mois-ci : tes charges se maintiennent, et c\'est déjà un résultat.')}</p>` });
  if (stuck.length) P.push({ ic: 'pause', t: tr('Ce qui stagne'), s: tr(pl(stuck.length) ? '{n} exercices, et quoi faire' : '{n} exercice, et quoi faire', { n: stuck.length }), h: `${stuck.slice(0, 4).map((n) => exRow(n, '')).join('')}<p class="small muted bm-foot">${tr('À ta prochaine séance, l\'app te proposera d\'alléger ou de changer d\'exercice. Vérifie aussi ton sommeil et tes calories.')}</p>` });
  if (M.groups.length) {
    const max = Math.max(12, ...M.groups.map((g) => Math.max(M.sets[g] || 0, muscleRange(g)[1] + 2)));
    P.push({ ic: 'target', t: tr('Séries par muscle'), s: tr(M.quiet ? '{n} muscles, par semaine' : '{n} muscles, comparés au conseillé', { n: M.groups.length }), h: `<div class="mv-rows bm-mv">${M.groups.map((g) => { const n = M.sets[g] || 0, [lo, hi] = muscleRange(g), full = Object.keys(MUSCLES).find((m) => shortGroup(m) === g);
      return `<div class="mv-row ${n === 0 ? 'none' : ''}" style="--mc:${muscleColor(full)}">${muscleBadge(full, 26)}<span class="mv-name">${esc(tr(g))}</span><span class="mv-bar">${M.quiet ? '' : `<i class="mv-zone" style="left:${(lo / max) * 100}%;width:${((hi - lo) / max) * 100}%"></i>`}<i class="mv-fill" style="width:${(n / max) * 100}%"></i></span><b class="mv-n">${n}</b></div>`; }).join('')}</div>
      <p class="small muted bm-foot">${tr('Moyenne par semaine.')}${M.quiet ? '' : ` ${tr('La zone claire est la fourchette conseillée pour progresser.')}`}</p>` });
  }
  if (M.weeks.some((w) => w.n)) {
    const J = M.weeks.filter((w) => w.status !== 'current' && w.status !== 'pause'), ok = J.filter((w) => w.status === 'full').length;
    P.push({ ic: 'calendar', t: tr('Régularité'), s: tr('Semaine par semaine'), h: `<div class="bm-weeks" style="--n:${M.weeks.length}">${M.weeks.map((w) => `<div class="stat ${!M.quiet && w.status === 'full' ? 'good' : ''}"><b>${w.n}${M.quiet || w.status === 'pause' ? '' : `<small>/${w.goal}</small>`}</b><span>${w.status === 'pause' ? tr('pause') : fmtDate(w.ws, { day: 'numeric', month: 'short' }).replace('.', '')}</span></div>`).join('')}</div>
      <p class="small muted bm-foot">${tr('Séances et sports de chaque semaine, du lundi au dimanche.')}${!M.quiet && J.length > 1 && ok * 2 >= J.length ? ` ${tr('Objectif tenu {a} fois sur {b}.', { a: ok, b: J.length })}` : ''}</p>` });
  }
  if (M.cardio.n) P.push({ ic: 'heart', t: tr('Cardio'), s: `${nSes(M.cardio.n)} · ${fmtMin(M.cardio.min * 60)}`, h: `<div class="stats ${M.cardio.km ? 'three' : 'two'}">${tile(M.cardio.n, tr(pl(M.cardio.n) ? 'séances' : 'séance'))}${tile(timeB(M.cardio.min), tr('de cardio'))}${M.cardio.km ? tile(distT(M.cardio.km).replace(/\s(km|mi)$/, '<small>$1</small>'), tr('parcourus')) : ''}</div>
    ${M.mama || halted() || isMinor(profileOf()) ? '' : `<p class="small muted bm-avg">${tr('Par semaine, en moyenne :')}</p>${heartBar(M.heart)}`}` });
  if (M.weight || M.food) P.push({ ic: 'scale', t: tr(M.weight && M.food ? 'Poids et calories' : M.weight ? 'Poids' : 'Calories'), s: tr(M.weight ? 'Du début à la fin du mois' : 'Ta moyenne par jour'), h: `<div class="bm-body">
    ${M.weight ? `<div class="wk-row">${ic('scale')}<span><b>${bwN(M.weight.a) === bwN(M.weight.b) ? '' : `${bwN(M.weight.a)} → `}${bwN(M.weight.b)} ${BU()}</b><small>${tr(bwN(M.weight.a) === bwN(M.weight.b) ? 'stable (moyennes sur 7 jours)' : 'moyennes sur 7 jours, au début et à la fin')}</small></span></div>` : ''}
    ${M.food ? `<div class="wk-row">${ic('food')}<span><b>${tr('{a} kcal par jour en moyenne', { a: nf(M.food.kcal) })}</b><small>${tr('pour {a} prévues · {p} g de protéines · {n} jours notés', { a: nf(M.food.aim), p: nf(M.food.prot), n: M.food.n }).replace(/(\d+) (\S+) (\S+)$/, '$1\u00a0$2\u00a0$3')}</small></span></div>` : ''}</div>` });
  if (M.live) { const A = monthActs(M, stuck); P.push({ ic: 'flag', t: tr(M.cur && +M.to.slice(8) > 20 ? 'Le mois prochain' : 'Et maintenant'), s: tr(pl(A.length) ? '{n} choses à faire, prêtes à lancer' : '{n} chose à faire, prête à lancer', { n: A.length }), h: A.map(actRow).join('') }); }
  return P;
}
/** Le premier mois où quelque chose est noté. */
const firstMonth = () => monthStart([S.sessions.reduce((m, s) => (!m || s.date < m ? s.date : m), ''), ...Object.keys(S.activities || {})].filter(Boolean).sort()[0] || dk());
export function monthReviewHTML(day = UI.bmM || dk(), full = plusOn()) {
  const M = monthDeep(day), P = M.st.n || M.cardio.n || M.food ? monthParts(M) : [], nEx = M.ex.length;
  const nav = (d: number, off: boolean) => `<button class="icon" data-action="bm-go" data-d="${d}" ${off ? 'disabled' : ''} aria-label="${tr(d < 0 ? 'Mois d\'avant' : 'Mois d\'après')}">${ic(d < 0 ? 'chevL' : 'chevR')}</button>`;
  return `<div class="recap-nav bm-nav">${nav(-1, M.ms <= firstMonth())}<p aria-live="polite"><b>${cap1(monthName(M.ms, true))}</b>${M.cur ? `<small>${tr('en cours')}</small>` : ''}</p>${nav(1, M.cur)}</div>
    <p class="bm-say">${monthSay(M)}</p>
    ${M.st.n ? `<div class="stats three">${tile(M.st.n, tr(pl(M.st.n) ? 'séances' : 'séance'))}${tile(timeB(M.st.min), tr('au total'))}${M.mama ? tile(nEx, tr(pl(nEx) ? 'exercices' : 'exercice')) : tile(M.st.rec, tr(pl(M.st.rec) ? 'records' : 'record'), M.st.rec > 0)}</div>` : ''}
    ${!P.length ? (M.cur ? `<button class="tinted block with-ic bm-home" data-action="goto" data-tab="home">${ic('play')}${tr('Voir ma séance du jour')}</button>` : '')
      : full ? P.map((p) => `<div class="section-label">${p.t}</div>${p.h}`).join('')
        : `<div class="section-label">${tr('Dans le bilan complet')}</div><ul class="plus-list">${P.map((p) => `<li class="plus-row bm-row"><span class="learn-ic">${ic(p.ic)}</span><span class="grow"><b>${p.t}</b><small>${p.s}</small></span></li>`).join('')}</ul>
      <button class="primary block" data-action="bm-full">${tr('Voir le bilan complet')}${plusTag('on-btn')}</button>`}`;
}
/** Le mois demandé : à l'ouverture, celui en cours ; les tout premiers jours, celui qui vient de finir. */
export const reviewMonth = (today = dk()) => { const p = addDays(monthStart(today), -1); return +today.slice(8) <= 5 && periodStats(monthStart(p), p).n ? monthStart(p) : monthStart(today); };
const paintMonth = () => { duringRender(() => { $('#sheet-body').innerHTML = monthReviewHTML(UI.bmM); }); };
export function openMonthReview(day = '', keep = false) {
  if (!keep) { UI.bmM = day || reviewMonth(); UI.bmAll = false; }
  $('#sheet-title').textContent = tr('Bilan du mois'); paintMonth(); showSheet();
}

/* ---------- L'année ---------- */
export type YearDeep = ReturnType<typeof yearDeep>;
export function yearDeep(y = +dk().slice(0, 4), today = dk()) {
  const ys = `${y}-01-01`, ye = `${y}-12-31`, to = ye < today ? ye : today, st = periodStats(ys, to), ss = S.sessions.filter((s) => s.date >= ys && s.date <= to), mama = mamaIn(ys, to);
  const months = Array(12).fill(0), days = Array(7).fill(0), hours: number[] = [], sets: Record<string, number> = {};
  for (const s of ss) {
    const d = fromKey(s.date), e = s.end ? new Date(s.end) : null; months[d.getMonth()]++; days[(d.getDay() + 6) % 7]++;
    // une séance ajoutée après coup est datée de 18 h pile : elle ne dit rien de l'heure
    if (e && s.duration && !(e.getHours() === 18 && +e % 36e5 === 0)) { const b = new Date(+e - s.duration * 1000); hours.push(b.getHours() * 60 + b.getMinutes()); }
    for (const r of s.results || []) if (counted(r)) for (const [k, v] of setCredit(r.name, r.sets || 0)) sets[k] = (sets[k] || 0) + v;
  }
  const L = weekLog(today).filter((w) => { const j = addDays(w.ws, 3); return j >= ys && j <= ye; });
  // semaines d'après les séances seules (weekLog compte aussi les sports : « 3 séances sur 4 semaines »)
  const W = new Map<string, { ws: string; n: number; min: number }>(); for (const s of ss) { const ws = weekStart(s.date), w = W.get(ws) || { ws, n: 0, min: 0 }; w.n++; w.min += (s.duration || 0) / 60; W.set(ws, w); }
  const week = [...W.values()].map((w) => ({ ...w, min: Math.round(w.min) })).sort((a, b) => b.n - a.n || b.min - a.min).find((w) => w.n > 1) || null;
  const ex = reviewEx(ys, to), fav = [...ex].sort((a, b) => b.days - a.days || b.sets - a.sets), first = S.sessions.reduce((m, s) => (!m || s.date < m ? s.date : m), '');
  const known = new Set<string>(); for (const s of S.sessions) if (s.date < ys) for (const r of s.results || []) if (counted(r)) known.add(norm(r.name));
  hours.sort((a, b) => a - b);
  return { y, to, st, months, days, hour: hours.length > 3 ? hours[hours.length >> 1] : null, sets, week, run: Math.max(0, ...L.map((w) => w.run || 0)), weeks: W.size, ex, fav, up: mama ? [] : rises(ex), fresh: known.size ? ex.filter((x) => !known.has(norm(x.name))).length : 0, mama, first, over: ye <= today || today.slice(5, 7) === '12' };
}
/** La phrase d'ouverture : une année commencée en route, ou presque vide, se lit aussi avec plaisir. */
export function yearSay(Y: YearDeep) {
  const n = Y.st.n; if (!n) return tr('Cette page se remplira dès ta première séance de l\'année.');
  const began = Y.first >= `${Y.y}-02-01`;
  if (n < 6) return tr(pl(n) ? 'Un début, et il compte : {n} séances.' : 'Un début, et il compte : {n} séance.', { n });
  if (began) return tr('Tu as commencé en {m}. Depuis, {x}.', { m: monthName(Y.first), x: tr('{n} séances', { n }) });
  return tr(pl(Y.weeks) ? '{x}, sur {n} semaines différentes.' : '{x}, sur {n} semaine.', { x: nSes(n), n: Y.weeks });
}
const dayName = (i: number, style: 'long' | 'narrow') => new Date(2024, 0, 1 + i).toLocaleDateString(LOC(), { weekday: style });   // 1er janvier 2024 : un lundi
const columns = (V: number[], label: (i: number) => string, name: (i: number) => string, last = V.length - 1) => { const max = Math.max(1, ...V);
  return `<div class="by-bars" style="--n:${V.length}" role="img" aria-label="${V.map((v, i) => `${name(i)} ${v}`).join(', ')}">${V.map((v, i) => `<span class="${v && v === max ? 'best' : ''} ${i > last ? 'off' : ''}"><em>${v || ''}</em><i style="--h:${v ? Math.max(0.06, Math.round((v / max) * 100) / 100) : 0}"></i><small>${label(i)}</small></span>`).join('')}</div>`; };
const yearsOf = () => { const c = +dk().slice(0, 4), f = S.sessions.reduce((m, s) => Math.min(m, +s.date.slice(0, 4)), c); return { f, c }; };
/** L'année en grand, et ses flèches quand il y en a plusieurs. */
const yearHead = (y: number) => { const { f, c } = yearsOf(), b = (d: number, off: boolean) => `<button class="icon" data-action="by-year" data-y="${y + d}" ${off ? 'disabled' : ''} aria-label="${tr(d < 0 ? 'Année d\'avant' : 'Année d\'après')}">${ic(d < 0 ? 'chevL' : 'chevR')}</button>`; return f < c ? `<div class="recap-nav by-years">${b(-1, y <= f)}<p class="by-year">${y}</p>${b(1, y >= c)}</div>` : `<p class="by-year">${y}</p>`; };
type Page = { k: string; t: string; s: string; h: string; free?: boolean };
/** Les pages de l'année. Libres : la première et les mois (déjà sur la carte à partager). Une page sans donnée n'existe pas. */
export function yearPages(Y: YearDeep): Page[] {
  const P: Page[] = [], n = Y.st.n, nEx = Y.ex.length, big = (v: string, s: string) => `<p class="by-big">${v}</p><p class="by-txt">${s}</p>`;
  P.push({ k: 'cover', free: true, t: String(Y.y), s: '', h: `<div class="by-lumi">${lumi(n ? 'cheer' : 'happy', 124)}</div>${yearHead(Y.y)}<p class="by-txt">${yearSay(Y)}</p>
    ${n ? `<div class="stats three">${tile(n, tr(pl(n) ? 'séances' : 'séance'))}${tile(Y.st.min >= 600 ? `${nf(Math.round(Y.st.min / 60))}<small>h</small>` : timeB(Y.st.min), tr('au total'))}${Y.mama ? tile(nEx, tr(pl(nEx) ? 'exercices' : 'exercice')) : Y.st.rec ? tile(nf(Y.st.rec), tr(pl(Y.st.rec) ? 'records' : 'record')) : tile(Y.weeks, tr(pl(Y.weeks) ? 'semaines' : 'semaine'))}</div>` : ''}` });
  if (!n) return P;
  const top = Math.max(...Y.months), last = Y.to.slice(0, 4) === String(Y.y) ? +Y.to.slice(5, 7) - 1 : 11, mName = (i: number) => new Date(2026, i, 15).toLocaleDateString(LOC(), { month: 'long' });
  P.push({ k: 'months', free: true, t: tr('Mois par mois'), s: '', h: `${columns(Y.months, (i) => new Date(2026, i, 15).toLocaleDateString(LOC(), { month: 'narrow' }), mName, last)}
    <p class="by-txt">${Y.months.filter(Boolean).length > 1 ? Y.months.filter((v) => v === top).length > 1 ? tr(pl(top) ? 'Tes mois les plus remplis : {n} séances.' : 'Une séance à la fois : chacune compte.', { n: top }) : tr(pl(top) ? 'Ton mois le plus rempli : {m}, avec {n} séances.' : 'Ton mois le plus rempli : {m}, avec {n} séance.', { m: mName(Y.months.indexOf(top)), n: top }) : tr('Un premier mois au compteur : les autres suivront.')}</p>` });
  if (Y.week) P.push({ k: 'best', t: tr('Tes meilleures semaines'), s: tr('Ta semaine la plus remplie et ta plus longue série'), h: `${big(nSes(Y.week.n), `${tr('la semaine {x}', { x: tr('du {a} au {b}', { a: dayMonth(Y.week.ws), b: dayMonth(addDays(Y.week.ws, 6)) }) })}${Y.week.min ? ` · ${fmtMin(Y.week.min * 60)}` : ''}`)}
    ${Y.run > 1 ? `<div class="by-line">${ic('flame')}<span><b>${tr('{n} semaines d\'affilée', { n: Y.run })}</b><small>${tr('ta plus longue série à ton objectif')}</small></span></div>` : ''}<div class="by-line">${ic('calendar')}<span><b>${tr(pl(Y.weeks) ? '{n} semaines actives' : '{n} semaine active', { n: Y.weeks })}</b><small>${tr('avec au moins une séance')}</small></span></div>` });
  if (Y.up.length) P.push({ k: 'up', t: tr('Tes plus beaux progrès'), s: tr(pl(Y.up.length) ? '{n} exercices ont progressé' : '{n} exercice a progressé', { n: Y.up.length }), h: `<div class="by-list">${Y.up.slice(0, 4).map((g) => `<div class="list-item">${muscleBadge(groupOf(g.n), 32)}<span class="grow my-ex-n">${esc(tr(g.n))}</span>${progEnd(g)}</div>`).join('')}</div>
    <p class="by-txt">${Y.st.rec ? tr(pl(Y.st.rec) ? 'Et {n} records battus en tout. Force max estimée, du premier niveau au meilleur.' : 'Et {n} record battu. Force max estimée, du premier niveau au meilleur.', { n: nf(Y.st.rec) }) : tr('Force max estimée, du premier niveau au meilleur.')}</p>` });
  if (n > 2 && Y.fav[0]?.days > 1) P.push({ k: 'fav', t: tr('Ton exercice préféré'), s: tr('Celui que tu as fait le plus souvent'), h: `<div class="by-fav">${muscleBadge(groupOf(Y.fav[0].name), 76)}<p class="by-name">${esc(tr(Y.fav[0].name))}</p><p class="by-txt">${tr('{a} séances, {b} séries', { a: Y.fav[0].days, b: nf(Y.fav[0].sets) })}</p></div>
    ${Y.fav.length > 1 ? `<div class="by-list">${Y.fav.slice(1, 4).map((x) => `<div class="list-item">${muscleBadge(groupOf(x.name), 28)}<span class="grow my-ex-n">${esc(tr(x.name))}</span><span class="my-ex-v">${nSes(x.days)}</span></div>`).join('')}</div>` : ''}${Y.fresh ? `<p class="by-txt">${tr(pl(Y.fresh) ? '{n} exercices découverts cette année.' : '{n} exercice découvert cette année.', { n: Y.fresh })}</p>` : ''}` });
  const G = Object.entries(Y.sets).filter(([g]) => MUSCLE_RANGE[g]).sort((a, b) => b[1] - a[1]);
  if (G.length > 1) { const max = G[0][1], fig = (view: 'f' | 'b') => { const C: Record<string, number> = {}; for (const [g, m] of Object.entries<any>(MUSCLES)) for (const z of m[view] || []) C[z] = Math.max(C[z] || 0, (Y.sets[shortGroup(g)] || 0) / max); return `<figure class="body-map">${bodySvg(view, Object.fromEntries(Object.entries(C).filter(([, v]) => v > 0).map(([z, v]) => [z, `color-mix(in srgb, var(--a1) ${Math.round(25 + 75 * v)}%, transparent)`])))}<figcaption>${tr(view === 'f' ? 'Face' : 'Dos')}</figcaption></figure>`; };
    P.push({ k: 'muscles', t: tr('Tes muscles'), s: tr('Ceux que tu as le plus travaillés'), h: `<div class="body-maps by-maps">${fig('f')}${fig('b')}</div><div class="chips center by-top">${G.slice(0, 3).map(([g, v]) => `<span class="pill">${esc(tr(g))} · ${tr('{n} séries', { n: nf(Math.round(v)) })}</span>`).join('')}</div><p class="by-txt">${tr('Plus la couleur est vive, plus le muscle a reçu de séries.')}</p>` }); }
  if (n > 3) { const D = Y.days.map((v, i) => (v === Math.max(...Y.days) ? i : -1)).filter((i) => i >= 0), h = Y.hour;
    P.push({ k: 'habits', t: tr('Tes habitudes'), s: tr('Ton jour et ton heure'), h: `${D.length > 2 ? big(tr('{n} jours', { n: Y.days.filter(Boolean).length }), tr('tu t\'entraînes quand ça t\'arrange')) : D.length > 1 ? big(cap1(tr('{a} et {b}', { a: dayName(D[0], 'long'), b: dayName(D[1], 'long') })), tr('tes jours préférés pour t\'entraîner')) : big(cap1(dayName(D[0], 'long')), tr('ton jour préféré pour t\'entraîner'))}${columns(Y.days, (i) => dayName(i, 'narrow'), (i) => dayName(i, 'long'))}
      ${h == null ? '' : `<div class="by-line">${ic(h >= 1020 ? 'moon' : 'sun')}<span><b>${tr(h < 660 ? 'Plutôt le matin' : h < 840 ? 'Plutôt le midi' : h < 1020 ? 'Plutôt l\'après-midi' : 'Plutôt le soir')}</b><small>${tr('souvent vers {h}', { h: hourTxt(Math.round(h / 30) * 30) })}</small></span></div>`}` }); }
  P.push({ k: 'end', t: tr(Y.over ? 'À l\'année prochaine' : 'La suite t\'attend'), s: '', h: `<div class="by-lumi">${lumi('wink', 124)}</div><p class="by-name">${tr(Y.over ? 'À l\'année prochaine' : 'La suite t\'attend')}</p><p class="by-txt">${tr(Y.over ? 'Chaque séance de cette année compte. Lumi t\'attend pour la suivante.' : 'L\'année n\'est pas finie : cette page se met à jour à chaque séance.')}</p>` });
  return P;
}
const shareNote = () => `<p class="small muted by-note">${tr('L\'image montre tes séances, ton temps et tes progrès. Ni charge, ni poids, ni repas.')}</p>`;
export function yearReviewHTML(y: number, full = plusOn()) {
  const Y = yearDeep(y), all = yearPages(Y), more = all.filter((p) => !p.free && p.s);
  const P = full || !more.length ? all : [...all.filter((p) => p.free), { k: 'more', t: tr('Et aussi dans ton année'), s: '', h: `<ul class="plus-list">${more.map((p) => `<li class="plus-row bm-row"><span class="learn-ic">${ic({ best: 'flame', up: 'up', fav: 'dumbbell', muscles: 'target', habits: 'clock' }[p.k])}</span><span class="grow"><b>${p.t}</b><small>${p.s}</small></span></li>`).join('')}</ul>${shareNote()}<button class="plain block with-ic" data-action="year-card" data-y="${y}">${ic('share')}${tr('Partager l\'image de {y}', { y: String(y) })}</button>` }];
  const page = (p: Page, i: number) => `<section class="by-page" data-k="${p.k}" aria-label="${tr('Page {a} sur {b}', { a: i + 1, b: P.length })}"><div class="by-card">${['cover', 'end'].includes(p.k) ? '' : `<h3>${p.t}</h3>`}<div class="by-in">${p.h}${p.k === 'end' ? shareNote() : ''}</div></div></section>`;
  return `<div class="by-track" id="by-track">${P.map(page).join('')}</div>
    <div class="by-dots" aria-hidden="true">${P.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>
    <div class="go-stick by-foot">${P.length > 1 ? `<button class="tinted by-prev" data-action="by-go" data-d="-1" disabled aria-label="${tr('Page d\'avant')}">${ic('chevL')}</button>` : ''}${P.length > 1 ? `<button class="primary" id="by-next" data-action="by-go" data-d="1">${tr('Suivant')}</button>` : `<button class="primary" data-action="goto" data-tab="home">${tr('Voir ma séance du jour')}</button>`}</div>`;
}
/** La page à l'écran : points, bouton d'avant, et le bouton principal de la dernière page (tout voir, ou partager). */
function yearAt(i: number, say = false) {
  const T = $('#by-track'), n = T?.children?.length || 0; if (!n) return; UI.byI = Math.max(0, Math.min(n - 1, i));
  document.querySelectorAll('.by-dots i').forEach((e, k) => e.classList.toggle('on', k === UI.byI));
  const prev = document.querySelector<HTMLButtonElement>('.by-prev'), b = $('#by-next'), k = T.children[UI.byI].dataset.k; if (prev) prev.disabled = !UI.byI;
  if (b) { const [a, t] = k === 'more' ? ['by-full', `${tr('Tout voir')}${plusTag('on-btn')}`] : k === 'end' ? ['year-card', tr('Partager mon année')] : ['by-go', tr('Suivant')]; if (b.dataset.action !== a) { b.dataset.action = a; b.dataset.y = String(UI.byY); b.innerHTML = t; if (say) { b.style.pointerEvents = 'none'; setTimeout(() => { b.style.pointerEvents = ''; }, 400); } } }   // deux appuis vifs sur « Suivant » : le deuxième n'ouvre ni l'offre ni le partage
  if (say) srSay(T.children[UI.byI].getAttribute('aria-label'));
}
const slideTo = (i: number, smooth = true) => { const T = $('#by-track'); T?.scrollTo?.({ left: i * T.clientWidth, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' }); };
/** La page a-t-elle changé sous le doigt ? d.to : la page visée par « Suivant », dont le défilement passe par les pages du milieu ; arrivé, on l'oublie. */
export const yearMoved = (d: any, i: number, cur: number) => { if (d.to) { if (+d.to !== i) return false; delete d.to; } return i !== cur; };
function paintYear(at = 0) {
  duringRender(() => { $('#sheet-body').innerHTML = yearReviewHTML(UI.byY); });
  const T = $('#by-track'); T?.addEventListener?.('scroll', () => { const i = Math.round(T.scrollLeft / Math.max(1, T.clientWidth)); if (yearMoved(T.dataset, i, UI.byI)) yearAt(i); }, { passive: true });
  for (const e of ['pointerdown', 'touchstart', 'wheel']) T?.addEventListener?.(e, () => { delete T.dataset.to; }, { passive: true });   // le doigt reprend la main sur « Suivant » : points et bouton suivent la page vue
  if (at) slideTo(at, false); yearAt(at);
}
/** Le 25 décembre : l'année en cours ; en janvier, celle qui vient de finir ; le reste du temps, l'année jusqu'ici. */
export const reviewYear = (today = dk()) => yearToShare(today) || +today.slice(0, 4);
export function openYearReview(y = reviewYear(), at = 0) {
  UI.byY = y; $('#sheet-title').textContent = tr('Bilan de l\'année'); $('#sheet-body').innerHTML = ''; showSheet(); paintYear(at);
}

/** La ligne de la carte « Bilan » : le mois, et l'année à côté en décembre et en janvier. */
export const reviewDoors = (y: number | null) => `<div class="bm-doors ${y ? 'two' : ''}"><button class="tinted with-ic" data-action="bm-open">${ic('progress')}<span>${tr('Bilan du mois')}${y ? plusDot() : ''}</span>${y ? '' : plusTag()}</button>${y ? `<button class="tinted with-ic" data-action="by-open" data-y="${y}">${ic('trophy')}<span>${tr('Bilan de {y}', { y: String(y) })}${plusDot()}</span></button>` : ''}</div>`;

export const ACTIONS_REVIEW: Record<string, (el: any) => any> = {
  'bm-open': (el) => { if (el?.back) return openMonthReview('', true); buzz(6); openMonthReview(); },   // back : retour d'une fiche où quelque chose a changé (une série ajoutée), le mois affiché ne bouge pas
  'bm-go': (el) => { const d = +el.dataset.d; UI.bmM = monthStart(addDays(UI.bmM || dk(), d < 0 ? -1 : 31)); UI.bmAll = false; buzz(6); paintMonth(); const b = $('#sheet-body')?.querySelector?.(`[data-action="bm-go"][data-d="${d}"]`) as any; (b?.disabled ? $('#sheet-body').querySelector('.bm-nav .icon:not(:disabled)') : b)?.focus?.({ preventScroll: true }); },
  'bm-all': () => { UI.bmAll = !UI.bmAll; const y = $('#sheet-body').scrollTop; unfold('#sheet-body [data-action="bm-all"]', () => paintMonth()); $('#sheet-body').scrollTop = y; $('#sheet-body')?.querySelector?.('[data-action="bm-all"]')?.focus?.({ preventScroll: true }); },
  'bm-full': () => { const m = UI.bmM; plusAsk('month', () => openMonthReview(m)); },
  'by-open': (el) => { buzz(6); openYearReview(+el?.dataset?.y || undefined); },
  'by-year': (el) => { UI.byY = +el.dataset.y; buzz(6); paintYear(); },
  'by-go': (el) => { const i = (UI.byI || 0) + +el.dataset.d, T = $('#by-track'); if (T?.dataset) T.dataset.to = String(i); buzz(4); const y = $('#sheet-body'); if (y) y.scrollTop = 0; slideTo(i); yearAt(i, true); },
  'by-full': () => { const y = UI.byY, at = UI.byI; plusAsk('year', () => openYearReview(y, at)); },
};
