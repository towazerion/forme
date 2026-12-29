import { U, dec, fold } from './core.ts';
import { foodPic, picOf } from './plate.ts';
import { qtyTxt, rawOf } from './recipes.ts';
/* Stedy · aisle.ts (v0.10.363) : ce qu'on achète. Le nom et le poids au magasin (des pâtes sèches, pas des pâtes cuites), le rayon, l'image, une quantité qui se lit d'un coup d'œil.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/** Ce que la table appelle autrement qu'au magasin : [nom acheté, grammes achetés pour 1 g]. Le reste passe par rawOf (viandes, poissons, tubercules). */
const BUY: Record<string, [string, number]> = {
  'Riz cru': ['Riz', 1], 'Riz blanc': ['Riz', 1], 'Riz blanc cuit': ['Riz', .44], 'Riz complet cuit': ['Riz complet', .53], 'Pâtes crues': ['Pâtes', 1], 'Pâtes cuites': ['Pâtes', .46], 'Pâtes complètes cuites': ['Pâtes complètes', .49],
  'Œuf entier': ['Œufs', 1], 'Steak haché 15 % cuit': ['Steak haché 15 %', 1.35], 'Crevettes cuites': ['Crevettes', 1],
};
const own = (k: string) => (Object.hasOwn(BUY, k) ? BUY[k]! : null);
/** Nom au magasin et grammes à acheter, sans arrondi. */
export function buyOf(name: string, g = 1): [string, number] { const b = own(name); if (b) return [b[0], g * b[1]]; const [n, w] = rawOf(name, 1000); return [n, n === name ? g : (g * w) / 1000]; }
/** L'aliment de la table derrière un nom acheté, pour son image. */
const FROM: Record<string, string> = { 'Riz': 'Riz blanc cuit', 'Riz complet': 'Riz complet cuit', 'Pâtes': 'Pâtes cuites', 'Pâtes complètes': 'Pâtes complètes cuites', 'Œufs': 'Œuf entier', 'Semoule': 'Semoule cuite', 'Quinoa': 'Quinoa cuit', 'Boulgour': 'Boulgour cuit', 'Pommes de terre': 'Pommes de terre vapeur', 'Patate douce': 'Patate douce cuite', 'Blanc de poulet': 'Blanc de poulet cuit' };
export const buyPic = (name: string) => { const k = picOf(Object.hasOwn(FROM, name) ? FROM[name]! : name); return k ? foodPic(k) : ''; };

