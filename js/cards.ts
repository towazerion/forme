import { cloudState, cloudUser } from './cloud.ts';
import { clubLink } from './clubs.ts';
import { $, S, dk, esc, fmtDate, fromKey, groupOf, kg, save } from './core.ts';
import { inviteLink } from './friends.ts';
import { AURA_SCREEN, FX, auraOf, objOf } from './fx.ts';
import { LV_NAMES, levelForFriends } from './level.ts';
import { drawQR } from './qr.ts';
import { RANK_TIERS, emblemSrc } from './rank.ts';
import { streak } from './session.ts';
import { SHARE, fitText, logoImage, monthFacts, roundRect, slug, tonsParts } from './share.ts';
import { appUrl, chGoal, chVal, challengeLink, challengeState, myName, openShareLink } from './social.ts';
import { sessionSets, sessionVolume } from './stats.ts';
import { ic, showSheet, toast } from './ui.ts';

/* Forme · cards.ts : les cartes à partager (séance, défi, moments de fierté), en trois formats :
   story 9:16, carré, ou sur ta photo. Style de l'app : nuit, aurore aux couleurs des muscles, objet en verre,
   panneaux en verre dépoli, logo. Un QR code et le lien d'invitation en bas (désactivables).
   Rien ne part tant que l'utilisateur ne choisit pas lui-même où partager ; la photo reste sur le téléphone. */

