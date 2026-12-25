/* v0.10.239 · Le temps de la séance.
   - Temps restant, ajusté à ton rythme.
   - « Finir plus vite » : moins de séries d'abord, puis moins d'exercices d'isolation ; jambes, poussée et tirage restent. Les charges ne baissent pas,
     et une série retirée n'est jamais un échec (partItems, session.ts).
   - Séance réduite : le reste de l'app reste utilisable, une barre ramène à la séance (UI.mini = identifiant de la séance réduite). */
import { careLive, careZones } from './care.ts';
import { cdAt, cdPos } from './cardio.ts';
import { $, S, UI, catalogOf, esc, fmtDur, save, smooth } from './core.ts';
import { pl, tr } from './i18n.ts';
import { COMPOUND } from './plan.ts';
import { chainOf, partOf, stale } from './session.ts';
import { T, buzz, closeSheet, ic, keepAwake, showSheet, stopTimer, toast } from './ui.ts';
import { gpsStop } from './gps.ts';
import { render } from './render.ts';

/** La séance est à l'écran (elle existe et n'est pas réduite). */
export const inSess = () => !!S.active && UI.mini !== S.active.id;

/* ---------- Temps restant ---------- */
const WORK = 45, MOVE = 30;   // comme tplMinutes (plan.ts) : 45 s par série, 30 s d'installation par exercice
const cost = (sets, rest) => (sets > 0 ? sets * ((rest || 90) + WORK) + MOVE : 0);
const planOf = (a) => a.items.reduce((t, x) => t + (x.setsDone > 0 ? cost(x.setsDone, x.rest) : 0), 0);
/** v0.10.251 · Première série finie : le rythme se lit à partir de là (l'échauffement guidé passait pour de la lenteur : le temps restant remontait). */
export function markPace(a, it) { if (a && !a.t1) { a.t1 = Date.now(); a.t1n = Math.max(0, planOf(a) - (it.rest || 90)); } }
/** Rythme réel : 1 = comme prévu. Lu seulement après 8 minutes prévues, et borné (une pause au bar ne double pas le reste). */
export function paceOf(a, now = Date.now()) {
  const plan = planOf(a) - (a.t1 ? a.t1n || 0 : 0);
  return plan < 480 ? 1 : Math.max(0.75, Math.min(1.4, a.t1 ? (now - a.t1) / 1000 / plan : (now - a.start) / 1000 / (plan + 120)));
}
/** Secondes de travail qui restent, sans arrondi. Avant la première série, leftMin ajoute les deux minutes que tplMinutes compte : même durée que sur l'accueil (sauf séance raccourcie : « 10 min » choisies s'ouvraient sur « encore 15 min »). */
export const leftSec = (items, k = 1) => items.reduce((t, x) => t + (x.outcome ? 0 : cost(x.sets - (x.setsDone || 0), x.rest)), 0) * k;
export const leftMin = (a, now = Date.now()) => { const m = (leftSec(a.items, paceOf(a, now)) + (a.fast || !a.items.length || a.items.some((x) => x.setsDone || x.outcome) ? 0 : 120)) / 60; return m <= 0 ? 0 : m < 10 ? Math.max(1, Math.round(m)) : Math.round(m / 5) * 5; };

