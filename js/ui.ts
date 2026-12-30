import { natAwake, natif, natNotify, natNotifyClear } from './natif.ts';
import { placeObjets } from './objets.ts';
import { eveSay } from './foodlog.ts';
import { miniRest } from './pace.ts';
import { restSaid, tickBig } from './restbig.ts';
import { getLang, pl, tr } from './i18n.ts';
import { cardioTick } from './cardio.ts';
import { $, esc, fmtDur, kg, S, smooth, UI } from './core.ts';
import { stopScan } from './nutrition.ts';

import { focusAfter, focusSig, headsBefore, placeNow } from './render.ts';

/* Stedy · ui.ts : Son, vibrations, minuteur de repos, petits composants (icônes, feuilles, mascotte).
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/* =========================================================
   Son, vibrations, minuteur de repos
   ========================================================= */

export let audio;
/** Contexte audio prêt (créé et réveillé pendant un appui, sinon le téléphone le garde muet). */
export function audioOn() {
  if (!S.settings.sound) return null;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume?.().catch?.(() => {});
    return audio;
  } catch (e) { return null; }
}
/** Un bip, tout de suite ou dans « delay » secondes. Le retard est confié à l'horloge audio, pas à JavaScript :
    il sonne aussi quand l'app est cachée et que le téléphone ralentit les minuteurs de la page. */
export function beep(freq = 880, dur = 0.15, vol = 0.25, delay = 0) {
  const ac = audioOn();
  if (!ac) return null;
  try {
    const o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime + Math.max(0, delay);
    o.frequency.value = freq; o.type = 'sine';
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(ac.destination);
    o.start(t0); o.stop(t0 + dur);
    return o;
  } catch (e) { return null; }
}
/* v0.9.75 · app cachée pendant un repos : les bips de fin (3, 2, 1 puis le double bip) sont programmés d'avance
   sur l'horloge audio. Au retour, ceux qui n'ont pas encore sonné sont annulés et le minuteur reprend la main. */
export const BG = { notes: [] as any[], end: 0 };
export function scheduleRestBeeps() {
  cancelRestBeeps();
  if (!T.on || !S.settings.sound) return;
  const left = (T.end - Date.now()) / 1000;
  if (left <= 0.3) return;
  const at = (d, f, dur, vol) => { if (d >= 0) { const o = beep(f, dur, vol, d); if (o) BG.notes.push(o); } };
  for (const s of [3, 2, 1]) at(left - s, 660, 0.08, 0.15);
  at(left, 1000, 0.2, 0.3); at(left + 0.22, 1300, 0.4, 0.3);
  if (BG.notes.length) BG.end = T.end;
}
export function cancelRestBeeps() {
  for (const o of BG.notes) { try { o.stop(); } catch (e) { /* déjà joué */ } }
  BG.notes = [];
}
/** Une ligne qui mène quelque part : icône, titre, ce qu'on y trouve, chevron. Dans une carte .tr-set. */
export const rowLine = (a: string, i: string, t: string, s = '', d = '', end = '') => `<button class="tr-line" data-action="${a}"${d}>${ic(i)}<span class="grow"><b>${tr(t)}</b>${s ? `<small>${s}</small>` : ''}</span>${end}${ic('chevR', 'chev')}</button>`;
export const buzz = (p) => { try { navigator.vibrate?.(p); } catch (e) { /* ignoré */ } };

export const T = { on: false, end: 0, total: 0, label: '', lastSec: null, who: '' };

/** v0.9.90 · le repos en cours est gardé sur le téléphone : si le système ferme l'app (ou après « Mettre à jour »), il reprend au retour. */
const REST_KEY = 'forme.rest';
function keepRest() { try { if (T.on) localStorage.setItem(REST_KEY, JSON.stringify({ end: T.end, total: T.total, label: T.label, who: T.who, id: S.active?.id })); else localStorage.removeItem(REST_KEY); } catch (e) { /* stockage indisponible */ } }
export function restoreRest() {
  try {
    const r = JSON.parse(localStorage.getItem(REST_KEY) || 'null');
    if (r && S.active && r.id === S.active.id && r.end > Date.now() + 1000) { Object.assign(T, { on: true, end: r.end, total: r.total, label: r.label, who: r.who || '', lastSec: null }); updateTimer(); }
    else localStorage.removeItem(REST_KEY);
  } catch (e) { /* rien */ }
}
/** who : l'exercice dont c'est le repos (−15 / +15 le règlent pour ses séries suivantes, js/main.ts › timer-add). */
export function startRest(sec, label, who = '') { audioOn(); UI.restSmall = false; BG.end = 0; Object.assign(T, { who, on: true, end: Date.now() + sec * 1000, total: sec * 1000, label, lastSec: null }); keepRest(); updateTimer(); announceRest(Math.round(sec)); }
/** ± 15 s : la barre de progression suit (le total change avec la fin). */
export function shiftTimer(sec) {
  if (!T.on) return;
  T.end += sec * 1000; T.total = Math.max(1000, T.total + sec * 1000); buzz(8); keepRest();
  if (BG.notes.length) scheduleRestBeeps();   // v0.9.75 : des bips déjà programmés suivent la nouvelle fin
  updateTimer();
}
/** v0.10.296 · Le repos d'avant un appui par erreur : « Annuler » le rend, avec le temps qui a passé. */
export const restNow = () => (T.on ? { end: T.end, total: T.total, label: T.label, who: T.who } : null);
export function backToRest(r) { if (!r || r.end < Date.now() + 1000) return stopTimer(); Object.assign(T, { ...r, on: true, lastSec: null }); keepRest(); updateTimer(); if (BG.notes.length) scheduleRestBeeps(); }
export function stopTimer() { T.on = false; cancelRestBeeps(); keepRest(); updateTimer(); }

