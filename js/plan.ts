import { cardioKcalAvg, cardioPlan, cardioSplit, cardioTemplate, interleave } from './cardio.ts';
import { CATALOG, E, EQUIP_SETS, JOINT, S, addDays, barOf, barW, capacityOf, catalogOf, daysBetween, dk, fold, fromKg, incU, lvOf, metKcalNet, norm, round1, uid, weightStatus } from './core.ts';
import { cycleRedFlag } from './cycle.ts';
import { roundTo } from './session.ts';

/* Forme · plan.ts : le profil (objectif, corps, niveau, matériel, rythme) et ce qu'on en construit :
   le programme, les calories et protéines, l'objectif de poids. Utilisé au premier lancement et par
   « Refaire mon programme » dans Profil. Module ES (point d'entrée : js/app.ts). */

/* ---------- Objectifs ---------- */
// dir : sens attendu du poids (+1 monte, −1 descend, 0 stable) · kcal : écart par rapport à la dépense ·
// prot : g de protéines par kg · rate : kg par mois selon le niveau [débutant, intermédiaire, confirmé]
export const GOALS = {
  muscle: { name: 'Prendre du muscle', short: 'Muscle', icon: 'dumbbell', dir: 1, kcal: 0.1, prot: 2.0, rate: [1.0, 0.7, 0.4],
    desc: 'Un léger surplus de calories, des charges qui montent, du repos : tu construis.' },
  fat: { name: 'Perdre du gras', short: 'Sèche', icon: 'flame', dir: -1, kcal: -0.18, prot: 2.2, rate: [-1.6, -1.6, -1.2],
    desc: 'Un déficit raisonnable et beaucoup de protéines pour garder le muscle en perdant le gras.' },
  fit: { name: 'Rester en forme', short: 'Forme', icon: 'check', dir: 0, kcal: 0, prot: 1.6, rate: [0, 0, 0],
    desc: 'Entretenir muscle, force et énergie, sans compter chaque calorie.' },
  strength: { name: 'Gagner en force', short: 'Force', icon: 'up', dir: 1, kcal: 0.06, prot: 1.8, rate: [0.5, 0.3, 0.2],
    desc: 'Des séries plus courtes et plus lourdes sur les gros mouvements, des repos plus longs.' },
};
export const LEVELS = { new: { name: 'Débutant', sub: 'moins de 6 mois de muscu' }, mid: { name: 'Intermédiaire', sub: '6 mois à 2 ans' }, adv: { name: 'Confirmé', sub: 'plus de 2 ans, régulier' } };
/* Activité de la journée hors sport (travail, trajets) : le gros de la dépense, avant les séances.
   pal : multiplie le métabolisme de base. Repères FAO/OMS : 1,4 assis la plupart du temps, 1,55 debout, 1,75 physique. */
export const DAILY = { sit: { name: 'Plutôt assis', short: 'Assis', sub: 'bureau, études, voiture', pal: 1.4 }, mixed: { name: 'Souvent debout', short: 'Debout', sub: 'commerce, enseignement, marche', pal: 1.55 }, active: { name: 'Physique', short: 'Physique', sub: 'chantier, manutention, soins', pal: 1.75 } };
export const EQUIPS = { gym: { name: 'Salle de sport', sub: 'machines, poulies, barres, haltères' }, home: { name: 'À la maison', sub: 'haltères, banc, élastiques' }, bw: { name: 'Poids du corps', sub: 'sans matériel, ou juste un élastique' } };

