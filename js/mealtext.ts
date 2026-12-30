import { kcalP } from './foodobj.ts';
import { plusTag } from './plusui.ts';
import { trayAdd } from './foodlog.ts';
import { getLang, pl, tr } from './i18n.ts';
import { WORDS, contentOk } from './content.ts';
import { $, UI, dec, esc, fold, U } from './core.ts';
import { BASE, EN_FOOD_WORDS } from './foods.ts';
import { FOODS, SNACKS, bigRank, bigRow as bigLine, foodHits, mealListHTML, recentMeals } from './home.ts';
import { addMeals, openMealSheet } from './nutrition.ts';
import { plusAsk, plusOn, plusQuiet } from './plus.ts';
import { isMinor, profileOf } from './plan.ts';
import { buzz, closeSheet, ic } from './ui.ts';
/* Stedy · mealtext.ts (v0.10.223, réécrit en v0.10.225) : écrire (ou dicter) son repas en une phrase dans le champ de recherche :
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
/** La même, dans la grande table de la langue. */
const bigRow = (n: string) => { const r = bigLine(n); return r ? tableRow(r) : null; };

/** v0.10.283 · L'aliment qu'on veut dire d'habitude par ces mots, ou celui qui porte ce nom : le premier de la recherche. */
export function usualRow(q: string): any[] | null {
  if (!contentOk) return null;
  const c = clean(q).replace(/^1 /, ''); return find(q, [], false)[0] || (c && find(c, [], false)[0]) || null;
}

