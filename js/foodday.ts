import { foodRow, plusLine } from './plusui.ts';
import { againCard, bite, macroRow, mealName, mealSum } from './compose.ts';
import { foodPic, picOf, plateHTML } from './plate.ts';
import { dishOf, dishesOf, setKeepBtn, weekAvgHTML } from './foodlog.ts';
import { waterRow } from './water.ts';
import { nf, pl, tr } from './i18n.ts';
import { VIEWS } from './consts.ts';
import { $, S, UI, actKcalOf, actsOf, addDays, carbOf, distT, dk, esc, fatOf, fday, fmtDate, foodOver, foodStatus, foodWeek, INTENSITY, kcalGoalOf, kcalOf, mealsOf, nutritionAdvice, protOf, save, weekStart } from './core.ts';
import { cycleFoodCard } from './cycle.ts';
import { SLOTS, slotNow } from './home.ts';
import { mamaKcal } from './mama.ts';
import { dayCopyBtn, fmtActMin, goalCardHTML, mealQty } from './nutrition.ts';
import { GOALS } from './plan.ts';
import { render } from './render.ts';
import { buzz, closeSheet, ic, showSheet, srSay, toast } from './ui.ts';
/* Stedy · foodday.ts (v0.10.349) : l'écran Nutrition et ses feuilles.
   En haut, ce qu'il reste à manger, le prochain repas en image et un seul gros bouton, déjà réglé sur ce repas. Puis les quatre moments, l'eau et le sport,
   Stedy+, les portes gratuites, la semaine. « Atteint, Presque, Non » reste sous le gros bouton : valider sa journée sans rien détailler. Le détail (glucides, quatre semaines) est un appui plus loin.
   Aucune règle de calories ici : tout vient de core.ts, foodlog.ts, mama.ts.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

const RATE: Record<string, string> = { ok: 'Atteint', mid: 'Presque', no: 'Non' };
const RATES = ['ok', 'mid', 'no'];
const dayName = (day: string) => (day === dk() ? tr('Aujourd\'hui') : day === addDays(dk(), -1) ? tr('Hier') : fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long' }));
const slotOf = (m: any) => (SLOTS.includes(m.slot) ? m.slot : '');
/** Où en est la journée : les mêmes règles que l'anneau d'avant la v0.10.349. */
export function foodState(day = fday()) {
  const st = S.settings, meals = mealsOf(day), v = S.food[day], kc = kcalOf(day), pr = protOf(day), goal = kcalGoalOf(day), status = foodStatus(day), past = day < dk();
  const bulk = !foodOver(day) && mamaKcal(day) == null && kc > goal * 1.15, over = foodOver(day) || bulk;   // v0.10.245 : en prise de muscle aussi, un gros dépassement se voit
  // v0.10.283 : en perte ou en maintien, dès 90 % la journée est réussie. Un jour passé est fini : plus rien de « possible »
  const fine = status === 'ok' && !over && kc >= goal * 0.9 && ['fat', 'fit'].includes(st.goal) && mamaKcal(day) == null, full = !over && ((fine && past) || (kc >= goal && meals.length > 0)) && (!v || v === 'ok');   // sa réponse passe avant les repas : « Non » n'est pas « Atteint »
  return { meals, v, kc, pr, goal, status, past, over, fine, full, rated: !!v && (!meals.length || !over), extra: actKcalOf(day), pu: meals.filter((m) => m.pu).length };
}
/** Le prochain repas à noter : le moment présent, ou le suivant s'il est déjà noté. Vide : tout l'est. */
export function nextSlot(day = fday()) {
  const on = new Set(mealsOf(day).map((m) => m.slot)), now = slotNow(day), at = SLOTS.indexOf(now);
  return on.has(now) ? (day < dk() ? '' : SLOTS.slice(at + 1).find((s) => !on.has(s)) || '') : day < dk() && now === 'Collation' ? '' : now;
}
const GO: Record<string, string> = { 'Petit-déj': 'Composer mon petit-déj', 'Déjeuner': 'Composer mon déjeuner', 'Collation': 'Composer ma collation', 'Dîner': 'Composer mon dîner' };

