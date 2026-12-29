import { tr } from './i18n.ts';
import { fmtSec, say, sayDur } from './cardio.ts';
import { $, S, esc, fmtDur } from './core.ts';
import { lumi } from './home.ts';
import { focusSig } from './render.ts';
import { place3d } from './demo3d.ts';
import { beep, buzz, ic, keepAwake, setModal, sheetFrom, openChoices, closeSheet, toast } from './ui.ts';
/* Stedy · flow.ts (v0.10.206) : le lecteur plein écran à blocs minutés.
   Il sert aux routines de mobilité (js/mobility.ts), au minuteur d'intervalles et aux exercices tenus en séance (planche…).
   Il vit à part de la séance en cours (S.active) : on peut s'échauffer ou lancer un minuteur au milieu d'une séance.
   Rien n'est sauvegardé pendant la lecture ; c'est `done` qui note le résultat.
   Le temps vient de l'horloge : écran verrouillé ou app en arrière-plan, le bloc en cours reste juste au retour.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/** Un bloc : l titre · s secondes · k rest (récupération, mise en place), move, work · sub précision · cue consigne · art dessin · big le mouvement en grand, le temps et la consigne dessous (v0.10.334) · held une position à tenir (v0.10.362) · say texte dit · reps : un bloc à répétitions (v0.10.230), qui attend « C'est fait » au lieu de finir au chrono (s : durée estimée). */
export interface FlowBlock { l: string; s: number; k: 'rest' | 'move' | 'work'; sub?: string; cue?: string; art?: string; big?: boolean; held?: boolean; say?: string; side?: string; reps?: number }
export interface FlowOpts {
  title: string; blocks: FlowBlock[];
  rounds?: boolean;      // compteur de tours (AMRAP)
  stopTxt?: string; endBtn?: string;      // bouton « j'arrête ici » (exercice tenu) : rend les secondes tenues
  silentEnd?: boolean;   // pas d'écran de fin (exercice tenu)
  lead?: boolean;        // le premier bloc (« Prépare-toi ») ne compte pas dans le temps (minuteur)
  keep?: boolean;        // arrêté avant la moitié : demander s'il faut noter ce qui est fait (circuits, mobilité)
  done?: (r: { full: boolean; sec: number; rounds: number; held: number }) => string | void;   // appelé une fois ; rend une phrase pour l'écran de fin
  after?: () => void;    // appelé quand l'écran de fin se ferme
  back?: Pick<FlowBack, 'k' | 'id' | 'soft'>;   // v0.10.288 : ce lecteur se retrouve si l'app se ferme en route (circuit, mobilité, défi)
}
/** v0.10.288 · Ce qui est en cours, noté à part sur ce téléphone à chaque bloc : une app fermée par un appel perdait 15 min de circuit sans un mot.
    k circuit, routine ou défi · i bloc en cours · sec secondes des blocs finis · p secondes dans le bloc · all durée prévue · at dernier passage · n fois où l'on a demandé. */
