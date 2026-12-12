'use strict';
/* Forme · render.js : Graphiques, rendu et navigation entre les écrans.
   Les fichiers js/*.js se chargent dans l'ordre d'index.html et partagent leurs variables. */

/* ---------- Graphiques (canvas, sans dépendance) ---------- */
function chart(id, o) {
  const c = document.getElementById(id);
  if (!c) return;
  const css = getComputedStyle(document.documentElement);
  const col = (v) => (v.startsWith('--') ? css.getPropertyValue(v).trim() : v);
  const dpr = window.devicePixelRatio || 1;
  const W = c.clientWidth, H = c.clientHeight;
  c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  const font = (s) => `500 ${s}px -apple-system, system-ui, Roboto, sans-serif`;
  const vals = o.series.flatMap((s) => s.data).filter((v) => v != null);
  if (!o.labels.length || !vals.length) {
    g.fillStyle = col('--muted'); g.textAlign = 'center'; g.font = font(14);
    g.fillText('Pas encore de données', W / 2, H / 2);
    return;
  }
  const pad = { l: 38, r: 6, t: 10, b: 22 };
  let min = Math.min(...vals), max = Math.max(...vals);
  if (min === max) { min -= 1; max += 1; }
  const sp = max - min; min -= sp * 0.12; max += sp * 0.12;
  const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b, band = iw / o.labels.length;
  const Xp = (i) => pad.l + band * (i + 0.5);
  const Yp = (v) => pad.t + ih - ((v - min) / (max - min)) * ih;

  g.font = font(11); g.lineWidth = 1; g.strokeStyle = col('--grid'); g.fillStyle = col('--muted');
  g.textAlign = 'right'; g.textBaseline = 'middle';
  for (let i = 0; i <= 3; i++) {
    const v = min + ((max - min) * i) / 3, y = Yp(v);
    g.beginPath(); g.moveTo(pad.l, y); g.lineTo(W - pad.r, y); g.stroke();
    g.fillText(kg(v), pad.l - 8, y);
  }
  g.textAlign = 'center'; g.textBaseline = 'top';
  const every = Math.ceil(o.labels.length / Math.max(1, Math.floor(iw / 46)));
  o.labels.forEach((l, i) => {
    if ((o.labels.length - 1 - i) % every !== 0) return;
    const half = g.measureText(l).width / 2;
    g.fillText(l, Math.min(Math.max(Xp(i), pad.l + half), W - half - 1), H - pad.b + 7);
  });
  for (const s of o.series) {
    g.strokeStyle = g.fillStyle = col(s.color); g.lineWidth = s.width || 2.4; g.lineJoin = g.lineCap = 'round';
    if (s.dash) g.setLineDash([5, 5]);
    g.beginPath();
    let on = false;
    s.data.forEach((v, i) => { if (v == null) { on = false; return; } if (!on) { g.moveTo(Xp(i), Yp(v)); on = true; } else g.lineTo(Xp(i), Yp(v)); });
    g.stroke(); g.setLineDash([]);
    if (s.dots !== false) s.data.forEach((v, i) => { if (v == null) return; g.beginPath(); g.arc(Xp(i), Yp(v), 3.4, 0, Math.PI * 2); g.fill(); });
    if (s.lastDot) {
      const i = s.data.findLastIndex((v) => v != null);
      if (i >= 0) { g.beginPath(); g.arc(Xp(i), Yp(s.data[i]), 4.5, 0, Math.PI * 2); g.fill(); }
    }
  }
}

/* =========================================================
   Rendu et navigation
   ========================================================= */

