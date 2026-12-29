import { dayPlan } from './day.ts';
import { inSess } from './pace.ts';
import { pl, tr } from './i18n.ts';
import { bedAsk, careZones } from './care.ts';
import { fmtSec } from './cardio.ts';
import { $, S, addDays, capacityOf, dk, esc, groupOf, save, uid, nextTemplate } from './core.ts';
import { move3d, moveThumb } from './demo3d.ts';
import { flowSay, flowSec, openFlow } from './flow.ts';
import type { FlowBack, FlowBlock } from './flow.ts';
import { pregInfo, postRest, postEarly, lost, mamaStop } from './mama.ts';
import { MOVES, ROUTINES } from './mobdata.ts';
import type { Routine } from './mobdata.ts';
import { profileOf } from './plan.ts';
import { render } from './render.ts';
import { buzz, closeSheet, ic, showSheet, srSay } from './ui.ts';
/* Stedy · mobility.ts (v0.10.206) : mobilité et étirements guidés, minuteur d'intervalles.
   Une routine terminée est notée dans S.mob (par jour) ; elle ne compte pas comme une séance (série, rang et objectif de la
   semaine ne changent pas) et n'ajoute pas de calories.
   Grossesse, zone ménagée : les mouvements qui ne conviennent pas sont retirés, et la fiche le dit.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

export const FAMS: [string, string][] = [['before', 'Avant la séance'], ['after', 'Après la séance'], ['daily', 'Au quotidien']];
const PREP = 6, SWITCH = 4;   // secondes pour se mettre en place, puis pour changer de côté

/** Mouvements à écarter pour chaque zone ménagée (js/care.ts › ZONES). */
const ZONE_OFF: Record<string, string[]> = {
  neck: ['neck', 'chin', 'threadn', 'sphinx'],
  shoulder: ['doorway', 'dislocate', 'wallslide', 'scappush', 'triover', 'inchworm', 'armcirc', 'crossarm', 'threadn', 'lungerot', 'chairext', 'child', 'sidebendst'],
  elbow: ['scappush', 'inchworm', 'triover', 'sphinx', 'lungerot'],
  wrist: ['wristflex', 'wristext', 'wristcirc', 'scappush', 'inchworm', 'catcow', 'threadn', 'lungerot'],
  lowback: ['fold', 'inchworm', 'seatedtwist', 'lungerot', 'sphinx', 'hip9090', 'hamst', 'deepsq', 'sidebendst', 'chairext'],
  hip: ['pigeon', 'hip9090', 'fig4', 'fig4lie', 'lungerot', 'deepsq', 'legswing', 'latswing', 'hipflex', 'adductk', 'kneechest', 'child', 'seatedtwist'],
  knee: ['pigeon', 'quadst', 'deepsq', 'hip9090', 'lungerot', 'hipflex', 'slowsq', 'child', 'catcow', 'threadn', 'anklewall', 'kneechest', 'seatedtwist', 'adductk'],
  ankle: ['anklewall', 'deepsq', 'calfst', 'soleus', 'legswing', 'latswing', 'march', 'inchworm', 'lungerot', 'child', 'quadst'],
};
/** Pas avant l'accord de reprise après la naissance. */
const POST_OFF = ['inchworm', 'scappush', 'lungerot', 'sphinx', 'deepsq'];
/** v0.10.251 · 65 ans et plus, ou reprise fragile (45 ans et débutant, forte corpulence) : rien tête en bas ni en fente profonde. Remplacé par un geste debout avec appui, ou retiré s'il y est déjà. */
const EASY: Record<string, string> = { inchworm: 'latswing', lungerot: 'legswing', deepsq: 'slowsq', scappush: 'wallslide' };
/** La routine adaptée à la personne : { mv: [[id, secondes]], off: nombre retiré }. */
export function routineMoves(r: Routine, k = dk()) {
  // terme inconnu : on prend les précautions du 2e trimestre
  const G = pregInfo(k), sa = G ? (G as any).sa ?? 14 : null, rest = postRest(k), zones = careZones(k).map((z) => z.z);
  // grossesse : rien sur le dos à partir de 13 SA, à plat ventre à partir de 14 SA, ni torsion ou ventre comprimé
  const bad = (id: string) => { const f = MOVES[id].f || ''; return (sa != null && (f.includes('T') || (sa >= 13 && f.includes('B')) || (sa >= 14 && f.includes('P')))) || (rest && POST_OFF.includes(id)) || zones.some((z) => ZONE_OFF[z]?.includes(id)); };
  const C = capacityOf(profileOf()), easy = C.senior || (C.gentle && !C.kid), has = new Set(r.mv.map(([id]) => id));
  const all = !easy ? r.mv : r.mv.flatMap(([id, s]) => { const to = EASY[id]; if (!to) return [[id, s] as [string, number?]]; if (has.has(to)) return []; has.add(to); return [[to] as [string, number?]]; });
  const mv = all.filter(([id]) => !bad(id)).map(([id, s]) => [id, s || MOVES[id].sec] as [string, number]);
  return { mv, off: all.length - mv.length };
}
/** Les étirements qui se tiennent : le mannequin prend la position et y reste. Les autres se répètent. */
const HELD = new Set(['doorway', 'crossarm', 'triover', 'sidebendst', 'hamst', 'quadst', 'child', 'hipflex', 'pigeon', 'sphinx', 'seatedtwist', 'fold', 'adductk', 'kneechest', 'fig4lie', 'fig4', 'legswall', 'neck', 'deepsq', 'calfst', 'soleus', 'wristflex', 'wristext']);
/** Les blocs minutés : se placer (mannequin immobile), bouger ou tenir, changer de côté. */
export function routineBlocks(mv: [string, number][]): FlowBlock[] {
  const out: FlowBlock[] = [];
  for (const [id, s] of mv) {
    const m = MOVES[id], l = tr(m.name), base = { l, cue: tr(m.cue), art: move3d(id), big: true, held: HELD.has(id) }, go = { s, k: 'move' as const, sub: id === 'breathe' ? 'respire' : HELD.has(id) ? 'tiens la position' : 'vas-y !', say: flowSay(tr('C\'est parti'), s) }, right = { ...base, art: move3d(id, true) };
    out.push({ ...base, s: PREP, k: 'rest', side: m.two ? tr('Côté gauche') : undefined, say: m.two ? `${l}, ${tr('Côté gauche')}` : l });
    if (!m.two) { out.push({ ...base, ...go }); continue; }
    out.push({ ...base, ...go, side: tr('Côté gauche') });
    out.push({ ...right, s: SWITCH, k: 'rest', sub: 'change de côté', side: tr('Côté droit'), say: tr('Change de côté') });
    out.push({ ...right, ...go, side: tr('Côté droit') });
  }
  return out;
}
export const routineMin = (r: Routine) => Math.max(1, Math.round(flowSec(routineBlocks(routineMoves(r).mv)) / 60));
/** La routine qui va avec une séance : avant (échauffement) ou après (étirements), selon les muscles. */
export function routineFor(names: string[], fam: 'before' | 'after') {
  const legs = ['Quadriceps', 'Ischios', 'Fessiers', 'Mollets'], g = names.map(groupOf).filter((x) => x && x !== 'Abdos');
  const low = g.filter((x) => legs.includes(x)).length, k = !g.length ? 'full' : low === 0 ? 'up' : low === g.length ? 'low' : 'full';
  return ROUTINES.find((r) => r.id === (fam === 'before' ? 'w' : 'c') + k);
}
/** Mobilité des 7 derniers jours : { n routines, min }. */
export function mobWeek(today = dk()) {
  let n = 0, min = 0;
  for (let i = 0; i < 7; i++) for (const x of S.mob?.[addDays(today, -i)] || []) { n++; min += +x.min || 0; }
  return { n, min: Math.round(min) };
}
export const mobWeekTxt = () => { const w = mobWeek(); return w.n ? tr(pl(w.n) ? '{n} routines · {m} min sur 7 jours' : '{n} routine · {m} min sur 7 jours', { n: w.n, m: w.min }) : tr('Rien de noté sur 7 jours'); };

