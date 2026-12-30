import { natif, natNotify } from './natif.ts';
import { formeProg } from './day.ts';
import { plusOn } from './plus.ts';
import { plusDot, plusTag } from './plusui.ts';
import { tplCard } from './settings.ts';
import { sumSocial } from './after.ts';
import { recovLeft, sickOn, careZones, zonesTxt } from './care.ts';
import { routineMin } from './mobility.ts';
import { ROUTINES } from './mobdata.ts';
import { inSess, miniCd } from './pace.ts';
import { LOC, getLang, tr } from './i18n.ts';
import { WHO_MIN } from './consts.ts';
import { halted } from './duo.ts';
import { addDays, capacityOf, distT, distV, dk, DU, esc, fmtDur, fmtMin, kg, MI, nextTemplate, norm, round1, S, save, tplById, UI, uid, weightStatus, z2, summarySession, actsOf, daysBetween } from './core.ts';
import { onlineAfterSession } from './friends.ts';
import { backupCard, glassSlot, lumi, backupEnd } from './home.ts';
import { GPS, gpsAble, gpsStart, gpsStop, gpsTxt } from './gps.ts';
import { pregInfo, postEarly, postInfo, mamaHold, restWalk, mamaAlertBar, mamaStop, lost, mamaSoft, mamaLately, pelvisOn } from './mama.ts';
import { ageNow, profileOf, tplMinutes } from './plan.ts';
import { render } from './render.ts';
import { badgesWonHTML, confettiHTML, streak, streakAfter, sessionHead, sumActs } from './session.ts';
import { checkChallenges } from './social.ts';
import { cardioKm, earnedBadges } from './stats.ts';
import { beep, buzz, ic, keepAwake, srSay, stopTimer, toast, hideToast } from './ui.ts';

/* Stedy · cardio.ts : le cardio, construit comme la muscu.
   Une séance cardio suit un parcours (marche, course, vélo, elliptique, rameur, corde) fait de paliers :
   la durée monte, puis l'intensité. Après chaque séance, Facile, Bien ou Trop dur règle le palier suivant,
   comme Tout fait, Trop facile ou Raté règlent la charge en muscu.
   L'intensité se règle au ressenti (test de la parole) : pas besoin de cardiofréquencemètre.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/* ---------- Intensités : le test de la parole ---------- */
export const EFFORT = [
  { name: 'Tranquille', talk: 'Tu parles en phrases complètes.' },
  { name: 'Soutenu', talk: 'Tu parles encore, par phrases courtes.' },
  { name: 'Intense', talk: 'Quelques mots seulement.' },
];

/* ---------- Activités ----------
   met : dépense selon l'intensité [tranquille, soutenu, intense] (Compendium des activités physiques) ·
   impact : chocs à chaque pas ou saut (récupération des jambes, prudence avec l'âge) ·
   machine : il faut l'appareil · km : la distance a un sens. */
export const CARDIO = {
  walk: { name: 'Marche', icon: 'steps', met: [3, 4.3, 6], km: true, sub: 'dehors ou sur tapis' },
  run: { name: 'Course à pied', icon: 'zap', met: [3.5, 8.3, 10.5], km: true, impact: true, sub: 'de zéro, ou pour progresser' },
  bike: { name: 'Vélo', icon: 'bike', met: [4, 6.8, 9], km: true, sub: 'dehors ou d\'appartement' },
  ellip: { name: 'Vélo elliptique', icon: 'activity', met: [4, 5.5, 7.5], machine: true, sub: 'doux pour les articulations' },
  row: { name: 'Rameur', icon: 'waves', met: [3.5, 7, 8.5], machine: true, sub: 'jambes, dos et bras' },
  rope: { name: 'Corde à sauter', icon: 'heart', met: [2.5, 8.8, 11.8], impact: true, sub: 'court et intense, chez soi' },
};
/** Une séance (s.cardio) dont la distance se note : marche, course, vélo. */
export const withKm = (c) => !!CARDIO[c.act || trackOf(c.track).act]?.km;
/** Place du cardio dans le programme. */
export const CARDIO_MODES = {
  none: { name: 'Pas de cardio', sub: 'Que de la muscu' },
  add: { name: 'En complément', sub: '1 ou 2 séances de cardio en plus de la muscu' },
  main: { name: 'Surtout du cardio', sub: 'Le cardio d\'abord, avec un peu de renforcement' },
};
/** Stedy de départ en cardio : décide du premier palier. */
export const CARDIO_LV = [
  { name: 'Je reprends à zéro', sub: 'peu ou pas d\'effort depuis longtemps' },
  { name: 'Je bouge un peu', sub: 'marche, vélo ou sport de temps en temps' },
  { name: 'J\'ai de l\'endurance', sub: '30 min d\'effort sans souci' },
];

/* ---------- Parcours et paliers ----------
   Un palier est soit un bloc continu (m minutes), soit des intervalles (r fois : on secondes d'effort, off de récupération).
   Chaque séance commence par un échauffement et finit par un retour au calme (warm, cool, en minutes).
   L : ce qu'on fait pendant chaque bloc · I : son intensité (0 tranquille, 1 soutenu, 2 intense). */
export const st = (m) => ({ m });
export const iv = (r, on, off) => ({ r, on, off });
export const TRACKS = {
  walk: { act: 'walk', name: 'Marche rapide', type: 'endu', warm: 3, cool: 2, I: { main: 1 },
    L: { warm: 'Marche tranquille', main: 'Marche rapide', cool: 'Marche tranquille' },
    cue: 'Le pas allongé, les bras qui balancent : tu dois pouvoir parler, mais plus chanter.',
    stages: [15, 20, 25, 30, 35, 40, 45, 50, 55, 60].map(st) },
  'walk-int': { act: 'walk', name: 'Marche en accélérations', type: 'int', warm: 5, cool: 5, I: { on: 2, off: 1 },
    L: { warm: 'Marche tranquille', on: 'Marche très rapide ou en côte', off: 'Marche rapide', cool: 'Marche tranquille' },
    cue: 'Sur les accélérations : aussi vite que possible sans courir, ou une côte, un escalier.',
    stages: [iv(4, 120, 180), iv(5, 120, 180), iv(6, 120, 180), iv(6, 180, 120), iv(7, 180, 120), iv(8, 180, 120), iv(7, 240, 120), iv(8, 240, 120)] },
  run0: { act: 'run', name: 'Course : de zéro à 30 min', type: 'int', warm: 5, cool: 5, I: { on: 1, off: 0, main: 1 },
    L: { warm: 'Marche rapide', on: 'Course lente', off: 'Marche', main: 'Course lente', cool: 'Marche' },
    cue: 'Cours lentement, assez pour pouvoir parler. À bout de souffle ? Ralentis encore, mais continue.',
    stages: [iv(8, 60, 90), iv(8, 90, 90), iv(6, 120, 90), iv(5, 180, 90), iv(4, 240, 90), iv(3, 300, 120), iv(3, 360, 90), iv(2, 480, 120), iv(2, 600, 120), iv(2, 720, 90), st(18), st(22), st(26), st(30)] },
  run: { act: 'run', name: 'Course : endurance', type: 'endu', warm: 5, cool: 5, I: { main: 1 },
    L: { warm: 'Marche rapide puis trot', main: 'Course facile', cool: 'Marche' },
    cue: 'Allure de conversation : c\'est elle qui construit l\'endurance. Pas de chrono à battre.',
    stages: [20, 25, 30, 35, 40, 45, 50, 55, 60].map(st) },
  'run-int': { act: 'run', name: 'Course : fractionné', type: 'int', warm: 10, cool: 5, I: { on: 2, off: 0 },
    L: { warm: 'Footing tranquille', on: 'Course rapide', off: 'Trot ou marche', cool: 'Marche' },
    cue: 'Rapide, pas un sprint : la dernière accélération doit ressembler à la première.',
    stages: [iv(6, 60, 60), iv(8, 60, 60), iv(10, 60, 60), iv(5, 120, 60), iv(6, 120, 60), iv(8, 120, 60), iv(6, 180, 90), iv(7, 180, 90), iv(6, 240, 120)] },
  rope: { act: 'rope', name: 'Corde à sauter', type: 'int', warm: 3, cool: 3, I: { on: 1, off: 0 },
    L: { warm: 'Marche sur place, petits sauts', on: 'Sauts', off: 'Marche sur place', cool: 'Marche et étirements doux' },
    cue: 'Petits sauts sur l\'avant du pied, coudes près du corps : ce sont les poignets qui font tourner la corde.',
    stages: [iv(8, 20, 40), iv(8, 30, 30), iv(10, 30, 30), iv(8, 45, 30), iv(10, 45, 30), iv(8, 60, 30), iv(10, 60, 30), iv(8, 90, 30), iv(6, 120, 30), iv(8, 120, 30)] },
};
// Vélo, elliptique, rameur : même trame (endurance, puis fractionné), consignes propres à chaque machine.
for (const [k, cue, endu, int, calm, steady, hard] of [
  ['bike', 'Selle à hauteur de hanche : la jambe presque tendue en bas. Une résistance qui te laisse parler.', 'Vélo : endurance', 'Vélo : fractionné', 'Pédalage tranquille', 'Pédalage soutenu', 'Pédalage intense'],
  ['ellip', 'Dos droit, pousse et tire aussi avec les bras ; les talons restent sur les pédales.', 'Vélo elliptique : endurance', 'Vélo elliptique : fractionné', 'Elliptique tranquille', 'Elliptique soutenu', 'Elliptique intense'],
  ['row', 'Jambes, puis buste, puis bras ; au retour, l\'inverse. La force vient des jambes, pas du dos.', 'Rameur : endurance', 'Rameur : fractionné', 'Rameur tranquille', 'Rameur soutenu', 'Rameur intense'],
]) {
  TRACKS[k] = { act: k, name: endu, type: 'endu', warm: 3, cool: 2, I: { main: 1 },
    L: { warm: calm, main: steady, cool: calm }, cue,
    stages: [15, 20, 25, 30, 35, 40, 45, 50, 60].map(st) };
  TRACKS[`${k}-int`] = { act: k, name: int, type: 'int', warm: 5, cool: 5, I: { on: 2, off: 0 },
    L: { warm: calm, on: hard, off: calm, cool: calm },
    cue: 'Sur l\'effort, monte la résistance ou la cadence jusqu\'à ne plus dire que quelques mots. Récupère vraiment entre deux.',
    stages: [iv(5, 60, 120), iv(6, 60, 120), iv(8, 60, 120), iv(6, 120, 120), iv(8, 120, 120), iv(6, 180, 120), iv(7, 180, 120), iv(6, 240, 120), iv(7, 240, 120)] };
}
export const trackOf = (key) => TRACKS[key] || TRACKS.walk;
export const clampStage = (key, n) => Math.max(0, Math.min(trackOf(key).stages.length - 1, Math.round(n) || 0));
export const intensities = (T) => ({ warm: 0, main: 1, on: 1, off: 0, cool: 0, ...T.I });

