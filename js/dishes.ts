import { $, S, UI, addDays, dk, esc, fmtDate, fold, mealsOf, save, uid } from './core.ts';
import { againList, mealName, readyDishes, type Again } from './compose.ts';
import { RECIPES, withContent } from './content.ts';
import { dishOf, dishesOf, mealSets, type MealSet } from './foodlog.ts';
import { BASE } from './foods.ts';
import { kcalP } from './foodobj.ts';
import { candOf, openMenu, wmBuild, wmEasy, wmFits, wmLand, wmLive, wmPlace, wmShown, wmWindow, type Code } from './menu.ts';
import { pl, tr } from './i18n.ts';
import { placeObjets } from './objets.ts';
import { plusAsk } from './plus.ts';
import { forme, mineRecs, perPortion, recOf, recPlate, type Rec } from './recipes.ts';
import { buzz, ic, showSheet, srSay, toast } from './ui.ts';
/* Stedy · dishes.ts (v0.10.363) : ses plats, et l'écran où on les choisit pour la semaine.
   Un plat du menu est une recette, un repas gardé (« set: » + son identifiant, S.mealSets) ou un plat tout prêt (« f: » + son nom) : dishRec leur donne à tous la forme d'une recette.
   S.favs = { recette : date } : les recettes au cœur. Un repas gardé est déjà un favori.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

const ROW = new Map<string, any[]>(BASE.map((b) => [b[0], b]));
const setRec = (s: MealSet): Rec => ({ id: `set:${s.id}`, name: s.name, n: 1, mine: true, kind: 's', slots: s.slot === 'Petit-déj' ? 'P' : s.slot === 'Collation' ? 'C' : 'DS', steps: [],
  ing: s.items.map((x) => { const q = x.q || 1, g = (x.g || 0) * q, r = g ? 100 / g : 1; return [x.n, g || 100, x.k * q * r, (x.p || 0) * q * r, (x.c || 0) * q * r, (x.f || 0) * q * r, g ? 0 : 1]; }) });   // 7e valeur : sans poids connu, on n'écrit pas « 100 g »
/** Un repas gardé ou un plat tout prêt, sous la forme d'une recette. */
export function dishRec(id: string): Rec | null {
  if (id.startsWith('set:')) { const s = mealSets().find((x) => x.id === id.slice(4)); return s && s.items.length ? setRec(s) : null; }
  if (id.startsWith('f:')) { const b = ROW.get(id.slice(2)); return b ? { id, name: b[0], n: 1, kind: 'f', slots: 'DS', tags: '', steps: [], ing: [[b[0], b[5], b[1], b[2], b[3], b[4]]] } : null; }
  return null;
}
/** Ce qui s'écrit dans la journée : les aliments d'un repas gardé, sinon le plat. */
export function dishItems(r: Rec, q = 1): any[] {
  const s = r.kind === 's' ? mealSets().find((x) => `set:${x.id}` === r.id) : null, v = perPortion(r);
  if (s) return s.items.map((x) => ({ name: x.n, kcal: x.k, p: x.p, c: x.c, f: x.f, q: (x.q || 1) * q, g: x.g, u: x.u, m: x.m, pu: x.pu }));
  return [{ name: r.mine ? r.name : r.kind === 'f' ? r.name : tr(r.name), kcal: v.k, p: v.p, c: v.c, f: v.f, q, ...(r.kind === 'f' ? { g: r.ing[0]![1], u: 'g', m: 'g' } : {}) }];
}
const sig = (L: string[]) => [...L].sort().join('|');
/** Un repas gardé déjà dans la journée : ses calories notées, 0 sinon. */
export const setEaten = (r: Rec, day = dk()) => { const k = sig(r.ing.map((x) => x[0])); return dishesOf(mealsOf(day)).filter((d) => sig(d.ms.map((m) => m.name)) === k).flatMap((d) => d.ms).reduce((n, m) => n + (+m.kcal || 0), 0); };

