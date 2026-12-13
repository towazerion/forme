import { blocksSec, paceTxt, stageTxt, trackBlocks, trackOf } from './cardio.ts';
import { $, S, addDays, dk, esc, fmtDate, fold, fromKey, kg, round1, weekStart, z2 } from './core.ts';
import { emblemSrc, rankOf, rankState } from './rank.ts';
import { bestE1rm, bestWeight } from './session.ts';
import { BADGES, badgeDone, fmtTons, monthStart, periodStats, sessionRecords, sessionSets, sessionVolume, weekStreak } from './stats.ts';
import { ic, showSheet } from './ui.ts';

/* Forme · share.js : images à partager (séance, carte profil, bilan du mois), dessinées sur un canvas.
   Aucune donnée ne part tant que l'utilisateur ne choisit pas lui-même où partager.
   Les fichiers js/*.js se chargent dans l'ordre d'index.html et partagent leurs variables. */

export const SHARE = { blob: null, url: '' };

/** Charge une image SVG (mascotte) pour la dessiner sur le canvas. */
/** Logo de l'app (icons/icon.svg) pour les images à partager. */
export function logoImage() {
  return new Promise((res) => { const img = new Image(); img.onload = () => res(img); img.onerror = () => res(null); img.src = 'icons/icon.svg'; });
}
export function svgImage(svg) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img); img.onerror = () => res(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.includes('xmlns') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'));
  });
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
      g.fillStyle = '#fff'; g.font = F(800, big); const vw = g.measureText(v).width;
      g.font = F(700, 34); const uw = u ? g.measureText(u).width + 8 : 0;
      const x0 = x + (sw - vw - uw) / 2;
      g.font = F(800, big); g.fillText(v, x0, y + h * .59);
      if (u) { g.font = F(700, 34); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(u, x0 + vw + 8, y + h * .59); }
      g.fillStyle = 'rgba(255,255,255,.7)'; g.font = F(600, stats.length > 3 ? 28 : 32); const lw = g.measureText(l).width; g.fillText(l, x + (sw - lw) / 2, y + h * .84);
    });
  };
  const box = (y, h) => { g.fillStyle = 'rgba(255,255,255,.08)'; roundRect(g, 80, y, W - 160, h, 36); g.fill(); };
  const sign = () => {
    g.fillStyle = 'rgba(255,255,255,.9)'; g.font = F(800, 44); g.fillText('Forme', 80, H - 70);
    const fw = g.measureText('Forme').width;
    g.fillStyle = 'rgba(255,255,255,.55)'; g.font = F(600, 30); g.fillText('· ton coach de salle', 80 + fw + 16, H - 72);
  };
  const blob = () => new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
  return { W, H, g, F, head, tiles, box, sign, blob };
}
export const tonsParts = (kgs) => (kgs >= 1000 ? [String(round1(kgs / 1000)).replace('.', ','), 't'] : [`${Math.round(kgs)}`, 'kg']);

export async function sessionImage(s) {
  if (s.cardio) return cardioImage(s);
  const { W, H, g, F, head, tiles, sign, blob } = await shareCanvas();
  const recs = s.results.filter((r) => r.record);
  const vol = sessionVolume(s), sets = sessionSets(s), min = Math.max(1, Math.round((s.duration || 0) / 60));

  head(fmtDate(s.date, { weekday: 'long', day: 'numeric', month: 'long' }), s.name);

  // mascotte
  const m = await logoImage();
  if (m) g.drawImage(m, W - 360, 60, 290, 290);

  // chiffres
  tiles([[`${min}`, 'min', 'durée'], [`${sets}`, '', 'séries'], [...tonsParts(vol), 'soulevés']], 380);

  // exercices
  const ROW = 66;
  let y = 640;
  const list = s.results.filter((r) => r.outcome !== 'skip').slice(0, 7);
  const boxEnd = y - 40 + 60 + list.length * ROW;
  g.fillStyle = 'rgba(255,255,255,.08)'; roundRect(g, 80, y - 40, W - 160, 60 + list.length * ROW, 36); g.fill();
  y += 22;
  for (const r of list) {
    g.fillStyle = r.record ? '#ffd60a' : '#fff'; g.font = F(650, 38);
    g.fillText(fitText(g, (r.record ? '★ ' : '') + r.name, 560), 120, y);
    const right = `${r.sets} × ${r.outcome === 'fail' || r.outcome === 'easy' ? (r.actual ?? r.reps) : r.reps}${r.w ? `  ·  ${kg(r.w)} kg` : ''}`;
    g.fillStyle = 'rgba(255,255,255,.75)'; g.font = F(600, 34);
    g.fillText(right, W - 120 - g.measureText(right).width, y);
    y += ROW;
  }
  if (s.results.filter((r) => r.outcome !== 'skip').length > list.length) { g.fillStyle = 'rgba(255,255,255,.55)'; g.font = F(600, 30); g.fillText(`+ ${s.results.length - list.length} autres`, 120, y - 10); }

  // bandeau records
  if (recs.length) {
    const by = Math.min(H - 220, boxEnd + 34);
    const gold = g.createLinearGradient(80, by, W - 80, by);
    gold.addColorStop(0, '#ffd15c'); gold.addColorStop(1, '#ff9500');
    g.fillStyle = gold; roundRect(g, 80, by, W - 160, 96, 48); g.fill();
    g.fillStyle = '#3d2500'; g.font = F(800, 40);
    const t = `🏆  ${recs.length} nouveau${recs.length > 1 ? 'x' : ''} record${recs.length > 1 ? 's' : ''}`;
    g.fillText(t, (W - g.measureText(t).width) / 2, by + 62);
  }
  sign();
  return blob();
}

