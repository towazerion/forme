import { hereK, mealName, pieceOf, shortName, sizesOf } from './compose.ts';
import { $, S, UI, esc, fday, mealsOf, num, round1, save, smooth } from './core.ts';
import { dishOf, newDish, trayDraw } from './foodlog.ts';
import { openSlot, slotSums } from './foodday.ts';
import { SLOTS, mealListHTML } from './home.ts';
import { nf, tr } from './i18n.ts';
import { fmtQ, mealQty, openMealSheet } from './nutrition.ts';
import { foodPic, picOf } from './plate.ts';
import { render } from './render.ts';
import { buzz, closeSheet, ic, srSay, toast } from './ui.ts';
/* Stedy · qty.ts (v0.10.352) : régler, retirer, déplacer, sans changer d'écran.
   La même boîte (− quantité +, trois tailles, retirer) sert dans le composeur, sous le doigt dès qu'un aliment est ajouté, et dans la feuille d'un repas.
   Chaque geste est écrit tout de suite ; tout retrait s'annule. Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/** Le jour de la feuille ouverte : celui de l'assiette, sinon celui du moment ouvert (même après minuit). */
const onDay = () => UI.tray?.day || UI.slotDay || fday();
const slotOf = (m: any) => (SLOTS.includes(m.slot) ? m.slot : '');
/** Un cran de quantité : une demi-portion, ou 10 grammes (5 sous 50 g) pour un aliment pesé. Rend la nouvelle quantité en portions, 0 : à retirer. */
export function stepQty(m: any, d: number) {
  const q = m.q || 1; if (!(m.m === 'g' && m.g > 0)) return Math.max(0, Math.min(10, Math.round((q + d * 0.5) * 2) / 2));
  const g = Math.round(q * m.g), s = g < 50 || (g === 50 && d < 0) ? 5 : 10; return Math.max(0, Math.min(3000, d > 0 ? Math.floor(g / s) * s + s : Math.ceil(g / s) * s - s)) / m.g;
}
/** Le même aliment avec q portions : calories et macros repartent des valeurs d'une portion. */
export function scaled(m: any, q: number) {
  const q0 = m.q || 1, bk = m.bk ?? m.kcal / q0, bp = m.bp ?? (m.p || 0) / q0, R = Math.round, c = m.bc != null ? [m.bc, m.bf || 0] : m.c != null ? [m.c / q0, (m.f || 0) / q0] : null;
  return { ...m, bk, bp, q, kcal: R(bk * q), p: R(bp * q), ...(c ? { bc: c[0], bf: c[1], c: R(c[0]! * q), f: R(c[1]! * q) } : {}) };
}
export function setQty(day: string, id: string, q: number, byG = false) {
  const L = mealsOf(day), m = L.find((x) => x.id === id); if (!m || !(q > 0) || !Number.isFinite(q)) return null;
  const n: any = scaled(m, q); if (byG && m.g > 0) n.m = 'g'; S.meals[day] = L.map((x) => (x.id === id ? n : x)); save(); render(); return n;
}
/** Retire des aliments, avec « Annuler » : chacun revient à sa place. again : ce qui est ouvert se redessine. */
export function dropMeals(day: string, ids: string[], msg: string, again: () => void) {
  const was = mealsOf(day), gone = was.filter((m) => ids.includes(m.id)); if (!gone.length) return;
  S.meals[day] = was.filter((m) => !ids.includes(m.id)); save(); render(); buzz(8); again();
  const T = UI.tray, same = T ? gone.filter((m) => m.slot === UI.mealSlot && dishOf(m) === T.pl).map((m) => m.id) : [];
  toast(msg, () => {
    // l'assiette a pu changer de jour (« Pour hier soir ») ou de moment entre-temps : l'aliment revient avec elle
    const back = T && T.day !== day && same.length ? T.day : day, slot = UI.tray === T ? UI.mealSlot : T?.pl ? mealsOf(back).find((x) => dishOf(x) === T.pl)?.slot : null;
    const now = [...mealsOf(back)]; for (const m0 of gone) { const m = T && same.includes(m0.id) ? { ...m0, slot: slot || m0.slot, ...(T.pl ? { pl: T.pl } : {}) } : m0; if (now.some((x) => x.id === m.id)) continue; const after = was.slice(was.indexOf(m0) + 1).map((x) => x.id), i = now.findIndex((x) => after.includes(x.id)); now.splice(i < 0 ? now.length : i, 0, m); }
    S.meals[back] = now; save(); render(); again();
  });
}
/** Déplace tout un repas vers un autre moment, sans qu'il se mélange à un autre. Rend son repère. */
export function moveDish(day: string, from: string, pl: string, to: string): string {
  const mv = mealsOf(day).filter((m) => slotOf(m) === from && dishOf(m) === pl), k = pl && !mealsOf(day).some((m) => slotOf(m) === to && dishOf(m) === pl) ? pl : newDish(); if (!mv.length) return k;
  S.meals[day] = mealsOf(day).map((m) => (mv.includes(m) ? { ...m, slot: to, pl: k } : m)); save(); render(); return k;
}

