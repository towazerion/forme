import { $, S, UI, addDays, dk, esc, fday, fold, foodStatus, kcalGoalOf, kcalOf, mealsOf, round1, save } from './core.ts';
import { dishOf, dishesOf, mealSets, newDish, setKcal, trayAdd, trayStart, type MealSet } from './foodlog.ts';
import { BASE } from './foods.ts';
import { foodTile, kcalP } from './foodobj.ts';
import { SLOTS, eats, slotNow } from './home.ts';
import { nf, tr } from './i18n.ts';
import { pregInfo } from './mama.ts';
import { PREG_CARE, againFits, foodFits, wmNowHTML } from './menu.ts';
import { fitDock, pickFood } from './qty.ts';
import { render } from './render.ts';
import { streak, streakAfter } from './session.ts';
import { addMeals, fmtQ, openMealSheet, portionGrams, refreshPortion } from './nutrition.ts';
import { foodPic, picKind, picOf, plateHTML } from './plate.ts';
import { rawRatio } from './recipes.ts';
import { buzz, closeSheet, ic, showSheet, srSay, toast } from './ui.ts';
/* Stedy · compose.ts (v0.10.350) : composer son repas. En haut de « Ajouter un repas », l'assiette du moment se remplit ; ses calories et ses macros se comptent seules.
   Toucher une image ajoute une portion ordinaire ; toucher l'aliment dans l'assiette règle sa quantité (petite, normale, grande, au gramme, pesé cru). À la fin, on peut garder ce repas pour le refaire.
   Tout ajout est écrit tout de suite dans la journée (foodlog.ts › trayAdd) : fermer la feuille ne perd rien. Les repas gardés sont les repas types d'avant (S.mealSets).
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/* ---------- Les familles : des aliments simples, une image, une portion ordinaire ---------- */
/** [nom dans la table (foods.ts), nom court, régime (m viande, k porc, f poisson, d laitages, e œufs, g gluten, n fruits à coque) ; x : écarté pendant la grossesse ; c : souvent cuit dans du gras] */
type Fam = [string, string, string?];
export const FAMILIES: [string, string, Fam[]][] = [
  ['viande', 'Viande, poisson, œufs', [['Blanc de poulet cuit', 'Poulet', 'mc'], ['Œuf entier', 'Œuf', 'ec'], ['Steak haché 5 % cuit', 'Steak haché', 'mc'], ['Saumon cuit', 'Saumon', 'fc'], ['Thon au naturel (boîte)', 'Thon', 'fx'], ['Escalope de dinde cuite', 'Dinde', 'mc'], ['Jambon blanc', 'Jambon', 'mkx'], ['Steak de bœuf cuit', 'Steak', 'mc'], ['Cabillaud cuit', 'Cabillaud', 'fc'], ['Filet mignon de porc cuit', 'Porc', 'mkc'], ['Crevettes cuites', 'Crevettes', 'fc'], ['Tofu', 'Tofu', 'c'], ['Nuggets de poulet', 'Nuggets', 'mg'], ['Chipolata cuite', 'Chipolata', 'mk'], ['Colin pané', 'Poisson pané', 'fg']]],
  ['feculent', 'Féculents', [['Riz blanc cuit', 'Riz'], ['Pâtes cuites', 'Pâtes', 'g'], ['Pommes de terre vapeur', 'Pommes de terre', 'c'], ['Pain complet', 'Pain complet', 'g'], ['Baguette', 'Baguette', 'g'], ['Semoule cuite', 'Semoule', 'g'], ['Lentilles cuites', 'Lentilles'], ['Quinoa cuit', 'Quinoa'], ['Pois chiches cuits', 'Pois chiches'], ['Patate douce cuite', 'Patate douce', 'c'], ['Purée de pommes de terre', 'Purée', 'd'], ['Haricots rouges cuits', 'Haricots rouges'], ['Frites', 'Frites'], ['Boulgour cuit', 'Boulgour', 'g'], ['Flocons d\'avoine', 'Flocons d\'avoine', 'g'], ['Muesli', 'Muesli', 'gn'], ['Corn flakes', 'Corn flakes', 'g']]],
  ['legume', 'Légumes', [['Brocoli', 'Brocoli', 'c'], ['Haricots verts', 'Haricots verts', 'c'], ['Salade verte', 'Salade'], ['Tomate', 'Tomate'], ['Carottes', 'Carottes'], ['Courgette', 'Courgette', 'c'], ['Champignons', 'Champignons', 'c'], ['Ratatouille', 'Ratatouille'], ['Poivron', 'Poivron', 'c'], ['Épinards', 'Épinards', 'c'], ['Concombre', 'Concombre'], ['Petits pois', 'Petits pois'], ['Maïs', 'Maïs'], ['Soupe de légumes', 'Soupe']]],
  ['laitage', 'Laitages, fromage', [['Yaourt nature', 'Yaourt', 'd'], ['Skyr', 'Skyr', 'd'], ['Fromage blanc 3 %', 'Fromage blanc', 'd'], ['Emmental', 'Emmental', 'd'], ['Fromage râpé', 'Fromage râpé', 'd'], ['Mozzarella', 'Mozzarella', 'd'], ['Feta', 'Feta', 'd'], ['Camembert', 'Camembert', 'dx'], ['Comté', 'Comté', 'd'], ['Fromage de chèvre', 'Chèvre', 'dx'], ['Petit-suisse', 'Petit-suisse', 'd'], ['Lait demi-écrémé', 'Lait', 'd'], ['Boisson au soja', 'Boisson soja']]],
  ['sauce', 'Sauces, matières grasses', [['Huile d\'olive', 'Huile d\'olive'], ['Beurre', 'Beurre', 'd'], ['Crème fraîche', 'Crème fraîche', 'd'], ['Sauce tomate', 'Sauce tomate'], ['Vinaigrette', 'Vinaigrette'], ['Mayonnaise', 'Mayonnaise', 'ex'], ['Ketchup', 'Ketchup'], ['Pesto', 'Pesto', 'dn']]],
  ['fruit', 'Fruits', [['Banane', 'Banane'], ['Pomme', 'Pomme'], ['Orange', 'Orange'], ['Fraises', 'Fraises'], ['Kiwi', 'Kiwi'], ['Poire', 'Poire'], ['Raisin', 'Raisin'], ['Clémentine', 'Clémentine'], ['Ananas', 'Ananas'], ['Mangue', 'Mangue'], ['Avocat', 'Avocat'], ['Compote', 'Compote'], ['Dattes', 'Dattes'], ['Raisins secs', 'Raisins secs']]],
  ['sucre', 'Noix et sucré', [['Amandes', 'Amandes', 'n'], ['Noix', 'Noix', 'n'], ['Cacahuètes', 'Cacahuètes', 'n'], ['Beurre de cacahuète', 'Beurre de cacahuète', 'n'], ['Chocolat noir 70 %', 'Chocolat noir'], ['Miel', 'Miel', 'l'], ['Confiture', 'Confiture'], ['Pâte à tartiner noisette', 'Pâte à tartiner', 'dn'], ['Croissant', 'Croissant', 'deg'], ['Crêpe nature', 'Crêpe', 'deg'], ['Cookie', 'Cookie', 'deg'], ['Barre protéinée', 'Barre protéinée', 'dgn'], ['Glace à la vanille', 'Glace', 'd']]],
  ['boisson', 'Boissons', [['Jus d\'orange', 'Jus d\'orange'], ['Lait demi-écrémé', 'Lait', 'd'], ['Soda (cola)', 'Soda'], ['Smoothie', 'Smoothie'], ['Chocolat chaud', 'Chocolat chaud', 'd'], ['Whey (poudre)', 'Whey', 'd'], ['Jus de pomme', 'Jus de pomme']]],
  ['plat', 'Plats', [['Pâtes bolognaise', 'Pâtes bolognaise', 'mg'], ['Pizza margherita', 'Pizza', 'dg'], ['Burger classique', 'Burger', 'mdg'], ['Lasagnes', 'Lasagnes', 'mdg'], ['Poulet curry et riz', 'Poulet curry et riz', 'md'], ['Chili con carne', 'Chili con carne', 'm'], ['Couscous au poulet', 'Couscous', 'mg'], ['Quiche lorraine', 'Quiche', 'mkdeg'], ['Wrap au poulet', 'Wrap', 'mg'], ['Sushis', 'Sushis', 'fgx'], ['Salade César', 'Salade César', 'mdegx'], ['Hachis parmentier', 'Hachis parmentier', 'md'], ['Taboulé', 'Taboulé', 'g'], ['Omelette nature', 'Omelette', 'e'], ['Riz cantonais', 'Riz cantonais', 'mke']]],
];
/** Les plats tout prêts qui conviennent à la personne. */
export const readyDishes = () => FAMILIES.find((x) => x[0] === 'plat')![2].filter(famOk).map((x) => x[0]);
/** L'onglet d'une famille : son image et un mot court. */
export const FAM_TAB: Record<string, [string, string]> = { viande: ['poulet', 'Viandes'], feculent: ['riz', 'Féculents'], legume: ['brocoli', 'Légumes'], laitage: ['part', 'Laitages'], sauce: ['sauce', 'Sauces'], fruit: ['fraises', 'Fruits'], sucre: ['amandes', 'Sucré'], boisson: ['jus', 'Boissons'], plat: ['pizza', 'Plats'] };
export const famTab = (on: boolean | null, a: string, i: string, t: string, attr = '', pic = false) => `<button class="${on ? 'on' : ''}" ${on == null ? '' : `aria-pressed="${on}" `}data-action="${a}"${attr}><i>${pic ? foodPic(i) : ic(i)}</i><span>${t}</span></button>`;
const ROW = new Map<string, any[]>(BASE.map((b) => [b[0], b]));
const FLAT = FAMILIES.flatMap(([, , L]) => L), SHORT = new Map<string, string>(FLAT.map(([n, s]) => [n, s]));
/** Aliments simples qu'on fait souvent cuire dans un corps gras, y compris sous leur nom dans « Habitudes » (home.ts › FOODS). */
const COOKED = new Set([...FLAT.filter((x) => x[2]?.includes('c')).map((x) => x[0]), 'Blanc de poulet', 'Steak haché 5 %', 'Saumon', '2 œufs', 'Pommes de terre']);
/** Miel : « l » veut dire végan seulement. */
/** La règle des idées de repas (régime, allergies, grossesse, avant 18 ans), plus les étiquettes d'ici. */
const famOk = ([n, , t = '']: Fam) => foodFits(n) && eats(t.replace(/[cxl]/g, '')) && !(pregInfo() && (t.includes('x') || PREG_CARE.test(n)));
/** Nom court, pour les pastilles : « Riz blanc cuit » devient « Riz ». */
export const shortName = (n: string) => (SHORT.has(n) ? tr(SHORT.get(n)!) : tr(n).replace(/\s*\([^)]*\)/g, ''));
const portionOf = (r: any[]) => ({ n: r[0], k: Math.round((r[1] * r[5]) / 100), p: round1((r[2] * r[5]) / 100), c: round1((r[3] * r[5]) / 100), f: round1((r[4] * r[5]) / 100), g: r[5], u: r[6] || 'g', m: pieceOf(r[0]) === r[5] ? 'q' : 'g' });
/** Les attributs d'un aliment à ajouter : les mêmes que les lignes de la liste. */
const attrs = (x: any) => `data-name="${esc(x.n)}" data-kcal="${x.k}" data-p="${x.p}"${x.pu ? ' data-pu="1"' : ''}${x.c != null ? ` data-c="${x.c}" data-f="${x.f}"` : ''}${x.g ? ` data-g="${x.g}" data-u="${x.u || 'g'}"` : ''}${x.q && x.q !== 1 ? ` data-q="${x.q}"` : ''}${x.m ? ` data-m="${x.m}"` : ''}`;
/** Une tuile : l'image ajoute ; une fois dans l'assiette, elle règle la quantité. x : valeurs d'une portion. */
/** Un plat se montre dans son assiette : les pâtes bolognaise ne sont pas qu'une sauce. */
const DISHES = () => (dishes ||= new Set(FAMILIES.find((x) => x[0] === 'plat')![2].map((x) => x[0]))); let dishes: Set<string> | undefined;
export function cpTile(x: any, name = tr(x.n)) {
  const k = Math.round(x.k * (x.q || 1)), qty = x.g ? `${Math.round(x.g * (x.q || 1))}\u00a0${x.u || 'g'}<br>` : x.q && x.q !== 1 ? `×\u00a0${nf(round1(x.q))}<br>` : '';
  return foodTile({ name: esc(name), sub: `${qty}${k} kcal`, pic: DISHES().has(x.n) ? plateHTML([{ n: x.n }], '', true) : foodPic(picOf(x.n)), tap: `data-action="cp-add" ${attrs(x)}`, mark: tr(x.n) });
}
/** L'onglet d'une famille. Vide : ce n'est pas une famille. */
export function famHTML(id: string) {
  const F = FAMILIES.find((x) => x[0] === id); if (!F) return '';
  // la quantité de la dernière fois, si cet aliment a déjà été noté
  return `<div class="tiles nu-tiles cp-g">${F[2].filter(famOk).map(([n, s]) => { const last = lastOf(n); return cpTile({ ...portionOf(ROW.get(n)!), ...(last || {}) }, tr(s)); }).join('')}</div>`;
}
/** La dernière quantité notée d'un aliment pesé de la table. */
function lastOf(n: string): { q: number } | null {
  const g0 = ROW.get(n)![5], days = Object.keys(S.meals || {}).sort().slice(-21).reverse();
  for (const d of days) { const m = mealsOf(d).filter((x) => x.name === n && x.g > 0).pop(); if (m) return { q: ((m.q || 1) * m.g) / g0 }; }
  return null;
}