/* ---------- La carte du haut ---------- */
function topCard(day: string) {
  const F = foodState(day), { kc, pr, goal } = F, today = dk(), next = nextSlot(day), prot = S.settings.protein, done = F.full || F.over || F.rated;
  // les chiffres glissent de l'ancienne valeur à la nouvelle
  const was = UI.prevFood?.day === day ? UI.prevFood.kc : 0; UI.prevFood = { day, kc };
  const n = (x: number, from: number) => `<span ${was !== kc ? `data-from="${from}"` : ''}>${x}</span><small>kcal</small>`;
  const [num, met] = F.rated ? [tr(RATE[F.v as string] || 'Atteint'), tr(F.meals.length ? 'Objectif du jour' : 'Journée notée sans les repas')] : F.over ? [`+${kc - goal}<small>kcal</small>`, tr('au-dessus de l\'objectif')] : F.full ? [tr('Atteint'), tr(F.past ? 'Objectif du jour' : 'Ta journée est complète')]
    : F.past && !F.meals.length ? [tr('Rien de noté'), tr('Tu complètes un jour passé.')] : [n(goal - kc, Math.max(0, goal - was)), tr(F.fine ? 'encore possibles, objectif tenu' : F.past ? 'de moins que prévu' : 'à manger')];
  const bar = (x: string, of: string, pct: number, color: string) => `<span><span><b>${x}</b> <small>${of}</small></span><span class="bar thin"><i style="width:${Math.min(100, Math.round(pct * 100))}%;background:${color}"></i></span></span>`;
  // l'assiette : celle du repas à composer, vide ; journée faite, celle du dernier repas
  const last = done || !next ? [...SLOTS].reverse().map((s) => F.meals.filter((m) => m.slot === s)).find((L) => L.length) || F.meals : [];
  const at = done && last.length ? dishesOf(last).at(-1)!.ms : last;
  return `<div class="card hero cp-top">
    <div class="nu-head"><div><span class="nu-day">${dayName(day)}</span><span class="nu-num${/\d/.test(num) ? '' : ' word'}${F.over ? ' over' : ''}">${num}</span><span class="nu-met">${met}</span></div>
      <div class="nu-nav"><button class="icon" data-action="food-day" data-d="${addDays(day, -1)}" aria-label="${tr('Jour précédent')}">${ic('chevL')}</button><button class="icon" data-action="food-day" data-d="${addDays(day, 1)}" ${day >= today ? 'disabled' : ''} aria-label="${tr('Jour suivant')}">${ic('chevR')}</button></div></div>
    ${plateHTML(at.map(bite), '', true)}
    <button class="nu-bars" data-action="nu-detail" aria-label="${tr('{a} kcal sur {b}, {p} g de protéines sur {q}. Voir le détail', { a: kc, b: goal, p: pr, q: prot })}">${bar(String(kc), `/\u00a0${goal}\u00a0kcal`, kc / goal, F.over ? 'var(--orange-ink)' : 'var(--orange)')}${bar(`${pr}${F.pu ? '+' : ''}`, `/\u00a0${prot}\u00a0g ${tr('protéines')}`, pr / prot, 'var(--blue)')}</button>
    <div class="nu-go"><button class="${done ? 'tinted' : 'primary'} big with-ic food-add" data-action="meal-add"${next ? ` data-s="${next}"` : ''}>${ic('plus')}<span>${tr(done || !next ? 'Ajouter un repas' : GO[next])}</span></button><button class="icon scan-btn" data-action="nu-scan"${next ? ` data-s="${next}"` : ''} aria-label="${tr('Scanner un code-barres')}">${ic('barcode')}</button></div>
    ${(F.full || F.over) && !F.v ? '' : `<div class="cp-day"><small>${tr('Ou ma journée')}${tr(' :')}</small>${rateTiles(day)}</div>`}</div>`;   // les repas notés disent déjà « atteint » : rien à demander
}

