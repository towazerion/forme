/* v0.10.292 · Barres à choix (Jour / Semaine / Mois, onglets de Progrès et d'Amis…) : la pastille glisse d'un choix à l'autre au lieu de sauter.
   L'écran est refait à chaque choix (innerHTML) : on note où était la pastille avant le geste, on retrouve la même barre après, et une pastille
   de passage fait le trajet sous les libellés, en s'étirant un peu comme une goutte. Rien d'autre ne bouge, et rien ne se fait si l'animation est réduite. */
import { FOLDING, foldHeight } from './ui.ts';
const BARS = '.ptabs, .am-seg, .portion-mode, .unit-seg, .gear-bar, .gear-db, .care-len, .mv-prio, .x-prog .seg';
type Box = { x: number; y: number; w: number; h: number };
type Mark = { cls: string; label: string; nth: number; n: number; i: number; box: Box; sheet: boolean };

const onOf = (bar) => [...bar.children].findIndex((b: any) => b.classList.contains('on'));
const boxIn = (bar, b): Box => { const R = bar.getBoundingClientRect(), r = b.getBoundingClientRect(); return { x: r.left - R.left - bar.clientLeft + bar.scrollLeft, y: r.top - R.top - bar.clientTop, w: r.width, h: r.height }; };
const rootOf = (sheet: boolean): any => (sheet ? document.querySelector('#sheet') : document.querySelector('#onboard:not([hidden])') || document.querySelector('#view'));
const alike = (root, cls: string, label: string): any[] => [...root.querySelectorAll(BARS)].filter((b) => b.className === cls && (b.getAttribute('aria-label') || '') === label);