/* ---------- L'assiette du moment ---------- */
const onDay = () => UI.tray?.day || fday(), slotOn = () => UI.mealSlot || slotNow();
/** Les aliments du repas qu'on compose : ce repas seulement, pas tout le moment. */
const here = () => (UI.tray ? mealsOf(onDay()).filter((m) => m.slot === slotOn() && dishOf(m) === (UI.tray.pl || '')) : []);
/** Combien d'aliments dans ce repas ? */
export const hereOf = (day: string, slot: string, pl: string) => mealsOf(day).filter((m) => m.slot === slot && dishOf(m) === pl).length;
export const hereAny = () => here().length > 0;
export const hereK = () => mealSum(here()).k;
export const bite = (m: any) => ({ n: m.name ?? m.n, g: m.g, q: m.q || 1 });
/** Totaux d'un repas. Un « + » : il manque les valeurs d'un aliment. */
export function mealSum(ms: any[]) {
  const t = (f: (m: any) => number) => ms.reduce((n, m) => n + (f(m) || 0), 0);
  return { k: t((m) => m.kcal), p: t((m) => m.p), c: t((m) => m.c), f: t((m) => m.f), pu: ms.some((m) => m.pu), cu: ms.some((m) => m.c == null && m.kcal > 0) };
}
/** Protéines, glucides, lipides, et la part de chacun dans les calories. */
export function macroRow(ms: any[]) {
  const T = mealSum(ms), e = [T.p * 4, T.c * 4, T.f * 9], all = e[0]! + e[1]! + e[2]!, L: [string, number, boolean, string][] = [['protéines', T.p, T.pu, 'p'], ['glucides', T.c, T.cu, 'c'], ['lipides', T.f, T.cu, 'f']];
  return `<div class="cp-m">${all > 0 ? `<i class="cp-bar" aria-hidden="true">${e.map((x, i) => `<u class="${'pcf'[i]}" style="width:${((x / all) * 100).toFixed(1)}%"></u>`).join('')}</i>` : ''}${L.map(([n, v, u, c]) => `<span class="${c}"><b>${Math.round(v)}${u ? '+' : ''}\u00a0g</b><small>${tr(n)}</small></span>`).join('')}</div>`;
}
const chipQty = (m: any) => (!m.g ? (m.q && m.q !== 1 ? `×\u00a0${fmtQ(m.q)}` : '') : pieceOf(m.name) ? fmtQ(round1((m.q * m.g) / pieceOf(m.name)!)) : `${Math.round(m.q * m.g)}\u00a0${m.u || 'g'}`);
/** « Cuit avec quoi ? » : seulement un aliment simple qui cuit, sans matière grasse déjà notée. */
export const askFat = (ms: any[]) => ms.some((m) => COOKED.has(m.name)) && !ms.some((m) => /huile|beurre(?! de cacah)|creme|margarine|vinaigrette|\boil\b|butter|cream/.test(fold(m.name)));
export function stageHTML() {
  const ms = here(), slot = slotOn(), left = kcalGoalOf(onDay()) - kcalOf(onDay());
  if (!ms.length) return `<div class="cp-s"><div class="cp-p">${plateHTML([])}</div><p class="cp-go"><b>${tr('Ton assiette est vide')}</b>${tr('Touche ce que tu manges.')}</p></div>`;
  const fat = !UI.tray?.noFat?.includes(slot) && askFat(ms);
  return `<div class="cp-s"><div class="cp-p">${plateHTML(ms.map(bite))}</div>
    <div class="cp-h"><span class="k">${nf(mealSum(ms).k)}<small>kcal</small></span>${macroRow(ms)}<span class="r">${left > 0 ? tr('Il te restera {n} kcal', { n: nf(left) }) : tr('Ta journée : {n} kcal', { n: nf(kcalOf(onDay())) })}</span></div></div>
    <div class="cp-l" role="group" aria-label="${tr('Dans ton assiette')}">${ms.map((m) => `<button class="cp-i${UI.tray?.sel === m.id ? ' on' : ''}" aria-pressed="${UI.tray?.sel === m.id}" data-action="q-pick" data-id="${m.id}" aria-label="${esc(tr(m.name))}, ${m.kcal} kcal${tr(' :')} ${tr('modifier ou supprimer')}">${foodPic(picOf(m.name))}<span>${esc(shortName(m.name))}</span>${chipQty(m) ? `<small>${chipQty(m)}</small>` : ''}</button>`).join('')}${fat ? `<button class="cp-i q" data-action="cp-fat">${foodPic('huile')}<span>${tr('Cuit avec quoi ?')}</span></button>` : ''}</div>`;
}
/** Après un ajout ou un retrait : l'assiette et ses chiffres, la liste ne bouge pas. */
export function stageDraw() { const e = $('#cp-top'); if (e) e.innerHTML = stageHTML(); }

