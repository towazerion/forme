import { plusTag, plusCount, plusGroup } from './plusui.ts';
import { inSess } from './pace.ts';
import { pl, tr } from './i18n.ts';
import { bedAsk, careLoad, sickOn } from './care.ts';
import { cloudPushScores, cloudPushSummary, cloudUser } from './cloud.ts';
import { $, JOINT, S, UI, actsOf, capacityOf, catalogOf, dk, equipSet, esc, lvOf, metKcalNet, save, timed, uid, weightStatus, weekStart } from './core.ts';
import { slot3d, thumb3d } from './demo3d.ts';
import { openFlow } from './flow.ts';
import type { FlowBack, FlowBlock } from './flow.ts';
import { mamaFlag, mamaNote, pregInfo, postRest, postEarly, mamaStop, lost, mamaQuiet } from './mama.ts';
import { fmtSec } from './cardio.ts';
import { cueOf, profileOf } from './plan.ts';
import { plusAsk, plusOn } from './plus.ts';
import { weekLog, ACT_MIN, actWeekDays, pauseOn } from './rank.ts';
import { render } from './render.ts';
import { streak, streakAfter } from './session.ts';
import { checkChallenges } from './social.ts';
import { buzz, closeSheet, ic, showSheet } from './ui.ts';
/* Stedy · circuits.ts (v0.10.213) : circuits guidés, chez soi ou en voyage.
   Des exercices du catalogue enchaînés au chrono (js/flow.ts), avec leur démo et leur consigne.
   Un circuit fini est noté comme une activité (S.activities), avec les mêmes règles qu'une activité notée à la main : 20 min ou plus
   comptent comme séance une fois par semaine (js/rank.ts), et la dépense s'ajoute à l'objectif de calories du jour.
   Chaque exercice a sa version douce ; grossesse, reprise et zones ménagées retirent ce qui ne convient pas.
   met : dépense moyenne du circuit, récupérations comprises (Compendium of Physical Activities 2011 : 2,8 léger, 3,8 modéré, 8 intense
   pour la gymnastique au poids du corps ; prise ici entre les deux). */

