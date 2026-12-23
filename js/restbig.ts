/* v0.10.239 · Le repos en grand, et la voix pendant la muscu.
   Le téléphone est posé sur le banc : un appui sur le chrono l'affiche en plein écran, avec la prochaine série, les disques et la dernière fois.
   La voix (coupée au départ) dit la série à venir à la fin du repos. */
import { $, S, U, barOf, esc, fmtDur, kg, norm, platesHTML, save, timed, warmupSets } from './core.ts';
import { pl, tr } from './i18n.ts';
import { say } from './cardio.ts';
import { demoSvg } from './demo.ts';
import { lastLine, repsNow } from './live.ts';
import { nextUp } from './pace.ts';
import { suggestWeight } from './plan.ts';
import { loadTxt, setWeight } from './session.ts';
import { T, buzz, ic, setModal } from './ui.ts';

export const RB = { on: false };
const box = () => document.getElementById?.('restbig');
/** Ce qui vient vraiment après ce repos : la série d'échauffement s'il en reste, la charge proposée à la première fois, le repos-pause.
    name : à dire (l'exercice n'est pas celui dont on se repose : nouvel exercice, ou superset). */
export function comingUp() {
  const a = S.active, rp = S.settings.advanced ? a?.items?.find((x) => x.tech === 'rp' && !x.outcome && x.setsDone > 0 && x.setsDone >= x.sets) : null;
  if (rp) return { it: rp, i: a.items.indexOf(rp), rp: true, name: false };
  const n = nextUp(); if (!n) return null;
  const { it } = n, name = n.fresh || (!!T.who && norm(T.who) !== norm(it.name)), warm = n.fresh ? warmupSets(it, n.i, a.items) : null, w = (it.warmDone || 0) < (warm?.length || 0) ? warm![it.warmDone || 0] : null;
  if (w) return { it, i: n.i, name, warm: `${(it.warmDone || 0) + 1}/${warm!.length}`, reps: w.reps, w: w.w };
  const load = setWeight(it, n.k - 1) ?? it.w ?? (it.bw ? null : suggestWeight(it.name));
  return { it, i: n.i, name, k: n.k, reps: repsNow(it, n.i), w: load, sug: it.w == null && load != null };
}
/** « Série 3. 8 répétitions, 60 kilos » ; le nom d'abord quand l'exercice change. */
export function nextWords() {
  const n: any = comingUp(); if (!n) return tr('Repos terminé');
  if (n.rp) return tr('Encore quelques reps');
  const { it, reps: r, w } = n, v = kg(Math.abs(w || 0));
  const reps = tr(timed(it.name) ? (pl(r) ? '{n} secondes' : '{n} seconde') : pl(r) ? '{n} répétitions' : '{n} répétition', { n: r });
  const load = !w ? '' : it.bw ? tr(w < 0 ? (U() === 'lb' ? '{n} livres d\'aide' : '{n} kilos d\'aide') : U() === 'lb' ? '{n} livres de lest' : '{n} kilos de lest', { n: v }) : tr(U() === 'lb' ? '{n} livres' : '{n} kilos', { n: v });
  return `${n.name ? `${tr(it.name).replace(/\s*\(.*?\)/g, '')}. ` : ''}${n.warm ? tr('Échauffement') : tr('Série {n}', { n: n.k })}. ${reps}${load ? `, ${load}` : ''}.`;
}
export const voiceOn = () => !!S.settings.gymVoice && !!S.settings.sound;
/** Fin du repos (appelée par le minuteur, ui.ts). */
export function restSaid() { if (S.active?.items && voiceOn()) say(nextWords(), true); }

