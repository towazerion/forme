'use strict';

/* =========================================================
   Forme : ton coach de salle. Il te dit quoi faire, tu valides.
   Les données restent sur l'appareil (localStorage).
   ========================================================= */

const KEY = 'forme.v3';
const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const z2 = (n) => String(n).padStart(2, '0');
const dk = (d = new Date()) => `${d.getFullYear()}-${z2(d.getMonth() + 1)}-${z2(d.getDate())}`;
const fromKey = (k) => new Date(k + 'T12:00:00');
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dk(d); };
const daysBetween = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 864e5);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const norm = (s) => String(s || '').trim().toLowerCase();
/** Pour la recherche : sans accents ni majuscules (« pates » trouve « Pâtes »). */
const fold = (s) => norm(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe');
const num = (v) => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
const round1 = (n) => Math.round(n * 10) / 10;
const kg = (n) => String(round1(n)).replace('.', ',');
const fmtDate = (k, opts = { weekday: 'short', day: 'numeric', month: 'short' }) => fromKey(k).toLocaleDateString('fr-FR', opts);
const fmtDur = (sec) => { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return h ? `${h}:${z2(m)}:${z2(s)}` : `${m}:${z2(s)}`; };

/* ---------------- Programme de départ : Push / Pull / Legs, surtout des machines ---------------- */

// name, séries, [reps min, reps actuelles, reps max], charge (kg, null = à choisir à la 1re séance), palier, repos (s), note
// Double progression : on monte les reps jusqu'au max de la fourchette, puis la charge (et on repart au min).
const E = (name, sets, [min, reps, max], w, inc, rest, note = '') => ({ id: uid(), name, sets, min, reps, max, w, inc, rest, note, fails: 0 });

function defaultLegs() {
  // Que des machines guidées : technique simple et sûre.
  return [
    E('Presse à cuisses', 3, [8, 10, 12], null, 5, 120, 'Pieds largeur d\'épaules, descends jusqu\'à ~90°, ne verrouille pas les genoux en haut.'),
    E('Leg extension', 3, [10, 12, 15], null, 2.5, 75, 'Monte en contrôlant, marque 1 s en haut.'),
    E('Leg curl', 3, [10, 12, 15], null, 2.5, 75),
    E('Hip thrust machine', 3, [8, 10, 12], null, 5, 90, 'Si la machine n\'existe pas dans ta salle, passe l\'exercice.'),
    E('Mollets (machine)', 3, [12, 15, 20], null, 5, 60, 'Amplitude complète : étire bien en bas.'),
  ];
}

function defaultTemplates() {
  const push = [
    E('Chest press (prise horizontale)', 3, [6, 8, 10], null, 2.5, 120),
    E('Converging chest press', 3, [8, 10, 12], null, 2.5, 90),
    E('Cable lateral raise', 3, [12, 15, 20], null, 1, 60, 'Léger et sans douleur. Si ça tire dans l\'épaule : passe.'),
    E('Machine shoulder press', 3, [8, 10, 12], null, 2.5, 90),
    E('Cable pushdown', 3, [10, 12, 15], null, 2.5, 75),
    E('Overhead cable extension', 3, [10, 12, 15], null, 2.5, 75),
  ];
  const pull = [
    E('Lat pulldown', 3, [6, 8, 10], null, 2.5, 120),
    E('Rowing assis', 4, [8, 10, 12], null, 2.5, 90),
    E('Curl biceps haltère', 3, [8, 10, 12], null, 2, 75),
    E('Curl marteau', 3, [8, 10, 12], null, 2, 75),
    E('Face pull', 3, [12, 15, 20], null, 2.5, 60, 'Léger, focus posture.'),
    E('Abdominal machine', 3, [10, 12, 15], null, 2.5, 60),
  ];
  const copy = (name, sets) => ({ ...[...push, ...pull].find((x) => x.name === name), id: uid(), sets, note: '' });
  return [
    { id: 'push', name: 'Push', rotation: true, exercises: push },
    { id: 'pull', name: 'Pull', rotation: true, exercises: pull },
    { id: 'legs', name: 'Legs', rotation: true, exercises: defaultLegs() },
    { id: 'secours', name: 'Upper complet', emergency: true, rotation: false, exercises: [
      copy('Chest press (prise horizontale)', 3), copy('Lat pulldown', 3), copy('Machine shoulder press', 2),
      copy('Rowing assis', 3), copy('Curl marteau', 2), copy('Cable pushdown', 2)] },
  ];
}

/* ---------------- Exercices équivalents (pour remplacer une machine prise ou absente) ---------------- */
// groupe : [nom, reps min, reps visées, reps max, palier (kg)]
const CATALOG = {
  'Pectoraux': [['Chest press (prise horizontale)', 6, 8, 10, 2.5], ['Converging chest press', 8, 10, 12, 2.5], ['Développé couché haltères', 6, 8, 10, 2], ['Développé incliné machine', 8, 10, 12, 2.5], ['Pec deck (butterfly)', 10, 12, 15, 2.5], ['Écarté poulie vis-à-vis', 10, 12, 15, 2.5]],
  'Épaules': [['Machine shoulder press', 8, 10, 12, 2.5], ['Développé militaire haltères', 8, 10, 12, 2], ['Cable lateral raise', 12, 15, 20, 1], ['Élévations latérales machine', 12, 15, 20, 2.5], ['Dumbbell lateral raise', 10, 12, 15, 1]],
  'Triceps': [['Cable pushdown', 10, 12, 15, 2.5], ['Overhead cable extension', 10, 12, 15, 2.5], ['Dips machine', 8, 10, 12, 5], ['Barre au front (EZ)', 8, 10, 12, 2.5]],
  'Dos (tirage vertical)': [['Lat pulldown', 6, 8, 10, 2.5], ['Tirage prise serrée', 8, 10, 12, 2.5], ['Tractions assistées', 6, 8, 10, 5]],
  'Dos (tirage horizontal)': [['Rowing assis', 8, 10, 12, 2.5], ['Rowing machine appui pectoral', 8, 10, 12, 2.5], ['Rowing haltère un bras', 8, 10, 12, 2], ['Rowing T-bar', 8, 10, 12, 2.5]],
  'Arrière d\'épaule': [['Face pull', 12, 15, 20, 2.5], ['Oiseau machine (reverse pec deck)', 12, 15, 20, 2.5]],
  'Biceps': [['Curl biceps haltère', 8, 10, 12, 2], ['Curl marteau', 8, 10, 12, 2], ['Curl poulie', 10, 12, 15, 2.5], ['Curl pupitre machine', 8, 10, 12, 2.5]],
  'Abdos': [['Abdominal machine', 10, 12, 15, 2.5], ['Crunch poulie', 10, 12, 15, 2.5], ['Relevés de jambes', 10, 12, 15, 1]],
  'Quadriceps': [['Presse à cuisses', 8, 10, 12, 5], ['Hack squat machine', 8, 10, 12, 5], ['Leg extension', 10, 12, 15, 2.5], ['Goblet squat', 8, 10, 12, 2]],
  'Ischios': [['Leg curl', 10, 12, 15, 2.5], ['Leg curl assis', 10, 12, 15, 2.5], ['Soulevé de terre roumain haltères', 8, 10, 12, 2]],
  'Fessiers': [['Hip thrust machine', 8, 10, 12, 5], ['Hip thrust barre', 8, 10, 12, 5], ['Abducteurs machine', 12, 15, 20, 5], ['Glute bridge', 10, 12, 15, 2.5]],
  'Mollets': [['Mollets (machine)', 12, 15, 20, 5], ['Mollets à la presse', 12, 15, 20, 5], ['Mollets assis', 12, 15, 20, 5]],
};
/* Icône de muscle : petite silhouette avec la zone travaillée en couleur. */
const MUSCLES = {
  'Pectoraux': { c: '#ff5a5f', z: ['chest'] },
  'Épaules': { c: '#ff9f1c', z: ['shoulders'] },
  'Triceps': { c: '#f4b400', z: ['arms'] },
  'Dos (tirage vertical)': { c: '#3a86ff', z: ['back'] },
  'Dos (tirage horizontal)': { c: '#2667cc', z: ['back'] },
  'Arrière d\'épaule': { c: '#e8590c', z: ['shoulders'] },
  'Biceps': { c: '#7b4dff', z: ['arms'] },
  'Abdos': { c: '#12b886', z: ['abs'] },
  'Quadriceps': { c: '#20c997', z: ['thighs'] },
  'Ischios': { c: '#1098ad', z: ['thighs'] },
  'Fessiers': { c: '#e64980', z: ['glutes'] },
  'Mollets': { c: '#868e96', z: ['calves'] },
};
const ZONES = {
  head: '<circle cx="12" cy="3" r="2"/>',
  shoulders: '<ellipse cx="7.4" cy="6.9" rx="1.7" ry="1.3"/><ellipse cx="16.6" cy="6.9" rx="1.7" ry="1.3"/>',
  chest: '<path d="M8.9 6.3h6.2c.5 0 .8.4.7.9l-.4 2.4c-.1.4-.4.6-.8.6H9.4c-.4 0-.7-.2-.8-.6l-.4-2.4c-.1-.5.2-.9.7-.9z"/>',
  back: '<path d="M8.6 6.2h6.8l.3 4.8-1.6 2H9.9l-1.6-2z"/>',
  arms: '<rect x="5.2" y="8.4" width="2" height="4" rx="1"/><rect x="16.8" y="8.4" width="2" height="4" rx="1"/>',
  forearms: '<rect x="4.9" y="12.7" width="1.6" height="3.4" rx=".8"/><rect x="17.5" y="12.7" width="1.6" height="3.4" rx=".8"/>',
  abs: '<rect x="10" y="10.4" width="4" height="3.4" rx="1"/>',
  glutes: '<path d="M8.9 14h6.2l.3 1.8H8.6z"/>',
  thighs: '<rect x="8.8" y="16.1" width="2.9" height="4" rx="1.2"/><rect x="12.3" y="16.1" width="2.9" height="4" rx="1.2"/>',
  calves: '<rect x="9.1" y="20.5" width="2.3" height="3" rx="1"/><rect x="12.6" y="20.5" width="2.3" height="3" rx="1"/>',
};
function muscleBadge(group, size = 30) {
  const m = MUSCLES[group];
  if (!m) return `<span class="mbadge" style="--mc:#8e8e93;width:${size}px;height:${size}px"><svg viewBox="0 0 24 24">${IC.dumbbell}</svg></span>`;
  // dos et pectoraux occupent la même zone du torse : on n'en dessine qu'un
  const skip = m.z.includes('back') ? 'chest' : 'back';
  const base = Object.entries(ZONES).filter(([z]) => z !== skip && !m.z.includes(z)).map(([, d]) => d).join('');
  return `<span class="mbadge" style="--mc:${m.c};width:${size}px;height:${size}px" title="${esc(group)}"><svg viewBox="0 0 24 24" aria-hidden="true">
    <g class="mb-base">${base}</g><g class="mb-hot">${m.z.map((z) => ZONES[z]).join('')}</g></svg></span>`;
}

const groupOf = (name) => Object.keys(CATALOG).find((g) => CATALOG[g].some(([n]) => norm(n) === norm(name))) || null;

/* Modèles de séances, pour créer un programme en un geste. */
const MODELS = {
  'Push': ['Chest press (prise horizontale)', 'Développé incliné machine', 'Machine shoulder press', 'Cable lateral raise', 'Cable pushdown', 'Overhead cable extension'],
  'Pull': ['Lat pulldown', 'Rowing assis', 'Face pull', 'Curl biceps haltère', 'Curl marteau', 'Abdominal machine'],
  'Legs': ['Presse à cuisses', 'Leg extension', 'Leg curl', 'Hip thrust machine', 'Mollets (machine)'],
  'Upper (haut du corps)': ['Chest press (prise horizontale)', 'Lat pulldown', 'Machine shoulder press', 'Rowing assis', 'Curl biceps haltère', 'Cable pushdown'],
  'Lower (bas du corps)': ['Presse à cuisses', 'Leg curl', 'Leg extension', 'Hip thrust machine', 'Mollets (machine)', 'Abdominal machine'],
  'Full body': ['Presse à cuisses', 'Chest press (prise horizontale)', 'Lat pulldown', 'Machine shoulder press', 'Leg curl', 'Abdominal machine'],
};
const BIG = ['Pectoraux', 'Dos (tirage vertical)', 'Dos (tirage horizontal)', 'Quadriceps'];

/** Nouvel exercice de programme, avec les réglages connus (charge déjà utilisée, sinon catalogue). */
function newExercise(name) {
  const st = exerciseSetup(name), g = groupOf(name);
  return { id: uid(), name, sets: 3, min: st.min, reps: st.reps, max: st.max, w: st.w, inc: st.inc, rest: BIG.includes(g) ? 120 : 75, note: '', fails: st.fails || 0 };
}

function exListHTML(q = '') {
  const f = fold(q), inTpl = new Set((tplById(UI.editTpl)?.exercises || []).map((x) => norm(x.name)));
  const out = Object.entries(CATALOG).map(([g, list]) => {
    const rows = list.filter(([n]) => !f || fold(n).includes(f) || fold(g).includes(f));
    if (!rows.length) return '';
    return `<div class="ex-group"><div class="ex-group-head">${muscleBadge(g, 26)}<b>${g}</b></div>
      ${rows.map(([n]) => { const has = inTpl.has(norm(n)), st = exerciseSetup(n);
        return `<button class="food-row ${has ? 'has' : ''}" data-action="x-pick" data-name="${esc(n)}"><span class="grow"><b>${esc(n)}</b><br>
          <span class="small muted">${has ? 'déjà dans la séance' : `${st.min}-${st.max} reps${st.w ? ` · ${kg(st.w)} kg` : ''}`}</span></span>${ic(has ? 'check' : 'plus')}</button>`; }).join('')}</div>`;
  }).join('');
  return out || '<p class="empty">Aucun exercice trouvé.</p>';
}
function openExPicker() {
  $('#sheet-title').textContent = 'Ajouter un exercice';
  $('#sheet-body').innerHTML = `
    <input id="ex-q" type="search" placeholder="Rechercher (presse, curl, dos…)" autocomplete="off" style="margin-top:10px">
    <div id="ex-list" class="food-list tall">${exListHTML()}</div>
    <button class="block" data-action="x-pick" data-name="" style="margin-top:10px">Exercice perso (à nommer)</button>
    <button class="plain block" data-action="sheet-close" style="margin-top:6px">Fermer</button>`;
  showSheet();
}

/** Réglages connus pour un exercice (programme actuel, sinon catalogue). */
function exerciseSetup(name) {
  const known = S.templates.flatMap((t) => t.exercises).find((x) => norm(x.name) === norm(name)) || S.library?.[norm(name)];
  if (known) return { w: known.w, reps: known.reps, min: known.min, max: known.max, inc: known.inc, fails: known.fails || 0 };
  const c = Object.values(CATALOG).flat().find(([n]) => norm(n) === norm(name));
  return c ? { w: null, min: c[1], reps: c[2], max: c[3], inc: c[4], fails: 0 } : { w: null, min: 8, reps: 10, max: 12, inc: 2.5, fails: 0 };
}

/**
 * Stagnation : aucune meilleure performance sur les 4 dernières séances de l'exercice.
 * Performance = charge × (1 + reps / 30) : monte si la charge OU les reps montent.
 */
function stagnation(name) {
  const res = S.sessions.flatMap((s) => s.results.filter((r) => norm(r.name) === norm(name) && r.outcome !== 'skip'));
  if (res.length < 5) return null;
  const score = (r) => { const reps = r.outcome === 'fail' || r.outcome === 'easy' ? (r.actual ?? r.reps) : r.reps; return (r.w || 1) * (1 + reps / 30); };
  const before = Math.max(...res.slice(0, -4).map(score));
  const recent = Math.max(...res.slice(-4).map(score));
  return recent <= before + 1e-9 ? { since: 4 } : null;
}

function defaults() {
  return {
    settings: {
      name: '', perWeek: 4, sound: true, notif: false,
      kcal: 3000, protein: 150, kcalSince: dk(), seasonStart: dk(),
      plan: [{ date: dk(), kg: 70 }, { date: addDays(dk(), 182), kg: 75 }],   // remplacé à la présentation
    },
    templates: defaultTemplates(),
    sessions: [],   // { id, tplId, name, date, duration, results:[{ name, sets, reps, w, outcome, actual, next, record }] }
    active: null,   // séance en cours
    weights: [],
    food: {},       // { 'AAAA-MM-JJ': 'ok' | 'mid' | 'no' } : calories atteintes ?
    lastBackup: null,
    library: {},    // progression des exercices hors programme (remplacements)
    meals: {},      // { 'AAAA-MM-JJ': [{ id, name, kcal, p, slot }] }
    onboarded: false,
  };
}

/** Complète les anciennes données (versions précédentes de l'app). */
function migrate(d) {
  for (const t of d.templates) {
    if (t.id === 'legs' && !t.exercises.length) t.exercises = defaultLegs();
    for (const x of t.exercises) {
      if (x.min == null) x.min = Math.max(1, x.reps - 2);
      if (x.max == null) x.max = x.reps + 2;
      if (x.fails == null) x.fails = 0;
    }
  }
  return d;
}

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && typeof d === 'object') {
      const base = defaults();
      // données d'une version précédente : pas besoin de la présentation
      return migrate({ ...base, ...d, settings: { ...base.settings, ...(d.settings || {}) }, food: d.food || {}, library: d.library || {}, meals: d.meals || {}, onboarded: d.onboarded ?? true });
    }
  } catch (e) { /* illisible : valeurs par défaut */ }
  return defaults();
}

let S = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

const UI = { tab: 'home', open: null, summary: null, statEx: '', editTpl: null, lastOpen: null, justSet: null, rank: false };

/* ---------------- Calculs ---------------- */

const tplById = (id) => S.templates.find((t) => t.id === id);

function nextTemplate() {
  const rot = S.templates.filter((t) => t.rotation && t.exercises.length);
  if (!rot.length) return null;
  const last = [...S.sessions].reverse().find((s) => rot.some((t) => t.id === s.tplId));
  if (!last) return rot[0];
  return rot[(rot.findIndex((t) => t.id === last.tplId) + 1) % rot.length];
}

const weekStart = (k) => { const d = fromKey(k); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dk(d); };

/* ---------- Échauffement : 2 ou 3 séries légères, calculées, avant le premier exercice lourd ----------
   Pour le 1er exercice de la séance, puis pour le 1er exercice de chaque gros muscle (pecs, dos, quadriceps).
   Elles ne comptent pas dans la progression : elles préparent les articulations (l'épaule en particulier). */
function warmupSets(it, i, items) {
  if (!it.w || it.w < 20) return null;
  const g = groupOf(it.name);
  const first = i === 0 || (BIG.includes(g) && !items.slice(0, i).some((x) => groupOf(x.name) === g));
  if (!first) return null;
  const plan = it.w < 40 ? [[0.5, 8], [0.75, 4]] : [[0.4, 8], [0.6, 5], [0.8, 2]];
  const bar = BARS[barOf(it.name)]?.w || 0, inc = it.inc || 2.5;
  const out = [];
  for (const [p, reps] of plan) {
    const w = Math.max(bar, inc, roundTo(it.w * p, inc));
    if (w < it.w && !out.some((x) => x.w === w)) out.push({ w, reps });
  }
  return out.length ? out : null;
}