/* ---------- Séance cardio : durée, calories, distance, le ruban des blocs et le parcours ---------- */
export async function cardioImage(s) {
  const { W, H, g, F, head, tiles, box, sign, blob } = await shareCanvas();
  const c = s.cardio, T = trackOf(c.track), min = Math.max(1, Math.round((s.duration || 0) / 60));
  head(fmtDate(s.date, { weekday: 'long', day: 'numeric', month: 'long' }), s.name);
  const m = await logoImage();
  if (m) g.drawImage(m, W - 360, 60, 290, 290);
  tiles([[`${min}`, 'min', 'd\'effort'], [`${c.kcal}`, 'kcal', 'brûlées'], c.km ? [kg(c.km), 'km', paceTxt(c.act, s.duration, c.km) || 'distance'] : [`${c.stage + 1}`, `/${c.n || T.stages.length}`, 'palier']], 380);
  // le ruban de la séance, aux couleurs de l'intensité
  const blocks = trackBlocks(c.track, c.stage), tot = blocksSec(blocks), cols = ['#34c759', '#ff9500', '#ff3b30'];
  box(640, 420);
  g.fillStyle = '#fff'; g.font = F(750, 44); g.fillText(fitText(g, T.name, W - 260), 120, 712);
  g.fillStyle = 'rgba(255,255,255,.75)'; g.font = F(600, 34); g.fillText(fitText(g, stageTxt(c.track, c.stage), W - 260), 120, 764);
  let x = 120;
  const bw = W - 240;
  for (const b of blocks) { const w = Math.max(3, (b.s / tot) * bw - 4); g.fillStyle = cols[b.i]; roundRect(g, x, 812, w, 54, 10); g.fill(); x += (b.s / tot) * bw; }
  // palier dans le parcours
  const n = c.n || T.stages.length;
  g.fillStyle = 'rgba(255,255,255,.75)'; g.font = F(600, 32); g.fillText(`Palier ${c.stage + 1} sur ${n}${c.up ? ' · validé !' : ''}`, 120, 938);
  for (let i = 0; i < n; i++) { g.fillStyle = i <= c.stage ? '#ffd60a' : 'rgba(255,255,255,.18)'; roundRect(g, 120 + i * ((W - 240) / n), 966, (W - 240) / n - 8, 18, 9); g.fill(); }
  const feel = { easy: 'Facile', ok: 'Bien', hard: 'Trop dur' }[c.feel];
  if (feel) { g.fillStyle = 'rgba(255,255,255,.6)'; g.font = F(600, 30); g.fillText(`Ressenti : ${feel}`, 120, 1030); }
  sign();
  return blob();
}