export function updateTimer() {
  const el = $('#timerbar');
  if (!T.on) { if (!el.hidden) { el.hidden = true; document.body.classList.remove('has-timer'); miniRest(''); } tickBig(); return; }
  const left = Math.ceil((T.end - Date.now()) / 1000);
  if (left <= 0) {
    // Si l'app était cachée trop longtemps, on ne sonne pas en retard au retour ; ni deux fois si le bip a déjà sonné caché.
    const rang = BG.end === T.end;
    if (document.visibilityState === 'visible' && left > -5) {
      if (!rang) { beep(1000, 0.2); beep(1300, 0.4, 0.25, 0.22); }
      buzz([200, 100, 200]);
      restSaid();   // v0.10.239 : la voix, si elle est demandée
      toast(tr('Repos terminé : série suivante'));   // le toast est lu par le lecteur d'écran (role status)
    }
    BG.end = 0;
    stopTimer();
    return;
  }
  if (left <= 3 && left !== T.lastSec) { beep(660, 0.08, 0.15); buzz(12); T.lastSec = left; }   // 3, 2, 1 : au son et au poignet
  // v0.10.1 · on n'écrit dans la page que ce qui a changé (avant : 5 écritures 4 fois par seconde, même pour rien)
  const P = TP, txt = fmtDur(left), prog = Math.max(0, Math.min(1, 1 - (T.end - Date.now()) / (T.total || 1))).toFixed(2);
  if (el.hidden) { el.hidden = false; document.body.classList.add('has-timer'); P.label = P.txt = P.prog = ''; P.end = null; }
  if (P.end !== (left <= 3)) { P.end = left <= 3; el.classList.toggle('ending', P.end); }
  if (P.label !== T.label) { P.label = T.label; $('#tb-label').textContent = T.label; }
  if (P.txt !== txt) { P.txt = txt; $('#tb-time').textContent = txt; miniRest(txt); }
  tickBig();
  if (P.prog !== prog) { P.prog = prog; $('#tb-prog')?.style.setProperty('--p', prog); }
  if (left === 10 && P.said10 !== T.end) { P.said10 = T.end; srSay(tr('Encore 10 secondes de repos')); }
}
/** Dernières valeurs écrites dans le minuteur (pour ne réécrire que ce qui change). */
export const TP = { label: '', txt: '', prog: '', end: null as boolean | null, said10: 0 };

/* ---------- v0.10.1 · lecteur d'écran : une zone « annonces » discrète (index.html, #sr-live) ---------- */
let srTimer = 0;
/** Fait lire un court message par le lecteur d'écran (VoiceOver, TalkBack), sans rien afficher. */
export function srSay(msg) {
  const z = typeof document !== 'undefined' ? document.getElementById?.('sr-live') : null;
  if (!z) return;
  z.textContent = '';
  clearTimeout(srTimer);
  // vidé puis rempli : le même message est relu. Puis effacé : en parcourant l'écran, on tombait sur « Repos 2 minutes » une demi-heure après
  srTimer = setTimeout(() => { z.textContent = msg; srTimer = setTimeout(() => { z.textContent = ''; }, 8000) as any; }, 60) as any;
}
export const restWords = (s) => {
  const m = Math.floor(s / 60), r = s % 60;
  if (s < 60) return tr(pl(s) ? '{n} secondes' : '{n} seconde', { n: s });
  const mm = tr(pl(m) ? '{n} minutes' : '{n} minute', { n: m });
  return r ? tr('{m} {s}', { m: mm, s: r }) : mm;
};
export const announceRest = (left) => srSay(tr('Repos : {t}', { t: restWords(left) }));

/* Écran allumé pendant la séance (Wake Lock), redemandé quand on revient sur l'app. */
export let wakeLock = null;
// v0.10.164 : une demande en cours compte (« Abandonner » juste après le démarrage relâche l'écran dès qu'elle aboutit ; pas de 2e demande)
let wakeAsk = null, wakeWant = false;
export async function keepAwake(on) {
  wakeWant = !!on;
  if (natif) { natAwake(wakeWant); return; }
  try {
    if (on && 'wakeLock' in navigator && !wakeLock && !wakeAsk && document.visibilityState === 'visible') {
      wakeAsk = navigator.wakeLock.request('screen');
      const l = await wakeAsk; wakeAsk = null;
      if (!wakeWant) { await l.release(); return; }
      wakeLock = l;
      wakeLock.addEventListener('release', () => { if (wakeLock === l) wakeLock = null; });
    } else if (!on && wakeLock) { const l = wakeLock; wakeLock = null; await l.release(); }
  } catch (e) { wakeAsk = null; wakeLock = null; }
}

