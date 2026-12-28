import { plusTag, spendLink } from './plusui.ts';
import { sickOn } from './care.ts';
import { $, S, UI, actKcalOf, addDays, dk, esc, fday, fmtDate, fold, foodStatus, fromKey, kcalBaseAt, kcalGoalOf, kcalOf, mealsOf, norm, protOf, round1, save, weightStatus } from './core.ts';
import { RECIPES, contentOk, loadContent, withContent } from './content.ts';
import { cycleRedFlag } from './cycle.ts';
import { foodLow, mealSets, trayAdd, trayStart } from './foodlog.ts';
import { foodTile } from './foodobj.ts';
import { plateHTML } from './plate.ts';
import { placeObjets } from './objets.ts';
import { BASE } from './foods.ts';
import { AVOID, DIETS, DIET_TAGS, FOODS, SLOTS, SLOT_CODE, SNACKS, eats, mealListHTML, recentMeals, slotNow } from './home.ts';
import { nf, own, pl, tr } from './i18n.ts';
import { mamaKcal, mamaMode, postInfo, pregInfo } from './mama.ts';
import { merge3 } from './merge.ts';
import { addMeals, fmtQ, openMealSheet, openPortion } from './nutrition.ts';
import { GOALS, advisedNutrition, isMinor, kcalFloor, noDeficit, profileOf } from './plan.ts';
import { plusAsk, plusOn } from './plus.ts';
import { forme, mineRecs, openShop, perPortion, recOf, recOpen, recPlate, recPreg, shopMove, type Rec } from './recipes.ts';
import { render } from './render.ts';
import { buzz, closeSheet, ic, showSheet, srSay, toast } from './ui.ts';
/* Stedy · menu.ts (v0.10.311) : deux fonctions de repas de Stedy+.
   A. « Que manger maintenant ? » (lf-) : des idées qui tombent juste dans les calories et les protéines qu'il reste aujourd'hui.
      Sans Stedy+ : la première idée, entière et ajoutable ; les autres par leur nom.
   B. « Menu de la semaine » (wm-) : 7 jours de repas selon l'objectif, le régime et les allergies ; un dîner sur deux est cuisiné pour le lendemain midi.
      Sans Stedy+ : la journée d'aujourd'hui, entière et ajoutable. Un menu déjà fait reste lisible et utilisable après l'arrêt.
   Règles, sur tous les chemins : `wmFits` est la seule porte d'entrée d'une recette (régime, allergies, grossesse, moins de 18 ans) ; le contenu d'un plat
   perso qu'on ne connaît pas n'est jamais proposé à qui a un régime ou une allergie ; `wmGoal` ne descend jamais sous le plancher ; aucun texte ne dit de ne pas manger.
   S.menu = { s : premier jour, g : date de création, at : dernier changement (fusion), d : { jour : { P | D | C | S : [recette, portions] } }, sh : les repas déjà partis dans la liste de courses, même forme que d }.
   Tout se calcule sur le téléphone, rien n'est envoyé. */

type Code = 'P' | 'D' | 'C' | 'S';
export type WeekMenu = { s: string; g: number; at: number; d: Record<string, Partial<Record<Code, [string, number]>>>; sh?: WeekMenu['d'] };
const CODES: Code[] = ['P', 'D', 'C', 'S'], SLOT: Record<Code, string> = { P: 'Petit-déj', D: 'Déjeuner', C: 'Collation', S: 'Dîner' };
/** Part de la journée de chaque repas. */
const SHARE: Record<Code, number> = { P: 0.24, D: 0.33, C: 0.11, S: 0.32 };

/* ---------- Repas simples : ils complètent les recettes (petit-déjeuner sans gluten et sans lait, déjeuner en dix minutes) ----------
   Mêmes champs que recipedata.ts ; les étiquettes se lisent dans les ingrédients (wmTags). */
const EASY0: { id: string; name: string; slots: string; min: number; n: number; ing: [string, number][]; steps: string[] }[] = [
  { id: 'e-tartines', name: 'Tartines beurre et confiture, yaourt', slots: 'P', min: 5, n: 1, ing: [['Pain complet', 80], ['Beurre', 10], ['Confiture', 20], ['Yaourt nature', 125]], steps: [] },
  { id: 'e-fb-flocons', name: 'Fromage blanc, flocons et banane', slots: 'PC', min: 3, n: 1, ing: [['Fromage blanc 3 %', 200], ['Flocons d\'avoine', 40], ['Banane', 120]], steps: [] },
  { id: 'e-oeufs-pain', name: 'Œufs brouillés, pain et pomme', slots: 'P', min: 8, n: 1, ing: [['Œuf entier', 110], ['Pain complet', 60], ['Pomme', 150]], steps: ['Bats les œufs, puis remue-les à feu doux 3 à 4 minutes, jusqu\'à ce qu\'ils soient bien pris.'] },
  { id: 'e-riz-soja', name: 'Riz au soja et banane', slots: 'P', min: 20, n: 1, ing: [['Riz cru', 50], ['Boisson au soja', 250], ['Banane', 120]], steps: ['Fais cuire le riz dans la boisson au soja à feu doux, 18 minutes, en remuant.', 'Ajoute la banane en rondelles.'] },
  { id: 'e-quinoa-pomme', name: 'Quinoa du matin à la pomme', slots: 'P', min: 5, n: 1, ing: [['Quinoa cuit', 150], ['Boisson au soja', 200], ['Pomme', 150], ['Raisins secs', 15]], steps: ['Fais chauffer le quinoa déjà cuit avec la boisson au soja 3 minutes.', 'Ajoute la pomme en dés et les raisins secs.'] },
  { id: 'e-smoothie-soja', name: 'Smoothie soja, banane et fraises', slots: 'PC', min: 4, n: 1, ing: [['Boisson au soja', 300], ['Banane', 120], ['Fraises', 100]], steps: [] },
  { id: 'e-patate-banane', name: 'Patate douce écrasée à la banane', slots: 'P', min: 10, n: 1, ing: [['Patate douce cuite', 250], ['Banane', 120], ['Boisson au soja', 150]], steps: ['Cuis la patate douce en dés 8 minutes au micro-ondes, avec un peu d\'eau.', 'Écrase-la avec la banane et la boisson au soja.'] },
  { id: 'e-tofu-pdt', name: 'Tofu brouillé, pommes de terre et épinards', slots: 'P', min: 12, n: 1, ing: [['Tofu', 180], ['Pommes de terre vapeur', 150], ['Épinards', 80], ['Huile d\'olive', 5]], steps: ['Cuis les pommes de terre en dés 6 minutes au micro-ondes.', 'Fais dorer le tofu émietté 5 minutes, puis ajoute les épinards et les pommes de terre.'] },
  { id: 'e-tofu-pois-chiches', name: 'Tofu, pois chiches et brocoli', slots: 'DS', min: 15, n: 1, ing: [['Tofu', 180], ['Pois chiches cuits', 150], ['Brocoli', 200], ['Huile d\'olive', 5]], steps: ['Cuis le brocoli 6 minutes à la vapeur ou à l\'eau.', 'Fais dorer le tofu en dés et les pois chiches 8 minutes, puis mélange.'] },
  { id: 'e-poulet-riz', name: 'Poulet, riz et haricots verts', slots: 'DS', min: 20, n: 1, ing: [['Blanc de poulet cuit', 140], ['Riz cru', 70], ['Haricots verts', 200], ['Huile d\'olive', 8]], steps: ['Fais cuire le riz et les haricots verts à l\'eau.', 'Cuis le poulet à la poêle 12 minutes, jusqu\'à ce qu\'il n\'y ait plus de rose.'] },
  { id: 'e-boeuf-pates', name: 'Steak haché, pâtes et brocoli', slots: 'DS', min: 15, n: 1, ing: [['Steak haché 5 % cuit', 110], ['Pâtes crues', 80], ['Brocoli', 200], ['Huile d\'olive', 6]], steps: ['Fais cuire les pâtes, avec le brocoli les 5 dernières minutes.', 'Cuis le steak haché à la poêle, sans laisser de rose au milieu.'] },
  { id: 'e-omelette-pdt', name: 'Omelette, pommes de terre et salade', slots: 'DS', min: 15, n: 1, ing: [['Œuf entier', 165], ['Pommes de terre vapeur', 250], ['Salade verte', 60], ['Huile d\'olive', 8]], steps: ['Cuis les pommes de terre en dés 8 minutes au micro-ondes, puis 3 minutes à la poêle.', 'Verse les œufs battus et laisse bien prendre.'] },
  { id: 'e-dinde-semoule', name: 'Dinde, semoule et ratatouille', slots: 'DS', min: 12, n: 1, ing: [['Escalope de dinde cuite', 140], ['Semoule cuite', 180], ['Ratatouille', 250], ['Huile d\'olive', 5]], steps: ['Cuis l\'escalope à la poêle 5 minutes par face, sans laisser de rose.', 'Verse l\'eau bouillante sur la semoule, couvre 5 minutes et réchauffe la ratatouille.'] },
  { id: 'e-tofu-riz', name: 'Tofu, riz et courgettes', slots: 'DS', min: 20, n: 1, ing: [['Tofu', 180], ['Riz cru', 70], ['Courgette', 250], ['Huile d\'olive', 6]], steps: ['Fais cuire le riz.', 'Fais dorer le tofu en dés 6 minutes, puis les courgettes 8 minutes.'] },
  { id: 'e-lentilles-oeufs', name: 'Lentilles, œufs durs et carottes', slots: 'DS', min: 12, n: 1, ing: [['Lentilles cuites', 220], ['Œuf entier', 110], ['Carottes', 120], ['Huile d\'olive', 6]], steps: ['Fais cuire les œufs durs : 10 minutes dans l\'eau bouillante.', 'Mélange les lentilles, les carottes râpées et l\'huile.'] },
  { id: 'e-soupe-lentilles', name: 'Soupe minute courgettes et lentilles', slots: 'S', min: 15, n: 1, ing: [['Courgette', 250], ['Carottes', 100], ['Lentilles cuites', 130], ['Huile d\'olive', 5]], steps: ['Fais cuire les courgettes et les carottes 10 minutes dans un peu d\'eau.', 'Ajoute les lentilles et mixe.'] },
  { id: 'e-yaourt-pomme', name: 'Yaourt et pomme', slots: 'C', min: 1, n: 1, ing: [['Yaourt nature', 125], ['Pomme', 150]], steps: [] },
  { id: 'e-skyr-fraises', name: 'Skyr et fraises', slots: 'C', min: 2, n: 1, ing: [['Skyr', 150], ['Fraises', 150]], steps: [] },
  { id: 'e-fb-kiwi', name: 'Fromage blanc et kiwi', slots: 'C', min: 2, n: 1, ing: [['Fromage blanc 0 %', 200], ['Kiwi', 80]], steps: [] },
  { id: 'e-pomme-amandes', name: 'Pomme et amandes', slots: 'C', min: 1, n: 1, ing: [['Pomme', 150], ['Amandes', 20]], steps: [] },
  { id: 'e-banane-abricots', name: 'Banane et abricots secs', slots: 'C', min: 1, n: 1, ing: [['Banane', 120], ['Abricots secs', 30]], steps: [] },
  { id: 'e-compote-soja', name: 'Boisson au soja et compote', slots: 'C', min: 1, n: 1, ing: [['Boisson au soja', 250], ['Compote', 100]], steps: [] },
  { id: 'e-oeuf-pain', name: 'Œuf dur, pain et tomate', slots: 'C', min: 10, n: 1, ing: [['Œuf entier', 55], ['Pain complet', 40], ['Tomate', 120]], steps: ['Fais cuire l\'œuf dur : 10 minutes dans l\'eau bouillante.'] },
];
export const wmEasy = (): Rec[] => EASY0.map((r) => ({ ...forme(r), tags: '' }));
/** Un repas simple par son identifiant (recipes.ts › recOf) : la fiche, la portion et les courses marchent comme pour une recette. */
export const easyOf = (id: string): Rec | null => { const r = EASY0.find((x) => x.id === id); return r ? { ...forme(r), tags: '' } : null; };

