import { foodTile, kcalP } from './foodobj.ts';
import { plateHTML } from './plate.ts';
import { placeObjets } from './objets.ts';
import { roomTag, plusTag, plusCount, plusGroup, foodDoors } from './plusui.ts';
import { buyOf, buyPic, byAisle, shopQty, type ShopLine } from './aisle.ts';
import { dishItems, dishRec, favBtn, favOn } from './dishes.ts';
import { usualRow } from './mealtext.ts';
import { pl, tr } from './i18n.ts';
import { $, S, UI, dec, esc, fold, norm, num, round1, save, uid, U, dk, fday } from './core.ts';
import { BASE } from './foods.ts';
import { AVOID, DIETS, SLOT_CODE, foodHits, slotNow, bigFoods } from './home.ts';
import { pregInfo } from './mama.ts';
import { easyOf, putMeal, recTags, wmShopHTML } from './menu.ts';
import { macroLine, openPortion } from './nutrition.ts';
import { plusAsk, plusOn, roomFor } from './plus.ts';
import { RECIPES, contentOk, loadContent, withContent } from './content.ts';
import { buzz, closeSheet, ic, showSheet, srSay, toast } from './ui.ts';
/* Stedy · recipes.ts (v0.10.209) : recettes et liste de courses.
   - les recettes de Stedy (js/recipedata.ts), filtrées par le régime et les allergies choisis dans Mon plan ;
   - tes recettes (S.recipes) : ingrédients au gramme, calories et macros calculées ; chaque ingrédient garde ses valeurs
     pour 100 g, la recette ne change donc pas si la table change ;
   - une liste de courses (S.shop), cochable, qui additionne les quantités.
   Une portion ajoutée à la journée devient un repas ordinaire (js/nutrition.ts) : modifier la recette ne réécrit pas le passé.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/** Une recette prête à afficher : ing [nom, grammes, kcal, prot., gluc., lip. pour 100 g]. */
export interface Rec { id: string; name: string; n: number; ing: any[][]; steps: string[]; mine?: boolean; /** s : repas gardé, f : plat tout prêt (dishes.ts) */ kind?: 's' | 'f'; slots?: string; min?: number; tags?: string }
const BY = new Map<string, any[]>(BASE.map((b) => [b[0], b]));
const unitOf = (name: string) => (BY.get(name)?.[6] === 'ml' ? 'ml' : 'g');
/** Aliments pesés cuits : ce qu'on achète cru pèse plus lourd (perte à la cuisson, environ un quart pour les viandes et poissons). */
const RAW: Record<string, [string, number]> = {
  'Steak de bœuf cuit': ['Steak de bœuf', 1.35], 'Escalope de dinde cuite': ['Escalope de dinde', 1.35], 'Chipolata cuite': ['Chipolatas', 1.25], 'Boulgour cuit': ['Boulgour', 0.4],
  'Blanc de poulet cuit': ['Blanc de poulet', 1.35], 'Cuisse de poulet cuite': ['Cuisse de poulet', 1.35], 'Steak haché 5 % cuit': ['Steak haché 5 %', 1.35], 'Filet mignon de porc cuit': ['Filet mignon de porc', 1.35],
  'Saumon cuit': ['Saumon', 1.2], 'Cabillaud cuit': ['Cabillaud', 1.2], 'Patate douce cuite': ['Patate douce', 1.05], 'Pommes de terre vapeur': ['Pommes de terre', 1.05], 'Riz basmati cuit': ['Riz basmati', 0.38], 'Riz blanc cuit': ['Riz blanc', 0.38], 'Quinoa cuit': ['Quinoa', 0.36], 'Semoule cuite': ['Semoule', 0.42],
};
/** Aliments qui se comptent : poids d'une pièce. */
const PIECE: Record<string, number> = { 'Œuf entier': 55, 'Banane': 120, 'Tortilla (wrap)': 60, 'Pomme': 150, 'Kiwi': 80, 'Avocat': 150 };
/** v0.10.350 · Pesé cru : combien de grammes crus donnent un gramme cuit. Féculents et légumes secs : l'eau n'apporte rien, c'est le rapport des calories des deux lignes de la table Ciqual ; viandes et poissons : la perte à la cuisson, comme pour les courses. */
const RAW_DRY: Record<string, number> = { 'Riz blanc cuit': 155 / 350, 'Riz basmati cuit': 148 / 350, 'Riz complet cuit': 187 / 350, 'Pâtes cuites': 167 / 364, 'Pâtes complètes cuites': 179 / 364, 'Semoule cuite': 164 / 350, 'Quinoa cuit': 149 / 358, 'Boulgour cuit': 131 / 347, 'Lentilles cuites': 125 / 327, 'Pois chiches cuits': 148 / 350, 'Haricots rouges cuits': 116 / 314 };
export const rawRatio = (name: string): number => (Object.hasOwn(RAW_DRY, name) ? RAW_DRY[name]! : Object.hasOwn(RAW, name) && !/^(Pommes|Patate)/.test(name) ? RAW[name]![1] : 0);
const r5 = (g: number) => (g >= 50 ? Math.round(g / 5) * 5 : Math.round(g));
/** Nom et quantité à acheter ou à préparer (cru quand la valeur est donnée pour un aliment cuit). */
export function rawOf(name: string, g: number): [string, number] { const r = RAW[name]; return r ? [r[0], r5(g * r[1])] : [name, r5(g)]; }
export function qtyTxt(name: string, g: number) { const t = qtyG(name, g); return U() === 'lb' && /\u00a0g$/.test(t) && g >= 15 ? `${t} (${dec(Math.round(g / 2.835) / 10)} oz)` : t; }   // v0.10.246 : en livres, les onces à côté
function qtyG(name: string, g: number) {
  const p = PIECE[name], n = p ? Math.round((g / p) * 2) / 2 : 0;
  return p && n >= 0.5 && Math.abs(n * p - g) <= p * 0.12 ? `${n === 0.5 ? '½' : dec(n)}` : `${r5(g)}\u00a0${unitOf(name)}`;
}