/** Profil par défaut (tout est modifiable dans Profil). */
export const defaultProfile = () => ({ goal: 'muscle', sex: null, age: null, height: null, level: 'new', equip: 'gym', days: 3, minutes: 45, daily: 'sit', cardio: 'none', cardioAct: 'walk', cardioLv: 0, cardioDays: 1 });
export const profileOf = () => ({ ...defaultProfile(), days: Math.min(6, Math.max(2, S.settings.perWeek || 3)), ...(S.settings.profile || {}), goal: S.settings.goal || S.settings.profile?.goal || 'muscle' });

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
/** Dépense moyenne par jour des séances du programme (muscu et cardio). */
export function trainingKcal(p, weight) {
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
export const KCAL = { def: 750, surMin: 150, sur: 500 };
export const KCAL_HARD = {
  new: { def: 1250, bmr: 0.85, f: 1200, m: 1500, sur: 1250 },
  mid: { def: 1500, bmr: 0.8, f: 1100, m: 1400, sur: 1500 },
  adv: { def: 1750, bmr: 0.75, f: 1000, m: 1300, sur: 2000 },
};
export const isMinor = (p) => p?.age != null && p.age < 18;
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
export function nutritionFor(p, weight, rate = null) {
  const g = GOALS[p.goal] || GOALS.muscle;
  const b = bmr(p, weight), pal = (DAILY[p.daily] || DAILY.sit).pal, train = trainingKcal(p, weight);
  // sans âge ni taille : repère d'entretien par kilo (~ 31 kcal/kg pour une vie assise), ajusté à l'activité
  const tdee = (b ? b * pal : weight * 31 * pal / DAILY.sit.pal) + train;
  let kcal = tdee * (1 + g.kcal);
  if (rate != null && g.dir !== 0) {
    // perdre : ~7 700 kcal par kilo de gras · prendre : ~350 kcal par jour pour 1 kg par mois (muscle et un peu de gras)
    kcal = g.dir < 0 ? tdee - Math.abs(rate) * 7700 / 30.4 : tdee + Math.abs(rate) * 350;
  }
  // 3 mois sans règles (v0.9.29) : signe possible d'énergie insuffisante (REDs) ; Forme ne propose plus de déficit
  const red = g.dir < 0 && p.sex !== 'm' && typeof cycleRedFlag === 'function' && cycleRedFlag();
  const B0 = kcalBounds(g.dir, tdee, b, p.sex, p.level, isMinor(p), isObese(p, weight) ? weight : 0);
  const B = red ? { soft: { lo: tdee, hi: Infinity }, hard: { lo: tdee, hi: Infinity } } : B0, lim = rate != null && g.dir !== 0 ? B.hard : B.soft;
  const raw = kcal, capped = lim === B.hard && (g.dir < 0 ? raw < B.hard.lo - 25 : raw > B.hard.hi + 25);   // seul le côté risqué bloque
  kcal = Math.min(Math.max(kcal, lim.lo), lim.hi);
  kcal = roundTo(kcal, 50);
  if (kcal < lim.lo) kcal += 50;                              // l'arrondi ne doit pas passer sous le plancher
  if (kcal > lim.hi) kcal -= 50;
  const atMax = (red || lim === B.hard) && (g.dir < 0 ? kcal < B.hard.lo + 50 : kcal > B.hard.hi - 50);
  const zone = g.dir === 0 ? 'ok' : atMax ? 'max' : (g.dir < 0 ? kcal < B.soft.lo - 25 : kcal > B.soft.hi + 25) ? 'warn' : 'ok';
  return { kcal, protein: roundTo(weight * g.prot, 5), tdee: Math.round(tdee), bmr: b ? Math.round(b) : null, train, pal, zone, capped, dir: g.dir, red, minor: isMinor(p), obese: isObese(p, weight),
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
  if (g.dir < 0) rate = Math.max(rate, -weight * 0.005 * 4.33);   // au plus ~0,5 % du poids par semaine (le muscle reste)
  return { kg: round1(weight + rate * months), months, rate: round1(rate) };
}
/** Le calcul en une phrase : « 1 690 au repos × 1,4 (journée assise) + 105 pour tes séances = 2 475 ; +275 pour prendre du muscle ». */
export function kcalWhy(n, g = GOALS[profileOf().goal] || GOALS.muscle) {
  const sp = (v) => Math.round(v).toLocaleString('fr-FR'), d = Math.round((n.kcal - n.tdee) / 10) * 10;
  const day = Object.values<any>(DAILY).find((x) => x.pal === n.pal);
  const base = n.bmr ? `${sp(n.bmr)} kcal au repos × ${String(n.pal).replace('.', ',')} (${(day?.name || '').toLowerCase()})` : `${sp(n.tdee - n.train)} kcal (repère par kilo)`;
  return `Dépense : ${base} + ${sp(n.train)} pour tes séances = ${sp(n.tdee)} kcal. ${Math.abs(d) < 50 ? 'Tu manges ce que tu dépenses.' : `${d > 0 ? '+' : '−'}${sp(Math.abs(d))} kcal pour ${g.dir > 0 ? (g === GOALS.strength ? 'gagner en force' : 'construire du muscle') : 'perdre du gras'}.`}`;
}
/** Calories conseillées aujourd'hui, avec le profil, le poids actuel et l'objectif de poids en cours. */
export function advisedNutrition(p = profileOf()) {
  const W = weightStatus(), plan = [...S.settings.plan].sort((a, b) => a.date.localeCompare(b.date));
  if (!W.now) return null;
  const end = plan[plan.length - 1], months = end ? Math.max(1, daysBetween(dk(), end.date) / 30.4) : 6;
  const rate = end && end.date > dk() ? round1((end.kg - W.now) / months) : null;
  return nutritionFor(p, W.now, rate);
}

/* ---------- Programme : la trame par nombre de jours, puis les exercices qui vont avec le matériel ----------
   Chaque séance est une liste de « créneaux » (schéma + groupe). Les premiers créneaux sont les plus
   importants : si le temps manque, on retire les derniers. */
export const SPLITS = {
  2: [['Full body A', 'fullA'], ['Full body B', 'fullB']],
  3: [['Full body A', 'fullA'], ['Full body B', 'fullB'], ['Full body C', 'fullC']],
  '3x': [['Push', 'push'], ['Pull', 'pull'], ['Legs', 'legs']],
  4: [['Haut A', 'upperA'], ['Bas A', 'lowerA'], ['Haut B', 'upperB'], ['Bas B', 'lowerB']],
  5: [['Haut', 'upperA'], ['Bas', 'lowerA'], ['Push', 'push'], ['Pull', 'pull'], ['Legs', 'legs']],
  6: [['Push A', 'push'], ['Pull A', 'pull'], ['Legs A', 'legs'], ['Push B', 'pushB'], ['Pull B', 'pullB'], ['Legs B', 'legsB']],
};
// [schéma, groupe, variante] · variante : 0 premier choix, 1 second (pour varier entre A et B)
export const PSLOTS = {
  push: [['hpush', 'Pectoraux', 0], ['vpush', 'Épaules', 0], ['hpush', 'Pectoraux', 1], ['iso', 'Épaules', 0], ['iso', 'Triceps', 0], ['iso', 'Triceps', 1], ['core', 'Abdos', 0]],
  pushB: [['hpush', 'Pectoraux', 1], ['vpush', 'Épaules', 1], ['iso', 'Pectoraux', 0], ['iso', 'Épaules', 1], ['iso', 'Triceps', 1], ['iso', 'Arrière d\'épaule', 0], ['core', 'Abdos', 1]],
  pull: [['vpull', 'Dos (tirage vertical)', 0], ['hpull', 'Dos (tirage horizontal)', 0], ['iso', 'Arrière d\'épaule', 0], ['iso', 'Biceps', 0], ['iso', 'Biceps', 1], ['core', 'Abdos', 0], ['hpull', 'Dos (tirage horizontal)', 1]],
  pullB: [['hpull', 'Dos (tirage horizontal)', 1], ['vpull', 'Dos (tirage vertical)', 1], ['iso', 'Dos (tirage vertical)', 0], ['iso', 'Arrière d\'épaule', 1], ['iso', 'Biceps', 1], ['core', 'Abdos', 1], ['iso', 'Biceps', 0]],
  legs: [['squat', 'Quadriceps', 0], ['hinge', 'Ischios', 0], ['iso', 'Quadriceps', 0], ['hinge', 'Fessiers', 0], ['calf', 'Mollets', 0], ['core', 'Abdos', 0], ['lunge', 'Quadriceps', 0]],
  legsB: [['hinge', 'Ischios', 1], ['squat', 'Quadriceps', 1], ['lunge', 'Quadriceps', 0], ['iso', 'Ischios', 0], ['iso', 'Fessiers', 0], ['calf', 'Mollets', 1], ['core', 'Abdos', 1]],
  upperA: [['hpush', 'Pectoraux', 0], ['vpull', 'Dos (tirage vertical)', 0], ['vpush', 'Épaules', 0], ['hpull', 'Dos (tirage horizontal)', 0], ['iso', 'Biceps', 0], ['iso', 'Triceps', 0], ['iso', 'Épaules', 0], ['iso', 'Arrière d\'épaule', 0]],
  upperB: [['hpull', 'Dos (tirage horizontal)', 1], ['hpush', 'Pectoraux', 1], ['vpull', 'Dos (tirage vertical)', 1], ['vpush', 'Épaules', 1], ['iso', 'Triceps', 1], ['iso', 'Biceps', 1], ['iso', 'Arrière d\'épaule', 0], ['iso', 'Pectoraux', 0]],
  lowerA: [['squat', 'Quadriceps', 0], ['hinge', 'Ischios', 0], ['hinge', 'Fessiers', 0], ['iso', 'Quadriceps', 0], ['calf', 'Mollets', 0], ['core', 'Abdos', 0], ['iso', 'Ischios', 0]],
  lowerB: [['hinge', 'Ischios', 1], ['squat', 'Quadriceps', 1], ['lunge', 'Quadriceps', 0], ['iso', 'Fessiers', 0], ['iso', 'Ischios', 0], ['calf', 'Mollets', 1], ['core', 'Abdos', 1]],
  fullA: [['squat', 'Quadriceps', 0], ['hpush', 'Pectoraux', 0], ['vpull', 'Dos (tirage vertical)', 0], ['hinge', 'Ischios', 0], ['vpush', 'Épaules', 0], ['core', 'Abdos', 0], ['iso', 'Biceps', 0], ['calf', 'Mollets', 0]],
  fullB: [['hinge', 'Ischios', 1], ['hpush', 'Pectoraux', 1], ['hpull', 'Dos (tirage horizontal)', 0], ['lunge', 'Quadriceps', 0], ['iso', 'Épaules', 0], ['iso', 'Triceps', 0], ['core', 'Abdos', 1], ['hinge', 'Fessiers', 0]],
  fullC: [['squat', 'Quadriceps', 1], ['vpush', 'Épaules', 1], ['vpull', 'Dos (tirage vertical)', 1], ['hinge', 'Fessiers', 0], ['hpull', 'Dos (tirage horizontal)', 1], ['iso', 'Biceps', 1], ['calf', 'Mollets', 1], ['core', 'Abdos', 0]],
  express: [['squat', 'Quadriceps', 0], ['hpush', 'Pectoraux', 0], ['hpull', 'Dos (tirage horizontal)', 0], ['vpush', 'Épaules', 0], ['core', 'Abdos', 0]],
};
export const COMPOUND = ['hpush', 'vpush', 'hpull', 'vpull', 'squat', 'hinge', 'lunge'];

/** Candidats du catalogue pour un créneau, du plus adapté au moins adapté (niveau, âge et matériel). */
export function candidates(pattern, group, p) {
  const allow = EQUIP_SETS[p.equip] || EQUIP_SETS.gym;
  const list = (CATALOG[group] || []).filter((c) => allow.includes(c[5]));
  const byPat = list.filter((c) => c[6] === pattern);
  const pool = byPat.length ? byPat : list.filter((c) => (pattern === 'iso' ? true : COMPOUND.includes(c[6])));
  let out = pool.length ? pool : list;
  // en salle, le poids du corps et l'élastique seulement s'il n'y a rien d'autre
  if (p.equip === 'gym') { const kit = out.filter((c) => !'we'.includes(c[5])); if (kit.length) out = kit; }
  // à la portée du niveau (et de l'âge) ; si rien ne convient, le plus accessible qui existe
  const { cap, gentle } = capacityOf(p);
  if (gentle) { const soft = out.filter((c) => !JOINT.has(c[0])); if (soft.length) out = soft; }
  const fit = out.filter((c) => lvOf(c) <= cap);
  if (fit.length) out = fit;
  else { const min = Math.min(...out.map(lvOf)); out = out.filter((c) => lvOf(c) === min); }
  // débutant : machines et haltères d'abord (technique simple) ; confirmé : barres d'abord. En salle, le poids du corps vient en dernier.
  // À matériel égal : le plus accessible d'abord pour un débutant, l'ordre du catalogue sinon.
  const pref = p.level === 'adv' ? 'bdmgwe' : 'mdbgwe';
  return out.slice().sort((a, b) => pref.indexOf(a[5]) - pref.indexOf(b[5]) || (p.level === 'new' ? lvOf(a) - lvOf(b) : p.level === 'mid' ? lvOf(b) - lvOf(a) : 0));
}

/** Un exercice de programme pour un créneau, réglé selon l'objectif et le niveau. */
export function slotExercise([pattern, group, variant], p, used) {
  // la variante vise un rang de la liste complète (A : le 1er, B : le 2e) ; s'il est déjà pris, le suivant libre
  const all = candidates(pattern, group, p), free = (c) => !used.has(norm(c[0]));
  const c = all.slice(Math.min(variant, all.length - 1)).find(free) || all.find(free);
  if (!c) return null;
  used.add(norm(c[0]));
  const compound = COMPOUND.includes(c[6]), bw = c[7] === 'bw';
  let [min, reps, max] = [c[1], c[2], c[3]], inc = c[4] || 2.5;
  const older = p.age >= 55;
  // force : séries courtes sur les gros mouvements (6-8 au lieu de 4-6 après 55 ans ou pour un débutant de 45 ans et plus)
  if (p.goal === 'strength' && compound && !bw) { [min, reps, max] = older || capacityOf(p).gentle ? [6, 7, 8] : [4, 5, 6]; inc = Math.max(inc, 2.5); }
  else if ((p.goal === 'fit' || older) && !bw) { min += 2; reps += 2; max += 2; }   // charges plus légères, plus de reps : plus doux pour les articulations
  const sets = p.level === 'adv' ? (compound ? 4 : 3) : p.level === 'mid' ? 3 : compound ? 3 : 2;
  const rest = (p.goal === 'strength' && compound ? 150 : compound ? 120 : c[6] === 'core' || c[6] === 'calf' ? 60 : 75) + (older ? 15 : 0);
  const x: any = E(c[0], sets, [min, reps, max], null, incU(inc), rest, cueOf(c[0]));
  if (bw) x.bw = true;
  return x;
}
/** Durée estimée d'une séance (minutes), comme sur l'accueil. */
export const tplMinutes = (exs) => Math.round(exs.reduce((m, x) => m + x.sets * ((x.rest || 90) + 45), 0) / 60);

/** Les séances d'un profil : trame selon les jours, exercices qui tiennent dans la durée, le cardio choisi
    (réparti entre les séances de muscu), plus une séance express de secours. */
export function buildProgram(p) {
  const key = p.days === 3 && p.level !== 'new' ? '3x' : Math.min(6, Math.max(2, p.days || 3));
  const split = SPLITS[key] || SPLITS[3];
  const make = (name, slotKey, rotation = true, pp = p) => {
    const used = new Set<any>(), exs = [], minutes = pp.minutes || 45;
    for (const slot of PSLOTS[slotKey]) {
      const x = slotExercise(slot, pp, used);
      if (!x) continue;
      if (exs.length >= 3 && tplMinutes([...exs, x]) > minutes + 4) break;
      exs.push(x);
      if (exs.length >= (minutes >= 75 ? 8 : minutes >= 60 ? 7 : minutes >= 45 ? 6 : 4)) break;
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
  } else out = interleave(split.map(([name, slotKey]) => make(name, slotKey)), cardio);
  const ex = make('Express (20 min)', 'express', false);
  ex.exercises = ex.exercises.slice(0, 4).map((x) => ({ ...x, sets: 2 }));
  out.push(ex);
  return out;
}

/* ---------- Consignes techniques ----------
   Une phrase par exercice courant, affichée sur la carte pendant la séance (note de l'exercice créé par le programme). */
export const CUES = {
  'Chest press (prise horizontale)': 'Omoplates serrées, poignées à hauteur de poitrine, descends en contrôlant.',
  'Converging chest press': 'Pousse en serrant les coudes vers l\'avant, sans verrouiller.',
  'Développé incliné machine': 'Dos plaqué, poignées au niveau du haut des pectoraux.',
  'Développé couché barre': 'Omoplates serrées, pieds au sol, la barre touche le bas des pectoraux. Demande une parade si tu charges.',
  'Développé incliné barre': 'Banc à 30°, la barre descend vers la clavicule.',
  'Développé couché haltères': 'Coudes à 45° du corps, descends jusqu\'à sentir l\'étirement, remonte sans cogner les haltères.',
  'Développé incliné haltères': 'Banc à 30°, haltères au niveau des épaules en bas.',
  'Pompes': 'Corps gainé en planche, mains sous les épaules, poitrine au sol.',
  'Pompes surélevées (mains sur un support)': 'Plus le support est haut, plus c\'est facile : choisis celui qui te laisse 2 reps en réserve.',
  'Pompes déclinées (pieds surélevés)': 'Pieds sur un banc, corps bien droit : cible le haut des pectoraux.',
  'Dips (barres parallèles)': 'Penche-toi légèrement en avant, descends jusqu\'à l\'épaule sous le coude.',
  'Machine shoulder press': 'Dos plaqué, poignées à hauteur d\'oreilles, pousse sans cambrer.',
  'Développé militaire haltères': 'Assis dos droit, haltères à hauteur d\'oreilles, monte sans cogner en haut.',
  'Développé militaire barre': 'Fessiers et abdos serrés, la barre passe devant le visage, tête qui avance sous la barre.',
  'Développé Arnold': 'Paumes vers toi en bas, tourne les poignets en montant.',
  'Cable lateral raise': 'Léger : monte le coude jusqu\'à l\'épaule, pas plus. Si ça tire dans l\'épaule : passe.',
  'Dumbbell lateral raise': 'Coudes légèrement fléchis, monte jusqu\'à l\'horizontale, descends lentement.',
  'Pompes piquées (pike push-up)': 'Fesses hautes en V inversé, la tête descend vers le sol entre les mains.',
  'Pompes piquées mains surélevées': 'Mains sur un banc ou une marche, fesses hautes : la tête descend devant le support.',
  'Pompes piquées pieds surélevés': 'Pieds sur un banc, hanches au-dessus des épaules : la tête descend entre les mains.',
  'Développé épaules élastique': 'Debout sur l\'élastique, mains à hauteur d\'épaules, pousse vers le plafond sans cambrer.',
  'Pompes sur les genoux': 'Genoux au sol, corps droit des genoux à la tête, poitrine vers le sol.',
  'Pompes contre un mur': 'Mains sur le mur à hauteur d\'épaules, un grand pas en arrière, corps droit : la poitrine vient vers le mur.',
  'Squat sur chaise (assis-debout)': 'Assieds-toi doucement sur la chaise et relève-toi sans t\'aider des mains, pieds à plat.',
  'Fentes arrière avec appui': 'Une main sur un dossier ou un mur, recule une jambe et descends le genou vers le sol, buste droit.',
  'Planche sur les genoux (secondes)': 'Coudes sous les épaules, genoux au sol, corps droit des genoux à la tête.',
  'Gainage latéral sur les genoux (secondes)': 'Coude sous l\'épaule, genoux pliés au sol, monte les hanches et garde-les alignées.',
  'Cable pushdown': 'Coudes collés au corps, seul l\'avant-bras bouge.',
  'Overhead cable extension': 'Coudes vers l\'avant, étire bien le triceps en bas.',
  'Dips sur banc': 'Mains au bord du banc, descends jusqu\'à 90° au coude, jambes tendues pour durcir.',
  'Barre au front (EZ)': 'Coudes fixes pointés au plafond, la barre descend vers le front.',
  'Lat pulldown': 'Buste légèrement en arrière, tire la barre vers le haut de la poitrine en sortant la poitrine.',
  'Tirage prise serrée': 'Coudes vers le bas et l\'arrière, poitrine sortie.',
  'Tractions assistées': 'Départ bras tendus, menton au-dessus de la barre, descente contrôlée.',
  'Tractions': 'Départ bras tendus, poitrine vers la barre, descente contrôlée.',
  'Tirage vertical élastique': 'Élastique accroché en hauteur, tire les coudes vers les hanches.',
  'Rowing assis': 'Dos droit, tire vers le nombril en serrant les omoplates.',
  'Rowing machine appui pectoral': 'Poitrine collée au support : seul le dos travaille.',
  'Rowing haltère un bras': 'Main et genou sur le banc, dos plat, tire le coude vers la hanche.',
  'Rowing barre buste penché': 'Buste à 45°, dos plat, tire vers le bas du ventre.',
  'Rowing inversé (sous une table ou une barre)': 'Corps droit comme une planche, tire la poitrine vers la barre. Pieds surélevés pour durcir.',
  'Rowing élastique': 'Assis jambes tendues, élastique autour des pieds, tire vers le nombril.',
  'Face pull': 'Léger : tire vers le visage en écartant les mains, coudes hauts.',
  'Oiseau haltères': 'Buste penché, dos plat, monte les coudes sur les côtés sans élan.',
  'Curl biceps haltère': 'Coudes fixes le long du corps, descends complètement.',
  'Curl marteau': 'Paumes face à face, coudes fixes.',
  'Curl barre EZ': 'Coudes fixes, pas d\'élan du dos.',
  'Curl incliné haltères': 'Banc à 45°, bras pendants : étirement maximal en bas.',
  'Curl élastique': 'Debout sur l\'élastique, coudes fixes.',
  'Abdominal machine': 'Enroule le buste, expire en bas.',
  'Crunch': 'Bas du dos au sol, enroule les épaules, expire en haut.',
  'Planche (secondes)': 'Coudes sous les épaules, fessiers serrés, pas de creux dans le dos.',
  'Gainage latéral (secondes)': 'Coude sous l\'épaule, hanches hautes et alignées.',
  'Dead bug': 'Bas du dos plaqué au sol, bras et jambe opposés qui s\'éloignent lentement.',
  'Relevés de genoux allongé': 'Mains sous les fesses, bas du dos au sol, genoux vers la poitrine.',
  'Presse à cuisses': 'Pieds largeur d\'épaules, descends jusqu\'à ~90°, ne verrouille pas les genoux en haut.',
  'Hack squat machine': 'Dos plaqué, pieds un peu en avant, descends jusqu\'à 90°.',
  'Leg extension': 'Monte en contrôlant, marque 1 s en haut.',
  'Squat barre': 'Barre sur les trapèzes, pieds largeur d\'épaules, descends cuisses au moins parallèles, dos neutre.',
  'Goblet squat': 'Haltère contre la poitrine, coudes entre les genoux en bas, talons au sol.',
  'Fentes haltères': 'Grand pas, genou arrière vers le sol, buste droit.',
  'Fentes bulgares': 'Pied arrière sur le banc, descends droit, le genou avant au-dessus du pied.',
  'Squat poids du corps': 'Pieds largeur d\'épaules, descends cuisses parallèles, talons au sol, dos droit.',
  'Fentes marchées (poids du corps)': 'Grands pas, genou arrière vers le sol, buste droit.',
  'Squat bulgare (poids du corps)': 'Pied arrière sur une chaise, descends droit.',
  'Step-up haltères': 'Pousse sur la jambe du dessus, ne te lance pas avec l\'autre.',
  'Leg curl': 'Ramène le talon vers la fesse en contrôlant la descente.',
  'Leg curl assis': 'Bassin plaqué, descente lente.',
  'Soulevé de terre roumain haltères': 'Jambes presque tendues, haltères le long des cuisses, pousse les fesses en arrière, dos plat, remonte en serrant les fessiers.',
  'Soulevé de terre roumain barre': 'Barre le long des cuisses, fesses en arrière, dos plat, remonte en serrant les fessiers.',
  'Soulevé de terre': 'Barre contre les tibias, dos plat, pousse le sol avec les jambes. Technique d\'abord.',
  'Soulevé de terre roumain une jambe (poids du corps)': 'Jambe libre en arrière, buste qui bascule en avant, dos plat, main vers le sol.',
  'Hip thrust machine': 'Menton rentré, pousse avec les talons, serre les fessiers en haut 1 s.',
  'Hip thrust barre': 'Haut du dos sur le banc, menton rentré, serre les fessiers en haut 1 s.',
  'Glute bridge': 'Allongé genoux pliés, pousse les hanches vers le haut, serre 1 s.',
  'Pont fessier une jambe': 'Une jambe tendue, pousse avec le talon au sol, hanches alignées.',
  'Abducteurs machine': 'Buste penché en avant pour mieux sentir les fessiers.',
  'Mollets (machine)': 'Amplitude complète : étire bien en bas, monte sur la pointe.',
  'Mollets à la presse': 'Talons dans le vide, amplitude complète.',
  'Mollets debout (poids du corps)': 'Sur une marche, talons dans le vide, 1 s en haut.',
  'Good morning poids du corps': 'Mains sur les hanches, genoux souples : pousse les fesses en arrière, dos plat, jusqu\'à sentir l\'arrière des cuisses.',
};
export const cueOf = (name) => CUES[name] || '';

/* ---------- Charge de départ suggérée ----------
   Pour une première fois sur un exercice : une fraction prudente du poids de corps, selon le mouvement et le
   matériel (haltères : par main), ajustée au niveau. Le but est de laisser 2 à 3 reps en réserve, pas de tester. */
export const START_RATIO = { hpush: { m: 0.45, b: 0.4, d: 0.12 }, vpush: { m: 0.3, b: 0.3, d: 0.08 }, hpull: { m: 0.45, b: 0.35, d: 0.15 }, vpull: { m: 0.5 },
  squat: { m: 0.8, b: 0.5, d: 0.15 }, hinge: { m: 0.6, b: 0.5, d: 0.15 }, lunge: { d: 0.1 }, calf: { m: 0.5, d: 0.12 }, core: { m: 0.3 },
  iso: { m: 0.2, b: 0.2, d: 0.06 } };
export function suggestWeight(name, p = profileOf(), bodyweight = weightStatus().now) {
  const c = catalogOf(name);
  if (!c || c.bw || !bodyweight) return null;
  let r = START_RATIO[c.pattern]?.[c.equip] ?? START_RATIO.iso[c.equip] ?? 0.1;
  const n = fold(name);
  if (/hack squat/.test(n)) r = 0.5; if (/leg extension|leg curl/.test(n)) r = 0.3; if (/hip thrust/.test(n)) r = 0.6;
  if (/lateral raise|elevations laterales|frontales|oiseau|kickback/.test(n)) r = c.equip === 'd' ? 0.04 : 0.1;
  if (/pec deck|ecarte poulie|abducteurs|abdominal machine|mollets/.test(n)) r = Math.max(r, 0.3);
  r *= { new: 1, mid: 1.35, adv: 1.7 }[p.level] || 1;
  if (p.sex === 'f') r *= 0.75;
  if (p.age >= 65) r *= 0.7; else if (p.age >= 50) r *= 0.85;   // on démarre plus prudemment : tendons et articulations s'adaptent moins vite
  const bar = barW(barOf(name)), inc = incU(c.inc || 2.5);
  return Math.max(bar, inc, roundTo(fromKg(bodyweight * r), inc));   // poids du corps en kg, charge dans l'unité choisie
}

/** Applique un profil complet : programme, nutrition, objectif de poids, pesée du jour. */
export function applyPlan(p, weight, goalKg, months, { keepProgram = false } = {}) {
  const k = dk();
  S.settings.profile = { goal: p.goal, sex: p.sex, age: p.age, height: p.height, level: p.level, equip: p.equip, days: p.days, minutes: p.minutes, daily: p.daily || 'sit',
    cardio: p.cardio || 'none', cardioAct: p.cardioAct || 'walk', cardioLv: p.cardioLv ?? 0, cardioDays: p.cardioDays || 1, builtAt: k };
  S.settings.goal = p.goal;
  S.settings.perWeek = Math.min(7, p.days + (p.cardio === 'add' ? cardioSplit(p).cardio : 0));
  if (weight) {
    S.weights = S.weights.filter((w) => w.date !== k).concat({ date: k, kg: weight });
    const target = goalKg || weightGoalFor(p, weight, months).kg;
    const n = nutritionFor(p, weight, round1((target - weight) / (months || 6)));
    S.settings.kcal = n.kcal; S.settings.protein = n.protein; S.settings.kcalSince = k;
    const end = addDays(k, Math.round((months || 6) * 30.4));
    S.settings.plan = [{ date: k, kg: weight }, { date: end, kg: target }];
  }
  if (!keepProgram) {
    // les charges déjà connues (ancien programme, remplacements) sont reprises exercice par exercice
    const known = new Map<any, any>();
    for (const x of S.templates.flatMap((t) => t.exercises)) if (x.w != null || !known.has(norm(x.name))) known.set(norm(x.name), x);
    const next = buildProgram(p);
    for (const t of next) t.exercises = t.exercises.map((x) => { const o = known.get(norm(x.name)); return o && o.w != null ? { ...x, w: o.w, reps: o.reps, min: o.min, max: o.max, fails: o.fails || 0 } : x; });
    // parcours cardio déjà commencés : on garde le palier atteint (s'il est plus loin)
    const was = new Map<any, any>(S.templates.filter((t) => t.cardio).map((t) => [t.cardio.track, t.cardio]));
    for (const t of next) if (t.cardio && was.has(t.cardio.track)) { const o = was.get(t.cardio.track); if (o.stage > t.cardio.stage) Object.assign(t.cardio, { stage: Math.min(o.stage, t.cardio.top ?? o.stage), ok: o.ok || 0, bad: o.bad || 0 }); }
    S.templates = next;
  }
  if (!S.settings.seasonStart) S.settings.seasonStart = k;
}
