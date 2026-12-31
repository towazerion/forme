/* Stedy · objets.ts (v0.10.336) : les objets 3D des séances (corps/objets.js), sur l'accueil et dans Entraînement.
   Un seul contexte WebGL pour tous : l'objet de la séance du jour bouge doucement et se tourne au doigt ; les autres sont des images, faites une fois puis gardées.
   Le moteur se charge à part. Sans WebGL, ou s'il manque (hors ligne, première ouverture) : une icône à la place, jamais un trou. */
import { S, catalogOf } from './core.ts';
import { trackOf } from './cardio.ts';
import { calmIn, fxOn, picOf, whenCalm } from './fx.ts';
import { ic } from './ui.ts';

/** Objet → icône de secours. */
export const OBJETS: Record<string, string> = { barre: 'dumbbell', banc: 'dumbbell', poulie: 'dumbbell', halteres: 'dumbbell', kettle: 'dumbbell', velo: 'bike', course: 'steps', tapisroulant: 'steps', mobilite: 'waves', barrefixe: 'target', maison: 'home', corde: 'zap', disques: 'dumbbell', chrono: 'clock', ballon: 'activity', gourde: 'moon', pdej: 'sun', dej: 'food', snack: 'heart', diner: 'moon', fini: 'check', marmite: 'food', courses: 'check', menu: 'calendar', cloche: 'bulb', flamme: 'flame', banane: 'food', yaourt: 'food', brique: 'food', oeufs: 'food', wrap: 'food', tasse: 'food', shaker: 'food', noix: 'food', pain: 'food', biscuit: 'food', fromage: 'food', pizza: 'food' };
const FAM: Record<string, string[]> = { b: ['barre', 'disques'], d: ['banc', 'halteres'], m: ['poulie'], c: ['kettle'], w: ['barrefixe', 'mobilite'], g: ['barrefixe', 'mobilite'], e: ['maison'] };
const ACT: Record<string, string> = { walk: 'course', run: 'course', bike: 'velo', ellip: 'velo', row: 'poulie', rope: 'corde' };
/** Le matériel qui compte le plus dans une séance d'abord : ses deux premiers exercices pèsent double. */
function ranked(t: any): string[] {
  const n: Record<string, number> = {};
  (t.exercises || []).forEach((x: any, i: number) => { const e = catalogOf(x.name)?.equip; if (e && FAM[e]) n[e] = (n[e] || 0) + (i < 2 ? 2 : 1); });
  const L = Object.keys(n).sort((a, b) => n[b]! - n[a]!); return [...L.map((e) => FAM[e]![0]!), ...L.flatMap((e) => FAM[e]!.slice(1))];
}
/** L'objet d'une séance. Deux séances du programme n'ont pas le même tant qu'il reste du choix dans leur matériel : on les reconnaît d'un coup d'œil. */
export function objetOf(t: any, list?: any): string {   // list : les séances d'un brouillon (présentation)
  const L: any[] = Array.isArray(list) && list.includes(t) ? list : S.templates;
  if (!t) return 'disques';
  if (t.cardio) return ACT[trackOf(t.cardio.track)?.act] || 'course';
  if (t.emergency) return 'chrono';
  const used = new Set<string>();
  for (const x of L) { if (x.cardio || x.emergency) continue; const R = ranked(x), o = R.find((k) => !used.has(k)) || R[0] || 'disques'; if (x.id === t.id) return o; used.add(o); }
  return ranked(t)[0] || 'disques';
}

