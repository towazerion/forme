import { afterActivity, circuitBlocks, circuitMoves, CIRCUITS, logCircuit, startCircuit } from './circuits.ts';
import { dk } from './core.ts';
import { flowAsked, flowForget, flowLeft, flowSec } from './flow.ts';
import type { FlowBack, FlowBlock } from './flow.ts';
import { pl, tr } from './i18n.ts';
import { mamaAlert } from './mama.ts';
import { ROUTINES } from './mobdata.ts';
import { logRoutine, routineBlocks, routineMoves, startRoutine } from './mobility.ts';
import { inSess } from './pace.ts';
import { render } from './render.ts';
import { streak } from './session.ts';
import { logSkill, runOf, skillBlocks, startSkill } from './skills.ts';
import { buzz, closeSheet, openChoices, toast } from './ui.ts';
/* Forme · flowback.ts (v0.10.288) : un circuit, une routine de mobilité ou un défi laissé en route (app fermée, téléphone éteint).
   À la réouverture, on demande une fois ou deux : reprendre, noter ce qui est fait, ou ne rien garder. La trace vient de js/flow.ts.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

const FRESH = 3 * 3600e3;   // au-delà, on ne propose plus de reprendre au milieu : seulement de noter
const secOf = (b: FlowBack) => b.sec + b.p, minOf = (b: FlowBack) => Math.max(1, Math.round(secOf(b) / 60));
/** Ce qui existe encore : un défi retiré ou un circuit disparu ne se reprend pas. */
const known = (b: FlowBack) => (b.k === 'ci' ? CIRCUITS.some((c) => c.id === b.id) : b.k === 'mob' ? ROUTINES.some((r) => r.id === b.id) : !!runOf(b.id) && runOf(b.id).last !== dk());
/** Les mêmes blocs qu'au départ ? Une zone ménagée ou une grossesse déclarée depuis change les mouvements : la reprise repartait de zéro, ou ne faisait rien, et les minutes étaient perdues. On propose alors seulement de noter. */
const blocksOf = (b: FlowBack): FlowBlock[] => {
  if (b.k === 'sk') { const r = runOf(b.id); return r ? skillBlocks(r) : []; }
  if (b.k === 'mob') { const r = ROUTINES.find((x) => x.id === b.id); return r ? routineBlocks(routineMoves(r).mv) : []; }
  const C = CIRCUITS.find((c) => c.id === b.id), M = C ? circuitMoves(C, !!b.soft) : null; return C && M?.ok ? circuitBlocks(C, M.x) : [];
};
const canGo = (b: FlowBack) => !mamaAlert() && flowSec(blocksOf(b)) === b.all;
/** Un défi compte à partir de la moitié, comme quand on l'arrête soi-même (js/flow.ts › flow-quit). */
const canNote = (b: FlowBack) => b.k !== 'sk' || secOf(b) >= b.all / 2;
export function askFlow(now = Date.now()) {
  const b = flowLeft(now); if (!b) return false;
  const old = secOf(b) < 60 || !known(b), go = !old && now - b.at < FRESH && canGo(b), note = canNote(b), n = minOf(b);
  if (old || (!go && !note)) { flowForget(); return false; }
  flowAsked(b);
  openChoices(tr('Tu faisais « {x} »', { x: b.title }), [
    ...(go ? [{ action: 'fb-go', html: `<b>${tr('Reprendre')}</b><span class="small muted">${tr(pl(n) ? 'là où tu en étais : {n} minutes déjà faites' : 'là où tu en étais : {n} minute déjà faite', { n })}</span>` }] : []),
    ...(note ? [{ action: 'fb-note', html: `<b>${tr('Noter {n} min', { n })}</b><span class="small muted">${tr('ce que tu as fait est gardé')}</span>` }] : []),
    { action: 'fb-drop', html: `<b>${tr('Ne rien garder')}</b>` }]);
  LEFT = b; return true;
}
let LEFT: FlowBack | null = null;
const take = () => { const b = LEFT; LEFT = null; flowForget(); closeSheet(); return b; };
export const ACTIONS_BACK: Record<string, (el: any) => any> = {
  'fb-go': () => {
    const b = take(); if (!b) return;
    if (b.k === 'ci') startCircuit(b.id, !!b.soft, b); else if (b.k === 'mob') startRoutine(b.id, b); else { const r = runOf(b.id); if (r) startSkill(r, b); }
  },
  'fb-note': () => {
    const b = take(); if (!b) return;
    const k = dk(new Date(b.at)), before = streak().n, C = b.k === 'ci' ? CIRCUITS.find((c) => c.id === b.id) : null, r = b.k === 'sk' ? runOf(b.id) : null, sec = secOf(b);
    if (C) logCircuit(C, sec, !!b.soft, k); else if (b.k === 'mob') logRoutine(b.id, sec, k); else if (r) logSkill(r, sec, k); else return;
    buzz(12); if (!inSess()) render();
    toast(tr('{x} : {n} min notées', { x: b.title, n: minOf(b) })); if (b.k !== 'mob') afterActivity(before);
  },
  'fb-drop': () => { take(); buzz(6); },
};