/* Si l'app passe en arrière-plan pendant un repos : notification (avec vibration) à la fin du repos. */
export let bgTimer = null;
document.addEventListener('visibilitychange', () => {
  clearTimeout(bgTimer);
  if (document.visibilityState === 'visible') {
    if (natif) natNotifyClear();
    if (S.active || document.getElementById?.('flow')?.isConnected === true) keepAwake(true);   // v0.10.211 : le lecteur minuté aussi, hors séance
    // les bips programmés qui n'ont pas encore sonné sont annulés : le minuteur de l'écran reprend
    // v0.10.170 : repos fini pendant la veille : les bips restés en file sont arrêtés aussi (ils sonnaient en retard au retour)
    if (BG.notes.length && T.end - Date.now() > 300) { cancelRestBeeps(); BG.end = 0; } else if (BG.notes.length) { const end = BG.end; cancelRestBeeps(); BG.end = end; }
    updateTimer();
    return;
  }
  scheduleRestBeeps();
  if (T.on && S.settings.notif && 'Notification' in window && Notification.permission === 'granted') {
    if (natif) { natNotify([{ ms: T.end - Date.now(), title: tr('Repos terminé'), body: tr('Série suivante !') }]); return; }
    bgTimer = setTimeout(() => {
      navigator.serviceWorker?.ready.then((reg) => reg.showNotification(tr('Repos terminé'), {
        body: tr('Série suivante !'), tag: 'forme-rest', renotify: true, vibrate: [200, 100, 200, 100, 200], icon: 'icons/app-192.png', badge: 'icons/app-192.png',
      })).catch(() => {});
    }, Math.max(0, T.end - Date.now()));
  }
});

setInterval(() => {
  // v0.9.72 · batterie : rien à rafraîchir hors séance et sans repos en cours, ni quand l'app est cachée
  if (document.hidden || (!T.on && !S.active)) return;
  updateTimer();
  if (typeof cardioTick === 'function') cardioTick();
  document.querySelectorAll<HTMLInputElement>('[data-since]').forEach((el) => { const t = fmtDur((Date.now() - +el.dataset.since) / 1000); if (el.textContent !== t) el.textContent = t; });
}, 250);

/* =========================================================
   Petits composants
   ========================================================= */

let toastTimer = 0;
/** v0.10.287 · « Annuler » qui défait ce qu'on vient de faire : « Undo » en anglais, alors que fermer une question se dit « Cancel ». */
export const undoWord = () => (getLang() === 'en' ? 'Undo' : 'Annuler');
/** v0.10.287 · en séance, le message se pose sous l'en-tête et le suit : il cachait le temps restant et « Mettre en petit » pendant 8 s. En-tête hors de l'écran : tout en haut, comme ailleurs.
    v0.10.318 : sur un écran plein de Stedy+ (.po-full), et pour le message de l'activation (.apart, toast), sous le titre de la feuille : sa croix était sous « Annuler », et la toucher défaisait tout sans le dire.
    Lu dans la mise en page (offset…), pas à l'écran : la feuille est encore en train de monter. */
export function toastPlace(t = $('#toast')) {
  const s = $('#sheet'), open = !!s && !s.hidden && !s.classList.contains('closing'), h = document.querySelector('#flow, #celebrate') || open ? null : document.querySelector('#view .session-head');
  const p: any = open && (t.classList.contains?.('apart') || s.querySelector?.('.po-full')) ? s.querySelector?.('.sheet-panel') : null, H: any = p ? $('#sheet-title') : null, top = p ? innerHeight - p.offsetHeight : 0;
  const y = p && 14 + t.offsetHeight > top + Math.min(H.offsetTop, p.querySelector('.sheet-x')?.offsetTop ?? H.offsetTop) ? top + H.offsetTop + H.offsetHeight + 8 : h ? h.getBoundingClientRect().bottom + 8 : 0;
  t.classList.toggle('low', !!y); if (y) t.style.setProperty('--ty', `${Math.round(y)}px`);
}
/** Aussi après chaque affichage (render) : un message de l'accueil, encore là quand on revient à sa séance, cachait son en-tête. */
export const toastFollow = () => { const t = $('#toast'); if (t?.classList?.contains?.('show') === true) toastPlace(t); };
window.addEventListener('scroll', toastFollow, { passive: true }); window.addEventListener('forme:sheet', toastFollow);
/** Vidé une fois sorti de l'écran. Sans « has-undo » : vide, le message avec « Annuler » ne fait plus que 10 px de haut et revenait se poser au bord de l'écran. */
const toastEmpty = (t) => { t.textContent = ''; t.classList.remove('has-undo'); };
/** Retiré avant la fin : son « Annuler » part aussi (hors de l'écran, il restait à portée du clavier et du lecteur d'écran sur le bilan). */
export const hideToast = () => { const t = $('#toast'); if (!t) return; t.classList.remove('show', 'has-undo'); t.querySelectorAll?.('.toast-undo').forEach((x: any) => { x.onclick = null; x.remove(); }); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEmpty(t), 600); };
/** Petit message en haut de l'écran. Avec undo : un bouton « Annuler » (5 s) pour rattraper un appui par erreur. apart : il précède une feuille haute, et ne doit pas couvrir sa croix. */
export function toast(msg, undo?: () => void, label = '', apart = false) {
  const t = $('#toast');
  t.textContent = msg; t.classList.toggle('apart', apart);
  t.classList.toggle('has-undo', !!undo);
  if (undo) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'toast-undo'; b.textContent = label || undoWord();
    // v0.10.122 : une seule fois, et plus jamais après la disparition du message (sinon un ancien « Annuler », encore
    // atteignable au clavier ou au lecteur d'écran, remettait une vieille liste par-dessus les ajouts suivants)
    // v0.10.287 : au clavier, le focus partait avec le bouton : la série à faire, sinon le titre
    b.onclick = () => { const had = document.activeElement === b; b.onclick = null; b.remove(); clearTimeout(toastTimer); t.classList.remove('show', 'has-undo'); toastTimer = setTimeout(() => toastEmpty(t), 600); undo(); if (had) focusAfter(null, []); };
    t.append(' ', b);
  }
  toastPlace(t); t.classList.add('show');
  clearTimeout(toastTimer);
  // v0.10.193 : « Annuler » reste tant qu'il a le focus (lecteur d'écran, clavier), puis 8 s au lieu de 5
  if (undo) { t.onfocusin = () => clearTimeout(toastTimer); t.onfocusout = () => { clearTimeout(toastTimer); toastTimer = setTimeout(hide, 3000); }; } else t.onfocusin = t.onfocusout = null;
  // glissé hors de l'écran, puis vidé : son texte restait lu à la fin de chaque écran et de chaque feuille
  const hide = () => { t.classList.remove('show'); t.querySelectorAll('.toast-undo').forEach((x: any) => { x.onclick = null; x.remove(); }); toastTimer = setTimeout(() => toastEmpty(t), 600); };
  toastTimer = setTimeout(hide, undo ? 8000 : Math.min(6000, 2200 + String(msg).length * 40));   // v0.9.89 : le temps de lire
}