/** Les blocs d'une séance : { k (warm, main, on, off, cool), s (secondes), l (quoi faire), i (intensité) }. */
export function trackBlocks(key, stage) {
  const T = trackOf(key), s = T.stages[clampStage(key, stage)], I = intensities(T), out = [];
  const add = (k, sec, l) => out.push({ k, s: sec, l, i: I[k] });
  if (T.warm) add('warm', T.warm * 60, T.L.warm);
  if (s.m) add('main', s.m * 60, T.L.main);
  else for (let n = 0; n < s.r; n++) { add('on', s.on, T.L.on); if (n < s.r - 1) add('off', s.off, T.L.off); }
  if (T.cool) add('cool', T.cool * 60, T.L.cool);
  return out;
}
export const blocksSec = (blocks) => blocks.reduce((t, b) => t + b.s, 0);
export const stageMinutes = (key, stage) => Math.round(blocksSec(trackBlocks(key, stage)) / 60);
/** « 1 min 30 », « 45 s », « 5 min ». */
export const fmtSec = (s) => (s < 60 ? `${s} s` : s % 60 ? `${Math.floor(s / 60)} min ${getLang() === 'en' ? `${s % 60} s` : z2(s % 60)}` : `${s / 60} min`);
/** v0.10.302 · « repos 2 min », jamais coupé en deux : l'éditeur et les programmes disaient « repos 120 s ». */
export const restT = (s) => tr('repos {t}', { t: fmtSec(+s || 0) }).replace(/ (?=\d|min|s\b)/g, '\u00a0');
export const sayDur = (s) => (s < 60 ? tr('{n} secondes', { n: s }) : `${tr(s >= 120 ? '{n} minutes' : '{n} minute', { n: Math.floor(s / 60) })}${s % 60 ? ` ${s % 60}` : ''}`);
export const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);
export const de = (s) => (/^[aeiouyéèh]/i.test(s) ? `d'${lc(s)}` : `de ${lc(s)}`);
/** Le palier en une ligne : « 30 min de marche rapide », « 8 × (1 min course lente + 1 min 30 marche) ». */
export function stageTxt(key, stage) {
  const T = trackOf(key), s = T.stages[clampStage(key, stage)];
  if (getLang() === 'en') return s.m ? `${s.m} min ${lc(tr(T.L.main))}` : `${s.r} × (${fmtSec(s.on)} ${lc(tr(T.L.on))} + ${fmtSec(s.off)} ${lc(tr(T.L.off))})`;
  return s.m ? `${s.m} min ${de(T.L.main)}` : `${s.r} × (${fmtSec(s.on)} ${lc(T.L.on)} + ${fmtSec(s.off)} ${lc(T.L.off)})`;
}
/** Calories d'une liste de blocs au poids donné (dépense nette, comme pour les autres sports). */
// v0.10.234 : additionnées sans arrondir (à la corde, 8 × 20 s arrondis un par un faussaient le total de 12 %)
export const blocksKcal = (blocks, act, bodyKg) => Math.max(0, Math.round(blocks.reduce((t, b) => t + ((CARDIO[act] || CARDIO.walk).met[b.i] - 1) * bodyKg * b.s / 3600, 0)));
/** v0.10.234 · les blocs réellement faits quand la séance s'arrête avant la fin : 10 min d'échauffement ne comptent plus comme du fractionné.
    Un bloc passé : on ne sait plus lesquels, l'ancien calcul (une part de la séance) reste. */
export function doneBlocks(blocks, sec) {
  const out = []; let left = sec;
  for (const b of blocks) { if (left <= 0) break; out.push({ ...b, s: Math.min(b.s, left) }); left -= b.s; }
  return out;
}
const cdDid = (a, raw, frac) => (a.run?.skip ? { blocks: a.blocks, frac } : { blocks: doneBlocks(a.blocks, raw), frac: 1 });
/** Minutes d'effort soutenu et intense (repère de l'OMS : 150 min soutenues par semaine, une minute intense compte double). */
export const effortMin = (blocks, frac = 1) => ({
  mod: Math.round(blocks.filter((b) => b.i === 1).reduce((t, b) => t + b.s, 0) * frac / 60),
  vig: Math.round(blocks.filter((b) => b.i === 2).reduce((t, b) => t + b.s, 0) * frac / 60),
});
/** Muscles sollicités par un parcours à impact (pour la récupération) : rien pour la marche, le vélo, l'elliptique ou le rameur. */
export const cardioGroups = (key) => { const T = trackOf(key); return !CARDIO[T.act]?.impact ? [] : T.act === 'run' ? ['Quadriceps', 'Ischios', 'Mollets'] : ['Mollets', 'Quadriceps']; };

export const isCardio = (t) => !!t?.cardio;
/** Une séance qu'on peut lancer : un parcours cardio, ou au moins un exercice. */
export const tplReady = (t) => !!t && (isCardio(t) || t.exercises.length > 0);
/** Durée prévue d'une séance (minutes), muscu ou cardio. */
// v0.9.89 : même calcul que la construction du programme (installation de chaque exercice, échauffement)
export const tplDuration = (t) => (isCardio(t) ? stageMinutes(t.cardio.track, t.cardio.stage) : tplMinutes(t.exercises));
/** « Course à pied · palier 4 / 14 », ou « Palier 4 / 14 » quand la séance porte déjà le nom du sport (jamais deux fois le même mot). */
export const cdSub = (name, c) => { const l = stageLabel(c), n = tr(CARDIO[trackOf(c.track).act].name); return norm(tr(name)) === norm(n) ? l[0].toUpperCase() + l.slice(1) : `${esc(n)} · ${l}`; };
export const stageLabel = (c) => tr('palier {a} / {b}', { a: clampStage(c.track, c.stage) + 1, b: trackOf(c.track).stages.length });

/* ---------- Progression ----------
   Bien : le palier est validé à la 2e séance « Bien » (pas de saut trop rapide : ~10 % de plus par semaine au plus).
   Facile : palier suivant tout de suite. Trop dur, ou séance arrêtée avant la fin : on refait le palier ;
   au 2e échec d'affilée, on redescend d'un palier. top : dernier palier permis (le temps par séance limite la durée). */
export function nextStage(c, feel, full = true, a: any = null) {
  const last = Math.min(trackOf(c.track).stages.length - 1, c.top ?? Infinity);
  const o = { stage: clampStage(c.track, c.stage), ok: c.ok || 0, bad: c.bad || 0, kind: 'again' };
  if (a?.swap) return { ...o, kind: 'keep' };   // marche à la place de la course : la course garde son palier
  // v0.10.245 · un palier plus facile, juste aujourd'hui : le programme ne bouge pas
  if (a?.soft) return { ...o, stage: a.soft.from, kind: 'keep' };
  if (a?.recov && !a.back) return { ...o, kind: 'keep' };   // v0.10.303 : retour de maladie au premier palier (rien de plus facile) : il ne monte pas non plus
  // v0.10.245 · reprise après une coupure : si ça passe, on remonte vite vers le palier d'avant
  if (a?.back) { if (!full || feel === 'hard') return { ...o, ok: 0, bad: 0, kind: 'retry' }; if (mamaHold()) return { ...o, ok: 0, bad: 0, kind: 'hold' }; return { stage: Math.min(a.back.from, last, o.stage + (feel === 'easy' ? 2 : 1)), ok: 0, bad: 0, kind: 'back' }; }
  // v0.10.245 : arrêtée avant la fin sans que ce soit trop dur (téléphone, pluie, enfant) : on refait, sans compter un échec
  if (!full && feel !== 'hard') return { ...o, kind: 'retry' };
  if (feel === 'hard') {
    o.ok = 0; o.bad++;
    if (o.bad >= 2 && o.stage > 0) { o.stage--; o.bad = 0; o.kind = 'down'; } else o.kind = 'retry';
  } else if (feel === 'easy' || o.ok + 1 >= 2) {
    o.ok = 0; o.bad = 0;
    if (mamaHold()) o.kind = 'hold';   // v0.10.246 : enceinte, le cardio ne monte plus, comme les charges
    else if (o.stage < last) { o.stage++; o.kind = 'up'; }
    else o.kind = last < trackOf(c.track).stages.length - 1 ? 'cap' : 'top';   // v0.10.288 : cap, la durée choisie par séance est atteinte, pas le bout du parcours (« Tout en haut » au palier 2 sur 9)
  } else { o.ok++; o.bad = 0; }
  return o;
}
/** La suite expliquée : « Palier 4 : 5 × (3 min course lente + 1 min 30 marche) ». */
export function nextStageTxt(track, o) {
  const p = `palier ${o.stage + 1}`;
  return { up: tr('Palier suivant ({n}) : {t}', { n: o.stage + 1, t: stageTxt(track, o.stage) }), again: tr('Encore une séance « Bien » à ce palier pour le valider'), retry: tr('On refait ce palier : pas de souci, c\'est normal'),
    down: tr('On revient au {p}, plus accessible', { p }), keep: tr('Séance plus douce : ton palier ne bouge pas'), hold: tr(pregInfo() ? 'Palier gardé (grossesse)' : 'Palier gardé jusqu\'au feu vert'), back: tr('Reprise réussie : palier {n} la prochaine fois ({t})', { n: o.stage + 1, t: stageTxt(track, o.stage) }), cap: tr(formeProg() ? 'Tu tiens toute la durée choisie. Pour aller plus loin, donne plus de temps à tes séances : Profil, Mon rythme.' : 'Tu tiens toute la durée choisie. Pour aller plus loin, monte le palier de cette séance : Profil, Mon programme.'),
    top: tr(track === 'run0' ? '30 min sans t\'arrêter : c\'est gagné ! La suite : « Course : endurance ».' : 'Dernier palier atteint : va un peu plus vite à effort égal, ou essaie le fractionné') }[o.kind];
}