/* ---------- Ce qu'il y a dedans ---------- */
/** Aliments de la table courante (foods.ts) : m viande, k porc, f poisson et fruits de mer, d produit laitier, e œuf, g gluten, n fruits à coque ou arachide, h miel (végan).
    Un aliment de la table absent d'ici ne contient rien de tout ça. Un test compare avec les étiquettes des recettes. */
const HAS: Record<string, string> = Object.fromEntries((`m:Blanc de poulet cuit|Cuisse de poulet cuite|Poulet rôti avec peau|Escalope de dinde cuite|Steak haché 5 % cuit|Steak haché 15 % cuit|Steak de bœuf cuit|Rôti de bœuf|Blanc de dinde (tranches)|Chili con carne
mk:Filet mignon de porc cuit|Côte de porc cuite|Jambon blanc|Jambon cru|Lardons|Saucisse de Strasbourg|Chipolata cuite|Saucisson sec
mg:Merguez cuite|Couscous au poulet|Pâtes bolognaise
meg:Nuggets de poulet
mdeg:Wrap au poulet
mkdeg:Cordon bleu|Lasagnes|Quiche lorraine|Pâtes carbonara
mkdg:Croque-monsieur
mkeg:Riz cantonais
mdg:Burger classique|Kebab
md:Hachis parmentier|Poulet curry et riz
mfdeg:Salade César
f:Saumon cuit|Saumon fumé|Thon au naturel (boîte)|Thon à l'huile égoutté|Cabillaud cuit|Crevettes cuites|Sardines à l'huile|Maquereau
fg:Colin pané|Sushis
feg:Surimi
e:Œuf entier|Blanc d'œuf|Omelette nature|Mayonnaise
d:Purée de pommes de terre|Lait demi-écrémé|Lait entier|Lait écrémé|Yaourt nature|Yaourt à la grecque|Skyr|Fromage blanc 3 %|Fromage blanc 0 %|Petit-suisse|Emmental|Comté|Camembert|Mozzarella|Feta|Fromage de chèvre|Fromage râpé|Beurre|Crème fraîche|Whey (poudre)|Caséine (poudre)|Gainer (poudre)|Riz au lait|Crème dessert|Chocolat chaud
de:Glace à la vanille
dn:Pesto|Chocolat au lait|Pâte à tartiner noisette
dg:Pizza margherita|Petit-beurre
deg:Croissant|Pain au chocolat|Brioche|Crêpe nature
degn:Cookie
dgn:Céréales chocolatées|Barre de céréales|Barre protéinée
gn:Muesli|Granola
eg:Gnocchis cuits
g:Pâtes cuites|Pâtes complètes cuites|Pâtes crues|Semoule cuite|Boulgour cuit|Seitan|Flocons d'avoine|Corn flakes|Baguette|Pain complet|Pain aux céréales|Pain de mie|Pain de mie complet|Biscottes|Tortilla (wrap)|Pain à burger|Taboulé
n:Amandes|Noix|Noix de cajou|Cacahuètes|Pistaches|Noisettes|Beurre de cacahuète
h:Miel`).split('\n').flatMap((l) => { const [t, L] = l.split(/:(.*)/); return L.split('|').map((n) => [n, t]); }));
let PLAIN: Set<string> | null = null;   // rempli au premier usage : au chargement, FOODS (home.ts) n'existe pas encore
const plain = (n: string) => (PLAIN ||= new Set<string>([...BASE.map((b) => b[0]), ...FOODS.map((f) => f[0]), ...SNACKS.map((s) => s.n)])).has(n);
/** Étiquettes d'un aliment ou d'un plat par son nom ; null : on ne sait pas ce qu'il contient. */
export function wmTags(name: string): string | null {
  const t = own(HAS, name) ?? own(DIET_TAGS, name); if (t != null) return t;
  if (plain(name)) return '';
  const r = RECIPES.find((x) => x.name === name || tr(x.name) === name) || EASY0.find((x) => x.name === name || tr(x.name) === name);
  return r ? recTags(forme(r)) : null;
}
/** Recette perso : ce que disent son nom et ses étapes compte aussi (« arrose de sauce soja », « ajoute la crème »). Large exprès : au moindre doute, le plat n'est pas proposé à qui l'évite ; il reste dans Recettes. */
const PLANT = /\b(lait|creme|yaourt|boisson|fromage) (de |d'|au |a la |a l'|aux |vegetale? )?(coco|soja|amandes?|avoine|riz|noisettes?|cajou)\b|\b(coconut|soy|almond|oat|rice|cashew) (milk|cream|yogurt|drink|butter)\b|\bbeurres? (de |d')?(cacahuetes?|cacao|amandes?|cajou)\b|\bpeanut butter\b|\b\w+ (vegan|vegane|vegetal|vegetale|vegetaux|vegetales)\b|\b(vegan|plant-based) \w+/g;
const SAYS: [string, RegExp][] = [
  ['g', /\b(sauce soja|soja sucree|soy sauce|shoyu|teriyaki|farine|flour|chapelure|panure|panko|breadcrumbs?|pains?|bread|toasts?|baguette|brioche|pates?|pasta|spaghettis?|lasagnes?|nouilles?|noodles?|semoule|couscous|boulgour|bulgur|ble|wheat|seitan|bouillon|stock cube|broth|bieres?|beer|biscuits?|cookies?|tortillas?|wraps?|gnocchis?|avoine|oats?|orge|barley|seigle|rye|croutons?|muesli|granola|crepes?|pancakes?)\b/],
  ['d', /\b(lait|milk|cremes?|cream|beurre|butter|fromages?|cheese|yaourts?|yogh?urts?|parmesan|mozzarella|feta|skyr|whey|mascarpone|ricotta|emmental|comte|gruyere|chevre|camembert|roquefort|raclette|reblochon|cheddar|halloumi|burrata|bechamel|ghee|kefir|petits?-suisses?)\b/],
  ['e', /\b(oeufs?|eggs?|mayonnaise|mayo|omelettes?|meringues?)\b/],
  ['n', /\b(noix(?! de (coco|muscade|beurre))|noisettes?|amandes?|cacahuetes?|arachides?|cajou|pistaches?|pecan|macadamia|pesto|pralin\w*|pate a tartiner|nutella|frangipane|nougat|nuts?|walnuts?|almonds?|hazelnuts?|peanuts?|cashews?|pistachios?)\b/],
  ['m', /\b(poulet|poule|volaille|dinde|boeuf|steaks?|veau|agneau|canard|lapin|viandes?|magret|gesiers?|merguez|foie|chicken|turkey|beef|lamb|veal|duck|meat)\b/],
  ['mk', /\b(porc|jambon|lardons?|saucisses?|saucissons?|chorizo|bacon|chipolatas?|pancetta|guanciale|prosciutto|speck|coppa|rillettes|boudin|pork|ham|sausages?)\b/],
  ['f', /\b(poissons?|saumon|thon|cabillaud|colin|truite|crevettes?|gambas|sardines?|maquereaux?|anchois|nuoc[- ]mam|moules|huitres?|crabe|calamars?|surimi|fish|salmon|tuna|cod|shrimps?|prawns?|anchov(y|ies)|mussels?|crab)\b/],
];
const saidIn = (r: Rec) => fold([r.name, ...r.steps].join(' . '));
const textTags = (t: string) => { const x = t.replace(PLANT, ' '); return SAYS.filter(([k, re]) => re.test(k === 'g' || k === 'n' ? t : x)).map(([k]) => k).join(''); };
/** Étiquettes d'une recette : celles de ses ingrédients, plus les siennes (sauce soja, bouillon des étapes ; pour une recette perso, ce que dit son texte). null : un ingrédient inconnu (recette perso). */
export function recTags(r: Rec): string | null {
  let out = (r.tags || '') + (r.mine ? textTags(saidIn(r)) : ''); for (const [n] of r.ing) { const t = own(HAS, n) ?? own(DIET_TAGS, n) ?? (plain(n) ? '' : null); if (t == null) return null; out += t; }
  return [...new Set(out)].join('');
}
/** Jamais proposé d'office : alcool, sodas, cafés, et ce qui n'est pas un repas à lui seul. */
const ALCOHOL = /\b(biere|vin|champagne|whisky|vodka|rhum|cocktail|alcool\w*|cidre|pastis|liqueur|aperitif|beer|wine)\b/;
const NEVER = /\b(cola|coke|soda|limonade|energisante|cafe|coffee|the|tea|eau|water|huile|oil|sucre|sugar|ketchup|mayonnaise|vinaigrette|moutarde|sauce tomate)\b|^beurre$/;
/** Enceinte (Santé.fr, mêmes repères que mamaFoodTips et recPreg) : charcuterie, poisson fumé ou cru, thon, fromages à croûte, foie, œufs crus (carbonara comprise), rôti de bœuf servi rosé. */
const PREG_NO = /jambon|tranches|saucisson|fume|surimi|thon|camembert|chevre|sushi|foie|boudin|rillette|pate\b|huitre|moule|cesar|mayonnaise|tartare|carpaccio|carbonara|roti de boeuf|roast beef|cordon bleu/;
/** Dans le texte d'une recette perso : ce qui reste cru ou coulant. */
const PREG_RAW = /\b(crue?s?|raw|a la coque|mollets?|coulants?|rosee?s?|saignante?s?|mi-cuit|tartare|carpaccio|carbonara|mayonnaise|mousse au chocolat|tiramisu|lait cru|alcool|vin (blanc|rouge)|rhum|biere)\b/;
/** Poudres protéinées : pas proposées enceinte, en allaitant ni avant 18 ans (pas de complément sans avis médical). */
const POWDER = /whey|caseine|gainer|poudre|protein powder|barre proteinee/;
const vegan = () => S.settings.diet === 'vegan';
const strict = () => (!!S.settings.diet && S.settings.diet !== 'all') || (S.settings.avoid || []).length > 0 || !!pregInfo();
const nursing = () => (postInfo() as any)?.breast === true;
const okNames = (names: string[]) => {
  const F = names.map((n) => fold(n));
  if (vegan() && F.some((n) => /\b(miel|honey)\b/.test(n))) return false;
  if ((pregInfo() || nursing() || isMinor(profileOf())) && F.some((n) => POWDER.test(n))) return false;
  return !(pregInfo() && F.some((n) => PREG_NO.test(n)));
};
/** La seule porte : cette recette convient-elle à cette personne, aujourd'hui ? */
export function wmFits(r: Rec): boolean {
  const t = recTags(r); if (t == null ? strict() : !eats(t)) return false;
  if (!okNames([r.name, ...r.ing.map((x) => x[0])])) return false;
  if (r.mine && ((vegan() && /\b(miel|honey)\b/.test(saidIn(r))) || (pregInfo() && PREG_RAW.test(saidIn(r))))) return false;
  // enceinte : ni œufs coulants, ni charcuterie, ni thon ; le reste (bien cuire, bien laver) est rappelé sous l'idée
  return !(pregInfo() && recPreg(r).some((s) => /^(Pas de|Remplace|Jambon|Thon|Œufs)/.test(s)));
}
/** Un aliment ou un plat noté par la personne : convient-il ? Le café d'un repas type passe ; seul, il n'est pas une idée (NEVER). */
export const foodFits = (name: string) => { const t = wmTags(name); return !ALCOHOL.test(fold(name)) && (t == null ? !strict() : eats(t)) && okNames([name]) && !(vegan() && !!t?.includes('h')); };

/** v0.10.350 · Refaire son propre repas : un aliment que l'app ne connaît pas passe, le reste suit la même règle que les idées. */
export const againFits = (name: string) => (wmTags(name) == null && !PREG_CARE.test(name) ? okNames([name]) : foodFits(name) && !(pregInfo() && PREG_CARE.test(name)));
/** Enceinte : bon seulement sous condition (crevettes à cuire soi-même, lait pasteurisé), donc jamais proposé sans explication. */
export const PREG_CARE = /^(Crevettes|Feta|Mozzarella|Camembert|Fromage de chèvre|Fromage râpé)/;
/** Enceinte : ce qu'il faut savoir d'un aliment noté tel quel (fromage au lait pasteurisé, bœuf bien cuit), comme sur une recette. */
const foodNote = (names: string[]) => (pregInfo() ? recPreg({ id: '', name: '', n: 1, steps: [], ing: names.map((n) => [n]) }).map((x) => tr(x)).join(' ') : '');

/* ---------- L'objectif ---------- */
/** Calories et protéines visées un jour : l'objectif de la personne (grossesse et allaitement compris), jamais sous son plancher.
    Poids déjà bas, ou plus de règles depuis 3 mois : au moins ce qu'elle dépense, comme le conseil de Nutrition (nutritionAdvice), même si un ancien objectif de perte est resté.
    v0.10.313 : aujourd'hui, les sports déjà notés comptent (sport), comme l'objectif de Nutrition (kcalGoalOf), jamais au-dessus de lui ; les autres jours, on ne sait pas encore. */
export function wmGoal(d = dk(), sport = true) {
  const A: any = advisedNutrition(), k0 = mamaKcal(d) ?? kcalBaseAt(d), low = Math.max(kcalFloor() || 1200, A?.under || A?.red ? A.kcal : 0), s = sport && d === dk() ? actKcalOf(d) : 0;
  return { k: Math.max(k0 + s, low), p: +S.settings.protein > 0 ? +S.settings.protein : Math.round(Math.max(k0, low) * 0.045), s };
}
/** v0.10.313 · Protéines du jour nettement sous l'objectif (régime strict, allergies) : une idée simple qui convient, sans alarmer. Enceinte, jeune maman ou avant 18 ans : une envie, jamais un manque. */
const RICH: [string, string][] = [['Skyr', 'un skyr'], ['Lentilles cuites', 'des lentilles'], ['Tofu', 'du tofu']];
export function wmProt(p: number, goal: number): string {
  if (!(p < goal * 0.8) || sickOn()) return ''; const L = RICH.filter(([n]) => foodFits(n)).slice(0, 2).map(([, t]) => tr(t)); if (!L.length) return '';
  const x = L.length > 1 ? tr('{a} ou {b}', { a: L[0], b: L[1] }) : L[0];
  return tr(mamaMode() || isMinor(profileOf()) ? 'Encore faim ? Pense à {x} : c\'est riche en protéines.' : 'Un peu juste en protéines : ajoute {x}.', { x });
}
/** Personnes à qui on ne propose jamais un repas réduit : enceinte, jeune maman, moins de 18 ans, poids bas pour sa taille, plus de règles depuis 3 mois, ou qui mange trop peu ces jours-ci. */
export const fragile = () => !!mamaMode() || isMinor(profileOf()) || noDeficit(profileOf(), weightStatus().now) || cycleRedFlag() || !!foodLow();
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; };
const ODD: Record<string, number> = { '0.5': 0.18, 1: 0, 1.5: 0.06, 2: 0.09, 2.5: 0.2, 3: 0.24 };

