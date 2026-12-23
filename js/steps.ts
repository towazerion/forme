/* v0.10.238 · Crans d'une machine à plaques.
   Beaucoup de piles vont de 5 en 5 ou de 7 en 7 : l'app proposait 42,5 kg partout. On retient les crans par exercice (S.steps, voir nearStep dans core.ts). */
import { $, S, U, UI, barOf, catalogOf, alignLoads, esc, kg, norm, num, save, stepsOf } from './core.ts';
import { own, tr } from './i18n.ts';
import { buzz, closeSheet, showSheet, toast } from './ui.ts';
import { render } from './render.ts';

const r2 = (v) => Math.round(v * 100) / 100;
/** Machine à plaques ou poulie (pas une presse à disques, ni une Smith). */
export const isStack = (name) => catalogOf(name)?.equip === 'm' && barOf(name) === 'none';
/** « Crans : tous les 7 kg », ou la liste ; vide si on ne sait pas. */
export const stepsTxt = (name) => { const p = stepsOf(name); return !p ? '' : tr('Crans : {x}', { x: p.l?.length ? `${p.l.slice(0, 5).map((v) => kg(v)).join(' · ')}${p.l.length > 5 ? '…' : ''} ${U()}` : tr('tous les {a} {u}', { a: kg(p.s), u: U() }) }); };
/** Quelques charges de la pile décrite (autour de near), pour vérifier d'un coup d'œil. */
export function stackOf(p, near = 0) {
  if (p.l?.length) return p.l.slice(0, 8);
  if (!(p.s > 0)) return [];
  const o = p.o || p.s, from = Math.max(0, Math.round((near - o) / p.s) - 3);
  return Array.from({ length: 7 }, (_, i) => r2(o + (from + i) * p.s));
}
/** Nombres écrits à la main : « 10 25 35 », « 12,5 · 20 », « 10, 25, 35 ». */
export const readSteps = (t) => ([...new Set(String(t || '').replace(/,(?=\s|\d{3})/g, ' ').split(/[^\d.,]+/).map((x) => num(x)).filter((x) => x > 0 && x <= 1000).map(r2))] as number[]).sort((a, b) => a - b).slice(0, 60);

