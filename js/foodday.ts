import { kcalP } from './foodobj.ts';
import { foodRow, plusLine, plusTag } from './plusui.ts';
import { bite, macroRow, mealName, mealSum } from './compose.ts';
import { emptyHTML, foodPic, isDrink, picOf, plateHTML } from './plate.ts';
import { dishOf, dishesOf, setKeepBtn, weekAvgHTML } from './foodlog.ts';
import { sizeRow, stepper } from './qty.ts';
import { waterRow } from './water.ts';
import { nf, pl, tr } from './i18n.ts';
import { VIEWS } from './consts.ts';
import { $, S, UI, actKcalOf, actsOf, addDays, carbOf, distT, dk, esc, fatOf, fday, fmtDate, foodOver, foodStatus, foodWeek, INTENSITY, kcalGoalOf, kcalOf, mealsOf, nutritionAdvice, protOf, weekStart } from './core.ts';
import { cycleFoodCard } from './cycle.ts';
import { SLOTS, eats, slotNow } from './home.ts';
import { mamaKcal } from './mama.ts';
import { dayCopyBtn, fmtActMin, goalCardHTML } from './nutrition.ts';
import { GOALS } from './plan.ts';
import { recPlate, shopList } from './recipes.ts';
import { buyPic, byAisle } from './aisle.ts';
import { contentOk, loadContent } from './content.ts';
import { wmAt, wmLive, wmNext, wmToBuy } from './menu.ts';
import { render } from './render.ts';
import { obj3 } from './objets.ts';
import { buzz, closeSheet, ic, showSheet } from './ui.ts';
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
const GO: Record<string, string> = { 'Petit-déj': 'Ajouter mon petit-déj', 'Déjeuner': 'Ajouter mon déjeuner', 'Collation': 'Ajouter ma collation', 'Dîner': 'Ajouter mon dîner' };

/* ---------- La carte du haut ---------- */
/** v0.10.359 · Le plat montré en haut : le dernier repas noté ce jour-là. Rien de noté : rien, la vaisselle vide du moment (emptyHTML ; 0.10.360 : ni habitude ni exemple, on croirait l'avoir mangé). */
export function momentDish(day = fday()): any[] {
  const ms = mealsOf(day), D = [...SLOTS, ''].flatMap((s) => dishesOf(ms.filter((m) => slotOf(m) === s))).map((d) => d.ms.map(bite)).reverse();
  return D.find((B) => B.some((b) => !isDrink(b.n))) || D[0] || [];   // un café après le repas ne prend pas sa place
}


function topCard(day: string) {
  const F = foodState(day), { kc, pr, goal } = F, today = dk(), next = nextSlot(day), prot = S.settings.protein, done = F.full || F.over || F.rated;
  // les chiffres glissent de l'ancienne valeur à la nouvelle
  const was = UI.prevFood?.day === day ? UI.prevFood.kc : 0; UI.prevFood = { day, kc };
  const n = (x: number, from: number) => `<span ${was !== kc ? `data-from="${from}"` : ''}>${x}</span><small>kcal</small>`;
  const [num, met] = F.rated ? [tr(RATE[F.v as string] || 'Atteint'), tr(F.meals.length ? 'Objectif du jour' : 'Journée notée sans les repas')] : F.over ? [`+${kc - goal}<small>kcal</small>`, tr('au-dessus de l\'objectif')] : F.full ? [tr('Atteint'), tr(F.past ? 'Objectif du jour' : 'Ta journée est complète')]
    : F.past && !F.meals.length ? [tr('Rien de noté'), tr('Tu complètes un jour passé.')] : [n(goal - kc, Math.max(0, goal - was)), tr(F.fine ? 'encore possibles, objectif tenu' : F.past ? 'de moins que prévu' : 'à manger')];
  const bar = (cls: string, x: string, of: string, pct: number, color: string) => `<span class="${cls}"><span><b>${x}</b> <small>${of}</small></span><span class="bar${cls === 'k' ? '' : ' thin'}"><i style="width:${Math.min(100, Math.round(pct * 100))}%;background:${color}"></i></span></span>`;
  const dish = momentDish(day);
  return `<div class="card hero cp-top">
    <div class="nu-head"><div><span class="nu-day">${dayName(day)}</span><span class="nu-num${/\d/.test(num) ? '' : ' word'}${F.over ? ' over' : ''}">${num}</span><span class="nu-met">${met}</span></div>
      <div class="nu-nav"><button class="icon" data-action="food-day" data-d="${addDays(day, -1)}" aria-label="${tr('Jour précédent')}">${ic('chevL')}</button><button class="icon" data-action="food-day" data-d="${addDays(day, 1)}" ${day >= today ? 'disabled' : ''} aria-label="${tr('Jour suivant')}">${ic('chevR')}</button></div></div>
    ${dish.length ? plateHTML(dish, 'vif', true) : emptyHTML(next, 'vif')}
    <button class="nu-bars" data-action="nu-detail" aria-label="${tr('{a} kcal sur {b}, {p} g de protéines sur {q}. Voir le détail', { a: kc, b: goal, p: pr, q: prot })}">${bar('k', nf(kc), `/\u00a0${nf(goal)}\u00a0kcal`, kc / goal, F.over ? 'var(--orange-ink)' : 'var(--orange)')}${bar('p', `${pr}${F.pu ? '+' : ''}`, `/\u00a0${prot}\u00a0g ${tr('protéines')}`, pr / prot, 'var(--blue)')}</button>
    <div class="nu-go"><button class="${done ? 'tinted' : 'primary'} big with-ic food-add" data-action="meal-add"${next ? ` data-s="${next}"` : ''}>${ic('plus')}<span>${tr(done || !next ? 'Ajouter un repas' : GO[next])}</span></button><button class="icon scan-btn" data-action="nu-scan"${next ? ` data-s="${next}"` : ''} aria-label="${tr('Scanner un code-barres')}">${ic('barcode')}</button></div>
    ${(F.full || F.over) && !F.v ? '' : `<div class="cp-day"><small>${tr('Ou ma journée')}${tr(' :')}</small>${rateTiles(day)}</div>`}</div>`;   // les repas notés disent déjà « atteint » : rien à demander
}