export const bar = (value, goal) => `<div class="bar"><i style="width:${goal ? Math.max(0, Math.min(100, (value / goal) * 100)) : 0}%"></i></div>`;

/** Feuille du bas avec un sélecteur − valeur + */
export const SH = { value: 0, step: 1, min: 0, max: 999, unit: '', onOk: null, check: null, sure: null, asked: false, okTxt: '' };
/* La valeur se règle avec − et +, ou se tape directement (toucher le chiffre ouvre le clavier).
   steps : tailles de cran proposées pour − et + (ex. charges : 0,5 · 1 · 2,5 · 5). */
export function openStepper({ title, sub = '', value, step = 1, min = 0, max = 999, unit = '', ok = '', onOk, extra = '', steps = null as number[] | null, check = null as ((v: number) => string) | null }) {
  Object.assign(SH, { value, step, min, max, unit, onOk, check, sure: null, asked: false, okTxt: ok || tr('Valider') });
  const sizes = steps ? [...new Set([...steps, step])].sort((a, b) => a - b) : null;
  const dec = step < 1 || !!sizes;
  $('#sheet-title').textContent = title;
  $('#sheet-body').innerHTML = `${sub ? `<p class="muted" style="margin:6px 0 0">${esc(sub)}</p>` : ''}
    <div class="stepper">
      <button class="step-btn" data-action="step" data-d="-1" aria-label="${tr('Moins')}">${ic('minus')}</button>
      <label class="step-val"><input id="step-val" class="step-in" type="text" inputmode="${dec ? 'decimal' : 'numeric'}" enterkeyhint="done" autocomplete="off" aria-label="${tr('Valeur en {u}, modifiable au clavier', { u: esc(unit) })}"><small>${esc(unit)}</small></label>
      <button class="step-btn" data-action="step" data-d="1" aria-label="${tr('Plus')}">${ic('plus')}</button>
    </div>
    ${sizes ? `<div class="step-sizes"><span class="small muted">${tr('Cran de − et +')}</span><div class="row">${sizes.map((x) => `<button class="chip ${x === step ? 'on' : ''}" data-action="step-size" data-s="${x}">${kg(x)}</button>`).join('')}</div></div>` : ''}
    <p class="small muted step-tip">${tr('Touche le chiffre pour taper la valeur exacte.')}</p>
    ${extra}
    <div id="step-ask" role="alert"></div>
    <button class="primary block big" data-action="sheet-ok">${esc(ok || tr('Valider'))}</button>
    <button class="plain block" data-action="sheet-close" style="margin-top:6px">${tr('Annuler')}</button>`;
  renderStep();
  showSheet(); fitStep();   // v0.10.312 : fermée, la feuille n'a pas de largeur : le chiffre s'ajuste une fois ouverte
}
/** v0.10.174 : valeur trop large pour la place (grand texte, petit écran, « 100,5 ») : le chiffre rapetisse au lieu d'être coupé. */
export function fitStep() {
  const el = $('#step-val');
  try { el.style.fontSize = ''; if (el.scrollWidth > el.clientWidth + 1) el.style.fontSize = `${Math.max(20, Math.floor(parseFloat(getComputedStyle(el).fontSize) * el.clientWidth / el.scrollWidth))}px`; } catch (e) { /* sans mise en page (tests) */ }
}
/** v0.10.231 · question posée dans la feuille avant de garder une valeur étonnante ; un second appui la confirme. */
export function stepAsk(q, sure = false) {
  const b = $('#step-ask'), ok = $('#sheet-body [data-action="sheet-ok"]');
  if (b) b.innerHTML = q ? `<p class="ob-limit warn step-ask">${ic('info')}<span>${esc(q)}</span></p>` : '';
  if (ok) ok.textContent = q && sure ? tr('Oui, enregistrer') : SH.okTxt;
  SH.asked = !!q;
}
/** La valeur a changé depuis la question : elle n'a plus lieu d'être. */
export function stepClear() { SH.sure = null; if (SH.asked) stepAsk(''); }
export function renderStep(bump = false) {
  if (SH.asked) stepClear();
  const el = $('#step-val');
  el.value = Number.isInteger(SH.value) ? String(SH.value) : kg(SH.value);
  fitStep();
  // v0.10.193 : valeur annoncée après + ou −
  if (bump) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); srSay(`${el.value} ${SH.unit || ''}`.trim()); }
}
/** cancel : false si l'un des choix dit déjà « Continuer » (deux façons de ne rien changer, dont une muette). */
/** max : au-delà, la suite se déplie (« Voir les 12 autres »). */
export function openChoices(title, items, cancel = true, max = 99) {
  $('#sheet-title').textContent = title;
  const cut = items.length > max + 2 ? max : items.length;
  $('#sheet-body').innerHTML = items.map((it, n) => `<button class="block choice menu-item" ${n >= cut ? 'hidden' : ''} data-action="${it.action}" ${Object.entries<any>(it.data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${it.html}</button>`).join('') + (cut < items.length ? `<button class="tinted block" data-action="choices-more" style="margin-top:10px">${tr('Voir les {n} autres', { n: items.length - cut })}</button>` : '') +
    (cancel ? `<button class="plain block" data-action="sheet-close" style="margin-top:6px">${tr('Annuler')}</button>` : '');
  showSheet();
}
/* La feuille prend le focus à l'ouverture (clavier, lecteur d'écran) et le rend à la fermeture. */
export let sheetFrom = null;
let sheetSig: string | null = null, sheetNear: string[] = [], sheetWhere = '';
let sheetTimer = 0;
/** v0.9.72 · fenêtre ouverte (feuille, célébration) : le reste de la page devient inerte (ni clic, ni Tab, ni lecteur d'écran) ;
    les annonces (toast) et la fenêtre elle-même restent actives. */