/** Familles d'un plat (la principale d'abord), pour varier : bœuf ou porc, volaille, poisson, œufs, tofu, légumes secs. */
const FAM: [string, RegExp][] = [['b', /porc|Jambon|Chipolata|Lardons|Sauciss|Steak|Rôti de bœuf|Merguez/], ['f', /Saumon|Thon|Cabillaud|Crevettes|Sardines|Maquereau|Colin|Surimi/], ['v', /[Pp]oulet|[Dd]inde/], ['t', /Tofu|Tempeh|Seitan/], ['e', /Œuf/], ['l', /Lentilles|Pois chiches|Haricots rouges/]];
const famOf = (r: Rec) => FAM.filter(([, re]) => r.ing.some(([n]) => re.test(n))).map(([f]) => f).join('');
const porkCold = (r: Rec) => r.ing.some(([n]) => /Jambon|Chipolata|Lardons|Sauciss/.test(n));
interface Cand { id: string; r: Rec; v: { k: number; p: number; c: number; f: number }; fam: string; min: number; g: number; far: number }
/** Les poudres protéinées ne s'achètent pas exprès : seulement chez qui en prend déjà. */
const hasPowder = () => Array.from({ length: 60 }, (_, i) => mealsOf(addDays(dk(), -i))).some((L) => L.some((m) => POWDER.test(fold(m.name))));
/** Les recettes possibles pour un repas : celles de Stedy, les repas simples et les siennes. Tofu, tempeh et seitan : à qui ne mange pas de viande, comme dans « Ajouter un repas ». */
export function wmPool(code: Code): Cand[] {
  const mine = mineRecs().filter((r) => { const v = perPortion(r); return code === 'D' || code === 'S' ? v.k >= 300 && v.k <= 1000 : code === 'C' && v.k >= 80 && v.k <= 280; });
  const half = new Set(RECIPES.slice(Math.ceil(RECIPES.length / 2)).map((r) => r.id));   // les plus courantes sont en tête du fichier : elles passent un peu devant
  const meat = eats('m'), powder = hasPowder();
  return [...RECIPES.filter((r) => r.slots.includes(code) && !(code !== 'P' && / du matin/.test(r.name))).map(forme), ...wmEasy().filter((r) => r.slots.includes(code)), ...mine].filter((r) => recOpen(r) && wmFits(r) && (r.mine || (!(meat && famOf(r)[0] === 't') && (powder || !r.ing.some(([n]) => POWDER.test(fold(n)))))))
    .map((r) => ({ id: r.id, r, v: perPortion(r), fam: famOf(r), min: r.min || 25, g: r.ing.reduce((n, x) => n + (+x[1] || 0), 0) / Math.max(1, r.n), far: half.has(r.id) ? 1 : 0 })).filter((c) => c.v.k > 0);
}
const nameOf = (r: Rec) => (r.mine ? r.name : tr(r.name));
/** La portion qui tombe le plus près de T kcal. */
const fitQ = (k: number, T: number, max = 2) => [0.5, 1, 1.5, 2, 2.5, 3].filter((q) => q <= max).map((q) => [q, Math.abs(k * q - T) / T + ODD[q]]).sort((a, b) => a[1] - b[1])[0];
/** Un nombre ne quitte pas son unité en fin de ligne. */
const nb = (s: string) => s.replace(/([\d½]) (?=\p{L})/gu, '$1\u00a0').replace(/g prot/g, 'g\u00a0prot');
const qTxt = (q: number) => tr(q > 1 && pl(q) ? '{n} portions' : '{n} portion', { n: fmtQ(q) });

/* =========================================================
   A. Que manger maintenant ?
   ========================================================= */