/* ---------- Le cœur ---------- */
export const favOn = (id: string) => !!S.favs && Object.hasOwn(S.favs, id);
export const favBtn = (r: Rec, cls = '') => (r.kind ? '' : `<button class="icon pk-fav ${cls}${favOn(r.id) ? ' on' : ''}" data-action="rc-fav" data-id="${esc(r.id)}" aria-pressed="${favOn(r.id)}" aria-label="${esc(tr('Favori : {x}', { x: nm(r) }))}">${ic('heart')}</button>`);
const nm = (r: Rec) => (r.mine ? r.name : tr(r.name));
/** Ses plats : les recettes au cœur, les plus récentes d'abord, puis les repas gardés. */
export const favRecs = (): Rec[] => [...Object.entries(S.favs || {}).sort((a, b) => +b[1] - +a[1]).map(([id]) => recOf(id)).filter((r): r is Rec => !!r), ...mealSets().map(setRec).reverse()];

/* ---------- Choisir : un repas, ou les plats de la semaine ---------- */
type Tab = 'fav' | 'rec' | 'plat';
interface Pick { d: string; s: Code | ''; tab: Tab; q: string; on: string[] }
const PK = (): Pick => UI.wmPk;
/** Les moments où un plat a sa place. Sa propre recette va partout. */
export const goesAt = (r: Rec, c: Code) => (r.slots ? r.slots.includes(c) || (r.kind === 's' && (c === 'D' || c === 'S') && /[DS]/.test(r.slots)) : true);
const main = (r: Rec) => goesAt(r, 'D') || goesAt(r, 'S');
const groupOf = (r: Rec): 'D' | 'P' | 'C' => (main(r) ? 'D' : goesAt(r, 'P') ? 'P' : 'C');
const again = (c: Code): Again[] => (c === 'D' || c === 'S' ? ['Dîner', 'Déjeuner'] : [c === 'P' ? 'Petit-déj' : 'Collation']).flatMap((s) => againList(s, dk(), 40).filter((x) => !x.id)).filter((x, i, a) => a.findIndex((y) => sig(y.items.map((m) => m.name)) === sig(x.items.map((m) => m.name))) === i).slice(0, 9);
const tile = (id: string, name: string, k: number, pic: string, on: boolean, fav = '', x = '') => `<div class="food-split nu-tile pk${on ? ' on' : ''}"><button class="nu-tap" data-action="pk-tap" data-id="${esc(id)}" ${PK().s ? '' : `aria-pressed="${on}"`}${x}>${pic}<b>${esc(name)}</b><small>${kcalP(k)}</small></button>${fav}${on ? `<span class="pk-ok" aria-hidden="true">${ic('check')}</span>` : ''}</div>`;
const recTile = (r: Rec) => tile(r.id, nm(r), perPortion(r).k, recPlate(r), PK().on.includes(r.id), favBtn(r, 'nu-edit'));
const oldTile = (x: Again) => tile(`old:${x.d}|${x.s}|${x.pl || ''}`, x.name, x.k, recPlate({ id: '', name: '', n: 1, steps: [], ing: x.items.map((m: any) => [m.name, (m.g || 0) * (m.q || 1), 0, 0, 0, 0, m.g ? 0 : 1]) }), false);
const box = (t: string, L: string[]) => (L.length ? `${t ? `<div class="section-label pk-lbl">${tr(t)}</div>` : ''}<div class="tiles nu-tiles">${L.join('')}</div>` : '');
/** Tout ce qui se choisit, une fois le régime, les allergies et la grossesse passés. */
function pool(tab: Tab | '') {
  const L = [...(tab === 'fav' || !tab ? favRecs() : []), ...(tab === 'rec' || !tab ? [...mineRecs(), ...RECIPES.map(forme), ...wmEasy()] : []), ...(tab === 'plat' || !tab ? readyDishes().map((n) => dishRec(`f:${n}`)!) : [])];
  return L.filter((r, i, a) => r && a.findIndex((y) => y.id === r.id) === i && wmFits(r) && perPortion(r).k > 0);
}
export function pkListHTML() {
  const P = PK(), f = fold(P.q).trim(), L = pool(f ? '' : P.tab).filter((r) => (!P.s || goesAt(r, P.s)) && (!f || fold(nm(r)).includes(f) || r.ing.some((x) => fold(tr(x[0])).includes(f))));
  const old = f || P.tab !== 'fav' ? [] : P.s ? again(P.s) : again('D'), oldH = box('Déjà mangés', old.map(oldTile));
  if (!L.length) return `<p class="empty">${tr(f ? 'Aucun plat trouvé.' : P.tab === 'fav' ? 'Touche le cœur d\'une recette, ou « Garder » sur un repas : tes plats seront ici.' : 'Rien pour ce moment.')}</p>${oldH}`;
  if (P.s) return box('', L.map(recTile)) + oldH;
  const G = (k: string) => L.filter((r) => groupOf(r) === k).map(recTile); return `${box('Déjeuner et dîner', G('D'))}${oldH}${box('Petit-déj', G('P'))}${box('Collation', G('C'))}`;
}
const goTxt = (n: number) => (n ? tr(pl(n) ? 'Faire mon menu · {n} plats' : 'Faire mon menu · {n} plat', { n }) : tr('Choisis au moins un plat'));
const SLOT: Record<Code, string> = { P: 'Petit-déj', D: 'Déjeuner', C: 'Collation', S: 'Dîner' };
function openPick() {
  const P = PK(), M = wmLive(), cur = P.s && M?.d[P.d]?.[P.s];
  $('#sheet-title').textContent = P.s ? `${tr(SLOT[P.s])} · ${P.d === dk() ? tr('Aujourd\'hui').toLowerCase() : P.d === addDays(dk(), 1) ? tr('Demain').toLowerCase() : fmtDate(P.d, { weekday: 'long' })}` : tr('Mes plats de la semaine');
  $('#sheet-body').innerHTML = `${P.s ? `<div class="grid2 pk-top"><button class="tinted" data-action="wm-swap" data-d="${P.d}" data-s="${P.s}">${tr('Choisis pour moi')}</button><button class="tinted" data-action="wm-none" data-d="${P.d}" data-s="${P.s}" ${cur ? '' : 'disabled'}>${tr('Pas de repas')}</button></div>` : `<p class="small muted pk-say">${tr('Coche ce qui te fait envie. Stedy place tes plats et complète le reste.')}</p>`}
    <input id="pk-q" type="search" enterkeyhint="search" autocomplete="off" aria-label="${tr('Chercher un plat')}" placeholder="${tr('Plat ou ingrédient')}" value="${esc(P.q)}">
    <div class="cp-seg pk-tabs" role="group" aria-label="${tr('Choisir dans')}">${([['fav', 'Mes plats'], ['rec', 'Recettes'], ...(P.s === 'P' || P.s === 'C' ? [] : [['plat', 'Tout prêts']])] as [Tab, string][]).map(([k, t]) => `<button class="${P.tab === k ? 'on' : ''}" aria-pressed="${P.tab === k}" data-action="pk-tab" data-v="${k}">${tr(t)}</button>`).join('')}</div>
    <div id="pk-list">${pkListHTML()}</div>
    ${P.s ? '' : `<div class="go-stick"><button class="primary block big" id="pk-go" data-action="pk-go" ${P.on.length ? '' : 'disabled'}>${goTxt(P.on.length)}</button></div>`}`;
  showSheet(); placeObjets();
}
const drawList = () => { const l = $('#pk-list'); if (l) { l.innerHTML = pkListHTML(); placeObjets(); } };
export const pkInput = (el: HTMLInputElement) => { if (!PK()) return; PK().q = el.value; drawList(); };
/** Garde un repas déjà mangé, pour pouvoir le remettre au menu. Rend son identifiant de plat. */
function keepOld(key: string): string {
  const [d = '', slot = '', p = ''] = key.slice(4).split('|'), ms = mealsOf(d).filter((m) => m.slot === slot && dishOf(m) === p); if (!ms.length) return '';
  if (mealSets().length >= 30) { toast(tr('30 repas types au plus : supprimes-en un')); return ''; }
  const id = uid(); S.mealSets = [...mealSets(), { id, name: mealName(ms.map((m) => m.name)) || tr(slot), slot, items: ms.map((m) => ({ n: m.name, k: m.bk ?? m.kcal, p: m.bp ?? m.p ?? 0, ...(m.bc != null ? { c: m.bc, f: m.bf || 0 } : {}), ...(m.g ? { g: m.g, u: m.u || 'g' } : {}), q: m.q || 1, ...(m.m ? { m: m.m } : {}), ...(m.pu ? { pu: 1 } : {}) })) }];
  save(); return `set:${id}`;
}
const MAX = { D: 12, P: 7, C: 7 };