/* ---------- Le cardio d'un profil ----------
   none : rien · add : 1 ou 2 séances en plus de la muscu · main : surtout du cardio, avec 0 à 2 séances de renforcement.
   Au plus une séance intense par semaine ; pas de fractionné pour qui reprend à zéro ni, sauf la marche, après 60 ans. */
export function cardioSplit(p) {
  const d = Math.min(6, Math.max(2, p.days || 3));
  // v0.9.70 : au moins 2 séances de renforcement dès 3 jours (repère OMS : 2 jours de renforcement par semaine), 1 à 2 jours
  // v0.10.245 : « Surtout du cardio » donnait 1 cardio et 2 renfos sur 3 séances. 1 renfo jusqu'à 4 séances, 2 ensuite ; la personne choisit, et le repère des 2 est écrit à l'écran
  if (p.cardio === 'main') { const renfo = d < 3 ? 1 : p.renfoN === 1 || p.renfoN === 2 ? p.renfoN : d >= 5 ? 2 : 1; return { cardio: d - renfo, renfo }; }
  // v0.10.152 : jamais plus de 7 séances par semaine (6 muscu + 2 cardio en faisait 8)
  return { cardio: p.cardio === 'add' ? Math.min(2, Math.max(1, p.cardioDays || 1), 7 - d) : 0, renfo: 0 };
}
/** Dernier palier permis : la séance doit tenir dans le temps choisi (sauf « de zéro à 30 min », dont c'est le but). */
export function topStage(key, p) {
  const T = trackOf(key), n = T.stages.length;
  if (key === 'run0') return n - 1;
  const max = (p.minutes || 45) + 5;
  let top = 0;
  for (let i = 0; i < n; i++) if (stageMinutes(key, i) <= max) top = i;
  return Math.max(Math.min(1, n - 1), top);   // v0.9.58 : la durée choisie est respectée (au moins un palier pour progresser)
}
export function startStage(key, lv, p) {
  const n = trackOf(key).stages.length;
  let s = key === 'run0' ? [0, 2, 5][lv] : Math.round([0, 0.3, 0.5][lv] * (n - 1));
  if (capacityOf(p).gentle) s = Math.min(s, 1);
  return Math.min(s ?? 0, topStage(key, p));
}
export function cardioPlan(p) {
  const n = cardioSplit(p).cardio;
  if (!n) return [];
  const pick = CARDIO[p.cardioAct] ? p.cardioAct : 'walk';
  // v0.9.58 : articulations à ménager (plus de 60 ans, forte corpulence…) : pas de sauts à la corde, la marche à la place
  const act = capacityOf(p).gentle && pick === 'rope' ? 'walk' : pick, lv = Math.min(2, Math.max(0, p.cardioLv ?? 0)), gentle = capacityOf(p).gentle;
  const base = act === 'run' && lv < 2 ? 'run0' : act;
  const out = [];
  for (let k = 0; k < n; k++) {
    let key = base;
    // la 2e séance de la semaine en fractionné, si la forme le permet
    if (k === 1 && TRACKS[`${act}-int`] && base !== 'run0' && lv >= 1 && (!gentle || act === 'walk')) key = `${act}-int`;
    out.push({ track: key, stage: startStage(key, lv, p), ok: 0, bad: 0, top: topStage(key, p) });
  }
  return out;
}
export const cardioTemplate = (c) => ({ id: uid(), name: trackOf(c.track).name, rotation: true, exercises: [], cardio: { ...c } });
/** Dépense moyenne d'une séance d'un parcours sur les prochains paliers (la séance s'allonge en progressant). */
export function cardioKcalAvg(c, bodyKg) {
  const top = Math.min(c.top ?? Infinity, trackOf(c.track).stages.length - 1), to = Math.min(top, c.stage + 4);
  let t = 0;
  for (let s = c.stage; s <= to; s++) t += blocksKcal(trackBlocks(c.track, s), trackOf(c.track).act, bodyKg);
  return t / (to - c.stage + 1);
}
/** Mélange l'une dans l'autre deux listes de séances, la seconde répartie au mieux (A, X, B, Y, C). */
export function interleave(a, b) {
  if (!b.length) return [...a];
  const n = a.length + b.length, at = new Set<any>(b.map((_, k) => Math.floor(((k + 0.5) * n) / b.length)));
  const out = [];
  let i = 0, j = 0;
  for (let k = 0; k < n; k++) out.push((at.has(k) && j < b.length) || i >= a.length ? b[j++] : a[i++]);
  return out;
}

/* =========================================================
   Séance cardio guidée : un chrono par blocs, des bips, une vibration et une voix à chaque changement
   ========================================================= */
export const CD = { bi: null, beep: null, min1: null };
/** v0.10.245 · Reprise après une coupure : 1 palier de moins après 10 jours sans ce sport, 2 après 3 semaines, 3 après 6 (mêmes seuils que la muscu, session.ts).
    Les sorties libres et les activités notées comptent. null : rien à alléger.
    v0.10.288 : après une grossesse, le fractionné a été remplacé pendant des mois par un effort régulier (calmFor) : seul le fractionné compte, sinon il revenait d'un coup au palier d'avant. */
export function cdBack(c, today = dk(), calm = false): { days: number; from: number; stage: number } | null {
  const from = clampStage(c.track, c.stage), act = trackOf(c.track).act, hard = !calm && isHard(c.track) && mamaLately(today); if (!from) return null;
  const D = [...new Set<string>([...S.sessions.filter((s) => s.cardio && (s.cardio.act || trackOf(s.cardio.track).act) === act && (!hard || isHard(s.cardio.track))).map((s) => s.date), ...(hard ? [] : Object.keys(S.activities || {}).filter((d) => actsOf(d).some((a) => a.sport === act && a.min >= 15)))])].filter((d) => d <= today).sort();
  if (!D.length) return null;
  const days = daysBetween(D[D.length - 1], today); if (days < 10) return null;
  // son rythme habituel est déjà d'une séance tous les 10 à 14 jours : ce n'est pas une coupure
  if (days < 21) { const g = D.slice(-6).map((d, i, a) => (i ? daysBetween(a[i - 1], d) : 0)).slice(1).sort((a, b) => a - b); if (g.length >= 4 && days <= g[g.length >> 1] * 1.5) return null; }
  return { days, from, stage: Math.max(0, from - (days < 21 ? 1 : days < 42 ? 2 : 3)) };
}
/** v0.10.246 · Course ou corde : une marche de même durée au 3e trimestre et avant 12 semaines après une naissance ; ensuite, la course repart du tout début (HAS 2022, Goom 2019). */
/** v0.10.275 · Zone ménagée et cardio : la muscu s'adaptait, la course continuait comme avant. Une marche de même durée (30 min au plus), le palier attend. */
const CD_ZONES = { run: ['knee', 'ankle', 'hip', 'lowback'], rope: ['knee', 'ankle', 'hip', 'lowback', 'shoulder', 'elbow', 'wrist'], row: ['lowback', 'shoulder', 'elbow', 'wrist'] };
export const cdCare = (act, today = dk()) => careZones(today).filter((z) => (CD_ZONES[act] || []).includes(z.z));
const asLong = (c, key, max) => { const min = Math.min(max, stageMinutes(c.track, c.stage)), L = trackOf(key).stages.map((_, i) => Math.abs(stageMinutes(key, i) - min)); return { ...c, track: key, stage: L.indexOf(Math.min(...L)), top: undefined }; };
const walkFor = (c, max) => asLong(c, 'walk', max);
/** v0.10.288 · Enceinte ou en reprise douce après une naissance, l'écran dit « tu dois pouvoir parler » : un fractionné « quelques mots seulement » devient un effort régulier de même durée, et le palier attend. */
const calmFor = (c, today) => (isHard(c.track) && (pregInfo(today) || mamaSoft(today)) ? { why: 'calm' as const, c: asLong(c, trackOf(c.track).act, 999) } : null);
/** Ce parcours force-t-il sur cette zone ? */
export const cdHurts = (c, z) => !!(CD_ZONES[trackOf(c?.track).act] || []).includes(z);
/** Une séance plus douce remplace celle prévue (une marche, ou un effort régulier). */
export const cdSwap = (why) => ['preg', 'post', 'care', 'calm'].includes(why);
function mamaCd(c, today): { c: any; why: 'preg' | 'post' | 'again' | 'care' | 'calm' } | null {
  const act = trackOf(c.track).act, hurt = cdCare(act, today).length > 0, G = pregInfo(today), I = postInfo(today);
  // v0.10.288 : les premières semaines après une naissance, la marche de l'accueil (10 min, puis un peu plus) vaut pour tous les sports : « Autre séance » proposait 45 min de vélo soutenu à dix jours
  if (!CARDIO[act].impact) return I?.birth && (I as any).loss !== 1 && I.stage === 'rest' && I.wk < (I.csec ? 8 : 6) ? { why: 'post', c: walkFor(c, restWalk(I)) } : hurt ? { why: 'care', c: walkFor(c, 30) } : calmFor(c, today);
  // v0.10.288 : enceinte, la corde s'arrête quand les sauts s'arrêtent en muscu (14 SA) ; bassin douloureux noté : ni course ni sauts
  const hip = !!(G || I) && pelvisOn(today), why = G && (G.sa >= 28 || hip || (act === 'rope' && (G.sa ?? 14) >= 14)) ? 'preg' : I && (!I.birth || I.stage === 'rest' || I.stage === 'rebuild' || (I as any).leak || hip) ? 'post' : hurt ? 'care' : null;
  if (why) return { why, c: walkFor(c, I?.birth && I.stage === 'rest' ? restWalk(I) : 30) };
  // reprise de CE sport depuis la naissance, sorties libres comprises (la corde ne valide pas le retour à la course)
  if (I?.birth && (I as any).loss !== 1 && I.stage !== 'done' && !S.sessions.some((s) => s.cardio && s.date >= I.birth && trackOf(s.cardio.track).act === act) && !Object.keys(S.activities || {}).some((d) => d >= I.birth && actsOf(d).some((a) => a.sport === act && a.min >= 15))) { const track = act === 'run' ? 'run0' : c.track; return { why: 'again', c: { track, stage: 0, ok: 0, bad: 0, top: track === c.track ? c.top : undefined } }; }
  return calmFor(c, today);
}
/** Effort régulier à la place du fractionné : allégé lui aussi après une coupure ou une maladie. */
const calmLess = (c, today) => { const b = cdBack(c, today, true); return b ? b.from - b.stage : recovLeft() > 0 ? 1 : 0; };
/** Le cardio d'aujourd'hui : palier allégé après une coupure, marche à la place de la course quand il le faut. */
export function cdPlan(c, today = dk()): any { const m = mamaCd(c, today); if (m) return { c: m.why === 'calm' ? { ...m.c, stage: Math.max(0, m.c.stage - calmLess(c, today)) } : m.c, why: m.why, back: null }; const back = cdBack(c, today), at = clampStage(c.track, c.stage), ill = !back && recovLeft() > 0;   // v0.10.251 : retour de maladie : un palier plus facile, comme les séances de muscu allégées
  return { c: back ? { ...c, stage: back.stage } : ill && at ? { ...c, stage: at - 1 } : c, why: null, back, ill }; }
