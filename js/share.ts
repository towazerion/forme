import { mamaIn } from './review.ts';
import { LOC, pl, tr } from './i18n.ts';
import { loadImg, openCard } from './cardsLazy.ts';
import { $, S, U, UI, addDays, dec, dk, esc, fold, fromKey, fromKg, round1, weekStart, summarySession, catalogOf } from './core.ts';
import { LV_NAMES, levelForFriends } from './level.ts';
import { emblemSrc } from './rank.ts';
import { bestE1rm, bestWeight, loadTxt } from './session.ts';
import { BADGES, badgeDone, monthStart, periodStats, sessionRecords, sessionVolume, weekStreak } from './stats.ts';
import { ic, showSheet, toast } from './ui.ts';

/* Forme · share.ts : images à partager (séance, carte profil, bilan du mois), dessinées sur un canvas.
   Aucune donnée ne part tant que l'utilisateur ne choisit pas lui-même où partager.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

export const SHARE: { blob: Blob | null; url: string; name?: string; text?: string } = { blob: null, url: '' };

/** Logo de l'app (icons/icon.svg) pour les images à partager. */
export function logoImage() {
  return new Promise<any>((res) => { const img = new Image(); img.onload = () => res(img); img.onerror = () => res(null); img.src = 'icons/icon.svg'; });
}
export function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
/** Coupe un texte trop long avec « … ». */
export function fitText(g, t, max) {
  if (g.measureText(t).width <= max) return t;
  while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t + '…';
}

/** Toile 1080 × 1350 avec le fond de la marque (nuit bleutée, halos, points) : base de toutes les images à partager. */
export async function shareCanvas() {
  const W = 1080, H = 1350, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  try { await document.fonts?.load?.('800 40px Inter'); } catch (e) { /* police système */ }
  const F = (w, px) => `${w} ${px}px Inter, system-ui, sans-serif`;
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0f1b3d'); bg.addColorStop(.55, '#142a6b'); bg.addColorStop(1, '#2f5bea');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const halo = (x, y, r, col) => { const h = g.createRadialGradient(x, y, 0, x, y, r); h.addColorStop(0, col); h.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = h; g.fillRect(0, 0, W, H); };
  halo(900, 160, 520, 'rgba(91,155,255,.45)'); halo(120, 1250, 600, 'rgba(255,214,10,.16)');
  g.fillStyle = 'rgba(255,255,255,.06)';
  for (let y = 30; y < 520; y += 34) for (let x = 30; x < W; x += 34) { g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); }
  /** En-tête : petite ligne, grand titre, trait jaune. */
  const head = (eyebrow, title, max = 640) => {
    g.fillStyle = 'rgba(255,255,255,.7)'; g.font = F(700, 34); g.fillText(eyebrow.toUpperCase(), 80, 130);
    g.fillStyle = '#fff'; g.font = F(800, 120); g.fillText(fitText(g, title, max), 72, 260);
    g.fillStyle = '#ffd60a'; roundRect(g, 80, 292, 120, 12, 6); g.fill();
  };
  /** Rangée de tuiles chiffrées : [valeur, unité, libellé]. */
  const tiles = (stats, y, h = 200) => {
    const sw = (W - 160 - 20 * (stats.length - 1)) / stats.length, big = stats.length > 3 ? 72 : 88;
    stats.forEach(([v, u, l], i) => {
      const x = 80 + i * (sw + 20);
      g.fillStyle = 'rgba(255,255,255,.1)'; roundRect(g, x, y, sw, h, 36); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 2; g.stroke();
      g.font = F(700, 34); const uw = u ? g.measureText(u).width + 8 : 0;
      // v0.10.139 : un grand chiffre (tonnage en lb : « 12 345 lb ») débordait sur la tuile voisine → police réduite pour tenir
      let fs = big; g.font = F(800, fs); let vw = g.measureText(v).width;
      while (fs > 36 && vw + uw > sw - 24) { fs -= 4; g.font = F(800, fs); vw = g.measureText(v).width; }
      g.fillStyle = '#fff';
      const x0 = x + (sw - vw - uw) / 2;
      g.fillText(v, x0, y + h * .59);
      if (u) { g.font = F(700, 34); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(u, x0 + vw + 8, y + h * .59); }
      g.fillStyle = 'rgba(255,255,255,.7)'; g.font = F(600, stats.length > 3 ? 28 : 32); const lw = g.measureText(l).width; g.fillText(l, x + (sw - lw) / 2, y + h * .84);
    });
  };
  const box = (y, h) => { g.fillStyle = 'rgba(255,255,255,.08)'; roundRect(g, 80, y, W - 160, h, 36); g.fill(); };
  const sign = () => {
    g.fillStyle = 'rgba(255,255,255,.9)'; g.font = F(800, 44); g.fillText('Forme', 80, H - 70);
    const fw = g.measureText('Forme').width;
    g.fillStyle = 'rgba(255,255,255,.55)'; g.font = F(600, 30); g.fillText(tr('· ton coach de salle'), 80 + fw + 16, H - 72);
  };
  const blob = () => new Promise<any>((res) => c.toBlob((b) => res(b), 'image/png'));
  return { W, H, g, F, head, tiles, box, sign, blob };
}
export const tonsParts = (kgs) => (U() === 'lb' ? [Math.round(fromKg(kgs)).toLocaleString(LOC()), 'lb'] : kgs >= 1000 ? [dec(round1(kgs / 1000)), 't'] : [`${Math.round(kgs)}`, 'kg']);

