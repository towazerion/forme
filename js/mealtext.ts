import { trayAdd } from './foodlog.ts';
import { getLang, pl, tr } from './i18n.ts';
import { WORDS, contentOk } from './content.ts';
import { $, UI, dec, esc, fold, U } from './core.ts';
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

export interface Item { said: string; q: number; unit: string; usual: boolean; near?: boolean; hits: any[][] }
export const MT_MAX = 20;
const isEn = () => getLang() === 'en';

/* ---------- Mots ---------- */
/** Singulier approché : « pommes » → « pomme », « cherries » → « cherry », « peaches » → « peach ». */
const sing1 = (x: string) => (x.length < 4 || /ss$|^noix$/.test(x) ? x : (isEn() ? x.replace(/(cook|brown|smooth|vegg|hoag|calor)ies$/, '$1ie').replace(/ies$/, 'y').replace(/(o|ch|sh)es$/, '$1') : x).replace(/[sx]$/, ''));
const STOP = /^(?:de|du|des|la|le|les|au|aux|a|d|l|en|et|of|with|un|une|mg|quelques?|some)$/;
/** Taille : sans effet sur l'aliment, retirée seulement si rien ne correspond (« petit beurre », « petits pois »). */
const SIZE = /\b(?:petite?s?|moyen(?:ne)?s?|grande?s?|gros(?:se)?s?|belle?s?|bon(?:ne)?s?|small|medium|large|big)\b ?/g;
const tok = (x: string) => fold(x).replace(/(\d) ?%/g, '$1%').replace(/[^a-z0-9%]+/g, ' ').trim().split(' ').filter((y) => y && !STOP.test(y) && !(y === 'the' && isEn())).map(sing1);
const TOK = new Map<string, string[]>(); let TOK_L = '';
const tokOf = (name: string) => { if (TOK_L !== getLang()) { TOK.clear(); USUAL_BY = null; VOC = null; TOK_L = getLang(); } let t = TOK.get(name); if (!t) { t = tok(name); TOK.set(name, t); } return t; };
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

/** v0.10.283 · L'aliment qu'on veut dire d'habitude par ces mots, ou celui qui porte ce nom : le premier de la recherche. */
export function usualRow(q: string): any[] | null {
  if (!contentOk) return null;
  const c = clean(q).replace(/^1 /, ''); return find(q, [], false)[0] || (c && find(c, [], false)[0]) || null;
}