/* ---------- Disques : quoi mettre de chaque côté de la barre ---------- */
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
const kgP = (p) => String(p).replace('.', ',');   // 1,25 reste 1,25 (kg() arrondit au dixième)
const BARS = {
  bar: { label: 'Barre olympique', sub: 'barre de 20 kg', w: 20 },
  ez: { label: 'Barre EZ', sub: 'barre de 10 kg', w: 10 },
  machine: { label: 'Machine à disques', sub: 'presse, hack squat… (sans barre)', w: 0 },
  none: { label: 'Pas de disques', sub: 'machine à plaques, haltères, poulie', w: 0 },
};
/** Type de charge d'un exercice : réglé par l'utilisateur, sinon deviné d'après le nom. */
function barOf(name) {
  const set = S.settings.bars?.[norm(name)];
  if (set) return set;
  const n = fold(name);
  if (/\bez\b/.test(n)) return 'ez';
  if (/\bbarre\b/.test(n)) return 'bar';
  if (/presse a cuisses|hack squat|t-bar|mollets a la presse/.test(n)) return 'machine';
  return 'none';
}
/** Disques par côté (du plus lourd au plus léger) et le reste impossible à faire. */
function platesFor(total, type) {
  const bar = BARS[type]?.w || 0;
  const r2 = (v) => Math.round(v * 100) / 100;   // au centième : 1,25 kg doit rester 1,25
  let side = r2((total - bar) / 2);
  const list = [];
  if (side <= 0) return { list, rest: 0, bar, empty: true };
  for (const p of PLATES) while (side >= p - 1e-9) { list.push(p); side = r2(side - p); }
  return { list, rest: side < 0.01 ? 0 : side, bar };
}
const plateTxt = (w, type) => { const P = platesFor(w, type); return P.empty ? 'barre seule' : P.list.map(kgP).join(' + ') || '–'; };
function platesHTML(w, type, big = false) {
  const P = platesFor(w, type);
  const discs = P.list.map((p) => `<i class="disc d${String(p).replace('.', '_')}" title="${kgP(p)} kg"><b>${kgP(p)}</b></i>`).join('');
  return `<div class="plates ${big ? 'big' : ''}">
    <div class="plate-bar">${P.bar ? '<span class="bar-end"></span>' : ''}${discs || '<span class="small muted">barre seule</span>'}</div>
    <span class="small muted">${P.empty ? '' : `<b class="plate-txt">${P.list.map(kgP).join(' + ')}</b> par côté`}${P.bar ? ` · ${BARS[type].label.toLowerCase()} ${P.bar} kg` : ''}${P.rest > 0 ? ` · manque ${kg(P.rest * 2)} kg` : ''}</span></div>`;
}
function openPlates(i) {
  const it = S.active.items[i], cur = barOf(it.name);
  $('#sheet-title').textContent = 'Disques';
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin-top:4px">${esc(it.name)} · ${kg(it.w)} kg</p>
    ${cur !== 'none' && it.w ? platesHTML(it.w, cur, true) : ''}
    <div class="section-label">Avec quoi tu charges ?</div>
    ${Object.entries(BARS).map(([k, b]) => `<button class="block choice ${k === cur ? 'on' : ''}" data-action="plate-type" data-i="${i}" data-t="${k}"><b>${b.label}</b><span class="small muted">${b.sub}</span></button>`).join('')}
    <button class="plain block" data-action="sheet-close" style="margin-top:8px">Fermer</button>`;
  showSheet();
}

function targetAt(k) {
  const p = [...S.settings.plan].filter((x) => x.date && x.kg).sort((a, b) => a.date.localeCompare(b.date));
  if (!p.length) return null;
  if (k <= p[0].date) return p[0].kg;
  for (let i = 1; i < p.length; i++) if (k <= p[i].date) {
    const t = daysBetween(p[i - 1].date, k) / Math.max(1, daysBetween(p[i - 1].date, p[i].date));
    return p[i - 1].kg + (p[i].kg - p[i - 1].kg) * t;
  }
  return p[p.length - 1].kg;
}

function avg7(k) {
  const from = addDays(k, -6);
  const v = S.weights.filter((w) => w.date >= from && w.date <= k).map((w) => w.kg);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

function weightStatus() {
  const k = dk();
  const plan = [...S.settings.plan].sort((a, b) => a.date.localeCompare(b.date));
  const now = avg7(k) ?? [...S.weights].sort((a, b) => a.date.localeCompare(b.date)).pop()?.kg ?? null;
  const prev = avg7(addDays(k, -7));
  const t = targetAt(k);
  const cur = avg7(k), tPrev = targetAt(addDays(k, -7));
  const behind = cur != null && prev != null && cur < t - 0.2 && prev < tPrev - 0.2;
  const ahead = cur != null && prev != null && cur > t + 0.8 && prev > tPrev + 0.8;
  return { now, target: t, gap: now != null && t != null ? now - t : null, behind, ahead, start: plan[0], final: plan[plan.length - 1], today: S.weights.find((w) => w.date === k) };
}

/* ---------- Repas : total du jour, et statut des calories ----------
   Le statut d'un jour vient du bilan rapide (Atteint / Presque / Non) s'il est donné,
   sinon des repas notés : ≥ 100 % = atteint, ≥ 85 % = presque, en dessous = non (une fois la journée passée). */
/** Jour affiché dans Nutrition (aujourd'hui par défaut, ou un jour passé à compléter). */
const fday = () => (UI.foodDay && UI.foodDay < dk() ? UI.foodDay : dk());
const mealsOf = (d) => S.meals?.[d] || [];
const kcalOf = (d) => mealsOf(d).reduce((s, m) => s + (m.kcal || 0), 0);
const protOf = (d) => mealsOf(d).reduce((s, m) => s + (m.p || 0), 0);
const carbOf = (d) => mealsOf(d).reduce((s, m) => s + (m.c || 0), 0);
const fatOf = (d) => mealsOf(d).reduce((s, m) => s + (m.f || 0), 0);
const kcalToday = () => kcalOf(dk());
function foodStatus(d) {
  if (S.food[d]) return S.food[d];
  const ms = mealsOf(d);
  if (!ms.length) return null;
  const r = kcalOf(d) / S.settings.kcal;
  if (r >= 1) return 'ok';
  if (r >= 0.85) return 'mid';
  return d < dk() ? 'no' : null;
}
/** Tous les jours avec un statut calories : { date: 'ok' | 'mid' | 'no' } */
function foodMap() {
  const out = {};
  for (const d of new Set([...Object.keys(S.food), ...Object.keys(S.meals || {})])) { const v = foodStatus(d); if (v) out[d] = v; }
  return out;
}

/** Bilan calories des 7 derniers jours (aujourd'hui inclus). */
function foodWeek(k = dk()) {
  const days = [...Array(7)].map((_, i) => addDays(k, i - 6));
  const vals = days.map((d) => foodStatus(d));
  return { days, vals, ok: vals.filter((v) => v === 'ok').length, logged: vals.filter(Boolean).length };
}

/**
 * Conseil nutrition automatique, d'après la courbe de poids et la régularité des calories.
 * On ne propose de changer l'objectif qu'au plus une fois toutes les 2 semaines.
 */
function nutritionAdvice() {
  const W = weightStatus(), F = foodWeek(), st = S.settings;
  const settled = daysBetween(st.kcalSince || '2000-01-01', dk()) >= 14;
  if (W.behind) {
    if (F.logged >= 4 && F.ok < 5) return { tone: 'warn', text: `Tu es sous la courbe, mais tu n'as atteint tes ${st.kcal} kcal que ${F.ok} jour${F.ok > 1 ? 's' : ''} sur 7. Avant d'augmenter, vise la régularité.` };
    if (settled) return { tone: 'warn', text: `Sous la courbe depuis 2 semaines malgré tes calories : passe à ${st.kcal + 200} kcal. Par exemple un grand verre de lait entier et 40 g de flocons d'avoine en plus.`, action: 'kcal-up', label: `Passer à ${st.kcal + 200} kcal` };
  }
  if (W.ahead && settled) return { tone: 'info', text: `Tu prends un peu vite, ce qui ajoute surtout du gras : passe à ${st.kcal - 150} kcal.`, action: 'kcal-down', label: `Passer à ${st.kcal - 150} kcal` };
  return null;
}

/** Évolution de chaque exercice : charge de la 1re séance → charge prescrite aujourd'hui. */
function progressList() {
  const first = new Map();
  for (const s of S.sessions) for (const r of s.results) if (r.w && !first.has(norm(r.name))) first.set(norm(r.name), r.w);
  const seen = new Set(), out = [];
  for (const t of S.templates) for (const x of t.exercises) {
    const n = norm(x.name);
    if (seen.has(n) || !first.has(n) || !x.w) continue;
    seen.add(n);
    out.push({ name: x.name, from: first.get(n), to: x.w });
  }
  return out.sort((a, b) => (b.to - b.from) / b.from - (a.to - a.from) / a.from);
}

/* =========================================================
   Son, vibrations, minuteur de repos
   ========================================================= */

let audio;
function beep(freq = 880, dur = 0.15, vol = 0.25) {
  if (!S.settings.sound) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = freq; o.type = 'sine';
    g.gain.setValueAtTime(vol, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + dur);
  } catch (e) { /* pas de son */ }
}
const buzz = (p) => { try { navigator.vibrate?.(p); } catch (e) { /* ignoré */ } };

const T = { on: false, end: 0, label: '', lastSec: null };

function startRest(sec, label) { Object.assign(T, { on: true, end: Date.now() + sec * 1000, label, lastSec: null }); updateTimer(); }
function stopTimer() { T.on = false; updateTimer(); }

function updateTimer() {
  const el = $('#timerbar');
  if (!T.on) { el.hidden = true; document.body.classList.remove('has-timer'); return; }
  const left = Math.ceil((T.end - Date.now()) / 1000);
  if (left <= 0) {
    // Si l'app était cachée trop longtemps, on ne sonne pas en retard au retour.
    if (document.visibilityState === 'visible' && left > -5) {
      beep(1000, 0.2); setTimeout(() => beep(1300, 0.4), 220); buzz([200, 100, 200]);
      toast('Repos terminé : série suivante');
    }
    stopTimer();
    return;
  }
  if (left <= 3 && left !== T.lastSec) { beep(660, 0.08, 0.15); T.lastSec = left; }
  el.hidden = false;
  document.body.classList.add('has-timer');
  el.classList.toggle('ending', left <= 3);
  $('#tb-label').textContent = T.label;
  $('#tb-time').textContent = fmtDur(left);
}

/* Écran allumé pendant la séance (Wake Lock), redemandé quand on revient sur l'app. */
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) { wakeLock = null; }
}

/* Si l'app passe en arrière-plan pendant un repos : notification (avec vibration) à la fin du repos. */
let bgTimer = null;
document.addEventListener('visibilitychange', () => {
  clearTimeout(bgTimer);
  if (document.visibilityState === 'visible') {
    if (S.active) keepAwake(true);
    updateTimer();
    return;
  }
  if (T.on && S.settings.notif && 'Notification' in window && Notification.permission === 'granted') {
    bgTimer = setTimeout(() => {
      navigator.serviceWorker?.ready.then((reg) => reg.showNotification('Repos terminé', {
        body: 'Série suivante !', tag: 'forme-rest', renotify: true, vibrate: [200, 100, 200, 100, 200], icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
      })).catch(() => {});
    }, Math.max(0, T.end - Date.now()));
  }
});

setInterval(() => {
  updateTimer();
  document.querySelectorAll('[data-since]').forEach((el) => { el.textContent = fmtDur((Date.now() - +el.dataset.since) / 1000); });
}, 250);

/* =========================================================
   Petits composants
   ========================================================= */

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._h);
  toast._h = setTimeout(() => t.classList.remove('show'), 2600);
}

const bar = (value, goal) => `<div class="bar"><i style="width:${goal ? Math.max(0, Math.min(100, (value / goal) * 100)) : 0}%"></i></div>`;

/** Feuille du bas avec un sélecteur − valeur + */
const SH = { value: 0, step: 1, min: 0, max: 999, unit: '', onOk: null };
function openStepper({ title, sub = '', value, step = 1, min = 0, max = 999, unit = '', ok = 'Valider', onOk, extra = '' }) {
  Object.assign(SH, { value, step, min, max, unit, onOk });
  $('#sheet-title').textContent = title;
  $('#sheet-body').innerHTML = `${sub ? `<p class="muted" style="margin:6px 0 0">${esc(sub)}</p>` : ''}
    <div class="stepper">
      <button class="step-btn" data-action="step" data-d="-1" aria-label="Moins">${ic('minus')}</button>
      <div class="step-val"><span id="step-val"></span><small>${esc(unit)}</small></div>
      <button class="step-btn" data-action="step" data-d="1" aria-label="Plus">${ic('plus')}</button>
    </div>
    ${extra}
    <button class="primary block big" data-action="sheet-ok">${esc(ok)}</button>
    <button class="plain block" data-action="sheet-close" style="margin-top:6px">Annuler</button>`;
  renderStep();
  showSheet();
}
function renderStep(bump = false) {
  const el = $('#step-val');
  el.textContent = SH.step < 1 ? kg(SH.value) : String(SH.value);
  if (bump) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
}
function openChoices(title, items) {
  $('#sheet-title').textContent = title;
  $('#sheet-body').innerHTML = items.map((it) => `<button class="block choice" data-action="${it.action}" ${Object.entries(it.data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${it.html}</button>`).join('') +
    '<button class="plain block" data-action="sheet-close" style="margin-top:6px">Annuler</button>';
  showSheet();
}
function showSheet() {
  const s = $('#sheet');
  clearTimeout(closeSheet.t);
  s.classList.remove('closing');
  s.hidden = false;
}
function closeSheet() {
  const s = $('#sheet');
  stopScan();
  if (s.hidden) return;
  s.classList.add('closing');
  clearTimeout(closeSheet.t);
  closeSheet.t = setTimeout(() => { s.hidden = true; s.classList.remove('closing'); }, 240);
}

/* =========================================================
   Vues
   ========================================================= */

