import { LOC, getLang, pl, tr } from './i18n.ts';
import { loadImg } from './cardsLazy.ts';
import { cloudCache, cloudState, cloudUser } from './cloud.ts';
import { clubColor, clubLink, clubObj } from './clubs.ts';
import { $, distV, dk, DU, esc, fmtDate, fromKey, groupOf, kg, S, save, hm, topW, catalogOf } from './core.ts';
import { shot3d, musHex, has3d } from './demo3d.ts';
import { inviteLink } from './friends.ts';
import { AURA_SCREEN, FX, auraOf, fxOn, objOf } from './fx.ts';
import { LV_NAMES, levelForFriends } from './level.ts';
import { DOUBT, madePub } from './made.ts';
import { objShot, objetOf } from './objets.ts';
import { hideOf, sessionLink } from './guest.ts';
import { drawQR } from './qr.ts';
import { RANK_TIERS, emblemSrc } from './rank.ts';
import { streak, loadTxt } from './session.ts';
import { SHARE, fitText, logoImage, monthFacts, roundRect, slug, tonsParts, yearFacts } from './share.ts';
import { appUrl, chGoal, chVal, challengeLink, challengeState, openShareLink, myShown } from './social.ts';
import { sessionSets, sessionVolume } from './stats.ts';
import { ic, showSheet, toast } from './ui.ts';

/* Stedy · cards.ts : les cartes à partager (séance, défi, moments de fierté) : sur ta photo (chiffres ou bandeau,
   9:16 ou 4:5), story, carré, ou sticker transparent (séance). Style de l'app : nuit, aurore aux couleurs des muscles, objet en verre,
   panneaux en verre dépoli, logo. Un QR code et le lien d'invitation en bas (désactivables).
   Rien ne part tant que l'utilisateur ne choisit pas lui-même où partager ; la photo reste sur le téléphone. */

