/* Stedy · demo3d.ts (v0.10.330) : le mannequin 3D des démos, pendant la séance.
   Un seul canevas pour toute l'app : il se pose dans l'emplacement visible ([data-d3] : le lecteur, sinon la feuille, sinon l'écran) et y rejoue le mouvement.
   Le moteur et ses images (dossier corps/) se chargent à la première séance. Avant qu'il arrive, sans WebGL, et dans toutes les listes : une image fixe du même mannequin (public/vig, faite d'avance avec le même moteur), affichée tout de suite. */
import { MUSCLES, S, esc, groupOf, muscleBadge } from './core.ts';
import { figOf } from './demo.ts';
import { HUE, calmIn, picOf, whenCalm } from './fx.ts';
import { tr } from './i18n.ts';
import { MOVES } from './mobdata.ts';

/** off : pas encore demandé · wait : en chargement · on : prêt · no : impossible sur ce téléphone. */
export const D3: { st: 'off' | 'wait' | 'on' | 'no'; ex: Record<string, any>; key: string; slow: boolean; turn: number | null; tries: number; heavy: number } = { st: 'off', ex: {}, key: '', slow: false, turn: null, tries: 0, heavy: 0 };
let H: any = null, MAT: any = null, cv: HTMLCanvasElement | null = null, slot: HTMLElement | null = null, raf = 0, last = 0;
const TH = new Map<string, string>();
/** v0.10.392 · Le nom de fichier d'une image fixe (public/vig/2) : sans accent ni signe. */
export const vigSlug = (n: string) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** Le mouvement que le moteur connaît : un exercice du catalogue (figOf : un exercice à toi montre celui qui lui ressemble), ou « mob:… ». '' : nom inconnu. */
const nameOf = (n: string) => (mobId(n) ? n : figOf(n));
const VIG = './vig/2/', vigUrl = (f: string, dark: boolean) => `${VIG}${vigSlug(f.replace(/:d$/, ''))}${dark ? '-n' : ''}.webp`;
const vigImg = (f: string, cls = '') => `<img${cls ? ` class="${cls}${f.endsWith(':d') ? ' mir' : ''}"` : ''} src="${vigUrl(f, isDark())}" alt="" decoding="async"${cls ? '' : ' loading="lazy"'}>`;   // « :d » : le même mouvement de l'autre côté, en miroir
/** false : nom inconnu, ou pas de 3D sur ce téléphone (l'image fixe reste). */
export const has3d = (n: string) => D3.st !== 'no' && !!nameOf(n) && (D3.st !== 'on' || !!D3.ex[nameOf(n)]);
export const musHex = (n: string, dark = document.documentElement.classList.contains('dark') === true) => (HUE[MUSCLES[MOB3D[mobId(n)] || groupOf(n)]?.c] || HUE.quads)[dark ? 1 : 0];
/** v0.10.334 · Mouvements d'échauffement, et depuis la 0.10.335 étirements et mobilité, en 3D (corps/mouv/echauf.js, etire.js) et le muscle qui donne leur couleur. Dans l'app, leur nom est « mob: » + identifiant ; « :d » = le côté droit. */
export const MOB3D: Record<string, string> = { march: 'Quadriceps', armcirc: 'Épaules', dislocate: 'Épaules', wallslide: 'Épaules', shroll: 'Épaules', wristcirc: 'Avant-bras', hipcirc: 'Fessiers', legswing: 'Ischios', latswing: 'Fessiers', slowsq: 'Quadriceps', anklewall: 'Mollets', threadn: 'Dos (tirage horizontal)', scappush: 'Dos (tirage horizontal)', inchworm: 'Ischios', lungerot: 'Quadriceps',
  doorway: 'Pectoraux', crossarm: 'Arrière d\'épaule', triover: 'Triceps', sidebendst: 'Abdos', child: 'Dos (tirage vertical)', catcow: 'Dos (tirage horizontal)', seatedtwist: 'Abdos', fold: 'Ischios', hamst: 'Ischios', quadst: 'Quadriceps', hipflex: 'Quadriceps', adductk: 'Quadriceps', fig4: 'Fessiers', fig4lie: 'Fessiers', pigeon: 'Fessiers', calfst: 'Mollets', soleus: 'Mollets', neck: 'Cou', chin: 'Cou', wristflex: 'Avant-bras', wristext: 'Avant-bras', kneechest: 'Fessiers', sphinx: 'Abdos', hip9090: 'Fessiers', deepsq: 'Fessiers', bridgem: 'Fessiers', chairext: 'Pectoraux', breathe: 'Abdos', legswall: 'Ischios' };