/* Icônes au trait (style Lucide, 24×24) */
const IC = {
  home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  progress: '<path d="M22 7 13.5 15.5 8.5 10.5 2 17"/><path d="M16 7h6v6"/>',
  food: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  skip: '<path d="m6 17 5-5-5-5"/><path d="m13 17 5-5-5-5"/>',
  up: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  chevR: '<path d="m9 18 6-6-6-6"/>',
  chevL: '<path d="m15 18-6-6 6-6"/>',
  zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  barcode: '<path d="M3 5v14"/><path d="M8 5v14"/><path d="M12 5v14"/><path d="M17 5v14"/><path d="M21 5v14"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  dumbbell: '<path d="M14.4 14.4 9.6 9.6"/><path d="M18.66 21.51a2 2 0 1 1-2.83-2.82l-1.77 1.76a2 2 0 1 1-2.83-2.82l6.37-6.37a2 2 0 1 1 2.83 2.82l-1.77 1.77a2 2 0 1 1 2.83 2.83z"/><path d="m21.5 21.5-1.4-1.4"/><path d="M3.9 3.9 2.5 2.5"/><path d="M6.4 12.77a2 2 0 1 1-2.83-2.83l1.77-1.77a2 2 0 1 1-2.83-2.82l2.83-2.83a2 2 0 1 1 2.82 2.83l1.77-1.77a2 2 0 1 1 2.83 2.83z"/>',
  swap: '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
  bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  play: '<path d="M6 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L7.5 3.64A1 1 0 0 0 6 4.5z"/>',
  scale: '<path d="M12 3v18"/><path d="m19 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1"/><path d="m5 8 3 8a5 5 0 0 1-6 0zV7"/><path d="M7 21h10"/>',
};
const ic = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[name]}</svg>`;
const TABS = [['home', 'Accueil'], ['food', 'Nutrition'], ['progress', 'Progrès'], ['settings', 'Réglages']];
const TITLES = { home: 'Salut', food: 'Nutrition', progress: 'Progrès', settings: 'Réglages' };
const VIEWS = {}, AFTER = {};

/* ---------- Accueil ---------- */
/* Mascotte « Kettle » (même dessin que l'icône), avec une humeur : happy, proud, wink. */
let mascN = 0;
function mascot(mood = 'happy', size = 120, cls = '') {
  const id = `ma${++mascN}`;
  const eyes = mood === 'proud'
    ? '<path d="M200 302 Q214 284 228 302 M284 302 Q298 284 312 302" fill="none" stroke="#1d1d1f" stroke-width="10" stroke-linecap="round"/>'
    : mood === 'wink'
      ? '<ellipse cx="214" cy="300" rx="15" ry="19" fill="#1d1d1f"/><circle cx="219" cy="293" r="5.5" fill="#fff"/><path d="M284 302 Q298 290 312 302" fill="none" stroke="#1d1d1f" stroke-width="10" stroke-linecap="round"/>'
      : '<ellipse cx="214" cy="300" rx="15" ry="19" fill="#1d1d1f"/><ellipse cx="298" cy="300" rx="15" ry="19" fill="#1d1d1f"/><circle cx="219" cy="293" r="5.5" fill="#fff"/><circle cx="303" cy="293" r="5.5" fill="#fff"/>';
  const mouth = mood === 'proud' ? '<path d="M228 332 Q256 372 284 332 Z" fill="#1d1d1f"/><path d="M240 348 Q256 360 272 348" fill="#ff8a9b"/>' : '<path d="M232 336 Q256 362 280 336" fill="none" stroke="#1d1d1f" stroke-width="10" stroke-linecap="round"/>';
  return `<svg class="mascot ${cls}" width="${size}" height="${size}" viewBox="100 110 330 345" aria-hidden="true">
    <defs><linearGradient id="${id}b" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#d9e2f4"/></linearGradient>
      <clipPath id="${id}c"><circle cx="256" cy="304" r="124"/></clipPath></defs>
    <ellipse cx="256" cy="438" rx="100" ry="12" fill="#1d2b5a" opacity=".16"/>
    <path d="M180 236 C172 128 340 128 332 236" fill="none" stroke="#2f5bea" stroke-opacity=".45" stroke-width="50" stroke-linecap="round"/>
    <path d="M180 236 C172 128 340 128 332 236" fill="none" stroke="#e8eef9" stroke-width="40" stroke-linecap="round"/>
    <circle cx="256" cy="304" r="124" fill="url(#${id}b)" stroke="#2f5bea" stroke-opacity=".18" stroke-width="4"/>
    <g clip-path="url(#${id}c)"><rect x="120" y="222" width="272" height="34" fill="#ff5a5f"/><rect x="120" y="222" width="272" height="8" fill="#fff" opacity=".25"/></g>
    <path d="M374 240 l40 -18 l-8 28 z M374 246 l34 18 l-28 10 z" fill="#ff5a5f"/>
    ${eyes}
    <ellipse cx="184" cy="340" rx="17" ry="10" fill="#ff8a9b" opacity=".55"/><ellipse cx="328" cy="340" rx="17" ry="10" fill="#ff8a9b" opacity=".55"/>
    ${mouth}
  </svg>`;
}

VIEWS.home = () => {
  const today = dk();
  const nx = nextTemplate();
  const done = new Set(S.sessions.map((s) => s.date));
  const ws = weekStart(today);
  const nWeek = S.sessions.filter((s) => s.date >= ws).length;
  const week = [...Array(7)].map((_, i) => {
    const k = addDays(ws, i);
    return `<div><div class="d">${DAYS[fromKey(k).getDay()][0]}</div><div class="dot ${done.has(k) ? 'done' : ''} ${k === today ? 'today' : ''}"></div></div>`;
  }).join('');
  const W = weightStatus();
  const gained = W.now != null && W.start ? W.now - W.start.kg : 0;
  const toGo = W.final && W.start ? W.final.kg - W.start.kg : 0;
  const st = streak();
  const sessionToday = done.has(today), foodToday = foodStatus(today), weighed = !!W.today;

  // 1. Aujourd'hui : série, les 3 choses du jour, la semaine
  const task = (ok, icon, label, sub, action, cls = '', more = '') => `<button class="task ${cls} ${ok ? 'ok' : ''}" ${action ? `data-action="${action}"` : 'disabled'}>
    <span class="task-ic">${ic(ok ? 'check' : icon)}</span><b>${label}</b><small>${sub}</small>${more}</button>`;
  const kPct = Math.min(100, Math.round((kcalToday() / S.settings.kcal) * 100));
  const streakCard = `<div class="card streak-card ${st.todayOn ? 'lit' : ''}">
    <div class="row nowrap" style="gap:14px">
      <div class="flame">${ic('flame')}</div>
      <div class="grow"><div class="streak-n">${st.n}<small> jour${st.n > 1 ? 's' : ''} d'affilée</small></div>
        <div class="small muted">${st.todayOn ? 'Série validée aujourd\'hui' : st.n ? 'Valide une séance ou tes calories pour la garder' : 'Séance ou calories atteintes : ta série démarre'}${st.best > st.n ? ` · record ${st.best}` : ''}</div></div>
    </div>
    <div class="tasks">
      ${task(sessionToday, 'dumbbell', 'Séance', sessionToday ? 'faite' : 'à faire', sessionToday ? '' : 'hero-open', 't-sess')}
      ${task(foodToday === 'ok', 'food', 'Calories', foodToday === 'ok' ? 'atteintes' : `${kcalToday()} / ${S.settings.kcal}`, 'meal-add', 't-food', foodToday === 'ok' ? '' : `<i class="task-bar"><i style="width:${kPct}%"></i></i>`)}
      ${task(weighed, 'scale', 'Pesée', weighed ? `${kg(W.today.kg)} kg` : 'à faire', 'weigh', 't-weigh')}
    </div>
    <div class="week-strip"><span class="small muted">Semaine</span><div class="week mini">${week}</div><span class="pill ${nWeek >= S.settings.perWeek ? 'green' : ''}">${nWeek}/${S.settings.perWeek}</span></div>
  </div>`;

  // 2. Prochaine séance : repliée (nom, durée, muscles, Démarrer), dépliable pour voir les exercices
  const mins = nx ? Math.round(nx.exercises.reduce((m, x) => m + x.sets * ((x.rest || 90) + 45), 0) / 60 / 5) * 5 : 0;
  const groups = nx ? [...new Set(nx.exercises.map((x) => groupOf(x.name)).filter(Boolean))] : [];
  const open = !!S.settings.heroOpen;
  const rec = recovery(), busy = groups.filter((g) => recState(rec, g) !== 'ready');
  const hero = nx ? `
    <div class="card hero fold ${open ? 'open' : ''}" id="hero">
      <button class="fold-head" data-action="hero-toggle" aria-expanded="${open}">
        <span class="grow"><span class="sub">${sessionToday ? 'Séance du jour faite · prochaine' : 'Prochaine séance'}</span>
          <span class="hero-title">${esc(nx.name)}</span>
          <span class="hero-meta">${nx.exercises.length} exercices · ~${mins} min</span></span>
        <span class="fold-chev">${ic('chevR')}</span>
      </button>
      <div class="hero-muscles">${groups.map((g) => `<span class="mrec ${recState(rec, g)}">${muscleBadge(g, 30)}</span>`).join('')}</div>
      ${busy.length ? `<div class="rec-note ${busy.some((g) => recState(rec, g) === 'tired') ? 'tired' : ''}">${ic('history')}<span>${groupsTxt(busy)} encore en récupération : vas-y plus doucement, ou choisis une autre séance.</span></div>` : ''}
      <div class="fold-body"><div>
        <div class="plan-list">${nx.exercises.map((x) => `<div class="plan-row">${muscleBadge(groupOf(x.name))}<span>${esc(x.name)}</span><b>${x.sets}×${x.reps}${x.w ? ` · ${kg(x.w)} kg` : ''}</b></div>`).join('')}</div>
      </div></div>
      <button class="primary block big with-ic" data-action="start" data-tpl="${nx.id}">${ic('play')}Démarrer</button>
      <button class="plain block" data-action="other-session" style="margin-top:6px">Faire une autre séance</button>
    </div>` : `<div class="card empty-card">${mascot('wink', 96)}<p class="empty" style="margin-top:6px">Aucune séance dans ton programme.</p><button class="tinted block" style="margin-top:10px" data-action="goto" data-tab="settings">Créer mon programme</button></div>`;

  // 3. Poids : une ligne, la barre, l'écart
  return `${backupUrgent() ? backupCard() : ''}${hero}${streakCard}
  <button class="card weight-card" data-action="goto" data-tab="progress">
    <div class="row between nowrap"><div><div class="sub">Poids</div><div class="metric">${W.now != null ? kg(W.now) : '–'}<small>kg</small></div></div>
      <div style="text-align:right"><div class="sub">Objectif</div><div class="metric dim">${W.final ? kg(W.final.kg) : '–'}<small>kg</small></div></div></div>
    <div style="margin:12px 0 6px">${bar(gained, toGo)}</div>
    <div class="row between small muted"><span>${gained >= 0 ? '+' : ''}${kg(gained)} kg sur ${kg(toGo)}</span>
      <span style="color:${W.gap == null ? 'inherit' : W.gap >= -0.2 ? 'var(--green-ink)' : 'var(--orange-ink)'}">${W.gap == null ? '' : W.gap >= -0.2 ? 'dans les temps' : `${kg(-W.gap)} kg de retard`}</span></div>
    ${nutritionAdvice() ? `<div class="note info" style="margin-top:10px">${ic('bulb')}Un conseil nutrition t'attend dans l'onglet Nutrition.</div>` : ''}
  </button>
  ${backupDue() && !backupUrgent() ? backupCard() : ''}`;
};

/* Sauvegarde : rappel chaque semaine, en haut de l'accueil (et en orange) au-delà de 2 semaines. */
const backupAge = () => (S.lastBackup ? daysBetween(S.lastBackup, dk()) : Infinity);
const backupDue = () => S.sessions.length >= 2 && backupAge() >= 7;
const backupUrgent = () => backupDue() && (backupAge() >= 14 || (!S.lastBackup && S.sessions.length >= 6));
const backupCard = () => `<div class="card soft backup-card ${backupUrgent() ? 'urgent' : ''} row nowrap">${ic('shield', 'big-ic')}<div class="grow"><b>Sauvegarde tes données</b><br>
    <span class="small muted">${S.lastBackup ? `Dernière sauvegarde il y a ${backupAge()} jours` : 'Aucune sauvegarde pour l\'instant'} · tout est sur ce téléphone</span></div>
    <button class="tinted" data-action="export">Sauver</button></div>`;

/* Collations faciles et caloriques (valeurs approximatives). */
const SNACKS = [
  { n: 'Shaker maison', d: '300 ml de lait entier, 40 g de flocons d\'avoine, 1 banane, 1 c. à soupe de beurre de cacahuète (au mixeur)', kcal: 620, p: 24, c: 75, f: 24 },
  { n: 'Fromage blanc gourmand', d: '200 g de fromage blanc, 40 g de granola, 1 c. à soupe de miel', kcal: 420, p: 20, c: 55, f: 10 },
  { n: 'Tartines beurre de cacahuète', d: '2 tranches de pain complet, 2 c. à soupe de beurre de cacahuète, 1 banane', kcal: 520, p: 17, c: 60, f: 22 },
  { n: 'Œufs et pain', d: '3 œufs brouillés, 1 tranche de pain, un peu de fromage râpé', kcal: 430, p: 27, c: 25, f: 25 },
  { n: 'Wrap thon', d: '1 grande tortilla, 1 boîte de thon, 1 c. à soupe de mayonnaise, salade', kcal: 480, p: 32, c: 40, f: 18 },
  { n: 'Poignée d\'oléagineux', d: '40 g d\'amandes ou de noix de cajou, à grignoter', kcal: 240, p: 8, c: 8, f: 20 },
  { n: 'Riz au lait', d: '1 pot de riz au lait (ou semoule au lait)', kcal: 200, p: 6, c: 32, f: 5 },
  { n: 'Huile d\'olive en plus', d: '1 c. à soupe dans tes pâtes, ton riz ou ta salade : le plus facile, ça ne cale pas', kcal: 120, p: 0, c: 0, f: 13 },
  { n: 'Skyr et fruits secs', d: '1 skyr, 30 g de raisins secs ou de dattes', kcal: 240, p: 16, c: 40, f: 0 },
  { n: 'Lait chocolaté', d: '500 ml de lait entier avec du cacao : se boit en 1 minute', kcal: 380, p: 17, c: 45, f: 17 },
];

/* Aliments et plats courants (portion type, valeurs approximatives). */
// [nom, kcal, protéines, glucides, lipides (pour 1 portion), moments (P petit-déj, D déjeuner, C collation, S dîner), grammes (ou ml) d'une portion, unité]
// Avec un poids, l'aliment se règle aussi au gramme près (riz, pâtes, viande…). La recherche fouille aussi BASE puis CIQUAL (foods.js, Anses Ciqual 2025).
const FOODS = [
  ['Bol de céréales + lait', 350, 10, 60, 6, 'P'], ['Flocons d\'avoine + lait', 380, 16, 50, 12, 'PC', 60], ['Tartines beurre-confiture (2)', 320, 6, 45, 13, 'P'],
  ['Croissant', 230, 4, 26, 12, 'P'], ['Jus d\'orange', 110, 2, 24, 0, 'P', 250, 'ml'], ['Café au lait', 70, 4, 6, 3, 'P'],
  ['Lait entier', 160, 8, 12, 9, 'PC', 250, 'ml'], ['Whey (1 dose) + lait', 280, 30, 15, 9, 'PC'],
  ['Yaourt nature', 60, 5, 5, 3, 'PCS'], ['Fromage blanc', 150, 15, 8, 6, 'PCS', 200], ['Banane', 100, 1, 23, 0, 'PC'], ['Pomme', 80, 0, 18, 0, 'C'],
  ['Amandes', 180, 6, 3, 16, 'C', 30], ['Beurre de cacahuète', 190, 8, 5, 16, 'PC', 32],
  ['Pâtes cuites', 390, 14, 77, 2, 'DS', 250], ['Riz cuit', 260, 5, 56, 1, 'DS', 200], ['Pommes de terre', 230, 6, 51, 0, 'DS', 300], ['Lentilles cuites', 230, 18, 34, 1, 'DS', 200],
  ['Blanc de poulet', 165, 35, 0, 4, 'DS', 150], ['Steak haché 5 %', 160, 26, 0, 6, 'DS', 125], ['Saumon', 250, 25, 0, 15, 'DS', 125], ['Thon en boîte', 160, 36, 0, 1, 'DS', 140],
  ['Assiette poulet-riz', 520, 42, 60, 8, 'DS'], ['Salade composée', 450, 20, 30, 25, 'DS'], ['Omelette 3 œufs', 260, 20, 1, 20, 'PDS'], ['2 œufs', 150, 13, 1, 10, 'PS'],
  ['Pain', 250, 8, 50, 2, 'PDS', 100], ['Fromage', 110, 7, 0, 9, 'DS', 30], ['Avocat', 240, 3, 2, 22, 'DS'], ['Huile d\'olive (1 c. à soupe)', 120, 0, 0, 13, 'DS'],
  ['Sandwich jambon-beurre', 420, 18, 50, 16, 'DC'], ['Burger fast-food', 550, 28, 45, 26, 'DS'], ['Menu burger + frites', 1000, 32, 110, 48, 'DS'], ['Pizza (moitié)', 650, 28, 75, 25, 'DS'], ['Kebab', 800, 35, 75, 38, 'DS'], ['Sushis (12 pièces)', 500, 20, 85, 8, 'DS'],
];
const SLOT_CODE = { 'Petit-déj': 'P', 'Déjeuner': 'D', 'Collation': 'C', 'Dîner': 'S' };

/** Repas déjà notés, du plus fréquent au moins fréquent (pour les ajouter en un geste). */
function recentMeals() {
  const n = new Map();
  for (const day of Object.values(S.meals || {})) for (const m of day) {
    const k = norm(m.name), e = n.get(k) || { name: m.name, kcal: m.bk ?? m.kcal, p: m.bp ?? m.p, c: m.bc, f: m.bf, g: m.g, u: m.u, count: 0, slots: new Set() };
    e.count++; if (m.slot) e.slots.add(m.slot); n.set(k, e);
  }
  return [...n.values()].sort((a, b) => b.count - a.count).slice(0, 8);
}
const SLOTS = ['Petit-déj', 'Déjeuner', 'Collation', 'Dîner'];
const slotNow = () => { const h = new Date().getHours(); return h < 11 ? 'Petit-déj' : h < 15 ? 'Déjeuner' : h < 18.5 ? 'Collation' : 'Dîner'; };

function mealListHTML(q = '') {
  const f = fold(q), slot = UI.mealSlot || slotNow(), code = SLOT_CODE[slot] || '';
  const row = (x) => `<button class="food-row" data-action="meal-pick" data-name="${esc(x.n)}" data-kcal="${x.k}" data-p="${x.p}"${x.c != null ? ` data-c="${x.c}" data-f="${x.f}"` : ''}${x.g ? ` data-g="${x.g}" data-u="${x.u || 'g'}"` : ''}>
    <span class="grow"><b>${esc(x.n)}</b><br><span class="small muted">${x.g ? `${x.g} ${x.u || 'g'} · ` : ''}${x.k} kcal · ${Math.round(x.p)} g prot.</span></span>${ic('plus')}</button>`;
  const fromMeal = (m) => ({ n: m.name, k: m.kcal, p: m.p, c: m.c, f: m.f, g: m.g, u: m.u });
  const match = (n) => !f || fold(n).includes(f);
  // tes repas déjà notés : ceux de ce moment de la journée d'abord
  const recAll = recentMeals().filter((m) => match(m.name));
  const rec = recAll.filter((m) => m.slots.has(slot)), recOther = recAll.filter((m) => !m.slots.has(slot));
  const items = [...FOODS.map(([n, k, p, c, f, s, g, u]) => ({ n, k, p, c, f, s, g, u })), ...SNACKS.map((x) => ({ n: x.n, k: x.kcal, p: x.p, c: x.c, f: x.f, s: 'C' }))].filter((x) => match(x.n));
  const known = new Set(recAll.map((m) => norm(m.name)));
  // au déjeuner et au dîner, les plats passent avant les petits extras (yaourt, œufs…)
  const extra = (x) => (code === 'D' || code === 'S') && /[PC]/.test(x.s) ? 1 : 0;
  const fit = items.filter((x) => x.s.includes(code) && !known.has(norm(x.n))).sort((a, b) => extra(a) - extra(b));
  const other = [...recOther.map(fromMeal), ...items.filter((x) => !x.s.includes(code) && !known.has(norm(x.n)))];
  // en recherche : la base d'aliments (foods.js), une portion habituelle, réglable au gramme
  const seen = new Set([...recAll.map((m) => norm(m.name)), ...items.map((x) => norm(x.n))]);
  const base = !f ? [] : BASE.filter(([n]) => fold(n).includes(f) && !seen.has(norm(n)))
    .sort((a, b) => (fold(a[0]).startsWith(f) ? 0 : 1) - (fold(b[0]).startsWith(f) ? 0 : 1)).slice(0, 25)
    .map(([n, k, p, c, fat, g, u]) => ({ n, k: Math.round((k * g) / 100), p: round1((p * g) / 100), c: round1((c * g) / 100), f: round1((fat * g) / 100), g, u }));
  // puis le reste de la table Ciqual (noms officiels, 100 g proposés) : tous les mots tapés doivent y être
  const words = f.split(/\s+/).filter(Boolean);
  const ciq = !f || base.length >= 25 ? [] : (typeof CIQUAL === 'undefined' ? [] : CIQUAL)
    .filter(([n]) => { const x = fold(n); return words.every((w) => x.includes(w)); })
    .sort((a, b) => (fold(a[0]).startsWith(f) ? 0 : 1) - (fold(b[0]).startsWith(f) ? 0 : 1) || a[0].length - b[0].length)
    .slice(0, 25 - base.length)
    .map(([n, k, p, c, fat]) => ({ n, k, p, c, f: fat, g: 100 }));
  const lower = slot === 'Petit-déj' ? 'le petit-déj' : slot === 'Collation' ? 'la collation' : `le ${slot.toLowerCase()}`;
  // « Comme hier » : refaire le même repas qu'hier à ce moment, en un geste
  const y = f ? [] : mealsOf(addDays(fday(), -1)).filter((m) => m.slot === slot);
  const copy = y.length ? `<button class="copy-meal" data-action="meal-copy" data-s="${slot}">${ic('history')}<span class="grow"><b>${fday() === dk() ? 'Comme hier' : 'Comme la veille'}</b><br><span class="small muted">${esc(y.map((m) => m.name).join(' + '))} · ${y.reduce((s, m) => s + m.kcal, 0)} kcal</span></span>${ic('plus')}</button>` : '';
  const out = copy + [
    rec.length ? `<div class="section-label">Tes repas</div>${rec.map((m) => row(fromMeal(m))).join('')}` : '',
    fit.length ? `<div class="section-label">Pour ${lower}</div>${fit.map(row).join('')}` : '',
    other.length ? `<div class="section-label">Autres idées</div>${other.map(row).join('')}` : '',
    base.length ? `<div class="section-label">Aliments</div>${base.map(row).join('')}` : '',
    ciq.length ? `<div class="section-label">Table Ciqual · pour 100 g</div>${ciq.map(row).join('')}` : '',
  ].join('');
  return out || '<p class="empty">Rien trouvé : crée-le ci-dessous.</p>';
}
/* ---------- Scanner un code-barres (Open Food Facts) ----------
   La caméra lit le code (BarcodeDetector de Chrome Android). Seul le code-barres est envoyé à
   Open Food Facts, base ouverte et gratuite, pour obtenir calories et protéines.
   Fiabilité : image HD, mise au point continue, léger zoom, lecture limitée à la zone visée,
   code accepté seulement si sa clé de contrôle est bonne et qu'il est lu deux fois de suite.
   En secours : une photo (mise au point de l'appareil photo) ou les chiffres tapés. */
const SCAN = { stream: null, timer: null, last: '', det: null };
function stopScan() {
  clearInterval(SCAN.timer); SCAN.timer = null; SCAN.last = '';
  SCAN.stream?.getTracks().forEach((t) => t.stop()); SCAN.stream = null;
}
/** Clé de contrôle EAN-13 / EAN-8 / UPC-A : écarte les lectures fausses. */
function validEAN(code) {
  if (!/^(\d{8}|\d{12}|\d{13})$/.test(code)) return false;
  const d = code.split('').map(Number), check = d.pop();
  const sum = d.reverse().reduce((s, n, i) => s + n * (i % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === check;
}
async function scanDetector() {
  if (SCAN.det) return SCAN.det;
  if (!('BarcodeDetector' in window)) return null;
  const want = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
  const have = await BarcodeDetector.getSupportedFormats?.().catch(() => want) || want;
  const formats = want.filter((f) => have.includes(f));
  if (!formats.length) return null;
  SCAN.det = new BarcodeDetector({ formats });
  return SCAN.det;
}
function scanMsg(t) { const m = $('#scan-msg'); if (m) m.textContent = t; }
/** Un code lu : on vérifie, puis on cherche le produit. */
function scanHit(raw, sure = false) {
  const code = String(raw).replace(/\D/g, '');
  if (!validEAN(code)) return false;
  if (!sure && SCAN.last !== code) { SCAN.last = code; return false; } // le même code deux fois de suite
  stopScan(); buzz(40); if (S.settings.sound !== false) beep(1200, 0.08);
  lookupBarcode(code);
  return true;
}
async function openScanner() {
  const det = await scanDetector();
  const cam = !!(det && navigator.mediaDevices?.getUserMedia);
  $('#sheet-title').textContent = 'Scanner un produit';
  $('#sheet-body').innerHTML = `
    ${cam ? '<div class="scan-view"><video id="scan-video" playsinline muted></video><i class="scan-frame"></i></div>' : ''}
    <p class="small muted center" id="scan-msg">${cam ? 'Démarrage de la caméra…' : 'La lecture en direct n\'est pas disponible ici : prends le code en photo ou tape les chiffres.'}</p>
    ${det ? `<label class="tinted block scan-photo">${ic('camera')}Prendre le code en photo<input id="scan-file" type="file" accept="image/*" capture="environment" hidden></label>` : ''}
    <div class="row nowrap" style="gap:8px;margin-top:10px"><input id="scan-code" class="grow" inputmode="numeric" placeholder="Chiffres sous le code-barres" autocomplete="off">
      <button class="tinted" data-action="scan-lookup">Chercher</button></div>
    <button class="plain block" data-action="meal-back" style="margin-top:6px">Retour à la liste</button>`;
  showSheet();
  $('#scan-file')?.addEventListener('change', (e) => scanPhoto(e.target.files?.[0]));
  if (!cam) return;
  try {
    SCAN.stream = await navigator.mediaDevices.getUserMedia({ audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    const v = $('#scan-video'); if (!v) return stopScan();
    v.srcObject = SCAN.stream; await v.play();
    // mise au point continue et léger zoom si le téléphone le permet (un code-barres est petit)
    const track = SCAN.stream.getVideoTracks()[0], caps = track.getCapabilities?.() || {}, adv = {};
    if (caps.focusMode?.includes('continuous')) adv.focusMode = 'continuous';
    if (caps.zoom) adv.zoom = Math.min(caps.zoom.max, Math.max(caps.zoom.min, 1.6));
    if (Object.keys(adv).length) await track.applyConstraints({ advanced: [adv] }).catch(() => {});
    scanMsg('Vise le code-barres, à 10–15 cm, bien éclairé');
    // on lit seulement la bande du milieu, agrandie : plus rapide et plus fiable
    const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
    let busy = false, tries = 0;
    SCAN.timer = setInterval(async () => {
      if (busy || !SCAN.stream || v.readyState < 2 || !v.videoWidth) return;
      busy = true;
      try {
        const W = v.videoWidth, H = v.videoHeight, cw = Math.round(W * 0.8), ch = Math.round(H * 0.45);
        cv.width = cw; cv.height = ch;
        cx.drawImage(v, (W - cw) / 2, (H - ch) / 2, cw, ch, 0, 0, cw, ch);
        let codes = await det.detect(cv).catch(() => []);
        if (!codes.length && ++tries % 3 === 0) codes = await det.detect(v).catch(() => []); // image entière, de temps en temps
        for (const c of codes) if (scanHit(c.rawValue)) return;
        if (tries === 40) scanMsg('Toujours rien ? Rapproche-toi, ou prends le code en photo.');
      } finally { busy = false; }
    }, 180);
  } catch (e) {
    stopScan();
    scanMsg(e?.name === 'NotAllowedError' ? 'Caméra refusée : autorise-la dans les réglages du site, ou prends le code en photo.' : 'Caméra indisponible : prends le code en photo ou tape les chiffres.');
  }
}
/** Secours : une photo nette (mise au point de l'appareil photo), lue en entier. */
async function scanPhoto(file) {
  if (!file) return;
  stopScan(); scanMsg('Lecture de la photo…');
  try {
    const det = await scanDetector(), img = await createImageBitmap(file);
    const codes = await det.detect(img);
    for (const c of codes) if (scanHit(c.rawValue, true)) return;
    scanMsg(codes.length ? 'Code illisible : reprends la photo plus près, ou tape les chiffres.' : 'Aucun code trouvé : cadre-le bien au centre, ou tape les chiffres.');
  } catch (e) { scanMsg('Photo illisible : tape les chiffres sous le code-barres.'); }
}
async function lookupBarcode(code) {
  code = String(code).replace(/\D/g, '');
  if (code.length === 12) code = `0${code}`; // UPC-A → EAN-13
  if (code.length < 8) { toast('Code-barres incomplet'); return; }
  if (!$('#scan-msg')) openScanner();
  const field = $('#scan-code'); if (field) field.value = code;
  scanMsg(`Code ${code} lu · recherche du produit…`);
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name_fr,product_name,generic_name_fr,brands,nutriments,serving_quantity`);
    const d = await r.json();
    const pr = d.product, n = pr?.nutriments || {};
    const kj = n['energy-kj_100g'] ?? n.energy_100g;
    const k100 = n['energy-kcal_100g'] ?? (kj != null ? kj / 4.184 : null);
    if (d.status !== 1 || !pr) { scanMsg(`Code ${code} lu, mais produit absent d'Open Food Facts. Ajoute-le en repas perso.`); return; }
    if (k100 == null) { scanMsg(`Produit trouvé, mais sans calories renseignées. Ajoute-le en repas perso.`); return; }
    const g = +pr.serving_quantity > 0 && +pr.serving_quantity < 1000 ? Math.round(+pr.serving_quantity) : 100;
    const name = (pr.product_name_fr || pr.product_name || pr.generic_name_fr || 'Produit').trim(), brand = (pr.brands || '').split(',')[0].trim();
    openPortion({ name: `${name}${brand && !name.toLowerCase().includes(brand.toLowerCase()) ? ` · ${brand}` : ''}`, kcal: Math.round(k100 * g / 100), p: Math.round((n.proteins_100g || 0) * g / 10) / 10,
      c: Math.round((n.carbohydrates_100g || 0) * g / 10) / 10, f: Math.round((n.fat_100g || 0) * g / 10) / 10, g, unit: 'g', mode: 'g' });
  } catch (e) {
    scanMsg('Pas de connexion : réessaie dans un instant, ou ajoute-le en repas perso.');
  }
}
function openMealSheet() {
  stopScan();
  UI.mealSlot = UI.mealSlot || slotNow();
  $('#sheet-title').textContent = 'Ajouter un repas';
  $('#sheet-body').innerHTML = `
    <div class="chips" style="margin-top:10px">${SLOTS.map((s) => `<button class="chip ${s === UI.mealSlot ? 'on' : ''}" data-action="meal-slot" data-s="${s}">${s}</button>`).join('')}</div>
    <div class="row nowrap" style="gap:8px;margin-top:10px"><input id="meal-q" class="grow" type="search" placeholder="Rechercher (pâtes, poulet…)" autocomplete="off">
      <button class="icon scan-btn" data-action="scan" aria-label="Scanner un code-barres">${ic('barcode')}</button></div>
    <div id="meal-list" class="food-list">${mealListHTML()}</div>
    <div class="section-label">Repas perso</div>
    <div class="custom-meal">
      <input id="meal-n" placeholder="Nom (ex. : pâtes bolognaise)" maxlength="40">
      <div class="grid2" style="margin-top:8px"><label class="field"><span>Calories</span><input id="meal-k" type="number" inputmode="numeric" placeholder="kcal"></label>
        <label class="field"><span>Protéines (g)</span><input id="meal-p" type="number" inputmode="numeric" placeholder="g"></label></div>
      <label class="field" style="margin-top:8px"><span>Poids de cette portion (facultatif : pour régler en grammes ensuite)</span><input id="meal-g" type="number" inputmode="numeric" placeholder="g"></label>
      <button class="tinted block" style="margin-top:10px" data-action="meal-custom">Ajouter ce repas</button>
    </div>
    <button class="plain block" data-action="sheet-close" style="margin-top:6px">Fermer</button>`;
  showSheet();
}