/* ---------- Les quatre moments ---------- */
function mealsCard(day: string) {
  const { meals, rated } = foodState(day), next = nextSlot(day), free = meals.filter((m) => !slotOf(m));
  const row = (slot: string) => {
    const ms = meals.filter((m) => slotOf(m) === slot), name = tr(slot || 'Autre'); if (!ms.length) return `<button class="nu-meal off ${slot === next && !rated ? 'next' : ''}" data-action="meal-add" data-s="${slot}" aria-label="${esc(tr('Ajouter : {x}', { x: name.toLowerCase() }))}">${plateHTML([])}<span class="grow"><b>${esc(name)}</b></span><span class="nu-plus">${ic('plus')}</span></button>`;
    const k = ms.reduce((a, m) => a + m.kcal, 0), D = dishesOf(ms), n = D.length;
    return `<div class="nu-mrow"><button class="nu-meal" data-action="meal-slot-open" data-s="${slot}" aria-label="${esc(name)}, ${k} kcal${tr(' :')} ${tr('voir ou modifier')}">${n > 1 ? `<span class="nu-duo">${D.slice(-2).map((d) => plateHTML(d.ms.map(bite), '', true)).join('')}</span>` : plateHTML(ms.map(bite), '', true)}<span class="grow"><span class="nu-mt"><b>${esc(name)}</b><span class="nu-k">${k}<small>kcal</small></span></span><small>${n > 1 ? tr('{n} repas', { n }) : ms.map((m) => esc(tr(m.name))).join(', ')}</small></span></button>${slot ? `<button class="nu-add" data-action="meal-add" data-s="${slot}" aria-label="${esc(tr('Ajouter un autre repas : {x}', { x: name.toLowerCase() }))}"><span class="nu-plus">${ic('plus')}</span></button>` : ''}</div>`;
  };
  return `<div class="card nu-meals">${SLOTS.map(row).join('')}${free.length ? row('') : ''}${dayCopyBtn(day, dk(), meals)}</div>`;
}

/* ---------- Eau et sport ---------- */
export function extrasCard(day: string) {
  const acts = actsOf(day), k = actKcalOf(day), water = waterRow(day);
  return `<div class="card nu-extras${water ? '' : ' one'}">${water}<button class="nu-cell nu-sport" data-action="act-add" aria-label="${tr('Ajouter une activité sportive en plus du programme')}"><i class="nu-ci g">${ic('activity')}</i><span class="nu-t"><b>${tr('Sport')}</b>${k ? `<small>+${k} kcal</small>` : ''}</span><span class="nu-plus g">${ic('plus')}</span></button>
    ${acts.length ? `<div class="nu-acts">${acts.map((a) => `<button class="act-row" data-action="act-edit" data-id="${a.id}" aria-label="${esc(tr(a.name))}, ${a.kcal} kcal${tr(' :')} ${tr('modifier ou supprimer')}"><span class="grow"><b>${esc(tr(a.name))}</b><br><span class="small muted">${fmtActMin(a.min)}${a.km > 0 ? ` · ${distT(a.km)}` : ''} · ${a.out ? tr('sortie libre') : a.circ ? tr('circuit guidé') : a.own ? tr('chiffre de la montre') : tr(INTENSITY[a.int]?.name || 'Normal').toLowerCase()}</span></span><span class="act-kcal">+${a.kcal}<small>kcal</small></span></button>`).join('')}</div>` : ''}</div>`;
}

/* ---------- Les lignes du bas : une porte chacune ---------- */
function links(day: string) {
  const w = foodWeek(), up = (GOALS[S.settings.goal] || GOALS.muscle).dir > 0, line = (a: string, i: string, t: string, v = '') => `<button class="cp-lk" data-action="${a}">${ic(i)}<b>${tr(t)}</b>${v ? `<em>${v}</em>` : ''}${ic('chevR', 'chev')}</button>`;
  return `<nav class="card cp-li" aria-label="${tr('Recettes et courses')}">${foodRow(day)}${line('rc-open', 'food', 'Recettes')}${line('shop-open', 'check', 'Courses')}${up ? line('snacks-open', 'plus', 'Collations') : ''}${line('nu-weeks', 'progress', 'Ta semaine', tr(pl(w.ok) ? '{n} jours sur 7' : '{n} jour sur 7', { n: w.ok }))}</nav>`;
}

VIEWS.food = () => {
  const day = fday(), adv = nutritionAdvice();
  return `${topCard(day)}${foodState(day).rated ? '' : againCard(day, nextSlot(day))}${mealsCard(day)}${extrasCard(day)}${links(day)}
  ${cycleFoodCard(day)}
  ${adv?.goal ? goalCardHTML(adv) : adv ? `<div class="card"><h2 style="margin-bottom:4px">${tr('Conseil')}</h2><div class="note ${adv.tone}">${esc(adv.text)}</div>
    ${adv.action ? `<button class="tinted block" style="margin-top:10px" data-action="${adv.action}"${adv.g ? ` data-g="${adv.g}"` : ''}>${esc(adv.label)}</button>` : ''}${adv.lock ? plusLine('kcal', tr('De combien changer ?')) : ''}</div>` : ''}`;
};