export const CARD_FMTS = { photo: { w: 1080, h: 1920, label: 'Photo' }, story: { w: 1080, h: 1920, label: 'Story' }, square: { w: 1080, h: 1080, label: 'Carré' }, sticker: { w: 1080, h: 1080, label: 'Sticker' } };   // libellés traduits à l'affichage
// v0.9.85 · sur ta photo : deux styles, deux formats (story 9:16, post 4:5)
export const PHOTO_STYLES = { chiffres: 'Chiffres', bandeau: 'Bandeau' };
export const PHOTO_RATIOS = { story: { h: 1920, label: '9:16' }, post: { h: 1350, label: '4:5' } };
const F = (w, px) => `${w} ${px}px Inter, system-ui, sans-serif`;
const rgba = (hex, a) => { const h = hex.replace('#', ''); return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`; };
export { loadImg };
const shortUrl = (u) => String(u || '').replace(/^https?:\/\//, '').split('#')[0].replace(/\/$/, '');

/* ---------- l'objet en verre, rendu une fois hors écran puis copié (un contexte WebGL éphémère) ---------- */
const GLASS = new Map<string, any>();
export async function glassShot(cols, shape) {
  const key = `${cols.join()}|${shape}`;
  if (GLASS.has(key)) return GLASS.get(key);
  if (!FX.ok || !fxOn()) return null;
  const cv = document.createElement('canvas'), d = Math.min(devicePixelRatio || 1, 1.75), css = Math.round(1000 / d);
  cv.style.cssText = `position:fixed;left:-${css + 40}px;top:0;width:${css}px;height:${css}px;pointer-events:none`;
  document.body.appendChild(cv);
  let out = null;
  try {
    const fx = FX.glass(cv, { colors: cols.slice(0, 2), dark: true, shape, spin: 0 });
    if (fx) {
      fx.frame(1 / 60);
      out = document.createElement('canvas'); out.width = cv.width; out.height = cv.height;
      out.getContext('2d').drawImage(cv, 0, 0);
    }
  } catch (e) { out = null; }
  (cv.getContext('webgl') as any)?.getExtension('WEBGL_lose_context')?.loseContext();
  cv.remove();
  if (out) GLASS.set(key, out);
  return out;
}

/* ---------- briques de dessin ---------- */
function paintBg(g, W, H, cols) {
  g.fillStyle = '#0b0a12'; g.fillRect(0, 0, W, H);
  const glow = (x, y, r, col, a) => { const h = g.createRadialGradient(x, y, 0, x, y, r); h.addColorStop(0, rgba(col, a)); h.addColorStop(1, rgba(col, 0)); g.fillStyle = h; g.fillRect(0, 0, W, H); };
  glow(W * 0.9, H * 0.1, Math.max(W, H) * 0.62, cols[0], 0.62);
  glow(W * 0.02, H * 0.95, Math.max(W, H) * 0.6, cols[1], 0.5);
  glow(W * 0.45, H * 0.55, W * 0.7, cols[2] || cols[0], 0.14);
  const v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(5,4,10,0)'); v.addColorStop(0.55, 'rgba(5,4,10,.15)'); v.addColorStop(1, 'rgba(5,4,10,.55)');
  g.fillStyle = v; g.fillRect(0, 0, W, H);
}
/** Panneau en verre dépoli : ce qui est dessous, flouté (réduction puis agrandissement), voile clair, reflet, liseré. */
function frost(c, g, x, y, w, h, r, tint = 0.08) {
  const k = 1 / 16, sw = Math.max(2, Math.round(w * k)), sh = Math.max(2, Math.round(h * k));
  const t = document.createElement('canvas'); t.width = sw; t.height = sh;
  const tg = t.getContext('2d'); tg.imageSmoothingEnabled = true; tg.imageSmoothingQuality = 'high';
  tg.drawImage(c, Math.max(0, x), Math.max(0, y), Math.min(w, c.width - x), Math.min(h, c.height - y), 0, 0, sw, sh);
  g.save(); roundRect(g, x, y, w, h, r); g.clip();
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(t, 0, 0, sw, sh, x, y, w, h);
  g.fillStyle = `rgba(255,255,255,${tint})`; g.fillRect(x, y, w, h);
  const hl = g.createLinearGradient(0, y, 0, y + h); hl.addColorStop(0, 'rgba(255,255,255,.12)'); hl.addColorStop(0.45, 'rgba(255,255,255,0)');
  g.fillStyle = hl; g.fillRect(x, y, w, h);
  g.restore();
  const bd = g.createLinearGradient(x, y, x + w, y + h);
  bd.addColorStop(0, 'rgba(255,255,255,.42)'); bd.addColorStop(0.5, 'rgba(255,255,255,.10)'); bd.addColorStop(1, 'rgba(255,255,255,.24)');
  roundRect(g, x + 1, y + 1, w - 2, h - 2, r - 1); g.strokeStyle = bd; g.lineWidth = 2; g.stroke();
}
async function brand(g, x, y, s = 76) {
  const L = await logoImage();
  if (L) { g.save(); roundRect(g, x, y, s, s, s * 0.27); g.clip(); g.drawImage(L, x, y, s, s); g.restore(); }
  g.fillStyle = '#fff'; g.font = F(800, Math.round(s * 0.56)); g.fillText('Stedy', x + (L ? s + 18 : 0), y + s * 0.7);
}
/** Pastille en verre (date, objectif…), alignée à droite sur x. */
function pillRight(c, g, xr, y, txt, h = 64) {
  g.font = F(700, Math.round(h * 0.44)); const w = g.measureText(txt).width + h * 0.9;
  frost(c, g, xr - w, y, w, h, h / 2, 0.1);
  g.fillStyle = '#fff'; g.fillText(txt, xr - w + h * 0.45, y + h * 0.64);
}
/** Coupe un titre en 2 lignes au plus (la dernière avec « … » si besoin). */
function wrap(g, t, max, lines = 2) {
  const words = String(t).split(/\s+/), out = [];
  let cur = '';
  for (const w of words) {
    const n = cur ? `${cur} ${w}` : w;
    if (g.measureText(n).width <= max || !cur) cur = n; else { out.push(cur); cur = w; }
  }
  if (cur) out.push(cur);
  if (out.length > lines) { const keep = out.slice(0, lines); keep[lines - 1] = fitText(g, `${keep[lines - 1]} ${out.slice(lines).join(' ')}`, max); return keep; }
  return out.map((l) => fitText(g, l, max));
}
/** Chiffres dans un panneau : [valeur, unité, libellé]. */
function statsPanel(c, g, x, y, w, h, stats) {
  frost(c, g, x, y, w, h, 40);
  const cw = w / stats.length, big = Math.round(h * (stats.length > 3 ? 0.36 : 0.42));
  stats.forEach(([v, u, l], i) => {
    const cx = x + i * cw + cw / 2;
    if (i) { g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x + i * cw, y + h * 0.24, 2, h * 0.52); }
    g.font = F(800, big); const vw = g.measureText(v).width;
    g.font = F(700, Math.round(big * 0.42)); const uw = u ? g.measureText(u).width + 6 : 0;
    const x0 = cx - (vw + uw) / 2;
    g.fillStyle = '#fff'; g.font = F(800, big); g.fillText(v, x0, y + h * 0.56);
    if (u) { g.font = F(700, Math.round(big * 0.42)); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(u, x0 + vw + 6, y + h * 0.56); }
    g.font = F(600, Math.round(h * 0.15)); g.fillStyle = 'rgba(255,255,255,.66)';
    const lw = g.measureText(l).width; g.fillText(l, cx - lw / 2, y + h * 0.82);
  });
}
/** Pilule dorée (record, défi réussi). */
function goldPill(g, x, y, w, h, txt) {
  const gr = g.createLinearGradient(x, y, x + w, y); gr.addColorStop(0, '#ffd56b'); gr.addColorStop(1, '#ff9a2e');
  g.fillStyle = gr; roundRect(g, x, y, w, h, h / 2); g.fill();
  g.fillStyle = '#3d2500'; g.font = F(800, Math.round(h * 0.42)); g.fillText(fitText(g, txt, w - h), x + h * 0.5, y + h * 0.64);
}
/** Petites pastilles côte à côte : [{img?, txt}] → largeur utilisée. */
function chips(c, g, x, y, h, items, maxW) {
  let cx = x;
  for (const it of items) {
    g.font = F(700, Math.round(h * 0.42));
    const iw = it.img ? h * 0.78 : 0, w = g.measureText(it.txt).width + h * 0.8 + (iw ? iw + 10 : 0);
    if (cx + w > x + maxW) break;
    frost(c, g, cx, y, w, h, h / 2, 0.1);
    if (it.img) g.drawImage(it.img, cx + h * 0.32, y + (h - iw) / 2, iw, iw);
    g.fillStyle = '#fff'; g.fillText(it.txt, cx + h * 0.4 + (iw ? iw + 10 : 0), y + h * 0.64);
    cx += w + 14;
  }
}
/** Pied de carte : QR code + invitation, dans un panneau. Sans lien : la signature seule. */
function inviteFoot(c, g, x, y, w, h, link) {
  if (!link) {
    g.fillStyle = 'rgba(255,255,255,.9)'; g.font = F(800, 40); g.fillText('Stedy', x, y + h - 30);
    const fw = g.measureText('Stedy').width; g.fillStyle = 'rgba(255,255,255,.55)'; g.font = F(600, 28); g.fillText(tr('· ton coach de salle'), x + fw + 14, y + h - 32);
    return;
  }
  frost(c, g, x, y, w, h, 40, 0.1);
  const q = h - 44;
  g.fillStyle = '#fff'; roundRect(g, x + 22, y + 22, q, q, 22); g.fill();
  const ok = drawQR(g, link.url, x + 30, y + 30, q - 16, '#121018', '#fff');
  const tx = x + 22 + (ok ? q + 28 : 6), tw = x + w - 26 - tx;
  g.fillStyle = '#fff'; g.font = F(800, Math.round(h * 0.2)); g.fillText(fitText(g, link.title, tw), tx, y + h * 0.4);
  g.fillStyle = 'rgba(255,255,255,.7)'; g.font = F(600, Math.round(h * 0.13)); g.fillText(fitText(g, link.sub, tw), tx, y + h * 0.6);
  g.fillStyle = 'rgba(255,255,255,.5)'; g.font = F(600, Math.round(h * 0.115)); g.fillText(fitText(g, link.small, tw), tx, y + h * 0.8);
}
/** Dessine l'objet ou l'image d'art (carré de côté s, coin haut-gauche x, y). */
function drawArt(g, art, x, y, s) { if (art) g.drawImage(art, x, y, s, s); }
/* ---------- v0.9.85 · sur ta photo, et le sticker transparent ---------- */
const cap = (t) => String(t || '').charAt(0).toUpperCase() + String(t || '').slice(1);
function cover(g, W, H, img) {
  g.fillStyle = '#0b0a12'; g.fillRect(0, 0, W, H);
  if (img) { const k = Math.max(W / img.width, H / img.height), w = img.width * k, h = img.height * k; g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h); }
  const top = g.createLinearGradient(0, 0, 0, 260); top.addColorStop(0, 'rgba(0,0,0,.38)'); top.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = top; g.fillRect(0, 0, W, 260);
}
/** Lien en petit, sans panneau : « Rejoins-moi sur Stedy · forme… ». */
function linkLine(g, x, y, w, link) {
  if (!link) return;
  g.fillStyle = 'rgba(255,255,255,.8)'; g.font = F(650, 28); g.fillText(fitText(g, `${link.title} · ${link.small}`, w), x, y);
}
async function drawPhoto(c, g, W, H, m, photo, style = 'chiffres') {
  const P = 64, IW = W - 2 * P, stats = (m.stats || []).slice(0, 3), post = H < 1600;
  cover(g, W, H, photo);
  await brand(g, P, P, 60);
  if (m.date) pillRight(c, g, W - P, P, m.date, 58);
  if (style === 'bandeau') {
    // panneau en verre dépoli, teinté sombre pour rester lisible sur une photo claire
    const ph = 300 + (m.gold ? 70 : 0) + (m.link ? 50 : 0), y0 = H - P - ph;
    frost(c, g, P, y0, IW, ph, 44, 0.04);
    g.save(); roundRect(g, P, y0, IW, ph, 44); g.clip(); g.fillStyle = 'rgba(10,8,18,.42)'; g.fillRect(P, y0, IW, ph); g.restore();
    const x = P + 44, w = IW - 88;
    g.fillStyle = 'rgba(255,255,255,.72)'; g.font = F(700, 28); g.fillText(fitText(g, (m.eyebrow || '').toUpperCase(), w), x, y0 + 64);
    g.fillStyle = '#fff'; g.font = F(850, 62); g.fillText(fitText(g, m.title, w), x, y0 + 134);
    g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x, y0 + 168, w, 2);
    const cw = w / Math.max(1, stats.length);
    stats.forEach(([v, u, l], i) => {
      const sx = x + i * cw;
      g.fillStyle = 'rgba(255,255,255,.66)'; g.font = F(600, 28); g.fillText(cap(l), sx, y0 + 216);
      g.fillStyle = '#fff'; g.font = F(800, 66); g.fillText(v, sx, y0 + 274);
      if (u) { const vw = g.measureText(v).width; g.font = F(700, 32); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(u, sx + vw + 8, y0 + 274); }
    });
    let y = y0 + 300;
    if (m.gold) { g.fillStyle = '#ffd56b'; g.font = F(750, 32); g.fillText(fitText(g, m.gold, w), x, y + 40); y += 70; }
    linkLine(g, x, y + 30, w, m.link);
    return c;
  }
  // chiffres posés sur la photo, un voile léger en bas
  const v0 = H * (post ? 0.42 : 0.5), bot = g.createLinearGradient(0, v0, 0, H);
  bot.addColorStop(0, 'rgba(0,0,0,0)'); bot.addColorStop(1, 'rgba(0,0,0,.62)'); g.fillStyle = bot; g.fillRect(0, v0, W, H - v0);
  g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 18;
  let y = H - P;
  if (m.link) { linkLine(g, P, y, IW, m.link); y -= 66; }
  const cw = IW / Math.max(1, stats.length);
  stats.forEach(([v, u, l], i) => {
    const x = P + i * cw;
    g.fillStyle = '#fff'; g.font = F(800, 88); g.fillText(v, x, y);
    if (u) { const vw = g.measureText(v).width; g.font = F(700, 40); g.fillText(u, x + vw + 8, y); }
    g.fillStyle = 'rgba(255,255,255,.82)'; g.font = F(600, 30); g.fillText(cap(l), x, y - 100);
  });
  y -= 160;
  g.shadowBlur = 0;
  if (m.gold) { g.font = F(800, 27); const gw = Math.min(IW, g.measureText(m.gold).width + 64); goldPill(g, P, y - 60, gw, 60, m.gold); y -= 92; }
  g.shadowBlur = 18;
  g.font = F(850, 88); const lines = wrap(g, m.title, IW, 2);
  for (let i = lines.length - 1; i >= 0; i--) { g.fillStyle = '#fff'; g.fillText(lines[i], P, y); y -= 92; }
  g.fillStyle = 'rgba(255,255,255,.86)'; g.font = F(700, 30); g.fillText(fitText(g, (m.eyebrow || '').toUpperCase(), IW), P, y + 8);
  g.restore();
  return c;
}
/** Sticker : fond transparent, à poser sur sa propre photo dans Instagram (copier, coller). */
async function drawSticker(c, g, W, H, m) {
  const stats = (m.stats || []).slice(0, 3), cx = W / 2;
  g.clearRect(0, 0, W, H);
  g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 22; g.textAlign = 'center';
  let y = 150 + (3 - stats.length) * 90;
  const L = await logoImage(), s = 64;
  g.font = F(800, 40); const bw = (L ? s + 16 : 0) + g.measureText('Stedy').width, bx = cx - bw / 2;
  if (L) { g.save(); g.shadowBlur = 0; roundRect(g, bx, y - 50, s, s, 18); g.clip(); g.drawImage(L, bx, y - 50, s, s); g.restore(); }
  g.textAlign = 'left'; g.fillStyle = '#fff'; g.fillText('Stedy', bx + (L ? s + 16 : 0), y - 4); g.textAlign = 'center';
  y += 100;
  g.font = F(800, 56); g.fillText(fitText(g, m.title, W - 160), cx, y);
  y += 60;
  for (const [v, u, l] of stats) {
    y += 62; g.fillStyle = 'rgba(255,255,255,.88)'; g.font = F(650, 34); g.fillText(cap(l), cx, y);
    y += 118; g.fillStyle = '#fff'; g.font = F(850, 116); g.fillText(`${v}${u ? ` ${u}` : ''}`, cx, y);
    y += 12;
  }
  if (m.gold) { y += 74; g.fillStyle = '#ffd56b'; g.font = F(800, 36); g.fillText(fitText(g, m.gold, W - 160), cx, y); }
  g.restore();
  return c;
}

/* ---------- v0.10.380 · la séance et la semaine d'un club : une scène, le mannequin ou l'objet en grand ---------- */
const mix = (a, b, t) => { const v = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), x = v(a), y = v(b); return `rgb(${x.map((n, i) => Math.round(n * t + y[i] * (1 - t))).join(',')})`; };
async function drawScene(c, g, W, H, m) {
  const sq = H < 1300, P = 72, IW = W - 2 * P, bg = g.createRadialGradient(W * (sq ? 0.68 : 0.5), H * 0.34, 0, W * (sq ? 0.68 : 0.5), H * 0.34, H * (sq ? 0.75 : 0.62));
  bg.addColorStop(0, mix(m.hue, '#1a1c28', 0.66)); bg.addColorStop(1, '#0f1018'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const s = sq ? 610 : m.obj ? 860 : 1120; g.drawImage(m.scene || m.art, sq ? W - s - 30 : (W - s) / 2, sq ? 112 : m.obj ? 300 : 170, s, s);
  const veil = g.createLinearGradient(0, H * 0.45, 0, H); veil.addColorStop(0, 'rgba(15,16,24,0)'); veil.addColorStop(sq ? 0.45 : 0.5, 'rgba(15,16,24,.78)'); veil.addColorStop(1, 'rgba(15,16,24,.94)'); g.fillStyle = veil; g.fillRect(0, H * 0.45, W, H * 0.55);
  await brand(g, P, P, sq ? 64 : 76);
  if (m.date) { g.fillStyle = 'rgba(255,255,255,.82)'; g.font = F(650, 38); g.fillText(m.date, W - P - g.measureText(m.date).width, P + (sq ? 46 : 52)); }
  let y = H - P;
  if (m.link) { const h = sq ? 180 : 220; inviteFoot(c, g, P - 12, y - h, IW + 24, h, m.link); y -= h + 44; }
  else if (m.club) {
    const e = 96, x = P, gr = g.createRadialGradient(x + e * 0.6, y - e * 0.75, 0, x + e * 0.6, y - e * 0.75, e); gr.addColorStop(0, m.club.c[0]); gr.addColorStop(1, m.club.c[1]);
    g.fillStyle = gr; roundRect(g, x, y - e, e, e, 28); g.fill(); if (m.club.img) g.drawImage(m.club.img, x + 6, y - e + 6, e - 12, e - 12);
    g.fillStyle = '#fff'; g.font = F(700, 42); g.fillText(fitText(g, m.club.n, IW - e - 28), x + e + 28, y - e / 2 + 15);
    y -= e + 36; g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(P, y, IW, 2); y -= 48;
  }
  // les chiffres : une colonne chacun, le libellé raccourci plutôt que de toucher le voisin
  const S3 = m.stats.slice(0, 3), cw = IW / S3.length;
  S3.forEach(([v, u, l], i) => {
    const x = P + i * cw; g.fillStyle = 'rgba(255,255,255,.78)'; g.font = F(600, 34); g.fillText(fitText(g, l, cw - 18), x, y);
    g.fillStyle = '#fff'; g.font = F(800, 76); g.fillText(v, x, y - 48); if (u) { const vw = g.measureText(v).width; g.font = F(750, 44); g.fillText(fitText(g, u, cw - vw - 26), x + vw + 10, y - 48); }
  });
  y -= sq ? 158 : 176;
  let fs = sq ? 84 : 104; g.font = F(850, fs); let L = wrap(g, m.title, IW, 9); if (L.length > 2) { fs = sq ? 64 : 80; g.font = F(850, fs); L = wrap(g, m.title, IW, 2); }
  for (let i = L.length - 1; i >= 0; i--) { g.fillStyle = '#fff'; g.fillText(L[i], P, y); y -= fs + 6; }
  if (m.gold) { const h = 78; g.font = F(750, 38); const t = fitText(g, m.gold, IW - 60), w = g.measureText(t).width + 60; y -= sq ? 0 : 6; g.fillStyle = 'rgba(0,0,0,.5)'; roundRect(g, P, y - h + 22, w, h, h / 2); g.fill(); g.fillStyle = '#ffd36b'; g.fillText(t, P + 30, y + 10); }
  return c;
}
/* ---------- mise en page commune : un « contenu » décrit la carte, le format décide de la disposition ---------- */
/* contenu : { cols, art (canvas ou image), eyebrow, title, date, stats, gold, chips, panel(c,g,x,y,w) → hauteur, link } */
export async function drawCard(fmt, m, photo = null, o: any = {}) {
  const W = (CARD_FMTS[fmt] || CARD_FMTS.story).w, H = fmt === 'photo' ? PHOTO_RATIOS[o.ratio]?.h || 1920 : (CARD_FMTS[fmt] || CARD_FMTS.story).h;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  try { await document.fonts?.load?.('800 40px Inter'); } catch (e) { /* police système */ }
  const P = 64, IW = W - 2 * P;
  if (fmt === 'photo') return drawPhoto(c, g, W, H, m, photo, o.style);
  if (fmt === 'sticker') return drawSticker(c, g, W, H, m);
  if (m.hue && (m.scene || m.art)) return drawScene(c, g, W, H, m);
  paintBg(g, W, H, m.cols);
  if (fmt === 'square') {
    drawArt(g, m.art, W - 700, -60, 780);
    await brand(g, P, P, 68);
    let y = H - P - (m.link ? 200 : 64);
    inviteFoot(c, g, P, y, IW, m.link ? 200 : 64, m.link);
    y -= 24;
    if (m.panel) y -= m.panel(c, g, P, y, IW, 1, true); else { y -= 176;   // v0.10.38 : h0 = 1, panneau compact (le carré n'a que 1080 px)
     statsPanel(c, g, P, y, IW, 176, m.stats); }
    y -= 36;
    if (m.gold) { goldPill(g, P, y - 72, Math.min(IW, 720), 72, m.gold); y -= 100; }
    g.font = F(850, 84); const lines = wrap(g, m.title, 580, y > 560 ? 3 : 2);
    for (let i = lines.length - 1; i >= 0; i--) { g.fillStyle = '#fff'; g.fillText(lines[i], P, y); y -= 88; }
    g.fillStyle = 'rgba(255,255,255,.72)'; g.font = F(700, 28); g.fillText(fitText(g, (m.eyebrow || '').toUpperCase(), 580), P, y + 2);
    return c;
  }
  // story 9:16
  drawArt(g, m.art, W - 1060, 70, 1160);
  await brand(g, P, P + 6, 76);
  if (m.date) pillRight(c, g, W - P, P + 12, m.date);
  let y = H - P - (m.link ? 220 : 70);
  inviteFoot(c, g, P, y, IW, m.link ? 220 : 70, m.link);
  y -= 34;
  if (m.chips?.length) { y -= 70; chips(c, g, P, y, 70, m.chips, IW); y -= 22; }
  if (m.gold) { y -= 84; goldPill(g, P, y, IW, 84, m.gold); y -= 22; }
  if (m.panel) { const ph = m.panel(c, g, P, y, IW, 0, true); y -= ph + 0; } else { y -= 210; statsPanel(c, g, P, y, IW, 210, m.stats); }
  y -= 54;
  g.font = F(850, 108);
  let fs = 108, lines = wrap(g, m.title, IW, 9);
  if (lines.length > 2) { fs = 90; g.font = F(850, fs); lines = wrap(g, m.title, IW, 3); }
  for (let i = lines.length - 1; i >= 0; i--) { g.fillStyle = '#fff'; g.fillText(lines[i], P, y); y -= fs + 4; }
  y += 108 - fs;
  g.fillStyle = 'rgba(255,255,255,.72)'; g.font = F(700, 32); g.fillText(fitText(g, (m.eyebrow || '').toUpperCase(), IW), P, y + 4);
  return c;
}

/* ---------- le lien d'invitation imprimé sur la carte ---------- */
export function myInvite() {
  const code = cloudUser() ? cloudState().profile?.code : '';
  const name = (S.settings.name || '').trim();
  if (code) return { url: inviteLink(code), title: name ? tr('Rejoins {x} sur Stedy', { x: name }) : tr('Rejoins-moi sur Stedy'), sub: tr('Scanne pour t\'entraîner avec moi'), small: `${shortUrl(appUrl())} · ${tr('code {c}', { c: code })}` };
  return { url: appUrl(), title: tr('Essaie Stedy'), sub: tr('Ton coach de salle'), small: shortUrl(appUrl()) };
}
// v0.9.85 · sur une photo, pas de QR par défaut : la photo d'abord
const photoFmt = (f = CARD.fmt) => f === 'photo' || f === 'sticker';
// v0.10.380 : la séance et la semaine du club aussi, l'image d'abord
const calmFmt = () => photoFmt() || ['session', 'club'].includes(CARD.kind);
const linkOn = () => (calmFmt() ? S.settings.sharePhotoLink === true : S.settings.shareLink !== false);
const kgOn = () => S.settings.shareKg === true;

/* ---------- contenus ---------- */
/** Pastille du niveau de force sur la carte : seulement s'il est montré (v0.9.55). */
async function rankChip() {
  const lv = levelForFriends();
  return lv == null ? null : { img: await loadImg(emblemSrc(lv)), txt: tr(LV_NAMES[lv]) };
}
const myClub = () => (cloudUser() ? (cloudCache()?.guilds || [])[0] : null);
/** v0.10.380 · Le club au pied de l'image : seulement son nom et son objet, jamais un autre membre. */
async function clubFoot() {
  const g = S.settings.shareClub === true ? myClub() : null; if (!g) return null;   // un nom de club peut en dire long (« Futures mamans ») : seulement si on l'a voulu
  const c = clubColor(g); return { n: g.name, c, img: can3d() ? await objShot(clubObj(g), c[0], 200).catch(() => null) : null };
}
const can3d = () => typeof WebGLRenderingContext !== 'undefined';
/** v0.10.380 · La semaine d'un club (clubrecap.ts). */
export async function clubContent(R) {
  return { hue: R.color[1], obj: true, scene: can3d() ? await objShot(R.obj, R.color[0], 860).catch(() => null) : null, eyebrow: R.name, title: R.title, date: '', gold: '', club: { n: R.name, c: R.color, img: can3d() ? await objShot(R.obj, R.color[0], 200).catch(() => null) : null },
    stats: [[`${R.done}`, R.ok ? `/ ${R.goal}` : '', tr(pl(R.done) ? 'séances' : 'séance')], ...(R.ok && R.n > 1 ? [[`${R.n}`, '', tr('semaines de suite')]] : []), [`${R.members}`, '', tr(pl(R.members) ? 'membres' : 'membre')]] };
}
export async function sessionContent(s) {
  // v0.10.380 : ce qui a été choisi pour la santé ne se montre pas non plus sur l'image (comme dans le fil)
  const hid = hideOf(s), seen = (s.results || []).filter((r) => !hid.includes(r.name)), vu = { ...s, results: seen };   // tout se compte sur ce qui se montre, comme dans le fil
  const mute = hid.includes(DOUBT) || (hid.length > 0 && !seen.some((r) => r.outcome !== 'skip'));
  const groups = [...new Set<any>((mute ? [] : seen).filter((r) => r.outcome !== 'skip').map((r) => groupOf(r.name)).filter(Boolean))];   // v0.10.234 : sans les exercices passés
  const date = fmtDate(s.date, { weekday: 'short', day: 'numeric', month: 'short' });
  // v0.10.189 : carte d'une ancienne séance : la série comptée à sa date, et le niveau seulement pour la séance la plus récente
  const st = streak(s.date || dk()), chipsL = [];
  if (st.n >= 2) chipsL.push({ txt: `🔥 ${tr('{n} semaines d\'affilée', { n: st.n })}` });
  const lc = S.sessions.some((x) => x.date > s.date) ? null : await rankChip(); if (lc) chipsL.push(lc);
  const min = Math.max(1, Math.round((s.duration || 0) / 60));
  if (s.cardio) {
    const cols = AURA_SCREEN.cardio[1], x = s.cardio;
    const scene = can3d() ? await objShot(objetOf({ cardio: { track: x.track } }), '#2f8bff', 860).catch(() => null) : null;
    return { cols, art: scene ? null : await glassShot(cols, 'disque'), hue: '#2f7fe0', obj: true, scene, club: await clubFoot(), eyebrow: 'Cardio', title: tr(s.name), date, chips: chipsL,
      stats: [[`${min}`, 'min', tr('d\'effort')], [`${x.kcal || 0}`, 'kcal', tr('brûlées')], x.km ? [kg(distV(x.km)), DU(), tr('distance')] : [`${(x.stage || 0) + 1}`, '', tr('palier')]] };
  }
  const cols = auraOf(groups, true);
  const recs = mute ? [] : seen.filter((r) => r.record), show = mute ? null : recs.length && has3d(recs[0].name) ? recs[0] : seen.find((r) => r.outcome !== 'skip' && has3d(r.name)), done = seen.filter((r) => r.outcome !== 'skip');
  const n = sessionSets(vu), stats: any[] = [[`${min}`, 'min', tr('durée')], ...(mute ? [] : [[`${n}`, '', tr(pl(n) ? 'séries' : 'série')], kgOn() && sessionVolume(vu) ? [...tonsParts(sessionVolume(vu)), tr('soulevés')] : [`${done.length}`, '', tr(pl(done.length) ? 'exercices' : 'exercice')]])];
  const gold = recs.length ? `🏆  ${recs.length > 1 ? `${tr('{n} records', { n: recs.length })} · ` : `${tr('Record')} · `}${tr(recs[0].name)}${kgOn() && recs[0].w ? ` · ${loadTxt(topW(recs[0]), !!catalogOf(recs[0].name)?.bw)}` : ''}` : '';
  if (st.n >= 2 && !kgOn()) stats[mute ? 1 : 2] = [`${st.n}`, '', tr('semaines de suite')];
  const scene = show && can3d() ? await shot3d(show.name, 1120).catch(() => null) : null;
  return { cols, art: scene ? null : await glassShot(cols, objOf(groups)), hue: show ? musHex(show.name, true) : cols[0], scene, club: await clubFoot(), eyebrow: groups.slice(0, 3).map((x) => tr(x)).join(' · ') || tr('Séance'), title: tr(madePub(s, hid)), date, stats, gold, chips: chipsL };
}
export async function challengeContent(ch) {
  const cols = AURA_SCREEN.rank[1], st = challengeState(ch), days = Math.max(0, Math.round((+new Date(`${ch.e}T12:00`) - +new Date(`${dk()}T12:00`)) / 864e5));
  const board = [{ n: myShown(), v: st.v }, ...Object.values<any>(ch.peers || {})].sort((a, b) => b.v - a.v).slice(0, 3);
  const panel = (c, g, x, y, w, h0, up) => {
    const h = board.length > 1 ? 330 : 190, top = up ? y - h : y;
    frost(c, g, x, top, w, h, 40);
    g.fillStyle = '#fff'; g.font = F(800, 64); const v = chVal(ch, st.v); g.fillText(v, x + 40, top + 86);
    const vw = g.measureText(v).width; g.fillStyle = 'rgba(255,255,255,.7)'; g.font = F(700, 34); g.fillText(` / ${chGoal(ch)}`, x + 40 + vw, top + 86);
    const right = st.won ? tr('Réussi !') : days ? tr('encore {n} j', { n: days }) : tr('dernier jour'); const rw = g.measureText(right).width; g.fillText(right, x + w - 40 - rw, top + 86);
    const n = 12, gap = 8, cw = (w - 80 - gap * (n - 1)) / n, full = Math.round(st.pct * n);
    for (let i = 0; i < n; i++) {
      if (i < full) { const gr = g.createLinearGradient(0, top + 118, 0, top + 146); gr.addColorStop(0, '#ffc46b'); gr.addColorStop(1, '#ff6b6b'); g.fillStyle = gr; } else g.fillStyle = 'rgba(255,255,255,.14)';
      roundRect(g, x + 40 + i * (cw + gap), top + 118, cw, 28, 9); g.fill();
    }
    if (board.length > 1) board.forEach((p, i) => {
      const yy = top + 214 + i * 48;
      g.fillStyle = i === 0 ? '#ffd56b' : 'rgba(255,255,255,.6)'; g.font = F(800, 32); g.fillText(`${i + 1}`, x + 40, yy);
      g.fillStyle = '#fff'; g.font = F(650, 32); g.fillText(fitText(g, p.n, w - 300), x + 84, yy);
      g.font = F(750, 32); const t = chVal(ch, p.v); g.fillText(t, x + w - 40 - g.measureText(t).width, yy);
    });
    return h;
  };
  return { cols, art: await glassShot(cols, 'kettle'), eyebrow: tr(ch.team ? 'Défi en équipe' : 'Défi'), title: ch.n, date: `→ ${fmtDate(ch.e, { day: 'numeric', month: 'short' })}`,
    panel, gold: st.won ? `🏆  ${tr('Défi réussi')}` : '', stats: [[chVal(ch, st.v), '', chGoal(ch)]] };
}
/** Moments de fierté : promotion (emblème), palier de série, défi réussi. */
export async function momentContent(mo) {
  if (mo.kind === 'rank') {
    const t = Math.max(0, +mo.lv || 0), col = RANK_TIERS[t].c;
    return { cols: t === 5 ? ['#6fc3ff', '#8fe6c0', '#d9b8ff'] : [col[1], col[0], col[2]], art: await loadImg(emblemSrc(t)), eyebrow: tr('Niveau de force'), title: tr(LV_NAMES[t]), date: fmtDate(dk(), { day: 'numeric', month: 'short' }),
      stats: [[`${streak().n}`, '', tr('semaines d\'affilée')], [`${S.sessions.length}`, '', tr('séances')]] };
  }
  const cols = AURA_SCREEN.rank[1];
  return { cols, art: await glassShot(cols, 'disque'), eyebrow: tr('Série'), title: tr('{n} semaines d\'affilée', { n: mo.n }), date: fmtDate(dk(), { day: 'numeric', month: 'short' }),
    stats: [[`${mo.n}`, tr('sem.'), tr('sans en rater')], [`${S.sessions.length}`, '', tr('séances')]], gold: mo.n >= 12 ? `🔥  ${tr('Une vraie habitude')}` : '' };
}

/** Bilan du mois : chiffres, calendrier du mois (une pastille par jour de séance). */
export async function monthContent(day) {
  const M = monthFacts(day), name = fromKey(M.ms).toLocaleDateString(LOC(), { month: 'long' }), cols = AURA_SCREEN.progress[1];
  const h = M.st.min >= 60 ? [`${Math.floor(M.st.min / 60)}`, `h${String(M.st.min % 60).padStart(2, '0')}`] : [`${M.st.min}`, 'min'];
  const first = (fromKey(M.ms).getDay() + 6) % 7, n = +M.end.slice(8), rows = Math.ceil((first + n) / 7);
  const panel = (c, g, x, y, w, h0, up) => {
    const cell = Math.min(h0 === 1 ? 40 : 64, (w - 80) / 7 - 10), ph = 150 + rows * (cell + 10), top = up ? y - ph : y;
    frost(c, g, x, top, w, ph, 40);
    const st = [[`${M.st.n}`, tr(pl(M.st.n) ? 'séances' : 'séance')], [h.join(''), tr('à la salle')], [`${M.st.rec}`, tr(pl(M.st.rec) ? 'records' : 'record')]], cw = w / 3;
    st.forEach(([v, l], i) => { g.fillStyle = '#fff'; g.font = F(800, 52); g.fillText(v, x + 40 + i * cw, top + 72); g.fillStyle = 'rgba(255,255,255,.65)'; g.font = F(600, 26); g.fillText(l, x + 40 + i * cw, top + 108); });
    const gx = (w - 80 - 7 * cell) / 6;
    for (let d = 1; d <= n; d++) {
      const i = first + d - 1, cx = x + 40 + (i % 7) * (cell + gx), cy = top + 140 + Math.floor(i / 7) * (cell + 10), k = `${M.ms.slice(0, 8)}${String(d).padStart(2, '0')}`;
      if (M.days.has(k)) { const gr = g.createLinearGradient(0, cy, 0, cy + cell); gr.addColorStop(0, cols[0]); gr.addColorStop(1, cols[1]); g.fillStyle = gr; }
      else g.fillStyle = k > M.to ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.13)';
      g.beginPath(); g.arc(cx + cell / 2, cy + cell / 2, cell / 2 - 2, 0, 7); g.fill();
    }
    return ph;
  };
  return { cols, art: await glassShot(cols, 'haltere'), eyebrow: `${tr(M.full ? 'Bilan du mois' : 'Bilan en cours')} · ${fromKey(M.ms).getFullYear()}`, title: name[0].toUpperCase() + name.slice(1),
    panel, stats: [[`${M.st.n}`, '', tr(pl(M.st.n) ? 'séances' : 'séance')]], gold: M.gain ? `★  ${tr('+{p} % de force', { p: M.gain.p })} · ${tr(M.gain.n)}` : '' };
}

/** v0.10.38 · Bilan de l'année : chiffres, une barre par mois, semaines actives et mois record. */
export async function yearContent(y) {
  const Y = yearFacts(y), cols = AURA_SCREEN.rank[1];
  const m = Y.st.min, time = m < 60 ? `${m} min` : m < 6000 ? getLang() === 'en' ? hm(m) : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${Math.round(m / 60)} h`;
  const ini = Array.from({ length: 12 }, (_, i) => new Date(2026, i, 15).toLocaleDateString(LOC(), { month: 'narrow' }));
  const panel = (c, g, x, y0, w, h0, up) => {
    const sq = h0 === 1, ph = sq ? 350 : 430, top = up ? y0 - ph : y0;
    frost(c, g, x, top, w, ph, 40);
    const st = [[`${Y.st.n}`, tr(pl(Y.st.n) ? 'séances' : 'séance')], [time, tr('à la salle')], [`${Y.st.rec}`, tr(pl(Y.st.rec) ? 'records' : 'record')]], cw = w / 3;
    st.forEach(([v, l], i) => { g.fillStyle = '#fff'; g.font = F(800, 52); g.fillText(v, x + 40 + i * cw, top + 72); g.fillStyle = 'rgba(255,255,255,.65)'; g.font = F(600, 26); g.fillText(l, x + 40 + i * cw, top + 108); });
    const max = Math.max(1, ...Y.months), n = 12, gap = 10, bw = (w - 80 - gap * (n - 1)) / n, base = top + (sq ? 254 : 330), hmax = sq ? 100 : 170;
    for (let i = 0; i < n; i++) {
      const v = Y.months[i], bh = v ? Math.max(10, Math.round((v / max) * hmax)) : 6, bx = x + 40 + i * (bw + gap);
      if (v) { const gr = g.createLinearGradient(0, base - bh, 0, base); gr.addColorStop(0, i === Y.best ? '#ffd56b' : '#ffc46b'); gr.addColorStop(1, i === Y.best ? '#ff8a5b' : 'rgba(255,107,107,.75)'); g.fillStyle = gr; }
      else g.fillStyle = 'rgba(255,255,255,.13)';
      roundRect(g, bx, base - bh, bw, bh, Math.min(9, bw / 2)); g.fill();
      g.fillStyle = i === Y.best ? '#fff' : 'rgba(255,255,255,.6)'; g.font = F(700, 24); const t = ini[i], tw = g.measureText(t).width; g.fillText(t, bx + (bw - tw) / 2, base + 34);
    }
    g.fillStyle = 'rgba(255,255,255,.75)'; g.font = F(600, 26);
    const line = [tr(pl(Y.weeks) ? '{n} semaines actives' : '{n} semaine active', { n: Y.weeks }), Y.best >= 0 ? tr('mois record : {m}', { m: new Date(2026, Y.best, 15).toLocaleDateString(LOC(), { month: 'long' }) }) : ''].filter(Boolean).join(' · ');
    g.fillText(fitText(g, line, w - 80), x + 40, top + (sq ? 326 : 404));
    return ph;
  };
  const gold = Y.gain ? `★  ${tr('+{p} % de force', { p: Y.gain.p })} · ${tr(Y.gain.n)}` : Y.fav ? `★  ${tr('Exercice favori')} · ${tr(Y.fav.n)}` : '';
  return { cols, art: await glassShot(cols, 'kettle'), eyebrow: tr(Y.full ? 'Bilan de l\'année' : 'Bilan de l\'année en cours'), title: String(Y.y), panel, stats: [[`${Y.st.n}`, '', tr('séances')]], gold };
}

