import { focusOf, focusProgram } from './focus.ts';
import { careLoad } from './care.ts';
import { mamaHold, mamaSoft } from './mama.ts';
import { nf, tr } from './i18n.ts';
import { cardioKcalAvg, cardioPlan, cardioSplit, cardioTemplate, interleave, topStage, trackOf } from './cardio.ts';
import { LIB } from './library.ts';
import { CATALOG, E, autoPick, JOINT, S, addDays, barOf, barW, capacityOf, catalogOf, daysBetween, dec, dk, equipSet, exerciseSetup, fits, fold, fromKg, groupOf, incU, lvOf, metKcalNet, norm, round1, save, setKcal, setPerWeek, uid, weekStart, weightStatus, nearLoad, alignLoads, timed, hasBench, upOk } from './core.ts';
import { cycleRedFlag } from './cycle.ts';
import { levelState } from './level.ts';
import { roundTo, longGap } from './session.ts';
import { ic } from './ui.ts';

/* Forme · plan.ts : le profil (objectif, corps, niveau, matériel, rythme) et ce qu'on en construit :
   le programme, les calories et protéines, l'objectif de poids. Utilisé au premier lancement et par
   « Refaire mon programme » dans Profil. Module ES (point d'entrée : js/app.ts). */

/* ---------- Objectifs ---------- */
// dir : sens attendu du poids (+1 monte, −1 descend, 0 stable) · kcal : écart par rapport à la dépense ·
// prot : g de protéines par kg · rate : kg par mois selon le niveau [débutant, intermédiaire, confirmé]
export const GOALS = {
  muscle: { name: 'Prendre du muscle', short: 'Muscle', icon: 'dumbbell', dir: 1, kcal: 0.1, prot: 2.0, rate: [1.0, 0.7, 0.4],
    desc: 'Tu manges un peu plus, tu montes tes charges petit à petit, tu te reposes : le muscle se construit.' },
  fat: { name: 'Perdre du gras', short: 'Perte de gras', icon: 'flame', dir: -1, kcal: -0.18, prot: 2.2, rate: [-1.6, -1.6, -1.2],
    desc: 'Tu manges un peu moins que tu ne dépenses, avec beaucoup de protéines : le gras baisse, le muscle reste.' },
  fit: { name: 'Rester en forme', short: 'Forme', icon: 'check', dir: 0, kcal: 0, prot: 1.6, rate: [0, 0, 0],
    desc: 'Entretenir muscle, force et énergie, sans compter chaque calorie.' },
  strength: { name: 'Gagner en force', short: 'Force', icon: 'up', dir: 1, kcal: 0.06, prot: 1.8, rate: [0.5, 0.3, 0.2],
    desc: 'Des séries plus courtes et plus lourdes sur les gros mouvements, des repos plus longs.' },
};
export const LEVELS = { new: { name: 'Débutant', sub: 'moins de 6 mois de muscu' }, mid: { name: 'Intermédiaire', sub: '6 mois à 2 ans' }, adv: { name: 'Confirmé', sub: 'plus de 2 ans, avec régularité' } };
/* Activité de la journée hors sport (travail, trajets) : le gros de la dépense, avant les séances.
   pal : multiplie le métabolisme de base. Repères FAO/OMS : 1,4 assis la plupart du temps, 1,55 debout, 1,75 physique. */
export const DAILY = { sit: { name: 'Plutôt assis', short: 'Assis', sub: 'bureau, études, voiture', pal: 1.4 }, mixed: { name: 'Souvent debout', short: 'Debout', sub: 'commerce, enseignement, marche', pal: 1.55 }, active: { name: 'Physique', short: 'Physique', sub: 'chantier, manutention, soins', pal: 1.75 } };
export const EQUIPS = { gym: { name: 'Salle de sport', sub: 'machines, poulies, barres, haltères' }, home: { name: 'À la maison', sub: 'haltères, banc, élastiques' }, bw: { name: 'Poids du corps et élastique', sub: 'un élastique de résistance, une table ou une barre' }, none: { name: 'Sans aucun matériel', sub: 'le sol, une chaise, une porte et une serviette' } };

/** Profil par défaut (tout est modifiable dans Profil). */
export const defaultProfile = () => ({ goal: 'muscle', sex: null, age: null, height: null, level: 'new', equip: 'gym', days: 3, minutes: 45, daily: 'sit', cardio: 'none', cardioAct: 'walk', cardioLv: 0, cardioDays: 1 });
/** v0.9.88 · l'âge vieillit : âge donné + années écoulées depuis qu'on l'a donné (ageAt). */
export const ageNow = (pr) => (pr?.age == null ? pr?.age : pr.age + ((pr.ageAt || pr.builtAt) ? Math.max(0, Math.floor(daysBetween(pr.ageAt || pr.builtAt, dk()) / 365.25)) : 0));
export const profileOf = () => {
  const pr = S.settings.profile || {}, def = defaultProfile();
  const o = { ...def, days: Math.min(6, Math.max(2, S.settings.perWeek || 3)), ...pr, age: ageNow(pr), goal: S.settings.goal || pr.goal || 'muscle' };
  // v0.10.142 · un fichier importé (ou abîmé) ne fait plus planter ni n'injecte rien : valeurs connues et nombres seulement
  if (!GOALS[o.goal]) o.goal = 'muscle';
  if (!EQUIPS[o.equip]) o.equip = 'gym';
  if (!LEVELS[o.level]) o.level = 'new';
  if (!DAILY[o.daily]) o.daily = 'sit';
  if (o.renfoN !== 1 && o.renfoN !== 2) delete o.renfoN;
  if ('focus' in o) { const f = focusOf(o.focus); if (f) o.focus = f; else delete o.focus; }
  for (const k of ['days', 'minutes', 'age', 'height', 'cardioLv', 'cardioDays']) if (o[k] != null) o[k] = Number.isFinite(+o[k]) && typeof o[k] !== 'object' ? +o[k] : def[k] ?? null;
  return o;
};

/* ---------- Nutrition : dépense estimée, calories cibles, protéines ----------
   Dépense = métabolisme de base (Mifflin-St Jeor) × activité de la journée (DAILY), + la dépense des séances
   du programme, muscu et cardio (moyenne par jour). Les autres sports se notent jour par jour (Nutrition › Activité) :
   ils s'ajoutent à l'objectif du jour, ils ne sont donc pas comptés ici. Puis l'écart de l'objectif.
   Repères : prise de muscle +5 à +15 % (moins on est avancé, plus le surplus peut servir), sèche ~0,5 % du poids par semaine. */
export function bmr(p, weight) {
  if (!weight || !p.height || !p.age) return null;
  const base = 10 * weight + 6.25 * p.height - 5 * p.age;
  return p.sex === 'm' ? base + 5 : p.sex === 'f' ? base - 161 : base - 78;
}
export const LIFT_MET = 4.5;   // musculation, séance à plusieurs exercices avec repos (Compendium des activités physiques)
/** Séances d'une semaine type : muscu (nombre, durée) et parcours cardio. */
export function planMix(p) {
  const sp = cardioSplit(p), cardio = cardioPlan(p);
  if (p.cardio === 'main') return { lift: sp.renfo, liftMin: Math.min(30, p.minutes || 45), cardio };
  return { lift: Math.min(7, p.days || 3), liftMin: p.minutes || 45, cardio };
}
/** Dépense moyenne par jour des séances du programme (muscu et cardio).
    tpls : le programme en place (v0.9.82) ; ses séances en rotation × les séances par semaine. Sans lui : le profil (présentation). */
export function trainingKcal(p, weight, tpls = null) {
  const rot = (tpls || []).filter((t) => t.rotation && (t.cardio || t.exercises?.length));
  if (rot.length) {
    const one = rot.reduce((t, x) => t + (x.cardio ? cardioKcalAvg(x.cardio, weight) : metKcalNet(LIFT_MET, weight, tplMinutes(x.exercises))), 0) / rot.length;
    return Math.round(one * (+S.settings.perWeek || rot.length) / 7);
  }
  const m = planMix(p);
  const week = metKcalNet(LIFT_MET, weight, m.liftMin) * m.lift + m.cardio.reduce((t, c) => t + cardioKcalAvg(c, weight), 0);
  return Math.round(week / 7);
}
/** Bornes des calories (v0.9.19, élargies selon le niveau en v0.9.20).
    soft : la zone conseillée, la même pour tous (déficit ≤ 750 kcal et jamais sous 1,1 × le métabolisme de base ; surplus de +150 à +500).
    hard : la butée, au-delà de laquelle Forme ne suit plus, même si on le demande. Plus large quand on sait ce qu'on fait :
      débutant      déficit ≤ 1 250, jamais sous 0,85 × le métabolisme, 1 200 kcal (femme) / 1 500 (homme) ; surplus ≤ +1 250
      intermédiaire déficit ≤ 1 500, 0,8 ×, 1 100 / 1 400 ; surplus ≤ +1 500
      confirmé      déficit ≤ 1 750, 0,75 ×, 1 000 / 1 300 ; surplus ≤ +2 000
    Entre les deux : possible, avec un avertissement.
    Avant 18 ans (v0.9.21) : pas de marge, la butée est la zone conseillée.
    IMC de 30 et plus (v0.9.23) : la dépense est haute, le déficit se compte en poids plutôt qu'en kcal fixes :
      jusqu'à ~1 % du poids par semaine (7 700 kcal par kilo ≈ 11 kcal par kilo et par jour), plancher jusqu'à 0,7 × le métabolisme ;
      les planchers de 1 200 / 1 500 kcal restent. Au-delà de ~1 kg par semaine, c'est l'affaire d'un suivi médical. */
export const bmiOf = (p, weight) => (p?.height && weight ? weight / (p.height / 100) ** 2 : null);
export const isObese = (p, weight) => (bmiOf(p, weight) || 0) >= 30;
/** v0.9.88 · Pas de perte de poids proposée en sous-poids (IMC < 18,5), ni avant 18 ans hors surpoids (IMC < 25). */
/** v0.10.231 · bas de la zone santé : IMC 18,5 ; 22 à partir de 70 ans (HAS 2021 : en dessous, risque de dénutrition) ; 25 avant 18 ans
    (pas de perte de poids proposée hors surpoids). */
export const floorBmi = (p) => (isMinor(p) ? 25 : p?.age >= 70 ? 22 : 18.5);
export const noDeficit = (p, weight) => { const i = bmiOf(p, weight); return i != null && i < floorBmi(p); };
export const minHealthyKg = (p) => (p?.height ? round1(floorBmi(p) * (p.height / 100) ** 2) : null);
export const KCAL = { def: 750, surMin: 150, sur: 500 };
export const KCAL_HARD = {
  new: { def: 1250, bmr: 0.85, f: 1200, m: 1500, sur: 1250 },
  mid: { def: 1500, bmr: 0.8, f: 1100, m: 1400, sur: 1500 },
  adv: { def: 1750, bmr: 0.75, f: 1000, m: 1300, sur: 2000 },
};
export const isMinor = (p) => p?.age != null && p.age < 18;
/** v0.10.255 · Le plancher de calories de Forme pour cette personne (0 : inconnu), arrondi à 50. */
export function kcalFloor() {
  const A: any = advisedNutrition(), p = profileOf(), w = weightStatus().now || 0; if (!A) return 0;
  return Math.ceil(kcalBounds(-1, A.tdee, A.bmr, p.sex, p.level, A.minor, w && isObese(p, w) ? w : 0).hard.lo / 50) * 50;
}
export function kcalBounds(dir, tdee, b, sex, level = 'new', minor = false, obeseKg = 0) {
  const H0 = KCAL_HARD[level] || KCAL_HARD.new;
  const H = obeseKg ? { ...H0, def: Math.max(H0.def, Math.round(obeseKg * 0.01 * 7700 / 7)), bmr: Math.min(H0.bmr, 0.7) } : H0;
  if (minor) { const B = kcalBounds(dir, tdee, b, sex, 'new'); return { soft: B.soft, hard: { lo: B.soft.lo, hi: dir > 0 ? B.soft.hi : B.hard.hi } }; }
  if (dir > 0) return { soft: { lo: tdee + KCAL.surMin, hi: tdee + KCAL.sur }, hard: { lo: tdee, hi: tdee + H.sur } };
  if (dir < 0) {
    const hardLo = Math.max(tdee - H.def, b ? b * H.bmr : 0, sex === 'm' ? H.m : sex === 'f' ? H.f : (H.f + H.m) / 2);
    return { soft: { lo: Math.max(tdee - KCAL.def, b ? b * 1.1 : 1200, hardLo), hi: Infinity }, hard: { lo: hardLo, hi: Infinity } };
  }
  return { soft: { lo: 0, hi: Infinity }, hard: { lo: 0, hi: Infinity } };
}
/** rate (facultatif) : kg par mois visés ; les calories suivent alors ce rythme plutôt que l'écart standard de l'objectif.
    Sans rythme choisi : la zone conseillée. Avec un rythme : jusqu'à la butée ; zone = 'ok' | 'warn' (hors conseil) | 'max' (à la butée),
    capped = le rythme demandé irait au-delà de la butée. */
