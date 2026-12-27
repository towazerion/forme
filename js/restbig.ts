/* v0.10.239 · Le repos en grand, et la voix pendant la muscu.
   Le téléphone est posé sur le banc : le repos prend l'écran de la séance, avec la prochaine série, les disques et la dernière fois.
   La voix (coupée au départ) dit la série à venir à la fin du repos. */
import { S, U, UI, barOf, esc, fmtDur, kg, norm, platesHTML, save, timed, warmupSets } from './core.ts';
import { pl, tr } from './i18n.ts';
import { say } from './cardio.ts';
import { thumb3d } from './demo3d.ts';
import { bestHTML, lastLine, repsNow, lastHere } from './live.ts';
import { backToEx, inSess, nextUp, resume } from './pace.ts';
import { render } from './render.ts';
import { careHint } from './care.ts';
import { mamaNote } from './mama.ts';
import { loadTxt, logOutcome, rirRow, setSay, setWeight, sugFor } from './session.ts';
import { beat } from './sessmove.ts';
import { T, buzz, ic } from './ui.ts';

/** Ce qui vient vraiment après ce repos : la série d'échauffement s'il en reste, la charge proposée à la première fois, le repos-pause.
    name : à dire (l'exercice n'est pas celui dont on se repose : nouvel exercice, ou superset). */
