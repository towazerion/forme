import { pl, tr } from './i18n.ts';
import { $, catalogOf, CUSTOM_EQUIP, dec, U, UI, bwN, BU, esc, newExercise, norm, num, openExPicker, round2, uid } from './core.ts';
import { obProfile, obRead, renderOnboard } from './main.ts';
import { applySwaps, buildProgram, minHealthyKg, similarTo, tplMinutes, weightGoalFor, keepStages } from './plan.ts';
import { buzz, closeSheet, ic, openChoices, toast } from './ui.ts';

/* Stedy · obplan.ts : dans la présentation, tout ce qui touche au programme lui-même (v0.10.201) :
   - remplacer un exercice proposé par un exercice proche, avant même de commencer ;
   - recopier son propre programme au lieu d'en recevoir un (« J'ai déjà mon programme ») ;
   - fixer son poids visé au chiffre près. */

const STEPS = ['hello', 'goal', 'you', 'level', 'equip', 'cardio', 'rhythm', 'plan'];
/** Les étapes : avec son propre programme, on le recopie et le cardio saute (il s'ajoute plus tard). */
export const obSteps = (d) => (d?.own ? ['hello', 'goal', 'you', 'level', 'equip', 'mine', 'rhythm', 'plan'] : STEPS);

/* ---------- Poids visé ---------- */
/** Une réponse a changé : l'objectif proposé est recalculé, celui qu'on a choisi soi-même reste. */
export const goalReset = (d) => { if (!d.goalPick) d.goalKg = null; };
/** Pas sous le poids santé de sa taille (ou son poids actuel s'il est déjà dessous). */
export function goalFloor(d) {
  const f = minHealthyKg({ height: d.height, age: d.age }) ?? 30;
  return d.weight ? Math.min(f, d.weight) : f;
}
/** Pourquoi pas plus bas, selon l'âge. */
export const floorTxt = (d) => tr(d.age != null && d.age < 18 ? 'Avant 18 ans, Stedy ne vise pas plus bas : ton corps grandit encore.' : d.age >= 70 ? 'C\'est le bas de la zone santé pour ta taille et ton âge : Stedy ne vise pas plus bas.' : 'C\'est le bas de la zone santé pour ta taille : Stedy ne vise pas plus bas.');
/** Lit le champ « Poids visé » : vide = l'app propose ; sinon le chiffre exact. */
export function readTarget(d, raw: string, toKg) {
  const v = num(raw);
  if (v == null) { if (!raw.trim()) { d.goalPick = false; d.goalKg = null; } return; }
  if (d.goalKg != null && raw.trim() === bwN(d.goalKg)) return;   // inchangé : pas d'arrondi de l'unité
  let kg = Math.round(toKg(v) * 100) / 100;
  if (!(kg >= 30 && kg <= 250)) { toast(tr('Poids visé entre {a} et {b} {u}', { a: bwN(30), b: bwN(250), u: BU() })); return; }
  const lo = goalFloor(d);
  if (kg < lo - 0.05) { kg = lo; toast(`${tr('Poids visé ramené à {x} {u}.', { x: bwN(lo), u: BU() })} ${floorTxt(d)}`); }
  d.goalKg = kg; d.goalPick = true;
}
/** Poids visé donné d'avance : la durée la plus courte (3 à 12 mois) qui garde un rythme conseillé. */
export function goalMonths(d) {
  if (!d.goalPick || d.monthsPick || !d.weight || d.goalKg == null) return;
  const gap = Math.abs(d.goalKg - d.weight);
  d.months = [3, 6, 9, 12].find((m) => gap / m <= Math.abs(weightGoalFor(obProfile(d), d.weight, m).rate) + 0.05) || 12;
}