/** Ajoute un ou plusieurs repas du jour (q = nombre de portions), avec fête si l'objectif est atteint. */
function addMeals(list) {
  const k = fday(), before = rankState().lp, sBefore = streak().n, wasOk = foodStatus(k) === 'ok';
  S.meals = S.meals || {};
  const day = (S.meals[k] = S.meals[k] || []);
  for (const m of list) {
    const q = m.q || 1;
    day.push({ id: uid(), name: m.name, bk: Math.round(m.kcal), bp: round1(m.p || 0), q, kcal: Math.round(m.kcal * q), p: Math.round((m.p || 0) * q), slot: m.slot || UI.mealSlot || slotNow(),
      ...(m.g ? { g: m.g, u: m.u || 'g', m: m.m || 'q' } : {}),
      ...(m.c != null ? { bc: round1(m.c), bf: round1(m.f || 0), c: Math.round(m.c * q), f: Math.round((m.f || 0) * q) } : {}) });
  }
  save(); render();
  const nowOk = foodStatus(k) === 'ok', added = list.reduce((s, m) => s + Math.round(m.kcal * (m.q || 1)), 0);
  if (nowOk && !wasOk) toast('Objectif calories atteint !');
  else toast(list.length > 1 ? `${list.length} aliments : +${added} kcal` : `${list[0].name} : +${added} kcal`);
  if (nowOk && !wasOk) { rankAfter(before); streakAfter(sBefore); }
}
const addMeal = (name, kcal, p, q = 1, extra = {}) => addMeals([{ name, kcal, p, q, ...extra }]);

/* ---------- Quantité d'un aliment : en portions, ou au gramme près ----------
   P = { name, kcal, p (pour 1 portion), g (grammes d'une portion, si connu), unit ('g' ou 'ml'), mode ('q' ou 'g'), q (nb de portions) }.
   En grammes, q = grammes / g : tout le reste du calcul ne change pas. */
const fmtQ = (q) => (q === 0.5 ? '½' : q === 1.5 ? '1½' : q === 2.5 ? '2½' : String(round1(q)).replace('.', ','));
const mealQty = (m) => (m.m === 'g' && m.g ? `${Math.round(m.q * m.g)} ${m.u || 'g'}` : m.q && m.q !== 1 ? `× ${fmtQ(m.q)}` : '');
const portionGrams = (P) => Math.round(P.q * P.g);
function portionNums() {
  const P = UI.portion;
  return { kc: Math.round(P.kcal * P.q), pr: Math.round(P.p * P.q), cc: P.c != null ? Math.round(P.c * P.q) : null, ff: P.f != null ? Math.round(P.f * P.q) : null };
}
/** « 25 g de protéines », ou les 3 macros quand on les connaît. */
const macroLine = ({ pr, cc, ff }) => (cc == null ? `${pr} g de protéines`
  : `<i class="mdot p"></i>${pr} g prot. <i class="mdot c"></i>${cc} g gluc. <i class="mdot f"></i>${ff} g lip.`);
function portionHTML() {
  const P = UI.portion, N = portionNums(), { kc } = N, u = P.unit || 'g', byG = P.mode === 'g' && P.g;
  const per100 = P.g ? Math.round((P.kcal / P.g) * 100) : 0;
  // repères rapides : en grammes, des quantités rondes autour d'une portion
  const gChips = P.g ? [...new Set([0.5, 1, 1.5, 2].map((f) => Math.max(5, Math.round((P.g * f) / (P.g >= 100 ? 50 : 10)) * (P.g >= 100 ? 50 : 10))))] : [];
  return `<div class="portion">
    <div class="portion-name">${esc(P.name)}</div>
    <div class="portion-val"><b id="pv-k">${kc}</b><small>kcal</small><span id="pv-p">${macroLine(N)}</span></div>
    ${P.g ? `<div class="seg mini portion-mode" role="tablist">
      <button class="${byG ? '' : 'on'}" data-action="portion-mode" data-m="q">Portions</button>
      <button class="${byG ? 'on' : ''}" data-action="portion-mode" data-m="g">${u === 'ml' ? 'Millilitres' : 'Grammes'}</button></div>` : ''}
    ${byG ? `
    <div class="stepper-row">
      <button class="step-btn" data-action="portion-g" data-d="-10" aria-label="Moins 10">${ic('minus')}</button>
      <label class="portion-q grams"><input id="portion-g" type="number" inputmode="numeric" min="1" max="3000" value="${portionGrams(P)}" aria-label="Quantité en ${u}"><small>${u} · touche pour taper</small></label>
      <button class="step-btn" data-action="portion-g" data-d="10" aria-label="Plus 10">${ic('plus')}</button>
    </div>
    <div class="chips center">${gChips.map((g) => `<button class="chip ${portionGrams(P) === g ? 'on' : ''}" data-action="portion-gset" data-g="${g}">${g} ${u}</button>`).join('')}</div>
    <p class="small muted center" style="margin-top:8px">100 ${u} = ${per100} kcal</p>` : `
    <div class="stepper-row">
      <button class="step-btn" data-action="portion-step" data-d="-0.5" aria-label="Moins">${ic('minus')}</button>
      <div class="portion-q"><b>${fmtQ(P.q)}</b><small>portion${P.q > 1 ? 's' : ''}${P.g ? ` · ${portionGrams(P)} ${u}` : ''}</small></div>
      <button class="step-btn" data-action="portion-step" data-d="0.5" aria-label="Plus">${ic('plus')}</button>
    </div>
    <div class="chips center">${[0.5, 1, 1.5, 2, 3].map((q) => `<button class="chip ${P.q === q ? 'on' : ''}" data-action="portion-q" data-q="${q}">${fmtQ(q)}</button>`).join('')}</div>
    <p class="small muted center" style="margin-top:8px">1 portion = ${P.g ? `${P.g} ${u} · ` : ''}${P.kcal} kcal</p>`}
    <button class="primary block big" data-action="portion-ok" style="margin-top:10px">${P.id ? 'Enregistrer' : `Ajouter · ${kc} kcal`}</button>
    ${P.id ? '<button class="plain block danger-text" data-action="portion-del" style="margin-top:6px">Supprimer ce repas</button>' : '<button class="plain block" data-action="meal-back" style="margin-top:6px">Retour à la liste</button>'}
  </div>`;
}
function openPortion(P) {
  stopScan();
  UI.portion = { q: 1, ...P };
  if (!UI.portion.g) UI.portion.mode = 'q';
  else if (!UI.portion.mode) UI.portion.mode = 'g'; // un aliment qui se pèse : en grammes d'abord
  $('#sheet-title').textContent = P.id ? 'Modifier la quantité' : 'Quelle quantité ?';
  $('#sheet-body').innerHTML = portionHTML();
  showSheet();
}
const refreshPortion = () => { $('#sheet-body').innerHTML = portionHTML(); };
/** Pendant la saisie au clavier : on met à jour les chiffres sans redessiner (le clavier reste ouvert). */
function typePortionGrams(v) {
  const P = UI.portion, g = Math.min(3000, Math.max(0, num(v) || 0));
  P.q = g / P.g;
  const N = portionNums(), { kc } = N;
  $('#pv-k').textContent = kc; $('#pv-p').innerHTML = macroLine(N);
  const ok = $('[data-action="portion-ok"]'); if (ok && !P.id) ok.textContent = `Ajouter · ${kc} kcal`;
  document.querySelectorAll('[data-action="portion-gset"]').forEach((c) => c.classList.toggle('on', +c.dataset.g === Math.round(g)));
}

function snacksCard(v) {
  const need = v === 'mid' || v === 'no';
  // 4 idées qui changent chaque jour
  const seed = daysBetween('2026-01-01', dk());
  const pick = [...Array(4)].map((_, i) => SNACKS[(seed * 3 + i * 7) % SNACKS.length]).filter((x, i, a) => a.indexOf(x) === i);
  return `<div class="card ${need ? 'snacks-need' : ''}">
    <h2 class="with-ic" style="margin-bottom:4px">${ic('bulb', 'gold')}${need ? 'Il te manque des calories ?' : 'Idées pour atteindre tes calories'}</h2>
    <p class="small muted" style="margin-bottom:4px">${need ? 'Une de ces collations avant de dormir suffit souvent.' : 'Des collations faciles, qui calent peu. Elles changent chaque jour.'}</p>
    ${pick.map((s) => `<div class="list-item snack"><span class="grow"><b>${esc(s.n)}</b><br><span class="small muted">${esc(s.d)}</span></span>
      <span class="snack-kcal"><b>${s.kcal}</b><small>kcal</small><small>${s.p} g prot.</small></span>
      <button class="icon add-snack" data-action="meal-pick" data-name="${esc(s.n)}" data-kcal="${s.kcal}" data-p="${s.p}" aria-label="Ajouter ${esc(s.n)}">${ic('plus')}</button></div>`).join('')}
  </div>`;
}

