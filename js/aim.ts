import { $, BU, S, addDays, bwN, bwk, bwv, daysBetween, dec, dk, esc, fmtDate, num, round1, save, setKcal, weightStatus } from './core.ts';
import { nf, tr } from './i18n.ts';
import { mamaKcal, mamaNoGoal } from './mama.ts';
import { floorTxt, goalFloor } from './obplan.ts';
import { GOALS, advisedNutrition, nutritionFor, profileOf, weightGoalFor } from './plan.ts';
import { render } from './render.ts';
import { buzz, closeSheet, ic, showSheet, toast } from './ui.ts';

/* Stedy · aim.ts (v0.10.409) : « 80 kg vers le 23 juin » se touche, et une petite feuille change le poids visé et la date.
   Les calories suivent le rythme choisi, avec les mêmes limites que partout (plan.ts › nutritionFor). « Régler à la main » garde les étapes et les chiffres libres. */

let A: { kg: number | null; date: string } = { kg: null, date: '' };
/** Le poids visé se change-t-il ici ? Pas en maintien, en recomposition, enceinte, après une naissance, ni quand la santé ne permet pas de déficit. */
export function aimable() {
  if (mamaKcal() != null || mamaNoGoal() || (S.settings.plan || []).length < 2) return false;
  const n: any = advisedNutrition(); return !!n && n.dir !== 0 && !n.recomp && !n.under && !n.red;
}
/** Ce que donnent ce poids et cette date : calories, rythme, et ce qui ne va pas. */
function aimCalc() {
  const st = S.settings, p = profileOf(), now = weightStatus().now, d = (GOALS[p.goal] || GOALS.muscle).dir, days = /^\d{4}-\d\d-\d\d$/.test(A.date) ? daysBetween(dk(), A.date) : NaN;
  const who = { height: p.height, age: p.age, weight: now }, lo = goalFloor(who), bad = (t: string) => ({ bad: t, n: null as any, rate: 0, kcal: 0, best: '', tuned: false });
  if (A.kg == null || !(A.kg >= 29.95 && A.kg <= 250.05)) return bad(tr('Poids visé entre {a} et {b} {u}', { a: bwN(30), b: bwN(250), u: BU() }));
  if (d < 0 && A.kg < lo - 0.05) return bad(`${tr('Pas sous {x} {u}.', { x: bwN(lo), u: BU() })} ${floorTxt(who)}`);
  if ((A.kg - now) * d < 0.1) return bad(tr(d > 0 ? 'Choisis un poids au-dessus de ton poids actuel. Pour maigrir, passe à « Perdre du gras ».' : 'Choisis un poids sous ton poids actuel. Pour en prendre, passe à « Prendre du muscle ».'));
  // la date la plus proche qui garde le rythme conseillé ; aucune en 3 ans : rien n'est proposé
  const at = (m) => nutritionFor(p, now, round1((A.kg! - now) / m), S.templates) as any, r = Math.abs(weightGoalFor(p, now, 1).rate); let m = r ? Math.max(1.1, Math.abs(A.kg - now) / r) : 99;
  while (m <= 36 && !at(m).recompAsk && at(m).zone !== 'ok') m += 0.5;
  const best = m <= 36 ? addDays(dk(), Math.ceil(m * 30.4)) : '';
  if (!(days >= 31 && days <= 1100)) return { ...bad(tr('Choisis une date entre 1 mois et 3 ans.')), best };
  const rate = round1((A.kg - now) / (days / 30.4)), n: any = nutritionFor(p, now, rate, S.templates), adv: any = advisedNutrition(p);
  // calories déjà ajustées d'après la balance : l'ajustement reste, seule la différence s'ajoute, dans les mêmes limites
  const tuned = adv && st.kcalBy != null && st.kcalBy === st.kcal, kcal = tuned ? Math.min(Math.max(st.kcal + n.kcal - adv.kcal, n.lo), n.hi ?? 1e5) : n.kcal;
  return { bad: '', n, rate, kcal, best, tuned };
}
function aimLive() {
  const c = aimCalc(), d = (GOALS[profileOf().goal] || GOALS.muscle).dir, box = $('#aim-live'), ok = $('#sheet-body [data-action="aim-save"]') as HTMLButtonElement | null; if (!box) return;
  const zone = c.n ? (c.n.capped ? 'max' : c.n.zone) : '', near = c.best && Math.abs(daysBetween(c.best, A.date || dk())) <= 3;
  box.innerHTML = `${c.bad ? `<p class="ob-limit warn">${ic('info')}<span>${esc(c.bad)}</span></p>` : `<p class="aim-sum"><b>${tr('{k} kcal par jour', { k: nf(c.kcal) })}</b>${c.n.capped ? '' : `<small>${tr(d > 0 ? 'tu prends environ {r} {u} par mois' : 'tu perds environ {r} {u} par mois', { r: dec(Math.max(0.1, round1(Math.abs(bwv(c.rate))))), u: BU() })}</small>`}</p>`}
    ${zone === 'max' || zone === 'warn' ? `<p class="ob-limit ${zone}">${ic(zone === 'max' ? 'lock' : 'info')}<span>${c.n.capped ? tr('C\'est trop rapide : Stedy s\'arrête à {k} kcal par jour, tu arriveras plus tard.', { k: nf(c.kcal) }) : c.n.recompAsk ? tr('Avec un IMC de 30 ou plus, manger plus ajoute surtout du gras ; le muscle viendrait aussi en mangeant ce que tu dépenses. Tu peux revenir à la recomposition quand tu veux.') : tr(d > 0 ? 'Plus vite que conseillé : tu prendras aussi du gras.' : 'Plus vite que conseillé : tu risques de perdre du muscle.')}</span></p>` : ''}
    ${c.best && !near ? `<button class="tinted block" data-action="aim-best" data-d="${c.best}">${tr('Au bon rythme : {d}', { d: fmtDate(c.best, { day: 'numeric', month: 'long', year: 'numeric' }) })}</button>` : ''}`;
  if (ok) ok.disabled = !!c.bad;
}
/** Un champ de la feuille a changé (main.ts › input et change). */
export function aimTyped(t: HTMLInputElement) {
  if (t.id === 'aim-kg') { const v = num(t.value); A.kg = v == null ? null : t.value.trim() === bwN(A.kg) ? A.kg : Math.round(bwk(v) * 100) / 100; } else A.date = t.value;
  aimLive();
}
function openAim() {
  if (!aimable()) return;
  const P = [...S.settings.plan].sort((x, y) => x.date.localeCompare(y.date)), end = P[P.length - 1], W = weightStatus(), now = W.now;
  const note = [W.stale ? tr('Ta dernière pesée date de {n} jours : pèse-toi d\'abord, le calcul sera plus juste.', { n: W.stale }) : '', P.length > 2 ? tr('Tes étapes seront remplacées par ce seul objectif.') : ''].filter(Boolean).join(' ');
  A = { kg: end.kg, date: end.date };
  $('#sheet-title').textContent = tr('Mon poids visé');
  $('#sheet-body').innerHTML = `<div class="ob-goal aim-goal"><span class="ob-kg">${bwN(now)}<small>${BU()}</small></span><span class="ob-arrow">${ic('chevR')}</span>
      <span class="ob-step"><button class="icon" data-action="aim-step" data-d="-0.5" aria-label="${tr('Poids visé')}${tr(' :')} ${tr('Moins')}">${ic('minus')}</button><label class="ob-tgt"><input id="aim-kg" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${bwN(end.kg)}" aria-label="${tr('Poids visé')}"><small>${BU()}</small></label><button class="icon" data-action="aim-step" data-d="0.5" aria-label="${tr('Poids visé')}${tr(' :')} ${tr('Plus')}">${ic('plus')}</button></span></div>
    <label class="field aim-date"><span>${tr('Pour le')}</span><input id="aim-date" type="date" min="${addDays(dk(), 31)}" max="${addDays(dk(), 1100)}" value="${end.date}"></label>
    <div id="aim-live" aria-live="polite"></div>${note ? `<p class="small muted aim-note">${note}</p>` : ''}
    <button class="primary block big" data-action="aim-save">${tr('Enregistrer')}</button>
    <button class="plain block" data-action="sheet-close" style="margin-top:6px">${tr('Annuler')}</button>`;
  aimLive(); showSheet();
}
export const ACTIONS_AIM = {
  'aim-open': () => { buzz(6); openAim(); },
  'aim-step': (b) => {
    const v = (A.kg == null ? weightStatus().now : A.kg), n = round1(bwv(v)) + +b.dataset.d; A.kg = Math.round(bwk(n) * 100) / 100;
    ($('#aim-kg') as HTMLInputElement).value = bwN(A.kg); buzz(6); aimLive();
  },
  'aim-best': (b) => { A.date = b.dataset.d; ($('#aim-date') as HTMLInputElement).value = A.date; buzz(6); aimLive(); $('#aim-date')?.focus?.({ preventScroll: true }); },
  'aim-save': () => {
    const c = aimable() ? aimCalc() : null; if (!c || c.bad) return;
    const st: any = S.settings, last = [...st.plan].sort((x, y) => x.date.localeCompare(y.date)).pop();
    if (last.kg === A.kg && last.date === A.date) return closeSheet();   // rien n'a changé : les étapes et les chiffres réglés à la main restent
    const KEYS = ['plan', 'kcal', 'kcalSince', 'kcalLog', 'kcalBy', 'kcalOwn'], old = JSON.stringify(KEYS.map((k) => st[k])), { aims, was } = st.plan[0] || {};
    st.plan = [{ date: dk(), kg: round1(weightStatus().now), ...(aims ? { aims } : {}), ...(was ? { was } : {}) }, { date: A.date, kg: A.kg }];
    setKcal(c.kcal); st.kcalOwn = dk(); if (c.tuned) st.kcalBy = st.kcal; else delete st.kcalBy;   // l'ajustement reste, mais ce changement-ci n'est pas celui du coach
    save(); buzz(8); closeSheet(); render();
    toast(tr('Objectif : {w} le {d} · {k} kcal', { w: `${bwN(A.kg)} ${BU()}`, d: fmtDate(A.date, { day: 'numeric', month: 'short' }), k: nf(st.kcal) }), () => { const V = JSON.parse(old), X: any = S.settings; KEYS.forEach((k, i) => { if (V[i] == null) delete X[k]; else X[k] = V[i]; }); save(); render(); });
  },
};