export interface FlowBack { k: 'ci' | 'mob' | 'sk'; id: string; soft?: boolean; title: string; i: number; sec: number; p: number; all: number; at: number; n?: number }
export const FLOW_KEY = 'forme.v3.flow';   // KEY (core.ts) n'est pas encore défini ici ; effacé avec le reste par forgetLocal
const AWAY = 120e3;   // plus de deux minutes sans un seul battement : l'app dormait
const putBack = (b: FlowBack) => { try { localStorage.setItem(FLOW_KEY, JSON.stringify(b)); } catch (e) { /* mémoire pleine : on ne garde rien de plus */ } };
export const flowForget = () => { try { localStorage.removeItem(FLOW_KEY); } catch (e) { /* rien */ } };
/** Le lecteur laissé en route, ou null (illisible, ou plus vieux qu'une semaine). */
export function flowLeft(now = Date.now()): FlowBack | null {
  let b: any = null; try { b = JSON.parse(localStorage.getItem(FLOW_KEY) || 'null'); } catch (e) { /* illisible */ }
  if (!b) return null;
  const N = (v) => Number.isFinite(v) && v >= 0;
  if (typeof b !== 'object' || !['ci', 'mob', 'sk'].includes(b.k) || typeof b.id !== 'string' || typeof b.title !== 'string' || ![b.i, b.sec, b.p, b.all, b.at].every(N) || b.at > now + 60e3 || now - b.at > 7 * 864e5) { flowForget(); return null; }
  return b;
}
/** Demandé deux fois sans réponse : on n'insiste plus. */
export const flowAsked = (b: FlowBack) => { if ((b.n || 0) >= 1) flowForget(); else putBack({ ...b, n: (b.n || 0) + 1 }); };
const noteBack = (at = Date.now()) => { const o = FL.o; if (o?.back && FL.end == null) putBack({ ...o.back, title: o.title, i: FL.i, sec: Math.round(FL.sec), p: Math.round(Math.min(o.blocks[FL.i]?.s || 0, into())), all: flowSec(o.blocks), at }); };
export const FL: { o: FlowOpts | null; i: number; t0: number; pause: number; beep: number | null; rounds: number; sec: number; held: number; last: number; end: string | null; from: any } = { o: null, i: 0, t0: 0, pause: 0, beep: null, rounds: 0, sec: 0, held: 0, last: 0, end: null, from: null };
let tick: any = 0;

/** v0.10.309 : le minuteur annonçait « Lancer · 7 min 45 » et finissait sur « 7 min 55 d'effort » (la mise en place), ou « 11 min 51 » quand on la passait. */
const add = (i: number, s: number) => { if (i || !FL.o?.lead) FL.sec += s; };
const enough = () => FL.sec >= 0.5 * flowSec(FL.o!.blocks.slice(FL.o!.lead ? 1 : 0));
export const flowSec = (blocks: FlowBlock[]) => blocks.reduce((t, b) => t + b.s, 0);
/** Avance d'autant de blocs que le temps écoulé en couvre. Rend { i, t0 } ; i = nombre de blocs quand c'est fini. */
export function flowAt(blocks: FlowBlock[], i: number, t0: number, now: number) {
  while (i < blocks.length && !blocks[i].reps && now - t0 >= blocks[i].s * 1000) { t0 += blocks[i].s * 1000; i++; }
  return { i, t0 };
}
const CLS = { rest: 'e0', move: 'e1', work: 'e2' };
const box = () => $('#flow');