/* ---------- Nutrition : un seul geste par jour, et un conseil quand la courbe le justifie ---------- */
VIEWS.food = () => {
  const today = dk(), day = fday(), v = S.food[day], F = foodWeek(), adv = nutritionAdvice(), st = S.settings;
  const opt = (key, label, icon) => `<button class="${v === key ? `on ${key}` : ''}" data-action="food" data-v="${key}">${ic(icon)}<span>${label}</span></button>`;
  // 4 dernières semaines, du lundi au dimanche
  const ws = addDays(weekStart(today), -21);
  const month = [...Array(28)].map((_, i) => { const d = addDays(ws, i); return `<i class="${d > today ? 'future' : foodStatus(d) || ''} ${d === today ? 'today' : ''} ${d === day ? 'sel' : ''}" ${d <= today ? `data-action="food-day" data-d="${d}"` : ''}></i>`; }).join('');
  const last28 = [...Array(28)].map((_, i) => foodStatus(addDays(today, -i))).filter(Boolean);
  const ok28 = last28.filter((x) => x === 'ok').length;
  const meals = mealsOf(day), kc = kcalOf(day), pr = protOf(day);
  const kPct = Math.min(100, Math.round((kc / st.kcal) * 100)), pPct = Math.min(100, Math.round((pr / st.protein) * 100));
  const R = 52, C = 2 * Math.PI * R;
  const status = foodStatus(day);
  // valeurs affichées juste avant : l'anneau et les chiffres glissent de l'ancienne à la nouvelle
  const pf = UI.prevFood?.day === day ? UI.prevFood : { kc: 0, kPct: 0 };
  UI.prevFood = { day, kc, kPct };
  const dayLabel = day === today ? 'Aujourd\'hui' : day === addDays(today, -1) ? 'Hier' : fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long' });
  return `
  <div class="card">
    <div class="day-nav"><button class="icon" data-action="food-day" data-d="${addDays(day, -1)}" aria-label="Jour précédent">${ic('chevL')}</button>
      <b>${dayLabel}</b>
      <button class="icon" data-action="food-day" data-d="${addDays(day, 1)}" ${day >= today ? 'disabled' : ''} aria-label="Jour suivant">${ic('chevR')}</button></div>
    ${day !== today ? '<p class="small muted center" style="margin:-4px 0 10px">Tu complètes un jour passé : tout compte pour ta série et ton rang.</p>' : ''}
    <div class="row nowrap" style="gap:16px">
      <div class="ring ${kc >= st.kcal ? 'full' : ''}"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${R}" class="ring-bg"/>
        <circle cx="60" cy="60" r="${R}" class="ring-fg ${pf.kPct !== kPct ? 'anim' : ''}" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - kPct / 100)};--from:${C * (1 - pf.kPct / 100)}"/></svg>
        <div><b ${pf.kc !== kc ? `data-from="${pf.kc}"` : ''}>${kc}</b><small>/ ${st.kcal} kcal</small></div></div>
      <div class="grow">
        <div class="sub">Reste à manger</div>
        <div class="metric"><span ${pf.kc !== kc ? `data-from="${Math.max(0, st.kcal - pf.kc)}"` : ''}>${Math.max(0, st.kcal - kc)}</span><small>kcal</small></div>
        <div class="small muted" style="margin-top:8px">Protéines : <b style="color:var(--text)">${pr}</b> / ${st.protein} g</div>
        <div class="bar thin" style="margin-top:6px"><i style="width:${pPct}%;background:var(--blue)"></i></div>
        ${meals.some((m) => m.c != null) ? `<div class="macro-line"><span><i class="mdot c"></i>Gluc. <b>${carbOf(day)}</b> g</span><span><i class="mdot f"></i>Lip. <b>${fatOf(day)}</b> g</span></div>` : ''}
      </div>
    </div>
    <button class="primary block big with-ic" style="margin-top:16px" data-action="meal-add">${ic('plus')}Ajouter un repas</button>
    ${meals.length ? `<div class="meal-groups">${[...SLOTS, ''].map((slot) => {
      const ms = meals.filter((m) => (SLOTS.includes(m.slot) ? m.slot : '') === slot);
      if (!ms.length) return '';
      return `<div class="meal-group"><div class="meal-group-head"><b>${slot || 'Autre'}</b><span>${ms.reduce((s, m) => s + m.kcal, 0)} kcal</span>
          ${slot ? `<button class="icon" data-action="meal-add" data-s="${slot}" aria-label="Ajouter au ${esc(slot)}">${ic('plus')}</button>` : ''}</div>
        ${ms.map((m) => `<div class="list-item meal"><button class="meal-tap grow" data-action="meal-edit" data-id="${m.id}"><b>${esc(m.name)}</b>${mealQty(m) ? ` <span class="pill">${mealQty(m)}</span>` : ''}<br><span class="small muted">${m.kcal} kcal${m.p ? ` · ${m.p} g prot.` : ''}</span></button>
          <button class="icon" data-action="meal-del" data-id="${m.id}" aria-label="Supprimer">${ic('x')}</button></div>`).join('')}</div>`;
    }).join('')}</div>` : ''}
  </div>
  <div class="card">
    <h2 style="margin-bottom:2px">Pas envie de tout noter ?</h2>
    <p class="small muted" style="margin-bottom:10px">Dis juste comment s'est passée ta journée.${!v && status ? ` D'après tes repas : ${{ ok: 'atteint', mid: 'presque' }[status] || ''}.` : ''}</p>
    <div class="seg">${opt('ok', 'Atteint', 'check')}${opt('mid', 'Presque', 'minus')}${opt('no', 'Non', 'x')}</div>
  </div>
  ${snacksCard(v || status)}
  ${adv ? `<div class="card"><h2 style="margin-bottom:4px">Conseil</h2><div class="note ${adv.tone}">${esc(adv.text)}</div>
    ${adv.action ? `<button class="tinted block" style="margin-top:10px" data-action="${adv.action}">${esc(adv.label)}</button>` : ''}</div>` : ''}
  <div class="card">
    <div class="row between" style="margin-bottom:12px"><h2>7 derniers jours</h2><span class="pill ${F.ok >= 6 ? 'green' : ''}">${F.ok} / 7</span></div>
    <div class="food-week">${F.days.map((d, i) => `<div><i class="${F.vals[i] || ''}"></i><span>${DAYS[fromKey(d).getDay()][0]}</span></div>`).join('')}</div>
  </div>
  <div class="card">
    <div class="row between" style="margin-bottom:12px"><h2>4 semaines</h2><span class="small muted">${last28.length ? `objectif atteint ${ok28} jour${ok28 > 1 ? 's' : ''} sur ${last28.length} notés` : 'rien de noté'}</span></div>
    <div class="food-month">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => `<span>${x}</span>`).join('')}${month}</div>
    <div class="legend" style="margin-top:12px"><span><i style="background:var(--green)"></i>atteint</span><span><i style="background:var(--orange)"></i>presque</span><span><i style="background:#aeaeb2"></i>non</span></div>
  </div>`;
};

/* ---------- Séance guidée ---------- */
function sessionView() {
  const a = S.active;
  const openIdx = UI.open ?? a.items.findIndex((it) => !it.outcome);
  const doneN = a.items.filter((it) => it.outcome).length;
  const cards = a.items.map((it, i) => {
    if (i !== openIdx) {
      const badge = { done: `<span class="pill green">${ic('check')}Fait</span>`, easy: `<span class="pill blue">${ic('plus')}${it.actual} reps</span>`, fail: `<span class="pill orange">${ic('x')}${it.actual} reps</span>`, skip: `<span class="pill">${ic('skip')}Passé</span>` }[it.outcome] || '';
      return `<button class="ex-row ${it.outcome ? 'validated' : ''} ${UI.justDone === i ? `just-done ${it.outcome}` : ''}" data-action="open-ex" data-i="${i}">
        <span class="grow"><b>${esc(it.name)}</b><br><span class="small muted">${it.sets} × ${it.reps}${it.w ? ` · ${kg(it.w)} kg` : ''}</span></span>${badge}</button>`;
    }
    const warm = !it.setsDone && !it.outcome ? warmupSets(it, i, a.items) : null;
    const bt = barOf(it.name), wd = it.warmDone || 0;
    const last = lastResult(it.name);
    const lastTxt = last ? `${{ done: 'Réussi', easy: `Facile (${last.actual} reps)`, fail: `Raté (${last.actual} reps)` }[last.outcome] || ''} : ${last.sets}×${last.reps}${last.w ? ` · ${kg(last.w)} kg` : ''}` : null;
    const dots = [...Array(it.sets)].map((_, k) => `<i class="${k < it.setsDone ? 'on' : ''} ${UI.justSet === i && k === it.setsDone - 1 ? 'just' : ''}"></i>`).join('');
    const pop = UI.lastOpen !== i;
    UI.lastOpen = i;
    const needW = it.w == null;
    const primary = it.setsDone < it.sets
      ? `<button class="primary block big" data-action="set-done" data-i="${i}" ${needW ? 'disabled' : ''}>Série ${it.setsDone + 1} terminée</button>`
      : `<button class="primary block big" data-action="outcome" data-o="done" data-i="${i}">${ic('check')}Exercice réussi</button>`;
    return `<div class="card ex-open ${pop ? 'pop' : ''}">
      <div class="row between"><span class="sub">Exercice ${i + 1} / ${a.items.length}</span>${it.outcome ? '<span class="pill">modification</span>' : ''}</div>
      <h2 class="ex-name">${esc(it.name)}</h2>
      ${!it.outcome && !it.setsDone ? `<button class="plain swap" data-action="swap" data-i="${i}">${ic('swap')}Machine prise ? Remplacer</button>` : ''}
      ${it.orig ? `<div class="sub" style="margin-top:2px">remplace ${esc(it.orig)}</div>` : ''}
      <div class="target">
        <div><div class="big-num">${it.sets}<small>×</small>${it.reps}</div><div class="sub">séries × reps${it.max > it.min ? ` · ${it.min}-${it.max}` : ''}</div></div>
        <div>${needW
          ? `<button class="tinted" data-action="set-w" data-i="${i}">Choisir la charge</button><div class="sub" style="margin-top:6px">1re fois</div>`
          : `<button class="big-num as-btn" data-action="set-w" data-i="${i}" aria-label="Changer la charge">${kg(it.w)}<small>kg</small></button><div class="sub">charge · <button class="plain mini" data-action="plates" data-i="${i}">disques</button></div>`}</div>
      </div>
      ${!needW && bt !== 'none' ? platesHTML(it.w, bt) : ''}
      ${lastTxt ? `<div class="hint with-ic last">${ic('history')}<span>La dernière fois : ${lastTxt}</span></div>` : ''}
      ${needW ? '<div class="hint">1re fois : prends une charge qui te laisse 2 à 3 reps en réserve.</div>' : ''}
      ${it.fails && !it.outcome ? '<div class="hint">Raté la dernière fois : si tu rates encore, l\'app allégera la charge.</div>' : ''}
      ${stagnation(it.name) && !it.outcome && !it.setsDone ? `<div class="stuck"><span class="grow"><b>Tu stagnes sur cet exercice</b><br><span class="small">Pas de progrès depuis 4 séances.</span></span>
        <button class="tinted" data-action="stuck" data-i="${i}">Solutions</button></div>` : ''}
      ${warm ? `<div class="warm ${wd >= warm.length ? 'done' : ''}">
        <div class="warm-head">${ic('flame')}<b>Échauffement</b><span class="small muted">${wd >= warm.length ? 'fait, place aux séries' : 'touche chaque série faite · 1 min de repos'}</span></div>
        ${warm.map((x, k) => `<button class="warm-set ${k < wd ? 'on' : ''}" data-action="warm-set" data-i="${i}" data-k="${k}">
          <span class="warm-check">${ic('check')}</span><b>${x.reps} ×</b><span class="grow">${kg(x.w)} kg</span>${bt !== 'none' ? `<span class="small muted">${plateTxt(x.w, bt)}</span>` : ''}</button>`).join('')}
      </div>` : ''}
      ${it.note ? `<div class="note">${esc(it.note)}</div>` : ''}
      <div class="dots">${dots}</div>
      ${it.setsDone && !it.outcome ? `<button class="plain undo-set" data-action="set-undo" data-i="${i}">${ic('history')}Annuler la dernière série</button>` : ''}
      ${primary}
      <div class="${it.setsDone < it.sets ? 'grid4' : 'grid3'} outcomes" style="margin-top:10px">
        ${it.setsDone < it.sets ? `<button data-action="outcome" data-o="done" data-i="${i}">${ic('check')}<span>Fait</span></button>` : ''}
        <button data-action="outcome" data-o="fail" data-i="${i}">${ic('x')}<span>Raté</span></button>
        <button data-action="outcome" data-o="easy" data-i="${i}">${ic('plus')}<span>Facile</span></button>
        <button data-action="outcome" data-o="skip" data-i="${i}">${ic('skip')}<span>Passer</span></button>
      </div>
    </div>`;
  }).join('');
  const all = doneN === a.items.length;
  return `
    <div class="row between session-head">
      <div><div class="sub">${doneN} / ${a.items.length} exercices</div><div class="chrono" data-since="${a.start}"></div></div>
      <button class="icon" data-action="quit" aria-label="Quitter la séance">${ic('x')}</button>
    </div>
    ${bar(doneN, a.items.length)}
    <div style="margin-top:14px">${cards}</div>
    <button class="${all ? 'primary' : ''} block big" style="margin-top:6px" data-action="finish" ${doneN ? '' : 'disabled'}>Valider la séance</button>`;
}

function startSession(tplId) {
  const t = tplById(tplId);
  if (!t || !t.exercises.length) return;
  S.active = {
    id: uid(), tplId: t.id, name: t.name, date: dk(), start: Date.now(),
    items: t.exercises.map((x) => ({ name: x.name, sets: x.sets, reps: x.reps, min: x.min ?? x.reps, max: x.max ?? x.reps, fails: x.fails || 0,
      w: x.w, inc: x.inc, rest: x.rest, note: x.note, setsDone: 0, outcome: null, actual: null })),
  };
  UI.open = null; UI.lastOpen = null;
  save();
  render(true, 'up');
  keepAwake(true);
}

/** Dernier résultat enregistré pour un exercice. */
function lastResult(name) {
  for (let i = S.sessions.length - 1; i >= 0; i--) {
    const r = S.sessions[i].results.find((x) => norm(x.name) === norm(name) && x.outcome !== 'skip');
    if (r) return { ...r, date: S.sessions[i].date };
  }
  return null;
}

/** Meilleure charge réussie (Fait ou Facile) pour un exercice. */
function bestWeight(name, sessions = S.sessions) {
  let best = null;
  for (const s of sessions) for (const r of s.results) if (norm(r.name) === norm(name) && r.w && (r.outcome === 'done' || r.outcome === 'easy')) best = Math.max(best ?? 0, r.w);
  return best;
}

const roundTo = (v, inc) => round1(Math.round(v / inc) * inc);

/* ---------- Force max estimée (1RM) ----------
   Formule d'Epley : charge × (1 + reps / 30). 10 reps à 50 kg ≈ 66,7 kg sur 1 rep.
   Elle monte si la charge OU les reps montent : c'est la vraie mesure du progrès. */
const repsOf = (r) => (r.outcome === 'fail' || r.outcome === 'easy' ? (r.actual ?? r.reps) : r.reps);
const e1rm = (r) => (r && r.w && r.outcome && r.outcome !== 'skip' ? round1(r.w * (1 + repsOf(r) / 30)) : null);
function bestE1rm(name, sessions = S.sessions) {
  let best = null;
  for (const s of sessions) for (const r of s.results) if (norm(r.name) === norm(name)) { const v = e1rm(r); if (v) best = Math.max(best ?? 0, v); }
  return best;
}

/* ---------- Récupération des muscles ----------
   Un muscle travaillé a besoin d'environ 48 h (petits muscles) à 72 h (gros muscles) pour récupérer.
   tired : moins de la moitié du temps · mid : en récupération · ready : prêt. */
const BIG_REC = ['Pectoraux', 'Dos (tirage vertical)', 'Dos (tirage horizontal)', 'Quadriceps', 'Ischios', 'Fessiers'];
const recHours = (g) => (BIG_REC.includes(g) ? 72 : 48);
/** Moment de fin d'une séance (les anciennes n'ont que la date : on prend 18 h ce jour-là). */
const sessionEnd = (s) => s.end || new Date(`${s.date}T18:00:00`).getTime();
function recovery(now = Date.now()) {
  const out = {};
  for (const s of S.sessions) {
    const t = sessionEnd(s);
    if (now - t > 4 * 86400e3) continue;
    for (const r of s.results) {
      if (r.outcome === 'skip') continue;
      const g = groupOf(r.name);
      if (g && (!out[g] || out[g].t < t)) out[g] = { t };
    }
  }
  for (const [g, o] of Object.entries(out)) {
    const h = (now - o.t) / 3600e3, need = recHours(g), pct = Math.min(1, h / need);
    Object.assign(o, { h, need, left: Math.max(0, Math.ceil(need - h)), state: pct < 0.5 ? 'tired' : pct < 1 ? 'mid' : 'ready' });
  }
  return out;
}
const recState = (rec, g) => rec[g]?.state || 'ready';
/** Muscles d'une séance pas encore récupérés. */
function tplFatigue(t, rec = recovery()) {
  const groups = [...new Set(t.exercises.map((x) => groupOf(x.name)).filter(Boolean))];
  const busy = groups.filter((g) => recState(rec, g) !== 'ready');
  const score = busy.reduce((n, g) => n + (recState(rec, g) === 'tired' ? 2 : 1), 0);
  return { groups, busy, score };
}
const shortGroup = (g) => g.replace(/ \(.*\)/, '').replace('Arrière d\'épaule', 'Arr. d\'épaule');
/** « Pectoraux, Dos » : noms courts, sans doublon (les deux dos ne font qu'un). */
const groupsTxt = (gs) => [...new Set(gs.map(shortGroup))].join(', ');
const leftTxt = (h) => (h >= 24 ? `~${Math.round(h / 24)} j` : `~${h} h`);
/** Silhouettes face et dos, chaque muscle coloré selon sa récupération. */
const FACE = { chest: ['Pectoraux'], shoulders: ['Épaules'], arms: ['Biceps'], abs: ['Abdos'], thighs: ['Quadriceps'], calves: ['Mollets'] };
const BACK = { back: ['Dos (tirage vertical)', 'Dos (tirage horizontal)'], shoulders: ['Arrière d\'épaule'], arms: ['Triceps'], glutes: ['Fessiers'], thighs: ['Ischios'], calves: ['Mollets'] };
function bodyMap(rec, map, label) {
  const rank = { ready: 0, mid: 1, tired: 2 };
  const zones = Object.keys(ZONES).filter((z) => z !== (map === FACE ? 'back' : 'chest') && !(map === FACE && z === 'glutes'));
  const shapes = zones.map((z) => {
    const gs = map[z];
    const st = gs ? gs.map((g) => recState(rec, g)).sort((a, b) => rank[b] - rank[a])[0] : 'none';
    return `<g class="bz ${gs ? st : 'none'}">${ZONES[z]}</g>`;
  }).join('');
  return `<figure class="body-map"><svg viewBox="2 0 20 24" aria-hidden="true">${shapes}</svg><figcaption>${label}</figcaption></figure>`;
}
function recoveryCard() {
  const rec = recovery();
  // un seul « Dos » (tirage vertical et horizontal), avec le temps de récupération le plus long
  const merged = {};
  for (const [g, o] of Object.entries(rec)) {
    if (o.state === 'ready') continue;
    const k = shortGroup(g);
    if (!merged[k] || merged[k][1].left < o.left) merged[k] = [g, o];
  }
  const busy = Object.entries(merged).map(([k, v]) => [k, v[1], v[0]]).sort((a, b) => b[1].left - a[1].left);
  return `<div class="card recovery">
    <div class="row between" style="margin-bottom:6px"><h2>Récupération</h2><span class="pill ${busy.length ? 'orange' : 'green'}">${busy.length ? `${busy.length} en récup` : 'tout est prêt'}</span></div>
    <div class="body-maps">${bodyMap(rec, FACE, 'Face')}${bodyMap(rec, BACK, 'Dos')}</div>
    <div class="legend center"><span><i class="lg-ready"></i>prêt</span><span><i class="lg-mid"></i>en récupération</span><span><i class="lg-tired"></i>fatigué</span></div>
    ${busy.length ? busy.map(([k, o, g]) => `<div class="list-item">${muscleBadge(g, 28)}<span class="grow">${esc(k)}</span><span class="small muted">prêt dans ${leftTxt(o.left)}</span></div>`).join('')
      : '<p class="small muted center" style="margin-top:8px">Tous tes muscles ont récupéré : tu peux tout travailler.</p>'}
  </div>`;
}

/**
 * Prochaine prescription : double progression.
 * Réussi : +1 rep jusqu'au haut de la fourchette, puis +1 palier de charge et retour au bas de la fourchette.
 * Facile : on saute directement au nombre de reps réussi (et on monte la charge si on dépasse le haut).
 * Raté : on retente ; au 2e échec d'affilée, on allège d'environ 10 % pour repartir.
 */
function nextPrescription(it) {
  const p = { w: it.w, reps: it.reps, fails: it.fails || 0, kind: 'same' };
  const lo = it.min ?? it.reps, hi = it.max ?? it.reps;
  if (it.outcome === 'done' || it.outcome === 'easy') {
    p.fails = 0;
    const got = it.outcome === 'easy' ? Math.max(it.reps + 1, it.actual ?? it.reps) : it.reps + 1;
    if (got > hi && it.w) { p.w = round1(it.w + it.inc); p.reps = lo; p.kind = 'weight'; }
    else if (got > hi) { p.reps = hi; p.kind = 'max'; }  // sans charge : on reste au max, à toi de monter la poulie
    else { p.reps = got; p.kind = 'reps'; }
  } else if (it.outcome === 'fail') {
    p.fails += 1;
    if (p.fails >= 2 && it.w) { p.w = Math.max(it.inc, roundTo(it.w * 0.9, it.inc)); p.reps = lo; p.fails = 0; p.kind = 'deload'; }
    else p.kind = 'retry';
  }
  return p;
}

function finishSession() {
  const a = S.active;
  const lpBefore = rankState().lp, streakBefore = streak().n;
  const changes = [], records = [], strength = [];
  const results = a.items.filter((it) => it.outcome).map((it) => {
    const p = nextPrescription(it);
    let record = false;
    const was = bestE1rm(it.name), now = e1rm(it);
    if (was && now && now > was + 0.05) strength.push({ name: it.name, from: was, to: now });
    if (it.outcome !== 'skip') {
      for (const t of S.templates) for (const x of t.exercises) if (norm(x.name) === norm(it.name)) { x.w = p.w; x.reps = p.reps; x.fails = p.fails; }
      // exercices hors programme (remplacements) : on garde leur progression pour la prochaine fois
      S.library = S.library || {};
      S.library[norm(it.name)] = { w: p.w, reps: p.reps, min: it.min, max: it.max, inc: it.inc, fails: p.fails };
      const txt = {
        weight: `${kg(it.w)} → ${kg(p.w)} kg · ${p.reps} reps`,
        reps: `${it.reps} → ${p.reps} reps`,
        max: `haut de fourchette : monte la charge`,
        deload: `on allège : ${kg(it.w)} → ${kg(p.w)} kg`,
        retry: `on retente ${it.w ? `${kg(it.w)} kg` : `${it.reps} reps`}`,
        same: 'inchangé',
      }[p.kind];
      changes.push({ name: it.name, txt, up: p.kind === 'weight' || p.kind === 'reps' });
      const prev = bestWeight(it.name);
      if ((it.outcome === 'done' || it.outcome === 'easy') && it.w && prev != null && it.w > prev) { record = true; records.push({ name: it.name, w: it.w, prev }); }
    }
    return { name: it.name, sets: it.sets, reps: it.reps, w: it.w, outcome: it.outcome, actual: it.actual, next: p.kind, record };
  });
  S.sessions.push({ id: a.id, tplId: a.tplId, name: a.name, date: a.date, end: Date.now(), duration: Math.round((Date.now() - a.start) / 1000), results });
  S.active = null;
  stopTimer();
  keepAwake(false);
  save();
  const lpAfter = rankState().lp;
  UI.summary = { name: a.name, changes, records, strength, results, duration: Math.round((Date.now() - a.start) / 1000), next: nextTemplate()?.name, lpBefore, lpAfter };
  const promo = rankKey(rankOf(lpAfter)) > rankKey(rankOf(lpBefore));
  if (!promo && records.length) { buzz([60, 60, 60, 60, 120]); beep(880, 0.12); setTimeout(() => beep(1175, 0.12), 130); setTimeout(() => beep(1568, 0.3), 260); }
  else if (!promo) { buzz([40, 50, 80]); beep(784, 0.1, 0.18); setTimeout(() => beep(1047, 0.22, 0.18), 120); }
  render(true, 'zoom');
  // Fêtes après le récap : promotion, puis palier de série
  setTimeout(() => { if (promo) celebrateRank(lpBefore, lpAfter); streakAfter(streakBefore); }, 650);
}

/* ---------- Récap de fin de séance : la récompense ----------
   Confettis, chiffres qui défilent (durée, séries, tonnage, points), records et gains de force mis en avant. */
const LIFT_FUN = [[12000, 'd\'un bus', 'bus'], [5000, 'd\'un éléphant', 'éléphants'], [1200, 'd\'une voiture', 'voitures'], [400, 'd\'un piano à queue', 'pianos à queue'], [180, 'd\'une moto', 'motos']];
/** « soit le poids de 3 voitures » : le tonnage de la séance rendu parlant. */
function liftFun(vol) {
  const o = LIFT_FUN.find(([w]) => vol >= w);
  if (!o) return '';
  const n = Math.floor(vol / o[0]);
  return `soit le poids ${n > 1 ? `de ${n} ${o[2]}` : o[1]}`;
}
function confettiHTML(colors, n = 28) {
  return [...Array(n)].map(() => {
    const x = Math.round(Math.random() * 100), dl = (Math.random() * 0.6).toFixed(2), du = (1.8 + Math.random() * 1.4).toFixed(2), r = Math.round(Math.random() * 720 - 360);
    return `<i style="--x:${x}%;--dl:${dl}s;--du:${du}s;--r:${r}deg;--c:${colors[Math.floor(Math.random() * colors.length)]}"></i>`;
  }).join('');
}
function summaryView() {
  const s = UI.summary;
  const res = (s.results || []).filter((r) => r.outcome && r.outcome !== 'skip');
  const sets = res.reduce((n, r) => n + (r.sets || 0), 0);
  const vol = Math.round(res.reduce((n, r) => n + (r.w ? r.sets * repsOf(r) * r.w : 0), 0));
  const d = s.lpAfter != null ? s.lpAfter - s.lpBefore : 0;
  const strong = s.strength || [];
  const say = s.records?.length ? 'Nouveau record ! Tu deviens costaud.' : strong.length ? 'Plus fort que la dernière fois !' : res.length ? 'Séance validée. Bien joué !' : 'C\'est noté. À la prochaine !';
  const first = !s.shown; s.shown = true;   // confettis et défilement : seulement à l'arrivée
  const cnt = (v) => (first ? `data-from="0"` : '');
  const tile = (val, unit, label, cls = '', i = 0) => `<div class="stat ${cls}" style="--d:${i * 90}ms"><b><span ${cnt(val)} ${val >= 1000 ? 'data-fmt="sp"' : ''}>${val >= 1000 ? val.toLocaleString('fr-FR') : val}</span><small>${unit}</small></b><span>${label}</span></div>`;
  return `${first ? `<div class="sum-confetti" aria-hidden="true">${confettiHTML(['#5b9bff', '#2f5bea', '#ffd60a', '#34c759', '#ff9500', '#ffffff'], 36)}</div>` : ''}
    <div class="card hero sum-hero" style="text-align:center">
      <div class="sum-glow"></div>
      <div class="sum-bubble">${say}</div>
      <div class="sum-mascot">${mascot(s.records?.length || strong.length ? 'proud' : 'happy', 110, 'bob')}</div>
      <div class="hero-title" style="margin-top:10px">${esc(s.name)} terminé</div>
      <div class="sub">prochaine séance : ${esc(s.next || '–')}</div>
    </div>
    <div class="card sum-stats">
      <div class="stats">
        ${tile(Math.max(1, Math.round(s.duration / 60)), 'min', 'durée', '', 0)}
        ${tile(sets, '', 'séries', '', 1)}
        ${tile(vol, 'kg', 'soulevés', 'good', 2)}
        ${d > 0 || !s.changes.some((c) => c.up) ? tile(d, 'pts', 'gagnés', d > 0 ? 'good' : '', 3) : tile(s.changes.filter((c) => c.up).length, '', 'progrès', 'good', 3)}
      </div>
      ${vol ? `<p class="small muted center sum-fun">${liftFun(vol)}</p>` : ''}
    </div>
    ${s.lpAfter != null ? (() => {
      const a = rankOf(s.lpBefore), b = rankOf(s.lpAfter), promo = rankKey(b) > rankKey(a);
      const from = b.span ? Math.round((rankOf(s.lpBefore).lpIn / b.span) * 100) : 100, to = b.span ? Math.round((b.lpIn / b.span) * 100) : 100;
      return `<button class="card rank-gain ${promo ? 'promo' : ''}" data-action="rank-open" style="--rk:${RANK_TIERS[b.t].c[1]}">
        ${emblem(b.t, promo ? 92 : 64, promo ? 'promo-em' : '', b.div)}
        <span class="grow">${promo ? `<span class="sub">Promotion !</span>` : ''}<b class="rank-name sm">${b.label}</b>
          <span class="small muted">${b.span ? `${b.lpIn} / ${b.span} pts` : `${b.lpIn} pts`}</span>
          <span class="bar rank-bar" style="margin-top:8px"><i class="${first && !promo ? 'grow-bar' : ''}" style="width:${to}%;--from:${Math.min(from, to)}%"></i></span></span>
        <b class="lp-gain">${d >= 0 ? '+' : ''}${d}<small>pts</small></b></button>`;
    })() : ''}
    ${s.records?.length ? `<div class="card record-card shine"><h2 class="with-ic" style="margin-bottom:6px">${ic('trophy', 'gold')}Nouveau${s.records.length > 1 ? 'x' : ''} record${s.records.length > 1 ? 's' : ''}</h2>
      ${s.records.map((r, i) => `<div class="list-item stagger" style="--d:${300 + i * 120}ms"><span class="grow">${esc(r.name)}</span><span class="small muted">${kg(r.prev)} → <b style="color:var(--text)">${kg(r.w)} kg</b></span></div>`).join('')}
    </div>` : ''}
    ${strong.length ? `<div class="card strength-card"><h2 class="with-ic" style="margin-bottom:2px">${ic('up', 'up')}Plus fort qu'avant</h2>
      <p class="small muted" style="margin-bottom:4px">Ta force max estimée (sur 1 rep) a monté :</p>
      ${strong.map((x, i) => `<div class="list-item stagger" style="--d:${400 + i * 120}ms"><span class="grow">${esc(x.name)}</span><span class="small"><span class="muted">${kg(x.from)} →</span> <b class="up">${kg(x.to)} kg</b> <span class="pill green">+${kg(round1(x.to - x.from))}</span></span></div>`).join('')}
    </div>` : ''}
    <div class="card"><h2 style="margin-bottom:6px">La prochaine fois</h2>
      ${s.changes.map((c, i) => `<div class="list-item stagger" style="--d:${500 + i * 90}ms"><span class="grow">${esc(c.name)}</span><span class="${c.up ? 'up' : 'muted'} small with-ic">${c.up ? ic('up') : ''}${esc(c.txt)}</span></div>`).join('') || '<p class="empty">Aucun changement.</p>'}
    </div>
    ${backupDue() ? backupCard() : ''}
    <button class="primary block big" data-action="summary-close">Terminer</button>`;
}

/* ---------- Rang ---------- */
function rankView(R) {
  const r = rankOf(R.lp), peak = rankOf(R.peak);
  const left = daysBetween(dk(), R.end);
  const pct = r.span ? Math.round((r.lpIn / r.span) * 100) : 100;
  const nextLabel = nextRank(r);
  const sign = (p) => (p > 0 ? `+${p}` : `${p}`);
  const ev = [...(R.ev || [])].reverse().slice(0, 14);
  const ladder = RANK_TIERS.map((x, i) => `<div class="rung ${i === r.t ? 'cur' : i > r.t ? 'locked' : ''}">${emblem(i, 46)}<span>${x.name}</span></div>`).join('');
  const rules = [
    ['Séance validée', PTS.session, '1 par jour'], ['Exercice qui progresse', PTS.progress, 'reps ou charge'], ['Record battu', PTS.record, ''],
    ['Semaine complète', PTS.weekFull, `${S.settings.perWeek} séances`], ['Séance manquée dans la semaine', PTS.weekMiss, 'compté le dimanche'],
    ['Calories atteintes', PTS.kcalOk, ''], ['Calories presque', PTS.kcalMid, ''], ['Calories manquées', PTS.kcalNo, ''], ['Pesée', PTS.weigh, ''],
  ];
  return `
  <button class="plain" data-action="rank-close" style="margin:0 0 10px 0">${ic('chevL')}Accueil</button>
  <div class="card rank-hero tier-${r.t}" style="--rk:${RANK_TIERS[r.t].c[1]}">
    <div class="rank-emblem">${emblem(r.t, 168, 'float', r.div)}</div>
    <div class="rank-name">${r.label}</div>
    <div class="sub">${r.span ? `${r.lpIn} / ${r.span} pts` : `${r.lpIn} pts`}${nextLabel ? ` · prochain : ${nextLabel}` : ''}</div>
    <div class="bar rank-bar" style="margin:14px 0 4px"><i style="width:${pct}%"></i></div>
    <div class="row between small muted" style="margin-top:10px"><span>Saison ${R.n} · encore ${left} jour${left > 1 ? 's' : ''}</span><span>Meilleur : ${peak.label}</span></div>
  </div>
  <div class="card">
    <h2 style="margin-bottom:12px">Les rangs</h2>
    <div class="ladder">${ladder}</div>
    <p class="small muted" style="margin-top:10px">Bronze, Argent, Or, Platine et Diamant : 3 niveaux (III → I) de 100 points chacun. Puis Élite, à 1500 points.</p>
  </div>
  <div class="card">
    <h2 style="margin-bottom:6px">Derniers points</h2>
    ${ev.length ? ev.map((e) => `<div class="list-item"><span class="grow">${esc(e.label)}<br><span class="small muted">${fmtDate(e.date)}</span></span><b class="${e.pts >= 0 ? 'lp-up' : 'lp-down'}">${sign(e.pts)} pts</b></div>`).join('')
      : '<p class="empty">Valide ta première séance pour gagner des points.</p>'}
  </div>
  <div class="card">
    <h2 style="margin-bottom:6px">Comment gagner des points</h2>
    ${rules.map(([l, p, n]) => `<div class="list-item"><span class="grow">${l}${n ? `<br><span class="small muted">${n}</span>` : ''}</span><b class="${p >= 0 ? 'lp-up' : 'lp-down'}">${sign(p)}</b></div>`).join('')}
    <p class="small muted" style="margin-top:10px">Saisons de 3 mois. À la fin d'une saison, tu gardes 40 % de tes points et un badge de ton meilleur rang.</p>
  </div>
  ${R.past.length ? `<div class="card"><h2 style="margin-bottom:6px">Saisons passées</h2>
    ${R.past.slice().reverse().map((p) => { const b = rankOf(p.peak); return `<div class="list-item">${emblem(b.t, 40)}<span class="grow"><b>Saison ${p.n}</b><br><span class="small muted">meilleur rang : ${b.label}</span></span></div>`; }).join('')}</div>` : ''}`;
}

/** Après un gain ou une perte (calories, pesée) : petit message, et écran de fête si promotion. */
function rankAfter(beforeLp) {
  const after = rankState().lp, d = after - beforeLp;
  if (!d) return;
  const a = rankOf(beforeLp), b = rankOf(after);
  if (rankKey(b) > rankKey(a)) celebrateRank(beforeLp, after);
  else if (rankKey(b) < rankKey(a)) toast(`Rétrogradé : ${b.label}`);
  else toast(`${d > 0 ? '+' : ''}${d} pts`);
}

/* ---------- Série (streak) ----------
   Un jour compte s'il y a une séance validée OU des calories atteintes :
   les jours de repos, c'est l'assiette qui fait la prise de masse. */
const STREAK_STEPS = [3, 7, 14, 30, 50, 100, 200, 365];
function activeDays() {
  return new Set([...S.sessions.map((s) => s.date), ...Object.entries(foodMap()).filter(([, v]) => v === 'ok').map(([k]) => k)]);
}
function streak(today = dk()) {
  const on = activeDays();
  const todayOn = on.has(today);
  let n = 0;
  for (let d = todayOn ? today : addDays(today, -1); on.has(d); d = addDays(d, -1)) n++;
  let best = 0, run = 0, prev = null;
  for (const d of [...on].sort()) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return { n, todayOn, best };
}
function streakAfter(before) {
  const s = streak();
  if (s.n > before && STREAK_STEPS.includes(s.n)) celebrateStreak(s.n);
}

/* ---------- Écran de fête (promotion, palier de série) ---------- */
const CELEB = [];
function celebrate(c) { CELEB.push(c); if (CELEB.length === 1) showCeleb(); }
function showCeleb() {
  const c = CELEB[0];
  if (!c) return;
  const el = document.createElement('div');
  el.id = 'celebrate'; el.className = 'celebrate';
  el.style.setProperty('--rk', c.color);
  const conf = confettiHTML(c.confetti);
  el.innerHTML = `<div class="cel-rays"></div><div class="cel-confetti">${conf}</div>
    <div class="cel-body">
      <div class="cel-art">${c.art}</div>
      <div class="cel-eyebrow">${c.eyebrow}</div>
      <div class="cel-title">${c.title}</div>
      <div class="cel-sub">${c.sub}</div>
      <button class="primary block big" data-action="celeb-close">Continuer</button>
    </div>`;
  document.body.appendChild(el);
  buzz([70, 60, 70, 60, 220]);
  [659, 784, 1047, 1568].forEach((f, i) => setTimeout(() => beep(f, i === 3 ? 0.45 : 0.12, 0.22), 250 + i * 130));
}
function closeCeleb() {
  const el = $('#celebrate');
  if (!el) return;
  el.classList.add('closing');
  setTimeout(() => { el.remove(); CELEB.shift(); if (CELEB.length) showCeleb(); }, 320);
}
function celebrateRank(fromLp, toLp) {
  const a = rankOf(fromLp), b = rankOf(toLp), newTier = b.t > a.t;
  const next = nextRank(b);
  celebrate({
    color: RANK_TIERS[b.t].c[1], confetti: [RANK_TIERS[b.t].c[0], RANK_TIERS[b.t].c[1], '#ffffff', '#ffd60a'],
    art: newTier ? `<div class="cel-swap"><div class="em-out">${emblem(a.t, 170, '', a.div)}</div><div class="em-in">${emblem(b.t, 190, '', b.div)}</div></div>` : `<div class="em-in solo">${emblem(b.t, 190, '', b.div)}</div>`,
    eyebrow: newTier ? 'Nouveau rang' : 'Promotion',
    title: b.label,
    sub: `${a.label} → ${b.label}${next ? `<br>Prochain objectif : ${next}` : '<br>Tu es tout en haut.'}`,
  });
}
function celebrateStreak(n) {
  celebrate({
    color: '#ff9500', confetti: ['#ff9500', '#ffcc00', '#ff3b30', '#ffffff'],
    art: `<div class="cel-flame">${ic('flame')}</div>`,
    eyebrow: 'Série',
    title: `${n} jours d'affilée`,
    sub: n >= 30 ? 'Une vraie habitude est née. Continue comme ça.' : 'Séance ou calories, chaque jour compte. Continue demain !',
  });
}