/* ---------- Carte profil : rang, chiffres, régularité, meilleurs records, badges ---------- */
export async function profileImage() {
  const { W, g, F, head, tiles, box, sign, blob } = await shareCanvas();
  const lv = levelForFriends(), all = S.sessions;   // niveau de force : seulement s'il est montré (v0.9.55)
  head(tr('Profil'), S.settings.name || tr('Mon profil'), 600);
  if (lv != null) {
    const em = await new Promise<any>((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = emblemSrc(lv); });
    if (em) g.drawImage(em, W - 372, 36, 300, 300);
    g.fillStyle = '#fff'; g.font = F(800, 40);
    const lbl = tr(LV_NAMES[lv]); g.fillText(lbl, W - 222 - g.measureText(lbl).width / 2, 392);
  }

  const vol = all.reduce((t, s) => t + sessionVolume(s), 0), recs = all.reduce((t, s) => t + sessionRecords(s), 0);
  // v0.10.120 : charges (tonnage, meilleures charges) seulement avec « Montrer les charges », comme sur la carte de séance
  const kgOn = S.settings.shareKg === true, nEx = new Set<any>(all.flatMap((s) => s.results.filter((r) => r.outcome !== 'skip').map((r) => r.name))).size;
  tiles([[`${all.length}`, '', tr(pl(all.length) ? 'séances' : 'séance')], kgOn && vol ? [...tonsParts(vol), tr('soulevés')] : [`${nEx}`, '', tr(pl(nEx) ? 'exercices' : 'exercice')], [`${recs}`, '', tr(pl(recs) ? 'records' : 'record')], [`${weekStreak()}`, tr('sem.'), tr('d\'affilée')]], 430, 180);

  // régularité : 16 semaines, une colonne par semaine
  const weeks = 16, cell = 44, gap = 10, x0 = 80 + (W - 160 - (weeks * cell + (weeks - 1) * gap)) / 2, y0 = 700;
  box(640, 7 * (cell + gap) + 70 - gap + 30);
  g.fillStyle = 'rgba(255,255,255,.7)'; g.font = F(700, 28); g.fillText(tr('RÉGULARITÉ · 16 SEMAINES'), 120, 686);
  const today = dk(), start = addDays(weekStart(today), -7 * (weeks - 1)), days = new Set<any>(all.map((s) => s.date));
  for (let w = 0; w < weeks; w++) for (let d = 0; d < 7; d++) {
    const k = addDays(start, w * 7 + d);
    if (k > today) continue;
    g.fillStyle = days.has(k) ? '#ffd60a' : 'rgba(255,255,255,.12)';
    roundRect(g, x0 + w * (cell + gap), y0 + 10 + d * (cell + gap), cell, cell, 10); g.fill();
  }
  // meilleurs records
  const best = !kgOn ? [] : [...new Set<any>(all.flatMap((s) => s.results.map((x) => x.name)))].map((n) => ({ n, w: bestWeight(n) })).filter((x) => x.w).sort((a, b) => b.w - a.w).slice(0, 2);
  let y = 1158;
  for (const b of best) {
    g.fillStyle = '#ffd60a'; g.font = F(650, 36); g.fillText(fitText(g, `★ ${tr(b.n)}`, 640), 84, y);
    g.fillStyle = '#fff'; g.font = F(800, 38); const t = loadTxt(b.w, !!catalogOf(b.n)?.bw); g.fillText(t, W - 84 - g.measureText(t).width, y);
    y += 54;
  }
  // badges gagnés
  const done = BADGES.filter(badgeDone);
  if (done.length) {
    const t = tr(pl(done.length) ? '{n} badges : {x}' : '{n} badge : {x}', { n: done.length, x: done.slice(-3).map((b) => tr(b.name)).join(', ') });
    g.fillStyle = 'rgba(255,255,255,.75)'; g.font = F(600, 30);
    const bt = fitText(g, t, W - 640); g.fillText(bt, W - 84 - g.measureText(bt).width, 1280);
  }
  sign();
  return blob();
}

