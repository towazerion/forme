'use strict';
/* Forme · progress.js : Progrès et photos.
   Les fichiers js/*.js se chargent dans l'ordre d'index.html et partagent leurs variables. */

/* ---------- Progrès ---------- */
VIEWS.progress = () => {
  const prog = progressList();
  const names = [...new Set(S.sessions.flatMap((s) => s.results.filter((r) => r.w).map((r) => r.name)))];
  if (!names.includes(UI.statEx)) UI.statEx = names[0] || '';
  const icon = { done: ic('check', 'ok'), easy: ic('plus', 'blue'), fail: ic('x', 'warn'), skip: ic('skip', 'dim') };
  const recs = [...new Set(S.sessions.flatMap((s) => s.results.map((r) => r.name)))].map((n) => ({ name: n, w: bestWeight(n) })).filter((r) => r.w).sort((a, b) => b.w - a.w);
  return `
  ${weekRecap()}
  ${recoveryCard()}
  <div class="card">
    <h2>Poids</h2>
    <canvas class="chart" id="ch-weight" style="margin-top:12px"></canvas>
    <div class="legend"><span><i style="background:var(--blue)"></i>ton poids (moy. 7 j)</span><span><i class="dash"></i>objectif</span></div>
  </div>
  <div class="card">
    <h2 style="margin-bottom:6px">Charges</h2>
    ${prog.length ? prog.map((p) => `<div class="list-item"><span class="grow">${esc(p.name)}</span><span class="small muted">${kg(p.from)} → <b style="color:var(--text)">${kg(p.to)} kg</b></span></div>`).join('')
      : '<p class="empty">Tes progrès apparaîtront après ta première séance.</p>'}
    ${names.length ? `<select id="stat-ex" style="margin-top:14px">${names.map((n) => `<option ${n === UI.statEx ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      ${strengthTiles(UI.statEx)}
      <canvas class="chart" id="ch-ex" style="margin-top:12px"></canvas>
      <div class="legend"><span><i style="background:var(--brand)"></i>force max estimée</span><span><i class="dash"></i>charge utilisée</span></div>` : ''}
  </div>
  ${(() => {
    const names = [...new Set(S.templates.filter((t) => t.rotation).flatMap((t) => t.exercises.map((x) => x.name)))];
    const stuck = names.filter((n) => stagnation(n));
    return stuck.length ? `<div class="card"><h2 style="margin-bottom:6px">À surveiller</h2>
      ${stuck.map((n) => `<div class="list-item"><span class="grow">${esc(n)}<br><span class="small muted">pas de progrès depuis 4 séances</span></span><span class="pill orange">stagne</span></div>`).join('')}
      <p class="small muted" style="margin-top:10px">À ta prochaine séance, l'app te proposera d'alléger ou de changer d'exercice. Vérifie aussi ton sommeil et tes calories.</p></div>` : '';
  })()}
  ${recs.length ? `<div class="card"><h2 class="with-ic" style="margin-bottom:6px">${ic('trophy', 'gold')}Records</h2>
    ${recs.map((r) => `<div class="list-item"><span class="grow">${esc(r.name)}</span><b>${kg(r.w)} kg</b></div>`).join('')}</div>` : ''}
  ${photosCard()}
  <div class="card">
    <h2 style="margin-bottom:6px">Historique</h2>
    ${S.sessions.length ? S.sessions.slice(-20).reverse().map((s) => `<details class="list-item" style="display:block">
      <summary class="row nowrap"><span class="grow"><b>${esc(s.name)}</b><br><span class="small muted">${fmtDate(s.date, { weekday: 'long', day: 'numeric', month: 'long' })} · ${fmtDur(s.duration)}</span></span>${ic('chevR', 'chev')}</summary>
      <div class="small" style="margin-top:8px">${s.results.map((r) => `<div class="row between" style="padding:3px 0"><span class="with-ic">${icon[r.outcome]}${esc(r.name)}</span><span class="muted">${r.sets}×${r.outcome === 'fail' || r.outcome === 'easy' ? `${r.reps} (${r.actual})` : r.reps}${r.w ? ` · ${kg(r.w)} kg` : ''}</span></div>`).join('')}
        <button class="plain danger-text" data-action="session-del" data-id="${s.id}" style="margin-top:6px;padding-left:0">Supprimer cette séance</button></div>
    </details>`).join('') : '<p class="empty">Aucune séance pour l\'instant.</p>'}
  </div>`;
};
/** Force max estimée d'un exercice : aujourd'hui, et l'écart sur 30 jours. */
function strengthTiles(name) {
  const now = bestE1rm(name);
  if (!now) return '';
  const old = bestE1rm(name, S.sessions.filter((s) => s.date <= addDays(dk(), -30)));
  const first = bestE1rm(name, S.sessions.slice(0, S.sessions.findIndex((s) => s.results.some((r) => norm(r.name) === norm(name))) + 1));
  const d = old != null ? round1(now - old) : first != null ? round1(now - first) : null;
  return `<div class="stats two" style="margin-top:12px">
    <div class="stat good"><b>${kg(now)}<small>kg</small></b><span>force max estimée (1 rep)</span></div>
    <div class="stat ${d > 0 ? 'good' : ''}"><b>${d == null ? '–' : `${d >= 0 ? '+' : ''}${kg(d)}`}<small>kg</small></b><span>${old != null ? 'en 30 jours' : 'depuis le début'}</span></div>
  </div>`;
}
/** Récap de la semaine en cours (lundi → aujourd'hui). */
function weekRecap() {
  const today = dk(), ws = weekStart(today);
  const ss = S.sessions.filter((s) => s.date >= ws);
  const res = ss.flatMap((s) => s.results);
  const ups = res.filter((r) => r.next === 'weight' || r.next === 'reps').length;
  const recs = res.filter((r) => r.record).length;
  const a = avg7(today), b = avg7(addDays(today, -7));
  const dW = a != null && b != null ? a - b : null;
  const nDays = daysBetween(ws, today) + 1;
  const foodOk = [...Array(nDays)].filter((_, i) => foodStatus(addDays(ws, i)) === 'ok').length;
  const tile = (val, label, good) => `<div class="stat ${good ? 'good' : ''}"><b>${val}</b><span>${label}</span></div>`;
  return `<div class="card">
    <div class="row between" style="margin-bottom:12px"><h2>Cette semaine</h2><span class="small muted">depuis lundi</span></div>
    <div class="stats">
      ${tile(`${ss.length}<small>/${S.settings.perWeek}</small>`, 'séances', ss.length >= S.settings.perWeek)}
      ${tile(dW == null ? '–' : `${dW >= 0 ? '+' : ''}${kg(dW)}<small>kg</small>`, 'poids (7 j)', dW != null && dW > 0)}
      ${tile(ups, 'progressions', ups > 0)}
      ${tile(`${foodOk}<small>/${nDays}</small>`, 'jours kcal ok', foodOk === nDays)}
    </div>
    ${recs ? `<div class="hint with-ic" style="margin-top:12px">${ic('trophy', 'gold')}<span>${recs} nouveau${recs > 1 ? 'x' : ''} record${recs > 1 ? 's' : ''} cette semaine</span></div>` : ''}
  </div>`;
}

/* ---------- Photos (stockées sur le téléphone, dans IndexedDB) ---------- */
let PHOTOS = [];
const PDB = {
  open() {
    return (this.p ??= new Promise((res, rej) => {
      const r = indexedDB.open('forme', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
  },
  async run(mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction('photos', mode); const req = fn(tx.objectStore('photos'));
      tx.oncomplete = () => res(req?.result); tx.onerror = () => rej(tx.error);
    });
  },
  all() { return this.run('readonly', (s) => s.getAll()); },
  put(p) { return this.run('readwrite', (s) => s.put(p)); },
  del(id) { return this.run('readwrite', (s) => s.delete(id)); },
  clear() { return this.run('readwrite', (s) => s.clear()); },
};
async function loadPhotos() {
  try { PHOTOS = ((await PDB.all()) || []).sort((a, b) => a.date.localeCompare(b.date)); } catch (e) { PHOTOS = []; }
}

/** Réduit la photo (1280 px max, JPEG) pour qu'elle prenne peu de place. */
function compressPhoto(file, max = 1280, q = 0.82) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', q));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); };
    img.src = url;
  });
}

function photosCard() {
  const month = dk().slice(0, 7);
  const thisMonth = PHOTOS.some((p) => p.date.startsWith(month));
  const first = PHOTOS[0], last = PHOTOS[PHOTOS.length - 1];
  const fig = (p, label) => `<button class="photo" data-action="photo-open" data-id="${p.id}"><img src="${p.data}" alt="${label}" loading="lazy"><span>${label} · ${fmtDate(p.date, { day: 'numeric', month: 'short' })}</span></button>`;
  return `<div class="card">
    <div class="row between" style="margin-bottom:10px"><h2>Photos</h2><button class="tinted with-ic" data-action="photo-add">${ic('camera')}Ajouter</button></div>
    ${!thisMonth ? `<p class="small muted" style="margin-bottom:${PHOTOS.length ? 12 : 0}px">${PHOTOS.length ? 'Pas encore de photo ce mois-ci.' : 'Une photo par mois, même pose, même lumière : c\'est la meilleure mesure de ta transformation. Elles restent sur ton téléphone.'}</p>` : ''}
    ${PHOTOS.length >= 2 ? `<div class="compare">${fig(first, 'Avant')}${fig(last, 'Maintenant')}</div>` : ''}
    ${PHOTOS.length ? `<div class="thumbs">${[...PHOTOS].reverse().map((p) => `<button class="thumb" data-action="photo-open" data-id="${p.id}"><img src="${p.data}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
  </div>`;
}

AFTER.progress = () => {
  weightChart('ch-weight');
  if (UI.statEx) {
    const pts = S.sessions.map((s) => ({ date: s.date, r: s.results.find((r) => r.name === UI.statEx && r.w && r.outcome !== 'skip') })).filter((p) => p.r);
    chart('ch-ex', { labels: pts.map((p) => fmtDate(p.date, { day: 'numeric', month: 'numeric' })),
      series: [{ data: pts.map((p) => p.r.w), color: '--faint', dash: true, width: 1.8 }, { data: pts.map((p) => e1rm(p.r)), color: '--brand', width: 2.8 }] });
  }
};

function weightChart(id) {
  const today = dk();
  const W = weightStatus();
  const start = S.weights.length ? S.weights.reduce((m, w) => (w.date < m ? w.date : m), today) : today;
  const end = [addDays(today, 30), W.final?.date || today].sort()[0];
  const days = [...Array(daysBetween(start, end) + 1)].map((_, i) => addDays(start, i));
  chart(id, {
    labels: days.map((d) => fmtDate(d, { day: 'numeric', month: 'numeric' })),
    series: [
      { data: days.map((d) => targetAt(d)), color: 'rgba(60,60,67,.38)', dash: true, dots: false, width: 1.5 },
      { data: days.map((d) => (d <= today ? avg7(d) : null)), color: '--blue', dots: false, lastDot: true, width: 2.6 },
    ],
  });
}