/* ---------- Les quatre moments ---------- */
function mealsCard(day: string) {
  const { meals, rated } = foodState(day), next = nextSlot(day), free = meals.filter((m) => !slotOf(m));
  const row = (slot: string) => {
    const ms = meals.filter((m) => slotOf(m) === slot), name = tr(slot || 'Autre'), plan = ms.length || !slot ? null : wmAt(day, slot); if (!ms.length) return `<button class="nu-meal off ${slot === next && !rated ? 'next' : ''}" data-action="meal-add" data-s="${slot}" aria-label="${esc(tr('Ajouter : {x}', { x: name.toLowerCase() }))}">${emptyHTML(slot)}<span class="grow"><b>${esc(name)}</b>${plan ? `<small>${tr('Au menu')}${tr(' :')} ${esc(plan.name)}</small>` : ''}</span><span class="nu-plus">${ic('plus')}</span></button>`;
    const k = ms.reduce((a, m) => a + m.kcal, 0), D = dishesOf(ms), n = D.length;
    return `<div class="nu-mrow"><button class="nu-meal" data-action="meal-slot-open" data-s="${slot}" aria-label="${esc(name)}, ${k} kcal${tr(' :')} ${tr('voir ou modifier')}">${n > 1 ? `<span class="nu-duo">${D.slice(-2).map((d) => plateHTML(d.ms.map(bite), '', true)).join('')}</span>` : plateHTML(ms.map(bite), '', true)}<span class="grow"><span class="nu-mt"><b>${esc(name)}</b><span class="nu-k">${k}<small>kcal</small></span></span><small>${n > 1 ? tr('{n} repas', { n }) : ms.map((m) => esc(tr(m.name))).join(', ')}</small></span></button>${slot ? `<button class="nu-add" data-action="meal-add" data-s="${slot}" aria-label="${esc(tr('Ajouter un autre repas : {x}', { x: name.toLowerCase() }))}"><span class="nu-plus">${ic('plus')}</span></button>` : ''}</div>`;
  };
  return `<div class="card nu-meals">${SLOTS.map(row).join('')}${free.length ? row('') : ''}${dayCopyBtn(day, dk(), meals)}</div>`;
}

/* ---------- Eau et sport ---------- */
export function extrasCard(day: string) {
  const acts = actsOf(day), k = actKcalOf(day), water = waterRow(day);
  return `<div class="card nu-extras${water ? '' : ' one'}">${water}<button class="nu-cell nu-sport" data-action="act-add" aria-label="${tr('Ajouter une activité sportive en plus du programme')}">${obj3('ballon')}<span class="nu-t"><b>${tr('Sport')}</b>${k ? `<small>+${k}<span class="nu-u"> kcal</span></small>` : ''}</span><span class="nu-plus g">${ic('plus')}</span></button>
    ${acts.length ? `<div class="nu-acts">${acts.map((a) => `<button class="act-row" data-action="act-edit" data-id="${a.id}" aria-label="${esc(tr(a.name))}, ${a.kcal} kcal${tr(' :')} ${tr('modifier ou supprimer')}"><span class="grow"><b>${esc(tr(a.name))}</b><br><span class="small muted">${fmtActMin(a.min)}${a.km > 0 ? ` · ${distT(a.km)}` : ''} · ${a.out ? tr('sortie libre') : a.circ ? tr('circuit guidé') : a.own ? tr('chiffre de la montre') : tr(INTENSITY[a.int]?.name || 'Normal').toLowerCase()}</span></span><span class="act-kcal">+${a.kcal}<small>kcal</small></span></button>`).join('')}</div>` : ''}</div>`;
}

