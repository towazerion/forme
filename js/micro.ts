/* Stedy · micro.ts (v0.10.403) : les petits mouvements qui manquaient, tous au même endroit.
   Une feuille en remplace une autre : la suite arrive du côté où l'on va, et revient de l'autre au retour. Un filtre, « Voir plus », un mois, un jour : la liste
   arrive au lieu d'apparaître. Un − ou un + pousse son chiffre. Un bravo, un favori : son dessin répond. Un bloc à déplier s'ouvre et se ferme en hauteur.
   Un lecteur plein écran s'efface au lieu de disparaître. Seulement `transform` et `opacity` (la hauteur pour les blocs à déplier), 0,3 s au plus, rien ne retarde
   l'appui ; rien du tout si les animations sont réduites. */
import { $ } from './core.ts';
import { glisse } from './fx.ts';

const OUT = 'cubic-bezier(.2, .8, .2, 1)';
const calm = () => typeof document.querySelector !== 'function' || typeof Element === 'undefined' || typeof Element.prototype?.animate !== 'function' || document.hidden === true || matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- D'une feuille à l'autre ---------- */
/** Le chemin des feuilles : une feuille déjà traversée, c'est un retour. Rend le sens (0 : la même feuille, ou la première). */
export function sheetWay(trail: string[], title: string): -1 | 0 | 1 {
  if (!trail.length) { trail.push(title); return 0; }
  if (trail.at(-1) === title) return 0;
  const i = trail.lastIndexOf(title); if (i >= 0) { trail.length = i + 1; return -1; }
  trail.push(title); return 1;
}
const TRAIL: string[] = [];
function sheetMoved() {
  const s = $('#sheet'); if (!s || s.hidden || s.classList?.contains('closing')) { TRAIL.length = 0; return; }
  const t = $('#sheet-title'), way = sheetWay(TRAIL, t?.querySelector?.('.nu-when') ? 'nu-when' : t?.textContent || '');   // le titre d'un repas est son moment, qui change sans changer de feuille
  if (!way || calm()) return;
  glisse(280); from($('#sheet-body'), way * 30, 0, 280, 0, 0.25); from(t, way * 14, 0, 280, 0, 0.25);   // jamais tout à fait vide : une feuille blanche, même un instant, clignote
}
const from = (e: any, x: number, y: number, ms: number, delay = 0, o = 0) => e?.animate?.([{ opacity: o, transform: `translate(${x}px, ${y}px)` }, { opacity: 1, transform: 'none' }], { duration: ms, delay, easing: OUT, fill: 'backwards' });

/* ---------- Ce qui change dans la même feuille ou le même écran ---------- */
/** Bouton → ce qu'il refait. `d` : la suite arrive de côté (jour, mois) ; sinon, les lignes visibles montent l'une après l'autre. */
const LISTS: Record<string, string> = { 'ex-filt': '#ex-list', 'ex-eq': '#ex-list', 'rc-f': '#rc-list', 'train-g': '#tr-grid', 'lf-slot': '#sheet-body', 'lf-again': '#sheet-body', 'wm-new': '.wm-list', 'cp-all': '#sheet-body .food-list, #sheet-body .tiles', 'act-all': '.act-grid', 'pk-tab': '#pk-list', 'meal-tab': '#meal-list' };
const SIDES: Record<string, string> = { 'bm-go': '#sheet-body', 'wm-day': '.wm-list' };
const kidsOf = (box: Element): Element[] => { let b = box; while (b.children.length === 1 && b.firstElementChild!.children.length > 1) b = b.firstElementChild!; return [...b.children]; };
/** Les lignes que l'on voit, douze au plus : une liste de mille exercices ne coûte pas plus cher qu'une petite. */
function cascade(box: Element | null) {
  if (!box) return; let n = 0;
  for (const e of kidsOf(box)) { const r = e.getBoundingClientRect(); if (!r.height || r.bottom < 0) continue; if (r.top > innerHeight || n >= 12) break; if (!e.matches('.go-stick, .chips')) from(e, 0, 10, 240, n++ * 18, 0.2); }
}
/** Le même bouton, une fois l'écran refait. */
const again = (el: HTMLElement): HTMLElement | null => {
  if (el.isConnected) return el;
  const q = Object.entries(el.dataset).filter(([k]) => ['action', 'k', 'i', 'id', 'f', 'v'].includes(k)).map(([k, v]) => `[data-${k}="${CSS.escape(v || '')}"]`).join('') + (el.dataset.d && Math.abs(+el.dataset.d) >= 0 ? `[data-d="${CSS.escape(el.dataset.d)}"]` : '');
  return document.querySelector<HTMLElement>(q);
};
/** Le chiffre entre − et +, à côté du bouton touché. */
const valueOf = (b: HTMLElement | null, d: number): HTMLElement | null => { const v = (d < 0 ? b?.nextElementSibling : b?.previousElementSibling) as HTMLElement | null; return v && !v.matches('button') && !v.querySelector('button') ? v : null; };
const read = (v: HTMLElement | null) => (v ? (v.matches('input') ? v as HTMLInputElement : v.querySelector('input'))?.value ?? v.textContent : null);
const lit = (b: HTMLElement | null) => b?.getAttribute('aria-pressed') === 'true';