export function nutritionFor(p, weight, rate = null, tpls = null) {
  const g = GOALS[p.goal] || GOALS.muscle;
  const b = bmr(p, weight), pal = (DAILY[p.daily] || DAILY.sit).pal, train = trainingKcal(p, weight, tpls);
  // sans âge ni taille : repère d'entretien par kilo (~ 31 kcal/kg pour une vie assise), ajusté à l'activité
  // v0.9.88 : sans taille, au-delà de 100 kg le repère par kilo surestime (le gras dépense peu) : ~15 kcal par kilo en plus
  const perKg = weight <= 100 ? weight * 31 : 3100 + (weight - 100) * 15;
  const tdee = (b ? b * pal : perKg * pal / DAILY.sit.pal) + train;
  let kcal = tdee * (1 + g.kcal);
  if (rate != null && g.dir !== 0) {
    // perdre : ~7 700 kcal par kilo de gras · prendre : ~350 kcal par jour pour 1 kg par mois (muscle et un peu de gras)
    // v0.9.58 : un rythme dans le mauvais sens (objectif déjà dépassé) donne le maintien, pas l'inverse
    kcal = g.dir < 0 ? tdee - Math.max(0, -rate) * 7700 / 30.4 : tdee + Math.max(0, rate) * 350;
  }
  // 3 mois sans règles (v0.9.29) : signe possible d'énergie insuffisante (REDs) ; Forme ne propose plus de déficit
  const red = g.dir < 0 && p.sex !== 'm' && typeof cycleRedFlag === 'function' && cycleRedFlag();
  const under = g.dir < 0 && !red && noDeficit(p, weight);
  // v0.9.96 · prendre du muscle (ou de la force) avec un IMC de 30 ou plus : recomposition. Les réserves sont là,
  // le surplus n'ajoute que du gras ; on mange à l'entretien, le muscle se construit avec l'entraînement et les protéines.
  // v0.10.9 · conseillé, pas imposé : « Prendre du poids quand même » (p.bulk) garde le surplus habituel, signalé en orange
  const recompAsk = g.dir > 0 && isObese(p, weight) && !isMinor(p), recomp = recompAsk && !p.bulk;
  if (recomp) kcal = tdee;
  const B0 = kcalBounds(g.dir, tdee, b, p.sex, p.level, isMinor(p), isObese(p, weight) ? weight : 0);
  const B = red || under ? { soft: { lo: tdee, hi: Infinity }, hard: { lo: tdee, hi: Infinity } } : recomp ? { soft: { lo: tdee - 25, hi: tdee + 25 }, hard: { lo: tdee - 25, hi: B0.hard.hi } } : B0, lim = rate != null && g.dir !== 0 && !recomp ? B.hard : B.soft;
  const raw = kcal, capped = lim === B.hard && (g.dir < 0 ? raw < B.hard.lo - 25 : raw > B.hard.hi + 25);   // seul le côté risqué bloque
  kcal = Math.min(Math.max(kcal, lim.lo), lim.hi);
  kcal = roundTo(kcal, 50);
  if (kcal < lim.lo) kcal += 50;                              // l'arrondi ne doit pas passer sous le plancher
  if (kcal > lim.hi) kcal -= 50;
  const atMax = (red || under || lim === B.hard) && (g.dir < 0 ? kcal < B.hard.lo + 50 : kcal > B.hard.hi - 50);
  const zone = g.dir === 0 || recomp ? 'ok' : recompAsk ? (atMax ? 'max' : 'warn') : atMax ? 'max' : (g.dir < 0 ? kcal < B.soft.lo - 25 : kcal > B.soft.hi + 25) ? 'warn' : 'ok';
  // v0.9.70 : en forte corpulence (IMC ≥ 30), les protéines se calculent sur le poids d'un IMC de 25 (≈ la masse maigre à nourrir)
  // sans taille, on ne sait pas : au plus 90 kg comptés (330 g de protéines pour 150 kg n'a pas de sens)
  // v0.10.231 : sans marche à IMC 30 (−17 % d'un coup) : au-delà d'un IMC de 25, un quart du poids en plus compte (poids ajusté)
  const kg25 = p.height ? 25 * (p.height / 100) ** 2 : 0, protKg = p.height ? (weight > kg25 ? kg25 + (weight - kg25) * 0.25 : weight) : Math.min(weight, 90);
  return { kcal, protein: roundTo(protKg * g.prot, 5), tdee: Math.round(tdee), bmr: b ? Math.round(b) : null, train, pal, zone, capped, dir: g.dir, red, under, minor: isMinor(p), obese: isObese(p, weight), recomp, recompAsk, bmi: bmiOf(p, weight),
    lo: Math.ceil(B.hard.lo / 50) * 50, hi: B.hard.hi === Infinity ? null : Math.floor(B.hard.hi / 50) * 50 };
}
/** Objectif de poids proposé : rythme réaliste selon l'objectif, le niveau, l'âge et le sexe, sur « months » mois. */
export function weightGoalFor(p, weight, months = 6) {
  const g = GOALS[p.goal] || GOALS.muscle, li = { new: 0, mid: 1, adv: 2 }[p.level] || 0;
  let rate = g.rate[li];
  if (g.dir > 0) {
    // le muscle se construit plus lentement avec l'âge, et environ deux fois moins vite en kilos chez une femme
    if (p.age >= 55) rate *= 0.6; else if (p.age >= 40) rate *= 0.8;
    if (p.sex === 'f') rate *= 0.6;
  }
  if (g.dir > 0 && isObese(p, weight) && !isMinor(p) && !p.bulk) rate = 0;   // v0.9.96 · recomposition : le poids reste, la taille baisse
  if (g.dir < 0) rate = Math.max(rate, -weight * 0.005 * 4.33);   // au plus ~0,5 % du poids par semaine (le muscle reste)
  // v0.9.88 : jamais sous un IMC de 18,5 ; en sous-poids (ou mineur hors surpoids), pas de perte du tout
  const floor = minHealthyKg(p);
  if (g.dir < 0 && noDeficit(p, weight)) rate = 0;
  else if (g.dir < 0 && floor && weight + rate * months < floor) rate = Math.min(0, (floor - weight) / months);
  return { kg: round1(weight + rate * months), months, rate: round1(rate) };
}
/** v0.9.96 · Texte de la recomposition (IMC ≥ 30 et objectif muscle ou force). */
export const RECOMP_TXT = 'Avec un IMC de 30 ou plus, manger plus ne fait pas plus de muscle : ton corps a déjà l\'énergie qu\'il faut. Forme te fait manger ce que tu dépenses, avec beaucoup de protéines. Le muscle se construit pendant que le gras baisse : ton poids bouge peu, suis plutôt ton tour de taille et tes charges.';
/** v0.10.9 · IMC ≥ 30 et muscle : la recomposition est conseillée, la prise de poids reste possible. `act` = action du choix. */
export function recompChoiceHTML(n, act) {
  if (!n?.recompAsk) return '';
  const seg = `<div class="seg mini portion-mode daily-seg recomp-seg" role="radiogroup" aria-label="${tr('Calories')}">${[[0, 'Recomposition'], [1, 'Prendre du poids']].map(([v, t]) => `<button class="${(n.recomp ? 0 : 1) === v ? 'on' : ''}" role="radio" aria-checked="${(n.recomp ? 0 : 1) === v}" data-action="${act}" data-v="${v}">${tr(String(t))}</button>`).join('')}</div>`;
  return n.recomp
    ? `<div class="recomp-box">${seg}<p class="ob-limit info recomp-note">${ic('info')}<span><b>${tr('Recomposition conseillée.')}</b> ${tr(RECOMP_TXT)}</span></p></div>`
    : `<div class="recomp-box">${seg}<p class="ob-limit warn recomp-note">${ic('info')}<span><b>${tr('Prise de poids, à ton choix.')}</b> ${tr('Avec un IMC de 30 ou plus, manger plus ajoute surtout du gras ; le muscle viendrait aussi en mangeant ce que tu dépenses. Tu peux revenir à la recomposition quand tu veux.')}</span></p></div>`;
}
/** Le calcul en une phrase : « 1 690 au repos × 1,4 (journée assise) + 105 pour tes séances = 2 475 ; +275 pour prendre du muscle ». */
export function kcalWhy(n, g = GOALS[profileOf().goal] || GOALS.muscle) {
  const sp = (v) => nf(Math.round(v)), d = Math.round((n.kcal - n.tdee) / 10) * 10;
  const day = Object.values<any>(DAILY).find((x) => x.pal === n.pal);
  const base = n.bmr ? tr('{a} kcal au repos × {p} ({d})', { a: sp(n.bmr), p: dec(n.pal), d: tr(day?.name || '').toLowerCase() }) : tr('{a} kcal (repère par kilo)', { a: sp(n.tdee - n.train) });
  return `${tr('Dépense : {b} + {t} pour tes séances = {x} kcal.', { b: base, t: sp(n.train), x: sp(n.tdee) })} ${n.recomp ? tr('Recomposition : tu manges ce que tu dépenses.') : Math.abs(d) < 50 ? tr('Tu manges ce que tu dépenses.') : tr('{d} kcal pour {g}.', { d: `${d > 0 ? '+' : '−'}${sp(Math.abs(d))}`, g: tr(g.dir > 0 ? (g === GOALS.strength ? 'gagner en force' : 'construire du muscle') : 'perdre du gras') })}`;
}
/** Calories conseillées aujourd'hui, avec le profil, le poids actuel et l'objectif de poids en cours. */
export function advisedNutrition(p = profileOf()) {
  const W = weightStatus(), plan = [...S.settings.plan].sort((a, b) => a.date.localeCompare(b.date));
  if (!W.now) return null;
  const end = plan[plan.length - 1], months = end ? Math.max(1, daysBetween(dk(), end.date) / 30.4) : 6;
  const rate = end && end.date > dk() ? round1((end.kg - W.now) / months) : null;
  return nutritionFor(p, W.now, rate, S.templates);
}

/* ---------- Programme : la trame par nombre de jours, puis les exercices qui vont avec le matériel ----------
   Chaque séance est une liste de « créneaux » (schéma + groupe). Les premiers créneaux sont les plus
   importants : si le temps manque, on retire les derniers. */
