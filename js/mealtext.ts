import { getLang, pl, tr } from './i18n.ts';
import { WORDS, contentOk } from './content.ts';
import { $, UI, dec, esc, fold } from './core.ts';
import { BASE, EN_FOOD_WORDS } from './foods.ts';
import { foodHits, mealListHTML, recentMeals } from './home.ts';
import { addMeals } from './nutrition.ts';
import { buzz, closeSheet, ic } from './ui.ts';
/* Forme · mealtext.ts (v0.10.223, réécrit en v0.10.225) : écrire (ou dicter) son repas en une phrase dans le champ de recherche :
   « 200 g de poulet, 150 g de riz et 1 banane ». Tout se calcule sur le téléphone avec la table des aliments : ni réseau, ni IA.
   1. la phrase est mise au propre (nombres en chiffres, débuts de phrase retirés) ; 2. coupée en aliments ; 3. chaque morceau donne une
   quantité, une unité et des mots ; 4. les mots choisissent l'aliment : ce qu'on note d'habitude, le sens courant (js/mealwords.ts), la table.
   Comparaison mot à mot : « moules » ne trouve pas « semoule ». Chaque aliment est montré avant l'ajout ; toucher une ligne essaie le suivant.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

export interface Item { said: string; q: number; unit: string; usual: boolean; hits: any[][] }
export const MT_MAX = 20;
const isEn = () => getLang() === 'en';

/* ---------- Mots ---------- */
/** Singulier approché : « pommes » → « pomme », « cherries » → « cherry », « peaches » → « peach ». */
const sing1 = (x: string) => (x.length < 4 || /ss$|^noix$/.test(x) ? x : (isEn() ? x.replace(/ies$/, 'y').replace(/(o|ch|sh)es$/, '$1') : x).replace(/[sx]$/, ''));
const STOP = /^(?:de|du|des|la|le|les|au|aux|a|d|l|en|et|of|with|un|une|mg|quelques?|some)$/;
/** Taille : sans effet sur l'aliment, retirée seulement si rien ne correspond (« petit beurre », « petits pois »). */
const SIZE = /\b(?:petite?s?|moyen(?:ne)?s?|grande?s?|gros(?:se)?s?|belle?s?|bon(?:ne)?s?|small|medium|large|big)\b ?/g;
const tok = (x: string) => fold(x).replace(/(\d) ?%/g, '$1%').replace(/[^a-z0-9%]+/g, ' ').trim().split(' ').filter((y) => y && !STOP.test(y) && !(y === 'the' && isEn())).map(sing1);
const TOK = new Map<string, string[]>(); let TOK_L = '';
const tokOf = (name: string) => { if (TOK_L !== getLang()) { TOK.clear(); USUAL_BY = null; TOK_L = getLang(); } let t = TOK.get(name); if (!t) { t = tok(name); TOK.set(name, t); } return t; };
let USUAL_BY: Record<string, string> | null = null, USUAL_EN_BY: Record<string, string> = {};
/** Le sens courant d'une expression, clés passées par le même découpage que la phrase. */
function usual(w: string): string | null {
  tokOf('');   // langue changée : tout est relu
  if (!USUAL_BY) {
    const by = (m) => Object.fromEntries(Object.entries<string>(m).map(([k, v]) => [tok(k).join(' ') || k, v]));
    USUAL_BY = by(WORDS.USUAL); USUAL_EN_BY = by(WORDS.USUAL_EN); USUAL_BY.the = 'Thé';
  }
  return isEn() && Object.hasOwn(USUAL_EN_BY, w) ? USUAL_EN_BY[w] : Object.hasOwn(USUAL_BY, w) ? USUAL_BY[w] : null;
}
const row = (n: string) => BASE.find((b) => b[0] === n) || WORDS.MORE_FOODS.find((b) => b[0] === n);

