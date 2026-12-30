import { loadEN, pl, tr } from './i18n.ts';
import { $, catalogOf, dec, U, UI, bwN, BU, equipTxt, esc, exListHTML, groupOf, newExercise, norm, num, openExPicker, pickedTxt, placeOf, round2, shortGroup, uid } from './core.ts';
import { obProfile, obRead, renderOnboard } from './main.ts';
import { applySwaps, buildProgram, minHealthyKg, similarTo, tplMinutes, weightGoalFor, keepStages } from './plan.ts';
import { buzz, closeSheet, ic, showSheet, toast } from './ui.ts';
import { neckNo } from './care.ts';
import { demoSlot, fillDemos } from './demo.ts';
import { readProgram } from './minetext.ts';

/* Stedy · obplan.ts : dans la présentation, tout ce qui touche au programme lui-même (v0.10.201) :
   - remplacer un exercice proposé par un exercice proche, avant même de commencer ;
   - recopier son propre programme au lieu d'en recevoir un (« J'ai déjà mon programme ») ;
   - fixer son poids visé au chiffre près. */

const STEPS = ['hello', 'goal', 'you', 'level', 'equip', 'cardio', 'rhythm', 'plan'];
/** Les étapes : avec son propre programme, on le recopie et le cardio saute (il s'ajoute plus tard). */
/** v0.10.389 : son programme d'abord ; une machine dedans, et la question du matériel tombe, sauf pour qui avait dit s'entraîner ailleurs. */
export const gymMine = (d) => !!d?.mine?.some((t) => t.ex.some((x) => catalogOf(x.name)?.equip === 'm'));
export const obSteps = (d) => (d?.own ? ['hello', 'mine', 'goal', 'you', 'level', ...(gymMine(d) && placeOf(d) === 'gym' ? [] : ['equip']), 'rhythm', 'plan'] : STEPS);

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
  // v0.10.391 : l'image du mouvement, et toute la ligne se touche pour changer l'exercice (deux flèches seules ne disaient pas à quoi elles servaient)
  return `<div class="ob-exs">${t.exercises.map((x) => { const old = x.swapOf && norm(x.swapOf) !== norm(x.name) ? x.swapOf : '', body = `${demoSlot(x.name)}<span class="grow"><b>${esc(tr(x.name))}</b><small>${setsTxt(x)}${x.w ? ` · ${x.w < 0 ? tr('aide') + ' ' : x.bw ? '+' : ''}${dec(round2(Math.abs(x.w)))} ${U()}` : ''}</small>${old ? `<small class="ob-was">${tr('à la place de {x}', { x: esc(tr(old)) })}</small>` : ''}</span>`;
    return d.own ? `<div class="ob-ex">${body}</div>` : `<button class="ob-ex" data-action="ob-swap" data-t="${esc(t.name)}" data-x="${esc(x.swapOf || x.name)}" aria-label="${esc(`${tr(x.name)}, ${setsTxt(x)}. ${tr('Changer')}`)}">${body}<span class="ob-ch"><span>${tr('Changer')}</span>${ic('swap')}</span></button>`; }).join('')}
    <p class="ob-note">${tr(d.own || !t.exercises.some(loaded) ? 'reps = répétitions par série.' : 'reps = répétitions par série. La charge te sera proposée en séance.')}</p></div>`;
}
/** v0.10.391 · « Remplacer » : l'exercice prévu d'abord s'il a changé, puis le même mouvement, puis le même muscle, chacun avec son image. Six d'abord, le reste sur demande. */
function swapSheet() {
  const d = UI.obP, w = UI.obSw, t = w && obTemplates(d).find((y) => y.name === w.t), now = t?.exercises.find((y) => norm(y.swapOf || y.name) === norm(w.x)); if (!now) return;
  const taken = new Set<string>(t.exercises.map((y) => norm(y.name))), all = similarTo(w.x, obProfile(d), taken).filter((c) => norm(c[0]) !== norm(w.x));
  const back = now.swapOf && norm(now.swapOf) !== norm(now.name) ? now.swapOf : ''; if (!all.length && !back) { toast(tr('Pas d\'exercice proche avec ton matériel')); return; }
  const L = w.more || all.length <= 8 ? all : all.slice(0, 6), P = catalogOf(w.x)?.pattern, same = L.filter((c) => c[6] === P), rest = L.filter((c) => c[6] !== P);
  const row = (name, sub, pick = name) => `<div class="ex-pick-row"><button class="food-row" data-action="ob-swap-pick" data-t="${esc(w.t)}" data-x="${esc(w.x)}" data-name="${esc(pick)}">${demoSlot(name)}<span class="grow"><b>${esc(tr(name))}</b><br><span class="small muted">${sub}</span></span></button></div>`;
  const sec = (l, R) => (R.length ? `<div class="ex-group"><div class="ex-group-head"><b>${l}</b></div>${R.join('')}</div>` : ''), rows = (R) => R.map((c) => row(c[0], equipTxt(c[5])));
  $('#sheet-title').textContent = tr('Remplacer {x}', { x: tr(now.name) });
  $('#sheet-body').innerHTML = `<div class="ex-flat xr-list">${back ? sec(tr('Exercice prévu'), [row(back, tr('Revenir à l\'exercice prévu'), '')]) : ''}${sec(tr('Même mouvement'), rows(same))}${sec(same.length ? tr('Autre mouvement, même muscle') : esc(tr(shortGroup(groupOf(w.x) || ''))), rows(rest))}</div>
    ${L.length < all.length ? `<button class="tinted block" data-action="ob-swap-more" style="margin-top:12px">${tr('Voir les {n} autres', { n: all.length - L.length })}</button>` : ''}`;
  showSheet(); fillDemos();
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
const NAMES = ['Push', 'Pull', 'Legs', 'Haut du corps', 'Bas du corps', 'Full body'];
const secs = (n) => /\(secondes/.test(n);
const setsLine = (x) => `${x.sets} × ${x.min === x.max ? x.min : `${x.min}-${x.max}`}${secs(x.name) ? ' s' : ` ${tr('reps')}`}${x.w != null ? ` · ${dec(x.w)} ${U()}` : ''}`;
/** v0.10.389 : une ligne par exercice, avec son image ; les chiffres s'ouvrent d'un appui, un exercice à la fois. */
export function mineHTML(d) {
  newMine(d);
  const f = (x, t, i, k, label, ph = '') => `<label class="field"><span>${label}</span><input type="text" inputmode="${k === 'w' ? 'decimal' : 'numeric'}" autocomplete="off" data-mf="${k}" data-t="${t}" data-i="${i}" value="${x[k] == null ? '' : esc(dec(x[k]))}" placeholder="${ph}"></label>`;
  const empty = !d.mine.some((t) => t.ex.length || t.miss?.length);
  return `<div id="ob-mine" class="ob-mine">
    ${empty ? `<button class="card ob-paste" data-action="mine-paste"><span class="ob-door-ic">${ic('copy')}</span><span class="grow"><b>${tr('Coller mon programme')}</b><small>${tr('Depuis tes notes ou un message : je le lis pour toi.')}</small></span>${ic('chevR', 'chev')}</button><div class="ob-or">${tr('ou à la main')}</div>` : ''}
    ${d.mine.map((t, j) => `<div class="card mine-t">
      <div class="mine-top"><input data-mf="name" data-t="${j}" maxlength="40" value="${esc(t.name)}" placeholder="${letter(j)}" aria-label="${tr('Nom de la séance')}" autocomplete="off" enterkeyhint="done">
        ${d.mine.length > 1 ? `<button class="icon" data-action="mine-tdel" data-t="${j}" aria-label="${esc(tr('Retirer {x}', { x: t.name || letter(j) }))}">${ic('x')}</button>` : ''}</div>
      ${t.name || t.ex.length ? '' : `<div class="mine-n scroll-x">${NAMES.filter((n) => !d.mine.some((y) => y.name === tr(n))).map((n) => `<button class="chip" data-action="mine-name" data-t="${j}" data-n="${esc(n)}">${tr(n)}</button>`).join('')}</div>`}
      ${t.ex.map((x, i) => { const open = d.mineOpen === `${j}.${i}`; return `<div class="mine-x${open ? ' open' : ''}"><div class="mine-h"><button class="mine-m" data-action="mine-open" data-k="${j}.${i}" aria-expanded="${open}">${demoSlot(x.name)}<span class="grow"><b>${esc(tr(x.name))}</b><small>${setsLine(x)}${x.chk ? ` · <b class="mine-chk">${tr('à vérifier')}</b>` : ''}</small></span>${ic('chevR', 'chev')}</button><button class="icon" data-action="mine-xdel" data-t="${j}" data-i="${i}" aria-label="${esc(tr('Retirer {x}', { x: tr(x.name) }))}">${ic('x')}</button></div>
        ${open ? `<div class="mine-f">${f(x, j, i, 'sets', tr('Séries'))}${f(x, j, i, 'min', tr(secs(x.name) ? 'Sec. min' : 'Reps min'))}${f(x, j, i, 'max', tr(secs(x.name) ? 'Sec. max' : 'Reps max'))}${f(x, j, i, 'w', assisted(x.name) ? tr('Aide') : x.bw ? tr('Lest') : tr('Charge'), U())}</div>` : ''}</div>`; }).join('')}
      ${(t.miss || []).map((x, i) => `<div class="mine-x miss"><div class="mine-h"><button class="mine-m" data-action="mine-find" data-t="${j}" data-i="${i}"><span class="ob-door-ic">${ic('search')}</span><span class="grow"><b>${esc(x.name)}</b><small>${tr('Pas reconnu : touche pour le choisir')}</small></span></button><button class="icon" data-action="mine-mdel" data-t="${j}" data-i="${i}" aria-label="${esc(tr('Retirer {x}', { x: x.name }))}">${ic('x')}</button></div></div>`).join('')}
      ${t.ex.length < MAX_X ? `<button class="tinted block with-ic" data-action="mine-xadd" data-t="${j}">${ic('plus')}${tr(t.ex.length ? 'Ajouter des exercices' : 'Choisir mes exercices')}</button>` : ''}</div>`).join('')}
    ${!empty && d.mine.length < MAX_T ? `<button class="tinted block with-ic mine-more" data-action="mine-tadd">${ic('plus')}${tr('Ajouter une séance')}</button>` : ''}
    ${empty ? '' : `<p class="ob-note">${tr('La charge est facultative : sans elle, Stedy t\'en propose une à la première séance. Ordre, repos et techniques se règlent ensuite dans Entraînement › Programme.')}</p>`}</div>`;
}
/** Coller son programme : le texte, puis ce qui a été lu. */
function pasteSheet() {
  $('#sheet-title').textContent = tr('Coller mon programme');
  $('#sheet-body').innerHTML = `<label class="ob-note" for="mine-text">${tr('Une ligne par exercice, et le nom de chaque séance au-dessus.')}</label>
    <textarea id="mine-text" rows="9" maxlength="12000" autocomplete="off" spellcheck="false" placeholder="${esc(['Push', `${tr('Développé couché barre')} 4x8 ${U() === 'lb' ? 135 : 60} ${U()}`, `${tr('Dips')} 3x10`, '', 'Pull', `${tr('Tractions')} 4x6`].join('\n'))}"></textarea>
    <button class="primary block big" data-action="mine-read">${tr('Lire mon programme')}</button>`;
  showSheet(); top();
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
  const k = d.mine.reduce((n, t) => n + (t.miss?.length || 0), 0);
  if (k && d.missSeen !== k) { d.missSeen = k; toast(tr(pl(k) ? 'Il reste {k} exercices à choisir. Touche encore Continuer pour les laisser de côté.' : 'Il reste 1 exercice à choisir. Touche encore Continuer pour le laisser de côté.', { k })); return false; }
  if (!d.daysPick) d.days = Math.min(6, Math.max(2, ts.length));
  const avg = ts.reduce((n, t) => n + tplMinutes(t.exercises), 0) / ts.length;
  d.minutes = [30, 45, 60, 75].reduce((a, b) => (Math.abs(b - avg) < Math.abs(a - avg) ? b : a));
  return true;
}
/** Exercice choisi dans la liste (x-pick, main.ts) pendant la présentation. */
export function minePick(name) {
  const t = UI.obP?.mine?.[UI.obPick]; if (!t) return;
  const at = t.ex.findIndex((x) => norm(x.name) === norm(name)), m = UI.obMiss != null ? t.miss?.[UI.obMiss] : null;
  if (at >= 0) { if (m) { toast(tr('Déjà dans cette séance')); return; } t.ex.splice(at, 1); }   // v0.10.389 : un deuxième appui le retire
  else if (t.ex.length >= MAX_X) { toast(tr('{n} exercices au plus par séance', { n: MAX_X })); return; }
  else {
    const x = newExercise(name);
    t.ex.push({ name, sets: m?.sets || x.sets, min: m?.min || x.min, max: m?.max || x.max, w: m?.w ?? null, bw: !!x.bw, chk: !!m?.chk });
    if (m) { t.miss.splice(UI.obMiss, 1); UI.obMiss = null; UI.pickFor = null; closeSheet(); renderOnboard(true); toast(tr('{x} ajouté', { x: tr(name) })); return; }
  }
  // v0.10.389 : la liste reste ouverte, on coche tout d'un coup
  UI.obP.mineOpen = null; buzz(8); renderOnboard(true);
  const L = $('#ex-list'), b = $('#ex-done'); if (L?.querySelectorAll) { const y = L.scrollTop; L.innerHTML = exListHTML(($('#ex-q') as any)?.value || ''); L.scrollTop = y; fillDemos(); } else { openExPicker(true); top(); } if (b) b.textContent = pickedTxt();
}
/** Unité changée en route : les charges déjà tapées suivent. */
export function mineConvert(d, to) {
  for (const t of d?.mine || []) for (const x of [...t.ex, ...(t.miss || [])]) if (x.w != null) x.w = Math.round((to === 'lb' ? x.w * 2.20462 : x.w / 2.20462) * 2) / 2;
}

const top = () => $('#sheet').classList.add('top');   // au-dessus de la présentation
const redraw = () => { buzz(6); renderOnboard(true); };
export const ACTIONS_OBPLAN: Record<string, (el: any) => any> = {
  // « J'ai déjà mon programme » / retour au programme fait par Stedy
  'ob-own': () => { const d = UI.obP; obRead(d); d.own = true; newMine(d); buzz(6); UI.ob = 1; renderOnboard(); loadEN().catch(() => { /* hors ligne : les noms français suffisent */ }); },
  'ob-coach': () => { const d = UI.obP; obRead(d); d.own = false; buzz(6); UI.ob = 1; renderOnboard(); },
  'mine-paste': () => { obRead(UI.obP); pasteSheet(); },
  'mine-read': () => {
    const d = UI.obP, L = readProgram(($('#mine-text') as any)?.value || ''); if (!L.length) { toast(tr('Aucun exercice trouvé dans ce texte')); return; }
    const neck = (n) => !!neckNo(n, d) || (groupOf(n) === 'Cou');   // le cou se choisit dans la liste, qui pose d'abord la question de santé
    d.mine = L.map((t) => ({ id: uid(), name: t.name.slice(0, 40), ex: t.ex.filter((x) => x.known && !neck(x.name)).map((x) => { const e = newExercise(x.name); return { name: x.name, sets: x.sets || e.sets, min: x.min ?? e.min, max: x.max ?? e.max, w: x.w, bw: !!e.bw, chk: x.chk }; }), miss: t.ex.filter((x) => !x.known || neck(x.name)) }));
    closeSheet(); renderOnboard(true); const n = d.mine.reduce((a, t) => a + t.ex.length, 0), k = d.mine.reduce((a, t) => a + t.miss.length, 0);
    toast(k ? tr('{n} exercices lus, {k} à choisir', { n, k }) : tr('{n} exercices lus : vérifie, puis continue', { n }));
  },
  'mine-name': (el) => { const d = UI.obP; obRead(d); d.mine[+el.dataset.t].name = tr(el.dataset.n); redraw(); },
  'mine-open': (el) => { const d = UI.obP; obRead(d); d.mineOpen = d.mineOpen === el.dataset.k ? null : el.dataset.k; const [j, i] = el.dataset.k.split('.').map(Number), x = d.mine[j!]?.ex[i!]; if (x) x.chk = false; redraw(); },
  'mine-find': (el) => { const d = UI.obP; obRead(d); UI.pickFor = 'ob'; UI.obPick = +el.dataset.t; UI.obMiss = +el.dataset.i; openExPicker(); top(); const q = $('#ex-q') as any, w = d.mine[UI.obPick].miss[UI.obMiss]?.name.split(' ')[0] || ''; if (q && exListHTML(w).includes('data-action="x-pick"')) { q.value = w; $('#ex-list').innerHTML = exListHTML(w); fillDemos(); } },
  'mine-mdel': (el) => { const d = UI.obP; obRead(d); d.mine[+el.dataset.t]?.miss.splice(+el.dataset.i, 1); redraw(); },
  'mine-tadd': () => { const d = UI.obP; obRead(d); d.mine.push({ id: uid(), name: '', ex: [] }); redraw(); (document.querySelector(`#ob-mine [data-mf="name"][data-t="${d.mine.length - 1}"]`) as HTMLElement | null)?.scrollIntoView({ block: 'nearest' }); },
  'mine-tdel': (el) => { const d = UI.obP, t = d.mine[+el.dataset.t]; obRead(d); if (!t || (t.ex.length && !confirm(tr('Retirer « {x} » ?', { x: t.name || letter(+el.dataset.t) })))) return; d.mine.splice(+el.dataset.t, 1); redraw(); },
  'mine-xadd': (el) => { obRead(UI.obP); UI.pickFor = 'ob'; UI.obMiss = null; UI.obPick = +el.dataset.t; openExPicker(); top(); },
  'mine-xdel': (el) => { const d = UI.obP; obRead(d); d.mine[+el.dataset.t]?.ex.splice(+el.dataset.i, 1); d.mineOpen = null; redraw(); },
  // remplacer un exercice du programme proposé
  'ob-swap': (el) => { obRead(UI.obP); UI.obSw = { t: el.dataset.t, x: el.dataset.x }; swapSheet(); top(); },
  'ob-swap-more': () => { if (!UI.obSw) return; UI.obSw.more = true; const b = $('#sheet-body'), y = b.scrollTop; swapSheet(); b.scrollTop = y; },
  'ob-swap-pick': (el) => {
    const d = UI.obP, k = `${el.dataset.t}|${norm(el.dataset.x)}`;
    const was = d.swaps; d.swaps = { ...(d.swaps || {}) };
    if (el.dataset.name) d.swaps[k] = el.dataset.name; else delete d.swaps[k];
    closeSheet(); redraw(); toast(el.dataset.name ? tr('{x} ajouté au plan', { x: tr(el.dataset.name) }) : tr('Exercice prévu remis'), () => { if (UI.obP !== d) return; d.swaps = was; redraw(); });
  },
};