/** x : « exercice » ou « exercice > version douce » · w effort · r récupération · n tours · br pause entre les tours (secondes). */
export interface Circuit { id: string; name: string; sub: string; w: number; r: number; n: number; br: number; met: number; kit?: 'd' | 'c'; hard?: boolean; x: string[] }
export const CIRCUITS: Circuit[] = [
  { id: 'wake', name: 'Réveil musculaire', sub: 'tout le corps, en douceur', w: 30, r: 15, n: 2, br: 30, met: 3.5, x: ['Squat poids du corps > Squat sur chaise (assis-debout)', 'Pompes contre un mur', 'Bird dog', 'Fentes arrière avec appui', 'Good morning poids du corps', 'Mollets debout (poids du corps)'] },
  { id: 'soft', name: 'Reprise en douceur', sub: 'debout ou assis, rien au sol', w: 30, r: 30, n: 2, br: 60, met: 3, x: ['Squat sur chaise (assis-debout)', 'Pompes contre un mur', 'Équilibre sur une jambe (secondes par jambe)', 'Mollets debout (poids du corps)', 'Rowing à la serviette (porte)', 'Relevés de pointes contre un mur'] },
  { id: 'nojump', name: 'Cardio sans saut', sub: 'le souffle, sans bruit pour les voisins', hard: true, w: 40, r: 20, n: 3, br: 60, met: 5.5, x: ['Burpees sans saut > Squat poids du corps', 'Grimpeur (mountain climber) > Planche toucher d\'épaules', 'Fentes latérales (poids du corps)', 'Step-up (poids du corps)', 'Squat poids du corps > Squat sur chaise (assis-debout)'] },
  { id: 'hiit', name: 'HIIT', sub: 'court et intense, avec ou sans sauts', hard: true, w: 30, r: 30, n: 3, br: 60, met: 7, x: ['Squat sauté > Squat poids du corps', 'Grimpeur (mountain climber) > Planche toucher d\'épaules', 'Fentes sautées > Fentes arrière avec appui', 'Burpees > Burpees sans saut'] },
  { id: 'abs', name: 'Abdos', sub: '8 minutes au sol', w: 40, r: 15, n: 2, br: 30, met: 3.5, x: ['Dead bug', 'Crunch bicyclette > Relevés de genoux allongé', 'Planche (secondes) > Planche sur les genoux (secondes)', 'Crunch inversé > Crunch'] },
  { id: 'core', name: 'Gainage et dos', sub: 'pour un dos solide', w: 35, r: 15, n: 2, br: 45, met: 3.3, x: ['Bird dog', 'Planche (secondes) > Planche sur les genoux (secondes)', 'Glute bridge', 'Superman (secondes)', 'Gainage latéral (secondes) > Gainage latéral sur les genoux (secondes)', 'Dead bug'] },
  { id: 'glutes', name: 'Fessiers', sub: 'sans matériel', w: 40, r: 20, n: 2, br: 45, met: 3.8, x: ['Glute bridge', 'Fentes arrière avec appui', 'Extension de hanche à quatre pattes', 'Coquillage', 'Pont fessier une jambe > Good morning poids du corps', 'Abduction à quatre pattes'] },
  { id: 'upper', name: 'Haut du corps', sub: 'pompes, bras et épaules', w: 40, r: 20, n: 3, br: 60, met: 4.5, x: ['Pompes > Pompes sur les genoux', 'Planche toucher d\'épaules > Planche sur les genoux (secondes)', 'Pompes prise serrée > Pompes contre un mur', 'Y-T-W allongé au sol', 'Dips sur banc > Pompes surélevées (mains sur un support)'] },
  { id: 'legs', name: 'Jambes', sub: 'cuisses, fesses et mollets', w: 40, r: 20, n: 3, br: 60, met: 5, x: ['Squat poids du corps > Squat sur chaise (assis-debout)', 'Fentes arrière avec appui', 'Chaise contre un mur (secondes)', 'Fentes latérales (poids du corps)', 'Mollets debout (poids du corps)'] },
  { id: 'full', name: 'Corps entier', sub: 'une vraie séance, sans matériel', w: 40, r: 20, n: 3, br: 90, met: 5, x: ['Squat poids du corps > Squat sur chaise (assis-debout)', 'Pompes > Pompes sur les genoux', 'Fentes arrière avec appui', 'Grimpeur (mountain climber) > Bird dog', 'Glute bridge', 'Planche (secondes) > Planche sur les genoux (secondes)'] },
  { id: 'db', name: 'Haltères', sub: 'corps entier, charges légères', w: 40, r: 25, n: 3, br: 60, met: 5, kit: 'd', x: ['Goblet squat', 'Rowing haltères buste penché', 'Développé militaire haltères', 'Soulevé de terre roumain haltères', 'Fentes arrière haltères > Squat haltères', 'Curl marteau'] },
  { id: 'kb', name: 'Kettlebell', sub: 'force et souffle', hard: true, w: 30, r: 30, n: 3, br: 60, met: 6, kit: 'c', x: ['Soulevé de terre kettlebell', 'Goblet squat kettlebell', 'Rowing kettlebell un bras', 'Swing kettlebell > Soulevé de terre kettlebell', 'Développé kettlebell un bras'] },
  // v0.10.219
  { id: 'five', name: 'Cinq minutes', sub: 'entre deux réunions, sans se changer', w: 35, r: 15, n: 1, br: 0, met: 3.3, x: ['Squat poids du corps > Squat sur chaise (assis-debout)', 'Pompes surélevées (mains sur un support) > Pompes contre un mur', 'Fentes arrière avec appui', 'Good morning poids du corps', 'Rowing à la serviette (porte)', 'Mollets debout (poids du corps)'] },
  { id: 'desk', name: 'Pause bureau', sub: 'dos et épaules, après des heures sur une chaise', w: 30, r: 15, n: 2, br: 20, met: 3, x: ['Good morning poids du corps', 'Pompes contre un mur', 'Rowing à la serviette (porte)', 'Squat sur chaise (assis-debout)', 'Relevés de pointes contre un mur'] },
  { id: 'back', name: 'Dos et posture', sub: 'le haut du dos, les fessiers et l\'arrière des cuisses', w: 35, r: 20, n: 2, br: 45, met: 3.3, x: ['Y-T-W allongé au sol', 'Bird dog', 'Superman (secondes)', 'Rowing à la serviette (porte)', 'Glute bridge', 'Good morning poids du corps'] },
  { id: 'side', name: 'Hanches', sub: 'au sol, côtés et fessiers', w: 40, r: 15, n: 2, br: 30, met: 3, x: ['Coquillage', 'Abduction allongé sur le côté', 'Adduction allongé sur le côté', 'Extension de hanche à quatre pattes', 'Abduction à quatre pattes', 'Glute bridge'] },
  { id: 'balance', name: 'Équilibre et jambes', sub: 'pour rester stable, avec un appui', w: 30, r: 30, n: 2, br: 60, met: 2.8, x: ['Squat sur chaise (assis-debout)', 'Équilibre sur une jambe (secondes par jambe)', 'Mollets debout (poids du corps)', 'Fentes arrière avec appui', 'Relevés de pointes contre un mur'] },
  { id: 'chair', name: 'Sur une chaise', sub: 'assis du début à la fin', w: 30, r: 20, n: 2, br: 45, met: 2.3, x: ['Marche assise', 'Boxe assise', 'Extension de genou assis', 'Montées de bras assis', 'Rotation du buste assis', 'Mollets assis (poids du corps)', 'Serrage d\'omoplates assis'] },
  { id: 'abs2', name: 'Abdos, le niveau au-dessus', sub: 'plus long, plus exigeant', w: 40, r: 15, n: 3, br: 45, met: 3.8, x: ['Gainage creux (secondes) > Dead bug', 'Planche toucher d\'épaules > Planche sur les genoux (secondes)', 'Relevés de jambes allongé > Relevés de genoux allongé', 'Planche latérale dynamique > Gainage latéral sur les genoux (secondes)', 'Russian twist > Crunch obliques'] },
];
/** v0.10.315 · Gratuits : de quoi bouger partout, à tout âge (aucun matériel, aucun « intense »). Les autres se lisent en entier et se lancent avec Stedy+.
    Le verrou est sur « Commencer » seulement : un circuit coupé en route se reprend toujours (flowback.ts). */