export const SPLITS = {
  2: [['Full body A', 'fullA'], ['Full body B', 'fullB']],
  3: [['Full body A', 'fullA'], ['Full body B', 'fullB'], ['Full body C', 'fullC']],
  4: [['Haut A', 'upperA'], ['Bas A', 'lowerA'], ['Haut B', 'upperB'], ['Bas B', 'lowerB']],
  5: [['Haut', 'upperA'], ['Bas', 'lowerA'], ['Push', 'push'], ['Pull', 'pull'], ['Legs', 'legs']],
  6: [['Push A', 'push'], ['Pull A', 'pull'], ['Legs A', 'legs'], ['Push B', 'pushB'], ['Pull B', 'pullB'], ['Legs B', 'legsB']],
};
// [schéma, groupe, variante] · variante : 0 premier choix, 1 second (pour varier entre A et B)
export const PSLOTS = {
  push: [['hpush', 'Pectoraux', 0], ['vpush', 'Épaules', 0], ['hpush', 'Pectoraux', 1], ['iso', 'Épaules', 0], ['iso', 'Triceps', 0], ['iso', 'Triceps', 1], ['core', 'Abdos', 0]],
  pushB: [['hpush', 'Pectoraux', 1], ['vpush', 'Épaules', 1], ['iso', 'Pectoraux', 0], ['iso', 'Épaules', 1], ['iso', 'Triceps', 1], ['iso', 'Arrière d\'épaule', 0], ['core', 'Abdos', 1]],
  pull: [['vpull', 'Dos (tirage vertical)', 0], ['hpull', 'Dos (tirage horizontal)', 0], ['iso', 'Arrière d\'épaule', 0], ['iso', 'Biceps', 0], ['core', 'Abdos', 0], ['hpull', 'Dos (tirage horizontal)', 1], ['iso', 'Biceps', 1]],
  pullB: [['hpull', 'Dos (tirage horizontal)', 1], ['vpull', 'Dos (tirage vertical)', 1], ['iso', 'Dos (tirage vertical)', 0], ['iso', 'Arrière d\'épaule', 1], ['iso', 'Biceps', 1], ['core', 'Abdos', 1], ['iso', 'Biceps', 0]],
  legs: [['squat', 'Quadriceps', 0], ['hinge', 'Ischios', 0], ['iso', 'Quadriceps', 0], ['hinge', 'Fessiers', 0], ['calf', 'Mollets', 0], ['core', 'Abdos', 0], ['lunge', 'Quadriceps', 0]],
  legsB: [['hinge', 'Ischios', 1], ['squat', 'Quadriceps', 1], ['lunge', 'Quadriceps', 0], ['iso', 'Ischios', 0], ['iso', 'Fessiers', 0], ['calf', 'Mollets', 1], ['core', 'Abdos', 1]],
  upperA: [['hpush', 'Pectoraux', 0], ['vpull', 'Dos (tirage vertical)', 0], ['vpush', 'Épaules', 0], ['hpull', 'Dos (tirage horizontal)', 0], ['hpush', 'Pectoraux', 1], ['iso', 'Biceps', 0], ['iso', 'Triceps', 0], ['iso', 'Épaules', 0], ['iso', 'Arrière d\'épaule', 0]],
  upperB: [['hpull', 'Dos (tirage horizontal)', 1], ['hpush', 'Pectoraux', 1], ['vpull', 'Dos (tirage vertical)', 1], ['vpush', 'Épaules', 1], ['iso', 'Pectoraux', 0], ['iso', 'Triceps', 1], ['iso', 'Biceps', 1], ['iso', 'Arrière d\'épaule', 0]],
  lowerA: [['squat', 'Quadriceps', 0], ['hinge', 'Ischios', 0], ['hinge', 'Fessiers', 0], ['iso', 'Quadriceps', 0], ['calf', 'Mollets', 0], ['core', 'Abdos', 0], ['iso', 'Ischios', 0]],
  lowerB: [['hinge', 'Ischios', 1], ['squat', 'Quadriceps', 1], ['lunge', 'Quadriceps', 0], ['iso', 'Fessiers', 0], ['iso', 'Ischios', 0], ['calf', 'Mollets', 1], ['core', 'Abdos', 1]],
  fullA: [['squat', 'Quadriceps', 0], ['hpush', 'Pectoraux', 0], ['vpull', 'Dos (tirage vertical)', 0], ['hinge', 'Ischios', 0], ['vpush', 'Épaules', 0], ['core', 'Abdos', 0], ['iso', 'Biceps', 0], ['calf', 'Mollets', 0]],
  fullB: [['hinge', 'Ischios', 1], ['hpush', 'Pectoraux', 1], ['hpull', 'Dos (tirage horizontal)', 0], ['lunge', 'Quadriceps', 0], ['iso', 'Épaules', 0], ['iso', 'Triceps', 0], ['core', 'Abdos', 1], ['hinge', 'Fessiers', 0]],
  fullC: [['squat', 'Quadriceps', 1], ['hpush', 'Pectoraux', 2], ['vpull', 'Dos (tirage vertical)', 1], ['vpush', 'Épaules', 1], ['hinge', 'Fessiers', 0], ['hpull', 'Dos (tirage horizontal)', 1], ['iso', 'Biceps', 1], ['calf', 'Mollets', 1], ['core', 'Abdos', 0]],
  express: [['squat', 'Quadriceps', 0], ['hpush', 'Pectoraux', 0], ['hpull', 'Dos (tirage horizontal)', 0], ['vpush', 'Épaules', 0], ['core', 'Abdos', 0]],
};
export const COMPOUND = ['hpush', 'vpush', 'hpull', 'vpull', 'squat', 'hinge', 'lunge'];

/** Règles d'avant la v0.10.228, le temps de reconnaître un programme jamais retouché construit avec elles (levelUpApply). */
let oldRules = false;
const asBefore = (p) => { oldRules = true; try { return buildProgram(p); } finally { oldRules = false; } };
/** Candidats du catalogue pour un créneau, du plus adapté au moins adapté (niveau, âge et matériel). */
export function candidates(pattern, group, p) {
  const allow = equipSet(p, true);
  // v0.9.59 : les exercices à la serviette sont la solution sans élastique ; avec un élastique, on garde l'élastique
  const list = (CATALOG[group] || []).filter((c) => fits(allow, c[0], c[5]) && !(allow.includes('e') && /serviette|y-t-w/i.test(c[0])) && autoPick(c, allow));
  const byPat = list.filter((c) => c[6] === pattern);
  const pool = byPat.length ? byPat : list.filter((c) => (pattern === 'iso' ? true : COMPOUND.includes(c[6])));
  let out = pool.length ? pool : list;
  // en salle, le poids du corps et l'élastique seulement s'il n'y a rien d'autre
  // v0.10.228 : à la maison avec des haltères, les gros mouvements des jambes restent chargés, quitte à refaire le même
  if (!oldRules && p.equip === 'home' && (pattern === 'hinge' || pattern === 'squat')) { const kit = out.filter((c) => !'we'.includes(c[5])); if (kit.length) out = kit; }
  if (p.equip === 'gym') { const kit = out.filter((c) => !'we'.includes(c[5])); if (kit.length) out = kit; }
  // à la portée du niveau (et de l'âge) ; si rien ne convient, le plus accessible qui existe
  const { cap, gentle, heavy } = capacityOf(p);
  if (gentle) { const soft = out.filter((c) => !JOINT.has(c[0])); if (soft.length) out = soft; }
  // forte corpulence : au poids du corps, la version la plus accessible (pompes contre un mur ou sur les genoux, tractions assistées)
  if (heavy) { const easy = out.filter((c) => c[7] !== 'bw' || lvOf(c) <= Math.max(1, cap - 1)); if (easy.length) out = easy; }
  const fit = out.filter((c) => lvOf(c) <= cap);
  if (fit.length) out = fit;
  else {
    // v0.9.58 : rien à la portée dans ce schéma : un autre exercice du même groupe, sinon le créneau saute
    // (jamais d'exercice dur pour les articulations ni deux crans au-dessus du niveau)
    const ok = (c) => (!gentle || !JOINT.has(c[0])) && c[6] !== 'balance';
    const alt = list.filter((c) => ok(c) && lvOf(c) <= cap);
    out = alt.length ? alt : out.filter((c) => ok(c) && lvOf(c) <= cap + 1);
    if (!out.length) return [];
  }
  // débutant : machines et haltères d'abord (technique simple) ; confirmé : barres d'abord. En salle, le poids du corps vient en dernier.
  // À matériel égal : le plus accessible d'abord pour un débutant, l'ordre du catalogue sinon.
  // jeunes et plus de 65 ans : machines et haltères d'abord, le plus accessible d'abord, quel que soit le niveau
  const { kid, senior } = capacityOf(p), easyFirst = p.level === 'new' || kid || senior;
  const pref = p.level === 'adv' && !kid && !senior ? 'bdcmgwe' : 'mdcbgwe';
  // v0.10.228 : débutant de 65 ans et plus : le squat sur chaise avant le squat libre
  const chair = (c) => (!oldRules && senior && p.level === 'new' && /sur chaise/i.test(c[0]) ? 0 : 1);
  return out.slice().sort((a, b) => pref.indexOf(a[5]) - pref.indexOf(b[5]) || chair(a) - chair(b) || (easyFirst ? lvOf(a) - lvOf(b) : p.level === 'mid' ? lvOf(b) - lvOf(a) : 0));
}

/** Un exercice de programme pour un créneau, réglé selon l'objectif et le niveau. */
export function slotExercise([pattern, group, variant], p, used) {
  // la variante vise un rang de la liste complète (A : le 1er, B : le 2e) ; s'il est déjà pris, le suivant libre
  const all = candidates(pattern, group, p), free = (c) => !used.has(norm(c[0]));
  let c = all.slice(Math.min(variant, all.length - 1)).find(free) || all.find(free);
  // v0.9.90 · au poids du corps, la séance B ou C garde le niveau de la A (pas des pompes de plus en plus faciles d'une séance à l'autre)
  // (le même exercice d'une séance à l'autre : une seule progression, qui mène ensuite à la variante plus dure)
  if (c && variant > 0 && c[7] === 'bw' && all[0]?.[7] === 'bw') c = all.find(free) || c;
  if (!c) return null;
  used.add(norm(c[0]));
  return planExercise(c, p);
}
/** Un exercice du catalogue réglé pour ce profil : séries, fourchette, repos. */
export function planExercise(c, p) {
  const compound = COMPOUND.includes(c[6]), bw = c[7] === 'bw';
  let [min, reps, max] = [c[1], c[2], c[3]], inc = c[4] || 2.5;
  const older = p.age >= 55, K = capacityOf(p);
  // force : séries courtes sur les gros mouvements (6-8 au lieu de 4-6 après 55 ans ou pour un débutant de 45 ans et plus ;
  // 8-12 avant 16 ans, 6-10 à 16-17 ans : la technique avant les charges proches du maximum)
  if (p.goal === 'strength' && compound && !bw) {
    [min, reps, max] = K.kid ? [8, 10, 12] : K.young && p.level !== 'adv' ? [6, 8, 10] : older || K.gentle || p.level === 'new' || c[5] === 'd' || c[6] === 'lunge' || /hip thrust|glute|pont/i.test(c[0]) ? [6, 7, 8] : [4, 5, 6];   // v0.9.70 : le 4-6 reste aux gros mouvements de base
    if (c[5] !== 'd') inc = Math.max(inc, 2.5);   // haltères : on garde leurs paliers (2 kg)
  }
  else if ((p.goal === 'fit' || older) && !bw && groupOf(c[0]) !== 'Cou') { min += 2; reps += 2; max += 2; }   // charges plus légères, plus de reps : plus doux pour les articulations
  // jeunes : jamais moins de 8 répétitions (10 avant 16 ans) avec une charge
  // v0.9.60 : à 16-17 ans, un confirmé s'entraîne comme un adulte ; la précaution reste pour les débutants et intermédiaires
  if ((K.kid || (K.young && p.level !== 'adv')) && !bw && c[6] !== 'balance') { const lo = K.kid ? 10 : 8; if (min < lo) { const d = lo - min; min += d; reps += d; max += d; } }
  let sets = p.level === 'adv' ? (compound ? 4 : 3) : p.level === 'mid' ? 3 : compound ? 3 : 2;
  if (K.kid || K.senior) sets = Math.min(sets, compound ? 3 : 2);   // volume modéré : les jeunes et les plus âgés récupèrent mieux ainsi
  if (groupOf(c[0]) === 'Cou') sets = 1; else if (c[6] === 'balance' || c[6] === 'core') sets = 2;   // v0.9.70 : les abdos reviennent à presque chaque séance : 2 séries suffisent
  let rest = (p.goal === 'strength' && compound && !bw ? (min <= 4 ? 180 : 150) : compound ? (bw ? 90 : 120) : c[6] === 'core' || c[6] === 'calf' || c[6] === 'balance' || groupOf(c[0]) === 'Cou' ? 60 : 75) + (K.senior ? 30 : older ? 15 : 0);
  if ((p.minutes || 45) <= 30) rest = Math.min(rest, 90);   // séance courte : repos resserrés
  const x: any = E(c[0], sets, [min, reps, max], null, incU(inc), rest, cueOf(c[0]));
  if (bw) x.bw = true;
  if (bw && /assist/i.test(c[0])) x.w = suggestWeight(c[0], p, p.weight || weightStatus().now) ?? null;   // v0.9.59 : assistance de départ
  return x;
}
/** v0.10.201 · Exercices proches (même muscle), faisables avec le matériel et à la portée du profil : le même mouvement d'abord. */
export function similarTo(name, p, taken = new Set<string>()) {
  const g = groupOf(name), P = catalogOf(name)?.pattern, allow = equipSet(p, true), { cap, gentle } = capacityOf(p);
  const list = (CATALOG[g] || []).filter((c) => fits(allow, c[0], c[5]) && norm(c[0]) !== norm(name) && !taken.has(norm(c[0])));
  const ok = list.filter((c) => lvOf(c) <= cap && !(gentle && JOINT.has(c[0])));
  return (ok.length ? ok : list).sort((a, b) => +(b[6] === P) - +(a[6] === P) || +'we'.includes(a[5]) - +'we'.includes(b[5]) || lvOf(a) - lvOf(b));
}
/** v0.10.201 · Remplacements choisis dans la présentation : { « séance|exercice prévu » : nouveau }. Ce qui ne va plus
    (réponses changées : autre matériel, autre trame) est ignoré ; le nombre de séries prévu reste. */