/* ---------- Progrès ---------- */
VIEWS.progress = () => {
  const prog = progressList();
  const names = [...new Set(S.sessions.flatMap((s) => s.results.filter((r) => r.w).map((r) => r.name)))];
  if (!names.includes(UI.statEx)) UI.statEx = names[0] || '';
  const icon = { done: ic('check', 'ok'), easy: ic('plus', 'blue'), fail: ic('x', 'warn'), skip: ic('skip', 'dim') };
  const recs = [...new Set(S.sessions.flatMap((s) => s.results.map((r) => r.name)))].map((n) => ({ name: n, w: bestWeight(n) })).filter((r) => r.w).sort((a, b) => b.w - a.w);
  return `
  ${weekRecap()}
  ${recoveryCard()}
  <div class="card">
    <h2>Poids</h2>
    <canvas class="chart" id="ch-weight" style="margin-top:12px"></canvas>
    <div class="legend"><span><i style="background:var(--blue)"></i>ton poids (moy. 7 j)</span><span><i class="dash"></i>objectif</span></div>
  </div>
  <div class="card">
    <h2 style="margin-bottom:6px">Charges</h2>
    ${prog.length ? prog.map((p) => `<div class="list-item"><span class="grow">${esc(p.name)}</span><span class="small muted">${kg(p.from)} → <b style="color:var(--text)">${kg(p.to)} kg</b></span></div>`).join('')
      : '<p class="empty">Tes progrès apparaîtront après ta première séance.</p>'}
    ${names.length ? `<select id="stat-ex" style="margin-top:14px">${names.map((n) => `<option ${n === UI.statEx ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      ${strengthTiles(UI.statEx)}
      <canvas class="chart" id="ch-ex" style="margin-top:12px"></canvas>
      <div class="legend"><span><i style="background:var(--brand)"></i>force max estimée</span><span><i class="dash"></i>charge utilisée</span></div>` : ''}
  </div>
  ${(() => {
    const names = [...new Set(S.templates.filter((t) => t.rotation).flatMap((t) => t.exercises.map((x) => x.name)))];
    const stuck = names.filter((n) => stagnation(n));
    return stuck.length ? `<div class="card"><h2 style="margin-bottom:6px">À surveiller</h2>
      ${stuck.map((n) => `<div class="list-item"><span class="grow">${esc(n)}<br><span class="small muted">pas de progrès depuis 4 séances</span></span><span class="pill orange">stagne</span></div>`).join('')}
      <p class="small muted" style="margin-top:10px">À ta prochaine séance, l'app te proposera d'alléger ou de changer d'exercice. Vérifie aussi ton sommeil et tes calories.</p></div>` : '';
  })()}
  ${recs.length ? `<div class="card"><h2 class="with-ic" style="margin-bottom:6px">${ic('trophy', 'gold')}Records</h2>
    ${recs.map((r) => `<div class="list-item"><span class="grow">${esc(r.name)}</span><b>${kg(r.w)} kg</b></div>`).join('')}</div>` : ''}
  ${photosCard()}
  <div class="card">
    <h2 style="margin-bottom:6px">Historique</h2>
    ${S.sessions.length ? S.sessions.slice(-20).reverse().map((s) => `<details class="list-item" style="display:block">
      <summary class="row nowrap"><span class="grow"><b>${esc(s.name)}</b><br><span class="small muted">${fmtDate(s.date, { weekday: 'long', day: 'numeric', month: 'long' })} · ${fmtDur(s.duration)}</span></span>${ic('chevR', 'chev')}</summary>
      <div class="small" style="margin-top:8px">${s.results.map((r) => `<div class="row between" style="padding:3px 0"><span class="with-ic">${icon[r.outcome]}${esc(r.name)}</span><span class="muted">${r.sets}×${r.outcome === 'fail' || r.outcome === 'easy' ? `${r.reps} (${r.actual})` : r.reps}${r.w ? ` · ${kg(r.w)} kg` : ''}</span></div>`).join('')}
        <button class="plain danger-text" data-action="session-del" data-id="${s.id}" style="margin-top:6px;padding-left:0">Supprimer cette séance</button></div>
    </details>`).join('') : '<p class="empty">Aucune séance pour l\'instant.</p>'}
  </div>`;
};
/** Force max estimée d'un exercice : aujourd'hui, et l'écart sur 30 jours. */
function strengthTiles(name) {
  const now = bestE1rm(name);
  if (!now) return '';
  const old = bestE1rm(name, S.sessions.filter((s) => s.date <= addDays(dk(), -30)));
  const first = bestE1rm(name, S.sessions.slice(0, S.sessions.findIndex((s) => s.results.some((r) => norm(r.name) === norm(name))) + 1));
  const d = old != null ? round1(now - old) : first != null ? round1(now - first) : null;
  return `<div class="stats two" style="margin-top:12px">
    <div class="stat good"><b>${kg(now)}<small>kg</small></b><span>force max estimée (1 rep)</span></div>
    <div class="stat ${d > 0 ? 'good' : ''}"><b>${d == null ? '–' : `${d >= 0 ? '+' : ''}${kg(d)}`}<small>kg</small></b><span>${old != null ? 'en 30 jours' : 'depuis le début'}</span></div>
  </div>`;
}
/** Récap de la semaine en cours (lundi → aujourd'hui). */
function weekRecap() {
  const today = dk(), ws = weekStart(today);
  const ss = S.sessions.filter((s) => s.date >= ws);
  const res = ss.flatMap((s) => s.results);
  const ups = res.filter((r) => r.next === 'weight' || r.next === 'reps').length;
  const recs = res.filter((r) => r.record).length;
  const a = avg7(today), b = avg7(addDays(today, -7));
  const dW = a != null && b != null ? a - b : null;
  const nDays = daysBetween(ws, today) + 1;
  const foodOk = [...Array(nDays)].filter((_, i) => foodStatus(addDays(ws, i)) === 'ok').length;
  const tile = (val, label, good) => `<div class="stat ${good ? 'good' : ''}"><b>${val}</b><span>${label}</span></div>`;
  return `<div class="card">
    <div class="row between" style="margin-bottom:12px"><h2>Cette semaine</h2><span class="small muted">depuis lundi</span></div>
    <div class="stats">
      ${tile(`${ss.length}<small>/${S.settings.perWeek}</small>`, 'séances', ss.length >= S.settings.perWeek)}
      ${tile(dW == null ? '–' : `${dW >= 0 ? '+' : ''}${kg(dW)}<small>kg</small>`, 'poids (7 j)', dW != null && dW > 0)}
      ${tile(ups, 'progressions', ups > 0)}
      ${tile(`${foodOk}<small>/${nDays}</small>`, 'jours kcal ok', foodOk === nDays)}
    </div>
    ${recs ? `<div class="hint with-ic" style="margin-top:12px">${ic('trophy', 'gold')}<span>${recs} nouveau${recs > 1 ? 'x' : ''} record${recs > 1 ? 's' : ''} cette semaine</span></div>` : ''}
  </div>`;
}

/* ---------- Photos (stockées sur le téléphone, dans IndexedDB) ---------- */
let PHOTOS = [];
const PDB = {
  open() {
    return (this.p ??= new Promise((res, rej) => {
      const r = indexedDB.open('forme', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
  },
  async run(mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction('photos', mode); const req = fn(tx.objectStore('photos'));
      tx.oncomplete = () => res(req?.result); tx.onerror = () => rej(tx.error);
    });
  },
  all() { return this.run('readonly', (s) => s.getAll()); },
  put(p) { return this.run('readwrite', (s) => s.put(p)); },
  del(id) { return this.run('readwrite', (s) => s.delete(id)); },
  clear() { return this.run('readwrite', (s) => s.clear()); },
};
async function loadPhotos() {
  try { PHOTOS = ((await PDB.all()) || []).sort((a, b) => a.date.localeCompare(b.date)); } catch (e) { PHOTOS = []; }
}

/** Réduit la photo (1280 px max, JPEG) pour qu'elle prenne peu de place. */
function compressPhoto(file, max = 1280, q = 0.82) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', q));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); };
    img.src = url;
  });
}

function photosCard() {
  const month = dk().slice(0, 7);
  const thisMonth = PHOTOS.some((p) => p.date.startsWith(month));
  const first = PHOTOS[0], last = PHOTOS[PHOTOS.length - 1];
  const fig = (p, label) => `<button class="photo" data-action="photo-open" data-id="${p.id}"><img src="${p.data}" alt="${label}" loading="lazy"><span>${label} · ${fmtDate(p.date, { day: 'numeric', month: 'short' })}</span></button>`;
  return `<div class="card">
    <div class="row between" style="margin-bottom:10px"><h2>Photos</h2><button class="tinted with-ic" data-action="photo-add">${ic('camera')}Ajouter</button></div>
    ${!thisMonth ? `<p class="small muted" style="margin-bottom:${PHOTOS.length ? 12 : 0}px">${PHOTOS.length ? 'Pas encore de photo ce mois-ci.' : 'Une photo par mois, même pose, même lumière : c\'est la meilleure mesure de ta transformation. Elles restent sur ton téléphone.'}</p>` : ''}
    ${PHOTOS.length >= 2 ? `<div class="compare">${fig(first, 'Avant')}${fig(last, 'Maintenant')}</div>` : ''}
    ${PHOTOS.length ? `<div class="thumbs">${[...PHOTOS].reverse().map((p) => `<button class="thumb" data-action="photo-open" data-id="${p.id}"><img src="${p.data}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
  </div>`;
}

AFTER.progress = () => {
  weightChart('ch-weight');
  if (UI.statEx) {
    const pts = S.sessions.map((s) => ({ date: s.date, r: s.results.find((r) => r.name === UI.statEx && r.w && r.outcome !== 'skip') })).filter((p) => p.r);
    chart('ch-ex', { labels: pts.map((p) => fmtDate(p.date, { day: 'numeric', month: 'numeric' })),
      series: [{ data: pts.map((p) => p.r.w), color: '--faint', dash: true, width: 1.8 }, { data: pts.map((p) => e1rm(p.r)), color: '--brand', width: 2.8 }] });
  }
};

function weightChart(id) {
  const today = dk();
  const W = weightStatus();
  const start = S.weights.length ? S.weights.reduce((m, w) => (w.date < m ? w.date : m), today) : today;
  const end = [addDays(today, 30), W.final?.date || today].sort()[0];
  const days = [...Array(daysBetween(start, end) + 1)].map((_, i) => addDays(start, i));
  chart(id, {
    labels: days.map((d) => fmtDate(d, { day: 'numeric', month: 'numeric' })),
    series: [
      { data: days.map((d) => targetAt(d)), color: 'rgba(60,60,67,.38)', dash: true, dots: false, width: 1.5 },
      { data: days.map((d) => (d <= today ? avg7(d) : null)), color: '--blue', dots: false, lastDot: true, width: 2.6 },
    ],
  });
}

/* ---------- Réglages (seul endroit où l'on modifie) ---------- */
VIEWS.settings = () => {
  const st = S.settings;
  if (UI.editTpl) return editTplView(tplById(UI.editTpl));
  return `
  <div class="section-label">Programme</div>
  <div class="card list">
    ${S.templates.map((t) => `<button class="ex-row" data-action="edit-tpl" data-id="${t.id}"><span class="grow"><b>${t.emergency ? ic('zap', 'zap') : ''}${esc(t.name)}</b><br>
      <span class="small muted">${t.exercises.length ? `${t.exercises.length} exercices` : 'à construire'}${t.rotation ? ' · rotation' : t.emergency ? ' · secours' : ''}</span>
      <span class="badges">${[...new Set(t.exercises.map((x) => groupOf(x.name)).filter(Boolean))].map((g) => muscleBadge(g, 22)).join('')}</span></span>${ic('chevR', 'chev')}</button>`).join('')}
    <button class="plain block" data-action="t-add" style="margin-top:8px">+ Nouvelle séance</button>
  </div>
  <div class="section-label">Objectif de poids</div>
  <div class="card">
    ${st.plan.map((p, i) => `<div class="grid2" style="margin-bottom:8px">
      <label class="field"><span>${['Départ', 'Étape', 'Objectif'][i] || 'Point'}</span><input type="date" data-plan="${i}" data-pf="date" value="${p.date}"></label>
      <label class="field"><span>kg</span><input type="number" inputmode="decimal" step="0.1" data-plan="${i}" data-pf="kg" value="${p.kg}"></label></div>`).join('')}
  </div>
  <div class="section-label">Nutrition</div>
  <div class="card">
    <div class="grid2">
      <label class="field"><span>Calories / jour</span><input type="number" inputmode="numeric" step="50" data-setting="kcal" value="${st.kcal}"></label>
      <label class="field"><span>Protéines (g)</span><input type="number" inputmode="numeric" step="5" data-setting="protein" value="${st.protein}"></label>
    </div>
  </div>
  <div class="section-label">Général</div>
  <div class="card">
    <label class="field" style="margin-bottom:10px"><span>Prénom ou pseudo</span><input maxlength="20" data-setting="name" value="${esc(st.name || '')}"></label>
    <div class="grid2">
      <label class="field" style="grid-column:1/-1"><span>Séances par semaine</span><input type="number" inputmode="numeric" data-setting="perWeek" value="${st.perWeek}"></label>
    </div>
    <label class="switch-row"><span><b>Sons</b><small>Bip de fin de repos et de record</small></span><input type="checkbox" class="switch" data-setting="sound" ${st.sound ? 'checked' : ''}></label>
    <label class="switch-row"><span><b>Notification</b><small>Fin de repos quand l'app est en arrière-plan</small></span><input type="checkbox" class="switch" data-setting="notif" ${st.notif ? 'checked' : ''}></label>
    <button class="plain block" style="margin-top:10px" data-action="ob-replay">Revoir la présentation</button>
  </div>
  <div class="section-label">Données</div>
  <div class="card">
    <p class="small muted" style="margin-bottom:12px">Tout reste sur ce téléphone, photos comprises. Sauvegarde de temps en temps : le fichier peut être envoyé sur ton Drive ou par message.${S.lastBackup ? ` Dernière sauvegarde : ${fmtDate(S.lastBackup, { day: 'numeric', month: 'long' })}.` : ''}</p>
    <div class="grid3"><button data-action="export">Sauver</button><button data-action="import">Restaurer</button><button class="danger" data-action="reset">Effacer</button></div>
    <input type="file" id="import-file" accept="application/json,.json" hidden>
  </div>`;
};

function editTplView(t) {
  if (!t) { UI.editTpl = null; return VIEWS.settings(); }
  const f = (x, k, label, attrs = 'type="number" inputmode="decimal"') => `<label class="field"><span>${label}</span><input ${attrs} value="${x[k] ?? ''}" data-xid="${x.id}" data-xf="${k}"></label>`;
  return `
  <button class="plain" data-action="edit-tpl" data-id="" style="margin:0 0 10px 0">${ic('chevL')}Réglages</button>
  <div class="card">
    <label class="field"><span>Nom de la séance</span><input value="${esc(t.name)}" data-tid="${t.id}" data-tf="name"></label>
    <label class="row nowrap small" style="margin-top:12px"><input type="checkbox" data-tid="${t.id}" data-tf="rotation" ${t.rotation ? 'checked' : ''}> Dans la rotation</label>
  </div>
  ${t.exercises.map((x, i) => `<div class="card">
    <div class="row nowrap">${muscleBadge(groupOf(x.name), 34)}<input class="grow" value="${esc(x.name)}" data-xid="${x.id}" data-xf="name" style="font-weight:650" aria-label="Nom">
      <button class="icon" data-action="x-up" data-i="${i}" ${i ? '' : 'disabled'} aria-label="Monter">${ic('up')}</button>
      <button class="icon danger" data-action="x-del" data-i="${i}" aria-label="Supprimer">${ic('x')}</button></div>
    <div class="grid3" style="margin-top:10px">${f(x, 'sets', 'Séries', 'type="number" inputmode="numeric"')}${f(x, 'w', 'Charge (kg)')}${f(x, 'inc', 'Palier (kg)')}
      ${f(x, 'min', 'Reps min', 'type="number" inputmode="numeric"')}${f(x, 'reps', 'Reps visées', 'type="number" inputmode="numeric"')}${f(x, 'max', 'Reps max', 'type="number" inputmode="numeric"')}
      ${f(x, 'rest', 'Repos (s)', 'type="number" inputmode="numeric"')}</div>
    <input style="margin-top:10px" value="${esc(x.note)}" placeholder="Note (optionnelle)" data-xid="${x.id}" data-xf="note">
  </div>`).join('')}
  <button class="primary block big with-ic" data-action="x-add">${ic('plus')}Ajouter un exercice</button>
  <button class="block danger" style="margin-top:10px" data-action="t-del">Supprimer cette séance</button>`;
}

/* ---------- Graphiques (canvas, sans dépendance) ---------- */
function chart(id, o) {
  const c = document.getElementById(id);
  if (!c) return;
  const css = getComputedStyle(document.documentElement);
  const col = (v) => (v.startsWith('--') ? css.getPropertyValue(v).trim() : v);
  const dpr = window.devicePixelRatio || 1;
  const W = c.clientWidth, H = c.clientHeight;
  c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  const font = (s) => `500 ${s}px -apple-system, system-ui, Roboto, sans-serif`;
  const vals = o.series.flatMap((s) => s.data).filter((v) => v != null);
  if (!o.labels.length || !vals.length) {
    g.fillStyle = col('--muted'); g.textAlign = 'center'; g.font = font(14);
    g.fillText('Pas encore de données', W / 2, H / 2);
    return;
  }
  const pad = { l: 38, r: 6, t: 10, b: 22 };
  let min = Math.min(...vals), max = Math.max(...vals);
  if (min === max) { min -= 1; max += 1; }
  const sp = max - min; min -= sp * 0.12; max += sp * 0.12;
  const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b, band = iw / o.labels.length;
  const Xp = (i) => pad.l + band * (i + 0.5);
  const Yp = (v) => pad.t + ih - ((v - min) / (max - min)) * ih;

  g.font = font(11); g.lineWidth = 1; g.strokeStyle = col('--grid'); g.fillStyle = col('--faint');
  g.textAlign = 'right'; g.textBaseline = 'middle';
  for (let i = 0; i <= 3; i++) {
    const v = min + ((max - min) * i) / 3, y = Yp(v);
    g.beginPath(); g.moveTo(pad.l, y); g.lineTo(W - pad.r, y); g.stroke();
    g.fillText(kg(v), pad.l - 8, y);
  }
  g.textAlign = 'center'; g.textBaseline = 'top';
  const every = Math.ceil(o.labels.length / Math.max(1, Math.floor(iw / 46)));
  o.labels.forEach((l, i) => {
    if ((o.labels.length - 1 - i) % every !== 0) return;
    const half = g.measureText(l).width / 2;
    g.fillText(l, Math.min(Math.max(Xp(i), pad.l + half), W - half - 1), H - pad.b + 7);
  });
  for (const s of o.series) {
    g.strokeStyle = g.fillStyle = col(s.color); g.lineWidth = s.width || 2.4; g.lineJoin = g.lineCap = 'round';
    if (s.dash) g.setLineDash([5, 5]);
    g.beginPath();
    let on = false;
    s.data.forEach((v, i) => { if (v == null) { on = false; return; } if (!on) { g.moveTo(Xp(i), Yp(v)); on = true; } else g.lineTo(Xp(i), Yp(v)); });
    g.stroke(); g.setLineDash([]);
    if (s.dots !== false) s.data.forEach((v, i) => { if (v == null) return; g.beginPath(); g.arc(Xp(i), Yp(v), 3.4, 0, Math.PI * 2); g.fill(); });
    if (s.lastDot) {
      const i = s.data.findLastIndex((v) => v != null);
      if (i >= 0) { g.beginPath(); g.arc(Xp(i), Yp(s.data[i]), 4.5, 0, Math.PI * 2); g.fill(); }
    }
  }
}

/* =========================================================
   Rendu et navigation
   ========================================================= */

/** anim : 'fwd' | 'back' (glissement latéral), 'up' (entrée en séance), 'zoom' ; null = simple mise à jour */
function render(scrollTop = false, anim = null) {
  const inSession = !!S.active || !!UI.summary;
  document.body.classList.toggle('in-session', inSession);
  document.body.dataset.screen = S.active ? 'session' : UI.summary ? 'summary' : UI.rank ? 'rank' : UI.tab;
  if (S.active) {
    $('#subtitle').textContent = 'Séance en cours';
    $('#title').textContent = S.active.name;
    $('#view').innerHTML = sessionView();
  } else if (UI.summary) {
    $('#subtitle').textContent = 'Bravo';
    $('#title').textContent = 'Séance validée';
    $('#view').innerHTML = summaryView();
  } else if (UI.rank) {
    const R = rankState();
    $('#subtitle').textContent = `Saison ${R.n}`;
    $('#title').textContent = 'Ton rang';
    $('#view').innerHTML = rankView(R);
  } else {
    $('#subtitle').textContent = UI.tab === 'home' ? new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
    $('#title').textContent = UI.tab === 'home' ? `Salut ${S.settings.name || ''}`.trim() : TITLES[UI.tab];
    $('#view').innerHTML = VIEWS[UI.tab]();
  }
  // Badge de rang en haut de l'accueil
  const badge = $('#rank-badge');
  badge.hidden = inSession || UI.rank || UI.tab !== 'home';
  if (!badge.hidden) { const r = rankOf(rankState().lp); badge.innerHTML = `${emblem(r.t, 46)}<span><b>${r.label}</b><small>${r.lpIn} pts</small></span>`; }
  const v = $('#view');
  v.className = '';
  if (anim) {
    void v.offsetWidth; // relance l'animation
    v.classList.add('enter', `enter-${anim}`);
    const tb = $('#topbar');
    tb.classList.remove('anim'); void tb.offsetWidth; tb.classList.add('anim');
  }
  if (!inSession && !UI.rank) AFTER[UI.tab]?.();
  renderTabs();
  document.querySelectorAll('[data-since]').forEach((el) => { el.textContent = fmtDur((Date.now() - +el.dataset.since) / 1000); });
  countUp();
  if (scrollTop) window.scrollTo(0, 0);
}

/** Les chiffres qui changent défilent de l'ancienne valeur à la nouvelle (data-from). */
function countUp(root = document) {
  const els = [...root.querySelectorAll('[data-from]')];
  if (!els.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const jobs = els.map((el) => ({ el, a: +el.dataset.from, b: +el.textContent.replace(/\s/g, ''), sp: el.dataset.fmt === 'sp' }));
  els.forEach((el) => el.removeAttribute('data-from'));
  const t0 = performance.now(), D = 650;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / D), e = 1 - (1 - k) ** 3;
    for (const j of jobs) { const v = Math.round(j.a + (j.b - j.a) * e); j.el.textContent = j.sp ? v.toLocaleString('fr-FR') : v; }
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* Appui : un retour visuel net même sur un toucher très bref (l'état :active des mobiles dure
   souvent moins d'une image). La classe « pressed » reste au moins 120 ms ; un glissement
   (défilement) l'annule. Le reflet suit le doigt (--px, --py). */
const PRESS = 'button, .task, label.scan-photo, .food-month i[data-action], [role="button"]';
let pressEl = null, pressT = 0, pressX = 0, pressY = 0;
function releasePress(cancel = false) {
  const el = pressEl; if (!el) return;
  pressEl = null;
  const wait = cancel ? 0 : Math.max(0, 120 - (performance.now() - pressT));
  setTimeout(() => el.classList.remove('pressed'), wait);
}
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest?.(PRESS);
  if (!el || el.disabled) return;
  releasePress(true);
  pressEl = el; pressT = performance.now(); pressX = e.clientX; pressY = e.clientY;
  const r = el.getBoundingClientRect();
  el.style.setProperty('--px', `${e.clientX - r.left}px`); el.style.setProperty('--py', `${e.clientY - r.top}px`);
  el.classList.add('pressed');
}, { passive: true });
document.addEventListener('pointermove', (e) => { if (pressEl && Math.hypot(e.clientX - pressX, e.clientY - pressY) > 10) releasePress(true); }, { passive: true });
document.addEventListener('pointerup', () => releasePress(), { passive: true });
document.addEventListener('pointercancel', () => releasePress(true), { passive: true });
window.addEventListener('scroll', () => releasePress(true), { passive: true });

/* ---------------- Présentation au premier lancement ---------------- */
const OB = [
  { art: () => mascot('happy', 150, 'bob'), t: 'Salut, moi c\'est Kettle', p: 'Ton coach de salle. À chaque séance, je te dis quoi faire : exercices, séries, reps et charge. Toi, tu t\'entraînes et tu valides.' },
  { art: () => `<div class="ob-outcomes">${[['check', 'Fait'], ['x', 'Raté'], ['plus', 'Facile'], ['skip', 'Passer']].map(([i, l]) => `<span>${ic(i)}${l}</span>`).join('')}</div>`,
    t: 'Pendant la séance', p: 'Valide chaque série : le repos se lance tout seul. À la fin de l\'exercice, dis comment ça s\'est passé. L\'écran reste allumé.' },
  { art: () => `<div class="ob-prog"><b>8</b>${ic('chevR')}<b>9</b>${ic('chevR')}<b>10</b>${ic('chevR')}<b class="up">+2,5 kg</b></div>`,
    t: 'Une progression automatique', p: 'Réussi : une rep de plus, puis la charge monte. Raté deux fois : l\'app allège pour repartir. Tu n\'as rien à calculer.' },
  { art: () => `<div class="ob-ranks">${emblem(1, 64)}${emblem(2, 84)}${emblem(5, 64)}</div>`,
    t: 'Monte en rang', p: 'Séances, progrès, calories et pesées te font gagner des points. Des saisons de 3 mois, de Bronze à Élite.' },
  { art: () => mascot('wink', 84), t: 'Ton profil', p: 'Pour te saluer et régler ton objectif de prise de masse. Tout se change dans Réglages.', name: true },
];

function profileFields() {
  const st = S.settings, plan = [...st.plan].sort((a, b) => a.date.localeCompare(b.date));
  const now = plan[0]?.kg ?? 70, goal = plan[plan.length - 1]?.kg ?? now + 5;
  const nameField = `<input id="ob-name" maxlength="20" placeholder="Ton prénom ou pseudo" value="${esc(st.name || '')}" autocomplete="nickname">`;
  if (S.weights.length) return nameField; // présentation revue : on ne touche pas au profil existant
  return `${nameField}
    <div class="grid2" style="margin-top:10px">
      <label class="field"><span>Poids actuel (kg)</span><input id="ob-kg" type="number" inputmode="decimal" step="0.1" value="${now}"></label>
      <label class="field"><span>Objectif (kg)</span><input id="ob-goal" type="number" inputmode="decimal" step="0.5" value="${goal}"></label>
    </div>
    <label class="field" style="margin-top:10px"><span>En combien de temps ?</span><select id="ob-months">
      ${[3, 6, 9, 12].map((m) => `<option value="${m}" ${m === 6 ? 'selected' : ''}>${m} mois</option>`).join('')}</select></label>`;
}

/** Profil de départ : pesée du jour, objectif de poids, et calories / protéines selon le poids. */
function applyProfile(now, goal, months) {
  if (!now || now < 30 || now > 250) return;
  const k = dk(), end = addDays(k, Math.round((months || 6) * 30.4));
  S.settings.plan = [{ date: k, kg: now }, { date: end, kg: goal && goal > now ? goal : now + 3 }];
  S.weights = S.weights.filter((w) => w.date !== k).concat({ date: k, kg: now });
  if (!S.sessions.length) {
    // repères simples pour une prise de masse : ~45 kcal et ~2,2 g de protéines par kg
    S.settings.kcal = roundTo(now * 45, 100); S.settings.protein = roundTo(now * 2.2, 5);
    S.settings.kcalSince = k; S.settings.seasonStart = k;
  }
}

function renderOnboard() {
  let el = $('#onboard');
  if (S.onboarded) { if (el) { el.classList.add('closing'); setTimeout(() => el.remove(), 350); } return; }
  if (!el) { el = document.createElement('div'); el.id = 'onboard'; el.className = 'onboard'; document.body.appendChild(el); UI.ob = UI.ob || 0; }
  const k = UI.ob || 0, s = OB[k], last = k === OB.length - 1;
  el.innerHTML = `<div class="ob-card card" role="dialog" aria-modal="true">
    ${last ? '' : '<button class="plain ob-skip" data-action="ob-end">Passer</button>'}
    <div class="ob-slide" key="${k}">
      <div class="ob-art">${s.art()}</div>
      <h2 class="ob-title">${s.t}</h2>
      <p class="ob-text">${s.p}</p>
      ${s.name ? profileFields() : ''}
    </div>
    <div class="ob-dots">${OB.map((_, i) => `<i class="${i === k ? 'on' : ''}"></i>`).join('')}</div>
    <button class="primary block big" data-action="${last ? 'ob-end' : 'ob-next'}">${last ? 'C\'est parti' : 'Suivant'}</button>
  </div>`;
}

/** Barre d'onglets construite une fois : l'indicateur glisse d'un onglet à l'autre. */
function renderTabs() {
  const nav = $('#tabs');
  if (!nav.dataset.ready) {
    nav.innerHTML = '<span class="tab-ind" aria-hidden="true"></span>' + TABS.map(([id, label]) => `<button data-action="goto" data-tab="${id}">
      ${ic(id)}<span>${label}</span></button>`).join('');
    nav.dataset.ready = '1';
  }
  nav.style.setProperty('--i', TABS.findIndex(([id]) => id === UI.tab));
  nav.style.setProperty('--n', TABS.length);
  nav.querySelectorAll('button').forEach((b) => (b.dataset.tab === UI.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
}

const TAB_ORDER = TABS.map(([id]) => id);
function go(tab) {
  if (tab === UI.tab && !UI.editTpl && !UI.rank) return;
  const dir = TAB_ORDER.indexOf(tab) >= TAB_ORDER.indexOf(UI.tab) ? 'fwd' : 'back';
  if (tab === 'food' && UI.tab !== 'food') UI.foodDay = null;
  UI.tab = tab; UI.editTpl = null; UI.rank = false;
  render(true, dir);
}

/* ---------------- Actions ---------------- */

const curItem = (el) => S.active.items[+el.dataset.i];

const ACTIONS = {
  goto: (el) => go(el.dataset.tab),
  start: (el) => { closeSheet(); startSession(el.dataset.tpl); },
  'other-session': () => {
    // la séance qui ménage le mieux les muscles encore fatigués est conseillée
    const rec = recovery(), list = S.templates.filter((t) => t.exercises.length).map((t) => ({ t, f: tplFatigue(t, rec) }));
    const best = [...list].sort((a, b) => a.f.score - b.f.score)[0];
    openChoices('Quelle séance ?', list.map(({ t, f }) => ({
      action: 'start', data: { tpl: t.id },
      html: `<b>${t.emergency ? ic('zap', 'zap') : ''}${esc(t.name)}${t === best.t && list.length > 1 ? ' <span class="pill green">conseillée</span>' : ''}</b>
        <span class="small ${f.busy.length ? 'rec-warn' : 'rec-ok'}">${t.exercises.length} exercices · ${f.busy.length ? `${groupsTxt(f.busy)} en récup` : 'muscles reposés'}</span>`,
    })));
  },

  'open-ex': (el) => { UI.open = +el.dataset.i; render(); },

  'ob-next': () => { UI.ob = (UI.ob || 0) + 1; renderOnboard(); },
  'ob-end': () => {
    const n = $('#ob-name')?.value.trim();
    if (n) S.settings.name = n;
    if ($('#ob-kg')) applyProfile(num($('#ob-kg').value), num($('#ob-goal').value), +$('#ob-months').value);
    S.onboarded = true; UI.ob = 0; save(); render(); renderOnboard();
  },
  'ob-replay': () => { S.onboarded = false; UI.ob = 0; save(); renderOnboard(); },

  // Remplacer un exercice : alternatives du même groupe musculaire
  swap: (el) => {
    const i = +el.dataset.i, it = S.active.items[i];
    const name = it.orig || it.name, g = groupOf(name);
    const groups = g ? [g] : Object.keys(CATALOG);
    const inSession = new Set(S.active.items.map((x) => norm(x.name)));
    const items = groups.flatMap((gr) => CATALOG[gr].filter(([n]) => !inSession.has(norm(n)) && norm(n) !== norm(name)).map(([n]) => {
      const st = exerciseSetup(n);
      return { action: 'swap-pick', data: { i, name: n }, html: `<b>${esc(n)}</b><span class="small muted">${g ? '' : `${gr} · `}${st.w ? `${kg(st.w)} kg` : 'charge à choisir'}</span>` };
    }));
    if (it.orig) items.unshift({ action: 'swap-pick', data: { i, name: it.orig }, html: `<b>Revenir à ${esc(it.orig)}</b><span class="small muted">exercice prévu</span>` });
    openChoices(g ? `Remplacer (${g.toLowerCase()})` : 'Remplacer par', items);
  },
  'swap-pick': (el) => {
    const i = +el.dataset.i, it = S.active.items[i], name = el.dataset.name;
    const orig = it.orig || it.name;
    const apply = (forever) => {
      const st = exerciseSetup(name);
      Object.assign(it, { name, w: st.w, reps: st.reps, min: st.min, max: st.max, inc: st.inc, fails: st.fails, note: '', orig: norm(name) === norm(orig) ? null : orig });
      if (forever && it.orig) {
        const t = tplById(S.active.tplId), x = t?.exercises.find((e) => norm(e.name) === norm(orig));
        if (x) Object.assign(x, { name, w: st.w, reps: st.reps, min: st.min, max: st.max, inc: st.inc, fails: st.fails, note: '' });
        it.orig = null;
      }
      closeSheet(); save(); UI.lastOpen = null; render();
      toast(forever ? 'Programme mis à jour' : 'Remplacé pour aujourd\'hui');
    };
    if (norm(name) === norm(orig)) return apply(false);
    UI.swapApply = apply;
    openChoices(`${name}`, [
      { action: 'swap-scope', data: { f: 0 }, html: '<b>Seulement aujourd\'hui</b><span class="small muted">La prochaine fois, l\'exercice prévu revient</span>' },
      { action: 'swap-scope', data: { f: 1 }, html: '<b>Pour les prochaines séances aussi</b><span class="small muted">Remplace l\'exercice dans le programme</span>' },
    ]);
  },
  'swap-scope': (el) => { UI.swapApply?.(el.dataset.f === '1'); UI.swapApply = null; },

  // Stagnation : propositions
  stuck: (el) => {
    const i = +el.dataset.i, it = S.active.items[i];
    const light = it.w ? Math.max(it.inc, roundTo(it.w * 0.9, it.inc)) : null;
    openChoices('Débloquer la progression', [
      ...(light ? [{ action: 'stuck-light', data: { i }, html: `<b>Alléger et repartir</b><span class="small muted">${kg(it.w)} → ${kg(light)} kg, ${it.min} reps, puis on remonte</span>` }] : []),
      { action: 'swap', data: { i }, html: '<b>Changer d\'exercice</b><span class="small muted">Une variante relance souvent la progression</span>' },
      { action: 'sheet-close', html: '<b>Continuer comme prévu</b><span class="small muted">Sommeil et calories jouent beaucoup : vérifie-les</span>' },
    ]);
  },
  'stuck-light': (el) => {
    const it = S.active.items[+el.dataset.i];
    it.w = Math.max(it.inc, roundTo(it.w * 0.9, it.inc)); it.reps = it.min; it.fails = 0;
    closeSheet(); save(); render(); toast('Charge allégée pour repartir');
  },
  'set-done': (el) => {
    const it = curItem(el);
    it.setsDone = Math.min(it.sets, it.setsDone + 1);
    buzz(30);
    if (it.setsDone < it.sets) startRest(it.rest, `Repos · série ${it.setsDone + 1}/${it.sets} ensuite`);
    else stopTimer();
    UI.justSet = +el.dataset.i;
    save(); render();
    UI.justSet = null;
  },
  'set-undo': (el) => {
    const it = curItem(el); if (!it.setsDone) return;
    it.setsDone--; stopTimer(); buzz(15); save(); render(); toast('Série annulée');
  },
  'session-del': (el) => {
    const s = S.sessions.find((x) => x.id === el.dataset.id); if (!s) return;
    if (!confirm(`Supprimer la séance « ${s.name} » du ${fmtDate(s.date, { day: 'numeric', month: 'long' })} ? Elle sort de l'historique, du rang et de la série. Les charges déjà ajustées pour la prochaine fois ne changent pas.`)) return;
    S.sessions = S.sessions.filter((x) => x !== s); save(); render(); toast('Séance supprimée');
  },
  'set-w': (el) => {
    const it = curItem(el);
    openStepper({
      title: it.name, sub: 'Charge utilisée', value: it.w ?? 10, step: it.inc || 1, min: 0, max: 400, unit: 'kg',
      onOk: (v) => { it.w = round1(v); save(); render(); },
    });
  },
  'warm-set': (el) => {
    const it = curItem(el), k = +el.dataset.k;
    it.warmDone = (it.warmDone || 0) > k ? k : k + 1;   // toucher une série faite la décoche
    buzz(15); save(); render();
  },
  plates: (el) => openPlates(+el.dataset.i),
  'plate-type': (el) => {
    S.settings.bars = S.settings.bars || {};
    S.settings.bars[norm(S.active.items[+el.dataset.i].name)] = el.dataset.t;
    save(); render(); openPlates(+el.dataset.i);
  },
  outcome: (el) => {
    const it = curItem(el), o = el.dataset.o;
    const commit = (actual = null) => {
      it.outcome = o; it.actual = actual; it.setsDone = it.sets;
      UI.open = null; UI.justDone = o === 'skip' ? null : +el.dataset.i; stopTimer(); buzz(40); save(); render(); UI.justDone = null;
      document.querySelector('.ex-open')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (o === 'done') toast(`${it.name} : validé`);
    };
    if (it.w == null && o !== 'skip') { toast('Choisis d\'abord la charge'); return; }
    if (o === 'fail') return openStepper({ title: 'Combien de reps à ta série la plus dure ?', sub: `Objectif : ${it.reps} reps`, value: Math.max(0, it.reps - 2), min: 0, max: it.reps - 1, unit: 'reps', onOk: commit });
    if (o === 'easy') return openStepper({ title: 'Combien de reps tu as pu faire ?', sub: `Objectif : ${it.reps} reps`, value: it.reps + 2, min: it.reps + 1, max: 100, unit: 'reps', onOk: commit });
    commit();
  },
  quit: () => openChoices('Quitter la séance ?', [
    { action: 'finish', html: '<b>Valider ce qui est fait</b><span class="small muted">Les exercices non validés sont ignorés</span>' },
    { action: 'abandon', html: '<b style="color:var(--red)">Abandonner</b><span class="small muted">Rien n\'est enregistré</span>' },
  ]),
  abandon: () => { closeSheet(); S.active = null; stopTimer(); keepAwake(false); save(); render(true, 'zoom'); },
  finish: () => {
    closeSheet();
    if (!S.active.items.some((it) => it.outcome)) { toast('Valide au moins un exercice'); return; }
    finishSession();
  },
  'summary-close': () => { UI.summary = null; UI.tab = 'home'; render(true, 'zoom'); },

  weigh: () => {
    const W = weightStatus();
    UI.weighDay = dk();
    const days = [0, 1, 2].map((i) => addDays(dk(), -i));
    openStepper({
      title: 'Pesée', sub: 'Le matin, à jeun', value: W.today?.kg ?? [...S.weights].sort((a, b) => a.date.localeCompare(b.date)).pop()?.kg ?? S.settings.plan[0]?.kg ?? 70,
      step: 0.1, min: 30, max: 200, unit: 'kg', ok: 'Enregistrer',
      extra: `<div class="chips center" style="margin:-4px 0 14px">${days.map((d, i) => `<button class="chip ${i ? '' : 'on'}" data-action="weigh-day" data-d="${d}">${['Aujourd\'hui', 'Hier', 'Avant-hier'][i]}</button>`).join('')}</div>`,
      onOk: (v) => {
        const before = rankState().lp, d = UI.weighDay || dk();
        S.weights = S.weights.filter((w) => w.date !== d); S.weights.push({ date: d, kg: round1(v) }); save(); render();
        if (rankState().lp === before) toast('Pesée enregistrée'); else rankAfter(before);
      },
    });
  },

  'weigh-day': (el) => { UI.weighDay = el.dataset.d; document.querySelectorAll('[data-action="weigh-day"]').forEach((c) => c.classList.toggle('on', c === el)); const w = S.weights.find((x) => x.date === UI.weighDay); if (w) { SH.value = w.kg; renderStep(true); } },
  step: (el) => { SH.value = round1(Math.min(SH.max, Math.max(SH.min, SH.value + +el.dataset.d * SH.step))); renderStep(true); },
  'sheet-ok': () => { const fn = SH.onOk; closeSheet(); fn?.(SH.value); },
  'sheet-close': () => closeSheet(),
  'timer-add': (el) => { T.end += +el.dataset.sec * 1000; updateTimer(); },
  'timer-stop': () => stopTimer(),

  'edit-tpl': (el) => { UI.editTpl = el.dataset.id || null; render(true, UI.editTpl ? 'fwd' : 'back'); },
  't-add': () => openChoices('Nouvelle séance', [...Object.entries(MODELS).map(([n, list]) => ({ action: 't-model', data: { m: n }, html: `<b>${esc(n)}</b><span class="badges">${[...new Set(list.map(groupOf))].map((g) => muscleBadge(g, 22)).join('')}</span>` })),
    { action: 't-model', data: { m: '' }, html: '<b>Séance vide</b><span class="small muted">Tu choisis tes exercices un par un</span>' }]),
  't-model': (el) => {
    const m = el.dataset.m, id = uid();
    const exercises = (MODELS[m] || []).map((n) => newExercise(n));
    S.templates.push({ id, name: m || 'Nouvelle séance', rotation: !!m, exercises });
    closeSheet(); save(); UI.editTpl = id; render(true, 'fwd'); toast(m ? `Séance ${m} créée : ajuste-la si besoin` : 'Séance créée');
  },
  't-del': () => {
    const t = tplById(UI.editTpl);
    if (!confirm(`Supprimer la séance « ${t.name} » ? L'historique est conservé.`)) return;
    S.templates = S.templates.filter((x) => x !== t); UI.editTpl = null; save(); render(true, 'back');
  },
  'x-add': () => openExPicker(),
  'x-pick': (el) => {
    const t = tplById(UI.editTpl); if (!t) return;
    t.exercises.push(el.dataset.name ? newExercise(el.dataset.name) : E('Nouvel exercice', 3, [8, 10, 12], null, 2.5, 90));
    closeSheet(); save(); render(); toast(el.dataset.name ? `${el.dataset.name} ajouté` : 'Exercice ajouté : renomme-le');
    setTimeout(() => document.querySelector('#view .card:last-of-type')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  },
  'x-del': (el) => { const a = tplById(UI.editTpl).exercises; if (confirm(`Retirer « ${a[+el.dataset.i].name} » ?`)) { a.splice(+el.dataset.i, 1); save(); render(); } },
  'x-up': (el) => { const a = tplById(UI.editTpl).exercises, i = +el.dataset.i; [a[i - 1], a[i]] = [a[i], a[i - 1]]; save(); render(); },

  food: (el) => {
    const k = fday(), v = el.dataset.v, before = rankState().lp, sBefore = streak().n;
    if (S.food[k] === v) delete S.food[k]; else S.food[k] = v;
    buzz(20); save(); render();
    rankAfter(before);
    streakAfter(sBefore);
  },
  'celeb-close': () => closeCeleb(),
  'meal-add': (el) => { if (UI.tab !== 'food') UI.foodDay = null; UI.mealSlot = el?.dataset?.s || slotNow(); openMealSheet(); },
  'food-day': (el) => { const d = el.dataset.d; if (!d || d > dk()) return; UI.foodDay = d === dk() ? null : d; buzz(10); render(false, d < (UI.lastFoodDay || dk()) ? 'back' : 'fwd'); UI.lastFoodDay = d; },
  'meal-slot': (el) => {
    UI.mealSlot = el.dataset.s; buzz(10);
    document.querySelectorAll('.chips .chip').forEach((c) => c.classList.toggle('on', c.dataset.s === UI.mealSlot));
    const l = $('#meal-list'); if (l) { l.innerHTML = mealListHTML($('#meal-q')?.value || ''); l.scrollTop = 0; l.classList.remove('swap'); void l.offsetWidth; l.classList.add('swap'); }
  },
  'meal-pick': (el) => openPortion({ name: el.dataset.name, kcal: +el.dataset.kcal, p: +el.dataset.p, c: el.dataset.c != null ? +el.dataset.c : undefined, f: el.dataset.f != null ? +el.dataset.f : undefined, g: +el.dataset.g || 0, unit: el.dataset.u }),
  'meal-back': () => openMealSheet(),
  'scan': () => openScanner(),
  'scan-lookup': () => lookupBarcode($('#scan-code')?.value || ''),
  'meal-edit': (el) => {
    const m = mealsOf(fday()).find((x) => x.id === el.dataset.id); if (!m) return;
    openPortion({ id: m.id, name: m.name, kcal: m.bk ?? m.kcal, p: m.bp ?? m.p, c: m.bc, f: m.bf, q: m.q || 1, g: m.g || 0, unit: m.u, mode: m.m });
  },
  'portion-q': (el) => { UI.portion.q = +el.dataset.q; buzz(10); refreshPortion(); },
  'portion-step': (el) => { UI.portion.q = Math.max(0.5, Math.min(10, Math.round((UI.portion.q + +el.dataset.d) * 2) / 2)); buzz(10); refreshPortion(); },
  'portion-mode': (el) => {
    const P = UI.portion; if (P.mode === el.dataset.m) return;
    P.mode = el.dataset.m;
    if (P.mode === 'q') P.q = Math.max(0.5, Math.round(P.q * 2) / 2); // retour aux portions : la demi-portion la plus proche
    buzz(10); refreshPortion();
  },
  'portion-g': (el) => { const P = UI.portion, g = Math.max(5, Math.min(3000, Math.round((portionGrams(P) + +el.dataset.d) / 5) * 5)); P.q = g / P.g; buzz(10); refreshPortion(); },
  'portion-gset': (el) => { UI.portion.q = +el.dataset.g / UI.portion.g; buzz(10); refreshPortion(); },
  'portion-ok': () => {
    const P = UI.portion;
    if (!(P.q > 0) || portionNums().kc <= 0) { toast('Indique une quantité'); return; }
    closeSheet();
    const extra = P.g ? { g: P.g, u: P.unit || 'g', m: P.mode } : {};
    if (!P.id) return addMeal(P.name, P.kcal, P.p, P.q, { ...extra, c: P.c, f: P.f });
    const k = fday(), m = mealsOf(k).find((x) => x.id === P.id); if (!m) return;
    const before = rankState().lp, sBefore = streak().n, wasOk = foodStatus(k) === 'ok';
    Object.assign(m, { bk: P.kcal, bp: P.p, q: P.q, kcal: Math.round(P.kcal * P.q), p: Math.round(P.p * P.q), ...extra,
      ...(P.c != null ? { bc: P.c, bf: P.f, c: Math.round(P.c * P.q), f: Math.round(P.f * P.q) } : {}) });
    save(); render(); toast(`${m.name} : ${m.kcal} kcal`);
    if (foodStatus(k) === 'ok' && !wasOk) { rankAfter(before); streakAfter(sBefore); }
  },
  'portion-del': () => { const id = UI.portion.id; closeSheet(); const k = fday(); S.meals[k] = mealsOf(k).filter((m) => m.id !== id); save(); render(); toast('Repas supprimé'); },
  'meal-copy': (el) => {
    const from = mealsOf(addDays(fday(), -1)).filter((m) => m.slot === el.dataset.s);
    closeSheet(); addMeals(from.map((m) => ({ name: m.name, kcal: m.bk ?? m.kcal, p: m.bp ?? m.p, c: m.bc, f: m.bf, q: m.q || 1, slot: m.slot, g: m.g, u: m.u, m: m.m })));
  },  'meal-custom': () => {
    const n = $('#meal-n').value.trim(), k = num($('#meal-k').value), p = num($('#meal-p').value) || 0;
    if (!n || !k) { toast('Indique au moins un nom et les calories'); return; }
    const g = Math.round(num($('#meal-g')?.value) || 0);
    closeSheet(); addMeal(n, k, p, 1, g ? { g, u: 'g', m: 'q' } : {});
  },
  'meal-del': (el) => {
    const k = fday();
    S.meals[k] = mealsOf(k).filter((m) => m.id !== el.dataset.id);
    save(); render(); toast('Repas supprimé');
  },
  'hero-toggle': () => { S.settings.heroOpen = !S.settings.heroOpen; save(); const h = $('#hero'); h?.classList.toggle('open', S.settings.heroOpen); h?.querySelector('.fold-head')?.setAttribute('aria-expanded', S.settings.heroOpen); buzz(10); },
  'hero-open': () => { if (!S.settings.heroOpen) ACTIONS['hero-toggle'](); $('#hero')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  'rank-open': () => { closeSheet(); UI.summary = null; UI.tab = 'home'; UI.rank = true; render(true, 'fwd'); },
  'rank-close': () => { UI.rank = false; render(true, 'back'); },
  'kcal-up': () => { S.settings.kcal += 200; S.settings.kcalSince = dk(); save(); render(); toast(`Nouvel objectif : ${S.settings.kcal} kcal`); },
  'kcal-down': () => { S.settings.kcal -= 150; S.settings.kcalSince = dk(); save(); render(); toast(`Nouvel objectif : ${S.settings.kcal} kcal`); },

  'photo-add': () => $('#photo-file').click(),
  'photo-open': (el) => {
    const p = PHOTOS.find((x) => x.id === el.dataset.id);
    if (!p) return;
    $('#sheet-title').textContent = fmtDate(p.date, { day: 'numeric', month: 'long', year: 'numeric' });
    $('#sheet-body').innerHTML = `<img class="photo-big" src="${p.data}" alt="">
      <button class="block danger" data-action="photo-del" data-id="${p.id}">Supprimer la photo</button>
      <button class="plain block" data-action="sheet-close" style="margin-top:6px">Fermer</button>`;
    showSheet();
  },
  'photo-del': async (el) => {
    if (!confirm('Supprimer cette photo ?')) return;
    closeSheet(); await PDB.del(el.dataset.id); await loadPhotos(); render(); toast('Photo supprimée');
  },

  export: async () => {
    const name = `forme-sauvegarde-${dk()}.json`;
    const blob = new Blob([JSON.stringify({ ...S, photos: PHOTOS })], { type: 'application/json' });
    const file = new File([blob], name, { type: 'application/json' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Sauvegarde Forme' });
      else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = name; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }
      S.lastBackup = dk(); save(); render(); toast('Sauvegarde créée');
    } catch (e) { /* partage annulé */ }
  },
  import: () => $('#import-file').click(),
  reset: async () => {
    if (!confirm('Effacer TOUTES tes données, photos comprises ? Action irréversible.')) return;
    S = defaults(); save(); await PDB.clear().catch(() => {}); PHOTOS = []; UI.tab = 'home'; render(true); renderOnboard(); toast('Données effacées');
  },
};

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.action];
  if (fn) { ev.preventDefault(); fn(el); }
});