/* ---------- Carte profil : rang, chiffres, régularité, meilleurs records, badges ---------- */
export async function profileImage() {
  const { W, g, F, head, tiles, box, sign, blob } = await shareCanvas();
  const R = rankState(), r = rankOf(R.lp), all = S.sessions;
  head(`Profil · saison ${R.n}`, S.settings.name || 'Mon profil', 600);
  const em = await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = emblemSrc(r.t); });
  if (em) g.drawImage(em, W - 372, 36, 300, r.div ? 322 : 300);
  g.fillStyle = '#fff'; g.font = F(800, 40);
  const lbl = `${r.label} · ${r.lpIn} pts`; g.fillText(lbl, W - 222 - g.measureText(lbl).width / 2, 392);

  const vol = all.reduce((t, s) => t + sessionVolume(s), 0), recs = all.reduce((t, s) => t + sessionRecords(s), 0);
  tiles([[`${all.length}`, '', 'séances'], [...tonsParts(vol), 'soulevés'], [`${recs}`, '', 'records'], [`${weekStreak()}`, 'sem.', 'd\'affilée']], 430, 180);

  // régularité : 16 semaines, une colonne par semaine
  const weeks = 16, cell = 44, gap = 10, x0 = 80 + (W - 160 - (weeks * cell + (weeks - 1) * gap)) / 2, y0 = 700;
  box(640, 7 * (cell + gap) + 70 - gap + 30);
  g.fillStyle = 'rgba(255,255,255,.7)'; g.font = F(700, 28); g.fillText('RÉGULARITÉ · 16 SEMAINES', 120, 686);
  const today = dk(), start = addDays(weekStart(today), -7 * (weeks - 1)), days = new Set(all.map((s) => s.date));
  for (let w = 0; w < weeks; w++) for (let d = 0; d < 7; d++) {
    const k = addDays(start, w * 7 + d);
    if (k > today) continue;
    g.fillStyle = days.has(k) ? '#ffd60a' : 'rgba(255,255,255,.12)';
    roundRect(g, x0 + w * (cell + gap), y0 + 10 + d * (cell + gap), cell, cell, 10); g.fill();
  }
  // meilleurs records
  const best = [...new Set(all.flatMap((s) => s.results.map((x) => x.name)))].map((n) => ({ n, w: bestWeight(n) })).filter((x) => x.w).sort((a, b) => b.w - a.w).slice(0, 2);
  let y = 1158;
  for (const b of best) {
    g.fillStyle = '#ffd60a'; g.font = F(650, 36); g.fillText(fitText(g, `★ ${b.n}`, 640), 84, y);
    g.fillStyle = '#fff'; g.font = F(800, 38); const t = `${kg(b.w)} kg`; g.fillText(t, W - 84 - g.measureText(t).width, y);
    y += 54;
  }
  // badges gagnés
  const done = BADGES.filter(badgeDone);
  if (done.length) {
    const t = `${done.length} badge${done.length > 1 ? 's' : ''} : ${done.slice(-3).map((b) => b.name).join(', ')}`;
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
  for (const n of new Set(ss.flatMap((s) => s.results.map((r) => r.name)))) {
    const before = bestE1rm(n, S.sessions.filter((s) => s.date < ms)), now = bestE1rm(n, ss);
    if (before && now && now > before) { const p = Math.round(((now - before) / before) * 100); if (p > 0 && (!gain || p > gain.p)) gain = { n, p }; }
  }
  const big = ss.length ? ss.reduce((a, b) => (sessionVolume(b) > sessionVolume(a) ? b : a)) : null;
  return { ms, end, to, st, prev, gain, big, days: new Set(ss.map((s) => s.date)), full: to === end };
}
export async function monthImage(day) {
  const { W, g, F, head, tiles, box, sign, blob } = await shareCanvas();
  const M = monthFacts(day), name = fromKey(M.ms).toLocaleDateString('fr-FR', { month: 'long' });
  head(`Bilan ${M.full ? 'du mois' : 'en cours'} · ${fromKey(M.ms).getFullYear()}`, name[0].toUpperCase() + name.slice(1));
  const m = await logoImage();
  if (m) g.drawImage(m, W - 360, 60, 290, 290);
  const h = M.st.min >= 60 ? [`${Math.floor(M.st.min / 60)}`, `h${z2(M.st.min % 60)}`] : [`${M.st.min}`, 'min'];
  tiles([[`${M.st.n}`, '', 'séances'], [...h, 'à la salle'], [...tonsParts(M.st.vol), 'soulevés'], [`${M.st.rec}`, '', 'records']], 380, 180);

  // calendrier du mois : une pastille par jour, pleine les jours de séance
  const first = (fromKey(M.ms).getDay() + 6) % 7, n = +M.end.slice(8), rows = Math.ceil((first + n) / 7);
  const cell = 66, gx = (W - 160 - 7 * cell) / 8, gy = 10, top = 600;
  box(top, 70 + rows * (cell + gy) + 16);
  g.font = F(700, 26); g.fillStyle = 'rgba(255,255,255,.6)';
  ['L', 'M', 'M', 'J', 'V', 'S', 'D'].forEach((l, i) => { const x = 80 + gx + i * (cell + gx) + cell / 2; g.fillText(l, x - g.measureText(l).width / 2, top + 48); });
  for (let d = 1; d <= n; d++) {
    const i = first + d - 1, x = 80 + gx + (i % 7) * (cell + gx), y = top + 66 + Math.floor(i / 7) * (cell + gy), k = `${M.ms.slice(0, 8)}${z2(d)}`, on = M.days.has(k);
    g.fillStyle = on ? '#ffd60a' : k > M.to ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.12)';
    g.beginPath(); g.arc(x + cell / 2, y + cell / 2, cell / 2 - 3, 0, 7); g.fill();
    g.fillStyle = on ? '#3d2500' : 'rgba(255,255,255,.6)'; g.font = F(on ? 800 : 600, 26);
    const t = `${d}`; g.fillText(t, x + cell / 2 - g.measureText(t).width / 2, y + cell / 2 + 10);
  }
  // faits marquants
  const facts = [];
  if (M.prev.n && M.full) { const p = Math.round(((M.st.n - M.prev.n) / M.prev.n) * 100); facts.push(p > 0 ? `▲ ${p} % de séances en plus que le mois d'avant` : p === 0 ? 'Autant de séances que le mois d\'avant' : `${M.st.n} séances, contre ${M.prev.n} le mois d'avant`); }
  if (M.gain) facts.push(`★ +${M.gain.p} % de force sur ${M.gain.n}`);
  if (M.big && sessionVolume(M.big)) facts.push(`Plus grosse séance : ${fmtTons(sessionVolume(M.big))} (${M.big.name})`);
  let y = top + 70 + rows * (cell + gy) + 16 + 58;
  for (const f of facts.slice(0, 3)) {
    if (y > 1240) break;
    g.fillStyle = f.startsWith('★') ? '#ffd60a' : '#fff'; g.font = F(650, 34); g.fillText(fitText(g, f, W - 168), 84, y); y += 52;
  }
  sign();
  return blob();
}