export function openFlow(o: FlowOpts, back: FlowBack | null = null) {
  if (!o.blocks.length || typeof document.createElement !== 'function') return;
  Object.assign(FL, { o, i: 0, t0: Date.now(), pause: 0, beep: null, rounds: 0, sec: 0, held: 0, last: Date.now(), end: null, from: null });
  // repris en route : au bloc où l'on était, en repassant par sa mise en place (15 s au plus)
  if (back && back.i < o.blocks.length && back.all === flowSec(o.blocks)) { const i = back.i > 0 && o.blocks[back.i].k !== 'rest' && o.blocks[back.i - 1].k === 'rest' ? back.i - 1 : back.i; const s = i < back.i ? o.blocks[i].s : 0; Object.assign(FL, { i, sec: Math.max(0, back.sec - s), t0: Date.now() - Math.max(0, s - 15) * 1000 }); }
  // le bouton touché est souvent dans une feuille qui se ferme : le focus reviendra à celui de l'écran qui l'avait ouverte
  const a: any = document.activeElement, src = a?.closest?.('#sheet') ? sheetFrom : a; FL.from = src ? { el: src, sig: focusSig(src) } : null;
  let el = box();
  if (!el) {
    el = document.createElement('div');
    el.id = 'flow'; el.className = 'flow'; el.tabIndex = -1;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', o.title);
    document.body.appendChild(el);
  }
  draw(); setModal(true, '#flow'); el.focus?.({ preventScroll: true });
  announce(); keepAwake(true); noteBack();
  clearInterval(tick); tick = setInterval(flowTick, 200);
  globalThis.dispatchEvent?.(new Event('forme:sheet'));   // la garde du bouton Retour suit (main.ts)
}
function announce() {
  const b = FL.o?.blocks[FL.i]; if (!b) return;
  beep(b.k === 'rest' ? 700 : 1000, 0.18); if (b.k !== 'rest') setTimeout(() => beep(1300, 0.25), 180);
  buzz(b.k === 'rest' ? 60 : [120, 60, 120]);
  if (b.say) say(b.say);
}
export function flowTick(now = Date.now()) {
  const o = FL.o; if (!o || FL.pause || FL.end != null) return;
  // v0.10.288 : téléphone endormi pendant un circuit : « C'est fait ! 20 min » s'affichait une heure après, pour deux minutes faites
  if (o.back && now - FL.last > AWAY) {
    // v0.10.309 : une série à répétitions n'a pas de chrono ni de bouton « Reprendre » : l'absence ne compte pas, et le repos d'après part tout seul
    if (o.blocks[FL.i].reps) { FL.t0 += now - FL.last; FL.last = now; return; }
    FL.pause = FL.last; noteBack(FL.last); draw(); toast(tr('Mis en pause pendant ton absence')); return;
  }
  FL.last = now;
  const at = flowAt(o.blocks, FL.i, FL.t0, now);
  if (at.i !== FL.i) {
    for (let k = FL.i; k < at.i; k++) add(k, o.blocks[k].s);
    Object.assign(FL, at, { beep: null });
    if (FL.i >= o.blocks.length) return finish(true, FL.held);
    draw(); announce(); noteBack(); return;
  }
  const b = o.blocks[FL.i], left = Math.ceil(b.s - (now - FL.t0) / 1000);
  if (b.reps) return;
  if (left <= 3 && left >= 1 && left !== FL.beep && (b.s > 5 || b.big)) { FL.beep = left; beep(660, 0.08, 0.15); buzz(12); }
  if (b.big && b.k === 'rest') three(left);
  const t = $('#fl-time'), txt = fmtDur(left); if (t && t.textContent !== txt) t.textContent = txt;
  $('#fl-ring')?.style?.setProperty('--p', Math.min(1, (now - FL.t0) / 1000 / b.s).toFixed(3));
  const L = $('#fl-left'); if (L) L.textContent = fmtDur(flowSec(o.blocks.slice(FL.i)) - (now - FL.t0) / 1000);
  const m = $('#fl-mark'); if (m) m.style.left = `${Math.min(100, ((flowSec(o.blocks.slice(0, FL.i)) + (now - FL.t0) / 1000) / flowSec(o.blocks)) * 100).toFixed(2)}%`;
}
/** v0.10.362 · 3, 2, 1 en grand sur le mannequin : on le voit de loin, téléphone au sol. */
function three(left: number) { const e = $('#fl-n'), n = left >= 1 && left <= 3 ? String(left) : ''; if (e && e.textContent !== n) e.innerHTML = n && `<b>${n}</b>`; }
/** Secondes passées dans le bloc en cours. */
const into = () => Math.max(0, ((FL.pause || Date.now()) - FL.t0) / 1000);
/** Ce qui compte du bloc en cours quand on s'arrête là. v0.10.309 : une série laissée à l'écran cinq minutes validait tout un défi, une seule série faite. */
const spent = () => { const b = FL.o?.blocks[FL.i]; return b?.reps ? Math.min(b.s, into()) : into(); };
function draw() {
  const el = box(), o = FL.o; if (!el || !o) return;
  if (FL.end != null) {
    el.className = 'flow end';
    el.innerHTML = `<div class="flow-body"><div class="flow-fin">${lumi('cheer', 110, 'bob')}<h2>${tr('C\'est fait !')}</h2><p class="sub">${FL.end}</p></div></div>
      <div class="flow-ctrl one"><button class="primary big block" data-action="flow-close">${o.endBtn || tr('Terminer')}</button></div>`;
    el.querySelector?.('button')?.focus?.({ preventScroll: true });
    return;
  }
  const b = o.blocks[FL.i], paused = !!FL.pause, tot = flowSec(o.blocks), work = o.blocks.filter((x) => x.k !== 'rest');
  const n = o.blocks.slice(0, FL.i + 1).filter((x) => x.k !== 'rest').length + (b.k === 'rest' ? 1 : 0);
  const rest = o.blocks.slice(FL.i + 1).filter((x) => x.k !== 'rest');
  // v0.10.245 : un défi répète le même nom : « Dernier bloc ! » s'affichait dès la première série
  const nx = rest.find((x) => x.l !== b.l || (b.k !== 'rest' && x.side !== b.side)) || (rest.length > (b.k === 'rest' ? 1 : 0) ? rest[0] : null), left = Math.ceil(b.s - into());
  const same = el.dataset.i !== undefined && document.activeElement?.closest?.('#flow') ? (document.activeElement as any).dataset?.action : null;
  const sub = tr(b.sub || (b.k === 'rest' ? 'prépare-toi' : 'tiens bon'));
  el.className = `flow ${CLS[b.k]} ${paused ? 'paused' : ''} ${b.big ? 'steps' : ''}`;
  el.dataset.i = String(FL.i);
  el.innerHTML = `<div class="flow-head"><div class="grow"><b>${esc(o.title)}</b><div class="sub">${work.length > 1 ? `${Math.min(n, work.length)} / ${work.length} · ` : ''}${tr('reste {t}', { t: `<span id="fl-left">${fmtDur(flowSec(o.blocks.slice(FL.i)) - into())}</span>` })}</div></div>
      <button class="icon" data-action="flow-quit" aria-label="${tr('Arrêter')}">${ic('x')}</button></div>
    <div class="flow-body ${b.big ? 'fg' : ''}">
      ${b.big ? `<div class="fg-ph"><span>${paused ? tr('en pause') : sub}</span></div><div class="fg-scene" data-ph="${b.k === 'rest' ? 'rest' : b.held ? 'held' : 'go'}">${b.art}<div class="fg-n" id="fl-n" aria-hidden="true"></div></div>` : b.art || ''}
      <div class="cd-run ${CLS[b.k]} ${paused ? 'paused' : ''}">
        <h2 class="cd-label">${esc(b.l)}${b.side ? `<span class="pill cd-pill ${b.big ? '' : CLS[b.k]}">${esc(b.side)}</span>` : ''}</h2>
        <div class="cd-ring" id="fl-ring" style="--p:${Math.min(1, into() / b.s).toFixed(3)}"><div><span class="cd-time" id="fl-time">${b.reps || fmtDur(left)}</span><small>${tr(b.reps ? (b.reps > 1 ? 'répétitions' : 'répétition') : paused ? 'en pause' : (b.sub || (b.k === 'rest' ? 'prépare-toi' : 'tiens bon')) === 'prépare-toi' && b.l === tr('Prépare-toi') ? 'avant le départ' : b.sub || (b.k === 'rest' ? 'prépare-toi' : 'tiens bon'))}</small></div></div>
        ${b.cue ? `<p class="flow-cue">${esc(b.cue)}</p>` : ''}
        ${o.rounds ? `<button class="tinted big with-ic flow-round" data-action="flow-round">${ic('plus')}${tr('Un tour de plus')} · <b>${FL.rounds}</b></button>` : ''}
      </div>
    </div>
    <div class="flow-foot">
      <div class="cd-next">${nx ? `${tr('Ensuite :')} <b>${nx.side && nx.l === b.l ? esc(nx.side) : `${esc(nx.l)}${nx.side && !b.big ? ` (${esc(nx.side.toLowerCase())})` : ''}`}</b> · ${nx.reps ? `× ${nx.reps}` : fmtSec(nx.s)}` : (o.stopTxt || work.length < 2 ? '' : `<b>${tr('Dernier bloc !')}</b>`)}</div>
      ${o.blocks.length > 1 ? `<div class="cd-line" aria-hidden="true">${o.blocks.map((x) => `<i class="${CLS[x.k]}" style="flex-grow:${x.s}"></i>`).join('')}<b class="cd-mark" id="fl-mark" style="left:${(((flowSec(o.blocks.slice(0, FL.i)) + into()) / tot) * 100).toFixed(2)}%"></b></div>` : ''}
      <div class="flow-ctrl ${o.stopTxt && b.k !== 'rest' ? 'two' : ''}">
        ${o.stopTxt && b.k !== 'rest' ? '' : `<button class="icon" data-action="flow-prev" aria-label="${tr('Bloc précédent')}">${ic('chevL')}</button>`}
        ${b.reps ? `<button class="primary big with-ic" data-action="flow-next">${ic('check')}${tr('C\'est fait')}</button>` : `<button class="${paused ? 'primary' : 'tinted'} big with-ic" data-action="flow-pause">${ic(paused ? 'play' : 'pause')}${tr(paused ? 'Reprendre' : 'Pause')}</button>`}
        ${o.stopTxt && b.k !== 'rest' ? `<button class="big" data-action="flow-stop">${tr(o.stopTxt)}</button>` : `<button class="icon" data-action="flow-next" aria-label="${tr('Bloc suivant')}">${ic('chevR')}</button>`}
      </div>
    </div>`;
  place3d(); if (b.big && b.k === 'rest') { three(left); el.querySelectorAll?.('.fg-scene svg').forEach((s: any) => s.pauseAnimations?.()); }
  if (same) el.querySelector?.(`[data-action="${same}"]`)?.focus?.({ preventScroll: true });
}
function finish(full: boolean, held = 0) {
  const o = FL.o; if (!o) return;
  clearInterval(tick); if (o.back) flowForget();
  const msg = o.done?.({ full, sec: Math.round(FL.sec), rounds: FL.rounds, held });
  if (o.silentEnd || !full) return closeFlow();
  buzz([60, 60, 60, 60, 160]); beep(880, 0.12); setTimeout(() => beep(1175, 0.12), 130); setTimeout(() => beep(1568, 0.3), 260);
  say(tr('Terminé. Bravo !'));
  FL.end = msg || tr('{t} d\'effort', { t: fmtSec(Math.round(FL.sec)) }); draw(); FL.last = Date.now();   // en dernier : noter l'activité prend du temps sur un téléphone lent (flow-close)
}
export function closeFlow() {
  clearInterval(tick);
  const el = box(); FL.o = null; FL.end = null;
  if (el) el.remove?.();
  if ($('#sheet')?.hidden !== false && !$('#celebrate')) setModal(false);
  if (!S.active) keepAwake(false);
  const back = FL.from?.el?.isConnected ? FL.from.el : FL.from?.sig ? document.querySelector<HTMLElement>('#view')?.querySelector<HTMLElement>(FL.from.sig) : null;
  try { back?.focus?.({ preventScroll: true }); } catch (e) { /* ignoré */ }
  FL.from = null;
  globalThis.dispatchEvent?.(new Event('forme:sheet'));
}
/** Va au bloc précédent (ou suivant) ; après 3 s dans un bloc, « précédent » le recommence. */
function jump(d: number) {
  const o = FL.o; if (!o || FL.end != null) return;
  const k = d < 0 ? (into() > 3 || !FL.i ? FL.i : FL.i - 1) : FL.i + 1;
  const rp = !!o.blocks[FL.i].reps;
  if (d > 0) add(FL.i, rp ? Math.min(o.blocks[FL.i].s * 1.5, Math.max(o.blocks[FL.i].s * 0.6, into())) : Math.min(o.blocks[FL.i].s, into()));
  FL.i = k; FL.t0 = FL.last = Date.now(); FL.beep = null; if (FL.pause) FL.pause = FL.t0;
  if (k >= o.blocks.length) return finish((d > 0 && rp) || enough());
  draw(); announce(); noteBack();
}
/** Dessin → texte dit pour un bloc : « Chat-vache, 40 secondes ». */
export const flowSay = (l: string, s: number, side = '') => `${l}${side ? `, ${side}` : ''}, ${sayDur(s)}`;