// Recherche en direct (repas, exercices)
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'meal-q') $('#meal-list').innerHTML = mealListHTML(ev.target.value);
  if (ev.target.id === 'ex-q') $('#ex-list').innerHTML = exListHTML(ev.target.value);
  if (ev.target.id === 'portion-g') typePortionGrams(ev.target.value);
});

// Modifications : uniquement dans Réglages
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t.dataset.xid) {
    const x = S.templates.flatMap((tp) => tp.exercises).find((e) => e.id === t.dataset.xid);
    const f = t.dataset.xf;
    if (['sets', 'reps', 'rest', 'min', 'max'].includes(f)) {
      x[f] = Math.max(f === 'rest' ? 0 : 1, parseInt(t.value, 10) || 0);
      if (f === 'min' && x.max < x.min) x.max = x.min;
      if (f === 'max' && x.min > x.max) x.min = x.max;
    }
    else if (f === 'w') x.w = num(t.value);
    else if (f === 'inc') x.inc = Math.max(0.5, num(t.value) || 2.5);
    else x[f] = t.value.trim();
    return save();
  }
  if (t.dataset.tid) {
    const tp = tplById(t.dataset.tid);
    if (t.dataset.tf === 'name') tp.name = t.value.trim() || 'Séance';
    if (t.dataset.tf === 'rotation') tp.rotation = t.checked;
    return save();
  }
  if (t.dataset.plan !== undefined) {
    const p = S.settings.plan[+t.dataset.plan];
    p[t.dataset.pf] = t.dataset.pf === 'kg' ? num(t.value) : t.value;
    return save();
  }
  if (t.dataset.setting) {
    const k = t.dataset.setting, val = t.type === 'checkbox' ? (t.checked ? '1' : '0') : t.value;
    const off = () => { if (t.type === 'checkbox') t.checked = false; else t.value = '0'; };
    if (k === 'notif' && val === '1') {
      if (!('Notification' in window)) { toast('Notifications non disponibles ici'); off(); return; }
      Notification.requestPermission().then((p) => {
        S.settings.notif = p === 'granted'; save();
        if (p !== 'granted') { off(); toast('Notifications refusées par le téléphone'); }
      });
      return;
    }
    if (k === 'name') { S.settings.name = t.value.trim(); return save(); }
    S.settings[k] = k === 'sound' || k === 'notif' ? val === '1' : Math.max(1, num(val) || 1);
    if (k === 'kcal') S.settings.kcalSince = dk();
    return save();
  }
  if (t.id === 'photo-file') {
    const f = t.files[0];
    t.value = '';
    if (!f) return;
    compressPhoto(f).then(async (data) => {
      await PDB.put({ id: uid(), date: dk(), data });
      await loadPhotos(); render(); toast('Photo ajoutée');
    }).catch(() => toast('Impossible de lire cette photo'));
    return;
  }
  if (t.id === 'stat-ex') { UI.statEx = t.value; render(); }
  if (t.id === 'import-file') {
    const f = t.files[0];
    if (!f) return;
    f.text().then(async (txt) => {
      const d = JSON.parse(txt);
      if (!d || !Array.isArray(d.templates) || !Array.isArray(d.sessions)) throw new Error('format');
      if (!confirm('Remplacer les données actuelles par celles du fichier ?')) return;
      const photos = Array.isArray(d.photos) ? d.photos : null;
      delete d.photos;
      localStorage.setItem(KEY, JSON.stringify(d));
      S = load(); save();
      if (photos) { await PDB.clear(); for (const p of photos) if (p?.id && p.data) await PDB.put(p); await loadPhotos(); }
      render(true); toast('Données restaurées');
    }).catch(() => toast('Fichier invalide'));
    t.value = '';
  }
});

