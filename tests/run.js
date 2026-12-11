// Tests de la logique de Forme : progression, rangs, série, calories, migration des données.
// Lancer avant chaque mise en ligne :  node tests/run.js
// L'app est chargée dans un faux navigateur minimal : seuls les calculs sont testés, pas l'affichage.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

/* ---------- Faux navigateur : tout objet DOM est un « bouchon » qui accepte tout ---------- */
const stub = new Proxy(function () {}, {
  get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : k === 'length' ? 0 : stub),
  set: () => true,
  apply: () => stub,
  construct: () => stub,
});
const store = new Map();
const ctx = {
  console, setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
  requestAnimationFrame: () => 0, Intl, Date, Math, JSON, Promise, Set, Map,
  localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
  document: stub, navigator: {}, location: { protocol: 'file:', reload() {} }, indexedDB: stub, matchMedia: () => ({ matches: false }),
  confirm: () => true, alert: () => {}, fetch: () => Promise.reject(new Error('hors ligne')),
};
ctx.window = ctx; ctx.globalThis = ctx; ctx.addEventListener = () => {}; ctx.removeEventListener = () => {};
vm.createContext(ctx);

const root = path.join(__dirname, '..');
// Chaque fichier tourne comme un <script> séparé, dans l'ordre d'index.html (comme dans le navigateur).
const order = [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
for (const f of [...order, 'js/ciqual.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
vm.runInContext(`globalThis.T = { get S() { return S; }, set S(v) { S = v; }, UI, defaults, load, nextPrescription, stagnation, rankOf, rankKey, nextRank,
  streak, foodStatus, kcalOf, targetAt, dk, addDays, roundTo, KEY, ELITE_LP, validEAN, platesFor, warmupSets, barOf, e1rm, bestE1rm, recovery, tplFatigue, fold, BASE, CIQUAL, FOODS, save, BAK, BAK_DAY, mealListHTML, liftFun, sessionVolume, sessionSets, muscleSets, weekStreak, periodStats, BADGES, earnedBadges, activityGrid };`, ctx, { filename: 'export' });
const T = ctx.T;

/* ---------- Mini-outil de test ---------- */
let pass = 0, fail = 0;
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function test(name, fn) {
  T.S = T.defaults(); T.S.onboarded = true;
  try { fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n      ${e.message}`); }
}
function expect(actual, expected, what = '') {
  if (!eq(actual, expected)) throw new Error(`${what} attendu ${JSON.stringify(expected)}, obtenu ${JSON.stringify(actual)}`);
}
const today = T.dk(), day = (n) => T.addDays(today, -n);
const ex = (o) => ({ name: 'Chest press', sets: 3, min: 8, reps: 10, max: 12, w: 50, inc: 2.5, fails: 0, ...o });

console.log('\nProgression');
test('réussi sous le haut de fourchette : une rep de plus', () => {
  const p = T.nextPrescription(ex({ outcome: 'done' }));
  expect([p.kind, p.w, p.reps], ['reps', 50, 11]);
});
test('réussi au haut de fourchette : la charge monte, retour au bas', () => {
  const p = T.nextPrescription(ex({ reps: 12, outcome: 'done' }));
  expect([p.kind, p.w, p.reps], ['weight', 52.5, 8]);
});
test('facile avec beaucoup de reps : la charge monte', () => {
  const p = T.nextPrescription(ex({ reps: 10, outcome: 'easy', actual: 15 }));
  expect([p.kind, p.w, p.reps], ['weight', 52.5, 8]);
});
test('raté une fois : on retente', () => {
  const p = T.nextPrescription(ex({ outcome: 'fail', actual: 8 }));
  expect([p.kind, p.w, p.fails], ['retry', 50, 1]);
});
test('raté deux fois : on allège d\'environ 10 %', () => {
  const p = T.nextPrescription(ex({ outcome: 'fail', actual: 7, fails: 1 }));
  expect([p.kind, p.w, p.reps, p.fails], ['deload', 45, 8, 0]);
});
test('sans charge au max : on reste au max', () => {
  const p = T.nextPrescription(ex({ w: null, reps: 12, outcome: 'done' }));
  expect([p.kind, p.reps], ['max', 12]);
});
test('stagnation : 4 séances sans mieux', () => {
  T.S.sessions = [52.5, 52.5, 52.5, 52.5, 52.5].map((w, i) => ({ date: day(10 - i), name: 'Push', results: [{ name: 'Chest press', w, reps: 10, outcome: 'done' }] }));
  expect(T.stagnation('Chest press'), { since: 4 });
  T.S.sessions.push({ date: today, name: 'Push', results: [{ name: 'Chest press', w: 55, reps: 10, outcome: 'done' }] });
  expect(T.stagnation('Chest press'), null);
});

console.log('\nRangs');
test('paliers', () => {
  expect([0, 99, 100, 299, 300, 1499, 1500, 2000].map((lp) => T.rankOf(lp).label),
    ['Bronze III', 'Bronze III', 'Bronze II', 'Bronze I', 'Argent III', 'Diamant I', 'Élite', 'Élite']);
  expect(T.ELITE_LP, 1500);
});
test('palier suivant', () => {
  expect([0, 250, 1450, 1500].map((lp) => T.nextRank(T.rankOf(lp))), ['Bronze II', 'Argent III', 'Élite', null]);
});
test('une promotion est toujours « plus haut »', () => {
  for (let lp = 0; lp < 1500; lp += 100) if (T.rankKey(T.rankOf(lp + 100)) <= T.rankKey(T.rankOf(lp))) throw new Error(`pas de promotion à ${lp + 100}`);
});

console.log('\nSérie');
test('séances et calories atteintes comptent, aujourd\'hui en attente', () => {
  T.S.sessions = [{ date: day(1), name: 'Push', results: [] }, { date: day(2), name: 'Pull', results: [] }];
  T.S.food[day(3)] = 'ok';
  expect([T.streak().n, T.streak().todayOn], [3, false]);
  T.S.food[today] = 'ok';
  expect([T.streak().n, T.streak().todayOn], [4, true]);
});
test('un trou casse la série, le record reste', () => {
  T.S.food = { [day(1)]: 'ok', [day(5)]: 'ok', [day(6)]: 'ok', [day(7)]: 'ok' };
  expect([T.streak().n, T.streak().best], [1, 3]);
});

console.log('\nCalories');
test('repas : 100 % = atteint, 85 % = presque, en dessous = non (jour passé)', () => {
  T.S.settings.kcal = 3000;
  T.S.meals = { [day(1)]: [{ kcal: 3000 }], [day(2)]: [{ kcal: 2600 }], [day(3)]: [{ kcal: 1000 }], [today]: [{ kcal: 1000 }] };
  expect([day(1), day(2), day(3), today].map(T.foodStatus), ['ok', 'mid', 'no', null]);
});
test('le bilan rapide prime sur les repas', () => {
  T.S.meals = { [day(1)]: [{ kcal: 500 }] }; T.S.food[day(1)] = 'ok';
  expect(T.foodStatus(day(1)), 'ok');
});

console.log('\nCode-barres');
test('clé de contrôle : vrais codes acceptés, erreurs de lecture écartées', () => {
  expect(['3017620422003', '5449000000996', '96385074', '036000291452'].map(T.validEAN), [true, true, true, true]);
  expect(['3017620422004', '301762042200', '12345', 'abc'].map(T.validEAN), [false, false, false, false]);
});

console.log('\nÉchauffement et disques');
test('disques : 100 kg à la barre = 25 + 15 par côté', () => {
  expect(T.platesFor(100, 'bar').list, [25, 15]);
  expect([T.platesFor(62.5, 'bar').list, T.platesFor(62.5, 'bar').rest], [[20, 1.25], 0]);
  expect([T.platesFor(67.5, 'machine').list, T.platesFor(67.5, 'machine').rest], [[25, 5, 2.5, 1.25], 0]);
  expect(T.platesFor(61, 'bar').rest, 0.5);
  expect(T.platesFor(20, 'bar').empty, true);
  expect(T.platesFor(140, 'machine').list, [25, 25, 20]);
});
test('disques : type deviné d\'après le nom', () => {
  expect(['Hip thrust barre', 'Barre au front (EZ)', 'Presse à cuisses', 'Lat pulldown'].map(T.barOf), ['bar', 'ez', 'machine', 'none']);
});
test('échauffement : 3 séries légères au 1er exercice lourd, rien en dessous de 20 kg', () => {
  const items = [{ name: 'Chest press (prise horizontale)', w: 60, inc: 2.5 }, { name: 'Développé incliné machine', w: 50, inc: 2.5 }, { name: 'Lat pulldown', w: 15, inc: 2.5 }];
  expect(T.warmupSets(items[0], 0, items), [{ w: 25, reps: 8 }, { w: 35, reps: 5 }, { w: 47.5, reps: 2 }]);
  expect(T.warmupSets(items[1], 1, items), null);   // les pecs sont déjà chauds
  expect(T.warmupSets(items[2], 2, items), null);   // trop léger
});

console.log('\nForce et récupération');
test('force max estimée (Epley)', () => {
  expect(T.e1rm({ w: 60, reps: 10, outcome: 'done' }), 80);
  expect(T.e1rm({ w: 60, reps: 10, actual: 7, outcome: 'fail' }), 74);
  expect(T.e1rm({ w: 60, reps: 10, outcome: 'skip' }), null);
});
test('récupération : pecs fatigués juste après, prêts 3 jours plus tard', () => {
  const end = Date.now() - 10 * 3600e3;
  T.S.sessions = [{ date: day(0), end, name: 'Push', results: [{ name: 'Chest press (prise horizontale)', w: 50, reps: 10, outcome: 'done' }, { name: 'Cable pushdown', w: 20, reps: 12, outcome: 'done' }] }];
  const r = T.recovery();
  expect([r['Pectoraux'].state, r['Triceps'].state], ['tired', 'tired']);
  const later = T.recovery(end + 40 * 3600e3);
  expect([later['Pectoraux'].state, later['Triceps'].state], ['mid', 'mid']);
  const after = T.recovery(end + 73 * 3600e3);
  expect([after['Pectoraux'].state, after['Triceps'].state], ['ready', 'ready']);
  const push = T.S.templates.find((t) => t.id === 'push'), legs = T.S.templates.find((t) => t.id === 'legs');
  if (!(T.tplFatigue(legs).score < T.tplFatigue(push).score)) throw new Error('Legs devrait être conseillée après un Push');
});

console.log('\nAliments');
test('recherche sans accents', () => {
  expect(T.fold('Pâtes Crème Œuf'), 'pates creme oeuf');
  T.UI.mealSlot = 'Dîner';
  const html = T.mealListHTML('pates');
  if (!html.includes('Pâtes cuites') || !html.includes('Pâtes complètes cuites')) throw new Error('« pates » ne trouve pas les pâtes');
});
test('base d\'aliments : valeurs cohérentes (kcal ≈ 4 × prot. + 4 × gluc. + 9 × lip.)', () => {
  const bad = T.BASE.filter(([n, k, p, c, f, g]) => {
    if (![k, p, c, f, g].every((v) => typeof v === 'number' && v >= 0) || !g) return true;
    const calc = 4 * p + 4 * c + 9 * f;
    return k > 20 && Math.abs(calc - k) / k > 0.3 && !/bière|vin/i.test(n);   // l'alcool apporte des calories à part
  }).map(([n]) => n);
  expect(bad, []);
  const names = T.BASE.map(([n]) => n);
  expect(names.length, new Set(names).size, 'doublons :');
  if (names.length < 150) throw new Error(`seulement ${names.length} aliments`);
});
test('table Ciqual : chargée et trouvée par la recherche', () => {
  if (T.CIQUAL.length < 3000) throw new Error(`seulement ${T.CIQUAL.length} aliments Ciqual`);
  if (!T.CIQUAL.every(([n, k, p, c, f]) => n && [k, p, c, f].every((v) => typeof v === 'number' && v >= 0))) throw new Error('valeur invalide');
  T.UI.mealSlot = 'Dîner';
  const html = T.mealListHTML('lentille corail');
  if (!html.includes('Table Ciqual') || !html.includes('Lentille corail')) throw new Error('« lentille corail » introuvable');
});
test('portions : macros cohérentes avec les calories', () => {
  const bad = T.FOODS.filter(([n, k, p, c, f]) => Math.abs(4 * p + 4 * c + 9 * f - k) / k > 0.35).map(([n]) => n);
  expect(bad, []);
});
test('tonnage parlant', () => {
  expect([T.liftFun(100), T.liftFun(2500), T.liftFun(6000)], ['', 'soit le poids de 2 voitures', 'soit le poids d\'un éléphant']);
});

console.log('\nActivité et badges');
const mkS = (date, results, extra = {}) => ({ id: date + Math.random(), name: 'Push', date, duration: 3000, results, ...extra });
test('volume et séries d\'une séance (séries passées exclues, reps réelles si raté)', () => {
  const s = mkS(today, [
    { name: 'Chest press (prise horizontale)', sets: 3, reps: 10, w: 50, outcome: 'done' },
    { name: 'Cable pushdown', sets: 3, reps: 12, actual: 8, w: 20, outcome: 'fail' },
    { name: 'Face pull', sets: 3, reps: 15, w: 10, outcome: 'skip' },
  ]);
  expect([T.sessionVolume(s), T.sessionSets(s)], [3 * 10 * 50 + 3 * 8 * 20, 6]);
});
test('séries par muscle sur 7 jours (Dos regroupé)', () => {
  T.S.sessions = [mkS(day(2), [{ name: 'Lat pulldown', sets: 3, reps: 8, w: 50, outcome: 'done' }, { name: 'Rowing assis', sets: 3, reps: 10, w: 40, outcome: 'done' }]),
    mkS(day(10), [{ name: 'Lat pulldown', sets: 4, reps: 8, w: 50, outcome: 'done' }])];
  expect(T.muscleSets(day(6)), { 'Dos': 6 });
});
test('semaines d\'affilée à l\'objectif', () => {
  T.S.settings.perWeek = 2;
  const ws = (n) => T.addDays(T.dk(), -7 * n);
  T.S.sessions = [mkS(ws(1), []), mkS(T.addDays(ws(1), -1), []), mkS(ws(2), []), mkS(T.addDays(ws(2), -1), []), mkS(ws(4), [])];
  const n = T.weekStreak();
  if (n < 1 || n > 2) throw new Error(`attendu 1 ou 2 selon le jour de la semaine, obtenu ${n}`);
});
test('badges : premier pas et grosse séance', () => {
  T.S.sessions = [];
  expect(T.earnedBadges(), []);
  T.S.sessions = [mkS(today, [{ name: 'Presse à cuisses', sets: 5, reps: 10, w: 120, outcome: 'done', record: true }])];
  const e = T.earnedBadges();
  if (!e.includes('s1') || !e.includes('big') || !e.includes('r1')) throw new Error(e.join(','));
  if (new Set(T.BADGES.map((b) => b.id)).size !== T.BADGES.length) throw new Error('identifiants en double');
});
test('calendrier d\'activité : 18 semaines de 7 jours', () => {
  T.S.sessions = [mkS(today, [])];
  const html = T.activityGrid(18);
  expect([(html.match(/class="ag-col"/g) || []).length, (html.match(/<i /g) || []).length, (html.match(/l1/g) || []).length], [18, 126, 1]);
});

console.log('\nPoids et données');
test('courbe d\'objectif : interpolation entre deux dates', () => {
  T.S.settings.plan = [{ date: day(10), kg: 66 }, { date: T.addDays(today, 10), kg: 68 }];
  expect(T.targetAt(today), 67);
});
test('anciennes données : complétées sans perte', () => {
  const old = { settings: { name: 'X', kcal: 2800 }, templates: T.defaults().templates, sessions: [{ date: day(1), name: 'Push', results: [] }], weights: [{ date: day(1), kg: 70 }], food: { [day(1)]: 'ok' } };
  T.S = old; ctx.localStorage.setItem(T.KEY, JSON.stringify(old));
  const d = T.load();
  expect([d.settings.name, d.settings.kcal, d.sessions.length, d.weights.length, typeof d.meals, typeof d.library, d.onboarded], ['X', 2800, 1, 1, 'object', 'object', true]);
});
test('copie de secours : faite une fois par jour, reprise si la donnée est abîmée', () => {
  const ls = ctx.localStorage;
  ls.removeItem(T.BAK); ls.removeItem(T.BAK_DAY);
  T.S = T.load(); T.S.settings.name = 'Hier'; ls.setItem(T.KEY, JSON.stringify(T.S));
  T.S.settings.name = 'Aujourd\'hui'; T.save();
  expect(JSON.parse(ls.getItem(T.BAK)).settings.name, 'Hier');
  T.S.settings.name = 'Plus tard'; T.save();
  expect(JSON.parse(ls.getItem(T.BAK)).settings.name, 'Hier', 'une seule copie par jour :');
  ls.setItem(T.KEY, '{"settings": {"na');   // écriture coupée
  expect(T.load().settings.name, 'Hier');
});
test('les valeurs par défaut ne contiennent rien de perso', () => {
  const d = T.defaults();
  expect([d.settings.name, d.weights.length, d.templates.flatMap((t) => t.exercises).every((x) => x.w == null)], ['', 0, true]);
});

console.log(`\n${pass} réussi${pass > 1 ? 's' : ''}, ${fail} échoué${fail > 1 ? 's' : ''}\n`);
process.exit(fail ? 1 : 0);
