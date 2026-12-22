/* Forme · ean.ts : lecture d'un code-barres de produit (EAN-13, EAN-8, UPC-A) sans l'aide du navigateur.
   v0.10.201 · Safari (iPhone), Firefox et beaucoup d'ordinateurs n'ont pas BarcodeDetector : le scanner y était inutilisable.
   L'image est coupée par des lignes, dans plusieurs sens ; chaque ligne devient une suite de barres et d'espaces, comparée aux
   dessins des chiffres. Tout se passe sur le téléphone. Un code n'est rendu que si sa clé de contrôle est juste et qu'au moins
   deux lignes le lisent pareil. */

export interface Gray { d: Uint8Array | Uint8ClampedArray; w: number; h: number }

/** Largeurs (en modules) d'un chiffre du côté gauche, parité impaire ; le côté droit a les mêmes, la parité paire les a à l'envers. */
const DIGITS = [[3, 2, 1, 1], [2, 2, 2, 1], [2, 1, 2, 2], [1, 4, 1, 1], [1, 1, 3, 2], [1, 2, 3, 1], [1, 1, 1, 4], [1, 3, 1, 2], [1, 2, 1, 3], [3, 1, 1, 2]];
/** Premier chiffre d'un EAN-13, caché dans les parités des six chiffres de gauche (1 = paire). */
const FIRST = ['000000', '001011', '001101', '001110', '010011', '011001', '011100', '010101', '010110', '011010'];

export function eanCheck(code: string) {
  const d = code.split('').map(Number), check = d.pop();
  return (10 - (d.reverse().reduce((s, n, i) => s + n * (i % 2 ? 1 : 3), 0) % 10)) % 10 === check;
}

/** Une ligne de gris → largeurs des bandes, claire puis sombre en alternance (bords placés entre deux pixels). */
function runsOf(v: Float32Array, win: number): number[] {
  const n = v.length, B = Math.max(4, win >> 1), nb = Math.ceil(n / B), lo = new Float32Array(nb), hi = new Float32Array(nb);
  for (let b = 0; b < nb; b++) {
    let a = 255, z = 0;
    for (let i = b * B; i < Math.min(n, (b + 1) * B); i++) { if (v[i] < a) a = v[i]; if (v[i] > z) z = v[i]; }
    lo[b] = a; hi[b] = z;
  }
  const out: number[] = [];
  let dark = false, last = 0;
  let prev = 1;
  for (let i = 0; i < n; i++) {
    const b = (i / B) | 0;
    let a = 255, z = 0;
    for (let j = Math.max(0, b - 1); j <= Math.min(nb - 1, b + 1); j++) { if (lo[j] < a) a = lo[j]; if (hi[j] > z) z = hi[j]; }
    // presque pas de contraste : c'est du fond, pas une barre
    const cur = z - a < 24 ? 1 : v[i] - (a + z) / 2;
    if ((cur < 0) !== dark) {
      const at = i === 0 ? 0 : i - (Math.abs(cur) / (Math.abs(cur) + Math.abs(prev) || 1));
      out.push(at - last); last = at; dark = !dark;
    }
    prev = cur;
  }
  out.push(n - last);
  return out;   // indices pairs : clair ; impairs : sombre
}

/** Le chiffre le plus proche de quatre bandes ; err : écart total en modules (0 = parfait). */
function digitOf(r: number[], i: number, fix: number, darkFirst: boolean, both: boolean) {
  // fix : les barres paraissent plus larges (encre, flou) que les espaces : on corrige avec l'écart mesuré sur les gardes
  const q = [0, 1, 2, 3].map((k) => r[i + k] + ((k % 2 === 0) === darkFirst ? -fix : fix));
  const sum = q[0] + q[1] + q[2] + q[3];
  let best = -1, even = 0, err = 99, second = 99;
  for (let n = 0; n < 10; n++) for (let e = 0; e < (both ? 2 : 1); e++) {
    const p = DIGITS[n];
    let s = 0;
    for (let k = 0; k < 4; k++) s += Math.abs((q[k] * 7) / sum - p[e ? 3 - k : k]);
    if (s < err) { second = err; err = s; best = n; even = e; } else if (s < second) second = s;
  }
  return { n: best, even, err, clear: second - err, sum };
}

/** Un code qui commence à la bande sombre i, ou null. half : chiffres par moitié (6 pour EAN-13, 4 pour EAN-8). */
function readAt(r: number[], i: number, half: number): string | null {
  const count = 3 + half * 4 + 5 + half * 4 + 3;
  if (i + count > r.length) return null;
  let total = 0;
  for (let k = 0; k < count; k++) total += r[i + k];
  const m = total / (half * 14 + 11);
  if (m < 0.9) return null;
  const mid = i + 3 + half * 4, end = mid + 5 + half * 4;
  // gardes : une bande = un module ; marge claire autour (au moins 3 modules, 7 demandés par la norme)
  const guards = [i, i + 1, i + 2, mid, mid + 1, mid + 2, mid + 3, mid + 4, end, end + 1, end + 2];
  for (const g of guards) if (r[g] < m * 0.3 || r[g] > m * 1.9) return null;
  if (r[i - 1] < m * 3 || (end + 3 < r.length && r[end + 3] < m * 3)) return null;
  let dk = 0, lt = 0, nd = 0, nl = 0;
  for (const g of guards) if (g % 2) { dk += r[g]; nd++; } else { lt += r[g]; nl++; }
  const fix = Math.max(-m * 0.6, Math.min(m * 0.6, (dk / nd - lt / nl) / 2));
  let code = '', par = '', err = 0;
  for (let side = 0; side < 2; side++) for (let k = 0; k < half; k++) {
    const d = digitOf(r, (side ? mid + 5 : i + 3) + k * 4, fix, !!side, !side && half === 6);
    if (d.err > 1.9 || d.sum < m * 5 || d.sum > m * 9) return null;
    code += d.n; err += d.err; if (!side) par += d.even;
  }
  if (err > half * 2 * 1.1) return null;
  if (half === 6) { const f = FIRST.indexOf(par); if (f < 0) return null; code = f + code; }
  return eanCheck(code) ? code : null;
}

