'use strict';
/* Forme · plan.js : le profil (objectif, corps, niveau, matériel, rythme) et ce qu'on en construit :
   le programme, les calories et protéines, l'objectif de poids. Utilisé au premier lancement et par
   « Refaire mon programme » dans Profil. Les fichiers js/*.js partagent leurs variables. */

/* ---------- Objectifs ---------- */
// dir : sens attendu du poids (+1 monte, −1 descend, 0 stable) · kcal : écart par rapport à la dépense ·
// prot : g de protéines par kg · rate : kg par mois selon le niveau [débutant, intermédiaire, confirmé]
const GOALS = {
  muscle: { name: 'Prendre du muscle', short: 'Muscle', icon: 'dumbbell', dir: 1, kcal: 0.12, prot: 2.0, rate: [1.0, 0.7, 0.4],
    desc: 'Un léger surplus de calories, des charges qui montent, du repos : tu construis.' },
  fat: { name: 'Perdre du gras', short: 'Sèche', icon: 'flame', dir: -1, kcal: -0.18, prot: 2.2, rate: [-1.6, -1.6, -1.2],
    desc: 'Un déficit raisonnable et beaucoup de protéines pour garder le muscle en perdant le gras.' },
  fit: { name: 'Rester en forme', short: 'Forme', icon: 'check', dir: 0, kcal: 0, prot: 1.6, rate: [0, 0, 0],
    desc: 'Entretenir muscle, force et énergie, sans compter chaque calorie.' },
  strength: { name: 'Gagner en force', short: 'Force', icon: 'up', dir: 1, kcal: 0.06, prot: 1.8, rate: [0.5, 0.3, 0.2],
    desc: 'Des séries plus courtes et plus lourdes sur les gros mouvements, des repos plus longs.' },
};
const LEVELS = { new: { name: 'Débutant', sub: 'moins de 6 mois de muscu' }, mid: { name: 'Intermédiaire', sub: '6 mois à 2 ans' }, adv: { name: 'Confirmé', sub: 'plus de 2 ans, régulier' } };
const EQUIPS = { gym: { name: 'Salle de sport', sub: 'machines, poulies, barres, haltères' }, home: { name: 'À la maison', sub: 'haltères, banc, élastiques' }, bw: { name: 'Poids du corps', sub: 'sans matériel, ou juste un élastique' } };

/** Profil par défaut (tout est modifiable dans Profil). */
const defaultProfile = () => ({ goal: 'muscle', sex: null, age: null, height: null, level: 'new', equip: 'gym', days: 3, minutes: 45 });
const profileOf = () => ({ ...defaultProfile(), days: Math.min(6, Math.max(2, S.settings.perWeek || 3)), ...(S.settings.profile || {}), goal: S.settings.goal || S.settings.profile?.goal || 'muscle' });

/* ---------- Nutrition : dépense estimée, calories cibles, protéines ----------
   Métabolisme de base (Mifflin-St Jeor), × un facteur d'activité qui monte avec les séances, puis l'écart de l'objectif. */
function bmr(p, weight) {
  if (!weight || !p.height || !p.age) return null;
  const base = 10 * weight + 6.25 * p.height - 5 * p.age;
  return p.sex === 'm' ? base + 5 : p.sex === 'f' ? base - 161 : base - 78;
}
function nutritionFor(p, weight) {
  const g = GOALS[p.goal] || GOALS.muscle;
  const b = bmr(p, weight);
  // sans âge/taille : repères simples par kilo (comme avant), sinon dépense estimée
  const tdee = b ? b * (1.35 + 0.06 * Math.min(6, p.days || 3)) : weight * (g.dir > 0 ? 40 : g.dir < 0 ? 30 : 34);
  let kcal = tdee * (1 + g.kcal);
  if (g.dir > 0) kcal = Math.max(kcal, tdee + 250);          // un vrai surplus, même petit gabarit
  if (g.dir < 0) kcal = Math.max(kcal, tdee - 600, b ? b * 1.1 : 1200);   // jamais sous le métabolisme de base
  return { kcal: roundTo(kcal, 50), protein: roundTo(weight * g.prot, 5), tdee: Math.round(tdee), bmr: b ? Math.round(b) : null };
}
/** Objectif de poids proposé : rythme réaliste selon l'objectif et le niveau, sur « months » mois. */
function weightGoalFor(p, weight, months = 6) {
  const g = GOALS[p.goal] || GOALS.muscle, li = { new: 0, mid: 1, adv: 2 }[p.level] || 0;
  let rate = g.rate[li];
  if (g.dir < 0) rate = Math.max(rate, -weight * 0.005 * 4.33);   // au plus ~0,5 % du poids par semaine (le muscle reste)
  return { kg: round1(weight + rate * months), months, rate: round1(rate) };
}

