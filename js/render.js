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

/* Pages d'onglet gardées en mémoire : en changeant d'onglet, on retrouve la page telle qu'on l'a laissée
   (même défilement, graphiques et objets 3D déjà là). Elle n'est reconstruite que si les données ont changé
   (save() incrémente DATA_V) ou si le jour a changé. */
const PAGES = {}, SCROLL = {};
let LAST = { key: null, v: -1, day: '' };
const pageKey = () => (!S.active && !UI.summary && !UI.rank ? UI.tab + (UI.editTpl ? `:${UI.editTpl}` : '') : null);
const pageValid = (k) => { const c = k && PAGES[k]; return !!c && c.v === DATA_V && c.day === dk() && c.nodes.length > 0; };

/** anim : 'fwd' | 'back' (glissement latéral), 'up' (entrée en séance), 'zoom' ; null = simple mise à jour */
function render(scrollTop = false, anim = null) {
  const v = $('#view'), key = pageKey(), leaving = LAST.key !== key;
  if (leaving && LAST.key) SCROLL[LAST.key] = window.scrollY;
  // changement d'écran latéral : la page qui s'en va glisse hors champ (c'est la vraie page, pas une copie)
  const lateral = anim === 'fwd' || anim === 'back';
  let gone = null;
  if (lateral && !reducedMotion()) gone = pageOut(anim);
  else if (leaving && LAST.key) { gone = [...v.childNodes]; gone.forEach((n) => n.remove()); }
  if (leaving && LAST.key && gone && gone.length) PAGES[LAST.key] = { nodes: gone, v: LAST.v, day: LAST.day };
  // pendant un glissement (ou à l'arrivée d'un balayage) : pas d'animations d'entrée en plus, tout est déjà là
  if (lateral || quietNext) quiet();
  quietNext = false;
  const inSession = !!S.active || !!UI.summary;
  document.body.classList.toggle('in-session', inSession);
  document.body.dataset.screen = S.active ? 'session' : UI.summary ? 'summary' : UI.rank ? 'rank' : UI.tab;
  $('#topbar').dataset.screen = document.body.dataset.screen;   // la barre sous le titre garde la couleur de SON écran
  // chaque page a ses couleurs dès sa construction (boutons, barres, calendrier) : rien ne change de couleur sous les yeux
  if (typeof ambientFor === 'function') {
    const cols = ambientFor(document.body.dataset.screen, document.documentElement.classList.contains('dark')).cols;
    [v, $('#topbar')].forEach((el) => pageColors(el, cols));
  }
  let reused = false;
  if (S.active) {
    $('#subtitle').textContent = 'Séance en cours';
    $('#title').textContent = S.active.name;
    v.innerHTML = sessionView();
  } else if (UI.summary) {
    $('#subtitle').textContent = 'Bravo';
    $('#title').textContent = 'Séance validée';
    v.innerHTML = summaryView();
  } else if (UI.rank) {
    const R = rankState();
    $('#subtitle').textContent = `Saison ${R.n}`;
    $('#title').textContent = 'Ton rang';
    v.innerHTML = rankView(R);
  } else {
    $('#subtitle').textContent = UI.tab === 'home' ? new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
    $('#title').textContent = UI.tab === 'home' ? `Salut ${S.settings.name || ''}`.trim() : TITLES[UI.tab];
    if (leaving && pageValid(key)) { v.replaceChildren(...PAGES[key].nodes); reused = true; }
    else v.innerHTML = VIEWS[UI.tab]();
  }
  if (key) delete PAGES[key];
  LAST = { key, v: DATA_V, day: dk() };
  // Badge de rang en haut de l'accueil (recréé seulement s'il change : pas d'image qui clignote)
  const badge = $('#rank-badge');
  badge.hidden = inSession || UI.rank || UI.tab !== 'home';
  if (!badge.hidden) { const r = rankOf(rankState().lp), html = `${emblem(r.t, 46)}<span><b>${r.label}</b><small>${r.lpIn} pts</small></span>`; if (badge.dataset.html !== html) { badge.innerHTML = html; badge.dataset.html = html; } }
  v.className = '';
  if (anim) {
    void v.offsetWidth; // relance l'animation
    v.classList.add('enter', `enter-${anim}`);
    const tb = $('#topbar');
    tb.classList.remove('anim', 'page-fwd', 'page-back'); void tb.offsetWidth; tb.classList.add('anim', `page-${anim}`);
  }
  if (!inSession && !UI.rank && !reused) AFTER[UI.tab]?.();
  renderTabs();
  document.querySelectorAll('[data-since]').forEach((el) => { el.textContent = fmtDur((Date.now() - +el.dataset.since) / 1000); });
  if (!reused) countUp();
  ambient();
  mountSpin();
  // en changeant d'onglet, on retrouve son défilement ; sinon (nouvel écran) on remonte en haut
  if (leaving && key && SCROLL[key] != null) window.scrollTo(0, SCROLL[key]);
  else if (scrollTop) window.scrollTo(0, 0);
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

/* =========================================================
   Pages : glissement latéral entre écrans, et balayage au doigt d'un onglet à l'autre
   ========================================================= */
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

let quietNext = false, quietT = 0;
function quiet() {
  document.body.classList.add('no-intro');
  clearTimeout(quietT); quietT = setTimeout(() => document.body.classList.remove('no-intro'), 700);
}
/** Couleurs d'une page, posées sur la page elle-même (la copie qui s'en va et l'aperçu gardent donc les leurs). */
function pageColors(el, cols) {
  if (!el || !cols) return;
  ['--a1', '--a2', '--a3'].forEach((v, i) => el.style.setProperty(v, cols[i]));
  el.style.setProperty('--glow', `color-mix(in srgb, ${cols[0]} 70%, transparent)`);
  el.style.setProperty('--accent-grad', `linear-gradient(90deg, ${cols[1]}, ${cols[0]})`);
}
const freezeColors = (el, cols) => { if (cols) pageColors(el, cols); };
/** Copie figée de l'écran qui s'en va : elle glisse hors champ (à gauche si on avance, à droite si on recule).
    from : position de départ en px (balayage en cours) ; sinon animation complète. */
function pageOut(dir, from = null, dur = 0.44) {
  document.querySelectorAll('.page-out').forEach((e) => e.remove());
  const tb = $('#topbar'), v = $('#view');
  if (!tb || !v || !v.firstChild) return null;
  const out = document.createElement('div');
  out.className = from == null ? `page-out ${dir}` : 'page-out';
  out.setAttribute('aria-hidden', 'true');
  out.style.top = `${-window.scrollY}px`;
  const ct = tb.cloneNode(true);
  [ct, ...ct.querySelectorAll('[id]')].forEach((e) => e.removeAttribute('id'));
  ct.classList.remove('anim', 'page-fwd', 'page-back');
  // la vraie page part avec ses dessins (graphiques, objets 3D) ; elle sera gardée pour un retour sans reconstruction
  const mv = document.createElement('main');
  ['--a1', '--a2', '--a3', '--glow', '--accent-grad'].forEach((p) => mv.style.setProperty(p, v.style.getPropertyValue(p)));
  const nodes = [...v.childNodes];
  mv.append(...nodes);
  out.append(ct, mv);
  document.body.appendChild(out);
  const done = () => { if (out.isConnected) out.remove(); };
  if (from == null) out.addEventListener('animationend', done, { once: true });
  else {
    out.style.transform = `translate3d(${from}px,0,0)`;
    void out.offsetWidth;
    out.style.transition = `transform ${dur}s cubic-bezier(.22,.8,.24,1)`;
    out.style.transform = `translate3d(${dir === 'fwd' ? -window.innerWidth : window.innerWidth}px,0,0)`;
    out.addEventListener('transitionend', done, { once: true });
  }
  setTimeout(done, 1500);   // au cas où l'animation ne se termine pas (onglet caché)
  return nodes;
}

/** En-tête d'un onglet (comme render) pour l'aperçu qui suit le doigt. */
function pageHead(tab) {
  const sub = tab === 'home' ? new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  const title = tab === 'home' ? `Salut ${S.settings.name || ''}`.trim() : TITLES[tab];
  let badge = '';
  if (tab === 'home') { const r = rankOf(rankState().lp); badge = `<span class="rank-badge">${emblem(r.t, 46)}<span><b>${r.label}</b><small>${r.lpIn} pts</small></span></span>`; }
  return `<header class="topbar" data-screen="${tab}"><div class="eyebrow">${esc(sub)}</div><h1>${esc(title)}</h1>${badge}</header>`;
}

const SW = { x0: 0, y0: 0, t0: 0, dx: 0, lock: null, peek: null, to: null, w: 0, busy: false };
function swipeAllowed(target) {
  if (SW.busy || S.active || UI.summary || UI.rank || UI.editTpl || !S.onboarded) return false;
  if (!$('#sheet')?.hidden || document.getElementById('celebrate') || document.getElementById('onboard')) return false;
  return !target.closest?.('input, select, textarea, canvas, .rank-spin, .glass-obj, .tabs, [data-noswipe], .sheet');
}
function makePeek(tab) {
  const p = document.createElement('div');
  p.className = 'page-peek'; p.setAttribute('aria-hidden', 'true');
  const kept = pageValid(tab);
  p.innerHTML = pageHead(tab) + '<main></main>';
  const m = p.querySelector('main');
  if (kept) m.append(...PAGES[tab].nodes);
  else { m.innerHTML = VIEWS[tab](); PAGES[tab] = { nodes: [...m.childNodes], v: DATA_V, day: dk() }; }   // construite une fois, réutilisée à l'arrivée
  freezeColors(p, typeof ambientFor === 'function' ? ambientFor(tab, document.documentElement.classList.contains('dark')).cols : null);
  p.style.top = `${-(SCROLL[tab] || 0)}px`;   // l'onglet voisin tel qu'on l'a laissé, au même défilement
  document.body.appendChild(p);
  if (!kept) AFTER[tab]?.();   // graphiques dessinés dans l'aperçu : la page qui arrive est déjà complète
  // l'objet en verre de l'accueil existe déjà : on le prête à l'aperçu
  const slot = p.querySelector('[data-glass="hero"]'), o = typeof AMB !== 'undefined' && AMB.objs.hero;
  if (slot && o) { slot.appendChild(o.cv); slot.classList.add('has-gl'); }
  return p;
}
function swipeMove(dx) {
  const tb = $('#topbar'), v = $('#view');
  const has = !!SW.to;
  const x = has ? dx : dx * 0.28;   // pas d'onglet de ce côté : ça résiste
  tb.style.transform = v.style.transform = `translate3d(${x}px,0,0)`;
  if (SW.peek) SW.peek.style.transform = `translate3d(${(dx < 0 ? SW.w : -SW.w) + x}px,0,0)`;
}
function swipeEnd(commit) {
  const tb = $('#topbar'), v = $('#view'), peek = SW.peek, to = SW.to, dir = SW.dx < 0 ? -1 : 1, W = SW.w;
  const ease = 'cubic-bezier(.22,.8,.24,1)';
  SW.busy = true;
  if (commit && to) {
    const x = SW.dx, left = Math.max(0.16, Math.min(0.34, (1 - Math.abs(x) / W) * 0.4));   // le reste du trajet, à vitesse constante
    const gone = pageOut(dir < 0 ? 'fwd' : 'back', x, left);     // l'ancienne page continue depuis le doigt
    if (gone && LAST.key) { PAGES[LAST.key] = { nodes: gone, v: LAST.v, day: LAST.day }; SCROLL[LAST.key] = window.scrollY; }
    [tb, v].forEach((e) => { e.style.transition = ''; e.style.transform = ''; });
    buzz(8);
    if (to === 'food') UI.foodDay = null;
    UI.tab = to; UI.editTpl = null; UI.rank = false;
    quietNext = true;
    render(true, null);                              // la vraie page, construite tout de suite…
    peek?.remove();
    const start = (dir < 0 ? W : -W) + x;            // …placée là où était l'aperçu
    [tb, v].forEach((e) => { e.style.transform = `translate3d(${start}px,0,0)`; });
    void v.offsetWidth;
    [tb, v].forEach((e) => { e.style.transition = `transform ${left}s ${ease}`; e.style.transform = 'translate3d(0,0,0)'; });
    setTimeout(() => { [tb, v].forEach((e) => { e.style.transition = ''; e.style.transform = ''; }); Object.assign(SW, { peek: null, to: null, lock: null, dx: 0, busy: false }); }, left * 1000 + 40);
    return;
  }
  [tb, v, peek].forEach((e) => { if (e) e.style.transition = `transform .28s ${ease}`; });
  tb.style.transform = v.style.transform = 'translate3d(0,0,0)';
  if (peek) peek.style.transform = `translate3d(${dir < 0 ? W : -W}px,0,0)`;
  setTimeout(() => {
    [tb, v].forEach((e) => { e.style.transition = ''; e.style.transform = ''; });
    // l'objet en verre prêté à l'aperçu revient à sa place
    const o = typeof AMB !== 'undefined' && AMB.objs.hero, slot = document.querySelector('#view [data-glass="hero"]');
    if (o && slot && o.cv.parentNode !== slot) slot.appendChild(o.cv);
    peek?.remove();
    Object.assign(SW, { peek: null, to: null, lock: null, dx: 0, busy: false });
  }, 290);
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1 || !swipeAllowed(e.target)) { SW.lock = 'no'; return; }
    const t = e.touches[0];
    Object.assign(SW, { x0: t.clientX, y0: t.clientY, t0: performance.now(), dx: 0, lock: null, w: window.innerWidth });
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (SW.lock === 'no' || SW.busy || e.touches.length !== 1) return;
    const t = e.touches[0], dx = t.clientX - SW.x0, dy = t.clientY - SW.y0;
    if (!SW.lock) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.3) { SW.lock = 'no'; return; }   // geste vertical : on laisse défiler
      SW.lock = 'x';
      releasePress(true);
      const i = TAB_ORDER.indexOf(UI.tab), j = i + (dx < 0 ? 1 : -1);
      SW.to = TAB_ORDER[j] || null;
      if (SW.to) SW.peek = makePeek(SW.to);
    }
    if (SW.lock !== 'x') return;
    e.preventDefault();
    // changement de sens pendant le geste : l'aperçu passe de l'autre côté
    const side = dx < 0 ? 1 : -1, want = TAB_ORDER[TAB_ORDER.indexOf(UI.tab) + side] || null;
    if (want !== SW.to) {
      SW.peek?.remove(); SW.peek = null; SW.to = want;
      if (want) SW.peek = makePeek(want);
    }
    SW.dx = dx; swipeMove(dx);
  }, { passive: false });
  const end = () => {
    if (SW.lock !== 'x') { SW.lock = null; return; }
    const v = Math.abs(SW.dx) / Math.max(1, performance.now() - SW.t0);
    swipeEnd(!!SW.to && (Math.abs(SW.dx) > SW.w * 0.28 || (v > 0.45 && Math.abs(SW.dx) > 40)));
  };
  document.addEventListener('touchend', end, { passive: true });
  document.addEventListener('touchcancel', () => { if (SW.lock === 'x') swipeEnd(false); SW.lock = null; }, { passive: true });
}
