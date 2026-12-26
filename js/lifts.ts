import { tr } from './i18n.ts';
import { $, S, U, UI, addDays, catalogOf, daysBetween, dk, esc, fmtDate, fromKg, incU, kg, norm, num, round1, round2, save, timed, toKg, uid, pct } from './core.ts';
import { mamaHold, lost } from './mama.ts';
import { exHistory, setsOfResult } from './progress.ts';
import { plusAsk, roomFor } from './plus.ts';
import { roomTag } from './plusui.ts';
import { render } from './render.ts';
import { celebrate, roundTo } from './session.ts';
import { buzz, closeSheet, ic, showSheet, toast } from './ui.ts';
/* Forme · lifts.ts (v0.10.214) : objectifs de charge ou de reps (« 100 kg × 5 au développé couché », « 10 tractions »).
   S.goals : { id, x exercice, w charge visée en kg (0 : au poids du corps), r reps (ou secondes), at début, s0 point de départ, done date }.
   Atteint seulement par une vraie série notée : la charge visée, au moins le nombre de reps. La barre d'avancement et la date
   estimée viennent de la force max estimée (Epley) ; sans tendance nette, l'app ne donne pas de date.
   Les objectifs ne changent ni le programme ni les charges proposées, et ne partent jamais chez les amis. */

export interface LiftGoal { id: string; x: string; w: number; r: number; at: string; s0: number; done?: string }
export const MAX_GOALS = 5;
export const goalsOn = (): LiftGoal[] => (Array.isArray(S.goals) ? S.goals : []).filter((g) => g && typeof g.x === 'string' && g.r > 0);
const score = (w: number, r: number, timedX = false) => (w > 0 && !timedX ? w * (1 + Math.min(30, r) / 30) : r);
/** Séries faites d'un exercice, en kg : [{ date, w, r }]. */
const setsKg = (name: string) => exHistory(name).flatMap(({ date, r }) => (r.outcome === 'fail' && !r.log?.length ? [] : setsOfResult(r)).filter((x) => !(x.w < 0)).map((x) => ({ date, w: toKg(x.w) || 0, r: +x.reps || 0 })));   // assistance (charge négative) : ne compte pas
/** Une série qui dit quelque chose de l'objectif : avec une charge, et en secondes, à au moins 80 % de la charge visée. */
const useful = (g: { x: string; w: number }, s: { w: number }) => (g.w > 0 ? (timed(g.x) ? s.w >= g.w * 0.8 : s.w > 0) : true);
/** Meilleure valeur d'une période, sur l'échelle de l'objectif : force estimée avec une charge, reps (ou secondes) sans. */
export function liftNow(g: { x: string; w: number }, from = addDays(dk(), -60)) {
  const L = setsKg(g.x).filter((s) => s.date >= from && s.r > 0 && useful(g, s));
  return L.length ? Math.max(...L.map((s) => (g.w > 0 ? score(s.w, s.r, timed(g.x)) : s.r))) : 0;
}
export const goalAim = (g: { x: string; w: number; r: number }) => (g.w > 0 ? score(g.w, g.r, timed(g.x)) : g.r);
/** Une vraie série l'atteint-elle ? (0,5 % de marge pour les arrondis kg / lb) */
export const goalHit = (g: LiftGoal) => setsKg(g.x).find((s) => s.date >= g.at && s.r >= g.r && s.w >= g.w * 0.995)?.date || null;
export function goalState(g: LiftGoal, today = dk()) {
  const now = liftNow(g) || g.s0 || 0, aim = goalAim(g), s0 = Math.min(g.s0 || 0, aim * 0.98);
  const pct = g.done ? 100 : Math.max(0, Math.min(99, Math.round(((now - s0) / Math.max(1e-6, aim - s0)) * 100)));
  return { now, aim, pct, eta: g.done ? null : goalEta(g, today) };
}
/** Date estimée : pente des 90 derniers jours (meilleure série de chaque séance), au moins 4 séances sur 3 semaines ; null si ça ne monte pas ou si c'est à plus d'un an. */
export function goalEta(g: LiftGoal, today = dk()) {
  const from = addDays(today, -90), best = new Map<string, number>();
  for (const s of setsKg(g.x)) if (s.date >= from && s.r > 0 && useful(g, s)) best.set(s.date, Math.max(best.get(s.date) || 0, g.w > 0 ? score(s.w, s.r, timed(g.x)) : s.r));
  const P = [...best].map(([d, v]) => [daysBetween(from, d), v]);
  if (P.length < 4 || Math.max(...P.map((p) => p[0])) - Math.min(...P.map((p) => p[0])) < 21) return null;
  const mx = P.reduce((a, p) => a + p[0], 0) / P.length, my = P.reduce((a, p) => a + p[1], 0) / P.length;
  const k = P.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / P.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
  const at = my + k * (90 - mx), left = goalAim(g) - at;
  if (!(k > 0)) return null;
  const days = Math.max(7, Math.round(left / k));
  return days <= 365 ? addDays(today, days) : null;
}
export const aimTxt = (g: { x: string; w: number; r: number }) => { const u = timed(g.x) ? 's' : tr(g.r > 1 ? 'reps' : 'rep'); return g.w > 0 ? `${kg(U() === 'lb' ? round1(fromKg(g.w)) : g.w)} ${U()} × ${g.r}${timed(g.x) ? ' s' : ''}` : `${g.r} ${u}`; };

