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
const src = ['rank.js', 'app.js'].map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n;\n');
vm.runInContext(`${src}
;globalThis.T = { get S() { return S; }, set S(v) { S = v; }, UI, defaults, load, nextPrescription, stagnation, rankOf, rankKey, nextRank,
  streak, foodStatus, kcalOf, targetAt, dk, addDays, roundTo, KEY, ELITE_LP, validEAN };`, ctx, { filename: 'forme' });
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
test('les valeurs par défaut ne contiennent rien de perso', () => {
  const d = T.defaults();
  expect([d.settings.name, d.weights.length, d.templates.flatMap((t) => t.exercises).every((x) => x.w == null)], ['', 0, true]);
});

console.log(`\n${pass} réussi${pass > 1 ? 's' : ''}, ${fail} échoué${fail > 1 ? 's' : ''}\n`);
process.exit(fail ? 1 : 0);