export const forme = (r): Rec => ({ ...r, ing: r.ing.map(([n, g]) => { const b = BY.get(n); return [n, g, b[1], b[2], b[3], b[4]]; }) });
export const mineRecs = (): Rec[] => (Array.isArray(S.recipes) ? S.recipes : []).filter((r) => r && r.id && Array.isArray(r.ing)).map((r) => ({ ...r, n: Math.max(1, +r.n || 1), steps: Array.isArray(r.steps) ? r.steps : [], mine: true }));
export const recOf = (id: string): Rec | null => mineRecs().find((r) => r.id === id) || (RECIPES.find((r) => r.id === id) ? forme(RECIPES.find((r) => r.id === id)) : easyOf(id) || dishRec(id));   // easyOf : repas simples du menu (menu.ts)
/** v0.10.315 · Les 30 recettes gratuites : les plus courantes, au moins trois par moment pour chaque régime courant. Les autres montrent leurs valeurs, leurs ingrédients et leurs allergènes,
    et se notent dans la journée ; les quantités, les étapes et les courses sont dans Stedy+. Rien n'est retiré de RECIPES : le filtre est à l'affichage et dans wmPool (menu.ts). */
export const REC_FREE = new Set([
  'porridge-banane-et-beurre-de', 'pancakes-proteines', 'tartines-avocat-et-ufs', 'omelette-champignons-et-from', 'toasts-banane-et-beurre-de-c',
  'tartines-houmous-et-concombr', 'tartines-aux-haricots-a-la-t', 'poelee-du-matin-ufs-et-pomme', 'fromage-blanc-pomme-et-noix', 'smoothie-mangue-et-soja',
  'houmous-express-et-batonnets', 'pois-chiches-grilles-au-papr', 'bol-poulet-riz-et-brocoli', 'pates-au-thon-express', 'pates-bolognaise-maison',
  'fajitas-de-poulet', 'poulet-roti-carottes-et-pomm', 'saumon-patate-douce-et-haric', 'cabillaud-riz-et-ratatouille', 'salade-de-quinoa-au-poulet',
  'burger-maison-et-pommes-de-t', 'chili-aux-haricots-rouges', 'wrap-dinde-et-crudites', 'riz-saute-aux-ufs', 'salade-de-lentilles-et-feta',
  'chili-vegetal', 'dahl-de-lentilles', 'curry-de-pois-chiches', 'soupe-de-lentilles-aux-carot', 'salade-mexicaine-aux-haricot',
]);
const inMenu = (id: string) => Object.values(S.menu?.d || {}).some((x) => Object.values(x || {}).some((e) => e?.[0] === id));
/** Lisible en entier ? Les siennes, les repas simples du menu, et celles d'un menu fait pendant l'essai le restent. */
export const recOpen = (r: { id: string; mine?: boolean; kind?: string }) => !!r.mine || !!r.kind || plusOn() || REC_FREE.has(r.id) || !!easyOf(r.id) || inMenu(r.id);
const KNOWN: [string, string][] = [['g', 'gluten'], ['d', 'lait'], ['e', 'œuf'], ['n', 'fruits à coque ou arachide'], ['f', 'poisson ou fruits de mer']];
/** v0.10.315 · « Contient : gluten, soja… » : ingrédients et étapes confondus (la sauce soja ou la moutarde ne sont parfois que dans les étapes). Recettes de Stedy seulement. */
export function recHas(r: Rec): string[] {
  const t = recTags(r) || r.tags || '', x = fold([...r.ing.map((i) => i[0]), ...r.steps].join(' . ')), out = KNOWN.filter(([k]) => t.includes(k)).map(([, n]) => n);
  if (/\b(soja|tofu|tempeh|edamame|miso)\b/.test(x)) out.push('soja'); if (/\b(moutarde|mayonnaise|vinaigrette)\b/.test(x)) out.push('moutarde'); if (/\b(sesame|tahini?|houmous)\b/.test(x)) out.push('sésame'); if (/\b(celeri|bouillon)\b/.test(x)) out.push('céleri');
  return out;
}
/** Allergènes qui dépendent du produit acheté : pain à burger au sésame, curry à la moutarde, abricots secs aux sulfites… Dit à part : « Selon la marque ». */
const MAY: [string, RegExp][] = [['sésame', /\bpains? (a|pour) burger/], ['moutarde', /\bcurry\b/], ['soja', /\b(seitan|chocolat|whey)\b/], ['lait', /\b(chocolat|chipolatas?)\b/], ['gluten', /\b(levure chimique|chipolatas?)\b/], ['œuf', /\bpesto\b/], ['céleri', /\b(sauce tomate|epices? (a|pour))\b/], ['sulfites', /\b(abricots? secs?|raisins? secs?|vinaigre|crevettes?|moutarde|puree en flocons)\b/]];
export function recMay(r: Rec, has = recHas(r)): string[] {
  const x = fold([...r.ing.map((i) => i[0]), ...r.steps].join(' . ')); return MAY.filter(([n, re]) => re.test(x) && !has.includes(n)).map(([n]) => n);
}
/** Valeurs d'une portion : { k, p, c, f }, arrondies. */
export function perPortion(r: Rec) {
  const t = [0, 0, 0, 0];
  for (const x of r.ing) for (let i = 0; i < 4; i++) t[i] += ((+x[i + 2] || 0) * (+x[1] || 0)) / 100;
  const n = Math.max(1, r.n);
  return { k: Math.round(t[0] / n), p: Math.round(t[1] / n), c: Math.round(t[2] / n), f: Math.round(t[3] / n) };
}
const AV = { g: 'g', l: 'd', n: 'n' };
/** Convient au régime et aux allergies du profil ? */
export const recFits = (tags = '', diet = S.settings.diet, avoid = S.settings.avoid) => { const no = (DIETS[diet]?.no || '') + (avoid || []).map((a) => AV[a] || '').join(''); return ![...tags].some((t) => no.includes(t)); };

