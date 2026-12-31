/* v0.10.292 · Gestes du doigt : balayer d'un écran à l'autre, tirer une feuille vers le bas.
   Avant, rien ne bougeait pendant le geste (l'écran changeait d'un coup au lâcher), un balayage dans Progrès sautait ses quatre parties,
   et une feuille ne se fermait qu'en visant sa petite poignée. Maintenant l'écran et la feuille suivent le doigt, et reviennent si on renonce. */
import { TAB_ORDER } from './consts.ts';
import { $, S, UI } from './core.ts';
import { go, subBack } from './main.ts';
import { inSess } from './pace.ts';
import { releasePress, subNow } from './render.ts';
import { buzz, closeSheetByHand } from './ui.ts';
import { glisse } from './fx.ts';
import type { Ev } from './types.ts';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Balayer ---------- */
export function swipeAllowed(target) {
  if (inSess() || UI.summary || UI.rank || UI.editTpl || !S.onboarded) return false;
  if (!$('#sheet')?.hidden || document.getElementById('celebrate') || document.getElementById('onboard')) return false;
  if (target.closest?.('input, select, textarea, canvas:not(.chart), .rank-spin, .glass-obj, .tabs, [data-noswipe], .sheet')) return false;
  return !inHScroll(target);
}
/** Le doigt est-il sur une rangée qui défile horizontalement (aliments, puces…) ? Alors le geste la fait défiler, sans changer d'onglet. */
export function inHScroll(el) {
  for (let n = el; n && n.nodeType === 1 && n !== document.body; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 2) {
      const ox = getComputedStyle(n).overflowX;
      if (ox === 'auto' || ox === 'scroll') return true;
    }
  }
  return false;
}
/** v0.10.312 · Les rangées qui défilent en largeur (toutes celles de styles.css : un test le vérifie). */
export const ROWS = '.nu-tabs, .cp-l, .aw-r, .ex-filt, .cy-foods, .am-fs, .pub-chips, .pub-people, .medals, .ch-car, .by-track, .pc-strip';
/** Déjà au bout du côté où va le doigt ? (dx > 0 : vers la droite, donc au début.) */
export const atRowEnd = (n, dx: number) => !!n && (dx > 0 ? n.scrollLeft <= 0 : n.scrollLeft >= n.scrollWidth - n.clientWidth - 1);
/** Où mène un balayage (dir 1 : vers la gauche, donc la suite). Une barre de parties à l'écran (Progrès, Amis) passe d'abord d'une partie à l'autre ;
    au bout, l'onglet voisin. `part` = rang de la partie ouverte (-1 : pas de barre), `n` = nombre de parties. */
export function swipeStop(dir: 1 | -1, part: number, n: number, tab: string): { part?: number; tab?: string } | null {
  if (part >= 0 && part + dir >= 0 && part + dir < n) return { part: part + dir };
  if (part < 0 && subNow()) return dir < 0 ? { tab } : null;   // v0.10.341 : dans une page (Historique…), le doigt vers la droite revient à l'onglet
  if (tab === 'train') return dir < 0 ? { tab: 'home' } : null;   // v0.10.336 : au bout d'Entraînement, l'accueil d'un côté, rien de l'autre
  const t = TAB_ORDER[TAB_ORDER.indexOf(tab) + dir]; return t ? { tab: t } : null;
}
const parts = (): any[] => [...(document.querySelector('#view > .ptabs, #view > .am-seg')?.children || [])];
const stopOf = (dir: 1 | -1) => { const P = parts(); return swipeStop(dir, P.findIndex((b) => b.classList.contains('on')), P.length, UI.tab); };
/** Le geste va-t-il assez loin, ou assez vite ? */
export const swipeDone = (dx: number, dy: number, ms: number) => { const d = Math.abs(dx); return d >= (d / Math.max(1, ms) > 0.35 ? 50 : 90) && d >= Math.abs(dy) * 1.5; };