/* ---------- Programme : la trame par nombre de jours, puis les exercices qui vont avec le matériel ----------
   Chaque séance est une liste de « créneaux » (schéma + groupe). Les premiers créneaux sont les plus
   importants : si le temps manque, on retire les derniers. */
const SPLITS = {
  2: [['Full body A', 'fullA'], ['Full body B', 'fullB']],
  3: [['Full body A', 'fullA'], ['Full body B', 'fullB'], ['Full body C', 'fullC']],
  '3x': [['Push', 'push'], ['Pull', 'pull'], ['Legs', 'legs']],
  4: [['Haut A', 'upperA'], ['Bas A', 'lowerA'], ['Haut B', 'upperB'], ['Bas B', 'lowerB']],
  5: [['Haut', 'upperA'], ['Bas', 'lowerA'], ['Push', 'push'], ['Pull', 'pull'], ['Legs', 'legs']],
  6: [['Push A', 'push'], ['Pull A', 'pull'], ['Legs A', 'legs'], ['Push B', 'pushB'], ['Pull B', 'pullB'], ['Legs B', 'legsB']],
};
// [schéma, groupe, variante] · variante : 0 premier choix, 1 second (pour varier entre A et B)
const PSLOTS = {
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
const COMPOUND = ['hpush', 'vpush', 'hpull', 'vpull', 'squat', 'hinge', 'lunge'];

/** Candidats du catalogue pour un créneau, du plus adapté au moins adapté (niveau et matériel). */
function candidates(pattern, group, p) {
  const allow = EQUIP_SETS[p.equip] || EQUIP_SETS.gym;
  const list = (CATALOG[group] || []).filter((c) => allow.includes(c[5]));
  const byPat = list.filter((c) => c[6] === pattern);
  const pool = byPat.length ? byPat : list.filter((c) => (pattern === 'iso' ? true : COMPOUND.includes(c[6])));
  // débutant : machines et poids du corps d'abord (technique simple) ; confirmé : barres et haltères d'abord
  const pref = p.level === 'adv' ? 'bdmgwe' : p.level === 'mid' ? 'mdbgwe' : 'mdwgbe';
  const hard = /sauté|pistol|nordic|déclinées|front squat|soulevé de terre$/i;
  let out = pool.length ? pool : list;
  if (p.level === 'new') { const easy = out.filter((c) => !hard.test(c[0])); if (easy.length) out = easy; }   // débutant : pas de mouvements techniques
  return out.slice().sort((a, b) => pref.indexOf(a[5]) - pref.indexOf(b[5]));
}

/** Un exercice de programme pour un créneau, réglé selon l'objectif et le niveau. */
function slotExercise([pattern, group, variant], p, used) {
  const cands = candidates(pattern, group, p).filter((c) => !used.has(norm(c[0])));
  if (!cands.length) return null;
  const c = cands[Math.min(variant, cands.length - 1)];
  used.add(norm(c[0]));
  const compound = COMPOUND.includes(c[6]), bw = c[7] === 'bw';
  let [min, reps, max] = [c[1], c[2], c[3]], inc = c[4] || 2.5;
  if (p.goal === 'strength' && compound && !bw) { [min, reps, max] = [4, 5, 6]; inc = Math.max(inc, 2.5); }
  if (p.goal === 'fit' && !bw) { min += 2; reps += 2; max += 2; }
  const sets = p.level === 'adv' ? (compound ? 4 : 3) : p.level === 'mid' ? 3 : compound ? 3 : 2;
  const rest = p.goal === 'strength' && compound ? 150 : compound ? 120 : c[6] === 'core' || c[6] === 'calf' ? 60 : 75;
  const x = E(c[0], sets, [min, reps, max], null, inc, rest);
  if (bw) x.bw = true;
  return x;
}
/** Durée estimée d'une séance (minutes), comme sur l'accueil. */
const tplMinutes = (exs) => Math.round(exs.reduce((m, x) => m + x.sets * ((x.rest || 90) + 45), 0) / 60);

/** Les séances d'un profil : trame selon les jours, exercices qui tiennent dans la durée, plus une séance express de secours. */
function buildProgram(p) {
  const key = p.days === 3 && p.level !== 'new' ? '3x' : Math.min(6, Math.max(2, p.days || 3));
  const split = SPLITS[key] || SPLITS[3];
  const minutes = p.minutes || 45;
  const make = (name, slotKey, rotation = true) => {
    const used = new Set(), exs = [];
    for (const slot of PSLOTS[slotKey]) {
      const x = slotExercise(slot, p, used);
      if (!x) continue;
      if (exs.length >= 3 && tplMinutes([...exs, x]) > minutes + 4) break;
      exs.push(x);
      if (exs.length >= (minutes >= 75 ? 8 : minutes >= 60 ? 7 : minutes >= 45 ? 6 : 4)) break;
    }
    return { id: uid(), name, rotation, exercises: exs, emergency: !rotation };
  };
  const out = split.map(([name, slotKey]) => make(name, slotKey));
  const ex = make('Express (20 min)', 'express', false);
  ex.exercises = ex.exercises.slice(0, 4).map((x) => ({ ...x, sets: 2 }));
  out.push(ex);
  return out;
}

/* ---------- Charge de départ suggérée ----------
   Pour une première fois sur un exercice : une fraction prudente du poids de corps, selon le mouvement et le
   matériel (haltères : par main), ajustée au niveau. Le but est de laisser 2 à 3 reps en réserve, pas de tester. */
const START_RATIO = { hpush: { m: 0.45, b: 0.4, d: 0.12 }, vpush: { m: 0.3, b: 0.3, d: 0.08 }, hpull: { m: 0.45, b: 0.35, d: 0.15 }, vpull: { m: 0.5 },
  squat: { m: 0.8, b: 0.5, d: 0.15 }, hinge: { m: 0.6, b: 0.5, d: 0.15 }, lunge: { d: 0.1 }, calf: { m: 0.5, d: 0.12 }, core: { m: 0.3 },
  iso: { m: 0.2, b: 0.2, d: 0.06 } };
function suggestWeight(name, p = profileOf(), bodyweight = weightStatus().now) {
  const c = catalogOf(name);
  if (!c || c.bw || !bodyweight) return null;
  let r = START_RATIO[c.pattern]?.[c.equip] ?? START_RATIO.iso[c.equip] ?? 0.1;
  const n = fold(name);
  if (/hack squat/.test(n)) r = 0.5; if (/leg extension|leg curl/.test(n)) r = 0.3; if (/hip thrust/.test(n)) r = 0.6;
  if (/lateral raise|elevations laterales|frontales|oiseau|kickback/.test(n)) r = c.equip === 'd' ? 0.04 : 0.1;
  if (/pec deck|ecarte poulie|abducteurs|abdominal machine|mollets/.test(n)) r = Math.max(r, 0.3);
  r *= { new: 1, mid: 1.35, adv: 1.7 }[p.level] || 1;
  if (p.sex === 'f') r *= 0.75;
  const bar = BARS[barOf(name)]?.w || 0, inc = c.inc || 2.5;
  return Math.max(bar, inc, roundTo(bodyweight * r, inc));
}

/** Applique un profil complet : programme, nutrition, objectif de poids, pesée du jour. */
function applyPlan(p, weight, goalKg, months, { keepProgram = false } = {}) {
  const k = dk();
  S.settings.profile = { goal: p.goal, sex: p.sex, age: p.age, height: p.height, level: p.level, equip: p.equip, days: p.days, minutes: p.minutes, builtAt: k };
  S.settings.goal = p.goal;
  S.settings.perWeek = p.days;
  if (weight) {
    S.weights = S.weights.filter((w) => w.date !== k).concat({ date: k, kg: weight });
    const n = nutritionFor(p, weight);
    S.settings.kcal = n.kcal; S.settings.protein = n.protein; S.settings.kcalSince = k;
    const end = addDays(k, Math.round((months || 6) * 30.4));
    S.settings.plan = [{ date: k, kg: weight }, { date: end, kg: goalKg || weightGoalFor(p, weight, months).kg }];
  }
  if (!keepProgram) {
    // les charges déjà connues (ancien programme, remplacements) sont reprises exercice par exercice
    const known = new Map();
    for (const x of S.templates.flatMap((t) => t.exercises)) if (x.w != null || !known.has(norm(x.name))) known.set(norm(x.name), x);
    const next = buildProgram(p);
    for (const t of next) t.exercises = t.exercises.map((x) => { const o = known.get(norm(x.name)); return o && o.w != null ? { ...x, w: o.w, reps: o.reps, min: o.min, max: o.max, fails: o.fails || 0 } : x; });
    S.templates = next;
  }
  if (!S.settings.seasonStart) S.settings.seasonStart = k;
}