/** v0.10.288 · Sortie libre : le programme change une course en marche, la sortie la proposait sans un mot. Une phrase, ou ''. */
export function outHint(act, today = dk()) {
  const m = CARDIO[act]?.impact ? mamaCd({ track: act, stage: 0 }, today) : null; if (!m || !cdSwap(m.why)) return '';
  return m.why === 'care' ? tr('tu ménages {z} : préfère la marche', { z: zonesTxt(cdCare(act, today)) }) : tr('pas conseillée en ce moment : préfère la marche');
}
export const cdToday = (c, today = dk()) => cdPlan(c, today).c;
/** v0.10.288 · Le vrai nom d'une séance ce jour-là : une marche à la place d'une course (zone ménagée, grossesse) porte le sien, comme sur l'accueil. */
export const cdName = (t, today = dk()) => { const p = t?.cardio ? cdPlan(t.cardio, today) : null; return p && cdSwap(p.why) ? trackOf(p.c.track).name : t?.name; };
export const mamaCdTxt = (why, act = 'run') => { if (why === 'care') { const Z = cdCare(act), n = Z.length ? Z : careZones(); return tr('On ménage {z} : une marche à la place, à ton allure. Ton palier t\'attend. Si marcher fait mal, repose-toi.', { z: zonesTxt(n) }); }
  if (why === 'calm') return tr('Un effort régulier à la place du fractionné. Ton palier t\'attend.');
  const G = pregInfo(), hip = pelvisOn();
  if (why === 'preg' && act === 'rope') return tr('Enceinte, pas de sauts : une marche à la place. Ton palier t\'attend.');
  if ((why === 'preg' && !(G?.sa >= 28)) || (why === 'post' && hip && !mamaSoft())) return tr('Douleur au bassin notée : une marche à la place, le temps que ça passe.');
  if (why === 'post' && !CARDIO[act]?.impact) return tr('Les premières semaines : une marche courte, à ton allure. Ton palier t\'attend.');
  return tr(why === 'preg' ? '3e trimestre : une marche à la place de la course. Tu préfères courir ? Vois d\'abord avec ta sage-femme.' : why === 'post' && (postInfo() as any)?.leak ? 'Tu as noté des fuites ou une pesanteur : une marche à la place, le temps que ça passe.' : why === 'post' && lost() ? 'Pas encore de course ni de sauts : une marche à la place, à ton allure.' : why === 'post' ? 'Pas de course ni de sauts avant 12 semaines : une marche à la place, le périnée d\'abord.' : 'Retour à la course : on repart du tout début. Fuites, sensation de poids dans le bassin ou douleur : arrête et parles-en à ta sage-femme.'); };
export const cdBackTxt = (b) => tr(mamaHold() ? 'Reprise après {t} : on repart au palier {n}. On reste à ce niveau, sans remonter.' : 'Reprise après {t} : on repart au palier {n}. Si ça passe, tu remontes dès la prochaine séance.', { t: b.days >= 14 ? tr('{n} semaines', { n: Math.round(b.days / 7) }) : tr('{n} jours', { n: b.days }), n: b.stage + 1 });
/** v0.10.301 · La version douce d'une séance cardio : le palier du dessous, juste pour aujourd'hui. null : rien de plus doux dans le parcours
    (premier palier, enrhumé avant un effort intense, ou v0.10.303 retour de maladie : la séance est déjà descendue d'un palier), alors une marche tranquille à la place. Une seule règle pour l'accueil, « Pas au top » et le raccourci. */
export function cdSoft(c, today = dk()): any {
  const P = cdPlan(c, today), at = clampStage(P.c.track, P.c.stage) - 1;
  return at < 0 || P.ill || (sickOn() && trackBlocks(P.c.track, at).some((b) => b.i === 2)) ? null : { ...P.c, stage: at };
}
export function startCardio(t, soft = false) {
  const pl0 = cdPlan(t.cardio), c = pl0.why ? pl0.c : t.cardio, back = pl0.back, swap = cdSwap(pl0.why) ? pl0.why : '';
  if (pl0.ill) soft = true;
  const full = clampStage(c.track, c.stage), stage = Math.max(0, (back ? back.stage : full) - (soft ? 1 : 0));
  S.active = { id: uid(), tplId: t.id, name: swap ? trackOf(c.track).name : t.name, date: dk(), start: Date.now(), kind: 'cardio', track: c.track, stage, ...(swap ? { swap } : pl0.why ? { again: true } : {}), blocks: trackBlocks(c.track, stage), ...(back ? { back } : soft && full ? { soft: { from: full } } : {}), ...(recovLeft() > 0 ? { recov: true } : {}),
    items: [], run: null, ended: false, early: false, feel: null, km: null };
  CD.bi = null;
  UI.open = null;
  save();
  render(true, 'up');
  keepAwake(true);
}
/** Secondes d'effort réellement faites (hors pauses), et position dans la séance (blocs passés compris). */
export const cdRaw = (a, now = Date.now()) => (a.run ? Math.max(0, ((a.run.pause || now) - a.run.t0 - a.run.paused) / 1000) : 0);
export const cdPos = (a, now?) => cdRaw(a, now) + (a.run?.skip || 0);
export function cdAt(a, pos) {
  let t = 0;
  for (let i = 0; i < a.blocks.length; i++) {
    if (pos < t + a.blocks[i].s) return { i, left: t + a.blocks[i].s - pos, into: pos - t };
    t += a.blocks[i].s;
  }
  return { i: a.blocks.length, left: 0, into: 0 };
}
/** Voix (synthèse du téléphone, hors ligne) : seulement si les sons et les annonces sont activés. */
/** gym : la voix de la muscu a son propre réglage (js/restbig.ts). */
export function say(txt, gym = false) {
  // voix coupée ou absente : le lecteur d'écran dit le bloc à sa place (un appareil muet changeait d'exercice sans un mot)
  const mute = () => { if (!gym) srSay(txt); };
  if (!S.settings.sound || (!gym && S.settings.voice === false)) return mute();
  try {
    const sp = window.speechSynthesis;
    if (!sp || typeof SpeechSynthesisUtterance !== 'function') return mute();
    sp.cancel();
    const u = new SpeechSynthesisUtterance(txt);
    u.lang = LOC(); u.rate = 1.05;
    // v0.10.239 : une voix du téléphone seulement. Certaines voix de navigateur passent par internet : dans ce cas, on se tait
    const all = sp.getVoices?.() || [], mine = all.filter((v) => v.lang?.slice(0, 2).toLowerCase() === LOC().slice(0, 2));
    if (all.length) { const v = mine.find((x) => x.localService && x.default) || mine.find((x) => x.localService); if (!v) return mute(); u.voice = v; }
    sp.speak(u);
  } catch (e) { /* pas de voix */ }
}
export function cdAnnounce(a, i) {
  const b = a.blocks[i];
  if (!b) return;
  beep(1000, 0.18); setTimeout(() => beep(1300, 0.3), 200); buzz([180, 90, 180]);
  say(`${tr(b.l)}, ${sayDur(b.s)}. ${b.i ? tr(EFFORT[b.i].name) : ''}`);
}
export const cdGo = () => {
  const a = S.active;
  if (!a || a.run || mamaStop()) return;
  // v0.10.148 : la séance compte le jour où le chrono démarre (intro ouverte avant minuit)
  a.date = dk(); a.start = Date.now();
  a.run = { t0: Date.now(), paused: 0, pause: null, skip: 0 }; a.seen = Date.now();
  CD.bi = 0; CD.beep = null; CD.min1 = null;
  cdAnnounce(a, 0);
  const act = trackOf(a.track).act; if (S.settings.gps && gpsAble(act)) gpsStart(act);
  save(); render();
};
export function cdPause() {
  const a = S.active;
  if (!a?.run || a.ended) return;
  if (a.run.pause && mamaStop()) return;   // v0.10.275 : un signe d'alerte a mis la séance en pause : pas de reprise sans réponse
  if (a.run.pause) { a.run.paused += Date.now() - a.run.pause; a.run.pause = null; say(tr('C\'est reparti')); }
  else { a.run.pause = Date.now(); say(tr('Pause')); }
  buzz(10); save(); render();
}
export function cdSkip() {
  const a = S.active;
  if (!a?.run || a.ended || a.run.pause) return;
  const was = a.run.skip || 0, now = was + cdAt(a, cdPos(a)).left + 0.01;   // v0.10.116 : séance commencée avant ce champ
  a.run.skip = now;
  save(); cardioTick();
  toast(tr('Bloc passé'), () => cdUnskip(a.id, was, now));
}
/** v0.10.309 · « Bloc suivant » est à côté de « Pause » : touché par erreur au milieu de 30 min de course, le bloc était perdu et le palier avec. On y revient, le chrono n'a pas bougé. */
export function cdUnskip(id: string, was: number, now: number) {
  const a = S.active; if (a?.id !== id || !a.run || a.run.skip !== now) return;
  a.run.skip = was;
  if (a.ended) { a.run.paused += Date.now() - a.run.pause; a.run.pause = null; a.ended = false; a.early = false; a.feel = null; keepAwake(true); }   // c'était le dernier bloc : la séance s'était finie
  CD.bi = null; save(); render();
}
/** Séance complète : tout l'effort fait (le retour au calme peut être écourté), sans avoir sauté l'essentiel. */
export function cdFull(a) {
  const total = blocksSec(a.blocks), cool = a.blocks.at(-1)?.k === 'cool' ? a.blocks.at(-1).s : 0, work = total - cool;
  return cdPos(a) >= work - 5 && cdRaw(a) >= 0.8 * work;
}
/** Fin de séance : au bout des blocs, ou plus tôt (early) depuis Quitter. */
export function cdStop(early) {
  const a = S.active;
  if (!a || a.ended) return;
  delete a.late;
  if (a.run && !a.run.pause) {
    // v0.9.69 : fin vue en retard (écran verrouillé, app fermée) : le chrono s'arrête au moment où les blocs se sont finis
    const endAt = a.run.t0 + a.run.paused + Math.max(0, blocksSec(a.blocks) - (a.run.skip || 0)) * 1000;
    // v0.10.288 : app fermée bien avant la fin et rouverte longtemps après : personne ne sait si la séance a été finie, l'écran de fin le demande
    if (!early && a.seen && endAt - a.seen > 5 * 60e3 && Date.now() - endAt > 10 * 60e3) a.late = a.seen;
    a.run.pause = early ? Date.now() : Math.min(Date.now(), endAt);
  }
  gpsStop();
  if (a.km) a.km = Math.round(a.km * 100) / 100;
  a.ended = true; a.early = !!early || !a.run; UI.mini = null;
  if (!early) { buzz([60, 60, 60, 60, 160]); beep(880, 0.12); setTimeout(() => beep(1175, 0.12), 130); setTimeout(() => beep(1568, 0.3), 260); say(tr('Séance terminée. Bravo !')); }
  save(); render(true);
}
/** Secondes faites au dernier passage dans l'app. */
const lateSec = (a) => Math.max(0, (a.late - a.run.t0 - a.run.paused) / 1000);
/** v0.10.288 · « J'ai arrêté là » : la séance s'arrête au dernier passage dans l'app. */
export function cdCut() { const a = S.active; if (!a?.ended || !a.late || !a.run) return; Object.assign(a.run, { pause: Math.max(a.run.t0 + a.run.paused, a.late) }); delete a.late; a.early = true; a.feel = null; save(); render(true); }
/** v0.10.288 · « Terminer maintenant » touché par erreur : on repart là où on s'est arrêté, sans compter le temps passé ici. */
export const cdCanGoOn = (a) => !!a?.ended && !!a.early && !!a.run?.pause && cdPos(a) < blocksSec(a.blocks) - 5;
export function cdResume() {
  const a = S.active; if (!cdCanGoOn(a) || mamaStop()) return;
  a.run.paused += Date.now() - a.run.pause; a.run.pause = null; a.seen = Date.now();
  a.ended = false; a.early = false; a.feel = null; delete a.late; CD.bi = null; keepAwake(true); save(); render(true);
}
/** Appelé 4 fois par seconde (ui.ts) : met à jour le chrono sans redessiner, et annonce chaque nouveau bloc. */
export function cardioTick() {
  const a = S.active;
  if (!a || a.kind !== 'cardio' || !a.run || a.ended) return;
  const pos = cdPos(a), at = cdAt(a, pos);
  if (at.i >= a.blocks.length) { cdStop(false); return; }
  if (Date.now() - (a.seen || 0) > 60000) { a.seen = Date.now(); save(); }   // dernier passage dans l'app (cdStop)
  if (CD.bi !== at.i) {
    const first = CD.bi == null;   // on revient sur l'app : on reprend sans annoncer
    CD.bi = at.i; CD.beep = null; CD.min1 = null;
    if (!first && !a.run.pause) cdAnnounce(a, at.i);
    if (inSess()) render();
    return;
  }
  if (a.run.pause) return;
  const left = Math.ceil(at.left), b = a.blocks[at.i];
  if (left <= 3 && left >= 1 && left !== CD.beep) { CD.beep = left; beep(660, 0.08, 0.15); buzz(12); }
  if (b.s >= 300 && left === 60 && CD.min1 !== at.i) { CD.min1 = at.i; say(tr('Encore une minute')); }
  const el = (id) => document.getElementById?.(id);
  const t = el('cd-time'); if (t) t.textContent = fmtDur(left);
  el('cd-ring')?.style.setProperty('--p', Math.min(1, at.into / b.s).toFixed(3));
  const total = blocksSec(a.blocks), mk = el('cd-mark'); if (mk) mk.style.left = `${Math.min(100, (pos / total) * 100).toFixed(2)}%`;
  const l = el('cd-left'); if (l) l.textContent = fmtDur(total - pos);
  miniCd();
  const act = trackOf(a.track).act;
  if (S.settings.gps && GPS.id == null && GPS.state !== 'denied' && gpsAble(act)) gpsStart(act);   // app rouverte en pleine sortie
  const g = el('cd-gps'); if (g) { const x = gpsTxt(a, act); if (g.textContent !== x) g.textContent = x; }
}
// L'app passe en arrière-plan pendant un bloc : notification (avec vibration) à chaque changement de bloc.
// v0.10.164 : tous les changements restants (avant : seulement le suivant), et au retour on reprend sans annoncer un bloc déjà commencé
export let cdBg = [];
if (typeof document.addEventListener === 'function') document.addEventListener('visibilitychange', () => {
  for (const t of cdBg) clearTimeout(t);
  cdBg = [];
  const a = S.active;
  if (document.visibilityState === 'visible' || a?.kind !== 'cardio' || !a.run || a.ended) return;
  a.seen = Date.now(); save();
  CD.bi = null;
  if (a.run.pause || !Array.isArray(a.blocks)) return;
  if (!S.settings.notif || !('Notification' in window) || Notification.permission !== 'granted') return;
  const at = cdAt(a, cdPos(a));
  let wait = at.left;
  const later = [];
  for (let i = at.i + 1; i <= a.blocks.length && i <= at.i + 60; i++) {
    const nb = a.blocks[i], ms = Math.max(0, wait * 1000);
    if (natif) later.push({ ms, title: nb ? tr(nb.l) : tr('Séance terminée'), body: nb ? `${tr(EFFORT[nb.i]?.name || '')} · ${fmtSec(nb.s)}` : tr('Bravo ! Dis-moi comment c\'était.') });
    else cdBg.push(setTimeout(() => navigator.serviceWorker?.ready.then((reg) => reg.showNotification(nb ? tr(nb.l) : tr('Séance terminée'), {
      body: nb ? `${tr(EFFORT[nb.i]?.name || '')} · ${fmtSec(nb.s)}` : tr('Bravo ! Dis-moi comment c\'était.'), tag: 'forme-cardio', renotify: true,
      vibrate: [200, 100, 200], icon: 'icons/app-192.png', badge: 'icons/app-192.png' })).catch(() => {}), ms));
    if (nb) wait += nb.s;
  }
  if (later.length) natNotify(later);
});

