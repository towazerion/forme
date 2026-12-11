'use strict';
/* Forme · core.js : Données, programme de départ, calculs (progression, échauffement, disques, repas).
   Les fichiers js/*.js se chargent dans l'ordre d'index.html et partagent leurs variables. */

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
/* ---------- Anatomie ----------
   Une silhouette de face et une de dos, découpées en vraies zones musculaires.
   On ne dessine que la moitié gauche ; la droite est son reflet exact (symétrie parfaite).
   Repère : 100 × 214, axe du corps en x = 50. */
const MUSCLES = {
  'Pectoraux': { v: 'f', z: ['chest'] },
  'Épaules': { v: 'f', z: ['delt'] },
  'Triceps': { v: 'b', z: ['tri'] },
  'Dos (tirage vertical)': { v: 'b', z: ['lats'] },
  'Dos (tirage horizontal)': { v: 'b', z: ['traps', 'lats'] },
  'Arrière d\'épaule': { v: 'b', z: ['delt'] },
  'Biceps': { v: 'f', z: ['bi'] },
  'Abdos': { v: 'f', z: ['abs', 'obl'] },
  'Quadriceps': { v: 'f', z: ['quads'] },
  'Ischios': { v: 'b', z: ['hams'] },
  'Fessiers': { v: 'b', z: ['glutes'] },
  'Mollets': { v: 'b', z: ['calves'] },
};
/* Contour (moitié gauche) : tronc + jambe d'un seul trait, bras à part. */
const SIL_TORSO = 'M50.6 22H46.2C46.2 24.8 45.8 27 44.9 28.6C41.2 30 36.4 31 32.2 32.4C27.2 34.2 25 38.6 25.2 43.8C25.4 47.8 27.1 50.8 30.2 52C31.1 53.2 31.6 55.2 31.8 58C32.2 66 33.8 74 34.6 82C34.8 88 33.4 94 32.6 100C31.4 112 31.6 130 33.4 146C34 152 34.2 156 34.4 160C33.2 168 33.4 178 35 188C35.8 194 36.4 198 36.6 202C35 205 34.6 208 36 209.6H45.8C46.8 208 46.6 205 45.6 202C45.8 196 46.2 190 46.4 184C47 176 46.8 168 46 162C46.6 156 47.2 152 47.6 148C48.4 136 49.2 120 49.6 108L50.6 104Z';
const SIL_ARM = 'M28 46C29 52 28.5 60 27.5 68C27.1 72 26.7 75 26.3 78C26.1 86 25.3 94 24.1 102C23.9 104 23.9 106 24.1 108C24.7 111 24.3 116 22.5 119C21.1 121 18.9 120.6 18.5 118C18.1 114 18.5 110 19.1 107.4C18.5 100 17.9 92 18.7 84C19.1 80 19.5 78 19.9 76C19.1 68 19.5 58 21.5 48C22.5 44 25.5 43 28 46Z';
/* Zones : polygones simples, découpés par le contour. Ils se partagent le plan sans se chevaucher. */
const ARM_Z = { delt: '20,24 37,28 35,40 30.5,52 10,50', fore: '10,77 30,77 30,106 10,106', hand: '10,106 30,106 30,125 10,125' };
const BODY_Z = {
  f: { neck: '36,8 50,8 50,28 37,28', ...ARM_Z, bi: '10,50 30.5,52 30,77 10,77',
    chest: '37,28 50,28 50,58.5 42,61.5 33,57 30.5,52 35,40', abs: '42,61.5 50,61 50,99 42,97',
    obl: '30.5,52 33,57 42,61.5 42,97 30.5,100', quads: '30.5,100 42,97 50,99 50,157 20,157 20,128 30.5,128',
    shin: '20,157 50,157 50,201 20,201', foot: '20,201 50,201 50,215 20,215' },
  b: { traps: '44,8 50,8 50,58 44,47 35,40 37,28', ...ARM_Z, tri: '10,50 30.5,52 30,77 10,77',
    lats: '30.5,52 35,40 44,47 48,60 41,74 36,90 30.5,90', low: '48,60 50,58 50,96 34,98 30.5,98 30.5,90 36,90 41,74',
    glutes: '30.5,98 34,98 50,96 50,124 30.5,124', hams: '30.5,124 50,124 50,157 20,157 20,128 30.5,128',
    calves: '20,157 50,157 50,193 20,193', ankle: '20,193 50,193 50,201 20,201', foot: '20,201 50,201 50,215 20,215' },
};
const BODY_SKIN = ['neck', 'hand', 'foot', 'ankle'];
const BODY_LINES = { f: '<path d="M42 70.5H50M42 79.5H50M42 88.5H50"/>', b: '' };
let bodyN = 0;
/** Silhouette d'une vue ; cls(zone) donne la classe de chaque zone (« on », « tired »…). */
function bodySvg(view, cls, viewBox = '12 0 76 214') {
  const id = `bd${++bodyN}`, M = 'matrix(-1 0 0 1 100 0)';
  const Z = BODY_Z[view];
  const half = Object.entries(Z).map(([z, p]) => `<polygon class="bz-${z} ${BODY_SKIN.includes(z) ? 'skin' : cls(z) || ''}" points="${p}"/>`).join('');
  const cuts = Object.entries(Z).filter(([z]) => !BODY_SKIN.includes(z)).map(([, p]) => `<polygon points="${p}"/>`).join('') + BODY_LINES[view];
  // un clipPath n'accepte pas de groupe : la transformation va sur chaque forme
  const sil = [SIL_TORSO, SIL_ARM].map((d) => `<path d="${d}"/><path d="${d}" transform="${M}"/>`).join('');
  return `<svg viewBox="${viewBox}" aria-hidden="true"><defs>
    <clipPath id="${id}c">${sil}</clipPath>
    <mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="216"><rect width="100" height="216" fill="#fff"/><g fill="none" stroke="#000" stroke-width="1.5" stroke-linejoin="round">${cuts}<g transform="${M}">${cuts}</g></g></mask></defs>
    <ellipse class="skin" cx="50" cy="12.6" rx="7.8" ry="10"/>
    <g mask="url(#${id}m)"><g clip-path="url(#${id}c)">${half}<g transform="${M}">${half}</g></g></g></svg>`;
}
/* Cadrage des petites icônes : haut du corps, tronc, jambes ou bas des jambes. */
const BADGE_CROP = { 'Abdos': '4 22 92 92', 'Quadriceps': '4 86 92 92', 'Ischios': '4 86 92 92', 'Fessiers': '4 74 92 92', 'Mollets': '4 116 92 92' };
function muscleBadge(group, size = 30) {
  const m = MUSCLES[group];
  if (!m) return `<span class="mbadge none" style="width:${size}px;height:${size}px"><svg viewBox="0 0 24 24" aria-hidden="true"><g class="mb-ic">${IC.dumbbell}</g></svg></span>`;
  return `<span class="mbadge" style="width:${size}px;height:${size}px" title="${esc(group)}">${bodySvg(m.v, (z) => (m.z.includes(z) ? 'on' : ''), BADGE_CROP[group] || '4 2 92 92')}</span>`;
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
      name: '', perWeek: 4, sound: true, notif: false, theme: 'auto',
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
    measures: [],   // { date, arm, chest, waist, thigh } en cm, une fois par mois environ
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

/* Copie de secours : une fois par jour, avant la première sauvegarde, l'état de la veille est recopié
   à part (KEY.bak). Si la donnée principale devient illisible (écriture coupée, batterie à plat),
   l'app repart de cette copie au lieu de tout perdre. */
const BAK = KEY + '.bak', BAK_DAY = KEY + '.bakday';
function readStore(k) {
  try { const d = JSON.parse(localStorage.getItem(k)); return d && typeof d === 'object' ? d : null; } catch (e) { return null; }
}
let RESTORED = false;
function load() {
  try {
    let d = readStore(KEY);
    if (!d) { d = readStore(BAK); if (d) RESTORED = true; }
    if (d) {
      const base = defaults();
      // données d'une version précédente : pas besoin de la présentation
      return migrate({ ...base, ...d, settings: { ...base.settings, ...(d.settings || {}) }, food: d.food || {}, library: d.library || {}, meals: d.meals || {}, onboarded: d.onboarded ?? true });
    }
  } catch (e) { /* illisible : valeurs par défaut */ }
  return defaults();
}

let S = load();
function save() {
  try {
    if (localStorage.getItem(BAK_DAY) !== dk()) {
      const prev = localStorage.getItem(KEY);
      if (prev && readStore(KEY)) { localStorage.setItem(BAK, prev); localStorage.setItem(BAK_DAY, dk()); }
    }
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {
    // mémoire du navigateur pleine : on prévient au lieu de perdre la saisie en silence
    if (typeof toast === 'function') toast('Mémoire pleine : exporte une sauvegarde dans Réglages');
  }
}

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