/** off : pas encore demandé · wait : en chargement · on : prêt · no : impossible ici. */
export const O3: { st: 'off' | 'wait' | 'on' | 'no'; tries: number; slow: boolean } = { st: 'off', tries: 0, slow: false };
/** L'emplacement d'un objet. `live` : il bouge et se tourne au doigt (un seul par écran). */
export const obj3 = (k: string, cls = '') => `<span class="o3 ${cls}${O3.st === 'no' ? ' flat' : ''}" data-o3="${k}" aria-hidden="true">${O3.st === 'no' ? ic(OBJETS[k] || 'dumbbell') : ''}</span>`;
let A: any = null, live: HTMLCanvasElement | null = null, raf = 0, last = 0, t = 0, turn = 0, enter = 0, key = '', seen = true, wait = 0, io: IntersectionObserver | null = null;
let pas = 14;
let first = true;
const IMG = new Map<string, string>(), NEUF = new Set<string>(), DT: number[] = [];
const dark = () => document.documentElement.classList.contains('dark');
/** Couleur vive de l'objet : celle de l'écran. */
const tint = (el: Element) => { const c = getComputedStyle(el).getPropertyValue('--a1').trim(), m = /^rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)/.exec(c); return m ? '#' + [1, 2, 3].map((i) => (+m[i]!).toString(16).padStart(2, '0')).join('') : /^#[0-9a-f]{6}$/i.test(c) ? c : '#2f6bff'; };   // « --a1 » est une couleur déclarée : le navigateur la rend en rgb()
const still = () => O3.slow || !fxOn() || matchMedia('(prefers-reduced-motion: reduce)').matches;
const all = () => document.querySelectorAll<HTMLElement>('[data-o3]');
function fail(e?: any) {
  if (e) console.warn('objets 3D', e);
  O3.st = 'no'; A = null; live?.remove(); live = null; key = '';
  all().forEach((s) => { s.classList.add('flat'); s.innerHTML = ic(OBJETS[s.dataset.o3!] || 'dumbbell'); });
}
async function load() {
  O3.st = 'wait';
  try {
    const m = await import('../corps/objets.js'); A = m.atelier(720, () => { fail(); if (O3.tries++ < 2) setTimeout(() => { O3.st = 'off'; placeObjets(); }, 1500); });
    if (!A) throw new Error('pas de WebGL'); O3.st = 'on'; placeObjets();
  } catch (e) { const net = !/WebGL/i.test(String((e as any)?.message)) && O3.tries++ < 3; fail(e); if (net) setTimeout(() => { O3.st = 'off'; placeObjets(); }, 20000); }
}
/** Après chaque affichage, et quand le thème change. */
export function placeObjets() {
  if (typeof document === 'undefined' || !document.body?.querySelector) return;
  const L = all(); if (!L.length) return;
  if (O3.st === 'off') { if (calmIn()) { whenCalm(placeObjets); return; } load(); return; }
  if (O3.st !== 'on') return;
  const big = document.querySelector<HTMLElement>('[data-o3].live');
  if (big) placeLive(big);
  next();
}
const imgKey = (s: HTMLElement) => `${s.dataset.o3}|${dark()}|${tint(s)}|${s.clientWidth}x${s.clientHeight}`;
const oBusy = new Set<string>();
/** Les petits : ceux déjà faits se posent tout de suite ; les autres se dessinent un par un, une fois l'écran arrivé (v0.10.376). */
function next() {
  if (!A) return; let todo = false;
  const W = [...all()].filter((s) => !s.classList.contains('live') && s.clientWidth).map((s) => [s, imgKey(s)] as const);   // tout mesurer, puis tout poser : une seule mise en page
  for (const [s, k] of W) {
    if (s.dataset.done === k) continue;
    const u = IMG.get(k); if (!u) { if (!oBusy.has(k)) todo = true; continue; }
    s.dataset.done = k; s.classList.remove('flat'); s.innerHTML = `<img src="${u}" alt=""${NEUF.delete(k) ? ' class="in"' : ''}>`;
  }
  if (todo && !wait) { wait = 1; whenCalm(() => { wait = 0; drawOne(); next(); }); }
}
function drawOne() {
  if (!A) return;
  for (const s of all()) {
    if (s.classList.contains('live') || !s.clientWidth) continue;
    const k = imgKey(s); if (IMG.has(k) || oBusy.has(k)) continue;
    const c = document.createElement('canvas'), r = Math.min(2.5, devicePixelRatio || 1); c.width = Math.round(s.clientWidth * r); c.height = Math.round(s.clientHeight * r); draw(c, s, 0, 0);
    oBusy.add(k); picOf(c, 0.92, (u) => { oBusy.delete(k); IMG.set(k, u); NEUF.add(k); next(); }); return;
  }
}
function draw(c: HTMLCanvasElement, s: HTMLElement, at: number, r: number) { A.S.dark = dark(); A.S.color = tint(s); A.dessine(c, s.dataset.o3, at, r); }
/** v0.10.380 · L'objet seul, sans fond, pour une carte à partager ; null si la 3D n'est pas là. */
export async function objShot(k: string, hex = '#2f6bff', px = 720): Promise<HTMLCanvasElement | null> {
  if (O3.st === 'off') load();
  for (let i = 0; i < 80 && O3.st === 'wait'; i++) await new Promise((r) => setTimeout(r, 100));
  if (O3.st !== 'on' || !A) return null;
  const c = document.createElement('canvas'); c.width = c.height = px; A.S.dark = true; A.S.color = hex; A.dessine(c, k, 0, 0); if (live?.isConnected) paint();
  return c;
}
function placeLive(s: HTMLElement) {
  if (!live) {
    live = document.createElement('canvas'); let x: number | null = null; const c = live;
    c.addEventListener('pointerdown', (e) => { x = e.clientX; try { c.setPointerCapture(e.pointerId); } catch (err) { /* ignoré */ } });
    c.addEventListener('pointermove', (e) => { if (x == null) return; turn -= (e.clientX - x) * 0.012; x = e.clientX; paint(); });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { x = null; });
    if (typeof IntersectionObserver === 'function') { io = new IntersectionObserver((E) => { seen = E.at(-1)!.isIntersecting; if (seen) go(); }, { rootMargin: '40px' }); io.observe(c); }
  }
  s.classList.remove('flat');
  if (live.parentElement !== s) { live.classList.remove('in'); s.replaceChildren(live); s.classList.add('on'); }
  if (key !== s.dataset.o3) { key = s.dataset.o3!; turn = 0; enter = still() || first ? 0 : 1; const fondu = !still(); first = false; t = 0; pas = 14; DT.length = 0; live.classList.remove('in'); if (fondu) { void live.offsetWidth; live.classList.add('in'); } }
  paint(); go();
}
function paint() {
  const s = live?.parentElement; if (!live || !s || !A) return;
  const r = Math.min(O3.slow ? 1.25 : 2, devicePixelRatio || 1, 720 / Math.max(1, s.clientWidth)), w = Math.round(s.clientWidth * r), h = Math.round(s.clientHeight * r); if (!w || !h) return;
  if (live.width !== w || live.height !== h) { live.width = w; live.height = h; }
  draw(live, s, t, turn - 1.1 * enter ** 3);
}
const covered = () => { const s = document.querySelector<HTMLElement>('#sheet'); return (!!s && !s.hidden) || !!document.querySelector('#gate:not(.closing), #onboard:not(.closing)'); };
const ok = () => !!live?.isConnected && seen && !document.hidden && O3.st === 'on' && !still();
function go() { if (!raf && ok()) { last = 0; raf = requestAnimationFrame(loop); } }
function loop(n: number) {
  raf = 0; if (!ok()) return; raf = requestAnimationFrame(loop);
  if (wait || calmIn()) { last = 0; return; }   // v0.10.359 : les petits se dessinent d'abord ; le grand part ensuite, sans à-coup
  if (n - last < pas) return;   // 60 images par seconde ; un téléphone qui ne suit pas en fait 30, régulières
  if (last && t > 2 && DT.push(n - last) >= 60) { const m = DT.sort((a, b) => a - b)[30]!; DT.length = 0; if (m > 80) { O3.slow = true; enter = 0; paint(); return; } if (m > 24) pas = 30; }
  const d = last ? Math.min(0.05, (n - last) / 1000) : 0; last = n; if (covered()) return;
  t += d; enter = Math.max(0, enter - d * 1.5); paint();
}
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) go(); });
  globalThis.addEventListener?.('resize', () => placeObjets());
  if (typeof MutationObserver === 'function' && document.documentElement) { let was = document.documentElement.className; new MutationObserver(() => { if (was !== document.documentElement.className) { was = document.documentElement.className; requestAnimationFrame(placeObjets); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); }
}
