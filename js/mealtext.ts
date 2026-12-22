import { getLang, pl, tr } from './i18n.ts';
import { $, UI, dec, esc, fold, norm } from './core.ts';
import { BASE } from './foods.ts';
import { foodHits, mealListHTML, recentMeals } from './home.ts';
import { addMeals } from './nutrition.ts';
import { buzz, closeSheet, ic } from './ui.ts';
/* Forme · mealtext.ts (v0.10.223) : écrire (ou dicter) son repas en une phrase dans le champ de recherche :
   « 200 g de poulet, 150 g de riz et 1 banane ». Tout se calcule sur le téléphone avec la table des aliments : ni réseau, ni IA.
   Chaque aliment compris est montré avec sa quantité ; toucher une ligne essaie l'aliment suivant qui correspond.
   Sans quantité, c'est la portion habituelle, et c'est écrit.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

export interface Item { said: string; g: number; u: string; usual: boolean; hits: any[][] }
/** Nombres écrits en toutes lettres (sans accents). */
const NUM: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, dix: 10, demi: 0.5, demie: 0.5, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, seven: 7, eight: 8, ten: 10, half: 0.5 };
/** Poids d'une pièce, quand la portion habituelle n'en est pas une (grammes). */
const PIECE: Record<string, number> = { 'Œuf entier': 55, "Blanc d'œuf": 33, 'Banane': 120, 'Pomme': 150, 'Poire': 150, 'Orange': 150, 'Clémentine': 70, 'Kiwi': 80, 'Avocat': 150, 'Tomate': 120, 'Carottes': 80, 'Courgette': 200, 'Concombre': 300, 'Poivron': 150, 'Oignon': 100, 'Champignons': 20, 'Fraises': 15, 'Dattes': 8, 'Pommes de terre vapeur': 120, 'Patate douce cuite': 200, 'Biscottes': 10, 'Yaourt nature': 125 };
/** Boissons presque sans calories, absentes de la table courante (la table Ciqual proposerait du café moulu). */
const DRINKS: any[][] = [['Café noir', 2, 0.1, 0.3, 0, 150, 'ml'], ['Thé', 1, 0, 0.2, 0, 200, 'ml'], ['Eau', 0, 0, 0, 0, 250, 'ml']];
/** Formes qu'on ne mange pas telles quelles : après les autres. */
const DRY = /moulu|poudre|deshydrat|\bcru|\bsec\b|seche|concentre|lyophil|graine|farine/;
/** Une tranche. */
const SLICE: Record<string, number> = { 'Pain complet': 40, 'Pain aux céréales': 40, 'Baguette': 25, 'Pain de mie': 27, 'Pain de mie complet': 27, 'Brioche': 35, 'Jambon blanc': 40, 'Jambon cru': 15, 'Blanc de dinde (tranches)': 20, 'Saumon fumé': 35, 'Saucisson sec': 6 };
/** Ce que désigne un mot seul (sans accents, au singulier) : l'aliment le plus courant. */
const USUAL: Record<string, string> = {
  oeuf: 'Œuf entier', poulet: 'Blanc de poulet cuit', 'blanc de poulet': 'Blanc de poulet cuit', dinde: 'Escalope de dinde cuite', riz: 'Riz blanc cuit', pate: 'Pâtes cuites', spaghetti: 'Pâtes cuites', 'pomme de terre': 'Pommes de terre vapeur', patate: 'Pommes de terre vapeur', 'patate douce': 'Patate douce cuite',
  steak: 'Steak haché 5 % cuit', 'steak hache': 'Steak haché 5 % cuit', boeuf: 'Steak de bœuf cuit', jambon: 'Jambon blanc', pain: 'Pain complet', lait: 'Lait demi-écrémé', yaourt: 'Yaourt nature', fromage: 'Emmental', thon: 'Thon au naturel (boîte)', saumon: 'Saumon cuit', cabillaud: 'Cabillaud cuit', crevette: 'Crevettes cuites',
  salade: 'Salade verte', huile: "Huile d'olive", 'fromage blanc': 'Fromage blanc 3 %', avoine: "Flocons d'avoine", flocon: "Flocons d'avoine", lentille: 'Lentilles cuites', 'haricot rouge': 'Haricots rouges cuits', 'pois chiche': 'Pois chiches cuits', semoule: 'Semoule cuite', quinoa: 'Quinoa cuit', whey: 'Whey (poudre)', noix: 'Noix', chocolat: 'Chocolat noir 70 %', wrap: 'Tortilla (wrap)', biere: 'Bière', vin: 'Vin rouge', coca: 'Soda (cola)',
  cereale: 'Corn flakes', macaroni: 'Pâtes cuites', penne: 'Pâtes cuites', tagliatelle: 'Pâtes cuites', nouille: 'Pâtes cuites', cereal: 'Corn flakes', noodle: 'Pâtes cuites',
  cafe: 'Café noir', the: 'Thé', eau: 'Eau', coffee: 'Café noir', tea: 'Thé', water: 'Eau',
  egg: 'Œuf entier', chicken: 'Blanc de poulet cuit', 'chicken breast': 'Blanc de poulet cuit', turkey: 'Escalope de dinde cuite', rice: 'Riz blanc cuit', pasta: 'Pâtes cuites', potato: 'Pommes de terre vapeur', 'sweet potato': 'Patate douce cuite', beef: 'Steak de bœuf cuit', ham: 'Jambon blanc', bread: 'Pain complet', toast: 'Pain complet', milk: 'Lait demi-écrémé', yogurt: 'Yaourt nature', yoghurt: 'Yaourt nature', cheese: 'Emmental', tuna: 'Thon au naturel (boîte)', salmon: 'Saumon cuit', shrimp: 'Crevettes cuites', oil: "Huile d'olive", 'olive oil': "Huile d'olive", oat: "Flocons d'avoine", oatmeal: "Flocons d'avoine", banana: 'Banane', apple: 'Pomme', 'peanut butter': 'Beurre de cacahuète', butter: 'Beurre',
};
/** Singulier approché, mot à mot : « pommes » → « pomme », « tomatoes » → « tomato ». */
const sing = (w: string) => w.split(' ').map((x) => (x.length > 3 && !/ss$/.test(x) && x !== 'noix' && x !== 'riz' ? x.replace(/oes$/, 'o').replace(/[sx]$/, '') : x)).join(' ');
const Q = '(\\d+(?:[.,]\\d+)?(?:/\\d+)?|½|¼|¾|une? demie?|half an?|' + Object.keys(NUM).join('|') + ')';
const UNIT = "(kg|kilos?|g|gr|grammes?|grams?|ml|cl|dl|l|litres?|oz|ounces?|lbs?|cuilleres? a soupe|c(?:uil)?\\.? ?a ?\\.?s\\.?(?:oupe)?|cas|tbsp|tablespoons?|cuilleres? a cafe|c(?:uil)?\\.? ?a ?\\.?c\\.?(?:afe)?|cac|tsp|teaspoons?|tranches?|slices?|verres?|glass(?:es)?|bols?|bowls?|tasses?|cups?|pots?|poignees?|handfuls?|boites?|cans?|doses?|scoops?|carres?|squares?)";
const LEAD = new RegExp(`^(?:environ |about )?${Q}(?: ?${UNIT})?(?= |$)\\.?(?: (?:de la |de l'|de |d'|du |des |of ))?(.*)$`);
const GLUED = new RegExp(`^(\\d+(?:[.,]\\d+)?)${UNIT} (?:de la |de l'|de |d'|du |des |of )?(.*)$`);
const TAIL = new RegExp(`^(.+?)[ :]+(\\d+(?:[.,]\\d+)?) ?(kg|g|gr|grammes?|grams?|ml|cl|l|oz)$`);
const num = (x: string) => (x === '½' ? 0.5 : x === '¼' ? 0.25 : x === '¾' ? 0.75 : /demi|half/.test(x) ? 0.5 : x in NUM ? NUM[x] : x.includes('/') ? (+x.split('/')[0] || 0) / (+x.split('/')[1] || 1) : +x.replace(',', '.'));
/** Grammes (ou ml) pour une quantité et une unité ; hit : l'aliment choisi. */
function grams(q: number, unit: string, hit: any[]): number {
  const u = unit || '', name = hit[0], portion = hit[5] || 100;
  if (!u) return q * (PIECE[name] || SLICE[name] || portion);
  if (/^k/.test(u)) return q * 1000; if (/^g(r|$)/.test(u)) return q;
  if (/^ml$/.test(u)) return q; if (/^cl$/.test(u)) return q * 10; if (/^dl$/.test(u)) return q * 100; if (/^l(itre|$)/.test(u)) return q * 1000;
  if (/^o/.test(u)) return q * 28.35; if (/^lb/.test(u)) return q * 453.6;
  const fat = /^huile/i.test(name);
  if (/soupe|^cas$|^c.*a ?\.?s|tbsp|tablesp/.test(u)) return q * (fat ? 13 : 15);
  if (/cafe|^cac$|^c.*a ?\.?c|tsp|teasp/.test(u)) return q * (fat ? 4.5 : 5);
  if (/^tran|^slic/.test(u)) return q * (SLICE[name] || portion);
  if (/^verre|^glass/.test(u)) return q * 200; if (/^tasse|^cup/.test(u)) return q * (/ml/.test(hit[6] || '') ? 240 : 150);
  if (/^bol|^bowl/.test(u)) return q * (/ml/.test(hit[6] || '') ? 300 : portion); if (/^poign|^handf/.test(u)) return q * 30;
  if (/^dose|^scoop/.test(u)) return q * 30; if (/^carre|^square/.test(u)) return q * 10;
  return q * portion;   // pot, boîte : la portion habituelle
}
const row = (n: string) => BASE.find((b) => b[0] === n) || DRINKS.find((b) => b[0] === n);
/** Aliments possibles pour ces mots : ceux qu'on note souvent (même nom), le plus courant, puis la table. */
function find(words: string): any[][] {
  const w = sing(words), out: any[][] = [], put = (h) => { if (h && !out.some((x) => x[0] === h[0])) out.push(h); };
  for (const m of recentMeals(Infinity)) if (m.g && m.p != null && !m.pu && (norm(m.name) === norm(words) || sing(fold(m.name)) === w)) put([m.name, (m.kcal * 100) / m.g, (m.p * 100) / m.g, ((m.c || 0) * 100) / m.g, ((m.f || 0) * 100) / m.g, m.g, m.u]);
  if (Object.hasOwn(USUAL, w)) put(row(USUAL[w]));
  for (const b of BASE) if (sing(fold(b[0])) === w || (getLang() === 'en' && sing(fold(tr(b[0]))) === w)) put(b);
  const more = [...foodHits(w, 12), ...(w === words ? [] : foodHits(words, 12))], dry = (h) => +(DRY.test(fold(h[0])) && !DRY.test(words));
  for (const h of more.map((x, i): any[] => [dry(x), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2])) put(h);
  return out.slice(0, 8);
}
/** Phrase → aliments. Vide si ce n'est pas une liste ni une quantité (une recherche normale). */
export function parseMeal(text: string): Item[] {
  // apostrophes, virgule des nombres (« 1,5 l »), puis découpe
  const t = fold(text).replace(/[’`]/g, "'").replace(/(\d),(\d)/g, '$1.$2').replace(/\s+/g, ' ').trim();
  if (t.length < 3) return [];
  const parts = t.split(/\s*(?:[;+\n&]|,| et | avec | puis | and | with | plus )\s*/).map((x) => x.trim()).filter(Boolean).slice(0, 12);
  let sure = parts.length > 1;
  const items = parts.map((p) => {
    let q = 0, unit = '', words = p.replace(/^(?:de la |de l'|du |des |de |d'|some )/, '');
    const m = GLUED.exec(p) || LEAD.exec(p), e = !m && TAIL.exec(p);
    if (m && m[m.length - 1].trim()) { q = num(m[1]); unit = m[2] || ''; words = m[3].trim(); } else if (e) { q = +e[2]; unit = e[3]; words = e[1].trim(); }
    if (q > 0 && !(q <= 10000)) q = 0;
    if (q > 0) sure = true;
    const hits = words.length > 1 ? find(words) : [], h = hits[0];
    return { said: words, g: h ? (q ? grams(q, unit, h) : h[5] || 100) : 0, u: h?.[6] || 'g', usual: !q, hits, q, unit } as Item & { q: number; unit: string };
  });
  return sure && items.some((x) => x.hits.length) ? items : [];
}
/** L'aliment retenu pour une ligne, avec ses valeurs. */
export function pickOf(it: any, k = 0) {
  const h = it.hits[k % Math.max(1, it.hits.length)]; if (!h) return null;
  const g = Math.max(1, Math.min(5000, Math.round(it.q ? grams(it.q, it.unit, h) : h[5] || 100))), v = (i) => (h[i] * g) / 100;
  return { name: h[0], g, u: h[6] || 'g', kcal: Math.round(v(1)), p: Math.round(v(2) * 10) / 10, c: Math.round(v(3) * 10) / 10, f: Math.round(v(4) * 10) / 10 };
}
/** Le bloc en tête des résultats, ou '' pour une recherche ordinaire. */
export function mealTextHTML(q: string): string {
  const L = parseMeal(q); if (!L.length) { UI.mt = null; return ''; }
  const key = fold(q).trim(), alt = UI.mt?.key === key ? UI.mt.alt : {};
  const P = L.map((it, i) => pickOf(it, alt[i] || 0)), ok = P.filter(Boolean), k = ok.reduce((s, x) => s + x.kcal, 0);
  UI.mt = { key, q, alt, list: ok };
  return `<div class="mt"><div class="section-label">${tr('Ton repas')}</div>
    ${L.map((it, i) => { const x = P[i]; return x ? `<button class="food-row mt-row" data-action="mt-alt" data-i="${i}" ${it.hits.length > 1 ? '' : 'disabled'}><span class="grow"><b>${esc(tr(x.name))}</b><br><span class="small muted">${dec(x.g)} ${x.u}${it.usual ? ` (${tr('portion habituelle')})` : ''} · ${x.kcal} kcal · ${tr('{n} g prot.', { n: Math.round(x.p) })}</span></span>${it.hits.length > 1 ? ic('swap') : ''}</button>`
      : `<div class="food-row mt-row mt-no"><span class="grow"><b>${esc(it.said)}</b><br><span class="small muted">${tr('pas trouvé : cherche-le seul')}</span></span></div>`; }).join('')}
    <button class="primary block" data-action="mt-add">${tr(pl(ok.length) ? 'Ajouter les {n} aliments · {k} kcal' : 'Ajouter · {k} kcal', { n: ok.length, k })}</button>
    ${L.some((x) => x.hits.length > 1) ? `<p class="small muted center mt-tip">${tr('Pas le bon ? Touche-le pour en essayer un autre.')}</p>` : ''}</div>`;
}
export const ACTIONS_MT: Record<string, (el: any) => any> = {
  'mt-alt': (el) => {
    const m = UI.mt; if (!m) return;
    const i = +el.dataset.i; m.alt = { ...m.alt, [i]: (m.alt[i] || 0) + 1 }; buzz(6);
    const l = $('#meal-list'), y = l?.scrollTop || 0; if (l) { l.innerHTML = mealListHTML(m.q); l.scrollTop = y; l.querySelector?.(`[data-action="mt-alt"][data-i="${i}"]`)?.focus?.({ preventScroll: true }); }
  },
  'mt-add': () => { const m = UI.mt; if (!m?.list?.length) return; UI.mt = null; closeSheet(); addMeals(m.list.map((x) => ({ ...x, m: 'g' }))); },
};