export function liftGoalsCard() {
  const L = goalsOn(); if (!L.length) return '';
  const row = (g: LiftGoal) => { const s = goalState(g); return `<button class="lg-row" data-action="lg-open" data-id="${esc(g.id)}"><span class="row between nowrap"><b>${esc(tr(g.x))}</b><span class="lg-aim">${aimTxt(g)}</span></span>
    <span class="bar"><i style="width:${s.pct}%"></i></span><span class="small muted">${g.done ? `${ic('trophy', 'gold')}${tr('atteint le {d}', { d: fmtDate(g.done, { day: 'numeric', month: 'long' }) })}` : `${pct(s.pct)}${s.eta ? ` · ${tr('à ce rythme : {d}', { d: fmtDate(s.eta, { month: 'long', year: 'numeric' }) })}` : ''}`}</span></button>`; };
  return `<div class="card"><h2 style="margin-bottom:4px">${tr('Mes objectifs')}</h2>${[...L].sort((a, b) => +!!a.done - +!!b.done).map(row).join('')}</div>`;
}
/** Bouton dans la fiche d'un exercice : fixer un objectif, ou où en est celui qui existe. */
export function exGoalRow(name: string) {
  const g = goalsOn().find((x) => !x.done && norm(x.x) === norm(name)), assisted = /assist/i.test(name);
  if (assisted) return '';
  return g ? `<button class="ex-memo" data-action="lg-open" data-id="${esc(g.id)}">${ic('target')}<span class="grow">${tr('Objectif')}${tr(' :')} ${aimTxt(g)} · ${pct(goalState(g).pct)}</span>${ic('chevR', 'chev')}</button>`
    : `<button class="ex-memo" data-action="lg-new" data-name="${esc(name)}">${ic('target')}<span class="grow"><span class="muted">${tr('Fixer un objectif')}</span>${roomTag('goals')}</span>${ic('chevR', 'chev')}</button>`;
}
/** Proposition : environ 8 % au-dessus du meilleur récent, au palier de l'exercice, pour des reps du milieu de fourchette. */
export function suggestGoal(name: string) {
  const c = catalogOf(name), T = timed(name), sets = setsKg(name).filter((s) => s.date >= addDays(dk(), -90)), loaded = sets.filter((s) => s.w > 0);
  if (!loaded.length || c?.bw && loaded.length < sets.length / 2) { const best = Math.max(0, ...sets.map((s) => s.r)); return { w: 0, r: best ? best + (T ? 15 : 3) : c?.max || 10 }; }
  const r = T ? c?.reps || 30 : 5, e = Math.max(...loaded.map((s) => score(s.w, s.r, T))) * 1.08, inc = incU(c?.inc || 2.5);
  const w = T ? Math.max(...loaded.map((s) => s.w)) * 1.1 : e / (1 + r / 30);
  return { w: round2(toKg(Math.max(inc, roundTo(fromKg(w), inc)))), r };
}
export function openGoal(id = '', name = '') {
  const g = goalsOn().find((x) => x.id === id), x = g?.x || name, s = g || suggestGoal(x), bw = !!catalogOf(x)?.bw, T = timed(x);
  UI.lgE = { id: g?.id || null, x };
  const st = g ? goalState(g) : null;
  $('#sheet-title').textContent = tr(g ? 'Mon objectif' : 'Fixer un objectif');
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 12px">${esc(tr(x))}</p>
    ${g?.done ? `<div class="hint with-ic">${ic('trophy', 'gold')}<span>${tr('Atteint le {d}. Bravo !', { d: fmtDate(g.done, { day: 'numeric', month: 'long' }) })}</span></div>` : `
    <div class="grid2"><label class="field"><span>${tr(bw ? 'Lest' : 'Charge')} (${U()})</span><input id="lg-w" ${g ? '' : 'data-focus'} type="text" inputmode="decimal" maxlength="6" value="${s.w ? kg(U() === 'lb' ? round1(fromKg(s.w)) : s.w) : bw ? '0' : ''}"></label>
      <label class="field"><span>${T ? tr('Secondes') : tr('Reps')}</span><input id="lg-r" type="text" inputmode="numeric" maxlength="3" value="${s.r}"></label></div>
    ${st ? `<div class="bar" style="margin-top:14px"><i style="width:${st.pct}%"></i></div><p class="small muted center" style="margin:8px 0 0">${pct(st.pct)}${st.eta ? ` · ${tr('à ce rythme : {d}', { d: fmtDate(st.eta, { month: 'long', year: 'numeric' }) })}` : ''}</p>` : ''}
    <p class="small muted" style="margin:12px 0">${tr(mamaHold() && lost() ? 'Pendant la reprise, on n\'augmente pas les charges : garde cet objectif pour plus tard.' : mamaHold() ? 'Pendant la grossesse et la reprise, on n\'augmente pas les charges : garde cet objectif pour plus tard.' : 'Atteint quand tu notes une vraie série à cette charge, avec au moins ces reps. Ton programme ne change pas.')}</p>
    <button class="primary block big" data-action="lg-save">${tr('Enregistrer')}</button>`}
    ${g ? `<button class="plain block danger-text" data-action="lg-del" data-id="${esc(g.id)}">${tr('Supprimer cet objectif')}</button>` : ''}`;
  showSheet();
}
export function saveGoal(w: number | null, r: number | null) {
  const e = UI.lgE; if (!e) return null;
  const T = timed(e.x), W = Math.min(1000, Math.max(0, toKg(w || 0))), R = Math.round(r || 0), bw = !!catalogOf(e.x)?.bw;
  if (!(R >= 1) || R > (T ? 600 : 100) || (!bw && !(W > 0))) { toast(tr('Indique une charge et des reps')); return null; }
  const list = goalsOn(), old = list.find((g) => g.id === e.id);
  if (!old && list.filter((g) => !g.done).length >= MAX_GOALS) { toast(tr('{n} objectifs à la fois, pas plus : termines-en ou supprimes-en un', { n: MAX_GOALS })); return null; }
  const base = { x: e.x, w: round2(W), r: R };
  const g: LiftGoal = old ? { ...old, ...base, ...(old.w > 0 !== base.w > 0 ? { s0: round2(liftNow(base)) } : {}) } : { id: uid(), ...base, at: dk(), s0: round2(liftNow(base)) };
  if (!old && setsKg(e.x).some((s) => s.r >= R && s.w >= W * 0.995 && s.date >= addDays(dk(), -90))) { toast(tr('Déjà fait ces 3 derniers mois : vise un peu plus haut')); return null; }
  S.goals = old ? list.map((x) => (x.id === g.id ? g : x)) : [...list, g];
  UI.lgE = null; save();
  return g;
}
/** v0.10.309 · Séance corrigée ou supprimée : un objectif que plus aucune série n'atteint redevient à atteindre ; atteint aussi une autre fois, il prend cette date. names : seulement ces exercices. */
export function goalsBack(names?: Set<string>) {
  let n = 0;
  for (const g of goalsOn()) if (g.done && (!names || names.has(norm(g.x)))) { const d = goalHit(g); if (d === g.done) continue; if (d) g.done = d; else delete g.done; n++; }
  return n;
}
/** Après une séance : les objectifs atteints aujourd'hui sont datés et fêtés. */
export function checkGoals(party = true) {
  let n = 0;
  for (const g of goalsOn()) {
    if (g.done) continue;
    const d = goalHit(g); if (!d) continue;
    g.done = d; n++;
    if (party) celebrate({ color: '#ffb300', confetti: ['#ffd60a', '#ff9f0a', '#2f6bff', '#ffffff'], art: `<div class="cel-flame ch-won">${ic('target')}</div>`, eyebrow: tr('Objectif atteint'), title: aimTxt(g), sub: esc(tr(g.x)) });
  }
  if (n) save();
  return n;
}
export const ACTIONS_LIFTS: Record<string, (el: any) => any> = {
  'lg-new': (el) => { const x = el.dataset.name, go = () => openGoal('', x); if (roomFor('goals')) go(); else plusAsk('goals', go); },   // v0.10.327 : 2 à la fois en gratuit
  'lg-open': (el) => openGoal(el.dataset.id),
  'lg-save': () => { const was = !!UI.lgE?.id, g = saveGoal(num($('#lg-w')?.value), num($('#lg-r')?.value)); if (!g) return; closeSheet(); buzz(20); if (checkGoals()) { render(); return; } render(); toast(tr(was ? 'Objectif modifié' : 'Objectif fixé : {x}', { x: aimTxt(g) })); },
  'lg-del': (el) => { const g = goalsOn().find((x) => x.id === el.dataset.id); if (!g) return; S.goals = goalsOn().filter((x) => x !== g); save(); closeSheet(); render(); toast(tr('Objectif supprimé'), () => { S.goals = [...goalsOn(), g]; save(); render(); }); },
};
