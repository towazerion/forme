import { UI, esc, fold, mealsOf } from './core.ts';
import { nf, tr } from './i18n.ts';
import { obj3 } from './objets.ts';
import { ic } from './ui.ts';
/* Stedy · foodobj.ts (v0.10.349) : l'image d'un repas, et les tuiles où on l'ajoute.
   Un aliment a l'image de sa famille (une banane, un bol, une tasse), devinée de son nom : un repère pour l'œil, jamais une règle.
   Une tuile : toucher l'image règle la quantité, le + ajoute tout de suite, le − retire le dernier ajout du même nom.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/** v0.10.352 · Les calories d'abord, les protéines ensuite et plus discrètes : la même ligne partout. */
export const kcalP = (k: number, p?: any) => `<strong class="kc-1">${nf(k)} kcal</strong>${p == null ? '' : ` · ${tr('{n} g prot.', { n: p }).replace(/ /g, '\u00a0')}`}`;
/** Le premier « … kcal » d'un texte de tuile, mis en avant. */
const kcalUp = (s: string) => (s.includes('kc-1') ? s : s.replace(/(?:\d[\d\u202f\u00a0,.]*)\u00a0kcal/, (k) => `<strong class="kc-1">${k}</strong>`));
/** L'image de chaque moment de la journée. */
export const SLOT_OBJ: Record<string, string> = { 'Petit-déj': 'pdej', 'Déjeuner': 'dej', 'Collation': 'snack', 'Dîner': 'diner' };
/** Du plus précis au plus large : le premier qui répond l'emporte (« Porridge banane » est un porridge). */
const FAMS: [string, RegExp][] = [
  ['dej', /\b(salade|bowl|poke|assiette|salad)\b/],
  ['wrap', /\b(wraps?|sandwichs?|burgers?|cheeseburger|kebab|tacos?|panini|burritos?|fajitas?|hot.?dogs?|croque|club)\b/],
  ['pizza', /\b(pizzas?|quiches?|flammekueche|tarte (salee|aux? (poireaux|legumes|fromage)))\b/],
  ['diner', /\b(ramen|soupe|bolognaise|pates|nouilles?|spaghettis?|lasagnes?|carbonara|curry|chili|pho|gnocchis?|raviolis?|dahl|dal|veloute|risotto|pasta|noodles?|soup)\b/],
  ['pdej', /\b(porridge|flocons|muesli|granola|cereales?|overnight|avoine|oat(meal|s)?|cereal)\b/],
  ['yaourt', /\b(yaourts?|skyr|fromage blanc|petits?.suisses?|compote|creme dessert|riz au lait|faisselle|pudding|mousse|yogh?urt|quark)\b/],
  ['shaker', /\b(shaker|whey|smoothie|milkshake|gainer|lassi|proteines? en poudre|proteine|protein)\b/],
  ['tasse', /\b(cafe|the|infusion|tisane|cappuccino|latte|chocolat chaud|coffee|tea)\b/],
  ['oeufs', /\b(oeufs?|omelettes?|eggs?|omelet)\b/],
  ['biscuit', /\b(cookies?|biscuits?|gateaux?|brownies?|chocolat|barres?|madeleines?|muffins?|donuts?|beignets?|crepes?|pancakes?|gaufres?|cakes?|bonbons?|glaces?|croissants?|brioches?|chips|chocolate|bar)\b/],
  ['pain', /\b(pains?|tartines?|toasts?|baguettes?|biscottes?|galettes? de riz|confiture|miel|bread)\b/],
  ['noix', /\b(amandes?|noix|noisettes?|cacahuetes?|pistaches?|cajou|graines?|oleagineux|almonds?|nuts?|peanuts?)\b/],
  ['fromage', /\b(fromages?|comte|emmental|mozzarella|feta|chevre|camembert|parmesan|gruyere|raclette|cheese)\b/],
  ['brique', /\b(laits?|jus|boisson|soda|coca|biere|vin|eau|milk|juice)\b/],
  ['banane', /\b(bananes?|bananas?)\b/],
  ['snack', /\b(pommes?(?! de terre)|poires?|fruits?|kiwis?|oranges?|fraises?|raisins?|peches?|abricots?|cerises?|mangues?|ananas|melon|pasteque|clementines?|mandarines?|prunes?|myrtilles?|framboises?|dattes?|figues?|avocat|apples?|pears?|berries)\b/],
];
const KNOWN = new Map<string, string>();
/** L'image d'un aliment ou d'une recette. Rien de reconnu : une assiette (au petit-déj, un bol). */
export function foodObj(name: string, slot = ''): string {
  let k = KNOWN.get(name);
  if (k == null) { const f = fold(name).replace(/œ/g, 'oe'); k = FAMS.find(([, r]) => r.test(f))?.[0] || ''; KNOWN.set(name, k); }
  return k || (slot === 'Petit-déj' ? 'pdej' : 'dej');
}