export function applySwaps(tpls, swaps, p) {
  const allow = equipSet(p, true);
  for (const t of tpls) if (!t.cardio && t.rotation !== false) t.exercises = t.exercises.map((x) => {
    const to = swaps?.[`${t.name}|${norm(x.name)}`];
    if (!to || t.exercises.some((y) => norm(y.name) === norm(to))) return x;
    const c = (CATALOG[groupOf(to)] || []).find((r) => norm(r[0]) === norm(to));
    if (!c || !fits(allow, c[0], c[5])) return x;
    return { ...planExercise(c, p), sets: x.sets, swapOf: x.name };
  });
  return tpls;
}
/** Durée estimée d'une séance (minutes), comme sur l'accueil. */
/** v0.9.70 : + 30 s d'installation par exercice et 2 min d'échauffement (avant : seulement séries × (repos + 45 s), ~10 min de moins que la réalité). */
export const tplMinutes = (exs) => Math.round((exs.reduce((m, x) => m + x.sets * ((x.rest || 90) + 45) + 30, 0) + (exs.length ? 120 : 0)) / 60);

/** Les séances d'un profil : trame selon les jours, exercices qui tiennent dans la durée, le cardio choisi
    (réparti entre les séances de muscu), plus une séance express de secours. */
export function buildProgram(p) {
  // v0.9.59 : à 3 jours, corps entier pour tous (chaque muscle 3 fois par semaine) ; le Push / Pull / Legs reste possible à partir de 5 jours
  const key = Math.min(6, Math.max(2, p.days || 3));
  const split = SPLITS[key] || SPLITS[3];
  let sessionNo = 0;
  const make = (name, slotKey, rotation = true, pp = p) => {
    const used = new Set<any>(), exs = [], minutes = pp.minutes || 45;
    // à partir de 65 ans : un exercice d'équilibre dans chaque séance, juste après les mouvements principaux
    const slots = capacityOf(pp).senior ? [...PSLOTS[slotKey].slice(0, 3), ['balance', 'Abdos', rotation ? sessionNo++ % 2 : 0], ...PSLOTS[slotKey].slice(3)] : PSLOTS[slotKey];
    let k = 0;
    for (; k < slots.length; k++) {
      const x = slotExercise(slots[k], pp, used);
      if (!x) continue;
      if (exs.length >= 3 && tplMinutes([...exs, x]) > minutes + 4) break;
      exs.push(x);
      if (exs.length >= (minutes >= 75 ? 8 : minutes >= 60 ? 7 : minutes >= 45 ? 6 : 4)) { k++; break; }
    }
    // v0.9.58 : trop long → une série de moins en partant de la fin (2 au moins) ; trop court → une série de plus aux gros mouvements (5 au plus)
    for (let guard = 0; guard < 40 && tplMinutes(exs) > minutes + 4; guard++) { const x = [...exs].reverse().find((e) => e.sets > 2); if (!x) break; x.sets--; }
    for (let guard = 0; guard < 40 && tplMinutes(exs) < minutes - 8; guard++) {
      const K = capacityOf(pp), top = K.kid || K.senior ? 3 : 4;   // v0.9.70 : 4 séries au plus (avant 5 : trois gros mouvements lourds à 5 séries d'affilée)
      const big = exs.filter((e) => COMPOUND.includes(catalogOf(e.name)?.pattern) && e.sets < top).sort((a, b) => a.sets - b.sets)[0];
      if (!big || tplMinutes(exs) + ((big.rest || 90) + 45) / 60 > minutes + 4) break;
      big.sets++;
    }
    // encore de la place : un exercice de plus (créneaux suivants de la trame), s'il tient dans la durée
    const short = (g) => String(g).replace(/ \(.*\)/, '');
    for (; k < slots.length && tplMinutes(exs) < minutes - 8; k++) {
      if (exs.filter((e) => short(groupOf(e.name)) === short(slots[k][1])).length >= 2) continue;   // pas un 3e exercice pour le même muscle
      const x = slotExercise(slots[k], pp, used);
      if (x && tplMinutes([...exs, x]) <= minutes + 4) exs.push(x);
    }
    return { id: uid(), name, rotation, exercises: exs, emergency: !rotation };
  };
  const cardio = cardioPlan(p).map(cardioTemplate);
  let out;
  if (p.cardio === 'main') {
    // surtout du cardio : 0 à 2 séances de renforcement de 30 min, tout le corps, pour garder le muscle
    const n = cardioSplit(p).renfo, q = { ...p, minutes: Math.min(30, p.minutes || 45) };
    const renfo = ['fullA', 'fullB'].slice(0, n).map((k, i) => make(n > 1 ? `Renfo ${'AB'[i]}` : 'Renfo', k, true, q));
    out = interleave(cardio, renfo);
  } else {
    const days = split.map(([name, slotKey]) => make(name, slotKey));
    // v0.10.228 : au moins un passage d'abdos par semaine (et de mollets à partir de 3 séances), même quand les gros mouvements remplissent tout :
    // ajouté à la séance la plus courte, une série de moins aux mouvements qui en ont 4 s'il le faut
    const need: [string, string][] = [['core', 'Abdos'], ...(key >= 3 ? [['calf', 'Mollets'] as [string, string]] : [])], minutes = p.minutes || 45;
    if (minutes >= 45 && !oldRules) for (const [pat, g] of need) {
      if (days.some((t) => t.exercises.some((x) => groupOf(x.name) === g && catalogOf(x.name)?.pattern !== 'balance'))) continue;
      const t = [...days].sort((a, b) => tplMinutes(a.exercises) - tplMinutes(b.exercises) || b.exercises.length - a.exercises.length)[0], x = slotExercise([pat, g, 0], p, new Set<any>(t.exercises.map((e) => norm(e.name))));
      if (!x) continue;
      x.sets = Math.min(x.sets, 2); t.exercises.push(x);
      for (let i = 0; i < 12 && tplMinutes(t.exercises) > minutes + 4; i++) { const b = [...t.exercises].reverse().find((e) => e.sets > 3) || [...t.exercises].reverse().find((e) => e.sets > 2); if (!b) break; b.sets--; }
      if (tplMinutes(t.exercises) > minutes + 4) t.exercises.pop();   // la durée choisie passe avant
    }
    out = interleave(days, cardio);
  }
  // v0.9.89 : construite pour 20 min (repos de 90 s au plus), pas avec la durée et les repos du profil
  const ex = make('Express (20 min)', 'express', false, { ...p, minutes: 20 });
  ex.exercises = ex.exercises.slice(0, 4).map((x) => ({ ...x, sets: 2, rest: Math.min(x.rest || 90, 90) }));
  out.push(ex);
  return p.focus ? focusProgram(out, p) : out;   // v0.10.318 : « Mes priorités » (js/focus.ts) ; sans priorité, rien ne change
}

/* ---------- Consignes techniques ----------
   Une phrase par exercice courant, affichée sur la carte pendant la séance (note de l'exercice créé par le programme). */