export const CARD_FMTS = { story: { w: 1080, h: 1920, label: 'Story' }, square: { w: 1080, h: 1080, label: 'Carré' }, photo: { w: 1080, h: 1920, label: 'Sur ma photo' } };
const F = (w, px) => `${w} ${px}px Inter, system-ui, sans-serif`;
const rgba = (hex, a) => { const h = hex.replace('#', ''); return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`; };
export const loadImg = (src) => new Promise<any>((res) => { if (typeof Image === 'undefined') return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const shortUrl = (u) => String(u || '').replace(/^https?:\/\//, '').split('#')[0].replace(/\/$/, '');

/* ---------- l'objet en verre, rendu une fois hors écran puis copié (un contexte WebGL éphémère) ---------- */
const GLASS = new Map<string, any>();
export async function glassShot(cols, shape) {
  const key = `${cols.join()}|${shape}`;
  if (GLASS.has(key)) return GLASS.get(key);
  if (!FX.ok || S.settings.fx === false) return null;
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
  g.fillStyle = '#fff'; g.font = F(800, Math.round(s * 0.56)); g.fillText('Forme', x + (L ? s + 18 : 0), y + s * 0.7);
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
    g.fillStyle = 'rgba(255,255,255,.9)'; g.font = F(800, 40); g.fillText('Forme', x, y + h - 30);
    const fw = g.measureText('Forme').width; g.fillStyle = 'rgba(255,255,255,.55)'; g.font = F(600, 28); g.fillText('· ton coach de salle', x + fw + 14, y + h - 32);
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
/** Photo en plein cadre (recadrée), voiles sombres en haut et en bas pour lire le texte. */
function paintPhoto(g, W, H, img) {
  g.fillStyle = '#0b0a12'; g.fillRect(0, 0, W, H);
  if (img) { const k = Math.max(W / img.width, H / img.height), w = img.width * k, h = img.height * k; g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h); }
  const top = g.createLinearGradient(0, 0, 0, H * 0.22); top.addColorStop(0, 'rgba(0,0,0,.5)'); top.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = top; g.fillRect(0, 0, W, H * 0.22);
  const bot = g.createLinearGradient(0, H * 0.42, 0, H); bot.addColorStop(0, 'rgba(0,0,0,0)'); bot.addColorStop(0.6, 'rgba(0,0,0,.55)'); bot.addColorStop(1, 'rgba(0,0,0,.85)'); g.fillStyle = bot; g.fillRect(0, H * 0.42, W, H * 0.58);
}

/* ---------- mise en page commune : un « contenu » décrit la carte, le format décide de la disposition ---------- */
/* contenu : { cols, art (canvas ou image), eyebrow, title, date, stats, gold, chips, panel(c,g,x,y,w) → hauteur, link } */
export async function drawCard(fmt, m, photo = null) {
  const { w: W, h: H } = CARD_FMTS[fmt] || CARD_FMTS.story;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  try { await document.fonts?.load?.('800 40px Inter'); } catch (e) { /* police système */ }
  const P = 64, IW = W - 2 * P;
  if (fmt === 'photo') {
    paintPhoto(g, W, H, photo);
    await brand(g, P, P, 72);
    if (m.date) pillRight(c, g, W - P, P + 4, m.date);
    let y = H - P - (m.link ? 210 : 70);
    inviteFoot(c, g, P, y, IW, m.link ? 210 : 70, m.link);
    y -= 52;
    // chiffres posés sur la photo
    g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 24;
    const stats = (m.stats || []).slice(0, 3), cw = IW / Math.max(1, stats.length);
    stats.forEach(([v, u, l], i) => {
      const x = P + i * cw;
      g.fillStyle = '#fff'; g.font = F(800, 92); g.fillText(v, x, y - 46);
      const vw = g.measureText(v).width;
      if (u) { g.font = F(700, 40); g.fillText(u, x + vw + 8, y - 46); }
      g.fillStyle = 'rgba(255,255,255,.8)'; g.font = F(600, 32); g.fillText(l, x, y);
    });
    y -= 180;
    g.font = F(850, 100); const lines = wrap(g, m.title, IW, 2);
    for (let i = lines.length - 1; i >= 0; i--) { g.fillStyle = '#fff'; g.fillText(lines[i], P, y); y -= 104; }
    g.fillStyle = 'rgba(255,255,255,.85)'; g.font = F(700, 32); g.fillText(fitText(g, (m.eyebrow || '').toUpperCase(), IW), P, y + 4);
    g.restore();
    return c;
  }
  paintBg(g, W, H, m.cols);
  if (fmt === 'square') {
    drawArt(g, m.art, W - 700, -60, 780);
    await brand(g, P, P, 68);
    let y = H - P - (m.link ? 200 : 64);
    inviteFoot(c, g, P, y, IW, m.link ? 200 : 64, m.link);
    y -= 24;
    if (m.panel) y -= m.panel(c, g, P, y, IW, 0, true); else { y -= 176; statsPanel(c, g, P, y, IW, 176, m.stats); }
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
  if (code) return { url: inviteLink(code), title: name ? `Rejoins ${name} sur Forme` : 'Rejoins-moi sur Forme', sub: 'Scanne pour t\'entraîner avec moi', small: `${shortUrl(appUrl())} · code ${code}` };
  return { url: appUrl(), title: 'Essaie Forme', sub: 'Ton coach de salle, gratuit', small: shortUrl(appUrl()) };
}
const linkOn = () => S.settings.shareLink !== false;
const kgOn = () => S.settings.shareKg === true;

/* ---------- contenus ---------- */
/** Pastille du niveau de force sur la carte : seulement s'il est montré (v0.9.55). */
async function rankChip() {
  const lv = levelForFriends();
  return lv == null ? null : { img: await loadImg(emblemSrc(lv)), txt: LV_NAMES[lv] };
}
export async function sessionContent(s) {
  const groups = [...new Set<any>((s.results || []).map((r) => groupOf(r.name)).filter(Boolean))];
  const date = fmtDate(s.date, { weekday: 'short', day: 'numeric', month: 'short' });
  const st = streak(), chipsL = [];
  if (st.n >= 2) chipsL.push({ txt: `🔥 ${st.n} semaines d'affilée` });
  const lc = await rankChip(); if (lc) chipsL.push(lc);
  const min = Math.max(1, Math.round((s.duration || 0) / 60));
  if (s.cardio) {
    const cols = AURA_SCREEN.cardio[1], x = s.cardio;
    return { cols, art: await glassShot(cols, 'disque'), eyebrow: 'Cardio', title: s.name, date, chips: chipsL,
      stats: [[`${min}`, 'min', 'd\'effort'], [`${x.kcal || 0}`, 'kcal', 'brûlées'], x.km ? [kg(x.km), 'km', 'distance'] : [`${(x.stage || 0) + 1}`, '', 'palier']] };
  }
  const cols = auraOf(groups, true);
  const recs = s.results.filter((r) => r.record), done = s.results.filter((r) => r.outcome !== 'skip');
  const stats = [[`${min}`, 'min', 'durée'], [`${sessionSets(s)}`, '', 'séries'], kgOn() ? [...tonsParts(sessionVolume(s)), 'soulevés'] : [`${done.length}`, '', 'exercices']];
  const gold = recs.length ? `🏆  ${recs.length > 1 ? `${recs.length} records · ` : 'Record · '}${recs[0].name}${kgOn() && recs[0].w ? ` · ${kg(recs[0].w)} kg` : ''}` : '';
  return { cols, art: await glassShot(cols, objOf(groups)), eyebrow: groups.slice(0, 3).join(' · ') || 'Séance', title: s.name, date, stats, gold, chips: chipsL };
}
export async function challengeContent(ch) {
  const cols = AURA_SCREEN.rank[1], st = challengeState(ch), days = Math.max(0, Math.round((+new Date(`${ch.e}T12:00`) - +new Date(`${dk()}T12:00`)) / 864e5));
  const board = [{ n: myName(), v: st.v }, ...Object.values<any>(ch.peers || {})].sort((a, b) => b.v - a.v).slice(0, 3);
  const panel = (c, g, x, y, w, h0, up) => {
    const h = board.length > 1 ? 330 : 190, top = up ? y - h : y;
    frost(c, g, x, top, w, h, 40);
    g.fillStyle = '#fff'; g.font = F(800, 64); const v = chVal(ch, st.v); g.fillText(v, x + 40, top + 86);
    const vw = g.measureText(v).width; g.fillStyle = 'rgba(255,255,255,.7)'; g.font = F(700, 34); g.fillText(` / ${chGoal(ch)}`, x + 40 + vw, top + 86);
    const right = st.won ? 'Réussi !' : days ? `encore ${days} j` : 'dernier jour'; const rw = g.measureText(right).width; g.fillText(right, x + w - 40 - rw, top + 86);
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
  return { cols, art: await glassShot(cols, 'kettle'), eyebrow: ch.team ? 'Défi en équipe' : 'Défi', title: ch.n, date: `→ ${fmtDate(ch.e, { day: 'numeric', month: 'short' })}`,
    panel, gold: st.won ? '🏆  Défi réussi' : '', stats: [[chVal(ch, st.v), '', chGoal(ch)]] };
}
/** Moments de fierté : promotion (emblème), palier de série, défi réussi. */
export async function momentContent(mo) {
  if (mo.kind === 'rank') {
    const t = Math.max(0, +mo.lv || 0), col = RANK_TIERS[t].c;
    return { cols: [col[1], col[0], '#ff5d8f'], art: await loadImg(emblemSrc(t)), eyebrow: 'Niveau de force', title: LV_NAMES[t], date: fmtDate(dk(), { day: 'numeric', month: 'short' }),
      stats: [[`${streak().n}`, '', 'semaines d\'affilée'], [`${S.sessions.length}`, '', 'séances']] };
  }
  const cols = AURA_SCREEN.rank[1];
  return { cols, art: await glassShot(cols, 'disque'), eyebrow: 'Série', title: `${mo.n} semaines d'affilée`, date: fmtDate(dk(), { day: 'numeric', month: 'short' }),
    stats: [[`${mo.n}`, 'sem.', 'sans en rater'], [`${S.sessions.length}`, '', 'séances']], gold: mo.n >= 12 ? '🔥  Une vraie habitude' : '' };
}

/** Bilan du mois : chiffres, calendrier du mois (une pastille par jour de séance). */
export async function monthContent(day) {
  const M = monthFacts(day), name = fromKey(M.ms).toLocaleDateString('fr-FR', { month: 'long' }), cols = AURA_SCREEN.progress[1];
  const h = M.st.min >= 60 ? [`${Math.floor(M.st.min / 60)}`, `h${String(M.st.min % 60).padStart(2, '0')}`] : [`${M.st.min}`, 'min'];
  const first = (fromKey(M.ms).getDay() + 6) % 7, n = +M.end.slice(8), rows = Math.ceil((first + n) / 7);
  const panel = (c, g, x, y, w, h0, up) => {
    const cell = Math.min(64, (w - 80) / 7 - 10), ph = 150 + rows * (cell + 10), top = up ? y - ph : y;
    frost(c, g, x, top, w, ph, 40);
    const st = [[`${M.st.n}`, 'séances'], [h.join(''), 'à la salle'], [`${M.st.rec}`, 'records']], cw = w / 3;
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
  return { cols, art: await glassShot(cols, 'haltere'), eyebrow: `Bilan ${M.full ? 'du mois' : 'en cours'} · ${fromKey(M.ms).getFullYear()}`, title: name[0].toUpperCase() + name.slice(1),
    panel, stats: [[`${M.st.n}`, '', 'séances']], gold: M.gain ? `★  +${M.gain.p} % de force · ${M.gain.n}` : '' };
}

/* ---------- la feuille de partage : formats, options, aperçu ---------- */
export const CARD = { kind: '', ref: null as any, fmt: 'story', photo: null as any, n: 0, title: '' };
const contentOf = () => (CARD.kind === 'session' ? sessionContent(CARD.ref) : CARD.kind === 'challenge' ? challengeContent(CARD.ref) : CARD.kind === 'month' ? monthContent(CARD.ref) : momentContent(CARD.ref));
function linkFor() {
  if (!linkOn()) return null;
  if (CARD.kind === 'challenge' && CARD.ref.clubCode) return { url: clubLink(CARD.ref.clubCode), title: 'Rejoins le club', sub: `${myName()} t'invite dans « ${CARD.ref.clubName} »`, small: `${shortUrl(appUrl())} · code ${CARD.ref.clubCode}` };
  if (CARD.kind === 'challenge' && !CARD.ref.guild) {
    const u = challengeLink(CARD.ref);
    return { url: u, title: 'Rejoins le défi', sub: `${myName()} te lance le défi sur Forme`, small: shortUrl(appUrl()) };
  }
  return myInvite();
}
export function openCard(kind, ref, title) {
  Object.assign(CARD, { kind, ref, title, fmt: CARD.kind === kind ? CARD.fmt : 'story', photo: null });
  $('#sheet-title').textContent = title;
  cardSheet();
  showSheet();
}
function cardSheet() {
  const sw = (k, on, b, sub) => `<label class="switch-row"><span><b>${b}</b><small>${sub}</small></span><input type="checkbox" class="switch" data-card="${k}" ${on ? 'checked' : ''}></label>`;
  const inv = myInvite();
  $('#sheet-body').innerHTML = `<div class="seg mini portion-mode share-fmt" role="tablist" aria-label="Format">${Object.entries(CARD_FMTS).map(([k, f]) => `<button role="tab" class="${CARD.fmt === k ? 'on' : ''}" data-action="card-fmt" data-f="${k}" aria-selected="${CARD.fmt === k}">${f.label}</button>`).join('')}</div>
    <div class="share-stage fmt-${CARD.fmt}"><div class="share-wait">Préparation de l'image…</div></div>
    ${CARD.fmt === 'photo' ? `<label class="tinted block with-ic share-pick">${ic('camera')}${CARD.photo ? 'Changer de photo' : 'Choisir une photo'}<input type="file" accept="image/*" data-card="photo" hidden></label>` : ''}
    <div class="share-acts"></div>
    <div class="share-opts">
      ${CARD.kind === 'session' && !CARD.ref.cardio ? sw('kg', kgOn(), 'Montrer les charges', 'Tonnage et kilos sur l\'image') : ''}
      ${sw('link', linkOn(), CARD.kind === 'challenge' && !CARD.ref.guild ? 'Lien du défi' : 'Lien d\'invitation', CARD.kind === 'challenge' && !CARD.ref.guild ? 'Un QR code pour rejoindre le défi en un geste' : inv.url.includes('#f=') ? 'Qui le scanne devient ton ami après son inscription' : 'Un QR code vers Forme')}
      <p class="small muted" style="margin:10px 2px 0">La photo reste sur ton téléphone. Jamais ton poids, tes repas ni ton cycle.</p>
    </div>`;
  makeCard();
}
async function makeCard() {
  const n = ++CARD.n, stage = $('.share-stage');
  if (!stage) return;
  if (CARD.fmt === 'photo' && !CARD.photo) { stage.innerHTML = `<div class="share-ph"><span>${ic('camera')}</span>Choisis une photo de ta séance : tes chiffres viennent dessus.</div>`; $('.share-acts').innerHTML = ''; return; }
  stage.classList.add('busy');
  let blob = null;
  try {
    const m: any = await contentOf(); m.link = linkFor();
    const c = await drawCard(CARD.fmt, m, CARD.photo);
    blob = await new Promise<any>((res) => c.toBlob((b) => res(b), 'image/png'));
  } catch (e) { console.info('carte', e); blob = null; }
  if (n !== CARD.n || !$('.share-stage')) return;   // un autre format a été choisi entre-temps
  stage.classList.remove('busy');
  if (!blob) { stage.innerHTML = '<p class="empty">Image impossible à créer sur cet appareil.</p>'; return; }
  const file = `forme-${CARD.kind}-${slug(CARD.title || 'carte')}-${CARD.fmt}.png`;
  if (SHARE.url) URL.revokeObjectURL(SHARE.url);
  const link = linkFor();
  Object.assign(SHARE, { blob, url: URL.createObjectURL(blob), name: file, text: `${CARD.kind === 'challenge' ? `${myName()} te lance un défi sur Forme` : 'Avec Forme 💪'}${link ? ` ${link.url}` : ''}` });
  stage.innerHTML = `<img class="share-preview" src="${SHARE.url}" alt="${esc(CARD.title)}">`;
  const canShare = !!navigator.canShare?.({ files: [new File([blob], file, { type: 'image/png' })] });
  $('.share-acts').innerHTML = `${canShare ? `<button class="primary block with-ic" data-action="share-send">${ic('share')}Partager</button>` : ''}
    <a class="${canShare ? 'plain' : 'primary'} block share-dl" href="${SHARE.url}" download="${file}">Enregistrer l'image</a>
    ${link && CARD.kind === 'challenge' ? `<button class="plain block" data-action="card-link">Envoyer seulement le lien</button>` : ''}`;
}
export function cardChange(t) {
  const k = t.dataset.card;
  if (k === 'kg') { S.settings.shareKg = t.checked; save(); }
  if (k === 'link') { S.settings.shareLink = t.checked; save(); }
  if (k === 'photo') {
    const f = t.files?.[0]; if (!f) return;
    const u = URL.createObjectURL(f);
    loadImg(u).then((img) => { if (!img) { toast('Photo illisible'); return; } CARD.photo = img; cardSheet(); });
    return;
  }
  makeCard();
}
export const ACTIONS_CARDS = {
  'card-link': () => { const l = linkFor(); if (l) openShareLink({ title: 'Envoyer le lien', url: l.url, text: SHARE.text.replace(` ${l.url}`, ''), note: CARD.ref.clubCode ? 'La personne ouvre le lien, crée son compte si besoin, et rejoint le club.' : 'Le lien contient le défi et ton score du moment, rien d\'autre. Ton ami l\'ouvre : le défi s\'ajoute chez lui.' }); },
  'card-fmt': (el) => { if (CARD.fmt === el.dataset.f) return; CARD.fmt = el.dataset.f; cardSheet(); },
};