/** v0.10.263 : celle qui sert maintenant, en tête : étirer ce qu'on vient de travailler, ou s'échauffer pour la séance du jour. */
function nowRow() {
  const today = dk(), last = S.sessions.filter((s) => s.date === today && !s.cardio && s.results?.length).at(-1), P = last ? null : dayPlan(today), t = P && ['go', 'late'].includes(P.k) ? nextTemplate() : null;
  const r = last ? routineFor(last.results.map((x) => x.name), 'after') : t && !t.cardio && t.exercises.length ? routineFor(t.exercises.map((x) => x.name), 'before') : null; if (!r) return '';
  return `<div class="section-label" style="margin:16px 0 6px">${tr(last ? 'Après ta séance d\'aujourd\'hui' : 'Avant ta séance d\'aujourd\'hui')}</div><button class="food-row mob-row" data-action="mob-open" data-id="${r.id}"><span class="learn-ic">${ic('waves')}</span><span class="grow"><b>${tr(r.name)}</b><br><span class="small muted">${tr(r.sub)}</span></span><span class="mob-min">${routineMin(r)}<small>min</small></span></button>`;
}
export function openMobility() {
  $('#sheet-title').textContent = tr('Mobilité et étirements');
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 4px">${mobWeekTxt()}</p>
    ${nowRow()}${FAMS.map(([f, l]) => `<div class="section-label" style="margin:16px 0 6px">${tr(l)}</div>${ROUTINES.filter((r) => r.fam === f).map((r) => `<button class="food-row mob-row" data-action="mob-open" data-id="${r.id}"><span class="grow"><b>${tr(r.name)}</b><br><span class="small muted">${tr(r.sub)}</span></span><span class="mob-min">${routineMin(r)}<small>min</small></span></button>`).join('')}`).join('')}
    <details class="faq mob-tip"><summary><span class="grow">${tr('Bon à savoir')}</span>${ic('chevR', 'chev')}</summary>
      <p>${tr('Avant l\'effort, bouge plutôt que de tenir : les étirements longs (plus d\'une minute) font perdre un peu de force juste après. Garde-les pour la fin ou un autre moment.')}</p>
      <p>${tr('Pour gagner en souplesse : 2 à 3 fois par semaine, 10 à 30 secondes par étirement (30 à 60 après 65 ans), jusqu\'à une tension légère, jamais une douleur.')}</p>
      <p>${tr('Les étirements ne suppriment presque pas les courbatures : fais-les pour la souplesse et le calme.')}</p></details>`;
  showSheet();
}
/** Ce qu'il faut savoir avant de suivre une routine : mouvements retirés, reprise après une naissance, appui. */
export function routineNotes(r: Routine) {
  const { off } = routineMoves(r), rest = postRest();
  return `${off ? `<div class="hint with-ic">${ic('heart')}<span>${tr(lost() ? (pl(off) ? '{n} mouvements retirés pour s\'adapter à toi.' : '{n} mouvement retiré pour s\'adapter à toi.') : pl(off) ? '{n} mouvements retirés pour s\'adapter à toi (grossesse, reprise ou zone ménagée).' : '{n} mouvement retiré pour s\'adapter à toi (grossesse, reprise ou zone ménagée).', { n: off })}</span></div>` : ''}
    ${rest ? `<div class="hint with-ic">${ic('info')}<span>${tr(lost() ? 'Commence tout doucement, et demande d\'abord l\'avis de ta sage-femme ou de ton médecin.' : 'Après la naissance, commence tout doucement, et demande d\'abord l\'avis de ta sage-femme ou de ton médecin.')}</span></div>` : ''}
    ${capacityOf(profileOf()).senior ? `<div class="hint with-ic">${ic('info')}<span>${tr('Garde un appui à portée de main pour les mouvements debout, et relève-toi lentement.')}</span></div>` : ''}`;
}
export function openRoutine(id: string) {
  const r = ROUTINES.find((x) => x.id === id); if (!r) return;
  const { mv } = routineMoves(r);
  $('#sheet-title').textContent = tr(r.name);
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 10px">${tr(r.sub)} · ${routineMin(r)} min</p>
    ${routineNotes(r)}
    <div class="mob-list">${mv.map(([k, s]) => `<div class="mob-mv">${moveThumb(k)}<span class="grow"><b>${esc(tr(MOVES[k].name))}</b><small>${fmtSec(s)}${MOVES[k].two ? ` · ${tr('de chaque côté')}` : ''}</small></span></div>`).join('')}</div>
    ${mv.length ? `<div class="go-stick"><button class="primary block big with-ic" data-action="mob-go" data-id="${r.id}">${ic('play')}${tr('Commencer')}</button></div>` : `<p class="empty">${tr('Aucun mouvement de cette routine ne te convient en ce moment. Essaie-en une autre.')}</p>`}
    <button class="plain block" data-action="mob-list">${tr('Toutes les routines')}</button>`;
  showSheet();
}
/** Note une routine faite (elle ne compte pas comme une séance). */
export function logRoutine(id: string, sec: number, k = dk()) { const min = Math.max(1, Math.round(sec / 60)); S.mob = S.mob || {}; (S.mob[k] ||= []).push({ id: uid(), r: id, min }); save(); return min; }
export function startRoutine(id: string, from: FlowBack | null = null) {
  if (mamaStop()) return;   // v0.10.275 : « aucune séance » vaut aussi pour la mobilité et le minuteur
  const r = ROUTINES.find((x) => x.id === id); if (!r) return;
  const blocks = routineBlocks(routineMoves(r).mv);
  const inS = inSess() && S.active.kind !== 'cardio' && S.active.items?.length > 0 && !S.active.items.some((x) => x.setsDone || x.outcome);   // avant la première série
  openFlow({ keep: true, back: { k: 'mob', id }, title: tr(r.name), blocks, ...(inS ? { endBtn: tr('Passer au premier exercice') } : {}), done: ({ full, sec }) => {
    if (inS && S.active?.toWarm) { S.active.toWarm = false; save(); setTimeout(() => render(), 0); }   // v0.10.333 : arrêté en route, la séance commence ; la routine reste dans les options
    if (!full) return;
    if (inS && S.active) { (S.active as any).warmed = true; setTimeout(() => render(), 0); }
    const min = logRoutine(r.id, sec); if (!inSess()) render();
    return `${tr(r.name)} · ${min} min`;
  } }, from);
}