export const CUES = {
  'Chest press': 'Omoplates serrées, poignées à hauteur de poitrine : pousse, puis reviens lentement.',
  'Chest press convergente': 'Pousse en serrant les coudes vers l\'avant, sans verrouiller.',
  'Développé incliné machine': 'Dos plaqué, poignées au niveau du haut des pectoraux.',
  'Développé couché barre': 'Omoplates serrées, pieds au sol, la barre touche le bas des pectoraux. Si tu charges lourd, demande à quelqu\'un de t\'assurer.',
  'Développé incliné barre': 'Banc à 30°, la barre descend vers le haut de la poitrine, juste sous la clavicule.',
  'Développé couché haltères': 'Coudes à 45° du corps, descends jusqu\'à sentir l\'étirement, remonte sans cogner les haltères.',
  'Développé incliné haltères': 'Banc à 30°, haltères au niveau des épaules en bas.',
  'Pompes': 'Corps gainé en planche, mains sous les épaules, poitrine au sol.',
  'Pompes surélevées (mains sur un support)': 'Plus le support est haut, plus c\'est facile : choisis celui qui te laisse 2 reps en réserve.',
  'Pompes déclinées (pieds surélevés)': 'Pieds sur un banc, corps bien droit : cible le haut des pectoraux.',
  'Dips': 'Penche-toi légèrement en avant, descends jusqu\'à avoir les épaules à hauteur des coudes.',
  'Développé épaules machine': 'Dos plaqué, poignées à hauteur d\'épaules, pousse sans cambrer.',
  'Développé militaire haltères': 'Assieds-toi dos droit, haltères à hauteur d\'oreilles, monte sans cogner en haut.',
  'Développé militaire barre': 'Fessiers et abdos serrés, la barre passe devant le visage, tête qui avance sous la barre.',
  'Développé Arnold': 'Paumes vers toi en bas, tourne les poignets en montant.',
  'Élévations latérales poulie': 'Léger : monte le coude jusqu\'à l\'épaule, pas plus. Si ça tire dans l\'épaule : passe.',
  'Élévations latérales haltères': 'Coudes légèrement fléchis, monte jusqu\'à l\'horizontale, descends lentement.',
  'Pompes piquées': 'Fesses hautes en V inversé, la tête descend vers le sol entre les mains.',
  'Pompes piquées mains surélevées': 'Mains sur un banc ou une marche, fesses hautes : la tête descend devant le support.',
  'Pompes piquées pieds surélevés': 'Pieds sur un banc, hanches au-dessus des épaules : la tête descend entre les mains.',
  'Développé épaules élastique': 'Debout sur l\'élastique, mains à hauteur d\'épaules, pousse vers le plafond sans cambrer.',
  'Pompes sur les genoux': 'Genoux au sol, corps droit des genoux à la tête, poitrine vers le sol.',
  'Pompes contre un mur': 'Mains sur le mur à hauteur de poitrine, un grand pas en arrière, corps droit : la poitrine vient vers le mur.',
  'Squat sur chaise (assis-debout)': 'Assieds-toi doucement et relève-toi, pieds à plat. Aide-toi des mains au début si besoin, puis essaie sans.',
  'Fentes arrière avec appui': 'Une main sur un dossier ou un mur, recule une jambe et descends le genou vers le sol, buste droit.',
  'Planche sur les genoux (secondes)': 'Coudes sous les épaules, genoux au sol, corps droit des genoux à la tête.',
  'Gainage latéral sur les genoux (secondes)': 'Coude sous l\'épaule, genoux pliés au sol, monte les hanches et garde-les alignées.',
  'Extension triceps poulie': 'Coudes collés au corps, seul l\'avant-bras bouge.',
  'Extension triceps poulie nuque': 'Coudes vers l\'avant, étire bien le triceps en bas.',
  'Dips sur banc': 'Mains au bord du banc, descends jusqu\'à 90° au coude, jambes tendues pour durcir.',
  'Barre au front (EZ)': 'Coudes fixes pointés au plafond, la barre descend vers le front.',
  'Tirage vertical': 'Buste légèrement en arrière, tire la barre vers le haut de la poitrine en sortant la poitrine.',
  'Tirage prise serrée': 'Coudes vers le bas et l\'arrière, poitrine sortie.',
  'Tractions assistées': 'Départ bras tendus, menton au-dessus de la barre, descente contrôlée.',
  'Tractions': 'Départ bras tendus, poitrine vers la barre, descente contrôlée.',
  'Tirage vertical élastique': 'Élastique accroché en hauteur, tire les coudes vers les hanches.',
  'Rowing assis': 'Dos droit, tire vers le nombril en serrant les omoplates.',
  'Rowing machine appui pectoral': 'Poitrine collée au support : seul le dos travaille.',
  'Rowing haltère un bras': 'Main et genou sur le banc, dos plat, tire le coude vers la hanche.',
  'Rowing barre buste penché': 'Buste à 45°, dos plat, tire vers le bas du ventre.',
  'Rowing inversé (sous une table ou une barre)': 'Corps droit comme une planche, tire la poitrine vers la barre. Pieds surélevés pour durcir.',
  'Rowing élastique': 'Assieds-toi jambes tendues, élastique autour des pieds, tire vers le nombril.',
  'Rowing à la serviette (porte)': 'Bras tendus, penche-toi un peu en arrière, puis tire la poitrine vers la porte. Avance les pieds pour durcir.',
  'Tirage allongé à la serviette': 'À plat ventre, bras tendus devant toi, serviette tendue : tire-la vers le front en serrant les omoplates, sans relâcher la tension.',
  'Y-T-W allongé au sol': 'À plat ventre, front au sol : bras en Y, puis en T, puis en W, pouces vers le ciel ; monte les bras en serrant le haut du dos, sans cambrer.',
  'Curl serviette (le pied résiste)': 'Assieds-toi, serviette sous un pied, un bout dans chaque main : plie les coudes pendant que le pied freine, sur 3 secondes.',
  'Face pull': 'Léger : tire vers le visage en écartant les mains, coudes hauts.',
  'Oiseau haltères': 'Buste penché, dos plat, monte les coudes sur les côtés sans élan.',
  'Curl biceps haltère': 'Coudes fixes le long du corps, descends complètement.',
  'Curl marteau': 'Paumes face à face, coudes fixes.',
  'Curl barre EZ': 'Coudes fixes, pas d\'élan du dos.',
  'Curl incliné haltères': 'Banc à 45°, bras pendants : étirement maximal en bas.',
  'Curl élastique': 'Debout sur l\'élastique, coudes fixes.',
  'Crunch machine': 'Enroule le buste, expire en bas.',
  'Crunch': 'Bas du dos au sol, enroule les épaules, expire en haut.',
  'Planche (secondes)': 'Coudes sous les épaules, fessiers serrés, pas de creux dans le dos.',
  'Équilibre sur une jambe (secondes par jambe)': 'Près d\'un mur ou d\'une chaise pour te rattraper. Regard fixe devant toi, genou d\'appui légèrement fléchi.',
  'Marche talon-pointe (pas)': 'Le talon touche les orteils du pied de derrière à chaque pas, le long d\'un mur. Avance lentement, regard droit devant.',
  'Gainage latéral (secondes)': 'Coude sous l\'épaule, hanches hautes et alignées.',
  'Dead bug': 'Bas du dos plaqué au sol, bras et jambe opposés qui s\'éloignent lentement.',
  'Relevés de genoux allongé': 'Bas du dos au sol, ramène les genoux vers la poitrine, redescends lentement.',
  'Presse à cuisses': 'Pieds largeur d\'épaules, descends jusqu\'à plier les genoux à angle droit, puis pousse sans tendre les jambes à fond.',
  'Hack squat machine': 'Dos plaqué, pieds un peu en avant, descends jusqu\'à 90°.',
  'Leg extension': 'Monte en contrôlant, marque 1 s en haut.',
  'Squat barre': 'Barre sur les trapèzes, pieds largeur d\'épaules, descends jusqu\'à avoir les cuisses au moins parallèles au sol, dos droit.',
  'Goblet squat': 'Haltère contre la poitrine, coudes entre les genoux en bas, talons au sol.',
  'Fentes haltères': 'Grand pas, genou arrière vers le sol, buste droit.',
  'Fentes bulgares': 'Pied arrière sur le banc, descends droit, le genou avant au-dessus du pied.',
  'Squat poids du corps': 'Pieds largeur d\'épaules, descends jusqu\'à avoir les cuisses parallèles au sol, sans décoller les talons, dos droit.',
  'Fentes marchées (poids du corps)': 'Grands pas, genou arrière vers le sol, buste droit.',
  'Squat bulgare (poids du corps)': 'Pied arrière sur une chaise, descends droit.',
  'Step-up haltères': 'Pousse sur la jambe du dessus, ne te lance pas avec l\'autre.',
  'Leg curl': 'Ramène le talon vers la fesse en contrôlant la descente.',
  'Leg curl assis': 'Bassin plaqué, descente lente.',
  'Leg curl allongé': 'Hanches plaquées au banc, ramène les talons sans décoller le bassin.',
  'Extension triceps machine': 'Dos droit, triceps contre le coussinet, mains un peu au-dessus des épaules : tends les bras sans bouger les coudes.',
  'Extension triceps poulie à la corde': 'Coudes collés au corps, écarte la corde en bas.',
  'Tirage vertical machine': 'Cuisses calées, tire les coudes vers les hanches, poitrine haute.',
  'Rowing poulie basse un bras': 'Buste droit, tire le coude vers la hanche, sans tourner le buste.',
  'Shrugs haltères': 'Bras tendus, monte les épaules vers les oreilles, 1 s en haut, sans rouler les épaules.',
  'Shrugs machine': 'Bras tendus, monte les épaules vers les oreilles, 1 s en haut.',
  'Curl biceps machine': 'Bras bien calés sur le pupitre, descends complètement.',
  'Rotation du buste machine': 'Bassin fixe, tourne le buste lentement, sans élan.',
  'Roulette abdominale': 'À genoux, fessiers serrés, avance tant que le dos reste plat. Commence par de petites distances.',
  'Crunch obliques': 'Sur le dos, coude vers le genou opposé, expire en montant.',
  'Squat à la Smith machine': 'Pieds un peu en avant de la barre, descends jusqu\'à avoir les cuisses parallèles au sol, dos droit.',
  'Adducteurs machine': 'Dos contre le dossier, serre les cuisses lentement, retour contrôlé.',
  'Extensions lombaires (banc à 45°)': 'Bassin calé sur le coussin, descends dos plat, remonte jusqu\'à l\'alignement, pas plus haut.',
  'Kickback fessier machine': 'Buste fixe, pousse la jambe en arrière avec le talon, serre le fessier en haut.',
  'Fentes arrière haltères': 'Grand pas en arrière, genou arrière vers le sol, buste droit.',
  'Développé couché à la Smith machine': 'Barre au niveau du bas des pectoraux, omoplates serrées, descente contrôlée.',
  'Développé incliné à la Smith machine': 'Banc à 30°, barre vers le haut des pectoraux, omoplates serrées.',
  'Mollets à la Smith machine': 'Pointes sur une cale, talons dans le vide, amplitude complète.',
  'Soulevé de terre roumain haltères': 'Jambes presque tendues, haltères le long des cuisses, pousse les fesses en arrière, dos plat, remonte en serrant les fessiers.',
  'Soulevé de terre roumain barre': 'Barre le long des cuisses, fesses en arrière, dos plat, remonte en serrant les fessiers.',
  'Soulevé de terre': 'Barre contre les tibias, dos plat, pousse le sol avec les jambes. Technique d\'abord.',
  'Soulevé de terre roumain une jambe (poids du corps)': 'Jambe libre en arrière, buste qui bascule en avant, dos plat, main vers le sol.',
  'Hip thrust machine': 'Menton rentré, pousse avec les talons, serre les fessiers en haut 1 s.',
  'Hip thrust barre': 'Haut du dos sur le banc, menton rentré, serre les fessiers en haut 1 s.',
  'Glute bridge': 'Sur le dos, genoux pliés, pousse les hanches vers le haut, serre 1 s.',
  'Pont fessier une jambe': 'Un seul pied au sol, pousse avec le talon, hanches alignées.',
  'Abducteurs machine': 'Écarte les genoux lentement, marque une pause, reviens en freinant.',
  'Mollets debout machine': 'Amplitude complète : étire bien en bas, monte sur la pointe.',
  'Mollets à la presse': 'Talons dans le vide, amplitude complète.',
  'Mollets debout (poids du corps)': 'Debout, une main sur un dossier ou un mur : monte sur la pointe des pieds, 1 s en haut, redescends lentement. Plus dur : sur une marche, en te tenant.',
  'Good morning poids du corps': 'Mains sur les hanches, genoux souples : pousse les fesses en arrière, dos plat, jusqu\'à sentir l\'arrière des cuisses.',
  // v0.9.73 : les 35 exercices qui n'avaient pas de consigne
  'Pec deck (butterfly)': 'Coudes légèrement fléchis et fixes, ramène les bras devant toi en serrant les pectoraux, reviens lentement.',
  'Écarté poulie vis-à-vis': 'Un pas en avant, buste un peu penché, ramène les mains devant la poitrine en arc de cercle, coudes souples.',
  'Écarté haltères': 'Coudes légèrement fléchis, descends les bras en arc jusqu\'à sentir l\'étirement, sans aller plus bas que les épaules.',
  'Élévations latérales machine': 'Épaules basses, monte les coudes jusqu\'à hauteur d\'épaules, sans hausser les épaules.',
  'Élévations frontales haltères': 'Bras presque tendus, monte les haltères devant toi jusqu\'à hauteur d\'épaules, sans balancer le buste.',
  'Élévations latérales élastique': 'Pied sur l\'élastique, monte les bras sur les côtés jusqu\'aux épaules, redescends en freinant.',
  'Dips machine': 'Coudes le long du corps, pousse jusqu\'aux bras presque tendus, épaules loin des oreilles.',
  'Extension triceps haltère nuque': 'Haltère tenu à deux mains derrière la tête, coudes pointés vers le plafond et serrés, seuls les avant-bras bougent.',
  'Kickback haltère': 'Buste penché et dos plat, coude collé au corps, tends le bras vers l\'arrière et marque une pause.',
  'Pompes prise serrée': 'Mains sous les épaules, coudes qui frôlent les côtes, corps gainé d\'un bloc.',
  'Extension triceps élastique': 'Élastique accroché en hauteur, coudes collés au corps, tends les bras vers le bas sans bouger les épaules.',
  'Tractions prise neutre': 'Paumes face à face, épaules basses, tire la poitrine vers la barre, redescends bras tendus.',
  'Pullover poulie haute': 'Bras presque tendus, ramène la barre jusqu\'aux cuisses en serrant le dos, sans plier les coudes.',
  'Pullover haltère': 'Allonge-toi sur le banc, haltère au-dessus de la poitrine, descends derrière la tête bras légèrement fléchis, reviens en serrant le dos.',
  'Rowing T-bar': 'Dos plat, genoux fléchis, tire la barre vers le ventre en serrant les omoplates.',
  'Rowing haltères buste penché': 'Dos plat, buste penché à 45°, tire les haltères vers les hanches, coudes près du corps.',
  'Oiseau machine': 'Poitrine contre le dossier, bras presque tendus, écarte jusqu\'à la ligne des épaules en serrant le haut du dos.',
  'Face pull élastique': 'Élastique à hauteur du visage, tire vers le front en écartant les mains, coudes hauts.',
  'Curl poulie': 'Coudes collés au corps, monte la barre sans balancer, redescends lentement bras presque tendus.',
  'Curl pupitre machine': 'Le haut des bras bien posé sur le pupitre, monte jusqu\'en haut, redescends sans verrouiller les coudes.',
  'Curl concentré': 'Assieds-toi, coude calé contre l\'intérieur de la cuisse, monte l\'haltère vers l\'épaule sans bouger le haut du bras.',
  'Tractions supination': 'Paumes vers toi, épaules basses, tire jusqu\'au menton au-dessus de la barre, redescends bras tendus.',
  'Crunch poulie': 'À genoux, corde près de la tête, enroule le dos vers le sol avec les abdos, pas avec les bras.',
  'Relevés de jambes': 'Bas du dos plaqué au sol (ou suspendu sans balancer), monte les jambes en contrôlant la descente.',
  'Front squat': 'Barre sur l\'avant des épaules, coudes hauts, buste droit, descends en gardant les talons au sol.',
  'Squat sauté': 'Descends en squat, saute en poussant fort, réceptionne-toi en douceur genoux fléchis.',
  'Pistol squat assisté': 'Tiens un appui, une jambe tendue devant, descends lentement sur l\'autre, genou dans l\'axe du pied.',
  'Good morning barre': 'Barre sur le haut du dos, genoux souples, penche le buste dos plat en reculant les hanches, remonte en serrant les fessiers.',
  'Nordic curl': 'À genoux, chevilles bloquées, descends le buste vers l\'avant le plus lentement possible, retiens-toi avec les mains.',
  'Hip thrust haltère': 'Haut du dos sur le banc, haltère sur les hanches, pousse les hanches vers le haut et serre les fessiers une seconde.',
  'Kickback poulie': 'Sangle à la cheville, buste penché, pousse la jambe vers l\'arrière en serrant le fessier, sans cambrer.',
  'Abductions élastique': 'Élastique au-dessus des genoux, écarte les genoux en gardant les pieds au sol, sans t\'aider du buste.',
  'Mollets assis': 'Genoux sous le boudin, descends les talons au plus bas, monte au plus haut et marque une pause.',
  'Mollets debout haltères': 'Avant des pieds sur une marche, descends les talons sous la marche, monte sur la pointe des pieds.',
  'Mollets une jambe (poids du corps)': 'Sur une jambe, une main en appui, monte sur la pointe du pied, redescends lentement.',
};
/** v0.10.251 · Empreintes des consignes d'avant (docs : outils/cues.py). Un programme enregistré garde le texte du jour où il a été fait :
    sans cela, l'ancienne phrase restait, et en français dans l'app en anglais. */
