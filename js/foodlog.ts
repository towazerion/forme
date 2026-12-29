import { afterLeft } from './care.ts';
import { mealListHTML } from './home.ts';
import { kcalFloor } from './plan.ts';
import { nf, pl, tr } from './i18n.ts';
import { $, S, UI, addDays, dk, esc, fday, fold, foodStatus, kcalGoalOf, kcalOf, mealsOf, num, protOf, round1, save, uid, weightStatus, avg7, targetAt, kcalBaseAt, fmtDate } from './core.ts';
import { addMeals, openCustomMeal, openMealSheet, openPortion, portionGrams } from './nutrition.ts';
import { render } from './render.ts';
import { trayMarks } from './foodobj.ts';
import { dockHTML, fitDock } from './qty.ts';
import { offered, refreshBack } from './saisie.ts';
import { hereAny, hereK, mealName, setsBack, stageDraw } from './compose.ts';
import { placeObjets } from './objets.ts';
import { buzz, closeSheet, ic, showSheet, srSay, toast } from './ui.ts';
import { dishRec } from './dishes.ts';
import { wmGone } from './menu.ts';

/* Stedy · foodlog.ts (v0.10.237) : noter ses repas plus vite, et lire sa semaine.
   - le + ajoute tout de suite et la liste reste ouverte : l'assiette du bas compte les aliments ajoutés ;
   - un code-barres scanné une fois est retenu (S.scans) : la fois suivante, sans réseau, avec la dernière quantité ; un produit absent
     de la base se recopie depuis l'étiquette, pour 100 g, et sera reconnu ensuite ;
   - les repas types (S.mealSets) : « mon petit-déj », ajouté en un appui ;
   - la moyenne de la semaine : un écart un soir ne dit rien d'une bonne semaine. */

/* ---------- L'assiette : ajouts à la suite ---------- */
/** Nouvelle ouverture de « Ajouter un repas » : assiette vide. */
/** v0.10.351 · Un moment contient autant de repas qu'on veut : `pl` dit à quel repas appartient un aliment. Sans `pl` (avant la 0.10.351), tout le moment est un seul repas. */
export const newDish = () => uid().slice(-6);
export const dishOf = (m: any): string => (typeof m?.pl === 'string' ? m.pl : '');
export function dishesOf(ms: any[]): { pl: string; ms: any[] }[] { const M = new Map<string, any[]>(); for (const m of ms) { const k = dishOf(m); M.has(k) ? M.get(k)!.push(m) : M.set(k, [m]); } return [...M].map(([pl, L]) => ({ pl, ms: L })); }
/** pl : le repas à compléter ; sinon, un nouveau. */
export function trayStart(pl = newDish()) { UI.mealTab = ''; UI.lfTab = false;   // les idées se refont à chaque ouverture : régime, allergies, santé, calories ont pu changer
  UI.tray = { day: fday(), pl, ids: [], adds: [], ok: foodStatus(fday()) === 'ok' }; }