/* ---------- Ce qui est déjà dans l'assiette, écrit sur la tuile ---------- */
/** Combien d'ajouts de ce nom sont encore dans l'assiette. */
const added = (mark: string): number => { const t: any = UI.tray; if (!t?.adds?.length) return 0; const on = new Set(mealsOf(t.day).map((m: any) => m.id)); return t.adds.filter((a: any) => a.name === mark && a.ids.some((i: string) => on.has(i))).length; };
const lessHTML = (mark: string, n: number) => (n ? `<button class="icon nu-less" data-action="tray-less" data-n="${esc(mark)}" aria-label="${esc(tr('Retirer {x}', { x: mark }))}">${ic('minus')}</button><span class="nu-n" aria-hidden="true">${n}</span>` : '');
/** Attributs et contenu d'une ligne ou d'une tuile qui peut être ajoutée. */
export const markOf = (mark: string) => { const n = added(mark); return { cls: n ? ' on' : '', attr: ` data-mark="${esc(mark)}"`, html: lessHTML(mark, n) }; };
/** Après un ajout ou un retrait : seules les marques changent, la liste ne bouge pas sous le doigt. */
export function trayMarks() {
  const L: any = typeof document === 'undefined' ? null : document.querySelectorAll?.('#sheet-body [data-mark]'); if (!L?.forEach) return;
  L.forEach((e: any) => {
    const mark = e.dataset?.mark; if (mark == null || !e.insertAdjacentHTML) return; const n = added(mark), had = document.activeElement?.closest?.('.nu-less') && e.contains(document.activeElement);
    e.classList.toggle('on', !!n); e.querySelectorAll('.nu-less, .nu-n').forEach((x: any) => x.remove()); if (n) e.insertAdjacentHTML('beforeend', lessHTML(mark, n));
    if (had) e.querySelector(n ? '.nu-less' : '.food-plus')?.focus?.({ preventScroll: true });
  });
}
export interface Tile { name: string; sub: string; obj?: string; pic?: string; tap: string; plus?: string; mark?: string; wide?: boolean; extra?: string; lock?: boolean }
/** name et sub : déjà échappés. tap et plus : les attributs du bouton (data-action…). */
export function foodTile({ name, sub, obj = '', pic = '', tap, plus = '', mark = '', wide = false, extra = '', lock = false }: Tile) {
  const m = mark ? markOf(mark) : { cls: '', attr: '', html: '' };
  return `<div class="food-split nu-tile${wide ? ' wide' : ''}${m.cls}"${m.attr}><button class="nu-tap" ${tap}>${pic || obj3(obj)}<b>${name}</b>${sub ? `<small>${kcalUp(sub.replace(/ · (?=[\d\u202f\u00a0,.]+ ?kcal)/, '<br>').replace(/ (?=(g|kcal|prot)\b)/g, '\u00a0'))}</small>` : ''}${extra}</button>${plus ? `<button class="icon food-plus" ${plus}>${ic(lock ? 'lock' : 'plus')}</button>` : ''}${m.html}</div>`;
}
export const slotObj = (slot: string) => SLOT_OBJ[slot] || 'dej';