export function setModal(on, keep = '#sheet') {
  // v0.10.244 : porte du compte ou présentation encore là : l'app derrière reste hors d'atteinte (Tab et lecteur d'écran la lisaient d'abord)
  if (!on) { const k = ['#gate:not(.closing)', '#onboard:not(.closing)'].find((x) => document.querySelector?.(x)); if (k) { on = true; keep = k; } }
  for (const el of Array.from<any>(document.body?.children || [])) {
    if (!el?.matches) continue;
    if (el.matches(keep)) { el.inert = false; continue; }   // v0.10.211 : rendu actif s'il avait été mis de côté par une autre fenêtre
    if (el.matches('script, [aria-live], #celebrate, #sheet')) continue;
    el.inert = !!on;
  }
}
/** v0.10.93 · les intertitres (.section-label) deviennent des titres pour TalkBack : niveau 2 dans un écran, 3 dans une feuille (sous son titre h2). */
export function markHeadings(root) {
  for (const e of root?.querySelectorAll?.('div.section-label:not([role])') || []) { e.setAttribute('role', 'heading'); e.setAttribute('aria-level', root.id === 'sheet-body' ? '3' : '2'); }
}
/** v0.10.295 · le bouton principal d'une feuille longue reste en vue, collé en bas (il fallait défiler pour le trouver, ou il était coupé en deux).
    Posé après chaque dessin : la feuille l'écrit comme d'habitude, `<button class="primary block…">`, à sa place. */