/** Ajoute sans fermer la feuille ; le message d'objectif attend « Terminé ». */
/** name : le nom d'un repas type (« Retirer Mon petit-déj » enlève tout le repas type). */
export function trayAdd(list, day = '', name = '') {
  if (!UI.tray) trayStart();
  const T = UI.tray, ids = addMeals(list, day || T.day, true, T.pl) || []; T.way ||= 'mix'; T.sel = ids.length === 1 ? ids[0] : '';   // v0.10.352 : un aliment ajouté, sa quantité se règle aussitôt
  if (ids.length) { T.ids.push(...ids); T.adds.push({ name: name || tr(list[list.length - 1].name), ids }); } buzz(12); trayDraw();
}
const trayMeals = () => { const T = UI.tray; return T ? mealsOf(T.day).filter((m) => T.ids.includes(m.id)) : []; };
/** Le dernier ajout encore là (un repas a pu être supprimé ailleurs). */
const lastAdd = () => { const T = UI.tray, L = new Set(trayMeals().map((m) => m.id)); return [...(T?.adds || [])].reverse().find((a) => a.ids.some((i) => L.has(i))); };
/** v0.10.356 · En composant, la boîte ouverte se valide (l'aliment, puis au suivant) ; boîte fermée, le bouton termine le repas. Un seul des deux à la fois, jamais le même mot. */
const okBtn = (dock: boolean) => (dock && UI.tray?.way !== 'meal' ? `<button class="q-ok with-ic" data-action="q-ok">${ic('check')}${tr('Valider cet aliment')}</button>` : `<button class="primary" data-action="tray-ok">${tr('Terminer')}<span class="q-tot"> · <span id="q-tot">${nf(hereK())} kcal</span></span></button>`);
export function trayHTML() {
  const L = trayMeals(), last = lastAdd(), dock = dockHTML(); if (!L.length || !last) return dock || hereAny() ? `${dock}${okBtn(!!dock)}` : ''; const left = kcalGoalOf(UI.tray.day) - kcalOf(UI.tray.day);
  return `${dock}<span class="grow"><b>${tr(pl(L.length) ? '{n} aliments' : '{n} aliment', { n: L.length })} · ${nf(L.reduce((n, m) => n + m.kcal, 0))} kcal</b><small>${left > 0 ? tr('Il te restera {n} kcal', { n: nf(left) }) : tr('Ta journée : {n} kcal', { n: nf(kcalOf(UI.tray.day)) })}</small></span>${dock ? '' : `<button class="icon" data-action="tray-undo" aria-label="${tr('Retirer {x}', { x: esc(last.name) })}">${ic('undo')}</button>`}${okBtn(!!dock)}`;
}
/** v0.10.283 · De minuit à 4 h, le repas qu'on note est souvent celui de la veille : une ligne le range à hier, ce qui est déjà dans l'assiette compris. Déjà rangé à hier, elle reste, même après 4 h. */
export function eveHTML() {
  const T = UI.tray; if (!T || (!T.eve && (new Date().getHours() >= 4 || T.day !== dk()))) return '';
  return `<button class="copy-meal" data-action="meal-eve" aria-pressed="${!!T.eve}">${ic('moon')}<span class="grow"><b>${tr(T.eve ? 'Noté pour hier soir' : 'Pour hier soir ?')}</b><br><span class="small muted">${T.eve ? tr('Touche pour revenir à aujourd\'hui') : tr('Ce repas ira au {d}', { d: fmtDate(addDays(T.day, -1), { weekday: 'long', day: 'numeric', month: 'long' }) })}</span></span>${T.eve ? ic('check') : ''}</button>`;
}
/** Fermée d'un geste ou par « Terminé » : dire où est parti le repas, l'écran affiché est celui du nouveau jour. */
export function eveSay() {
  const L = UI.tray?.eve ? trayMeals() : []; if (!L.length || offered()) return;   // « Reprendre » passe d'abord
  toast(tr(pl(L.length) ? 'Noté pour hier soir : {n} aliments, {k} kcal' : 'Noté pour hier soir : {n} aliment, {k} kcal', { n: L.length, k: nf(L.reduce((n, m) => n + m.kcal, 0)) }));
}
/** typing : on tape une quantité, son champ ne doit pas être redessiné. */
export function trayDraw(typing = false) { stageDraw(); refreshBack(); const t = $('#meal-tray'); if (!t || typing) return; const h = trayHTML(); t.innerHTML = h; t.hidden = !h; trayMarks(); }
/** Retire un ajout de l'assiette, et ses repas du jour. */
function trayDrop(A: any) { const T = UI.tray; T.adds = T.adds.filter((a) => a !== A); T.ids = T.ids.filter((i) => !A.ids.includes(i)); S.meals[T.day] = mealsOf(T.day).filter((m) => !A.ids.includes(m.id)); save(); render(); trayDraw(); buzz(8); if (UI.mt?.done) { const l = $('#meal-list'); if (l) l.innerHTML = mealListHTML(UI.mt.q); } }

