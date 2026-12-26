import { plusLine, foodRow } from './plusui.ts';
import { customHTML, eveHTML, keepScan, openKnown, scanLinks, scanOf, setKeepBtn, trayHTML, weekAvgHTML } from './foodlog.ts';
import { waterRow } from './water.ts';
import { nf, pl, tr } from './i18n.ts';
import { VIEWS } from './consts.ts';
import { cloudPushScores, cloudPushSummary, cloudUser } from './cloud.ts';
import { $, distT, INTENSITY, S, SPORT, SPORTS, UI, actKcalOf, actsOf, addDays, bwT, carbOf, daysBetween, dec, dk, esc, fatOf, fday, fmtDate, foodOver, foodStatus, foodWeek, kcalGoalOf, kcalOf, mealsOf, num, nutritionAdvice, protOf, round1, save, sportKcal, uid, weekStart, hm } from './core.ts';
import { cycleFoodCard } from './cycle.ts';
import { ownDetector } from './ean.ts';
import { SLOTS, SNACKS, dietOk, mealListHTML, slotNow } from './home.ts';
import { mamaKcal } from './mama.ts';
import { GOALS } from './plan.ts';
import { plusOn } from './plus.ts';
import { ACT_MIN, actAllCount, actSlotTaken, weekLog } from './rank.ts';
import { render } from './render.ts';
import { streak, streakAfter } from './session.ts';
import { checkChallenges } from './social.ts';
import { beep, buzz, closeSheet, ic, showSheet, toast } from './ui.ts';
import type { Ev } from './types.ts';

/* Forme · nutrition.ts : Nutrition : scanner, quantités au gramme, suivi du jour.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/* ---------- Scanner un code-barres (Open Food Facts) ----------
   La caméra lit le code (BarcodeDetector de Chrome Android, sinon notre lecteur : ean.ts, v0.10.201, pour l'iPhone). Seul le code-barres est envoyé à
   Open Food Facts, base ouverte et gratuite, pour obtenir calories et protéines.
   Fiabilité : image HD, mise au point continue, léger zoom, lecture limitée à la zone visée,
   code accepté seulement si sa clé de contrôle est bonne et qu'il est lu deux fois de suite.
   En secours : une photo (mise au point de l'appareil photo) ou les chiffres tapés. */
