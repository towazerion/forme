import { inSess, syncMini } from './pace.ts';
import { newsNew } from './news.ts';
import { AFTER, TAB_ORDER, TITLES, VIEWS } from './consts.ts';
import { avatar } from './amis.ts';
import { $, DATA_V, S, UI, dk, esc, fmtDate, fmtDur, kg, duringRender } from './core.ts';
import { LOC, enLoaded, getLang, loadEN, nf, setLang, tr } from './i18n.ts';
import { syncBell } from './feedlife.ts';
import { logAppError } from './errors.ts';
import { syncGate } from './friends.ts';
import { ambient, ambientFor, fxOn, mountSpin, rootColors } from './fx.ts';
import { levelView } from './level.ts';
import { go, renderTabs } from './main.ts';
import { mamaBoot } from './mama.ts';
import { sessionView, summaryView } from './session.ts';
import { buzz, ic, toastFollow } from './ui.ts';
import type { Ev } from './types.ts';

/* Forme · render.ts : Graphiques, rendu et navigation entre les écrans.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/* ---------- Graphiques (canvas, sans dépendance) ---------- */
/** v0.10.90 · ce que TalkBack lit pour une courbe (un canvas ne dit rien) : titre, première et dernière valeur de la
    courbe principale (la dernière série), avec leurs dates. */