/* ---------- Une quantité, simplement ---------- */
/** Poids d'une pièce, pour ce qui se compte. */
const PIECES: Record<string, number> = { 'Œuf entier': 55, 'Kiwi': 80, 'Clémentine': 70, 'Yaourt nature': 125, 'Petit-suisse': 60, 'Banane': 120, 'Pomme': 150, 'Poire': 150, 'Orange': 150, 'Avocat': 120, 'Croissant': 60, 'Pain au chocolat': 65, 'Crêpe nature': 60, 'Cookie': 25, 'Barre protéinée': 60, 'Barre de céréales': 25, 'Tortilla (wrap)': 60 };
const HALF = new Set(['Banane', 'Pomme', 'Poire', 'Orange', 'Avocat', 'Tortilla (wrap)', 'Croissant', 'Pain au chocolat', 'Barre protéinée']);
export const pieceOf = (n: string): number | null => (Object.hasOwn(PIECES, n) ? PIECES[n]! : null);
const half = (x: number) => Math.max(.5, Math.round(x * 2) / 2);
const PLATS = new Set(FAMILIES.find((f) => f[0] === 'plat')![2].map((x) => x[0]));
/** Repères à la main et à la cuillère : une paume de viande et une poignée de féculents cuits font environ 100 g, un poing de légumes environ 130 g. */
function hint(name: string, g: number, u: string): string {
  const k = picKind(picOf(name)), n = (x: number, one: string, more: string) => tr(x > 1 ? more : one, { n: fmtQ(x) });
  if (u === 'ml' || k === 'drink' || PLATS.has(name) || name === 'Salade verte' || name === 'Fromage râpé') return '';
  if (k === 'meat') { const x = Math.max(.25, Math.round(g / 25) / 4), f = x % 1; return tr(x > 1 ? '{n} paumes' : '{n} paume', { n: `${x >= 1 ? Math.floor(x) : ''}${f === .25 ? '¼' : f === .5 ? '½' : f === .75 ? '¾' : ''}` }); } if (k === 'starch') return n(half(g / 100), '{n} poignée', '{n} poignées'); if (k === 'veg') return n(half(g / 130), '{n} poing', '{n} poings'); if (k === 'nuts') return n(half(g / 30), '{n} poignée', '{n} poignées');
  if (k === 'fat' || k === 'spoon') return g > 60 ? '' : g < 12 ? n(half(g / 5), '{n} c. à café', '{n} c. à café') : n(half(g / 15), '{n} c. à soupe', '{n} c. à soupe');
  return '';
}
/** Trois tailles : des pièces, petite / normale / grande pour un aliment connu, des portions sinon. */
export function sizesOf(name: string, g: number, u = 'g'): { t: string; s: string; g: number }[] {
  const pc = pieceOf(name), r = ROW.get(name); if (pc) return (HALF.has(name) ? [.5, 1, 2] : [1, 2, 3]).map((n) => ({ t: fmtQ(n), s: '', g: pc * n }));
  if (!r) return [.5, 1, 2].map((n) => ({ t: tr(n > 1 ? '{n} portions' : '{n} portion', { n: fmtQ(n) }), s: '', g: g * n }));
  const N = r[5], step = N >= 60 ? 10 : N >= 20 ? 5 : 1, R = (x: number) => Math.max(1, Math.round(x / step) * step);
  return ([['Petite', R(N * .65)], ['Normale', N], ['Grande', R(N * 1.35)]] as [string, number][]).map(([t, x]) => ({ t: tr(t), s: hint(name, x, u), g: x }));
}
/** « Pesé cru » : grammes crus pour un gramme cuit ; 0 : la question ne se pose pas. */
export const cruOf = (P: any): number => (P?.g > 0 && P.unit !== 'ml' ? rawRatio(P.name) : 0);
/** Ce qui s'affiche et se tape : les grammes crus si on a pesé cru. */
export const shownGrams = (P: any) => (P.cru && cruOf(P) ? Math.round(P.q * P.g * cruOf(P)) : portionGrams(P));
export const setShown = (P: any, g: number) => { P.q = g / (P.cru && cruOf(P) ? cruOf(P) : 1) / P.g; };
export function sizesHTML(P: any) {
  if (!(P.g > 0)) return ''; const now = portionGrams(P), Z = sizesOf(P.name, P.g, P.unit), big = Z[2]!.g, img = picOf(P.name);
  return `<div class="cp-3" role="group" aria-label="${tr('Portion')}">${Z.map((z) => { const on = Math.abs(now - z.g) < 1; return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-action="cp-size" data-g="${z.g}"><span class="z">${foodPic(img, `style="width:${Math.round(58 + 42 * Math.cbrt(z.g / big))}px"`)}</span><b>${z.t}</b><small>${z.s ? `${z.s}<br>` : ''}${Math.round((P.kcal * z.g) / P.g)} kcal</small></button>`; }).join('')}</div>
    ${cruOf(P) ? `<div class="cp-seg" role="group" aria-label="${tr('Pesé')}">${[[0, 'Pesé cuit'], [1, 'Pesé cru']].map(([v, t]) => `<button class="${!!P.cru === !!v ? 'on' : ''}" aria-pressed="${!!P.cru === !!v}" data-action="cp-cru" data-v="${v}">${tr(t as string)}</button>`).join('')}</div>` : ''}`;
}

/* ---------- « Cuit avec quoi ? » ---------- */
const FATS: [string, string, string, string, [string, string, number][]][] = [
  ['huile', 'Huile', 'Huile d\'olive', '', [['Un peu', '1 c. à café', 5], ['Normal', 'Un filet', 10], ['Beaucoup', '1 c. à soupe', 14]]],
  ['beurre', 'Beurre', 'Beurre', 'd', [['Un peu', '1 noisette', 5], ['Normal', '1 noix', 10], ['Beaucoup', '1 grosse noix', 20]]],
  ['creme', 'Crème', 'Crème fraîche', 'd', [['Un peu', '1 c. à soupe', 15], ['Normal', '2 c. à soupe', 30], ['Beaucoup', '3 c. à soupe', 45]]],
];
function openFat() {
  const F = (UI.cpFat ||= { k: 'huile', i: 1 }), L = FATS.filter((x) => eats(x[3])), X = L.find((x) => x[0] === F.k) || L[0]!, r = ROW.get(X[2])!;
  $('#sheet-title').textContent = tr('Cuit avec quoi ?');
  $('#sheet-body').innerHTML = `<div class="cp-seg" role="group" aria-label="${tr('Matière grasse')}">${L.map((x) => `<button class="${x === X ? 'on' : ''}" aria-pressed="${x === X}" data-action="cp-fat-k" data-k="${x[0]}">${tr(x[1])}</button>`).join('')}<button data-action="cp-fat-no">${tr('Rien')}</button></div>
    <div class="cp-3">${X[4].map(([t, s, g], i) => `<button class="${i === F.i ? 'on' : ''}" aria-pressed="${i === F.i}" data-action="cp-fat-s" data-i="${i}"><span class="z">${foodPic(X[0], `style="width:${[58, 74, 92][i]}px"`)}</span><b>${tr(t)}</b><small>${tr(s)}<br>${Math.round((r[1] * g) / 100)} kcal</small></button>`).join('')}</div>
    <button class="primary block big" data-action="cp-fat-ok">${tr('Ajouter · {k} kcal', { k: Math.round((r[1] * X[4][F.i]![2]) / 100) })}</button>
    <button class="plain block" data-action="meal-back">${tr('Retour à la liste')}</button>`;
  showSheet();
}

/* ---------- Garder un repas, le refaire ---------- */
/** Un nom tout prêt : « Poulet, riz et brocoli ». L'huile et l'eau n'y sont pas, sauf s'il n'y a qu'elles. */
export function mealName(names: string[]) {
  const U = [...new Set(names)], main = U.filter((n) => picOf(n) !== 'huile' && picOf(n) !== 'eau'), L = (main.length ? main : U).slice(0, 3).map(shortName).map((x, i) => (i ? x.charAt(0).toLowerCase() + x.slice(1) : x));
  const t = L.length > 1 ? tr('{a} et {b}', { a: L.slice(0, -1).join(', '), b: L.at(-1)! }) : L[0] || ''; return t.length > 40 ? `${t.slice(0, 39).trimEnd()}…` : t;
}
const sig = (L: any[]) => L.map((x) => `${x.name ?? x.n}`).sort().join('|');
const toItem = (m: any) => ({ n: m.name, k: m.bk ?? m.kcal, p: m.bp ?? m.p ?? 0, ...(m.bc != null ? { c: m.bc, f: m.bf || 0 } : {}), ...(m.g ? { g: m.g, u: m.u || 'g' } : {}), q: m.q || 1, ...(m.m ? { m: m.m } : {}), ...(m.pu ? { pu: 1 } : {}) });
export interface Again { id?: string; d?: string; pl?: string; s: string; name: string; k: number; p: number; items: any[] }
const ofSet = (s: MealSet): Again => ({ id: s.id, s: s.slot, name: s.name, k: setKcal(s), p: Math.round(s.items.reduce((n, x) => n + (x.p || 0) * (x.q || 1), 0)), items: s.items });
/** Ce qu'on peut refaire à ce moment : les repas gardés, puis ceux des trois dernières semaines, sans doublon. */
export function againList(slot: string, day = fday(), max = 6): Again[] {
  const L = mealSets().filter((s) => s.slot === slot).map(ofSet), seen = new Set(L.map((x) => sig(x.items)));
  for (let i = 1; i <= 21 && L.length < max; i++) {
    const d = addDays(day, -i); for (const { pl, ms } of dishesOf(mealsOf(d).filter((m) => m.slot === slot && !String(m.id).startsWith('sum-')))) {
    const k = sig(ms), T = mealSum(ms); if (!ms.every((m) => againFits(m.name)) || (ms.length < 2 && T.k < 250) || seen.has(k)) continue;
    seen.add(k); L.push({ d, pl, s: slot, name: mealName(ms.map((m) => m.name)), k: T.k, p: T.p, items: ms }); }
  }
  return L.slice(0, max);
}
const againBtn = (x: Again, to: string) => `<button data-action="cp-again" data-s="${esc(to)}" ${x.id ? `data-id="${esc(x.id)}"` : `data-d="${x.d}" data-f="${esc(x.s)}" data-pl="${esc(x.pl || '')}"`} aria-label="${esc(tr('Refaire {x}', { x: x.name }))}, ${x.k} kcal">`;
const againTile = (x: Again, to: string, edit = false) => `<div class="cp-re">${againBtn(x, to)}${plateHTML(x.items.map(bite), '', true)}<b>${esc(x.name)}</b><small>${kcalP(x.k, edit ? x.p : undefined)}</small></button>${edit && x.id ? `<button class="icon nu-edit" data-action="mset-open" data-id="${esc(x.id)}" aria-label="${esc(tr('Modifier {x}', { x: x.name }))}">${ic('sliders')}</button>` : ''}</div>`;
/** v0.10.352 · Tout « + » arrive ici : un repas déjà prêt, ou l'assiette aliment par aliment ; dessous, ses repas de ce moment, en un appui. */
export function wayHTML(day: string, slot: string) {
  const L = againList(slot, day).filter((x) => x.items.every((i) => againFits(i.n || i.name))), ready = eats('dg') ? 'Pizza margherita' : 'Soupe de légumes', card = (v: string, pic: string, t: string, s: string) => `<button data-action="add-way" data-v="${v}">${pic}<b>${tr(t)}</b><small>${tr(s)}</small></button>`;
  return `<div id="add-way"><div id="aw-m">${wmNowHTML(day, slot)}</div><div class="aw-2">${card('meal', plateHTML([{ n: ready }], '', true), 'Ajouter un repas', 'Tes repas et plats')}${card('mix', plateHTML(['Riz blanc cuit', 'Brocoli', 'Carottes'].map((n) => ({ n })), '', true), 'Composer', 'Aliment par aliment')}</div>
    ${L.length ? `<div class="aw-r"><small>${tr('Refaire')}</small>${L.map((x) => `${againBtn(x, slot)}${plateHTML(x.items.map(bite), '', true)}<span>${esc(x.name)}</span></button>`).join('')}</div>` : ''}
    <button class="cp-lk aw-k" data-action="meal-custom-open">${ic('flame')}<b>${tr('Entrer juste les calories')}</b>${ic('chevR', 'chev')}</button></div>`;
}
/** L'onglet « Tes repas ». */
export function mineHTML(slot: string, day: string) {
  const L = againList(slot, day, 24); return L.length ? `<div class="cp-all">${L.map((x) => againTile(x, slot, true)).join('')}</div>` : `<p class="empty">${tr('Compose un repas, puis touche « Garder » : il sera ici.')}</p>`;
}
/** Ajoute tout un repas à part, et ferme. */
function addWhole(list: any[], name: string) {
  const T = UI.tray, day = T?.day || fday(), sBefore = streak().n, wasOk = foodStatus(day) === 'ok', ids = addMeals(list, day, true, newDish()), k = list.reduce((n, x) => n + Math.round(x.kcal * x.q), 0);
  buzz(12); UI.cpAll = null; closeSheet(); const ok = !wasOk && foodStatus(day) === 'ok';
  toast(ok ? tr('Objectif calories atteint !') : day !== dk() && T?.eve ? tr('Noté pour hier soir : {x}', { x: name }) : tr('{x} : +{k} kcal', { x: name, k: nf(k) }), () => { S.meals[day] = mealsOf(day).filter((m) => !ids.includes(m.id)); save(); render(); });
  if (ok) streakAfter(sBefore);
}
/** « Tes repas » : ceux de ce moment, ou tous. */
export function openAgain(slot = '', all = false) {
  const to = SLOTS.includes(slot) ? slot : slotNow(); UI.cpAll = { s: to, all };
  const L = all ? [...mealSets().map(ofSet), ...SLOTS.flatMap((s) => againList(s, fday(), 40).filter((x) => !x.id))].slice(0, 60) : againList(to, fday(), 40);
  $('#sheet-title').textContent = tr('Tes repas');
  $('#sheet-body').innerHTML = `<div class="cp-seg" role="group" aria-label="${tr('Moment')}">${[[0, tr('Pour {x}', { x: tr(to === 'Petit-déj' ? 'le petit-déj' : to === 'Collation' ? 'la collation' : to === 'Déjeuner' ? 'le déjeuner' : 'le dîner') })], [1, tr('Tous')]].map(([v, t]) => `<button class="${all === !!v ? 'on' : ''}" aria-pressed="${all === !!v}" data-action="cp-all" data-s="${to}"${v ? ' data-v="1"' : ''}>${t}</button>`).join('')}</div>
    ${L.length ? `<div class="cp-all">${L.map((x) => againTile(x, to, true)).join('')}</div>` : `<p class="empty">${tr('Compose un repas, puis touche « Garder » : il sera ici.')}</p>`}`;
  showSheet();
}
/** Après un repas type corrigé ou supprimé : la feuille d'où l'on vient. */
export const setsBack = () => (UI.cpAll && !UI.tray ? openAgain(UI.cpAll.s, UI.cpAll.all) : openMealSheet());

export const ACTIONS_COMPOSE: Record<string, (el: any) => any> = {
  'cp-add': (el) => {
    const d = el.dataset, on = el.closest?.('.food-split')?.classList?.contains('on') ? here().filter((m) => m.name === d.name).pop() : null;
    if (on) return pickFood(on.id);
    trayAdd([{ name: d.name, kcal: +d.kcal, p: +d.p, q: +d.q || 1, ...(d.c != null ? { c: +d.c, f: +d.f } : {}), ...(d.g ? { g: +d.g, u: d.u || 'g', m: d.m || 'g' } : {}), ...(d.pu ? { pu: 1 } : {}) }]); fitDock(el); srSay(`${tr(d.name)} · ${mealSum(here()).k} kcal`);
  },
  'cp-size': (el) => { const P = UI.portion, g = +el.dataset.g; if (!(P?.g > 0) || !(g > 0)) return; P.q = g / P.g; P.typed = false; P.mode = pieceOf(P.name) === P.g ? 'q' : 'g'; buzz(10); refreshPortion(); srSay(`${Math.round((P.kcal * g) / P.g)} kcal`); },
  'cp-cru': (el) => { const P = UI.portion; if (!cruOf(P)) return; const g = shownGrams(P); P.cru = el.dataset.v === '1'; if (P.typed) setShown(P, g); /* un poids tapé reste celui qu'on lit sur la balance */ P.mode = 'g'; buzz(6); refreshPortion(); },
  'cp-fat': () => { buzz(6); UI.cpFat = null; openFat(); },
  'cp-fat-k': (el) => { UI.cpFat = { k: el.dataset.k, i: 1 }; buzz(6); openFat(); },
  'cp-fat-s': (el) => { if (!UI.cpFat) return; UI.cpFat.i = +el.dataset.i; buzz(6); openFat(); },
  'cp-fat-no': () => { if (!UI.tray) trayStart(); (UI.tray.noFat ||= []).push(slotOn()); buzz(6); openMealSheet(); },
  'cp-fat-ok': () => { const F = UI.cpFat, X = FATS.find((x) => x[0] === F?.k); if (!X) return; const x = portionOf(ROW.get(X[2])!); trayAdd([{ name: x.n, kcal: x.k, p: x.p, c: x.c, f: x.f, g: x.g, u: x.u, m: 'g', q: X[4][F.i]![2] / x.g }]); UI.cpFat = null; openMealSheet(); },
  // v0.10.352 : un repas déjà connu s'ajoute d'un appui, à part, avec « Annuler » ; sa quantité se règle ensuite en l'ouvrant
  'cp-again': (el) => {
    const { id, d, f, s, pl = '' } = el.dataset, X = id ? mealSets().find((x) => x.id === id) : null, L = X ? X.items : d ? mealsOf(d).filter((m) => m.slot === f && dishOf(m) === pl).map(toItem) : []; if (!L.length) return;
    addWhole(L.map((x: any) => ({ name: x.n, kcal: x.k, p: x.p, c: x.c, f: x.f, q: x.q || 1, g: x.g, u: x.u, m: x.m, pu: x.pu, slot: s })), X?.name || mealName(L.map((x: any) => x.n)));
  },
  'add-way': (el) => { const T = UI.tray, v = el.dataset.v; if (!T) return; T.way = v === 'meal' ? 'meal' : 'mix'; UI.mealTab = v !== 'meal' ? '' : againList(slotOn(), T.day, 1).length ? 'mine' : 'plat'; buzz(8); openMealSheet(); },
  'add-home': () => { if (!UI.tray) return; UI.tray.way = undefined; UI.mealTab = ''; buzz(6); openMealSheet(); },
  'cp-all': (el) => { buzz(6); openAgain(el.dataset.s || slotNow(), el.dataset.v === '1'); },
};