/** v0.10.311 · la recette entière : le miel n'a pas d'étiquette, un végan ne le mange pas. */
export const recOk = (r: Rec) => recFits(r.tags) && !(S.settings.diet === 'vegan' && r.ing.some((x) => x[0] === 'Miel'));

const FILT: [string, string][] = [['', 'Toutes'], ['fav', 'Favoris'], ['P', 'Petit-déj'], ['DS', 'Repas'], ['C', 'Collation'], ['fast', '15 min max'], ['prot', '30 g de protéines'], ['vege', 'Sans viande']];
const okF = (r: Rec, f: string, v) => (!f ? true : f === 'fav' ? favOn(r.id) : f === 'fast' ? r.min <= 15 : f === 'prot' ? v.p >= 30 : f === 'vege' ? !/[mkf]/.test(r.tags || '') : [...f].some((c) => (r.slots || '').includes(c)));
export const recRow = (r: Rec, tag = true) => { const v = perPortion(r); return `<button class="food-row mob-row" data-action="rc-view" data-id="${esc(r.id)}"><span class="grow"><b>${esc(tr(r.name))}${tag && !recOpen(r) ? plusTag() : ''}</b><br><span class="small muted">${r.min ? `${r.min} min · ` : ''}${kcalP(v.k, v.p)}</span></span>${ic('chevR', 'chev')}</button>`; };
/** v0.10.349 · les recettes en tuiles : l'image, le temps, les calories. */
/** L'assiette d'une recette : ses vrais ingrédients. */
export const recPlate = (r: Rec) => plateHTML(r.ing.map((x) => (x[6] ? { n: x[0] } : { n: x[0], g: x[1] / r.n })), '', true);
const recTile = (r: Rec, tag = true) => { const v = perPortion(r); return foodTile({ name: esc(r.mine ? r.name : tr(r.name)), sub: `${r.min ? `${r.min} min · ` : ''}${v.k} kcal`, pic: recPlate(r), tap: `data-action="rc-view" data-id="${esc(r.id)}"`, extra: tag && !recOpen(r) ? plusTag() : '' }).replace(/<\/div>$/, `${favBtn(r, 'nu-edit')}</div>`); };
const tiles = (L: Rec[], tag = true) => `<div class="tiles nu-tiles">${L.map((x) => recTile(x, tag)).join('')}</div>`;
export function recListHTML(q = '') {
  const f = fold(q).trim(), F = UI.rcF || '', hit = (r) => !f || fold(tr(r.name)).includes(f) || r.ing.some((x) => fold(tr(x[0])).includes(f));
  const mine = mineRecs().filter((r) => hit(r) && (F !== 'fav' || favOn(r.id))), all = RECIPES.map(forme).filter((r) => recOk(r) && hit(r) && okF(r, F, perPortion(r)));
  // le moment de la journée d'abord
  const code = SLOT_CODE[slotNow()]; if (!F && !f) all.sort((a, b) => +b.slots.includes(code) - +a.slots.includes(code));
  // v0.10.263 : quatre idées pour le repas qui vient, différentes chaque jour (la liste commençait toujours par les mêmes tartines)
  const seed = (id) => { let h = 7; for (const c of `${dk()}${code}${id}`) h = (h * 31 + c.charCodeAt(0)) % 100003; return h; };
  const no = pregInfo() ? (x) => recPreg(x).some((s) => /^(Pas de|Remplace)/.test(s)) : () => false;   // enceinte : pas de charcuterie froide ni de poisson fumé parmi les idées mises en avant
  const pool = !F && !f ? RECIPES.map(forme).filter((x) => x.slots.includes(code) && recOpen(x) && !no(x) && all.some((y) => y.id === x.id)) : [], half = pool.slice(0, Math.ceil(pool.length / 2)), mix = (L) => [...L].sort((a, b) => seed(a.id) - seed(b.id));
  // deux classiques rapides, un plat plus long, une découverte (les recettes les plus courantes sont en tête du fichier)
  const ids: string[] = []; const take = (L, n) => { for (const x of mix(L)) if (n > 0 && !ids.includes(x.id)) { ids.push(x.id); n--; } };
  take(half.filter((x) => x.min <= 20), 2); take(half.filter((x) => x.min > 20), 1); take(pool.slice(half.length), 1); take(pool, 4 - ids.length);
  const day = ids.slice(0, 4).map((id) => all.find((x) => x.id === id)).filter(Boolean), slot = slotNow();
  const lower = tr(slot === 'Petit-déj' ? 'le petit-déj' : slot === 'Collation' ? 'la collation' : slot === 'Déjeuner' ? 'le déjeuner' : 'le dîner');
  // v0.10.315 : trois idées suffisent (petit-déj sans gluten, recettes gratuites) ; puis les recettes gratuites, et celles de Stedy+ sous leur titre
  const some = day.length >= 3, rest = all.filter((x) => !some || !day.includes(x)), own = plusOn() ? rest : rest.filter((x) => REC_FREE.has(x.id)), more = plusOn() ? [] : rest.filter((x) => !REC_FREE.has(x.id));
  const seen = !F && !f ? RECIPES.map(forme).filter(recOk) : [];
  return `${seen.length ? plusCount(seen.filter((x) => REC_FREE.has(x.id)).length, seen.length) : ''}${some ? `<div class="section-label" style="margin:14px 0 4px">${tr('Pour {x}', { x: lower })}</div>${tiles(day)}` : ''}${mine.length && (!F || F === 'fav') ? `<div class="section-label" style="margin:14px 0 4px">${tr('Tes recettes')}</div>${tiles(mine)}` : ''}
    ${own.length ? `<div class="section-label" style="margin:14px 0 4px">${tr('Recettes de Stedy')}</div>${tiles(own)}` : ''}
    ${more.length ? `${plusGroup()}${tiles(more, false)}` : ''}
    ${!mine.length && !all.length ? `<p class="empty">${tr(F === 'fav' && !f ? 'Touche le cœur d\'une recette pour la retrouver ici.' : 'Aucune recette trouvée.')}</p>` : ''}`;
}
export function openRecipes() {
  if (!contentOk) return withContent(openRecipes);
  const d = S.settings.diet && S.settings.diet !== 'all' ? tr(DIETS[S.settings.diet]?.name || '') : '', av = (S.settings.avoid || []).map((a) => tr(AVOID[a] || '')).filter(Boolean);
  const n = shopList().filter((x) => !x.ok).length;
  $('#sheet-title').textContent = tr('Recettes');
  $('#sheet-body').innerHTML = `${fday() !== dk() ? foodDoors() : ''}<input id="rc-q" type="search" enterkeyhint="search" autocomplete="off" aria-label="${tr('Rechercher une recette')}" placeholder="${tr('Recette ou ingrédient')}" style="margin-top:10px">
    <div class="ex-filt" id="rc-f" role="group" aria-label="${tr('Filtrer')}">${filt()}</div>
    ${d || av.length ? `<p class="small muted" style="margin:8px 2px 0">${tr('Selon ton plan : {x}', { x: [d, ...av].filter(Boolean).join(' · ') })}</p>` : ''}
    <div id="rc-list" class="food-list meals">${recListHTML()}</div>
    <div class="grid2" style="margin-top:10px"><button class="tinted with-ic" data-action="rc-new">${ic('plus')}${tr('Ma recette')}${roomTag('myrec', true)}</button><button class="tinted with-ic" data-action="shop-open">${ic('check')}${tr('Courses')}${n ? `\u00a0(${n})` : ''}</button></div>`;
  showSheet();
}
const filt = () => FILT.map(([k, l]) => `<button class="chip ${(UI.rcF || '') === k ? 'on' : ''}" aria-pressed="${(UI.rcF || '') === k}" data-action="rc-f" data-v="${k}">${tr(l)}</button>`).join('');