const CUE_OLD = new Set('12co07o 12xi6fk 1356emj 14jtra8 15bospz 15riq26 16kqfg3 18c05xm 1ewwgqv 1fg36oz 1fkw1ue 1gd60tp 1h3gh90 1h3nc56 1h6po8d 1h7nq3t 1ishjmw 1jwqyh5 1k4po2w 1kin1jw 1l657qi 1n745bw 1oemqh5 1pbqs3f 1r7xf0j 1t6pbab 1wuirmv 1x0qfue 4j130b 5x476j aodvro b9s9xs bzbp78 c9s13 hgvvtx jevwj2 jhpnpy jzsr5s k7nsf2 lxvxs9 pxzfb4 r2en9n scheew tcxprh vlaayy xpjglh ybg4lu yhkk7k'.split(' '));
const cueHash = (s: string) => { let x = 5381; for (let i = 0; i < s.length; i++) x = (Math.imul(x, 33) + s.charCodeAt(i)) >>> 0; return x.toString(36); };
/** La consigne à afficher pour un exercice du programme : la sienne, ou celle du catalogue si c'est une ancienne version de celle-ci. */
export const noteOf = (x) => (typeof x?.note === 'string' && CUE_OLD.has(cueHash(x.note)) ? cueOf(x.name) || x.note : x?.note || '');
/** v0.10.251 · Rowing un bras sans banc : la chaise, partout (carte, fiche, placement). Avant, « un genou sur le banc » s'affichait à côté. */
export const noBench = (name, p) => name === 'Rowing haltère un bras' && !hasBench(p);
export const CHAIR_ROW = 'Une main en appui sur une chaise calée contre un mur, dos plat, tire le coude vers la hanche.';
export const cueOf = (name) => CUES[name] || LIB[name]?.cue || '';

/* ---------- Charge de départ suggérée ----------
   Pour une première fois sur un exercice : une fraction prudente du poids de corps, selon le mouvement et le
   matériel (haltères : par main), ajustée au niveau. Le but est de laisser 2 à 3 reps en réserve, pas de tester. */
export const START_RATIO = { hpush: { m: 0.45, b: 0.4, d: 0.12 }, vpush: { m: 0.3, b: 0.3, d: 0.08 }, hpull: { m: 0.45, b: 0.35, d: 0.15 }, vpull: { m: 0.5 },
  squat: { m: 0.8, b: 0.5, d: 0.15 }, hinge: { m: 0.6, b: 0.5, d: 0.15 }, lunge: { d: 0.1 }, calf: { m: 0.5, d: 0.12 }, core: { m: 0.3 },
  iso: { m: 0.2, b: 0.2, d: 0.06 } };
/** Part du poids du corps au départ pour un exercice (débutant), avant niveau, sexe et âge. */
function startRatio(c, name) {
  const eq = c.equip === 'c' ? 'd' : c.equip;
  let r = START_RATIO[c.pattern]?.[eq] ?? START_RATIO.iso[eq] ?? 0.1;
  const n = fold(name);
  if (/hack squat/.test(n)) r = 0.5; if (/leg extension|leg curl/.test(n)) r = 0.3; if (/hip thrust/.test(n) && c.equip !== 'd') r = 0.6;
  if (/lateral raise|elevations laterales|frontales|oiseau|kickback/.test(n)) r = c.equip === 'd' ? 0.04 : /poulie/.test(n) && !/kickback/.test(n) ? 0.05 : 0.1;
  if (/pec deck|ecarte poulie|abducteurs|adducteurs|crunch machine|rotation du buste|mollets/.test(n) && c.equip !== 'd') r = Math.max(r, 0.3);
  if (/shrugs/.test(n)) r = c.equip === 'd' ? 0.15 : 0.5;
  r = LIB[c.name]?.r ?? r;
  // v0.10.249 : ces trois-là partageaient le départ de la presse, du soulevé de terre et du rowing à deux bras
  if (/squat.*smith/.test(n)) r = Math.min(r, 0.5); if (/good morning/.test(n) && c.equip === 'b') r = Math.min(r, 0.25); if (/rowing poulie.*un bras/.test(n)) r = Math.min(r, 0.25);
  return r;
}
/* v0.10.247 · Un exercice jamais fait, mais un voisin connu (même muscle, même mouvement) : la charge part de ce que la personne sait déjà soulever, pas seulement
   de son poids. Passages d'un matériel à l'autre volontairement bas (haltère : par main) ; la première série recale ensuite (session.ts, « calib »). */
const CROSS: Record<string, Record<string, number>> = {
  push: { 'b>d': 0.32, 'd>b': 1.9, 'm>b': 0.65, 'b>m': 0.8, 'm>d': 0.24, 'd>m': 1.9 },
  pull: { 'b>d': 0.36, 'd>b': 1.7, 'm>b': 0.7, 'b>m': 0.8, 'm>d': 0.28, 'd>m': 1.8 },
  squat: { 'b>d': 0.22, 'd>b': 1.6, 'm>b': 0.35, 'b>m': 1.2, 'm>d': 0.1, 'd>m': 3 },
};
/* v0.10.249 · Deux exercices ne sont voisins que s'ils se ressemblent vraiment : un face pull ne se déduit pas d'une machine à oiseau, ni un squat d'une presse sans marge. */
const KIN: [string, RegExp][] = [['leg curl', /leg curl/], ['leg extension', /leg extension/], ['curl', /\bcurl\b(?!.*(?:poignet|inverse))/], ['triceps', /extension triceps|barre au front/], ['laterales', /elevations laterales/], ['ecarte', /pec deck|ecarte/], ['abd', /abducteurs/], ['add', /adducteurs/], ['crunch', /crunch machine/], ['shrugs', /shrugs/], ['sdt', /souleve de terre/], ['ht', /hip thrust/]];
/** Un bras ou une jambe à la machine : la moitié à peu près. */
const oneSide = (c, name) => !['d', 'c'].includes(c.equip) && /un bras|une jambe|unilateral/.test(fold(name));
const kinOf = (c, name) => (/renegat/.test(fold(name)) ? null : ['hpush', 'vpush', 'hpull', 'vpull', 'squat', 'lunge'].includes(c.pattern) ? c.pattern : KIN.find(([, re]) => re.test(fold(name)))?.[0] || null);
export function neighborLift(name, today = dk()): { from: string; e: number; n: number; fail?: boolean } | null {
  const c = catalogOf(name); if (!c || c.bw || c.equip === 'e' || timed(name)) return null;
  // la Smith se comporte comme une barre, pas comme une presse
  const eqOf = (x, nm) => (/smith/i.test(nm) ? 'b' : x.equip === 'c' ? 'd' : x.equip), g = groupOf(name), eq = eqOf(c, name), kin = kinOf(c, name), fam = { hpush: 'push', vpush: 'push', hpull: 'pull', vpull: 'pull', squat: 'squat' }[c.pattern];
  if (!kin) return null;
  let best: any = null; const seen = new Map<string, any>();
  // une machine n'en vaut pas une autre (hack squat, presse) : ramenée à la machine type du mouvement
  const scale = (x, nm) => (eqOf(x, nm) === 'm' ? startRatio(x, nm) / (START_RATIO[x.pattern]?.m || startRatio(x, nm)) : 1);
  for (let i = S.sessions.length - 1; i >= 0; i--) {
    const s = S.sessions[i]; if (daysBetween(s.date, today) > 90) break;
    for (const r of s.results || []) {
      if (!r.outcome || r.outcome === 'skip') continue;
      const k = norm(r.name); if (seen.has(k)) { const o = seen.get(k); if (o) o.n++; continue; }
      if (k === norm(name) || !(r.w > 0) || timed(r.name)) continue;
      const b = catalogOf(r.name); if (!b || b.bw || b.equip === 'e' || groupOf(r.name) !== g || kinOf(b, r.name) !== kin) continue;
      // le dernier essai compte, raté compris
      const reps = Math.min(15, r.outcome === 'done' ? r.reps : r.actual ?? (r.outcome === 'fail' ? 0 : r.reps)); if (!(reps > 0)) { seen.set(k, null); continue; }
      const be = eqOf(b, r.name), f = be === eq ? (startRatio(c, name) / startRatio(b, r.name)) * (kin === 'sdt' ? 0.7 : 0.85) : fam ? (CROSS[fam][`${be}>${eq}`] || 0) * scale(c, name) / scale(b, r.name) : 0; if (!f) { seen.set(k, null); continue; }
      const half = +oneSide(c, name) - +oneSide(b, r.name), e = r.w * (1 + reps / 30) * f * (half > 0 && startRatio(c, name) === startRatio(b, r.name) ? 0.45 : half < 0 ? 1.5 : 1) * (longGap(r.name, today)?.f ?? 1), score = (be === eq ? 2 : 0) - daysBetween(s.date, today) / 90;
      const o = { from: r.name, e, score, n: 1, fail: r.outcome === 'fail' }; seen.set(k, o); if (!best || score > best.score) best = o;
    }
  }
  return best && { from: best.from, e: best.e, n: best.n, fail: best.fail };
}
/** reps : objectif de l'exercice (10 sans précision) ; on garde 3 reps en réserve. */
export function suggestWeight(name, p = profileOf(), bodyweight = weightStatus().now, reps = 10, near1 = true) {
  const c = catalogOf(name);
  // v0.9.59 : tractions assistées : on part d'une vraie assistance (en négatif), que la progression retire peu à peu
  if (c && /tractions assistees/.test(fold(name)) && bodyweight) {
    let f = { new: 0.5, mid: 0.3, adv: 0.15 }[p.level] ?? 0.5;
    if (p.sex === 'f') f += 0.1;
    if (p.age >= 60 || (p.age && p.age < 16)) f += 0.1;
    // v0.10.168 : converti dans l'unité choisie (en lb, l'assistance était deux fois trop faible)
    return -Math.min(roundTo(fromKg(bodyweight * 0.7), 5), Math.max(roundTo(fromKg(5), 5), roundTo(fromKg(bodyweight * f), 5)));
  }
  if (!c || c.bw || !bodyweight) return null;
  let r = startRatio(c, name);
  const neck = c.g === 'Cou';   // v0.10.318 : personne ne l'a travaillé avant : même départ pour tous les niveaux, un seul petit disque
  r *= neck ? 1 : { new: 1, mid: 1.35, adv: 1.7 }[p.level] || 1;
  if (p.sex === 'f') r *= 0.75;
  if (p.age >= 65) r *= 0.7; else if (p.age >= 50) r *= 0.85;   // on démarre plus prudemment : tendons et articulations s'adaptent moins vite
  else if (p.age && p.age < 16) r *= 0.6; else if (p.age && p.age < 18) r *= 0.8;   // jeunes : on apprend le geste avec une charge légère
  // forte corpulence : la force suit surtout la masse maigre ; on part du poids d'un IMC de 27 au plus
  if (p.height) bodyweight = Math.min(bodyweight, 27 * (p.height / 100) ** 2);
  const bar = barW(barOf(name)), inc = incU(c.inc || 2.5);
  const own = Math.min(roundTo(fromKg(bodyweight * r), inc), neck ? inc * 2 : Infinity), nb = near1 && !neck ? neighborLift(name) : null, A: any = S.active;
  // jamais plus de 2 fois le départ habituel (1,5 pour un petit muscle, un débutant, avant 18 ans ou après 65) ; reprise, décharge, retour de maladie : allégé comme le reste
  const cap = fromKg(bodyweight * r) * (c.pattern === 'iso' || p.level === 'new' || (p.age && p.age < 18) || p.age >= 65 ? 1.5 : 2.2), day = A?.back?.f ?? (A?.deload || A?.recov ? 0.9 : A?.reset ? 0.7 : 1);
  const nw = nb ? roundTo(Math.min(cap, (nb.e / (1 + (Math.min(20, reps || 10) + 3) / 30)) * day), inc) : null;
  // au-dessus du départ habituel : une série réussie suffit ; en dessous : après 3 séances du voisin (les premières charges d'un débutant sont légères exprès)
  // enceinte, jeune maman ou zone ménagée : jamais plus que le départ prudent
  const w0 = Math.max(bar, inc, nw == null || (nw < own && nb.n < 3 && !nb.fail) ? own : mamaHold() || mamaSoft() || careLoad(name).l > 0 ? Math.min(own, nw) : nw), near = nearLoad(name, w0);   // v0.10.238 : une charge qui existe (haltères réglés, crans)
  // v0.10.251 : pas plus léger chez lui : la paire du dessus seulement si elle est proche (6 kg à la place de 2 pour des élévations, c'est non : la carte dit quoi faire)
  return near ? near.lo || (upOk(name, w0, near.hi) ? near.hi : w0) : w0;   // poids du corps en kg, charge dans l'unité choisie
}

