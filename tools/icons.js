// Fabrique les icônes PNG de l'app à partir de la géométrie du logo (la même que icons/icon.svg).
// Aucune dépendance : petit traceur de formes avec lissage, puis encodage PNG (zlib de Node).
// À relancer si le logo change :  node tools/icons.js
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');

const BG = [12, 12, 13], FG = [255, 255, 255];
// Logo sur une grille de 512 : un F en trois barres (bouts ronds) et un point.
const SHAPES = [[124, 110, 68, 292, 34], [214, 110, 174, 68, 34], [214, 200, 118, 68, 34], [320, 334, 68, 68, 34]];   // x, y, largeur, hauteur, rayon
const inRound = (px, py, [x, y, w, h, r]) => {
  if (px < x || py < y || px > x + w || py > y + h) return false;
  const cx = Math.min(Math.max(px, x + r), x + w - r), cy = Math.min(Math.max(py, y + r), y + h - r);
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
};
function render(size, corner) {
  const S = 4, k = 512 / size, px = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let a = 0, f = 0;
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const u = (x + (sx + .5) / S) * k, v = (y + (sy + .5) / S) * k;
      if (!inRound(u, v, [0, 0, 512, 512, corner])) continue;
      a++;
      if (SHAPES.some((s) => inRound(u, v, s))) f++;
    }
    const i = (y * size + x) * 4, n = S * S, t = a ? f / a : 0;
    for (let c = 0; c < 3; c++) px[i + c] = Math.round(BG[c] + (FG[c] - BG[c]) * t);
    px[i + 3] = Math.round((a / n) * 255);
  }
  return px;
}
const crcTable = [...Array(256)].map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4), t = Buffer.from(type), sum = Buffer.alloc(4); len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(Buffer.concat([t, data]))); return Buffer.concat([len, t, data, sum]); };
function png(size, corner) {
  const px = render(size, corner), raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);   // filtre 0 en tête de chaque ligne
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const out = path.join(__dirname, '..', 'icons');
for (const [name, size, corner] of [['icon-192.png', 192, 112], ['icon-512.png', 512, 112], ['icon-maskable-512.png', 512, 0]]) {
  const buf = png(size, corner);
  fs.writeFileSync(path.join(out, name), buf);
  console.log(`${name} : ${size} px, ${buf.length} octets`);
}
