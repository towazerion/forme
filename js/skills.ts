import { inSess } from './pace.ts';
import { pl, tr } from './i18n.ts';
import { calm } from './duo.ts';
import { careLoad, careZones, sickOn } from './care.ts';
import { fmtSec } from './cardio.ts';
import { afterActivity, moveBad } from './circuits.ts';
import { $, S, UI, actsOf, addDays, capacityOf, catalogOf, daysBetween, dk, equipSet, esc, fmtDate, metKcalNet, save, timed, uid, weightStatus } from './core.ts';
import { demoSvg } from './demo.ts';
import { has3d, thumb3d } from './demo3d.ts';
import { openFlow } from './flow.ts';
import type { FlowBack, FlowBlock } from './flow.ts';
import { postInfo, pregInfo, mamaStop } from './mama.ts';
import { holdBlocks, routineBlocks, routineMoves } from './mobility.ts';
import { cueOf, profileOf } from './plan.ts';
import { render } from './render.ts';
import { celebrate, streak } from './session.ts';
import { buzz, closeSheet, ic, showSheet, srSay, toast } from './ui.ts';
/* Stedy · skills.ts (v0.10.230) : les défis solo (« ma première traction », « 30 pompes d'affilée », « planche 2 minutes »…).
   Un test, puis trois petites séances par semaine calculées sur ce test (40 à 60 % du maximum, jamais jusqu'à l'échec), et un nouveau test
   toutes les 6 séances. Trop dur : on passe à une version plus facile du geste ; assez fort : à la suivante.
   S.skills : [{ id, at début, k version du geste, m dernier test (null : à faire), n séances depuis ce test, adj réglage du ressenti, aim but, last, hist: [{ id: date, k, v }], done }].
   À part du programme : ni les charges, ni le rang ne bougent. La séance est notée comme une petite activité du jour (js/circuits.ts). */

export interface Skill { id: string; name: string; sub: string; ic: string; steps: [string, number][]; aims: number[]; kit?: string; flex?: boolean }
/** steps : [geste, résultat au test qui ouvre la version suivante] ; le but se joue sur la dernière version. */
export const SKILLS: Skill[] = [
  { id: 'push', name: 'Pompes d\'affilée', sub: 'du mur au sol, à ton rythme', ic: 'zap', steps: [['Pompes contre un mur', 20], ['Pompes surélevées (mains sur un support)', 15], ['Pompes sur les genoux', 15], ['Pompes', 0]], aims: [5, 10, 20, 30, 50] },
  { id: 'pull', name: 'Ma première traction', sub: 'suspension, descentes lentes, élastique, puis sans aide', ic: 'up', kit: 't', steps: [['Suspension (secondes)', 30], ['Tractions négatives', 6], ['Tractions avec élastique', 8], ['Tractions', 0]], aims: [1, 3, 5, 10, 15] },
  { id: 'plank', name: 'Planche', sub: 'tenir sans creuser le dos', ic: 'clock', steps: [['Planche sur les genoux (secondes)', 45], ['Planche (secondes)', 0]], aims: [30, 60, 90, 120] },
  { id: 'squat', name: 'Squats d\'affilée', sub: 'des cuisses qui tiennent', ic: 'activity', steps: [['Squat sur chaise (assis-debout)', 20], ['Squat poids du corps', 0]], aims: [20, 30, 50] },
  { id: 'chair', name: 'Assis-debout', sub: 'se relever d\'une chaise sans les mains', ic: 'heart', steps: [['Squat sur chaise (assis-debout)', 0]], aims: [10, 15, 20, 30] },
  { id: 'hang', name: 'Suspension à la barre', sub: 'la poigne et les épaules', ic: 'dumbbell', kit: 't', steps: [['Suspension (secondes)', 0]], aims: [20, 30, 60, 90] },
  { id: 'toes', name: 'Toucher ses pieds', sub: 'souplesse, 7 minutes à la fois', ic: 'waves', flex: true, steps: [['Toucher ses pieds', 0]], aims: [4, 5] },
];
export const FLEX = ['les genoux', 'le milieu des tibias', 'les chevilles', 'les orteils', 'le sol, mains à plat'];
export interface SkillRun { id: string; at: string; k: number; m: number | null; n: number; adj: number; aim: number; last?: string; hist: { id: string; k: number; v: number }[]; done?: string }
export const RETEST = 6;
export const skillOf = (id: string) => SKILLS.find((x) => x.id === id);
export const runs = (): SkillRun[] => (Array.isArray(S.skills) ? S.skills : []).filter((r) => r && skillOf(r.id));
export const runOf = (id: string) => runs().find((r) => r.id === id);
const stepAt = (K: Skill, k: number) => K.steps[Math.max(0, Math.min(K.steps.length - 1, k || 0))];
export const moveOf = (r: SkillRun) => stepAt(skillOf(r.id), r.k)[0];
const short = (n: string) => tr(n).replace(/ \((secondes|seconds)[^)]*\)/, '');
const unit = (K: Skill, v: number, x = K.steps[K.steps.length - 1][0]) => (K.flex ? tr(FLEX[Math.max(0, Math.min(4, v - 1))]) : timed(x) ? fmtSec(v) : tr(pl(v) ? '{n} reps' : '{n} rep', { n: v }));
export const aimTxtOf = (K: Skill, aim: number) => unit(K, aim);