export function stickMain(body: any) {
  const b = [...(body?.querySelectorAll?.(':scope > button.primary.block, :scope > .act-sheet > button.primary.block, :scope > .p-form > button.primary.block') || [])].at(-1); if (!b || body.querySelector('.go-stick')) return;
  const w = document.createElement('div'); w.className = 'go-stick auto'; b.replaceWith(w); w.append(b);
}
/** Le fondu derrière le bouton ne se voit que lorsqu'il est vraiment par-dessus le contenu. */
export const isStuck = (natural: number, now: number) => natural > now + 2;
function markStuck(body: any) {
  const w = body.querySelector('.go-stick'); if (!w) return;
  const nx = w.nextElementSibling, r = w.getBoundingClientRect(), end = nx ? nx.getBoundingClientRect().top - parseFloat(getComputedStyle(nx).marginTop || '0') : body.getBoundingClientRect().top - body.scrollTop + body.scrollHeight - parseFloat(getComputedStyle(body).paddingBottom || '0');
  w.classList.toggle('over', isStuck(end, r.bottom));
}
export function watchHeadings() {
  if (typeof MutationObserver === 'undefined') return;
  for (const id of ['view', 'sheet-body']) {
    const el = document.getElementById(id);
    if (!el) continue;
    const all = () => { markHeadings(el); if (id === 'sheet-body') { stickMain(el); markStuck(el); } };
    all(); new MutationObserver(all).observe(el, { childList: true, subtree: true });
    if (id === 'sheet-body') { el.addEventListener('scroll', () => markStuck(el), { passive: true }); if (typeof ResizeObserver === 'function') new ResizeObserver(() => markStuck(el)).observe(el); }
  }
}
/** v0.10.286 : heure d'ouverture de la feuille. Le 2e toucher d'un double appui sur « Un mot ? », en haut de l'écran, tombait sur le fond et la refermait aussitôt. */
export let sheetAt = 0;
export function showSheet() {
  const s = $('#sheet'); if (s.hidden) sheetAt = Date.now();
  clearTimeout(sheetTimer);
  // v0.10.183 : feuille remplacée sur place (fin de séance, remplacement d'exercice) : l'heure est notée pour que le 2e toucher d'un double appui ne frappe pas le nouveau bouton au même endroit (main.ts)
  if (!s.hidden) s.dataset.swap = String(Date.now());
  s.classList.remove('closing'); s.querySelector?.('.sheet-panel')?.style?.setProperty?.('--from', '0px');
  s.classList.toggle?.('over', !!document.querySelector?.('#flow'));   // v0.10.218 : par-dessus un lecteur plein écran (z-index 85), sinon la question s'ouvre dessous, invisible
  if (s.hidden) { sheetFrom = document.activeElement; sheetSig = focusSig(sheetFrom); sheetNear = headsBefore(sheetFrom); sheetWhere = placeNow(); s.hidden = false; setModal(true); s.querySelector?.('.sheet-panel')?.focus?.({ preventScroll: true }); }
  // v0.10.164 : feuille remplacée pendant sa fermeture (le bouton touché a disparu) : le focus revient dans la feuille au lieu de tomber sur la page
  else if (!s.contains?.(document.activeElement)) s.querySelector?.('.sheet-panel')?.focus?.({ preventScroll: true });
  placeObjets();   // v0.10.349 : les images de la feuille
  globalThis.dispatchEvent?.(new Event('forme:sheet'));   // v0.9.89 : la garde du bouton Retour suit l'ouverture (main.ts)
  const body = $('#sheet-body'); if (body) body.scrollTop = 0;   // un nouveau contenu commence en haut
  const f = body?.querySelector?.('[data-focus]') as HTMLInputElement | null; if (f?.focus && !f.disabled) { f.focus({ preventScroll: true }); if (f.value && f.setSelectionRange) try { f.setSelectionRange(f.value.length, f.value.length); } catch (e) { /* champ sans curseur */ } }   // v0.10.295 : une feuille faite pour écrire s'ouvre prête à écrire
}
export function closeSheet() {
  const s = $('#sheet');
  stopScan(); eveSay(); UI.tray = null;   // v0.10.237 : l'assiette ne survit pas à la feuille (« Retirer » visait un autre jour)
  if (s.hidden) return;
  s.classList.add('closing');
  clearTimeout(sheetTimer);
  const fromSig = sheetFrom ? focusSig(sheetFrom) || sheetSig : null;   // l'écran a pu être redessiné feuille ouverte : la description prise à l'ouverture
  sheetTimer = setTimeout(() => {
    s.hidden = true; s.classList.remove('closing', 'top'); if (document.getElementById?.('flow')?.isConnected === true) setModal(true, '#flow'); else if (!$('#celebrate')) setModal(false);   // v0.10.206 : le lecteur minuté s'ouvre depuis une feuille
    const p = s.querySelector?.('.sheet-panel'); if (p?.style) p.style.transform = '';
    // v0.10.122 : l'écran a souvent été redessiné entre-temps : on retrouve le même bouton par ses attributs
    const back = sheetFrom?.isConnected ? sheetFrom : (fromSig && document.querySelector?.('#view')?.querySelector(fromSig)) || document.querySelector?.<HTMLElement>('#flow .flow-ctrl .primary, #flow .flow-ctrl .tinted');
    // v0.10.287 : bouton parti pendant la feuille (« Faire l'exercice suivant ») : le focus ne tombait nulle part. Feuille qui mène ailleurs (« Autre séance », « Mettre en petit ») : au titre, même sans focus avant (doigt)
    const over = document.querySelector?.('#flow, #celebrate, #onboard:not(.closing), #gate:not(.closing)'), went = !over && !!sheetFrom && placeNow() !== sheetWhere;
    if (back && !went) try { back.focus?.({ preventScroll: true }); } catch (e) { /* ignoré */ }
    else if (sheetFrom && !over) focusAfter(fromSig, sheetNear, went);
    sheetFrom = null;
    globalThis.dispatchEvent?.(new Event('forme:sheet'));
  }, 240);
}
/* Tirer la feuille vers le bas la ferme : gestes.ts. Elle suit le même chemin que « Fermer » (main.ts). */
let sheetExit = () => closeSheet();
export const setSheetExit = (fn: () => void) => { sheetExit = fn; };
export const closeSheetByHand = () => sheetExit();

/* =========================================================
   Vues
   ========================================================= */

/* Icônes au trait (style Lucide, 24×24) */
/* ---------- Thème : Auto (suit le téléphone), Clair ou Sombre ----------
   La classe .dark sur <html> active les couleurs sombres de styles.css. Le choix est aussi
   recopié à part (forme.theme) pour que index.html l'applique avant le premier affichage. */
