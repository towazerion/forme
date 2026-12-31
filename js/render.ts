import { syncSign } from './plusui.ts';
import { inSess, syncMini } from './pace.ts';
import { newsNew } from './news.ts';
import { SUBS, AFTER, TITLES, VIEWS } from './consts.ts';
import { avatar } from './amis.ts';
import { $, DATA_V, S, smooth, UI, dk, esc, fmtDate, fmtDur, kg, duringRender } from './core.ts';
import { LOC, enLoaded, getLang, loadEN, nf, setLang, tr } from './i18n.ts';
import { syncBell } from './feedlife.ts';
import { logAppError } from './errors.ts';
import { syncGate } from './friends.ts';
import { ambient, ambientFor, fxOn, glisse, mountSpin, rootColors } from './fx.ts';
import { aurore, fondOf, skinCols } from './skins.ts';
import { holdList } from './exswap.ts';
import { clubFull } from './clubs.ts';
import { place3d } from './demo3d.ts';
import { placeObjets } from './objets.ts';
import { placePlat } from './platvif.ts';
import { restOn } from './restbig.ts';
import { sheetSync } from './sessheet.ts';
import { sessFrom, sessTo } from './sessmove.ts';
import { levelView } from './level.ts';
import { renderTabs } from './main.ts';
import { mamaBoot } from './mama.ts';
import { sessionView, summaryView } from './session.ts';
import { ic, toastFollow } from './ui.ts';
import { settle, settleFrom } from './glide.ts';
import type { Ev } from './types.ts';