/* ---------- Feuille : un moment de la journée ---------- */
/** Ses aliments, à compter un par un ; toucher un nom ouvre la quantité exacte, le moment, les valeurs. */
export function openSlot(slot, day = fday()) {
  UI.slotDay = day;   // v0.10.183 : le jour de la feuille, pour un toucher après minuit
  let ms = mealsOf(UI.slotDay).filter((m) => slotOf(m) === slot);
  if (!ms.length) { closeSheet(); return; }
  // v0.10.351 : plusieurs repas dans ce moment : la liste, puis chacun à part. Un seul : le voilà
  const D = dishesOf(ms), one = D.length === 1 ? D[0]! : D.find((d) => d.pl === UI.slotPl), more = slot ? `<button class="tinted block big with-ic nu-other" data-action="meal-add" data-s="${slot}">${ic('plus')}${tr('Ajouter un autre repas')}</button>` : '';
  if (!one) return slotList(slot, D, more);
  ms = one.ms; const keep = setKeepBtn(slot, ms), pl = `data-s="${slot}" data-pl="${esc(one.pl)}"`;
  $('#sheet-title').textContent = tr(slot || 'Autre');
  $('#sheet-body').innerHTML = `<div class="cp-p end">${plateHTML(ms.map(bite))}</div><div class="nu-total"><b>${ms.reduce((a, m) => a + m.kcal, 0)}</b><small>kcal</small></div>${macroRow(ms)}
    <div class="slot-list">${ms.map((m) => `<div class="nu-line"><button class="nu-lt" data-action="meal-edit" data-id="${m.id}" aria-label="${esc(tr(m.name))}, ${m.kcal} kcal${tr(' :')} ${tr('modifier ou supprimer')}">${foodPic(picOf(m.name), 'class="cp-ri"')}<span class="grow"><b>${esc(tr(m.name))}</b><small>${m.kcal} kcal · ${m.pu ? tr('protéines inconnues') : tr('{n} g prot.', { n: m.p || 0 })}</small></span></button>
      <span class="nu-step"><button data-action="nu-q" data-id="${m.id}" data-d="-1" aria-label="${esc(tr('{x} : moins', { x: tr(m.name) }))}">${ic('minus')}</button><i>${mealQty(m).replace('× ', '') || 1}</i><button data-action="nu-q" data-id="${m.id}" data-d="1" aria-label="${esc(tr('{x} : plus', { x: tr(m.name) }))}">${ic('plus')}</button></span></div>`).join('')}</div>
    ${slot ? `<div class="grid2 nu-foot"><button class="tinted with-ic" data-action="meal-add" ${pl}>${ic('plus')}${tr('Compléter')}</button>${keep}</div>` : ''}${D.length > 1 ? `<button class="plain block" data-action="meal-slot-open" data-s="${slot}">${tr('Voir les {n} repas', { n: D.length })}</button>` : more}`;
  showSheet();
}
/** Les repas d'un moment, l'un sous l'autre : son assiette, son nom, ses calories. */
function slotList(slot: string, D: { pl: string; ms: any[] }[], more: string) {
  const all = D.flatMap((d) => d.ms);
  $('#sheet-title').textContent = tr(slot || 'Autre');
  $('#sheet-body').innerHTML = `<div class="nu-total"><b>${all.reduce((a, m) => a + m.kcal, 0)}</b><small>kcal</small></div>${macroRow(all)}
    <div class="nu-dishes">${D.map(({ pl, ms }) => { const T = mealSum(ms), n = mealName(ms.map((m) => m.name)); return `<button class="nu-dish" data-action="meal-slot-open" data-s="${slot}" data-pl="${esc(pl)}" aria-label="${esc(n)}, ${T.k} kcal${tr(' :')} ${tr('voir ou modifier')}">${plateHTML(ms.map(bite), '', true)}<span class="grow"><b>${esc(n)}</b><small>${nf(T.k)} kcal · ${tr('{n} g prot.', { n: `${Math.round(T.p)}${T.pu ? '+' : ''}` })}</small></span>${ic('chevR', 'chev')}</button>`; }).join('')}</div>${more}`;
  showSheet();
}
/** Un cran de quantité : une demi-portion, ou 10 grammes (5 sous 50 g) pour un aliment pesé. Rend la nouvelle quantité en portions, 0 : à retirer. */
export function stepQty(m: any, d: number) {
  const q = m.q || 1; if (!(m.m === 'g' && m.g > 0)) return Math.max(0, Math.min(10, Math.round((q + d * 0.5) * 2) / 2));
  const g = Math.round(q * m.g), s = g < 50 || (g === 50 && d < 0) ? 5 : 10; return Math.max(0, Math.min(3000, d > 0 ? Math.floor(g / s) * s + s : Math.ceil(g / s) * s - s)) / m.g;
}