export function comingUp() {
  const a = S.active, rp = S.settings.advanced ? a?.items?.find((x) => x.tech === 'rp' && !x.outcome && x.setsDone > 0 && x.setsDone >= x.sets) : null;
  if (rp) return { it: rp, i: a.items.indexOf(rp), rp: true, name: false };
  const n = nextUp(); if (!n) return null;
  const { it } = n, name = n.fresh || (!!T.who && norm(T.who) !== norm(it.name)), warm = n.fresh ? warmupSets(it, n.i, a.items) : null, w = (it.warmDone || 0) < (warm?.length || 0) ? warm![it.warmDone || 0] : null;
  if (w) return { it, i: n.i, name, warm: `${(it.warmDone || 0) + 1}/${warm!.length}`, reps: w.reps, w: w.w };
  const load = setWeight(it, n.k - 1) ?? it.w ?? (it.bw ? null : sugFor(it));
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

/** Le repos prend l'écran de la séance, sauf si on l'a réduit pour revoir la série (il reste alors dans sa barre). */
export const restOn = () => T.on && !UI.restSmall && !!S.active?.items && inSess();
const leftS = () => Math.max(0, Math.ceil((T.end - Date.now()) / 1000));
const ARC = 791.7;
const arcAt = () => (ARC * Math.max(0, Math.min(1, 1 - (T.end - Date.now()) / (T.total || 1)))).toFixed(1);
/** L'exercice dont on se repose, tant que sa dernière série vient d'être faite. */
function restedAt() {
  const L = S.active.items, by = T.who ? L.findIndex((x) => norm(x.name) === norm(T.who) && x.log?.length && x.outcome !== 'skip') : -1; if (by >= 0) return by;
  const n = nextUp(); return n && n.it.log?.length ? n.i : -1;
}
/** La réponse vient d'être donnée ici même (outcome, main.ts) et rien n'a bougé depuis : « Bien » peut la reprendre. Sinon le carnet a déjà répondu, on ne demande pas. */
const feltMine = (it) => (it.outcome === 'easy' || it.outcome === 'fail') && !!UI.feltWas && UI.feltWas.id === S.active.id && UI.feltWas.now === JSON.stringify(it);
/** v0.10.330 · Le repos : le temps, ce qu'on vient de faire (à corriger d'un appui), et ce qui vient. */
export function restView() {
  const a = S.active, n: any = comingUp(), nx = n?.it, w = n?.w ?? null, bt = nx ? barOf(nx.name) : 'none', ri = restedAt(), was = ri >= 0 ? a.items[ri] : null, L = was?.log || [], l = L[L.length - 1];
  const rir = was && !was.outcome ? rirRow(was, ri) : '', over = was && was.setsDone >= was.sets && was.tech !== 'rp' && (!rir || l?.rir != null) && (feltMine(was) || logOutcome(was).o === 'done'), secs = was && timed(was.name), felt = was?.outcome === 'easy' || was?.outcome === 'fail' ? was.outcome : UI.felt === `${a.id}|${ri}` ? 'ok' : '';
  const what = !n ? '' : n.rp ? tr('Repos-pause') : n.warm ? tr('Échauffement {a}/{b}', { a: n.warm.split('/')[0], b: n.warm.split('/')[1] }) : tr('Série {a} sur {b}', { a: n.k, b: nx.sets });
  const aim = !n ? '' : n.rp ? tr('Encore quelques reps') : `${n.reps} ${timed(nx.name) ? 's' : 'reps'}${w ? ` · ${nx.bw ? loadTxt(w, true) : `${kg(w)} ${U()}`}${n.sug ? ` (${tr('suggestion')})` : ''}` : nx.bw ? '' : ` · ${tr('charge à choisir')}`}`;
  const past = nx ? lastLine(nx.name, lastHere(nx)) : '';
  return `<section class="s3-rest ${leftS() <= 3 ? 'last' : ''}" aria-label="${tr('Repos')}">
      <div class="s3-rt"><h2>${tr('Repos')}</h2><button class="icon" data-action="rb-voice" aria-pressed="${voiceOn()}" aria-label="${tr('Voix pendant la muscu')}">${ic(voiceOn() ? 'sound' : 'mute')}</button></div>
      ${was ? bestHTML(was, false) : ''}
      <div class="s3-ring"><svg viewBox="0 0 268 268" aria-hidden="true"><circle cx="134" cy="134" r="126"/><circle cx="134" cy="134" r="126" stroke-dasharray="${ARC}" stroke-dashoffset="${arcAt()}" id="rb-arc"/></svg><div><b id="rb-time">${fmtDur(leftS())}</b><small id="rb-tot">${tr('sur {t}', { t: fmtDur(Math.round(T.total / 1000)) })}</small></div></div>
      <div class="s3-quick"><button data-action="timer-add" data-sec="-15" aria-label="${tr('Retirer 15 secondes')}">−15</button><button class="primary big" data-action="timer-stop">${tr('Reprendre')}</button><button data-action="timer-add" data-sec="15" aria-label="${tr('Ajouter 15 secondes')}">+15</button></div></section>
    ${rir ? `<div class="card s3-ask">${rir}</div>` : ''}
    ${over ? `<div class="card s3-ask"><h3>${tr('{x} : c\'était comment ?', { x: esc(tr(was.name).replace(/ \([^)]*\)$/, '')) })}</h3><div class="s3-three">${[['easy', 'Trop facile'], ['ok', 'Bien'], ['fail', secs ? 'Moins longtemps' : 'Moins de reps']].map(([k, t]) => `<button ${k === 'ok' ? 'data-action="felt-ok"' : `data-action="outcome" data-o="${k}"`} data-i="${ri}" class="${felt === k ? 'on' : ''}" aria-pressed="${felt === k}">${tr(t)}</button>`).join('')}</div></div>` : ''}
    <div class="card list s3-after">${was && l ? `<button class="s3-l" data-action="sess-sets" data-i="${ri}">${ic('check')}<span class="grow"><b>${tr('Série {n}', { n: L.length })}${tr(' :')} ${setSay(was, l)}</b></span><span class="small muted">${tr('Corriger')}</span></button>` : ''}
      ${nx ? `<button class="s3-l" data-action="rest-small">${thumb3d(nx.name)}<span class="grow"><small>${tr('Ensuite')} · ${what}</small><b>${esc(tr(nx.name))}</b><small class="s3-aim">${aim}</small></span>${ic('chevR', 'chev')}</button>` : ''}
      ${w > 0 && bt !== 'none' ? `<div class="s3-pl">${platesHTML(w, bt)}</div>` : ''}${past ? `<p class="small muted s3-past">${esc(past)}</p>` : ''}</div>
    ${nx && mamaNote(nx.name) ? `<div class="note warn ex-note mama-note">${esc(mamaNote(nx.name))}</div>` : ''}${nx ? careHint(nx) : ''}
    <div class="variants rescue"><button class="plain with-ic" data-action="care-open">${ic('shield')}${tr('Ça fait mal ?')}</button></div>`;
}
let due: any = 0, LEFT = 0;
/** À chaque battement du minuteur (ui.ts) : seulement ce qui change. Repos fini, commencé ou réduit : l'écran suit. */
export function tickBig() {
  if (typeof document === 'undefined' || document.body?.dataset?.screen !== 'session') return;
  const shown = document.body.classList.contains('rest-full') === true;
  if (shown !== restOn()) { if (S.active?.items && !due) due = setTimeout(() => { due = 0; if (S.active?.items && inSess() && (document.body.classList.contains('rest-full') === true) !== restOn()) { if (shown) UI.autoAt = Date.now(); render(); restTop(); } }, 0); return; }
  if (!shown) return;
  const v = fmtDur(leftS()), e = document.getElementById?.('rb-time'); if (!e) return;
  if (e.textContent !== v) { const n = leftS(), jump = Math.abs(n - LEFT) > 2; LEFT = n; e.textContent = v; if (jump || n <= 3) beat(e, jump ? 1.06 : 1.14); const t = document.getElementById('rb-tot'), x = tr('sur {t}', { t: fmtDur(Math.round(T.total / 1000)) }); if (t && t.textContent !== x) t.textContent = x; document.querySelector('.s3-rest')?.classList.toggle('last', leftS() <= 3); }
  document.getElementById('rb-arc')?.setAttribute('stroke-dashoffset', arcAt());
}
/** Le repos commence ou finit : l'écran repart du haut, la série suivante entière sous les yeux. */
export function restTop() { if (typeof window === 'undefined') return; if (restOn()) window.scrollTo?.(0, 0); else backToEx(); }
export const ACTIONS_REST: Record<string, (el: any) => any> = {
  'rest-big': () => { if (!T.on || !S.active?.items) return; UI.restSmall = false; if (inSess()) { render(); restTop(); } else resume(); },
  'rest-small': () => { UI.restSmall = true; UI.autoAt = Date.now(); buzz(6); render(); restTop(); },
  'felt-ok': (el) => {
    const it = S.active?.items?.[+el.dataset.i]; if (!it) return;
    if (feltMine(it)) { S.active.items[+el.dataset.i] = { ...JSON.parse(UI.feltWas.was), outcome: 'done' }; UI.feltWas = null; save(); }   // « Trop facile » touché par erreur : l'exercice redevient réussi, son carnet aussi
    UI.felt = `${S.active.id}|${+el.dataset.i}`; buzz(8); render();
  },
  'rb-voice': () => { const on = !voiceOn(); S.settings.gymVoice = on; if (on) S.settings.sound = true; save(); buzz(8); render(); if (on) say(nextWords(), true); },
};
