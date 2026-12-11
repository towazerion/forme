'use strict';
/* Forme · share.js : image de séance à partager (story, message), dessinée sur un canvas.
   Aucune donnée ne part tant que l'utilisateur ne choisit pas lui-même où partager.
   Les fichiers js/*.js se chargent dans l'ordre d'index.html et partagent leurs variables. */

const SHARE = { blob: null, url: '' };

/** Charge une image SVG (mascotte) pour la dessiner sur le canvas. */
function svgImage(svg) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img); img.onerror = () => res(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.includes('xmlns') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'));
  });
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
/** Coupe un texte trop long avec « … ». */
function fitText(g, t, max) {
  if (g.measureText(t).width <= max) return t;
  while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t + '…';
}

async function sessionImage(s) {
  const W = 1080, H = 1350, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  try { await document.fonts?.load?.('800 40px Inter'); } catch (e) { /* police système */ }
  const F = (w, px) => `${w} ${px}px Inter, system-ui, sans-serif`;

  // fond : nuit bleutée, halos de la marque
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0f1b3d'); bg.addColorStop(.55, '#142a6b'); bg.addColorStop(1, '#2f5bea');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const halo = (x, y, r, col) => { const h = g.createRadialGradient(x, y, 0, x, y, r); h.addColorStop(0, col); h.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = h; g.fillRect(0, 0, W, H); };
  halo(900, 160, 520, 'rgba(91,155,255,.45)'); halo(120, 1250, 600, 'rgba(255,214,10,.16)');
  // motif de points
  g.fillStyle = 'rgba(255,255,255,.06)';
  for (let y = 30; y < 520; y += 34) for (let x = 30; x < W; x += 34) { g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); }

  const recs = s.results.filter((r) => r.record);
  const vol = sessionVolume(s), sets = sessionSets(s), min = Math.max(1, Math.round((s.duration || 0) / 60));

  // en-tête
  g.fillStyle = 'rgba(255,255,255,.7)'; g.font = F(700, 34);
  g.fillText(fmtDate(s.date, { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase(), 80, 130);
  g.fillStyle = '#fff'; g.font = F(800, 120);
  g.fillText(fitText(g, s.name, 640), 72, 260);
  g.fillStyle = '#ffd60a'; roundRect(g, 80, 292, 120, 12, 6); g.fill();

  // mascotte
  const m = await svgImage(mascot(recs.length ? 'proud' : 'happy', 300));
  if (m) g.drawImage(m, W - 360, 60, 290, 290);

  // chiffres
  const stats = [[`${min}`, 'min', 'durée'], [`${sets}`, '', 'séries'], vol >= 1000 ? [String(round1(vol / 1000)).replace('.', ','), 't', 'soulevés'] : [`${vol}`, 'kg', 'soulevés']];
  const sw = (W - 160 - 40) / 3;
  stats.forEach(([v, u, l], i) => {
    const x = 80 + i * (sw + 20), y = 380;
    g.fillStyle = 'rgba(255,255,255,.1)'; roundRect(g, x, y, sw, 200, 36); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#fff'; g.font = F(800, 88); const vw = g.measureText(v).width;
    g.font = F(700, 36); const uw = u ? g.measureText(u).width + 8 : 0;
    const x0 = x + (sw - vw - uw) / 2;
    g.font = F(800, 88); g.fillText(v, x0, y + 118);
    if (u) { g.font = F(700, 36); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(u, x0 + vw + 8, y + 118); }
    g.fillStyle = 'rgba(255,255,255,.7)'; g.font = F(600, 32); const lw = g.measureText(l).width; g.fillText(l, x + (sw - lw) / 2, y + 168);
  });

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
  // signature
  g.fillStyle = 'rgba(255,255,255,.9)'; g.font = F(800, 44); g.fillText('Forme', 80, H - 70);
  const fw = g.measureText('Forme').width;
  g.fillStyle = 'rgba(255,255,255,.55)'; g.font = F(600, 30); g.fillText('· ton coach de salle', 80 + fw + 16, H - 72);
  return new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
}

/** Aperçu de l'image, puis « Partager » (feuille de partage du téléphone) ou « Enregistrer ». */
async function shareSession(id) {
  const s = S.sessions.find((x) => x.id === id) || S.sessions[S.sessions.length - 1];
  if (!s) return;
  $('#sheet-title').textContent = 'Partager ta séance';
  $('#sheet-body').innerHTML = '<div class="share-wait">Préparation de l\'image…</div>';
  showSheet();
  const blob = await sessionImage(s);
  if (!blob) { $('#sheet-body').innerHTML = '<p class="empty">Image impossible à créer sur cet appareil.</p>'; return; }
  if (SHARE.url) URL.revokeObjectURL(SHARE.url);
  SHARE.blob = blob; SHARE.url = URL.createObjectURL(blob); SHARE.name = `forme-${s.date}-${norm(s.name).replace(/[^a-z0-9]+/g, '-')}.png`;
  const file = new File([blob], SHARE.name, { type: 'image/png' });
  const canShare = !!navigator.canShare?.({ files: [file] });
  $('#sheet-body').innerHTML = `<img class="share-preview" src="${SHARE.url}" alt="Image de la séance ${esc(s.name)}">
    ${canShare ? `<button class="primary block with-ic" data-action="share-send">${ic('share')}Partager</button>` : ''}
    <a class="${canShare ? 'plain' : 'primary'} block share-dl" href="${SHARE.url}" download="${SHARE.name}">Enregistrer l'image</a>`;
}
async function shareSend() {
  if (!SHARE.blob) return;
  const file = new File([SHARE.blob], SHARE.name, { type: 'image/png' });
  try { await navigator.share({ files: [file], text: 'Séance terminée avec Forme 💪' }); }
  catch (e) { /* partage annulé */ }
}