/** Pas de test à fond enceinte, dans l'année qui suit la naissance, ni sur une zone ménagée ; et il faut le matériel. */
export function skillBlock(K: Skill): string | null {
  const P: any = postInfo(), p = profileOf(), cap = capacityOf(p);
  if (sickOn()) return 'sick';
  if (pregInfo() || (P?.birth && P.stage !== 'done')) return P?.loss ? 'soft' : 'mama';
  if (K.kit && !/[tg]/.test(equipSet(p))) return 'kit';
  // les tractions demandent des coudes et des épaules prêts : pas pour commencer après 50 ans, en forte corpulence… (avant 16 ans, la suspension et peu de descentes conviennent)
  if (K.kit === 't' && cap.gentle && !(p.age != null && p.age < 16)) return 'level';
  if (K.flex) return careZones().some((z) => ['lowback', 'hip', 'knee', 'ankle'].includes(z.z)) ? 'care' : null;
  // un test à fond : bloqué dès qu'une des versions sollicite la zone ménagée
  const zones = careZones().map((z) => z.z), also = { plank: ['lowback', 'shoulder'], push: ['lowback'] }[K.id] || [];
  if (zones.some((z) => also.includes(z)) || (zones.length && K.steps.some(([n]) => careLoad(n).l >= 1))) return 'care';
  return K.kit !== 't' && moveBad(K.steps[K.steps.length - 1][0]) && moveBad(K.steps[0][0]) ? 'level' : null;
}
/** Version du geste pour commencer : la plus simple qui apprend quelque chose. Le premier test corrige. */
export function firstStep(K: Skill, p = profileOf()) {
  const n = K.steps.length - 1, soft = p.level === 'new' || capacityOf(p).gentle;
  if (!n) return 0;
  if (K.id === 'pull') return soft ? 0 : p.level === 'adv' ? n : 1;
  if (K.id === 'push') return capacityOf(p).senior ? 0 : soft ? 1 : n;
  return soft ? 0 : n;
}
/** Séries du jour : { sets, reps, rest }. Trois séances qui tournent, avec 4 % de plus à chacune depuis le test ; un plafond par type de séance (60, 70 ou 50 % du maximum) et par geste. */
const TURN: [number, number, number, number][] = [[5, 0.5, 60, 0.6], [4, 0.6, 90, 0.7], [6, 0.4, 45, 0.5]];
const capSet = (x: string) => (x === 'Tractions négatives' ? 3 : /^Tractions/.test(x) ? 8 : /^Suspension/.test(x) ? 45 : timed(x) ? 60 : /assis-debout/.test(x) ? 15 : /^Squat/.test(x) ? 30 : 25);
export function skillSets(r: SkillRun) {
  const [sets, f, rest, top] = TURN[(r.n || 0) % 3], m = r.m || 1, x = moveOf(r), neg = x === 'Tractions négatives', low = timed(x) ? 3 : 1;
  return { sets: neg ? 3 : m <= 2 ? Math.min(sets, 4) : sets, reps: Math.max(low, Math.min(capSet(x), Math.floor(m * top), Math.round(m * f * (1 + 0.04 * (r.n || 0)) * (r.adj || 1) * (pauseOf(r) >= 10 ? 0.85 : 1)))), rest: neg ? 90 : rest };
}
/** Jours depuis la dernière fois ; une date dans le futur (horloge changée) compte comme zéro d'écart connu : le défi reste ouvert. */
export const pauseOf = (r: SkillRun, today = dk()) => (r.last && r.last <= today ? daysBetween(r.last, today) : 0);
/** Nouveau test : jamais fait, 6 séances passées, ou plus de 3 semaines sans rien. */
export const needTest = (r: SkillRun) => r.m == null || r.n >= RETEST || pauseOf(r) > 21;
/** Jours entre deux séances : deux jours de repos après les descentes lentes, un sinon ; la souplesse se travaille tous les jours. */
const gapOf = (r: SkillRun) => (skillOf(r.id).flex ? 1 : moveOf(r) === 'Tractions négatives' ? 3 : 2);
export const skillDue = (r: SkillRun, today = dk()) => !r.done && (!r.last || r.last > today || daysBetween(r.last, today) >= gapOf(r));