let rz;
window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => !S.active && AFTER[UI.tab]?.(), 150); });

/* ---------------- Démarrage ---------------- */
render(false, 'zoom');
renderOnboard();
if (S.active) keepAwake(true);
loadPhotos().then(() => { if (PHOTOS.length && UI.tab === 'progress' && !S.active) render(); });
// Demande au navigateur de ne pas effacer les données de l'app pour faire de la place.
navigator.storage?.persist?.().catch(() => {});
/* Mises à jour : l'app s'ouvre depuis le téléphone ; quand une nouvelle version est téléchargée,
   une barre propose « Mettre à jour » (on ne recharge jamais l'app sans le demander). */
function showUpdate(worker) {
  if ($('#update')) return;
  const el = document.createElement('div');
  el.id = 'update'; el.className = 'update-bar';
  el.innerHTML = `<span>${ic('zap')}Nouvelle version prête</span><button class="primary">Mettre à jour</button>`;
  el.querySelector('button').onclick = () => {
    let done = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!done) { done = true; location.reload(); } });
    worker.postMessage('skip');
    el.querySelector('button').textContent = '…';
  };
  document.body.appendChild(el);
}
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const watch = (w) => w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(w); });
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
    watch(reg.installing);
    reg.addEventListener('updatefound', () => watch(reg.installing));
    // revérifier quand on revient sur l'app (elle reste souvent ouverte des jours)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}