/* ---------- La boîte ---------- */
/** Trois tailles, en portions : t le mot, s la précision. */
function sizes(m: any): { t: string; s: string; q: number }[] {
  if (!(m.g > 0)) return [.5, 1, 2].map((q) => ({ t: `×\u00a0${fmtQ(q)}`, s: `${Math.round((m.bk ?? m.kcal / (m.q || 1)) * q)}\u00a0kcal`, q }));
  const Z = sizesOf(m.name, m.g, m.u), known = !/\D{3}/.test(Z[1]!.t) || Z[1]!.t === tr('Normale');
  return Z.map((z) => ({ t: known ? z.t : `×\u00a0${fmtQ(round1(z.g / m.g))}`, s: `${Math.round(z.g)}\u00a0${m.u || 'g'}`, q: z.g / m.g }));
}
export const stepBtn = (m: any, d: number) => `<button data-action="nu-q" data-id="${m.id}" data-d="${d}" aria-label="${esc(tr(d > 0 ? '{x} : plus' : '{x} : moins', { x: tr(m.name) }))}">${ic(d > 0 ? 'plus' : 'minus')}</button>`;
const qtyTxt = (m: any) => mealQty(m).replace('× ', '') || '1';
/** − quantité + ; tape : la quantité pesée s'écrit au clavier. */
export const stepper = (m: any, tape = false) => `<span class="nu-step">${stepBtn(m, -1)}${tape && m.m === 'g' && m.g > 0 ? `<label><input id="q-in" data-id="${m.id}" type="text" inputmode="numeric" maxlength="4" autocomplete="off" enterkeyhint="done" value="${Math.round((m.q || 1) * m.g)}" aria-label="${esc(tr('Quantité en {u}', { u: m.u || 'g' }))}"><small>${m.u || 'g'}</small></label>` : `<i>${qtyTxt(m)}</i>`}${stepBtn(m, 1)}</span>`;
/** Trois tailles, plus de réglages (pesé cru, valeurs, moment), retirer. */
export const sizeRow = (m: any) => `<div class="q-z" role="group" aria-label="${esc(tr('Portion'))}">${sizes(m).map((z) => { const on = Math.abs((m.q || 1) - z.q) * (m.g || 10) < 1; return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-action="q-size" data-id="${m.id}" data-q="${z.q}"><b>${z.t}</b><small>${z.s}</small></button>`; }).join('')}<button class="ico" data-action="meal-edit" data-id="${m.id}" aria-label="${esc(tr('Plus de réglages : {x}', { x: tr(m.name) }))}">${ic('sliders')}</button><button class="ico del" data-action="q-del" data-id="${m.id}" aria-label="${esc(tr('Retirer {x}', { x: tr(m.name) }))}">${ic('trash')}</button></div>`;
/** Dans le composeur, au-dessus de « C'est bon » : l'aliment qu'on vient de toucher. */
export function dockHTML() {
  const m = UI.tray?.sel ? mealsOf(UI.tray.day).find((x) => x.id === UI.tray.sel) : null; if (!m) return '';
  return `<div class="q-dock" id="q-dock"><div class="q-top">${foodPic(picOf(m.name), 'class="cp-ri"')}<span class="grow"><b>${esc(shortName(m.name))}</b><small id="q-k">${nf(m.kcal)} kcal</small></span>${stepper(m, true)}</div>${sizeRow(m)}</div>`;
}
/** Choisir un aliment déjà dans l'assiette ; le même : la boîte se ferme. */
export function pickFood(id = '') { const T = UI.tray; if (!T) return; T.sel = T.sel === id ? '' : id; focusBack(trayDraw); fitDock(); }
/** La boîte s'ouvre en bas : la feuille glisse juste assez pour qu'on la voie en entier, avec l'image touchée au-dessus. */
export function fitDock(tile?: any) {
  const b = $('#sheet-body'), d = $('#meal-tray'), at = (e: any) => e?.getBoundingClientRect?.(); if (!b || !$('#q-dock') || !(at(b)?.height > 0) || !(at(d)?.height > 0)) return;
  const y = b.scrollTop, low = at(d).bottom - (at(b).bottom - 8); if (low > 0) b.scrollTop = y + low;
  const t = at(tile?.closest?.('.food-split')), over = t ? t.bottom + 8 - at(d).top : 0; if (over > 0) b.scrollTop += over;
  const to = b.scrollTop; if (Math.abs(to - y) < 2) return; b.scrollTop = y; b.scrollTo?.({ top: to, behavior: smooth() });
}

/* ---------- Gestes ---------- */
const focusBack = (fn: () => void) => {
  const y = $('#sheet-body')?.scrollTop, f = document.activeElement?.closest?.('#sheet-body [data-action]') as HTMLElement | null, sig = f?.dataset?.id ? ['action', 'id', 'd', 'q'].filter((k) => f.dataset[k] != null).map((k) => `[data-${k}="${f.dataset[k]}"]`).join('') : '';
  fn(); if (y) $('#sheet-body').scrollTop = y; if (f) ($('#sheet-body')?.querySelector?.(sig || '.cp-i') || $('#sheet-body')?.querySelector?.('.cp-i, .nu-lt, .primary'))?.focus?.({ preventScroll: true });   // l'élément touché, sinon un voisin : jamais hors de la feuille
};
/** La feuille de ce moment est-elle à l'écran ? Une autre a pu s'ouvrir pendant qu'« Annuler » attendait. */
const slotShown = (slot: string) => $('#sheet')?.hidden === false && UI.slotOn === slot && !!($('#slot-top') || $('#slot-dishes'));
/** Redessine ce qui est ouvert : le composeur, ou la feuille du moment (fermée s'il n'y reste rien). */
const again = (slot: string) => () => { if (UI.tray) { focusBack(trayDraw); const l = $('#meal-list'); if (l && UI.mt?.done) l.innerHTML = mealListHTML(UI.mt.q); return; } if (!slotShown(slot)) return; if (mealsOf(onDay()).some((x) => slotOf(x) === slot)) focusBack(() => openSlot(slot, onDay())); else closeSheet(); };
const changed = (n: any) => { again(slotOf(n))(); srSay(`${qtyTxt(n)} · ${n.kcal} kcal`); };
const drop = (m: any) => { const day = onDay(); if (UI.tray?.sel === m.id) UI.tray.sel = ''; if (UI.qOpen === m.id) UI.qOpen = ''; if (!UI.tray && !mealsOf(day).some((x) => x.id !== m.id && slotOf(x) === slotOf(m) && dishOf(x) === dishOf(m))) UI.slotPl = null; dropMeals(day, [m.id], tr('{x} : retiré', { x: tr(m.name) }), again(slotOf(m))); };
const find = (el: any) => mealsOf(onDay()).find((x) => x.id === el.dataset.id);
/** La quantité tapée : les chiffres suivent, le clavier reste ouvert. */
export function typeQty(i: HTMLInputElement) {
  // champ vidé chiffre par chiffre : la quantité d'avant la frappe revient, jamais les 2 g du dernier chiffre
  const m = mealsOf(onDay()).find((x) => x.id === i.dataset.id); if (!(m?.g > 0)) return; i.dataset.was ??= String(Math.round((m.q || 1) * m.g)); const g = Math.min(3000, num(i.value) || 0) || +i.dataset.was; if (!(g > 0)) return;
  const n = setQty(onDay(), m.id, g / m.g, true); if (!n) return; const k = $('#q-k'); if (k) k.textContent = `${nf(n.kcal)} kcal`; const t = $('#q-tot'); if (t) t.textContent = `${nf(hereK())} kcal`;
  const z = i.closest('#sheet-body')?.querySelector('.q-z'); if (z) z.outerHTML = sizeRow(n); if (UI.tray) trayDraw(true); else slotSums();
}
const dish = (el: any) => mealsOf(onDay()).filter((m) => slotOf(m) === (el.dataset.s || '') && dishOf(m) === (el.dataset.pl || ''));

export const ACTIONS_QTY: Record<string, (el: any) => any> = {
  'nu-q': (el) => { const m = find(el); if (!m) return; const q = stepQty(m, +el.dataset.d); if (!(q > 0)) return drop(m); buzz(8); changed(setQty(onDay(), m.id, q)); },
  'q-size': (el) => { const m = find(el), q = +el.dataset.q; if (!m || !(q > 0)) return; buzz(10); changed(setQty(onDay(), m.id, q, pieceOf(m.name) !== m.g && m.g > 0)); },
  'q-del': (el) => { const m = find(el); if (m) drop(m); },
  /** L'aliment est réglé : la boîte se ferme, on choisit le suivant. Un deuxième appui trop rapide ne tombe pas sur « Terminer », apparu au même endroit. */
  'q-ok': () => { const T = UI.tray; if (!T?.sel) return; buzz(10); pickFood(T.sel); const s = $('#sheet'); if (s?.dataset) s.dataset.swap = String(Date.now()); },
  'q-pick': (el) => { buzz(6); pickFood(el.dataset.id); },
  /** Dans la feuille d'un repas : la ligne touchée s'ouvre sur place. */
  'q-line': (el) => { const m = find(el); if (!m) return; buzz(6); UI.qOpen = UI.qOpen === m.id ? '' : m.id; focusBack(() => openSlot(slotOf(m), onDay())); },
  'dish-when': (el) => { const r = $('#dish-slots'); if (!r) return; r.hidden = !r.hidden; el.setAttribute?.('aria-expanded', String(!r.hidden)); buzz(6); if (!r.hidden) r.scrollIntoView?.({ block: 'nearest' }); },
  'dish-move': (el) => {
    const day = onDay(), { s = '', pl = '', to } = el.dataset, ids = dish(el).map((m) => m.id), was = mealsOf(day); if (!ids.length || !SLOTS.includes(to) || to === s) return;
    const k = UI.slotPl = moveDish(day, s, pl, to); buzz(10); openSlot(to, day);
    toast(tr('Repas déplacé : {x}', { x: tr(to).toLowerCase() }), () => {
      // ce qu'on y a ajouté depuis revient avec lui
      S.meals[day] = mealsOf(day).map((m) => { const m0 = ids.includes(m.id) ? was.find((x) => x.id === m.id) : null; return m0 ? { ...m, slot: m0.slot, pl: m0.pl } : slotOf(m) === to && dishOf(m) === k ? { ...m, slot: s, pl: pl || undefined } : m; }); save(); render();
      const T = UI.tray; if (T) { if (T.day === day && T.pl === k && UI.mealSlot === to) { UI.mealSlot = s; T.pl = pl; if ($('#meal-list')) openMealSheet(); } } else if (slotShown(to)) { UI.slotPl = pl; openSlot(s, day); }
    });
  },
  'dish-del': (el) => { const L = dish(el), day = onDay(), s = el.dataset.s || ''; if (!L.length) return; UI.slotPl = null; UI.qOpen = ''; dropMeals(day, L.map((m) => m.id), tr('Supprimé : {x}', { x: mealName(L.map((m) => m.name)) }), again(s)); },
};