/* Stedy · render.ts : Graphiques, rendu et navigation entre les écrans.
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
/** v0.10.308 · graduations rondes (60, 80, 100… et non 56, 87, 118) : les multiples d'un pas de 1, 2 ou 5 qui tombent entre les deux bornes, 5 au plus. */
export function axisTicks(min: number, max: number): number[] {
  const span = max - min; if (!(span > 0) || !Number.isFinite(span)) return [];
  const p = 10 ** Math.floor(Math.log10(span / 5)), step = [1, 2, 5, 10, 20].map((k) => k * p).find((s) => Math.floor(max / s + 1e-9) - Math.ceil(min / s - 1e-9) < 5);
  const out = []; for (let k = Math.ceil(min / step - 1e-9); k <= Math.floor(max / step + 1e-9); k++) out.push(Math.round(k * step * 1000) / 1000 || 0);
  return out;
}
/** v0.10.308 · toucher une courbe montre la valeur et la date du point le plus proche ; toucher au même endroit la referme. */
const CHARTS = new WeakMap<Element, any>();
export function nearPoint(data, i: number) {
  let best = -1; (data || []).forEach((v, k) => { if (v != null && (best < 0 || Math.abs(k - i) < Math.abs(best - i))) best = k; });
  return best;
}
if (typeof document !== 'undefined') document.addEventListener?.('click', (e) => {
  const c = (e.target as Element)?.closest?.('canvas.chart') as HTMLCanvasElement, m = c && CHARTS.get(c); if (!m) return;
  const x = (e as MouseEvent).clientX - c.getBoundingClientRect().left, i = nearPoint(m.o.series[m.o.series.length - 1].data, (x - m.l) / m.band - 0.5);
  if (i >= 0) chart(c.id, m.o, i === m.pick ? -1 : i);
});
export function chart(id, o, pick = -1) {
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
  for (const v of axisTicks(min, max)) {
    const y = Yp(v);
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
    if (s.line !== false) {   // v0.9.99 : line false = des points seuls (les pesées sous la moyenne)
      g.beginPath();
      let on = false, last = -1;
      // link n : les jours vides sont reliés ; au-delà de n jours sans mesure, le trait est plus clair
      if (s.link) s.data.forEach((v, i) => { if (v == null) return; if (last >= 0) { g.globalAlpha = i - last > s.link ? 0.4 : 1; g.beginPath(); g.moveTo(Xp(last), Yp(s.data[last])); g.lineTo(Xp(i), Yp(v)); g.stroke(); } g.globalAlpha = 1; last = i; });
      else s.data.forEach((v, i) => { if (v == null) { on = false; return; } if (!on) { g.moveTo(Xp(i), Yp(v)); on = true; } else g.lineTo(Xp(i), Yp(v)); });
      if (!s.link) g.stroke();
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
  CHARTS.set(c, { o, pick, l: pad.l, band });
  const main = o.series[o.series.length - 1], v = main.data[pick];
  if (v == null) return;
  const x = Xp(pick), y = Yp(v), txt = `${kg(Math.round(v * 10) / 10)}${o.unit ? `\u00a0${o.unit}` : ''} · ${o.labels[pick]}`;
  g.strokeStyle = col('--faint'); g.lineWidth = 1; g.beginPath(); g.moveTo(x, pad.t); g.lineTo(x, H - pad.b); g.stroke();
  g.fillStyle = col(main.color); g.beginPath(); g.arc(x, y, 5.5, 0, Math.PI * 2); g.fill();
  g.font = `600 13px -apple-system, system-ui, Roboto, sans-serif`;
  const w = g.measureText(txt).width + 20, h = 28, bx = Math.min(Math.max(x - w / 2, pad.l), W - w - 1), by = y - h - 12 >= 0 ? y - h - 12 : Math.min(y + 12, H - pad.b - h);
  g.fillStyle = col('--ink'); g.beginPath(); g.roundRect ? g.roundRect(bx, by, w, h, 10) : g.rect(bx, by, w, h); g.fill();
  g.fillStyle = col('--ink-on'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, bx + w / 2, by + h / 2 + 0.5);
}

/* =========================================================
   Rendu et navigation
   ========================================================= */

/* Pages d'onglet gardées en mémoire : en changeant d'onglet, on retrouve la page telle qu'on l'a laissée
   (même défilement, graphiques et objets 3D déjà là). Elle n'est reconstruite que si les données ont changé
   (save() incrémente DATA_V) ou si le jour a changé. */
export const PAGES = {}, SCROLL = {};
/** v0.10.293 · passer d'une partie à l'autre dans Progrès ou Amis : chacune garde sa place, comme les onglets. Toucher la partie ouverte remonte en haut. */
const PART_Y: Record<string, number> = {};
export function switchPart(from: string, to: string, set: () => void) {
  if (from === to) { window.scrollTo({ top: 0, behavior: smooth() }); return; }
  PART_Y[`${UI.tab}:${from}`] = window.scrollY || 0; set(); glisse(340); render(true); glisse(340);
  const y = PART_Y[`${UI.tab}:${to}`]; if (y > 0) window.scrollTo(0, y);
}
export let LAST = { key: null, v: -1, day: '' };
export const pageKey = () => (!inSess() && !UI.summary && !UI.rank ? UI.tab + (UI.editTpl ? `:${UI.editTpl}` : subNow() ? `/${UI.sub}` : '') : null);
/** La page ouverte derrière l'onglet affiché, s'il y en a une. */
export function subNow() { const s = UI.sub && !UI.editTpl ? SUBS[UI.sub] : null; return s && s[0] === UI.tab ? s : null; }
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
let WW = 0, RR = 0; const winW = () => (WW ||= globalThis.innerWidth || 375); if (typeof window.addEventListener === 'function') for (const e of ['resize', 'focus']) window.addEventListener(e, () => { WW = RR = 0; });
/** Taille du texte du téléphone : 1 en temps normal, 1.5 avec un texte agrandi de moitié. */
const textZoom = () => (RR ||= (parseFloat(globalThis.getComputedStyle?.(document.documentElement)?.fontSize || '') || 16) / 16);
/** Place du titre à gauche des ronds : il rétrécit d'un quart au plus, puis passe à la ligne. */
export function fitTitle() {
  const f = $('#find-btn'), off = !$('#topbar').classList.contains('has-me'), bell = $('#notif-bell') && !$('#notif-bell').hidden;
  const h1 = $('#title'); if (/\/(?!\u200b)./.test(h1.textContent || '')) h1.textContent = h1.textContent.replace(/\/(?=[^\u200b])/g, '/\u200b');   // « Pectoraux/Triceps » passe à la ligne après la barre
  const R = textZoom(), icons = (f.hidden ? 0 : off ? 56 : winW() <= 288 * R ? 56 : 112) + (bell ? 56 : 0), need = (h1.textContent || '').length * 17.5 * R,   // v0.10.303 : avec un grand texte, le titre passait sous la loupe (cachée en dessous de 18em sur les onglets)
    avail = Math.min(winW(), 560) - 36 - icons;
  if (h1.style) { h1.style.fontSize = icons && need > avail ? `${(2.125 * Math.max(0.76, avail / need)).toFixed(3)}rem` : ''; h1.style.paddingRight = icons && need > avail ? `${icons - 8}px` : ''; }
}
/** Avatar en haut à droite : ouvre le Profil (v0.9.31). Caché en séance, sur le rang et sur le Profil lui-même. */
function syncMe() {
  let b = $('#me-btn');
  if (!b) { $('#topbar').insertAdjacentHTML('beforeend', '<button id="me-btn" class="me-btn" data-action="goto" data-tab="settings" hidden></button>'); b = $('#me-btn'); }
  b.setAttribute('aria-label', tr('Mon profil et mes réglages'));   // v0.10.45 : dans la langue choisie
  const off = inSess() || !!UI.summary || !!UI.rank || UI.tab === 'settings';
  b.hidden = off; b.classList.toggle('has-news', newsNew());   // v0.10.214 : pastille des nouveautés
  // v0.10.408 · la roue du Profil, à la place de l'avatar : tout ce qui règle l'app
  const gear = UI.tab === 'settings' && !inSess() && !UI.summary && !UI.rank && !subNow();
  let g = $('#gear-btn'); if (!g) { $('#topbar').insertAdjacentHTML('beforeend', `<button id="gear-btn" class="notif-bell gear-btn" data-action="sub-open" data-s="set-all" hidden>${ic('settings')}</button>`); g = $('#gear-btn'); }
  g.hidden = !gear; g.setAttribute('aria-label', tr('Réglages'));
  $('#topbar').classList.toggle('has-me', !off || gear);
  // v0.10.247 · loupe : sur chaque onglet. v0.10.262 : toujours là, c'est le titre qui rétrécit (avant, elle disparaissait de l'accueil dès un prénom de 4 lettres)
  let f = $('#find-btn'); if (!f) { $('#topbar').insertAdjacentHTML('beforeend', `<button id="find-btn" class="notif-bell find-btn" data-action="find-open" hidden>${ic('search')}</button>`); f = $('#find-btn'); }
  f.setAttribute('aria-label', tr('Chercher dans Stedy'));
  const bell = $('#notif-bell') && !$('#notif-bell').hidden;
  f.hidden = inSess() || !!UI.summary || !!UI.rank || !S.onboarded || !!subNow();   // v0.10.341 : dans une page (Mensurations…), la place va au titre
  f.classList.toggle('two', !!bell);
  fitTitle();
  const l = esc(((S.settings.name || '').trim()[0] || '?').toUpperCase()), k = `${l}|${S.settings.av || ''}|${(S.settings.avPhoto || '').length}`;
  if (b.dataset.l !== k) { b.innerHTML = avatar('me', S.settings.name, true); b.dataset.l = k; }   // ma photo, Lumi ou mon initiale (profile.ts)
  syncSign(off);   // après la photo : le signe est posé dessus
}

const backLink = (a: string, l: string, d = '') => `<button class="back-link" data-action="${a}"${d}>${ic('chevL')}${tr(l)}</button>`;

/** v0.10.1 · l'élément qui a le focus, décrit par ses attributs (le même bouton se retrouve après avoir redessiné l'écran). */
const FOCUS_ATTRS = ['data-action', 'data-i', 'data-id', 'data-s', 'data-k', 'data-t', 'data-d', 'data-o', 'data-v', 'data-u', 'data-l', 'data-g', 'data-n', 'data-name'];
export function focusSig(el) {
  if (!el || !el.closest?.('#view') || el === document.body) return null;
  if (el.id) return `#${CSS.escape(el.id)}`;
  const parts = FOCUS_ATTRS.filter((a) => el.hasAttribute?.(a)).map((a) => `[${a}="${CSS.escape(el.getAttribute(a))}"]`);
  return parts.length ? el.tagName.toLowerCase() + parts.join('') : null;
}
// l'en-tête de la carte du jour est un bouton (il la déplie) : il compte comme un titre
const HEADS = 'h2, h3, .section-label, #hero .fold-head', headTxt = (h) => ((h.querySelector?.('.hero-title') || h).textContent || '').trim();
const MAIN = ['timer-stop', 'hold-go', 'set-done', 'outcome', 'finish'].map((a) => `[data-action="${a}"]:not([disabled])`).join(', ');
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
const placeTitle = () => document.querySelector('#view .session-head h1, #view .cv.full h2') || $('#title');
function focusOn(el) {
  if (!el || el === document.activeElement) return;
  if (/^(H\d|DIV)$/.test(el.tagName)) el.tabIndex = -1;
  try { el.focus?.({ preventScroll: true }); } catch (e) { /* ignoré */ }
}
/** Personne n'a le focus (ni saisie, ni barre de repos), et aucune fenêtre n'est par-dessus : on peut le poser. */
const focusLost = () => (!document.activeElement || document.activeElement === document.body || (document.activeElement.id === 'title' && !!$('#topbar')?.hidden)) && !document.querySelector('#flow, #celebrate');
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
  if (UI.sub && SUBS[UI.sub]?.[0] !== UI.tab) { UI.sub = ''; UI.subFrom = ''; }   // on a quitté l'onglet de cette page (séance finie, déconnexion…) : elle ne revient pas toute seule
  // v0.10.12 · la langue suit le réglage (il peut aussi arriver d'un autre appareil par la synchro) : pages gardées et onglets à refaire
  if (getLang() !== (S.settings.lang === 'en' ? 'en' : 'fr')) { setLang(S.settings.lang); for (const k of Object.keys(PAGES)) delete PAGES[k]; const tb = document.getElementById('tabs'); if (tb) tb.dataset.ready = ''; }
  // v0.10.75 · anglais arrivé par la synchro sans dictionnaire chargé : on le charge, puis on redessine (pages gardées refaites)
  if (getLang() === 'en' && !enLoaded()) loadEN().then(() => { for (const k of Object.keys(PAGES)) delete PAGES[k]; const tb = document.getElementById('tabs'); if (tb) tb.dataset.ready = ''; render(); }).catch(() => {});
  if (typeof syncGate === 'function') syncGate();   // compte obligatoire : écran de connexion par-dessus (friends.ts)
  const v = $('#view'), key = pageKey(), leaving = LAST.key !== key;
  if (anim && leaving && LAST.key) glisse(340);   // v0.10.376 : les images 3D attendent la fin du glissement
  const spots = !leaving && !anim && !scrollTop && key ? settleFrom(v) : null;   // v0.10.292 : le même écran redessiné : ses cartes glissent à leur nouvelle place (glide.ts)
  // le focus posé sur un intertitre (bouton disparu) y reste si l'écran se redessine encore (réponse du serveur)
  const cur = document.activeElement, was = focusSig(cur), sig = !leaving ? was : null, onHead = !leaving && !was && !!cur?.closest?.('#view') && cur.matches(HEADS) && headTxt(cur), near = sig ? headsBefore(cur) : onHead ? [onHead, ...headsBefore(cur)] : [], placeWas = PLACE;
  if (leaving && LAST.key) SCROLL[LAST.key] = window.scrollY;
  let gone = null;
  if (leaving && LAST.key) { gone = [...v.childNodes]; gone.forEach((n) => n.remove()); }
  if (leaving && LAST.key && gone && gone.length) PAGES[LAST.key] = { nodes: gone, v: LAST.v, day: LAST.day };
  const sess = inSess(), inSession = sess || !!UI.summary, mv = sess && !leaving ? sessFrom(v) : '';   // v0.10.331 : la copie de l'écran d'avant, encore à ses couleurs
  document.body.classList.toggle('in-session', inSession); document.body.classList.toggle('rest-full', restOn());   // le repos prend l'écran : sa barre se cache
  document.body.dataset.screen = sess ? 'session' : UI.summary ? 'summary' : UI.rank ? 'rank' : UI.tab;
  $('#topbar').dataset.screen = document.body.dataset.screen;   // la barre sous le titre garde la couleur de SON écran
  // chaque page a ses couleurs dès sa construction (boutons, barres, calendrier) : rien ne change de couleur sous les yeux
  repaintColors();
  $('#topbar').hidden = sess || (!inSession && !UI.rank && !subNow() && clubFull());   // v0.10.232 : la séance a son propre en-tête, sur une ligne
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
    $('#subtitle').innerHTML = backLink('rank-close', 'Retour');
    $('#title').textContent = tr('Niveau de force');
    v.innerHTML = safeView(levelView);
  } else {
    $('#subtitle').textContent = UI.tab === 'home' ? fmtDate(dk(), { weekday: 'long', day: 'numeric', month: 'long' }) : '';
    $('#title').textContent = UI.tab === 'home' ? (S.settings.name ? tr('Salut {name}', { name: S.settings.name }) : tr('Salut')) : tr(TITLES[UI.tab]);
    // v0.10.299 : le retour est toujours au même endroit, au-dessus du titre, avec le même dessin (avant : trois places) ; l'éditeur porte le nom de la séance
    const T = UI.tab === 'train' && UI.editTpl ? S.templates.find((t) => t.id === UI.editTpl) : null;
    if (T) $('#subtitle').innerHTML = backLink('edit-tpl', !UI.edFrom ? 'Programme' : UI.edFrom === 'home' ? 'Accueil' : TITLES[UI.edFrom], ' data-id=""');
    else if (UI.tab === 'settings') $('#subtitle').innerHTML = backLink('profile-back', 'Retour');
    else if (UI.tab === 'train') $('#subtitle').innerHTML = backLink('goto', 'Accueil', ' data-tab="home"');
    else if (UI.tab === 'friends' && UI.club) $('#subtitle').innerHTML = backLink('club-back', 'Clubs');
    const sub = subNow(); if (sub) { $('#subtitle').innerHTML = backLink('sub-back', UI.subUp?.length ? SUBS[UI.subUp.at(-1)!][1] : TITLES[UI.subFrom || UI.tab] === 'Salut' ? 'Accueil' : TITLES[UI.subFrom || UI.tab]); $('#title').textContent = tr(sub[1]); }
    if (T) $('#title').textContent = tr(T.name);
    if (leaving && pageValid(key)) { v.replaceChildren(...PAGES[key].nodes); reused = true; }
    else v.innerHTML = safeView(sub ? sub[2] : () => VIEWS[UI.tab]());
  }
  // v0.10.287 : l'éditeur s'annonce par le nom de la séance
  const ed = !inSession && !UI.rank && UI.tab === 'train' && UI.editTpl ? S.templates.find((t) => t.id === UI.editTpl) : null;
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
  place3d(); placeObjets(); placePlat(); holdList(); sessTo(v, mv); sheetSync();   // v0.10.330 : le mannequin et la feuille ouverte suivent la séance
  // en changeant d'onglet, on retrouve son défilement ; sinon (nouvel écran) on remonte en haut
  if (leaving && key && SCROLL[key] != null) window.scrollTo(0, SCROLL[key]);
  else if (scrollTop) window.scrollTo(0, 0);
  settle(v, spots);
  toastFollow();
  if (anim && leaving) glisse(340);   // l'animation part d'ici, l'écran une fois construit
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
   Pages : couleurs par page (le balayage au doigt est dans gestes.ts)
   ========================================================= */
let skinned = false;
/** v0.10.1 · couleurs de l'écran affiché (aussi appelé seul au changement de thème, sans redessiner la page). */
export function repaintColors() {
  if (typeof ambientFor !== 'function') return;
  const dark = document.documentElement.classList.contains('dark'), cols = ambientFor(document.body.dataset.screen, dark).cols;
  if (fxOn() || skinCols() || aurore() || document.body.dataset.screen === 'session') rootColors(cols); else rootColors(null);   // v0.10.331 : la séance prend la couleur du muscle même sans fond animé
    // fond animé coupé : un thème choisi colore quand même tout
  const mis = fondOf(dark);
  if (mis || skinned) {   // v0.10.328 : le fond et la barre du téléphone prennent aussi la teinte du thème
    const root = document.documentElement.style, bg = mis;
    for (const k of ['--bg', '--fond']) if (bg) root.setProperty(k, bg); else root.removeProperty(k);
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => { m.content = bg || (dark ? '#16171a' : '#f3f7fb'); });
  }
  try { if (mis) localStorage.setItem('forme.fond', `${fondOf(false)},${fondOf(true)}`); else localStorage.removeItem('forme.fond'); } catch (e) { /* ignoré */ }   // v0.10.404 : index.html pose ce fond avant le premier affichage
  document.documentElement.classList?.toggle('teint', !!mis); document.documentElement.classList?.toggle('aurore', aurore());
  skinned = !!mis;   // avant de remplir l'écran : changer une couleur de la racine recalcule tout ce qu'il y a dessous
  [$('#view'), $('#topbar')].forEach((el) => pageColors(el, cols));
}
/** Couleurs d'une page, posées sur la page elle-même (la copie qui s'en va et l'aperçu gardent donc les leurs). */
export function pageColors(el, cols) {
  if (!el || !cols) return;
  ['--a1', '--a2', '--a3'].forEach((v, i) => el.style.setProperty(v, cols[i]));
  el.style.setProperty('--glow', `color-mix(in srgb, ${cols[0]} 70%, transparent)`);
  el.style.setProperty('--accent-grad', `linear-gradient(90deg, ${cols[1]}, ${cols[0]})`);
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