function after(el: HTMLElement, d: number, was: string | null, on: boolean, side: number) {
  const a = el.dataset.action || '', sheet = $('#sheet');
  if (LISTS[a] != null) cascade(document.querySelector(LISTS[a]));
  else if (SIDES[a] && side) from(document.querySelector(SIDES[a]), side * 26, 0, 260, 0, 0.25);
  if (a === 'cl-icon' || a === 'cl-color') document.querySelector('#sheet-body .gl-em')?.animate([{ transform: 'scale(.86)' }, { transform: 'scale(1.07)', offset: 0.55 }, { transform: 'none' }], { duration: 340, easing: OUT });   // le club que l'on compose change sous les yeux
  const b = again(el); if (!b || (b.closest('#sheet') && sheet?.classList.contains('closing'))) return;
  if (d && was != null) { const v = valueOf(b, d), now = read(v); if (v && now !== was) v.animate([{ opacity: 0.35, transform: `translateY(${d > 0 ? 7 : -7}px)` }, { opacity: 1, transform: 'none' }], { duration: 170, easing: OUT }); }
  if (!on && lit(b) && !b.matches('.chip, .seg *, .ptabs *, .am-seg *')) b.querySelector('.ic, .o3, img')?.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.28)', offset: 0.5 }, { transform: 'none' }], { duration: 360, easing: OUT });
}

/* ---------- Un bloc à déplier (details) : sa hauteur suit ---------- */
function foldDetails(s: Element, ev: Event) {
  const D = s.parentElement as HTMLDetailsElement; if (!D || D.tagName !== 'DETAILS' || D.closest('#sheet')) return;   // dans une feuille, c'est la feuille qui glisse (glide.ts)
  const h0 = D.offsetHeight, go = (h1: number, end?: () => void) => {
    if (Math.abs(h1 - h0) < 4) { end?.(); return; }
    const a = D.animate([{ height: `${h0}px`, overflow: 'hidden' }, { height: `${h1}px`, overflow: 'hidden' }], { duration: Math.round(Math.min(380, 200 + Math.abs(h1 - h0) * 0.3)), easing: OUT }); a.onfinish = a.oncancel = () => end?.();
  };
  if (!D.open) { requestAnimationFrame(() => { if (D.open) go(D.offsetHeight); }); return; }
  if (D.dataset.shut) { ev.preventDefault(); return; }
  // fermer : on mesure fermé, on rouvre le temps du trajet
  ev.preventDefault(); D.open = false; const h1 = D.offsetHeight; D.open = true; D.dataset.shut = '1';
  go(h1, () => { D.open = false; delete D.dataset.shut; });
}

/* ---------- « Voir les n autres » ---------- */
/** Des lignes déjà là, cachées jusqu'ici : elles arrivent l'une après l'autre. */
export function reveal(list: Element[]) { if (!calm()) list.slice(0, 12).forEach((e, i) => from(e, 0, -8, 260, i * 22)); }

/* ---------- Quitter un plein écran ---------- */
/** Il s'efface en un quart de seconde ; dessous, l'écran répond déjà. Ses noms partent tout de suite : un autre lecteur peut s'ouvrir. */
export function fadeAway(el: any) {
  if (!el) return; if (calm() || !el.animate || !el.isConnected) { el.remove?.(); return; }
  el.removeAttribute('id'); el.querySelectorAll('[id]').forEach((e: Element) => e.removeAttribute('id')); el.querySelectorAll('[data-action]').forEach((e: Element) => e.removeAttribute('data-action'));
  el.inert = true; el.setAttribute('aria-hidden', 'true'); el.style.pointerEvents = 'none';
  const a = el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.97)' }], { duration: 220, easing: 'ease-out', fill: 'forwards' }); a.onfinish = a.oncancel = () => el.remove();
}

