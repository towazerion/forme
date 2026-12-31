import { bedAsk } from './care.ts';
import { mamaStop } from './mama.ts';
import { busySess } from './pace.ts';
import { tr } from './i18n.ts';
import { cdRaw, paceTxt, say, sayDur, outHint } from './cardio.ts';
import { afterActivity, countsTxt } from './circuits.ts';
import { $, DU, S, SPORT, UI, actsOf, distT, esc, fmtDur, metKcalNet, save, uid, weightStatus, distK, num, dk, MI, clockT } from './core.ts';
import { GPS, gpsAble, gpsStart, gpsStop, gpsTxt } from './gps.ts';
import { lumi } from './home.ts';
import { fadeAway } from './micro.ts';
import { render } from './render.ts';
import { streak } from './session.ts';
import { beep, buzz, closeSheet, ic, keepAwake, openChoices, setModal, showSheet, toast } from './ui.ts';
/* Stedy · outing.ts (v0.10.214) : sortie libre, marche, course ou vélo, sans programme.
   Un chrono, la distance au GPS si on veut, l'allure et un tour par kilomètre. La sortie en cours est gardée sur ce téléphone
   (S.outing, jamais synchronisée) : l'app fermée par erreur la retrouve. À la fin, elle devient une activité du jour, avec les règles
   des activités (js/rank.ts) : 20 min ou plus comptent comme séance une fois par semaine.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

export const OUT_ACTS: [string, string][] = [['walk', 'Marche'], ['run', 'Course'], ['bike', 'Vélo']];
/** Dépense d'après la vitesse moyenne quand la distance est connue, sinon la valeur moyenne du sport (Compendium of Physical Activities). */
export function outMet(act: string, sec: number, km = 0) {
  const v = km > 0 && sec > 60 ? km / (sec / 3600) : 0;
  if (!v) return { walk: 3.5, run: 8.3, bike: 6.8 }[act] || 4;
  if (act === 'run') return Math.min(16, Math.max(6, v));   // en course, à peu près un MET par km/h
  if (act === 'bike') return v < 16 ? 4 : v < 19 ? 6.8 : v < 22.5 ? 8 : v < 26 ? 10 : 12;
  return v < 4 ? 3 : v < 5.5 ? 3.5 : v < 6.5 ? 4.5 : 6;
}
const O = () => (S.outing?.run ? S.outing : null);
let tick: any = 0, endAt = 0;
export function openOuting() {
  if (busySess()) return;
  $('#sheet-title').textContent = tr('Marche, course, vélo');
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 10px">${tr('Tu pars, l\'app compte. Rien à préparer.')}</p>
    ${OUT_ACTS.map(([k, l]) => `<button class="food-row mob-row" data-action="out-go" data-k="${k}"><span class="learn-ic">${ic(SPORT[k].icon)}</span><span class="grow"><b>${tr(l)}</b>${k === 'bike' ? `<br><span class="small muted">${tr('électrique : la dépense affichée sera trop haute')}</span>` : outHint(k) ? `<br><span class="small muted">${esc(outHint(k))}</span>` : ''}</span>${ic('play')}</button>`).join('')}
    ${gpsAble('run') ? `<label class="switch-row cd-gps-sw"><span><b>${tr('Mesurer la distance')}</b><small>${tr('Avec le GPS, écran allumé. Le trajet n\'est ni gardé ni envoyé.')}</small></span><input type="checkbox" class="switch" data-setting="gps" ${S.settings.gps ? 'checked' : ''}></label>` : ''}`;
  showSheet();
}
export function startOuting(act: string, ok = false) {
  if (S.outing || !OUT_ACTS.some(([k]) => k === act) || mamaStop() || (!ok && bedAsk(() => startOuting(act, true)))) return;
  S.outing = { act, km: 0, laps: [], seen: Date.now(), run: { t0: Date.now(), paused: 0, pause: null } };
  save(); buzz(30); beep(1000, 0.2); showOuting();
}
/** Affiche la sortie en cours (au lancement, ou quand l'app se rouvre). */
export function showOuting() {
  if (!O() || typeof document.createElement !== 'function' || UI.outOn) return;
  const gone = outGone();
  const el = document.createElement('div');
  el.id = 'flow'; el.className = 'flow e1'; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', tr('Sortie libre'));
  document.body.appendChild(el); UI.outOn = true;
  draw(); setModal(true, '#flow'); el.focus?.({ preventScroll: true }); keepAwake(true); gps();
  clearInterval(tick); tick = setInterval(outTick, 500);
  globalThis.dispatchEvent?.(new Event('forme:sheet'));
  if (gone) askGone();
}
/** Plus de 3 h sans nouvelles (app fermée ou téléphone endormi) : la sortie est mise en pause là où on l'a quittée, et on demande. */
export function outGone(now = Date.now()) {
  const o = O(); if (!o || o.run.pause || !o.seen || now - o.seen <= 3 * 3600e3) return false;
  o.run.pause = o.seen; save(); return true;
}
/** Au-delà de 12 h depuis le départ, « toujours en sortie » n'est plus proposé : c'est un oubli. */
export const outMay = (o = O(), now = Date.now()) => !!o && now - o.run.t0 < 12 * 3600e3;
const askGone = () => { const o = O(); if (o) openChoices(tr('Tu es encore en sortie ?'), [
  { action: 'out-end', html: `<b>${tr('Non, terminée')}</b><span class="small muted">${cdRaw(o) < 60 ? tr('Rien n\'est enregistré') : tr('Dernier signe à {t} : {d} enregistrées', { t: clockT(o.run.pause), d: fmtDur(cdRaw(o)) })}</span>` },
  ...(outMay(o) ? [{ action: 'out-still', html: `<b>${tr('Oui, toujours')}</b><span class="small muted">${tr('Tout le temps écoulé compte : {d}', { d: fmtDur((Date.now() - o.run.t0 - (o.run.paused || 0)) / 1000) })}</span>` }] : [])]); };
const gps = () => { const o = O(); if (o && S.settings.gps && GPS.id == null && GPS.state !== 'denied' && gpsAble(o.act)) gpsStart(o.act, () => O(), lap); };
/** Un kilomètre (ou un mile) de plus : le tour est noté et dit. */
function lap(n: number) {
  const o = O(); if (!o) return;
  const s = lapAdd(o, n); save(); draw();
  say(`${tr(DU() === 'mi' ? 'Mile {n}' : 'Kilomètre {n}', { n })}${s ? `, ${sayDur(s)}` : ''}`);
}
/** Note les tours jusqu'au n-ième. v0.10.288 : après une perte de signal, plusieurs kilomètres arrivent d'un coup. Un seul était noté, avec tout le temps (« 2 km : 18:36, 3 km : 0:08 ») :
    le temps se partage d'après la distance, le bout du kilomètre suivant compris. Rend la durée du tour s'il est seul, sinon 0. */
export function lapAdd(o, n: number) {
  const L = o.laps || [], t = cdRaw(o) - L.reduce((a, x) => a + x, 0), k = Math.max(1, n - L.length), s = Math.max(1, Math.round(t / Math.max(k, (o.km || 0) / (DU() === 'mi' ? MI : 1) - L.length)));
  o.laps = [...L, ...Array(k).fill(s)]; return k > 1 ? 0 : s;
}
function outTick() {
  const o = O(); if (!o) return;
  if (outGone()) { draw(); askGone(); return; }
  gps();
  if (Date.now() - (o.seen || 0) > 60000) { o.seen = Date.now(); save(); }
  const t = $('#out-t'), x = fmtDur(cdRaw(o)); if (t && t.textContent !== x) t.textContent = x;
  const d = $('#out-d'), y = distLine(o); if (d && d.textContent !== y) d.textContent = y;
}
const distLine = (o) => (S.settings.gps && gpsAble(o.act) ? gpsTxt(o, o.act) : '');
function draw() {
  const el = $('#flow'), o = O(); if (!el || !o) return;
  const p = !!o.run.pause, name = OUT_ACTS.find(([k]) => k === o.act)?.[1] || 'Sortie libre';
  el.innerHTML = `<div class="flow-head"><div class="grow"><b>${tr(name)}</b><div class="sub">${tr(p ? 'en pause' : 'en cours')}</div></div><button class="icon" data-action="out-quit" aria-label="${tr('Arrêter')}">${ic('x')}</button></div>
    <div class="flow-body"><div class="out-main ${p ? 'paused' : ''}"><span class="out-t" id="out-t">${fmtDur(cdRaw(o))}</span><p class="out-d" id="out-d" aria-live="off">${distLine(o)}</p></div>
      ${o.laps?.length ? `<div class="out-laps">${o.laps.map((s, i) => `<div><span>${i + 1} ${DU()}</span><b>${fmtDur(s)}</b></div>`).reverse().slice(0, 6).join('')}</div>` : ''}</div>
    <div class="flow-ctrl two"><button class="${p ? 'primary' : 'tinted'} big with-ic" data-action="out-pause">${ic(p ? 'play' : 'pause')}${tr(p ? 'Reprendre' : 'Pause')}</button><button class="big" data-action="out-end">${tr('Terminer')}</button></div>`;
}
/** Ferme l'écran sans toucher aux données. */
export function hideOuting() {
  clearInterval(tick); gpsStop(); UI.outOn = false; fadeAway($('#flow'));
  if ($('#sheet')?.hidden !== false) setModal(false);
  if (!S.active) keepAwake(false);
  globalThis.dispatchEvent?.(new Event('forme:sheet'));
}
/** La sortie devient une activité du jour. Moins d'une minute : rien n'est gardé. */
export function endOuting() {
  const o = O(); if (!o) return null;
  gpsStop();
  const at = Date.now(), sec = cdRaw(o, at), km = o.km > 0.02 ? Math.round(o.km * 100) / 100 : 0, before = streak();
  S.outing = null;
  if (sec < 60) { save(); return null; }
  // le jour du départ, comme une séance commencée avant minuit
  const k = dk(new Date(o.run.t0)), min = Math.max(1, Math.round(sec / 60)), kcal = metKcalNet(outMet(o.act, sec, km), weightStatus().now || S.settings.plan?.[0]?.kg || 70, min);
  const rec = { id: uid(), sport: o.act, name: SPORT[o.act].name, min, int: 'mid', kcal, at: Date.now(), own: true, out: true, ...(km ? { km } : {}) };
  S.activities = { ...(S.activities || {}), [k]: [...actsOf(k), rec] };
  save(); lastRec = { id: rec.id, k, sec, o, at, before: before.n };
  return { rec, sec, before };
}
let lastRec: { id: string; k: string; sec: number; o: any; at: number; before: number } | null = null;
/** v0.10.288 · « Terminer » est à côté de « Pause » : un appui par erreur fermait la sortie pour de bon. On la reprend là où elle en était, sans compter le temps passé sur l'écran de fin. */
export function moreOuting(now = Date.now()) {
  const L = lastRec; if (!L || S.outing) return false;
  S.activities = { ...(S.activities || {}), [L.k]: actsOf(L.k).filter((a) => a.id !== L.id) };
  const r = L.o.run; S.outing = { ...L.o, seen: now, run: { ...r, paused: (r.paused || 0) + now - (r.pause || L.at), pause: null } };
  lastRec = null; save(); return true;
}
export const ACTIONS_OUT: Record<string, (el: any) => any> = {
  'out-open': () => openOuting(),
  'out-go': (el) => { closeSheet(); startOuting(el.dataset.k); },
  'out-pause': () => { const o = O(); if (!o) return; const r = o.run; if (r.pause) { r.paused += Date.now() - r.pause; r.pause = null; } else r.pause = Date.now(); buzz(10); save(); draw(); },
  'out-still': () => { const o = O(); closeSheet(); if (!o || !outMay(o)) return; o.run.pause = null; o.seen = Date.now(); save(); draw(); },
  'out-more': () => { const el = $('#flow'); if (!el || Date.now() - endAt <= 500 || !moreOuting()) return;   // v0.10.309 : double appui sur « Terminer » : le deuxième tombait ici et la sortie repartait
    el.className = 'flow e1'; keepAwake(true); draw(); clearInterval(tick); tick = setInterval(outTick, 500); gps(); buzz(10); render(); globalThis.dispatchEvent?.(new Event('forme:sheet')); },
  'out-quit': () => {
    const o = O(); if (!o) return hideOuting();
    openChoices(tr('Arrêter la sortie ?'), [{ action: 'out-end', html: `<b>${tr('Terminer et enregistrer')}</b>` }, { action: 'out-drop', html: `<b style="color:var(--red-ink)">${tr('Quitter sans enregistrer')}</b>` }]);
  },
  // v0.10.309 : « Quitter sans enregistrer » est juste sous « Terminer et enregistrer » : comme une séance, une sortie se rattrape quelques secondes
  'out-drop': () => {
    const o = O(); closeSheet(); hideOuting(); S.outing = null; save(); render();
    if (o && cdRaw(o) >= 60) toast(tr('Sortie non enregistrée'), () => { if (S.outing || S.active || $('#flow')) return; S.outing = o; o.seen = Date.now(); save(); showOuting(); });
  },
  'out-end': () => {
    closeSheet(); if (!O()) return;   // v0.10.309 : deuxième appui pendant que la question se ferme : l'écran de fin disparaissait
    const r = endOuting(); clearInterval(tick); gpsStop();
    const el = $('#flow');
    if (!r || !el) { hideOuting(); render(); if (!r) toast(tr('Moins d\'une minute : rien n\'est enregistré')); return; }
    const { rec, sec } = r, pace = rec.km ? paceTxt(rec.sport, sec, rec.km) : '';
    el.className = 'flow end'; const cnt = countsTxt(rec.min, lastRec!.k);
    el.innerHTML = `<div class="flow-body"><div class="flow-fin">${lumi('cheer', 110, 'bob')}<h2>${tr('C\'est fait !')}</h2><p class="sub">${[fmtDur(sec), rec.km ? distT(rec.km) : '', pace, `${rec.kcal} kcal`].filter(Boolean).map(esc).join(' · ')}</p>${cnt ? `<p class="small muted" style="margin-top:8px">${cnt}</p>` : ''}${!rec.km ? `<label class="field cd-km"><span>${tr('Distance (facultatif)')}</span><input id="out-km" type="number" inputmode="decimal" step="0.1" min="0" max="300" placeholder="${DU()}"></label>` : ''}</div></div><div class="flow-ctrl one"><button class="primary big block" data-action="out-close">${tr('Terminer')}</button><button class="plain block" data-action="out-more">${tr('Continuer la sortie')}</button></div>`;
    buzz([60, 60, 160]); beep(880, 0.12); setTimeout(() => beep(1175, 0.25), 130);
    render();   // amis, série et défis : quand l'écran de fin se ferme (la sortie peut encore continuer)
    endAt = Date.now();   // après l'affichage : sur un téléphone lent, il dure plus d'une demi-seconde et le deuxième appui passait quand même
  },
  'out-close': () => {
    if (Date.now() - endAt <= 500) return;
    const v = distK(num(($('#out-km') as HTMLInputElement | null)?.value)); if (v > 0 && v < 500 && lastRec) { const a = actsOf(lastRec.k).find((x) => x.id === lastRec.id); if (a) { a.km = Math.round(v * 100) / 100; a.kcal = metKcalNet(outMet(a.sport, lastRec.sec, a.km), weightStatus().now || S.settings.plan?.[0]?.kg || 70, a.min); save(); render(); } }
    hideOuting(); if (lastRec) afterActivity(lastRec.before); lastRec = null; },   // double appui sur « Terminer » : l'écran de fin reste
};