/** Les codes lus sur une ligne de gris (dans les deux sens). */
export function readLine(v: Float32Array): string | null {
  for (const win of [v.length / 60, v.length / 24, v.length / 9]) {
    const r = runsOf(v, Math.max(8, Math.round(win)));
    if (r.length < 44) continue;
    // à l'envers : la même suite retournée, en gardant « clair » sur les indices pairs
    const back = r.slice().reverse(); if (r.length % 2 === 0) back.unshift(0.001);
    for (const x of [r, back]) for (let i = 1; i < x.length - 42; i += 2) {
      const c = readAt(x, i, 6) || readAt(x, i, 4);
      if (c) return c;
    }
  }
  return null;
}

/** Cherche un code dans l'image. angles : sens des lignes, en degrés ; lines : nombre de lignes par sens. */
export function decodeEAN(g: Gray, angles = [0, 90], lines = 25): string | null {
  const votes = new Map<string, number>();
  for (const deg of angles) {
    const a = (deg * Math.PI) / 180, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
    const reach = (Math.abs(nx) * g.w + Math.abs(ny) * g.h) / 2;
    for (let l = 0; l < lines; l++) {
      // du centre vers les bords : le code est presque toujours visé au milieu
      const off = ((l % 2 ? 1 : -1) * Math.ceil(l / 2) * reach * 1.8) / lines;
      const v = sample(g, g.w / 2 + nx * off, g.h / 2 + ny * off, ux, uy, nx, ny);
      if (!v) continue;
      const c = readLine(v);
      if (!c) continue;
      const n = (votes.get(c) || 0) + 1;
      if (n >= 2) return c;
      votes.set(c, n);
    }
  }
  return null;
}
/** Une ligne à travers l'image, moyenne de trois lignes voisines (moins de grain). */
function sample(g: Gray, cx: number, cy: number, ux: number, uy: number, nx: number, ny: number): Float32Array | null {
  let t0 = -1e9, t1 = 1e9;
  for (const [c, u, max] of [[cx, ux, g.w - 1], [cy, uy, g.h - 1]]) {
    if (Math.abs(u) < 1e-6) { if (c < 0 || c > max) return null; continue; }
    const p = (0 - c) / u, q = (max - c) / u;
    t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
  }
  const n = Math.floor(t1 - t0);
  if (n < 90) return null;
  const v = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = cx + ux * (t0 + i), y = cy + uy * (t0 + i);
    let s = 0;
    for (let k = -1; k <= 1; k++) s += bilinear(g, x + nx * k * 1.5, y + ny * k * 1.5);
    v[i] = s / 3;
  }
  return v;
}
function bilinear(g: Gray, x: number, y: number) {
  x = Math.max(0, Math.min(g.w - 1.001, x)); y = Math.max(0, Math.min(g.h - 1.001, y));
  const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, i = yi * g.w + xi;
  return (g.d[i] * (1 - fx) + g.d[i + 1] * fx) * (1 - fy) + (g.d[i + g.w] * (1 - fx) + g.d[i + g.w + 1] * fx) * fy;
}

/* ---------- Côté navigateur ---------- */
let cv: HTMLCanvasElement | null = null;
/** Image, vidéo ou canevas → niveaux de gris, ramené à « max » pixels de large au plus. */
function grayOf(src: any, max: number): Gray | null {
  const W = src.videoWidth || src.naturalWidth || src.width, H = src.videoHeight || src.naturalHeight || src.height;
  if (!W || !H) return null;
  const k = Math.min(1, max / Math.max(W, H)), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
  cv = cv || document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h);
  cx.drawImage(src, 0, 0, w, h);
  const p = cx.getImageData(0, 0, w, h).data, d = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < d.length; i++, j += 4) d[i] = (p[j] * 77 + p[j + 1] * 150 + p[j + 2] * 29) >> 8;
  return { d, w, h };
}
/** Même mode d'emploi que BarcodeDetector : detect(image) → [{ rawValue }]. */
export const ownDetector = {
  own: true,
  async detect(src: any) { const g = grayOf(src, 1600), c = g && decodeEAN(g, [0, 90, -10, 10], 15); return c ? [{ rawValue: c }] : []; },
  /** Une photo : plus de temps, donc plus de sens et plusieurs tailles. */
  async detectPhoto(src: any) {
    for (const max of [1400, 900, 2600]) {
      const g = grayOf(src, max), c = g && decodeEAN(g, [0, 90, -12, 12, 78, 102, -25, 25, 65, 115, -45, 45], 41);
      if (c) return [{ rawValue: c }];
    }
    return [];
  },
};