export interface Idea { t: 'rec' | 'set' | 'food'; id: string; name: string; q: number; k: number; p: number; min?: number; why: string; items: any[]; note?: string }
/** Ce qu'il reste, et ce que ce repas peut peser. mode : none (rien de noté), light (il ne reste presque rien), full (pareil, chez une personne fragile : rien de « léger »), sick, ok. */
export function lfNow(slot: string, day = dk()) {
  const code = SLOT_CODE[slot] as Code, G = Math.max(kcalGoalOf(day), wmGoal(day).k), P = wmGoal(day).p, eaten = kcalOf(day), left = G - eaten, leftP = Math.max(0, P - protOf(day));
  const on = new Set(mealsOf(day).filter((m) => m.kcal > 0).map((m) => m.slot)), at = CODES.indexOf(code), sum = (L: Code[]) => L.reduce((n, c) => n + SHARE[c], 0);
  // un repas passé et pas noté a sans doute été pris : on ne propose pas de tout rattraper le soir. Jamais plus que ce qui manque à cette heure-ci : un gros déjeuner, ou un repas noté sans son moment, compte déjà
  const missed = sum(CODES.slice(0, at).filter((c) => (c !== 'C' || !eaten) && !on.has(SLOT[c]))), later = sum(CODES.slice(at + 1).filter((c) => !on.has(SLOT[c]))), part = SHARE[code] / (SHARE[code] + later), past = sum(CODES.slice(0, at)), gone = (goal: number, done: number) => Math.min(missed * goal, Math.max(0, past * goal - done));
  const had = mealsOf(day).filter((m) => m.slot === slot).reduce((n, m) => n + m.kcal, 0), more = code !== 'C' && had >= SHARE[code] * G * 0.6;   // ce repas est déjà noté : un petit plus
  const snack = code === 'C' || more, sick = !!sickOn();
  let T = (left - gone(G, eaten)) * part - (snack ? 0 : had * later / (SHARE[code] + later)), Tp = (leftP - gone(P, protOf(day))) * part;
  const lo = snack ? 140 : sick ? 250 : Math.max(300, G * (fragile() ? 0.24 : 0.14)), light = !sick && (left < G * 0.05 || T < lo * 0.75), hi = snack ? G * 0.16 : G * (sick ? 0.15 : 0.38);
  T = Math.min(hi, Math.max(lo, T)); Tp = sick ? 5 : Math.min(snack ? 25 : 55, Math.max(snack ? 5 : 15, Tp));
  return { code, snack, G, eaten, left, leftP, T: Math.round(T), Tp: Math.round(Tp), mode: sick ? 'sick' : light && !fragile() ? 'light' : light && snack ? 'full' : eaten ? 'ok' : 'none' };
}
const VEG = /Brocoli|Carottes|Courgette|Épinards|Haricots verts|Champignons|Poivron|Tomate|Salade verte|Concombre|Ratatouille|Petits pois/;
const SOFT = /Soupe|Porridge|Riz au|Yaourt|Fromage blanc|Compote|Smoothie|Lassi|Skyr|Overnight|Banane|Purée|compote|banane/;
/** 4 à 6 idées, la meilleure d'abord. n : « D'autres idées » en donne de nouvelles ; seen : celles qu'on vient de voir passent après les autres. */
export function lfIdeas(slot: string, n = 0, day = dk(), seen: string[] = []): Idea[] {
  const N = lfNow(slot, day), { T, Tp, mode, snack } = N, code: Code = snack ? 'C' : N.code, seed = `${day}${slot}${n}`;
  const had = new Set(mealsOf(day).map((m) => norm(m.name))), was = new Set(mealsOf(addDays(day, -1)).map((m) => norm(m.name)));
  const cost = (k: number, p: number, id: string, name: string) => (Math.abs(k - T) / T) * 1.6 + (Math.max(0, Tp - p) / Tp) * 0.9 + hash(seed + id) * (n ? 0.7 : 0.35) + (had.has(norm(name)) ? 0.9 : was.has(norm(name)) ? 0.25 : 0) + (seen.includes(id) ? 2 : 0);
  type C = Idea & { s: number; fam: string; whys: string[] };
  const L: C[] = [...wmPool(code), ...(mode === 'sick' && code !== 'C' ? wmPool('C').filter((c) => SOFT.test(c.r.name)) : [])].filter((c, i, a) => a.findIndex((x) => x.id === c.id) === i).map((c) => {
    const [q] = fitQ(c.v.k, T), k = Math.round(c.v.k * q), p = Math.round(c.v.p * q), name = nameOf(c.r), dens = (c.v.k / Math.max(1, c.g)) * 100;
    const s = cost(k, p, c.id, name) + ODD[q] - (c.r.mine ? 0.2 : 0) + c.far * 0.12 + (c.min > (code === 'P' || code === 'C' ? 15 : 35) ? 0.3 : 0) + (mode === 'light' ? Math.max(0, dens - 90) / 160 : 0) - (mode === 'sick' && SOFT.test(c.r.name) ? 0.8 : 0);
    const kg = c.r.ing.filter((x) => VEG.test(x[0])).reduce((a, x) => a + x[1], 0) / Math.max(1, c.r.n), notes = pregInfo() ? recPreg(c.r) : [];
    const quick = c.min <= 15 && tr('Prêt en {n} min', { n: c.min }), whys = [c.r.mine && tr('Ta recette'), mode === 'sick' && SOFT.test(c.r.name) && tr('Facile à manger'), mode === 'light' && tr('Léger, et ça cale'), mode !== 'sick' && Tp >= 20 && p >= Math.min(Tp, 35) && tr('{n} g de protéines d\'un coup', { n: p }), quick, kg >= 180 && tr('Plein de légumes'), mode !== 'sick' && Math.abs(k - T) <= T * 0.12 && tr('Tombe juste pour ce repas'), c.min <= 30 && tr('Simple à préparer'), tr('Pour changer un peu')].filter(Boolean) as string[];
    return { t: 'rec' as const, id: c.id, name, q, k, p, min: c.min, why: whys[0], whys, note: notes.map((x) => tr(x)).join(' '), items: [{ name, kcal: c.v.k, p: c.v.p, c: c.v.c, f: c.v.f, q }], s, fam: c.fam[0] || '' };
  });
  for (const x of mealSets().filter((m) => m.slot === slot && !(snack && slot !== 'Collation'))) {
    if (!x.items.every((i) => foodFits(i.n))) continue;
    const k = Math.round(x.items.reduce((a, i) => a + i.k * (i.q || 1), 0)), p = Math.round(x.items.reduce((a, i) => a + i.p * (i.q || 1), 0));
    L.push({ t: 'set', id: x.id, name: x.name, q: 1, k, p, why: tr('Ton repas type'), whys: [tr('Ton repas type')], note: foodNote(x.items.map((i) => i.n)), items: x.items.map((i) => ({ name: i.n, kcal: i.k, p: i.p, c: i.c, f: i.f, q: i.q || 1, g: i.g, u: i.u, m: i.m, pu: i.pu })), s: cost(k, p, x.id, x.name) - 0.35, fam: 'set' });
  }
  for (const m of recentMeals(40)) {
    const q = m.q || 1, k = Math.round(m.kcal * q), p = Math.round(m.p * q); if (m.count < 2 || !m.slots.has(slot) || k < 60 || NEVER.test(fold(m.name)) || !foodFits(m.name) || L.some((x) => norm(x.name) === norm(m.name))) continue;
    L.push({ t: 'food', id: norm(m.name), name: tr(m.name), q, k, p, why: tr('Tu en prends souvent'), whys: [tr('Tu en prends souvent')], note: foodNote([m.name]), items: [{ name: m.name, kcal: m.kcal, p: m.p, c: m.c, f: m.f, q, g: m.g, u: m.u, m: m.m, pu: m.pu }], s: cost(k, p, norm(m.name), m.name) - 0.3, fam: 'food' });
  }
  // la bonne taille d'abord ; s'il n'y a pas assez de choix (régime serré), on élargit
  const near = (a: number, b: number) => L.filter((x) => x.k >= T * a && x.k <= T * b); let pool = near(0.65, mode === 'light' ? 1.1 : 1.25); if (pool.filter((x) => !seen.includes(x.id)).length < 5) pool = near(0.45, 1.5); if (pool.length < 4) pool = L;
  const out: C[] = [];
  while (out.length < 5 && pool.length) {
    const s = (x: C) => x.s + out.filter((y) => y.fam && y.fam === x.fam).length * 0.45 ;
    const best = pool.reduce((a, b) => (s(b) < s(a) ? b : a)); out.push(best); pool = pool.filter((x) => x !== best);
  }
  // la raison en quelques mots : pas cinq fois la même
  const said = new Set<string>(), say = (W: string[]) => { const kind = (w: string) => w.replace(/\d+/g, '#'), w = W.find((y) => !said.has(kind(y))) || W[0]; said.add(kind(w)); return w; };
  // ce que la personne mange déjà : au moins une idée, dans les trois premières
  const usual = L.filter((x) => x.t !== 'rec' && x.k >= T * 0.45 && x.k <= T * (mode === 'light' ? 1.1 : 1.4)).sort((a, b) => a.s - b.s)[0];
  if (usual && out.length > 1 && !out.slice(0, 3).some((x) => x.t !== 'rec')) { const i = out.indexOf(usual); if (i >= 0) out.splice(i, 1); else if (out.length >= 5) out.pop(); out.splice(1, 0, usual); }
  return out.map(({ s, fam, whys, ...x }, i) => ({ ...x,
    why: i === 0 && x.t === 'rec' && mode === 'ok' && N.leftP >= 20 && x.p >= Math.min(20, N.leftP * 0.4) ? tr('Il te manque {a} g de protéines : ici, {b} g', { a: N.leftP, b: x.p }) : say(whys) }));
}
const LF = (): { slot: string; n: number; day: string; list: Idea[]; pages: string[][]; more: boolean } => UI.lf;
const lowerSlot = (s: string) => tr(s === 'Petit-déj' ? 'le petit-déj' : s === 'Collation' ? 'la collation' : s === 'Déjeuner' ? 'le déjeuner' : 'le dîner');
function lfHead(slot: string) {
  const N = lfNow(slot), stat = (b: string, u: string, s: string) => `<div class="stat"><b>${b}<small>\u00a0${u}</small></b><span>${s}</span></div>`;
  const about = tr('Pour {x} : environ {k} kcal.', { x: lowerSlot(slot), k: nf(Math.round(N.T / 50) * 50) });
  if (N.mode === 'sick') return `<p class="note info">${tr('Malade, ne te force pas : mange ce qui passe, en petites quantités, et bois souvent.')}</p>`;
  if (N.mode === 'light') return `<p class="note info">${tr('Ta journée est déjà bien remplie. Si tu as faim, mange : ces idées calent bien et restent légères.')}</p>`;
  if (N.mode === 'full') return `<p class="note info">${tr('Tes repas du jour sont bien remplis. Si tu as encore faim, mange.')}</p>`;
  if (N.mode === 'none') return `<p class="small muted lf-say">${tr('Rien de noté aujourd\'hui.')} ${about}</p>`;
  if (N.left <= 0) return `<p class="small muted lf-say">${about}</p>`;
  return `<div class="stats two">${stat(nf(N.left), 'kcal', tr('encore disponibles'))}${N.leftP ? stat(nf(N.leftP), 'g', tr('de protéines à trouver')) : stat('✓', '', tr('protéines du jour atteintes'))}</div><p class="small muted lf-say">${about}</p>`;
}
const lfSub = (x: Idea) => nb(`${x.t === 'rec' && x.q !== 1 ? `${qTxt(x.q)} · ` : ''}${nf(x.k)} kcal${x.p ? ` · ${tr('{n} g prot.', { n: x.p })}` : ''}`);
/** Ouvre la fiche : la recette, ou la quantité d'un aliment. Un repas type n'a pas de fiche. */
const lfSee = (x: Idea, i: number) => (x.t === 'rec' ? `data-action="rc-view" data-id="${esc(x.id)}" data-q="${x.q}"` : x.t === 'food' ? `data-action="lf-see" data-i="${i}"` : `data-action="lf-add" data-i="${i}"`);
/** L'image d'une idée : l'assiette de la recette ou du repas gardé, ou l'aliment. */
const ideaPic = (x: Idea) => { const r = x.t === 'rec' ? recOf(x.id) : null; return r ? recPlate(r) : plateHTML(x.items?.length ? x.items.map((i: any) => ({ n: i.name, g: i.g, q: i.q })) : [{ n: x.name }], '', true); };
function lfHTML() {
  const { slot, list, more } = LF(), [a, ...rest] = list, on = plusOn();
  if (!a) return `<p class="empty">${tr('Rien trouvé pour ton régime. Regarde les recettes, ou ajoute la tienne.')}</p><button class="tinted block" data-action="rc-open">${tr('Voir les recettes')}</button>`;
  return `<div class="chips lf-slots" role="group" aria-label="${tr('Moment')}">${SLOTS.map((s) => `<button class="chip ${s === slot ? 'on' : ''}" aria-pressed="${s === slot}" data-action="lf-slot" data-s="${s}">${tr(s)}</button>`).join('')}</div>
    ${lfHead(slot)}
    <div class="card soft lf-top">${ideaPic(a)}<span class="lf-why">${ic(a.t === 'rec' ? 'check' : 'history')}<span>${esc(nb(a.why))}</span></span><b class="lf-name">${esc(a.name)}</b>
      <span class="small muted">${a.t === 'set' ? `${esc(a.items.map((i) => tr(i.name)).join(' + '))}<br>` : ''}${a.t === 'rec' ? `${qTxt(a.q)}${a.min ? ` · ${a.min} min` : ''} · ` : ''}${tr('{n} g de protéines', { n: a.p })}</span>
      ${a.note ? `<span class="small lf-note">${ic('heart')}<span>${esc(a.note)}</span></span>` : ''}
      <button class="primary block" data-action="lf-add" data-i="0">${tr('Ajouter · {k} kcal', { k: nf(a.k) })}</button>
      ${a.t === 'rec' ? `<button class="plain block" ${lfSee(a, 0)}>${tr('Voir la recette')}</button>` : ''}</div>
    <div class="section-label lf-lbl">${tr('Autres idées')}${plusTag()}</div>
    ${rest.map((x, i) => (on ? `<div class="food-split"><button class="food-row" ${lfSee(x, i + 1)}>${ideaPic(x)}<span class="grow"><b>${esc(x.name)}</b><br><span class="small muted">${lfSub(x)}</span><br><span class="small lf-r">${esc(x.why)}</span>${x.note && x.t !== 'rec' ? `<br><span class="small muted">${esc(x.note)}</span>` : ''}</span></button><button class="icon food-plus" data-action="lf-add" data-i="${i + 1}" aria-label="${esc(tr('Ajouter {x}', { x: x.name }))}">${ic('plus')}</button></div>`
      : `<button class="food-row" data-action="lf-more"><span class="grow"><b>${esc(x.name)}</b></span>${ic('chevR', 'chev')}</button>`)).join('')}
    ${(S.settings.avoid || []).length ? `<p class="small muted wm-lbl">${tr('Vérifie toujours l\'étiquette : un plat peut contenir des traces.')}</p>` : ''}
    ${on && more ? `<button class="tinted block with-ic lf-again" data-action="lf-again">${ic('swap')}${tr('D\'autres idées')}</button>` : ''}
    <button class="snack-btn" data-action="wm-open">${ic('calendar')}<span class="grow">${tr('Menu de la semaine')}</span>${ic('chevR', 'chev')}</button>${spendLink()}`;
}
export function openLeft(slot = '', n = 0) {
  if (!contentOk) return withContent(() => openLeft(slot, n));
  const s = SLOTS.includes(slot) ? slot : new Date().getHours() < 4 ? 'Collation' : slotNow(dk());
  lfMake(s, n); UI.lfTab = false;
  $('#sheet-title').textContent = tr('Que manger maintenant ?'); $('#sheet-body').innerHTML = lfHTML(); showSheet();
}
/** La liste du moment, et celles d'avant (« D'autres idées » n'y revient pas). */
function lfMake(s: string, n = 0) {
  const F = LF(), pages = n && F?.slot === s && F.day === dk() ? F.pages.slice(0, n) : [], list = lfIdeas(s, n, dk(), pages.slice(-3).flat()), ids = list.map((x) => x.id);
  UI.lf = { slot: s, n, day: dk(), list, pages: [...pages, ids], more: lfIdeas(s, n + 1, dk(), ids).some((x) => !ids.includes(x.id)) }; UI.mealSlot = s;   // une recette ouverte d'ici s'ajoute à ce moment-là
}
/** Le chemin de tous les ajouts d'ici : un repas ordinaire dans la journée, et « Annuler ». */
function putMeal(items: any[], slot: string, name: string, day = dk(), after?: () => void) {
  const was = foodStatus(day) === 'ok', ids = addMeals(items.map((x) => ({ ...x, slot })), day, true), k = items.reduce((n, x) => n + Math.round(x.kcal * (x.q || 1)), 0);
  buzz(14); toast(!was && foodStatus(day) === 'ok' ? tr('Objectif calories atteint !') : tr('{x} : +{k} kcal', { x: name, k: nf(k) }), () => { S.meals[day] = mealsOf(day).filter((m) => !ids.includes(m.id)); save(); render(); after?.(); });
  return ids;
}
/* Dans « Ajouter un repas » (v0.10.349) : le repas du menu en première tuile, et l'onglet « Idées ». Rien pour un jour passé. */
export const lfTabOn = () => (UI.tray?.day || fday()) === dk();
/** Le repas prévu au menu, s'il n'est pas déjà mangé. */
export function wmTileHTML(slot: string) {
  if (!lfTabOn()) return ''; const c = SLOT_CODE[slot], e = contentOk ? S.menu?.d?.[dk()]?.[c] : null, r = e && recOf(e[0]), v = r && perPortion(r); if (!r || !wmFits(r) || eatenToday(r)) return '';
  return foodTile({ name: esc(nameOf(r)), sub: nb(`${tr('Au menu')} · ${qTxt(e[1])} · ${nf(Math.round(v.k * e[1]))} kcal`), pic: recPlate(r), tap: `data-action="wm-tray" data-s="${c}"`, plus: `data-action="wm-tray" data-s="${c}" aria-label="${esc(tr('Ajouter {x}', { x: nameOf(r) }))}"`, mark: nameOf(r) });
}
/** Les mêmes idées que « Que manger maintenant ? », en tuiles : la première est pour tous, les autres avec Stedy+. */
export function lfTilesHTML(slot: string, n = 0) {
  if (!contentOk) { loadContent().then(() => { const l = $('#meal-list'); if (l && UI.mealTab === 'idea') { l.innerHTML = mealListHTML($('#meal-q')?.value || ''); placeObjets(); } }).catch(() => {}); return `<p class="empty">${tr('Chargement…')}</p>`; }
  if (n || LF()?.slot !== slot || LF().day !== dk() || !UI.lfTab) lfMake(slot, n); UI.lfTab = true;
  const { list, more } = LF(), on = plusOn(), m = lfNow(slot).mode; if (!list.length) return `<p class="empty">${tr('Rien trouvé pour ton régime. Regarde les recettes, ou ajoute la tienne.')}</p>`;
  return `${['sick', 'light', 'full'].includes(m) ? lfHead(slot) : ''}${list.map((x, i) => `${i ? i === 1 ? `</div><div class="section-label lf-lbl">${tr('Autres idées')}${plusTag()}</div><div class="tiles nu-tiles">` : '' : '<div class="tiles nu-tiles">'}${foodTile({ name: esc(x.name), sub: i && !on ? '' : lfSub(x), pic: ideaPic(x), wide: !i, lock: !!i && !on, mark: x.name, tap: i && !on ? `data-action="lf-tray" data-i="${i}"` : x.t === 'set' ? `data-action="lf-tray" data-i="${i}"` : lfSee(x, i), plus: `data-action="lf-tray" data-i="${i}" aria-label="${esc(tr('Ajouter {x}', { x: x.name }))}"`, extra: x.note && (on || !i) ? `<small class="lf-note">${ic('heart')}<span>${esc(x.note)}</span></small>` : '' })}`).join('')}</div>
    ${(S.settings.avoid || []).length ? `<p class="small muted wm-lbl">${tr('Vérifie toujours l\'étiquette : un plat peut contenir des traces.')}</p>` : ''}
    ${on && more ? `<button class="tinted block with-ic lf-again" data-action="lf-again" data-t="1">${ic('swap')}${tr('D\'autres idées')}</button>` : ''}`;
}