/** Plans serrés : le bas de l'image s'efface au lieu d'être coupé net. */
const BUST = ['shroll', 'wristcirc', 'crossarm', 'triover', 'wristflex', 'wristext', 'neck', 'chin'], bust = (n: string) => (BUST.includes(mobId(n)) ? ' bust' : '');
const mobId = (n: string) => (typeof n === 'string' && n.startsWith('mob:') ? n.split(':')[1] : '');
/** Un mouvement d'échauffement ou un étirement, animé. */
export const move3d = (id: string, right = false) => slot3d(`mob:${id}${right && MOVES[id].two ? ':d' : ''}`);
/** Son image fixe, pour une liste. */
export const moveThumb = (id: string) => thumb3d(`mob:${id}`);
/** L'emplacement d'une démo. free : on peut tourner autour (« Comment faire »). */
export function slot3d(name: string, cls = '') {
  const f = nameOf(name); if (!f) return '';
  return `<div class="d3 ${has3d(name) ? 'can' : 'flat'} ${cls}${bust(f)}" data-d3="${esc(f)}"${f === name || mobId(f) ? '' : ` data-l="${esc(name)}"`}>${vigImg(f, 'd3-im')}</div>`;
}
/** Petite image fixe pour une liste. big : la tuile d'Entraînement › Exercices ; 'xl' : une séance du fil, sur toute la largeur : l'image fixe d'abord, puis une plus fine dessinée par le moteur. */
export function thumb3d(name: string, big: boolean | 'xl' = false, cls = '') {
  const f = nameOf(name), u = f && big === 'xl' ? TH.get(`${thumbKey(f)}|x`) : '';
  return `<span class="${cls ? `${cls} ` : ''}d3-th${big === 'xl' ? ` xl${u ? ' hd' : ''}` : big ? ' big' : ''}${bust(f)}" data-th="${esc(f)}" aria-hidden="true">${u ? `<img src="${u}" alt="">` : f ? vigImg(f) : muscleBadge(null, big ? 64 : 40)}</span>`;
}
/** La même, dans les longues listes d'exercices. */
export const demoSlot = (name: string) => thumb3d(name, false, 'ex-mini');
const isDark = () => document.documentElement.classList.contains('dark');
const thumbKey = (n: string) => `${n}|${musHex(n)}`;
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
/** v0.10.331 : le mannequin bouge aussi sur un téléphone modeste, où le fond animé est coupé d'office ; il s'arrête si on a coupé les effets soi-même, ou s'il est vraiment trop lent ici. */
const still = () => D3.heavy > 1 || (S.settings.fxSet && S.settings.fx === false) || matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Une image qui manque (jamais vue, et pas de réseau) : le moteur la dessine, s'il est là. */
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('error', (e) => { const i = e.target as HTMLElement; if (i?.tagName !== 'IMG' || !i.parentElement?.matches?.('.d3-th, .d3')) return; const th = i.parentElement.matches('.d3-th'); i.remove(); if (th) place3d(); }, true);
/** Clair ou sombre a changé : les images fixes suivent. */
let shade: boolean | null = null;
function reshade() { const d = isDark(); if (shade !== null && shade !== d) document.querySelectorAll<HTMLImageElement>('.d3 > .d3-im, .d3-th > img').forEach((i) => { const n = (i.parentElement!.dataset.d3 || i.parentElement!.dataset.th)!; if (n) { i.src = vigUrl(n, d); i.parentElement!.classList.remove('hd'); } }); shade = d; }
const TODO = '.d3-th:empty, .d3-th.xl:not(.hd)';
const blank = () => document.querySelectorAll<HTMLElement>('.d3-th:empty').forEach((x) => { x.textContent = ' '; });
function fail(e?: any) {
  if (e) console.warn('démo 3D', e);
  D3.st = 'no'; H = null; slot = null; cv?.remove(); cv = null;
  document.querySelectorAll('.d3.can').forEach((x) => { x.classList.remove('can', 'on'); x.classList.add('flat'); });
  blank();
}
/** v0.10.398 · L'essai du corps, en millièmes : ses trois couleurs sont là, aucun morceau absent ni égaré, pas de corps noir. */
export const bienVu = ([r, v, b, absent, trop, noir]: number[]) => Math.min(r, v, b) >= 4 && absent <= 30 && trop <= 30 && noir <= 100;
async function load() {
  D3.st = 'wait';
  try {
    const m = await import('../corps/index.js'); cv = document.createElement('canvas'); cv.setAttribute('role', 'img');
    H = await m.ouvrir(cv); MAT = m.MAT; D3.ex = m.EX;
    // v0.10.397 : sur un téléphone qui lirait mal le corps, les images fixes plutôt qu'un mannequin abîmé
    const vu = H.essai(); if (cv.getContext('webgl')?.isContextLost()) throw new Error('carte graphique coupée');   // on réessaiera
    if (!bienVu(vu)) throw new Error(`WebGL : corps mal dessiné (${vu})`);
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail(); if (D3.tries++ < 2) setTimeout(() => { D3.st = 'off'; place3d(); }, 1500); });
    turnable(cv); D3.st = 'on'; D3.key = '';
    document.querySelectorAll<HTMLElement>('.d3.flat[data-d3]').forEach((x) => { if (has3d(x.dataset.d3!)) { x.classList.remove('flat'); x.classList.add('can'); } }); place3d();   // la 3D revient après une coupure
  } catch (e) {
    // hors ligne à la toute première séance : on réessaie au prochain affichage, trois fois au plus
    const net = !/WebGL/i.test(String((e as any)?.message)) && D3.tries++ < 3; fail(e); if (net) setTimeout(() => { D3.st = 'off'; }, 20000);
  }
}
/** Le doigt fait tourner le mannequin ; de haut en bas, la page défile toujours. */
function turnable(c: HTMLCanvasElement) {
  let x: number | null = null;
  c.addEventListener('pointerdown', (e) => { x = e.clientX; try { c.setPointerCapture(e.pointerId); } catch (err) { /* ignoré */ } });
  c.addEventListener('pointermove', (e) => { if (x == null || !H) return; D3.turn = null; side(null); H.S.yaw -= (e.clientX - x) * 0.011; x = e.clientX; paint(); });
  for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { x = null; });
}
const side = (k: string | null) => document.querySelectorAll('[data-action="d3-side"]').forEach((b) => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.k === k)));
/** Où le mannequin doit être en ce moment. */
function wanted(): HTMLElement | null {
  const q = (s: string) => document.querySelector<HTMLElement>(`${s} [data-d3].can`), sh = document.querySelector<HTMLElement>('#sheet');
  if (document.querySelector('#flow')) return q('#flow');
  if (document.querySelector('#gate:not(.closing)')) return q('#gate');
  if (sh && !sh.hidden && !sh.classList.contains('closing')) return q('#sheet-body') || (slot?.closest('#view') ? slot : null);
  return q('#view');
}
/** v0.10.362 · Dans le lecteur : rest, on se place, le mannequin attend au départ (v0.10.391 : il respire, change d'appui, regarde autour de lui) ; go, il bouge avec toi ; held, il prend la position et la tient. Ailleurs : '' (il bouge). */
const phase = (el: HTMLElement | null) => el?.closest<HTMLElement>('.fg-scene')?.dataset.ph || (el?.closest('#flow.e0') ? 'rest' : '');
/** Après chaque affichage, ouverture ou fermeture de feuille. */
export function place3d() {
  if (typeof document === 'undefined' || !document.body?.querySelector) return;
  reshade(); const el = wanted(), th = document.querySelector(TODO);
  if (!el && !th) { if (slot && !slot.isConnected) slot = null; return; }
  if (D3.st === 'off') { if (!el && calmIn()) { whenCalm(place3d); return; } load(); return; }   // v0.10.376 : seulement des vignettes : le moteur se prépare après le glissement
  if (D3.st === 'no') { blank(); return; }
  if (D3.st !== 'on' || !cv) return;
  if (el) {
    const n = el.dataset.d3!; if (!D3.ex[n]) { el.classList.remove('can'); el.classList.add('flat'); }
    else {
      const key = `${n}|${el.closest('#sheet-body') ? 's' : ''}|${phase(el)}`, moved = cv.parentElement !== el;
      if (D3.key !== key) { if (!phase(el) || D3.key.split('|')[0] !== n) { pick(n); D3.turn = null; D3.slow = false; } const p = phase(el), same = D3.key.startsWith(`${n}|`); if (p === 'rest' && same && H.S.clock > 0) homeward(n, D3.key.endsWith('|held')); else if (p) H.S.clock = 0; if (!same || !p) { H.S.att = p === 'rest' ? 1 : 0; H.S.att0 = 0; } D3.key = key; }
      if (moved) { el.prepend(cv); cv.setAttribute('aria-label', tr('Démonstration : {x}', { x: tr(MOVES[mobId(n)]?.name || el.dataset.l || n) })); el.classList.add('on'); }
      slot = el; if (moved || !!H.S.dark !== isDark()) paint();
      if (!raf && !still()) { last = 0; raf = requestAnimationFrame(loop); }
    }
  }
  if (th) thumbs();
}
/** Place autour du mannequin : tout le mouvement tient dans l'image, avec un peu d'air. */
const ZOOM = 0.95;
/** v0.10.392 · En sombre, la lumière du mannequin à mi-chemin du jour et de la nuit : tout à fait nuit, il disparaissait dans les petites images. Le même réglage sert aux images fixes (docs/3d2/vignettes.mjs). */
export const NUIT = 0.5;
function pick(n: string) { H.set(n); H.S.zoom = ZOOM; H.S.clock = (D3.ex[n].time?.[0] ?? 1.5) * 0.9; }
function tint(n: string) { const h = musHex(n); H.S.dark = isDark() && NUIT; H.S.color = h; MAT.vif[0] = MAT.vif[1] = rgb(h); }
/** v0.10.391 · L'effort s'arrête : il finit son geste et revient au départ, au lieu d'y sauter. */
let end = 0;
function homeward(n: string, held: boolean) { const T = D3.ex[n].time || [1.5, 0.3, 1.15, 0.45], d = T.reduce((a: number, b: number) => a + b, 0), c = H.S.clock % d; if (held) H.S.clock = H.S.clock < T[0] ? d - (H.S.clock / T[0]) * T[2] : T[0] + T[1]; else H.S.clock = c; end = d; }
/** Une image de ce que le mannequin montre, pour la copie qui s'efface (sessmove.ts). */
export function snap3d(): HTMLCanvasElement | null {
  if (!cv || !H || !slot?.isConnected || !cv.isConnected || !cv.width) return null;
  const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; H.draw(); c.getContext('2d')?.drawImage(cv, 0, 0); return c;
}
/** Le mannequin arrive en tournant, puis se cale. */
export function spin3d(dir: number) { if (!H || still() || !slot?.isConnected) return; const y = D3.ex[slot.dataset.d3!]?.cam?.yaw; if (y == null) return; H.S.yaw = y + dir * 0.95; D3.turn = y; paint(); }
function paint() {
  if (!cv || !slot || !H) return;
  const r = Math.min(D3.heavy ? 1.25 : 2, devicePixelRatio || 1), w = Math.round(slot.clientWidth * r), h = Math.round(slot.clientHeight * r); if (!w || !h) return;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  H.S.zoom = slot.clientHeight < 240 ? 0.9 : ZOOM;   // écran court : un peu moins d'air au-dessus et au-dessous, sinon le geste est trop petit
  tint(slot.dataset.d3!); H.S.t = pose(); H.draw();
}
/** null : l'horloge du mouvement décide. */
function pose() {
  const p = phase(slot); if (still()) return p === 'rest' ? 0 : p === 'held' ? 1 : 0.85; if (p === 'rest') return null;
  const a = p === 'held' ? D3.ex[slot!.dataset.d3!]?.time?.[0] ?? 1.5 : 0, c = H.S.clock - a; return p === 'held' && c > 0 ? 0.98 + 0.02 * Math.cos(c * 1.5) : null;   // tenu : à peine la respiration
}
const covered = () => { const s = document.querySelector<HTMLElement>('#sheet'); return !!slot?.closest('#view') && !!s && !s.hidden; };
/** Trop lent ici ? D'abord une image plus légère, ensuite une image fixe. */
const DT: number[] = [];
function pace(d: number) { if (DT.push(d) < 60) return; const m = DT.sort((a, b) => a - b)[30]; DT.length = 0; if (m > (D3.heavy ? 110 : 60)) { D3.heavy++; paint(); } }
function loop(t: number) {
  raf = 0; if (!slot?.isConnected || !cv?.isConnected || document.hidden || still() || D3.st !== 'on') return;
  raf = requestAnimationFrame(loop);
  if (t - last < 30) return;   // une trentaine d'images par seconde suffisent, et ménagent la batterie
  if (last) pace(t - last);
  const d = Math.min(0.1, last ? (t - last) / 1000 : 0); last = t; if (covered()) return;
  const rest = phase(slot) === 'rest', halt = !!slot.closest('#flow.paused'); if (halt && D3.turn == null) return;
  if (rest) { H.S.att0 += d; if (H.S.clock > 0) { H.S.clock += d; if (H.S.clock >= end) H.S.clock = 0; } else H.S.att = Math.min(1, H.S.att + d / 0.9); }
  else if (!halt) { H.S.clock += d * (D3.slow ? 0.4 : 1); if (H.S.att > 0) { H.S.att = Math.max(0, H.S.att - d / 0.8); H.S.att0 += d; } }
  if (D3.turn != null) { H.S.yaw += (D3.turn - H.S.yaw) * Math.min(1, d * 7); if (Math.abs(D3.turn - H.S.yaw) < 0.004) D3.turn = null; }
  paint();
}
let thWait = false; const thBusy = new Set<string>();
const thSize = (x: Element) => (x.classList.contains('xl') ? '|x' : x.classList.contains('big') ? '|b' : ''), thK = (x: HTMLElement) => thumbKey(x.dataset.th!) + thSize(x);
/** Les grandes du fil et celles dont l'image fixe manque : dessinées une par une, une fois l'écran arrivé (v0.10.376), dans le même canevas remis comme avant. */
function thumbs() {
  if (!cv || !H) return; let todo = false;
  for (const e of document.querySelectorAll<HTMLElement>(TODO)) {
    const n = e.dataset.th!; if (!D3.ex[n]) { if (!e.firstChild) e.textContent = ' '; e.classList.add('hd'); continue; }
    const k = thK(e), u = TH.get(k); if (u) { e.innerHTML = `<img src="${u}" alt="">`; e.classList.add('hd'); } else if (!thBusy.has(k)) todo = true;
  }
  if (todo && !thWait) { thWait = true; whenCalm(() => { thWait = false; const e = [...document.querySelectorAll<HTMLElement>(TODO)].find((x) => D3.ex[x.dataset.th!] && !TH.has(thK(x)) && !thBusy.has(thK(x))); if (e && cv && H) drawThumb(e); thumbs(); }); }
}
function drawThumb(e: HTMLElement) {
  const n = e.dataset.th!, size = thSize(e), k = thK(e), c = cv!, keep = { ...H.S }, was = D3.key.split('|')[0], w = c.width, h = c.height;
  thBusy.add(k); c.width = c.height = size === '|x' ? (D3.heavy ? 480 : 720) : size ? 384 : 168; pick(n); tint(n); H.S.t = 0.85; H.draw();
  picOf(c, 0.9, (u) => { thBusy.delete(k); TH.set(k, u); thumbs(); });
  if (was && D3.ex[was]) { H.set(was); Object.assign(H.S, keep); } else D3.key = '';
  c.width = w; c.height = h; if (slot?.isConnected) paint();
}
/** v0.10.380 · Une image carrée du mouvement, sans fond, pour une carte à partager ; null si la 3D n'est pas là. */
export async function shot3d(name: string, px = 1000): Promise<HTMLCanvasElement | null> {
  const n = nameOf(name); if (!has3d(n)) return null;
  if (D3.st === 'off') load();
  for (let i = 0; i < 80 && D3.st === 'wait'; i++) await new Promise((r) => setTimeout(r, 100));
  if (D3.st !== 'on' || !cv || !H || !D3.ex[n]) return null;
  const out = document.createElement('canvas'), keep = { ...H.S }, was = D3.key.split('|')[0], w = cv.width, h = cv.height; out.width = out.height = px;
  cv.width = cv.height = px; pick(n); H.S.dark = NUIT; const c = musHex(n, true); H.S.color = c; MAT.vif[0] = MAT.vif[1] = rgb(c); H.S.t = 0.85; H.draw(); out.getContext('2d')?.drawImage(cv, 0, 0);
  if (was && D3.ex[was]) { H.set(was); Object.assign(H.S, keep); } else D3.key = '';
  cv.width = w; cv.height = h; if (slot?.isConnected) paint();
  return out;
}
/** Face, profil, dos, lent : sous la démo de « Comment faire ». */
export const sides3d = (name: string) => (has3d(name) ? `<div class="d3-sides">${[['f', 'Face'], ['p', 'Profil'], ['d', 'Dos'], ['l', 'Ralenti']].map(([k, t]) => `<button data-action="${k === 'l' ? 'd3-slow' : 'd3-side'}" data-k="${k}" aria-pressed="false">${tr(t)}</button>`).join('')}</div>` : '');
const YAW: Record<string, number> = { f: 0, p: Math.PI / 2, d: Math.PI };
export const ACTIONS_3D: Record<string, (el: any) => any> = {
  'd3-side': (el) => { if (!H) return; const k = el.dataset.k, y = YAW[k]; D3.turn = y + Math.round((H.S.yaw - y) / (2 * Math.PI)) * 2 * Math.PI; side(k); if (still()) { H.S.yaw = D3.turn; D3.turn = null; paint(); } },
  'd3-slow': (el) => { D3.slow = !D3.slow; el.setAttribute('aria-pressed', String(D3.slow)); },
};
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) place3d(); });
  addEventListener('forme:sheet', () => setTimeout(place3d, 0)); addEventListener('resize', () => { if (slot) paint(); });
}