export const ACTIONS_DISHES: Record<string, (el: any) => any> = {
  'rc-fav': (el) => {
    const id = el.dataset.id, r = recOf(id); if (!r || r.kind) return; const on = !favOn(id), F: Record<string, number> = { ...(S.favs || {}) }; if (on) F[id] = Date.now(); else delete F[id]; S.favs = F; save(); buzz(on ? 12 : 6);
    document.querySelectorAll?.<HTMLElement>('[data-action="rc-fav"]')?.forEach?.((b) => { if (b.dataset.id !== id) return; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); srSay(tr(on ? 'Ajouté à tes plats' : 'Retiré de tes plats'));
  },
  /** Sans jour : les plats de la semaine. Avec un jour et un moment : ce repas-là. */
  'wm-pick': (el) => {
    const { d = '', s = '' } = el?.dataset || {}; buzz(6);
    const go = () => withContent(() => {
      const M = wmLive(), on = s || !M ? [] : [...new Set(wmWindow(M).flatMap((x) => Object.values(M.d[x] || {})).filter((e: any) => e?.[2] && recOf(e[0])).map((e: any) => e[0] as string))];
      UI.wmPk = { d, s, q: '', on, tab: 'fav' } as Pick; if (!pool('fav').some((r) => !s || goesAt(r, s as Code)) && !again((s || 'D') as Code).length) UI.wmPk.tab = 'rec'; openPick();
    });
    if (el?.back && UI.wmPk) return openPick(); plusAsk('menu', go);
  },
  'pk-tab': (el) => { const P = PK(); if (!P) return; P.tab = el.dataset.v; P.q = ''; buzz(6); const i = $('#pk-q'); if (i) i.value = ''; document.querySelectorAll<HTMLElement>('.pk-tabs button').forEach((b) => { const on = b.dataset.v === P.tab; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); drawList(); },
  'pk-tap': (el) => {
    const P = PK(); if (!P) return; let id: string = el.dataset.id; const old = id.startsWith('old:'); if (old) { id = keepOld(id); if (!id) return; }
    const r = recOf(id); if (!r) return;
    if (P.s) { const M = wmShown(), N = M && wmPlace(M, P.d, P.s, id); if (!M || !N) return; UI.wmDay = P.d; buzz(12); wmLand(N, M, tr('Au menu : {x}', { x: nm(r) })); return; }
    const on = !P.on.includes(id), g = groupOf(r); if (on && P.on.filter((x) => { const y = recOf(x); return y && groupOf(y) === g; }).length >= MAX[g]) { toast(tr('Ta semaine est déjà pleine : décoche un plat')); return; }
    P.on = on ? [...P.on, id] : P.on.filter((x) => x !== id); buzz(on ? 12 : 6);
    if (old) drawList(); else { const t = el.closest?.('.pk'); t?.classList?.toggle('on', on); el.setAttribute?.('aria-pressed', String(on)); t?.querySelector?.('.pk-ok')?.remove?.(); if (on) t?.insertAdjacentHTML?.('beforeend', `<span class="pk-ok" aria-hidden="true">${ic('check')}</span>`); }
    const b = $('#pk-go') as HTMLButtonElement | null; if (b) { b.textContent = goTxt(P.on.length); b.disabled = !P.on.length; }
  },
  'pk-go': () => { const P = PK(), L = P?.on.filter((id) => recOf(id) && candOf(id)) || []; if (!L.length) return; plusAsk('menu', () => { const was = wmLive(), M = wmBuild(L); if (!M) return openMenu(); UI.wmDay = dk(); buzz(14); wmLand(M, was, tr('Ton menu est prêt')); }); },
};