export const CIRC_FREE = ['full', 'five', 'abs', 'wake', 'soft', 'desk', 'balance', 'chair'];
export const circOpen = (id: string) => plusOn() || CIRC_FREE.includes(id);
/** Faut-il partir sur les versions douces ? Débutant, articulations à ménager, moins de 16 ans, grossesse, première année après la naissance, ou choisi. */
export const softDefault = (p = profileOf()) => p.level === 'new' || capacityOf(p).gentle || !!pregInfo() || postEarly();
/** Geste à écarter pour cette personne (grossesse, zone ménagée, articulations à ménager). */
export function moveBad(n: string, p = profileOf()) {
  const { cap, gentle } = capacityOf(p), G = pregInfo(), c = catalogOf(n), row = [c.name, 0, 0, 0, 0, c.equip, c.pattern];
  return !!mamaFlag(n, dk(), G && G.sa == null ? { ...G, sa: 14 } as any : G)?.swap ||   // terme inconnu : précautions du 2e trimestre
    careLoad(n).l >= 2 || (gentle && JOINT.has(c.name)) || (gentle && lvOf(row) > cap);
}
/** Les exercices du circuit pour cette personne : { x: noms, off: retirés }. Un exercice écarté laisse place à sa version douce, sinon il part. */
export function circuitMoves(C: Circuit, soft = softDefault(), p = profileOf()) {
  const rest = postRest(), bad = (n: string) => moveBad(n, p);
  const x: string[] = []; let off = 0;
  for (const l of C.x) {
    const [hard, easy] = l.split(' > ');
    const L = (soft || rest ? [easy || hard] : [hard, easy]).filter(Boolean), pick = L.find((n) => !bad(n) && !x.includes(n));
    // un doublon (déjà dans le circuit) saute sans être annoncé comme un retrait
    if (pick) x.push(pick); else if (L.some(bad)) off++;
  }
  return { x, off, ok: x.length >= 3 && !rest };
}
const ONE = /un bras|une jambe|latéral|coquillage|quatre pattes|sur le côté|bird dog|équilibre|step-up|fentes arrière/i;
export function circuitBlocks(C: Circuit, x: string[]): FlowBlock[] {
  const out: FlowBlock[] = [], hold = pregInfo() ? 25 : 0;   // grossesse : pas de longs maintiens immobiles (HAS, 2022)
  for (let n = 1; n <= C.n; n++) x.forEach((name, i) => {
    const l = tr(name).replace(/ \((secondes|seconds)[^)]*\)/, ''), base = { l, cue: tr(cueOf(name)), art: slot3d(name) };
    out.push({ ...base, s: !out.length ? 10 : i ? C.r : C.br, k: 'rest', sub: i || n === 1 ? 'prépare-toi' : 'souffle', say: l });
    out.push({ ...base, s: hold && timed(name) ? Math.min(hold, C.w) : C.w, k: 'work', sub: ONE.test(name) ? 'change de côté à la moitié' : 'à ton rythme', say: tr('C\'est parti') });
  });
  return out;
}
export const circuitSec = (C: Circuit, x: string[]) => 10 + C.n * x.reduce((t, n) => t + (pregInfo() && timed(n) ? Math.min(25, C.w) : C.w), 0) + (C.n * (x.length - 1)) * C.r + (C.n - 1) * C.br;
const kitOk = (C: Circuit) => !C.kit || equipSet(profileOf()).includes(C.kit);

