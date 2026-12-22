/* Forme · qr.ts : QR code dessiné par l'app elle-même (aucune dépendance, aucun service en ligne).
   Norme ISO/IEC 18004 : mode octets, correction d'erreurs de niveau L, versions 1 à 20 (jusqu'à ~850 caractères).
   Sert à montrer un défi ou un résumé à un ami qui le scanne avec son téléphone.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */
import { tr } from './i18n.ts';

// Par version (1 à 20), au niveau L : octets de correction par bloc, et nombre de blocs.
export const QR_ECC = [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28];
export const QR_BLOCKS = [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8];
export const QR_MAX = 20;
/** Nombre de cases qui portent des données (hors repères) pour une version. */
export function qrRawBits(v) {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
  return r;
}
export const qrDataBytes = (v) => Math.floor(qrRawBits(v) / 8) - QR_ECC[v - 1] * QR_BLOCKS[v - 1];
/** Centres des petits repères d'alignement. */
export function qrAlign(v) {
  if (v === 1) return [];
  const n = Math.floor(v / 7) + 2, step = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, out = [6];
  for (let pos = v * 4 + 10; out.length < n; pos -= step) out.splice(1, 0, pos);
  return out;
}

/* Correction d'erreurs Reed-Solomon, dans le corps fini GF(256) de polynôme 0x11D. */
export function gfMul(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; }
  return z;
}
export function rsRemainder(data, degree) {
  const div = Array(degree).fill(0); div[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) { div[j] = gfMul(div[j], root); if (j + 1 < degree) div[j] ^= div[j + 1]; }
    root = gfMul(root, 2);
  }
  const res = Array(degree).fill(0);
  for (const b of data) { const f = b ^ res.shift(); res.push(0); div.forEach((c, i) => { res[i] ^= gfMul(c, f); }); }
  return res;
}
/** Les 15 bits de format (niveau L + numéro de masque), protégés par un code BCH. */
export function qrFormatBits(mask) {
  const d = (1 << 3) | mask;
  let rem = d;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((d << 10) | rem) ^ 0x5412;
}
export const QR_MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
  (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];
/** Note un masque : moins il y a de longues lignes, de pavés unis et de déséquilibre noir/blanc, plus il se lit bien. */
export function qrPenalty(M) {
  const n = M.length;
  let p = 0, dark = 0;
  for (let a = 0; a < n; a++) for (const line of [M[a], M.map((r) => r[a])]) {
    let run = 1;
    for (let i = 1; i <= n; i++) { if (i < n && line[i] === line[i - 1]) run++; else { if (run >= 5) p += run - 2; run = 1; } }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    dark += M[y][x];
    if (x + 1 < n && y + 1 < n && M[y][x] === M[y][x + 1] && M[y][x] === M[y + 1][x] && M[y][x] === M[y + 1][x + 1]) p += 3;
  }
  return p + 10 * Math.floor(Math.abs((dark * 100) / (n * n) - 50) / 5);
}