export const ACTIONS_FLOW: Record<string, (el: any) => any> = {
  'flow-pause': () => {
    if (!FL.o || FL.end != null) return;
    if (FL.pause) { FL.t0 += Date.now() - FL.pause; FL.pause = 0; FL.last = Date.now(); } else FL.pause = Date.now();
    buzz(10); draw(); noteBack();
  },
  'flow-next': () => { buzz(8); jump(1); },
  'flow-prev': () => { buzz(8); jump(-1); },
  'flow-round': () => { FL.rounds++; buzz(12); draw(); },
  // exercice tenu : on s'arrête ici, les secondes tenues comptent
  'flow-stop': () => {
    const o = FL.o; if (!o || FL.end != null) return;
    const s = Math.max(1, Math.floor(into())); FL.sec += s; FL.held = Math.min(FL.held || Infinity, s);
    // un deuxième côté reste à faire : on y passe, le côté le plus court compte
    const k = o.blocks.findIndex((b, i) => i > FL.i && b.k === 'rest');
    if (k > 0 && o.blocks.slice(k).some((b) => b.k === 'work')) { Object.assign(FL, { i: k, t0: Date.now(), pause: 0, beep: null }); draw(); announce(); return; }
    finish(true, FL.held);
  },
  // fermer en cours de route : ce qui est fait compte si c'est au moins la moitié
  'flow-quit': () => {
    if (!FL.o) return; if (FL.end != null) return closeFlow();
    // v0.10.279 : arrêté avant la moitié, après une minute au moins : rien n'était gardé, sans un mot. Pas pour les exercices tenus, le minuteur ni les tests : leur résultat décide de la suite
    const s = FL.sec + spent();
    if (FL.o.keep && s >= 60 && s < 0.5 * flowSec(FL.o.blocks)) {
      if (!FL.pause) { FL.pause = Date.now(); draw(); }
      const n = Math.max(1, Math.round(s / 60)); openChoices(tr('Tu as fait {n} min', { n }), [
        { action: 'flow-keep', html: `<b>${tr('Noter {n} min', { n })}</b><span class="small muted">${tr('ce que tu as fait est gardé')}</span>` },
        { action: 'flow-go-on', html: `<b>${tr('Continuer')}</b>` }, { action: 'flow-drop', html: `<b>${tr('Ne rien garder')}</b>` }], false);
      return;
    }
    add(FL.i, spent()); if (!FL.o.silentEnd && enough()) return finish(true); if (FL.o.silentEnd) FL.o.done = undefined; finish(false);
  },
  'flow-keep': () => { closeSheet(); if (!FL.o || FL.end != null) return; FL.sec += into(); finish(true); },
  'flow-go-on': () => { closeSheet(); if (FL.o && FL.pause) ACTIONS_FLOW['flow-pause'](null); },
  'flow-drop': () => { closeSheet(); if (!FL.o) return; FL.sec += into(); finish(false); },
  // v0.10.309 : double appui sur « Bloc suivant » ou « C'est fait » au dernier bloc : le deuxième fermait l'écran de fin avant qu'on le lise
  'flow-close': () => { if (Date.now() - FL.last <= 500) return; const f = FL.o?.after; closeFlow(); f?.(); },
};