/* ---------- Minuteur d'intervalles ---------- */
export const PRESETS: [string, string, { w: number; r: number; n: number; m?: string }][] = [
  ['Tabata', '8 × 20 s, 10 s de repos', { w: 20, r: 10, n: 8 }],
  ['30 / 30', '10 × 30 s, 30 s de repos', { w: 30, r: 30, n: 10 }],
  ['40 / 20', '8 × 40 s, 20 s de repos', { w: 40, r: 20, n: 8 }],
  ['EMOM 10 min', 'une série au début de chaque minute, le reste est du repos', { w: 60, r: 0, n: 10, m: 'emom' }],
  ['AMRAP 12 min', 'le plus de tours possible, tu les comptes d\'un appui', { w: 720, r: 0, n: 1, m: 'amrap' }],
];
export function timerBlocks({ w, r, n, m }: { w: number; r: number; n: number; m?: string }): FlowBlock[] {
  // grossesse, après la naissance, moins de 16 ans ou articulations à ménager : pas « à fond »
  const easy = !!pregInfo() || postEarly() || capacityOf(profileOf()).gentle;
  const out: FlowBlock[] = [{ l: tr('Prépare-toi'), s: 10, k: 'rest', say: tr('Prépare-toi') }];
  for (let i = 1; i <= n; i++) {
    const l = m === 'emom' ? tr('Minute {n}', { n: i }) : m === 'amrap' ? tr('Le plus de tours possible') : n > 1 ? tr('Effort {n}', { n: i }) : tr('Effort');
    out.push({ l, s: w, k: 'work', sub: m === 'emom' ? 'ta série, puis souffle' : m === 'amrap' ? 'régulier, sans te presser' : easy ? 'à ton rythme' : 'à fond, mais propre', say: m === 'emom' ? l : tr('C\'est parti') });
    if (r && i < n) out.push({ l: tr('Récupère'), s: r, k: 'rest', sub: 'souffle', say: tr('Récupère') });
  }
  return out;
}
const tmr = () => { const t: any = S.settings.timer || {}, c = (v, a, b, d) => (Number.isFinite(+v) && v != null ? Math.min(b, Math.max(a, Math.round(+v))) : d); return { w: c(t.w, 5, 600, 45), r: c(t.r, 0, 300, 15), n: c(t.n, 1, 50, 8) }; };
export function openTimer() {
  const t = tmr(), row = (k, l, v, step) => `<div class="se-row tm-row"><span>${tr(l)}</span><button class="icon" data-action="tm-step" data-k="${k}" data-d="${-step}" aria-label="${tr(l)}${tr(' :')} ${tr('Moins')}">${ic('minus')}</button><b class="se-val">${v}</b><button class="icon" data-action="tm-step" data-k="${k}" data-d="${step}" aria-label="${tr(l)}${tr(' :')} ${tr('Plus')}">${ic('plus')}</button></div>`;
  $('#sheet-title').textContent = tr('Minuteur');
  $('#sheet-body').innerHTML = `${PRESETS.map(([n, s], i) => `<button class="food-row mob-row" data-action="tm-go" data-i="${i}"><span class="grow"><b>${tr(n)}</b><br><span class="small muted">${tr(s)}</span></span>${ic('play')}</button>`).join('')}
    <div class="section-label" style="margin:18px 0 4px">${tr('À ta façon')}</div>
    ${row('w', 'Effort', fmtSec(t.w), 5)}${row('r', 'Récupération', t.r ? fmtSec(t.r) : tr('aucune'), 5)}${row('n', 'Tours', t.n, 1)}
    <button class="primary block big with-ic" data-action="tm-go" data-i="-1" style="margin-top:12px">${ic('play')}${tr('Lancer')} · ${fmtSec(flowSec(timerBlocks(t)) - 10)}</button>`;
  showSheet();
}
export function startTimer(p: { w: number; r: number; n: number; m?: string }, title: string, ok = false) {
  if (mamaStop() || (!ok && !inSess() && bedAsk(() => startTimer(p, title, true)))) return;
  openFlow({ title, blocks: timerBlocks(p), lead: true, rounds: p.m === 'amrap',
    done: ({ sec, rounds }) => (p.m === 'amrap' ? tr(pl(rounds) ? '{n} tours en {t}' : '{n} tour en {t}', { n: rounds, t: fmtSec(sec) }) : undefined) });
}
/** Exercice tenu en séance (planche…) : 5 s pour se placer, puis le chrono ; à la fin, la série est validée toute seule. */
export const twoSided = (name: string) => /par jambe|latéral|copenhague|valise/i.test(name);
export function holdBlocks(name: string, sec: number, art = ''): FlowBlock[] {
  const s = Math.max(5, sec), l = tr(name);
  // un côté puis l'autre : la série est finie après les deux
  if (twoSided(name)) return [{ l, s: 5, k: 'rest', art, side: tr('Côté gauche'), say: tr('Prépare-toi') }, { l, s, k: 'work', sub: 'tiens bon', art, side: tr('Côté gauche'), say: tr('C\'est parti') },
    { l, s: 6, k: 'rest', sub: 'change de côté', art, side: tr('Côté droit'), say: tr('Change de côté') }, { l, s, k: 'work', sub: 'tiens bon', art, side: tr('Côté droit'), say: tr('C\'est parti') }];
  return [{ l: tr(name), s: 5, k: 'rest', art, say: tr('Prépare-toi') }, { l: tr(name), s: Math.max(5, sec), k: 'work', sub: 'tiens bon', art, say: tr('C\'est parti') }];
}