/* ---------- Codes-barres retenus ---------- */
export type Scan = { n: string; k: number; p: number; c?: number; f?: number; g: number; u?: string; q?: number; m?: string; pu?: number; at: number; own?: boolean };
export const SCANS_MAX = 300;
export const scanOf = (code): Scan | null => { const s = S.scans; return s && Object.prototype.hasOwnProperty.call(s, code) ? s[code] : null; };
/** Retient un produit (valeurs pour une portion de g grammes) ; les plus anciens laissent la place au-delà de 300. */
export function keepScan(code: string, x: Omit<Scan, 'at'>) {
  const all = { ...(S.scans || {}), [code]: { ...x, at: Date.now() } }, keys = Object.keys(all);
  if (keys.length > SCANS_MAX) for (const k of keys.sort((a, b) => all[a].at - all[b].at).slice(0, keys.length - SCANS_MAX)) delete all[k];
  S.scans = all; save();
}
/** Ouvre un produit déjà connu, avec la dernière quantité. Rend false s'il faut le chercher. */
export function openKnown(code: string) {
  const s = scanOf(code); if (!s) return false;
  openPortion({ name: s.n, kcal: s.k, p: s.p, c: s.c, f: s.f, g: s.g || 0, unit: s.u || 'g', mode: s.m || (s.g ? 'g' : 'q'), q: s.q || 1, ...(s.pu ? { pu: 1 } : {}), code });
  return true;
}
/** Sous la quantité d'un produit scanné : corriger ce qui est faux, ou relire la base. */
export const scanLinks = (P) => (P.id ? `<div class="scan-links"><button class="linkish" data-action="meal-fix">${tr('Corriger les valeurs')}</button></div>` : P.code ? `<div class="scan-links"><button class="linkish" data-action="scan-fix">${tr('Corriger les valeurs')}</button>${scanOf(P.code)?.own ? '' : `<button class="linkish" data-action="scan-refresh">${tr('Actualiser')}</button>`}</div>` : '');