/** Les étapes du trajet : départ, milieu étiré entre les deux, arrivée. */
export function glideFrames(a: Box, b: Box) {
  const px = (v: number) => `${Math.round(v * 10) / 10}px`, at = (x: number, y: number, w: number, h: number) => ({ transform: `translate(${px(x)}, ${px(y)})`, width: px(w), height: px(h) });
  const left = Math.min(a.x, b.x), right = Math.max(a.x + a.w, b.x + b.w), far = right - left - Math.max(a.w, b.w);
  const w = Math.max(a.w, b.w) + far * 0.35, mid = (a.x + a.w / 2 + b.x + b.w / 2) / 2;
  return [at(a.x, a.y, a.w, a.h), { ...at(Math.max(left, Math.min(right - w, mid - w / 2)), (a.y + b.y) / 2, w, Math.min(a.h, b.h)), offset: 0.42 }, at(b.x, b.y, b.w, b.h)];
}
function markOf(btn): Mark | null {
  const bar = btn?.parentElement; if (!bar?.matches?.(BARS) || btn.classList.contains('on')) return null;
  const i = onOf(bar); if (i < 0) return null;
  const sheet = !!bar.closest('#sheet'), root = rootOf(sheet), label = bar.getAttribute('aria-label') || '';
  return root ? { cls: bar.className, label, nth: alike(root, bar.className, label).indexOf(bar), n: bar.children.length, i, box: boxIn(bar, bar.children[i]), sheet } : null;
}
function glide(m: Mark) {
  const root = rootOf(m.sheet), bar = root && alike(root, m.cls, m.label)[m.nth]; if (!bar || bar.children.length !== m.n) return;
  const i = onOf(bar), on: any = bar.children[i]; if (i < 0 || i === m.i) return;
  const c = getComputedStyle(on), th = document.createElement('i'); th.className = 'glide'; th.setAttribute('aria-hidden', 'true');
  Object.assign(th.style, { background: c.background, borderRadius: c.borderRadius, boxShadow: c.boxShadow });
  const box = boxIn(bar, on); bar.classList.add('gliding'); bar.append(th);
  // v0.10.374 : la pastille de passage s'en va, celle du bouton prend sa place dans la même image. Sans couper la transition, le bouton rallumait son fond en 0,3 s : la pastille clignotait à l'arrivée
  const end = () => { const L: any[] = [...bar.children].filter((x) => x !== th); L.forEach((x) => { x.style.transition = 'none'; }); th.remove(); bar.classList.remove('gliding'); void getComputedStyle(on).backgroundColor; requestAnimationFrame(() => L.forEach((x) => { x.style.transition = ''; })); };
  // Progrès, Amis : le contenu arrive du côté où l'on va
  if (bar.matches('.ptabs, .am-seg')) for (let n: any = bar.nextElementSibling, k = 0; n && k < 6; n = n.nextElementSibling, k++) n.animate?.([{ opacity: 0, transform: `translateX(${i > m.i ? 26 : -26}px)` }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2, .8, .2, 1)' });
  const a = th.animate(glideFrames(m.box, box), { duration: 300, easing: 'cubic-bezier(.3, .9, .3, 1)', fill: 'both' }); a.onfinish = end; a.oncancel = end;
}
if (typeof document.addEventListener === 'function') document.addEventListener('click', (e: any) => {
  const m = markOf(e.target?.closest?.('button')); if (!m || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  requestAnimationFrame(() => glide(m));   // après le geste (l'écran est refait), avant que le téléphone ne dessine : rien ne clignote
}, true);

/* ---------- Les cartes se rangent en douceur ----------
   Un geste retire une ligne, ajoute une carte ou raccourcit un bloc : tout ce qui suivait sautait d'un coup sous le doigt. On note la place de chaque
   bloc avant de redessiner le même écran ; après, ceux qui ont changé de taille y vont en glissant, les autres suivent, et un bloc nouveau apparaît. */
type Spot = { top: number; h: number };
const STATES = new Set(['open', 'shut', 'on', 'sel', 'unfold', 'bump', 'ok', 'done', 'enter', 'pressed']);
/** Les blocs d'un écran, de haut en bas ; une simple enveloppe (div qui contient des cartes) donne ses enfants. */
function blocks(root, deep = 0): any[] {
  return [...(root?.children || [])].flatMap((e: any) => (deep < 3 && !e.matches('.card, .hero, button, .chips') && e.querySelector(':scope > .card, :scope > div > .card') ? blocks(e, deep + 1) : [e]));
}
/** Un nom stable pour chaque bloc : ses classes (sans les états), ce qu'il désigne, son titre, et son rang parmi ses pareils. */
function named(root): [string, any][] {
  const seen = new Map<string, number>();
  return blocks(root).map((e) => {
    const k = [e.tagName, [...e.classList].filter((c: any) => !STATES.has(c)).sort().join('.'), e.dataset?.k || e.dataset?.id || '', (e.querySelector?.('h2, h3')?.textContent || '').slice(0, 24)].join('|');
    const n = seen.get(k) || 0; seen.set(k, n + 1); return [`${k}|${n}`, e];
  });
}
/** Ce que chaque bloc doit faire : `h` = sa hauteur d'avant (elle change), `dy` = d'où il glisse, `fresh` = il vient d'arriver. */
export function settlePlan(before: Map<string, Spot>, after: [string, Spot][]) {
  let grow = 0; const out: { k: string; h?: number; dy?: number; fresh?: boolean }[] = [];
  for (const [k, s] of after) {
    const o = before.get(k); if (!o) { out.push({ k, fresh: true }); continue; }
    const dy = Math.round(o.top - (s.top - grow)), h = Math.abs(o.h - s.h) >= 3 ? o.h : undefined; if (h != null) grow += s.h - o.h;
    if (h != null || Math.abs(dy) > 2) out.push({ k, ...(h != null ? { h } : {}), ...(Math.abs(dy) > 2 ? { dy } : {}) });
  }
  return out;
}
const still = () => typeof document.querySelector !== 'function' || document.hidden === true || matchMedia('(prefers-reduced-motion: reduce)').matches;
const spot = (e): Spot => { const r = e.getBoundingClientRect(); return { top: r.top, h: r.height }; };
/** Avant de redessiner : la place de chaque bloc. */
export const settleFrom = (v): Map<string, Spot> | null => (FOLDING || still() ? null : new Map(named(v).map(([k, e]) => [k, spot(e)] as [string, Spot])));
/** Après. Plus de la moitié des blocs nouveaux : c'est un autre écran, on ne bouge rien. */
export function settle(v, before: Map<string, Spot> | null) {
  if (!before?.size) return;
  const L = named(v), el = new Map(L), plan = settlePlan(before, L.map(([k, e]) => [k, spot(e)])); if (plan.filter((p) => p.fresh).length * 2 > L.length) return;
  const seen = (y: number, h: number) => y < innerHeight + 80 && y + h > -80;
  for (const p of plan) {
    const e = el.get(p.k), s = spot(e), o = before.get(p.k); if (typeof e.animate !== 'function' || !(seen(s.top, s.h) || (o && seen(o.top, o.h)))) continue;
    if (p.fresh) { e.animate([{ opacity: 0, transform: 'scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 60, easing: 'ease-out', fill: 'backwards' }); continue; }
    if (p.h != null && e.matches('.card, .set-g')) foldHeight(e, p.h);
    if (p.dy) e.animate([{ transform: `translateY(${p.dy}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2, .8, .2, 1)' });
  }
}

/* ---------- La feuille change de taille en douceur ----------
   Une feuille en remplace une autre, une liste s'allonge : le haut de la feuille sautait sous le doigt. Elle glisse jusqu'à sa nouvelle taille.
   Pas pendant la saisie (la liste change à chaque lettre), ni quand on la tire, s'ouvre ou se ferme. */
export const sizeGlides = (h0: number, h1: number, s: { hidden: boolean; closing: boolean; opening: boolean; pulled: boolean; typing: boolean }) => h0 > 0 && Math.abs(h1 - h0) >= 8 && !s.hidden && !s.closing && !s.opening && !s.pulled && !s.typing;
if (typeof ResizeObserver === 'function' && typeof document.querySelector === 'function') {
  const sheet: any = document.querySelector('#sheet'), panel: any = sheet?.querySelector?.('.sheet-panel'); let h0 = 0, busy = false, since = 0;
  if (panel?.animate) new ResizeObserver(() => {
    const h1 = panel.offsetHeight; if (busy) return; if (!h1) { h0 = 0; return; }
    if (!h0) since = performance.now();
    const go = sizeGlides(h0, h1, { hidden: sheet.hidden, closing: sheet.classList.contains('closing'), opening: performance.now() - since < 420, pulled: !!panel.style.transform, typing: /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '') || document.body.classList.contains('kb') });
    const from = h0; h0 = h1; if (!go || still()) return;
    busy = true; const a = panel.animate([{ height: `${from}px` }, { height: `${h1}px` }], { duration: Math.round(Math.min(380, 200 + Math.abs(h1 - from) * 0.3)), easing: 'cubic-bezier(.2, .8, .2, 1)' });
    sheet.querySelector('#sheet-body')?.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
    const end = () => { busy = false; h0 = panel.offsetHeight; }; a.onfinish = end; a.oncancel = end;
  }).observe(panel);
}