export const ACTIONS_MOB: Record<string, (el: any) => any> = {
  'mob-list': () => openMobility(),
  'mob-open': (el) => openRoutine(el.dataset.id),
  'mob-go': (el) => { closeSheet(); startRoutine(el.dataset.id); },
  'tm-open': () => openTimer(),
  'tm-step': (el) => {
    const t = tmr(), k = el.dataset.k, d = +el.dataset.d, big = k !== 'n' && t[k] >= (d > 0 ? 60 : 65) ? 3 : 1;   // au-delà d'une minute, pas de 15 s
    t[k] = Math.max(k === 'w' ? 5 : k === 'r' ? 0 : 1, Math.min(k === 'w' ? 600 : k === 'r' ? 300 : 50, t[k] + d * big));
    S.settings.timer = t; save(); buzz(6);
    const y = $('#sheet-body').scrollTop, f = `[data-k="${k}"][data-d="${el.dataset.d}"]`; openTimer(); $('#sheet-body').scrollTop = y; $('#sheet-body').querySelector?.(f)?.focus?.({ preventScroll: true }); srSay(k === 'n' ? tr(pl(t.n) ? '{n} tours' : '{n} tour', { n: t.n }) : t[k] ? fmtSec(t[k]) : tr('aucune'));
  },
  'tm-go': (el) => { const i = +el.dataset.i, p = PRESETS[i]; closeSheet(); p ? startTimer(p[2], tr(p[0])) : startTimer(tmr(), tr('Minuteur')); },
};