function draw() {
  const el = box(), n: any = comingUp(); if (!el) return;
  const it = n?.it, w = n?.w ?? null, bt = it ? barOf(it.name) : 'none', left = Math.max(0, Math.ceil((T.end - Date.now()) / 1000));
  const what = !n ? '' : n.rp ? tr('Repos-pause') : n.warm ? tr('Échauffement {a}/{b}', { a: n.warm.split('/')[0], b: n.warm.split('/')[1] }) : `${tr('Série {n}', { n: n.k })} / ${it.sets}`;
  el.innerHTML = `<div class="flow-head"><div class="grow"><b>${tr('Repos')}</b><div class="sub">${esc(tr(S.active?.name || ''))}</div></div>
      <button class="icon" data-action="rb-voice" aria-pressed="${voiceOn()}" aria-label="${tr('Voix pendant la muscu')}">${ic(voiceOn() ? 'sound' : 'mute')}</button>
      <button class="icon" data-action="rb-close" aria-label="${tr('Fermer')}">${ic('x')}</button></div>
    <div class="flow-body"><div class="cd-run e0"><div class="cd-ring" id="rb-ring" style="--p:0"><div><span class="cd-time" id="rb-time">${fmtDur(left)}</span></div></div></div>
      ${it ? `<div class="rb-next"><div class="rb-art">${demoSvg(it.name)}</div><div class="grow"><div class="sub">${tr('Ensuite')} · ${what}</div><h2>${esc(tr(it.name))}</h2>
        <p class="rb-aim">${n.rp ? tr('Encore quelques reps') : `<b>${n.reps}</b> ${timed(it.name) ? 's' : 'reps'}${w ? ` · <b>${it.bw ? loadTxt(w, true) : `${kg(w)} ${U()}`}</b>${n.sug ? ` <small class="muted">${tr('suggestion')}</small>` : ''}` : it.bw ? '' : ` · ${tr('charge à choisir')}`}`}</p></div></div>
      ${w > 0 && bt !== 'none' ? platesHTML(w, bt) : ''}
      ${lastLine(it.name) ? `<p class="small muted center rb-last">${esc(lastLine(it.name))}</p>` : ''}` : ''}</div>
    <div class="rb-ctrl"><button class="big" data-action="timer-add" data-sec="-15" aria-label="${tr('Retirer 15 secondes')}">−15</button><button class="big" data-action="timer-add" data-sec="15" aria-label="${tr('Ajouter 15 secondes')}">+15</button><button class="primary big" data-action="timer-stop">${tr('Passer')}</button></div>`;
  tickBig();
}
let from: any = null;
export function openBig() {
  if (!T.on || !S.active?.items || box() || typeof document.createElement !== 'function') return;
  from = document.activeElement;
  const el = document.createElement('div'); el.id = 'restbig'; el.className = 'flow e0 restbig'; el.tabIndex = -1;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', tr('Repos'));
  document.body.appendChild(el); RB.on = true; draw(); setModal(true, '#restbig'); buzz(8);
  el.querySelector<HTMLElement>('[data-action="timer-stop"]')?.focus?.({ preventScroll: true });
  globalThis.dispatchEvent?.(new Event('forme:sheet'));
}
export function closeBig() {
  if (!RB.on) return;
  RB.on = false; box()?.remove?.();
  if ($('#sheet')?.hidden !== false && !document.getElementById?.('celebrate')) setModal(false);
  // le chrono a souvent disparu avec le repos : le focus va alors au bouton de la série suivante
  const back = from?.isConnected && from.offsetParent ? from : document.querySelector?.<HTMLElement>('#view [data-action="set-done"], #view [data-action="outcome"]');
  try { back?.focus?.({ preventScroll: true }); } catch (e) { /* ignoré */ }
  from = null; globalThis.dispatchEvent?.(new Event('forme:sheet'));
}
/** À chaque battement du minuteur (ui.ts) : seulement ce qui change. */
export function tickBig() {
  if (!RB.on) return;
  if (!T.on) { closeBig(); return; }
  const left = Math.max(0, Math.ceil((T.end - Date.now()) / 1000)), e = document.getElementById?.('rb-time'), v = fmtDur(left);
  if (e && e.textContent !== v) e.textContent = v;
  document.getElementById?.('rb-ring')?.style?.setProperty('--p', Math.max(0, Math.min(1, 1 - (T.end - Date.now()) / (T.total || 1))).toFixed(3));
  box()?.classList.toggle('last', left <= 3);
}
export const ACTIONS_REST: Record<string, (el: any) => any> = {
  'rest-big': () => openBig(),
  'rb-close': () => closeBig(),
  'rb-voice': () => { const on = !voiceOn(); S.settings.gymVoice = on; if (on) S.settings.sound = true; save(); buzz(8); draw(); if (on) say(nextWords(), true); },
};
