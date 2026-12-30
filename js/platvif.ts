import { calmIn, fxOn, whenCalm } from './fx.ts';
/* Stedy · platvif.ts (v0.10.359) : l'assiette du haut de Nutrition en volume, qui se balance et se tourne au doigt.
   Elle part de l'assiette en images déjà à l'écran (plate.ts, `.pl.vif`) : mêmes aliments, mêmes places ; le volume la recouvre une fois prêt.
   Sans WebGL, animations coupées, téléphone trop lent ou relief introuvable : l'assiette en images reste. Le moteur (corps/plat3d.js) se charge à part. */

interface Couche { k: string; w: number; h: number; cz: number; s: number; x: number; y: number; z: number; vz: number; g: [number, number, number]; b?: 1 }
const SIN = Math.sin(50 * Math.PI / 180), COS = Math.cos(50 * Math.PI / 180), LARGE = 1.36;
let T: any = null, REL: Record<string, number[]> = {}, atlas: ImageData | null = null, st: 'off' | 'wait' | 'on' | 'no' = 'off', key = '', L: Couche[] = [], U = 3, raf = 0, last = 0, t = 0, turn = 0, held: number | null = null, enter = 0, seen = true, io: IntersectionObserver | null = null; const DT: number[] = [];

/** Verres et pots : ronds, ils ne tournent pas. */
const ROND = new Set(['lait', 'jus', 'soda', 'eau', 'vin', 'shake', 'pot', 'potchoco', 'potfruit']);
const pc = (e: HTMLElement, k: 'width' | 'left' | 'top') => parseFloat(e.style[k]) / 100;
/** Les images d'une assiette → des couches en unités d'assiette (10 cm). `g` : où se tient cet ensemble dans la vue, et sa taille. */
export function couches(pl: HTMLElement, rel: Record<string, number[]>, g: [number, number, number] = [0, 0, 1]): Couche[] {
  const bowl = pl.classList.contains('bol'), W = bowl ? 2.4 : 3, H = W * (bowl ? 0.86 : 0.84), vz = bowl ? 0.2 : 0.02, out: Couche[] = [];
  for (const e of pl.children as any as HTMLElement[]) {
    if (e.tagName === 'CANVAS') continue;
    const x = (pc(e, 'left') - 0.5) * W, up = (0.5 - pc(e, 'top')) * H;
    if (e.classList.contains('pl')) { const n = pc(e, 'width') * W; out.push(...couches(e, rel, [g[0] + x * g[2], g[1] + up * g[2], (g[2] * n) / (e.classList.contains('bol') ? 2.4 : 3)])); continue; }
    const k = e.dataset.k || '', r = rel[k]; if (!r) continue;
    const [, , , w, h, cz] = r as [number, number, number, number, number, number];
    if (e.classList.contains('b')) { out.push({ k, w, h, cz, s: 1, x: 0, y: 0, z: 0, vz, g, b: 1 }); continue; }
    const s = (pc(e, 'width') * W) / w;
    if (e.dataset.z == null) { out.push({ k, w, h, cz, s, x: 0, y: 0, z: 0, vz: cz * s, g: [g[0] + x * g[2], g[1] + up * g[2], g[2]], ...(ROND.has(k) ? { b: 1 as const } : {}) }); continue; }   // posé à côté : il tourne sur lui-même
    const z = +e.dataset.z; out.push({ k, w, h, cz, s, x, y: (up - (z + cz * s - vz) * COS) / SIN, z, vz, g });
  }
  return out;
}
const still = () => !fxOn() || matchMedia('(prefers-reduced-motion: reduce)').matches;
function off() { st = 'no'; T?.cv.remove(); T = null; key = ''; document.querySelectorAll('.pl.vif.on').forEach((e) => e.classList.remove('on')); }
async function load() {
  st = 'wait';
  try {
    const [m, r, u] = await Promise.all([import('../corps/plat3d.js'), import('../corps/reliefs.js'), import('../img/relief.webp?url')]);
    const i = new Image(); i.src = u.default; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(i, 0, 0); atlas = x.getImageData(0, 0, c.width, c.height); REL = r.RELIEF as any;
    T = m.table(off); if (!T) { st = 'no'; return; }
    T.cv.className = 'plv'; T.cv.addEventListener('pointerdown', (e: PointerEvent) => { held = e.clientX; try { T.cv.setPointerCapture(e.pointerId); } catch (err) { /* ignoré */ } });
    T.cv.addEventListener('pointermove', (e: PointerEvent) => { if (held == null) return; turn = Math.max(-0.75, Math.min(0.75, turn + (e.clientX - held) * 0.009)); held = e.clientX; });
    for (const n of ['pointerup', 'pointercancel']) T.cv.addEventListener(n, () => { held = null; });
    if (typeof IntersectionObserver === 'function') { io = new IntersectionObserver((E) => { seen = E.at(-1)!.isIntersecting; if (seen) go(); }, { rootMargin: '40px' }); io.observe(T.cv); }
    st = 'on'; placePlat();
  } catch (e) { console.warn('plat en volume', e); st = 'off'; key = ''; tries++; }
}
let tries = 0, pas = 14;
const relief = (k: string) => { const [n, h, max] = REL[k] as number[], w = 80, z = new Float32Array(w * h!), X = (n! % 12) * 80, Y = Math.floor(n! / 12) * 80; for (let j = 0; j < h!; j++) for (let i = 0; i < w; i++) z[j * w + i] = (atlas!.data[((Y + j) * atlas!.width + X + i) * 4]! / 255) * max!; return { w, h, z }; };
/** Après chaque affichage. */
export async function placePlat() {
  if (typeof document === 'undefined' || !document.body?.querySelector) return;
  const pl = document.querySelector<HTMLElement>('#view .pl.vif'); if (!pl || still()) return;
  if (st === 'wait' || st === 'no') return;
  const neuf = st === 'off' || [...pl.querySelectorAll('img')].some((i) => REL[i.dataset.k!] && !T.a(i.dataset.k!));
  if (neuf && calmIn()) { whenCalm(placePlat); return; }   // v0.10.376 : le relief se prépare une fois l'écran arrivé ; l'assiette en images est déjà là
  if (st === 'off') { if (tries < 3) load(); return; }
  if ([...pl.querySelectorAll('img')].some((i) => !REL[i.dataset.k!])) { pl.classList.remove('on'); T.cv.remove(); key = ''; return; }   // un aliment sans relief : l'assiette en images
  const C = couches(pl, REL), k = JSON.stringify(C);
  try { for (const i of pl.querySelectorAll('img')) { const n = i.dataset.k!; if (!REL[n] || T.a(n)) continue; await i.decode(); if (!T) return; T.pose(n, i, relief(n)); } } catch (e) { return; }   // image pas encore là : au prochain affichage
  if (!pl.isConnected || !T) return;
  if (T.cv.parentElement !== pl) pl.append(T.cv);
  if (k !== key) { enter = key ? 1 : 0.6; key = k; t = 0; turn = 0; pas = 14; DT.length = 0; }
  L = C; U = pl.classList.contains('bol') ? 2.4 : 3; paint(); pl.classList.add('on'); go();
}
function paint() {
  const c = T?.cv as HTMLCanvasElement | undefined; if (!c?.clientWidth) return; const r = Math.min(2.5, devicePixelRatio || 1), e = enter ** 3;
  T.dessine(L, U * LARGE, Math.round(c.clientWidth * r), Math.round(c.clientHeight * r), Math.max(-0.62, Math.min(0.62, Math.sin(t * 0.62) * 0.36 + turn - e * 0.6)));
}
const covered = () => { const s = document.querySelector<HTMLElement>('#sheet'); return (!!s && !s.hidden) || !!document.querySelector('#gate:not(.closing), #onboard:not(.closing)'); };
const ok = () => !!T?.cv.isConnected && seen && !document.hidden && !still();
function go() { if (!raf && ok()) { last = 0; raf = requestAnimationFrame(loop); } }
function loop(n: number) {
  raf = 0; if (!ok()) return; raf = requestAnimationFrame(loop); if (n - last < pas) return;
  if (last && t > 2 && DT.push(n - last) >= 60) { const m = DT.sort((a, b) => a - b)[30]!; DT.length = 0; if (m > 90) { off(); return; } if (m > 24) pas = 30; }   // 60 images par seconde ; un téléphone qui ne suit pas : 30 régulières ; trop lent : l'image suffit
  if (calmIn()) { last = 0; return; }
  const d = last ? Math.min(0.05, (n - last) / 1000) : 0; last = n; if (covered()) return;
  t += d; enter = Math.max(0, enter - d * 1.4); if (held == null) turn *= Math.exp(-d * 1.6); paint();
}
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') document.addEventListener('visibilitychange', () => { if (!document.hidden) go(); });
