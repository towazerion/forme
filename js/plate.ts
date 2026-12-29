import { BASE } from './foods.ts';
import { fold } from './core.ts';
/* Stedy · plate.ts (v0.10.350, dressée depuis la 0.10.351) : l'assiette en images. D'un nom d'aliment aux images (img/aliments, rendues dans Blender : docs/3d/repas), puis leur place dans l'assiette ou le bol.
   Un repère pour l'œil : aucune calorie ne vient d'ici. Un nom inconnu a l'image d'un plat mijoté.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

const SRC: Record<string, string> = import.meta.env ? import.meta.glob('../img/aliments/*.webp', { eager: true, import: 'default', query: '?url' }) : {};   // hors de Vite (tests) : le chemin tel quel
const URLS = Object.fromEntries(Object.entries(SRC).map(([k, v]) => [k.split('/').pop()!.slice(0, -5), v]));
export const foodPic = (k: string, attr = '') => `<img data-k="${k}" src="${URLS[k] || `img/aliments/${k}.webp`}" alt="" draggable="false" ${attr}>`;

/** Plats entiers et boissons : le premier qui répond décide seul. */
const WHOLE: [string[], RegExp][] = [
  [['soupe'], /\b(soupes?|veloutes?|potages?|gaspacho|bouillons?|ramens?|pho|minestrone|soup)\b/],
  [['brioche'], /\bpains? (a|au|pour) (hamburger|burger|lait)\b/],
  [['burger'], /\b(cheese|ham)?burgers?\b(?! \()/], [['pizza'], /\bpizzas?\b/], [['sushi'], /\b(sushis?|makis?|california)\b/],
  [['wrap'], /\b(wraps?|kebabs?|burritos?|tacos?|fajitas?|tortillas?)\b/],
  [['gratin'], /\b(lasagnes?|gratins?|moussaka|hachis|tartiflette|parmentier|cannellonis?|croque\S*)\b/],
  [['quiche'], /\b(quiches?|flammekueche|cakes? sales?|tartes? (salees?|aux? (poireaux|legumes|fromage|thon)))\b/],
  [['mijote'], /\b(chili|bourguignon|blanquette|ragout|tajines?|cassoulet|goulash|pot.au.feu|dahl|choucroute|paella)\b/],
  [['shake'], /\b(whey|gainer|shakers?|smoothies?|milkshakes?|lassi|caseine|proteines? en poudre)\b/],
  [['cafelait'], /\b(cafe au lait|cappuccino|latte|chocolat chaud|lait chocolate)\b/], [['cafe'], /\b(cafe|expresso|espresso|coffee)\b/],
  [['soda'], /^(the glace|ice.?tea|sodas?|colas?|coca|limonade|biere|cidre|boisson energisante|whisky|rhum|beer)\b|\bcola\b/], [['the'], /^(thes?|infusions?|tisanes?|green tea|tea)\b/],
  [['vin'], /^(vins?|porto|kir|sangria)\b/], [['jus'], /^(jus|nectar|champagne|orangeade|juice|cocktail)\b/], [['eau'], /^(eau|vodka|water)\b/],
  [['lait'], /^(laits?|boisson (au|a|aux|a l)|kefir|milk)\b/],
];
/** Puis chaque mot reconnu ajoute son image : « Assiette poulet-riz » montre du riz et du poulet. Du plus précis au plus large ; le mot trouvé est retiré. */
const PARTS: [string, RegExp][] = [
  ['pot', /\b(riz|semoule) au lait\b/], ['choco', /\bpate a tartiner\b/], ['cacahuete', /\b(beurre|puree) de cacahuetes?\b|\bpeanut butter\b/], ['creme', /\bfromages? (a tartiner|frais)\b|\btzatziki\b/],
  ['croissant', /\bpains? (au chocolat|aux raisins)\b|\bcroissants?\b|\bchaussons?\b|\bviennoiseries?\b/], ['brioche', /\bbrioches?\b/], ['pain', /\bpains?( complets?| de mie( complet)?| aux cereales)?\b|\bbaguettes?\b|\bbiscottes?\b|\btartines?\b|\btoasts?\b|\bgalettes? de (riz|mais)\b|\bbread\b|\bpitas?\b|\bnaans?\b|\bsandwichs?\b|\bpaninis?\b/],
  ['biscuit', /\bpetits?.beurres?\b|\bbarres?( de cereales| proteinees?)?\b|\bbiscuits?\b|\bcookies?\b|\bgateaux?\b|\bmadeleines?\b|\bmuffins?\b|\bbrownies?\b|\bcakes?\b|\bsables?\b/],
  ['frites', /\b(pommes? )?frites?\b|\bfrench fries\b|\bpotatoes\b|\bchips\b/], ['puree', /\bpurees? de (pommes? de terre|patates?( douces?)?)\b/], ['pdt', /\bpommes? de terre( vapeur)?\b(?!.*puree)|\bpatates?( douces?)?\b|\bgnocchis?\b|\bpotato\b/], ['potfruit', /\bcompotes?\b/], ['puree', /\bpurees?( de pommes? de terre)?\b/],
  ['sauce', /\bsauce tomate\b|\bbolognaise\b|\bketchup\b|\bcoulis\b|\bcurry\b/], ['pesto', /\bpesto\b|\bguacamole\b/], ['mayo', /\bmayonnaise\b|\bmoutarde\b|\baioli\b|\bhoumous\b|\bhummus\b|\bbearnaise\b/],
  ['huile', /\bhuiles?\b(?! d.olive en plus)|\bvinaigrette\b|\bvinaigre\b|\bsauce soja\b|\boil\b/], ['creme', /\bcarbonara\b|\bcreme (fraiche|liquide|entiere)\b|\blait de coco\b/],
  ['haricotsrouges', /\bharicots? rouges?\b/], ['poischiches', /\bharicots? blancs?\b|\bpois chiches?\b|\bfalafels?\b/], ['petitspois', /\bpetits? pois\b|\bedamames?\b|\bfeves?\b/], ['haricots', /\bharicots?( verts?)?\b|\basperges?\b|\bpoireaux?\b/], ['lentilles', /\blentilles?\b|\blentils?\b/],
  ['pot', /\byaourts?\b|\byogh?urt\b|\bskyr\b|\bfromages? blancs?\b|\bpetits?.suisses?\b|\bfaisselle\b|\bquark\b/], ['potchoco', /\bcremes? dessert\b|\bmousses?\b|\bflans?\b|\bpudding\b/], ['glace', /\bglaces?\b|\bsorbets?\b|\bice cream\b/],
  ['riz', /\briz\b|\brisotto\b|\brice\b/], ['pates', /\bpates\b|\bspaghettis?\b|\bnouilles?\b|\bpenne\b|\btagliatelles?\b|\bmacaronis?\b|\bcoquillettes?\b|\braviolis?\b|\bpasta\b|\bnoodles?\b/], ['semoule', /\bsemoule\b|\bcouscous\b|\btaboule\b|\bpolenta\b/], ['quinoa', /\bquinoa\b|\bboulgour\b|\bepeautre\b|\bmillet\b|\bsarrasin\b/],
  ['pane', /\bpanee?s?\b|\bnuggets?\b|\bcordons? bleus?\b/], ['saumon', /\bsaumon\b|\btruite\b|\bsalmon\b/], ['crevettes', /\bcrevettes?\b|\bgambas\b|\bfruits de mer\b|\bsurimi\b|\bcalamars?\b|\bmoules\b|\bhuitres\b|\bshrimps?\b/], ['thon', /\bthon\b|\bsardines?\b|\bmaquereaux?\b|\btuna\b/], ['poisson', /\bcabillaud\b|\bcolin\b|\bmerlu\b|\blieu\b|\bsole\b|\bdorade\b|\bpoissons?\b|\bmorue\b|\bhareng\b|\bfish\b/],
  ['jambon', /\bjambons?( blanc| cru)?\b|\bblanc de dinde \(tranches\)|\bbacon\b|\blardons?\b|\bsaucissons?\b|\bcharcuterie\b|\bham\b/], ['saucisse', /\bsaucisses?\b|\bchipolatas?\b|\bmerguez\b|\bboudins?\b|\bknackis?\b/], ['steak', /\bsteaks? haches?\b|\bviande hachee\b|\bboulettes?\b/], ['poulet', /\bpoulets?\b|\bdinde\b|\bvolailles?\b|\bchicken\b|\bturkey\b|\bpintade\b/],
  ['viande', /\bsteaks?\b|\bboeuf\b|\bveau\b|\bporc\b|\bagneau\b|\bcanard\b|\bgigot\b|\bentrecotes?\b|\brotis?\b|\bviandes?\b|\bfoies?\b|\bbavette\b|\bmagret\b|\bbeef\b|\bpork\b|\blamb\b/], ['tofu', /\btofu\b|\btempeh\b|\bseitan\b/], ['oeufs', /\boeufs?\b|\bomelettes?\b|\beggs?\b/],
  ['fromage', /\bfromages? rapes?\b|\bparmesan\b/], ['feta', /\bfeta\b|\b(fromages? de )?chevre\b/], ['mozza', /\bmozzarella\b|\bburrata\b/], ['part', /\bfromages?\b|\bcomte\b|\bemmental\b|\bcamembert\b|\bgruyere\b|\braclette\b|\bbrie\b|\broquefort\b|\bcheddar\b|\bcheese\b/],
  ['brocoli', /\bbrocolis?\b|\bbroccoli\b/], ['choufleur', /\bchoux?.fleurs?\b/], ['tomates', /\btomates?\b|\btomato(es)?\b/], ['epinards', /\bepinards?\b|\bspinach\b/], ['carottes', /\bcarottes?\b|\bcarrots?\b/], ['courgette', /\bcourgettes?\b|\baubergines?\b/], ['concombre', /\bconcombres?\b|\bradis\b|\bcornichons?\b/], ['champignons', /\bchampignons?\b|\bmushrooms?\b/], ['mais', /\bmais\b/], ['avocat', /\bavocats?\b|\bavocado\b/], ['salade', /\bsalades?( verte| composee)?\b|\blaitue\b|\broquette\b|\bcrudites\b|\bsalad\b|\bchoux?\b/], ['legumes', /\blegumes?\b|\bratatouille\b|\bpoivrons?\b|\boignons?\b|\bpoelee\b|\bvegetables\b/],
  ['secs', /\b(raisins|abricots|fruits|figues) sec(he)?s\b|\bdattes?\b|\bpruneaux?\b/], ['banane', /\bbananes?\b|\bbananas?\b/], ['myrtilles', /\bmyrtilles?\b|\bcassis\b|\bmures\b|\bblueberr\w+\b/], ['fraises', /\bfraises?\b|\bframboises?\b|\bcerises?\b|\bfruits rouges\b|\bberries\b/], ['kiwi', /\bkiwis?\b/], ['orange', /\boranges?\b|\bclementines?\b|\bmandarines?\b|\bpamplemousses?\b/], ['ananas', /\bananas\b|\bmangues?\b|\bmelon\b|\bpasteque\b/], ['raisin', /\braisins?\b|\bgrapes?\b/], ['poire', /\bpoires?\b|\bpears?\b/], ['pomme', /\bpommes?\b|\bpeches?\b|\bnectarines?\b|\babricots?\b|\bprunes?\b|\bapples?\b/], ['fraises', /\bfruits?\b/],
  ['choco', /\bchocolat( noir| au lait| blanc)?\b|\bchocolate\b/], ['amandes', /\bamandes?\b|\bnoix\b|\bnoisettes?\b|\bcacahuetes?\b|\bpistaches?\b|\bcajou\b|\bgraines?\b|\boleagineux\b|\bnuts?\b|\balmonds?\b/], ['confiture', /\bconfitures?\b|\bjam\b/], ['miel', /\bmiel\b|\bsirop\b|\bhoney\b/], ['crepe', /\bcrepes?\b|\bpancakes?\b|\bgaufres?\b|\bblinis?\b/],
  ['muesli', /\bmueslis?\b|\bgranola\b/], ['flocons', /\bflocons\b|\bporridge\b|\bovernight\b|\boat(meal|s)?\b|\bavoine\b/], ['cereales', /\bcereales?\b|\bcorn.?flakes\b|\bcereal\b/], ['creme', /\bcremes?\b|\bcream\b/], ['beurre', /\bbeurre\b|\bmargarine\b|\bbutter\b/], ['lait', /\blait\b|\bmilk\b/], ['sauce', /\bsauces?\b/],
];
const SEEN = new Map<string, string[]>();
/** Les images d'un aliment ou d'un plat (quatre au plus). Vide : rien de reconnu. */
export function picsOf(name: string): string[] {
  let L = SEEN.get(name); if (L) return L;
  let f = fold(name).replace(/œ/g, 'oe').replace(/[’'+-]/g, ' ').replace(/\s+/g, ' ').trim(); const w = WHOLE.find(([, r]) => r.test(f));
  if (w) L = w[0]; else { L = []; for (const [k, r] of PARTS) if (L.length < 4 && r.test(f)) { f = f.replace(new RegExp(r.source, 'g'), ' '); if (!L.includes(k)) L.push(k); } }
  SEEN.set(name, L); return L;
}
/** L'image d'une pastille ou d'une tuile : la première. */
export const picOf = (name: string) => picsOf(name)[0] || 'mijote';

const set = (s: string) => new Set(s.split(' '));
const DRINK = set('lait jus soda eau vin shake cafe cafelait the'), POT = set('pot potchoco potfruit glace'), WHOLEF = set('pomme poire orange'), CEREAL = set('flocons cereales muesli');
const STARCH = set('riz pates semoule quinoa puree frites pdt lentilles poischiches haricotsrouges'), MEAT = set('viande poulet steak jambon saucisse saumon poisson thon pane crevettes tofu oeufs'), DISH = set('pizza burger sushi wrap gratin quiche mijote');
const TOP = set('sauce fromage beurre creme mayo pesto'), SPREAD = set('beurre confiture miel cacahuete creme mayo'), SWEET = set('banane myrtilles fraises kiwi ananas raisin pomme poire orange amandes secs choco miel confiture cacahuete');
/** Une boisson : elle se pose à côté du plat. */
export const isDrink = (name: string) => DRINK.has(picOf(name));
/** Famille d'une image, pour les repères de quantité. */
export const picKind = (k: string) => (DRINK.has(k) || k === 'soupe' ? 'drink' : STARCH.has(k) && k !== 'frites' ? 'starch' : MEAT.has(k) ? 'meat' : k === 'huile' || k === 'beurre' ? 'fat' : TOP.has(k) || SPREAD.has(k) ? 'spoon' : k === 'amandes' || k === 'secs' ? 'nuts' : /^(brocoli|choufleur|tomates|epinards|carottes|courgette|concombre|champignons|mais|salade|legumes|haricots|petitspois)$/.test(k) ? 'veg' : '');

const PORTION = new Map<string, number>(BASE.map((b) => [b[0], b[5]]));
export interface Bite { n: string; g?: number; q?: number }
type Bit = { k: string; r: number };
type Put = [string, number, number, number, number];   // image, x, y, taille, hauteur
const SPOTS: [number, number, number][][] = [[], [[0, 0, 1.36]], [[-.40, .16, 1], [.44, .06, 1.02]], [[-.40, .16, .95], [.44, .14, 1.02], [.06, -.50, .86]], [[-.44, .28, .86], [.44, .26, .9], [-.36, -.42, .8], [.44, -.42, .78]],
  [[-.54, .22, .76], [.54, .18, .78], [0, .44, .74], [-.32, -.44, .74], [.36, -.46, .74]], [[-.58, .16, .7], [.58, .14, .72], [0, .46, .7], [-.44, -.42, .68], [.46, -.44, .68], [0, -.10, .68]]];
/** Sur un bol : un seul fruit au milieu, deux face à face, plusieurs en couronne. */
const BOWL: [number, number, number][][] = [[], [[0, .02, 1.3]], [[-.24, .16, 1.14], [.30, -.22, 1.04]], [[-.12, .26, 1.1], [.38, -.12, .96], [-.28, -.32, .94], [.16, -.52, .74], [.48, .34, .7]]];
/** Aliments dressés (docs/3d/repas/dresse.py) : « riz-g » couvre la moitié gauche de l'assiette, « brocoli-d » la droite, « riz-p » tout le creux. Toutes ces images se posent au même endroit. */
export const DRESSED: Record<'g' | 'd' | 'p', Set<string>> = { g: set('riz pates semoule quinoa puree frites pdt lentilles poischiches haricotsrouges brocoli choufleur tomates epinards carottes courgette concombre champignons mais salade legumes haricots petitspois'), d: set('brocoli choufleur tomates epinards carottes courgette concombre champignons mais salade legumes haricots petitspois'), p: set('riz pates semoule quinoa puree frites pdt lentilles poischiches haricotsrouges salade') };
const BREAD = set('pain brioche crepe croissant biscuit');
const part = (b: Bit, z: 'g' | 'd' | 'p'): Put => { const s = Math.max(.88, Math.min(1.07, grow(b.r))), c = z === 'g' ? -.44 : z === 'd' ? .44 : 0; return [`${b.k}-${z}`, c * (1 - s), 0, s, 0]; };
/** Dresser comme en cuisine : le féculent d'un côté, le légume de l'autre, la viande posée devant, sur les deux ; la sauce sur le féculent ; une salade composée sur son lit de feuilles. Rend les images de l'arrière vers l'avant. Vide : rien à dresser (petit-déj, plat seul). */
function dress(all: Bit[]): Put[] | null {
  if (all.some((b) => BREAD.has(b.k)) || all.length > 8) return null;
  const S = all.filter((b) => STARCH.has(b.k)), M = all.filter((b) => MEAT.has(b.k) || DISH.has(b.k)), V = all.filter((b) => DRESSED.d.has(b.k)), T = all.filter((b) => TOP.has(b.k)), O = all.filter((b) => ![S, M, V, T].some((L) => L.includes(b))), at = (b: Bit, x: number, y: number, s: number, h = 0): Put => [b.k, x, y, s * grow(b.r), h];
  if (!S.length && !V.length) return null;
  const leaf = V.find((b) => b.k === 'salade');
  if (leaf && !S.length && all.length > 2) { const R = [...M, ...V.filter((b) => b !== leaf), ...O, ...T].slice(0, 6), P = SPOTS[R.length]!; return [part(leaf, 'p'), ...R.map((b, i) => at(b, P[i]![0] * .82, P[i]![1] * .82, P[i]![2] * .92, .13)).sort((a, b) => b[2] - a[2])]; }
  const base = S[0] || V[0]!, rest = [...S.slice(1), ...V].filter((b) => b !== base), solo = !rest.length && !M.length && !O.length;
  if (solo && !DRESSED.p.has(base.k)) return T.length ? [at(base, 0, 0, 1.36), ...T.slice(0, 2).map((b, i) => at(b, 0, .02, i ? .45 : .75, .24 + i * .08)), ...T.slice(2, 5).map((b, i) => at(b, [-.6, .6, 0][i]!, [-.36, -.36, .5][i]!, .5, .03))] : null;
  const L: Put[] = [part(base, solo ? 'p' : 'g')], x0 = solo ? 0 : -.46;
  T.slice(0, 2).forEach((b, i) => L.push(at(b, x0, solo ? .06 : .14, (solo ? [1.2, .66] : [.68, .42])[i]!, solo ? .16 + i * .1 : .17 + i * .08)));
  const side = rest.find((b) => DRESSED.d.has(b.k)) || rest[0], more = [...rest.filter((b) => b !== side), ...O, ...M.slice(2), ...T.slice(2)];
  if (side) L.push(DRESSED.d.has(side.k) ? part(side, 'd') : at(side, .44, .04, 1.12)); else if (!M.length && more.length) L.push(at(more.shift()!, .44, .04, 1.1));
  const big = M[0] && DISH.has(M[0].k) ? 1.12 : 1, F: [number, number, number][] = side ? (M.length > 1 ? [[-.20, -.32, .92], [.32, -.42, .88]] : [[0, -.34, 1.08]]) : M.length > 1 ? [[.44, .22, 1], [.26, -.30, 1]] : [[.38, -.06, 1.24]];
  const X: [number, number, number][] = M.length ? [[.54, -.44, .6], [-.52, -.48, .58], [.04, .46, .58], [-.66, .02, .5], [.68, .02, .5]] : [[0, -.42, .84], [.02, .44, .6], [.6, -.46, .56], [-.6, -.46, .56], [.68, .06, .5]];
  return [...L, ...[...M.slice(0, 2).map((b, i) => at(b, ...F[i]!, .05)).map((p): Put => [p[0], p[1], p[2], p[3] * big, p[4]]), ...more.slice(0, X.length).map((b, i) => at(b, ...X[i]!, .03))].sort((a, b) => b[2] - a[2])];
}
const lay = (n: Put, bowl: boolean) => { const [k, x, y, s, h] = n; if (/-[gdp]$/.test(k)) return foodPic(k, `data-z=".036" style="width:${(70 * s).toFixed(1)}%;left:${(50 + (x / 3) * 100).toFixed(1)}%;top:48.6%"`); const flat = CEREAL.has(k) || k === 'yaourt' || k === 'soupe', U = bowl ? 2.4 : 3, H = bowl ? .86 : .84, Z = bowl ? .2 : .02, z = flat ? .02 : .1 * s, up = (bowl ? .36 : .036) + h; return foodPic(k, `data-z="${+up.toFixed(3)}" style="width:${(((flat ? 1.9 : 1.5) * s) / U * 100).toFixed(1)}%;left:${(50 + (x / U) * 100).toFixed(1)}%;top:${(50 - ((y * .766 + (up + z - Z) * .643) / (U * H)) * 100).toFixed(1)}%"`); };
const draw = (L: Put[], bowl: boolean) => foodPic(bowl ? 'bol' : 'assiette', 'class="b"') + L.map((x) => lay(x, bowl)).join('');
const grow = (r: number) => Math.max(.74, Math.min(1.16, Math.cbrt(r || 1)));

/** Ce qu'il y a sur la table : l'assiette ou le bol, et ce qui se pose à côté (verre, tasse, pot, fruit entier). */
export function tableOf(items: Bite[]) {
  const M = new Map<string, number>();
  for (const x of items) { const r = x.g ? (x.g * (x.q || 1)) / (PORTION.get(x.n) || x.g) : x.q || 1, L = picsOf(x.n); for (const k of L.length ? L : ['mijote']) M.set(k, (M.get(k) || 0) + r); }
  M.delete('huile'); const all: Bit[] = [...M].map(([k, r]) => ({ k, r })), has = (k: string) => M.has(k), side: (string | Put[])[] = [];
  const cereal = all.find((b) => CEREAL.has(b.k)), sweet = all.filter((b) => SWEET.has(b.k) && !(SPREAD.has(b.k) && has('pain'))), base = cereal ? cereal.k : has('pot') && sweet.length ? 'yaourt' : '';
  let left = all.filter((b) => !DRINK.has(b.k)), bowl: Put[] | null = null;
  for (const b of all) if (DRINK.has(b.k) && !(b.k === 'lait' && cereal)) side.push(b.k);
  if (base) { const T = sweet.slice(0, 5), BOWLS = BOWL[Math.min(T.length, 3)]!; bowl = [[base, 0, 0, .98, 0], ...T.map((b, i): Put => [b.k, BOWLS[i]![0], BOWLS[i]![1], BOWLS[i]![2] * Math.min(1.05, grow(b.r)), .05]).sort((a, b) => b[2] - a[2])]; left = left.filter((b) => !CEREAL.has(b.k) && !sweet.includes(b) && !(b.k === 'pot' && base === 'yaourt')); } else if (has('soupe')) { bowl = [['soupe', 0, 0, .98, 0]]; left = left.filter((b) => b.k !== 'soupe'); }
  const apart = left.filter((b) => POT.has(b.k) || (WHOLEF.has(b.k) && left.length > 1)); left = left.filter((b) => !apart.includes(b));
  if (left.length === 1 && WHOLEF.has(left[0]!.k)) { apart.push(left[0]!); left = []; }
  for (const b of apart) side.push(b.k);
  let main: Put[] | null = bowl; const nice = left.length ? dress(left)?.map(([k, x, y, s, h]): Put => [k, x * 1.1, y * 1.1, s * 1.1, h]) : null; if (left.length && bowl) side.unshift(bowl);
  if (nice) main = nice; else if (left.length) {
    const rank = (b: Bit) => (DISH.has(b.k) || STARCH.has(b.k) ? 0 : MEAT.has(b.k) ? 1 : 2), under = left.find((b) => STARCH.has(b.k)) || null, bread = left.find((b) => b.k === 'pain' || b.k === 'brioche' || b.k === 'crepe') || null;
    const onTop = left.filter((b) => (bread && SPREAD.has(b.k)) || (under && TOP.has(b.k))), solid = left.filter((b) => !onTop.includes(b)).sort((a, b) => rank(a) - rank(b)).slice(0, 6), P = SPOTS[solid.length]!;
    main = solid.map((b, i): Put => [b.k, P[i]![0], P[i]![1], P[i]![2] * grow(b.r) * (solid.length === 1 && b.k === 'pizza' ? 1.22 : 1), 0]); const up = new Map<Bit, number>();
    for (const b of onTop) { const t = bread && SPREAD.has(b.k) ? bread : under!, i = solid.indexOf(t); if (i < 0) continue; const n = up.get(t) || 0, m = main[i]!; if (n > 1) continue; up.set(t, n + 1); main.push([b.k, m[1] + (t === bread && n ? .2 * m[3] : 0), m[2], m[3] * (t === bread ? .55 : n ? .4 : .56), (t === bread ? .07 : n ? .33 : .22) * m[3]]); }
    main.sort((a, b) => a[4] * 9 - a[2] - (b[4] * 9 - b[2]));
  }
  return { main, bowl: !!main && main === bowl, side };
}
/** v0.10.361 · Un moment pas encore noté : bol et cuillère au petit-déj, planche et couteau à la collation, assiette et couverts sinon. */
export function emptyHTML(slot: string, cls = '') {
  const [b, x] = slot === 'Petit-déj' ? [' bol', foodPic('bol', 'class="b"') + foodPic('cuillere-p', 'data-z="0" style="width:108.3%;left:50%;top:48.4%"')] : slot === 'Collation' ? ['', foodPic('planche-p', 'data-z="0" style="width:120%;left:48%;top:51%"')] : ['', draw([['couverts-p', 0, 0, 1, 0]], false)];
  return `<span class="pl${b}${cls && ` ${cls}`}" aria-hidden="true">${x}</span>`;
}
/** L'assiette dessinée. mini : une vignette, sans ce qui se pose à côté (sauf s'il n'y a que ça). */
export function plateHTML(items: Bite[], cls = '', mini = false) {
  const T = tableOf(items), W: [number, number][] = [[95, 14], [5, 14], [95, 88], [5, 88]];
  const one = (s: string | Put[], st: string) => (typeof s === 'string' ? foodPic(s, `style="${st}"`) : `<span class="pl bol" style="${st}">${draw(s, true)}</span>`);
  if (!T.main && T.side.length) { const L = T.side.slice(0, 3), n = L.length; return `<span class="pl solo ${cls}" aria-hidden="true">${L.map((s, i) => one(s, `width:${n === 1 ? 88 : n === 2 ? 62 : 52}%;left:${n === 1 ? 50 : n === 2 ? 28 + i * 44 : 20 + i * 30}%;top:50%`)).join('')}</span>`; }
  return `<span class="pl${T.bowl ? ' bol' : ''} ${cls}" aria-hidden="true">${mini ? '' : T.side.slice(0, 2).map((s, i) => one(s, `width:${typeof s === 'string' ? 46 : 42}%;left:${W[i]![0]}%;top:${W[i]![1]}%`)).join('')}${draw(T.main || [], T.bowl)}${mini ? '' : T.side.slice(2, 4).map((s, i) => one(s, `width:${typeof s === 'string' ? 46 : 42}%;left:${W[i + 2]![0]}%;top:${W[i + 2]![1]}%`)).join('')}</span>`;
}