const FLEXMV: [string, number?][] = [['hamst', 40], ['calfst', 30], ['soleus', 30], ['fold', 45]];
export function skillBlocks(r: SkillRun): FlowBlock[] {
  const K = skillOf(r.id), x = moveOf(r), l = short(x);
  if (K.flex) return routineBlocks(routineMoves({ id: 'toes', fam: 'daily', name: K.name, sub: '', mv: [...FLEXMV, ...FLEXMV.slice(0, 1), ['fold', 45]] } as any).mv);
  const { sets, reps, rest } = skillSets(r), base = { l, cue: tr(cueOf(x)), art: demoSvg(x) }, T = timed(x), out: FlowBlock[] = [];
  for (let i = 1; i <= sets; i++) {
    out.push({ ...base, s: i === 1 ? 10 : rest, k: 'rest', sub: i === 1 ? 'prépare-toi' : 'souffle', say: i === 1 ? l : tr('Récupère') });
    out.push(T ? { ...base, s: reps, k: 'work', sub: 'tiens bon', side: tr('Série {a} sur {b}', { a: i, b: sets }), say: tr('C\'est parti') }
      : { ...base, s: reps * (x === 'Tractions négatives' ? 6 : 3), k: 'work', reps, side: tr('Série {a} sur {b}', { a: i, b: sets }), say: tr(pl(reps) ? '{n} répétitions' : '{n} répétition', { n: reps }) });
  }
  return out;
}
export const skillMin = (r: SkillRun) => Math.max(1, Math.round(skillBlocks(r).reduce((t, b) => t + b.s, 0) / 60));

/** Résultat d'un test : la suite est décidée ici. Rend { won, move: 1 version suivante, -1 plus facile, 0 }. */
export function skillTest(r: SkillRun, v: number, today = dk()) {
  const K = skillOf(r.id), last = K.steps.length - 1, up = stepAt(K, r.k)[1];
  v = Math.max(0, Math.min(K.flex ? 5 : 600, Math.round(v)));
  r.hist = [...(r.hist || []).filter((h) => h.id !== today), { id: today, k: r.k, v }].slice(-60);
  r.n = 0; r.adj = 1; r.last = today;
  if (r.k >= last && v >= r.aim) { r.m = v; r.done = today; return { won: true, move: 0 }; }
  // la version avec élastique se saute quand on n'en a pas
  const skip = (k: number) => /élastique/.test(stepAt(K, k)[0]) && !/[eg]/.test(equipSet(profileOf()));
  if (r.k < last && v >= up) { r.k++; if (skip(r.k)) r.k++; r.m = null; return { won: false, move: 1 }; }
  // trop dur pour s'entraîner dessus (moins de 3, ou de 8 secondes) : la version d'avant, estimée sans nouveau test
  const low = timed(moveOf(r)) ? 8 : /négatives/.test(moveOf(r)) ? 1 : 3;
  if (!K.flex && r.k > 0 && v < low) { r.k--; if (skip(r.k)) r.k--; r.m = Math.max(1, [...r.hist].reverse().find((h) => h.k === r.k)?.v || Math.round(stepAt(K, r.k)[1] * 0.5)); return { won: false, move: -1 }; }
  r.m = Math.max(1, v);
  return { won: false, move: 0 };
}
/** Ressenti après la séance : la suivante s'ajuste un peu. */
export function skillFeel(r: SkillRun, f: string) { r.adj = Math.max(0.6, Math.min(1.4, (r.adj || 1) * (f === 'easy' ? 1.12 : f === 'hard' ? 0.85 : 1))); }