/* ---------- Programme proposé ---------- */
/** « 3 séries · 6 à 10 reps » : sans unité de poids (« 3 × 6-10 kg » se lisait comme une charge). */
export function setsTxt(x) {
  const r = x.min === x.max || x.min == null ? `${x.reps}` : tr('{a} à {b}', { a: x.min, b: x.max });
  const u = /\(secondes/.test(x.name) ? 's' : /\(pas\)/.test(x.name) ? tr('pas') : 'reps';
  return `${tr(pl(x.sets) ? '{n} séries' : '{n} série', { n: x.sets })} · ${r} ${u}`;
}
/** Les séances du brouillon : les siennes, sinon celles que Stedy construit (avec les exercices remplacés). */
export function obTemplates(d) {
  if (d.own) return mineTemplates(d);
  const p = obProfile(d);
  return keepStages(applySwaps(buildProgram(p), d.swaps, p).filter((t) => t.rotation), p);   // v0.10.245 : l'aperçu montre le palier qui sera gardé
}
/** Un exercice qui se charge : ni au poids du corps, ni à l'élastique, ni à la barre de traction (sans matériel, aucune charge n'est à attendre). */
const loaded = (x) => !'weg'.includes(catalogOf(x.name)?.equip || 'm');
export function obExRows(t, d) {
  return `<div class="ob-exs">${t.exercises.map((x) => `<div class="ob-ex"><span class="grow"><b>${esc(tr(x.name))}</b><small>${setsTxt(x)}${x.w ? ` · ${x.w < 0 ? tr('aide') + ' ' : x.bw ? '+' : ''}${dec(round2(Math.abs(x.w)))} ${U()}` : ''}</small></span>${d.own ? ''
    : `<button class="icon ob-sw" data-action="ob-swap" data-t="${esc(t.name)}" data-x="${esc(x.swapOf || x.name)}" aria-label="${esc(tr('Remplacer {x}', { x: tr(x.name) }))}">${ic('swap')}</button>`}</div>`).join('')}
    <p class="ob-note">${tr(d.own || !t.exercises.some(loaded) ? 'reps = répétitions par série.' : 'reps = répétitions par série. La charge te sera proposée en séance.')}</p></div>`;
}

/* ---------- Mon programme ---------- */
const MAX_T = 7, MAX_X = 14;
const assisted = (n) => /assist/i.test(n);
export const newMine = (d) => { d.mine = d.mine?.length ? d.mine : [{ id: uid(), name: '', ex: [] }]; };
const letter = (i) => tr('Séance {x}', { x: 'ABCDEFG'[i] || i + 1 });
/** Les champs de l'étape « Ton programme » → le brouillon, valeurs ramenées dans des bornes sensées. */
export function mineRead(d) {
  if (!d.mine) return;
  const box = $('#ob-mine'); if (!box?.querySelectorAll) return;
  for (const el of box.querySelectorAll('[data-mf]')) {
    const t = d.mine[+el.dataset.t]; if (!t) continue;
    const f = el.dataset.mf;
    if (f === 'name') { t.name = el.value.trim().slice(0, 40); continue; }
    const x = t.ex[+el.dataset.i]; if (!x) continue;
    const v = num(el.value);
    if (f === 'w') x.w = v == null || v < 0 ? null : Math.min(900, round2(v));
    else if (v != null) x[f] = Math.max(1, Math.min(f === 'sets' ? 12 : 300, Math.round(v)));
  }
  for (const t of d.mine) for (const x of t.ex) if (x.max < x.min) [x.min, x.max] = [x.max, x.min];
}
export function mineHTML(d) {
  newMine(d);
  const f = (x, t, i, k, label, ph = '') => `<label class="field"><span>${label}</span><input type="text" inputmode="${k === 'w' ? 'decimal' : 'numeric'}" autocomplete="off" data-mf="${k}" data-t="${t}" data-i="${i}" value="${x[k] == null ? '' : esc(dec(x[k]))}" placeholder="${ph}"></label>`;
  return `<div id="ob-mine" class="ob-mine">${d.mine.map((t, j) => `<div class="ob-sec">
      <div class="mine-top"><input data-mf="name" data-t="${j}" maxlength="40" value="${esc(t.name)}" placeholder="${letter(j)}" aria-label="${tr('Nom de la séance')}" autocomplete="off" enterkeyhint="done">
        ${d.mine.length > 1 ? `<button class="icon" data-action="mine-tdel" data-t="${j}" aria-label="${esc(tr('Retirer {x}', { x: t.name || letter(j) }))}">${ic('x')}</button>` : ''}</div>
      ${t.ex.map((x, i) => `<div class="mine-x"><div class="mine-h"><b>${esc(tr(x.name))}</b><button class="icon" data-action="mine-xdel" data-t="${j}" data-i="${i}" aria-label="${esc(tr('Retirer {x}', { x: tr(x.name) }))}">${ic('x')}</button></div>
        <div class="mine-f">${f(x, j, i, 'sets', tr('Séries'))}${f(x, j, i, 'min', tr(/\(secondes/.test(x.name) ? 'Sec. min' : 'Reps min'))}${f(x, j, i, 'max', tr(/\(secondes/.test(x.name) ? 'Sec. max' : 'Reps max'))}${f(x, j, i, 'w', assisted(x.name) ? tr('Aide') : x.bw ? tr('Lest') : tr('Charge'), U())}</div></div>`).join('')}
      ${t.ex.length < MAX_X ? `<button class="tinted block with-ic" data-action="mine-xadd" data-t="${j}">${ic('plus')}${tr('Ajouter un exercice')}</button>` : ''}</div>`).join('')}
    ${d.mine.length < MAX_T ? `<button class="block with-ic" data-action="mine-tadd">${ic('plus')}${tr('Ajouter une séance')}</button>` : ''}
    <p class="ob-note">${tr('La charge est facultative : sans elle, Stedy t\'en propose une à la première séance. Ordre, repos et techniques se règlent ensuite dans Entraînement › Programme.')}</p></div>`;
}
/** Le programme recopié, au format de l'app. Les séances vides sont laissées de côté. */
export function mineTemplates(d) {
  return (d.mine || []).map((t, j) => ({ t, name: t.name || letter(j) })).filter(({ t }) => t.ex.length).map(({ t, name }) => ({
    id: t.id, name, rotation: true, emergency: false, own: true,
    exercises: t.ex.map((x) => ({ ...newExercise(x.name), sets: x.sets, min: x.min, reps: x.min, max: x.max, w: x.w == null ? null : assisted(x.name) ? -x.w : x.w, fails: 0 })),
  }));
}
/** Avant de quitter l'étape : au moins un exercice ; la semaine type se déduit des séances. */
export function mineOk(d) {
  const ts = mineTemplates(d);
  if (!ts.length) { toast(tr('Ajoute au moins un exercice à une séance')); return false; }
  if (!d.daysPick) d.days = Math.min(6, Math.max(2, ts.length));
  const avg = ts.reduce((n, t) => n + tplMinutes(t.exercises), 0) / ts.length;
  d.minutes = [30, 45, 60, 75].reduce((a, b) => (Math.abs(b - avg) < Math.abs(a - avg) ? b : a));
  return true;
}
/** Exercice choisi dans la liste (x-pick, main.ts) pendant la présentation. */
export function minePick(name) {
  const t = UI.obP?.mine?.[UI.obPick]; if (!t) return;
  if (t.ex.some((x) => norm(x.name) === norm(name))) { toast(tr('Déjà dans cette séance')); return; }
  const x = newExercise(name);
  t.ex.push({ name, sets: x.sets, min: x.min, max: x.max, w: null, bw: !!x.bw });
  UI.pickFor = null; closeSheet(); renderOnboard(true); toast(tr('{x} ajouté', { x: tr(name) }));
  setTimeout(() => (document.querySelector(`#ob-mine [data-action="mine-xadd"][data-t="${UI.obPick}"]`) as HTMLElement | null)?.scrollIntoView({ block: 'nearest' }), 60);
}
/** Unité changée en route : les charges déjà tapées suivent. */
export function mineConvert(d, to) {
  for (const t of d?.mine || []) for (const x of t.ex) if (x.w != null) x.w = Math.round((to === 'lb' ? x.w * 2.20462 : x.w / 2.20462) * 2) / 2;
}

const top = () => $('#sheet').classList.add('top');   // au-dessus de la présentation
const redraw = () => { buzz(6); renderOnboard(true); };
export const ACTIONS_OBPLAN: Record<string, (el: any) => any> = {
  // « J'ai déjà mon programme » / retour au programme fait par Stedy
  'ob-own': () => { const d = UI.obP; obRead(d); d.own = !d.own; if (d.own) newMine(d); buzz(6); if (d.own && !UI.ob) { UI.ob = 1; renderOnboard(); } else renderOnboard(true); },
  'mine-tadd': () => { const d = UI.obP; obRead(d); d.mine.push({ id: uid(), name: '', ex: [] }); redraw(); (document.querySelector(`#ob-mine [data-mf="name"][data-t="${d.mine.length - 1}"]`) as HTMLElement | null)?.scrollIntoView({ block: 'nearest' }); },
  'mine-tdel': (el) => { const d = UI.obP, t = d.mine[+el.dataset.t]; obRead(d); if (!t || (t.ex.length && !confirm(tr('Retirer « {x} » ?', { x: t.name || letter(+el.dataset.t) })))) return; d.mine.splice(+el.dataset.t, 1); redraw(); },
  'mine-xadd': (el) => { obRead(UI.obP); UI.pickFor = 'ob'; UI.obPick = +el.dataset.t; openExPicker(); top(); },
  'mine-xdel': (el) => { const d = UI.obP; obRead(d); d.mine[+el.dataset.t]?.ex.splice(+el.dataset.i, 1); redraw(); },
  // remplacer un exercice du programme proposé
  'ob-swap': (el) => {
    const d = UI.obP, { t: tn, x: from } = el.dataset; obRead(d);
    const t = obTemplates(d).find((y) => y.name === tn); if (!t) return;
    const now = t.exercises.find((y) => norm(y.swapOf || y.name) === norm(from)); if (!now) return;
    const taken = new Set<string>(t.exercises.map((y) => norm(y.name)));
    const items = similarTo(from, obProfile(d), taken).map((c) => ({ action: 'ob-swap-pick', data: { t: tn, x: from, name: c[0] }, html: `<b>${esc(tr(c[0]))}</b><span class="small muted">${tr(CUSTOM_EQUIP[c[5]] || 'Agrès de la salle')}</span>` }));
    if (now.swapOf) items.unshift({ action: 'ob-swap-pick', data: { t: tn, x: from, name: '' }, html: `<b>${tr('Revenir à {x}', { x: esc(tr(from)) })}</b><span class="small muted">${tr('exercice prévu')}</span>` });
    if (!items.length) { toast(tr('Pas d\'exercice proche avec ton matériel')); return; }
    openChoices(tr('Remplacer {x}', { x: tr(now.name) }), items); top();
  },
  'ob-swap-pick': (el) => {
    const d = UI.obP, k = `${el.dataset.t}|${norm(el.dataset.x)}`;
    d.swaps = { ...(d.swaps || {}) };
    if (el.dataset.name) d.swaps[k] = el.dataset.name; else delete d.swaps[k];
    closeSheet(); redraw(); toast(el.dataset.name ? tr('{x} ajouté au plan', { x: tr(el.dataset.name) }) : tr('Exercice prévu remis'));
  },
};