export function chartLabel(o) {
  const main = o.series?.[o.series.length - 1]?.data || [];
  const idx = main.map((v, i) => (v == null || Number.isNaN(+v) ? -1 : i)).filter((i) => i >= 0);
  if (!idx.length) return o.title || '';
  const f = (v) => `${(Math.round(+(o.conv ? o.conv(+v) : v) * 10) / 10).toLocaleString(LOC())}${o.unit ? `\u00a0${o.unit}` : ''}`;
  const a = idx[0], b = idx[idx.length - 1];
  return a === b ? tr('{t} : {v} le {d}', { t: o.title || '', v: f(main[a]), d: o.labels?.[a] ?? '' })
    : tr('{t} : {a} le {d1}, {b} le {d2}', { t: o.title || '', a: f(main[a]), d1: o.labels?.[a] ?? '', b: f(main[b]), d2: o.labels?.[b] ?? '' });
}
export function chart(id, o) {
  const c = document.getElementById(id) as HTMLCanvasElement;
  if (!c) return;
  if (o.title) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', chartLabel(o)); }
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
    g.fillText(tr('Pas encore de données'), W / 2, H / 2);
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
    g.fillText(kg(max - min >= 8 ? Math.round(v) : Math.round(v * 10) / 10), pad.l - 8, y);   // v0.9.99 : graduations arrondies (179, pas 179,29)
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
    if (s.line !== false) {   // v0.9.99 : line false = des points seuls (les pesées sous la moyenne)
      g.beginPath();
      let on = false;
      s.data.forEach((v, i) => { if (v == null) { on = false; return; } if (!on) { g.moveTo(Xp(i), Yp(v)); on = true; } else g.lineTo(Xp(i), Yp(v)); });
      g.stroke();
    }
    g.setLineDash([]);
    if (s.faint) g.globalAlpha = 0.38;
    if (s.dots !== false) s.data.forEach((v, i) => { if (v == null) return; g.beginPath(); g.arc(Xp(i), Yp(v), s.faint ? 2.8 : 3.4, 0, Math.PI * 2); g.fill(); });
    g.globalAlpha = 1;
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
export const PAGES = {}, SCROLL = {};
export let LAST = { key: null, v: -1, day: '' };
export const pageKey = () => (!inSess() && !UI.summary && !UI.rank ? UI.tab + (UI.editTpl ? `:${UI.editTpl}` : '') : null);
export const pageValid = (k) => { const c = k && PAGES[k]; return !!c && c.v === DATA_V && c.day === dk() && c.nodes.length > 0; };

/** v0.9.89 · redessiner sans rien casser : pas de séance, de feuille ouverte ni de champ en cours de saisie.
    Sinon on attend que le champ perde le focus (redessiné à ce moment-là). */
let pendingRender = false;
export function canRerender() {
  const sheet = $('#sheet') && !$('#sheet').hidden, typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') || !!(document.activeElement as HTMLElement)?.isContentEditable;
  if (typing && !sheet && !inSess()) pendingRender = true;
  return !inSess() && !UI.summary && !sheet && !typing;
}
if (typeof document.addEventListener === 'function') document.addEventListener('focusout', () => setTimeout(() => { if (pendingRender && canRerender()) { pendingRender = false; render(); } }, 50));
/** anim : 'fwd' | 'back' (glissement latéral), 'up' (entrée en séance), 'zoom' ; null = simple mise à jour */
/** v0.10.45 · textes fixes d'index.html (minuteur, cloche, rang, navigation) dans la langue choisie. */
let staticLang = '';
function syncStatic() {
  if (staticLang === getLang() || typeof document === 'undefined') return;
  staticLang = getLang();
  const set = (sel, attr, fr) => { const el = document.querySelector(sel); if (!el) return; if (attr) el.setAttribute(attr, tr(fr)); else el.textContent = tr(fr); };
  set('#rank-badge', 'aria-label', 'Voir mon rang');
  set('[data-action="timer-add"][data-sec="-15"]', 'aria-label', 'Retirer 15 secondes');
  set('[data-action="timer-add"][data-sec="15"]', 'aria-label', 'Ajouter 15 secondes');
  set('#timerbar [data-action="timer-stop"]', '', 'Stop');
  set('#timerbar .tb-main', 'title', 'Voir le repos en grand');
  set('#tabs', 'aria-label', 'Navigation principale');
}
/** Largeur de l'écran, lue une fois puis à chaque changement de taille : lire innerWidth au milieu d'un affichage oblige le navigateur à tout mettre en page. */
let WW = 0; const winW = () => (WW ||= globalThis.innerWidth || 375); if (typeof window.addEventListener === 'function') window.addEventListener('resize', () => { WW = 0; });
/** Avatar en haut à droite : ouvre le Profil (v0.9.31). Caché en séance, sur le rang et sur le Profil lui-même. */
function syncMe() {
  let b = $('#me-btn');
  if (!b) { $('#topbar').insertAdjacentHTML('beforeend', '<button id="me-btn" class="me-btn" data-action="goto" data-tab="settings" hidden></button>'); b = $('#me-btn'); }
  b.setAttribute('aria-label', tr('Mon profil et mes réglages'));   // v0.10.45 : dans la langue choisie
  const off = inSess() || !!UI.summary || !!UI.rank || UI.tab === 'settings';
  b.hidden = off; b.classList.toggle('has-news', newsNew());   // v0.10.214 : pastille des nouveautés
  $('#topbar').classList.toggle('has-me', !off);
  // v0.10.247 · loupe : sur chaque onglet. v0.10.262 : toujours là, c'est le titre qui rétrécit (avant, elle disparaissait de l'accueil dès un prénom de 4 lettres)
  let f = $('#find-btn'); if (!f) { $('#topbar').insertAdjacentHTML('beforeend', `<button id="find-btn" class="notif-bell find-btn" data-action="find-open" hidden>${ic('search')}</button>`); f = $('#find-btn'); }
  f.setAttribute('aria-label', tr('Chercher dans Forme'));
  const bell = $('#notif-bell') && !$('#notif-bell').hidden;
  f.hidden = inSess() || !!UI.summary || !!UI.rank || !S.onboarded; f.classList.toggle('two', !!bell);
  // place du titre à gauche des ronds : il rétrécit d'un quart au plus, puis passe à la ligne
  const h1 = $('#title'), icons = f.hidden ? 0 : (off ? 56 : 112) + (bell ? 56 : 0), need = (h1.textContent || '').length * 17.5, avail = Math.min(winW(), 560) - 36 - icons;
  if (h1.style) { h1.style.fontSize = icons && need > avail ? `${(2.125 * Math.max(0.76, avail / need)).toFixed(3)}rem` : ''; h1.style.paddingRight = icons && need > avail ? `${icons - 8}px` : ''; }
  const l = esc(((S.settings.name || '').trim()[0] || '?').toUpperCase()), k = `${l}|${S.settings.av || ''}|${(S.settings.avPhoto || '').length}`;
  if (b.dataset.l !== k) { b.innerHTML = avatar('me', S.settings.name, true); b.dataset.l = k; }   // ma photo, Lumi ou mon initiale (profile.ts)
}

/** v0.10.1 · l'élément qui a le focus, décrit par ses attributs (le même bouton se retrouve après avoir redessiné l'écran). */
const FOCUS_ATTRS = ['data-action', 'data-i', 'data-id', 'data-s', 'data-k', 'data-t', 'data-d', 'data-o', 'data-v', 'data-u', 'data-l', 'data-g', 'data-n'];
export function focusSig(el) {
  if (!el || !el.closest?.('#view') || el === document.body) return null;
  if (el.id) return `#${CSS.escape(el.id)}`;
  const parts = FOCUS_ATTRS.filter((a) => el.hasAttribute?.(a)).map((a) => `[${a}="${CSS.escape(el.getAttribute(a))}"]`);
  return parts.length ? el.tagName.toLowerCase() + parts.join('') : null;
}
// l'en-tête de la carte du jour est un bouton (il la déplie) : il compte comme un titre
const HEADS = 'h2, h3, .section-label, #hero .fold-head', headTxt = (h) => ((h.querySelector?.('.hero-title') || h).textContent || '').trim();
const MAIN = ['set-done', 'outcome', 'finish'].map((a) => `[data-action="${a}"]:not([disabled])`).join(', ');
/** v0.10.287 · les intertitres au-dessus d'un bouton, du plus proche au plus lointain : s'il disparaît, le focus se pose sur l'un d'eux. */
export function headsBefore(el): string[] {
  const out: string[] = [];
  for (const h of el?.closest?.('#view')?.querySelectorAll?.(HEADS) || []) { if (!(h.compareDocumentPosition(el) & 4)) break; out.unshift(headTxt(h)); }
  return out;
}
/** v0.10.287 · où poser le focus après avoir redessiné : le même bouton ; s'il est grisé, son voisin (« Plus tôt » pour « Plus tard ») ;
    s'il a disparu, le bouton principal en séance, sinon l'intertitre le plus proche encore là. Rien : au titre de l'écran. */
export function landOn(v, sig: string | null, near: string[] = [], sess = false) {
  const hit = sig ? v.querySelector(sig) : null; if (hit && !hit.disabled) return hit;
  const act = hit?.dataset?.action, twin = act && hit.parentElement?.querySelector(`[data-action="${act}"]:not([disabled])`); if (twin) return twin;
  const main = sess ? v.querySelector(MAIN) : null; if (main) return main;
  const H: any[] = near.length ? [...v.querySelectorAll(HEADS)] : [];
  for (const t of near) { const h = H.find((x) => headTxt(x) === t); if (h) return h; }
  return null;
}
/** Le titre de l'endroit : la séance en cours, le club ouvert, ou l'écran. */
const placeTitle = () => document.querySelector('#view .session-head h1, #view .cl-hero h2') || $('#title');
function focusOn(el) {
  if (!el || el === document.activeElement) return;
  if (/^(H\d|DIV)$/.test(el.tagName)) el.tabIndex = -1;
  try { el.focus?.({ preventScroll: true }); } catch (e) { /* ignoré */ }
}
/** Personne n'a le focus (ni saisie, ni barre de repos), et aucune fenêtre n'est par-dessus : on peut le poser. */
const focusLost = () => (!document.activeElement || document.activeElement === document.body) && !document.querySelector('#flow, #restbig, #celebrate');
/** Feuille fermée alors que le bouton qui l'avait ouverte n'est plus là (ui.ts). went : on a changé d'endroit, c'est son titre qui se lit. */
export function focusAfter(sig: string | null, near: string[], went = false) {
  const a = document.activeElement; if (a && a !== document.body && !a.closest?.('#sheet')) return;
  focusOn((!went && landOn($('#view'), sig, near, inSess())) || placeTitle());
}
/** v0.10.287 · l'endroit affiché : l'écran, la séance ouverte dans l'éditeur, le club ouvert. L'éditeur et le club gardent le même onglet : rien ne disait qu'on avait changé d'endroit. */
export const placeNow = () => `${document.body.dataset.screen}|${pageKey() || ''}|${UI.tab === 'friends' ? UI.club || '' : ''}`;
let PLACE = '', CAME: { from: string; sig: string | null } | null = null;

/** v0.10.79 · un écran qui plante en se dessinant (donnée abîmée, cas imprévu) ne laisse pas une page vide ou figée :
    un message, une sauvegarde à portée de main, réessayer ou revenir à l'accueil. L'erreur part comme les autres (errors.ts). */
export function safeView(fn: () => string): string {
  try { return fn(); }
  catch (e) {
    console.error(e); logAppError(e);
    const home = !inSess() && !UI.summary && !UI.rank && UI.tab !== 'home';
    return `<div class="card view-err" role="alert"><h2>${tr('Cet écran n\'a pas pu s\'afficher')}</h2>
      <p class="muted">${tr('Tes données ne sont pas touchées. Par précaution, exporte une sauvegarde, puis réessaie.')}</p>
      <button class="tinted block" data-action="export">${ic('share')}${tr('Exporter')}</button>
      <button class="plain block" data-action="view-retry">${tr('Réessayer')}</button>
      ${home ? `<button class="plain block" data-action="goto" data-tab="home">${tr('Accueil')}</button>` : ''}</div>`;
  }
}

export function render(scrollTop = false, anim = null) { duringRender(() => renderN(scrollTop, anim)); }
function renderN(scrollTop = false, anim = null) {
  winW();   // v0.10.289 : largeur lue avant de remplir la page (après, le navigateur devait tout mettre en page deux fois : 0,1 à 0,2 s à l'ouverture sur un téléphone lent)
  // v0.10.12 · la langue suit le réglage (il peut aussi arriver d'un autre appareil par la synchro) : pages gardées et onglets à refaire
  if (getLang() !== (S.settings.lang === 'en' ? 'en' : 'fr')) { setLang(S.settings.lang); for (const k of Object.keys(PAGES)) delete PAGES[k]; const tb = document.getElementById('tabs'); if (tb) tb.dataset.ready = ''; }
  // v0.10.75 · anglais arrivé par la synchro sans dictionnaire chargé : on le charge, puis on redessine (pages gardées refaites)
  if (getLang() === 'en' && !enLoaded()) loadEN().then(() => { for (const k of Object.keys(PAGES)) delete PAGES[k]; const tb = document.getElementById('tabs'); if (tb) tb.dataset.ready = ''; render(); }).catch(() => {});
  if (typeof syncGate === 'function') syncGate();   // compte obligatoire : écran de connexion par-dessus (friends.ts)
  const v = $('#view'), key = pageKey(), leaving = LAST.key !== key;
  // le focus posé sur un intertitre (bouton disparu) y reste si l'écran se redessine encore (réponse du serveur)
  const cur = document.activeElement, was = focusSig(cur), sig = !leaving ? was : null, onHead = !leaving && !was && !!cur?.closest?.('#view') && cur.matches(HEADS) && headTxt(cur), near = sig ? headsBefore(cur) : onHead ? [onHead, ...headsBefore(cur)] : [], placeWas = PLACE;
  if (leaving && LAST.key) SCROLL[LAST.key] = window.scrollY;
  let gone = null;
  if (leaving && LAST.key) { gone = [...v.childNodes]; gone.forEach((n) => n.remove()); }
  if (leaving && LAST.key && gone && gone.length) PAGES[LAST.key] = { nodes: gone, v: LAST.v, day: LAST.day };
  const sess = inSess(), inSession = sess || !!UI.summary;
  document.body.classList.toggle('in-session', inSession);
  document.body.dataset.screen = sess ? 'session' : UI.summary ? 'summary' : UI.rank ? 'rank' : UI.tab;
  $('#topbar').dataset.screen = document.body.dataset.screen;   // la barre sous le titre garde la couleur de SON écran
  // chaque page a ses couleurs dès sa construction (boutons, barres, calendrier) : rien ne change de couleur sous les yeux
  repaintColors();
  $('#topbar').hidden = sess;   // v0.10.232 : la séance a son propre en-tête, sur une ligne
  let reused = false;
  // v0.10.246 · l'animation d'entrée se relance ici, page vide : un seul calcul de style pour tout l'écran ensuite (avant : trois)
  const tb = $('#topbar');
  if (anim) { v.className = ''; tb.classList.remove('anim', 'page-fwd', 'page-back'); if (!leaving) v.replaceChildren(); void v.offsetWidth; }
  if (sess) {
    $('#subtitle').textContent = tr('Séance en cours');
    $('#title').textContent = tr(S.active.name);
    v.innerHTML = safeView(sessionView);
  } else if (UI.summary) {
    $('#subtitle').textContent = tr('Bravo');
    $('#title').textContent = tr('Séance validée');
    v.innerHTML = safeView(summaryView);
  } else if (UI.rank) {
    $('#subtitle').textContent = tr('Force');
    $('#title').textContent = tr('Ton niveau');
    v.innerHTML = safeView(levelView);
  } else {
    $('#subtitle').textContent = UI.tab === 'home' ? fmtDate(dk(), { weekday: 'long', day: 'numeric', month: 'long' }) : '';
    $('#title').textContent = UI.tab === 'home' ? (S.settings.name ? tr('Salut {name}', { name: S.settings.name }) : tr('Salut')) : tr(TITLES[UI.tab]);
    if (UI.tab === 'settings' && !UI.editTpl) $('#subtitle').innerHTML = `<button class="back-link" data-action="profile-back">${ic('chevL')}${tr('Retour')}</button>`;
    if (leaving && pageValid(key)) { v.replaceChildren(...PAGES[key].nodes); reused = true; }
    else v.innerHTML = safeView(() => VIEWS[UI.tab]());
  }
  // v0.10.287 : l'éditeur s'annonce par le nom de la séance ; à l'écran, le titre ne change pas
  const ed = !inSession && !UI.rank && UI.tab === 'settings' && UI.editTpl ? S.templates.find((t) => t.id === UI.editTpl) : null;
  if (ed) $('#title').setAttribute('aria-label', tr('Modifier « {x} »', { x: tr(ed.name) })); else $('#title').removeAttribute('aria-label');
  if (key) delete PAGES[key];
  LAST = { key, v: DATA_V, day: dk() };
  // Badge de rang en haut de l'accueil (recréé seulement s'il change : pas d'image qui clignote)
  const badge = $('#rank-badge');
  syncBell();   // cloche des notifications (js/feedlife.ts)
  syncMe();
  syncStatic();
  badge.hidden = true;   // v0.9.11 : le rang est une pastille dans la carte du jour (js/home.ts)
  v.className = '';
  if (anim) {
    v.classList.add('enter', `enter-${anim}`); tb.classList.add('anim', `page-${anim}`);
  }
  if (!inSession && !UI.rank && !reused) AFTER[UI.tab]?.();
  renderTabs();
  syncMini();   // v0.10.239 : barre « séance en cours »
  document.querySelectorAll<HTMLInputElement>('[data-since]').forEach((el) => { el.textContent = fmtDur((Date.now() - +el.dataset.since) / 1000); });
  if (!reused) countUp();
  ambient();
  mountSpin();
  // en changeant d'onglet, on retrouve son défilement ; sinon (nouvel écran) on remonte en haut
  if (leaving && key && SCROLL[key] != null) window.scrollTo(0, SCROLL[key]);
  else if (scrollTop) window.scrollTo(0, 0);
  toastFollow();
  PLACE = placeNow();
  // le retour ne compte qu'une fois (rouvrir la même séance s'annonçait par son bouton « Retour »), et reprendre sa séance se lit toujours par son nom
  const moved = !!placeWas && placeWas !== PLACE, ret = moved && CAME?.from === PLACE, back = ret && !sess ? CAME.sig : null;
  if (moved) CAME = ret ? null : { from: placeWas, sig: was };
  // v0.10.1 · en séance, une série validée : le focus va au bouton de la série suivante (ou au même exercice). v0.10.287 : bouton disparu ailleurs : à l'intertitre le plus proche
  if ((sig || onHead) && !moved) { const el = landOn(v, sig, near, sess); if (el) focusOn(el); else if (focusLost()) focusOn(placeTitle()); }
  // v0.10.244 · nouvel écran : si le bouton touché a disparu, le focus va au titre (le lecteur d'écran annonce où l'on est). v0.10.287 : aussi pour l'éditeur et les clubs ; au retour, sur le bouton d'où l'on était parti
  else if (moved && focusLost() && $('#sheet')?.hidden !== false) focusOn((back && v.querySelector(back)) || (sig && v.querySelector(sig)) || placeTitle());
}

/** Les chiffres qui changent défilent de l'ancienne valeur à la nouvelle (data-from). */
export function countUp(root = document) {
  const els = [...root.querySelectorAll<HTMLInputElement>('[data-from]')];
  if (!els.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // v0.10.188 : valeur finale lue dans data-to (en anglais « 1,234 » relu donnait NaN), puis écrite dans la langue choisie
  const jobs = els.map((el) => ({ el, a: +el.dataset.from, b: el.dataset.to != null ? +el.dataset.to : +el.textContent.replace(/\s/g, ''), sp: el.dataset.fmt === 'sp' })).filter((j) => Number.isFinite(j.a) && Number.isFinite(j.b));
  els.forEach((el) => el.removeAttribute('data-from'));
  const t0 = performance.now(), D = 650;
  const step = (t) => {
    const k = Math.max(0, Math.min(1, (t - t0) / D)), e = 1 - (1 - k) ** 3;   // le 1er instant peut précéder t0 : pas de valeur négative
    for (const j of jobs) { const v = Math.round(j.a + (j.b - j.a) * e); j.el.textContent = j.sp ? nf(v) : String(v); }
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* Appui : un retour visuel net même sur un toucher très bref (l'état :active des mobiles dure
   souvent moins d'une image). La classe « pressed » reste au moins 120 ms ; un glissement
   (défilement) l'annule. Le reflet suit le doigt (--px, --py). */
export const PRESS = 'button, .task, label.scan-photo, .food-month i[data-action], [role="button"]';
export let pressEl = null, pressT = 0, pressX = 0, pressY = 0;
export function releasePress(cancel = false) {
  const el = pressEl; if (!el) return;
  pressEl = null;
  const wait = cancel ? 0 : Math.max(0, 120 - (performance.now() - pressT));
  setTimeout(() => el.classList.remove('pressed'), wait);
}
document.addEventListener('pointerdown', (e: Ev) => {
  const el = e.target.closest?.<HTMLButtonElement>(PRESS);
  if (!el || el.disabled) return;
  releasePress(true);
  pressEl = el; pressT = performance.now(); pressX = e.clientX; pressY = e.clientY;
  const r = el.getBoundingClientRect();
  el.style.setProperty('--px', `${e.clientX - r.left}px`); el.style.setProperty('--py', `${e.clientY - r.top}px`);
  el.classList.add('pressed');
}, { passive: true });
document.addEventListener('pointermove', (e: Ev) => { if (pressEl && Math.hypot(e.clientX - pressX, e.clientY - pressY) > 10) releasePress(true); }, { passive: true });
document.addEventListener('pointerup', () => releasePress(), { passive: true });
document.addEventListener('pointercancel', () => releasePress(true), { passive: true });
window.addEventListener('scroll', () => releasePress(true), { passive: true });

/* =========================================================
   Pages : couleurs par page, et balayage au doigt d'un onglet à l'autre
   ========================================================= */
/** v0.10.1 · couleurs de l'écran affiché (aussi appelé seul au changement de thème, sans redessiner la page). */
export function repaintColors() {
  if (typeof ambientFor !== 'function') return;
  const cols = ambientFor(document.body.dataset.screen, document.documentElement.classList.contains('dark')).cols;
  if (fxOn()) rootColors(cols);   // avant de remplir l'écran : changer une couleur de la racine recalcule tout ce qu'il y a dessous
  [$('#view'), $('#topbar')].forEach((el) => pageColors(el, cols));
}
/** Couleurs d'une page, posées sur la page elle-même (la copie qui s'en va et l'aperçu gardent donc les leurs). */
export function pageColors(el, cols) {
  if (!el || !cols) return;
  ['--a1', '--a2', '--a3'].forEach((v, i) => el.style.setProperty(v, cols[i]));
  el.style.setProperty('--glow', `color-mix(in srgb, ${cols[0]} 70%, transparent)`);
  el.style.setProperty('--accent-grad', `linear-gradient(90deg, ${cols[1]}, ${cols[0]})`);
}
/** Copie figée de l'écran qui s'en va : elle glisse hors champ (à gauche si on avance, à droite si on recule).
    from : position de départ en px (balayage en cours) ; sinon animation complète. */

/** Balayage horizontal : fait exactement comme un appui sur le bouton de l'onglet voisin
    (vers la gauche : onglet suivant, vers la droite : onglet précédent). */
export const SW = { x0: 0, y0: 0, t0: 0, ok: false };
export function swipeAllowed(target) {
  if (inSess() || UI.summary || UI.rank || UI.editTpl || !S.onboarded) return false;
  if (!$('#sheet')?.hidden || document.getElementById('celebrate') || document.getElementById('onboard')) return false;
  if (target.closest?.('input, select, textarea, canvas, .rank-spin, .glass-obj, .tabs, [data-noswipe], .sheet')) return false;
  return !inHScroll(target);
}
/** Le doigt est-il sur une rangée qui défile horizontalement (aliments, puces…) ? Alors le geste la fait défiler, sans changer d'onglet. */
export function inHScroll(el) {
  for (let n = el; n && n.nodeType === 1 && n !== document.body; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 2) {
      const ox = getComputedStyle(n).overflowX;
      if (ox === 'auto' || ox === 'scroll') return true;
    }
  }
  return false;
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('touchstart', (e: Ev) => {
    SW.ok = e.touches.length === 1 && swipeAllowed(e.target);
    if (!SW.ok) return;
    const t = e.touches[0];
    Object.assign(SW, { x0: t.clientX, y0: t.clientY, t0: performance.now() });
  }, { passive: true });
  document.addEventListener('touchend', (e: Ev) => {
    if (!SW.ok || e.changedTouches.length !== 1) return;
    SW.ok = false;
    const t = e.changedTouches[0], dx = t.clientX - SW.x0, dy = t.clientY - SW.y0;
    const fast = Math.abs(dx) / Math.max(1, performance.now() - SW.t0) > 0.35;
    if (Math.abs(dx) < (fast ? 50 : 90) || Math.abs(dx) < Math.abs(dy) * 1.5) return;   // geste trop court ou plutôt vertical
    const to = TAB_ORDER[TAB_ORDER.indexOf(UI.tab) + (dx < 0 ? 1 : -1)];
    if (to) { releasePress(true); buzz(6); go(to); globalThis.dispatchEvent?.(new Event('forme:nav')); }
  }, { passive: true });
  document.addEventListener('touchcancel', () => { SW.ok = false; }, { passive: true });
}

/* v0.9.46 · nouveau jour : l'app restée ouverte ou en arrière-plan après minuit se redessine
   (date, séance du jour, anneaux), sans toucher à une feuille ouverte ni à un champ en cours de saisie. */
export function dayCheck() {
  if (!LAST.day || LAST.day === dk() || document.visibilityState === 'hidden') return;
  const busy = $('#sheet') && !$('#sheet').hidden, typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '');
  if (busy || typing) return;
  mamaBoot();   // ce qui change avec les semaines (js/mama.ts), aussi quand l'app reste ouverte
  render();
}
if (typeof document.addEventListener === 'function') {
  document.addEventListener('visibilitychange', dayCheck);
  setInterval(dayCheck, 60000);
}