if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  globalThis.addEventListener?.('forme:sheet', sheetMoved);
  document.addEventListener('click', (ev: any) => {
    const el: HTMLElement | null = ev.target?.closest?.('[data-action]'); if (!el || calm()) return;
    const a = el.dataset.action!, n = +(el.dataset.d || 0), step = Number.isFinite(n) && Math.abs(n) < 1e5 ? n : 0, v = step && !el.closest('.s3') ? valueOf(el, step) : null;
    const was = read(v), on = lit(el); if (LISTS[a] == null && !SIDES[a] && !a.startsWith('cl-') && was == null && !el.hasAttribute('aria-pressed')) return;
    const mates = a === 'wm-day' ? [...document.querySelectorAll(`[data-action="${a}"]`)] : [], side = mates.length ? Math.sign(mates.indexOf(el) - mates.findIndex((x) => x.classList.contains('on'))) : Math.sign(step);
    requestAnimationFrame(() => after(el, step, was, on, side));   // après le geste (l'écran est refait), avant que le téléphone ne dessine
  }, true);
  document.addEventListener('click', (ev: any) => { const s = ev.target?.closest?.('summary'); if (s && !ev.defaultPrevented && !calm()) foldDetails(s, ev); });
}

/* ---------- Ouvrir un club, en revenir ---------- */
/** La ligne du club s'agrandit jusqu'à devenir le haut de sa page, son objet vole de l'une à l'autre, et la suite monte. Au retour, l'objet regagne sa ligne.
    Ouvert d'ailleurs (accueil, fil, rendez-vous), sans ligne d'où partir : la page glisse comme les autres. */
export function clubMove(id: string | null, go: (anim: 'fwd' | 'back' | null) => void, left: string | null = null) {
  if (calm()) { go(null); return; }
  const row = (k: string | null) => (k ? document.querySelector<HTMLElement>(`#view .cl-row[data-id="${CSS.escape(k)}"]`) : null), art = (e: Element | null) => e?.querySelector('.cv-ph, .o3') || null, box = (e: Element | null) => e?.getBoundingClientRect();
  const r0 = row(id), a0 = id ? box(r0?.querySelector('.cl-em') || null) : box(art(document.querySelector('#view .cv.full'))), was = box(r0), pic = (id ? r0 : document.querySelector('#view .cv.full'))?.querySelector('.o3 img')?.cloneNode() as HTMLElement | undefined;
  if (id && !was) { go('fwd'); return; }
  glisse(420); go(null); glisse(420);
  const view = $('#view'), fly = (e: Element | null, a: DOMRect | undefined) => {
    const b = box(e); if (!e || !a || !b?.width) return;
    const o = e.matches('.o3') ? e : e.querySelector('.o3'); if (pic && o && !o.firstElementChild) o.append(pic);   // l'objet n'est dessiné à sa taille qu'une fois l'écran posé (objets.ts) : d'ici là, l'image d'avant fait le voyage
    e.animate([{ transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.height / b.height})` }, { transform: 'none' }], { duration: 380, easing: OUT });
  };
  if (id) {
    const c = view?.querySelector('.cv.full') as HTMLElement | null, b = box(c); if (!c || !b || !was) return;
    const low = Math.max(0, was.bottom - b.bottom), cut = `inset(${Math.max(0, was.top - b.top - low)}px ${Math.max(0, b.right - was.right)}px ${Math.max(0, b.bottom + low - was.bottom)}px ${Math.max(0, was.left - b.left)}px round 24px)`;
    c.animate([{ clipPath: cut, transform: `translateY(${low}px)` }, { clipPath: 'inset(0px 0px 0px 0px round 0px 0px 30px 30px)', transform: 'none' }], { duration: 380, easing: OUT });
    fly(art(c), a0); [...c.children].filter((e) => e !== art(c)).forEach((e, i) => from(e, 0, 8, 260, 110 + i * 25));
    let n = 0; for (let e = c.nextElementSibling; e && n < 8; e = e.nextElementSibling) from(e, 0, 22, 340, 90 + n++ * 35);
    return;
  }
  if (!row(left)) { from(view, -30, 0, 280); return; }
  fly(row(left)!.querySelector('.cl-em'), a0); let n = 0; for (const e of [...(view?.children || [])].slice(0, 10)) if (!e.contains(row(left))) from(e, 0, -10, 280, n++ * 20);
}