/* ---------- Finir plus vite ---------- */
const kind = (name) => { const p = catalogOf(name)?.pattern || ''; return /push/.test(p) ? 'push' : /pull/.test(p) ? 'pull' : ['squat', 'hinge', 'lunge'].includes(p) ? 'legs' : ''; };
/** Ce qui tient en `min` minutes : pour chaque exercice pas encore validé, le nombre de séries (0 : il saute). */
export function fitTo(a, min, now = Date.now()) {
  const k = paceOf(a, now), max = min * 60 + 60, R = a.items.map((x, i) => ({ i, x, sets: x.sets, done: x.setsDone || 0, big: COMPOUND.includes(catalogOf(x.name)?.pattern), kind: kind(x.name), link: (([s, e]) => e > s)(chainOf(a.items, i)) })).filter((r) => !r.x.outcome);
  const covered = new Set(a.items.filter((x) => x.outcome && x.outcome !== 'skip').map((x) => kind(x.name)));
  const fits = () => R.reduce((t, r) => t + cost(r.sets - r.done, r.x.rest), 0) * k <= max, back = [...R].reverse();
  const trim = (f, to) => { for (let g = 0; g < 60 && !fits(); g++) { const r = back.filter((z) => f(z) && z.sets > Math.max(to, z.done + 1)).sort((p, q) => q.sets - p.sets || q.i - p.i)[0]; if (!r) return; r.sets--; } };
  // au moins 2 exercices en tout : en dessous, la séance ne compterait pas (sessionEnough)
  const least = Math.max(1, 2 - a.items.filter((x) => x.outcome && x.outcome !== 'skip').length);
  const drop = (f) => { for (const r of back) { if (fits()) return; if (r.sets && !r.done && R.filter((z) => z.sets).length > least && f(r)) r.sets = 0; } };
  const other = (r) => !r.kind || covered.has(r.kind) || R.some((z) => z !== r && z.sets && z.kind === r.kind);
  trim((r) => !r.big, 2); drop((r) => !r.big); trim((r) => r.big, 2); drop(other);
  trim(() => true, 1); drop(() => true);
  // un peu de place retrouvée : elle va aux premiers exercices
  for (const r of R) while (r.sets && r.sets < r.x.sets) { r.sets++; if (!fits()) { r.sets--; break; } }
  return R.map((r) => ({ i: r.i, sets: r.sets }));
}
export function applyFit(a, F) {
  for (const { i, sets } of F) {
    const x = a.items[i]; if (!x || x.outcome || sets === x.sets) continue;
    x.fit ??= x.sets; x.cut = x.cut || x.want || x.sets;   // fit : les séries d'avant ce raccourci (une série déjà retirée à la main ne revient pas avec « Annuler »)
    if (!sets) { x.outcome = 'skip'; x.cutOut = true; } else x.sets = sets;
  }
  a.fast = true; a.fastZ ||= careZones().map((z) => z.z);
}
/** Retour à la séance complète : seulement ce qui n'a pas été fait depuis. */
export function undoFit(a) {
  for (const x of a.items) {
    const n = x.fit ?? (x.want == null ? x.cut : 0); if (!n) continue;   // sans fit ni want : séance commencée avec une version d'avant
    if (x.cutOut && x.outcome === 'skip' && !x.setsDone) x.outcome = null; delete x.cutOut; delete x.fit;
    if (!x.outcome) { x.sets = Math.max(n, x.sets, x.setsDone || 0); if (x.want > x.sets) x.cut = x.want; else delete x.cut; }
  }
  delete a.fast;
}
const CH = [10, 20, 30, 45, 60];
export const fastChoices = (a) => { const m = leftSec(a.items, paceOf(a)) / 60; return CH.filter((x) => x <= m - 4).slice(-4); };
export function openPace() {
  const a = S.active; if (!a?.items) return;
  const C = fastChoices(a), m = leftMin(a);
  if (!C.length) { toast(m ? tr('Il reste environ {n} min : c\'est déjà court', { n: m }) : tr('Tout est fait : valide la séance')); return; }
  UI.pace = C.includes(UI.pace || 0) ? UI.pace! : C[Math.max(0, C.length - 1 - (C.length > 2 ? 1 : 0))];
  $('#sheet-title').textContent = tr('Finir plus vite'); paint(); showSheet();
}
function paint() {
  const a = S.active, F = fitTo(a, UI.pace), nm = (r) => tr(a.items[r.i].name), keep = F.filter((r) => r.sets), out = F.filter((r) => !r.sets), after = a.items.map((x, i) => { const r = F.find((z) => z.i === i); return r ? { ...x, sets: r.sets, outcome: r.sets ? null : 'skip' } : x; });
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 12px">${tr('Il reste environ {n} min. Combien en as-tu ?', { n: leftMin(a) })}</p>
    <div class="chips pace-n">${fastChoices(a).map((n) => `<button class="chip ${UI.pace === n ? 'on' : ''}" aria-pressed="${UI.pace === n}" data-action="pace-pick" data-n="${n}">${n} min</button>`).join('')}</div>
    <div class="pace-list" aria-live="polite">${keep.map((r) => { const x = a.items[r.i], n = r.sets - (x.setsDone || 0), was = x.sets - (x.setsDone || 0); return `<div><span>${esc(nm(r))}</span><b>${n < was ? `<s>${was}</s> ` : ''}${tr(pl(n) ? '{n} séries' : '{n} série', { n })}</b></div>`; }).join('')}
      ${out.map((r) => `<div class="out"><span>${esc(nm(r))}</span><b>${tr('pas aujourd\'hui')}</b></div>`).join('')}</div>
    <p class="small muted center">${tr('Environ {n} min. Tes charges ne baissent pas.', { n: Math.max(1, Math.round(leftSec(after, paceOf(a)) / 60)) })}</p>
    <button class="primary block big" data-action="pace-ok">${tr('Faire cette version')}</button>
    <button class="plain block" data-action="sheet-close">${tr('Garder la séance complète')}</button>`;
}
/** Ligne sous l'en-tête quand la séance a été raccourcie. */
export const fastNote = (a) => (a.fast ? `<p class="soft-note">${ic('clock')}<span>${tr('Séance raccourcie : elle compte, et tes charges ne baissent pas.')} <button class="linkish" data-action="pace-undo">${tr('Revenir à la séance complète')}</button></span></p>` : '');
/** « 2 / 7 exercices · encore 25 min » : un appui propose de finir plus vite. */
/** v0.10.294 : un exercice passé n'est pas fait : il sort du compte (« Finir plus vite » affichait 3 / 7 sans rien avoir fait de plus). */
export const doneOf = (a): [number, number] => { const L = a.items.filter((x) => x.outcome !== 'skip' || partOf(x)); return [L.filter((x) => x.outcome).length, L.length]; };
export function headSub(a) {
  const [n, tot] = doneOf(a), m = leftMin(a);
  return !m || a.free ? tr('{a} / {b} exercices', { a: n, b: tot }) : `<span aria-label="${tr('{a} / {b} exercices', { a: n, b: tot })}">${n} / ${tot}</span> · <button class="head-left" data-action="pace-open">${tr('encore {n} min', { n: m })}</button>`;
}

/* ---------- Séance réduite ---------- */
/** Ce qu'il faut faire ensuite : exercice, série, et s'il est nouveau. null : plus rien. */
export function nextUp(a = S.active) {
  if (!a?.items) return null;
  const live = (x) => x && !x.outcome && x.setsDone < x.sets, o = UI.open ?? a.open, i = o != null && live(a.items[o]) ? o : a.items.findIndex(live);
  return i < 0 ? null : { i, it: a.items[i], k: (a.items[i].setsDone || 0) + 1, fresh: !a.items[i].setsDone };
}
export function minimize() {
  if (!S.active) return;
  closeSheet(); UI.mini = S.active.id; UI.tab = 'home'; UI.editTpl = null; UI.rank = null; buzz(8); render(true, 'zoom');
}
/** Données effacées ou remplacées pendant une séance : minuteur, écran allumé et GPS s'arrêtent avec elle. */
export function dropSession() { if (!S.active) return; stopTimer(); keepAwake(false); gpsStop(); UI.mini = null; }
export function resume() { if (!S.active) return; closeSheet(); UI.mini = null; buzz(8); render(true, 'up'); backToEx(); }
const pageTop = (el: HTMLElement) => { let y = 0; for (let n: HTMLElement | null = el, k = 0; n && k < 9; n = n.offsetParent as HTMLElement | null, k++) y += n.offsetTop || 0; return y; };   // la place réelle : l'animation d'entrée décale ce que mesurent scrollIntoView et getBoundingClientRect
/** v0.10.296 · Où défiler : le haut de l'exercice, ou un peu plus bas si « Série terminée » restait sous le minuteur (petits écrans). */
export const exScroll = (top: number, goBottom: number, limit: number, margin = 12) => Math.max(0, top - margin, goBottom - limit);
/** Bas de l'écran utile : au-dessus du minuteur s'il est là. */
const screenLimit = () => { const b = document.querySelector<HTMLElement>('#timerbar'); return (b && !b.hidden && b.offsetTop > 0 ? b.offsetTop : window.innerHeight) - 10; };
const goBtn = () => document.querySelector<HTMLElement>('.ex-open > .primary, .ex-open > [data-action="set-done"], .ex-open > [data-action="outcome"]');
function exTarget() {
  const el = document.querySelector<HTMLElement>('.ex-open'); if (!el) return -1;
  const b = goBtn(); return exScroll(pageTop(el), b ? pageTop(b) + b.offsetHeight : 0, screenLimit(), parseFloat(getComputedStyle(el).scrollMarginTop) || 12);
}
/** L'exercice ouvert en haut de l'écran. */
export const toOpenEx = (behavior: ScrollBehavior = smooth()) => { const y = exTarget(); if (y >= 0) window.scrollTo({ top: y, behavior }); };
/** v0.10.296 · Après une série : le bouton de la suivante reste au-dessus du minuteur, sans bouger s'il se voit déjà. */
export function goInView() { const b = goBtn(); if (!b || !inSess()) return; const d = pageTop(b) + b.offsetHeight - window.scrollY - screenLimit(); if (d > 0) window.scrollTo({ top: window.scrollY + d, behavior: smooth() }); }
/** v0.10.294 · séance reprise (réduite, ou app rouverte) : l'écran arrivait tout en haut, sur les exercices déjà faits, « Série terminée » hors de l'écran. */
export function backToEx() {
  const a = S.active; if (!inSess() || !a?.items?.some((x) => x.outcome || x.setsDone)) return;
  const y = exTarget(); if (y >= 0) window.scrollTo(0, y);
}
/** Une séance est déjà ouverte : on y revient au lieu d'en démarrer une autre (elle serait perdue). */
export function busySess() {
  if (!S.active || inSess()) return false;   // à l'écran, on ne peut pas en démarrer une autre
  resume(); toast(tr('Tu as déjà une séance en cours')); return true;
}
const doneTxt = (a) => (a.kind !== 'cardio' ? tr('{a} / {b} exercices', { a: doneOf(a)[0], b: doneOf(a)[1] }) : `<span class="mini-cd">${cdNow(a)}</span>`);
/** v0.10.245 · Cardio réduit : le bloc en cours et ce qui suit (faut-il courir ou marcher ?). */
function cdNow(a) {
  if (!a.run || a.ended || !a.blocks?.length) return tr('Cardio');
  const at = cdAt(a, cdPos(a)), b = a.blocks[Math.min(at.i, a.blocks.length - 1)], nb = a.blocks[at.i + 1];
  return `${esc(tr(b.l))} · ${fmtDur(Math.ceil(at.left))}${nb ? ` · ${tr('puis {x}', { x: esc(tr(nb.l).toLowerCase()) })}` : ''}`;
}
/** Rafraîchi chaque seconde par le chrono du cardio (cardio.ts). */
export function miniCd() { const a = S.active; if (a?.kind !== 'cardio' || inSess()) return; const h = cdNow(a); document.querySelectorAll?.('.mini-cd').forEach((e) => { if (e.innerHTML !== h) e.innerHTML = h; }); }
/** Repos restant dans la barre (appelée par le minuteur, ui.ts). */
export function miniRest(txt = T.on ? fmtDur(Math.max(0, Math.ceil((T.end - Date.now()) / 1000))) : '') {
  const h = document.getElementById?.('hero-rest'), w = txt ? ` · ${tr('Repos {t}', { t: txt })}` : ''; if (h && h.textContent !== w) h.textContent = w;
  const e = document.getElementById?.('mini-rest'); if (!e) return;
  const v = txt ? tr('Repos {t}', { t: txt }) : tr('Reprendre'); if (e.textContent !== v) e.textContent = v;
}
let watched = false;
/** La carte « Séance en cours » de l'accueil se voit (temps et repos compris). */
const heroSeen = () => { const h = document.getElementById?.('hero'); return h?.classList?.contains?.('mini-hero') === true && (h.querySelector?.('.hero-meta')?.getBoundingClientRect?.().top ?? 99) > 0; };
/** Barre « séance en cours », au-dessus des onglets. Appelée à chaque affichage. v0.10.301 : pas sur l'accueil tant que la première carte se voit, elle dit la même chose (deux « Reprendre » sur un écran). */
export function syncMini() {
  const on = !!S.active && !inSess() && !UI.summary, a = S.active; let b = document.getElementById?.('minibar');
  const top = on && heroSeen(); document.body.classList.toggle('mini', on);
  if (on && !watched) { watched = true; let t = 0; window.addEventListener?.('scroll', () => { t ||= requestAnimationFrame(() => { t = 0; if (S.active && UI.tab === 'home' && !inSess() && heroSeen() === !!document.getElementById('minibar')) syncMini(); }); }, { passive: true }); }
  if (!on || top) { b?.remove?.(); if (top) miniRest(); return; }
  if (!b) { b = document.createElement('button'); b.id = 'minibar'; b.className = 'minibar'; b.dataset.action = 'sess-back'; document.body.appendChild(b); }
  const since = sinceTxt(a);
  const h = `${ic(a.kind === 'cardio' ? 'heart' : 'dumbbell')}<span class="grow"><b>${esc(tr(a.name || 'Séance libre'))}</b><small>${doneTxt(a)}${since}</small></span><span class="mini-go" id="mini-rest"></span>`;
  const key = `${a.id}|${a.kind === 'cardio' ? '' : doneTxt(a)}|${!since}|${document.documentElement.lang}`;
  if (b.dataset.h !== key) { b.dataset.h = key; b.innerHTML = h; b.setAttribute('aria-label', tr('Revenir à la séance en cours')); }
  miniRest();
}
const sinceTxt = (a) => (a.kind === 'cardio' || stale(a) ? '' : ` · <i data-since="${a.start}">${fmtDur((Date.now() - a.start) / 1000)}</i>`);
/** Carte du haut de l'accueil pendant une séance réduite. */
export function miniHero() {
  const a = S.active, n = nextUp(a);
  return `<div class="card hero mini-hero" id="hero"><div class="sub">${tr('Séance en cours')}</div><div class="hero-title ${tr(a.name || 'Séance libre').length > 9 ? 'long' : ''}">${esc(tr(a.name || 'Séance libre'))}</div>
    <div class="hero-meta"><span>${doneTxt(a)}${sinceTxt(a)}<span id="hero-rest"></span>${n ? `<br>${tr('ensuite : {x}', { x: esc(tr(n.it.name)) })}` : ''}</span></div>
    <div class="hero-go"><button class="primary big with-ic" data-action="sess-back">${ic('play')}${tr('Reprendre')}</button></div></div>`;
}

/* ---------- Quitter ---------- */
const row = (action, t, s) => ({ action, html: `<b>${t}</b><span class="small muted">${s}</span>` });
/** Choix en plus de « Valider » et « Abandonner » dans la feuille de la croix. */
export const quitExtra = () => [
  row('sess-min', tr('Mettre la séance en petit'), tr('Elle continue : note un repas ou regarde tes courbes, puis reviens')),
  ...(S.active?.items && !S.active.free && fastChoices(S.active).length ? [row('pace-open', tr('Finir plus vite'), tr('Moins de séries, les exercices importants restent'))] : [])];

/** v0.10.253 · Séance complète : une zone ménagée entre-temps vaut aussi pour ce qui revient. Déjà là avant le raccourci : rien à refaire (« Annuler » remplaçait, ou retirait, un exercice remis exprès). */
const fullBack = (a) => { const Z = a.fastZ; undoFit(a); delete a.fastZ; if (careZones().some((z) => !Z?.includes(z.z))) careLive(); };
export const ACTIONS_PACE: Record<string, (el: any) => any> = {
  'pace-open': () => openPace(),
  'pace-pick': (el) => { UI.pace = +el.dataset.n; buzz(6); paint(); },
  'pace-ok': () => {
    const a = S.active; if (!a?.items) return;
    applyFit(a, fitTo(a, UI.pace)); if (UI.open != null && a.items[UI.open]?.outcome) UI.open = null; UI.lastOpen = null; a.open = undefined;
    save(); closeSheet(); buzz([20, 40, 20]); render(true); toast(tr('Séance raccourcie'), () => { if (S.active?.id !== a.id) return; fullBack(S.active); save(); render(); });
  },
  'pace-undo': () => { const a = S.active; if (!a) return; fullBack(a); save(); buzz(8); render(); toast(tr('Séance complète')); },
  'sess-min': () => minimize(),
  'sess-back': () => resume(),
};