/* ---------- Feuille : le détail du jour ---------- */
export function openFoodDetail() {
  const day = fday(), F = foodState(day), st = S.settings, M = F.meals, unk = (k: 'c' | 'f') => (M.some((m) => m[k] == null && m.kcal > 0) ? '+' : ''), known = M.some((m) => m.c != null), diet = st.goal === 'fat' && mamaKcal(day) == null;
  const row = (t: string, v: string | number, u: string, pct = -1, color = '') => `<div class="nu-d"><span class="row between nowrap"><b>${tr(t)}</b><span><b>${v}</b> <small>${u}</small></span></span>${pct < 0 ? '' : `<span class="bar thin"><i style="width:${Math.min(100, Math.round(pct * 100))}%;background:${color}"></i></span>`}</div>`;
  $('#sheet-title').textContent = dayName(day);
  $('#sheet-body').innerHTML = `${row('Calories', F.kc, `/\u00a0${F.goal}\u00a0kcal`, F.kc / F.goal, 'var(--orange)')}${F.extra ? `<p class="small muted nu-say">${tr('dont {n} kcal ajoutées par le sport', { n: F.extra })}</p>` : ''}
    ${row('Protéines', `${F.pr}${F.pu ? '+' : ''}`, `/\u00a0${st.protein}\u00a0g`, F.pr / st.protein, 'var(--blue)')}${F.pu ? `<p class="small muted nu-say">${tr(pl(F.pu) ? 'protéines inconnues pour {n} aliments' : 'protéines inconnues pour {n} aliment', { n: F.pu })}</p>` : diet && F.pr < st.protein ? `<p class="small muted nu-say">${tr('Vise d\'abord tes {n} g de protéines : elles calent et protègent le muscle.', { n: st.protein })}</p>` : ''}
    ${known ? `${row('Glucides', `${carbOf(day)}${unk('c')}`, 'g')}${row('Lipides', `${fatOf(day)}${unk('f')}`, 'g')}` : ''}
    <button class="tinted block" style="margin-top:14px" data-action="find-set" data-k="hand">${tr(mamaKcal(day) != null ? 'Changer mes protéines' : 'Changer mon objectif')}</button>`;
  showSheet();
}

/* ---------- La journée d'un mot : un appui, sous le gros bouton et dans « 4 semaines » (demande du propriétaire, 0.10.349) ---------- */
const rateTiles = (day: string) => { const v = S.food[day]; return `<div class="cp-seg nu-rate" role="group" aria-label="${tr('Objectif du jour')}">${RATES.map((k) => `<button class="${v === k ? 'on' : ''}" aria-pressed="${v === k}" data-action="food" data-v="${k}" data-d="${day}">${tr(RATE[k])}</button>`).join('')}</div>`; };
/* ---------- Feuille : quatre semaines ---------- */
export function openFoodWeeks() {
  const today = dk(), day = UI.nuDay && UI.nuDay <= today ? UI.nuDay : fday(), ws = addDays(weekStart(today), -21), at = (i: number) => addDays(ws, i);
  const say = (d: string) => tr(foodOver(d) ? 'dépassé' : ({ ok: 'objectif atteint', mid: 'presque', no: 'raté' } as any)[foodStatus(d) as string] || ''); UI.nuDay = day;
  const month = [...Array(28)].map((_, i) => { const d = at(i); return `<i class="${d > today ? 'future' : foodStatus(d) || ''} ${d === today ? 'today' : ''} ${d === day ? 'sel' : ''}" ${d <= today ? `data-action="nu-day" data-d="${d}" role="button" tabindex="0" ${d === day ? 'aria-current="true" ' : ''}aria-label="${fmtDate(d, { day: 'numeric', month: 'long' })}${foodStatus(d) ? `${tr(' :')} ${say(d)}` : ''}"` : ''}></i>`; }).join('');
  const last = [...Array(28)].map((_, i) => foodStatus(addDays(today, -i))).filter(Boolean), ok = last.filter((x) => x === 'ok').length, kc = kcalOf(day);
  $('#sheet-title').textContent = tr('4 semaines');
  $('#sheet-body').innerHTML = `<div class="food-month">${[...Array(7)].map((_, i) => `<span>${fmtDate(at(i), { weekday: 'narrow' })}</span>`).join('')}${month}</div>
    <div class="legend nu-leg"><span><i style="background:var(--green)"></i>${tr('atteint')}</span><span><i style="background:var(--orange)"></i>${tr(['fat', 'fit'].includes(S.settings.goal) && mamaKcal() == null ? 'presque ou dépassé' : 'presque')}</span><span><i style="background:#aeaeb2"></i>${tr('non')}</span></div>
    <p class="small muted center">${last.length ? tr(ok > 1 ? 'Objectif atteint {a} jours sur {b} notés' : 'Objectif atteint {a} jour sur {b} notés', { a: ok, b: last.length }) : tr('Aucune journée notée pour l\'instant.')}</p>
    <div class="nu-pick"><span class="row between nowrap"><b>${dayName(day)}</b><small>${kc ? `${nf(kc)} kcal` : tr('rien de noté')}</small></span>${rateTiles(day)}<button class="tinted block" data-action="nu-go" data-d="${day}">${tr('Ouvrir ce jour')}</button></div>
    ${weekAvgHTML(today)}`;
  showSheet();
}
const redo = (fn: () => void) => { const y = $('#sheet-body')?.scrollTop, f = document.activeElement?.closest?.('#sheet-body [data-action]') as HTMLElement | null, sig = f ? ['action', 'id', 'd', 'v'].filter((k) => f.dataset[k] != null).map((k) => `[data-${k}="${f.dataset[k]}"]`).join('') : ''; fn(); if (y) $('#sheet-body').scrollTop = y; if (sig) $('#sheet-body')?.querySelector?.(sig)?.focus?.({ preventScroll: true }); };
/** La journée vient d'être notée d'un mot : la feuille « 4 semaines » reste pour les jours suivants, les autres se ferment. */
export function foodRated() { if ($('#sheet')?.hidden !== false) return false; if ($('#sheet-body')?.querySelector?.('.nu-pick')) { redo(openFoodWeeks); return true; } closeSheet(); return false; }