/** Aperçu de l'image, puis « Partager » (feuille de partage du téléphone) ou « Enregistrer ». */
export async function openShareImage(title, make, file, alt, text) {
  $('#sheet-title').textContent = title;
  $('#sheet-body').innerHTML = '<div class="share-wait">Préparation de l\'image…</div>';
  showSheet();
  let blob = null;
  try { blob = await make(); } catch (e) { blob = null; }
  if (!blob) { $('#sheet-body').innerHTML = '<p class="empty">Image impossible à créer sur cet appareil.</p>'; return; }
  if (SHARE.url) URL.revokeObjectURL(SHARE.url);
  Object.assign(SHARE, { blob, url: URL.createObjectURL(blob), name: file, text });
  const canShare = !!navigator.canShare?.({ files: [new File([blob], file, { type: 'image/png' })] });
  $('#sheet-body').innerHTML = `<img class="share-preview" src="${SHARE.url}" alt="${esc(alt)}">
    ${canShare ? `<button class="primary block with-ic" data-action="share-send">${ic('share')}Partager</button>` : ''}
    <a class="${canShare ? 'plain' : 'primary'} block share-dl" href="${SHARE.url}" download="${file}">Enregistrer l'image</a>`;
}
export const slug = (t) => fold(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export function shareSession(id) {
  const s = S.sessions.find((x) => x.id === id) || S.sessions[S.sessions.length - 1];
  if (!s) return;
  return openShareImage('Partager ta séance', () => sessionImage(s), `forme-${s.date}-${slug(s.name)}.png`, `Image de la séance ${s.name}`, 'Séance terminée avec Forme 💪');
}
export const shareProfile = () => openShareImage('Ta carte profil', profileImage, `forme-profil-${dk()}.png`, 'Carte profil : rang, séances, records et régularité', 'Mon profil Forme 💪');
export function shareMonth(day = dk()) {
  const name = fromKey(monthStart(day)).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return openShareImage(`Bilan de ${name}`, () => monthImage(day), `forme-bilan-${monthStart(day).slice(0, 7)}.png`, `Bilan de ${name}`, `Mon bilan de ${name} sur Forme 💪`);
}
export async function shareSend() {
  if (!SHARE.blob) return;
  const file = new File([SHARE.blob], SHARE.name, { type: 'image/png' });
  try { await navigator.share({ files: [file], text: SHARE.text || 'Séance terminée avec Forme 💪' }); }
  catch (e) { /* partage annulé */ }
}
