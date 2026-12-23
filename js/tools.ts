import { tr } from './i18n.ts';
import { $, U, barOf, barW, catalogOf, incU, kg, num, round1, S, addDays, dk } from './core.ts';
import { bestE1rm, roundTo } from './session.ts';
import { buzz, ic, showSheet } from './ui.ts';
/* Forme · tools.ts (v0.10.210) : le calculateur de charge maximale.
   Une série (charge, reps) donne la force max estimée (Epley, la même formule que partout dans l'app) et la charge conseillée pour
   chaque nombre de reps. Fiable jusqu'à une dizaine de reps ; au-delà, c'est un ordre de grandeur. */

export const REPS_TBL = [1, 2, 3, 5, 6, 8, 10, 12, 15];
export const maxOf = (w: number, reps: number) => (w > 0 && reps > 0 ? (reps === 1 ? w : w * (1 + Math.min(20, reps) / 30)) : 0);
/** Charges pour chaque nombre de reps, arrondies au palier de l'exercice : [reps, charge, % du max]. */
export function loadTable(max: number, name = '') {
  const c = name ? catalogOf(name) : null, inc = incU(c?.inc || 2.5), bar = name ? barW(barOf(name)) : 0;
  return REPS_TBL.map((r) => { const f = r === 1 ? 1 : 1 / (1 + r / 30); return [r, Math.max(bar, roundTo(max * f, inc)), Math.round(f * 100)] as [number, number, number]; });
}
export const loadTableHTML = (max: number, name = '') => `<div class="mx-t" role="table" aria-label="${tr('Charges selon les reps')}">${loadTable(max, name).map(([r, w, p]) => `<div role="row"><span role="cell">${r}<small>${tr(r > 1 ? 'reps' : 'rep')}</small></span><b role="cell">${kg(w)}<small>${U()}</small></b><span role="cell" class="muted">${p} %</span></div>`).join('')}</div>`;
export function openMaxCalc() {
  const w = U() === 'lb' ? 135 : 60, r = 8;
  $('#sheet-title').textContent = tr('Calculer mon max');
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 12px">${tr('Entre une série difficile : la charge et les reps faites.')}</p>
    <div class="grid2"><label class="field"><span>${tr('Charge')} (${U()})</span><input id="mx-w" type="text" inputmode="decimal" maxlength="6" value="${kg(w)}"></label>
      <label class="field"><span>${tr('Reps')}</span><input id="mx-r" type="text" inputmode="numeric" maxlength="2" value="${r}"></label></div>
    <div id="mx-out">${mxOut(w, r)}</div>
    <p class="small muted" style="margin:10px 0">${tr('Estimation fiable jusqu\'à une dizaine de reps. Un vrai test à 1 rep se fait avec quelqu\'un pour t\'assurer, jamais quand on débute.')}</p>
    <button class="plain block" data-action="sheet-close">${tr('Fermer')}</button>`;
  showSheet();
}
function mxOut(w, r) {
  const m = maxOf(w, r);
  return m ? `<div class="portion-val rc-val"><b>${kg(round1(m))}</b><small>${U()}</small><span>${tr('force max estimée')}${r > 12 ? ` · ${tr('peu précis au-delà de 12 reps')}` : ''}</span></div>${loadTableHTML(m)}` : `<p class="empty">${tr('Entre une charge et des reps.')}</p>`;
}
/** Saisie en direct (main.ts). */
export function mxInput() { const w = num($('#mx-w')?.value) || 0, r = Math.round(num($('#mx-r')?.value) || 0); $('#mx-out').innerHTML = mxOut(Math.min(2000, w), Math.min(50, r)); }
/** Dans la fiche d'un exercice : les charges conseillées d'après ta meilleure série récente, repliées. */
export function exLoads(name: string) {
  // v0.10.234 : la meilleure des 90 derniers jours (avant : de toujours, soit 140 kg conseillés après des années d'arrêt à quelqu'un qui en fait 77)
  const m = catalogOf(name)?.bw ? null : bestE1rm(name, S.sessions.filter((s) => s.date >= addDays(dk(), -90)));   // lesté : la formule ne verrait que le lest, pas le poids du corps
  return m ? `<details class="faq mx-d"><summary><span class="grow">${tr('Charges selon les reps')}</span>${ic('chevR', 'chev')}</summary>${loadTableHTML(m, name)}<p class="small muted" style="margin-top:8px">${tr('D\'après ta meilleure série des 3 derniers mois. Garde 1 à 3 reps en réserve sur tes séries de travail.')}</p></details>` : '';
}
export const ACTIONS_TOOLS: Record<string, (el: any) => any> = { 'mx-open': () => { buzz(6); openMaxCalc(); } };