export const ACTIONS_FOODDAY: Record<string, (el: any) => any> = {
  'nu-detail': () => { buzz(6); openFoodDetail(); },
  'nu-weeks': () => { buzz(6); UI.nuDay = null; openFoodWeeks(); },
  'nu-day': (el) => { const d = el.dataset.d; if (!d || d > dk()) return; buzz(6); UI.nuDay = d; redo(openFoodWeeks); },
  'nu-go': (el) => { const d = el.dataset.d; if (!d || d > dk()) return; closeSheet(); UI.foodDay = d === dk() ? null : d; UI.lastFoodDay = d; buzz(8); render(); scrollTo?.({ top: 0 }); },
  'nu-q': (el) => {
    const day = UI.slotDay || fday(), L = mealsOf(day), i = L.findIndex((x) => x.id === el.dataset.id), m = L[i]; if (!m) return; const q = stepQty(m, +el.dataset.d), slot = slotOf(m); buzz(8);
    if (!(q > 0)) {
      S.meals[day] = L.filter((x) => x.id !== m.id); save(); render(); if (!S.meals[day].some((x) => slotOf(x) === slot && dishOf(x) === dishOf(m))) UI.slotPl = null; if (S.meals[day].some((x) => slotOf(x) === slot)) redo(() => openSlot(slot, day)); else closeSheet();
      return toast(tr('{x} : retiré', { x: tr(m.name) }), () => { const now = mealsOf(day); if (now.some((x) => x.id === m.id)) return; now.splice(Math.min(i, now.length), 0, m); S.meals[day] = now; save(); render(); if ($('#sheet')?.hidden === false && $('#sheet-body')?.querySelector?.('.nu-line, .nu-dish')) redo(() => openSlot(slot, day)); });
    }
    const bk = m.bk ?? m.kcal / (m.q || 1), bp = m.bp ?? (m.p || 0) / (m.q || 1);
    S.meals[day] = L.map((x) => (x.id === m.id ? { ...m, bk, bp, q, kcal: Math.round(bk * q), p: Math.round(bp * q), ...(m.bc != null ? { c: Math.round(m.bc * q), f: Math.round((m.bf || 0) * q) } : m.c != null ? { bc: m.c / (m.q || 1), bf: (m.f || 0) / (m.q || 1), c: Math.round((m.c * q) / (m.q || 1)), f: Math.round(((m.f || 0) * q) / (m.q || 1)) } : {}) } : x));
    save(); render(); redo(() => openSlot(slot, day)); srSay(`${mealQty({ ...m, q }) || 1} · ${Math.round(bk * q)} kcal`);
  },
};