/* ---------- Affichage ---------- */
/** La séance en un ruban : un segment par bloc, coloré selon l'intensité (et un repère pendant la séance). */
export function timelineHTML(blocks, pos = null) {
  const tot = blocksSec(blocks) || 1;
  return `<div class="cd-line" aria-hidden="true">${blocks.map((b) => `<i class="e${b.i}" style="flex-grow:${b.s}"></i>`).join('')}${pos != null ? `<b class="cd-mark" id="cd-mark" style="left:${Math.min(100, (pos / tot) * 100).toFixed(2)}%"></b>` : ''}</div>`;
}
/** Le palier en 3 lignes : échauffement, corps de séance, retour au calme. */
export function stageRows(key, stage) {
  const T = trackOf(key), s = T.stages[clampStage(key, stage)], I = intensities(T);
  const row = (when, what, dur, i) => `<div class="cd-row"><i class="cd-dot e${i}"></i><span class="grow"><b>${esc(tr(what))}</b><small>${esc(when)}</small></span><span class="cd-dur">${dur}</span></div>`;
  return [T.warm ? row(tr('Échauffement'), T.L.warm, `${T.warm} min`, I.warm) : '',
    s.m ? row(`${tr(EFFORT[I.main].name)} · ${lc(tr(EFFORT[I.main].talk).replace('.', ''))}`, T.L.main, `${s.m} min`, I.main)
      : row(tr('{n} fois, puis {w} {d} entre deux', { n: s.r, w: lc(tr(T.L.off)), d: fmtSec(s.off) }), `${tr(T.L.on)} · ${tr(EFFORT[I.on].name).toLowerCase()}`, `${s.r} × ${fmtSec(s.on)}`, I.on),
    T.cool ? row(tr('Retour au calme'), T.L.cool, `${T.cool} min`, 0) : ''].join('');
}
export const effortLegend = (blocks) => `<div class="cd-legend">${EFFORT.map((e, i) => !blocks.some((b) => b.i === i) ? '' : `<div><i class="cd-dot e${i}"></i><b>${tr(e.name)}</b><span>${tr(e.talk)}${hrTxt(i) ? ` ${hrTxt(i)}` : ''}</span></div>`).join('')}</div>`;
const act_ = (a) => trackOf(a.track).act;
/* v0.10.213 · Fréquence cardiaque : un repère en plus du souffle, pour qui a une montre.
   Maximum estimé 208 − 0,7 × âge (Tanaka et coll., 2001, à une dizaine de battements près) ; modéré 64 à 76 %, intense 77 à 95 % (ACSM).
   Rien sans âge connu ni pendant la grossesse ou le post-partum : le souffle est alors le bon repère. */
export function hrZone(i: number, age = ageNow(S.settings.profile || {}), today = dk()): [number, number] | null {
  if (!(age >= 14 && age <= 100) || pregInfo(today) || postEarly(today)) return null;
  const m = 208 - 0.7 * age, z = [[0.57, 0.64], [0.64, 0.77], [0.77, 0.95]][i], r = (x) => Math.round((m * x) / 5) * 5;
  return z ? [r(z[0]), r(z[1])] : null;
}
export const hrTxt = (i: number) => { const z = hrZone(i); return z ? tr('{a} à {b} bpm.', { a: z[0], b: z[1] }) : ''; };
const hrNote = () => (hrZone(0) ? `<p class="small muted cd-hr">${tr('Battements par minute estimés d\'après ton âge, à une dizaine près. Problème de cœur ou médicament qui le ralentit : fie-toi au souffle et à ton médecin.')}</p>` : '');