/* ---------- Le menu et les courses ---------- */
/** v0.10.364 · Deux portes en image, sous les repas : le prochain plat prévu, et ce qu'il reste à acheter. */
function doors() {
  const live = wmLive(), n = live ? wmNext() : null, L = shopList().filter((x) => !x.ok), P = [...new Set([...byAisle(L).flatMap(([, l]) => l).map((x) => buyPic(x.n)).filter(Boolean), ...['Brocoli', 'Banane', 'Œufs'].map(buyPic)])].slice(0, 3);
  if (live && !contentOk) loadContent().then(() => { if (UI.tab === 'food') render(); }).catch(() => {});   // le nom des plats est dans les recettes
  const card = (a: string, pic: string, t: string, s: string, x = '') => `<button class="card nu-door" data-action="${a}">${x}${pic}<b>${tr(t)}</b><small>${s}</small></button>`;
  return `<div class="nu-doors">${card('wm-open', n ? recPlate(n.r) : plateHTML(['Saumon cuit', 'Riz blanc cuit', 'Haricots verts'].slice(eats('f') ? 0 : 1).map((x) => ({ n: x })), '', true), 'Mon menu', n ? `${n.day === dk() ? tr(n.slot) : `${tr('Demain')}, ${tr(n.slot).toLowerCase()}`}${tr(' :')} ${esc(n.name)}` : tr(live ? 'Ta semaine de repas' : 'Choisis tes plats'), live ? '' : plusTag())}${card('shop-open', `<span class="nu-pile" aria-hidden="true">${P.join('')}</span>`, 'Courses', L.length ? tr(pl(L.length) ? '{n} articles à acheter' : '{n} article à acheter', { n: L.length }) : tr(wmToBuy() ? 'Prépare celles de ton menu' : 'Ta liste, par rayon'))}</div>`;
}

/* ---------- Les lignes du bas : une porte chacune ---------- */
function links(day: string) {
  const w = foodWeek(), up = (GOALS[S.settings.goal] || GOALS.muscle).dir > 0, line = (a: string, i: string, t: string, v = '') => `<button class="cp-lk" data-action="${a}">${ic(i)}<b>${tr(t)}</b>${v ? `<em>${v}</em>` : ''}${ic('chevR', 'chev')}</button>`;
  return `<nav class="card cp-li" aria-label="${tr('Recettes')}">${foodRow(day)}${line('rc-open', 'food', 'Recettes et favoris')}${up ? line('snacks-open', 'plus', 'Collations') : ''}${line('nu-weeks', 'progress', 'Ta semaine', tr(pl(w.ok) ? '{n} jours sur 7' : '{n} jour sur 7', { n: w.ok }))}</nav>`;
}

VIEWS.food = () => {
  const day = fday(), adv = nutritionAdvice();
  return `${topCard(day)}${mealsCard(day)}${doors()}${extrasCard(day)}${links(day)}
  ${cycleFoodCard(day)}
  ${adv?.goal ? goalCardHTML(adv) : adv ? `<div class="card"><h2 style="margin-bottom:4px">${tr('Conseil')}</h2><div class="note ${adv.tone}">${esc(adv.text)}</div>
    ${adv.action ? `<button class="tinted block" style="margin-top:10px" data-action="${adv.action}"${adv.g ? ` data-g="${adv.g}"` : ''}>${esc(adv.label)}</button>` : ''}${adv.lock ? plusLine('kcal', tr('De combien changer ?')) : ''}</div>` : ''}`;
};