/** Matrice du QR code (1 = case noire), ou null si le texte est trop long. */
export function qrMatrix(text) {
  const bytes = [...new TextEncoder().encode(String(text))];
  const need = (v) => 4 + (v < 10 ? 8 : 16) + bytes.length * 8;
  let ver = 1;
  while (ver <= QR_MAX && need(ver) > qrDataBytes(ver) * 8) ver++;
  if (ver > QR_MAX) return null;
  // 1. les données : mode « octets », longueur, octets, fin, puis remplissage
  const cap = qrDataBytes(ver) * 8, bits = [];
  const push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  push(4, 4); push(bytes.length, ver < 10 ? 8 : 16); bytes.forEach((b) => push(b, 8));
  push(0, Math.min(4, cap - bits.length)); push(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) push(pad, 8);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  // 2. découpage en blocs, correction d'erreurs de chaque bloc, puis entrelacement
  const nb = QR_BLOCKS[ver - 1], ecl = QR_ECC[ver - 1], raw = Math.floor(qrRawBits(ver) / 8), nShort = nb - (raw % nb), shortLen = Math.floor(raw / nb);
  const blocks = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const dat = data.slice(k, k + shortLen - ecl + (i < nShort ? 0 : 1));
    k += dat.length;
    const ecc = rsRemainder(dat, ecl);
    if (i < nShort) dat.push(0);
    blocks.push(dat.concat(ecc));
  }
  const all = [];
  for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== shortLen - ecl || j >= nShort) all.push(b[i]); });
  // 3. les repères : lignes de synchronisation, trois grands carrés, petits carrés d'alignement, version
  const n = ver * 4 + 17, M = [...Array(n)].map(() => Array(n).fill(0)), F = [...Array(n)].map(() => Array(n).fill(false));
  const set = (x, y, v) => { M[y][x] = v ? 1 : 0; F[y][x] = true; };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
    if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, d !== 2 && d !== 4);
  }
  const al = qrAlign(ver), na = al.length;
  al.forEach((cx, i) => al.forEach((cy, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) return;   // place prise par les grands carrés
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));
  if (ver >= 7) {
    let rem = ver;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const vb = (ver << 12) | rem;
    for (let i = 0; i < 18; i++) { const b = (vb >>> i) & 1, a = n - 11 + (i % 3), c = Math.floor(i / 3); set(a, c, b); set(c, a, b); }
  }
  const format = (mask) => {
    const fb = qrFormatBits(mask), bit = (i) => (fb >>> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
    set(8, n - 8, 1);
  };
  format(0);   // réserve les cases du format avant de poser les données
  // 4. les données, en zigzag de bas en haut à partir du coin en bas à droite
  let k = 0;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < n; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - v : v;
      if (!F[y][x] && k < all.length * 8) { M[y][x] = (all[k >>> 3] >>> (7 - (k & 7))) & 1; k++; }
    }
  }
  // 5. le masque : on garde celui qui donne le motif le plus lisible
  const apply = (m) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!F[y][x] && QR_MASKS[m](x, y) === 0) M[y][x] ^= 1; };
  let best = 0, bestP = Infinity;
  for (let m = 0; m < 8; m++) { apply(m); format(m); const p = qrPenalty(M); if (p < bestP) { bestP = p; best = m; } apply(m); }
  apply(best); format(best);
  return M;
}

/** QR code en SVG : toujours noir sur blanc (même en thème sombre), avec sa marge blanche réglementaire. */
export function qrSvg(text) {
  const M = qrMatrix(text);
  if (!M) return '';
  const n = M.length;
  let d = '';
  M.forEach((row, y) => row.forEach((v, x) => { if (v) d += `M${x} ${y}h1v1h-1z`; }));
  return `<svg class="qr" viewBox="-4 -4 ${n + 8} ${n + 8}" role="img" aria-label="${tr('QR code du lien')}" shape-rendering="crispEdges"><rect x="-4" y="-4" width="${n + 8}" height="${n + 8}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

/** QR code dessiné sur un canvas 2D (cartes à partager) : carré de côté s, marge blanche de 2 modules (la carte autour est claire). */
export function drawQR(g, text, x, y, s, dark = '#000', light = '#fff') {
  const M = qrMatrix(text);
  if (!M) return false;
  // v0.10.172 : modules entiers d'au moins 3 px (sinon illisible sur une photo de la carte : pas de QR, le lien reste écrit)
  const k = Math.floor(s / (M.length + 4));
  if (k < 3) return false;
  const o = Math.floor((s - k * (M.length + 4)) / 2);
  g.fillStyle = light; g.fillRect(x, y, s, s);
  g.fillStyle = dark;
  M.forEach((row, j) => row.forEach((v, i) => { if (v) g.fillRect(x + o + (i + 2) * k, y + o + (j + 2) * k, k, k); }));
  return true;
}