/** v0.10.278 · Séances à soi : créées à la main, recopiées, reçues ou gardées ; jamais Express, ni ce que l'app a fabriqué pour ce profil. Rend « est-elle à lui ? » pour ces données.
    Une séance d'avant cette version n'a pas de marque (own) : son nom décide (« Push » avec un programme en corps entier a été créée à la main ; du cardio alors que le programme n'en a pas, aussi). */
export function ownOf(d) {
  const p = d?.settings?.profile, made = new Set([...(p ? SPLITS[Math.min(6, Math.max(2, p.days || 3))] || [] : Object.values<any>(SPLITS).flat()).map(([n]) => norm(n)), 'renfo', 'renfo a', 'renfo b']);
  return (t): boolean => !t.emergency && !!(t.own || (t.cardio ? p && (p.cardio || 'none') === 'none' : p?.own || !made.has(norm(t.name))));
}
export const myOwn = () => { const mine = ownOf(S); return S.templates.filter((t: any) => (t.cardio || t.exercises?.length) && mine(t)); };
/** Exercices changés, ajoutés ou retirés à la main dans le programme construit par l'app. */
export function progTouched(p = profileOf()) {
  const names = (ts) => ts.filter((t) => t.rotation !== false && !t.cardio).map((t) => t.exercises.map((x) => norm(x.name)).join('|')).join('/'), now = names(S.templates);
  return now !== names(buildProgram(p)) && now !== names(asBefore(p));
}
/** Applique un profil complet : programme, nutrition, objectif de poids, pesée du jour. */
export function applyPlan(p, weight, goalKg, months, { keepProgram = false, swaps = null, mine = null, auto = false }: { keepProgram?: boolean; swaps?: any; mine?: any[] | null; auto?: boolean } = {}) {
  const k = dk();
  // refaire son programme effaçait les séances créées soi-même, sans le dire ; elles restent, hors rotation (lu avant de changer le profil : un programme recopié est à soi).
  // auto = passage de niveau : rien n'est mis hors rotation, et une séance de l'app seulement renommée est remplacée comme les autres
  const kept = !keepProgram && S.onboarded ? myOwn().filter((t) => !auto || t.own || t.cardio || !t.rotation).map((t) => ({ ...t, own: t.own || true, rotation: auto && !!t.rotation })) : [];
  const prev = S.settings.profile || {};
  if (p.focus === undefined && prev.focus) p = { ...p, focus: prev.focus };   // v0.10.318 : les priorités suivent le programme ; null les enlève
  // v0.10.138 : p.age est déjà vieilli (profileOf) ; s'il n'a pas changé, on garde l'âge donné ET sa date, sinon l'âge comptait deux fois
  const ref = prev.ageAt || prev.builtAt, same = !!ref && p.age === ageNow(prev);
  S.settings.profile = { goal: p.goal, sex: p.sex, age: same ? prev.age : p.age, ageAt: same ? ref : k, height: p.height, level: p.level, equip: p.equip, ...((p.place || prev.place) ? { place: p.place || prev.place } : {}), ...(p.bands != null ? { bands: !!p.bands } : {}), ...(p.bench != null ? { bench: !!p.bench } : {}), ...(p.kb ? { kb: true } : {}), ...(p.pbar ? { pbar: true } : {}), ...(focusOf(p.focus) ? { focus: focusOf(p.focus) } : {}), ...(mine ? { own: true } : {}), /* v0.10.201 : banc à part ; own = programme recopié par la personne */ ...(p.bulk != null ? { bulk: !!p.bulk } : prev.bulk != null ? { bulk: prev.bulk } : {}), /* v0.10.115 : « prendre du poids quand même » gardé */ days: p.days, minutes: p.minutes, daily: p.daily || 'sit',
    cardio: p.cardio || 'none', cardioAct: p.cardioAct || 'walk', cardioLv: p.cardioLv ?? 0, cardioDays: p.cardioDays || 1, ...(p.renfoN ? { renfoN: p.renfoN } : {}), builtAt: k,
    // date du dernier changement de niveau (le passage automatique attend 8 semaines après)
    levelSince: S.settings.profile?.level && S.settings.profile.level !== p.level ? k : S.settings.profile?.levelSince };
  S.settings.goal = p.goal;
  setPerWeek(Math.min(7, p.days + (p.cardio === 'add' ? cardioSplit(p).cardio : 0)));
  if (weight) {
    // v0.9.88 : pas de fausse pesée du jour quand on refait son programme sans changer le poids (sauf dernière pesée de plus de 7 jours)
    const last = [...S.weights].sort((a, b) => a.date.localeCompare(b.date)).pop();
    if (!last || Math.abs(last.kg - weight) >= 0.05 || daysBetween(last.date, k) > 7) S.weights = S.weights.filter((w) => w.date !== k).concat({ date: k, kg: weight });
    const target = goalKg || weightGoalFor(p, weight, months).kg;
    const n = nutritionFor(p, weight, round1((target - weight) / (months || 6)), keepProgram ? S.templates : null);
    setKcal(n.kcal); S.settings.protein = n.protein; S.settings.kcalSince = k;
    const end = addDays(k, Math.round((months || 6) * 30.4));
    S.settings.plan = [{ date: k, kg: weight }, { date: end, kg: target }];
  }
  const keepOwn = () => {
    // déjà là, ou le même parcours cardio dans le nouveau programme (il en a repris le palier) : pas de copie
    for (const t of kept) if (!S.templates.some((x) => x.id === t.id || (t.cardio && x.cardio?.track === t.cardio.track))) { let n = t.name; for (let i = 2; S.templates.some((x) => norm(x.name) === norm(n)); i++) n = `${t.name.slice(0, 34)} (${i})`; S.templates.push({ ...t, name: n }); }
    // l'ancien programme n'est plus entier : on ne propose pas de reprendre ce qu'il en reste
    const P = S.settings.prevProg; if (P && !P.ids.every((id) => S.templates.some((t) => t.id === id))) delete S.settings.prevProg;
  };
  if (mine) { S.templates = mine; keepOwn(); }   // v0.10.201 : « J'ai déjà mon programme »
  else if (!keepProgram) {
    // les charges déjà connues (ancien programme, remplacements) sont reprises exercice par exercice
    const known = new Map<any, any>();
    // v0.9.90 : d'abord la mémoire des exercices déjà faits (S.library : remplacements, programmes d'avant), puis le programme actuel
    for (const [k, l] of Object.entries<any>(S.library || {})) if (l && (l.w != null || l.bw)) known.set(k, { ...l });
    // v0.10.278 : les séances de l'app ont le dernier mot, puis celles à soi ; hors rotation, seulement ce qu'on ne connaît pas autrement (mon 5 × 5 à 120 kg donnait sa charge à tout le programme)
    for (const t of [...S.templates].sort((a, b) => +!!b.rotation - +!!a.rotation || +!!b.own - +!!a.own)) for (const x of t.exercises) if ((t.rotation && x.w != null) || !known.has(norm(x.name))) known.set(norm(x.name), x);
    // le même mouvement en lourd et en léger : la charge vient de celui qui a la fourchette la plus proche (55 × 13 un jour, 25 × 15 l'autre : « Mon rythme » remettait 25 kg partout)
    const inProg = S.templates.filter((t: any) => t.rotation && !t.cardio), range = (x, o) => Math.abs(o.min - x.min) + Math.abs(o.max - x.max);
    const near = (x) => { const o = known.get(norm(x.name)), T0 = inProg.find((t) => t.exercises.includes(o)); if (!T0 || !(o.w > 0)) return o;
      return inProg.filter((t: any) => !!t.own === !!(T0 as any).own).flatMap((t) => t.exercises).filter((y: any) => norm(y.name) === norm(x.name) && y.w > 0).reduce((a, y) => (range(x, y) < range(x, a) ? y : a), o); };
    const next = applySwaps(buildProgram(p), swaps, p);
    for (const t of next) for (const x of t.exercises) delete x.swapOf;
    // v0.9.58 : la charge est reprise, mais dans la fourchette du nouveau programme (objectif ou âge changés) :
    // même force estimée, au nombre de reps visé ; le poids du corps garde sa fourchette (elle a progressé)
    const under: [any, any][] = [];   // v0.10.282 : moins de reps que la fourchette, parce que la charge ne pouvait pas descendre (une seule paire, barre vide)
    for (const t of next) t.exercises = t.exercises.map((x) => {
      const o = near(x);
      // v0.10.115 : un exercice au poids du corps sans charge (w vide) garde aussi sa fourchette (elle a progressé) ;
      // et la charge d'avant une coupure (pre) reste à rattraper
      if (!o || (o.w == null && !o.bw)) return x;
      const pre = o.pre ? { pre: o.pre } : {};
      if (x.bw || o.w == null || o.w <= 0) return { ...x, w: o.w ?? x.w, reps: o.reps ?? x.reps, min: o.min ?? x.min, max: o.max ?? x.max, fails: o.fails || 0, ...pre };
      const reps = Math.min(x.max, Math.max(x.min, o.reps)), inc = x.inc || 2.5;
      const w = reps === o.reps ? o.w : Math.max(inc, roundTo((o.w * (1 + Math.min(12, o.reps) / 30)) / (1 + Math.min(12, reps) / 30), inc));
      const n = { ...x, w, reps, fails: 0, ...(reps === o.reps || (x.min === o.min && x.max === o.max) ? pre : {}) };   // v0.10.318 : même fourchette, la remontée continue (un petit exercice allégé peut demander plus de reps qu'elle)
      if (o.reps > 0 && o.reps < x.min) under.push([n, o]);
      return n;
    });
    keepStages(next);
    // v0.10.282 : un exercice qui quitte le programme garde sa charge du moment (baissée à la main de 40 à 20 kg, elle revenait à 40 avec lui)
    const stay = new Set(next.flatMap((t) => t.exercises.map((x) => norm(x.name)))), lib: any = S.library || (S.library = {});
    for (const t of S.templates) if (t.rotation && !t.cardio) for (const x of t.exercises as any[]) { const k = norm(x.name); if (!stay.has(k) && known.get(k) === x && (x.w != null || x.bw)) lib[k] = { w: x.w, reps: x.reps, min: x.min, max: x.max, inc: x.inc, fails: x.fails || 0, bw: !!x.bw, ...(x.pre ? { pre: x.pre } : {}) }; }
    S.templates = next; keepOwn();
    alignLoads();   // v0.10.238 : charges recalculées, sur les crans
    for (const [n, o] of under) if (n.w >= o.w) Object.assign(n, { w: o.w, reps: o.reps });   // toujours pas plus léger : les reps restent (6 reps ratées à 8 kg en redevenaient 10)
  }
  if (!S.settings.seasonStart) S.settings.seasonStart = k;
}

/* ---------- v0.9.58 · Passage de niveau automatique ----------
   Débutant → Intermédiaire : 6 mois depuis la première séance, au moins 20 semaines entraînées, régulier
   (6 des 8 dernières semaines) et niveau de force Argent ou plus.
   Intermédiaire → Confirmé : 2 ans, au moins 70 semaines entraînées, régulier, niveau de force Or ou plus.
   Jamais avant 8 semaines après un changement de niveau (fait à la main ou par l'app), jamais en arrière.
   Moins de 16 ans : pas de passage à Confirmé. Le programme est reconstruit (charges gardées) s'il n'a pas été
   retouché ; sinon on garde tes exercices et on ajuste seulement le nombre de séries. */