export const THEME_KEY = 'forme.theme';
export const darkQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
export function applyTheme(animate = false) {
  const t = S.settings.theme || 'auto';
  const dark = t === 'dark' || (t === 'auto' && !!darkQuery?.matches);
  const root = document.documentElement;
  if (!root?.classList) return;
  if (animate) { root.classList.add('theme-fade'); setTimeout(() => root.classList.remove('theme-fade'), 450); }
  root.classList.toggle('dark', dark);
  try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* ignoré */ }
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => { m.removeAttribute('media'); m.content = dark ? '#050506' : '#f4f3f7'; });
}
/** La phrase sous le réglage du thème. */
export const themeTxt = (t) => tr(t === 'dark' ? 'Toujours sombre' : t === 'light' ? 'Toujours clair' : 'Suit le réglage du téléphone');
darkQuery?.addEventListener?.('change', () => applyTheme(true));

export const IC = {
  sound: '<path d="M11 5 6 9H3v6h3l5 4zM15.5 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
  mute: '<path d="M11 5 6 9H3v6h3l5 4zM16 9.5l5 5M21 9.5l-5 5"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  drop: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-4 3.5 2.5L16 12l4.5 4"/>',
  download: '<path d="M12 4v11M7.5 10.8 12 15.2l4.5-4.4M5 19.5h14"/>',
  share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="m16 6-4-4-4 4"/><path d="M12 2v13"/>',
  ruler: '<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2M11.5 9.5l2-2M8.5 6.5l2-2M17.5 15.5l2-2"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  progress: '<path d="M22 7 13.5 15.5 8.5 10.5 2 17"/><path d="M16 7h6v6"/>',
  food: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  friends: '<path d="M19.5 12.572 12 20l-7.5-7.428A5 5 0 1 1 12 6.006a5 5 0 1 1 7.5 6.572"/><path d="M12 6 8.707 9.293a1 1 0 0 0 0 1.414l.543.543c.69.69 1.81.69 2.5 0l1-1a3.182 3.182 0 0 1 4.5 0l2.25 2.25"/><path d="m12.5 15.5 2 2"/><path d="m15 13 2 2"/>',   // cœur et main tendue (onglet Amis, dessin Tabler Icons, licence MIT)
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  skip: '<path d="m6 17 5-5-5-5"/><path d="m13 17 5-5-5-5"/>',
  up: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  menu: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  chevR: '<path d="m9 18 6-6-6-6"/>',
  chevL: '<path d="m15 18-6-6 6-6"/>',
  zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  barcode: '<path d="M3 5v14"/><path d="M8 5v14"/><path d="M12 5v14"/><path d="M17 5v14"/><path d="M21 5v14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.9-3.9"/>',
  palette: '<path d="M12 2a10 10 0 0 0 0 20c1.1 0 1.8-.8 1.8-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H17a5 5 0 0 0 5-5C22 6 17.5 2 12 2z"/><path d="M6.8 12h.01M9.2 7.6h.01M14.8 7.6h.01M17.6 11h.01"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  dumbbell: '<path d="M14.4 14.4 9.6 9.6"/><path d="M18.66 21.51a2 2 0 1 1-2.83-2.82l-1.77 1.76a2 2 0 1 1-2.83-2.82l6.37-6.37a2 2 0 1 1 2.83 2.82l-1.77 1.77a2 2 0 1 1 2.83 2.83z"/><path d="m21.5 21.5-1.4-1.4"/><path d="M3.9 3.9 2.5 2.5"/><path d="M6.4 12.77a2 2 0 1 1-2.83-2.83l1.77-1.77a2 2 0 1 1-2.83-2.82l2.83-2.83a2 2 0 1 1 2.82 2.83l1.77-1.77a2 2 0 1 1 2.83 2.83z"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="m6 7 1 13h10l1-13"/><path d="M10 11v5M14 11v5"/>',
  swap: '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
  bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  play: '<path d="M6 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L7.5 3.64A1 1 0 0 0 6 4.5z"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  swords: '<polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" x2="19" y1="19" y2="13"/><line x1="16" x2="20" y1="16" y2="20"/><line x1="19" x2="21" y1="21" y2="19"/><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"/><line x1="5" x2="9" y1="14" y2="18"/><line x1="7" x2="4" y1="17" y2="20"/><line x1="3" x2="5" y1="19" y2="21"/>',
  bell: '<path d="M10.27 21a2 2 0 0 0 3.46 0"/><path d="M3.26 15.33A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.67C19.41 13.96 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.41 5.96-2.74 7.33"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  bike: '<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  waves: '<path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>',
  steps: '<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z"/><path d="M16 17h4"/><path d="M4 13h4"/>',
  ball: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  thumb: '<path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>',
  dots: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>',
  send: '<path d="M14.54 21.69a.5.5 0 0 0 .93-.02l6.5-19a.5.5 0 0 0-.64-.64l-19 6.5a.5.5 0 0 0-.02.93l7.93 3.18a2 2 0 0 1 1.11 1.11z"/><path d="m21.85 2.15-10.94 10.94"/>',
  eye: '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  scale: '<path d="M12 3v18"/><path d="m19 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1"/><path d="m5 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M7 21h10"/>',
};
export const ic = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[name]}</svg>`;
/* L'onglet « settings » s'appelle Profil : rang, badges, amis, programme, puis réglages repliés. */

/**
 * v0.9.66 · Micro-animation des blocs qui se déplient. `go` refait l'écran (innerHTML) ; on compare, autour du bouton
 * touché, les enfants d'avant et d'après : seuls ceux qui viennent d'apparaître glissent en place (en cascade pour une
 * liste), et la flèche du bouton tourne. Rien ne rejoue tant que le bloc reste ouvert.
 */
/** v0.10.7 · Le bloc qui grandit ou rétrécit quand on déplie : le plus proche de ces conteneurs. */
export const FOLD_BOX = '.set-g, .sheet-panel, .card';
/** v0.10.7 · Anime la hauteur d'un bloc de h0 (avant) à sa hauteur actuelle (après le nouveau rendu) : ouverture et fermeture. */
export function foldHeight(box, h0) {
  if (!box || !h0 || typeof box.animate !== 'function') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const h1 = box.offsetHeight, d = Math.abs(h1 - h0);
  if (d < 3) return;
  box.style.overflow = 'hidden';
  const a = box.animate([{ height: `${h0}px` }, { height: `${h1}px` }], { duration: Math.round(Math.min(460, 240 + d * 0.35)), easing: 'cubic-bezier(.2, .8, .2, 1)' });
  const done = () => { box.style.overflow = ''; };
  a.onfinish = done; a.oncancel = done;
}
/** Vrai pendant qu'un bloc se déplie : `unfold` anime déjà sa carte, `settle` (glide.ts) ne la reprend pas. */
export let FOLDING = false;
export function unfold(sel: string, go: () => void) {
  const chain = (t) => { const out = []; for (let e = t?.parentElement; e && e !== document.body; e = e.parentElement) out.push(e); return out; };
  const STATE = new Set(['open', 'shut', 'on', 'sel', 'unfold', 'chev-in', 'chev-out', 'bump']);   // classes d'état : pas l'identité du bloc
  const sig = (e) => `${e.tagName}.${[...e.classList].filter((c) => !STATE.has(c)).sort().join('.')}.${e.dataset?.k || ''}.${e.dataset?.id || ''}.${e.dataset?.i || ''}`;
  const t0 = document.querySelector(sel), before = chain(t0).map((e) => [...e.children].map(sig));
  const box0 = t0?.closest?.(FOLD_BOX) as HTMLElement, h0 = box0?.offsetHeight || 0;
  FOLDING = true; try { go(); } finally { FOLDING = false; }
  const t = document.querySelector(sel), after = chain(t);
  foldHeight(t?.closest?.(FOLD_BOX), h0);   // v0.10.7 : le bloc s'ouvre et se ferme en douceur (avant : sa hauteur sautait)
  if (!t || !before.length || after.length !== before.length) return;
  after.forEach((e, lv) => {
    const old = before[lv];
    let j = 0, n = 0;
    for (const c of [...e.children] as HTMLElement[]) {
      if (j < old.length && sig(c) === old[j]) { j++; continue; }
      if (c.contains(t) || !old.length) continue;
      c.classList.add('unfold');
      c.style.animationDelay = `${Math.min(n++, 8) * 28}ms`;
      c.addEventListener('animationend', () => { c.classList.remove('unfold'); c.style.animationDelay = ''; }, { once: true });
    }
  });
  const open = t.getAttribute('aria-expanded');
  if (open != null && t.querySelector('.chev')) t.classList.add(open === 'true' ? 'chev-in' : 'chev-out');
}

/* ---------- v0.10.1 · Clavier ouvert : la feuille remonte au-dessus, la barre du bas s'efface, le champ reste visible ---------- */
export function kbWatch() {
  const vv = typeof window !== 'undefined' ? window.visualViewport : null;
  if (!vv || !document.body) return;
  const upd = () => {
    const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    const on = kb > 120;   // en dessous : barre d'outils du navigateur, pas un clavier
    document.documentElement.style.setProperty('--kb', `${on ? kb : 0}px`);
    // v0.10.201 : iPhone, clavier ouvert : la page visible commence plus bas ; la présentation suit (Retour restait au-dessus de l'écran)
    document.documentElement.style.setProperty('--vt', `${on ? Math.max(0, Math.round(vv.offsetTop)) : 0}px`);
    if (!on && document.body.classList.contains('kb') && document.getElementById('onboard')) window.scrollTo(0, 0);
    if (document.body.classList.contains('kb') !== on) document.body.classList.toggle('kb', on);
    if (on) keepFieldVisible();
  };
  vv.addEventListener('resize', upd);
  vv.addEventListener('scroll', upd);
  document.addEventListener('focusin', (e) => { if ((e.target as HTMLElement)?.matches?.('input, textarea, select')) setTimeout(keepFieldVisible, 320); });
}
/** Le champ où l'on tape ne reste pas caché sous le clavier (ni sous la barre du haut). */
function keepFieldVisible() {
  const el = document.activeElement as HTMLElement;
  if (!el?.matches?.('input, textarea, select')) return;
  const r = el.getBoundingClientRect(), vv = window.visualViewport, bottom = vv ? vv.height + vv.offsetTop : window.innerHeight;
  if (r.bottom > bottom - 12 || r.top < 70) el.scrollIntoView({ block: 'center', behavior: smooth() });
}