/* =========================================================
   B. Menu de la semaine
   ========================================================= */
const entry = (e): (Cand & { q: number }) | null => { const r = e && recOf(e[0]); return r ? { id: r.id, r, v: perPortion(r), fam: famOf(r), min: r.min || 25, g: 0, far: 0, q: e[1] } : null; };
const sumOf = (L: { v: { k: number; p: number }; q: number }[]) => L.reduce((t, x) => ({ k: t.k + x.v.k * x.q, p: t.p + x.v.p * x.q }), { k: 0, p: 0 });
/** Une collation quand la journée est grosse, ou pour qui en a besoin. */
const wantsSnack = (G: { k: number }) => G.k >= 1800 || fragile() || (GOALS[S.settings.goal] || GOALS.muscle).dir > 0;
const shareOf = (c: Code, snack: boolean) => (snack ? SHARE[c] : c === 'C' ? 0 : SHARE[c] / (1 - SHARE.C));
const maxQ = (G: { k: number; s?: number }) => (G.k - (G.s || 0) > 3000 ? 3 : 2);   // v0.10.314 : l'objectif sans le sport du jour, sinon un gros vélo mettait 3 portions de pâtes au dîner
/** Les portions d'une journée, réglées ensemble : au plus près de l'objectif, jamais sous le plancher, assez de protéines, des repas équilibrés entre eux. */
export function wmTune(day: Partial<Record<Code, Cand>>, G: { k: number; p: number }, keep: Partial<Record<Code, number>> = {}) {
  const over = pregInfo() ? (r: number) => Math.max(0, r - 1.1) * 4 + Math.max(0, 0.95 - r) * 6 : (r: number) => Math.max(0, r - 1.25);   // enceinte : ses protéines, ni bien plus ni bien moins
  const cs = CODES.filter((c) => day[c]), snack = !!day.C, floor = kcalFloor() || 1200, qs = [0.5, 1, 1.5, 2, 2.5, 3].filter((q) => q <= maxQ(G)); let best: { s: number; q: number[] } = { s: Infinity, q: [] };
  const go = (i: number, q: number[], k: number, p: number, s: number) => {
    if (s >= best.s) return;
    if (i === cs.length) { const t = s + (Math.abs(k - G.k) / G.k) * (k < G.k ? 13 : 10) + (k < floor ? 5 : 0) + Math.max(0, (G.p - p) / G.p) * 2 + over(p / G.p); if (t < best.s) best = { s: t, q }; return; }
    const c = cs[i], v = day[c].v; for (const x of keep[c] ? [keep[c]] : qs) go(i + 1, [...q, x], k + v.k * x, p + v.p * x, s + ODD[x] + (Math.abs(v.k * x - shareOf(c, snack) * G.k) / G.k) * 1.5);
  };
  go(0, [], 0, 0, 0);
  return { s: best.s, q: Object.fromEntries(cs.map((c, i) => [c, best.q[i]])) as Partial<Record<Code, number>> };
}
/** Compose 7 jours à partir de `from`. Même graine, même menu : l'aperçu ne change pas d'une ouverture à l'autre. */
export function wmMake(from = dk(), seed = ''): WeekMenu | null {
  const pool = Object.fromEntries(CODES.map((c) => [c, wmPool(c)])) as Record<Code, Cand[]>; if (!pool.P.length || !pool.D.length || !pool.S.length) return null;
  const G = wmGoal(from, false), snack = wantsSnack(G) && pool.C.length > 0, T = (c: Code) => shareOf(c, snack) * G.k, preg = !!pregInfo();
  let best: { s: number; d: Record<string, Partial<Record<Code, [string, number]>>> } | null = null;
  for (let a = 0; a < 5; a++) {
    let i = 0, total = 0; const rnd = () => hash(`${from}${seed}|${a}|${i++}`), used = new Map<string, number>(), ing = new Map<string, number>(), fams: string[][] = [[], [], [], [], [], [], [], []]; let cold = 0, eggs = 0;
    const take = (c: Code, day: number, need: (x: Cand) => boolean, minMax: number, two = false) => {
      const Tc = T(c), Tp = G.p * shareOf(c, snack), main = c === 'D' || c === 'S', L = pool[c].filter(need), M = L.length ? L : pool[c], cap = (f: string) => fams.flat().filter((x) => x === f).length >= (f === 'b' ? 3 : f === 'f' ? (preg ? 2 : 3) : 5);
      const s = (x: Cand) => { const [q, off] = fitQ(x.v.k, Tc, maxQ(G)); return off * 1.2 + (Math.max(0, Tp - x.v.p * q) / Tp) * 0.9 + (preg ? Math.max(0, x.v.p * q / Tp - 1.2) * 2 : Math.max(0, x.v.p * q / Tp - 1.3) * 0.5) + rnd() * 0.6 + (used.get(x.id) || 0) * 1.6 + Math.max(0, x.min - minMax) / 40 - (x.r.mine ? 0.25 : 0) + x.far * 0.2 + x.r.ing.filter(([n]) => !ing.has(n)).length * 0.05
        + (main ? [...x.fam].reduce((n, f) => n + (fams[day].includes(f) ? 0.5 : 0) + (day && fams[day - 1].includes(f) ? 0.2 : 0) + (cap(f) ? 1.2 : 0), 0) + (porkCold(x.r) && cold ? 1.2 : 0) : x.fam.includes('e') ? 0.25 + eggs * 0.7 : 0); };
      let b = M[0], bs = Infinity; for (const x of M) { const v = s(x); if (v < bs) { bs = v; b = x; } }
      used.set(b.id, (used.get(b.id) || 0) + 1); for (const [n] of b.r.ing) ing.set(n, 1); if (main) { fams[day].push(...b.fam); if (two) fams[day + 1]?.push(...b.fam); if (porkCold(b.r)) cold++; } else if (b.fam.includes('e')) eggs++; total += bs; return b;
    };
    const we = (d: number) => [0, 6].includes(fromKey(addDays(from, d)).getDay()), d: Partial<Record<Code, Cand>>[] = Array.from({ length: 7 }, () => ({}));
    const B = [0, 1, 2].map((x) => take('P', x, () => true, 12)), Cs = snack ? [0, 1, 2].map((x) => take('C', x, () => true, 12)) : [];
    for (let x = 0; x < 7; x++) {
      // un soir sur deux, on cuisine pour le lendemain midi : moins de cuisine, moins de courses
      if (!d[x].D) d[x].D = take('D', x, () => true, we(x) ? 45 : 18);
      const two = x % 2 === 0 && x < 6; d[x].S = take('S', x, (y) => y.id !== d[x].D.id && (!two || (y.r.n >= 2 && pool.D.some((z) => z.id === y.id))), we(x) ? 50 : 30, two);
      if (two && (d[x].S.r.n >= 2 || d[x].S.r.mine) && pool.D.some((z) => z.id === d[x].S.id)) d[x + 1].D = d[x].S;
      d[x].P = B[x % 3]; if (snack) d[x].C = Cs[(x + 1) % 3];
    }
    const o: Record<string, Partial<Record<Code, [string, number]>>> = {};
    for (let x = 0; x < 7; x++) { const day = addDays(from, x), t = wmTune(d[x], wmGoal(day, false)); total += t.s * 1.5; o[day] = Object.fromEntries(CODES.filter((c) => d[x][c]).map((c) => [c, [d[x][c].id, t.q[c]]])); }
    if (!best || total < best.s) best = { s: total, d: o };
  }
  const M: WeekMenu = { s: from, g: Date.now(), at: Date.now(), d: best.d }; return wmGoal(from).s || mealsOf(from).length ? wmHeal(M) : M;   // les plats se choisissent sans le sport du jour (l'aperçu ne change pas quand on en note un), les portions d'aujourd'hui le suivent
}
const daysOf = (M: WeekMenu) => Object.keys(M.d).sort();
/** Le menu enregistré, s'il couvre encore aujourd'hui. */
export const wmLive = (): WeekMenu | null => { const M = S.menu; return M && daysOf(M).some((d) => d >= dk()) && M.s <= dk() ? M : null; };
/** Le même plat que la veille au soir : déjà cuisiné. */
const isLeft = (M: WeekMenu, day: string, c: Code) => c === 'D' && !!M.d[day]?.D && M.d[addDays(day, -1)]?.S?.[0] === M.d[day].D[0];
const cooksTwo = (M: WeekMenu, day: string, c: Code) => c === 'S' && isLeft(M, addDays(day, 1), 'D');
/** Remplace un repas. Un dîner cuisiné pour deux jours change aussi le lendemain midi. skip : ce qu'on vient déjà de voir passer. */
export function wmSwapIn(M: WeekMenu, day: string, c: Code, skip: string[] = [], seed = ''): WeekMenu | null {
  const N: WeekMenu = { ...M, at: Date.now(), d: Object.fromEntries(Object.entries(M.d).map(([k, x]) => [k, { ...x }])) }, two = cooksTwo(M, day, c), next = addDays(day, 1);
  const all = Object.values(M.d).flatMap((x) => [x.D?.[0], x.S?.[0]]), here = CODES.map((x) => M.d[day]?.[x]?.[0]), D = wmPool('D'), ok = wmPool(c).filter((x) => !here.includes(x.id));
  let L = ok.filter((x) => !skip.includes(x.id)); if (!L.length) L = ok; if (two) { const T = L.filter((x) => x.r.n >= 2 && D.some((z) => z.id === x.id)); if (T.length) L = T; } if (!L.length) return null;
  const room = (k: string, code: Code) => { const G = wmGoal(k), others = sumOf(CODES.filter((x) => x !== code).map((x) => entry(N.d[k]?.[x])).filter(Boolean)), sh = shareOf(code, !!N.d[k]?.C) * G.k; return { G, T: Math.min(sh * 1.5, Math.max(sh * 0.7, G.k - others.k)), Tp: Math.max(5, G.p - others.p) }; };
  const R = room(day, c), s = (x: Cand) => { const [q, off] = fitQ(x.v.k, R.T, maxQ(R.G)); return off * 1.8 + (Math.max(0, R.Tp - x.v.p * q) / R.Tp) * 0.8 + hash(`${seed}${day}${c}${x.id}`) * 0.5 + all.filter((y) => y === x.id).length * 0.7 + Math.max(0, x.min - 35) / 60; };
  const b = L.reduce((x, y) => (s(y) < s(x) ? y : x)), fit = (k: string, code: Code): [string, number] => { const Q = room(k, code); return [b.id, fitQ(b.v.k, Q.T, maxQ(Q.G))[0]]; };
  N.d[day][c] = fit(day, c); if (two && N.d[next]) N.d[next].D = D.some((z) => z.id === b.id) ? fit(next, 'D') : N.d[next].D;
  if (two && N.d[next] && N.d[next].D[0] === M.d[day][c][0]) { const X = wmSwapIn({ ...N, d: { ...N.d } }, next, 'D', [...skip, b.id, M.d[day][c][0]], seed); if (X) return X; }   // pas gardable pour le lendemain midi : un autre déjeuner, jamais l'ancien plat qu'on ne cuisine plus
  return N;
}
/** À l'ouverture : ce qui ne convient plus (régime ou allergie changés, grossesse, recette supprimée) est remplacé, et les portions suivent un nouvel objectif. Rend le même objet s'il n'y a rien à faire. */
export function wmHeal(M: WeekMenu): WeekMenu {
  let N = M;
  for (const day of daysOf(M).filter((d) => d >= dk())) {
    for (const c of CODES) { const e = N.d[day][c]; if (!e) continue; const r = recOf(e[0]); if (r && wmFits(r)) continue; const X = wmSwapIn(N, day, c, [e[0]], 'heal'); if (X) N = X; else { N = { ...N, at: Date.now(), d: { ...N.d, [day]: { ...N.d[day] } } }; delete N.d[day][c]; } }
    const G = wmGoal(day), L = Object.fromEntries(CODES.map((c) => [c, entry(N.d[day][c])]).filter(([, x]) => x)) as Partial<Record<Code, Cand & { q: number }>>;
    const E: Partial<Record<Code, number>> = {}; if (day === dk()) for (const c of CODES) { const q = L[c] && eatenQ(L[c].r, L[c].v.k); if (q) E[c] = L[c].q = q; }   // v0.10.314 : la portion vraiment notée, même sans menu gardé
    const k = sumOf(Object.values(L)).k, off = k && (Math.abs(k - G.k) / G.k > (G.s ? 0.08 : 0.15) || k < (kcalFloor() || 1200) * 0.97), q: Partial<Record<Code, number>> = off ? wmTune(L, G, E).q : Object.fromEntries(Object.entries(L).map(([c, x]) => [c, x.q]));
    if (off || Object.keys(E).length) { const o = Object.fromEntries(Object.keys(L).map((c) => [c, [L[c].id, q[c]]])); if (JSON.stringify(o) !== JSON.stringify(Object.fromEntries(Object.keys(L).map((c) => [c, N.d[day][c]])))) N = { ...N, at: Date.now(), d: { ...N.d, [day]: o } }; }
  }
  return N;
}
/** Le menu à montrer : celui qui est gardé, sinon un aperçu du jour (gardé seulement avec Stedy+). */
export function wmShown(): WeekMenu | null {
  const L = wmLive();
  if (L) { const H = wmHeal(L); if (H !== L) { S.menu = H; save(); } return H; }
  // v0.10.315 : la journée qu'on vient de voir en aperçu reste celle d'aujourd'hui quand on active Stedy+ (il y a d'un coup plus de recettes à choisir)
  const M = wmMake(dk()); if (M && plusOn()) { if (UI.wmPrev?.k === dk() && UI.wmPrev.x) M.d[dk()] = UI.wmPrev.x; UI.wmPrev = null; const H = wmHeal(M); S.menu = H; save(); return H; } if (M) UI.wmPrev = { k: dk(), x: M.d[dk()] }; return M;
}
const isIt = (m, r: Rec) => norm(m.name) === norm(nameOf(r)) || norm(m.name) === norm(r.name), eatenToday = (r: Rec) => mealsOf(dk()).some((m) => isIt(m, r));
/** La portion d'un plat notée aujourd'hui, à la demie près ; 0 : pas mangé. */
const eatenQ = (r: Rec, k: number) => { const L = mealsOf(dk()).filter((m) => isIt(m, r)), t = L.reduce((n, m) => n + (+m.kcal || 0), 0); return L.length ? Math.min(3, Math.max(0.5, Math.round((t / (k || 1)) * 2) / 2)) : 0; };
/** Repas du jour déjà noté, ou dont le moment est passé : plus rien à acheter pour lui. */
const behind = (r: Rec, day: string, c: Code) => day < dk() || (day === dk() && (eatenToday(r) || (new Date().getHours() >= 4 && CODES.indexOf(c) < CODES.indexOf(SLOT_CODE[slotNow(dk())] as Code))));   // de minuit à 4 h, « Dîner » est celui d'hier
/** Un repas (du menu, ou déjà parti aux courses) qui reste à manger. */
const ahead = (e: [string, number], day: string, c: Code) => { const r = recOf(e[0]); return !!r && !behind(r, day, c); };
/** Ce qui manque aux courses, en portions par recette : les repas qui viennent, moins ceux déjà partis dans la liste (M.sh). Négatif : parti dans la liste et plus au menu (repas remplacé, « Autre menu »). */
export function wmNeed(M: WeekMenu): Map<string, number> {
  const m = new Map<string, number>();
  for (const [D, k] of [[M.d, 1], [M.sh || {}, -1]] as [WeekMenu['d'], number][]) for (const day of Object.keys(D)) for (const c of CODES) { const e = D[day][c]; if (e && ahead(e, day, c)) m.set(e[0], round1((m.get(e[0]) || 0) + e[1] * k)); }
  return new Map([...m].filter(([, q]) => Math.abs(q) >= 0.25));
}
/** Les repas du menu réglés aux courses, à garder avec lui. */
const wmSent = (M: WeekMenu): WeekMenu['d'] => Object.fromEntries(daysOf(M).map((day): [string, WeekMenu['d'][string]] => [day, Object.fromEntries(CODES.filter((c) => M.d[day][c] && ahead(M.d[day][c], day, c)).map((c) => [c, M.d[day][c]]))]).filter(([, x]) => Object.keys(x).length));
const free = () => !S.menu || !wmLive();   // aperçu : seul aujourd'hui s'ouvre sans Stedy+
function mealRow(M: WeekMenu, day: string, c: Code) {
  const x = entry(M.d[day][c]); if (!x) return '';
  const name = nameOf(x.r), left = isLeft(M, day, c), two = cooksTwo(M, day, c), done = day === dk() && eatenToday(x.r);
  return `<div class="wm-row"><button class="wm-meal" data-action="rc-view" data-id="${esc(x.id)}" data-q="${x.q}" data-s="${SLOT[c]}"><small>${tr(SLOT[c])}${x.r.min && !left ? ` · ${x.r.min} min` : ''}</small><b>${esc(name)}</b><span class="small muted">${nb(`${qTxt(x.q)} · ${nf(Math.round(x.v.k * x.q))} kcal · ${tr('{n} g prot.', { n: Math.round(x.v.p * x.q) })}`)}</span>${left || two ? `<span class="wm-two">${ic(left ? 'check' : 'copy')}<span>${tr(left ? 'Déjà cuisiné la veille' : 'Cuisine le double : au frais, c\'est ton déjeuner de demain')}</span></span>` : ''}</button>
    <span class="wm-acts">${day < dk() ? '' : `<button class="icon" data-action="wm-swap" data-d="${day}" data-s="${c}" aria-label="${esc(tr('Remplacer {x}', { x: name }))}">${ic('swap')}</button>`}${day === dk() ? `<button class="icon food-plus ${done ? 'done' : ''}" data-action="wm-add" data-s="${c}" data-d="${day}" data-id="${esc(x.id)}" data-q="${x.q}" ${done ? 'disabled' : ''} aria-label="${esc(done ? tr('{x} : déjà dans ta journée', { x: name }) : tr('Ajouter {x}', { x: name }))}">${ic(done ? 'check' : 'plus')}</button>` : ''}</span></div>`;
}
/** v0.10.319 · Le menu tel qu'il s'ouvrirait, pour l'aperçu de Stedy+ : les 7 jours, ceux déjà ouverts sans abonnement, et les plats d'un jour. Rien n'est gardé. Enceinte : seulement les plats sans précaution à lire. */
export function wmPeek(day = dk()) {
  if (!contentOk) return null; const L = wmLive(), M = L ? wmHeal(L) : wmShown(); if (!M?.d[day]) return null;
  const rows = CODES.map((c) => ({ c, x: entry(M.d[day][c]) })).filter((o) => o.x && !(pregInfo() && recPreg(o.x.r).length)).map(({ c, x }) => ({ c, slot: SLOT[c], name: nameOf(x.r), min: x.r.min || 0, k: Math.round(x.v.k * x.q), p: Math.round(x.v.p * x.q) }));
  return { rows, days: [...Array(7)].map((_, i) => addDays(day, i)).map((d) => ({ d, on: d === day || !!L?.d[d] })) };
}
function wmHTML(M: WeekMenu, day: string) {
  const G = wmGoal(day), T = sumOf(CODES.map((c) => entry(M.d[day][c])).filter(Boolean)), on = plusOn(), prev = free(), todo = prev ? 0 : wmNeed(M).size, sent = Object.keys(M.sh || {}).length > 0, low = day < dk() ? '' : wmProt(T.p, G.p);
  const d = S.settings.diet && S.settings.diet !== 'all' ? tr(DIETS[S.settings.diet]?.name || '') : '', av = (S.settings.avoid || []).map((a) => tr(AVOID[a] || '')).filter(Boolean), notes = pregInfo() ? [...new Set(CODES.flatMap((c) => { const x = entry(M.d[day][c]); return x ? recPreg(x.r) : []; }))] : [];
  const label = day === dk() ? tr('Aujourd\'hui') : day === addDays(dk(), 1) ? tr('Demain') : fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long' });
  return `<p class="small muted wm-for">${nb(tr(G.s ? 'Aujourd\'hui, sport compris : {k} kcal et {p} g de protéines' : 'Pour {k} kcal et {p} g de protéines par jour', { k: nf(G.k), p: nf(G.p) }))}${d || av.length ? `<br>${[d, ...av].filter(Boolean).join(' · ')}` : ''}</p>
    <div class="chips days wm-days" role="group" aria-label="${tr('Les jours du menu')}">${daysOf(M).map((x) => { const lock = prev && !on && x !== dk(); return `<button class="chip ${x === day ? 'on' : ''} ${lock ? 'lock' : ''}" data-action="wm-day" data-d="${x}" aria-pressed="${x === day}" aria-label="${fmtDate(x, { weekday: 'long', day: 'numeric', month: 'long' })}${lock ? ', Stedy+' : ''}"><small>${fmtDate(x, { weekday: 'short' }).replace('.', '')}</small><b>${fromKey(x).getDate()}</b></button>`; }).join('')}</div>
    <div class="wm-head"><b>${esc(label)}</b><span class="small muted">${nf(Math.round(T.k))} kcal · ${tr('{n} g de protéines', { n: Math.round(T.p) })}</span></div>
    ${sickOn() ? `<p class="note info">${tr('Malade, ne te force pas : mange ce qui passe, en petites quantités, et bois souvent.')}</p>` : ''}
    <div class="wm-list">${CODES.map((c) => (M.d[day][c] ? mealRow(M, day, c) : '')).join('')}</div>
    ${low ? `<p class="small muted wm-lbl wm-low">${esc(low)}</p>` : ''}
    ${notes.length ? `<div class="hint with-ic wm-preg">${ic('heart')}<span><b>${tr('Pendant ta grossesse')}</b><br>${notes.map((x) => esc(tr(x))).join('<br>')}</span></div>` : ''}
    ${(S.settings.avoid || []).length ? `<p class="small muted wm-lbl">${tr('Vérifie toujours l\'étiquette : un plat peut contenir des traces.')}</p>` : ''}
    ${prev && !on ? `<button class="primary block" data-action="wm-week">${tr('Voir toute la semaine')}${plusTag('on-btn')}</button><p class="small muted center wm-lbl">${tr('Les 7 jours, chaque repas remplaçable, et les courses prêtes.')}</p>`
      : `<button class="primary block" data-action="wm-shop">${tr(todo ? (sent ? 'Mettre à jour les courses' : 'Préparer la liste de courses') : 'Voir la liste de courses')}</button>${todo && sent ? `<p class="small muted center wm-lbl wm-chg">${tr('Des repas ont changé : la liste suivra, sans toucher à ce que tu as coché.')}</p>` : ''}`}
    <div class="grid2 wm-more"><button class="tinted with-ic" data-action="wm-new">${ic('swap')}${tr('Autre menu')}</button><button class="tinted with-ic" data-action="rc-open">${ic('food')}${tr('Recettes')}</button></div>`;
}
export function openMenu(day = '') {
  if (!contentOk) return withContent(() => openMenu(day));
  const M = wmShown(); $('#sheet-title').textContent = tr('Menu de la semaine');
  if (!M) { $('#sheet-body').innerHTML = `<p class="empty">${tr('Pas assez de recettes pour ton régime. Ajoute les tiennes, elles entreront dans le menu.')}</p><button class="tinted block" data-action="rc-open">${tr('Voir les recettes')}</button>`; showSheet(); return; }
  const open = !free() || plusOn(); UI.wmDay = open && M.d[day] ? day : M.d[dk()] ? dk() : daysOf(M)[0];
  $('#sheet-body').innerHTML = wmHTML(M, UI.wmDay); showSheet();
}
const here = () => !!$('.wm-list') && !$('#sheet')?.hidden;
/** Redessine sans remonter en haut ni perdre le bouton touché. */
function wmAgain(sel = '') { const b = $('#sheet-body'), y = b?.scrollTop; openMenu(UI.wmDay); if (b && y) b.scrollTop = y; if (sel) document.querySelector<HTMLElement>(sel)?.focus?.({ preventScroll: true }); }
const setMenu = (M: WeekMenu) => { S.menu = M; save(); };
/** « Annuler » : le menu d'avant, avec une date neuve pour gagner aussi sur l'autre appareil. */
const backTo = (M: WeekMenu) => () => { setMenu({ ...M, at: Date.now() }); if (here()) wmAgain(); };

