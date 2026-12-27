import { S, U, UI, dk, esc, kg, save, warmupSets } from './core.ts';
import { move3d, moveThumb, place3d } from './demo3d.ts';
import { pl, tr } from './i18n.ts';
import { fmtSec } from './cardio.ts';
import { mamaStop } from './mama.ts';
import { MOVES, ROUTINES } from './mobdata.ts';
import { routineFor, routineMin, routineMoves, routineNotes } from './mobility.ts';
import { render } from './render.ts';
import { buzz, ic } from './ui.ts';
/* Stedy · sesswarm.ts (v0.10.333) : l'échauffement a son écran, avant la séance.
   Il réveille tout le corps ; les séries légères, dans la carte de l'exercice, préparent un exercice précis. Les deux ensemble semblaient dire deux fois la même chose.
   Un geste pour s'échauffer, un geste pour passer. Il ne revient pas : fait, passé, ou séance commencée. Une séance libre ou déjà ouverte avant la mise à jour n'y passe pas. */

/** Rien de fait encore, et une routine qui convient à la personne : elle reste proposée dans les options. */
export function warmLeft(a: any = S.active) {
  if (!a?.items?.length || (a.warmed && a.date === dk()) || a.items.some((x) => x.outcome || x.setsDone) || mamaStop()) return null;
  const r = routineFor(a.items.map((x) => x.name), 'before'); return r && routineMoves(r).mv.length ? r : null;
}
/** L'écran d'échauffement est-il celui à montrer ? Pas si l'on a déjà touché à un exercice, ou fait une routine d'avant-séance aujourd'hui. */
export function warmAsk(a: any = S.active) {
  if (!a?.toWarm || UI.open != null || a.open != null || a.items?.some((x) => x.warmDone)) return null;
  if ((S.mob?.[dk()] || []).some((x) => ROUTINES.find((r) => r.id === x.r)?.fam === 'before')) return null;
  return warmLeft(a);
}
/** v0.10.334 · Le mouvement montré en grand : ils défilent tout seuls, puis restent sur celui qu'on a touché. */
const WU: { a: any; i: number; hand: boolean; n: any } = { a: null, i: 0, hand: false, n: 0 };
const heroHtml = ([k, s]: [string, number]) => `<div class="wu-scene">${move3d(k)}</div><div class="wu-say"><h3>${esc(tr(MOVES[k].name))}</h3><small>${fmtSec(s)}${MOVES[k].two ? ` · ${tr('de chaque côté')}` : ''}</small></div>`;
function seeMove(i: number) {
  const h = document.querySelector('.wu-hero'), r = warmLeft(), mv = r ? routineMoves(r).mv : []; if (!h || !mv.length) return;
  WU.i = i % mv.length; h.innerHTML = heroHtml(mv[WU.i]); place3d();
  document.querySelectorAll('.wu-ths button').forEach((b, j) => b.setAttribute('aria-pressed', String(j === WU.i)));
}
function roll() {
  if (WU.n || typeof document === 'undefined' || typeof document.querySelector !== 'function' || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
  WU.n = setInterval(() => {
    if (WU.hand || !document.querySelector('.wu-hero')) { clearInterval(WU.n); WU.n = 0; return; }
    if (!document.hidden && !document.querySelector('#flow') && document.querySelector<HTMLElement>('#sheet')?.hidden !== false) seeMove(WU.i + 1);
  }, 6000); WU.n?.unref?.();
}
export function warmView(a: any, r: any) {
  const { mv } = routineMoves(r); if (WU.a !== a.id) Object.assign(WU, { a: a.id, i: 0, hand: false }); if (WU.i >= mv.length) WU.i = 0; if (!WU.hand) roll();
  const it = a.items[0], L = warmupSets(it, 0, a.items) || [], n = L.length;
  return `<div class="wu"><div class="wu-t"><div class="grow"><h2>${tr('Échauffement')}</h2><p>${tr('{n} min, guidé pas à pas', { n: routineMin(r) })}</p></div><button class="wu-skip" data-action="wu-skip" aria-label="${tr('Passer à la séance')}">${tr('Passer')}</button></div>
    ${routineNotes(r)}
    <div class="card wu-card"><div class="wu-hero">${heroHtml(mv[WU.i])}</div>
      <div class="wu-ths" style="--n:${mv.length}">${mv.map(([k], i) => `<button data-action="wu-see" data-i="${i}" aria-label="${esc(tr(MOVES[k].name))}" aria-pressed="${i === WU.i}">${moveThumb(k)}</button>`).join('')}</div></div>
    ${n ? `<p class="wu-next">${tr(pl(n) ? 'Ensuite : {n} séries légères, à partir de {w}, pour préparer {x}.' : 'Ensuite : {n} série légère, à {w}, pour préparer {x}.', { n, w: `${kg(L[0].w)}\u00a0${U()}`, x: `<b>${esc(tr(it.name))}</b>` })}</p>` : ''}
    <div class="wu-go"><button class="primary big block with-ic" data-action="mob-go" data-id="${r.id}">${ic('play')}${tr('Commencer l\'échauffement')}</button></div></div>`;
}
export const ACTIONS_WARM: Record<string, (el: any) => any> = {
  'wu-see': (el) => { WU.hand = true; buzz(6); seeMove(+el.dataset.i); },
  'wu-skip': () => { if (!S.active) return; S.active.toWarm = false; buzz(8); save(); render(); scrollTo(0, 0); },
};