const cdRoutine = (id: string, name: string, cls = '') => { const r = ROUTINES.find((x) => x.id === id); return r ? `<button class="warm-row ${cls}" data-action="mob-open" data-id="${id}">${ic('waves')}<span class="grow">${tr(name)}</span><span class="small muted">${routineMin(r)} min</span>${ic('chevR', 'chev')}</button>` : ''; };
export function cardioView() {
  const a = S.active, T = trackOf(a.track), act = CARDIO[T.act], total = blocksSec(a.blocks);
  const raw = cdRaw(a), paused = !!a.run?.pause;
  const head = sessionHead(cdSub(a.name || act.name, a), a.name || act.name, a.run && !paused && !a.ended ? `data-since="${a.run.t0 + a.run.paused}"` : '', fmtDur(raw)) + mamaAlertBar();
  if (!a.run && !a.ended) {
    const warn = act.impact && capacityOf(profileOf()).gentle;
    return `${head}<div class="card cd-card cd-intro">
      <div class="cd-act"><span class="cd-ic">${ic(act.icon)}</span><span class="grow"><b>${esc(tr(T.name))}</b><small>${esc(stageTxt(a.track, a.stage))} · ${tr('{n} min en tout', { n: Math.round(total / 60) })}</small></span></div>
      ${timelineHTML(a.blocks)}
      ${a.back ? `<div class="rec-note">${ic('history')}<span class="grow">${cdBackTxt({ ...a.back, stage: a.stage })}<button class="linkish cd-full" data-action="cd-full">${tr('Rester au palier {n}', { n: a.back.from + 1 })}</button></span></div>` : a.soft ? `<div class="rec-note">${ic('heart')}<span>${tr('Un palier plus facile, juste aujourd\'hui : ta progression ne bouge pas.')}</span></div>` : ''}
      <div class="cd-rows">${stageRows(a.track, a.stage)}</div>
      ${a.swap === 'care' && !pregInfo() && !postEarly() ? `<p class="soft-note">${ic('shield')}<span>${mamaCdTxt('care', trackOf(tplById(a.tplId)?.cardio?.track).act)}</span></p>` : pregInfo() || postEarly() ? `<p class="soft-note mama-sn">${ic('heart')}<span>${a.swap || a.again ? `${mamaCdTxt(a.swap || 'again', trackOf(tplById(a.tplId)?.cardio?.track).act)} ` : ''}${tr(a.blocks.some((b) => b.i === 2) ? 'Arrête-toi au moindre signe inhabituel.' : 'Tu dois pouvoir parler pendant l\'effort. Arrête-toi au moindre signe inhabituel.')} <button class="linkish" data-action="mama-signs">${tr(pregInfo() ? 'Quand arrêter' : 'Quand consulter')}</button></span></p>` : ''}
      ${warn ? `<div class="note warn">${tr('Sport à impact : démarre tout doucement. Une gêne aux genoux ou aux chevilles ? Passe au vélo ou à l\'elliptique.')}</div>` : ''}
      ${gpsAble(T.act) ? `<label class="switch-row cd-gps-sw"><span><b>${tr('Mesurer la distance')}</b><small>${tr('Avec le GPS, écran allumé. Le trajet n\'est ni gardé ni envoyé.')}</small></span><input type="checkbox" class="switch" data-setting="gps" ${S.settings.gps ? 'checked' : ''}></label>` : ''}
      ${['run', 'rope'].includes(T.act) ? cdRoutine('wrun', 'Avant de courir') : ''}
      <button class="primary block big with-ic" data-action="cd-go">${ic('play')}${tr('Lancer le chrono')}</button>
      <p class="small muted center cd-help">${tr(S.settings.sound && S.settings.voice !== false ? 'Un bip, une vibration et une voix annoncent chaque changement. L\'écran reste allumé.' : 'Un bip et une vibration annoncent chaque changement. L\'écran reste allumé.')}</p>
      ${T.cue && !pregInfo() ? `<div class="note ex-note">${esc(tr(T.cue))}</div>` : ''}
      ${effortLegend(a.blocks)}
      ${hrNote()}
    </div>`;
  }
  if (a.ended) {
    const frac = total ? Math.min(1, raw / total) : 0, did = cdDid(a, raw, frac), kc = Math.round(blocksKcal(did.blocks, T.act, weightStatus().now || 70) * did.frac);
    const feel = [['easy', 'up', 'Facile', 'J\'aurais pu en faire plus'], ['ok', 'check', 'Bien', 'Dur, mais j\'ai tenu'], ['hard', 'x', 'Trop dur', 'J\'ai dû ralentir ou m\'arrêter']];
    const c = tplById(a.tplId)?.cardio || { track: a.track, stage: a.stage };
    const full = cdFull(a), nx = a.feel ? nextStage({ ...c, stage: a.stage }, a.feel, full, a) : null;
    return `${head}<div class="card cd-card cd-end">
      <div class="cd-say">${lumi(full ? 'cheer' : 'happy', 60, 'bob')}<div><b>${tr(full ? 'Séance terminée !' : 'Séance arrêtée')}</b><small>${tr('{t} d\'effort', { t: fmtMin(raw) })} · ~${kc} kcal</small></div></div>
      ${a.late ? `<div class="rec-note" style="margin-bottom:14px">${ic('history')}<span class="grow">${tr('L\'app était fermée à la fin. Dernier passage à {t} de séance.', { t: fmtMin(lateSec(a)) })}<button class="linkish cd-full" data-action="cd-cut">${tr('J\'ai arrêté là')}</button></span></div>` : ''}
      <h2>${tr('Comment c\'était ?')}</h2>
      <div class="cd-feel">${feel.map(([k, i, n, sub]) => `<button class="${a.feel === k ? 'on' : ''} f-${k}" data-action="cd-feel" data-f="${k}">${ic(i)}<b>${tr(n)}</b><small>${tr(sub)}</small></button>`).join('')}</div>
      ${nx ? `<p class="small cd-next-txt">${ic(nx.kind === 'up' ? 'up' : 'history')}<span>${esc(nextStageTxt(a.track, nx))}</span></p>` : `<p class="small muted">${tr(!full ? 'Arrêtée avant la fin : dis comment c\'était, on s\'adapte.' : 'Ta réponse règle le palier de la prochaine fois.')}</p>`}
      ${act.km ? `<label class="field cd-km"><span>${tr('Distance (facultatif)')}</span><input id="cd-km" type="number" inputmode="decimal" step="0.1" min="0" max="300" placeholder="${DU()}" value="${a.km != null ? distV(a.km) : ''}"></label>` : ''}
      <button class="primary block big" data-action="finish" ${a.feel ? '' : 'disabled'}>${tr('Valider la séance')}</button>
      ${cdCanGoOn(a) ? `<button class="plain block with-ic" data-action="cd-again">${ic('play')}${tr('Reprendre la séance')}</button>` : ''}
    </div>`;
  }
  const pos = cdPos(a), at = cdAt(a, pos), b = a.blocks[Math.min(at.i, a.blocks.length - 1)], nb = a.blocks[at.i + 1];
  if (CD.bi == null) CD.bi = at.i;   // v0.10.116 : seulement au premier affichage ; un rendu juste après un changement de bloc ne coupe plus son bip ni l'annonce
  return `${head}<div class="card cd-card cd-run e${b.i} ${paused ? 'paused' : ''}">
    <div class="row between"><span class="sub">${tr('Bloc {a} / {b}', { a: at.i + 1, b: a.blocks.length })}</span><span class="pill cd-pill e${b.i}">${tr(EFFORT[b.i].name)}</span></div>
    <h2 class="cd-label">${esc(tr(b.l))}</h2>
    <div class="cd-ring" id="cd-ring" style="--p:${Math.min(1, at.into / b.s).toFixed(3)}"><div><span class="cd-time" id="cd-time">${fmtDur(Math.ceil(at.left))}</span><small>${tr(paused ? 'en pause' : 'dans ce bloc')}</small></div></div>
    <p class="cd-talk">${tr(EFFORT[b.i].talk)}${hrTxt(b.i) ? ` <span>${hrTxt(b.i)}</span>` : ''}</p>
    ${S.settings.gps && gpsAble(act_(a)) ? `<p class="cd-gps" id="cd-gps">${gpsTxt(a, act_(a))}</p>` : ''}
    <div class="cd-next">${nb ? `${tr('Ensuite :')} <b>${esc(tr(nb.l))}</b> · ${fmtSec(nb.s)}` : `<b>${tr('Dernier bloc !')}</b>`}</div>
    ${timelineHTML(a.blocks, pos)}
    <div class="row between small muted cd-tot"><span>${esc(stageTxt(a.track, a.stage))}</span><span>${tr('reste {t}', { t: `<b id="cd-left">${fmtDur(total - pos)}</b>` })}</span></div>
    <div class="cd-ctrl"><button class="${paused ? 'primary' : 'tinted'} big with-ic" data-action="cd-pause">${paused ? `${ic('play')}${tr('Reprendre')}` : `${ic('pause')}${tr('Pause')}`}</button>
      <button class="plain with-ic" data-action="cd-skip" ${paused ? 'disabled' : ''}>${ic('skip')}${tr('Bloc suivant')}</button></div>
  </div>`;
}

/** Enregistre la séance cardio : palier suivant pour toutes les séances du même parcours, puis le récap. */
export function finishCardio() {
  const a = S.active, T = trackOf(a.track);
  const streakBefore = streak().n, badgesBefore = earnedBadges();
  const total = blocksSec(a.blocks), raw = Math.round(Math.min(cdRaw(a), total)),   // v0.9.69 : jamais plus long que la séance prévue
    frac = total ? Math.min(1, raw / total) : 0;
  const full = cdFull(a), bodyKg = weightStatus().now || 70;
  const did = cdDid(a, raw, frac), kcal = Math.round(blocksKcal(did.blocks, T.act, bodyKg) * did.frac);
  const c = (!a.again && tplById(a.tplId)?.cardio) || { track: a.track, stage: a.stage, ok: 0, bad: 0 };
  const nx = nextStage({ ...c, stage: a.stage }, a.feel || 'ok', full, a);
  // v0.10.245 : une séance faite à un palier plus bas ne fait pas reculer les autres ; une reprise, elle, vaut pour tout le parcours
  // retour à la course après une naissance : tous ses parcours repartent du début, une fois la séance faite
  if (a.again) for (const t of S.templates) if (t.cardio && trackOf(t.cardio.track).act === T.act) t.cardio = { track: a.track, stage: nx.stage, ok: nx.ok, bad: nx.bad, ...(t.cardio.track === a.track && t.cardio.top != null ? { top: t.cardio.top } : {}) };
  if (nx.kind !== 'keep' && !a.again) for (const t of S.templates) if (t.cardio?.track === a.track && (a.back || t.id === a.tplId || clampStage(a.track, t.cardio.stage) === a.stage)) Object.assign(t.cardio, { stage: Math.min(nx.stage, t.cardio.top ?? Infinity), ok: nx.ok, bad: nx.bad });
  const km = a.km > 0 ? Math.round(a.km * 100) / 100 : null;   // v0.10.61 : 2 décimales, sinon 3,1 mi saisis revenaient en 3,11
  S.sessions.push({ id: a.id, tplId: a.tplId, name: a.name, date: a.date, end: Math.min(Date.now(), a.run?.pause || Date.now()), duration: raw, results: [],
    cardio: { track: a.track, act: T.act, stage: a.stage, n: T.stages.length, feel: a.feel || 'ok', full, kcal, km, ...effortMin(did.blocks, did.frac), next: nx.kind, up: nx.kind === 'up' } });
  if (a.recov && full && S.care?.after > 0) S.care.after--;   // une séance de reprise de moins, comme en muscu
  S.active = null;
  stopTimer(); keepAwake(false);
  save();
  const badges = earnedBadges().filter((id) => !badgesBefore.includes(id));
  UI.summary = { id: a.id, kind: 'cardio', name: a.name, track: a.track, stage: a.stage, duration: raw, kcal, km, feel: a.feel, full, nx,
    badges, results: [], changes: [], records: [], strength: [], next: cdName(nextTemplate()) };
  onlineAfterSession(S.sessions[S.sessions.length - 1]);
  { buzz([40, 50, 80]); beep(784, 0.1, 0.18); setTimeout(() => beep(1047, 0.22, 0.18), 120); }
  render(true, 'zoom');
  hideToast();   // « Bloc passé · Annuler » ne sert plus à rien ici
  setTimeout(() => { streakAfter(streakBefore); checkChallenges(); }, 650);
}