/* ---------- Mise au propre ---------- */
const N1: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, quinze: 15, one: 1, two: 2, three: 3, four: 4, five: 5, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, vingt: 20, quatrevingt: 80, trente: 30, quarante: 40, cinquante: 50, soixante: 60, twenty: 20, thirty: 30, forty: 40, fifty: 50 };
/** « deux cent cinquante » → 250, « vingt-cinq » → 25. */
function digits(t: string) {
  const w = Object.keys(N1).join('|');
  return t.replace(/\bquatre[ -]vingts?\b/g, 'quatrevingt').replace(new RegExp(`\\b(?:(?:${w}|cents?|hundred|mille)(?:[ -](?=(?:${w}|cents?|hundred|mille)\\b)|\\b))+`, 'g'), (m) => {
    const L = m.trim().split(/[ -]/); let tot = 0, cur = 0;
    for (const x of L) { if (/^cent|^hundred/.test(x)) cur = (cur || 1) * 100; else if (x === 'mille') { tot += (cur || 1) * 1000; cur = 0; } else { if (L.length === 2 && cur && N1[x] === cur + 1 && cur < 10) return `${cur + 0.5}${/ $/.test(m) ? ' ' : ''}`; if (cur && cur < 20 && cur % 100 && N1[x] < 20) return m; cur += N1[x]; } }
    return `${tot + cur}${/ $/.test(m) ? ' ' : ''}`;
  });
}
/* ---------- v0.10.313 · Phrases de tous les jours ---------- */
// v0.10.314 : un point suivi d'un chiffre est une virgule (« à 9,90 € », « à 5,5 % »), pas une fin de phrase : le menu était partagé entre 9 convives
const END = '(?= *$| ?(?:[;,+]|\\.(?!\\d))| et | puis | avec | and | with )', r3 = (x: number) => String(Math.round(x * 1000) / 1000);
const WEIGHT = /^(\d+(?:\.\d+)?) ?(?=(?:kg|kilos?|gr?|grammes?|lbs?|pounds?|oz|ounces?|l|litres?|cl|ml) )/;
/** Un plat fait pour plusieurs : chacun en a une portion. Le reste (pizza, bouteille, cookie…) se coupe en parts égales. */
const BATCH = /\b(?:plats?|marmite|cocotte|saladier|casserole|lasagnes?|gratins?|tajines?|couscous|paellas?|raclettes?|fondues?|hachis|parmentier|tartiflettes?|choucroutes?|cassoulet|chili|curry|blanquette|pot[- ]au[- ]feu|bourguignon|risotto|soupes?|salades?|pates|spaghettis?|riz|quiches?|tartes?|gateaux?|planches?|rougail|poelee|puree|gigot|cote de boeuf|pasta|spaghetti|lasagnas?|soup|salad|pies?|cakes?|stew|platter|rice|mafe|yassa|colombo|ragout|daube|waterzooi|omelettes?|(?<![a-z] )rotis?|(?:pot )?roast(?! chicken)|dindes?|chapons?|turkey|buches?|galettes? des rois|cheesecakes?|tiramisus?|mousse|brownies?|flans?|clafoutis|charlotte|fraisier|crumble|brioches?|far breton)\b/;
const ONE_OF = /^(?:pounds?|lbs?|livres?|kilos?|kg|litres?|l|parts?|assiettes?|bols?|portions?|barquettes?|tranches?|verres?|tasses?|cups?|boites?|pots?(?! roast)|cans?|tins?|bags?|slices?|bowls?|plates?|pieces?|sandwich(?:s|es)?|menus?|formules?)\b/;
/** Ce qui se partage d'habitude, même cité avant : « une pizza et un coca pour 2 ». */
const SHARED = /^(?:pizzas?|(?:poulets?|chickens?) (?:entiers?|rotis?)|baguettes?|bouteilles?|bottles?|camemberts?|pasteques?|plats?|paquets?)\b/;
/** « une pizza pour deux », « à partager à 3 », « 1 kg de poulet, 500 g de riz pour 4 » : la part d'une personne. */
function shares(t: string): string {
  // « pour 4 personnes : 500 g de pâtes, 400 g de viande », « on était 4, on a mangé 2 pizzas » : le nombre est dit d'abord
  t = t.replace(/^ (?:repas )?(?:pour|for) (\d+)(?: (?:personnes?|pers|people))? ?: ?(.+?) *$/, (_, n, x) => ` ${x.split(/ ?[,;] ?/).join(` pour ${n} ; `)} pour ${n} `)
    .replace(/^ (?:on (?:etait|est)|nous etions|we were) (?:a )?(\d+)(?: [a-z]+)? ?(?:,|et|and) (?:(?:on|nous|we) (?:a |avons )?(?:mange|bu|pris|commande|partage|had|ate|shared) )?(.+?) *$/, (_, n, x) => (/^(?:j'ai|jai|i) /.test(x) ? ` ${x.replace(/^\S+ (?:mange |bu |pris |had |ate )?/, '')} ` : ` ${x.replace(/ ?, ?/g, ` pour ${n} , `)} pour ${n} `))
    .replace(/\b(?:1 )?packs? de (?=\d)/g, '')
    // ma part est déjà dite : « la moitié d'une pizza pour deux », « un quart de tarte pour 4 » ; « une pizza et demie pour 3 »
    .replace(/((?:moitie|quarts?|tiers) (?:d'|de |du |des )[a-z\d' ]+?) (?:pour|a|for) \d+(?: personnes?)?(?= *$| ?[;,+.]| et )/g, '$1').replace(/\b(\d+) ([a-z]+) et demie?(?= (?:pour|a|entre) \d)/g, (_, n, x) => `${+n + 0.5} ${x}`)
    // « steak haché à 5 », « une baguette à 1,20 » : des matières grasses ou un prix, pas des convives
    .replace(/((?:^| )(?:hache|steaks?|viande|boeuf|fromage blanc|creme(?: fraiche)?|lait|yaourt|skyr|jambon|cottage)(?: [a-z]+)?) a (\d+)(?= *$| ?(?:[;,+]|\.(?!\d))| et | avec )/g, '$1 $2%').replace(/ (?:a \d+\.\d+|(?:for|pour) [$€£]?\d+\.\d\d)(?= *$| ?(?:[;,+]|\.(?!\d))| et | and | puis | avec | with )/g, '');
  t = t.replace(/(?: (?:pour|a|for) \d+(?: (?:personnes?|people))?)? (?:(?:a moi |a lui |a elle )?(?:tout |toute )?seule?|(?:all )?by myself|on my own)(?= *$| ?[;,+.])/g, '')   // « une pizza pour deux à moi tout seul » : entière
    .replace(/(^ ?|[;,.] ?| et )(?:(?:on a|on s'est|nous avons|j'ai|jai|we|i|i've) )?(?:partagee?s?|split|shared) ([^;,.]+?)(?= *$| ?[;,.])/g, (_, a, x) => a + (/ (?:a|en|entre|avec|between|with) (?:nous )?(?:\d+|\d+ [a-z]+|m[aoey]n? [a-z]+|mes [a-z]+|an? [a-z]+)$/.test(x) ? x.replace(/ (?:a|en|entre|between) (?:nous )?(\d+)$/, ' pour $1').replace(/ (?:avec|with) (\d+) [a-z]+$/, (_: string, n: string) => ` pour ${+n + 1}`).replace(/ (?:avec|with) [a-z\d]+ [a-z]+$/, ' pour 2') : `${x} pour 2`));
  t = t.replace(/\b(\d+) ?(?:-|ou|a|or|to) ?(\d+)(?= (?:personnes?|pers|people)\b)/g, (_, a, b) => String((+a + +b) / 2))
    .replace(/ (?:qu'on a |to |a )?(?:partage(?:r|es?)?|shared?|split|divisee?s?) (?:avec|with) (?:1|m[aoy]n?|mes|an?) (?:[a-z]+)(?= *$| ?[;,+.]| et )/g, ' pour~2 ')
    .replace(new RegExp(` (?:qu'on a |a |to )?(?:(?:partage(?:r|es?)?|shared?|split|divisee?s?)(?: (?:a|en|entre|pour|par|between|among|for|by))?|pour|for|a|entre|between) (?:nous |us )?(\\d+(?:\\.\\d+)?)(?: (?:personnes?|pers|people|persons?|convives|amis|friends|enfants|kids|ways))?${END}`, 'g'), ' pour~$1 ')
    .replace(new RegExp(` (?:a |to )(?:partager|share)${END}`, 'g'), ' pour~2 ').replace(/ pour~1 /g, ' ').replace(/ {2,}/g, ' ').replace(/\b(\d+|an?) (?:douzaines?|dozen) (?:de |d'|of )?(?=[^;,]* pour~\d)/g, (_, n) => `${(+n || 1) * 12} `);
  const part = (x: string, n: number) => {
    x = x.replace(/^(?:an?|1|the) (?=\d+(?:\.\d+)? ?(?:oz|ounces?|lbs?|pounds?|gr?|kg|cl|ml) )/, '');
    const w = WEIGHT.exec(x); if (w) return r3(+w[1] / n) + x.slice(w[1].length);
    const own = / de (\d+(?:\.\d+)?)(?= ?(?:kg|kilos?|gr?|grammes?)$)/.exec(x); if (own) return `${x.slice(0, own.index)} de ${r3(+own[1] / n)}${x.slice(own.index + own[0].length)}`;   // « une côte de bœuf de 1 kg pour deux »
    const m = /^(?:(\d+(?:\.\d+)?|an?|la|le|1e|notre|the|our) )?(.*)$/.exec(x)!; let q = +m[1] || (m[1] ? 1 : 0), y = m[2];
    const half = /^(?:demie?|half)[- ](?:of )?(?:an? )?/.exec(y); if (half) { q = (q || 1) / 2; y = y.slice(half[0].length); }
    if (!q) return x;
    if ((BATCH.test(y) && !ONE_OF.test(y)) || /^(?:paquets?|packets?|bags?|bacs?|pots? de glace|tubs?)\b(?!.*\d)/.test(y)) return `1 ${y}`;   // un paquet de chips compte 30 g : c'est déjà la part d'une personne
    y = y.replace(/^(?:grande?s?|gros(?:se)?s?|petite?s?|large|big|small|whole|roast(?:ed)?|rotisserie) +/, '');
    if (/^(?:poulets?|chickens?)(?: (?:entiers?|rotis?|fermiers?|grilles?|braises?|fumes?|whole|roast(?:ed)?))*$/.test(y)) return `${r3((700 * q) / n)} g poulet roti`;
    const big = /^(?:bouteilles?|bottles?) (?:de |d'|of )(coca|coke|cola|soda|limonade|orangina|ice tea|the glace)\b/.exec(y); if (big) return `${r3((150 * q) / n)} cl ${big[1]}`;
    return `${r3(q / n)} ${y}`;
  };
  return t.split(/(?<=;)/).map((s) => {
    let done = '';
    for (let i = 0, m; i < 9 && (m = / pour~(\d+(?:\.\d+)?)(?= |$)/.exec(s)); i++) {
      const n = Math.min(30, Math.max(1, +m[1])), L = s.slice(0, m.index).split(/( et | and | puis | avec | with | ?, | ?, ?(?=[a-z\d])| \+ )/), last = L.length - 1; let k = last, heavy = false;
      // les quantités qui se suivent se partagent ensemble dès que l'une est un poids ; citée avant, une pizza entière aussi
      const it = (j: number) => L[j].trim(), chain = (j: number) => WEIGHT.test(`${it(j)} `) || (parseFloat(it(j)) >= 2 && !/^\d+(?:\.\d+)? pour/.test(it(j)));
      if (/^(?:\d|an? )/.test(it(last)) && !SHARED.test(it(last).replace(/^\S+ /, ''))) { heavy = WEIGHT.test(`${it(last)} `); k -= 2; }
      while (k >= 0 && chain(k) && !/^ (?:avec|with) $/.test(L[k + 1] || '')) { heavy ||= WEIGHT.test(`${it(k)} `); k -= 2; }
      for (let j = last; j >= 0; j -= 2) { const y = it(j).replace(/^(?:\d+(?:\.\d+)?|an?|la|le|the) /, ''); if (j === last || (heavy && j > k) || SHARED.test(y)) L[j] = L[j].replace(/\S.*\S|\S/, (x) => part(x, n)); }
      done += L.join(''); s = s.slice(m.index + m[0].length);   // ce qui suit ne se partage pas une deuxième fois
    }
    return done + s;
  }).join('');
}
const BURGER = "big ?macs?|whoppers?|(?:double |triple )?cheese ?burgers?|double cheese|royal (?:cheese|deluxe|bacon)|mc ?chickens?|mc ?firsts?|cbo|big tasty|filets?[- ]o[- ]fish|quarter pounders?|(?:chicken |fish )?burgers?|hamburgers?|kebabs?|durums?|tacos|(?:chicken |mc ?)?nuggets?|tenders?|wraps?|paninis?|hot[- ]?dogs?|sandwich(?:e?s)?";
/** Ce qui décrit le plat du menu, et n'est pas un aliment de plus : « menu burger végétarien », « menu tacos 2 viandes ». */
const OF_IT = /^(?: (?:(?:au|a la|aux) )?(?:maison|bacon|poulet|chicken|poisson|fish|thon|tuna|saumon|jambon|boeuf|beef|viande|dinde|vegetarien(?:ne)?s?|vegan|veggie|vege|(?:double|triple) (?:steak|cheese|viande)|steak|crudites|complete?|classique|simple|[1-4] (?:viandes?|fromages?|steaks?)|[mlx]+))+(?= *$| ?[;,+.]| et | avec | and | with | sans | no | sauces? )/;
const NO_FRIES = / (?:sans|no|without|ni) (?:les? |la |de |the )?(?:frites?|fries|potatoe?s)\b/, NO_DRINK = / (?:sans|no|without|ni) (?:les? |la |de |the )?(?:boissons?|coca|cola|coke|soda|drinks?)\b(?! zero| light)/;
/** Un menu : ce qu'on nomme, des frites et une boisson, sauf ce qui est dit autrement ; plusieurs menus dans une phrase, chacun le sien. */
function menus(t: string): string {
  t = t.replace(new RegExp(`\\b(?:burger king|mc ?do|macdo|mc ?donald'?s?|kfc|quick) (?=(?:${BURGER})\\b)`, 'g'), '').replace(/\b(?:la |1 )?(?:moitie (?:d'|de |du )(?:1 )?|demi[- ])(?=menus?\b)/g, '0.5 ').replace(/\b(?:half )(?:of )?(?:an? )?(?=[a-z ]+ meal\b)/g, '0.5 ').replace(new RegExp(`(?:\\b(\\d+(?:\\.\\d+)?|an?) )?(?:large |medium |small )?(?:(\\d+)[- ]?(?:pieces?|pcs?|pc)? )?\\b(${BURGER}) meals?\\b`, 'g'), (_, n, k, x) => `${+n || 1} menu ${k ? `${k} ` : ''}${x}`)
    .replace(new RegExp(`\\b(?:menus? )?(?:maxi )?best ?of (?=(?:${BURGER})\\b)`, 'g'), 'menu ').replace(/(?: et| ?,| avec| puis| and| with| plus| \+) (?=(?:\d+(?:\.\d+)? )?(?:grands? |petits? )?menus? )/g, ' ; ');
  // ce qui est dit ensuite remplace ce que le menu contient d'habitude (« menu big mac avec un coca zéro » : une seule boisson)
  // v0.10.312 : « 2 menus big mac » : tout compte deux fois, « un demi-menu » : la moitié ; un menu de nuggets, c'est six pièces, sauf si le nombre est dit
  t = t.replace(new RegExp(`\\b(?:(\\d+(?:\\.\\d+)?) )?(?:grands? |petits? )?menus? (?:(?:maxi|giant|geant|xx?l|large|moyen|normal|medium) )?(?:de |avec )?(?:(\\d+) )?(${BURGER})\\b([^;]*)`, 'g'), (_, n, k, x, z) => {
    const m = +n || 1, nug = /nugget/.test(x), ten = /tender/.test(x), pcs = (nug || ten) && !k ? /^ (?:de |x ?|par )?(\d+)(?: (?:pieces?|morceaux?|pcs?)\b)?(?= *$| ?[,+.]| et | avec | and | with | sans | no | sauces? )/.exec(z) : null; if (pcs) { k = pcs[1]; z = z.slice(pcs[0].length); }
    const fries = !NO_FRIES.test(z) && !/frite|potatoe|fries/.test(z), drink = !NO_DRINK.test(z) && !/coca|cola|coke|\beau\b|water|\bjus\b|juice|biere|beer|limonade|orangina|fanta|sprite|oasis|ice tea|milkshake|7 ?up|\bthe\b|\btea\b|perrier|badoit/.test(z);
    z = z.replace(NO_FRIES, '').replace(NO_DRINK, '').replace(/^ (?:maxi|xx?l|large|giant|geant|moyen|normal)\b/, ''); const of = OF_IT.exec(z); if (of) { x += of[0]; z = z.slice(of[0].length); } if (/^wraps?$/.test(x)) x = 'wrap poulet'; if (/^(?:kebab|durum|tacos|panini|sandwich)/.test(x)) z = z.replace(/^ sauces? (?!et |avec )[a-z]+(?: (?:et|&) [a-z]+(?=[ ;,]*$))?/, '');   // la sauce est déjà dans le kebab
    x = x.replace(/ (?:(?:double|triple) (?:steak|viande)|[23] steaks)$/, (y: string) => (/^(?:ham)?burgers?/.test(x) ? ' double' : y)).replace(/^(?:ham)?burgers?(?: maison)? double$/, 'double cheeseburger');
    const c = m * (+k || (nug ? 6 : ten ? 3 : 1));
    return `${n || c !== 1 ? `${r3(c)} ` : ''}${x}${fries ? (m === 1 ? ' et frites' : ` et ${r3(m * 150)} g frites`) : ''}${drink ? (m === 1 ? ' et coca' : ` et ${r3(m * 33)} cl coca`) : ''}${/^ (?!et |and |with |avec |puis |sans )[a-z\d]/.test(z) ? ' ,' : ''}${z}`;
  });
  t = t.replace(/\b(?:(\d+) )?(?:menus? (?:enfants?|kids?)|(?:nuggets? )?happy meals?|kids?'? meals?)(?: nuggets)?\b/g, (_, n) => `${(+n || 1) * 80} g nuggets et ${(+n || 1) * 80} g frites`);
  return t.replace(/\b([2-9]) (?:menus?|formules?) (?=[a-z])/g, '$1 portions de ').replace(/\b(?:1 )?(?:menus?|formules?) (?:(?:midi|maxi) )?(?=[a-z\d])/g, '');
}
/** Plats absents de la table, dits par ce qu'il y a dedans, en grammes pour une assiette (chaque ligne se corrige) ; « 300 g de biryani » et « 2 bibimbaps » suivent la quantité dite. */
const MADE: [string, (a?: string) => [number, string][]][] = [
  ["(?:riz )?(?:thi?e+b(?:ou)?|(?:thieb|tieb|thiebou|tiebou)[- ]?(?:ou)?[- ]?d?ie+n+e?)(?: (?:au |de |a la )?(poisson|poulet|viande|boeuf))?", (a) => [[250, 'riz'], [120, a || 'poisson'], [100, 'legumes sautes']]],
  ['poulets? dg', () => [[150, 'poulet'], [150, 'plantain'], [100, 'legumes sautes']]],
  ['(?:chakchoukas?|shakshukas?|chekchoukas?|tchoutchoukas?)', () => [[110, 'oeufs'], [200, 'ratatouille']]],
  ['bibimbaps?', () => [[200, 'riz'], [80, 'boeuf'], [55, 'oeuf'], [100, 'legumes sautes']]],
  ["(?:(?:lamb|agneau) (?:biryanis?|briyanis?)|(?:biryanis?|briyanis?) (?:d'|a l')?agneau)", () => [[250, 'riz'], [120, 'agneau']]],
  ['(?:(?:chicken|poulet) )?(?:biryanis?|briyanis?)(?: (?:de |au )?poulet)?', () => [[250, 'riz'], [120, 'poulet']]],
  ["(?:carr?i|cary|carry|kari) (?:de |d')?(porc|boeuf|poisson|thon|canard|crevettes?)", (a) => [[150, a!], [100, 'sauce tomate']]],
  ['salades? (?:de |au |aux )?chevres? chauds?', () => [[60, 'salade'], [60, 'chevre'], [40, 'baguette'], [15, 'vinaigrette']]],
  ['salades? nicoises?', () => [[80, 'salade'], [80, 'thon'], [55, 'oeuf dur'], [100, 'tomate'], [80, 'haricots verts'], [15, 'vinaigrette']]],
  ['fondues? bourguignonnes?', () => [[200, 'boeuf'], [30, 'mayonnaise']]],
  ['(?:soupes? |beef )?(?:pho|pho bo)(?: (?:au )?(?:boeuf|beef))?(?: soups?)?', () => [[200, 'pates'], [80, 'boeuf']]],
  ['(?:bo |boeuf )?(?:luc |loc )lac', () => [[200, 'riz'], [120, 'boeuf']]],
  ['garba', () => [[250, 'attieke'], [100, 'thon']]],
  ['rougail (?:de )?(morue|crevettes?|poisson|boeuf|porc)', (a) => [[120, a!], [100, 'sauce tomate']]],
  ['planches? (?:mixtes?|aperos?|(?:de |a )?charcuterie et (?:de )?fromages?|(?:de )?fromages? et (?:de )?charcuterie)', () => [[60, 'charcuterie'], [60, 'fromage']]],
  ['planches? (?:de )?(charcuterie|fromages?)', (a) => [[80, a!]]],
  ['cafes? gourmands?', () => [[150, 'cafe'], [50, 'mousse au chocolat'], [50, 'creme brulee']]],
];
const MADE_RE = MADE.map(([re]) => new RegExp(`(?:\\b(\\d+(?:\\.\\d+)?|an?) ?(?:(kg|gr?|grammes?) (?:de |d'|of )|(?:(?:bol|assiette|plat|portion|bowl|plate|part)s? (?:de |d'|of ))?))?\\b${re}(?=[ ;,+]|$)`, 'g'));
/** Fautes courantes, et plats absents de la table dits par ce qu'il y a dedans (chaque ligne se corrige). */
function said(t: string): string {
  t = t.replace(/ (?:pour|a|for) \d+(?:\.\d+)? ?(?:euros?|€|balles|dollars?|bucks|quid)(?=[ ;,+])/g, '').replace(/\b(\d) demie?s? (?=pizzas?|avocats?|baguettes?|pommes?|bananes?|melons?|sandwich)/g, (_, n) => `${+n / 2} `).replace(/\b(\d+) cornichons?\b/g, (_, n) => `${+n * 10} g cornichon`).replace(/\b(\d+) mini[- ]?(pizzas?|(?:cheese|ham)?burgers?)\b/g, (_, n, x) => `${+n * (x[0] === 'p' ? 30 : 40)} g ${x}`).replace(/\btartelettes?\b/g, 'tarte').replace(/\bacras?\b/g, 'accras').replace(/\b(?:demi[- ]|0\.5 )poulets?(?: rotis?)? (?=(?:frites|riz|salade|puree)\b)/g, '350 g poulet roti et ').replace(/\bbeignets? (?:de |d'|aux? )?haricots?\b/g, 'beignets de legumes').replace(/\bgalettes? (?:de |au )ble noir\b/g, 'galette de sarrasin').replace(/\b(?:poivrons?|courgettes?|aubergines?) farcie?s?\b/g, 'tomate farcie').replace(/\b(tacos) (?:[mlx]+ )(?=\d viandes?\b)/g, '$1 ').replace(/\bfromages? blans?\b/g, 'fromage blanc').replace(/\bpou?ll?ai(?:t|s|es?)\b/g, 'poulet').replace(/\bspagh?ett?i(?:e?s)?\b/g, 'spaghetti').replace(/\bpattes? (?=carbo|bolo|au|a la|et)/g, 'pates ').replace(/\bpattes? de poulet\b/g, 'cuisse de poulet').replace(/\bbolognese?s?\b/g, 'bolognaise').replace(/\byaou?rs?\b/g, 'yaourt').replace(/\bkafes?\b/g, 'cafe').replace(/\brizz\b/g, 'riz').replace(/\bas+iet+es?\b/g, 'assiette').replace(/\baricots?\b/g, 'haricots').replace(/\bognons?\b/g, 'oignon').replace(/\bpomes? de terre\b/g, 'pommes de terre').replace(/\bchocola\b/g, 'chocolat').replace(/\bmaafe\b/g, 'mafe').replace(/\b(\d+)000[- ]?feuilles?\b/g, '$1 mille feuille')
    .replace(/(?<!(?:pignons?|graines?|pommes?) )\bdu pins?\b/g, 'du pain').replace(/ pure(?= *$| ?[;,+.]| et )/g, ' puree').replace(/\bdu poison\b/g, 'du poisson')
    .replace(/\b(?:spaghetti|tagliatelles?|pennes?|macaronis?|linguines?|coquillettes?|pates|rigatonis?|fusillis?)( \d+ ?gr?)? (?:a la |alla )?(carbo|bolo)[a-z]*\b/g, (_, w, x) => `pates ${x === 'carbo' ? 'carbonara' : 'bolognaise'}${w || ''}`);
  // « 200 g de tenders » : le poids est dit, seul le nom change
  t = t.replace(/( \d+(?:\.\d+)? ?(?:kg|gr?|grammes?|oz|ounces?|lbs?|pounds?) (?:de |d'|of )?)(?:(?:buffalo|bbq|hot|chicken) )*(churros?|onion rings?|tenders?(?: de poulet)?|wings?|petits? fours?(?: sales?)?)(?= *$| ?[;,+.]| et | avec | and | with )/g, (_, w, x) => `${w}${x[0] === 'c' ? 'donut' : x[0] === 't' ? 'nuggets' : x[0] === 'p' ? 'toasts ou canapes sales' : x[0] === 'w' ? (isEn() ? 'chicken wing' : 'ailes de poulet') : 'beignets de legumes'}`);
  // la bière se dit par son verre ou sa couleur : « une pinte de blonde » n'est pas une lentille
  t = t.replace(/\b(pintes?|verres?|chopes?|canettes?|bouteilles?|demis?|pints?) (?:de |d'|of )?(?:blondes?|ambrees?|rousses?|ipas?|pressions?)\b/g, '$1 de biere').replace(/(^ ?|[;,+] ?| et | puis )(\d+) (?:blondes?|ipas?)(?= *$| ?[;,+.]| et | avec )/g, '$1$2 biere').replace(/\bballons? (?=de (?:vin|blanc|rouge|rose)\b)/g, 'verre ').replace(/\b(\d+(?:\.\d+)?) (?:pichets?|carafes?) (?=de (?:vin|blanc|rouge|rose|biere)\b)/g, (_, n) => `${+n * 50} cl `).replace(/\b(\d+ cl) de (blanc|rouge|rose)(?= *$| ?[;,+.]| et | avec )/g, '$1 de vin $2').replace(/\b(\d+) demis? de biere\b/g, (_, n) => `${+n * 25} cl biere`).replace(/(^ ?|[;,+] ?| et | puis | avec )(\d+|an?) (?:pintes?|chopes?|pints?)(?: de biere)?(?= *$| ?[;,+.]| et | avec | and | with )/g, (_, a, n) => `${a}${(+n || 1) * 50} cl biere`)
    .replace(/(^ ?|[;,+] ?| et | puis )([1-9]) demis?(?= *$| ?[;,+.]| et )/g, (_, a, n) => `${a}${+n * 25} cl biere`).replace(/\b(verres?|bouteilles?|pichets?|coupes?|ballons?) de (blanc|rouge|rose)(?= *$| ?[;,+.]| et | avec )/g, '$1 de vin $2').replace(/\b(cafes?|coffees?|thes?|teas?) (?:avec|with) (?:(?:1|an?|du|some) )?(?:(?:peu|touch|bit) (?:de |of ))?(?:lait|milk)(?= *$| ?[;,+.]| et | and | \d)/g, '$1 et 40 ml lait');
  // plats du monde
  MADE.forEach(([, f], i) => { t = t.replace(MADE_RE[i], (_, n, u, x) => { const L = f(typeof x === 'string' && !/^\d/.test(x) ? x : undefined), k = u ? (+n * (u === 'kg' ? 1000 : 1)) / L.reduce((s, y) => s + y[0], 0) : +n || 1; return L.map(([g, y]) => `${Math.max(1, Math.round(g * k))} g ${y}`).join(' et '); }); });
  t = t.replace(/\bharira\b/g, 'chorba').replace(/\bcabri\b/g, 'agneau').replace(/\bbobuns?\b/g, 'bo bun').replace(/\bbo bun (?:au )?(?:boeuf|poulet|crevettes?)\b/g, 'bo bun').replace(/\bcoca (?:cherry|vanille)\b/g, 'coca').replace(/\bdouble (?:ham)?burgers?\b/g, 'double cheeseburger')
    .replace(/\bbeignets? (?:au |aux |a la |a l')(?:chocolat|nutella|pommes?|confiture|framboise|sucre)\b/g, 'donut').replace(/\b(?:(\d+) )?churros?\b/g, (_, n) => `${(+n || 4) * 25} g donut`).replace(/\b(?:bananes? )?plantains? frite?s?\b/g, 'plantain')
    .replace(/\bsautes? de (?=porc|veau|boeuf|dinde|poulet|canard|agneau)/g, '').replace(/\b(?:moelleux|coulants?|mi[- ]?cuits?|fondants?) (?:au |a l[ea'] ?)?choco(?:lat)?s?\b/g, 'gateau au chocolat coeur fondant').replace(/\b1 (?:fondant|moelleux|mi[- ]?cuit)(?= *$| ?[;,+.]| et )/g, '1 gateau au chocolat coeur fondant').replace(/\b1 fondue(?= *$| ?[;,+.]| et | avec )/g, 'fondue savoyarde').replace(/\btartares? de (?=saumon|thon)/g, '').replace(/\b(?:pains? )?bouchons? gratines?\b/g, 'sandwich').replace(/\bgalettes? des rois(?! (?:a la |aux? )?pommes?| (?:a la )?frangipane)/g, 'galette des rois frangipane').replace(/\bpains? bagnats?\b/g, 'pan bagnat').replace(/\bpains? suisses?\b/g, 'viennoiserie');
  // portions qui ne se devinent pas : louches, barres, ailes, canapés, brochettes, canettes, sandwichs au centimètre
  if (isEn()) t = t.replace(/\b(?:(\d+|an?) )??(?:subway )?(?:(6|12|foot)[- ]?(?:inch(?:es)?|in|long) )?(?:(chicken|turkey|tuna|ham|meatball|steak|veggie|italian|blt) )?subs?(?= *$| ?[;,+.]| and | with )/g, (_, n, c, x) => `${(+n || 1) * (c && c !== '6' ? 400 : 200)} g sandwich${/tuna/.test(x) ? ' au thon' : /chicken|turkey/.test(x) ? ' au poulet' : ''}`);
  t = t.replace(/\b(\d+) louches? (?:de |d')/g, (_, n) => `${+n * 120} g `).replace(/\b(\d+) barres? de chocolat (au lait|noir|blanc)\b/g, (_, n, x) => `${+n * 20} g chocolat ${x}`).replace(/\b(?:(\d+) )?(?:(?:buffalo|bbq|hot) )?(?:chicken wings|wings)\b/g, (_, n) => `${(+n || 6) * 40} g ${isEn() ? 'chicken wings' : 'ailes de poulet'}`).replace(/\b(?:(\d+) |an )?onion rings\b/g, (_, n) => `${(+n || 6) * 20} g beignets de legumes`).replace(/\b(?:(\d+) |an? )?actimels?\b/g, (_, n) => `${(+n || 1) * 100} g ${isEn() ? 'yogurt' : 'lait fermente a boire nature sucre'}`).replace(/\b(?:(\d+) )?bri(?:ck|k)s? au (?:thon|fromage|poulet|poisson)\b/g, (_, n) => `${(+n || 1) * 100} g samoussa`)
    .replace(/\b([2-9]|\d\d) (?:petits? )?(?:toasts?|canapes?) (?:de |d'|du |aux? |a la |a l')(foie gras|tarama|saumon(?: fume)?|tapenade|houmous|rillettes|guacamole|chevre|thon)\b/g, (_, n, x) => `${+n * 10} g baguette et ${+n * 15} g ${x}`).replace(/\b(?:(\d+) )?petits? fours?(?: sales?)?(?= *$| ?[;,+.]| et )/g, (m, n) => (isEn() ? m : `${(+n || 4) * 15} g toasts ou canapes sales`))
    .replace(/\b(\d+) (?:brochettes? )?(?:de )?yakitoris?\b/g, (_, n) => `${+n * 35} g yakitori`).replace(/\b(?:(\d+) )?(?:chicken )?tenders?\b(?: de poulet)?/g, (_, n) => `${(+n || 3) * 45} g nuggets`).replace(/\b(?:(\d+) )?monsters?(?: energy)?\b(?! munch)/g, (_, n) => `${(+n || 1) * 500} ml red bull`).replace(/\b(?:(\d+) )?p'?(?:e?tits?) wraps?\b/g, (_, n) => `${(+n || 1) * 120} g wrap poulet`)
    .replace(/\b(?:(\d+) |an? )?sandwich(?:s|es)?((?: (?!et |avec )[a-z]+){0,3}?) (?:de )?(15|30) ?cm\b/g, (_, n, x, c) => `${(+n || 1) * (c === '30' ? 400 : 200)} g sandwich${x}`).replace(/\bfoot ?long(?: subs?)?\b/g, 'sub 30 cm')
    .replace(/\b(?:(\d+) )?(?:(?:subway )?subs?|subways?)(?: (?:au |a la )?(poulet|thon|dinde|chicken|tuna|turkey|steak|jambon))?(?: (?:de )?(15|30) ?cm)?(?= *$| ?[;,+.]| et | avec | and | with )/g, (_, n, x, c) => `${(+n || 1) * (c === '30' ? 400 : 200)} g sandwich${/thon|tuna/.test(x) ? ' au thon' : /poulet|dinde|chicken|turkey/.test(x) ? ' au poulet' : ''}`)
    .replace(/\b(?:starbucks|mc ?do(?:nald'?s?)?|macdo|burger king|kfc|picard) (?=[a-z]{3})(?!et |avec |and |with )/g, '').replace(/ (?:au|du|de|chez|from|at) (?:le )?(?:starbucks|mc ?do(?:nald'?s?)?|macdo|burger king|bk|kfc|quick)(?= )/g, '');
  if (isEn()) t = t.replace(/ for (?:breakfast|lunch|dinner)(?= )/g, '').replace(/\b(?:an? |1 )?thirds? of (?:an? |the )?/g, '0.33 ').replace(/\b2 0\.33 /g, '0.67 ').replace(/\b(steaks?|burgers?|sausages?|eggs?) and chips\b/g, '$1 and fries').replace(/\b(?:an? |1 )?(?:roast dinner|sunday roast)s?\b/g, '120 g roast beef and 200 g potatoes and 100 g carrots').replace(/\b(1|2|3|an?) (?:california|(?:spicy )?tuna|salmon|dragon|rainbow|philadelphia|avocado|cucumber|sushi) rolls?\b/g, (_, n) => `${(+n || 1) * 180} g sushi`).replace(/\b(?:(\d+|an?) )?avocado toasts?\b/g, (_, n) => `${(+n || 1) * 75} g avocado and ${+n || 1} toast`)
    .replace(/\b(?:1 |an? )?(?:full )?english breakfast\b/g, '2 fried eggs and 2 strips of bacon and 1 sausage and 100 g baked beans and 1 slice toast').replace(/\b(?:(\d+) |an? )?(?:cheese |chicken )?quesadillas?\b/g, (_, n) => `${(+n || 1) * 60} g wrap and ${(+n || 1) * 60} g cheddar`).replace(/\b(?:chicken )?caesar wraps?\b/g, 'chicken wrap');
  else t = t.replace(/\bpotatoes\b/g, 'frites').replace(/\b1 (?:buddha |veggie |healthy )?bowls? (?!cake)(?:de |avec |: ?)?(?=[a-z\d])/g, '').replace(/\b(?:1 )?poke ?(?:bowls?)?(?: (?:au |a la |a l'|de )?(saumon|thon|poulet|crevettes?|tofu))(?: (?:avocat|mangue|edamame|concombre|riz|legumes?|et))+(?= ?[;,+]| *$)/g, 'poke $1');
  return t;
}

function clean(text: string) {
  // v0.10.309 · « 2 œufs (120 g) » : le poids entre parenthèses est celui de la ligne ; « 150g poulet/200g riz » : deux aliments
  const own = (x: string) => x.replace(/([^,;+()\n]*?)\( ?(?:soit |ou )?(\d+(?:[.,]\d+)?) ?(?:grammes?|gr?) ?(?:de )?(crue?s?|cuite?s?|secs?|seches?|raw|cooked|dry|uncooked) ?\)/g, (_, a, n, w) => (/\d ?(?:g|gr|grammes?|kg)\b/.test(a.split(/ (?:et|avec|puis|and|with) /).pop()!) ? `${a} ` : `${a}(${n} g) ${/^(?:cuit|cooked)/.test(w) ? '' : /^s/.test(w) && /\b(?:riz|pates?|lentilles?|pois|haricots?|quinoa)\b/.test(a) ? 'crues' : w === 'dry' ? 'uncooked' : w}`))   // seul poids donné : il compte
    .replace(/\( ?(\d+(?:[.,]\d+)?) ?(?:grammes?|gr?) (?:chacune?s?|chaque|piece|each) ?\)/g, ' de $1 g ').replace(/([^,;+()\n]*?)\( ?(?:env(?:iron)?\.? ?|~ ?)?(\d+(?:[.,]\d+)?) ?(grammes?|gr?|ml|cl|oz) ?\)/g, (_, a, n, u) => { const i = Math.max(...[' et ', ' avec ', ' puis ', ' and ', ' with '].map((k) => (a.lastIndexOf(k) + 1 && a.lastIndexOf(k) + k.length))), b = a.slice(i); return /^\s*\d[\d.,]* ?(?:g|gr|ml|cl|oz)\b/.test(b) ? `${a} ` : `${a.slice(0, i)} ${n} ${u} ${b.replace(/^\s*(?:\d+(?:[.,]\d+)?|une?|deux|trois|quatre|cinq|six|an?|one|two|three|four|five)\s+/, '')} `; });
  let t = ` ${own(fold(text).replace(/([a-z]{3}) ?\/ ?(?=\d|[a-z]{3})/g, '$1 ; ')).replace(/[’`]/g, "'").replace(/[()«»"]/g, ' ').replace(/(\d),(\d)/g, '$1.$2').replace(/\s*\n+\s*[-•*]?\s*/g, ' ; ').replace(/\s+/g, ' ').trim()} `;
  const t0 = t; if (isEn()) t = t.replace(/ (?:at |@ ?)?\d{1,2}(?:[:.]\d\d)? ?[ap]\.?m\b\.? ?[:,-]? ?/g, ' ');   // v0.10.314 · « 7am coffee » : une heure, pas sept cafés
  // « 300 calorie protein bar » : des calories, pas des grammes ; la portion habituelle
  t = t.replace(/ [1-9]\d{1,3} ?(?:kcals?|cals?|calories?)(?: (?:of|de)(?= )| (?=d'))?(?= )/g, '');
  if (t !== t0 && !/\d|[;,+]| (?:and|with|et|avec) |^ +(?:an?|une?|the|some|my|i|had|we|just|half|one|two|three|four|five|six|breakfast|lunch|dinner|snack) /.test(t)) t = ` 1${t}`;   // un seul aliment : une portion, pas une recherche « 8am oatmeal » qui ne trouve rien
  if (isEn()) t = t.replace(/ {2,}/g, ' ').replace(/\b((?:dark |milk )?chocolate) \d\d ?%/g, '$1');   // « dark chocolate 85% » n'est pas un steak à 85 % de maigre
  const lead = (x: string) => x.replace(/^ (?:(?:bah|euh|ben|alors|donc|puis|et|um+|uh+|so|ok|well|bon)[ ,]+)+/, ' ').replace(/^ (?!(?:[a-z' ]+: ?)\d+ ?(?:kg|gr?|ml|cl|l|oz)\b|(?:repas )?(?:pour|for) (?:deux|trois|quatre|cinq|six|sept|huit|two|three|four|five|seven|eight) ?:)[a-z][a-z' ]{1,30} ?: ?/, ' ').replace(/^ (?:hier(?: (?:soir|midi|matin))?|aujourd'hui|ce (?:matin|midi|soir)|(?:au |midi )?(?:resto|restaurant|cantine)|(?:a|le|au|pour le)? ?(?:petit[- ]?dej(?:euner)?|midi|dejeuner|diner|gouter|collation|apero(?:tif)?)|(?:for )?(?:breakfast|lunch|dinner|snack)|this (?:morning|afternoon|evening)|tonight|today|yesterday)(?= )[ ,:]*/, ' ')
    
    .replace(/^ (?:(?:j'ai|jai|g|j ai|on a|i|i've|i have|we) )?(?:just |juste |bien )?(?:mange|bu|pris|had|ate|eaten|eat|drank|drunk) /, ' ');
  // v0.10.245 · « ground beef 80/20 » : maigre et gras, pas une fraction
  t = t.replace(/\b(\d\d) ?\/ ?(\d\d)\b/g, (m, a, b) => (+a + +b === 100 ? ' ' : m)).replace(/ {2,}/g, ' ');
  t = t.replace(/(?:\bdemi[- ]?|\b1 ?\/ ?2 ?)ecreme(?=s?\b)/g, 'demiecreme');   // « lait demi-écrémé » n'est pas une moitié
  t = lead(lead(t.replace(/^ [-•*] ?/, ' '))).replace(/ (?:for (?:breakfast|lunch|dinner)|(?:au|pour le|ce) (?:petit[- ]?dej(?:euner)?|dejeuner|diner|gouter|midi|matin|soir)) $/, ' ')
    .replace(/([;,.] )(?:et |puis )?(?:(?:ce|le|hier) (?:matin|midi|soir)|(?:a )?midi|(?:soir|matin)(?= ?:)|au (?:petit[- ]?dej(?:euner)?|dejeuner|diner|gouter)|(?:breakfast|lunch|dinner|snack|(?:petit[- ]?)?dejeuner|petit[- ]dej|diner|gouter|collation)(?= ?:)|this (?:morning|afternoon|evening)|tonight)(?= |:) ?:?/g, '$1');
  t = t.replace(/\b(un|deux|trois|\d) demis? (?:de )?(?:biere|pression)s?\b/g, (_, n) => `${(N1[n] || +n) * 25} cl biere`);   // au café, « un demi » fait 25 cl
  // v0.10.314 : « a dozen wings », « une demi-douzaine d'huîtres » : le nombre d'abord, avant les plats comptés à la pièce
  t = digits(t).replace(/\b(?:(?:an?|1) )?(?:demi[- ]?e?[- ]?douzaine|half[- ](?:(?:an?|1) )?dozen)(?: (?:of|de)(?= )| (?=d'))?/g, '6').replace(/\b(?:(\d+|an?) )?(?:douzaines?|dozens?)\b(?: (?:of|de)(?= ))?/g, (_, n) => String((+n || 1) * 12)).replace(/\b(\d+) d'(?=(?:onion rings?|ailes?)\b)/g, '$1 ');
  t = said(menus(shares(t).replace(/ (?:avec|pour|entre|chez|with|for) (?:(?:mon|ma|mes|les?|la|nos|notre|\d+|my|the|our) )?(?:enfants?|gosses|amis?|amies?|copains?|copines?|potes?|famille|mari|femme|fils|fille|collegues?|parents|soeurs?|freres?|kids|children|friends?|family|husband|wife|coworkers?)(?= *$| ?[;,+.]| et | and )/g, ''))); // avec qui on mange n'est pas un aliment
  t = t.replace(/ (\d+) ?l ?(\d{1,2})(?= (?:d'|de |of ))/g, ' $1.$2 l').replace(/\b(?:1 )?(?:demi[- ]?e?[- ]?douzaine|half[- ](?:1 )?(?:a )?dozen)\b/g, '6');   // « 1l5 d'eau », « une demi-douzaine »
  if (isEn()) t = t.replace(/\b(?:dry|uncooked) (?=(?:[a-z]+ )?(?:rice|lentils?|quinoa|couscous)\b)/g, 'raw ').replace(/\b(?:dry|uncooked|raw) (?:pasta|spaghetti|penne|macaroni)\b/g, 'dry pasta').replace(/\b(?:1 |an? )?couple (?:of )?/g, '2 ').replace(/\b(?:1 |a )?few /g, '').replace(/\b(oats|oatmeal) (?:dry|uncooked|raw)\b/g, '$1').replace(/\b(?:dry|uncooked|raw) (?=oats|oatmeal)/g, '').replace(/\begg whites? omelet(?:te)?s?\b/g, 'egg whites');
  // une glace enrobée ou un cornet n'est pas une boule de glace ; un sirop à l'eau n'est pas du sirop d'érable
  t = t.replace(/\b(?:(\d+) )?(?:magnums?|esquimaux?)\b/g, (_, n) => `${(+n || 1) * 75} g glace ou creme glacee batonnet enrobage chocolat`).replace(/\b(?:(\d+) )?(?:cornets?|cones?) (?:de |d')glaces?\b/g, (_, n) => `${(+n || 1) * 70} g glace ou creme glacee cone`).replace(/\b(?:(\d+) )?(?:mc ?flurr(?:y|ies)s?|sundaes?)\b/g, (_, n) => `${(+n || 1) * 170} g glace`)
    .replace(/\bverres? de sirop\b(?! d'erable)(?: (?:de |d')[a-z]+)?/g, "sirop de menthe a l'eau");
  // « 2 ou 3 clémentines », « 2-3 carrés » : entre les deux ; « une vingtaine d'amandes » ; « 600 g pour deux »
  t = t.replace(/\b(\d+) ?(?:-|ou|a|or|to) ?(\d+)(?= ?[a-z])/g, (m, a, b) => (+b > +a && +b <= +a * 2 ? String((+a + +b) / 2) : m)).replace(/\b(?:1 )?(quinz|vingt|trent)aine(?= d)/g, (_, x) => String({ quinz: 15, vingt: 20, trent: 30 }[x as 'vingt'])).replace(/\b(\d+) ?(gr?|grammes?) pour 2(?: personnes?)?(?= )/g, (_, n) => `${+n / 2} g`)
    .replace(/\b([12]) tiers? d(?:e |')(?:1 )?/g, (_, n) => (n === '1' ? '0.33 ' : '0.67 ')).replace(/\b(?:1 )?packs? de (?=\d)/g, '').replace(/\bcannettes?\b/g, 'canette').replace(/\brondelles?\b/g, 'tranche').replace(/ (\d+ (?:parts?|morceaux?|tranches?) (?:de |d')[a-z' ]+?) sur \d+(?= )/g, ' $1')
    .replace(/\b(thes?|tisanes?|infusions?|cafes?|teas?|coffees?)((?: [a-z]+)?) (?:sans sucres?(?: ajoutes?)?|without sugar)\b/g, '$1$2').replace(/(?<!\b(?:au|a la|glaces?) )\b(thes?) (?:verts?|noirs?|blancs?)\b/g, '$1').replace(/(?<!moitie d')\b(0\.\d+|1) (?:tablettes?|plaquettes?|plaques?) (?:de |d')chocolat\b/g, (_, n) => `${+n * 100} g chocolat`).replace(/\bcarreaux? (?=de choco)/g, 'carres ')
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
    .replace(/(\d+) ([a-z]+(?: (?:au|aux|de|a la) [a-z]+)?) et demie?\b/g, (_, a, u) => `${+a + 0.5} ${u}`).replace(/(\d+) (?:and|et) (?:a |1 )?(?:half|demie?)\b/g, (_, a) => String(+a + 0.5)).replace(/(?:\b1 )?\b(?:demie?|half)(?:-| )(?:of )?(?:1 )?/g, '0.5 ').replace(/(?:\b1 )?\b(?:quart|quarter)(?= d| of)/g, '0.25')
    .replace(/(?:\b1 )?\b(?:douzaine|dozen)\b/g, '12').replace(/(?:\b1 )?\bdizaine\b/g, '10').replace(/(\d) ?x (?=[a-z])/g, '$1 ').replace(/ x ?(\d+)\b/g, ' $1')
    .replace(/(?:environ|about|a peu pres|autour de|roughly) /g, '').replace(/\b1 peu (?:de |d')/g, '');
  t = t.replace(/\bquiche sans (?:lardons?|jambon|viande)\b/g, 'quiche legumes').replace(/\bdoeufs?\b/g, "d'oeuf").replace(/ (?:no|without|sans) (?:the )?[a-z]+(?= )/g, (x) => (/sucre|lactose|gluten|sugar|peau|skin/.test(x) ? x : ''));
  // v0.10.255 · « la moitié d'une pizza », « pizza la moitié », « 3/4 d'une pizza », « un reste de riz », « un tupper de pâtes »
  t = t.replace(/\b(?:la |1 )?moitie (?:de l'|de la |du |des |de |d')(?:1 )?/g, '0.5 ').replace(/(^ ?|[;,+] ?| et | puis )(?:1 )?((?:(?! et | puis )[a-z' ])+?),? (?:la |1 )?moitie(?= ?[;,+]| et | puis | *$)/g, '$10.5 $2')
    .replace(/\b(0\.\d+) d(?:e |')(?:1 )?/g, '$1 ').replace(/\b(0\.\d+) (?:tablettes?|plaquettes?|plaques?) (?:de |d')chocolat\b/g, (_, n) => `${+n * 100} g chocolat`).replace(/\b((?:\d+(?:\.\d+)? ?(?:kg|gr?|grammes?|ml|cl)|bols?|assiettes?|portions?|verres?|cuilleres?) (?:de |du |d')?)(?:petits? |grands? |gros |bons? )?(?:restes?|tupper(?:ware)?s?|gamelles?) (?:de la |de l'|du |des |de |d')/g, '$1').replace(/\b(?:1 |le |la |les |des |mon |ma |mes )?(?:petite?s? |grande?s? |gros(?:se)?s? |bon(?:ne)?s? )?(?:restes?|tupper(?:ware)?s?|gamelles?) (?:de la |de l'|du |des |de |d')/g, '1 ');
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
    .replace(/(\d+) ?% /g, '$1% ')
    // v0.10.313 · « steak 5% 150g haricots verts 200g » : le pourcentage est dans le nom, le poids est celui du steak, pas celui de la suite
    .replace(/(?<!\d) ((?:steaks?|viande|boeuf|fromage blanc|creme|lait|yaourt|skyr|jambon|cottage)(?: haches?| hachees?| fraiche)? \d+(?:\.\d+)?%) (\d+(?:\.\d+)?) ?(kg|gr?|grammes?|ml|cl|l)(?= )/g, (m, n, w, u, at, all) => ` , ${w} ${u} de ${n}${/^ [a-z]/.test(all.slice(at + m.length)) && !/^ (?:avec|et|puis|sur|and|with|plus) /.test(all.slice(at + m.length)) ? ' ,' : ''}`)
    .replace(/\b(?:1 )?noix de beurre/g, '10 g beurre').replace(/\b(?:1 )?noisette de beurre/g, '5 g beurre').replace(/\b(?:1 )?(?:filet|trait) d'huile/g, "10 g huile");
  // v0.10.283 : des noms coupés par « & » ou « and », menus et bols
  t = t.replace(/\b(?:peanut )?m ?& ?m'?s?(?= |$)/g, 'mms').replace(/\b(?:pb ?(?:&|and|n) ?j|pbj)(?: sandwich(?:es)?)?(?= |$)/g, 'pbj').replace(/\bham (?:and|n|&) cheese (?=sandwich|toastie|sub\b)/g, 'ham cheese ')
    .replace(/\bpates (?=beurre\b)/g, 'pates au ').replace(/ en papillotes?(?= |$)/g, '').replace(/\bpapillotes? (?:de |d'|au |aux )?(?=saumon|poisson|cabillaud|colin|lieu|truite|merlu|poulet|dinde|crevette|legume)/g, '').replace(/\btomates?[- ]mozza(?:rella)?(?= |$)/g, 'tomate et mozzarella')
    .replace(/\b(?:1 )?(?:(chicken|steak|beef|veggie|tofu) )?(?:chipotle|burrito) (?:(chicken|steak|beef|veggie|tofu) )?bowl\b(?: with (chicken|steak|beef|tofu)\b)?/g, (_, a, b, c) => { const x = a || b || c || 'chicken'; return `180 g rice and 100 g black beans and ${x === 'veggie' ? '50 g avocado' : `110 g ${x}`} and 20 g cheese`; });
  if (isEn()) t = t.replace(/\bchicken rice\b(?! soup)/g, 'chicken and rice').replace(/\b(?:(chicken|shrimp) )?(?:fettuccine |pasta )?alfredo\b(?! sauce)/g, (_, x) => `200 g pasta and ${x ? `100 g ${x} and ` : ''}65 g alfredo sauce`);
  t = t.replace(/\b(sweet) (?:and|n|&) (?=sour\b)/g, '$1 ').replace(/\b(gin|vodka) (?:and|n|&) (?=tonic\b)/g, '$1 ').replace(/\bmac(?:aroni)? (?:and|n|&) cheese/g, 'macaroni cheese').replace(/\bfish (?:and|n|&) chips/g, 'fish and fries').replace(/\bpeanut butter and (?:jelly|jam) sandwich/g, 'peanut butter sandwich').replace(/\b(\w+) and \w+ sandwich/g, '$1 sandwich').replace(/ (\d+) (?:\w+ )?tacos?(?= )/g, (x, n) => (isEn() ? ` ${n} taco` : x)).replace(/ 1 (?:baked|jacket) potato/g, ' 200 g potato').replace(/\bpatates?\b(?! douce)/g, 'pomme de terre').replace(/\b3 quarts? (?=d)/g, '0.75 ')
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
const PIECE_W: Record<string, number> = { brownie: 50, sushi: 30, nigiri: 35, dumpling: 20, gyoza: 20, wonton: 20, pierogi: 35, churro: 25, falafel: 17, idli: 40, wing: 40, pizza: 350, nem: 60, rouleau: 80, blini: 15, echalote: 25, cracker: 5, aile: 40, pilon: 80, olive: 4, cornichon: 10, anchois: 4, meatball: 25, boulette: 25, endive: 150, poireau: 150, aubergine: 250, betterave: 120, samoussa: 35, samosa: 35, chouquette: 10, corne: 30, sardine: 50, farcie: 150, madame: 160, bagnat: 250, pastilla: 180, paupiette: 130, macaron: 20, moule: 6, chewing: 3, dauphine: 15, marron: 20 };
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
export const tableRow = (r: any[]): any[] => { if (r[5] && r[5] !== 100) return [...r.slice(0, 6), r[6] || undefined]; const g = portionW(r[0]); return [...r.slice(0, 5), g || 100, g && /^(?:Bière|Cola|Cidre|Limonade|Jus|Nectar\b|Vin\b|Champagne|Milkshake|Diabolo|Boisson préparée)/.test(r[0]) ? 'ml' : undefined]; };
const STRONG = /^(?:whisky|rhum|vodka|gin|pastis)/i;
/** Grammes (ou ml) pour une quantité, son unité et l'aliment choisi ; 0 : quantité peu crédible, on garde la portion habituelle. */
function grams(q: number, u: string, hit: any[]): number {
  const name = hit[0], portion = hit[5] || 100, W = WORDS, piece = W.PIECE[name] || PIECE_W[tokOf(name).find((x) => x in PIECE_W)], ml = hit[6] === 'ml', fat = /^huile/i.test(name);
  if (!u && name === 'Frites' && q < 4) return q * portion;   // « une frite » : une barquette
  // v0.10.283 : une part de pizza est un quart de l'entière (3 parts pesaient plus qu'une pizza) ; en anglais, « a slice » vient d'une grande pizza (environ 110 g)
  if (/^pizza/i.test(name) && /^(?:part|tranche|slice|morceau|piece)/.test(u)) return q * (isEn() ? 110 : 88);
  // « poulet 150 riz 200 » : des grammes, pas 150 portions
  if (!u && q >= 5 && q < 100 && !W.PIECE[name] && /gnocchi|ravioli/i.test(name)) return q * (/gnocchi/i.test(name) ? 5 : 10);   // « 10 raviolis » : dix pièces, pas dix assiettes
  if (!u && q >= 5 && /^(?:beurre|huile|mayonnaise|ketchup|pesto|vinaigrette|miel|confiture|pate a tartiner|parmesan|creme fraiche|fromage rape|whey|caseine)/.test(fold(name))) return q;   // v0.10.314 : « beurre 10 », « huile 15 » : rien qu'on compte à la pièce
  if (!u && (q >= 100 || (q >= 20 && q * (piece || portion) > (/^(?:oeuf|escargot|sushi|croissant)/.test(fold(name)) ? 2500 : piece ? 1000 : 500)))) return q;   // v0.10.314 : « whey 30 », « pain 60 » aussi
  if (!u || /^(?:piece|pave|darne|gousse|clove|boule|baton|bar(?!q)|grain|strip|rasher|morceau)/.test(u)) return /^(?:strip|rasher)/.test(u) ? q * (W.SLICE[name] || piece || portion) : piece ? q * piece : /^morceau/.test(u) ? q * Math.min(portion, 50) : q >= 5 && !row(name) && !portionW(name) ? 0 : q * portion;   // table Ciqual : 100 g arbitraires
  if (/^(?:kg|kilo)/.test(u)) return q * 1000; if (/^g(?:r|$)/.test(u)) return q;
  if (u === 'ml') return q; if (u === 'cl') return q * 10; if (u === 'dl') return q * 100; if (/^l(?:$|it)/.test(u)) return q * 1000;
  if (/^fl/.test(u)) return q * 29.6; if (/^o(?:z|un)/.test(u)) return q * 28.35; if (/^(?:lb|pound)/.test(u)) return q * 453.6;
  if (/^(?:cc|cac|tsp|teasp)|^c.*a ?\.?c(?:afe)?\b/.test(u)) return q * (fat ? 4.5 : 5);
  if (/^(?:cs|cas|tbsp|tablesp|cuill|spoon)|^c.*a ?\.?s/.test(u)) return q * (fat ? 13 : 15);
  if (/^(?:tranche|slice)/.test(u)) return q * (W.SLICE[name] || (/^(?:pain|bread)/i.test(name) ? 35 : /fromage|cheddar|provolone|gouda|edam|emmental|gruyere|comte|havarti|raclette|cheese(?!cake)/.test(fold(name)) ? 20 : portion));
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
/** Rayon en tête d'un nom, en anglais et dans la table canadienne : « chocolate whey » n'est pas « Drink, chocolate flavour, whey ». */
const KIND = /^(drink|beverage|cereal|cand|snack|dessert|frozen|leavening|sauce|soup|dressing|spice|pudding|alcohol|game meat|babyfood|met surgele|grignotise|bonbon|confiserie|agent|boisson|melange|gibier|epice|marinade|trempette)/;
/** Un nom de rayon devant la virgule (« Fish, tilapia ») ; « Rice, fried, with chicken » ou « Cracker, roasted vegetable » sont d'autres aliments. */
const SHELF = /^(?:cheese|fish|bread|soup|cake|beef|pork|lamb|veal|nut|bean|cereal|cookie|pie|soft|carbonated|mollusk|crustacean|tea|juice|milk|yogurt|vegetable|fruit|sauce|spice|syrup|roll|candy|potato|squash|pepper|melon|berrie|game|deli-meat|greens?)$/;
/** Grains et mélanges secs : jamais à la place du plat cuit. */
const SEC = /\b(?:secs?|seches?|dry|dehydrat\w*|deshydrat\w*)\b/;
/** Mots qui n'ajoutent pas un aliment au nom d'un plat. */
const SOFT = /^(?:avec|with|and|or|the|sauce|plain|nature|cooked|boeuf|beef|porc|pork|poulet|chicken|turkey)$/;
const PROC = /confiture|gelee|\bjus\b|gateau|sirop|nectar|tarte|muffin|sauce|huile|sandwich|puree|sorbet|melba|cookie|yaourt|smoothie|compote|mousse|graisse|fume|glace|cidre|sauge|foie|\bris\b|coeur|creme|pate a|lait a|chocolat|salade|soupe|cereal|cola|biscuit|gaufr|bonbon|dessert|fourre|\bsels?\b|cake|croquette|allege|aromatis|boisson/;
const near = (a: string, b: string) => { if (Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y; };
/** Mots sans effet sur l'aliment, retirés si rien ne correspond. */
const NOISE = /^(?:maison|mamie|mami|papa|maman|dimanche|entier|entiere|pese|party|takeout|takeaway|homemade|plain|vapeur|restaurant|resto|cantine|petit|petite|grand|grande|gros|grosse|large|small|fresh|classique|normal|normale|simple|bio)$/;
let VOC: Set<string> | null = null;
/** Mots connus (sans les épices ni les marques, qui attirent les fautes). */
const vocab = () => (VOC ||= new Set([...Object.entries(USUAL_BY || {}).filter(([, v]) => !/^(?:Sel,|Biscuits apé|Barre choc|Biscuit fourr|Cocktail|Bière|Limonade|Glace)/.test(v)).flatMap(([k]) => k.split(' ')), ...BASE.flatMap((b) => tokOf(b[0]))].filter((x) => x.length > 3 && !/\d/.test(x))));
function find(words: string, recent: any[], deep = true, fixed = false): any[][] {
  const W = tok(words), w = W.join(' '), en = isEn(), out: any[][] = [], put = (h) => { if (h && !out.some((x) => x[0] === h[0])) out.push(h); };
  if (!w || !/[a-z]/.test(w) || (deep && ADJ.test(fold(words).trim()) && !/^sucres?$/.test(w))) return out;   // « 80 g cru » n'est pas du poulet cru
  // ce qu'on note d'habitude sous ce nom ; glucides et lipides inconnus restent inconnus
  for (const m of recent) if (m.g && m.p != null && !m.pu && tokOf(m.name).join(' ') === w) { const v = (x) => (x == null ? null : (x * 100) / m.g); put([m.name, v(m.kcal), v(m.p), v(m.c), v(m.f), row(m.name)?.[5] || m.g, m.u]); }
  const us = usual(w); if (us) put(row(us) || bigRow(us));
  const ALL = [...BASE, ...WORDS.MORE_FOODS];
  for (const b of ALL) if (tokOf(b[0]).join(' ') === w || (en && tokOf(tr(b[0])).join(' ') === w)) put(b);
  if (!deep) return out;
  // la table : chaque mot tapé est un mot du nom (ou son début, à partir de 5 lettres)
  const has = (name: string, x: string) => tokOf(name).some((t) => t === x || (x.length > 4 && t.startsWith(x)));
  // v0.10.390 (relecture) : les tables ajoutées ne répondent que si le nom du plat ne dit rien de plus que la phrase : « parmesan » n'est pas « Parmesan risotto », « pita » n'est pas « Pita chips », « pâtes au parmesan » n'est pas « Fromage parmesan, pâte dure »
  const plain = (h) => { const r = bigRank(h[0]); if (r < 0 || (r === 1 && !en) || row(h[0])) return true; const n = h[0].replace(/ ?\((?:sans|no|without)\b[^)]*\)/i, ''), m = /^([^,(]+)(,?)/.exec(n), H = tokOf(m[1].trim()); return W.every((x) => has(n.replace(/pâte (?:dure|molle|ferme|persillée|pressée|demi-ferme)/i, ''), x)) && (H.every((x) => W.includes(x) || SOFT.test(x)) || (!!m[2] && H.length === 1 && SHELF.test(H[0]))) && (!SEC.test(fold(h[0])) || SEC.test(fold(words))); };
  const good = (h) => plain(h) && W.every((x) => has(h[0], x) || (en && (has(tr(h[0]), x) || [x, `${x}s`].some((y) => Object.hasOwn(EN_FOOD_WORDS, y) && EN_FOOD_WORDS[y].some((f) => tok(f).every((z) => has(h[0], z)))))));
  const f = fold(words), kind = (h) => { const m = KIND.exec(fold(h[0])); return !m || f.includes(m[1]) || bigRank(h[0]) < 1 || (!en && bigRank(h[0]) === 1); }, score = (h) => { const n = fold(h[0]), base = ALL.some((b) => b[0] === h[0]), fresh = /\bcrue?s?\b/.test(n) && h[2] < 3.6 && h[1] < 130;
    // v0.10.390 : un plat du monde dit en entier passe devant ; sinon la table du pays d'abord, la table canadienne en dernier
    const rk = base ? 1 : bigRank(h[0]), far = rk === 0 && tokOf(h[0].replace(/ \(.*$|, plain$/, '')).join(' ') !== w ? (en ? 3 : 6) : rk === 2 ? 8 : 0;
    return far + (!base && PROC.test(n) && !PROC.test(f) ? 4 : 0) + (DRY.test(n) && !DRY.test(f) && !fresh ? 5 : 0) + (tokOf(h[0])[0] === W[0] ? 0 : en ? 1 : 2); };
  const long = W.reduce((a, b) => (b.length > a.length ? b : a), ''), more = [...WORDS.MORE_FOODS, ...foodHits(long, 80), ...(en ? foodHits(f, 40) : [])].filter((h) => good(h) && kind(h));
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
const DISH = /^(?:Sushis|Sandwich|Kebab|Burrito|Smoothie|Salade (?:César|de pâtes)|Poulet curry|Pizza|Wrap|Burger|Cheeseburger|Panini|Hot-dog|Croque|Quiche|Galette complète|Couscous|Tajine|Hachis|Lasagnes|Soupe|Muffin|Risotto|Pâtes (?:bolo|carbo))/, SIDE = /^(?:Frites|Riz|Chips|Semoule|Pommes de terre|Salade verte)/;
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
/** Coupe une phrase en morceaux : un aliment et sa quantité chacun. */
function cut(t: string, recent: any[]): string[] {
  const parts: string[] = [];
  for (const x of t.split(/\s*(?:[;+&]|,| et | avec | puis | sur | and | with | plus )\s*/).flatMap((x) => deepCut(x, recent)).map((y) => y.trim().replace(/^(?:puis|ensuite|then|entree|plat|dessert|en dessert|en entree|starter|main)(?: :)? (?=[a-z\d])/, '')).filter(Boolean)) {
    // « une glace, 2 boules », « un steak, 150 g »
    if (parts.length && /^1 /.test(parts[parts.length - 1]) && new RegExp(`^\\d+(?:\\.\\d+)? ?(?:${UNIT})$`).test(x) && !/^1 /.test(x)) { parts[parts.length - 1] = `${x} de ${parts[parts.length - 1].slice(2)}`; continue; }
    if (parts.length && /^1 (?:part|portion|assiette|bol|bowl|slice|plate|barquette)$/.test(x)) continue;   // « une pissaladière, une part »
    // « pâtes, 200 g » et « pomme, crue » : la quantité ou l'adjectif va avec l'aliment d'avant
    if (parts.length && (new RegExp(`^\\d+(?:\\.\\d+)? ?(?:${UNIT})$`).test(x) || ADJ.test(x)) && !/\d/.test(parts[parts.length - 1])) parts[parts.length - 1] += ` ${x}`;
    else if (parts.length && ADJ.test(x)) parts[parts.length - 1] += ` ${x}`;
    else parts.push(x);
  }
  return parts;
}
/** Noms qui contiennent un mot de liaison (« fish and chips », « planche charcuterie et fromage ») : un seul plat. */
const ONE_NAME = /\b(sweet(?= and sour)|gin(?= (?:and|&|n) tonic)|vodka(?= (?:and|&|n) tonic)|fish|mac(?:aroni)?|ham|pb|peanut butter|cookies|planches? (?:de )?(?:charcuterie|fromages?)) (?:and|n|&|et) (?:de )?(?=(?:sour|tonic|chips|cheese|jelly|jam|j|cream|charcuterie|fromages?)\b)/g;
/** Un plat et sa garniture (« pizza jambon et champignons », « chicken and rice soup ») : un seul nom, tant qu'il n'y a ni quantité, ni virgule, ni accompagnement. */
const SIDES1 = '(?:salades?|frites|fries|cocas?|cola|coke|soda|eau|water|vin|wine|bieres?|beer|cafes?|coffee|thes?|tea|jus|juice|pain|bread|riz|rice|puree|yaourts?|yogurt|compotes?|desserts?|glaces?|soupes?|soup|croissants?|tartines?|nems|roti)';
const DISH_FR = new RegExp(`^(?:1 )?(?:pizzas?|quiches?|tartes?|tourtes?|crumbles?|smoothies?|glaces?|compotes?|yaourts?|soupes?|veloutes?|gratins?|salades?|omelettes?|crepes?|galettes?(?! de riz)|bagels?|wraps?|sandwichs?|paninis?|croissants?|croques?|burgers?|lasagnes?|raviolis?|gnocchis?|risottos?|currys?|tajines?|woks?|couscous|brochettes?|cakes?|muffins?|gateaux?|cookies?|barres?|cereales|muesli|granola|porridge|pancakes?|chips|thes?|tisanes?|jus|sushis?|makis?|pokes?|pates|nouilles|riz saute|tacos|kebabs?|mousses?|tartines?|toasts?) (?!(?:et|and|avec|with) )(?!.*(?:\\d|[;,+&]| puis | plus |\\b(?:du|des|1) ))(?!.* et ${SIDES1}(?: |$))(?!.* ${SIDES1}$)[a-z' ]+$`);
const DISH_EN = /^(?:1 )?[a-z ]+ and (?!an? |some )[a-z ]+ (?:soup|salad|sandwich|wrap|burger|burrito|pizza|pie|omelette|risotto|smoothie|juice|tea|crumble|cake|cookie|muffin|bagel|roll|sub|crisps|chips|bar|mix|curry|oatmeal|toastie|quiche)s?$/;
const said1 = (it: Item) => it.hits.length > 0 && /[a-z]{2}/.test(it.said);   // « 2 œufs, 80 » : le 80 qu'on est en train de taper n'est pas un aliment
/** Y a-t-il au moins deux aliments NOMMÉS par la personne ? Un seul nom que l'app découpe elle-même (« bibimbap », « menu big mac », « steak frites », « café sucré ») reste un seul aliment. */
export function manyFoods(q: string, items: Item[]): boolean {
  const R = items.filter(said1), f = fold(q).trim(); if (R.length < 2 || [...FOODS, ...WORDS.MORE_FOODS, ...SNACKS.map((x) => [x.n]), ...foodHits(q, 3)].some((x) => fold(x[0]) === f)) return false;   // un nom de la liste, écrit en entier
  const t = digits(` ${f.replace(/([a-z]{3}) ?\/ ?(?=\d|[a-z]{3})/g, '$1 ; ').replace(/[’`]/g, "'").replace(/[()«»"]/g, ' ').replace(/(\d),(\d)/g, '$1.$2').replace(/\s*\n+\s*[-•*]?\s*/g, ' ; ').replace(/\s+/g, ' ')} `)
    .replace(ONE_NAME, '$1 ').replace(/\b(cafes?|thes?|coffees?|teas?) (?:avec|with) (?:(?:du|un peu de|a bit of|1|some) )?(?:lait|milk|sucre|sugar|miel|honey|creme|cream|citron|lemon)(?: (?:et|and) (?:du )?(?:lait|milk|sucre|sugar|miel|honey|citron|lemon))?\b/g, '$1').trim();
  if (DISH_FR.test(t) || DISH_EN.test(t)) return false;
  let n = 0; for (const p of cut(t, recentMeals(Infinity))) if (/[a-z]{2}/.test(p) && parseMeal(p, true).some(said1) && ++n > 1) return true;
  const W = new Set(tok(t)); return R.filter((x) => tok(x.said).every((y) => W.has(y))).length > 2;   // « poulet riz brocoli » : une liste sans virgule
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
  const parts = cut(t, recent).slice(0, MT_MAX);
  let sure = alone || parts.length > 1;
  const items: Item[] = [], add = (words: string, q: number, unit: string, hits: any[][]) => items.push({ said: words, q, unit, usual: !q, hits });
  const put2 = (L: string[], q: number, unit: string, all = '') => L.forEach((x, k) => { const dish = x.startsWith('='), w = dish ? x.slice(1) : x; add(w, k ? 0 : q, k ? '' : unit, find(w, recent)); if (dish && L.length < 2) items[items.length - 1].near = true; });
  for (const p0 of parts) {
    const bp = /^(?:(\d+(?:\.\d+)?)(?: ?(gr?|grammes?|kg))? (?:de )?)?(?:des )?bonbons? (?:au |aux )?piments?\b/.exec(p0); if (bp) { add('bonbons piment', +bp[1] || 0, bp[2] || '', find('falafel', recent)); items[items.length - 1].near = true; if (bp[1]) sure = true; continue; }   // v0.10.312 : beignets de pois de La Réunion, pas des sucreries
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
    if (au) { sure = true; put2(/^(?:Nem|Samoussa|Gyoza|Accras|Falafel|Rouleau|Pâtes fraîches farcies)/.test(find(au[0], recent)[0]?.[0] || '') ? au.slice(0, 1) : au, q, unit); continue; }   // la farce n'est pas un aliment de plus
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
        if (!isEn() && x.length > 1 && x[x.length - 1] === 'sauce') continue;   // v0.10.390 : « poulet sauce curry » n'est pas un « Poulet sauce barbecue »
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
  // v0.10.313 · deux menus, deux fois « frites » : chaque ligne a son nom à elle, retirer l'une garde l'autre
  const seen: Record<string, number> = {}, key = new Map(parseMeal(q, alone).map((x) => { const n = (seen[x.said] = (Object.hasOwn(seen, x.said) ? seen[x.said] : 0) + 1); return [x, n > 1 ? `${x.said} (${n})` : x.said] as const; }));
  const off = UI.mt?.off || [], L = [...key.keys()].filter((x) => !off.includes(key.get(x)!)); if (!L.length) { UI.mt = null; return ''; }
  const alt = UI.mt?.alt || {}, P = L.map((it) => pickOf(it, alt[key.get(it)!] || 0)), ok = P.filter(Boolean), k = ok.reduce((s, x) => s + x.kcal, 0);
  // v0.10.315 · deux aliments nommés ou plus, sans Stedy+ : chacun s'ajoute d'un + ; tout d'un coup, c'est Stedy+
  if (!plusOn() && manyFoods(q, L)) return linesHTML(q, L, P, key, alt, off);
  UI.mt = { q, alt, off, list: ok };
  return `<div class="mt"><div class="section-label">${tr('Ton repas')}</div>
    ${L.map((it, i) => { const x = P[i]; return x ? `<div class="mt-line"><button class="food-row mt-row" data-action="mt-alt" data-i="${i}" data-w="${esc(key.get(it)!)}" ${it.hits.length > 1 ? '' : 'disabled'}><span class="grow"><b>${esc(tr(x.name))}</b><br><span class="small muted">${it.near ? `${tr('le plus proche de « {x} »', { x: esc(it.said) })} · ` : ''}${dec(x.g)} ${x.u}${U() === 'lb' && x.u === 'g' && x.g >= 15 ? ` (${dec(Math.round(x.g / 2.835) / 10)} oz)` : ''}${x.usual ? ` (${tr('portion habituelle')})` : ''} · ${kcalP(x.kcal, Math.round(x.p))}</span></span>${it.hits.length > 1 ? ic('swap') : ''}</button>${L.length > 1 ? `<button class="icon" data-action="mt-off" data-w="${esc(key.get(it)!)}" aria-label="${esc(tr('Retirer {x}', { x: tr(x.name) }))}">${ic('x')}</button>` : ''}</div>`
      : `<div class="food-row mt-row mt-no"><span class="grow"><b>${esc(it.said)}</b><br><span class="small muted">${tr('pas trouvé : cherche-le seul')}</span></span></div>`; }).join('')}
    ${ok.length ? `<button class="primary block mt-go" data-action="mt-add">${ok.length < L.length ? tr('Ajouter {n} sur {m} · {k} kcal', { n: ok.length, m: L.length, k }) : tr(pl(ok.length) ? 'Ajouter les {n} aliments · {k} kcal' : 'Ajouter · {k} kcal', { n: ok.length, k })}</button>` : ''}
    ${L.length >= MT_MAX ? `<p class="small muted center mt-tip">${tr('{n} aliments au plus à la fois.', { n: MT_MAX })}</p>` : ''}
    <p class="small muted center mt-tip">${tr('Estimation : vérifie avant d\'ajouter.')}${L.some((x) => x.hits.length > 1) ? ` ${tr('Pas le bon ? Touche-le pour en essayer un autre.')}` : ''}</p></div>`;
}
const sub = (it: Item, x: any) => `${it.near ? `${tr('le plus proche de « {x} »', { x: esc(it.said) })} · ` : ''}${dec(x.g)} ${x.u}${U() === 'lb' && x.u === 'g' && x.g >= 15 ? ` (${dec(Math.round(x.g / 2.835) / 10)} oz)` : ''}${x.usual ? ` (${tr('portion habituelle')})` : ''} · ${kcalP(x.kcal, Math.round(x.p))}`;
/** Déjà ajouté d'un + et toujours dans l'assiette ? « Retirer » le rend à la liste ; une nouvelle feuille repart de zéro. */
const doneOf = (w: string) => { const d = UI.mt?.done?.[w]; return d && UI.tray?.adds.some((a) => a.ids === d.ids) ? d : null; };
/** Le même repas sans Stedy+ : rien n'est caché, chaque aliment reconnu a son +. */
function linesHTML(q: string, L: Item[], P: any[], key: Map<Item, string>, alt: any, off: string[]): string {
  const W = L.map((it) => `${key.get(it)}|${it.q}|${it.unit}`), D = W.map(doneOf), one = Object.fromEntries(W.map((w, i) => [w, P[i]]).filter(([, x]) => x)), left = P.filter((x, i) => x && !D[i]), k = left.reduce((s, x) => s + x.kcal, 0);
  UI.mt = { q, alt, off, done: UI.mt?.done, one, list: left, many: true };
  return `<div class="mt"><div class="section-label">${tr('Ton repas')}</div>
    ${L.map((it, i) => { const x = D[i]?.x || P[i]; return !x ? `<div class="food-row mt-row mt-no"><span class="grow"><b>${esc(it.said)}</b><br><span class="small muted">${tr('pas trouvé : cherche-le seul')}</span></span></div>`
      : `<div class="mt-line"><button class="food-row mt-row" data-action="mt-alt" data-i="${i}" data-w="${esc(key.get(it)!)}" ${!D[i] && it.hits.length > 1 ? '' : 'disabled'}><span class="grow"><b>${esc(tr(x.name))}</b><br><span class="small muted">${sub(it, x)}</span></span>${!D[i] && it.hits.length > 1 ? ic('swap') : ''}</button>${D[i] ? `<span class="icon food-plus done" role="img" aria-label="${esc(tr('{x} : ajouté', { x: tr(x.name) }))}">${ic('check')}</span>` : `<button class="icon food-plus" data-action="mt-one" data-i="${i}" data-w="${esc(W[i])}" aria-label="${esc(tr('Ajouter {x}', { x: tr(x.name) }))}">${ic('plus')}</button>`}</div>`; }).join('')}
    <p class="small muted center mt-tip">${tr('Touche + pour ajouter chaque aliment. Estimation : vérifie avant d\'ajouter.')}</p>
    ${left.length > 1 && !plusQuiet() && !isMinor(profileOf()) ? `<button class="plus-line mt-all" data-action="mt-add"><span class="grow">${tr('Tout ajouter · {k} kcal', { k })}</span>${plusTag()}${ic('chevR', 'chev')}</button>` : ''}</div>`;
}
export const ACTIONS_MT: Record<string, (el: any) => any> = {
  // v0.10.315 · un aliment de la phrase : la phrase reste, la ligne est cochée
  'mt-one': (el) => {
    const m = UI.mt, w = el.dataset.w, x = m?.one?.[w]; if (!x || doneOf(w)) return;
    const { usual, ...y } = x; trayAdd([{ ...y, m: 'g' }]); m.done = { ...m.done, [w]: { ids: UI.tray.adds.at(-1).ids, x } };
    const q: any = $('#meal-q'), l = $('#meal-list'); if (!q || !l) return;
    if (Object.keys(m.one).every((k) => doneOf(k)) && !l.querySelector?.('.mt-no')) { q.value = ''; UI.mt = null; if (UI.tray.home) return openMealSheet(); l.innerHTML = mealListHTML(); l.scrollTop = 0; return; }   // tout y est : la recherche est prête pour la suite
    const at = l.scrollTop; l.innerHTML = mealListHTML(m.q); l.scrollTop = at; l.querySelector?.('[data-action="mt-one"]')?.focus?.({ preventScroll: true });
  },
  'mt-alt': (el) => {
    const m = UI.mt; if (!m) return;
    const w = el.dataset.w, i = el.dataset.i; m.alt = { ...m.alt, [w]: (m.alt[w] || 0) + 1 }; buzz(6);
    const l = $('#meal-list'), y = l?.scrollTop || 0; if (l) { l.innerHTML = mealListHTML(m.q); l.scrollTop = y; l.querySelector?.(`[data-action="mt-alt"][data-i="${i}"]`)?.focus?.({ preventScroll: true }); }
  },
  // v0.10.245 : une ligne de trop se retire
  'mt-off': (el) => { const m = UI.mt; if (!m) return; m.off = [...(m.off || []), el.dataset.w]; buzz(6); const l = $('#meal-list'), y = l?.scrollTop || 0; if (l) { l.innerHTML = mealListHTML(m.q); l.scrollTop = y; } },
  'mt-add': () => {
    const m = UI.mt; if (!m?.list?.length) return;
    const T = UI.tray, slot = UI.mealSlot, day = T?.day || '', A = m.list.map(({ usual, ...x }) => ({ ...x, m: 'g' }));   // lu avant l'offre, qui ferme la feuille
    const go = () => {
      UI.mt = null;
      if (T && UI.tray !== T) { UI.tray = T; UI.mealSlot = slot; openMealSheet(); }   // Stedy+ activé d'ici : la feuille revient, avec son assiette, son jour et son moment
      const q: any = $('#meal-q'), l = $('#meal-list');
      // v0.10.257 : comme le « + », la feuille reste ouverte pour le café ou le dessert ; « Retirer » et « Terminé » apparaissent en bas
      if (q && l && $('#meal-tray')) { q.value = ''; trayAdd(A, '', A.length > 1 ? tr('{n} aliments', { n: A.length }) : ''); if (UI.tray.home) return openMealSheet(); l.innerHTML = mealListHTML(); l.scrollTop = 0; return; }
      closeSheet(); addMeals(A, day);
    };
    if (m.many) plusAsk('phrase', go); else go();
  },
};