export const SCAN = { stream: null, timer: null, last: '', det: null, gen: 0 };
export function stopScan() {
  SCAN.gen++;   // v0.10.162 : une ouverture encore en attente de la caméra saura qu'elle doit s'arrêter
  clearInterval(SCAN.timer); SCAN.timer = null; SCAN.last = '';
  SCAN.stream?.getTracks().forEach((t) => t.stop()); SCAN.stream = null;
}
/** Clé de contrôle EAN-13 / EAN-8 / UPC-A : écarte les lectures fausses. */
export function validEAN(code) {
  if (!/^(\d{8}|\d{12}|\d{13})$/.test(code)) return false;
  const d = code.split('').map(Number), check = d.pop();
  const sum = d.reverse().reduce((s, n, i) => s + n * (i % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === check;
}
export async function scanDetector() {
  if (SCAN.det) return SCAN.det;
  // v0.10.201 : pas de lecteur dans le navigateur (iPhone, Firefox, ordinateur) ou lecteur sans les codes de produits : le nôtre
  if (!('BarcodeDetector' in window)) return (SCAN.det = ownDetector);
  const want = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
  const have = await BarcodeDetector.getSupportedFormats?.().catch(() => want) || want;
  const formats = want.filter((f) => have.includes(f));
  if (!formats.length) return (SCAN.det = ownDetector);
  SCAN.det = new BarcodeDetector({ formats });
  return SCAN.det;
}
export function scanMsg(t, vars?) { const m = $('#scan-msg'); if (m) m.textContent = tr(t, vars); }   // v0.10.52 : traduit à l'affichage
/** Un code lu : on vérifie, puis on cherche le produit. */
export function scanHit(raw, sure = false) {
  const code = String(raw).replace(/\D/g, '');
  if (!validEAN(code)) return false;
  if (!sure && SCAN.last !== code) { SCAN.last = code; return false; } // le même code deux fois de suite
  stopScan(); buzz(40); if (S.settings.sound !== false) beep(1200, 0.08);
  lookupBarcode(code);
  return true;
}
export async function openScanner() {
  stopScan();   // v0.10.162 : double appui : le scanner précédent est arrêté
  const gen = SCAN.gen;
  const det = await scanDetector();
  if (gen !== SCAN.gen) return;
  const cam = !!(det && navigator.mediaDevices?.getUserMedia);
  $('#sheet-title').textContent = tr('Scanner un produit');
  $('#sheet-body').innerHTML = `
    ${cam ? '<div class="scan-view"><video id="scan-video" playsinline muted></video><i class="scan-frame"></i></div>' : ''}
    <p class="small muted center" id="scan-msg">${tr(cam ? 'Démarrage de la caméra…' : 'La lecture en direct n\'est pas disponible ici : prends le code en photo ou tape les chiffres.')}</p>
    ${det ? `<label class="tinted block scan-photo">${ic('camera')}${tr('Prendre le code en photo')}<input id="scan-file" type="file" accept="image/*" capture="environment" hidden></label>` : ''}
    <div class="row nowrap" style="gap:8px;margin-top:10px"><input id="scan-code" enterkeyhint="search" aria-label="${tr('Chiffres du code-barres')}" class="grow" inputmode="numeric" placeholder="${tr('Chiffres du code-barres')}" autocomplete="off">
      <button class="tinted" data-action="scan-lookup">${tr('Chercher')}</button></div>
    <button class="plain block" data-action="meal-back" style="margin-top:6px">${tr('Retour à la liste')}</button>`;
  showSheet();
  $('#scan-file')?.addEventListener('change', (e: Ev) => { const f = e.target.files?.[0]; e.target.value = ''; scanPhoto(f); });   // v0.10.201 : reprendre la même photo relance la lecture
  if (!cam) return;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    // v0.10.162 : feuille fermée (ou scanner rouvert) pendant le démarrage : la caméra s'éteint aussitôt au lieu de lire en arrière-plan
    const sh = $('#sheet');
    if (gen !== SCAN.gen || !sh || sh.hidden || sh.classList.contains('closing')) { stream.getTracks().forEach((t) => t.stop()); return; }
    SCAN.stream = stream;
    const v = $('#scan-video'); if (!v) return stopScan();
    v.srcObject = SCAN.stream; await v.play();
    // mise au point continue et léger zoom si le téléphone le permet (un code-barres est petit)
    const track = SCAN.stream.getVideoTracks()[0], caps: any = track.getCapabilities?.() || {}, adv: any = {};
    if (caps.focusMode?.includes('continuous')) adv.focusMode = 'continuous';
    // v0.10.201 : zoom 2 avec notre lecteur (les iPhone récents ne font pas le point de très près : on lit d'un peu plus loin)
    if (caps.zoom) adv.zoom = Math.min(caps.zoom.max, Math.max(caps.zoom.min, det.own ? 2 : 1.6));
    if (Object.keys(adv).length) await track.applyConstraints({ advanced: [adv] }).catch(() => {});
    scanMsg(det.own ? 'Vise le code-barres, à 15–25 cm, bien éclairé' : 'Vise le code-barres, à 10–15 cm, bien éclairé');
    // on lit seulement la bande du milieu, agrandie : plus rapide et plus fiable
    const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
    let busy = false, tries = 0;
    if (gen !== SCAN.gen) return;   // fermé pendant la mise au point : pas de lecture qui tourne pour rien
    SCAN.timer = setInterval(async () => {
      if (busy || !SCAN.stream || v.readyState < 2 || !v.videoWidth) return;
      busy = true;
      try {
        const W = v.videoWidth, H = v.videoHeight, cw = Math.round(W * 0.8), ch = Math.round(H * 0.45);
        cv.width = cw; cv.height = ch;
        cx.drawImage(v, (W - cw) / 2, (H - ch) / 2, cw, ch, 0, 0, cw, ch);
        let codes = await det.detect(cv).catch(() => []);
        if (!codes.length && ++tries % 3 === 0) codes = await det.detect(v).catch(() => []); // image entière, de temps en temps
        for (const c of codes) if (scanHit(c.rawValue)) return;
        if (tries === 40) scanMsg('Toujours rien ? Rapproche-toi, ou prends le code en photo.');
      } finally { busy = false; }
    }, 180);
  } catch (e) {
    stopScan();
    scanMsg(e?.name === 'NotAllowedError' ? 'Caméra refusée : autorise-la dans les réglages du site, ou prends le code en photo.' : 'Caméra indisponible : prends le code en photo ou tape les chiffres.');
  }
}
/** v0.10.201 · la photo choisie, prête à lire : createImageBitmap, sinon une balise image (anciens iPhone, photos HEIC). */
async function photoImage(file) {
  try { return await createImageBitmap(file); } catch (e) {
    const url = URL.createObjectURL(file), im = new Image();
    try { im.src = url; await im.decode(); return im; } finally { setTimeout(() => URL.revokeObjectURL(url), 10000); }
  }
}
/** Secours : une photo nette (mise au point de l'appareil photo), lue en entier. */
export async function scanPhoto(file) {
  if (!file) return;
  stopScan(); scanMsg('Lecture de la photo…');
  try {
    const det = await scanDetector(), img = await photoImage(file);
    // v0.10.201 : notre lecteur en second avis, et à la place de celui du navigateur quand il n'existe pas (iPhone)
    let codes = det.own ? [] : await det.detect(img).catch(() => []);
    if (!codes.some((c) => validEAN(String(c.rawValue).replace(/\D/g, '')))) codes = await ownDetector.detectPhoto(img);
    for (const c of codes) if (scanHit(c.rawValue, true)) return;
    scanMsg(codes.length ? 'Code illisible : reprends la photo plus près, ou tape les chiffres.' : 'Aucun code trouvé : cadre-le bien au centre, ou tape les chiffres.');
  } catch (e) { scanMsg('Photo illisible : tape les chiffres sous le code-barres.'); }
}
export async function lookupBarcode(code, fresh = false) {
  code = String(code).replace(/\D/g, '');
  if (code.length === 12) code = `0${code}`; // UPC-A → EAN-13
  if (code.length < 8) { toast(tr('Code-barres incomplet')); return; }
  // fresh (v0.10.237, « Actualiser ») : on reste sur la fiche du produit, sans rouvrir la caméra
  if (!fresh && !$('#scan-msg')) openScanner();
  const field = $('#scan-code'); if (field) field.value = code;
  const here = () => (fresh ? UI.portion?.code === code && !UI.portion.id && !!$('.scan-links') : $('#scan-code')?.value === code);
  if (fresh) toast(tr('Recherche du produit…'));
  if (!fresh && openKnown(code)) return;   // v0.10.237 : déjà scanné : tout de suite, même sans réseau
  if (!fresh) scanMsg('Code {c} lu · recherche du produit…', { c: code });
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name_fr,product_name,generic_name_fr,brands,nutriments,serving_quantity`);
    const d = await r.json();
    const pr = d.product, n = pr?.nutriments || {};
    const kj = n['energy-kj_100g'] ?? n.energy_100g;
    const k100 = n['energy-kcal_100g'] ?? (kj != null ? kj / 4.184 : null);
    if (fresh && (d.status !== 1 || !pr || k100 == null)) { if (here()) toast(tr('Produit introuvable : tes valeurs sont gardées')); return; }
    if (d.status !== 1 || !pr) { scanMsg('Code {c} lu, mais produit absent d\'Open Food Facts.', { c: code }); scanNew(code); return; }
    if (k100 == null) { scanMsg('Produit trouvé, mais sans calories renseignées.'); scanNew(code); return; }
    if (!here()) return;   // v0.10.146 : réponse arrivée après un autre choix ou la fermeture
    // v0.10.162 : portion de moins de 20 g (1 g, 0,4 g…) : base 100 g, sinon les valeurs arrondies par portion faussaient tout (0 kcal, 250 au lieu de 270)
    const g = +pr.serving_quantity >= 20 && +pr.serving_quantity < 1000 ? Math.round(+pr.serving_quantity) : 100;
    const name = (pr.product_name_fr || pr.product_name || pr.generic_name_fr || 'Produit').trim(), brand = (pr.brands || '').split(',')[0].trim();
    const full = `${name}${brand && !name.toLowerCase().includes(brand.toLowerCase()) ? ` · ${brand}` : ''}`.slice(0, 80), was = scanOf(code);
    keepScan(code, { n: full, k: Math.round(k100 * g / 100), p: Math.round((n.proteins_100g || 0) * g / 10) / 10, ...(n.carbohydrates_100g != null || n.fat_100g != null ? { c: Math.round((n.carbohydrates_100g || 0) * g / 10) / 10, f: Math.round((n.fat_100g || 0) * g / 10) / 10 } : {}), ...(n.proteins_100g == null ? { pu: 1 } : {}), g, u: 'g', ...(was?.g === g ? { q: was.q, m: was.m } : {}) });
    openKnown(code); if (fresh) toast(tr('Valeurs à jour'));
  } catch (e) {
    if (fresh) { if (here()) toast(tr('Pas de connexion : tes valeurs sont gardées')); return; }
    scanMsg('Pas de connexion : réessaie dans un instant, ou recopie l\'étiquette.'); scanNew(code);
  }
}
/** v0.10.237 · produit inconnu : on le recopie, et le code est retenu. */
function scanNew(code) {
  const m = $('#scan-msg'); if (!m || document.querySelector('#scan-new')) return;
  const b = document.createElement('button'); b.id = 'scan-new'; b.className = 'tinted block'; b.dataset.action = 'scan-new'; b.dataset.code = code; b.textContent = tr('Recopier l\'étiquette'); b.style.marginTop = '10px'; m.after(b);
}
export function openMealSheet() {
  stopScan();
  UI.mealSlot = UI.mealSlot || slotNow();
  $('#sheet-title').textContent = tr('Ajouter un repas');
  $('#sheet-body').innerHTML = `
    <div class="chips" style="margin-top:10px">${SLOTS.map((s) => `<button class="chip ${s === UI.mealSlot ? 'on' : ''}" data-action="meal-slot" data-s="${s}">${tr(s)}</button>`).join('')}</div>
    <div id="meal-eve">${eveHTML()}</div>
    <div class="row nowrap" style="gap:8px;margin-top:10px"><input id="meal-q" enterkeyhint="search" aria-label="${tr('Rechercher un aliment')}" class="grow" type="search" placeholder="${tr(plusOn() ? 'Poulet, 200 g de riz…' : 'Poulet ou 200 g de riz…')}" autocomplete="off">
      <button class="icon scan-btn" data-action="scan" aria-label="${tr('Scanner un code-barres')}">${ic('barcode')}</button></div>
    <div class="meal-wrap"><div id="meal-tray" class="meal-tray" role="status" ${trayHTML() ? '' : 'hidden'}>${trayHTML()}</div>
    <div id="meal-list" class="food-list meals">${mealListHTML()}</div></div>
    <div class="grid2 meal-more"><button class="tinted with-ic" data-action="meal-custom-open">${ic('plus')}${tr('Repas perso')}</button><button class="tinted with-ic" data-action="rc-open">${ic('food')}${tr('Recettes')}</button></div>`;
  showSheet();
}

/** Repas perso : un nom et des calories suffisent. Le nom reprend ce qu'on vient de chercher. */
export function openCustomMeal(name = '', code = '', v: any = {}, fix: { id: string; day: string; q?: number } | null = null) {
  stopScan(); UI.cmFix = fix; UI.cmCode = code; UI.cmSure = ''; if (!code && !v.k) UI.cmPer = 'one';
  UI.customDay = UI.tray?.day || fday();   // v0.10.162 : le jour affiché à l'ouverture, comme la portion et l'activité (validé après minuit)
  $('#sheet-title').textContent = tr(fix ? 'Corriger le repas' : code ? 'Recopier l\'étiquette' : 'Repas perso');
  $('#sheet-body').innerHTML = customHTML(name, code, v);
  showSheet();
}

/** Ajoute un ou plusieurs repas du jour (q = nombre de portions), avec fête si l'objectif est atteint. */
/** quiet (v0.10.237) : sans message (l'assiette le dira à la fin) ; rend les identifiants ajoutés. */
export function addMeals(list, on = '', quiet = false) {
  if (!list.length) return [];   // v0.10.146 : « Comme hier » vide après minuit plantait
  const k = on || fday(), sBefore = streak().n, wasOk = foodStatus(k) === 'ok';
  S.meals = S.meals || {};
  const day = (S.meals[k] = S.meals[k] || []), n0 = day.length;
  for (const m of list) {
    const q = m.q || 1;
    day.push({ id: uid(), name: m.name, bk: Math.round(m.kcal), bp: round1(m.p || 0), q, kcal: Math.round(m.kcal * q), p: Math.round((m.p || 0) * q), slot: m.slot || UI.mealSlot || slotNow(k),
      ...(m.g ? { g: m.g, u: m.u || 'g', m: m.m || 'q' } : {}), ...(m.pu ? { pu: 1 } : {}),
      ...(m.c != null ? { bc: round1(m.c), bf: round1(m.f || 0), c: Math.round(m.c * q), f: Math.round((m.f || 0) * q) } : {}) });
  }
  save(); render();
  const ids = day.slice(n0).map((m) => m.id);
  if (quiet) return ids;
  const nowOk = foodStatus(k) === 'ok', added = list.reduce((s, m) => s + Math.round(m.kcal * (m.q || 1)), 0);
  if (nowOk && !wasOk) toast(tr('Objectif calories atteint !'));
  else toast(list.length > 1 ? tr('{n} aliments : +{k} kcal', { n: list.length, k: added }) : tr('{x} : +{k} kcal', { x: tr(list[0].name), k: added }));
  if (nowOk && !wasOk) streakAfter(sBefore);
  return ids;
}
export const addMeal = (name, kcal, p, q = 1, extra = {}, on = '') => addMeals([{ name, kcal, p, q, ...extra }], on);

/* ---------- Quantité d'un aliment : en portions, ou au gramme près ----------
   P = { name, kcal, p (pour 1 portion), g (grammes d'une portion, si connu), unit ('g' ou 'ml'), mode ('q' ou 'g'), q (nb de portions) }.
   En grammes, q = grammes / g : tout le reste du calcul ne change pas. */
export const fmtQ = (q) => (q === 0.5 ? '½' : q === 1.5 ? '1½' : q === 2.5 ? '2½' : dec(round1(q)));
export const mealQty = (m) => (m.m === 'g' && m.g ? `${Math.round(m.q * m.g)} ${m.u || 'g'}` : m.q && m.q !== 1 ? `× ${fmtQ(m.q)}` : '');
export const portionGrams = (P) => Math.round(P.q * P.g);
export function portionNums() {
  const P = UI.portion;
  return { kc: Math.round(P.kcal * P.q), pr: Math.round(P.p * P.q), cc: P.c != null ? Math.round(P.c * P.q) : null, ff: P.f != null ? Math.round(P.f * P.q) : null };
}
/** « 25 g de protéines », ou les 3 macros quand on les connaît. */
export const macroLine = ({ pr, cc, ff }) => (cc == null ? tr('{n} g de protéines', { n: pr })
  : `<span class="mac"><i class="mdot p"></i>${tr('{n} g prot.', { n: pr })}</span> <span class="mac"><i class="mdot c"></i>${tr('{n} g gluc.', { n: cc })}</span> <span class="mac"><i class="mdot f"></i>${tr('{n} g lip.', { n: ff })}</span>`);
export function portionHTML() {
  const P = UI.portion, N = portionNums(), { kc } = N, u = P.unit || 'g', byG = P.mode === 'g' && P.g;
  const per100 = P.g ? Math.round((P.kcal / P.g) * 100) : 0;
  // repères rapides : en grammes, des quantités rondes autour d'une portion
  const gChips = P.g ? [...new Set<any>([0.5, 1, 1.5, 2].map((f) => Math.max(5, Math.round((P.g * f) / (P.g >= 100 ? 50 : 10)) * (P.g >= 100 ? 50 : 10))))] : [];
  return `<div class="portion">
    <div class="portion-name">${esc(tr(P.name))}</div>
    <div class="portion-val"><b id="pv-k">${kc}</b><small>kcal</small><span id="pv-p">${P.pu && N.cc == null ? tr('protéines inconnues') : macroLine(N)}</span></div>
    ${P.g ? `<div class="seg mini portion-mode" role="group" aria-label="${tr('Quantité')}">
      <button class="${byG ? '' : 'on'}" data-action="portion-mode" data-m="q">${tr('Portions')}</button>
      <button class="${byG ? 'on' : ''}" data-action="portion-mode" data-m="g">${tr(u === 'ml' ? 'Millilitres' : 'Grammes')}</button></div>` : ''}
    ${byG ? `
    <div class="stepper-row">
      <button class="step-btn" data-action="portion-g" data-d="-10" aria-label="${tr('Moins 10')}">${ic('minus')}</button>
      <label class="portion-q grams"><input id="portion-g" type="number" inputmode="numeric" min="1" max="3000" value="${portionGrams(P)}" aria-label="${tr('Quantité en {u}', { u })}"><small>${u} · ${tr('touche pour taper')}</small></label>
      <button class="step-btn" data-action="portion-g" data-d="10" aria-label="${tr('Plus 10')}">${ic('plus')}</button>
    </div>
    <div class="chips center">${gChips.map((g) => `<button class="chip ${portionGrams(P) === g ? 'on' : ''}" data-action="portion-gset" data-g="${g}">${g} ${u}</button>`).join('')}</div>
    <p class="small muted center" style="margin-top:8px">100 ${u} = ${per100} kcal</p>` : `
    <div class="stepper-row">
      <button class="step-btn" data-action="portion-step" data-d="-0.5" aria-label="${tr('Moins')}">${ic('minus')}</button>
      <div class="portion-q"><b>${fmtQ(P.q)}</b><small>${tr(P.q > 1 ? 'portions' : 'portion')}${P.g ? ` · ${portionGrams(P)} ${u}` : ''}</small></div>
      <button class="step-btn" data-action="portion-step" data-d="0.5" aria-label="${tr('Plus')}">${ic('plus')}</button>
    </div>
    <div class="chips center">${[0.5, 1, 1.5, 2, 3].map((q) => `<button class="chip ${P.q === q ? 'on' : ''}" data-action="portion-q" data-q="${q}">${fmtQ(q)}</button>`).join('')}</div>
    <p class="small muted center" style="margin-top:8px">${tr('1 portion')} = ${P.g ? `${P.g} ${u} · ` : ''}${P.kcal} kcal</p>`}
    ${P.id ? `<div class="portion-slots"><span class="small muted">${tr('Moment')}</span><div class="chips">${SLOTS.map((s) => `<button class="chip ${(P.slot || '') === s ? 'on' : ''}" data-action="portion-slot" data-s="${s}">${tr(s)}</button>`).join('')}</div></div>` : ''}
    ${scanLinks(P)}
    <button class="primary block big" data-action="portion-ok" style="margin-top:10px">${P.id ? tr('Enregistrer') : tr('Ajouter · {k} kcal', { k: kc })}</button>
    ${P.id ? `<button class="plain block danger-text" data-action="portion-del" style="margin-top:6px">${tr('Supprimer ce repas')}</button>` : !UI.tray ? '' : `<button class="plain block" data-action="meal-back" style="margin-top:6px">${tr('Retour à la liste')}</button>`}
  </div>`;
}
export function openPortion(P) {
  stopScan();
  UI.portion = { q: 1, day: UI.tray?.day || fday(), ...P };   // v0.10.146 : le jour affiché à l'ouverture (ajout validé après minuit)
  if (!UI.portion.g) UI.portion.mode = 'q';
  else if (!UI.portion.mode) UI.portion.mode = 'g'; // un aliment qui se pèse : en grammes d'abord
  $('#sheet-title').textContent = tr(P.id ? 'Modifier la quantité' : 'Quelle quantité ?');
  $('#sheet-body').innerHTML = portionHTML();
  showSheet();
}
export const refreshPortion = () => { $('#sheet-body').innerHTML = portionHTML(); };
/** Pendant la saisie au clavier : on met à jour les chiffres sans redessiner (le clavier reste ouvert). */
export function typePortionGrams(v) {
  const P = UI.portion, g = Math.min(3000, Math.max(0, num(v) || 0));
  P.q = g / P.g;
  const N = portionNums(), { kc } = N;
  $('#pv-k').textContent = kc; $('#pv-p').innerHTML = P.pu && N.cc == null ? tr('protéines inconnues') : macroLine(N);
  const ok = $('[data-action="portion-ok"]'); if (ok && !P.id) ok.textContent = tr('Ajouter · {k} kcal', { k: kc });
  document.querySelectorAll<HTMLInputElement>('[data-action="portion-gset"]').forEach((c) => c.classList.toggle('on', +c.dataset.g === Math.round(g)));
}

/* ---------- Activités en plus du programme ----------
   Un sport, une durée, une intensité : l'app estime la dépense (ou on tape le chiffre de sa montre).
   Elle s'ajoute à l'objectif de calories du jour affiché. */
export const fmtActMin = (m) => (m < 60 ? `${m} min` : m % 60 ? hm(m) : `${m / 60} h`);
export const actKcal = (A) => (A.own != null ? Math.max(0, Math.round(A.own)) : A.est?.sport === A.sport ? Math.round((A.est.kcal * (A.min || 0) / A.est.min) * ((INTENSITY[A.int]?.f || 1) / (INTENSITY[A.est.int]?.f || 1))) : sportKcal(A.sport, A.min, A.int));
export function activityHTML() {
  const A = UI.act, kc = actKcal(A), own = A.own != null;
  const hasCardio = S.templates.some((t) => t.cardio && t.rotation);
  return `<div class="act-sheet">
    ${A.past ? `<label class="field" style="margin-bottom:10px"><span>${tr('Date')}</span><input type="date" id="act-day" value="${esc(A.day)}" min="2000-01-01" max="${dk()}"></label>` : ''}
    ${A.home ? actCountNote(A) : ''}
    ${hasCardio && !A.home ? `<p class="small muted act-cardio-note">${ic('info')}${tr('Tes séances cardio du programme sont déjà comptées dans ton objectif : note ici seulement le sport en plus.')}</p>` : ''}
    <div class="act-grid" role="group" aria-label="${tr('Activité')}">${(A.all ? SPORTS : SPORTS.filter(([k]) => A.top?.includes(k))).map(([k, name, , icon]) => `<button class="act-sport ${A.sport === k ? 'on' : ''}" data-action="act-sport" data-s="${k}" aria-pressed="${A.sport === k}">${ic(icon)}<span>${esc(tr(String(name)))}</span></button>`).join('')}${A.all ? '' : `<button class="act-sport more" data-action="act-all">${ic('plus')}<span>${tr('Autre sport')}</span></button>`}</div>
    <div class="section-label" style="margin:14px 0 6px">${tr('Durée')}</div>
    <div class="stepper-row">
      <button class="step-btn" data-action="act-step" data-d="-5" aria-label="${tr('Moins 5 minutes')}">${ic('minus')}</button>
      <div class="portion-q"><b>${fmtActMin(A.min)}</b><small>${tr('de {x}', { x: esc(tr(SPORT[A.sport]?.name || 'Sport').toLowerCase()) })}</small></div>
      <button class="step-btn" data-action="act-step" data-d="5" aria-label="${tr('Plus 5 minutes')}">${ic('plus')}</button>
    </div>
    <div class="chips center">${[15, 30, 45, 60, 90, 120].map((m) => `<button class="chip ${A.min === m ? 'on' : ''}" data-action="act-min" data-m="${m}">${fmtActMin(m)}</button>`).join('')}</div>
    <div class="section-label" style="margin:14px 0 6px">${tr('Intensité')}</div>
    <div class="seg mini portion-mode daily-seg" role="group" aria-label="${tr('Intensité')}">${Object.entries<any>(INTENSITY).map(([k, x]) => `<button class="${A.int === k ? 'on' : ''}" data-action="act-int" data-v="${k}">${tr(x.name)}</button>`).join('')}</div>
    <label class="switch-row" style="margin-top:12px"><span><b>${tr('J\'ai le chiffre de ma montre')}</b><small>${tr('Les montres comptent souvent large : si tu hésites, garde l\'estimation')}</small></span><input type="checkbox" class="switch" id="act-own-on" ${own ? 'checked' : ''}></label>
    ${own ? `<label class="field" style="margin-top:6px"><span>${tr('Calories dépensées (activité seule)')}</span><input id="act-own" type="number" inputmode="numeric" min="0" max="3000" value="${A.own || ''}" placeholder="kcal"></label>` : ''}
    <div class="act-total"><b id="act-k">${kc}</b><small>${tr(dayKcalTxt(A))}</small></div>
    <button class="primary block big" data-action="act-ok">${A.id ? tr('Enregistrer') : tr('Ajouter · {k} kcal', { k: `<span id="act-k2">${kc}</span>` })}</button>
    ${A.id ? `<button class="plain block danger-text" data-action="act-del" style="margin-top:6px">${tr('Supprimer cette activité')}</button>` : ``}
  </div>`;
}
/** Fiche ouverte depuis « Autre séance » : dit si l'activité compte comme une séance de la semaine. */
export function actCountNote(A) {
  const d0 = A.day || fday(), sessDay = S.sessions.some((s) => s.date === d0);   // séance déjà faite ce jour-là : l'activité ne compte pas en plus
  const ok = A.sport !== 'work' && A.min >= ACT_MIN && !sessDay, taken = actSlotTaken(d0);
  return `<p class="small act-count ${ok && !taken ? 'yes' : ''}" id="act-count">${ic(ok && !taken ? 'check' : 'info')}<span>${sessDay
    ? tr(A.past ? 'Une séance est déjà notée ce jour-là : cette activité ajoute des calories et des points de sport.' : 'Ta séance du jour est déjà faite : cette activité ajoute des calories et des points de sport.') : !ok
    ? tr('À partir de {n} min, elle compte comme une séance de ta semaine.', { n: ACT_MIN })
    : taken ? tr('Ton activité de la semaine est déjà comptée comme séance : celle-ci ajoute des calories et des points de sport.')
    : tr(actAllCount() ? 'Compte comme une séance de ta semaine.' : 'Compte comme une séance de ta semaine (une activité par semaine, la muscu reste le cœur du programme).')}</span></p>`;
}
/** v0.10.295 · Cinq sports d'abord : celui de la fiche, puis ceux notés dernièrement, puis les plus courants. Les 18 tuiles poussaient la durée et le bouton hors de l'écran. */
export function topSports(sel: string, n = 5) {
  const past = Object.keys(S.activities || {}).sort().reverse().slice(0, 40).flatMap((d) => actsOf(d).map((x) => x.sport));
  return [...new Set([sel, ...past, 'walk', 'run', 'bike', 'swim', 'foot', 'yoga'])].filter((k) => SPORT[k]).slice(0, n);
}
export function openActivity(a = null, home = false, day = fday(), past = false) {
  const last = [...Object.keys(S.activities || {})].sort().reverse().map((d) => actsOf(d).at(-1)).find(Boolean);
  // v0.10.245 : sortie, circuit ou défi : les calories sont une estimation de l'app, elles suivent la durée (avant : prises pour le chiffre d'une montre)
  const est = !!a && (a.out || a.circ) && a.min > 0 && a.kcal > 0 && !a.watch;
  UI.act = a ? { id: a.id, sport: a.sport, min: a.min, int: a.int || 'mid', own: a.own && !est ? a.kcal : null, ...(est ? { est: { sport: a.sport, min: a.min, kcal: a.kcal, int: a.int || 'mid' } } : {}) }
    : { sport: home ? (last?.sport && last.sport !== 'work' ? last.sport : 'walk') : last?.sport || 'run', min: home ? Math.max(30, last?.min || 30) : last?.min || 45, int: 'mid', own: null };   // reprend le dernier sport noté
  if (home) UI.act.home = true;
  if (past) UI.act.past = true;
  UI.act.top = topSports(UI.act.sport);
  UI.act.day = day;   // v0.10.146 : enregistrée sur le jour affiché, même après minuit
  $('#sheet-title').textContent = tr(a ? 'Modifier l\'activité' : 'Noter un sport');
  $('#sheet-body').innerHTML = activityHTML();
  showSheet();
}
/** v0.10.288 · Autre jour choisi : seuls les textes changent. Redessiner la feuille à chaque touche coupait la saisie (« 17 » devenait le 1er). */
export function refreshActDay() { const n = $('#act-count'), s = $('.act-total small'); if (n) n.outerHTML = actCountNote(UI.act); if (s) s.textContent = tr(dayKcalTxt(UI.act)); }
const dayKcalTxt = (A) => ((A.day || fday()) === dk() ? 'kcal en plus aujourd\'hui' : 'kcal en plus ce jour-là');
export const refreshActivity = () => { const y = $('#sheet-body')?.scrollTop; $('#sheet-body').innerHTML = activityHTML(); if (y) $('#sheet-body').scrollTop = y; };
/** Enregistre l'activité du jour affiché, puis met à jour l'objectif du jour. */
export function saveActivity() {
  const A = UI.act, kc = actKcal(A), k = A.day || fday(), typed: any = A.past ? $('#act-day')?.value : null;
  if (typeof typed === 'string' && typed !== k) { toast(tr('Choisis une date passée')); return; }   // date vide ou à venir : le jour gardé ne serait pas celui qu'on lit
  if (!(A.min > 0) && A.own == null) { toast(tr('Indique une durée')); return; }
  if (!kc) { toast(tr('Indique les calories')); return; }
  S.activities = S.activities || {};
  const day = (S.activities[k] = actsOf(k).slice());
  const old = day.find((x) => x.id === A.id);
  const rec = { id: A.id || uid(), sport: A.sport, name: SPORT[A.sport]?.name || 'Sport', min: A.min, int: A.int, kcal: kc, at: old?.at || (k === dk() ? Date.now() : undefined), ...(A.own != null ? { own: true, ...(old?.out || old?.circ ? { watch: true } : {}) } : A.est?.sport === A.sport ? { own: true } : {}), ...(old?.circ && old.sport === A.sport ? { name: old.name, circ: old.circ } : {}), ...(old?.out && old.sport === A.sport ? { out: true, ...(old.km ? { km: old.km } : {}) } : {}) };   // v0.10.213 : un circuit guidé garde son nom
  const before = streak();
  const i = day.findIndex((x) => x.id === rec.id);
  if (i >= 0) day[i] = rec; else day.push(rec);
  closeSheet(); save(); render();
  if (cloudUser()) { cloudPushSummary(); cloudPushScores(); }
  const st = streak(), counted = weekLog(k).some((w) => (w.acts || []).includes(k));
  if (A.past) toast(tr('{x}, le {d} : c\'est noté', { x: tr(rec.name), d: fmtDate(k, { day: 'numeric', month: 'long' }) }));
  else if (A.home && counted) toast(tr('{x} : séance {a}/{b} de la semaine', { x: tr(rec.name), a: st.week, b: st.goal }));
  else toast(tr('{x} : objectif du jour {k} kcal', { x: tr(rec.name), k: nf(kcalGoalOf(k)) }));
  if (counted) setTimeout(() => streakAfter(before.n), 2600);   // laisse le temps de lire le premier message
  checkChallenges();   // v0.10.171 : un défi cardio atteint par un sport qui ne compte pas comme séance est fêté aussi   // laisse le temps de lire le premier message
}
/** Sport en plus du programme : une bande discrète sous les repas, « Ajouter un repas » reste le seul gros bouton. */
export function activitiesBlock(day) {
  const acts = actsOf(day);
  const add = `<button class="act-add" data-action="act-add" aria-label="${tr('Ajouter une activité sportive en plus du programme')}">${ic('plus')}<span class="act-add-txt">${tr('Sport')}</span></button>`;
  if (!acts.length) return `<div class="act-strip empty">${ic('activity')}<span class="grow small muted">${tr('Du sport en plus ?')}</span>${add}</div>`;
  return `<div class="act-strip">${ic('activity')}<div class="grow">
    ${acts.map((a) => `<button class="act-row" data-action="act-edit" data-id="${a.id}" aria-label="${esc(tr(a.name))}, ${a.kcal} kcal${tr(' :')} ${tr('modifier ou supprimer')}"><span class="grow"><b>${esc(tr(a.name))}</b><br><span class="small muted">${fmtActMin(a.min)}${a.km > 0 ? ` · ${distT(a.km)}` : ''} · ${a.out ? tr('sortie libre') : a.circ ? tr('circuit guidé') : a.own ? tr('chiffre de la montre') : tr(INTENSITY[a.int]?.name || 'Normal').toLowerCase()}</span></span>
      <span class="act-kcal">+${a.kcal}<small>kcal</small></span></button>`).join('')}</div>${add}</div>`;
}

export function snacksCard(v) {
  const need = v === 'mid' || v === 'no';
  // 4 idées qui changent chaque jour
  const seed = daysBetween('2026-01-01', dk());
  const list = SNACKS.filter((s) => dietOk(s.n)), L = list.length || 1;   // v0.10.40 : selon le régime
  const pick = [...Array(4)].map((_, i) => list[(seed * 3 + i) % L]).filter((x, i, a) => x && a.indexOf(x) === i);
  return `<div class="snacks">
    <p class="small muted center" style="margin:4px 0 6px">${tr(need ? 'Une de ces collations avant de dormir suffit souvent.' : 'Des collations faciles, qui calent peu. Elles changent chaque jour.')}</p>
    ${pick.map((s) => `<div class="list-item snack"><span class="grow"><b>${esc(tr(s.n))}</b><br><span class="small muted">${esc(tr(s.d))}</span></span>
      <span class="snack-kcal"><b>${s.kcal}</b><small>kcal</small><small>${tr('{n} g prot.', { n: s.p })}</small></span>
      <button class="icon add-snack" data-action="meal-pick" data-name="${esc(s.n)}" data-kcal="${s.kcal}" data-p="${s.p}" data-c="${s.c}" data-f="${s.f}" aria-label="${tr('Ajouter {x}', { x: esc(tr(s.n)) })}">${ic('plus')}</button></div>`).join('')}
  </div>`;
}

/* ---------- Nutrition : un seul geste par jour, et un conseil quand la courbe le justifie ---------- */
VIEWS.food = () => {
  const today = dk(), day = fday(), v = S.food[day], F = foodWeek(), adv = nutritionAdvice(), st = S.settings;
  const opt = (key, label, icon) => `<button class="${v === key ? `on ${key}` : ''}" data-action="food" data-v="${key}">${ic(icon)}<span>${label}</span></button>`;
  // 4 dernières semaines, du lundi au dimanche
  const ws = addDays(weekStart(today), -21);
  const month = [...Array(28)].map((_, i) => { const d = addDays(ws, i); return `<i class="${d > today ? 'future' : foodStatus(d) || ''} ${d === today ? 'today' : ''} ${d === day ? 'sel' : ''}" ${d <= today ? `data-action="food-day" data-d="${d}" role="button" tabindex="0" ${d === day ? 'aria-current="true" ' : ''}aria-label="${fmtDate(d, { day: 'numeric', month: 'long' })}${foodStatus(d) ? `${tr(' :')} ${tr(foodOver(d) ? 'dépassé' : { ok: 'objectif atteint', mid: 'presque', no: 'raté' }[foodStatus(d)] || '')}` : ''}"` : ''}></i>`; }).join('');
  const last28 = [...Array(28)].map((_, i) => foodStatus(addDays(today, -i))).filter(Boolean);
  const ok28 = last28.filter((x) => x === 'ok').length;
  const meals = mealsOf(day), kc = kcalOf(day), pr = protOf(day), goal = kcalGoalOf(day), extra = actKcalOf(day);
  const kPct = Math.min(100, Math.round((kc / goal) * 100)), pPct = Math.min(100, Math.round((pr / st.protein) * 100));
  const R = 52, C = 2 * Math.PI * R;
  const status = foodStatus(day), bulk = !foodOver(day) && mamaKcal(day) == null && kc > goal * 1.15, over = foodOver(day) || bulk;   // v0.10.245 : en prise de muscle aussi, un gros dépassement se voit
  // v0.10.283 : en perte ou en maintien, dès 90 % la journée est réussie ; l'accueil le disait, cet écran demandait encore de manger. Un jour passé est fini : plus rien de « possible »
  const fine = status === 'ok' && !over && kc >= goal * 0.9 && ['fat', 'fit'].includes(st.goal) && mamaKcal(day) == null, full = fine && (kc >= goal || day < today);
  // valeurs affichées juste avant : l'anneau et les chiffres glissent de l'ancienne à la nouvelle
  const pf = UI.prevFood?.day === day ? UI.prevFood : { kc: 0, kPct: 0 };
  UI.prevFood = { day, kc, kPct };
  const dayLabel = day === today ? tr('Aujourd\'hui') : day === addDays(today, -1) ? tr('Hier') : fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long' });
  return `
  <div class="card">
    <div class="day-nav"><button class="icon" data-action="food-day" data-d="${addDays(day, -1)}" aria-label="${tr('Jour précédent')}">${ic('chevL')}</button>
      <b>${dayLabel}</b>
      <button class="icon" data-action="food-day" data-d="${addDays(day, 1)}" ${day >= today ? 'disabled' : ''} aria-label="${tr('Jour suivant')}">${ic('chevR')}</button></div>
    ${day !== today ? `<p class="small muted center" style="margin:-4px 0 10px">${tr('Tu complètes un jour passé. Le sport noté ici compte pour ta semaine.')}</p>` : ''}
    <div class="row nowrap" style="gap:16px">
      <div class="ring ${over ? 'over' : kc >= goal ? 'full' : ''}"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="${R}" class="ring-bg"/>
        <circle cx="60" cy="60" r="${R}" class="ring-fg ${pf.kPct !== kPct ? 'anim' : ''}" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - kPct / 100)};--from:${C * (1 - pf.kPct / 100)}"/></svg>
        <div><b ${pf.kc !== kc ? `data-from="${pf.kc}"` : ''}>${kc}</b><small>/ ${goal} kcal</small>${extra ? `<small class="ring-act">${tr('dont {n} sport', { n: extra })}</small>` : ''}</div></div>
      <div class="grow">
        <div class="sub">${tr((v && !meals.length) || full ? 'Objectif du jour' : over ? 'Au-dessus de l\'objectif' : fine ? 'Dans l\'objectif · encore' : 'Reste à manger')}</div>
        <div class="metric ${over ? 'over' : ''}">${full ? `<span>${tr('Atteint')}</span></div>` : v && !meals.length ? `<span>${tr({ ok: 'Atteint', mid: 'Presque', no: 'Non' }[v as string] || 'Atteint')}</span></div>` : `${over ? `<span>+${kc - goal}</span>` : `<span ${pf.kc !== kc ? `data-from="${Math.max(0, goal - pf.kc)}"` : ''}>${Math.max(0, goal - kc)}</span>`}<small>kcal${fine ? `<span class="kc-more"> ${tr('possibles')}</span>` : ''}</small></div>`}
        <div class="small muted" style="margin-top:8px">${tr('Protéines :')} <b style="color:var(--text)">${pr}${meals.some((m) => m.pu) ? '+' : ''}</b>\u00a0/\u00a0${st.protein}\u00a0g</div>
        ${meals.some((m) => m.pu) ? `<div class="small muted pu-note">${tr(pl(meals.filter((m) => m.pu).length) ? 'protéines inconnues pour {n} aliments' : 'protéines inconnues pour {n} aliment', { n: meals.filter((m) => m.pu).length })}</div>` : ''}
        <div class="bar thin" style="margin-top:6px"><i style="width:${pPct}%;background:var(--blue)"></i></div>
        ${meals.some((m) => m.c != null) ? `<div class="macro-line"><span><i class="mdot c"></i>${tr('Gluc.')} <b>${carbOf(day)}${meals.some((m) => m.c == null && m.kcal > 0) ? '+' : ''}</b> g</span><span><i class="mdot f"></i>${tr('Lip.')} <b>${fatOf(day)}${meals.some((m) => m.f == null && m.kcal > 0) ? '+' : ''}</b> g</span></div>` : ''}
      </div>
    </div>
    <button class="primary big with-ic food-add" data-action="meal-add">${ic('plus')}${tr('Ajouter un repas')}</button>
    ${meals.length ? `<div class="meal-groups">${[...SLOTS, ''].map((slot) => {
      const ms = meals.filter((m) => (SLOTS.includes(m.slot) ? m.slot : '') === slot);
      if (!ms.length) return '';
      // v0.9.93 · un moment = une ligne (les aliments en résumé) ; toucher l'ouvre pour voir, modifier ou ajouter
      const kc = ms.reduce((a, m) => a + m.kcal, 0), pr = ms.reduce((a, m) => a + (m.p || 0), 0), one = ms.length === 1;
      return `<button class="meal-slot-row" data-action="${one ? 'meal-edit' : 'meal-slot-open'}" data-id="${ms[0].id}" data-s="${slot}" aria-label="${esc(tr(slot || 'Autre'))}, ${kc} kcal${tr(' :')} ${tr('voir ou modifier')}">
        <span class="grow"><b>${esc(tr(slot || 'Autre'))}</b><span class="meal-slot-sum">${ms.map((m) => esc(tr(m.name))).join(', ')}</span>${pr ? `<span class="small muted">${tr('{n} g de protéines', { n: pr })}</span>` : ''}</span>
        <span class="meal-kcal">${kc}<small>kcal</small></span>${ic('chevR', 'chev')}</button>`;
    }).join('')}</div>` : ''}
    ${dayCopyBtn(day, today, meals)}
    ${waterRow(day)}
    ${activitiesBlock(day)}
    <div class="quick-rate"><span class="small muted">${tr('Sans tout noter, objectif du jour')}${!v && status ? ` <span class="nowrap-txt">(${tr('repas : {x}', { x: tr(foodOver(day) ? 'dépassé' : { ok: 'atteint', mid: 'presque', no: 'non atteint' }[status] || '') })})</span>` : ''}${tr(' :')}</span>
      <div class="seg mini">${opt('ok', tr('Atteint'), 'check')}${opt('mid', tr('Presque'), 'minus')}${opt('no', tr('Non'), 'x')}</div></div>
    <button class="snack-btn" data-action="rc-open">${ic('food')}<span class="grow">${tr('Recettes et courses')}</span>${ic('chevR', 'chev')}</button>
    ${(GOALS[S.settings.goal] || GOALS.muscle).dir > 0 ? `<button class="snack-btn ${v === 'mid' || v === 'no' || status === 'mid' ? 'need' : ''}" data-action="snacks-open">${ic('bulb')}<span class="grow">${tr(v === 'mid' || v === 'no' || status === 'mid' ? 'Il te manque des calories ? Idées de collations' : status === 'ok' ? 'Idées de collations' : 'Idées de collations pour atteindre tes calories')}</span>${ic('chevR', 'chev')}</button>`
      : S.settings.goal === 'fat' && mamaKcal(day) == null && pr >= st.protein ? '' : `<p class="small muted" style="margin-top:10px">${S.settings.goal === 'fat' && mamaKcal(day) == null ? tr('Vise d\'abord tes {n} g de protéines : elles calent et protègent le muscle.', { n: S.settings.protein }) : tr('Des repas réguliers et assez de protéines : le reste suit.')}</p>`}
  </div>
  ${foodRow(day)}
  ${cycleFoodCard(day)}
  ${adv?.goal ? goalCardHTML(adv) : adv ? `<div class="card"><h2 style="margin-bottom:4px">${tr('Conseil')}</h2><div class="note ${adv.tone}">${esc(adv.text)}</div>
    ${adv.action ? `<button class="tinted block" style="margin-top:10px" data-action="${adv.action}"${adv.g ? ` data-g="${adv.g}"` : ''}>${esc(adv.label)}</button>` : ''}${adv.lock ? plusLine('kcal', tr('De combien changer ?')) : ''}</div>` : ''}
  <div class="card">
    <div class="row between" style="margin-bottom:4px"><h2>${tr('Tes calories')}</h2><span class="pill ${F.ok >= 6 ? 'green' : ''}">${tr(pl(F.ok) ? '{n} jours sur 7' : '{n} jour sur 7', { n: F.ok })}</span></div>
    ${weekAvgHTML(today)}
    <p class="small muted" style="margin-bottom:12px">${last28.length ? tr(last28.length === 1 ? 'Sur 4 semaines : objectif atteint {a} jour(s) sur {b} noté. Touche un jour pour le compléter.' : 'Sur 4 semaines : objectif atteint {a} jour(s) sur {b} notés. Touche un jour pour le compléter.', { a: ok28, b: last28.length }).replace('jour(s)', ok28 > 1 ? 'jours' : 'jour').replace('day(s)', ok28 === 1 ? 'day' : 'days') : tr('Aucune journée validée pour l\'instant. Touche un jour passé pour le compléter.')}</p>
    <div class="food-month">${[...Array(7)].map((_, i) => `<span>${fmtDate(addDays(ws, i), { weekday: 'narrow' })}</span>`).join('')}${month}</div>
    <div class="legend" style="margin-top:12px"><span><i style="background:var(--green)"></i>${tr('atteint')}</span><span><i style="background:var(--orange)"></i>${tr(['fat', 'fit'].includes(S.settings.goal) && mamaKcal() == null ? 'presque ou dépassé' : 'presque')}</span><span><i style="background:#aeaeb2"></i>${tr('non')}</span></div>
  </div>`;
};

/** v0.9.93 · un moment de la journée (petit-déj, déjeuner…) : ses aliments, à modifier un par un, et « Ajouter ». */
export function openSlot(slot) {
  UI.slotDay = fday();   // v0.10.183 : le jour de la feuille, pour un toucher après minuit
  const ms = mealsOf(UI.slotDay).filter((m) => (SLOTS.includes(m.slot) ? m.slot : '') === slot);
  if (!ms.length) { closeSheet(); return; }
  $('#sheet-title').textContent = tr(slot || 'Autre');
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:-4px 0 6px">${ms.reduce((a, m) => a + m.kcal, 0)} kcal · ${tr('{n} g de protéines', { n: ms.reduce((a, m) => a + (m.p || 0), 0) })}</p>
    <div class="slot-list">${ms.map((m) => `<button class="meal-row" data-action="meal-edit" data-id="${m.id}" aria-label="${esc(tr(m.name))}, ${m.kcal} kcal${tr(' :')} ${tr('modifier ou supprimer')}"><span class="grow"><b>${esc(tr(m.name))}</b>${mealQty(m) ? ` <span class="pill">${mealQty(m)}</span>` : ''}${m.pu ? `<br><span class="small muted">${tr('protéines inconnues')}</span>` : m.p ? `<br><span class="small muted">${tr('{n} g de protéines', { n: m.p })}</span>` : ''}</span>
      <span class="meal-kcal">${m.kcal}<small>kcal</small></span>${ic('chevR', 'chev')}</button>`).join('')}</div>
    ${slot ? `<button class="tinted block with-ic" style="margin-top:12px" data-action="meal-add" data-s="${slot}">${ic('plus')}${tr('Ajouter : {x}', { x: esc(tr(slot).toLowerCase()) })}</button>` : ''}
    ${setKeepBtn(slot, ms)}`;
  showSheet();
}