/* ---------- Feuille : un moment de la journée ---------- */
/** Ses aliments, à compter un par un ; toucher un nom ouvre la quantité exacte, le moment, les valeurs. */
/** L'assiette d'un repas, ses calories et ses macros. */
const topHTML = (ms: any[]) => `<div class="cp-s"><div class="cp-p">${plateHTML(ms.map(bite))}</div><div class="cp-h"><span class="k">${nf(mealSum(ms).k)}<small>kcal</small></span>${macroRow(ms)}</div></div>`;
/** Pendant qu'on tape une quantité : seul le haut suit. */
export function slotSums() { const e = $('#slot-top'); if (e) e.innerHTML = topHTML(mealsOf(UI.slotDay || fday()).filter((m) => slotOf(m) === UI.slotOn && (UI.slotPl == null || dishOf(m) === UI.slotPl))); }
export function openSlot(slot, day = fday()) {
  UI.slotDay = day; UI.slotOn = slot;   // v0.10.183 : le jour de la feuille, pour un toucher après minuit
  let ms = mealsOf(UI.slotDay).filter((m) => slotOf(m) === slot);
  if (!ms.length) { closeSheet(); return; }
  // v0.10.351 : plusieurs repas dans ce moment : la liste, puis chacun à part. Un seul : le voilà
  const D = dishesOf(ms), one = D.length === 1 ? D[0]! : D.find((d) => d.pl === UI.slotPl), more = slot ? `<button class="tinted block big with-ic nu-other" data-action="meal-add" data-s="${slot}">${ic('plus')}${tr('Ajouter un autre repas')}</button>` : '';
  if (!one) return slotList(slot, D, more);
  if (!one.ms.some((m) => m.id === UI.qOpen)) UI.qOpen = '';
  ms = one.ms; const pl = `data-s="${slot}" data-pl="${esc(one.pl)}"`, act = (a: string, i: string, t: string, x = '') => `<button data-action="${a}" ${pl}${x}>${ic(i)}<span>${tr(t)}</span></button>`;
  $('#sheet-title').textContent = tr(slot || 'Autre');
  // v0.10.352 : la même disposition que le composeur ; toucher un aliment ouvre ses tailles sur place ; tout le repas se complète, se garde, se déplace ou se supprime d'ici
  $('#sheet-body').innerHTML = `<div id="slot-top">${topHTML(ms)}</div>
    <div class="slot-list">${ms.map((m) => { const on = UI.qOpen === m.id; return `<div class="nu-item${on ? ' on' : ''}"><div class="nu-line"><button class="nu-lt" data-action="q-line" data-id="${m.id}" aria-expanded="${on}" aria-label="${esc(tr(m.name))}, ${m.kcal} kcal${tr(' :')} ${tr('modifier ou supprimer')}">${foodPic(picOf(m.name), 'class="cp-ri"')}<span class="grow"><b>${esc(tr(m.name))}</b><small${on ? ' id="q-k"' : ''}>${m.kcal} kcal</small></span></button>${stepper(m, on)}</div>${on ? sizeRow(m) : ''}</div>`; }).join('')}</div>
    <div class="dish-act">${slot ? act('meal-add', 'plus', 'Compléter') : ''}${setKeepBtn(slot, ms)}${act('dish-when', 'swap', 'Déplacer', ' aria-expanded="false"')}${act('dish-del', 'trash', 'Supprimer', ' class="del"')}</div>
    <div class="cp-seg" id="dish-slots" role="group" aria-label="${tr('Moment')}" hidden>${SLOTS.filter((s) => s !== slot).map((s) => `<button data-action="dish-move" ${pl} data-to="${s}">${tr(s)}</button>`).join('')}</div>
    ${D.length > 1 ? `<button class="plain block" data-action="meal-slot-open" data-s="${slot}">${tr('Voir les {n} repas', { n: D.length })}</button>` : more}`;
  showSheet();
}
/** Les repas d'un moment, l'un sous l'autre : son assiette, son nom, ses calories. */
function slotList(slot: string, D: { pl: string; ms: any[] }[], more: string) {
  const all = D.flatMap((d) => d.ms);
  $('#sheet-title').textContent = tr(slot || 'Autre');
  $('#sheet-body').innerHTML = `<div class="nu-total"><b>${all.reduce((a, m) => a + m.kcal, 0)}</b><small>kcal</small></div>${macroRow(all)}
    <div class="nu-dishes" id="slot-dishes">${D.map(({ pl, ms }) => { const T = mealSum(ms), n = mealName(ms.map((m) => m.name)); return `<div class="nu-dr"><button class="nu-dish" data-action="meal-slot-open" data-s="${slot}" data-pl="${esc(pl)}" aria-label="${esc(n)}, ${T.k} kcal${tr(' :')} ${tr('voir ou modifier')}">${plateHTML(ms.map(bite), '', true)}<span class="grow"><b>${esc(n)}</b><small>${kcalP(T.k, `${Math.round(T.p)}${T.pu ? '+' : ''}`)}</small></span></button><button class="icon del" data-action="dish-del" data-s="${slot}" data-pl="${esc(pl)}" aria-label="${esc(tr('Supprimer {x}', { x: n }))}">${ic('trash')}</button></div>`; }).join('')}</div>${more}`;
  showSheet();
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
};