/* ---------- Mise au propre ---------- */
const N1: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, quinze: 15, one: 1, two: 2, three: 3, four: 4, five: 5, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, twenty: 20, thirty: 30, forty: 40, fifty: 50 };
/** « deux cent cinquante » → 250, « vingt-cinq » → 25. */
function digits(t: string) {
  const w = Object.keys(N1).join('|');
  return t.replace(new RegExp(`\\b(?:(?:${w}|cents?|hundred|mille)(?:[ -](?=(?:${w}|cents?|hundred|mille)\\b)|\\b))+`, 'g'), (m) => {
    const L = m.trim().split(/[ -]/); let tot = 0, cur = 0;
    for (const x of L) { if (/^cent|^hundred/.test(x)) cur = (cur || 1) * 100; else if (x === 'mille') { tot += (cur || 1) * 1000; cur = 0; } else { if (L.length === 2 && cur && N1[x] === cur + 1 && cur < 10) return `${cur + 0.5}${/ $/.test(m) ? ' ' : ''}`; if (cur && cur < 20 && cur % 100 && N1[x] < 20) return m; cur += N1[x]; } }
    return `${tot + cur}${/ $/.test(m) ? ' ' : ''}`;
  });
}
function clean(text: string) {
  // v0.10.309 · « 2 œufs (120 g) » : le poids entre parenthèses est celui de la ligne ; « 150g poulet/200g riz » : deux aliments
  const own = (x: string) => x.replace(/([^,;+()\n]*?)\( ?(?:soit |ou )?(\d+(?:[.,]\d+)?) ?(?:grammes?|gr?) ?(?:de )?(crue?s?|cuite?s?|secs?|seches?|raw|cooked|dry|uncooked) ?\)/g, (_, a, n, w) => (/\d ?(?:g|gr|grammes?|kg)\b/.test(a.split(/ (?:et|avec|puis|and|with) /).pop()!) ? `${a} ` : `${a}(${n} g) ${/^(?:cuit|cooked)/.test(w) ? '' : /^s/.test(w) && /\b(?:riz|pates?|lentilles?|pois|haricots?|quinoa)\b/.test(a) ? 'crues' : w === 'dry' ? 'uncooked' : w}`))   // seul poids donné : il compte
    .replace(/\( ?(\d+(?:[.,]\d+)?) ?(?:grammes?|gr?) (?:chacune?s?|chaque|piece|each) ?\)/g, ' de $1 g ').replace(/([^,;+()\n]*?)\( ?(?:env(?:iron)?\.? ?|~ ?)?(\d+(?:[.,]\d+)?) ?(grammes?|gr?|ml|cl|oz) ?\)/g, (_, a, n, u) => { const i = Math.max(...[' et ', ' avec ', ' puis ', ' and ', ' with '].map((k) => (a.lastIndexOf(k) + 1 && a.lastIndexOf(k) + k.length))), b = a.slice(i); return /^\s*\d[\d.,]* ?(?:g|gr|ml|cl|oz)\b/.test(b) ? `${a} ` : `${a.slice(0, i)} ${n} ${u} ${b.replace(/^\s*(?:\d+(?:[.,]\d+)?|une?|deux|trois|quatre|cinq|six|an?|one|two|three|four|five)\s+/, '')} `; });
  let t = ` ${own(fold(text).replace(/([a-z]{3}) ?\/ ?(?=\d|[a-z]{3})/g, '$1 ; ')).replace(/[’`]/g, "'").replace(/[()«»"]/g, ' ').replace(/(\d),(\d)/g, '$1.$2').replace(/\s*\n+\s*[-•*]?\s*/g, ' ; ').replace(/\s+/g, ' ').trim()} `;
  const lead = (x: string) => x.replace(/^ (?:(?:bah|euh|ben|alors|donc|puis|et|um+|uh+|so|ok|well|bon)[ ,]+)+/, ' ').replace(/^ (?!(?:[a-z' ]+: ?)\d+ ?(?:kg|gr?|ml|cl|l|oz)\b)[a-z][a-z' ]{1,30} ?: ?/, ' ').replace(/^ (?:hier(?: (?:soir|midi|matin))?|aujourd'hui|ce (?:matin|midi|soir)|(?:au |midi )?(?:resto|restaurant|cantine)|(?:a|le|au|pour le)? ?(?:petit[- ]?dej(?:euner)?|midi|dejeuner|diner|gouter|collation|apero(?:tif)?)|(?:for )?(?:breakfast|lunch|dinner|snack)|this (?:morning|afternoon|evening)|tonight|today|yesterday)(?= )[ ,:]*/, ' ')
    
    .replace(/^ (?:(?:j'ai|jai|g|j ai|on a|i|i've|i have|we) )?(?:just |juste |bien )?(?:mange|bu|pris|had|ate|eaten|eat|drank|drunk) /, ' ');
  // v0.10.245 · « ground beef 80/20 » : maigre et gras, pas une fraction
  t = t.replace(/\b(\d\d) ?\/ ?(\d\d)\b/g, (m, a, b) => (+a + +b === 100 ? ' ' : m)).replace(/ {2,}/g, ' ');
  t = t.replace(/\bdemi[- ]?ecreme(?=s?\b)/g, 'demiecreme');   // « lait demi-écrémé » n'est pas une moitié
  t = lead(lead(t.replace(/^ [-•*] ?/, ' '))).replace(/ (?:for (?:breakfast|lunch|dinner)|(?:au|pour le|ce) (?:petit[- ]?dej(?:euner)?|dejeuner|diner|gouter|midi|matin|soir)) $/, ' ')
    .replace(/([;,.] )(?:et |puis )?(?:(?:ce|le|hier) (?:matin|midi|soir)|(?:a )?midi|(?:soir|matin)(?= ?:)|au (?:petit[- ]?dej(?:euner)?|dejeuner|diner|gouter)|(?:breakfast|lunch|dinner|snack|(?:petit[- ]?)?dejeuner|petit[- ]dej|diner|gouter|collation)(?= ?:)|this (?:morning|afternoon|evening)|tonight)(?= |:) ?:?/g, '$1');
  t = t.replace(/\b(un|deux|trois|\d) demis? (?:de )?(?:biere|pression)s?\b/g, (_, n) => `${(N1[n] || +n) * 25} cl biere`);   // au café, « un demi » fait 25 cl
  t = digits(t);
  t = t.replace(/ (\d+) ?l ?(\d{1,2})(?= (?:d'|de |of ))/g, ' $1.$2 l').replace(/\b(?:1 )?(?:demi[- ]?e?[- ]?douzaine|half[- ](?:1 )?(?:a )?dozen)\b/g, '6');   // « 1l5 d'eau », « une demi-douzaine »
  if (isEn()) t = t.replace(/\b(?:dry|uncooked) (?=(?:[a-z]+ )?(?:rice|lentils?|quinoa|couscous)\b)/g, 'raw ').replace(/\b(?:dry|uncooked|raw) (?:pasta|spaghetti|penne|macaroni)\b/g, 'dry pasta').replace(/\b(?:1 |an? )?couple (?:of )?/g, '2 ').replace(/\b(?:1 |a )?few /g, '').replace(/\b(oats|oatmeal) (?:dry|uncooked|raw)\b/g, '$1').replace(/\b(?:dry|uncooked|raw) (?=oats|oatmeal)/g, '').replace(/\begg whites? omelet(?:te)?s?\b/g, 'egg whites');
  // une glace enrobée ou un cornet n'est pas une boule de glace ; un sirop à l'eau n'est pas du sirop d'érable
  t = t.replace(/\b(?:(\d+) )?(?:magnums?|esquimaux?)\b/g, (_, n) => `${(+n || 1) * 75} g glace ou creme glacee batonnet enrobage chocolat`).replace(/\b(?:(\d+) )?(?:cornets?|cones?) (?:de |d')glaces?\b/g, (_, n) => `${(+n || 1) * 70} g glace ou creme glacee cone`).replace(/\b(?:(\d+) )?(?:mc ?flurr(?:y|ies)s?|sundaes?)\b/g, (_, n) => `${(+n || 1) * 170} g glace`)
    .replace(/\bverres? de sirop\b(?! d'erable)(?: (?:de |d')[a-z]+)?/g, "sirop de menthe a l'eau");
  // « 2 ou 3 clémentines », « 2-3 carrés » : entre les deux ; « une vingtaine d'amandes » ; « 600 g pour deux »
  t = t.replace(/\b(\d+) ?(?:-|ou|a|or|to) ?(\d+)(?= ?[a-z])/g, (m, a, b) => (+b > +a && +b <= +a * 2 ? String((+a + +b) / 2) : m)).replace(/\b(?:1 )?(quinz|vingt|trent)aine(?= d)/g, (_, x) => String({ quinz: 15, vingt: 20, trent: 30 }[x as 'vingt'])).replace(/\b(\d+) ?(gr?|grammes?) pour 2(?: personnes?)?(?= )/g, (_, n) => `${+n / 2} g`)
    // v0.10.312 : « 500 g de pâtes pour deux », « 1 kg de lasagnes pour 4 personnes » : la part de chacun ; « 500 g de pâtes et 200 g de poulet pour deux » : tout se partage
    .replace(/\b(\d+(?:\.\d+)? ?(?:kg|kilos?|gr?|grammes?|lbs?|oz) [a-z][a-z' ]*?(?: (?:et|and) \d+(?:\.\d+)? ?(?:kg|kilos?|gr?|grammes?|lbs?|oz) [a-z][a-z' ]*?)*) (?:pour|for) ([2-9]|1\d)(?: (?:personnes?|pers|people|persons))?(?= *$| ?[;,+.]| et | avec | and | with )/g, (_, x, n) => x.replace(/\b(\d+(?:\.\d+)?) ?(?=(?:kg|kilos?|gr?|grammes?|lbs?|oz) )/g, (_: string, q: string) => `${Math.round((+q / +n) * 1000) / 1000} `))
    .replace(/\b([12]) tiers? d(?:e |')(?:1 )?/g, (_, n) => (n === '1' ? '0.33 ' : '0.67 ')).replace(/\b(?:1 )?packs? de (?=\d)/g, '').replace(/\bcannettes?\b/g, 'canette').replace(/\brondelles?\b/g, 'tranche').replace(/ (\d+ (?:parts?|morceaux?|tranches?) (?:de |d')[a-z' ]+?) sur \d+(?= )/g, ' $1')
    .replace(/\b(thes?|tisanes?|infusions?|cafes?|teas?|coffees?)((?: [a-z]+)?) (?:sans sucres?(?: ajoutes?)?|without sugar)\b/g, '$1$2').replace(/(?<!\b(?:au|a la|glaces?) )\b(thes?) (?:verts?|noirs?|blancs?)\b/g, '$1').replace(/\b(0\.\d+|1) (?:tablettes?|plaquettes?|plaques?) (?:de |d')chocolat\b/g, (_, n) => `${+n * 100} g chocolat`).replace(/\bcarreaux? (?=de choco)/g, 'carres ')
    .replace(/\b(0\.\d+) camemberts?\b/g, (_, n) => `${+n * 250} g camembert`).replace(/\b1 camembert entier\b/g, '250 g camembert').replace(/\b(\d+) tranches? (?:de |d')chorizo\b/g, (_, n) => `${+n * 5} g chorizo`)
    .replace(/(^ |[;,+] |\bdu |\bde )(?:poulet (?:au |du |avec du )?riz|riz (?:au |du |avec du )?poulet)(?= *$| ?[;,+.])/g, (m, a, i, all) => (m.trim() === all.trim() ? m : `${a}poulet et riz`)).replace(/\b(?:coquillettes?|spaghettis?|pennes?|macaronis?|tagliatelles?|fusillis?|farfalles?|linguines?|torsades?)((?: \d+ ?gr?)?) \(?crue?s?\b/g, 'pates$1 crues');
  // v0.10.309 · « 1 œuf entier et 3 blancs » : des blancs d'œuf, pas du poulet (ni du vin blanc) ; restes « d'hier » ; « un bout de comté » ; demi-poulet (la chair)
  if (/\boeufs?\b/.test(t)) t = t.replace(/\b(\d+) blancs?(?= ?[;,+.]| et | *$)/g, "$1 blanc d'oeuf");
  if (/\beggs?\b/.test(t)) t = t.replace(/\b(\d+) whites?(?= ?[;,+.]| and | *$)/g, '$1 egg white');
  t = t.replace(/ (?:d'(?:avant[- ])?hier(?: (?:soir|midi))?|de la veille)(?= )/g, '').replace(/\b(?:petits? )?bouts? (?=de |d')/g, 'morceau ').replace(/\b3 quarts? d(?:e |')(?:1 )?/g, '0.75 ').replace(/\b(?:1 )?box (?:de )?(?=\d)/g, '');
  t = t.replace(/(^ |[;,+] | et | puis )((?:\d+ )?)(?:sandwich(?:es)? )?grecs?(?= )/g, '$1$2kebab').replace(/\btacos? mexicains?\b/g, 'taco au boeuf').replace(/\brhums? arranges?\b/g, 'rhum').replace(/\bgateaux? (?:de )?patates?(?: douces?)?\b/g, 'gateau')
    .replace(/\bpommes? (?=(?:sarladaise|dauphine|duchesse|rissolee|grenaille|boulangere)s?\b)/g, 'pommes de terre ').replace(/(?<!yaourts? |danone )\bveloutes? (?=(?:de |d')(?!fruit|fraise|framboise|peche|abricot))/g, 'soupe ').replace(/\bpetits gateaux\b(?: secs)?/g, 'biscuits').replace(/\b([3-9]|\d\d) gateaux(?= ?[;,+.]| et | *$)/g, '$1 biscuits')
    .replace(/\bgratins? (?:de |d'|aux? )(?:courgettes?|legumes|aubergines?|poireaux?|brocolis?|epinards?|blettes?|chouchous?|christophines?|potiron|courges?|carottes|endives?)\b/g, 'gratin de legumes').replace(/\bgratins? (?:chouchous?|christophines?|courgettes?)\b/g, 'gratin de legumes')
    // un bâtonnet pané pèse 28 g, pas un filet
    .replace(/\b(\d+) (?:batonnets? (?:de )?(?:poissons?|colin|cabillaud|merlu)(?: panes?)?|fish (?:sticks?|fingers?))\b/g, (_, n) => `${+n * 28} g poisson pane`)
    // pesé cru : la table dit « sec »
    .replace(/\b(lentilles?(?: (?:corail|vertes?|blondes?))?)((?: \d+ ?gr?)?) \(?crue?s?\b/g, '$1$2 seches').replace(/\b(pois (?:chiches?|casses?)|haricots? (?:rouges?|blancs?|noirs?))((?: \d+ ?gr?)?) \(?crue?s?\b/g, '$1$2 secs')
    .replace(/\bboites? de raviolis?(?= ?[;,+.]| et | *$)/g, 'boite de ravioli au boeuf sauce tomate');
  if (isEn()) t = t.replace(/ (tuna|sardines?|salmon) in (?:[a-z]+ )?(?:oil|water|brine)(?= |$)/g, ' $1').replace(/ (?:on the (?:side|go|grill|road|cob)|in (?:an?|the|my) (?:bowl|cup|glass|mug|pan|oven|air fryer|microwave)|to go)(?= |$)/g, ' ')
    // « whey in water », « peanut butter on toast » : deux aliments ; « tuna in water » n'en est qu'un
    .replace(/ (\S+) (?:on|in|over|mixed with) (?=[a-z\d])/g, (m, w) => (/^(?:tuna|sardines?|salmon|peach(?:es)?|pears?|beans?|corn|pigs?)$/.test(w) ? m : ` ${w} ; `)).replace(/ an? (?=(?:half|quarter|dozen)\b)/g, ' ').replace(/ an? /g, ' 1 ');
  t = t.replace(/(\d+) ?½/g, '$1.5').replace(/½/g, '0.5').replace(/¼/g, '0.25').replace(/¾/g, '0.75')
    .replace(/(\d+) (\d)\/(\d)/g, (_, a, b, c) => String(+a + +b / (+c || 1))).replace(/(\d+)\/(\d+)/g, (_, a, b) => (+b ? String(Math.round((+a / +b) * 100) / 100) : a))
    .replace(/(\d+) ([a-z]+) et demie?\b/g, (_, a, u) => `${+a + 0.5} ${u}`).replace(/(\d+) (?:and|et) (?:a |1 )?(?:half|demie?)\b/g, (_, a) => String(+a + 0.5)).replace(/(?:\b1 )?\b(?:demie?|half)(?:-| )(?:of )?(?:1 )?/g, '0.5 ').replace(/(?:\b1 )?\b(?:quart|quarter)(?= d| of)/g, '0.25')
    .replace(/(?:\b1 )?\b(?:douzaine|dozen)\b/g, '12').replace(/(?:\b1 )?\bdizaine\b/g, '10').replace(/(\d) ?x (?=[a-z])/g, '$1 ').replace(/ x ?(\d+)\b/g, ' $1')
    .replace(/(?:environ|about|a peu pres|autour de|roughly) /g, '').replace(/\b1 peu (?:de |d')/g, '');
  t = t.replace(/\bquiche sans (?:lardons?|jambon|viande)\b/g, 'quiche legumes').replace(/\bdoeufs?\b/g, "d'oeuf").replace(/ (?:no|without|sans) (?:the )?[a-z]+(?= )/g, (x) => (/sucre|lactose|gluten|sugar|peau|skin/.test(x) ? x : ''));
  // v0.10.255 · « la moitié d'une pizza », « pizza la moitié », « 3/4 d'une pizza », « un reste de riz », « un tupper de pâtes »
  t = t.replace(/\b(?:la |1 )?moitie (?:de l'|de la |du |des |de |d')(?:1 )?/g, '0.5 ').replace(/(^ ?|[;,+] ?| et | puis )(?:1 )?((?:(?! et | puis )[a-z' ])+?),? (?:la |1 )?moitie(?= ?[;,+]| et | puis | *$)/g, '$10.5 $2')
    .replace(/\b(0\.\d+) d(?:e |')(?:1 )?/g, '$1 ').replace(/\b((?:\d+(?:\.\d+)? ?(?:kg|gr?|grammes?|ml|cl)|bols?|assiettes?|portions?|verres?|cuilleres?) (?:de |du |d')?)(?:petits? |grands? |gros |bons? )?(?:restes?|tupper(?:ware)?s?|gamelles?) (?:de la |de l'|du |des |de |d')/g, '$1').replace(/\b(?:1 |le |la |les |des |mon |ma |mes )?(?:petite?s? |grande?s? |gros(?:se)?s? |bon(?:ne)?s? )?(?:restes?|tupper(?:ware)?s?|gamelles?) (?:de la |de l'|du |des |de |d')/g, '1 ');
  // v0.10.256 · « deux tuppers de riz » ; un croissant au beurre n'est pas un croissant et du beurre ; plats composés, dits par ce qu'il y a dedans (chaque ligne se corrige)
  t = t.replace(/\b(\d+(?:\.\d+)?) (?:petits? |grands? |gros |bons? )?(?:restes?|tupper(?:ware)?s?|gamelles?) (?:de la |de l'|du |des |de |d')/g, '$1 ').replace(/\b(\d+(?:\.\d+)?) 1 (?=[a-z])/g, '$1 ')
    .replace(/\b(croissants?|biscuits?|petits? beurres?) (?:au|pur) beurre\b/g, '$1').replace(/\b(?:(\d+) )?petits? pains?\b(?! (?:au|aux|grille|suedois|de|a) ?)/g, (_, n) => `${(+n || 1) * 60} g baguette`).replace(/\b(?:1 )?grappe de raisins?\b/g, '150 g raisin')
    .replace(/\b(?:1 )?(?:assiettes? de |parts? de |portions? de )?rougail (?:de )?saucisses?\b/g, '150 g saucisse de toulouse et 100 g sauce tomate')
    .replace(/\b(?:1 )?poke ?(?:bowls?)?(?: (?:au |a la |a l'|de )?(saumon|thon|poulet|crevettes?|tofu))?(?= ?[;,+]| et | *$)/g, (_, x) => `150 g riz et 100 g ${x || 'saumon'} et 50 g avocat`);
  t = t.replace(/\b(0\.2?5) (?:poulets?|chicken)(?: (?:roti|grille|braise|fume))?(?= ?[;,+.]| et | and | avec | with | *$)/g, (_, n) => `${+n * 700} g poulet roti`);
  // expressions où le nombre fait partie du nom
  t = t.replace(/ (?:1 )?omelet(?:te)? (?:de |aux |a |avec |of |with )?(\d) (?:oeufs?|eggs?)\b/g, (_, n) => ` ${+n * 55} g omelette`).replace(/(\d)[- ]egg omelet(?:te)?/g, (_, n) => `${+n * 55} g omelette`)
    .replace(/\b7 ?up\b/g, 'limonade').replace(/\b(pizzas?|paninis?|tacos|pates?|tartes?|gratins?|burgers?)((?: aux)?) \d (fromages?|viandes?|saisons?|cheeses?)/g, '$1').replace(/\b(\d+) (?:fromages?|cheese) pizza/g, 'pizza').replace(/\b(cafes?|thes?) sucres?\b/g, '$1 et 1 sucre')
    // « une entrecôte de 250 g » : le poids est celui de la pièce
    .replace(/ (\d+) ([a-z' ]+?) de (\d+(?:\.\d+)?) ?(g|gr|kg|ml|cl|grammes?)(?= )/g, (_, n, x, g, u) => ` ${+n * +g} ${u} ${x}`)
    .replace(/(\d+) ?% /g, '$1% ').replace(/\b(?:1 )?noix de beurre/g, '10 g beurre').replace(/\b(?:1 )?noisette de beurre/g, '5 g beurre').replace(/\b(?:1 )?(?:filet|trait) d'huile/g, "10 g huile");
  // v0.10.283 : des noms coupés par « & » ou « and », menus et bols
  t = t.replace(/\b(?:peanut )?m ?& ?m'?s?(?= |$)/g, 'mms').replace(/\b(?:pb ?(?:&|and|n) ?j|pbj)(?: sandwich(?:es)?)?(?= |$)/g, 'pbj').replace(/\bham (?:and|n|&) cheese (?=sandwich|toastie|sub\b)/g, 'ham cheese ')
    .replace(/\bpates (?=beurre\b)/g, 'pates au ').replace(/ en papillotes?(?= |$)/g, '').replace(/\bpapillotes? (?:de |d'|au |aux )?(?=saumon|poisson|cabillaud|colin|lieu|truite|merlu|poulet|dinde|crevette|legume)/g, '').replace(/\btomates?[- ]mozza(?:rella)?(?= |$)/g, 'tomate et mozzarella')
    // ce qui est dit ensuite remplace ce que le menu contient d'habitude (« menu big mac avec un coca zéro » : une seule boisson)
    // v0.10.312 : « 2 menus big mac » : tout compte deux fois, « un demi-menu » : la moitié ; un menu de nuggets, c'est six pièces
    .replace(/\b(?:(\d+(?:\.\d+)?) )?menus? (big macs?|whoppers?|cheese ?burgers?|burgers?|hamburgers?|kebabs?|tacos|nuggets)\b([^;]*)/g, (_, n, x, z) => `${n ? `${/^nug/.test(x) ? +n * 6 : n} ` : ''}${x}${/frite|potatoe/.test(z) ? '' : n && +n !== 1 ? ` et ${+n * 150} g frites` : ' et frites'}${/coca|cola|\beau\b|\bjus\b|biere|limonade|orangina|fanta|sprite|oasis|\bthe\b|\btea\b|perrier|badoit/.test(z) ? '' : n && +n !== 1 ? ` et ${+n * 33} cl coca` : ' et coca'}${/^ (?!et |avec |puis |sans )[a-z\d]/.test(z) ? ' ,' : ''}${z}`).replace(/\b(\d+) (big mac|whopper|cheeseburger|burger) meals\b/g, (_, n, x) => `${n} ${x} and ${+n * 150} g fries and ${+n * 33} cl coke`).replace(/\b(big mac|whopper|cheeseburger|burger|nuggets?) meal\b/g, '$1 and fries and coke')
    .replace(/\b(?:1 )?(?:(chicken|steak|beef|veggie|tofu) )?(?:chipotle|burrito) (?:(chicken|steak|beef|veggie|tofu) )?bowl\b(?: with (chicken|steak|beef|tofu)\b)?/g, (_, a, b, c) => { const x = a || b || c || 'chicken'; return `180 g rice and 100 g black beans and ${x === 'veggie' ? '50 g avocado' : `110 g ${x}`} and 20 g cheese`; });
  t = t.replace(/\bmac(?:aroni)? (?:and|n|&) cheese/g, 'macaroni cheese').replace(/\bfish (?:and|n|&) chips/g, 'fish and fries').replace(/\bpeanut butter and (?:jelly|jam) sandwich/g, 'peanut butter sandwich').replace(/\b(\w+) and \w+ sandwich/g, '$1 sandwich').replace(/ (\d+) (?:\w+ )?tacos?(?= )/g, (x, n) => (isEn() ? ` ${n} taco` : x)).replace(/ 1 (?:baked|jacket) potato/g, ' 200 g potato').replace(/\bpatates?\b(?! douce)/g, 'pomme de terre').replace(/\b3 quarts? (?=d)/g, '0.75 ')
    .replace(/\b(?:petite?s?|grande?s?|gros(?:se)?s?|bon(?:ne)?s?|belle?s?|small|large|big) (?=(?:bols?|verres?|assiettes?|plats?|tasses?|tranches?|morceaux?|parts?|cuilleres?|poignees?|portions?|boites?|pots?|sachets?|paquets?|barquettes?|bouteilles?|canettes?|bowls?|glass|cups?|plates?|slices?|pieces?|handfuls?) )/g, '');
  return t.replace(/\s+/g, ' ').trim();
}

/* ---------- Quantités ---------- */
const UNIT = "kg|kilos?|gr?|grammes?|grams?|ml|cl|dl|litres?|liters?|l|fl\\.? ?oz|oz|ounces?|lbs?|pounds?|(?:cuill?(?:er(?:ee|e)?s?)?|c)\\.? ?a ?\\.?(?:soupe|s)\\b\\.?|cas|cs|tbsps?|tablespoons?|(?:cuill?(?:er(?:ee|e)?s?)?|c)\\.? ?a ?\\.?(?:cafe|c)\\b\\.?|cac|cc|tsps?|teaspoons?|cuill?er(?:ee|e)?s?|spoon(?:ful)?s?|tranches?|slices?|verres?|glass(?:es)?|bols?|bowls?|tasses?|mugs?|cups?|pots?|poignees?|handfuls?|boites?|cans?|tins?|canettes?|bouteilles?|bottles?|pintes?|pints?|doses?|scoops?|shakers?|carres?|squares?|parts?|portions?|servings?|morceaux?|pieces?|assiettes?|plats?|plates?|paves?|darnes?|gousses?|cloves?|boules?|batonnets?|bars?|coupes?|flutes?|shots?|grains?|strips?|rashers?|sachets?|bags?|paquets?|packets?|packs?|barquettes?|briquettes?|briques?|bolees?|splash(?:es)?|nuages?";
const OF = "(?: ?(?:(?:de la|des|de|du|of) |de l'|d'))?";
const NUMU = new RegExp(`^(\\d+(?:\\.\\d+)?) ?(?:(${UNIT})(?=[ ']|$)\\.?)?${OF} ?(.*)$`);
const LEADU = new RegExp(`^(${UNIT.replace('gr?|', '').replace('|l|', '|').replace('|cc|', '|')})(?: (?:de la|de l'|des|de|du|of) | d')(.+)$`);
const TAILU = new RegExp(`^(.+?)[ :]+(?:de )?(\\d+(?:\\.\\d+)?) ?(${UNIT})?\\.?$`);
/** Pièces des aliments de la table, d'après un mot du nom. */
const PIECE_W: Record<string, number> = { pizza: 350, nem: 60, rouleau: 80, blini: 15, echalote: 25, cracker: 5, aile: 40, pilon: 80, olive: 4, wing: 40, cornichon: 10, anchois: 4, meatball: 25, boulette: 25, endive: 150, poireau: 150, aubergine: 250, betterave: 120, samoussa: 35, samosa: 35, corne: 30, sardine: 50, farcie: 150, madame: 160, bagnat: 250, pastilla: 180, paupiette: 130, macaron: 20 };
/** Portion des aliments de la table (elle ne donne que des valeurs pour 100 g), d'après le début du nom ; la première ligne qui convient l'emporte, 0 : on garde 100 g.
    v0.10.283 : les plats aussi (« cassoulet, 100 g »), et plus « Pâtes en sauce » à 40 g comme du pâté ni « Canard en sauce » à 20 g comme une sauce. */
const PORTIONS: [RegExp, number][] = [
  [/déshydraté(?!e?s? reconst)|concentré|en poudre|^(?:Polenta.*à cuire|Salade verte|Graine|Vin cuisiné|Jus de citron|Glace|Purée de (?:fruits|pommes|marrons))/, 0], [/^Pâtes.*(?:[ ,]cuite|sauce)/, 250], [/^Pâté/, 40], [/^Pâte/, 0],
  [/^Couscous/, 400], [/^(?:Pizza|Pot-au-feu|Potée|Petit salé|Tajine|Cassoulet|Choucroute|Paëlla)/, 350], [/^(?:Bière|Cola)/, 330],
  [/^(?:Lasagnes|Moussaka|Parmentier|Hachis|Tartiflette|Navarin|Blanquette|Risotto|Endive|Soupe|Milkshake|Boeuf bourguignon|Canard en sauce|Piperade|Poulet basquaise|Poisson blanc .*sauce)|brandade/, 300],
  [/^(?:Diabolo|Boisson préparée à partir de sirop|Gratin|Aligot|Ravioli|Burrito|Flammenkueche|Pan bagnat|Cidre|Limonade|Jus)/, 250], [/^(?:Sandwich|Burger|Wrap|Fajita|Poêlée|Purée|Polenta|Taboulé|Salade|Nectar\b|Fondue de|(?:Riz|Semoule|Blé|Quinoa).*[ ,]cuit)|fondue savoyarde/, 200],
  [/^Pastilla/, 180], [/^Double cheeseburger/, 165], [/^(?:Croque-|Rouleau de printemps)/, 160], [/^(?:Vin\b|Quenelle|Omelette|Soufflé|Tourte|Pissaladière|Bouchée à la reine)|^(?!Olive).*farcie/, 150], [/^Paupiette/, 130], [/^Champagne|^(?!Gât|Sauce).*yaourt/i, 125],
  [/^(?:Cheeseburger|Hot-dog|Nem|Foie(?! gras| de morue)|Tarte)/, 120], [/^Charcuterie|^Mousse au chocolat|gâteau/i, 80], [/^Crêpe/, 70], [/^(?:Cake|Muesli|Pain .*graine)/, 60], [/^(?:Brownie|Foie gras|Foie de morue|Guacamole)/, 50], [/^(?:Rillettes|Mélange)/, 40],
  [/^(?:Olive|Chorizo|Cancoillotte)/, 30], [/^(?:Sauce|Parmesan|Crème chantilly)|cracker|fondue/i, 20], [/graine/, 15], [/^Huile/, 10],
];
export const portionW = (name: string): number => PORTIONS.find(([r]) => r.test(name))?.[1] || 0;
/** Une ligne de la table Ciqual, avec sa portion et son unité. */
export const tableRow = (r: any[]): any[] => { const g = portionW(r[0]); return [...r.slice(0, 5), g || 100, g && /^(?:Bière|Cola|Cidre|Limonade|Jus|Nectar\b|Vin\b|Champagne|Milkshake|Diabolo|Boisson préparée)/.test(r[0]) ? 'ml' : undefined]; };
const STRONG = /^(?:whisky|rhum|vodka|gin|pastis)/i;
/** Grammes (ou ml) pour une quantité, son unité et l'aliment choisi ; 0 : quantité peu crédible, on garde la portion habituelle. */
function grams(q: number, u: string, hit: any[]): number {
  const name = hit[0], portion = hit[5] || 100, W = WORDS, piece = W.PIECE[name] || PIECE_W[tokOf(name).find((x) => x in PIECE_W)], ml = hit[6] === 'ml', fat = /^huile/i.test(name);
  if (!u && name === 'Frites' && q < 4) return q * portion;   // « une frite » : une barquette
  // v0.10.283 : une part de pizza est un quart de l'entière (3 parts pesaient plus qu'une pizza) ; en anglais, « a slice » vient d'une grande pizza (environ 110 g)
  if (/^pizza/i.test(name) && /^(?:part|tranche|slice|morceau|piece)/.test(u)) return q * (isEn() ? 110 : 88);
  if (!u || /^(?:piece|pave|darne|gousse|clove|boule|baton|bar(?!q)|grain|strip|rasher|morceau)/.test(u)) return /^(?:strip|rasher)/.test(u) ? q * (W.SLICE[name] || piece || portion) : piece ? q * piece : /^morceau/.test(u) ? q * Math.min(portion, 50) : q >= 5 && !row(name) && !portionW(name) ? 0 : q * portion;   // table Ciqual : 100 g arbitraires
  if (/^(?:kg|kilo)/.test(u)) return q * 1000; if (/^g(?:r|$)/.test(u)) return q;
  if (u === 'ml') return q; if (u === 'cl') return q * 10; if (u === 'dl') return q * 100; if (/^l(?:$|it)/.test(u)) return q * 1000;
  if (/^fl/.test(u)) return q * 29.6; if (/^o(?:z|un)/.test(u)) return q * 28.35; if (/^(?:lb|pound)/.test(u)) return q * 453.6;
  if (/^(?:cc|cac|tsp|teasp)|^c.*a ?\.?c(?:afe)?\b/.test(u)) return q * (fat ? 4.5 : 5);
  if (/^(?:cs|cas|tbsp|tablesp|cuill|spoon)|^c.*a ?\.?s/.test(u)) return q * (fat ? 13 : 15);
  if (/^(?:tranche|slice)/.test(u)) return q * (W.SLICE[name] || (/^(?:pain|bread)/i.test(name) ? 35 : /fromage|cheddar|provolone|gouda|edam|emmental|gruyere|comte|havarti|raclette|cheese/.test(fold(name)) ? 20 : portion));
  if (/^part/.test(u)) return q * portion;
  if (/^(?:verre|glass)/.test(u)) return q * (/^vin|champagne/i.test(name) ? 125 : STRONG.test(name) ? 40 : ml ? 200 : portion);
  if (/^(?:tasse|cup|mug)/.test(u)) return q * (ml ? (/^caf|^thé/i.test(name) ? portion : 240) : W.CUP[name] || 150); if (/^(?:bol|bowl)/.test(u)) return q * (ml ? 300 : portion);
  if (/^(?:poignee|handful)/.test(u)) return q * 30; if (/^(?:dose|scoop|shaker)/.test(u)) return q * (/^glace/i.test(name) ? 60 : 30); if (/^(?:carre|square)/.test(u)) return q * 10;
  if (/^(?:coupe|flute)/.test(u)) return q * (ml ? 125 : portion); if (/^shot/.test(u)) return q * 40; if (/^pint/.test(u)) return q * 500;
  if (/^(?:splash|nuage)/.test(u)) return q * 20; if (/^bolee/.test(u)) return q * 250; if (/^brique/.test(u)) return q * (ml ? 200 : portion);
  if (/^canette/.test(u) || (/^(?:can|boite|tin)/.test(u) && ml)) return q * 330;
  if (/^(?:bouteille|bottle)/.test(u)) return q * (/^eau$/i.test(name) ? 500 : /^bi|cola/i.test(name) ? 330 : 750);
  return q * portion;   // pot, boîte, assiette, portion, sachet
}

/* ---------- Aliments ---------- */
/** Formes qu'on ne mange pas telles quelles, puis produits transformés : après les autres, sauf si on les demande. */
const DRY = /moulu|poudre|deshydrat|\bcrue?s?\b|\bsec\b|seche|concentre|lyophil|graine|farine/;
const PROC = /confiture|gelee|\bjus\b|gateau|sirop|nectar|tarte|muffin|sauce|huile|sandwich|puree|sorbet|melba|cookie|yaourt|smoothie|compote|mousse|graisse|fume|glace|cidre|sauge|foie|\bris\b|coeur|creme|pate a|lait a|chocolat|salade|soupe|cereal|cola|biscuit|gaufr|bonbon|dessert|fourre|\bsels?\b|cake|croquette|allege|aromatis|boisson/;
const near = (a: string, b: string) => { if (Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y; };
/** Mots sans effet sur l'aliment, retirés si rien ne correspond. */
const NOISE = /^(?:maison|mamie|mami|papa|maman|dimanche|entier|entiere|pese|party|takeout|takeaway|homemade|plain|vapeur|restaurant|resto|cantine|petit|petite|grand|grande|gros|grosse|large|small|fresh|classique|normal|normale|simple|bio)$/;
let VOC: Set<string> | null = null;
/** Mots connus (sans les épices ni les marques, qui attirent les fautes). */
const vocab = () => (VOC ||= new Set([...Object.entries(USUAL_BY || {}).filter(([, v]) => !/^(?:Sel,|Biscuits apé|Barre choc|Biscuit fourr|Cocktail|Bière|Limonade|Glace)/.test(v)).flatMap(([k]) => k.split(' ')), ...BASE.flatMap((b) => tokOf(b[0]))].filter((x) => x.length > 3 && !/\d/.test(x))));
function find(words: string, recent: any[], deep = true, fixed = false): any[][] {
  const W = tok(words), w = W.join(' '), en = isEn(), out: any[][] = [], put = (h) => { if (h && !out.some((x) => x[0] === h[0])) out.push(h); };
  if (!w || (deep && ADJ.test(fold(words).trim()) && !/^sucres?$/.test(w))) return out;   // « 80 g cru » n'est pas du poulet cru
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
  const water = /\beau\b|water/.test(f);
  for (const h of more.filter((h) => water || !/^eau miner/.test(fold(h[0]))).map((x, i): any[] => [score(x), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 12).map((x) => x[2])) put(row(h[0]) || tableRow(h));
  // une lettre d'écart (« bannane », « poullet curry ») quand rien ne correspond : on corrige les mots inconnus, une seule fois
  if (!out.length && !fixed) {
    const V = vocab(), X = W.map((x) => (x.length < 5 || V.has(x) ? x : [...V].find((v) => (v.length === x.length || x.length > 5) && near(v, x)) || x));
    if (X.join(' ') !== w) return find(X.join(' '), recent, true, true);
    const Y = W.filter((x) => !NOISE.test(x)); if (Y.length && Y.length < W.length) return find(Y.join(' '), recent, true, true);
  }
  return out.slice(0, 8);
}

/* ---------- Phrase → aliments ---------- */
const ADJ = /^(?:(?:(?:sans|without|no) [a-z]+|crue?s?|cuite?s?|natures?|grillee?s?|rotie?s?(?! de)|bio|frais|fraiches?|surgelee?s?|maison|sucree?s?|non|light|entiere?s?|allegee?s?|vapeur|bouillie?s?|dry|dried|uncooked|raw|cooked|grilled|baked|boiled|fresh|frozen|plain|skinless)(?: |$))+$/;
/** Coupe un morceau qui contient plusieurs quantités (dictée sans virgule). */
function deepCut(p: string, recent: any[]): string[] {
  const QTY = new RegExp(`(?:^| )\\d+(?:\\.\\d+)?(?: ?(?:${UNIT})(?= |$)| (?=[a-z]))`, 'g'), n = (p.match(QTY) || []).length + (/ \d+$/.test(p) ? 1 : 0);
  // « soupe de potiron 2 tranches de pain » : une seule quantité, au milieu
  const mid = n < 2 && /^([a-z][^\d]*?) (\d+(?:\.\d+)? (?!(?:kg|gr?|ml|cl|dl|l|oz)\b)(?:[a-z]+ (?:de |d'|of ))?[a-z]{3,}.*)$/.exec(p);
  if (mid && !new RegExp(`^\\d[\\d.]* ?(?:${UNIT})$`).test(mid[2]) && find(mid[1], recent, false).length + find(mid[1].replace(/^(?:[a-z]+) (?:de |d')/, ''), recent, false).length + +/^soupe/.test(mid[1])) return [mid[1], mid[2]];
  if (n < 2) return [p];
  if (/^[^\d]+ \d.* \d+$/.test(p)) return p.split(new RegExp(`(?<= \\d+(?: ?(?:kg|gr?|ml|cl|l|oz))?) (?=[a-z]{3})`));   // « eggs 3 bacon 40g toast 2 »
  if (/^\d/.test(p) || !new RegExp(`^[^\\d]+\\d+(?:\\.\\d+)? ?(?:kg|gr?|ml|cl|l|oz|grammes?)(?= |$)`).test(p)) return p.split(/ (?=\d+(?:\.\d+)?(?: |[a-z]))/);
  // « dinde 250 g riz 150 g brocoli » : la quantité suit l'aliment ; sauf si des ml tombent alors sur un solide (« porridge 60 g avoine 250 ml lait »)
  const after = p.split(new RegExp(`(?<=\\d ?(?:kg|gr?|ml|cl|l|oz|grammes?)) `)), before = p.split(/ (?=\d+(?:\.\d+)?(?: |[a-z]))/);
  const odd = (L: string[]) => L.filter((x) => { const m = /^(?:\d[\d.]* ?(ml|cl|l) (.+)|(.+?) \d[\d.]* ?(ml|cl|l))$/.exec(x), h = m && find(m[2] || m[3], recent, false)[0]; return h && h[6] !== 'ml'; }).length;
  return odd(after) > odd(before) ? before : after;
}
/** v0.10.283 · Ce qui suit un aliment reconnu (« poulet rôti [frites salade] ») : les aliments connus, l'un après l'autre. lost : un mot n'a rien donné.
    Un complément du premier (« gratin [de courgettes] frites », « poulet [sauce curry] ») n'est pas un aliment de plus. */
function tail(rest: string, recent: any[], dish: string): { L: string[]; lost: boolean } {
  const W = rest.split(' '), out: string[] = []; let lost = false;
  const known = (i, j) => (tok(W[j - 1]).length ? find(W.slice(i, j).join(' '), recent, false)[0] : null), end = (i) => { let j = Math.min(W.length, i + 5); while (j > i && !known(i, j)) j--; return j; };
  for (let i = 0; i < W.length && out.length < MT_MAX;) {
    const j = end(i), h = j > i ? known(i, j) : null;
    if (/^(?:sauce|sans|facon|style|type)$/.test(W[i]) ? !h : !out.length && /^(?:de|du|des|aux?|a|en)$|^d'/.test(W[i])) { lost = true; if (!/^d'/.test(W[i])) i++; while (i < W.length && !tok(W[i]).length) i++; i = Math.max(end(i), i + 1); continue; }
    if (h) { if (!dish || besides(h[0], dish) || h[6] === 'ml') out.push(W.slice(i, j).join(' ')); else lost = true; i = j; continue; }
    if (tok(W[i]).length && !ADJ.test(W[i])) lost = true; i++;
  }
  return { L: out, lost };
}
/** Plats et desserts dont la suite dit le parfum ou la garniture (« sorbet framboise », « cake jambon olives ») : seul un accompagnement s'ajoute. */
const FILLED = /^(?:Cake|Gratin|Tarte|Crêpe|Ravioli|Lasagnes|Sorbet|Glace|Yaourt|Compote|Gâteau|Mousse|Panna|Jus|Sirop|Crème)/;
const DISH = /^(?:Sushis|Sandwich|Kebab|Burrito|Smoothie|Salade (?:César|de pâtes)|Poulet curry|Pizza|Wrap|Burger|Cheeseburger|Panini|Hot-dog|Croque|Quiche|Galette complète|Couscous|Hachis|Lasagnes|Soupe|Muffin|Risotto|Pâtes (?:bolo|carbo))/, SIDE = /^(?:Frites|Riz|Chips|Semoule|Pommes de terre|Salade verte)/;
/** Ce qui accompagne vraiment un plat ; le pain, seulement à côté d'un plat qui n'en a pas (« soupe pain », « curry riz naan », pas « kebab pain pita »). */
const besides = (n: string, dish: string) => SIDE.test(n) || (/^(?:Pain (?:complet|naan|de campagne)|Baguette)$/.test(n) && /^(?:Soupe|Quiche|Lasagnes|Couscous|Hachis|Risotto|Poulet curry|Salade|Pâtes)/.test(dish));
/** Un parfum n'est pas un aliment de plus : « whey chocolat », « 3 BN chocolat », « éclair au café ». */
const FLAVORED = /^(?:Biscuit|Éclair|Barre|Whey|Donut|Muffin|Cookie|Macaron|Glace|Sorbet|Crème dessert|Yaourt)/, FLAVOR = /^(?:Chocolat (?:noir|au lait|blanc)|Café noir|Fraises|Framboises|Noisettes|Pistaches|Citron|Beurre de cacahuète)/;
/** Une suite de mots découpée en aliments connus, les plus longs d'abord ; null s'il en reste un inconnu ou s'il n'y en a qu'un. */
function segment(w: string[], recent: any[]): string[] | null {
  const L = w.map((x) => x.trim()).filter(Boolean), out: string[] = [];
  for (let i = 0; i < L.length && out.length < MT_MAX;) { let j = Math.min(L.length, i + 5); while (j > i && !find(L.slice(i, j).join(' '), recent, false).length) j--; if (j === i) return null; out.push(L.slice(i, j).join(' ')); i = j; }
  if (out.length < 2 || (isEn() && /^(?:chicken|beef|pork|tofu|shrimp|salmon)$/.test(L[L.length - 1]) && L.slice(0, -1).every((x) => /^(?:orange|lemon|lime|honey|sesame|coconut|cashew|garlic|butter|bbq|buffalo)$/.test(x)))) return null;   // « orange chicken » : un plat, pas une orange
  // un plat et ses ingrédients (« sandwich thon crudités », « tacos poulet ») : le plat seul, plus ce qui l'accompagne vraiment
  const name = (x: string) => find(x, recent, false)[0], d = out.find((x) => DISH.test(name(x)[0]));
  if (!d) { const N = out.map((x) => name(x)[0]), one = isEn() && FLAVORED.test(N[N.length - 1]) && N.slice(0, -1).every((x) => FLAVOR.test(x)) ? out.slice(-1) : out.filter((_, i) => !i || (N[i] !== N[i - 1] && !(FLAVORED.test(N[0]) && FLAVOR.test(N[i]) && !(/^Yaourt/.test(N[0]) && /^(?:fraise|framboise|noisette|pistache|strawberrie|raspberrie|hazelnut|pistachio)s$/.test(out[i]))))); return one; }   // « yaourt noisettes » au pluriel : de vraies noisettes
  return [`=${d}`, ...out.filter((x) => x !== d && (besides(name(x)[0], name(d)[0]) || name(x)[6] === 'ml') && !/^Smoothie/.test(name(d)[0]))];
}
/** Vide si ce n'est ni une liste ni une quantité (une recherche normale). */
export function parseMeal(text: string, alone = false): Item[] {
  if (!contentOk || text.trim().length < 3 || text.length > 1500) return [];
  let t = clean(text); const recent = recentMeals(Infinity);
  // v0.10.245 · « un curry avec 150 g de tofu, 200 ml de lait de coco et 150 g de riz » : les ingrédients font le plat, il ne compte pas en plus
  const plat = /^(?:1 )?(?:(?:bol|assiette|bowl|plate) (?:de |d'|of ))?([a-z' ]{3,34}?)(?: avec | with | ?: ?)(.+)$/.exec(t);
  if (plat && /\b(?:curry|porridge|sandwich|wok|gratin|burger|wrap|poke|buddha|bowl|smoothie|tacos?|fajitas?|tajine|chili|salade|salad|stir fry|oatmeal|overnight)\b/.test(plat[1])) {
    const ing = plat[2].split(/,| et | and /).filter((x) => /\d/.test(x) && !/frite|potatoes|chips|fries|coca|cola|coke|soda|\beau\b|water|biere|beer|\bvin\b|wine|\bjus\b|juice|limonade|glace|compote|^ ?1 (?:salade|the|cafe|tea|coffee)s? *$/.test(x));
    if (ing.length >= 2) t = plat[2];
  }
  let parts: string[] = [];
  for (const x of t.split(/\s*(?:[;+&]|,| et | avec | puis | sur | and | with | plus )\s*/).flatMap((x) => deepCut(x, recent)).map((y) => y.trim().replace(/^(?:puis|ensuite|then|entree|plat|dessert|en dessert|en entree|starter|main)(?: :)? (?=[a-z\d])/, '')).filter(Boolean)) {
    // « une glace, 2 boules », « un steak, 150 g »
    if (parts.length && /^1 /.test(parts[parts.length - 1]) && new RegExp(`^\\d+(?:\\.\\d+)? ?(?:${UNIT})$`).test(x) && !/^1 /.test(x)) { parts[parts.length - 1] = `${x} de ${parts[parts.length - 1].slice(2)}`; continue; }
    if (parts.length && /^1 (?:part|portion|assiette|bol|bowl|slice|plate|barquette)$/.test(x)) continue;   // « une pissaladière, une part »
    // « pâtes, 200 g » et « pomme, crue » : la quantité ou l'adjectif va avec l'aliment d'avant
    if (parts.length && (new RegExp(`^\\d+(?:\\.\\d+)? ?(?:${UNIT})$`).test(x) || ADJ.test(x)) && !/\d/.test(parts[parts.length - 1])) parts[parts.length - 1] += ` ${x}`;
    else if (parts.length && ADJ.test(x)) parts[parts.length - 1] += ` ${x}`;
    else parts.push(x);
  }
  parts = parts.slice(0, MT_MAX);
  let sure = alone || parts.length > 1;
  const items: Item[] = [], add = (words: string, q: number, unit: string, hits: any[][]) => items.push({ said: words, q, unit, usual: !q, hits });
  const put2 = (L: string[], q: number, unit: string, all = '') => L.forEach((x, k) => { const dish = x.startsWith('='), w = dish ? x.slice(1) : x; add(w, k ? 0 : q, k ? '' : unit, find(w, recent)); if (dish && L.length < 2) items[items.length - 1].near = true; });
  for (const p0 of parts) {
    const bp = /^(?:(\d+) )?(?:des )?bonbons? (?:au |aux )?piments?\b/.exec(p0); if (bp) { add(p0.replace(/^\d+ /, ''), +bp[1] || 0, '', find('falafel', recent)); items[items.length - 1].near = true; if (bp[1]) sure = true; continue; }   // v0.10.312 : beignets de pois de La Réunion, pas des sucreries
    const p = p0.replace(/^(?:cuite?s?|crue?s?|grillee?s?|vapeur) (?=[a-z]{3})/, '');
    let q = 0, unit = '', words = p.replace(/^(?:de la |de l'|du |des |de |d'|le |la |les |l'|some |the |mon |ma |mes |my )/, '');
    const a = NUMU.exec(p), b = !a && LEADU.exec(words), c = !a && !b && TAILU.exec(words), pc = /^\d+(?:\.\d+)?%/.test(p);
    // un poids tapé l'emporte toujours, où qu'il soit : « pavé de saumon 200 g », « quinoa 150 g cuit »
    const wt = !pc && [...` ${p} `.matchAll(/ (\d+(?:\.\d+)?) ?(kg|gr?|grammes?|grams?|ml|cl|dl|l|oz)(?= )/g)], one = wt && wt.length === 1 ? wt[0] : null, rest = one ? ` ${p} `.replace(one[0], ' ').replace(/\s+/g, ' ').trim() : '';
    if (one && /[a-z]{2}/.test(rest)) {
      const k = /^(\d+) (?!\d)(.+)$/.exec(rest), n = k ? +k[1] : 1; q = +one[1] * (n > 0 && n < 7 ? n : 1); unit = one[2];
      words = (k ? k[2] : rest).replace(/^(?:de la |de l'|du |des |de |d'|le |la |les |l'|some |of |the )/, '').replace(/ (?:de|of)$/, ''); const lu = LEADU.exec(words); if (lu) words = lu[2].trim();
    } else if (pc) { /* « 2% milk » : le nombre fait partie du nom */ }
    else if (a && a[3].trim()) { q = +a[1]; unit = a[2] || ''; words = a[3].trim(); const e = TAILU.exec(words); if (!unit && e?.[3] && find(e[1], recent).length) { q *= +e[2]; unit = e[3]; words = e[1]; } }
    else if (b) { q = 1; unit = b[1]; words = b[2].trim(); }
    else if (c && !/%$/.test(p)) { q = +c[2]; unit = c[3] || ''; words = c[1].trim(); }
    if (!(q <= 10000)) q = 0;
    if (unit && !/^(?:kg|gr?|ml|cl|l|oz)$/.test(unit) && usual(tok(`${unit} ${words}`).join(' '))) { words = `${unit} ${words}`; unit = ''; }   // « 1 carré frais »
    // « pâtes au beurre », « crêpes au nutella » : deux aliments connus ; un nom exact passe avant (« pain au chocolat »)
    const T = tok(words), named = (h) => T.every((x, i) => tokOf(h[0])[i] === x);
    const au = / (?:aux?|a la|a l') ?/.test(words) && !find(words, recent, false).length && !find(words, recent).some(named) ? segment(words.split(/ (?:aux? |a la |a l')/), recent) : null;
    if (au) { sure = true; put2(au, q, unit); continue; }
    let hits = words.length > 1 ? find(words, recent) : [];
    if (!hits.length && SIZE.test(words)) { SIZE.lastIndex = 0; const x = words.replace(SIZE, '').trim(), h = x ? find(x, recent) : []; if (h.length) { words = x; hits = h; } } SIZE.lastIndex = 0;
    // v0.10.245 · « grilled asparagus », « roasted potatoes » : la cuisson en tête ne doit pas faire perdre l'aliment
    if (!hits.length && isEn()) { const x = words.replace(/^(?:(?:grilled|baked|boiled|steamed|roasted|cooked|sauteed|pan[- ]seared|seared|fresh|frozen|organic|raw) )+/, ''); if (x !== words && x) hits = find(x, recent); }
    // « carré » ou « boîte » peuvent aussi être le début du nom : avec l'unité, si sans elle rien ne vient
    if (!hits.length && unit && !/^(?:kg|gr?|ml|cl|l|oz)$/.test(unit)) { const h = find(`${unit} ${words}`, recent); if (h.length) { hits = h; unit = ''; } }
    // v0.10.283 · « pâtes sauce tomate » donnait un fond de pizza, « thon riz » une salade de riz : un nom de la table qui commence autrement passe après des aliments connus
    const far = !isEn() && hits.length > 0 && words.includes(' ') && !row(hits[0][0]) && tokOf(hits[0][0])[0] !== T[0] && !find(words, recent, false).length;
    if ((!hits.length || far) && words.includes(' ')) {
      // « steak frites », « tartine beurre confiture » : des aliments connus écrits à la suite
      const S = segment(words.split(/ (?:de|du|on) | /), recent);
      const inside = far && S?.some((x, i) => i && ['de ', 'du ', 'des ', "d'"].some((d) => words.includes(` ${d}${x.split(' ')[0]}`)));   // « purée de carottes » : un seul plat
      if (S && !inside && !(q > 0 && /^(?:kg|gr?|gramm|ml|cl|oz)/.test(unit))) { sure = true;   // un poids donné vaut pour le plat entier : jamais tout sur le premier mot
        put2(S, q, unit); continue; }
    }
    // plat précis inconnu : le plus proche, d'après son nom principal (premier mot en français, dernier en anglais), et on le dit
    let close = false, more = '';
    if (!hits.length && (q > 0 || sure)) {
      const T2 = tok(words), tries = isEn() ? T2.map((_, i) => T2.slice(i + 1)).filter((x) => x.length) : T2.map((_, i) => T2.slice(0, T2.length - 1 - i)).filter((x) => x.length);
      for (const x of tries) {   // les mots trop vagues ne servent pas à deviner
        if (T2.some((z) => !x.includes(z) && /^(?:veg|soja|soy|seitan|tempeh|plant|sin$)/.test(z))) continue;   // v0.10.245 : « chili sin carne » n'est pas du chili con carne
        if (/^(?:blanc|filet|sauce|jus|barre|boule|galette|pain|petit|creme|lait|bar|bowl|roll|wrap|pudding|bun|juice|sauce|stick|mix|bol|salade|salad)$/.test(x.join(' '))) continue;
        const h = find(x.join(' '), recent, true, true).filter((y) => x.every((z, i) => (tokOf(y[0])[i] === z) || usual(x.join(' ')) === y[0] || (isEn() && tokOf(tr(y[0])).includes(z)))); if (h.length) {
          hits = h; close = true;
          // v0.10.283 · « poulet rôti frites salade » : la suite de la phrase n'est plus perdue (un poids donné vaut pour le plat entier). En anglais le nom vient à la fin, ce qui précède le décrit
          const R = words.split(' '), k = isEn() || /^(?:kg|gr?$|gramm|ml|cl|dl|l$|oz)/.test(unit) ? 0 : R.findIndex((_, i) => tok(R.slice(0, i + 1).join(' ')).join(' ') === x.join(' ')) + 1;
          if (k && k < R.length) { more = R.slice(k).join(' '); }
          break; } }
    }
    if (q > 0) sure = true;
    const Z = more ? tail(more, recent, DISH.test(hits[0][0]) || FILLED.test(hits[0][0]) ? hits[0][0] : '') : null;
    if (Z?.L.length) { sure = true; const main = items.length; add(Z.lost ? words : words.slice(0, -more.length).trim(), q, unit, hits); if (Z.lost) items[main].near = true; for (const w of Z.L) add(w, 0, '', find(w, recent)); continue; }
    add(words, q, unit, hits); if (close) items[items.length - 1].near = true;
  }
  // « porridge 60 g avoine » : le même aliment dit deux fois, la ligne avec sa quantité reste
  for (let i = items.length - 2; i >= 0; i--) if (!items[i].q && items[i + 1].q && items[i].hits[0] && items[i].hits[0][0] === items[i + 1].hits[0]?.[0]) items.splice(i, 1);
  return sure && items.some((x) => x.hits.length) ? items.slice(0, MT_MAX) : [];
}
/** L'aliment retenu pour une ligne, avec ses valeurs. */
export function pickOf(it: Item, k = 0) {
  const h = it.hits[k % Math.max(1, it.hits.length)]; if (!h) return null;
  // « des œufs », « pancakes » : au moins deux, quand la portion habituelle est d'une pièce
  const pc = WORDS.PIECE[h[0]], many = !it.q && pc >= 25 && (h[5] || 0) <= pc * 1.3 && /^[a-z']{3,}[sx](?: |$)/.test(it.said) && !/^(?:ananas|jus|noix|mais)/.test(it.said) ? (/pancake/.test(it.said) ? 3 : 2) * pc : 0;
  const side = !it.q && h[0] === 'Avocat' ? 75 : 0;   // sans quantité : un demi
  const w = it.q ? grams(it.q, it.unit, h) : 0, g = Math.max(1, Math.min(3000, Math.round(w || many || side || h[5] || 100))), v = (i) => Math.round((h[i] * g) / 10) / 10;
  // v0.10.245 : en anglais, un aliment dont la table n'a que le nom français garde les mots tapés
  const said = isEn() && !(k % Math.max(1, it.hits.length)) && tr(h[0]) === h[0] && !row(h[0]) ? it.said.charAt(0).toUpperCase() + it.said.slice(1) : h[0];
  return { name: said, g, u: h[6] || 'g', usual: !w, kcal: Math.round((h[1] * g) / 100), p: v(2), ...(h[3] == null ? {} : { c: v(3), f: v(4) }) };
}
/** Le bloc en tête des résultats, ou '' pour une recherche ordinaire. L'aliment choisi d'un toucher tient au texte, pas à la phrase entière. */
export function mealTextHTML(q: string, alone = false): string {
  const off = UI.mt?.off || [], L = parseMeal(q, alone).filter((x) => !off.includes(x.said)); if (!L.length) { UI.mt = null; return ''; }
  const alt = UI.mt?.alt || {}, P = L.map((it) => pickOf(it, alt[it.said] || 0)), ok = P.filter(Boolean), k = ok.reduce((s, x) => s + x.kcal, 0);
  UI.mt = { q, alt, off, list: ok };
  return `<div class="mt"><div class="section-label">${tr('Ton repas')}</div>
    ${L.map((it, i) => { const x = P[i]; return x ? `<div class="mt-line"><button class="food-row mt-row" data-action="mt-alt" data-i="${i}" data-w="${esc(it.said)}" ${it.hits.length > 1 ? '' : 'disabled'}><span class="grow"><b>${esc(tr(x.name))}</b><br><span class="small muted">${it.near ? `${tr('le plus proche de « {x} »', { x: esc(it.said) })} · ` : ''}${dec(x.g)} ${x.u}${U() === 'lb' && x.u === 'g' && x.g >= 15 ? ` (${dec(Math.round(x.g / 2.835) / 10)} oz)` : ''}${x.usual ? ` (${tr('portion habituelle')})` : ''} · ${x.kcal} kcal · ${tr('{n} g prot.', { n: Math.round(x.p) })}</span></span>${it.hits.length > 1 ? ic('swap') : ''}</button>${L.length > 1 ? `<button class="icon" data-action="mt-off" data-w="${esc(it.said)}" aria-label="${esc(tr('Retirer {x}', { x: tr(x.name) }))}">${ic('x')}</button>` : ''}</div>`
      : `<div class="food-row mt-row mt-no"><span class="grow"><b>${esc(it.said)}</b><br><span class="small muted">${tr('pas trouvé : cherche-le seul')}</span></span></div>`; }).join('')}
    ${ok.length ? `<button class="primary block mt-go" data-action="mt-add">${ok.length < L.length ? tr('Ajouter {n} sur {m} · {k} kcal', { n: ok.length, m: L.length, k }) : tr(pl(ok.length) ? 'Ajouter les {n} aliments · {k} kcal' : 'Ajouter · {k} kcal', { n: ok.length, k })}</button>` : ''}
    ${L.length >= MT_MAX ? `<p class="small muted center mt-tip">${tr('{n} aliments au plus à la fois.', { n: MT_MAX })}</p>` : ''}
    <p class="small muted center mt-tip">${tr('Estimation : vérifie avant d\'ajouter.')}${L.some((x) => x.hits.length > 1) ? ` ${tr('Pas le bon ? Touche-le pour en essayer un autre.')}` : ''}</p></div>`;
}
export const ACTIONS_MT: Record<string, (el: any) => any> = {
  'mt-alt': (el) => {
    const m = UI.mt; if (!m) return;
    const w = el.dataset.w, i = el.dataset.i; m.alt = { ...m.alt, [w]: (m.alt[w] || 0) + 1 }; buzz(6);
    const l = $('#meal-list'), y = l?.scrollTop || 0; if (l) { l.innerHTML = mealListHTML(m.q); l.scrollTop = y; l.querySelector?.(`[data-action="mt-alt"][data-i="${i}"]`)?.focus?.({ preventScroll: true }); }
  },
  // v0.10.245 : une ligne de trop se retire
  'mt-off': (el) => { const m = UI.mt; if (!m) return; m.off = [...(m.off || []), el.dataset.w]; buzz(6); const l = $('#meal-list'), y = l?.scrollTop || 0; if (l) { l.innerHTML = mealListHTML(m.q); l.scrollTop = y; } },
  'mt-add': () => { const m = UI.mt; if (!m?.list?.length) return; UI.mt = null; const day = UI.tray?.day || '', A = m.list.map(({ usual, ...x }) => ({ ...x, m: 'g' })), q: any = $('#meal-q'), l = $('#meal-list');
    // v0.10.257 : comme le « + », la feuille reste ouverte pour le café ou le dessert ; « Retirer » et « Terminé » apparaissent en bas
    if (q && l && $('#meal-tray')) { q.value = ''; trayAdd(A, '', A.length > 1 ? tr('{n} aliments', { n: A.length }) : ''); l.innerHTML = mealListHTML(); l.scrollTop = 0; return; }
    closeSheet(); addMeals(A, day); },
};