/** Allure de course ou de marche (min/km), vitesse à vélo. */
export function paceTxt(act, sec, km) {
  if (!km || !sec) return '';
  const d = DU() === 'mi' ? km / MI : km;   // v0.10.61 : allure par mile, vitesse en mph
  if (act === 'bike') return `${kg(round1(d / (sec / 3600)))} ${DU() === 'mi' ? 'mph' : 'km/h'}`;
  // v0.10.148 : arrondi d'abord (2:59,6 donnait « 2:60 »)
  const p = Math.round(sec / d);
  return `${Math.floor(p / 60)}:${z2(p % 60)} /${DU()}`;
}
export function cardioSummaryView(s, first) {
  const T = trackOf(s.track), n = T.stages.length, nx = s.nx;
  const say = tr(nx.kind === 'up' ? 'Palier validé : tu progresses !' : nx.kind === 'top' ? 'Tout en haut du parcours. Respect.' : nx.kind === 'cap' ? 'Toute la durée prévue, tenue. Bravo !' : s.full ? 'Séance faite. Bien joué !' : 'Chaque minute compte. À la prochaine !');
  // seuls les nombres entiers défilent à l'arrivée (« 2,1 » km reste tel quel)
  const tile = (val, unit, label, cls = '', i = 0) => `<div class="stat ${cls}" style="--d:${i * 90}ms"><b><span ${first && Number.isInteger(val) ? 'data-from="0"' : ''}>${val}</span><small>${unit}</small></b><span>${label}</span></div>`;
  const pace = paceTxt(T.act, s.duration, s.km);
  const hm = heartMinutes(), room = nx.kind === 'cap' && S.templates.some((t) => t.cardio?.track === s.track && (t.cardio.top ?? 99) > nx.stage);   // « Mon rythme » vient de donner plus de temps
  return `${first ? `<div class="sum-confetti" aria-hidden="true">${confettiHTML(['#ff5d73', '#2bb5dc', '#ffd60a', '#34c759', '#ff9500', '#ffffff'], 30)}</div>` : ''}
    <div class="card hero sum-hero" style="text-align:center">
      <div class="sum-glow"></div>
      <div class="sum-say">${lumi(['up', 'top', 'cap'].includes(nx.kind) ? 'cheer' : 'happy', 54, 'bob')}<div class="sum-bubble">${say}</div></div>
      ${glassSlot('sum', 'sum-obj', 'data-spin="9"')}
      <div class="hero-title ${tr(s.name).length > 12 ? 'long' : ''}" style="margin-top:10px">${esc(tr(s.name))}</div>
      <div class="sub">${tr('séance terminée · prochaine : {n}', { n: esc(tr(s.next || '–')) })}</div>
    </div>
    <div class="card sum-stats">
      <div class="stats three">
        ${tile(Math.max(1, Math.round(s.duration / 60)), 'min', tr('d\'effort'), '', 0)}
        ${tile(s.kcal, 'kcal', tr('brûlées'), 'good', 1)}
        ${s.km ? tile(kg(distV(s.km)), DU(), pace ? `<i class="pace">${pace}</i>` : tr('distance'), '', 2) : tile(s.stage + 1, `/${n}`, tr('palier'), '', 2)}
      </div>
      <p class="small muted center sum-fun">${tr('Déjà compté dans ton objectif de calories : rien à noter dans Nutrition.')}</p>
    </div>
    ${badgesWonHTML(s)}
    ${sumSocial()}
    <div class="card"><h2 style="margin-bottom:8px">${tr('Ton parcours')}</h2>
      <div class="cd-stages">${T.stages.map((_, i) => `<i class="${i < nx.stage ? 'done' : i === nx.stage ? 'now' : ''}"></i>`).join('')}</div>
      <div class="list-item stagger" style="--d:400ms"><span class="grow"><b>${esc(tr(T.name))}</b><br><span class="small muted">${esc(s.moved || (room ? tr('La prochaine fois : {t}', { t: stageTxt(s.track, nx.stage) }) : nextStageTxt(s.track, nx)))}</span></span>${nx.kind === 'up' ? `<span class="pill green">${ic('up')}${tr('palier {n}', { n: nx.stage + 1 })}</span>` : ''}</div>
      ${s.moved || room ? '' : nx.kind === 'cap' && formeProg() ? `<button class="tinted block" data-action="rhythm-open" style="margin-top:10px">${tr('Mon rythme')}</button>` : nx.kind === 'top' && s.track === 'run0' ? `<button class="tinted block with-ic" data-action="cd-on" style="margin-top:10px">${tr('Passer à la suite')}${runMine('run') ? '' : plusTag()}${ic('chevR')}</button>` : ''}
    </div>
    <div class="card"><div class="row between" style="margin-bottom:8px"><h2>${tr('Cœur en forme')}</h2><span class="small muted">${tr('7 derniers jours')}</span></div>
      ${heartBar(hm)}</div>
    ${sumActs(['run', 'rope'].includes(T.act) ? 'crun' : '')}
    ${backupEnd() ? backupCard() : ''}
    <div class="sum-actions"><button class="tinted with-ic" data-action="session-share" data-id="${summarySession()?.id || ''}">${ic('share')}${tr('Partager')}</button>
      <button class="primary big grow" data-action="summary-close">${tr('Terminer')}</button></div>`;
}

/* ---------- Cœur en forme : le repère de l'OMS ----------
   150 minutes d'effort soutenu par semaine (ou 75 d'intense) : une minute intense compte double.
   Comptent les séances cardio (blocs soutenus et intenses) et les sports notés dans Nutrition (sauf yoga et travaux). */
export function heartMinutes(from = addDays(dk(), -6), to = dk()) {
  let m = 0;
  for (const s of S.sessions) if (s.cardio && s.date >= from && s.date <= to) m += (s.cardio.mod || 0) + 2 * (s.cardio.vig || 0);
  for (const [d, list] of Object.entries<any>(S.activities || {})) {
    if (d < from || d > to || !Array.isArray(list)) continue;
    for (const x of list) if (!softAct(x)) m += (x.min || 0) * (x.int === 'hard' ? 2 : 1);
  }
  return Math.round(m);
}
/** v0.10.234 · pas un effort soutenu (moins de 3 MET) : yoga, jardinage, et les activités guidées tranquilles (étirements, circuit assis). */
export const softAct = (x) => ['yoga', 'work'].includes(x.sport) || ['sk-toes', 'chair', 'balance'].includes(x.circ);
/** Meilleure semaine glissante (pour le badge) : chaque jour d'effort sert de fin de fenêtre. */
export function bestHeartWeek() {
  const days = new Set<any>([...S.sessions.filter((s) => s.cardio).map((s) => s.date), ...Object.keys(S.activities || {})]);
  let best = 0;
  for (const d of days) best = Math.max(best, heartMinutes(addDays(d, -6), d));
  return best;
}
export const heartBar = (m) => `<div class="heart-row"><span class="heart-ic">${ic('heart')}</span><span class="grow"><span class="bar heart-bar"><i style="width:${Math.min(100, (m / WHO_MIN) * 100)}%"></i></span>
    <span class="small muted">${m >= WHO_MIN ? tr('<b class="up">{m} min</b> : repère de l\'OMS atteint ({w} min d\'effort soutenu par semaine)', { m, w: WHO_MIN }) : tr('<b>{m} / {w} min</b> d\'effort soutenu · le repère de l\'OMS pour le cœur', { m, w: WHO_MIN })}</span></span></div>`;
/** Carte du cardio dans Progrès › Activité : la semaine, les parcours en cours, le mois. */
export function cardioCard() {
  const tracks = [...new Map<any, any>(S.templates.filter((t) => t.cardio).map((t) => [t.cardio.track, t.cardio])).values()];
  const ms = `${dk().slice(0, 7)}-01`, month = S.sessions.filter((s) => s.cardio && s.date >= ms);
  if (!tracks.length && !S.sessions.some((s) => s.cardio) && !Object.values<any>(S.activities || {}).some((l) => l?.length)) return '';
  // v0.10.217 : les sorties libres du mois comptent avec les séances de cardio (v0.10.288 : une course ou un vélo notés à la main aussi)
  const outs = Object.entries<any>(S.activities || {}).filter(([d, l]) => d >= ms && Array.isArray(l)).flatMap(([, l]) => l.filter((a) => a?.out || CARDIO[a?.sport])), nM = month.length + outs.length;
  const min = Math.round(month.reduce((t, s) => t + (s.duration || 0), 0) / 60) + outs.reduce((t, a) => t + (+a.min || 0), 0), km = cardioKm(ms);   // v0.10.61 : pas d'arrondi avant conversion (4,97 mi au lieu de 5)
  const hm = heartMinutes(), bar = halted() && hm < WHO_MIN ? '' : heartBar(hm);   // v0.10.280 : malade, en pause, au repos après une naissance : pas de « 0 / 150 min »
  if (!bar && !tracks.length && !nM) return '';
  return `<div class="card">
    <div class="row between" style="margin-bottom:10px"><h2>${tr('Cardio')}</h2><span class="small muted">${tr('7 derniers jours')}</span></div>
    ${bar}
    ${tracks.map((c) => { const T = trackOf(c.track), n = T.stages.length, s = clampStage(c.track, c.stage); return `<div class="cd-track"><span class="cd-ic sm">${ic(CARDIO[T.act].icon)}</span>
      <span class="grow"><b>${esc(tr(T.name))}</b><span class="bar"><i style="width:${Math.round(((s + 1) / n) * 100)}%"></i></span><small>${tr('palier {a} / {b}', { a: s + 1, b: n })} · ${esc(stageTxt(c.track, s))}</small></span></div>`; }).join('')}
    ${nM ? `<p class="small muted center" style="margin-top:10px">${tr(nM > 1 ? 'Ce mois-ci : {n} séances de cardio' : 'Ce mois-ci : {n} séance de cardio', { n: nM })} · ${fmtMin(min * 60)}${km ? ` · ${distT(km)}` : ''}</p>` : ''}
  </div>`;
}