/* ---------- Les rayons, dans l'ordre d'un magasin ---------- */
export const AISLES = ['Fruits et légumes', 'Viandes et poissons', 'Frais', 'Épicerie', 'Plats prêts', 'Autres'];
const AT: [number, RegExp][] = [
  [4, /\b(pizzas?|lasagnes?|quiches?|burgers? classique|hachis|couscous au|sushis?|taboule|croque|cordons? bleus?|nuggets|wrap au|salade cesar|chili con|poulet curry|riz cantonais|bolognaise|carbonara|kebab|paella|omelette nature|frites|puree de (?!tomate))|^soupes?\b|\bsoupe (de|a|au|aux) /],
  [3, /\b(huile|vinaigre\w*|sauces?|ketchup|moutarde|mayonnaise|pesto|miel|confiture|sucre|farine|riz|pates?(?! brisee| feuilletee| a pizza)|semoule|couscous|spaghettis?|nouilles?|vermicelles?|noodles?|avoine|chips|crackers?|tortillas?|crepes?|biere|vin|smoothie|puree de tomates?|concentre de|quinoa|boulgour|lentilles?|pois chiches|haricots rouges|flocons|muesli|granola|corn flakes|cereales?|pain|baguette|tortilla|biscottes?|brioche|croissant|petit-beurre|cookies?|barres?|chocolat|cacao|amandes?|noix|noisettes?|cacahuetes?|pistaches?|cajou|beurre de|pate a|raisins secs|abricots secs|dattes|compote|thon|sardines?|maquereau|lait de coco|creme de coco|whey|caseine|gainer|cafe|the|eau|jus|soda|boisson|levure|bouillon|sel|poivre|epices?|curry|houmous|olives|mais|graines?|gnocchis?|proteines?|seitan|lait en poudre|pasta|rice|bread|flour|oil|sugar|honey|jam|beans|oats)\b/],
  [1, /\b(poulet|dinde|boeuf|porc|bacon|escalopes?|cotes?|thon frais|saint-jacques|moules|lapin|veau|agneau|canard|steaks?|roti|jambon|lardons?|saucisses?|saucisson|chipolatas?|merguez|saumon|cabillaud|colin|crevettes?|surimi|poissons?|viandes?|truite|chicken|turkey|beef|pork|fish|salmon|ham|meat)\b/],
  [2, /\b(laits?|yaourts?|skyr|fromages?|emmental|comte|camembert|mozzarella|feta|chevre|beurre|creme|oeufs?|blanc d'oeuf|petits?-suisses?|tofu|tempeh|riz au lait|glace|parmesan|ricotta|mascarpone|gruyere|cheddar|raclette|pate (brisee|feuilletee|a pizza)|milk|yogurts?|cheese|butter|eggs?|cream)\b/],
  [0, /\b(brocolis?|carottes?|courgettes?|epinards?|haricots verts|champignons?|poivrons?|tomates?|salade|concombre|ratatouille|petits pois|pommes?|poires?|bananes?|fraises?|kiwis?|oranges?|raisins?|clementines?|ananas|mangues?|avocats?|patates?|oignons?|ail|citrons?|melon|pasteque|peches?|abricots?|cerises?|framboises?|myrtilles?|fruits?|legumes?|chou\w*|poireaux?|betteraves?|laitue|endives?|fenouil|potimarrons?|potiron|courges?|butternut|celeri|roquette|mache|echalotes?|aubergines?|navets?|radis|persil|basilic|coriandre|menthe|gingembre|potatoes|onions?|garlic|lemons?|apples?|bananas?|tomatoes|carrots?|vegetables?)\b/],
];
/** Le rayon d'un article, écrit par l'app ou à la main. */
export function aisleOf(name: string): number {
  const f = fold(name).replace(/œ/g, 'oe'); if (/^(pommes? de terre|haricots verts|petits pois|raisin$)/.test(f)) return 0; if (/^riz au lait/.test(f)) return 2;
  if (/^(thon frais|noix de saint-jacques)/.test(f)) return 1; if (/\bblettes?\b/.test(f)) return 0;
  return AT.find(([, re]) => re.test(f))?.[0] ?? 5;
}

/** Ce qui se compte : on achète des pièces entières. */
const PIECE: Record<string, number> = { 'Œufs': 55, 'Banane': 120, 'Tortilla (wrap)': 60, 'Pomme': 150, 'Kiwi': 80, 'Avocat': 150, 'Orange': 150, 'Poire': 150, 'Clémentine': 70 };
export type ShopLine = { id: string; n: string; g?: number; u?: string; ok?: boolean; c?: number };
export function shopQty(x: ShopLine): string {
  const n = buyOf(x.n)[0], g = +(x.g || 0); if (!g) return (x.c || 0) > 1 ? `×\u00a0${x.c}` : ''; if (Object.hasOwn(PIECE, n)) return `${Math.max(1, Math.ceil(g / PIECE[n]! - .15))}`;
  return g >= 1000 && U() !== 'lb' ? `${dec(Math.round(g / 100) / 10)}\u00a0${x.u === 'ml' ? 'L' : 'kg'}` : qtyTxt(n, g).replace(/\u00a0g/, `\u00a0${x.u === 'ml' ? 'ml' : 'g'}`);
}
/** La liste rangée : [rayon, articles à prendre], sans les rayons vides. */
export function byAisle(L: ShopLine[]): [string, ShopLine[]][] { return AISLES.map((t, i): [string, ShopLine[]] => [t, L.filter((x) => aisleOf(buyOf(x.n)[0]) === i)]).filter(([, l]) => l.length); }