/* ---------- la feuille de partage : formats, options, aperçu ---------- */
export const CARD = { kind: '', ref: null as any, fmt: 'story', photo: null as any, n: 0, title: '', style: 'chiffres', ratio: 'story', more: false };
const contentOf = () => (CARD.kind === 'club' ? clubContent(CARD.ref) : CARD.kind === 'session' ? sessionContent(CARD.ref) : CARD.kind === 'challenge' ? challengeContent(CARD.ref) : CARD.kind === 'month' ? monthContent(CARD.ref) : CARD.kind === 'year' ? yearContent(CARD.ref) : momentContent(CARD.ref));
const linkFor = () => (linkOn() ? linkAny() : null);
function linkAny() {
  if (CARD.kind === 'challenge' && CARD.ref.clubCode) return { url: clubLink(CARD.ref.clubCode), title: tr('Rejoins le club'), sub: tr('{x} t\'invite dans « {c} »', { x: myShown(), c: CARD.ref.clubName }), small: `${shortUrl(appUrl())} · ${tr('code {c}', { c: CARD.ref.clubCode })}` };
  if (CARD.kind === 'challenge' && !CARD.ref.guild) {
    const u = challengeLink(CARD.ref);
    return { url: u, title: tr('Rejoins le défi'), sub: tr('{x} te lance le défi sur Stedy', { x: myShown() }), small: shortUrl(appUrl()) };
  }
  return myInvite();
}
/** o.photo : une image déjà choisie (écran de fin de séance) → la carte s'ouvre sur ta photo. */
export function openCard(kind, ref, title, o: any = {}) {
  const fmt = o.photo ? 'photo' : CARD.kind === kind && (CARD.fmt !== 'sticker' || kind === 'session') ? CARD.fmt : 'story';
  Object.assign(CARD, { kind, ref, title, fmt, more: false, photo: o.photo || null, style: S.settings.photoStyle || 'chiffres', ratio: S.settings.photoRatio || 'story' });
  $('#sheet-title').textContent = title;
  cardSheet();
  showSheet();
}
function cardSheet() {
  const sw = (k, on, b, sub) => `<label class="switch-row"><span><b>${b}</b><small>${sub}</small></span><input type="checkbox" class="switch" data-card="${k}" ${on ? 'checked' : ''}></label>`;
  const seg = (lab, act, cur, opts, cls = '') => `<div class="seg mini portion-mode ${cls}" role="group" aria-label="${lab}">${Object.entries<any>(opts).map(([k, l]) => `<button class="${cur === k ? 'on' : ''}" data-action="${act}" data-f="${k}" aria-pressed="${cur === k}">${tr(typeof l === 'string' ? l : l.label)}</button>`).join('')}</div>`;
  const fmts = Object.fromEntries(Object.entries(CARD_FMTS).filter(([k]) => k !== 'sticker' || CARD.kind === 'session'));
  const inv = myInvite(), chal = CARD.kind === 'challenge' && !CARD.ref.guild;
  // v0.10.380 : l'image, quatre gestes, un bouton ; les réglages sont pliés
  $('#sheet-body').innerHTML = `<div class="share-stage fmt-${CARD.fmt}${CARD.fmt === 'photo' ? ` r-${CARD.ratio}` : ''}"><div class="share-wait">${tr('Préparation de l\'image…')}</div></div>
    ${CARD.fmt === 'sticker' ? `<p class="small muted center share-tip">${tr('Fond transparent : copie-le, puis colle-le sur ta photo ou ta story Instagram.')}</p>` : ''}
    <div class="share-acts"></div>
    <details class="share-more"${CARD.more ? ' open' : ''}><summary>${tr('Régler l\'image')}${ic('chevR', 'chev')}</summary>
      ${seg(tr('Format'), 'card-fmt', CARD.fmt, fmts, 'share-fmt')}
      ${CARD.fmt === 'photo' ? `<div class="share-sub">${seg(tr('Style'), 'card-style', CARD.style, PHOTO_STYLES)}${seg(getLang() === 'en' ? 'Size' : 'Taille', 'card-ratio', CARD.ratio, PHOTO_RATIOS)}</div>` : ''}
      ${CARD.kind === 'session' && !CARD.ref.cardio ? sw('kg', kgOn(), tr('Montrer les charges'), tr('Tonnage et kilos sur l\'image')) : ''}
      ${CARD.kind === 'session' && myClub() ? sw('club', S.settings.shareClub === true, tr('Mon club sur l\'image'), esc(myClub().name)) : ''}
      ${twoLinks() ? sw('msg', msgOn(), tr('Lien dans le message'), tr('Il part à côté de l\'image, pas dessus')) : ''}
      ${sw('link', linkOn(), tr(twoLinks() ? 'Invitation sur l\'image' : chal ? 'Lien du défi' : 'Lien d\'invitation'), tr(photoFmt() ? 'Une ligne discrète en bas de l\'image' : chal ? 'Un QR code pour rejoindre le défi en un geste' : inv.url.includes('#f=') ? 'Qui le scanne rejoint tes amis après son inscription' : 'Un QR code vers Stedy'))}
    </details>
    <p class="small muted center share-note">${CARD.kind === 'club' ? tr('Seulement le club et ses totaux : aucun autre membre n\'est montré.') : `${CARD.kind === 'session' && msgOn() && sessionLink(CARD.ref) ? `${tr('Le lien ouvre ta séance : tes proches peuvent la faire aussi.')} ` : ''}${tr(CARD.fmt === 'photo' ? 'La photo reste sur ton téléphone. Jamais ton poids, tes repas ni ton cycle.' : CARD.kind === 'session' && !kgOn() ? 'Tes charges ne sont pas montrées.' : 'Jamais ton poids, tes repas ni ton cycle.')}`}</p>`;
  $('.share-more')?.addEventListener?.('toggle', (e) => { CARD.more = (e.currentTarget as HTMLDetailsElement).open; });
  makeCard();
}
/** Le lien qui part dans le message, à côté de l'image : la séance à essayer, sinon l'invitation. Un seul réglage pour l'envoi, l'interrupteur et la note. */
const msgOn = () => (typeof S.settings.shareMsg === 'boolean' ? S.settings.shareMsg : S.settings.sharePhotoLink !== false);
const twoLinks = () => ['session', 'club'].includes(CARD.kind);
const sendUrl = (link) => { const u = twoLinks() ? (msgOn() ? ((CARD.kind === 'session' && sessionLink(CARD.ref)) || linkAny()).url : '') : link?.url; return u ? ` ${u}` : ''; };
/** Ma photo, l'autre format, le lien seul, enregistrer. */
const rounds = (last: string) => `<div class="sh-rs"><label class="sh-r"><i>${ic('camera')}</i>${tr('Ma photo')}<input type="file" accept="image/*" data-card="photo" hidden></label>
    <button class="sh-r" data-action="card-fmt" data-f="${CARD.fmt === 'story' ? 'square' : 'story'}"><i>${ic('image')}</i>${tr(CARD.fmt === 'story' ? 'Carré' : 'Story')}</button>
    <button class="sh-r" data-action="card-link"><i>${ic('copy')}</i>${tr('Le lien')}</button>${last}</div>`;