const pvTxt = (pv, w) => (pv.length ? `${pv.map((v) => (v === w ? `<b>${kg(v)}</b>` : kg(v))).join(' · ')} ${U()}` : '');
function stepsHTML() {
  const d = UI.stepFor!, L = U() === 'lb' ? [5, 10, 15, 20] : [2.5, 5, 7, 10], was = stepsOf(d.name), i = (S.active?.items || []).findIndex((x) => norm(x.name) === norm(d.name) && !x.outcome);
  const all = d.s && !L.includes(d.s) ? [...L, d.s].sort((a, b) => a - b) : L;
  return `<p class="small muted center" style="margin:2px 0 14px"><b>${esc(tr(d.name))}</b><br>${tr(U() === 'lb' ? 'Beaucoup de machines montent de 10 en 10 ou de 15 en 15. Dis-le une fois : l\'app ne proposera que des charges qui existent.' : 'Beaucoup de machines montent de 5 en 5 ou de 7 en 7. Dis-le une fois : l\'app ne proposera que des charges qui existent.')}</p>
    ${d.list ? `<label class="field"><span>${tr('Recopie les crans ({u})', { u: U() })}</span><input id="steps-l" type="text" inputmode="text" autocomplete="off" maxlength="240" placeholder="${tr('Ex. 10 25 35 50')}" value="${esc((d.l || []).map((v) => kg(v)).join('  '))}"></label>`
      : `<div class="section-label">${tr('Écart entre deux crans')}</div><div class="chips">${all.map((s) => `<button class="chip ${d.s === s ? 'on' : ''}" aria-pressed="${d.s === s}" data-action="steps-set" data-s="${s}">${kg(s)} ${U()}</button>`).join('')}</div>
    ${d.s ? `<label class="field" style="margin-top:14px"><span>${tr('Premier cran ({u})', { u: U() })}</span><input id="steps-o" type="text" inputmode="decimal" autocomplete="off" maxlength="6" value="${kg(d.o || d.s)}"></label>` : ''}`}
    <p class="small center" id="steps-pv" style="margin:12px 0 0">${pvTxt(stackOf(d.list ? { l: d.l } : d, d.w || 0), d.w)}</p>
    <button class="primary block big" data-action="steps-ok" style="margin-top:14px" ${d.list || d.s ? '' : 'disabled'}>${tr('Enregistrer')}</button>
    <button class="plain block" data-action="steps-list">${tr(d.list ? 'Crans réguliers' : 'Pile irrégulière')}</button>
    ${i >= 0 ? `<button class="plain block" data-action="plates" data-i="${i}">${tr('Elle se charge avec des disques')}</button>` : ''}
    <button class="plain block" data-action="steps-none">${tr(was ? 'Oublier ces crans' : 'Je ne sais pas')}</button>`;
}
const paint = () => { $('#sheet-title').textContent = tr('Crans de la machine'); $('#sheet-body').innerHTML = stepsHTML(); };
/** w : charge que la personne vient de régler elle-même (elle existe donc sur la pile), sinon null. */
export function openSteps(name, w: number | null = null) {
  const p: any = stepsOf(name) || {};
  UI.stepFor = { name, w, s: p.s || 0, o: p.o || 0, l: p.l || [], list: !!p.l?.length };
  paint(); showSheet();
}
/** Un écart choisi. Le premier cran se lit dans la charge connue : 44 sur une pile de 7 donne 2, 9, 16… 44. */
function stepPick(s) {
  const d = UI.stepFor; if (!d) return;
  const r = d.w ? r2(d.w % s) : 0;
  d.s = s; d.o = r > 0.01 && s - r > 0.01 ? r : 0; buzz(8); paint();
}
export function stepInput(el) {
  const d = UI.stepFor; if (!d) return;
  if (el.id === 'steps-o') { const v = num(el.value); d.o = v > 0 && v <= 500 ? r2(v) : 0; } else d.l = readSteps(el.value);
  const pv = $('#steps-pv'); if (pv) pv.innerHTML = pvTxt(stackOf(d.list ? { l: d.l } : d, d.w || 0), d.w);
}
function stepSave(none = false) {
  const d = UI.stepFor; if (!d) return;
  if (!none && d.list && d.l.length < 2) { toast(tr('Écris au moins deux crans, séparés par des espaces')); return; }
  S.steps = { ...(S.steps || {}), [norm(d.name)]: none ? {} : d.list ? { l: d.l } : { s: d.s, ...(d.o && d.o !== d.s ? { o: d.o } : {}) } };
  if (!none) alignLoads(S, norm(d.name));
  UI.stepFor = null; save(); buzz(10); closeSheet(); render(); toast(none ? tr('C\'est noté') : stepsTxt(d.name));
}
/** Une petite correction sur une machine (42,5 → 42) dit que la pile a d'autres crans : on le demande, une seule fois par exercice. */
export function stepsAsk(it, was) {
  if (!isStack(it.name) || !(it.w > 0) || !(was > 0) || it.w === was || own(S.steps, norm(it.name))) return;
  const k = it.w / (it.inc || 2.5);
  if (Math.abs(k - Math.round(k)) < 0.01) return;   // 42,5 → 45 : une charge que l'app sait déjà proposer
  openSteps(it.name, it.w);
}
export const ACTIONS_STEPS: Record<string, (el: any) => void> = {
  'steps-open': (el) => openSteps(el.dataset.name),
  'steps-set': (el) => stepPick(+el.dataset.s),
  'steps-ok': () => stepSave(),
  'steps-list': () => { const d = UI.stepFor; if (d) { d.list = !d.list; paint(); } },
  'steps-none': () => stepSave(true),
};