/** v0.10.220 · Dès 65 ans, les circuits les plus sûrs en tête (chaise, équilibre, reprise). */
const GENTLE1 = ['chair', 'balance', 'soft'];
export const circuitList = () => { const L = CIRCUITS.filter(kitOk), f = (C: Circuit) => (GENTLE1.includes(C.id) ? GENTLE1.indexOf(C.id) : 9); return capacityOf(profileOf()).senior ? [...L].sort((a, b) => f(a) - f(b)) : L; };
/** v0.10.263 : dix-neuf circuits à la suite, c'était long ; rangés par envie. Dès 65 ans, « Tout en douceur » passe devant. */
const THEMES: [string, string[]][] = [['Corps entier', ['full', 'five', 'db', 'kb']], ['Cardio', ['nojump', 'hiit']], ['Abdos et dos', ['abs', 'core', 'back', 'abs2']], ['Une zone', ['glutes', 'legs', 'upper', 'side']], ['Tout en douceur', ['wake', 'soft', 'desk', 'balance', 'chair']]];
function groups(): [string, Circuit[]][] {
  const L = circuitList(), G = THEMES.map(([l, ids]) => [l, L.filter((c) => ids.includes(c.id))] as [string, Circuit[]]), rest = L.filter((c) => !THEMES.some(([, ids]) => ids.includes(c.id)));
  if (rest.length) G.push(['Autres', rest]);
  if (capacityOf(profileOf()).senior) G.unshift(G.splice(THEMES.length - 1, 1)[0]);
  return G.filter(([, x]) => x.length);
}
/** Sans Stedy+ : les gratuits, rangés par envie, puis tous les autres sous un seul titre (vide : plusGroup). */
const split = (): [string, Circuit[]][] => { const G = groups(), own = (C: Circuit) => CIRC_FREE.includes(C.id); return [...G.map(([l, L]) => [l, L.filter(own)] as [string, Circuit[]]), ['', G.flatMap(([, L]) => L.filter((C) => !own(C)))] as [string, Circuit[]]].filter(([, L]) => L.length); };
export function openCircuits() {
  $('#sheet-title').textContent = tr('Circuits guidés');
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 8px">${tr('Tu suis l\'écran, il compte pour toi.')}</p>
    ${plusCount(circuitList().filter((C) => CIRC_FREE.includes(C.id)).length, circuitList().length)}${(plusOn() ? groups() : split()).map(([l, G]) => `${l ? `<div class="section-label" style="margin:16px 0 6px">${tr(l)}</div>` : plusGroup()}${G.map((C) => { const M = circuitMoves(C); return `<button class="food-row mob-row" data-action="ci-open" data-id="${C.id}"><span class="grow"><b>${tr(C.name)}</b><br><span class="small muted">${tr(C.sub)}</span></span><span class="mob-min">${Math.round(circuitSec(C, M.x) / 60)}<small>min</small></span></button>`; }).join('')}`).join('')}`;
  showSheet();
}
export function openCircuit(id: string) {
  const C = CIRCUITS.find((x) => x.id === id); if (!C) return;
  if (UI.ciId !== id) { UI.ciId = id; UI.ciSoft = softDefault(); }
  const soft = !!UI.ciSoft, M = circuitMoves(C, soft), hasSoft = C.x.some((l) => l.includes(' > '));
  $('#sheet-title').textContent = tr(C.name);
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 10px">${tr('{n} tours', { n: C.n })} · ${fmtSec(C.w)} / ${fmtSec(C.r)} · ${Math.round(circuitSec(C, M.x) / 60)} min</p>
    ${hasSoft ? `<div class="seg mini portion-mode pl-seg" role="radiogroup" aria-label="${tr('Version')}">${[[0, 'Normale'], [1, 'Douce']].map(([v, l]) => `<button class="${soft === !!v ? 'on' : ''}" role="radio" aria-checked="${soft === !!v}" data-action="ci-soft" data-v="${v}">${tr(l as string)}</button>`).join('')}</div>` : ''}
    ${M.off ? `<div class="hint with-ic">${ic('heart')}<span>${tr(lost() ? (pl(M.off) ? '{n} mouvements retirés pour s\'adapter à toi.' : '{n} mouvement retiré pour s\'adapter à toi.') : pl(M.off) ? '{n} mouvements retirés pour s\'adapter à toi (grossesse, reprise ou zone ménagée).' : '{n} mouvement retiré pour s\'adapter à toi (grossesse, reprise ou zone ménagée).', { n: M.off })}</span></div>` : ''}
    ${C.hard ? `<div class="hint with-ic">${ic('heart')}<span>${tr('Maladie du cœur, tension élevée ou longue période sans sport : demande d\'abord un avis médical. Douleur dans la poitrine, vertige ou malaise : arrête et appelle le 15 ou le 112.')}</span></div>` : ''}
    ${capacityOf(profileOf()).senior && id !== 'balance' && id !== 'chair' ? `<div class="hint with-ic">${ic('info')}<span>${tr('Garde un appui à portée de main pour les mouvements debout, et relève-toi lentement.')}</span></div>` : ''}
    ${id === 'abs' || id === 'abs2' ? `<div class="hint with-ic">${ic('info')}<span>${tr('Si le bas du dos se décolle du sol ou tire, passe en version douce. Ostéoporose ou fracture d\'une vertèbre : évite les flexions et torsions répétées du buste, et demande un avis médical.')}</span></div>` : ''}
    ${id === 'balance' ? `<div class="hint with-ic">${ic('info')}<span>${tr('Fais-le à côté d\'un plan de travail ou d\'un mur. Si tu as fait une chute cette année ou si tu as des vertiges, parles-en d\'abord à ton médecin.')}${pregInfo() ? ` ${tr('Enceinte : garde une main sur l\'appui.')}` : ''}</span></div>` : ''}
    ${id === 'chair' ? `<div class="hint with-ic">${ic('info')}<span>${tr('Prends une chaise stable, sans roulettes, calée contre un mur. Pieds à plat au sol. Relève-toi lentement à la fin. Douleur dans la poitrine, vertige ou malaise : arrête et appelle le 15 ou le 112.')}</span></div>` : ''}
    <div class="mob-list">${M.x.map((n) => `<div class="mob-mv">${thumb3d(n)}<span class="grow"><b>${esc(tr(n).replace(/ \((secondes|seconds)[^)]*\)/, ''))}</b><small>${esc(mamaNote(n) || tr(cueOf(n)))}</small></span></div>`).join('')}</div>
    ${M.ok ? `<div class="go-stick"><button class="primary block big with-ic" data-action="ci-go" data-id="${id}">${ic('play')}${tr('Commencer')}${CIRC_FREE.includes(id) ? '' : plusTag('on-btn')}</button></div>` : `<p class="empty">${tr('Ce circuit ne te convient pas en ce moment. Regarde plutôt les routines de mobilité.')}</p>`}
    <button class="plain block" data-action="ci-list">${tr('Tous les circuits')}</button>`;
  showSheet();
}
/** Après une activité notée (circuit, sortie libre) : amis, série, défis, comme js/nutrition.ts › saveActivity. */
export function afterActivity(streakBefore: number) {
  if (cloudUser()) { cloudPushSummary(); cloudPushScores(); }
  if (weekLog(dk()).some((w) => (w.acts || []).includes(dk()))) setTimeout(() => streakAfter(streakBefore), 2600);
  checkChallenges();
}
/** v0.10.288 · Une activité guidée compte-t-elle comme séance de la semaine ? La même règle que js/rank.ts, dite à la fin d'une sortie comme d'un circuit (une course de 12 min laissait « Séance à faire » sans explication).
    À appeler une fois l'activité notée. Rien quand il n'y a pas de compte à tenir : grossesse, maladie, pause, séance déjà faite ce jour-là. */