const SW: { x0: number; y0: number; t0: number; ok: boolean; on: boolean; els: any[] } = { x0: 0, y0: 0, t0: 0, ok: false, on: false, els: [] };
/** Ce qui suit le doigt : tout l'écran, ou seulement le contenu sous la barre si l'on passe d'une partie à l'autre. */
function movers(part: boolean): any[] {
  const bar = part ? document.querySelector('#view > .ptabs, #view > .am-seg') : null; if (!bar) return [$('#view')];
  const out = []; for (let n = bar.nextElementSibling; n; n = n.nextElementSibling) out.push(n); return out;
}
const free = (els) => els.forEach((e) => { e.style.transform = ''; e.style.opacity = ''; });
function follow(dx: number) {
  glisse(400);
  const stop = stopOf(dx < 0 ? 1 : -1), w = globalThis.innerWidth || 375, x = Math.sign(dx) * (stop ? Math.min(120, Math.abs(dx) * 0.4) : Math.min(24, Math.abs(dx) * 0.1));
  const els = movers(stop?.part != null || (!stop && parts().length > 0)); if (els[0] !== SW.els[0]) { free(SW.els); SW.els = els; }
  for (const e of els) { e.style.transition = 'none'; e.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`; e.style.opacity = stop ? Math.max(0.6, 1 - Math.abs(x) / 300).toFixed(3) : ''; }
  // la pastille du bas part un peu vers l'onglet visé
  const tabs = $('#tabs'), i = TAB_ORDER.indexOf(UI.tab), ind = tabs?.querySelector?.('.tab-ind');
  if (stop?.tab && stop.tab !== 'settings' && !['settings', 'train'].includes(UI.tab) && ind) { ind.style.transition = 'none'; tabs.style.setProperty('--i', String(i - Math.sign(dx) * Math.min(0.4, Math.abs(dx) / w))); }
}
function letGo(back: boolean) {
  const els = SW.els, tabs = $('#tabs'), ind = tabs?.querySelector?.('.tab-ind'); SW.els = []; if (ind) ind.style.transition = '';
  if (back) { const i = TAB_ORDER.indexOf(UI.tab); if (UI.tab !== 'settings') tabs?.style?.setProperty('--i', String(Math.max(0, i))); }
  for (const e of els) e.style.transition = back && !calm() ? 'transform .28s cubic-bezier(.2, .8, .2, 1), opacity .28s' : '';
  free(els); if (back) setTimeout(() => { if (!SW.on) for (const e of els) e.style.transition = ''; }, 300);
}

/* ---------- Tirer une feuille ---------- */
type Drag = { panel: any; x: number; y: number; t: number; dy: number; head: boolean; on: boolean };
let D: Drag | null = null;
/** Tirée assez loin, ou d'un coup sec, elle se ferme. Par le contenu, il faut un geste plus franc que par la poignée. */
export const pullDone = (dy: number, ms: number, head: boolean) => dy > (head ? 90 : 130) || (dy > (head ? 40 : 60) && dy / Math.max(1, ms) > (head ? 0.5 : 0.7));
/** Le contenu est-il en haut ? Sinon tirer vers le bas le fait défiler. */
function atTop(el, panel) { for (let n = el; n && n !== panel; n = n.parentElement) if (n.scrollTop > 0 && n.scrollHeight > n.clientHeight + 1) return false; return true; }
function pull(dy: number) {
  const p = D.panel; D.dy = Math.max(0, dy); p.style.transition = 'none'; p.style.transform = `translateY(${D.dy}px)`;
  p.parentElement.style.setProperty('--pull', String(Math.min(0.8, D.dy / Math.max(200, p.offsetHeight)).toFixed(3)));
}
function endPull() {
  if (!D) return; const { panel, dy, t, head, on } = D; D = null; if (!on) return;
  const sheet = panel.parentElement; panel.style.transition = '';
  if (pullDone(dy, performance.now() - t, head)) { buzz(8); panel.style.setProperty('--from', `${dy}px`); panel.style.transform = ''; closeSheetByHand(); if (!sheet.classList.contains('closing')) panel.style.setProperty('--from', '0px'); }
  else panel.style.transform = '';
  sheet.style.removeProperty('--pull');
}

/** Tirer plus loin une rangée déjà au bout, c'est « page précédente » pour le navigateur : la feuille se fermait, ou on quittait l'app. Le geste s'arrête là.
    Moins de 5 px : un appui qui tremble. L'arrêter ferait perdre l'appui sur un iPhone. */
export function rowMove(e: Ev) {
  const t = e.touches[0], dx = t.clientX - SW.x0;
  if (D?.on || e.touches.length !== 1 || !e.cancelable || Math.abs(dx) < 5 || Math.abs(dx) <= Math.abs(t.clientY - SW.y0) || !atRowEnd(e.target.closest?.(ROWS), dx)) return false;
  e.preventDefault(); D = null; return true;
}

if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('touchstart', (e: Ev) => {
    const t = e.touches[0]; if (e.touches.length !== 1) { if (SW.on) letGo(true); SW.ok = SW.on = false; if (D?.on) endPull(); D = null; return; }
    const edge = t.clientX < 14 || t.clientX > (globalThis.innerWidth || 375) - 14;   // le bord de l'écran appartient au téléphone (retour)
    SW.on = false; SW.ok = !edge && swipeAllowed(e.target); Object.assign(SW, { x0: t.clientX, y0: t.clientY, t0: performance.now() });
    // le contenu d'une feuille, quand il est en haut : on peut la tirer de partout
    const panel = e.target.closest?.('#sheet:not(.closing) .sheet-panel'), head = !!e.target.closest?.('.sheet-grip, #sheet-title');
    if (!head) D = panel && !document.body.classList.contains('kb') && !e.target.closest('input, textarea, select, canvas, [data-nodrag]') && atTop(e.target, panel) ? { panel, x: t.clientX, y: t.clientY, t: performance.now(), dy: 0, head: false, on: false } : null;
  }, { passive: true });
  document.addEventListener('touchmove', (e: Ev) => {
    const t = e.touches[0];
    if (SW.ok) {
      const dx = t.clientX - SW.x0, dy = t.clientY - SW.y0;
      if (!SW.on) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { SW.ok = false; return; } if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.5) return; SW.on = true; releasePress(true); }
      follow(dx);
    }
  }, { passive: true });
  // non passif, seulement sur la feuille : le premier mouvement dit si c'est un défilement ou un geste pour fermer
  $('#sheet')?.addEventListener?.('touchmove', (e: Ev) => {
    if (rowMove(e) || !D || D.head) return; const t = e.touches[0], dx = t.clientX - D.x, dy = t.clientY - D.y;
    if (!D.on) { if (Math.abs(dx) + Math.abs(dy) < 5) return; if (dy <= 0 || dy < Math.abs(dx) * 1.3 || !e.cancelable) { D = null; return; } D.on = true; D.y = t.clientY; D.t = performance.now(); releasePress(true); }
    if (e.cancelable) e.preventDefault(); pull(t.clientY - D.y);
  }, { passive: false });
  // dans la page, sur le bloc qui tient la rangée (posé sur la rangée elle-même, Chrome ne laisse pas arrêter le geste) ; sur tout l'écran seulement s'il la tient lui-même, car ça ralentit un peu le défilement
  const view = $('#view'), np = { passive: false }, hook = () => {
    const P = [...view.querySelectorAll(ROWS)].map((r) => r.parentElement); for (const p of P) if (p !== view) p.addEventListener('touchmove', rowMove, np);
    if (P.includes(view)) view.addEventListener('touchmove', rowMove, np); else view.removeEventListener('touchmove', rowMove);
  };
  if (view && typeof MutationObserver === 'function') new MutationObserver(hook).observe(view, { childList: true, subtree: true });
  document.addEventListener('touchend', (e: Ev) => {
    if (D && !D.head) endPull();
    if (!SW.ok) return; SW.ok = false; const was = SW.on; SW.on = false;
    const t = e.changedTouches[0], dx = t.clientX - SW.x0, dy = t.clientY - SW.y0;
    const stop = e.changedTouches.length === 1 && swipeDone(dx, dy, performance.now() - SW.t0) ? stopOf(dx < 0 ? 1 : -1) : null;
    if (was) letGo(!stop); if (!stop) return;
    releasePress(true); buzz(6);
    if (stop.part != null) parts()[stop.part].click();
    else if (subNow() && UI.subUp?.length) subBack();   // v0.10.408 : d'un réglage à la page Réglages, comme « Retour »
    else { go(stop.tab); globalThis.dispatchEvent?.(new Event('forme:nav')); }
  }, { passive: true });
  document.addEventListener('touchcancel', () => { if (SW.on) letGo(true); SW.ok = SW.on = false; if (D && !D.head) endPull(); }, { passive: true });
  // la poignée et le titre : au doigt comme à la souris
  document.addEventListener('pointerdown', (e: Ev) => {
    const head = e.target.closest?.('.sheet-grip, #sheet-title'); if (head) D = { panel: head.closest('.sheet-panel'), x: e.clientX, y: e.clientY, t: performance.now(), dy: 0, head: true, on: true };
  }, { passive: true });
  document.addEventListener('pointermove', (e: Ev) => { if (D?.head) pull(e.clientY - D.y); }, { passive: true });
  document.addEventListener('pointerup', () => { if (D?.head) endPull(); }, { passive: true });
  document.addEventListener('pointercancel', () => { if (D?.head) endPull(); }, { passive: true });
}