/* ---------- Repas perso, ou étiquette recopiée ---------- */
/** Les calories annoncées collent-elles aux macros ? (kJ recopiés à la place des kcal : 4,2 fois trop) */
export function kcalOdd(k: number, p: number | null, c: number | null, f: number | null) {
  if (p == null || c == null || f == null) return false;
  const e = 4 * p + 4 * c + 9 * f; return e > 20 && k > e * 1.6 + 30;
}
export function customHTML(name = '', code = '', v: any = {}) {
  const per = UI.cmPer || (code ? '100' : 'one'), f = (id, label, ph, val, mode = 'decimal') => `<label class="field"><span>${label}</span><input id="${id}" type="text" inputmode="${mode}" maxlength="7" autocomplete="off" placeholder="${ph}" value="${esc(val ?? '')}"></label>`;
  return `<div class="custom-meal" style="margin-top:10px">
      ${code ? `<p class="small muted" style="margin:0 0 10px">${tr('Recopie l\'étiquette : au prochain scan, l\'app le reconnaîtra, même sans réseau.')}</p>` : ''}
      <input id="meal-n" placeholder="${tr(code ? 'Nom du produit' : 'Nom (ex. : pâtes bolognaise)')}" maxlength="60" value="${esc(name)}" aria-label="${tr('Nom du repas')}">
      <div class="seg mini portion-mode" style="margin-top:10px" role="group" aria-label="${tr('Valeurs')}">${[['one', 'Par portion'], ['100', 'Pour 100 g']].map(([k, l]) => `<button class="${per === k ? 'on' : ''}" data-action="cm-per" data-v="${k}" aria-pressed="${per === k}">${tr(l)}</button>`).join('')}</div>
      <div class="grid2" style="margin-top:10px">${f('meal-k', tr('Calories (kcal)'), 'kcal', v.k)}${f('meal-p', tr('Protéines (g)'), tr('si tu sais'), v.p)}</div>
      <div class="grid2" style="margin-top:8px">${f('meal-c', tr('Glucides (g)'), tr('facultatif'), v.c)}${f('meal-f', tr('Lipides (g)'), tr('facultatif'), v.f)}</div>
      <div style="margin-top:8px">${f('meal-g', tr(per === '100' ? 'Ta portion (g)' : 'Poids de la portion (g), facultatif'), 'g', v.g, 'numeric')}</div>
      <p class="small muted" style="margin-top:6px">${tr('Seules les calories sont obligatoires : sans protéines, le total le signale.')}</p>
      <div id="cm-ask" role="alert"></div>
    </div>
    <button class="primary block big" style="margin-top:12px" data-action="meal-custom">${tr(UI.cmFix ? 'Enregistrer' : code ? 'Retenir et ajouter' : 'Ajouter ce repas')}</button>
    <button class="plain block" data-action="${UI.cmFix && !UI.tray ? 'sheet-close' : 'meal-back'}" style="margin-top:6px">${tr(UI.cmFix ? 'Annuler' : 'Retour à la liste')}</button>`;
}
const val = (id) => String($(id)?.value ?? '').trim();
/** Lit le formulaire : valeurs pour UNE portion. Rend null (avec un message) si ça ne tient pas debout. */
export function readCustom() {
  const n = val('#meal-n'), per = UI.cmPer || (UI.cmCode ? '100' : 'one'), N = (id) => { const s = val(id).replace(/(\d)[\s\u00a0\u202f](?=\d{3}(\D|$))/g, '$1'); if (!s) return null; const x = num(s); return x == null ? null : Math.max(0, x); };
  const k = N('#meal-k'), p = N('#meal-p'), c = N('#meal-c'), f = N('#meal-f'), g0 = N('#meal-g'), g = g0 ? Math.max(1, Math.min(3000, Math.round(g0))) : per === '100' ? 100 : 0;
  if (!n || k == null || k > (per === '100' ? 1000 : 10000)) { toast(tr(n && k > 1000 && per === '100' ? 'Plus de 900 kcal pour 100 g, ça n\'existe pas : vérifie l\'unité' : 'Indique au moins un nom et les calories')); return null; }
  if (kcalOdd(k, p, c, f) && UI.cmSure !== `${k}|${p}|${c}|${f}`) {
    UI.cmSure = `${k}|${p}|${c}|${f}`; const a = $('#cm-ask');
    if (a) a.innerHTML = `<p class="ob-limit warn" style="margin-top:10px">${ic('info')}<span>${tr('Ces calories ne collent pas avec les macros : as-tu recopié les kJ ? Il faut les kcal (environ {k}). Touche de nouveau pour garder ta valeur.', { k: nf(Math.round(4 * p + 4 * c + 9 * f)) })}</span></p>`;
    buzz([25, 50, 25]); return null;
  }
  // petite portion (sauce, beurre) : on garde les valeurs pour 100 g, sinon l'arrondi faussait la quantité suivante
  const small = per === '100' && g < 20, s = per === '100' && !small ? g / 100 : 1, r1 = (x) => (x == null ? undefined : round1(Math.min(1000, x) * s)), macros = c != null || f != null;
  return { n: n.slice(0, 60), k: Math.round(k * s), p: r1(p) ?? 0, ...(macros ? { c: r1(c) ?? 0, f: r1(f) ?? 0 } : {}), g: small ? 100 : per === '100' || g0 ? g : 0, ...(small ? { q: g / 100, m: 'g' } : {}), ...(p == null ? { pu: 1 } : {}) };
}