export function countsTxt(min: number, k = dk()) {
  if (mamaQuiet() || sickOn() || pauseOn() || S.sessions.some((s) => s.date === k)) return '';
  if (actWeekDays(weekStart(k)).includes(k)) return tr('Compte comme une séance de ta semaine.');
  return min < ACT_MIN ? tr('À partir de {n} min, une activité compte aussi comme séance.', { n: ACT_MIN }) : tr('Ton activité de la semaine est déjà comptée comme séance : celle-ci ajoute des calories et des points de sport.');
}
/** Note le circuit comme activité du jour (même format que js/nutrition.ts › saveActivity). */
export function logCircuit(C: Circuit, sec: number, soft = false, k = dk()) {
  const met = soft && C.x.some((l) => l.includes(' > ')) ? Math.max(2.8, C.met * 0.75) : C.met;   // la version douce dépense moins
  const min = Math.max(1, Math.round(sec / 60)), kcal = metKcalNet(met, weightStatus().now || S.settings.plan?.[0]?.kg || 70, min);
  S.activities = S.activities || {};
  S.activities[k] = [...actsOf(k), { id: uid(), sport: 'cardio', name: C.name, min, int: met >= 6 ? 'hard' : met >= 4 ? 'mid' : 'easy', kcal, at: k === dk() ? Date.now() : undefined, own: true, circ: C.id }];
  save();
  return { min, kcal };
}
export function startCircuit(id: string, soft: boolean, from: FlowBack | null = null, ok = false) {
  if (mamaStop()) return;
  const C = CIRCUITS.find((x) => x.id === id); if (!C) return;
  const M = circuitMoves(C, soft); if (!M.ok) return;
  if (!ok && !from && !inSess() && bedAsk(() => startCircuit(id, soft || circuitMoves(C, true).ok, null, true))) return;   // un circuit repris a déjà eu sa réponse
  openFlow({ keep: true, back: { k: 'ci', id, soft }, title: tr(C.name), blocks: circuitBlocks(C, M.x), done: ({ full, sec }) => {
    if (!full) return;
    const before = streak(), r = logCircuit(C, sec, soft);
    if (!inSess()) render();
    afterActivity(before.n);
    const cnt = countsTxt(r.min);
    return `${tr('{m} min · {k} kcal, ajoutées à ta journée', { m: r.min, k: r.kcal })}${cnt ? `<br><small>${cnt}</small>` : ''}`;
  } }, from);
}
export const ACTIONS_CIRC: Record<string, (el: any) => any> = {
  'ci-list': () => openCircuits(),
  'ci-open': (el) => { UI.ciId = null; openCircuit(el.dataset.id); },
  'ci-soft': (el) => { UI.ciSoft = el.dataset.v === '1'; buzz(6); openCircuit(UI.ciId); },
  'ci-go': (el) => { const id = el.dataset.id, soft = !!UI.ciSoft, go = () => { closeSheet(); startCircuit(id, soft); }; if (circOpen(id)) go(); else plusAsk('circuits', go); },
};