/* ---------- Bilan du mois : chiffres, calendrier du mois, faits marquants ---------- */
export function monthFacts(day = dk()) {
  const ms = monthStart(day), end = dk(new Date(fromKey(ms).getFullYear(), fromKey(ms).getMonth() + 1, 0, 12));
  const to = end < dk() ? end : dk(), st = periodStats(ms, to);
  const ss = S.sessions.filter((s) => s.date >= ms && s.date <= to);
  const prevEnd = addDays(ms, -1), prev = periodStats(monthStart(prevEnd), prevEnd);
  // l'exercice qui a le plus progressé dans le mois (force max estimée)
  let gain = null;
  if (!mamaIn(ms, to)) for (const n of new Set<any>(ss.flatMap((s) => s.results.map((r) => r.name)))) {
    if (catalogOf(n)?.bw) continue;   // v0.10.234 : lesté, la formule ne voit que le lest (« +297 % de force » pour 2,5 puis 10 kg)
    const before = bestE1rm(n, S.sessions.filter((s) => s.date < ms)), now = bestE1rm(n, ss);
    if (before && now && now > before) { const p = Math.round(((now - before) / before) * 100); if (p > 0 && (!gain || p > gain.p)) gain = { n, p }; }
  }
  const big = ss.length ? ss.reduce((a, b) => (sessionVolume(b) > sessionVolume(a) ? b : a)) : null;
  return { ms, end, to, st, prev, gain, big, days: new Set<any>(ss.map((s) => s.date)), full: to === end };
}
/** v0.10.38 · Bilan de l'année : chiffres, séances par mois, semaines actives, plus gros progrès et exercice favori. */
export function yearFacts(y = +dk().slice(0, 4)) {
  const ys = `${y}-01-01`, ye = `${y}-12-31`, to = ye < dk() ? ye : dk(), st = periodStats(ys, to);
  const ss = S.sessions.filter((s) => s.date >= ys && s.date <= to);
  const months = Array.from({ length: 12 }, (_, i) => ss.filter((s) => +s.date.slice(5, 7) === i + 1).length);
  const top = Math.max(0, ...months), best = top ? months.indexOf(top) : -1;
  const weeks = new Set<any>(ss.map((s) => weekStart(s.date))).size;
  const cnt: Record<string, number> = {};
  for (const s of ss) for (const r of s.results || []) if (r.outcome !== 'skip') cnt[r.name] = (cnt[r.name] || 0) + 1;
  const favE = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0], fav = favE ? { n: favE[0], k: favE[1] } : null;
  // plus gros progrès de force : meilleure force estimée de l'année, comparée à l'année d'avant (ou, à défaut, à sa première séance de l'année)
  // v0.10.313 : jamais une année avec grossesse ou naissance (review.ts › mamaIn), comme le bilan de l'année ; ni un mois, au-dessus
  let gain = null;
  if (!mamaIn(ys, to)) for (const n of Object.keys(cnt)) {
    if (catalogOf(n)?.bw) continue;
    const mine = ss.filter((s) => s.results.some((r) => r.name === n && r.outcome !== 'skip'));   // v0.10.309 : passé la toute première fois, l'exercice perdait tout son progrès de l'année
    const before = bestE1rm(n, S.sessions.filter((s) => s.date < ys)) || (mine.length > 2 ? bestE1rm(n, mine.slice(0, 1)) : null), now = bestE1rm(n, ss);
    if (before && now && now > before) { const p = Math.round(((now - before) / before) * 100); if (p > 0 && p < 400 && (!gain || p > gain.p)) gain = { n, p }; }
  }
  return { y, ys, to, st, months, best, weeks, fav, gain, full: to === ye };
}
export const shareYear = (y) => openCard('year', +y, tr('Bilan de {x}', { x: String(y) }));
/** Aperçu de l'image, puis « Partager » (feuille de partage du téléphone) ou « Enregistrer ». */
let shareGen = 0;
// v0.10.188 : un bouton Fermer dans chaque état (sans touche Échap ni geste retour, on restait coincé dans la feuille)
const closeBtn = () => ``;
export async function openShareImage(title, make, file, alt, text) {
  $('#sheet-title').textContent = title;
  const g = String(++shareGen);
  $('#sheet-body').innerHTML = `<div class="share-wait" data-g="${g}">${tr('Préparation de l\'image…')}</div>${closeBtn()}`;
  showSheet();
  let blob = null;
  try { blob = await make(); } catch (e) { blob = null; }
  // v0.10.161 : feuille fermée ou remplacée (autre partage) pendant la préparation : on ne l'écrase pas
  if ($('#sheet')?.hidden || !$('#sheet-body')?.querySelector?.(`.share-wait[data-g="${g}"]`)) return;
  if (!blob) { $('#sheet-body').innerHTML = `<p class="empty">${tr('Image impossible à créer sur cet appareil.')}</p>${closeBtn()}`; return; }
  if (SHARE.url) URL.revokeObjectURL(SHARE.url);
  Object.assign(SHARE, { blob, url: URL.createObjectURL(blob), name: file, text });
  const canShare = !!navigator.canShare?.({ files: [new File([blob], file, { type: 'image/png' })] });
  $('#sheet-body').innerHTML = `<img class="share-preview" src="${SHARE.url}" alt="${esc(alt)}">
    ${canShare ? `<button class="primary block with-ic" data-action="share-send">${ic('share')}${tr('Partager')}</button>` : ''}
    <a class="${canShare ? 'plain' : 'primary'} block share-dl" href="${SHARE.url}" download="${file}">${tr('Enregistrer l\'image')}</a>${closeBtn()}`;
}
export const slug = (t) => fold(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export function shareSession(id) {
  const s = id ? S.sessions.find((x) => x.id === id) : S.sessions[S.sessions.length - 1];   // v0.10.120 : séance introuvable : rien, pas la dernière à sa place
  if (!s) return;
  // v0.9.85 · depuis l'écran de fin, la photo déjà choisie est reprise
  const pic = UI.summary?.pic && s === summarySession() ? UI.summary.pic : '';
  if (pic) return loadImg(pic).then((img) => openCard('session', s, tr('Partager ta séance'), { photo: img }));
  return openCard('session', s, tr('Partager ta séance'));
}
export const shareProfile = () => openShareImage(tr('Ta carte profil'), profileImage, `forme-profil-${dk()}.png`, tr('Carte profil : niveau, séances, records et régularité'), tr('Mon profil Forme 💪'));
export function shareMonth(day = dk()) {
  const name = fromKey(monthStart(day)).toLocaleDateString(LOC(), { month: 'long', year: 'numeric' });
  return openCard('month', day, tr('Bilan de {x}', { x: name }));
}
export async function shareSend() {
  if (!SHARE.blob) return;
  const file = new File([SHARE.blob], SHARE.name, { type: 'image/png' });
  try { await navigator.share({ files: [file], text: SHARE.text || tr('Séance terminée avec Forme 💪') }); }
  catch (e) { if (e?.name !== 'AbortError') toast(tr('Partage impossible : enregistre l\'image puis envoie-la')); }   // annulé : rien ; autre erreur : on le dit (v0.10.120)
}