/* ---------- Repas types ---------- */
export type MealSet = { id: string; name: string; slot: string; items: { n: string; k: number; p: number; c?: number; f?: number; g?: number; u?: string; q?: number; m?: string; pu?: number }[] };
export const mealSets = (): MealSet[] => (Array.isArray(S.mealSets) ? S.mealSets : []);
export const setKcal = (s: MealSet) => Math.round(s.items.reduce((n, x) => n + x.k * (x.q || 1), 0));
/** Dans « Ajouter un repas » : les repas types de ce moment (tous, si on cherche). */
export function setsHTML(slot: string, q = '') {
  const f = fold(q).trim(), L = mealSets().filter((s) => (f ? fold(s.name).includes(f) || s.items.some((x) => fold(x.n).includes(f)) : s.slot === slot));
  return L.map((s) => `<div class="set-line"><button class="copy-meal" data-action="set-add" data-id="${esc(s.id)}">${ic('food')}<span class="grow"><b>${esc(s.name)}</b><br><span class="small muted">${esc(s.items.map((x) => tr(x.n)).join(' + '))} · ${nf(setKcal(s))} kcal</span></span>${ic('plus')}</button><button class="icon" data-action="mset-open" data-id="${esc(s.id)}" aria-label="${esc(tr('Modifier {x}', { x: s.name }))}">${ic('sliders')}</button></div>`).join('');
}
/** Le contenu d'un moment de la journée est-il déjà gardé tel quel ? */
const sameSet = (s: MealSet, items) => s.items.length === items.length && s.items.every((x, i) => x.n === items[i].n && (x.q || 1) === (items[i].q || 1));
const itemOf = (m) => ({ n: m.name, k: m.bk ?? m.kcal, p: m.bp ?? m.p ?? 0, ...(m.bc != null ? { c: m.bc, f: m.bf || 0 } : {}), ...(m.g ? { g: m.g, u: m.u || 'g' } : {}), q: m.q || 1, ...(m.m ? { m: m.m } : {}), ...(m.pu ? { pu: 1 } : {}) });
/** Bouton de la feuille d'un moment (petit-déj…) : garder ces aliments ensemble. */
export const setKeepBtn = (slot: string, ms: any[]) => (!slot || ms.length < 2 || mealSets().some((s) => sameSet(s, ms.map(itemOf))) ? '' : `<button data-action="set-keep" data-s="${slot}" data-pl="${esc(dishOf(ms[0]))}" aria-label="${tr('Garder comme repas type')}">${ic('heart')}<span>${tr('Garder')}</span></button>`);
export function openSet(id: string) {
  const s = mealSets().find((x) => x.id === id); if (!s) return;
  $('#sheet-title').textContent = tr('Repas type');
  $('#sheet-body').innerHTML = `<label class="field" style="margin-top:6px"><span>${tr('Nom')}</span><input id="set-n" type="text" maxlength="40" value="${esc(s.name)}"></label>
    <div class="slot-list" style="margin-top:8px">${s.items.map((x, i) => `<div class="list-item"><span class="grow"><b>${esc(tr(x.n))}</b><br><span class="small muted">${x.g ? `${Math.round(x.g * (x.q || 1))} ${x.u || 'g'} · ` : (x.q || 1) !== 1 ? `× ${nf(x.q)} · ` : ''}${Math.round(x.k * (x.q || 1))} kcal</span></span>${s.items.length > 1 ? `<button class="icon" data-action="set-item-del" data-id="${esc(s.id)}" data-i="${i}" aria-label="${esc(tr('Retirer {x}', { x: tr(x.n) }))}">${ic('x')}</button>` : ''}</div>`).join('')}</div>
    <button class="primary block big" data-action="set-save" data-id="${esc(s.id)}" style="margin-top:12px">${tr('Enregistrer')}</button>
    <button class="plain block danger-text" data-action="set-del" data-id="${esc(s.id)}">${tr('Supprimer ce repas type')}</button>
    <button class="plain block" data-action="${UI.tray ? 'meal-back' : 'cp-all'}"${UI.tray || !UI.cpAll ? '' : ` data-s="${UI.cpAll.s}"${UI.cpAll.all ? ' data-v="1"' : ''}`}>${tr('Retour à la liste')}</button>`;
  showSheet();
}

/* ---------- La semaine en moyenne ---------- */
/** Journée assez notée pour compter dans une moyenne : la moitié de l'objectif ; aujourd'hui, seulement une fois presque finie. */
const slotsOf = (d) => new Set(mealsOf(d).filter((m) => m.kcal > 0 && m.slot).map((m) => m.slot)), mains = (d) => { const s = slotsOf(d); return s.has('Déjeuner') && s.has('Dîner') ? s.size : 0; };
// v0.10.255 : trois moments notés dont le déjeuner et le dîner, au moins 30 % de l'objectif : une vraie journée, même très basse (667 kcal en trois repas étaient écartées de la moyenne, sans un mot)
export const foodNoted = (d, today = dk()) => kcalOf(d) >= kcalGoalOf(d) * (d === today ? 0.9 : 0.5) || (d !== today && mains(d) >= 3 && kcalOf(d) >= kcalGoalOf(d) * 0.3);
/** v0.10.255 · Trop peu mangé sur les 7 derniers jours (sans aujourd'hui) ? b : l'objectif ACTUEL, jamais un ancien ni celui d'un jour de sport (il poussait au-dessus de la dépense).
    low : 4 vraies journées à plus de 15 % sous leur objectif. part : des journées incomplètes ou une balance qui ne baisse pas : on demande d'abord s'il manque des repas.
    Un jour coché à la main ne compte pas ; malade, rien ; en reprise, seulement sous le plancher. */