/** Idées de collations dans une feuille du bas (au lieu d'une grande carte dans la page). */
export function openSnacks() {
  UI.tray = null; UI.mealSlot = fday() < dk() ? 'Collation' : slotNow();   // v0.9.88 : une collation va dans le moment présent, pas dans le dernier ouvert
  const v = S.food[fday()] || foodStatus(fday());
  $('#sheet-title').textContent = tr(v === 'mid' || v === 'no' ? 'Il te manque des calories ?' : 'Idées de collations');
  $('#sheet-body').innerHTML = snacksCard(v);
  showSheet();
}

/** v0.9.99 · Copier une journée : un jour passé vers aujourd'hui, ou hier quand aujourd'hui est vide. */
export function dayCopyBtn(day, today, meals) {
  if (day !== today && !meals.length) {   // v0.10.246 : un jour oublié et vide se remplit comme la veille
    const y = addDays(day, -1), M = mealsOf(y); if (!M.length) return ''; const k = M.reduce((a, m) => a + m.kcal, 0); if (k < kcalGoalOf(day) * 0.6) return '';   // v0.10.255 : pas de « même menu » après une journée bien trop basse
    return `<button class="plain block day-copy" data-action="day-copy" data-d="${y}" data-to="${day}">${ic('copy')}<span>${tr('Même menu que la veille')}</span><small>${tr(pl(M.length) ? '{n} aliments' : '{n} aliment', { n: M.length })} · ${k} kcal</small></button>`;
  }
  const from = day !== today ? (meals.length ? day : null) : !meals.length && mealsOf(addDays(today, -1)).length ? addDays(today, -1) : null;
  if (!from) return '';
  const L = mealsOf(from), kc = L.reduce((a, m) => a + m.kcal, 0); if (day === today && kc < kcalGoalOf(today) * 0.6) return '';
  return `<button class="plain block day-copy" aria-label="${tr(day !== today ? 'Copier ce jour sur aujourd\'hui' : 'Même menu qu\'hier')}, ${tr(pl(L.length) ? '{n} aliments' : '{n} aliment', { n: L.length })}, ${kc} kcal" data-action="day-copy" data-d="${from}"${day === today ? ' data-y="1"' : ''}>${ic('copy')}<span>${tr(day !== today ? 'Copier ce jour sur aujourd\'hui' : 'Même menu qu\'hier')}</span><small>${tr(pl(L.length) ? '{n} aliments' : '{n} aliment', { n: L.length })} · ${kc} kcal</small></button>`;
}
/** v0.9.92 · objectif de poids atteint (ou plan terminé) : une carte à part, en vert, avec les deux suites possibles. */
export function goalCardHTML(a) {
  const won = a.goal === 'reached', w = bwT(a.kg);
  const when = won && a.early >= 7 ? (a.early >= 14 ? tr('{n} semaines avant la date prévue', { n: Math.round(a.early / 7) }) : tr('1 semaine avant la date prévue')) : won ? tr('dans les temps') : '';
  return `<div class="card goal-card ${won ? 'won' : ''}">
    <div class="goal-head"><span class="goal-ic">${ic(won ? 'trophy' : 'flag')}</span><div class="grow"><h2>${tr(won ? 'Objectif atteint' : 'Plan terminé')}</h2>
      <p class="small muted">${won ? `${w}${when ? ` · ${when}` : ''}` : tr('Objectif : {x}', { x: w })}</p></div></div>
    <p class="goal-txt">${tr(won ? 'Bravo ! Pour garder ce résultat, passe en maintien : tes calories reviennent au niveau de ta dépense, le programme ne change pas.' : 'Ta date d\'objectif est passée. Passe en maintien pour stabiliser ton poids, ou fixe-toi un nouvel objectif.')}</p>
    <div class="goal-btns"><button class="primary block" data-action="goal-set" data-g="fit">${tr('Passer en maintien')}</button>
      <button class="plain block" data-action="plan-go" data-h="1">${tr('Nouvel objectif')}</button></div>
  </div>`;
}