/** En tête des recettes et de la liste de courses (recipes.ts). */
export const wmShopHTML = () => `<button class="snack-btn wm-line" data-action="wm-open">${ic('calendar')}<span class="grow">${tr(wmLive() ? 'Menu de la semaine' : 'Remplir avec un menu')}</span>${wmLive() ? '' : plusTag()}${ic('chevR', 'chev')}</button>`;

export const ACTIONS_MENU: Record<string, (el: any) => any> = {
  'lf-open': (el) => { buzz(6); if (el?.back && UI.lf) return openLeft(UI.lf.slot, UI.lf.n); openLeft(el?.dataset?.s || ''); },
  'lf-slot': (el) => { buzz(6); openLeft(el.dataset.s); },
  'lf-more': () => {
    const F = LF(); plusAsk('left', () => {   // activé d'ici : les idées déjà vues restent, les autres suivent
      if (F.day !== dk()) return openLeft(F.slot, F.n);
      const ids = F.list.map((x) => x.id); UI.lf = { ...F, more: lfIdeas(F.slot, F.n + 1, F.day, ids).some((x) => !ids.includes(x.id)) }; UI.mealSlot = F.slot;
      $('#sheet-title').textContent = tr('Que manger maintenant ?'); $('#sheet-body').innerHTML = lfHTML(); showSheet();
    });
  },
  // v0.10.349 : depuis l'onglet « Idées », tout va dans l'assiette et la feuille reste
  'lf-tray': (el) => {
    const F = LF(), i = +el.dataset.i, x = F?.list[i]; if (!x) return;
    const go = () => { const back = !$('#meal-list'); if (!UI.tray) trayStart(); trayAdd(x.items.map((y) => ({ ...y, slot: F.slot })), F.day === dk() ? '' : F.day, x.name); UI.mealTab = 'idea'; UI.mealSlot = F.slot; if (back) openMealSheet(); };
    if (i) plusAsk('left', go); else go();
  },
  'lf-again': (el) => { buzz(8); if (el?.dataset?.t) { const l = $('#meal-list'); if (l) { l.innerHTML = lfTilesHTML(LF().slot, LF().n + 1); $('#sheet-body').scrollTop = 0; l.querySelector?.('.nu-tap')?.focus?.({ preventScroll: true }); placeObjets(); } } else openLeft(LF().slot, LF().n + 1); srSay(LF().list.map((x) => x.name).join(', ')); },
  'lf-see': (el) => { const x = LF()?.list[+el.dataset.i]?.items[0]; if (!x) return; UI.mealSlot = LF().slot; openPortion({ name: x.name, kcal: x.kcal, p: x.p, c: x.c, f: x.f, q: x.q, g: x.g || 0, unit: x.u, ...(x.m ? { mode: x.m } : {}), ...(x.pu ? { pu: 1 } : {}), day: LF().day }); },
  'lf-add': (el) => {
    const F = LF(), i = +el.dataset.i, x = F?.list[i]; if (!x) return;
    const go = () => { closeSheet(); putMeal(x.items, F.slot, x.name, F.day); };
    if (i) plusAsk('left', go); else go();
  },
  'wm-open': (el) => { buzz(6); UI.wmSeen = el?.back ? UI.wmSeen : {}; openMenu(el?.back ? UI.wmDay : ''); },
  'wm-day': (el) => { const d = el.dataset.d; if (d === UI.wmDay) return; buzz(6); const go = () => openMenu(d); if (free() && d !== dk()) plusAsk('menu', go); else { UI.wmDay = d; wmAgain(`.wm-days [data-d="${d}"]`); } },
  'wm-week': () => plusAsk('menu', () => openMenu(UI.wmDay)),
  'wm-swap': (el) => {
    const { d, s } = el.dataset as { d: string; s: Code };
    plusAsk('menu', () => {
      const M = wmShown(); if (!M?.d[d]?.[s]) return openMenu(d);
      const k = `${d}${s}`, seen = (UI.wmSeen ||= {})[k] || [], N = wmSwapIn(M, d, s, [...seen, M.d[d][s][0]], String(seen.length)); if (!N) { toast(tr('Pas d\'autre recette pour ce repas')); return; }
      UI.wmSeen[k] = [...seen, M.d[d][s][0]].slice(-12); setMenu(N); buzz(10); UI.wmDay = d; wmAgain(`[data-action="wm-swap"][data-s="${s}"]`);
      toast(tr('Au menu : {x}', { x: nameOf(recOf(N.d[d][s][0])) }), backTo(M));
    });
  },
  'wm-new': () => plusAsk('menu', () => {
    const was = wmLive(), M = wmMake(dk(), String(Date.now())); if (!M) return openMenu();
    setMenu(was?.sh ? { ...M, sh: was.sh } : M); UI.wmSeen = {}; buzz(12); openMenu(); if (was) toast(tr('Nouveau menu pour 7 jours'), backTo(was));
  }),
  'wm-add': (el) => { const { s, d, id, q } = el.dataset, c = s as Code, x = entry(id ? [id, +q] : wmShown()?.d[dk()]?.[c]); if (!x) return; putMeal([{ name: nameOf(x.r), kcal: x.v.k, p: x.v.p, c: x.v.c, f: x.v.f, q: x.q }], SLOT[c], nameOf(x.r), d || dk(), () => { if (here()) wmAgain(); }); wmAgain(); },   // feuille restée ouverte après minuit : le plat et le jour affichés
  'wm-tray': (el) => { const c = el.dataset.s as Code, x = entry(S.menu?.d?.[dk()]?.[c]); if (x) { trayAdd([{ name: nameOf(x.r), kcal: x.v.k, p: x.v.p, c: x.v.c, f: x.v.f, q: x.q, slot: SLOT[c] }]); } },   // la tuile reste, avec son nombre et son « − »
  'wm-shop': () => {
    const go = () => {
      const M = wmShown(); if (!M) return; const need = wmNeed(M), first = !Object.keys(M.sh || {}).length; if (!need.size) return openShop();
      const was = JSON.parse(JSON.stringify({ shop: S.shop || [], sh: M.sh || {} })), sh = wmSent(M);
      const n = shopMove([...need].map(([id, q]): [Rec, number] => [recOf(id), q]));
      setMenu({ ...M, sh, at: Date.now() }); const done = JSON.parse(JSON.stringify(S.shop)); buzz(14);
      const b = $('[data-action="wm-shop"]'), t0 = b?.textContent; if (b) { b.textContent = tr('Voir la liste de courses'); $('.wm-chg')?.remove?.(); }   // la flèche « Retour » remet cette feuille telle quelle
      openShop();
      toast(!first ? tr('Liste de courses à jour') : tr(pl(n) ? '{n} ingrédients ajoutés aux courses' : '{n} ingrédient ajouté aux courses', { n }), () => { S.shop = merge3(done, S.shop, was.shop, 'local', 'shop'); if (S.menu?.g === M.g) S.menu = { ...S.menu, sh: was.sh, at: Date.now() }; if (b) b.textContent = t0; save(); if (!$('#sheet')?.hidden && $('#shop-in')) openShop(); });
    };
    if (free()) plusAsk('menu', go); else go();
  },
};