export function foodLow(today = dk()): { k: 'low' | 'part'; a: number; b: number } | null {
  if (S.care?.sick) return null;
  // la balance : baisse-t-il plus vite que prévu ? null : pas assez de pesées
  const W = weightStatus(), now = avg7(today), was = avg7(addDays(today, -7)), t = W.target, t0 = targetAt(addDays(today, -7)), plan = t != null && t0 != null ? t - t0 : 0;
  const falls = now == null || was == null ? null : W.dir < 0 ? now - was < plan - 0.2 || (W.gap != null && W.gap < -0.8) : now - was < -0.3;
  const av = (f, X) => X.reduce((n, d) => n + f(d), 0) / Math.max(1, X.length), r = (d) => kcalOf(d) / Math.max(1, kcalGoalOf(d)), b = kcalBaseAt(today);
  // une journée incomplète compte avec deux moments dont le déjeuner ou le dîner (ou si le poids chute) ; un petit-déj seul, non
  const main = (d) => { const s = slotsOf(d); return s.size >= 2 && (s.has('Déjeuner') || s.has('Dîner')); };
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 7)).filter((d) => !S.food[d] && kcalOf(d) > 0), L = days.filter((d) => foodNoted(d, today)), half = days.filter((d) => !L.includes(d) && (falls || main(d)));
  const part = L.length < 4; if (part && (half.length + L.length < 4 || L.some((d) => r(d) >= 0.85))) return null;
  const X = part ? [...L, ...half] : L, a = Math.round(av(kcalOf, X)); if (a >= b * 0.85 || av(r, X) >= 0.85) return null;
  if ((falls === false || afterLeft(today) > 0) && a >= kcalFloor()) return null;
  return { k: part || falls === false ? 'part' : 'low', a, b };
}
/** Les 7 derniers jours. Un jour resté sous la moitié de l'objectif est sans doute incomplet : montré, pas compté. */
export function weekAvg(today = dk()) {
  const days = Array.from({ length: 7 }, (_, i) => { const d = addDays(today, i - 6), kc = kcalOf(d), goal = kcalGoalOf(d); return { d, kc, goal, p: protOf(d), on: foodNoted(d, today) }; }), L = days.filter((x) => x.on), av = (f) => (L.length ? Math.round(L.reduce((n, x) => n + f(x), 0) / L.length) : 0);
  return { days, n: L.length, kcal: av((x) => x.kc), aim: av((x) => x.goal), prot: av((x) => x.p), unk: L.some((x) => mealsOf(x.d).some((m) => m.pu)) };
}
/** mode : 'short' (les barres et une ligne, sur l'écran), 'text' (la phrase entière, dans « 4 semaines »). */
export function weekAvgHTML(today = dk(), mode: '' | 'short' | 'text' = '') {
  const W = weekAvg(today); if (W.n < 2) return '';
  const max = Math.max(...W.days.map((x) => Math.max(x.kc, x.goal))) * 1.05, day = (d, w: 'narrow' | 'long' = 'narrow') => fmtDate(d, { weekday: w });
  const big = W.days.filter((x) => x.on && x.kc > x.goal * 1.15).sort((a, b) => b.kc / b.goal - a.kc / a.goal)[0], fine = W.kcal <= W.aim * 1.05 && W.kcal >= W.aim * 0.9;
  const label = (x) => `${day(x.d, 'long')}${tr(' :')} ${x.kc ? `${nf(x.kc)} kcal ${tr('sur')} ${nf(x.goal)}` : tr('rien de noté')}${x.kc && !x.on ? ` (${tr('incomplet')})` : ''}`;
  const bars = `<div class="wa-bars">${W.days.map((x) => `<button data-action="food-day" data-d="${x.d}" class="${x.on ? '' : 'part'}" aria-label="${esc(label(x))}"><span class="wa-col"><i style="height:${((x.kc / max) * 100).toFixed(1)}%"></i><u style="bottom:${((x.goal / max) * 100).toFixed(1)}%"></u></span><small>${day(x.d)}</small></button>`).join('')}</div>`;
  if (mode === 'short') return `<div class="wa">${bars}<p class="wa-txt"><b>${tr('{a} kcal par jour', { a: nf(W.kcal) })}</b> <span class="muted">${tr('pour {a} prévues', { a: nf(W.aim) })}</span></p></div>`;
  return `<div class="wa">${mode === 'text' ? '' : bars}
    <p class="wa-txt"><b>${tr('{a} kcal par jour en moyenne', { a: nf(W.kcal) })}</b>, ${tr('pour {a} prévues', { a: nf(W.aim) })} · ${tr('{n} g de protéines', { n: `${nf(W.prot)}${W.unk ? '+' : ''}` })} <span class="muted">(${tr('{n} notés sur les 7 derniers jours', { n: W.n })})</span></p>
    ${big && fine && W.n >= 5 ? `<p class="small muted wa-ok">${tr('{d} à {k} kcal, et ta semaine reste dans l\'objectif.', { d: day(big.d, 'long')[0].toUpperCase() + day(big.d, 'long').slice(1), k: nf(big.kc) })}</p>` : ''}</div>`;
}