async function makeCard() {
  const n = ++CARD.n, stage = $('.share-stage');
  if (!stage) return;
  if (CARD.fmt === 'photo' && !CARD.photo) { stage.innerHTML = `<div class="share-ph"><span>${ic('camera')}</span>${tr('Choisis une photo de ta séance : tes chiffres viennent dessus.')}</div>`; $('.share-acts').innerHTML = rounds(''); return; }
  stage.classList.add('busy');
  const acts = $('.share-acts'); acts.inert = true; SHARE.blob = null;   // l'image d'avant (avec les charges, par exemple) ne peut plus partir pendant qu'on refait
  let blob = null;
  try {
    const m: any = await contentOf(); m.link = linkFor();
    const c = await drawCard(CARD.fmt, m, CARD.photo, { style: CARD.style, ratio: CARD.ratio });
    blob = await new Promise<any>((res) => c.toBlob((b) => res(b), 'image/png'));
  } catch (e) { console.info('carte', e); blob = null; }
  if (n !== CARD.n || !$('.share-stage')) return;   // un autre format a été choisi entre-temps
  stage.classList.remove('busy'); acts.inert = false;
  if (!blob) { acts.innerHTML = ''; stage.innerHTML = `<p class="empty">${tr('Image impossible à créer sur cet appareil.')}</p>`; return; }
  const file = `stedy-${CARD.kind}-${slug(CARD.title || 'carte')}-${CARD.fmt === 'photo' ? `${CARD.style}-${CARD.ratio}` : CARD.fmt}.png`;
  if (SHARE.url) URL.revokeObjectURL(SHARE.url);
  const link = linkFor();
  Object.assign(SHARE, { blob, url: URL.createObjectURL(blob), name: file, text: `${CARD.kind === 'challenge' ? tr('{x} te lance un défi sur Stedy', { x: myShown() }) : tr('Avec Stedy 💪')}${sendUrl(link)}` });
  stage.innerHTML = `<img class="share-preview" src="${SHARE.url}" alt="${esc(tr(CARD.title))}">`;
  const canShare = !!navigator.canShare?.({ files: [new File([blob], file, { type: 'image/png' })] });
  const canCopy = CARD.fmt === 'sticker' && typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;
  $('.share-acts').innerHTML = `${rounds(canShare || canCopy ? `<a class="sh-r" href="${SHARE.url}" download="${file}"><i>${ic('download')}</i>${tr('Enregistrer')}</a>` : '')}
    ${canCopy ? `<button class="primary block with-ic" data-action="card-copy">${ic('copy')}${tr('Copier le sticker')}</button>` : ''}
    ${canShare ? `<button class="${canCopy ? 'tinted' : 'primary'} block with-ic" data-action="share-send">${ic('share')}${tr('Partager')}</button>` : ''}
    ${canShare || canCopy ? '' : `<a class="primary block share-dl" href="${SHARE.url}" download="${file}">${tr('Enregistrer l\'image')}</a>`}`;
}
export function cardChange(t) {
  const k = t.dataset.card;
  if (k === 'kg') { S.settings.shareKg = t.checked; save(); }
  if (k === 'link') { if (calmFmt()) S.settings.sharePhotoLink = t.checked; else S.settings.shareLink = t.checked; save(); }
  if (k === 'msg') { S.settings.shareMsg = t.checked; save(); }
  if (k === 'club') { S.settings.shareClub = t.checked; save(); }
  if (k === 'photo') {
    const f = t.files?.[0]; if (!f) return;
    const u = URL.createObjectURL(f);
    loadImg(u).then((img) => { URL.revokeObjectURL(u); if (!img) {   // v0.10.138 : l'image décodée reste ; l'adresse temporaire est libérée
       toast(tr('Photo illisible')); return; } CARD.photo = img; CARD.fmt = 'photo'; cardSheet(); });
    return;
  }
  makeCard();
}
export const ACTIONS_CARDS = {
  'card-link': () => {
    const sl = CARD.kind === 'session' ? sessionLink(CARD.ref) : null, l = sl || linkAny(), inv = CARD.kind === 'club' || (CARD.kind === 'session' && !sl) || !['session', 'challenge'].includes(CARD.kind);
    openShareLink({ title: tr('Envoyer le lien'), url: l.url, text: sl ? sl.text : SHARE.text && !inv ? SHARE.text.replace(` ${l.url}`, '') : (l as any).title,
      note: sl ? sl.note : inv ? tr('La personne ouvre le lien, crée son compte si elle veut, et tu reçois sa demande d\'ami.') : tr(CARD.ref.clubCode ? 'La personne ouvre le lien, crée son compte si besoin, et rejoint le club.' : 'Le lien contient le défi et ton score du moment, rien d\'autre. La personne l\'ouvre : le défi s\'ajoute chez elle.') });
  },
  'card-fmt': (el) => { if (CARD.fmt === el.dataset.f) return; CARD.fmt = el.dataset.f; cardSheet(); },
  'card-style': (el) => { CARD.style = el.dataset.f; S.settings.photoStyle = CARD.style; save(); cardSheet(); },
  'card-ratio': (el) => { CARD.ratio = el.dataset.f; S.settings.photoRatio = CARD.ratio; save(); cardSheet(); },
  'card-copy': async () => {
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': SHARE.blob })]); toast(tr('Sticker copié : colle-le sur ta photo')); }
    catch (e) { toast(tr('Copie impossible : enregistre l\'image')); }
  },
};