const later = (r: SkillRun) => { const d = daysBetween(dk(), addDays(r.last, gapOf(r))); return tr(d <= 1 ? 'Repos aujourd\'hui, la suite demain' : d === 2 ? 'Repos aujourd\'hui, la suite après-demain' : 'Repos aujourd\'hui, la suite dans 3 jours'); };
const stateTxt = (r: SkillRun) => (r.done ? tr('réussi le {d}', { d: fmtDate(r.done, { day: 'numeric', month: 'long' }) }) : !skillDue(r) ? later(r) : needTest(r) ? tr('Test du jour') : tr('Séance {a} sur {b} avant le prochain test', { a: r.n + 1, b: RETEST }));
/** Avancement : place de la version du geste, puis dernier test par rapport au but. */
export function skillPct(r: SkillRun) {
  if (r.done) return 100;
  const K = skillOf(r.id), last = K.steps.length - 1, goal = r.k < last ? stepAt(K, r.k)[1] : r.aim;
  return Math.max(2, Math.min(98, Math.round(((r.k + Math.min(1, (r.m || 0) / goal)) / (last + 1)) * 100)));
}
export function openSkills() {
  const on = runs(), row = (K: Skill) => { const r = runOf(K.id); return `<button class="food-row mob-row" data-action="sk-open" data-id="${K.id}"><span class="learn-ic">${ic(K.ic)}</span><span class="grow"><b>${tr(K.name)}</b><br><span class="small muted">${r ? `${esc(aimTxtOf(K, r.aim))} · ${stateTxt(r)}` : tr(K.sub)}</span></span>${r?.done ? ic('trophy', 'gold') : ic('chevR', 'chev')}</button>`; };
  const list = SKILLS.filter((K) => !runOf(K.id) && !(K.id === 'chair' && !capacityOf(profileOf()).gentle && profileOf().level !== 'new'));
  $('#sheet-title').textContent = tr('Défis solo');
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 8px">${tr('Un test, puis trois séances de 5 à 12 minutes par semaine. L\'app calcule tout.')} ${tr('Après ta séance ou un autre jour, jamais juste avant. Deux défis à la fois au plus.')}</p>
    ${on.length ? `<div class="section-label" style="margin:14px 0 4px">${tr('Les tiens')}</div>${on.map((r) => row(skillOf(r.id))).join('')}<div class="section-label" style="margin:18px 0 4px">${tr('En commencer un autre')}</div>` : ''}
    ${list.map(row).join('')}`;
  showSheet();
}
const WHY = { soft: 'Pas de test d\'effort maximal pendant la reprise. Les routines de mobilité et les circuits doux s\'adaptent à toi.', mama: 'Pas de test d\'effort maximal pendant la grossesse ni la première année après la naissance. Les routines de mobilité et les circuits doux s\'adaptent à toi.', kit: 'Il faut une barre de traction. Si tu en as une, ajoute-la à ton matériel dans Profil.', sick: 'Tu as noté une maladie : repos d\'abord, le défi t\'attend.', level: 'Ce défi est trop exigeant pour commencer. Essaie d\'abord les pompes, la planche ou l\'assis-debout.', twin: 'Deux défis à la fois au plus, et jamais deux qui travaillent le même geste. Termine ou arrête d\'abord l\'autre.', care: 'Ce défi force sur une zone que tu ménages en ce moment. Reprends-le quand elle ira mieux.' };
/** Deux défis en cours au plus, et pas deux fois le même geste. */
const PAIR = [['pull', 'hang'], ['squat', 'chair']];
export function twin(K: Skill): string | null {
  const on = runs().filter((r) => !r.done && r.id !== K.id).map((r) => r.id);
  return on.length >= 2 || PAIR.some((p) => p.includes(K.id) && on.some((x) => p.includes(x))) ? 'twin' : null;
}
/** À lire avant un test : le cœur pour tout le monde, puis ce qui vaut pour ce défi. */
function safetyHTML(K: Skill, x: string) {
  const own = K.flex ? tr('Garde les genoux un peu souples et remonte lentement. Ostéoporose, fracture d\'une vertèbre, hernie discale ou sciatique : ne fais pas ce défi sans avis médical.')
    : /assis-debout/.test(x) ? tr('Chaise calée contre un mur, un appui à portée de main. Arrête si les jambes tremblent ou si la tête tourne.')
    : x === 'Tractions négatives' ? tr('Descends en 4 à 5 secondes. Arrête-toi à 6 répétitions, ou dès que tu ne freines plus la descente.')
    : /^Suspension/.test(x) ? tr('Échauffe-toi 2 minutes. À la barre, repose les pieds sur un appui avant de lâcher.')
    : timed(x) ? tr('Échauffe-toi 2 minutes. Arrête dès que le dos se creuse.') : '';
  return `${own ? `<div class="hint with-ic" style="margin-top:12px">${ic('info')}<span>${own}</span></div>` : ''}<div class="hint with-ic" style="margin-top:12px">${ic('heart')}<span>${tr('Maladie du cœur, tension élevée ou longue période sans sport : demande d\'abord un avis médical. Douleur dans la poitrine, vertige ou malaise : arrête et appelle le 15 ou le 112.')}</span></div>`;
}
export function openSkill(id: string) {
  const K = skillOf(id), r = runOf(id); if (!K) return;
  const no = skillBlock(K) || (!r || r.done ? twin(K) : null), body = [];
  if (!r) {
    const aims = K.aims, aim = UI.skAim && aims.includes(UI.skAim) ? UI.skAim : aims[Math.min(K.flex || K.id === 'pull' ? 0 : profileOf().level === 'new' || capacityOf(profileOf()).gentle ? 1 : 2, aims.length - 1)]; UI.skAim = aim;
    body.push(`<p class="small muted center" style="margin:2px 0 12px">${tr(K.sub)}</p><div class="section-label" style="margin:6px 0">${tr('Ton but')}</div>
      <div class="chips sk-aims" role="radiogroup" aria-label="${tr('Ton but')}">${aims.map((a) => `<button class="chip ${a === aim ? 'on' : ''}" role="radio" aria-checked="${a === aim}" data-action="sk-aim" data-id="${id}" data-v="${a}">${esc(aimTxtOf(K, a))}</button>`).join('')}</div>
      ${K.steps.length > 1 ? `<div class="section-label" style="margin:16px 0 4px">${tr('Les étapes')}</div><div class="mob-list">${K.steps.map(([n]) => `<div class="mob-mv">${demoSvg(n, true)}<span class="grow"><b>${esc(short(n))}</b></span></div>`).join('')}</div>` : ''}`);
    if (no) body.push(`<div class="hint with-ic" style="margin-top:14px">${ic('info')}<span>${tr(WHY[no])}</span></div>`);
    else body.push(`${safetyHTML(K, stepAt(K, firstStep(K))[0])}<button class="primary block big" data-action="sk-start" data-id="${id}" style="margin-top:16px">${tr('Commencer par un test')}</button>`);
  } else {
    const x = moveOf(r), T = needTest(r), due = skillDue(r), Z = !K.flex && !T ? skillSets(r) : null, h = (r.hist || []).slice(-6);
    body.push(`<p class="small muted center" style="margin:2px 0 12px">${tr('But : {x}', { x: esc(aimTxtOf(K, r.aim)) })}</p>
      <div class="bar"><i style="width:${skillPct(r)}%"></i></div><p class="small muted center" style="margin:8px 0 14px">${stateTxt(r)}</p>
      ${r.done ? '' : `<div class="mob-list"><div class="mob-mv">${K.flex ? '' : demoSvg(x, true)}<span class="grow"><b>${esc(K.flex ? tr(K.name) : short(x))}</b><small>${T ? tr(K.flex ? 'Debout, jambes presque tendues, descends doucement et sans à-coups : jusqu\'où vont tes mains ?' : timed(x) ? 'Tiens le plus longtemps possible, tant que la position reste propre.' : 'Fais-en le plus possible, tant que le geste reste propre.') : K.flex ? tr('Ischios et mollets, environ {n} min', { n: skillMin(r) }) : `${Z.sets} × ${timed(x) ? fmtSec(Z.reps) : unit(K, Z.reps, x)} · ${tr('repos {t}', { t: fmtSec(Z.rest) })} · ${tr('environ {n} min', { n: skillMin(r) })}`}</small></span></div></div>`}
      ${h.length ? `<div class="section-label" style="margin:16px 0 2px">${tr('Tes tests')}</div>${[...h].reverse().map((t) => `<div class="row between nowrap sk-h"><span class="small">${fmtDate(t.id, { day: 'numeric', month: 'long' })}${K.steps.length > 1 ? ` · <span class="muted">${esc(short(stepAt(K, t.k)[0]))}</span>` : ''}</span><b class="small">${esc(unit(K, t.v, stepAt(K, t.k)[0]))}</b></div>`).join('')}` : ''}`);
    if (r.done) { const nx = K.aims.find((a) => a > Math.max(r.aim, r.m || 0)); if (nx && !no) body.push(`<button class="primary block big" data-action="sk-next" data-id="${id}" data-v="${nx}" style="margin-top:16px">${tr('Viser {x}', { x: esc(aimTxtOf(K, nx)) })}</button>`); }
    else if (no) body.push(`<div class="hint with-ic" style="margin-top:14px">${ic('info')}<span>${tr(WHY[no])}</span></div>`);
    else {
      if (T) body.push(safetyHTML(K, x));
      // pas deux fois le même jour ; après des descentes lentes, le repos est obligatoire
      if (due || (r.last !== dk() && x !== 'Tractions négatives')) body.push(`<button class="${due ? 'primary' : 'tinted'} block big with-ic" data-action="${T ? 'sk-test' : 'sk-go'}" data-id="${id}" style="margin-top:16px">${ic('play')}${tr(T ? 'Faire le test' : due ? 'Commencer' : 'Faire quand même')}</button>`);
    }
    body.push(`<button class="plain block danger-text" data-action="sk-del" data-id="${id}">${tr(r.done ? 'Retirer de la liste' : 'Arrêter ce défi')}</button>`);
  }
  body.push(`<button class="plain block" data-action="sk-list">${tr('Tous les défis solo')}</button>`);
  $('#sheet-title').textContent = tr(K.name); $('#sheet-body').innerHTML = body.join('');
  showSheet();
}
const top = (x: string) => (x === 'Tractions négatives' ? 6 : 300);   // descentes lentes : le test s'arrête au seuil
function openTest(r: SkillRun) {
  const K = skillOf(r.id), x = moveOf(r);
  if (!K.flex && timed(x)) {
    // le chrono compte ; il s'arrête au but (ou au seuil de la version suivante), pas besoin d'aller plus loin
    const max = r.k < K.steps.length - 1 ? stepAt(K, r.k)[1] : r.aim;
    closeSheet();
    return openFlow({ title: tr('Test du jour'), blocks: holdBlocks(x, max, demoSvg(x)).map((b, i) => (i ? b : { ...b, s: 10 })), stopTxt: 'J\'arrête ici', silentEnd: true, done: ({ full, held }) => { if (full) setTimeout(() => testDone(r, held || max), 60); } });
  }
  UI.skV = K.flex ? null : UI.skV ?? Math.min(top(x), Math.max(1, r.m || 5));
  $('#sheet-title').textContent = tr('Test du jour');
  $('#sheet-body').innerHTML = K.flex ? `<p class="small muted center" style="margin:2px 0 12px">${tr('Échauffe-toi 2 minutes. Debout, jambes presque tendues, descends doucement et sans à-coups. Tes mains touchent :')}</p>
      ${FLEX.map((l, i) => `<button class="food-row mob-row" data-action="sk-val" data-id="${r.id}" data-v="${i + 1}"><span class="grow"><b>${tr(l)}</b></span>${ic('chevR', 'chev')}</button>`).join('')}`
    : `<div class="mob-list"><div class="mob-mv">${demoSvg(x, true)}<span class="grow"><b>${esc(short(x))}</b></span></div></div>
      <p class="small muted" style="margin:10px 0">${tr(x === 'Tractions négatives' ? 'Descends en 4 à 5 secondes. Arrête-toi à 6 répétitions, ou dès que tu ne freines plus la descente.' : 'Échauffe-toi avec quelques répétitions faciles, souffle une minute, puis fais-en le plus possible sans t\'arrêter. Stop dès que le geste se dégrade.')}</p>
      <div class="se-row tm-row"><span>${tr('J\'en ai fait')}</span><button class="icon" data-action="sk-n" data-d="-1" aria-label="${tr('J\'en ai fait')}${tr(' :')} ${tr('Moins')}">${ic('minus')}</button><b class="se-val" id="sk-v">${UI.skV}</b><button class="icon" data-action="sk-n" data-d="1" data-m="${top(x)}" aria-label="${tr('J\'en ai fait')}${tr(' :')} ${tr('Plus')}">${ic('plus')}</button></div>
      <button class="primary block big" data-action="sk-val" data-id="${r.id}" style="margin-top:14px">${tr('Enregistrer')}</button>`;
  $('#sheet-body').innerHTML += `<button class="plain block" data-action="sk-open" data-id="${r.id}">${tr('Annuler')}</button>`;
  showSheet();
}
function testDone(r: SkillRun, v: number) {
  if (!v && /assis-debout/.test(moveOf(r))) { closeSheet(); return toast(tr('Aide-toi des mains pour commencer, et refais le test quand tu te lèves sans elles.')); }
  r = runOf(r.id) || r;   // v0.10.233 : une synchro pendant le test a pu recréer le défi
  const K = skillOf(r.id), before = moveOf(r), o = skillTest(r, v);
  UI.skV = null; save(); render(); buzz(20);
  if (o.won) { closeSheet(); return celebrate({ color: '#ffb300', confetti: ['#ffd60a', '#ff9f0a', '#2f6bff', '#ffffff'], art: `<div class="cel-flame ch-won">${ic('target')}</div>`, eyebrow: tr('Défi réussi'), title: aimTxtOf(K, r.aim), sub: esc(tr(K.name)) }); }
  openSkill(r.id);
  if (o.move > 0) toast(tr('{a} : acquis. Place à : {b}', { a: short(before), b: short(moveOf(r)) }));
  else if (o.move < 0) toast(tr('On construit d\'abord la force avec : {b}', { b: short(moveOf(r)) }));
}
/** Note une séance de défi : une de plus avant le prochain test, et une petite activité ce jour-là. */
export function logSkill(r: SkillRun, sec: number, k = dk()) {
  const K = skillOf(r.id), min = Math.max(1, Math.round(sec / 60)), kcal = metKcalNet(K.flex ? 2.3 : 3.5, weightStatus().now || S.settings.plan?.[0]?.kg || 70, min);
  r.n = (r.n || 0) + 1; r.last = k; S.activities = S.activities || {};
  S.activities[k] = [...actsOf(k), { id: uid(), sport: 'cardio', name: K.name, min, int: 'easy', kcal, at: k === dk() ? Date.now() : undefined, own: true, circ: `sk-${K.id}` }];
  save(); return min;
}
export function startSkill(r: SkillRun, from: FlowBack | null = null) {
  if (mamaStop()) return;
  const K = skillOf(r.id); closeSheet();
  openFlow({ back: { k: 'sk', id: r.id }, title: tr(K.name), blocks: skillBlocks(r), done: ({ full, sec }) => {
    if (!full) return;
    r = runOf(r.id) || r;
    const before = streak(); logSkill(r, sec); UI.skFeel = r.id;
    if (!inSess()) render();
    afterActivity(before.n);
    return tr(r.n >= RETEST ? 'La prochaine fois : nouveau test' : 'Séance {a} sur {b} avant le prochain test', { a: r.n, b: RETEST });
  }, after: () => { if (UI.skFeel !== r.id || K.flex) return; openFeel(r); } }, from);
}
function openFeel(r: SkillRun) {
  UI.skFeel = null;
  $('#sheet-title').textContent = tr('C\'était comment ?');
  $('#sheet-body').innerHTML = [['easy', 'Trop facile', 'un peu plus la prochaine fois'], ['ok', 'Juste bien', 'on continue comme prévu'], ['hard', 'Trop dur', 'un peu moins la prochaine fois']].map(([v, a, b]) => `<button class="food-row mob-row" data-action="sk-feel" data-id="${r.id}" data-v="${v}"><span class="grow"><b>${tr(a)}</b><br><span class="small muted">${tr(b)}</span></span>${ic('chevR', 'chev')}</button>`).join('');
  showSheet();
}
/** Accueil : seulement un défi commencé dont la séance est due aujourd'hui. */
export function skillHomeCard() {
  const r = calm() ? undefined : runs().find((x) => skillDue(x) && !skillBlock(skillOf(x.id))); if (!r) return '';   // v0.10.367 : ni en pause ni au retour d'une maladie, un test est un effort à fond
  const K = skillOf(r.id);
  return `<button class="card mob-card row nowrap" data-action="sk-open" data-id="${K.id}"><span class="cd-ic">${ic(K.ic)}</span><span class="grow"><b>${tr(K.name)}${tr(' :')} ${esc(aimTxtOf(K, r.aim))}</b><small>${needTest(r) ? tr('Test du jour') : `${tr('Séance {a} sur {b} avant le prochain test', { a: r.n + 1, b: RETEST })} · ${skillMin(r)} min`}</small></span>${ic('chevR', 'chev')}</button>`;
}
export function skillCard() {   // v0.10.261 : Progrès ne montre que ce qu'on a commencé ; la porte d'entrée est « Autre séance »
  if (!runs().length) return '';
  const L = runs(), on = L.filter((r) => !r.done).length, ok = L.length - on;
  return `<button class="card mob-card row nowrap" data-action="sk-list"><span class="cd-ic">${ic('target')}</span><span class="grow"><b>${tr('Défis solo')}</b><small>${L.length ? [on ? tr('{n} en cours', { n: on }) : '', ok ? tr(pl(ok) ? '{n} réussis' : '{n} réussi', { n: ok }) : ''].filter(Boolean).join(' · ') : tr('Première traction, 30 pompes, planche…')}</small></span>${ic('chevR', 'chev')}</button>`;
}
/** v0.10.367 · Amis › Défis : le défi solo commencé, avec le mannequin et l'avancée ; sinon, l'invitation à en choisir un. */
export function skillPromo() {
  const r = calm() ? undefined : runs().find((x) => !x.done && !skillBlock(skillOf(x.id))), K = r && skillOf(r.id), n = r ? moveOf(r).replace(/ \(secondes\)$/, '') : 'Tractions', art = [n, moveOf(r || ({ id: 'pull', k: 3 } as any)), 'Tractions'].find((x) => catalogOf(x) && has3d(x));
  return `<button class="card sk-promo" data-action="${r ? 'sk-open' : 'sk-list'}"${r ? ` data-id="${r.id}"` : ''}>${art ? thumb3d(art, true) : `<span class="cd-ic">${ic('target')}</span>`}<span class="grow"><b>${r && K ? `${tr(K.name)}${r.aim > 1 ? `${tr(' :')} ${esc(aimTxtOf(K, r.aim))}` : ''}` : tr('Défis solo')}</b><small>${r ? (skillDue(r) && !needTest(r) ? `${tr('Séance {a} sur {b}', { a: r.n + 1, b: RETEST })} · ${tr('l\'app te guide')}` : stateTxt(r)) : tr('Première traction, 30 pompes, planche : l\'app te guide')}</small>${r ? `<span class="bar"><i style="width:${skillPct(r)}%"></i></span>` : ''}</span>${ic('chevR', 'chev')}</button>`;
}
export const ACTIONS_SKILL: Record<string, (el: any) => any> = {
  'sk-list': () => openSkills(),
  'sk-open': (el) => { UI.skAim = null; UI.skV = null; openSkill(el.dataset.id); },
  'sk-aim': (el) => { UI.skAim = +el.dataset.v; buzz(6); openSkill(el.dataset.id); },
  'sk-start': (el) => {
    const K = skillOf(el.dataset.id); if (!K || skillBlock(K) || twin(K)) return;
    const r: SkillRun = { id: K.id, at: dk(), k: firstStep(K), m: null, n: 0, adj: 1, aim: UI.skAim || K.aims[0], hist: [] };
    S.skills = [...runs().filter((x) => x.id !== K.id), r]; UI.skV = null; save(); render(); openTest(r);
  },
  'sk-test': (el) => { const r = runOf(el.dataset.id); if (r && !mamaStop() && !skillBlock(skillOf(r.id))) { UI.skV = null; openTest(r); } },
  'sk-n': (el) => { UI.skV = Math.max(0, Math.min(+el.dataset.m || 300, (UI.skV || 0) + +el.dataset.d)); buzz(6); const v = $('#sk-v'); if (v) v.textContent = String(UI.skV); srSay(String(UI.skV)); },
  'sk-val': (el) => { const r = runOf(el.dataset.id); if (r) testDone(r, el.dataset.v ? +el.dataset.v : UI.skV || 0); },
  'sk-go': (el) => { const r = runOf(el.dataset.id); if (r && r.last !== dk() && !skillBlock(skillOf(r.id))) startSkill(r); },
  'sk-feel': (el) => { const r = runOf(el.dataset.id); if (r) { skillFeel(r, el.dataset.v); save(); } closeSheet(); buzz(10); },
  'sk-next': (el) => { const r = runOf(el.dataset.id); if (!r) return; r.aim = +el.dataset.v; r.done = undefined; r.n = 0; r.last = dk(); save(); render(); openSkill(r.id); },
  'sk-del': (el) => { const r = runOf(el.dataset.id); if (!r) return; const all = S.skills; S.skills = runs().filter((x) => x !== r); save(); closeSheet(); render(); toast(tr('Défi retiré'), () => { S.skills = all; save(); render(); }); },
};