export const LEVEL_UP = {
  new: { to: 'mid', weeks: 26, trained: 20, lv: 1 },
  mid: { to: 'adv', weeks: 104, trained: 70, lv: 2 },
};
export const LEVEL_RECENT = 6;   // semaines entraînées sur les 8 dernières (hors semaine en cours)
/** Où en est le passage au niveau suivant : critères et avancée ; null au plus haut niveau. */
export function levelUpState(today = dk(), p = profileOf()) {
  const rule = LEVEL_UP[p.level];
  if (!rule || (rule.to === 'adv' && +p?.age > 0 && +p.age < 16)) return null;   // v0.9.59 : dès 16 ans, Confirmé est possible
  const days = [...new Set<string>(S.sessions.filter((s) => !s.cardio && s.results?.some((r) => r.outcome && r.outcome !== 'skip')).map((s) => s.date))].filter((d) => d <= today).sort();
  const weeks = new Set(days.map(weekStart)), cur = weekStart(today);
  const span = days.length ? Math.floor(daysBetween(days[0], today) / 7) : 0;
  let recent = 0; for (let i = 1; i <= 8; i++) if (weeks.has(addDays(cur, -7 * i))) recent++;
  const lv = levelState().t;
  const since = p.levelSince ? Math.floor(daysBetween(p.levelSince, today) / 7) : 99;
  const crit = [
    { k: 'span', ok: span >= rule.weeks, txt: tr(rule.weeks >= 104 ? '2 ans d\'entraînement' : '6 mois d\'entraînement'), now: tr('{a} mois sur {b}', { a: Math.floor((span * 7) / 30.4), b: rule.weeks >= 104 ? 24 : 6 }), v: Math.min(1, span / rule.weeks) },
    { k: 'trained', ok: weeks.size >= rule.trained, txt: tr('{n} semaines entraînées', { n: rule.trained }), now: tr('{a} sur {b}', { a: Math.min(weeks.size, rule.trained), b: rule.trained }), v: Math.min(1, weeks.size / rule.trained) },
    { k: 'recent', ok: recent >= LEVEL_RECENT, txt: tr('{n} des 8 dernières semaines', { n: LEVEL_RECENT }), now: tr('{a} sur {b}', { a: recent, b: LEVEL_RECENT }), v: Math.min(1, recent / LEVEL_RECENT) },
    { k: 'lv', ok: lv >= rule.lv, txt: tr('niveau de force {x}', { x: tr(rule.lv === 1 ? 'Argent' : 'Or') }), v: lv >= rule.lv ? 1 : Math.max(0, (lv + 1) / (rule.lv + 1)) },
  ];
  return { from: p.level, to: rule.to, crit, ready: crit.every((c) => c.ok) && since >= 8, pct: crit.reduce((n, c) => n + c.v, 0) / crit.length };
}
/** Applique le passage si les critères sont réunis. Rend { from, to } ou null. */
export function levelUpApply(today = dk()) {
  const u = levelUpState(today);
  if (!u?.ready) return null;
  const p = profileOf(), np = { ...p, level: u.to };
  const untouched = !progTouched(p);
  // v0.10.168 : l'objectif de séances par semaine réglé à la main reste
  if (untouched) { const pw = S.settings.perWeek; applyPlan(np, null, null, null, { keepProgram: false, auto: true }); if (pw != null) S.settings.perWeek = pw; }
  else {
    // programme retouché : on garde les exercices, on met le nombre de séries du nouveau niveau
    S.settings.profile = { ...S.settings.profile, level: u.to };
    // v0.10.318 : avec des priorités, les muscles baissés exprès ne remontent que si la séance tient dans la durée choisie
    const lim = focusOf(np.focus) ? (np.cardio === 'main' ? Math.min(30, np.minutes || 45) : np.minutes || 45) + 5 : 1e9;
    // v0.10.201 : programme recopié par la personne, ou séance créée par elle : ses séries restent les siennes
    for (const t of S.templates) if (!S.settings.profile.own && t.own !== true && !t.cardio && t.rotation !== false) for (const x of t.exercises) {
      const c = catalogOf(x.name), compound = COMPOUND.includes(c?.pattern);
      if (c?.pattern === 'balance' || c?.g === 'Cou') continue;   // v0.10.318 : le cou garde ses séries légères
      let sets = u.to === 'adv' ? (compound ? 4 : 3) : 3;
      if (capacityOf(np).kid || capacityOf(np).senior) sets = Math.min(sets, compound ? 3 : 2);
      const was = x.sets || 0; x.sets = Math.max(was, sets);
      while (x.sets > was && tplMinutes(t.exercises) > lim) x.sets--;
    }
  }
  S.settings.profile = { ...S.settings.profile, level: u.to, levelSince: today };
  S.settings.levelUps = [...(S.settings.levelUps || []), { date: today, from: u.from, to: u.to, rebuilt: untouched }];
  if (u.to === 'adv' && S.settings.advanced == null) S.settings.advanced = true;
  return { from: u.from, to: u.to, rebuilt: untouched };
}

/** v0.10.4 · Changer de lieu ou de matériel (Profil › Mon plan) : les exercices du programme qui demandent un matériel
    qu'on n'a plus sont remplacés (même muscle, même mouvement de préférence). Du matériel en plus n'ajoute rien tout seul :
    « Refaire mon programme » s'en sert. Rend { n: remplacés, more: du matériel a été ajouté }. */
/** v0.10.115 · remplaçant pour un changement de matériel : permis, pas déjà dans la séance, même mouvement de préférence,
    et à la portée du niveau et de l'âge (comme à la création du programme) quand il en existe un. */
/** v0.10.219 · Ordre des remplaçants proposés en séance, du plus proche au moins proche (petit d'abord) : même mouvement ; en salle, le poids
    du corps après les machines et les charges ; ce qui dépasse le niveau, ou est dur pour des articulations à ménager, plus bas ; déjà fait, un peu devant. */
export function swapRank(c, name, p = profileOf()) {
  const from = catalogOf(name), { cap, gentle } = capacityOf(p), light = (e) => 'we'.includes(e || '');
  return (c[6] === from?.pattern ? 0 : 4) + ((p.equip || 'gym') === 'gym' && light(c[5]) && !light(from?.equip) ? 5 : 0)
    + (lvOf(c) > cap ? 6 : 0) + (gentle && JOINT.has(c[0]) ? 3 : 0) - (exerciseSetup(c[0]).w ? 1 : 0);
}
export function altFor(g, pattern, allow, taken) {
  const all = CATALOG[g].filter((a) => autoPick(a, allow) && fits(allow, a[0], a[5]) && !taken.has(norm(a[0])));
  const { cap, gentle } = capacityOf(profileOf());
  const fit = all.filter((a) => lvOf(a) <= cap && !(gentle && JOINT.has(a[0])));
  return (fit.length ? fit : all).sort((a, b) => +(b[6] === pattern) - +(a[6] === pattern) || lvOf(a) - lvOf(b))[0]?.[0];
}
/** Parcours cardio déjà commencés : on garde le palier atteint (s'il est plus loin). Sert aussi à l'aperçu de « Refaire mon programme ». */
export function keepStages(next, p = profileOf()) {
  const was = new Map<any, any>(S.templates.filter((t) => t.cardio).map((t) => [t.cardio.track, t.cardio]));
  // v0.10.288 : « De zéro à 30 min » déjà fini (js/cardio.ts › runOn) : un programme refait ne renvoie pas au tout début, sauf après six semaines sans courir (« Je reprends à zéro » doit repartir de zéro)
  const ran = (s) => !!s.cardio && trackOf(s.cardio.track).act === 'run' && daysBetween(s.date, dk()) <= 42;
  if (was.has('run') && !was.has('run0') && S.sessions.some((s) => s.cardio?.track === 'run0' && s.cardio.next === 'top') && S.sessions.some(ran)) for (const t of next) if (t.cardio?.track === 'run0') { if (t.name === trackOf('run0').name) t.name = trackOf('run').name; t.cardio = { track: 'run', stage: 0, ok: 0, bad: 0, top: topStage('run', p) }; }
  for (const t of next) if (t.cardio && was.has(t.cardio.track)) {
    // v0.10.282 : séances raccourcies puis rallongées (60 → 30 → 60 min) : le palier d'avant revient, s'il a six semaines au plus et que la personne est restée au dernier palier permis (hi)
    const o = was.get(t.cardio.track), hi = o.hi && o.stage === o.top && daysBetween(o.hi.at, dk()) <= 42 ? o.hi : null, s = Math.max(o.stage, hi?.s || 0), top = t.cardio.top ?? s;
    if (s > t.cardio.stage) Object.assign(t.cardio, { stage: Math.min(s, top), ok: s === o.stage ? o.ok || 0 : 0, bad: s === o.stage ? o.bad || 0 : 0 });
    if (s > top) t.cardio.hi = { s, at: hi?.at || dk() };
  }
  return next;
}
/** Le programme de ce profil, en une ligne : sert à savoir si un nouveau matériel y changerait quelque chose. */
const progSig = (p) => buildProgram(p).map((t) => (t.exercises || []).map((x) => x.name).join('|')).join('#');
export function setEquip(next, dry = false) {
  const pr = S.settings.profile || (S.settings.profile = {} as any), before = equipSet(profileOf(), true);
  // v0.10.245 : « Refaire mon programme s'en servira » n'est dit que si c'est vrai (une barre de traction ne change rien pour un débutant)
  const allow = equipSet({ ...profileOf(), ...next }, true), more = [...allow].some((c) => !before.includes(c)) && progSig(profileOf()) !== progSig({ ...profileOf(), ...next });
  // les remplacements d'abord (dry : on compte seulement, pour demander avant de toucher au programme)
  const swaps = [], stuck = new Set<string>();   // v0.10.135 : stuck = exercices sans équivalent avec ce matériel (gardés, signalés)
  for (const t of S.templates) {
    if (t.cardio || !t.exercises) continue;
    const taken = new Set<any>(t.exercises.map((y) => norm(y.name)));
    for (const x of t.exercises) {
      const c = catalogOf(x.name), g = groupOf(x.name);
      if (!c?.equip || fits(allow, c.name, c.equip) || !g) continue;
      const alt = altFor(g, c.pattern, allow, taken);
      if (!alt) { stuck.add(x.name); continue; }
      taken.add(norm(alt));
      swaps.push([x, alt]);
    }
  }
  if (dry) return { n: swaps.length, more, stuck: [...stuck] };
  Object.assign(pr, next);
  for (const [x, alt] of swaps) {
    const st = exerciseSetup(alt);
    Object.assign(x, { name: alt, w: st.w, reps: st.reps, min: st.min, max: st.max, inc: st.inc, fails: st.fails, note: cueOf(alt) });
    if (st.bw) x.bw = true; else delete x.bw;
    delete x.pre;
  }
  save();
  return { n: swaps.length, more, stuck: [...stuck] };
}
/** v0.9.98 · « J'ai des élastiques » (Profil › Mon plan). Coupé : les exercices à l'élastique du programme sont remplacés
    (même muscle, même mouvement de préférence, matériel permis). Rend le nombre d'exercices remplacés. */
export function setBands(on) {
  const pr = S.settings.profile || (S.settings.profile = {} as any);
  pr.bands = !!on;
  let n = 0;
  if (!on) {
    const allow = equipSet(profileOf(), true);
    for (const t of S.templates) {
      if (t.cardio || !t.exercises) continue;
      for (const x of t.exercises) {
        const c = catalogOf(x.name), g = groupOf(x.name);
        if (c?.equip !== 'e' || !g) continue;
        const taken = new Set<any>(t.exercises.map((y) => norm(y.name)));
        const alt = altFor(g, c.pattern, allow, taken);
        if (!alt) continue;
        const st = exerciseSetup(alt);
        Object.assign(x, { name: alt, w: st.w, reps: st.reps, min: st.min, max: st.max, inc: st.inc, fails: st.fails, note: cueOf(alt) });
        if (st.bw) x.bw = true; else delete x.bw;
        delete x.pre;
        n++;
      }
    }
  }
  save();
  return n;
}