/** v0.10.211 · Pendant la grossesse : ce qu'il faut changer dans cette recette (Santé.fr, NHS). */
export function recPreg(r: Rec): string[] {
  const has = (re: RegExp) => r.ing.some((x) => re.test(x[0])), out = [];
  if (r.steps.some((s) => /mollets|casse un œuf/.test(s))) out.push('Œufs bien cuits, blanc et jaune fermes.');
  if (has(/^Steak de bœuf/)) out.push('Bœuf bien cuit à cœur, sans rose.');
  if (has(/^Jambon blanc/)) out.push('Jambon : seulement bien chaud, jamais froid.');
  if (has(/^Blanc de dinde \(tranches\)|^Jambon cru|^Saucisson/)) out.push('Remplace la charcuterie froide par de la viande que tu viens de cuire.');
  if (has(/^Saumon fumé|^Surimi/)) out.push('Pas de poisson fumé ni de surimi : prends du poisson bien cuit.');
  if (has(/^Crevettes/)) out.push('Achète les crevettes crues et cuis-les bien.');
  if (has(/^(Feta|Mozzarella|Camembert|Fromage de chèvre)/)) out.push('Fromage au lait pasteurisé seulement.');
  if (has(/^Fromage râpé/)) out.push('Râpe le fromage toi-même plutôt qu\'un sachet, ou fais-le bien cuire.');
  if (has(/^Thon/)) out.push('Thon : à limiter (mercure).');
  if (has(/^(Salade verte|Tomate|Concombre|Carottes|Fraises|Poivron|Poire|Mangue|Avocat|Courgette|Pomme$)/)) out.push('Lave bien les fruits et les crudités.');
  return out;
}
const portTxt = (n: number) => tr(pl(n) ? '{n} portions' : '{n} portion', { n });
export function openRecipe(id: string, n = 0) {
  if (!contentOk) return withContent(() => openRecipe(id, n));
  const r = recOf(id); if (!r) return openRecipes();
  const N = n || (UI.rcN?.id === id ? UI.rcN.n : r.n), v = perPortion(r), lock = !recOpen(r), has = r.mine ? [] : recHas(r), may = r.mine ? [] : recMay(r, has); UI.rcN = { id, n: N };
  $('#sheet-title').textContent = r.mine ? r.name : tr(r.name);
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 8px">${[r.min ? `${r.min} min` : '', tr('par portion')].filter(Boolean).join(' · ')}</p>
    <div class="portion-val rc-val">${favBtn(r)}<b>${v.k}</b><small>kcal</small><span>${macroLine({ pr: v.p, cc: v.c, ff: v.f })}</span></div>
    <div class="row between rc-n"><b>${tr('Ingrédients')}</b><span class="rc-step" ${lock ? 'hidden' : ''}><button class="icon" data-action="rc-n" data-d="-1" ${N <= 1 ? 'disabled' : ''} aria-label="${tr('Portions')}${tr(' :')} ${tr('Moins')}">${ic('minus')}</button><span>${portTxt(N)}</span><button class="icon" data-action="rc-n" data-d="1" ${N >= 12 ? 'disabled' : ''} aria-label="${tr('Portions')}${tr(' :')} ${tr('Plus')}">${ic('plus')}</button></span></div>
    <ul class="rc-ing">${r.ing.map(([a, g, , , , , bare]) => { const [nm, w] = rawOf(a, (g * N) / r.n); if (lock || bare) return `<li><span>${esc(tr(nm))}</span></li>`;
      // v0.10.248 · sa recette : la quantité tapée (cuite), et le cru à côté (« 600 g » devenait « 230 g » sans un mot)
      if ((r as any).mine && a in RAW) return `<li><span>${esc(tr(a))}</span><b>${qtyTxt(a, (g * N) / r.n)}<small> · ${tr('soit {q} cru', { q: qtyTxt(nm, w) })}</small></b></li>`;
      return `<li><span>${esc(tr(nm))}</span><b>${qtyTxt(a in RAW ? nm : a, w)}</b></li>`; }).join('')}</ul>
    ${has.length || may.length ? `<p class="small rc-has">${has.length ? `<b>${tr('Contient')}${tr(' :')}</b> ${has.map((x) => tr(x)).join(', ')}` : ''}${may.length ? `${has.length ? '<br>' : ''}<b>${tr('Selon la marque')}${tr(' :')}</b> ${may.map((x) => tr(x)).join(', ')}` : ''}</p>` : ''}
    ${r.mine || !r.steps.length || lock ? '' : `<p class="small muted" style="margin:8px 0 0">${tr('Les herbes, épices, citron et sauces cités dans les étapes ne sont pas dans la liste.')}</p>`}
    ${lock ? `<p class="small muted center" style="margin:14px 0 0">${tr('Les quantités, les {n} étapes et la liste de courses sont dans Stedy+.', { n: r.steps.length })}</p>` : r.steps.length ? `<div class="section-label" style="margin:14px 0 4px">${tr('Préparation')}</div><ol class="rc-steps">${r.steps.map((s) => `<li>${esc(tr(s))}</li>`).join('')}</ol>` : ''}
    ${pregInfo() && recPreg(r).length ? `<div class="hint with-ic" style="margin-top:12px">${ic('heart')}<span><b>${tr('Pendant ta grossesse')}</b><br>${recPreg(r).map((x) => esc(tr(x))).join('<br>')}</span></div>` : ''}
    ${!r.mine || (S.settings.avoid || []).length ? `<p class="small muted" style="margin:10px 0 0">${tr('Vérifie toujours l\'étiquette : un plat peut contenir des traces.')}</p>` : ''}
    ${lock ? `<button class="primary block big" data-action="rc-plus" data-id="${esc(id)}" style="margin-top:14px">${tr('Voir la recette')}${plusTag('on-btn')}</button>` : ''}
    <button class="${lock ? 'tinted block' : 'primary block big'}" data-action="rc-eat" data-id="${esc(id)}" style="margin-top:${lock ? 8 : 14}px">${tr('Ajouter à ma journée')}</button>
    ${lock ? '' : `<div class="grid2 he-acts"><button class="tinted with-ic" data-action="rc-shop" data-id="${esc(id)}">${ic('check')}${tr('Aux courses')}</button>${r.kind ? `<button class="tinted" data-action="wm-open">${tr('Menu de la semaine')}</button>` : `<button class="tinted with-ic" data-action="rc-edit" data-id="${esc(id)}">${ic('sliders')}${tr(r.mine ? 'Modifier' : 'Adapter')}${r.mine ? '' : roomTag('myrec', true)}</button>`}</div>`}
    <button class="plain block" data-action="rc-open">${tr('Toutes les recettes')}</button>`;
  showSheet();
}

/* ---------- Écrire sa recette ---------- */
export function openRecEdit(id = '') {
  const r = id ? recOf(id) : null;
  UI.rcE = r ? { id: r.mine ? r.id : null, name: r.mine ? r.name : tr(r.name), n: r.n, ing: r.ing.map((x) => [...x]), steps: r.steps.map((s) => tr(s)).join('\n') } : { id: null, name: '', n: 2, ing: [], steps: '' };
  recEdit();
}
/** Une recette de plus à soi, écrite ou adaptée d'une des nôtres. v0.10.327 : 5 en gratuit ; le repas en cours reste (comme « Voir la recette »). */
function makeRec(id = '') {
  const T = UI.tray, slot = UI.mealSlot; if (roomFor('myrec')) return openRecEdit(id);
  plusAsk('myrec', () => { if (T && !UI.tray) { UI.tray = T; UI.mealSlot = slot; } openRecEdit(id); });
}
function recEdit() {
  const e = UI.rcE; if (!e) return;
  const v = perPortion(e);
  $('#sheet-title').textContent = tr(e.id ? 'Modifier ma recette' : 'Ma recette');
  $('#sheet-body').innerHTML = `<label class="field" style="margin-top:8px"><span>${tr('Nom')}</span><input id="rc-name" type="text" maxlength="60" autocomplete="off" value="${esc(e.name)}" placeholder="${tr('Ex. : gratin du dimanche')}"></label>
    <div class="se-row tm-row"><span>${tr('Portions')}</span><button class="icon" data-action="rc-en" data-d="-1" aria-label="${tr('Portions')}${tr(' :')} ${tr('Moins')}">${ic('minus')}</button><b class="se-val">${e.n}</b><button class="icon" data-action="rc-en" data-d="1" aria-label="${tr('Portions')}${tr(' :')} ${tr('Plus')}">${ic('plus')}</button></div>
    <div class="section-label" style="margin:14px 0 2px">${tr('Ingrédients')}</div>
    ${e.ing.map((x, i) => `<div class="rc-row"><span class="grow">${esc(tr(x[0]))}</span><label><input type="text" inputmode="numeric" maxlength="5" data-rc="${i}" value="${Math.round(x[1])}" aria-label="${esc(tr('Quantité de {x}', { x: tr(x[0]) }))}"><small>${unitOf(x[0])}</small></label><button class="icon" data-action="rc-idel" data-i="${i}" aria-label="${esc(tr('Retirer {x}', { x: tr(x[0]) }))}">${ic('x')}</button></div>`).join('') || `<p class="small muted" style="margin:6px 0">${tr('Cherche un aliment, puis règle les grammes.')}</p>`}
    <input id="rc-iq" type="search" enterkeyhint="search" autocomplete="off" aria-label="${tr('Ajouter un ingrédient')}" placeholder="${tr('Ajouter un ingrédient (riz, œuf…)')}" style="margin-top:8px"><div id="rc-hits" class="food-list rc-hits"></div>
    <label class="field" style="margin-top:12px"><span>${tr('Préparation (facultatif)')}</span><textarea id="rc-steps" rows="3" maxlength="1500">${esc(e.steps)}</textarea></label>
    <div class="portion-val rc-val" id="rc-tot">${totHTML(v)}</div>
    <button class="primary block big" data-action="rc-save">${tr('Enregistrer')}</button>
    ${e.id ? `<button class="plain block danger-text" data-action="rc-del" data-id="${esc(e.id)}">${tr('Supprimer cette recette')}</button>` : ''}
    <button class="plain block" data-action="rc-open">${tr('Annuler')}</button>`;
  showSheet();
}
const totHTML = (v) => `<b>${v.k}</b><small>${tr('kcal par portion')}</small><span>${macroLine({ pr: v.p, cc: v.c, ff: v.f })}</span>`;
export function recRead() {
  const e = UI.rcE; if (!e) return;
  const nm = $('#rc-name')?.value, st = $('#rc-steps')?.value;
  if (typeof nm === 'string') e.name = nm.trim().slice(0, 60);
  if (typeof st === 'string') e.steps = st.slice(0, 1500);
  document.querySelectorAll<HTMLInputElement>('#sheet-body [data-rc]').forEach((el) => { const x = e.ing[+el.dataset.rc]; if (x) x[1] = Math.min(10000, Math.max(0, num(el.value) || 0)); });
}
/** Saisie en direct (main.ts) : total recalculé, ou aliments trouvés. */
export function recInput(el: HTMLInputElement) {
  if (el.id === 'rc-q') { $('#rc-list').innerHTML = recListHTML(el.value); placeObjets(); }
  else if (el.dataset.rc != null) { recRead(); $('#rc-tot').innerHTML = totHTML(perPortion(UI.rcE)); }
  else if (el.id === 'rc-iq') {
    // v0.10.309 · l'aliment courant d'abord, comme dans « Ajouter un repas » : « lentilles corail » ne proposait que des pâtes aux lentilles
    const us = usualRow(el.value), all = foodHits(el.value, 12), hits = us && all[0]?.[0] !== us[0] ? [us.slice(0, 6), ...all.filter((h) => h[0] !== us[0])].slice(0, 12) : all;
    $('#rc-hits').innerHTML = hits.map((h) => `<button class="food-row" data-action="rc-iadd" data-x="${esc(JSON.stringify(h))}"><span class="grow"><b>${esc(tr(h[0]))}</b><br><span class="small muted">${Math.round(h[1])} kcal · ${tr('{n} g prot.', { n: dec(round1(h[2])) })} · 100 ${h[6] || unitOf(h[0])}</span></span>${ic('plus')}</button>`).join('') || (el.value.trim() ? `<p class="empty">${tr(bigFoods() ? 'Aucun aliment trouvé.' : 'La grande liste d\'aliments n\'est pas encore arrivée. Réessaie avec du réseau.')}</p>` : '');
  }
}
export function saveRecipe() {
  const e = UI.rcE; if (!e) return null;
  recRead();
  const ing = e.ing.filter((x) => x[1] > 0);
  if (!e.name) { toast(tr('Donne un nom à ta recette')); return null; }
  if (!ing.length) { toast(tr('Ajoute au moins un ingrédient')); return null; }
  const r = { id: e.id || uid(), name: e.name, n: e.n, ing, steps: e.steps.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 20) };
  const list = Array.isArray(S.recipes) ? S.recipes : [];
  S.recipes = list.some((x) => x.id === r.id) ? list.map((x) => (x.id === r.id ? r : x)) : [...list, r];
  UI.rcE = null; UI.rcN = null; save();
  return r;
}

/* ---------- Liste de courses ---------- */
export const shopList = (): ShopLine[] => (Array.isArray(S.shop) ? S.shop : []).filter((x) => x && typeof x.n === 'string');
/** La même ligne sous son nom d'avant (« Riz cru ») et d'aujourd'hui (« Riz »). */
const key = (x: ShopLine) => norm(buyOf(x.n)[0]);
/** Ajoute les ingrédients d'une recette pour n portions ; un aliment déjà sur la liste (pas encore coché) voit sa quantité monter. */
export function shopAdd(r: Rec, n = r.n) {
  const L = shopList().map((x) => ({ ...x }));
  for (const [a, g, , , , , bare] of r.ing) {
    const [nm, w] = buyOf(a, (g * n) / r.n); if (bare) { const o = L.find((x) => !x.ok && !x.g && key(x) === norm(nm)); if (!o) L.push({ id: uid(), n: nm, c: 1 }); else if (o.c) o.c++; continue; }
    const old = L.find((x) => !x.ok && x.g && key(x) === norm(nm)); if (old) old.g = r5(old.g + w); else L.push({ id: uid(), n: nm, g: r5(w), u: unitOf(a) });
  }
  S.shop = L; save();
  return r.ing.length;
}
/** v0.10.311 · les courses d'un menu : [recette, portions], un nombre négatif retire. Le total par aliment bouge en une fois (sinon les arrondis s'ajoutent) ; une ligne vidée s'en va.
    Ce qui est coché (déjà acheté) ou écrit à la main sans quantité ne bouge pas. Rend le nombre d'aliments ajoutés. */
export function shopMove(list: [Rec, number][]) {
  let L = shopList().map((x) => ({ ...x })), added = 0; const T = new Map<string, { nm: string; w: number; u: string }>();
  const C = new Map<string, { nm: string; c: number }>();
  for (const [r, n] of list) for (const [a, g, , , , , bare] of r.ing) { const [nm, x] = buyOf(a); if (bare) { const t = C.get(norm(nm)) || { nm, c: 0 }; t.c += n / r.n; C.set(norm(nm), t); continue; } const t = T.get(norm(nm)) || { nm, w: 0, u: unitOf(a) }; t.w += ((g * n) / r.n) * x; T.set(norm(nm), t); }
  for (const [k, { nm, w, u }] of T) {
    const old = L.find((x) => !x.ok && x.g && key(x) === k);
    if (w > 0.5) { added++; if (old) old.g = r5(old.g + w); else L.push({ id: uid(), n: nm, g: Math.max(1, r5(w)), u }); }
    else if (w < -0.5 && old) { const left = old.g + w; if (left <= (w <= -50 ? 6 : 1.5)) L = L.filter((x) => x !== old); else old.g = r5(left); }
  }
  // un aliment noté sans poids : il se compte, et ne touche pas une ligne écrite à la main
  for (const [k, { nm, c }] of C) { const n = Math.round(c), old = L.find((x) => !x.ok && (x.c || 0) > 0 && key(x) === k); if (n > 0) { added++; if (old) old.c! += n; else L.push({ id: uid(), n: nm, c: n }); } else if (n < 0 && old) { if (old.c! + n < 1) L = L.filter((x) => x !== old); else old.c! += n; } }
  S.shop = L; save();
  return added;
}
export const shopTxt = () => byAisle(shopList().filter((x) => !x.ok)).map(([t, L], _, a) => `${a.length > 1 ? `${tr(t)}\n` : ''}${L.map((x) => `- ${tr(x.g ? buyOf(x.n)[0] : x.n)}${shopQty(x) ? ` : ${shopQty(x)}` : ''}`).join('\n')}`).join('\n\n');
const shopRow = (x: ShopLine) => { const q = shopQty(x), n = tr(x.g ? buyOf(x.n)[0] : x.n); return `<button class="shop-row ${x.ok ? 'ok' : ''}" role="checkbox" aria-checked="${!!x.ok}" data-action="shop-tick" data-id="${esc(x.id)}"><span class="shop-box">${x.ok ? ic('check') : ''}</span><i class="shop-pic">${buyPic(x.n)}</i><span class="grow">${esc(n)}</span>${q ? `<b>${esc(q)}</b>` : ''}</button>`; };
/** v0.10.363 · Rangée par rayon ; ce qui est pris descend à la fin. */
export function openShop() {
  const L = shopList(), todo = L.filter((x) => !x.ok), done = L.filter((x) => x.ok);
  if (S.menu && !contentOk) loadContent().then(() => { if ($('#shop-in') && !$('#sheet')?.hidden && !$('#shop-in').value) openShop(); }).catch(() => {});   // les courses du menu se lisent dans les recettes
  $('#sheet-title').textContent = tr('Liste de courses');
  $('#sheet-body').innerHTML = `${wmShopHTML()}${byAisle(todo).map(([t, l]) => `<div class="section-label shop-lbl">${tr(t)}</div><div class="shop">${l.map(shopRow).join('')}</div>`).join('')}${done.length ? `<div class="section-label shop-lbl">${tr('Déjà pris')}</div><div class="shop">${done.map(shopRow).join('')}</div>` : ''}${L.length ? '' : `<p class="empty">${tr('Rien sur la liste. Fais ton menu, ou touche « Aux courses » sur une recette.')}</p>`}
    <div class="row nowrap" style="gap:8px;margin-top:12px"><input id="shop-in" class="grow" type="text" maxlength="60" enterkeyhint="done" autocomplete="off" aria-label="${tr('Ajouter un article')}" placeholder="${tr('Ajouter un article')}"><button class="icon scan-btn" data-action="shop-add" aria-label="${tr('Ajouter')}">${ic('plus')}</button></div>
    ${todo.length ? `<button class="tinted block with-ic" data-action="shop-send" style="margin-top:12px">${ic('share')}${tr('Envoyer la liste')}</button>` : ''}
    ${done.length ? `<button class="plain block" data-action="shop-clean">${tr('Retirer ce qui est coché')}</button>` : ''}
    <button class="plain block" data-action="rc-open">${tr('Voir les recettes')}</button>`;
  showSheet();
}

export const ACTIONS_REC: Record<string, (el: any) => any> = {
  'rc-open': (el) => { UI.rcE = null; if (el?.closest?.('#view')) UI.mealSlot = slotNow(); openRecipes(); },   // depuis l'écran Nutrition : le moment présent, pas le dernier ouvert
  'rc-f': (el) => { UI.rcF = el.dataset.v; buzz(6); const x = $('#rc-f').scrollLeft; $('#rc-f').innerHTML = filt(); $('#rc-f').scrollLeft = x; $('#rc-list').innerHTML = recListHTML($('#rc-q')?.value || ''); $('#rc-list').scrollTop = 0; placeObjets(); },
  'rc-view': (el) => { const { id, q, s } = el.dataset; UI.rcQ = +q > 0 ? { id, q: +q } : null; if (s) UI.mealSlot = s; openRecipe(id); },   // depuis le menu ou les idées (menu.ts) : le moment et la portion prévus
  'rc-n': (el) => { const c = UI.rcN; if (!c) return; buzz(6); const y = $('#sheet-body').scrollTop; openRecipe(c.id, Math.min(12, Math.max(1, c.n + +el.dataset.d))); $('#sheet-body').scrollTop = y; srSay(portTxt(UI.rcN.n)); },
  'rc-eat': (el) => { const r = recOf(el.dataset.id); if (!r) return; const v = perPortion(r); if (r.kind === 's') { const slot = UI.mealSlot || slotNow(); closeSheet(); putMeal(dishItems(r, UI.rcQ?.id === r.id ? UI.rcQ.q : 1), slot, r.name); return; } openPortion({ name: r.mine ? r.name : tr(r.name), kcal: v.k, p: v.p, c: v.c, f: v.f, g: 0, ...(UI.rcQ?.id === r.id ? { q: UI.rcQ.q } : {}) }); },
  'rc-plus': (el) => { const id = el.dataset.id, T = UI.tray, slot = UI.mealSlot; plusAsk('recipes', () => { if (T && !UI.tray) { UI.tray = T; UI.mealSlot = slot; } openRecipe(id); }); },   // le jour et le moment du repas en cours restent
  'rc-shop': (el) => { const r = recOf(el.dataset.id); if (!r) return; if (!recOpen(r)) return ACTIONS_REC['rc-plus'](el); const n = shopAdd(r, UI.rcN?.id === r.id ? UI.rcN.n : r.n); buzz(12); toast(tr(pl(n) ? '{n} ingrédients ajoutés aux courses' : '{n} ingrédient ajouté aux courses', { n })); },
  'rc-new': () => makeRec(),
  'rc-edit': (el) => { const r = recOf(el.dataset.id); if (r && !recOpen(r)) return ACTIONS_REC['rc-plus'](el); if (r?.mine) openRecEdit(r.id); else makeRec(el.dataset.id); },   // essai fini, fiche encore ouverte
  'rc-en': (el) => { recRead(); UI.rcE.n = Math.min(20, Math.max(1, UI.rcE.n + +el.dataset.d)); UI.rcE.touched = 1; buzz(6); keep(); srSay(portTxt(UI.rcE.n)); },
  'rc-idel': (el) => { recRead(); UI.rcE.ing.splice(+el.dataset.i, 1); UI.rcE.touched = 1; buzz(6); keep(); },
  'rc-iadd': (el) => {
    recRead(); let h; try { h = JSON.parse(el.dataset.x); } catch (e) { return; }
    if (UI.rcE.ing.length >= 30) return;
    UI.rcE.ing.push([String(h[0]).slice(0, 120), h[5] || 100, ...h.slice(1, 5).map((x) => +x || 0)]); UI.rcE.touched = 1; buzz(8); keep();
  },
  'rc-save': () => { const r = saveRecipe(); if (r) { buzz(20); openRecipe(r.id); toast(tr('Recette enregistrée')); } },
  'rc-del': (el) => {
    const r = (S.recipes || []).find((x) => x.id === el.dataset.id); if (!r) return;
    S.recipes = S.recipes.filter((x) => x !== r); save(); UI.rcE = null; openRecipes();
    toast(tr('Recette supprimée'), () => { S.recipes = [...(S.recipes || []), r]; save(); });
  },
  'shop-open': () => openShop(),
  'shop-tick': (el) => { S.shop = shopList().map((x) => (x.id === el.dataset.id ? { ...x, ok: !x.ok } : x)); save(); buzz(10); const y = $('#sheet-body').scrollTop; openShop(); $('#sheet-body').scrollTop = y; },
  'shop-add': () => { const v = String($('#shop-in')?.value || '').trim().slice(0, 60); if (!v) return; S.shop = [...shopList(), { id: uid(), n: v }]; save(); buzz(8); openShop(); $('#shop-in')?.focus?.(); },
  'shop-clean': () => { const gone = shopList().filter((x) => x.ok); S.shop = shopList().filter((x) => !x.ok); save(); openShop(); toast(tr('Articles cochés retirés'), () => { S.shop = [...shopList(), ...gone]; save(); if ($('#shop-in')) openShop(); }); },
  'shop-send': async () => {
    const text = `${tr('Liste de courses')}\n${shopTxt()}`;
    try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { if ((e as any)?.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); toast(tr('Liste copiée')); } catch (e) { toast(tr('Impossible de copier la liste')); }
  },
};
function keep() { const b = $('#sheet-body'), y = b?.scrollTop; recEdit(); if (b && y) b.scrollTop = y; }