export const ACTIONS_FOODLOG: Record<string, (el: any) => any> = {
  'meal-quick': (el) => {
    const d = el.closest('.food-split')?.querySelector('[data-action="meal-pick"]')?.dataset; if (!d) return;
    trayAdd([{ name: d.name, kcal: +d.kcal, p: +d.p, q: +d.q || 1, ...(d.c != null ? { c: +d.c, f: +d.f } : {}), ...(d.g ? { g: +d.g, u: d.u || 'g', m: d.m || 'g' } : {}), ...(d.pu ? { pu: 1 } : {}) }]); if (UI.tray?.home) return openMealSheet();
    fitDock(el); el.classList.add('done'); setTimeout(() => el.classList.remove('done'), 900);
  },
  'tray-undo': () => { const A = UI.tray && lastAdd(); if (A) trayDrop(A); },
  'tray-less': (el) => { const on = new Set(trayMeals().map((m) => m.id)), A = [...(UI.tray?.adds || [])].reverse().find((a) => a.name === el.dataset.n && a.ids.some((i) => on.has(i))); if (A) { trayDrop(A); srSay(tr('{x} : retiré', { x: A.name })); } },
  'meal-eve': () => {
    const T = UI.tray; if (!T) return;
    if (UI.mealTab === 'idea') UI.mealTab = T.way === 'meal' ? 'mine' : ''; document.querySelectorAll?.<HTMLElement>('[data-action="meal-tab"]').forEach((c) => { const v = c.dataset.v || '', on = v === (UI.mealTab || ''); c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); if (v === 'idea') c.hidden = !T.eve; });   // pas d'idées pour hier : l'onglet part, et revient avec aujourd'hui
    const from = T.day, to = addDays(from, T.eve ? 1 : -1), mine = (m) => T.ids.includes(m.id) || (m.slot === UI.mealSlot && dishOf(m) === (T.pl || ''));   // v0.10.351 : tout le repas part, pas seulement les derniers ajouts
    if (!T.pl) { const old = mealsOf(from).filter(mine); T.pl = newDish(); old.forEach((m) => { m.pl = T.pl; }); }
    const L = mealsOf(from).filter(mine), wasOk = foodStatus(to) === 'ok';
    if (L.length) { S.meals[to] = [...mealsOf(to), ...L]; S.meals[from] = mealsOf(from).filter((m) => !L.includes(m)); save(); render(); }
    T.day = to; T.eve = !T.eve; T.ok = wasOk; buzz(10);
    const e = $('#meal-eve'), l = $('#meal-list'); if (e) { e.innerHTML = eveHTML(); e.querySelector?.('button')?.focus?.({ preventScroll: true }); } if (l) l.innerHTML = mealListHTML($('#meal-q')?.value || ''); trayDraw(); placeObjets();
  },
  'tray-ok': () => { const T = UI.tray, L = trayMeals(); closeSheet(); UI.tray = null; if (!T || T.eve || !L.length) return; toast(!T.ok && foodStatus(T.day) === 'ok' ? tr('Objectif calories atteint !') : tr(pl(L.length) ? '{n} aliments : +{k} kcal' : '{n} aliment : +{k} kcal', { n: L.length, k: nf(L.reduce((n, m) => n + m.kcal, 0)) })); },
  'cm-per': (el) => { const v = { k: val('#meal-k'), p: val('#meal-p'), c: val('#meal-c'), f: val('#meal-f'), g: val('#meal-g') }, n = val('#meal-n'); UI.cmPer = el.dataset.v; buzz(6); $('#sheet-body').innerHTML = customHTML(n, UI.cmCode || '', v); },
  'scan-fix': () => { const P = UI.portion; if (!P?.code) return; const g = scanOf(P.code)?.g || P.g || 0, k100 = (x) => (x == null ? '' : g ? round1((x * 100) / g) : x); UI.cmPer = g ? '100' : 'one'; openCustomMeal(P.name, P.code, { k: g ? Math.round((P.kcal * 100) / g) : P.kcal, p: P.pu ? '' : k100(P.p), c: k100(P.c), f: k100(P.f), g: (P.g && portionGrams(P)) || g || '' }); },   // v0.10.309 : la quantité réglée (200 g) reste, au lieu de la portion de l'emballage (140 g)
  // v0.10.246 : 62 kcal tapées au lieu de 620 : on corrige sans supprimer (valeurs d'UNE portion ; la quantité ne change pas)
  'meal-fix': () => { const P = UI.portion; if (!P?.id) return; UI.cmPer = 'one'; openCustomMeal(P.name, '', { k: P.kcal, p: P.pu ? '' : P.p, c: P.c ?? '', f: P.f ?? '', g: P.g || '' }, { id: P.id, day: P.day || fday(), q: P.q }); },
  'scan-new': (el) => { UI.cmPer = '100'; openCustomMeal('', el.dataset.code); },
  'set-keep': (el) => {
    const slot = el.dataset.s, ms = mealsOf(UI.slotDay || fday()).filter((m) => m.slot === slot && dishOf(m) === (el.dataset.pl || '')); if (ms.length < 2) return;
    if (mealSets().length >= 30) { toast(tr('30 repas types au plus : supprimes-en un')); return; }
    S.mealSets = [...mealSets(), { id: uid(), name: mealName(ms.map((m) => m.name)) || tr(slot), slot, items: ms.map(itemOf) }];
    save(); buzz(10); el.remove(); toast(tr('Gardé : tu le retrouveras en haut de « Ajouter un repas »'));
  },
  'set-add': (el) => { const s = mealSets().find((x) => x.id === el.dataset.id); if (!s) return; const home = UI.tray?.home; trayAdd(s.items.map((x) => ({ name: x.n, kcal: x.k, p: x.p, c: x.c, f: x.f, q: x.q || 1, g: x.g, u: x.u, m: x.m, pu: x.pu })), '', s.name); if (home) openMealSheet(); },
  'mset-open': (el) => openSet(el.dataset.id),   // v0.10.243 : « set-open » ouvre déjà les groupes des Réglages
  'set-item-del': (el) => { const i = +el.dataset.i, name = $('#set-n')?.value?.trim(); S.mealSets = mealSets().map((s) => (s.id === el.dataset.id ? { ...s, name: name || s.name, items: s.items.filter((_, j) => j !== i) } : s)); save(); buzz(8); openSet(el.dataset.id); },
  'set-save': (el) => { const n = $('#set-n')?.value?.trim(); S.mealSets = mealSets().map((s) => (s.id === el.dataset.id ? { ...s, name: (n || s.name).slice(0, 40) } : s)); save(); buzz(8); setsBack(); },
  'set-del': (el) => { const gone = mealSets().find((s) => s.id === el.dataset.id); if (!gone) return; wmGone(dishRec(`set:${gone.id}`)); S.mealSets = mealSets().filter((s) => s !== gone); save(); setsBack(); toast(tr('Repas type supprimé'), () => { if (mealSets().some((s) => s.id === gone.id)) return; S.mealSets = [...mealSets(), gone]; save(); if ($('#meal-list') && !$('#sheet').hidden && !$('#sheet').classList.contains('closing')) openMealSheet(); }); },
};