/* ---------- Édition d'une séance cardio (Profil › Programme) ---------- */
export function editCardioView(t) {
  const c = t.cardio, T = trackOf(c.track), n = T.stages.length, s = clampStage(c.track, c.stage);
  const acts = Object.entries<any>(CARDIO), types = Object.keys(TRACKS).filter((k) => TRACKS[k].act === T.act);
  return `
  <div class="section-label">${tr('Activité')}</div>
  <div class="card">
    <div class="cd-acts">${acts.map(([k, a]) => `<button class="${T.act === k ? 'on' : ''}" data-action="cd-act" data-v="${k}">${ic(a.icon)}<span>${esc(tr(a.name))}</span></button>`).join('')}</div>
    ${types.length > 1 ? `<div class="seg mini portion-mode cd-type" role="group" aria-label="${tr('Type de séance')}">${types.map((k) => `<button class="${k === c.track ? 'on' : ''}" data-action="cd-track" data-v="${k}">${esc(tr(TRACKS[k].type === 'endu' ? 'Endurance' : k === 'run0' ? 'De zéro' : 'Fractionné'))}${RUN_PLUS.includes(k) && !runMine(k, t) ? plusDot() : ''}</button>`).join('')}</div>` : ''}
    <p class="small muted" style="margin-top:8px">${esc(tr(T.cue))}</p>
  </div>
  <div class="section-label">${tr('Palier')}</div>
  <div class="card">
    <div class="cd-stepper"><button class="icon" data-action="cd-stage" data-d="-1" ${s ? '' : 'disabled'} aria-label="${tr('Palier plus facile')}">${ic('minus')}</button>
      <span class="grow center"><b>${tr('Palier {a} / {b}', { a: s + 1, b: n })}</b><small>${esc(stageTxt(c.track, s))} · ${stageMinutes(c.track, s)} min</small></span>
      <button class="icon" data-action="cd-stage" data-d="1" ${s < n - 1 ? '' : 'disabled'} aria-label="${tr('Palier plus dur')}">${ic('plus')}</button></div>
    ${timelineHTML(trackBlocks(c.track, s))}
    <div class="cd-rows">${stageRows(c.track, s)}</div>
    <p class="small muted" style="margin-top:8px">${tr('L\'app monte d\'un palier après 2 séances « Bien » (ou une « Facile »), et le refait si c\'était trop dur. Change-le ici si besoin.')}</p>
  </div>
  <div class="section-label">${tr('Nom et place dans le programme')}</div>
  ${tplCard(t)}
  <button class="plain block danger-text" data-action="t-del">${tr('Supprimer cette séance')}</button>`;
}
/** Un vrai fractionné : « quelques mots seulement ». */
const isHard = (key) => intensities(trackOf(key)).on === 2;
/** Effort d'affilée le plus long d'un palier, en minutes. */
const longest = (key, n) => { const s = trackOf(key).stages[clampStage(key, n)]; return s.m || s.on / 60; };
/** v0.10.288 · Où commencer sur un autre parcours. Avant, c'était toujours la même place en proportion : 30 min de marche donnaient 35 min de course,
    et la fin de « De zéro à 30 min » donnait 60 min de course ou le fractionné le plus dur.
    Nouveau sport à impacts : le même départ que le programme. De « De zéro » à « Endurance » (ou l'inverse) : la même durée d'affilée. Premier fractionné : au plus le départ du programme, et le premier palier après « De zéro ».
    Sinon, une séance de même durée que celle qu'on quitte. */
export function placeOn(c, key, p = profileOf()) {
  const from = trackOf(c.track), to = trackOf(key), n = clampStage(c.track, c.stage), at = Math.round((from.stages.length > 1 ? n / (from.stages.length - 1) : 0) * (to.stages.length - 1));
  if (CARDIO[to.act].impact && from.act !== to.act) { const s = startStage(key, Math.min(2, Math.max(0, p.cardioLv ?? 0)), p); return key === 'run' ? Math.min(2, s) : key === 'run-int' ? 0 : s; }   // jamais plus de 30 min pour une première course
  if (isHard(key) && !isHard(c.track)) return c.track === 'run0' ? 0 : Math.min(at, startStage(key, 2, p));
  if (c.track !== key && from.act === to.act && [c.track, key].includes('run0')) { const max = longest(c.track, n); return Math.max(0, to.stages.reduce((k, _, i) => (longest(key, i) <= max ? i : k), 0)); }
  return asLong({ track: c.track, stage: n }, key, 999).stage;
}
/** Le palier de la dernière séance faite sur ce parcours (cdBack l'allège après une coupure), ou null. Plus de six semaines : jamais au-dessus du départ d'un nouveau parcours. La durée choisie par séance reste la limite. */
const lastOn = (key, at, top) => { const s: any = [...S.sessions].reverse().find((x) => x.cardio?.track === key); return s ? Math.min(clampStage(key, s.cardio.stage + (s.cardio.up ? 1 : s.cardio.next === 'down' ? -1 : 0)), daysBetween(s.date, dk()) > 42 ? at : Math.max(at, top)) : null; };
/** v0.10.288 · Le parcours proposé pour une activité : celui qu'on vient de quitter, sinon le même type (« De zéro » et la corde ne sont pas du fractionné intense ; pas de fractionné non plus, sauf la marche, quand on ménage ses articulations).
    La course commence « de zéro » pour qui n'en a pas fait ici depuis douze semaines. */
export function trackFor(act, t) {
  const key = trackWant(act, t); return runOpen(key, t) ? key : runOpen(act, t) ? act : 'run0';
}
/** v0.10.325 · la course après « De zéro à 30 min » est dans Stedy+. Le programme de départ, lui, reste entier : il peut contenir ces parcours. */
export const RUN_PLUS = ['run', 'run-int'];
/** Déjà à la personne : dans son programme, quitté à l'instant sur cette séance, ou couru un jour, même il y a longtemps (après une naissance, l'app ramène elle-même « de zéro » : le retour ne se paie pas). Qui a le fractionné a l'endurance. */
export const runMine = (key, t: any = null): boolean => S.templates.some((x) => x.cardio?.track === key) || !!UI.cdWas?.[t?.id]?.[key] || S.sessions.some((s) => s.cardio?.track === key) || (key === 'run' && runMine('run-int', t));
export const runOpen = (key, t: any = null) => !RUN_PLUS.includes(key) || plusOn() || runMine(key, t);
function trackWant(act, t) {
  const was = Object.keys(UI.cdWas?.[t.id] || {}).find((k) => TRACKS[k]?.act === act); if (was) return was;
  const ran = act === 'run' && (S.templates.some((x) => x !== t && ['run', 'run-int'].includes(x.cardio?.track)) || S.sessions.some((s) => s.date >= addDays(dk(), -84) && ['run', 'run-int'].includes(s.cardio?.track)));
  if (act === 'run' && !ran) return 'run0';
  const int = isHard(t.cardio.track) && (act === 'walk' || !capacityOf(profileOf()).gentle); return int && TRACKS[`${act}-int`] ? `${act}-int` : act;
}
/** Change le parcours d'une séance. Revenir au précédent, dans la même visite, rend le palier qu'on avait. */
export function setTrack(t, key) {
  const c = t.cardio, from = trackOf(c.track), to = trackOf(key), oldName = from.name, mem = ((UI.cdWas ||= {})[t.id] ||= {}), was = mem[key], p = profileOf(), lim = topStage(key, p),
    pl = placeOn(Object.values(mem)[0] || c, key, p), at = lastOn(key, pl, t.own ? 99 : lim) ?? pl;   // essayer « Fractionné » puis « Endurance » part du palier d'origine, pas de l'essai
  mem[c.track] = { ...c };
  // le temps choisi par séance limite aussi une séance dont on a changé l'activité (sauf créée à la main)
  Object.assign(c, { track: key, stage: at, ok: 0, bad: 0, top: t.own ? undefined : Math.max(lim, at), hi: undefined });   // hi (plan.ts) : le palier d'avant des séances raccourcies, celui de l'autre parcours
  const same = sameTrack(key, t); if (same) Object.assign(c, same);   // v0.10.245 : déjà un palier en cours sur ce parcours, on le garde
  else if (was) Object.assign(c, was);
  if (t.name === oldName) t.name = to.name;
}
/** v0.10.288 · « De zéro à 30 min » est fini : toutes ces séances passent à la course d'endurance, à la même durée. Rend de quoi annuler. */
export function runOn() {
  const L = S.templates.filter((t) => t.cardio?.track === 'run0'), was = L.map((t) => ({ id: t.id, c: { ...t.cardio }, n: t.name })), p = profileOf(), at = placeOn({ track: 'run0', stage: 99 }, 'run', p);
  for (const t of L) { if (t.name === trackOf('run0').name) t.name = trackOf('run').name; t.cardio = { track: 'run', stage: at, ok: 0, bad: 0, top: t.own ? undefined : Math.max(topStage('run', p), at) }; }
  return { n: L.length, at, undo: () => { for (const w of was) { const t = tplById(w.id); if (t?.cardio?.track === 'run') { t.cardio = w.c; t.name = w.n; } } } };
}
/** Où en est la personne sur ce parcours, d'après une autre séance du programme (copie), ou null. */
export function sameTrack(key, not = null) { const c = S.templates.find((x) => x !== not && x.cardio?.track === key)?.cardio; return c ? { track: key, stage: c.stage, ok: c.ok || 0, bad: c.bad || 0, top: c.top } : null; }