/* ---------- Mise au propre ---------- */
const N1: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, quinze: 15, one: 1, two: 2, three: 3, four: 4, five: 5, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, twenty: 20, thirty: 30, forty: 40, fifty: 50 };
/** « deux cent cinquante » → 250, « vingt-cinq » → 25. */
function digits(t: string) {
  const w = Object.keys(N1).join('|');
  return t.replace(new RegExp(`\\b(?:(?:${w}|cents?|hundred|mille)(?:[ -](?=(?:${w}|cents?|hundred|mille)\\b)|\\b))+`, 'g'), (m) => {
    const L = m.trim().split(/[ -]/); let tot = 0, cur = 0;
    for (const x of L) { if (/^cent|^hundred/.test(x)) cur = (cur || 1) * 100; else if (x === 'mille') { tot += (cur || 1) * 1000; cur = 0; } else { if (cur && cur < 20 && cur % 100 && N1[x] < 20) return m; cur += N1[x]; } }
    return `${tot + cur}${/ $/.test(m) ? ' ' : ''}`;
  });
}
function clean(text: string) {
  let t = ` ${fold(text).replace(/[’`]/g, "'").replace(/[()«»"]/g, ' ').replace(/(\d),(\d)/g, '$1.$2').replace(/\s*\n+\s*[-•*]?\s*/g, ' ; ').replace(/\s+/g, ' ').trim()} `;
  t = t.replace(/^ [-•*] ?/, ' ').replace(/^ (?:hier|aujourd'hui|ce (?:matin|midi|soir)|(?:a|le|au|pour le)? ?(?:petit[- ]?dej(?:euner)?|midi|dejeuner|diner|gouter|collation)|(?:for )?(?:breakfast|lunch|dinner|snack)|today|yesterday)(?= ?[,:]| j'| i | \d| une? | deux )[ ,:]*/, ' ')
    .replace(/^ (?:j'ai|on a|i|i've|i have|we) (?:just |juste )?(?:mange|bu|pris|had|ate|eaten|eat|drank|drunk) /, ' ');
  t = digits(t);
  if (isEn()) t = t.replace(/ (?:an?) (?=(?:half|quarter|dozen)\b)/g, ' ').replace(/ an? /g, ' 1 ');
  t = t.replace(/(\d+) ?½/g, '$1.5').replace(/½/g, '0.5').replace(/¼/g, '0.25').replace(/¾/g, '0.75')
    .replace(/(\d+) (\d)\/(\d)/g, (_, a, b, c) => String(+a + +b / (+c || 1))).replace(/(\d+)\/(\d+)/g, (_, a, b) => (+b ? String(Math.round((+a / +b) * 100) / 100) : a))
    .replace(/(\d+) (kg|litres?|l|liters?) et demie?\b/g, (_, a, u) => `${+a + 0.5} ${u}`).replace(/(?:\b1 )?\b(?:demie?|half)(?:-| )(?:of )?(?:1 )?/g, '0.5 ').replace(/(?:\b1 )?\b(?:quart|quarter)(?= d| of)/g, '0.25')
    .replace(/(?:\b1 )?\b(?:douzaine|dozen)\b/g, '12').replace(/(?:\b1 )?\bdizaine\b/g, '10').replace(/(\d) ?x (?=[a-z])/g, '$1 ').replace(/ x ?(\d+)\b/g, ' $1')
    .replace(/(?:environ|about|a peu pres|autour de|roughly) /g, '').replace(/\b1 peu (?:de |d')/g, '');
  // expressions où le nombre fait partie du nom
  t = t.replace(/ (?:1 )?omelet(?:te)? (?:de |aux |a |avec |of |with )?(\d) (?:oeufs?|eggs?)\b/g, (_, n) => ` ${+n * 55} g omelette`).replace(/(\d)[- ]egg omelet(?:te)?/g, (_, n) => `${+n * 55} g omelette`)
    .replace(/\b7 ?up\b/g, 'limonade').replace(/\b(pizzas?|paninis?|pates?|tartes?|gratins?|burgers?)((?: aux)?) \d (fromages?|viandes?|saisons?|cheeses?)/g, '$1').replace(/\b(\d+) (?:fromages?|cheese) pizza/g, 'pizza').replace(/\b(cafes?|thes?) sucres?\b/g, '$1 et sucre')
    // « une entrecôte de 250 g » : le poids est celui de la pièce
    .replace(/ (\d+) ([a-z' ]+?) de (\d+(?:\.\d+)?) ?(g|gr|kg|ml|cl|grammes?)(?= )/g, (_, n, x, g, u) => ` ${+n * +g} ${u} ${x}`)
    .replace(/(\d+) ?% /g, '$1% ').replace(/\b(?:1 )?noix de beurre/g, '10 g beurre').replace(/\b(?:1 )?noisette de beurre/g, '5 g beurre').replace(/\b(?:1 )?(?:filet|trait) d'huile/g, "10 g huile");
  t = t.replace(/\bmac(?:aroni)? (?:and|n|&) cheese/g, 'macaroni cheese').replace(/\bfish (?:and|n|&) chips/g, 'fish and fries').replace(/\b(\w+) and \w+ sandwich/g, '$1 sandwich').replace(/\bpatates?(?! douce)/g, 'pomme de terre').replace(/\b3 quarts? (?=d)/g, '0.75 ')
    .replace(/\b(?:petite?s?|grande?s?|gros(?:se)?s?|bon(?:ne)?s?|belle?s?|small|large|big) (?=(?:bols?|verres?|assiettes?|plats?|tasses?|tranches?|morceaux?|parts?|cuilleres?|poignees?|portions?|bowls?|glass|cups?|plates?|slices?|pieces?|handfuls?) )/g, '');
  return t.replace(/\s+/g, ' ').trim();
}

/* ---------- Quantités ---------- */
const UNIT = "kg|kilos?|gr?|grammes?|grams?|ml|cl|dl|litres?|liters?|l|fl\\.? ?oz|oz|ounces?|lbs?|pounds?|(?:cuill?(?:er(?:ee|e)?s?)?|c)\\.? ?a ?\\.?(?:soupe|s)\\b\\.?|cas|cs|tbsps?|tablespoons?|(?:cuill?(?:er(?:ee|e)?s?)?|c)\\.? ?a ?\\.?(?:cafe|c)\\b\\.?|cac|cc|tsps?|teaspoons?|cuill?er(?:ee|e)?s?|spoon(?:ful)?s?|tranches?|slices?|verres?|glass(?:es)?|bols?|bowls?|tasses?|mugs?|cups?|pots?|poignees?|handfuls?|boites?|cans?|tins?|canettes?|bouteilles?|bottles?|pintes?|pints?|doses?|scoops?|shakers?|carres?|squares?|parts?|portions?|servings?|morceaux?|pieces?|assiettes?|plats?|plates?|paves?|darnes?|gousses?|cloves?|boules?|batonnets?|bars?|coupes?|flutes?|shots?|grains?|strips?|rashers?|sachets?|paquets?|packs?";
const OF = "(?: ?(?:(?:de la|des|de|du|of) |de l'|d'))?";
const NUMU = new RegExp(`^(\\d+(?:\\.\\d+)?) ?(?:(${UNIT})(?=[ ']|$)\\.?)?${OF} ?(.*)$`);
const LEADU = new RegExp(`^(${UNIT.replace('gr?|', '').replace('|l|', '|').replace('|cc|', '|')})(?: (?:de la|de l'|des|de|du|of) | d')(.+)$`);
const TAILU = new RegExp(`^(.+?)[ :]+(?:de )?(\\d+(?:\\.\\d+)?) ?(${UNIT})?\\.?$`);
/** Pièces des aliments de la table, d'après un mot du nom. */
const PIECE_W: Record<string, number> = { blini: 15, echalote: 25, cracker: 5, aile: 40, pilon: 80, olive: 4, wing: 40, cornichon: 10, anchois: 4, meatball: 25, boulette: 25, endive: 150, poireau: 150, aubergine: 250, betterave: 120 };
const STRONG = /^(?:whisky|rhum|vodka|gin|pastis)/i;
/** Grammes (ou ml) pour une quantité, son unité et l'aliment choisi ; 0 : quantité peu crédible, on garde la portion habituelle. */
function grams(q: number, u: string, hit: any[]): number {
  const name = hit[0], portion = hit[5] || 100, W = WORDS, piece = W.PIECE[name] || PIECE_W[tokOf(name).find((x) => x in PIECE_W)], ml = hit[6] === 'ml', fat = /^huile/i.test(name);
  if (!u && name === 'Frites' && q < 4) return q * portion;   // « une frite » : une barquette
  if (!u || /^(?:piece|pave|darne|gousse|clove|boule|baton|bar|grain|strip|rasher|morceau)/.test(u)) return /^(?:strip|rasher)/.test(u) ? q * (W.SLICE[name] || piece || portion) : piece ? q * piece : /^morceau/.test(u) ? q * Math.min(portion, 50) : q >= 5 && portion >= 40 ? 0 : q * portion;
  if (/^(?:kg|kilo)/.test(u)) return q * 1000; if (/^g(?:r|$)/.test(u)) return q;
  if (u === 'ml') return q; if (u === 'cl') return q * 10; if (u === 'dl') return q * 100; if (/^l(?:$|it)/.test(u)) return q * 1000;
  if (/^fl/.test(u)) return q * 29.6; if (/^o(?:z|un)/.test(u)) return q * 28.35; if (/^(?:lb|pound)/.test(u)) return q * 453.6;
  if (/^(?:cc|cac|tsp|teasp)|^c.*a ?\.?c(?:afe)?\b/.test(u)) return q * (fat ? 4.5 : 5);
  if (/^(?:cs|cas|tbsp|tablesp|cuill|spoon)|^c.*a ?\.?s/.test(u)) return q * (fat ? 13 : 15);
  if (/^(?:tranche|slice)/.test(u)) return q * (W.SLICE[name] || portion);
  if (/^part/.test(u)) return q * (/^pizza/i.test(name) ? 125 : portion);
  if (/^(?:verre|glass)/.test(u)) return q * (/^vin|champagne/i.test(name) ? 125 : STRONG.test(name) ? 40 : ml ? 200 : portion);
  if (/^(?:tasse|cup|mug)/.test(u)) return q * (ml ? (/^caf|^thé/i.test(name) ? portion : 240) : W.CUP[name] || 150); if (/^(?:bol|bowl)/.test(u)) return q * (ml ? 300 : portion);
  if (/^(?:poignee|handful)/.test(u)) return q * 30; if (/^(?:dose|scoop|shaker)/.test(u)) return q * 30; if (/^(?:carre|square)/.test(u)) return q * 10;
  if (/^(?:coupe|flute)/.test(u)) return q * (ml ? 125 : portion); if (/^shot/.test(u)) return q * 40; if (/^pint/.test(u)) return q * 500;
  if (/^canette/.test(u) || (/^(?:can|boite|tin)/.test(u) && ml)) return q * 330;
  if (/^(?:bouteille|bottle)/.test(u)) return q * (/^eau$/i.test(name) ? 500 : /^bi|cola/i.test(name) ? 330 : 750);
  return q * portion;   // pot, boîte, assiette, portion, sachet
}

/* ---------- Aliments ---------- */
/** Formes qu'on ne mange pas telles quelles, puis produits transformés : après les autres, sauf si on les demande. */
const DRY = /moulu|poudre|deshydrat|\bcrue?s?\b|\bsec\b|seche|concentre|lyophil|graine|farine/;
const PROC = /confiture|gelee|\bjus\b|gateau|sirop|nectar|tarte|muffin|sauce|huile|sandwich|puree|sorbet|melba|cookie|yaourt|smoothie|compote|mousse|graisse|fume|glace|cidre|sauge|foie|\bris\b|coeur|creme|pate a|lait a|chocolat|salade|soupe|cereal|cola|biscuit|gaufr|bonbon|dessert|fourre|\bsels?\b|cake|croquette|allege|aromatis|boisson/;
const near = (a: string, b: string) => { if (Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y; };
function find(words: string, recent: any[], deep = true): any[][] {
  const W = tok(words), w = W.join(' '), en = isEn(), out: any[][] = [], put = (h) => { if (h && !out.some((x) => x[0] === h[0])) out.push(h); };
  if (!w) return out;
  // ce qu'on note d'habitude sous ce nom ; glucides et lipides inconnus restent inconnus
  for (const m of recent) if (m.g && m.p != null && !m.pu && tokOf(m.name).join(' ') === w) { const v = (x) => (x == null ? null : (x * 100) / m.g); put([m.name, v(m.kcal), v(m.p), v(m.c), v(m.f), row(m.name)?.[5] || m.g, m.u]); }
  const us = usual(w); if (us) put(row(us));
  const ALL = [...BASE, ...WORDS.MORE_FOODS];
  for (const b of ALL) if (tokOf(b[0]).join(' ') === w || (en && tokOf(tr(b[0])).join(' ') === w)) put(b);
  if (!deep) return out;
  // la table : chaque mot tapé est un mot du nom (ou son début, à partir de 5 lettres)
  const has = (name: string, x: string) => tokOf(name).some((t) => t === x || (x.length > 4 && t.startsWith(x)));
  const good = (h) => W.every((x) => has(h[0], x) || (en && (has(tr(h[0]), x) || [x, `${x}s`].some((y) => Object.hasOwn(EN_FOOD_WORDS, y) && EN_FOOD_WORDS[y].some((f) => tok(f).every((z) => has(h[0], z)))))));
  const f = fold(words), score = (h) => { const n = fold(h[0]), base = ALL.some((b) => b[0] === h[0]), fresh = /\bcrue?s?\b/.test(n) && h[2] < 3.6 && h[1] < 130;
    return (!base && PROC.test(n) && !PROC.test(f) ? 4 : 0) + (DRY.test(n) && !DRY.test(f) && !fresh ? 5 : 0) + (tokOf(h[0])[0] === W[0] ? 0 : en ? 1 : 2); };
  const long = W.reduce((a, b) => (b.length > a.length ? b : a), ''), more = [...WORDS.MORE_FOODS, ...foodHits(long, 80), ...(en ? foodHits(f, 40) : [])].filter(good);
  for (const h of more.map((x, i): any[] => [score(x), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 12).map((x) => x[2])) put(row(h[0]) || h);
  // une lettre d'écart (« bannane ») quand rien ne correspond
  if (!out.length && w.length > 4 && W.length === 1) {
    const K = Object.keys(USUAL_BY || {}).filter((k) => !k.includes(' ') && k.length > 3 && near(k, w)); for (const k of K.slice(0, 3)) put(row(USUAL_BY[k]));
    for (const b of ALL) if (tokOf(b[0]).length === 1 && near(tokOf(b[0])[0], w)) put(b);
  }
  return out.slice(0, 8);
}

/* ---------- Phrase → aliments ---------- */
const ADJ = /^(?:crue?s?|cuite?s?|sans|natures?|grillee?s?|rotie?s?|bio|frais|fraiches?|surgelee?s?|maison|sucree?s?|non|light|entiere?s?|allegee?s?|vapeur|bouillie?s?|raw|cooked|grilled|baked|boiled|fresh|frozen|plain|without|no|skinless)(?= |$)/;
/** Coupe un morceau qui contient plusieurs quantités (dictée sans virgule). */
function deepCut(p: string): string[] {
  const QTY = new RegExp(`(?:^| )\\d+(?:\\.\\d+)?(?: ?(?:${UNIT})(?= |$)| (?=[a-z]))`, 'g'), n = (p.match(QTY) || []).length + (/ \d+$/.test(p) ? 1 : 0);
  if (n < 2) return [p];
  if (/^\d/.test(p) || !/\d ?[a-z]*$/.test(p)) return p.split(/ (?=\d+(?:\.\d+)?(?: |[a-z]))/);
  return p.split(new RegExp(`(?<=\\d ?(?:kg|gr?|ml|cl|l|oz|grammes?)) `));
}
/** Une suite de mots découpée en aliments connus, les plus longs d'abord ; null s'il en reste un inconnu ou s'il n'y en a qu'un. */
function segment(w: string[], recent: any[]): string[] | null {
  const L = w.map((x) => x.trim()).filter(Boolean), out: string[] = [];
  for (let i = 0; i < L.length;) { let j = L.length; while (j > i && !find(L.slice(i, j).join(' '), recent, false).length) j--; if (j === i) return null; out.push(L.slice(i, j).join(' ')); i = j; }
  return out.length > 1 ? out : null;
}
/** Vide si ce n'est ni une liste ni une quantité (une recherche normale). */
export function parseMeal(text: string): Item[] {
  if (!contentOk || text.trim().length < 3 || text.length > 1500) return [];
  const t = clean(text), recent = recentMeals(Infinity);
  let parts: string[] = [];
  for (const x of t.split(/\s*(?:[;+&]|,| et | avec | puis | sur | and | with | plus )\s*/).flatMap(deepCut).map((y) => y.trim()).filter(Boolean)) {
    // « pâtes, 200 g » et « pomme, crue » : la quantité ou l'adjectif va avec l'aliment d'avant
    if (parts.length && (new RegExp(`^\\d+(?:\\.\\d+)? ?(?:${UNIT})$`).test(x) || ADJ.test(x)) && !/\d/.test(parts[parts.length - 1])) parts[parts.length - 1] += ` ${x}`;
    else if (parts.length && ADJ.test(x)) parts[parts.length - 1] += ` ${x}`;
    else parts.push(x);
  }
  parts = parts.slice(0, MT_MAX);
  let sure = parts.length > 1;
  const items: Item[] = [], add = (words: string, q: number, unit: string, hits: any[][]) => items.push({ said: words, q, unit, usual: !q, hits });
  for (const p of parts) {
    let q = 0, unit = '', words = p.replace(/^(?:de la |de l'|du |des |de |d'|le |la |les |l'|some |the |mon |ma |mes |my )/, '');
    const a = NUMU.exec(p), b = !a && LEADU.exec(words), c = !a && !b && TAILU.exec(words);
    if (a && a[3].trim()) { q = +a[1]; unit = a[2] || ''; words = a[3].trim(); const e = TAILU.exec(words); if (!unit && e?.[3] && find(e[1], recent).length) { q *= +e[2]; unit = e[3]; words = e[1]; } }
    else if (b) { q = 1; unit = b[1]; words = b[2].trim(); }
    else if (c && !/%$/.test(p)) { q = +c[2]; unit = c[3] || ''; words = c[1].trim(); }
    if (!(q <= 10000)) q = 0;
    if (unit && !/^(?:kg|gr?|ml|cl|l|oz)$/.test(unit) && usual(tok(`${unit} ${words}`).join(' '))) { words = `${unit} ${words}`; unit = ''; }   // « 1 carré frais »
    // « pâtes au beurre », « crêpes au nutella » : deux aliments connus ; un nom exact passe avant (« pain au chocolat »)
    const au = / (?:aux?|a la|a l') ?/.test(words) && !find(words, recent, false).length ? segment(words.split(/ (?:aux? |a la |a l')/), recent) : null;
    if (au) { sure = true; au.forEach((x, i) => add(x, i ? 0 : q, i ? '' : unit, find(x, recent))); continue; }
    let hits = words.length > 1 ? find(words, recent) : [];
    if (!hits.length && SIZE.test(words)) { SIZE.lastIndex = 0; const x = words.replace(SIZE, '').trim(), h = x ? find(x, recent) : []; if (h.length) { words = x; hits = h; } } SIZE.lastIndex = 0;
    // « carré » ou « boîte » peuvent aussi être le début du nom : avec l'unité, si sans elle rien ne vient
    if (!hits.length && unit && !/^(?:kg|gr?|ml|cl|l|oz)$/.test(unit)) { const h = find(`${unit} ${words}`, recent); if (h.length) { hits = h; unit = ''; } }
    if (!hits.length && words.includes(' ')) {
      // « steak frites », « tartine beurre confiture » : des aliments connus écrits à la suite
      const S = segment(words.split(/ (?:de|du|on) | /), recent);
      if (S) { sure = true; S.forEach((x, k) => add(x, k ? 0 : q, k ? '' : unit, find(x, recent))); continue; }
    }
    if (q > 0) sure = true;
    add(words, q, unit, hits);
  }
  return sure && items.some((x) => x.hits.length) ? items : [];
}
/** L'aliment retenu pour une ligne, avec ses valeurs. */
export function pickOf(it: Item, k = 0) {
  const h = it.hits[k % Math.max(1, it.hits.length)]; if (!h) return null;
  const w = it.q ? grams(it.q, it.unit, h) : 0, g = Math.max(1, Math.min(3000, Math.round(w || h[5] || 100))), v = (i) => Math.round((h[i] * g) / 10) / 10;
  return { name: h[0], g, u: h[6] || 'g', usual: !w, kcal: Math.round((h[1] * g) / 100), p: v(2), ...(h[3] == null ? {} : { c: v(3), f: v(4) }) };
}
/** Le bloc en tête des résultats, ou '' pour une recherche ordinaire. L'aliment choisi d'un toucher tient au texte, pas à la phrase entière. */
export function mealTextHTML(q: string): string {
  const L = parseMeal(q); if (!L.length) { UI.mt = null; return ''; }
  const alt = UI.mt?.alt || {}, P = L.map((it) => pickOf(it, alt[it.said] || 0)), ok = P.filter(Boolean), k = ok.reduce((s, x) => s + x.kcal, 0);
  UI.mt = { q, alt, list: ok };
  return `<div class="mt"><div class="section-label">${tr('Ton repas')}</div>
    ${L.map((it, i) => { const x = P[i]; return x ? `<button class="food-row mt-row" data-action="mt-alt" data-i="${i}" data-w="${esc(it.said)}" ${it.hits.length > 1 ? '' : 'disabled'}><span class="grow"><b>${esc(tr(x.name))}</b><br><span class="small muted">${dec(x.g)} ${x.u}${x.usual ? ` (${tr('portion habituelle')})` : ''} · ${x.kcal} kcal · ${tr('{n} g prot.', { n: Math.round(x.p) })}</span></span>${it.hits.length > 1 ? ic('swap') : ''}</button>`
      : `<div class="food-row mt-row mt-no"><span class="grow"><b>${esc(it.said)}</b><br><span class="small muted">${tr('pas trouvé : cherche-le seul')}</span></span></div>`; }).join('')}
    ${ok.length ? `<button class="primary block" data-action="mt-add">${tr(pl(ok.length) ? 'Ajouter les {n} aliments · {k} kcal' : 'Ajouter · {k} kcal', { n: ok.length, k })}</button>` : ''}
    ${L.length >= MT_MAX ? `<p class="small muted center mt-tip">${tr('{n} aliments au plus à la fois.', { n: MT_MAX })}</p>` : ''}
    ${L.some((x) => x.hits.length > 1) ? `<p class="small muted center mt-tip">${tr('Vérifie avant d\'ajouter. Pas le bon ? Touche-le pour en essayer un autre.')}</p>` : ''}</div>`;
}
export const ACTIONS_MT: Record<string, (el: any) => any> = {
  'mt-alt': (el) => {
    const m = UI.mt; if (!m) return;
    const w = el.dataset.w, i = el.dataset.i; m.alt = { ...m.alt, [w]: (m.alt[w] || 0) + 1 }; buzz(6);
    const l = $('#meal-list'), y = l?.scrollTop || 0; if (l) { l.innerHTML = mealListHTML(m.q); l.scrollTop = y; l.querySelector?.(`[data-action="mt-alt"][data-i="${i}"]`)?.focus?.({ preventScroll: true }); }
  },
  'mt-add': () => { const m = UI.mt; if (!m?.list?.length) return; UI.mt = null; closeSheet(); addMeals(m.list.map(({ usual, ...x }) => ({ ...x, m: 'g' }))); },
};