/** anim : 'fwd' | 'back' (glissement latéral), 'up' (entrée en séance), 'zoom' ; null = simple mise à jour */
function render(scrollTop = false, anim = null) {
  const inSession = !!S.active || !!UI.summary;
  document.body.classList.toggle('in-session', inSession);
  document.body.dataset.screen = S.active ? 'session' : UI.summary ? 'summary' : UI.rank ? 'rank' : UI.tab;
  if (S.active) {
    $('#subtitle').textContent = 'Séance en cours';
    $('#title').textContent = S.active.name;
    $('#view').innerHTML = sessionView();
  } else if (UI.summary) {
    $('#subtitle').textContent = 'Bravo';
    $('#title').textContent = 'Séance validée';
    $('#view').innerHTML = summaryView();
  } else if (UI.rank) {
    const R = rankState();
    $('#subtitle').textContent = `Saison ${R.n}`;
    $('#title').textContent = 'Ton rang';
    $('#view').innerHTML = rankView(R);
  } else {
    $('#subtitle').textContent = UI.tab === 'home' ? new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
    $('#title').textContent = UI.tab === 'home' ? `Salut ${S.settings.name || ''}`.trim() : TITLES[UI.tab];
    $('#view').innerHTML = VIEWS[UI.tab]();
  }
  // Badge de rang en haut de l'accueil
  const badge = $('#rank-badge');
  badge.hidden = inSession || UI.rank || UI.tab !== 'home';
  if (!badge.hidden) { const r = rankOf(rankState().lp); badge.innerHTML = `${emblem(r.t, 46)}<span><b>${r.label}</b><small>${r.lpIn} pts</small></span>`; }
  const v = $('#view');
  v.className = '';
  if (anim) {
    void v.offsetWidth; // relance l'animation
    v.classList.add('enter', `enter-${anim}`);
    const tb = $('#topbar');
    tb.classList.remove('anim'); void tb.offsetWidth; tb.classList.add('anim');
  }
  if (!inSession && !UI.rank) AFTER[UI.tab]?.();
  renderTabs();
  document.querySelectorAll('[data-since]').forEach((el) => { el.textContent = fmtDur((Date.now() - +el.dataset.since) / 1000); });
  countUp();
  ambient();
  mountSpin();
  if (scrollTop) window.scrollTo(0, 0);
}

/** Les chiffres qui changent défilent de l'ancienne valeur à la nouvelle (data-from). */
function countUp(root = document) {
  const els = [...root.querySelectorAll('[data-from]')];
  if (!els.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const jobs = els.map((el) => ({ el, a: +el.dataset.from, b: +el.textContent.replace(/\s/g, ''), sp: el.dataset.fmt === 'sp' }));
  els.forEach((el) => el.removeAttribute('data-from'));
  const t0 = performance.now(), D = 650;
  const step = (t) => {
    const k = Math.max(0, Math.min(1, (t - t0) / D)), e = 1 - (1 - k) ** 3;   // le 1er instant peut précéder t0 : pas de valeur négative
    for (const j of jobs) { const v = Math.round(j.a + (j.b - j.a) * e); j.el.textContent = j.sp ? v.toLocaleString('fr-FR') : v; }
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* Appui : un retour visuel net même sur un toucher très bref (l'état :active des mobiles dure
   souvent moins d'une image). La classe « pressed » reste au moins 120 ms ; un glissement
   (défilement) l'annule. Le reflet suit le doigt (--px, --py). */
const PRESS = 'button, .task, label.scan-photo, .food-month i[data-action], [role="button"]';
let pressEl = null, pressT = 0, pressX = 0, pressY = 0;
function releasePress(cancel = false) {
  const el = pressEl; if (!el) return;
  pressEl = null;
  const wait = cancel ? 0 : Math.max(0, 120 - (performance.now() - pressT));
  setTimeout(() => el.classList.remove('pressed'), wait);
}
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest?.(PRESS);
  if (!el || el.disabled) return;
  releasePress(true);
  pressEl = el; pressT = performance.now(); pressX = e.clientX; pressY = e.clientY;
  const r = el.getBoundingClientRect();
  el.style.setProperty('--px', `${e.clientX - r.left}px`); el.style.setProperty('--py', `${e.clientY - r.top}px`);
  el.classList.add('pressed');
}, { passive: true });
document.addEventListener('pointermove', (e) => { if (pressEl && Math.hypot(e.clientX - pressX, e.clientY - pressY) > 10) releasePress(true); }, { passive: true });
document.addEventListener('pointerup', () => releasePress(), { passive: true });
document.addEventListener('pointercancel', () => releasePress(true), { passive: true });
window.addEventListener('scroll', () => releasePress(true), { passive: true });
