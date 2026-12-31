import { natWipe } from './natif.ts';
import { dietOk } from './home.ts';
import { weekAvg, foodLow, foodNoted } from './foodlog.ts';
import { demoSlot } from './demo3d.ts';
import { gearNow } from './away.ts';
import { tplReady } from './cardio.ts';
import { cycleRedFlag, cycleWater, cycleLate } from './cycle.ts';
import { mamaKcal, postInfo, pregGain, mamaNoGoal, mamaQuiet, mamaMode } from './mama.ts';
import { advisedNutrition, cueOf, isMinor, kcalBounds, noDeficit, profileOf } from './plan.ts';
import { plusOn } from './plus.ts';
import { roomTag } from './plusui.ts';
import { sickOn, careZones, afterLeft, neckNo, neckShut, NECK_NO } from './care.ts';
import { LOC, getLang, nf, own, pl, tr } from './i18n.ts';
import { roundTo, liveW, cutOf } from './session.ts';
import { offDays } from './offapp.ts';
import { backupSoon } from './sync.ts';
import { IC, ic, showSheet, toast } from './ui.ts';
import { IMPORT_ALIAS } from './importcsv.ts';
import { LIB, MORE } from './library.ts';
import type { State, UiState } from './types.ts';
import { buyOf } from './aisle.ts';

/* Stedy · core.ts : Données, programme de départ, calculs (progression, échauffement, disques, repas).
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/* =========================================================
   Stedy : ton coach de salle. Il te dit quoi faire, tu valides.
   Les données sont dans le téléphone (localStorage) ; avec un compte, elles sont aussi sur le compte et se
   synchronisent entre appareils (sync.ts, merge.ts).
   ========================================================= */

export const KEY = 'forme.v3';
/** Version de l'app, affichée en bas du Profil : majeure.mineure.correctif (à monter à chaque mise en ligne ; la construction en tire la VERSION du service worker). */
export const APP_VERSION = '0.10.409';
export const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

/** Premier élément qui correspond (typé comme un champ : value, checked, dataset… sont disponibles). */
export const $ = (s: string): any => document.querySelector(s);
/** v0.10.103 · défilement animé, sauf si le téléphone demande moins d'animations (réglage d'accessibilité) : alors on saute directement. */
export const smooth = (): ScrollBehavior => (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const z2 = (n) => String(n).padStart(2, '0');
export const dk = (d = new Date()) => `${d.getFullYear()}-${z2(d.getMonth() + 1)}-${z2(d.getDate())}`;
export const fromKey = (k) => new Date(k + 'T12:00:00');
/** Retenu : appelé des milliers de fois par écran sur des années d'historique (dates de séances, moyennes de poids), toujours pour les mêmes jours. */
const ADD = new Map<string, string>();
export const addDays = (k, n) => { const c = `${k}|${n}`; let v = ADD.get(c); if (v == null) { const d = fromKey(k); d.setDate(d.getDate() + n); v = dk(d); if (ADD.size > 4000) ADD.clear(); ADD.set(c, v); } return v; };
export const daysBetween = (a, b) => Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 864e5);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
/** Quand un identifiant de uid() a été fabriqué (il commence par l'heure), ou null s'il vient d'ailleurs. */
export const bornAt = (id) => { const t = /^[0-9a-z]{10,13}$/.test(id || '') ? parseInt(id.slice(0, 8), 36) : 0; return t > 1.6e12 && t <= Date.now() + 864e5 ? t : null; };
export const norm = (s) => String(s || '').trim().toLowerCase();
/** Pour la recherche : sans accents ni majuscules (« pates » trouve « Pâtes »). */
// v0.10.172 : l'apostrophe courbe du clavier de l'iPhone (« huile d’olive ») trouve « huile d'olive »
export const fold = (s) => norm(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[’‘ʼ`´]/g, "'");
// v0.10.161 : le signe « − » affiché par l'app (et le tiret « – ») recopiés sont lus comme un moins
export const num = (v) => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(',', '.').replace(/[−–]/g, '-')); return Number.isFinite(n) ? n : null; };
// v0.10.185 : même lecture sous un autre nom, pour sanitize (qui a sa propre fonction « num »)
const numText = num;
export const round1 = (n) => Math.round(n * 10) / 10;
/** v0.9.69 · charges : au centième, pour que les paliers de 1,25 kg tombent juste (51,25 et non 51,3). */
export const round2 = (n) => Math.round(n * 100) / 100;
/** v0.10.14 · séparateur décimal de la langue : 51,25 en français, 51.25 en anglais (num() relit les deux). */
export const dec = (x) => (getLang() === 'en' ? String(x) : String(x).replace('.', ','));
export const kg = (n) => dec(round2(n));   // v0.9.69 : 51,25 et non 51,3
/* v0.9.43 · unité des charges : kg ou livres. Les charges sont gardées dans l'unité choisie (changer d'unité convertit
   programme et historique une fois, js/main.ts unit-set) ; le poids du corps et la nutrition restent en kg.
   Le tonnage, lui, se calcule toujours en kg (défis et comparaisons entre amis) et s'affiche dans l'unité. */
export const LB = 2.20462;
/* v0.9.99 · Unité du poids du corps (S.settings.bwUnit), à part de celle des charges. Tout reste stocké en kg. */
export const BU = () => (S?.settings?.bwUnit === 'lb' ? 'lb' : 'kg');
export const bwv = (v) => (v == null ? v : BU() === 'lb' ? Math.round(v * LB * 10) / 10 : v);   // kg → unité choisie
export const bwk = (v) => (v == null ? v : BU() === 'lb' ? Math.round(v / LB * 100) / 100 : round1(v));   // unité choisie → kg
export const bwN = (v) => (v == null ? '–' : kg(Math.round(bwv(v) * 10) / 10));   // v0.10.8 : poids du corps à 0,1 près (80,2 et non 80,17)
export const bwT = (v) => `${bwN(v)} ${BU()}`;
/* v0.10.201 · Première ouverture : les unités suivent l'endroit où est le téléphone (son fuseau horaire, sans GPS ni réseau).
   Livres, pieds et miles aux États-Unis ; kilos, centimètres et kilomètres partout ailleurs. On change d'un appui dans la présentation. */
export function phoneImperial(tz?: string) {
  try { tz = tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { tz = ''; }
  return /^US\/|^America\/(New_York|Detroit|Chicago|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Metlakatla|Yakutat|Nome|Adak|Menominee|Puerto_Rico|Shiprock|Louisville|Indianapolis|Fort_Wayne|Knox_IN|Kentucky\/|Indiana\/|North_Dakota\/)|^Pacific\/(Honolulu|Johnston)$/.test(tz || '');
}
export function setUnits(imp: boolean) {
  S.settings.bwUnit = imp ? 'lb' : 'kg'; S.settings.distUnit = imp ? 'mi' : 'km';
  if (U() !== (imp ? 'lb' : 'kg')) convertLoads(imp ? 'lb' : 'kg');
}
/* v0.10.61 · Unité des distances (S.settings.distUnit : km ou miles). Tout reste stocké en km : seuls l'affichage et la saisie changent,
   et le fil des amis affiche leurs distances dans MON unité. */
export const MI = 1.609344;
export const DU = () => (S?.settings?.distUnit === 'mi' ? 'mi' : 'km');
export const distV = (km) => (km == null ? km : DU() === 'mi' ? Math.round((km / MI) * 100) / 100 : km);   // km → unité choisie
export const distK = (v) => (v == null ? v : DU() === 'mi' ? Math.round(v * MI * 100) / 100 : v);   // unité choisie → km
export const distT = (km) => `${kg(distV(km))} ${DU()}`;
/** v0.10.64 · longueurs du corps (mensurations, taille) : en pouces quand les distances sont en miles ; stockées en cm. */
export const LEN = () => (DU() === 'mi' ? 'in' : 'cm');
export const lenV = (c) => (c == null ? c : LEN() === 'in' ? Math.round((c / 2.54) * 10) / 10 : c);
export const lenK = (v) => (v == null ? v : LEN() === 'in' ? Math.round(v * 2.54 * 100) / 100 : v);
/** taille d'une personne : 175 cm, ou 5'9" */
export const heightT = (c) => { if (!c) return ''; if (LEN() === 'cm') return `${c} cm`; const t = Math.round(c / 2.54); return `${Math.floor(t / 12)}'${t % 12}"`; };
export const U = () => (S.settings?.unit === 'lb' ? 'lb' : 'kg');
export const toKg = (v) => (v == null ? v : U() === 'lb' ? v / LB : v);
export const fromKg = (v) => (v == null ? v : U() === 'lb' ? v * LB : v);
const INC_LB = { 0.5: 1, 1: 2.5, 1.25: 2.5, 2: 5, 2.5: 5, 5: 10, 10: 20 }, INC_KG = { 1: 0.5, 2.5: 1.25, 5: 2.5, 10: 5, 20: 10 };
export const incToLb = (i) => INC_LB[i] ?? (Math.max(1, Math.round((i * LB) / 2.5) * 2.5));
export const incToKg = (i) => INC_KG[i] ?? (Math.max(0.5, Math.round((i / LB) * 2) / 2));
/** Palier du catalogue (en kg) dans l'unité choisie. */
export const incU = (i) => (U() === 'lb' ? incToLb(i) : i);
/** v0.10.309 · une charge faite, à l'écran. En livres, une charge notée en kilos (100 kg) donnait « 220,46 lb » : la demi-livre la plus proche. Une charge tapée en livres reste telle quelle. */
export const ld = (w) => { const near = (x) => Math.abs(x * 4 - Math.round(x * 4)) < 0.004; return kg(U() === 'lb' && !near(w) && near(w / LB) ? Math.round(w * 2) / 2 : w); };
// v0.10.155 : un formateur gardé par langue et par options (toLocaleDateString en recrée un à chaque appel : 30 ms pour la courbe de poids sur 3 ans)
const DTF = new Map<string, Intl.DateTimeFormat>();
export const fmtDate = (k, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) => {
  // v0.10.231 : « 12 mars » d'une autre année se lisait comme cette année ; au-delà de 10 mois d'écart, l'année s'écrit
  if (opts.day && !opts.year && (opts.month === 'short' || opts.month === 'long') && /^\d{4}-\d{2}-\d{2}$/.test(String(k)) && !('year' in opts) && Math.abs(daysBetween(k, dk())) > 300) opts = { ...opts, year: 'numeric' };
  const key = LOC() + JSON.stringify(opts);
  let f = DTF.get(key);
  if (!f) { f = new Intl.DateTimeFormat(LOC(), opts); DTF.set(key, f); }
  const er = (x) => (getLang() !== 'en' && opts.day === 'numeric' && opts.month && +String(k).slice(8) === 1 ? x.replace(/(^|\s)1(?=\s)/, '$11er') : x);   // « 1er décembre »
  // date invalide : même texte qu'avant (« Invalid Date ») au lieu d'une erreur
  const d = fromKey(k);
  return isNaN(+d) ? d.toLocaleDateString(LOC(), opts) : er(f.format(d));
};
/** Le jour seul, dans une phrase : « du 1er au 14 déc. », « vendredi 1er ». */
export const dayN = (k) => (getLang() !== 'en' && +String(k).slice(8) === 1 ? '1er' : String(+String(k).slice(8)));
/** v0.10.309 · heures et minutes : « 1 h 05 » en français, « 1 h 5 min » en anglais (« 1 h 05 » n'y veut rien dire). */
export const hm = (m) => (getLang() === 'en' ? [m >= 60 ? `${Math.floor(m / 60)} h` : '', m % 60 || !m ? `${m % 60} min` : ''].filter(Boolean).join(' ') : `${Math.floor(m / 60)} h ${z2(m % 60)}`);
/** L'heure d'un moment : « 19:02 », « 7:02 PM ». */
export const clockT = (t) => new Date(t).toLocaleTimeString(LOC(), { hour: getLang() === 'en' ? 'numeric' : '2-digit', minute: '2-digit' });
/** « 94 % » en français, « 94% » en anglais. */
export const pct = (n) => (getLang() === 'en' ? `${n}%` : `${n} %`);
/** Durée parlante : « 55 min », « 1 h 05 ». */
export const fmtMin = (sec) => { const m = Math.max(1, Math.round((sec || 0) / 60)); return m >= 60 ? hm(m) : `${m} min`; };
export const fmtDur = (sec) => { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return h ? `${h}:${z2(m)}:${z2(s)}` : `${m}:${z2(s)}`; };

/* ---------------- Programme de départ : Push / Pull / Legs, surtout des machines ---------------- */

// name, séries, [reps min, reps actuelles, reps max], charge (kg, null = à choisir à la 1re séance), palier, repos (s), note
// Double progression : on monte les reps jusqu'au max de la fourchette, puis la charge (et on repart au min).
export const E = (name, sets, [min, reps, max], w, inc, rest, note = '') => ({ id: uid(), name, sets, min, reps, max, w, inc, rest, note, fails: 0 });

export function defaultLegs() {
  // Que des machines guidées : technique simple et sûre.
  return [
    E('Presse à cuisses', 3, [8, 10, 12], null, 5, 120, 'Pieds largeur d\'épaules, descends jusqu\'à plier les genoux à angle droit, puis pousse sans tendre les jambes à fond.'),
    E('Leg extension', 3, [10, 12, 15], null, 2.5, 75, 'Monte en contrôlant, marque 1 s en haut.'),
    E('Leg curl', 3, [10, 12, 15], null, 2.5, 75),
    E('Hip thrust machine', 3, [8, 10, 12], null, 5, 90, 'Si la machine n\'existe pas dans ta salle, passe l\'exercice.'),
    E('Mollets debout machine', 3, [12, 15, 20], null, 5, 60, 'Amplitude complète : étire bien en bas.'),
  ];
}

export function defaultTemplates() {
  const push = [
    E('Chest press', 3, [6, 8, 10], null, 2.5, 120),
    E('Chest press convergente', 3, [8, 10, 12], null, 2.5, 90),
    E('Élévations latérales poulie', 3, [12, 15, 20], null, 1, 60, 'Léger et sans douleur. Si ça tire dans l\'épaule : passe.'),
    E('Développé épaules machine', 3, [8, 10, 12], null, 2.5, 90),
    E('Extension triceps poulie', 3, [10, 12, 15], null, 2.5, 75),
    E('Extension triceps poulie nuque', 3, [10, 12, 15], null, 2.5, 75),
  ];
  const pull = [
    E('Tirage vertical', 3, [6, 8, 10], null, 2.5, 120),
    E('Rowing assis', 4, [8, 10, 12], null, 2.5, 90),
    E('Curl biceps haltère', 3, [8, 10, 12], null, 2, 75),
    E('Curl marteau', 3, [8, 10, 12], null, 2, 75),
    E('Face pull', 3, [12, 15, 20], null, 2.5, 60, 'Léger, focus posture.'),
    E('Crunch machine', 3, [10, 12, 15], null, 2.5, 60),
  ];
  const copy = (name, sets) => ({ ...[...push, ...pull].find((x) => x.name === name), id: uid(), sets, note: '' });
  return [
    { id: 'push', name: 'Push', rotation: true, exercises: push },
    { id: 'pull', name: 'Pull', rotation: true, exercises: pull },
    { id: 'legs', name: 'Legs', rotation: true, exercises: defaultLegs() },
    { id: 'secours', name: 'Upper complet', emergency: true, rotation: false, exercises: [
      copy('Chest press', 3), copy('Tirage vertical', 3), copy('Développé épaules machine', 2),
      copy('Rowing assis', 3), copy('Curl marteau', 2), copy('Extension triceps poulie', 2)] },
  ];
}

/* ---------------- Catalogue d'exercices ----------------
   groupe : [nom, reps min, reps visées, reps max, palier (kg), matériel, schéma, options]
   matériel : m machine ou poulie (salle) · b barre (salle) · d haltères (salle, maison) · w poids du corps (partout)
              g poids du corps sur agrès de salle (barre de traction, barres parallèles) · e élastique (maison, sans matériel)
   schéma : hpush pousser horizontal · vpush pousser vertical · hpull tirer horizontal · vpull tirer vertical
            squat · hinge (charnière de hanche) · lunge (fente) · iso (isolation) · core (gainage) · calf (mollets)
   options : 'bw' = sans charge (la progression se fait sur les reps). Sert à remplacer un exercice et à construire un programme. */
export const CATALOG = {
  'Pectoraux': [
    ['Chest press', 6, 8, 10, 2.5, 'm', 'hpush'], ['Chest press convergente', 8, 10, 12, 2.5, 'm', 'hpush'], ['Développé incliné machine', 8, 10, 12, 2.5, 'm', 'hpush'],
    ['Pec deck (butterfly)', 10, 12, 15, 2.5, 'm', 'iso'], ['Écarté poulie vis-à-vis', 10, 12, 15, 2.5, 'm', 'iso'],
    ['Développé couché barre', 5, 6, 8, 2.5, 'b', 'hpush'], ['Développé incliné barre', 6, 8, 10, 2.5, 'b', 'hpush'],
    ['Développé couché haltères', 6, 8, 10, 2, 'd', 'hpush'], ['Développé incliné haltères', 8, 10, 12, 2, 'd', 'hpush'], ['Écarté haltères', 10, 12, 15, 2, 'd', 'iso'],
    ['Pompes', 8, 12, 20, 0, 'w', 'hpush', 'bw'], ['Pompes surélevées (mains sur un support)', 8, 12, 20, 0, 'w', 'hpush', 'bw'], ['Pompes déclinées (pieds surélevés)', 6, 10, 15, 0, 'w', 'hpush', 'bw'],
    ['Pompes sur les genoux', 8, 12, 20, 0, 'w', 'hpush', 'bw'], ['Pompes contre un mur', 10, 15, 25, 0, 'w', 'hpush', 'bw'],
    ['Dips', 6, 8, 12, 0, 'g', 'hpush', 'bw'],
    ['Développé couché à la Smith machine', 6, 8, 10, 2.5, 'm', 'hpush'], ['Développé incliné à la Smith machine', 8, 10, 12, 2.5, 'm', 'hpush'],
  ],
  'Épaules': [
    ['Développé épaules machine', 8, 10, 12, 2.5, 'm', 'vpush'], ['Développé militaire haltères', 8, 10, 12, 2, 'd', 'vpush'], ['Développé militaire barre', 5, 6, 8, 2.5, 'b', 'vpush'], ['Développé Arnold', 8, 10, 12, 2, 'd', 'vpush'],
    ['Élévations latérales poulie', 12, 15, 20, 1, 'm', 'iso'], ['Élévations latérales machine', 12, 15, 20, 2.5, 'm', 'iso'], ['Élévations latérales haltères', 10, 12, 15, 1, 'd', 'iso'], ['Élévations frontales haltères', 10, 12, 15, 1, 'd', 'iso'],
    ['Élévations latérales élastique', 12, 15, 20, 0, 'e', 'iso', 'bw'], ['Développé épaules élastique', 10, 12, 15, 0, 'e', 'vpush', 'bw'],
    ['Pompes piquées mains surélevées', 6, 10, 15, 0, 'w', 'vpush', 'bw'], ['Pompes piquées', 6, 10, 15, 0, 'w', 'vpush', 'bw'], ['Pompes piquées pieds surélevés', 5, 8, 12, 0, 'w', 'vpush', 'bw'],
  ],
  'Triceps': [
    ['Extension triceps poulie', 10, 12, 15, 2.5, 'm', 'iso'], ['Extension triceps poulie nuque', 10, 12, 15, 2.5, 'm', 'iso'], ['Dips machine', 8, 10, 12, 5, 'm', 'iso'], ['Barre au front (EZ)', 8, 10, 12, 2.5, 'b', 'iso'],
    ['Extension triceps haltère nuque', 10, 12, 15, 2, 'd', 'iso'], ['Kickback haltère', 12, 15, 20, 1, 'd', 'iso'],
    ['Dips sur banc', 8, 12, 20, 0, 'w', 'iso', 'bw'], ['Pompes prise serrée', 8, 12, 15, 0, 'w', 'iso', 'bw'], ['Extension triceps élastique', 12, 15, 20, 0, 'e', 'iso', 'bw'],
    ['Extension triceps machine', 10, 12, 15, 2.5, 'm', 'iso'], ['Extension triceps poulie à la corde', 10, 12, 15, 2.5, 'm', 'iso'],
  ],
  'Dos (tirage vertical)': [
    ['Tirage vertical', 6, 8, 10, 2.5, 'm', 'vpull'], ['Tirage prise serrée', 8, 10, 12, 2.5, 'm', 'vpull'], ['Tractions assistées', 6, 8, 10, 5, 'm', 'vpull', 'bw'],
    ['Tractions', 4, 6, 10, 0, 'g', 'vpull', 'bw'], ['Tractions prise neutre', 4, 6, 10, 0, 'g', 'vpull', 'bw'],
    ['Pullover poulie haute', 10, 12, 15, 2.5, 'm', 'iso'], ['Pullover haltère', 10, 12, 15, 2, 'd', 'iso'], ['Tirage vertical élastique', 10, 12, 15, 0, 'e', 'vpull', 'bw'], ['Tirage allongé à la serviette', 10, 12, 15, 0, 'w', 'vpull', 'bw'],
    ['Tirage vertical machine', 8, 10, 12, 2.5, 'm', 'vpull'],
  ],
  'Dos (tirage horizontal)': [
    ['Rowing assis', 8, 10, 12, 2.5, 'm', 'hpull'], ['Rowing machine appui pectoral', 8, 10, 12, 2.5, 'm', 'hpull'], ['Rowing haltère un bras', 8, 10, 12, 2, 'd', 'hpull'], ['Rowing T-bar', 8, 10, 12, 2.5, 'b', 'hpull'],
    ['Rowing barre buste penché', 6, 8, 10, 2.5, 'b', 'hpull'], ['Rowing haltères buste penché', 8, 10, 12, 2, 'd', 'hpull'],
    ['Rowing inversé (sous une table ou une barre)', 6, 10, 15, 0, 'w', 'hpull', 'bw'], ['Rowing élastique', 10, 12, 15, 0, 'e', 'hpull', 'bw'], ['Rowing à la serviette (porte)', 8, 12, 15, 0, 'w', 'hpull', 'bw'],
    ['Rowing poulie basse un bras', 8, 10, 12, 2.5, 'm', 'hpull'], ['Shrugs haltères', 10, 12, 15, 2, 'd', 'iso'], ['Shrugs machine', 10, 12, 15, 5, 'm', 'iso'],
  ],
  'Arrière d\'épaule': [
    ['Face pull', 12, 15, 20, 2.5, 'm', 'iso'], ['Oiseau machine', 12, 15, 20, 2.5, 'm', 'iso'], ['Oiseau haltères', 12, 15, 20, 1, 'd', 'iso'], ['Face pull élastique', 12, 15, 20, 0, 'e', 'iso', 'bw'], ['Y-T-W allongé au sol', 8, 10, 12, 0, 'w', 'iso', 'bw'],
  ],
  'Biceps': [
    ['Curl biceps haltère', 8, 10, 12, 2, 'd', 'iso'], ['Curl marteau', 8, 10, 12, 2, 'd', 'iso'], ['Curl poulie', 10, 12, 15, 2.5, 'm', 'iso'], ['Curl pupitre machine', 8, 10, 12, 2.5, 'm', 'iso'],
    ['Curl barre EZ', 8, 10, 12, 2.5, 'b', 'iso'], ['Curl incliné haltères', 8, 10, 12, 2, 'd', 'iso'], ['Curl concentré', 10, 12, 15, 2, 'd', 'iso'],
    ['Curl élastique', 12, 15, 20, 0, 'e', 'iso', 'bw'], ['Curl serviette (le pied résiste)', 10, 12, 15, 0, 'w', 'iso', 'bw'], ['Tractions supination', 4, 6, 10, 0, 'g', 'vpull', 'bw'],
    ['Curl biceps machine', 10, 12, 15, 2.5, 'm', 'iso'],
  ],
  'Avant-bras': [], 'Cou': [],   // v0.10.318 : tout est dans js/library.ts
  'Abdos': [
    ['Crunch machine', 10, 12, 15, 2.5, 'm', 'core'], ['Crunch poulie', 10, 12, 15, 2.5, 'm', 'core'], ['Relevés de jambes', 10, 12, 15, 0, 'g', 'core', 'bw'],
    ['Crunch', 12, 15, 20, 0, 'w', 'core', 'bw'], ['Relevés de genoux allongé', 12, 15, 20, 0, 'w', 'core', 'bw'], ['Dead bug', 10, 12, 15, 0, 'w', 'core', 'bw'],
    ['Planche (secondes)', 30, 45, 60, 0, 'w', 'core', 'bw'], ['Gainage latéral (secondes)', 20, 30, 45, 0, 'w', 'core', 'bw'],
    ['Planche sur les genoux (secondes)', 20, 30, 45, 0, 'w', 'core', 'bw'], ['Gainage latéral sur les genoux (secondes)', 15, 20, 30, 0, 'w', 'core', 'bw'],
    // v0.9.58 · équilibre, proposé seulement à partir de 65 ans (OMS : exercices d'équilibre 3 fois par semaine, contre les chutes)
    ['Équilibre sur une jambe (secondes par jambe)', 15, 20, 30, 0, 'w', 'balance', 'bw'], ['Marche talon-pointe (pas)', 10, 15, 20, 0, 'w', 'balance', 'bw'],
    ['Rotation du buste machine', 10, 12, 15, 2.5, 'm', 'core'], ['Roulette abdominale', 6, 8, 12, 0, 'g', 'core', 'bw'], ['Crunch obliques', 12, 15, 20, 0, 'w', 'core', 'bw'],
  ],
  'Quadriceps': [
    ['Presse à cuisses', 8, 10, 12, 5, 'm', 'squat'], ['Hack squat machine', 8, 10, 12, 5, 'm', 'squat'], ['Leg extension', 10, 12, 15, 2.5, 'm', 'iso'],
    ['Squat barre', 5, 6, 8, 2.5, 'b', 'squat'], ['Front squat', 6, 8, 10, 2.5, 'b', 'squat'], ['Goblet squat', 8, 10, 12, 2, 'd', 'squat'],
    ['Fentes haltères', 8, 10, 12, 2, 'd', 'lunge'], ['Fentes bulgares', 8, 10, 12, 2, 'd', 'lunge'], ['Step-up haltères', 8, 10, 12, 2, 'd', 'lunge'],
    ['Squat poids du corps', 12, 15, 20, 0, 'w', 'squat', 'bw'], ['Squat sauté', 8, 10, 15, 0, 'w', 'squat', 'bw'], ['Fentes marchées (poids du corps)', 10, 12, 15, 0, 'w', 'lunge', 'bw'],
    ['Squat bulgare (poids du corps)', 8, 10, 15, 0, 'w', 'lunge', 'bw'], ['Pistol squat assisté', 4, 6, 10, 0, 'w', 'squat', 'bw'],
    ['Squat sur chaise (assis-debout)', 10, 12, 15, 0, 'w', 'squat', 'bw'], ['Fentes arrière avec appui', 8, 10, 12, 0, 'w', 'lunge', 'bw'],
    ['Squat à la Smith machine', 6, 8, 10, 2.5, 'm', 'squat'],
  ],
  'Ischios': [
    ['Leg curl', 10, 12, 15, 2.5, 'm', 'iso'], ['Leg curl assis', 10, 12, 15, 2.5, 'm', 'iso'],
    ['Soulevé de terre roumain haltères', 8, 10, 12, 2, 'd', 'hinge'], ['Soulevé de terre roumain barre', 6, 8, 10, 2.5, 'b', 'hinge'], ['Soulevé de terre', 4, 5, 6, 2.5, 'b', 'hinge'], ['Good morning barre', 8, 10, 12, 2.5, 'b', 'hinge'],
    ['Soulevé de terre roumain une jambe (poids du corps)', 8, 10, 12, 0, 'w', 'hinge', 'bw'], ['Nordic curl', 4, 6, 8, 0, 'w', 'iso', 'bw'],
    ['Good morning poids du corps', 12, 15, 20, 0, 'w', 'hinge', 'bw'],
    ['Extensions lombaires (banc à 45°)', 10, 12, 15, 0, 'g', 'iso', 'bw'], ['Leg curl allongé', 10, 12, 15, 2.5, 'm', 'iso'],
  ],
  'Fessiers': [
    ['Hip thrust machine', 8, 10, 12, 5, 'm', 'hinge'], ['Hip thrust barre', 8, 10, 12, 5, 'b', 'hinge'], ['Hip thrust haltère', 10, 12, 15, 2, 'd', 'hinge'],
    ['Abducteurs machine', 12, 15, 20, 5, 'm', 'iso'], ['Kickback poulie', 12, 15, 20, 2.5, 'm', 'iso'],
    ['Glute bridge', 12, 15, 20, 0, 'w', 'hinge', 'bw'], ['Pont fessier une jambe', 10, 12, 15, 0, 'w', 'hinge', 'bw'], ['Abductions élastique', 15, 20, 25, 0, 'e', 'iso', 'bw'],
    ['Kickback fessier machine', 10, 12, 15, 2.5, 'm', 'iso'], ['Adducteurs machine', 12, 15, 20, 5, 'm', 'iso'], ['Fentes arrière haltères', 8, 10, 12, 2, 'd', 'lunge'],
  ],
  'Mollets': [
    ['Mollets debout machine', 12, 15, 20, 5, 'm', 'calf'], ['Mollets à la presse', 12, 15, 20, 5, 'm', 'calf'], ['Mollets assis', 12, 15, 20, 5, 'm', 'calf'],
    ['Mollets debout haltères', 12, 15, 20, 2, 'd', 'calf'], ['Mollets debout (poids du corps)', 15, 20, 25, 0, 'w', 'calf', 'bw'], ['Mollets une jambe (poids du corps)', 12, 15, 20, 0, 'w', 'calf', 'bw'],
    ['Mollets à la Smith machine', 12, 15, 20, 5, 'm', 'calf'],
  ],
};
// v0.10.205 : la suite du catalogue (js/library.ts), après les exercices de base de chaque muscle
for (const [g, rows] of Object.entries(MORE)) CATALOG[g].push(...rows);
/** v0.10.318 · Exercices rangés ailleurs qui font aussi travailler la poigne : ils apparaissent avec les avant-bras (liste filtrée) et y comptent (js/stats.ts). */
export const ALSO: Record<string, string> = Object.fromEntries(['Marche du fermier haltères (secondes)', 'Marche du fermier kettlebells (secondes)', 'Marche valise haltère (secondes)', 'Marche valise kettlebell (secondes)', 'Suspension (secondes)'].map((n) => [n, 'Avant-bras']));
/** L'état de l'app. Déclaré avant load(), qui passe par catalogOf : lu trop tôt, il faisait prendre pour abîmée une sauvegarde avec un exercice au nom inconnu (v0.10.377 ; la version construite n'était pas touchée). */
export let S: State = undefined as any;
/** Index nom → ligne du catalogue (près de 290 exercices : on ne relit pas toute la liste à chaque appel). */
const CAT_IDX = new Map<string, { g: string; c: any[] }>();
for (const [g, list] of Object.entries<any>(CATALOG)) for (const c of list) if (!CAT_IDX.has(norm(c[0]))) CAT_IDX.set(norm(c[0]), { g, c });
/** Fiche catalogue d'un exercice (nom exact ou approché), ou null. */
export const catalogOf = (name) => {
  const hit = CAT_IDX.get(norm(name));
  if (hit) { const { g, c } = hit; return { g, name: c[0], min: c[1], reps: c[2], max: c[3], inc: c[4], equip: c[5], pattern: c[6], bw: c[7] === 'bw', lv: lvOf(c) }; }
  // v0.9.71 · exercice perso décrit par sa fiche (muscle, matériel, type)
  const x = own(S?.customEx, norm(name));
  return x && own(CATALOG, x.g) ? { g: x.g, name: x.name, min: 8, reps: 10, max: 12, inc: x.equip === 'd' ? 2 : 2.5, equip: x.equip, pattern: x.pattern, bw: x.equip === 'w', lv: 2, custom: true } : null;
};
/** v0.9.71 · schéma d'un exercice perso polyarticulaire, selon le muscle choisi. */
export const CUSTOM_PATTERN = { 'Pectoraux': 'hpush', 'Épaules': 'vpush', 'Dos (tirage vertical)': 'vpull', 'Dos (tirage horizontal)': 'hpull', 'Quadriceps': 'squat', 'Ischios': 'hinge', 'Fessiers': 'hinge', 'Mollets': 'calf', 'Abdos': 'core' };
export const CUSTOM_EQUIP = { m: 'Machine ou poulie', d: 'Haltères', b: 'Barre', w: 'Poids du corps', e: 'Élastique', c: 'Kettlebell' };
/** Nom court du matériel d'un exercice du catalogue (listes). */
/** v0.10.206 · Exercice tenu ou porté, compté en secondes (planche, marche du fermier) : ni tonnage, ni force estimée, ni record par reps. */
export const timed = (name) => /\(secondes/.test(String(name || ''));
/** v0.10.236 · charge « par main » ou un seul haltère ? Les deux ne se devinent pas au nom (« Curl biceps haltère » se fait à deux). */
const ONE_DB = /^(goblet squat|squat sumo haltère|hip thrust haltère|glute bridge haltère|fentes latérales haltère|développé un bras haltère|extension triceps haltère nuque|pullover haltère|rowing haltère un bras|flexion latérale haltère|marche valise|curl concentré|kickback haltère|mollets une jambe haltère|mollets debout haltères|soulevé de terre roumain une jambe haltère|rotations de l'avant-bras)/i;
export const dumbTxt = (name) => { const c = catalogOf(name); return c?.equip !== 'd' ? '' : ONE_DB.test(c.name) ? 'un seul haltère' : 'par haltère'; };
export const equipTxt = (e) => tr(e === 'm' ? 'Machine' : CUSTOM_EQUIP[e] || 'Agrès');
/** Matériel disponible selon le lieu d'entraînement (profil) : les codes du catalogue autorisés. */
export const EQUIP_SETS = { gym: 'mbdwgct', home: 'dwe', bw: 'we', none: 'w' };   // v0.9.59 : « none » = sans aucun matériel, pas même un élastique
/** v0.10.201 · Exercices aux haltères qui demandent en plus un banc (à la maison, on n'en a pas toujours). Les autres se font debout ou sur une chaise. */
export const BENCH = new Set<string>(['Développé couché haltères', 'Développé incliné haltères', 'Écarté haltères', 'Pullover haltère', 'Curl incliné haltères', ...Object.keys(LIB).filter((n) => LIB[n].k)]);
/** v0.10.205 · Exercices d'agrès faisables avec une simple barre de traction (« t » dans equipSet). */
export const PULLBAR = new Set<string>(['Tractions', 'Tractions prise neutre', 'Tractions supination', 'Relevés de jambes', ...Object.keys(LIB).filter((n) => LIB[n].t)]);
/** A-t-on un banc ? Les profils d'avant (« Haltères et banc » d'un bloc) le gardent. */
export const hasBench = (p) => (!p?.equip || p.equip === 'gym' ? true : p.bench != null ? !!p.bench : p.equip === 'home');
/** Un exercice est-il faisable avec ce matériel ? allow : la chaîne d'equipSet (« k » = banc). */
export const fits = (allow, name, equip) => (allow.includes(equip) || (PULLBAR.has(name) && allow.includes('t'))) && (!BENCH.has(name) || allow.includes('k'));
/** v0.10.205 · Ce que Stedy peut choisir toute seule (programme, remplacement d'office) : les exercices de base. Ceux de js/library.ts
    se choisissent à la main ; exception : les kettlebells quand on n'a pas d'haltères. */
const SOLO = new Set<string>([...MORE['Avant-bras'], ...MORE['Cou']].map((c) => c[0]));   // v0.10.318 : ces deux muscles n'ont que des exercices de js/library.ts, et aucun créneau du programme d'origine
export const autoPick = (c, allow) => !LIB[c[0]] || SOLO.has(c[0]) || (c[5] === 'c' && !allow.includes('d'))
  // v0.10.215 : une barre de traction chez soi : tractions avec l'élastique, sinon en négatif, plutôt que le tirage à la serviette
  || (allow.includes('t') && !allow.includes('g') && c[0] === (allow.includes('e') ? 'Tractions avec élastique' : 'Tractions négatives'));
/** v0.9.98 · Élastiques : un réglage à part (profile.bands). Par défaut oui à la maison et au poids du corps, non en salle et sans matériel. */
export const hasBands = (p) => (p?.bands != null ? !!p.bands : p?.equip === 'home' || p?.equip === 'bw');
/* v0.10.4 · Le matériel en deux temps : le lieu (salle, maison, poids du corps), puis ce qu'on a, en pastilles.
   Derrière, ça retombe sur les 4 cas que le programme connaît (profile.equip) + les élastiques (profile.bands).
   Prévu pour grandir : une pastille de plus le jour où le programme sait s'en servir (barre de traction, kettlebell…). */
export const PLACES = { gym: { name: 'Salle', sub: 'tout le matériel', icon: 'dumbbell' }, home: { name: 'Maison', sub: 'ton matériel', icon: 'home' }, bw: { name: 'Poids du corps', sub: 'le sol, une chaise', icon: 'steps' } };
export const placeOf = (p) => (p?.place && PLACES[p.place] ? p.place : !p?.equip || p.equip === 'gym' ? 'gym' : p.equip === 'home' ? 'home' : 'bw');
/** Les pastilles d'un lieu : [clé, nom]. */
export const haveChips = (place) => (place === 'gym' ? [['bands', 'Élastiques']] : place === 'home' ? [['db', 'Haltères'], ['bench', 'Banc'], ['kb', 'Kettlebell'], ['pbar', 'Barre de traction'], ['bands', 'Élastiques']] : [['bands', 'Élastique'], ['pbar', 'Barre de traction']]);
/** Lieu + ce qu'on a → { place, equip, bands }. */
export function equipFrom(place, db, bands, bench = false, kb = false, pbar = false) {
  if (place === 'gym') return { place, equip: 'gym', bands: !!bands, kb: false, pbar: false };
  if (place === 'home') return { place, equip: db ? 'home' : bands ? 'bw' : 'none', bands: !!bands, bench: !!bench, kb: !!kb, pbar: !!pbar };
  return { place, equip: bands ? 'bw' : 'none', bands: !!bands, kb: false, pbar: !!pbar };
}
/** Ce qu'on a coché (pour les pastilles). */
export const haveOf = (p) => ({ db: p?.equip === 'home', bench: hasBench(p), bands: hasBands(p), kb: !!p?.kb, pbar: !!p?.pbar });
/** Nouveau lieu : ce qu'on y a d'habitude (maison : haltères et élastiques, le banc se coche ; ailleurs : rien en plus). */
export const placeDefaults = (place) => equipFrom(place, place === 'home', place === 'home');
/** Ce qu'on a, après un appui sur une pastille. */
export function haveToggle(p, k) {
  const h = haveOf(p);
  h[k] = !h[k];
  return equipFrom(placeOf(p), h.db, h.bands, h.bench, h.kb, h.pbar);
}
/** La phrase sous le choix : ce que le programme va utiliser. */
export function equipNote(p) {
  const pl = placeOf(p), b = hasBands(p);
  if (pl === 'gym') return b ? 'Machines, poulies, barres et haltères. Les élastiques servent à remplacer une machine prise ou à ménager une zone.' : 'Machines, poulies, barres et haltères.';
  if (pl === 'home' && p?.equip !== 'home' && p?.kb) return b ? 'Le programme utilise ta kettlebell, ton poids du corps et tes élastiques.' : 'Le programme utilise ta kettlebell et ton poids du corps.';   // v0.10.215
  if (p?.equip === 'home' && !hasBench(p)) return b ? 'Le programme utilise tes haltères et tes élastiques, sans exercice sur banc.' : 'Le programme utilise tes haltères, sans exercice sur banc.';
  if (p?.equip === 'home') return b ? 'Le programme utilise tes haltères, ton banc et tes élastiques.' : 'Le programme utilise tes haltères et ton banc.';
  return b ? 'Le programme utilise ton poids du corps et un élastique de résistance.' : 'Rien à acheter : le sol, une chaise, une porte et une serviette.';
}
/** Le choix complet. compact : en ligne (Profil), sinon en grandes tuiles (démarrage). */
export function equipPickHTML(p, actPlace, actHave, compact = false) {
  const pl = placeOf(p), h = haveOf(p);
  const places = compact
    ? `<div class="seg mini portion-mode daily-seg eq-seg" role="radiogroup" aria-label="${tr('Où t\'entraînes-tu ?')}">${Object.entries<any>(PLACES).map(([k, v]) => `<button class="${pl === k ? 'on' : ''}" role="radio" aria-checked="${pl === k}" data-action="${actPlace}" data-v="${k}">${tr(v.name)}</button>`).join('')}</div>`
    : `<div class="eq-places" role="radiogroup" aria-label="${tr('Où t\'entraînes-tu ?')}">${Object.entries<any>(PLACES).map(([k, v]) => `<button class="eq-place ${pl === k ? 'on' : ''}" role="radio" aria-checked="${pl === k}" data-action="${actPlace}" data-v="${k}">${ic(v.icon)}<b>${tr(v.name)}</b></button>`).join('')}</div>`;
  return `<div class="eq-pick${compact ? ' compact' : ''}">
    ${compact ? '' : `<div class="eq-lab">${tr('Où t\'entraînes-tu ?')}</div>`}${places}
    <div class="eq-lab">${tr(pl === 'gym' ? 'En plus, si tu veux' : 'Ce que tu as')}</div>
    <div class="eq-have">${haveChips(pl).map(([k, n]) => `<button class="chip ${h[k] ? 'on' : ''}" aria-pressed="${!!h[k]}" data-action="${actHave}" data-k="${k}">${ic(h[k] ? 'check' : 'plus')}${tr(n)}</button>`).join('')}</div>
    <p class="eq-note">${tr(equipNote(p))}${pl !== 'gym' && ((p?.kb && p?.equip === 'home') || p?.pbar) ? ` ${tr('Le reste de ton matériel apparaît dans la liste des exercices.')}` : ''}</p></div>`;
}
/** Matériel permis. build : pour construire le programme ; en salle, les élastiques servent aux remplacements, pas au programme. */
export function equipSet(p, build = false) {
  const base = (EQUIP_SETS[p?.equip] || EQUIP_SETS.gym).replace('e', '') + (hasBench(p) ? 'k' : '') + (p?.equip && p.equip !== 'gym' ? (p.kb ? 'c' : '') + (p.pbar ? 't' : '') : '');   // k : banc (v0.10.201)
  return hasBands(p) && !(build && (p?.equip || 'gym') === 'gym') ? base + 'e' : base;
}

/* ---------- Difficulté des exercices ----------
   1 accessible (débutant, reprise) · 2 intermédiaire · 3 exigeant (force, technique ou équilibre).
   Par défaut : machines, poulies et élastiques 1 ; haltères 1 en isolation, 2 sinon ; barres 2 ; agrès de salle 3 ; poids du corps 2. */
export const LV = {
  'Pompes contre un mur': 1, 'Pompes surélevées (mains sur un support)': 1, 'Pompes sur les genoux': 1, 'Pompes': 2, 'Pompes déclinées (pieds surélevés)': 2, 'Good morning poids du corps': 1,
  'Pompes piquées mains surélevées': 2, 'Pompes piquées': 3, 'Pompes piquées pieds surélevés': 3, 'Pompes prise serrée': 2, 'Dips sur banc': 2,
  'Squat sur chaise (assis-debout)': 1, 'Squat poids du corps': 1, 'Fentes arrière avec appui': 1, 'Fentes marchées (poids du corps)': 2, 'Squat bulgare (poids du corps)': 2,
  'Squat sauté': 3, 'Pistol squat assisté': 3, 'Nordic curl': 3, 'Soulevé de terre roumain une jambe (poids du corps)': 2,
  'Glute bridge': 1, 'Pont fessier une jambe': 2, 'Mollets debout (poids du corps)': 1, 'Mollets une jambe (poids du corps)': 2,
  'Équilibre sur une jambe (secondes par jambe)': 1, 'Marche talon-pointe (pas)': 1,
  'Dead bug': 1, 'Relevés de genoux allongé': 1, 'Crunch': 1, 'Planche sur les genoux (secondes)': 1, 'Planche (secondes)': 1, 'Gainage latéral sur les genoux (secondes)': 1, 'Gainage latéral (secondes)': 2,
  'Rowing inversé (sous une table ou une barre)': 2,
  'Tirage allongé à la serviette': 1, 'Rowing à la serviette (porte)': 1, 'Y-T-W allongé au sol': 1, 'Curl serviette (le pied résiste)': 1,
  'Développé couché haltères': 1, 'Développé militaire haltères': 1, 'Rowing haltère un bras': 1, 'Goblet squat': 1, 'Step-up haltères': 1, 'Hip thrust haltère': 1,
  'Fentes haltères': 2, 'Fentes bulgares': 2, 'Soulevé de terre roumain haltères': 1, 'Développé Arnold': 2,
  'Front squat': 3, 'Soulevé de terre': 3, 'Good morning barre': 3, 'Développé militaire barre': 3, 'Relevés de jambes': 3,
  'Tractions assistées': 1, 'Dips machine': 1,
  // v0.9.68 : nouveaux exercices
  'Extensions lombaires (banc à 45°)': 1, 'Roulette abdominale': 3, 'Crunch obliques': 1, 'Fentes arrière haltères': 1,
  ...Object.fromEntries(Object.entries(LIB).map(([n, x]) => [n, x.lv])),   // v0.10.205
};
export const lvOf = (c) => LV[c[0]] ?? ({ m: 1, e: 1, b: 2, g: 3, w: 2 }[c[5]] ?? (c[6] === 'iso' || c[6] === 'calf' ? 1 : 2));
/* Articulations : sauts, appuis tête en bas, épaules en extension forcée, dos chargé en flexion. Écartés d'un programme
   à partir de 60 ans, et dès 45 ans pour un débutant ; restent possibles à la main (Remplacer, Profil). */
export const JOINT = new Set<any>(['Squat sauté', 'Pistol squat assisté', 'Nordic curl', 'Dips', 'Dips sur banc', 'Pompes piquées', 'Pompes piquées pieds surélevés',
  'Pompes déclinées (pieds surélevés)', 'Good morning barre', 'Soulevé de terre', 'Relevés de jambes', 'Barre au front (EZ)', 'Développé militaire barre', 'Front squat', 'Extension triceps haltère nuque', 'Roulette abdominale', ...Object.keys(LIB).filter((n) => LIB[n].j)]);
/** Difficulté maximale d'un profil, et s'il faut ménager les articulations. */
/** Ce que le programme peut demander, selon le niveau, l'âge et la corpulence (v0.9.58).
    - moins de 16 ans : exercices les plus simples, technique d'abord ; 16-17 ans : pas au-delà d'intermédiaire ;
    - 60 ans et plus : pas les exercices durs pour les articulations ; 75 ans et plus : les plus simples ;
    - IMC de 30 ou plus : pas de sauts ni d'appuis durs pour les articulations, poids du corps en version accessible. */
export function capacityOf(p) {
  const a = +p?.age || 0;
  let cap = { new: 1, mid: 2, adv: 3 }[p?.level] || 1;
  if (a && a < 16) cap = 1;   // v0.9.59 : à 16-17 ans, le niveau choisi ou atteint compte (seules les reps restent plus hautes)
  if (a >= 75) cap = 1; else if (a >= 60) cap = Math.min(cap, 2);
  const kg = +p?.weight || [...(S.weights || [])].sort((x, y) => x.date.localeCompare(y.date)).pop()?.kg || 0;
  const bmi = p?.height && kg ? kg / (p.height / 100) ** 2 : 0;
  const heavy = bmi >= 30;
  return { cap, gentle: a >= 60 || (a >= 45 && p?.level === 'new') || (a > 0 && a < 16) || heavy, young: a > 0 && a < 18, kid: a > 0 && a < 16, senior: a >= 65, heavy, bmi };
}

/* ---------- Variantes : du plus facile au plus dur, pour un même mouvement ----------
   En séance, « Plus facile » et « Plus dur » passent à la variante voisine que le matériel permet. */
export const CHAINS = [
  ['Pompes contre un mur', 'Pompes surélevées (mains sur un support)', 'Pompes sur les genoux', 'Pompes', 'Pompes déclinées (pieds surélevés)'],
  ['Développé épaules élastique', 'Pompes piquées mains surélevées', 'Pompes piquées', 'Pompes piquées pieds surélevés'],
  ['Squat sur chaise (assis-debout)', 'Squat poids du corps', 'Squat bulgare (poids du corps)', 'Pistol squat assisté'],
  ['Fentes arrière avec appui', 'Fentes marchées (poids du corps)'],
  ['Glute bridge', 'Pont fessier une jambe'],
  ['Good morning poids du corps', 'Soulevé de terre roumain une jambe (poids du corps)'],
  ['Rowing à la serviette (porte)', 'Rowing élastique', 'Rowing inversé (sous une table ou une barre)'],
  ['Tirage allongé à la serviette', 'Tirage vertical élastique', 'Tractions assistées', 'Tractions'],
  ['Dead bug', 'Relevés de genoux allongé', 'Relevés de jambes'],
  ['Planche sur les genoux (secondes)', 'Planche (secondes)'],
  ['Gainage latéral sur les genoux (secondes)', 'Gainage latéral (secondes)'],
  ['Mollets debout (poids du corps)', 'Mollets une jambe (poids du corps)'],
  ['Extension triceps élastique', 'Dips sur banc', 'Pompes prise serrée'],
  ['Chest press', 'Développé couché haltères', 'Développé couché barre'],
  ['Développé incliné machine', 'Développé incliné haltères', 'Développé incliné barre'],
  ['Développé épaules machine', 'Développé militaire haltères', 'Développé militaire barre'],
  ['Tirage vertical', 'Tractions'],
  ['Rowing machine appui pectoral', 'Rowing haltère un bras', 'Rowing barre buste penché'],
  ['Presse à cuisses', 'Goblet squat', 'Squat barre', 'Front squat'],
  ['Hip thrust haltère', 'Hip thrust barre'],
  ['Soulevé de terre roumain haltères', 'Soulevé de terre roumain barre', 'Soulevé de terre'],
  ['Step-up haltères', 'Fentes haltères', 'Fentes bulgares'],
  ['Dips machine', 'Dips'],
  ['Crunch', 'Crunch obliques'],
  ['Planche (secondes)', 'Roulette abdominale'],
  ['Leg curl', 'Leg curl assis', 'Leg curl allongé'],
];
/** Variante voisine (dir −1 plus facile, +1 plus dure) que le matériel du profil permet, ou null. */
export function variantOf(name, dir, equip = (typeof gearNow === 'function' ? gearNow().equip : 'gym')) {
  const pf: any = typeof gearNow === 'function' ? gearNow() : {}, allow = equipSet({ ...pf, equip, bands: pf.equip === equip ? pf.bands : undefined });
  for (const chain of CHAINS) {
    const i = chain.findIndex((n) => norm(n) === norm(name));
    if (i < 0) continue;
    for (let j = i + dir; j >= 0 && j < chain.length; j += dir) { const c = catalogOf(chain[j]); if (c && fits(allow, c.name, c.equip)) return c.name; }
    return null;
  }
  return null;
}
/* ---------- Anatomie ----------
   Une silhouette de face et une de dos. Chaque muscle est une forme fermée aux courbes lisses,
   construite à partir de repères anatomiques (épaule, coude, crête iliaque…) : la courbe passe par
   les repères, jamais dessinée à main levée. On ne décrit que la moitié gauche ; la droite est son
   reflet exact. Les formes sont posées l'une sur l'autre (le deltoïde recouvre le pectoral, comme
   en vrai) et chacune porte un liseré de la couleur de la peau : les séparations ont donc toutes la
   même épaisseur. Repère : 100 de large, axe du corps en x = 50, du sommet du crâne (y = 4) aux pieds (y = 213).
   Proportions : environ 8 têtes de haut, épaules à 3 largeurs de tête, coude à la taille, poignet à l'entrejambe. */
// c : couleur du groupe (variables --m-… de styles.css) · v : vue de l'icône · f, b : zones allumées de face et de dos
export const MUSCLES = {
  'Pectoraux': { c: 'pecs', v: 'f', f: ['chest'] },
  'Épaules': { c: 'delts', v: 'f', f: ['delt'] },
  'Triceps': { c: 'tri', v: 'b', b: ['tri'] },
  'Dos (tirage vertical)': { c: 'lats', v: 'b', b: ['lats'], f: ['lats'] },
  'Dos (tirage horizontal)': { c: 'back', v: 'b', b: ['traps', 'scap', 'lats'], f: ['traps'] },
  'Arrière d\'épaule': { c: 'rdelt', v: 'b', b: ['delt'] },
  'Biceps': { c: 'bi', v: 'f', f: ['bi'] },
  'Avant-bras': { c: 'fore', v: 'f', f: ['fore'], b: ['fore'] },
  'Cou': { c: 'neck', v: 'f', f: ['neck'], b: ['neck'] },
  'Abdos': { c: 'abs', v: 'f', f: ['abs', 'obl'], b: ['obl'] },
  'Quadriceps': { c: 'quads', v: 'f', f: ['quads'] },
  'Ischios': { c: 'hams', v: 'b', b: ['hams'] },
  'Fessiers': { c: 'glutes', v: 'b', b: ['glutes'] },
  'Mollets': { c: 'calves', v: 'b', b: ['calves', 'sol'], f: ['calves'] },
};
/** Couleur d'un groupe musculaire (valeur CSS : s'adapte au thème clair ou sombre). */
export const muscleColor = (group) => (MUSCLES[group] ? `var(--m-${MUSCLES[group].c})` : 'var(--faint)');

/** Courbe fermée et lisse passant par des repères « x,y ». Un repère suivi de « ! » est un angle vif.
    En chaque repère la tangente suit ses deux voisins ; les poignées valent un tiers du segment,
    ce qui donne des arcs réguliers, sans bosse ni boucle. */
export function smoothPath(spec) {
  const P = spec.trim().split(/\s+/).map((t) => { const c = t.endsWith('!'), [x, y] = (c ? t.slice(0, -1) : t).split(',').map(Number); return { x, y, c }; });
  const n = P.length, r = (v) => Math.round(v * 100) / 100;
  const tan = (i) => { const a = P[(i - 1 + n) % n], b = P[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return [(b.x - a.x) / l, (b.y - a.y) / l]; };
  let d = `M${P[0].x} ${P[0].y}`;
  for (let i = 0; i < n; i++) {
    const p = P[i], q = P[(i + 1) % n];
    if (p.c && q.c) { d += `L${q.x} ${q.y}`; continue; }
    const len = Math.hypot(q.x - p.x, q.y - p.y) / 3, chord = [(q.x - p.x) / (3 * len || 1), (q.y - p.y) / (3 * len || 1)];
    const [ax, ay] = p.c ? chord : tan(i), [bx, by] = q.c ? chord : tan(i + 1);
    d += `C${r(p.x + ax * len)} ${r(p.y + ay * len)} ${r(q.x - bx * len)} ${r(q.y - by * len)} ${q.x} ${q.y}`;
  }
  return d + 'Z';
}

/* Contours (moitié gauche) : tronc et jambe d'un seul trait, bras à part ; la tête est entière. */
export const SIL_HEAD = '50,4 44.2,6.2 41,12 41.2,19 43.2,25.5 46.6,29.6 50,30.8 53.4,29.6 56.8,25.5 58.8,19 59,12 55.8,6.2';
export const SIL_TORSO = '50,24! 44.3,24! 44.1,30.5 42.6,34.4 38,37.2 32,40.2 28,47! 30.3,57! 30.9,63 32.6,72 34.6,81 35.3,88 34.4,95 32.4,103 30.9,112 30.4,122 31.3,134 33.2,145 35,154 35.4,160 33.9,168 33.7,176 35,187 37.6,198.5 37.9,203 35.7,208 35.5,211.5 38,213.4 43.5,213.4 45.6,211 45.2,206 44.6,201 44.9,195 46.4,183 47,173 46.8,164 46.2,157 46.4,150 47.6,138 49,126 49.8,116! 50,115!';
export const SIL_ARM = '35,41! 30,39.4 25.6,41 22.6,45 21.6,51 22,58 21.6,65 20.9,73 20,80 19,86 17.9,93 17,101 16.2,108 15.7,113 14.5,118 14,124 14.6,130 16.4,133.6 18.6,132 20.2,126 20.9,119 21,113.5 22.6,106 24.6,97 26.4,89.5 27.7,83 29,75 30.1,66 30.5,60 30.3,57! 32,48!';
/* Muscles, dans l'ordre où ils se superposent. Chaque forme déborde du contour là où elle le touche
   (le contour la découpe) ; « arm » : formes du bras, découpées par le contour du bras. */
export const ARM_DELT = '34.5,41.5! 30,37.5 24.5,39 20.5,44.5 19.5,52 20,59 22.2,63.5 24.4,65.5! 27.2,60 29.6,54 31.6,48 33.4,43.6';
export const ARM_FORE = '17,80 22,82 28.5,81 28.4,88 26.6,97 24.6,106 22.6,113.2 21.6,114.6! 14.6,114! 14.2,108 15,101 15.9,93';
export const BODY_Z = {
  f: {
    body: {
      obl: '44,61! 37,63 31,60 28.6,62 29.8,72 31.8,81 32.8,88 31.8,95 30,101! 34.5,102 40.5,106.5 46.4,112!',
      lats: '29,56.5! 33,60.5 34.2,66 34,72 33,77.5! 30.5,73 28.8,64',
      add: '42,107! 50.6,107! 50.6,120 49.8,130 48.4,142 46.5,149!',
      abs: '50,58! 45.6,60 43.4,65 43.2,75 43.4,87 44.4,97 46.4,105 50,111.5!',
      traps: '44.5,30! 42,29.5 40.8,33.6 37,35.4 31,38.2 30,41.6! 36,41.2 41.5,40 46,39.4!',
      neck: '50,27! 44,27! 44.3,31 45,34.6 47.2,38.6 50,40!',
      chest: '50,40.6! 45.5,40.4 40,41.2 34,42.4 30,45 28.4,51 29,57 31.2,61 35.5,63.6 41,64.4 46.2,63.2 50,60.6!',
      quads: '29.5,100! 34.5,100.6 40,104.6 43.4,109.5 44.6,117 44.8,127 45.5,137 46.8,145 47.2,151 45.2,155 42,154 38.6,152.2 35.4,150.6 32,147.5 29.6,134 28.6,122 29,110',
      shin: '35.6,157.5 33.4,161 32.2,168 32,177 33.4,188 36.6,198.5! 39.2,199! 40.8,190 41.6,178 41.6,167 40.6,160.5 38.4,157.6',
      calves: '46.6,158.5 48.6,164 48.8,174 48,184 45.8,192! 44,186 43.4,176 43.6,166 44.6,160',
    },
    arm: { fore: ARM_FORE, bi: '31.5,56! 26,57 21,60 19.6,66 19,73 19.2,79 21.2,83.5 24.6,84.6! 27.4,81 29.6,75 31.4,66', delt: ARM_DELT },
    lines: 'M43.2 70.6Q46.5 69.7 50 70.6M43.2 79.6Q46.5 78.8 50 79.6M43.4 89Q46.6 88.3 50 89M35.6 104C36 120 37.6 138 38.8 149.6M41.6 110.5C42.8 124 42.6 138 41.2 153',
    armLines: 'M23.6 87Q20.6 98 18.4 112',
  },
  b: {
    body: {
      obl: '31,76! 47,76! 47,104! 31,104!',
      lats: '46.5,56! 38,56 31,54 28.6,58 29.2,66 31.2,75 33,83 38,90.5 43.2,96 46.6,98.6! 46,90 46.4,80 47.6,70',
      low: '50,66! 47.4,70 46,80 45,90 43.6,97 45.6,101.6 50,103.5!',
      scap: '33,44! 40,46 44.6,55 44,61 40,63.5 34,61 30.5,56.5 30.5,49',
      traps: '50,25! 42.6,25.5 42.6,30.5 41,33.4 37,35.4 31,38.2 30,41.5! 34,43.6 39.4,46.6 43.6,54 46.6,63 50,73.5!',
      neck: '50,24! 45.4,24! 45,28 45.8,31.6 47.6,35 50,37!',
      hams: '29,114! 50.6,114! 50.4,128 49,140 47.8,149 47.2,154.5 45.4,157.6 43.4,155.4 42,151.5 40.8,149.5 39.6,151.5 38.2,155.4 36.4,157.6 34.4,154.5 32,145 30,133',
      glutes: '50,99.5! 45,98 38.5,98.6 32.5,101.5 29.6,108 29.2,114 31.2,118.5 36.5,121.8 43.5,121.4 48.4,119 50.6,116!',
      sol: '32.5,176! 48.4,176! 47.2,186 45.4,195 43.4,202! 39.2,202! 36.6,195 33.8,186',
      calves: '35.4,160! 33.2,164 32.4,170 32.8,178 34.8,183 37.6,185.4 40.4,184 41.4,181.6 42.6,185 45,187.6 47.4,183.4 48.2,175 48,166 46.8,160! 41,158.6',
    },
    arm: { fore: ARM_FORE, tri: '31.5,56! 26,57 21,60 19.6,66 19,73 18,82 20.6,86 23.4,87.4 26.4,86 28.6,82 29.4,76 31.4,66', delt: ARM_DELT },
    lines: 'M40.4 123.5C40.2 132 40.4 141 40.8 148.2M41 160.5C41.4 168 41.6 175 41.4 181',
    armLines: 'M25.4 63C25 70 24.2 77 23.4 84M23.6 88.5Q20.6 98 18.4 112',
  },
};
export const BODY_MIRROR = 'matrix(-1 0 0 1 100 0)';
/** Les deux silhouettes, définies une seule fois dans la page ; chaque dessin y renvoie par <use>.
    La couleur d'une zone vient d'une variable CSS (--z-chest…) posée sur le dessin qui l'utilise. */
export function bodyDefs() {
  const zone = ([z, p]) => `<path d="${smoothPath(p)}" style="fill:var(--z-${z},var(--body));stroke:var(--body-skin);stroke-width:1.1;stroke-linejoin:round"/>`;
  const line = (d) => `<path d="${d}" style="fill:none;stroke:var(--body-skin);stroke-width:.9;stroke-linecap:round"/>`;
  const torso = smoothPath(SIL_TORSO), arm = smoothPath(SIL_ARM), skin = 'style="fill:var(--body-skin)"';
  const view = (v) => {
    const Z = BODY_Z[v];
    return `<g id="bd-${v}h"><path d="${torso}" ${skin}/><path d="${arm}" ${skin}/>
      <g clip-path="url(#bd-ct)">${Object.entries<any>(Z.body).map(zone).join('')}${line(Z.lines)}</g>
      <g clip-path="url(#bd-ca)">${Object.entries<any>(Z.arm).map(zone).join('')}${line(Z.armLines)}</g></g>
      <g id="bd-${v}"><rect x="49.4" y="24" width="1.2" height="90" ${skin}/><use href="#bd-${v}h"/><use href="#bd-${v}h" transform="${BODY_MIRROR}"/><path d="${smoothPath(SIL_HEAD)}" ${skin}/></g>`;
  };
  return `<svg id="body-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <clipPath id="bd-ct"><path d="${torso}"/></clipPath><clipPath id="bd-ca"><path d="${arm}"/></clipPath>${view('f')}${view('b')}</defs></svg>`;
}
export const BODY_VB = '11 1 78 215';
/** Silhouette d'une vue ; colors = { zone: couleur CSS } pour les zones à colorer (les autres restent neutres). */
export function bodySvg(view, colors = {}, viewBox = BODY_VB) {
  if (!document.getElementById?.('body-defs')?.id) document.body?.insertAdjacentHTML?.('afterbegin', bodyDefs());
  const style = Object.entries<any>(colors).map(([z, c]) => `--z-${z}:${c}`).join(';');
  return `<svg class="bodyfig" viewBox="${viewBox}" style="${style}" aria-hidden="true"><use href="#bd-${view}"/></svg>`;
}
/* Cadrage des petites icônes : on zoome sur la région du muscle pour qu'il reste lisible à 28 px. */
export const BADGE_CROP = { 'Pectoraux': '19 22 62 62', 'Épaules': '19 20 62 62', 'Triceps': '19 28 62 62', 'Biceps': '19 30 62 62', 'Avant-bras': '2 68 52 52', 'Cou': '28 8 44 44',
  'Dos (tirage vertical)': '17 30 66 66', 'Dos (tirage horizontal)': '17 24 66 66', 'Arrière d\'épaule': '19 20 62 62',
  'Abdos': '22 56 56 56', 'Quadriceps': '21 98 58 58', 'Ischios': '21 104 58 58', 'Fessiers': '21 84 58 58', 'Mollets': '24 146 52 52' };
export function muscleBadge(group, size = 30) {
  const m = MUSCLES[group];
  if (!m) return `<span class="mbadge none" style="width:${size}px;height:${size}px"><svg viewBox="0 0 24 24" aria-hidden="true"><g class="mb-ic">${IC.dumbbell}</g></svg></span>`;
  return `<span class="mbadge" style="width:${size}px;height:${size}px;--mc:${muscleColor(group)}" title="${esc(tr(group))}">${bodySvg(m.v, Object.fromEntries(m[m.v].map((z) => [z, 'var(--mc)'])), BADGE_CROP[group])}</span>`;
}

export const groupOf = (name) => CAT_IDX.get(norm(name))?.g || (own(CATALOG, own(S?.customEx, norm(name))?.g) ? S.customEx[norm(name)].g : null);
/** v0.10.318 · Le cou : léger, loin de l'échec. Rien n'y monte vite, et rien n'y invite à monter. */
export const neckEx = (name) => groupOf(name) === 'Cou';
/** Le plus longtemps qu'on fait tenir un exercice en secondes : 30 s pour le cou. */
export const holdMax = (name) => (neckEx(name) ? 30 : 120);

/* Modèles de séances, pour créer un programme en un geste. */
export const MODELS = {
  'Push': ['Chest press', 'Développé incliné machine', 'Développé épaules machine', 'Élévations latérales poulie', 'Extension triceps poulie', 'Extension triceps poulie nuque'],
  'Pull': ['Tirage vertical', 'Rowing assis', 'Face pull', 'Curl biceps haltère', 'Curl marteau', 'Crunch machine'],
  'Legs': ['Presse à cuisses', 'Leg extension', 'Leg curl', 'Hip thrust machine', 'Mollets debout machine'],
  'Upper (haut du corps)': ['Chest press', 'Tirage vertical', 'Développé épaules machine', 'Rowing assis', 'Curl biceps haltère', 'Extension triceps poulie'],
  'Lower (bas du corps)': ['Presse à cuisses', 'Leg curl', 'Leg extension', 'Hip thrust machine', 'Mollets debout machine', 'Crunch machine'],
  'Full body': ['Presse à cuisses', 'Chest press', 'Tirage vertical', 'Développé épaules machine', 'Leg curl', 'Crunch machine'],
  'Maison (haltères)': ['Goblet squat', 'Développé couché haltères', 'Rowing haltère un bras', 'Développé militaire haltères', 'Soulevé de terre roumain haltères', 'Curl biceps haltère'],
  'Poids du corps': ['Squat poids du corps', 'Pompes', 'Rowing inversé (sous une table ou une barre)', 'Fentes marchées (poids du corps)', 'Pompes piquées', 'Planche (secondes)'],
};
export const BIG = ['Pectoraux', 'Dos (tirage vertical)', 'Dos (tirage horizontal)', 'Quadriceps'];

/** Nouvel exercice de programme, avec les réglages connus (charge déjà utilisée, sinon catalogue). */
export function newExercise(name) {
  const st = exerciseSetup(name), g = groupOf(name);
  return { id: uid(), name, sets: g === 'Cou' ? 1 : 3, min: st.min, reps: st.reps, max: st.max, w: st.w, inc: st.inc, rest: BIG.includes(g) ? 120 : 75, note: typeof cueOf === 'function' ? cueOf(name) : '', fails: st.fails || 0, ...(st.bw ? { bw: true } : {}) };
}

/** v0.10.217 · Façons courantes de chercher un exercice : abréviations de salle et noms anglais (les alias de l'import, js/importcsv.ts). */
export const SEARCH: Record<string, string> = { dc: 'developpe couche', dm: 'developpe militaire', di: 'developpe incline', sdt: 'souleve de terre', rdl: 'souleve de terre roumain', ohp: 'developpe militaire', abdos: 'abdos', gainage: 'planche', ischio: 'ischios', fesses: 'fessiers', cuisses: 'quadriceps', pecs: 'pectoraux', trapezes: 'shrugs', 'avant-bras': 'fermier', poigne: 'poignets', nuque: 'cou', lombaires: 'lombaires' };
let ALIAS_N: [string, string][] | null = null;
export function searchNames(f: string): Set<string> {
  ALIAS_N ||= Object.entries(IMPORT_ALIAS).map(([k, v]) => [` ${k}`, norm(v)]);
  return f.length < 3 ? new Set() : new Set(ALIAS_N.filter(([k]) => k.includes(` ${f}`)).map(([, v]) => v));
}
/** Exercices faits le plus récemment (6 au plus), hors de ceux déjà dans la séance. */
export function recentEx(skip: Set<string>, n = 6): string[] {
  const out = new Map<string, string>();
  for (let i = S.sessions.length - 1; i >= 0 && i >= S.sessions.length - 40 && out.size < n; i--) for (const r of S.sessions[i].results || []) { const k = norm(r.name); if (out.size < n && r.outcome && r.outcome !== 'skip' && CAT_IDX.has(k) && !skip.has(k)) out.set(k, CAT_IDX.get(k).c[0]); }
  return [...out.values()];
}
/** Pour qui on choisit : le profil, ou le brouillon de la présentation (« J'ai déjà mon programme »). */
export const pickWho = () => (UI.pickFor === 'ob' && UI.obP ? UI.obP : profileOf());
export function exListHTML(q = '') {
  const look = UI.pickFor === 'browse';   // v0.10.213 : on consulte, on n'ajoute rien
  const f0 = fold(q).trim().replace(/\bavant ?-?(?=b)/, 'avant-'), f = f0, syn = own(SEARCH, f0), neck = f0 === 'cou' || syn === 'cou' || f0 === 'neck', who = pickWho(), shut = neckShut(who), okNeck = (c) => look || UI.pickFor === 'hist' || !neckNo(c[0], who), hit = (t) => { const x = fold(t); return x.includes(f0) || (!!syn && (syn === 'cou' ? x === syn : x.includes(syn))); }, alias = searchNames(f0), inTpl = new Set<any>(((look || UI.pickFor === 'off' ? [] : UI.pickFor === 'session' ? S.active?.items : UI.pickFor === 'hist' ? UI.hE?.items : UI.pickFor === 'ob' ? UI.obP?.mine?.[UI.obPick]?.ex : tplById(UI.editTpl)?.exercises) || []).map((x) => norm(x.name)));
  // v0.10.205 : filtres (muscle, matériel) et exercices perso dans leur groupe ; une recherche passe outre le muscle choisi
  const eq = UI.exE || '', allow = eq === 'mine' ? equipSet(UI.pickFor === 'ob' ? UI.obP : UI.pickFor === 'session' ? gearNow() : profileOf()) : '', mine = Object.values<any>(S.customEx || {});
  const okEq = (c) => !eq || (eq === 'mine' ? fits(allow, c[0], c[5]) : eq === 'w' ? 'wg'.includes(c[5]) : c[5] === eq);
  const row = ([n, , , , , e]) => { const has = inTpl.has(norm(n)), st = exerciseSetup(n);
    // v0.10.46 · à côté de chaque exercice, « Bien faire » : consignes et schéma avant de l'ajouter
    return `<div class="ex-pick-row"><button class="food-row ${has ? 'has' : ''}" data-action="${look ? 'ex-sheet' : 'x-pick'}" data-name="${esc(n)}">${demoSlot(n)}<span class="grow"><b>${esc(tr(n))}</b><br>
          <span class="small muted">${has ? tr('déjà dans la séance') : `${equipTxt(e)} · ${st.w ? `${kg(st.w)}\u00a0${U()}` : `<span class="nw">${st.min}-${st.max}\u00a0${/\(secondes/.test(n) ? 's' : /\(pas\)/.test(n) ? tr('pas') : 'reps'}</span>`}`}</span></span>${ic(has ? 'check' : look ? 'chevR' : UI.pickFor === 'xswap' ? 'swap' : 'plus')}</button>${look ? '' : `
          <button class="ex-peek" data-action="ex-peek" data-name="${esc(n)}" aria-label="${esc(tr('Bien faire : {x}', { x: tr(n) }))}">${ic('info')}</button>`}</div>`; };
  // v0.10.278 : ce qu'on vient d'ajouter reste à sa place dans « Récents », coché (la ligne partait : le deuxième appui tombait sur la suivante)
  const old = new Set([...inTpl].filter((n) => UI.pickFor != null || !(tplById(UI.editTpl)?.exercises || []).some((x) => UI.picked?.includes(x.id) && norm(x.name) === n)));
  const rec = !f && !UI.exG ? recentEx(old).map((n) => CAT_IDX.get(norm(n)).c).filter((c) => okEq(c) && okNeck(c)) : [];
  const recent = rec.length ? `<div class="ex-group"><div class="ex-group-head">${ic('history')}<b>${tr('Récents')}</b></div>${rec.map(row).join('')}</div>` : '';
  // v0.10.318 : « Avant-bras » montre aussi ce qui les fait porter ou s'accrocher ; « cou » passe devant « couché », et n'est pas proposé à qui ne doit pas le charger
  const also = (g) => UI.exG === 'Avant-bras' && !f && g !== UI.exG, G = Object.entries<any>(CATALOG).filter(([g]) => (f || !UI.exG || UI.exG === g || (also(g) && CATALOG[g].some((c) => ALSO[c[0]]))) && !(g === 'Cou' && shut));
  if (neck || UI.exG === 'Avant-bras') G.sort((a, b) => +(b[0] === (neck ? 'Cou' : UI.exG)) - +(a[0] === (neck ? 'Cou' : UI.exG)));
  const out = recent + (neck && shut ? `<p class="small muted">${tr(NECK_NO[shut])}</p>` : '') + G.map(([g, all]) => {
    const base = also(g) ? all.filter((c) => ALSO[c[0]]) : all, list = also(g) ? base : [...mine.filter((x) => x?.g === g && x.name && !CAT_IDX.has(norm(x.name))).map((x) => [x.name, 0, 0, 0, 0, x.equip]), ...base];
    const rows = list.filter((c) => okEq(c) && okNeck(c)).filter(([n]) => !f || alias.has(norm(n)) || hit(n) || hit(g) || hit(tr(n)) || hit(tr(g)));   // recherche aussi en anglais
    if (!rows.length) return '';
    return `<div class="ex-group"><div class="ex-group-head">${muscleBadge(g, 26)}<b>${tr(g)}</b></div>
      ${rows.map(row).join('')}</div>`;
  }).join('');
  // v0.10.343 : « Créer un exercice » finit la liste, là où l'on constate qu'il manque
  return `${out || `<p class="empty">${tr('Aucun exercice trouvé.')}</p>${eq || UI.exG ? `<button class="tinted block" data-action="ex-filt" data-k="0">${tr('Retirer les filtres')}</button>` : ''}`}<button class="plain block with-ic ex-own" data-action="cx-open">${ic('plus')}${tr('Créer un exercice')}${roomTag('custom')}</button>`;
}
export const shortGroup = (g) => g.replace(/ \(.*\)/, '').replace('Arrière d\'épaule', 'Arr. d\'épaule');
/** v0.10.205 · Filtres de la liste. v0.10.343 : les muscles, avec leur dessin ; le matériel s'ouvre d'un geste. */
export function exFiltersHTML() {
  const own = UI.pickFor === 'ob' ? UI.obP : profileOf(), chip = (k, v, l, cur) => `<button class="chip ${(cur || '') === v ? 'on' : ''}" aria-pressed="${(cur || '') === v}" data-action="ex-filt" data-k="${k}" data-v="${esc(v)}">${esc(tr(l))}</button>`;
  const eqs = [['', 'Tout'], ...(placeOf(own) !== 'gym' ? [['mine', 'Mon matériel']] : []), ['m', 'Machine'], ['d', 'Haltères'], ['b', 'Barre'], ['w', 'Poids du corps'], ['c', 'Kettlebell'], ['e', 'Élastique']];
  const mus = (g, l) => `<button class="ex-mu ${(UI.exG || '') === g ? 'on' : ''}" aria-pressed="${(UI.exG || '') === g}" data-action="ex-filt" data-k="exG" data-v="${esc(g)}">${g ? muscleBadge(g, 48) : `<i class="ex-all">${ic('dumbbell')}</i>`}<span>${esc(tr(l))}</span></button>`, eqN = eqs.find(([v]) => v === (UI.exE || ''))?.[1] || 'Tout';
  return `<div class="ex-filt ex-mus-f" role="group" aria-label="${tr('Muscle principal')}">${mus('', 'Tous')}${Object.keys(CATALOG).filter((g) => g !== 'Cou' || !neckShut(pickWho())).map((g) => mus(g, { 'Dos (tirage vertical)': 'Dos, tirages', 'Dos (tirage horizontal)': 'Dos, rowings' }[g] || shortGroup(g))).join('')}</div>
    <button class="plain ex-eq ${UI.exE ? 'on' : ''}" data-action="ex-eq" aria-expanded="${!!UI.exEq}">${tr('Matériel')}${tr(' :')} <b>${esc(tr(eqN))}</b>${ic('chevR', 'chev')}</button>
    ${UI.exEq ? `<div class="ex-eqs" role="group" aria-label="${tr('Matériel')}">${eqs.map(([v, l]) => chip('exE', v, l, UI.exE)).join('')}</div>` : ''}`;
}
export function openExPicker(keep = false) {
  // à la maison ou au poids du corps, la liste s'ouvre sur ce qu'on a
  if (!keep) { UI.exEq = false; UI.exG = ''; UI.exE = placeOf(UI.pickFor === 'ob' ? UI.obP : profileOf()) !== 'gym' ? 'mine' : ''; }
  $('#sheet-title').textContent = UI.pickFor === 'xswap' ? tr('Autre exercice') : tr(UI.pickFor === 'browse' ? 'Tous les exercices' : 'Ajouter un exercice');
  $('#sheet-body').innerHTML = `
    <input id="ex-q" enterkeyhint="search" aria-label="${tr('Rechercher un exercice')}" type="search" placeholder="${tr('Rechercher (presse, curl, dos…)')}" autocomplete="off">
    <div id="ex-filts">${exFiltersHTML()}</div>
    <div id="ex-list" class="food-list tall ex-flat">${exListHTML()}</div>
    ${(UI.pickFor == null && tplById(UI.editTpl)) || (UI.pickFor === 'ob' && UI.obMiss == null) ? `<button class="primary block" id="ex-done" data-action="sheet-close" style="margin-top:6px">${pickedTxt()}</button>` : ``}`;
  showSheet();
}
/** Bas de la liste, quand on compose une séance : combien d'exercices elle a. */
export const pickedTxt = () => { const n = (UI.pickFor === 'ob' ? UI.obP?.mine?.[UI.obPick]?.ex.length : tplById(UI.editTpl)?.exercises.length) || 0; return n ? tr(pl(n) ? 'Terminé · {n} exercices' : 'Terminé · {n} exercice', { n }) : tr('Fermer'); };

/** v0.9.71 · fiche « exercice perso » : nom, muscle, matériel, type ; il compte alors partout (séries par muscle, récupération, blessure). */
export function openCustomEx() {
  const c = UI.cx = UI.cx || { name: '', g: 'Pectoraux', equip: 'm', kind: 'comp' };
  const chip = (k, v, label) => `<button class="chip ${c[k] === v ? 'on' : ''}" data-action="cx-set" data-k="${k}" data-v="${esc(v)}">${esc(tr(label))}</button>`;
  $('#sheet-title').textContent = tr(c.edit ? 'Modifier ma fiche' : 'Exercice perso');
  $('#sheet-body').innerHTML = `
    <label class="ob-lab" for="cx-name">${tr('Nom')}</label>
    <input id="cx-name" type="text" maxlength="60" ${c.edit ? 'readonly' : ''} placeholder="${tr('Ex. : Presse à cuisses inclinée')}" value="${esc(c.name)}" autocomplete="off">
    <div class="ob-lab" style="margin-top:12px">${tr('Muscle principal')}</div>
    <div class="chips">${Object.keys(CATALOG).filter((g) => g !== 'Cou' || g === c.g || !neckShut()).map((g) => chip('g', g, g)).join('')}</div>
    <div class="ob-lab" style="margin-top:12px">${tr('Matériel')}</div>
    <div class="chips">${Object.entries(CUSTOM_EQUIP).map(([k, l]) => chip('equip', k, l)).join('')}</div>
    ${CUSTOM_PATTERN[c.g] ? `<div class="ob-lab" style="margin-top:12px">${tr('Type')}</div>
    <div class="chips">${chip('kind', 'comp', 'Plusieurs articulations (développé, rowing, squat…)')}${chip('kind', 'iso', 'Une seule (curl, extension…)')}</div>` : ''}
    <button class="primary block" data-action="cx-save" style="margin-top:16px">${tr(c.edit ? 'Enregistrer' : 'Ajouter')}</button>
    <button class="plain block" data-action="sheet-close" style="margin-top:6px">${tr('Annuler')}</button>`;
  showSheet();
}
/** Enregistre la fiche ; rend le nom de l'exercice, ou null si le nom manque. */
export function saveCustomEx() {
  if (!UI.cx) return null;   // fiche déjà enregistrée : un 2e appui la réécrivait sans muscle ni matériel
  const c = UI.cx, f = $('#cx-name')?.value, name = String(typeof f === 'string' ? f : c.name ?? '').trim().replace(/\s+/g, ' ').slice(0, 60);
  if (!name) return null;
  if (catalogOf(name) && !catalogOf(name).custom) return catalogOf(name).name;   // déjà au catalogue : on garde sa fiche
  S.customEx = S.customEx || {};
  S.customEx[norm(name)] = { name, g: c.g, equip: c.equip, pattern: c.kind === 'iso' || !CUSTOM_PATTERN[c.g] ? 'iso' : CUSTOM_PATTERN[c.g] };
  UI.cx = null;
  return name;
}

/** Réglages connus pour un exercice (programme actuel, sinon catalogue). */
export function exerciseSetup(name) {
  const known = S.templates.flatMap((t) => t.exercises).find((x) => norm(x.name) === norm(name)) || own(S.library, norm(name));
  if (known) return { w: known.w, reps: known.reps, min: known.min, max: known.max, inc: known.inc, fails: known.fails || 0, bw: !!known.bw || !!catalogOf(name)?.bw };
  const c = catalogOf(name);
  return c ? { w: null, min: c.min, reps: c.reps, max: c.max, inc: incU(c.inc || 2.5), fails: 0, bw: c.bw } : { w: null, min: 8, reps: 10, max: 12, inc: incU(2.5), fails: 0 };
}

/**
 * Stagnation : aucune meilleure performance sur les 4 dernières séances de l'exercice.
 * Performance = charge × (1 + reps / 30) : monte si la charge OU les reps montent.
 */
export const stagnation = (name, all = false) => once((all ? 'stagA|' : 'stag|') + name, () => stagnationN(name, all));   // all : remontée après un allègement comprise (semaine légère)
function stagnationN(name, all) {
  // v0.10.246 : enceinte ou après une naissance, c'est l'app qui garde les charges : ce n'est pas stagner, et ces séances ne comptent pas ensuite
  const cy: any = S.cycle || {}, mam = typeof mamaQuiet === 'function' && mamaQuiet(); if (mam || neckEx(name)) return null;   // v0.10.318 : le cou s'arrête exprès à 30 s, ce n'est pas stagner
  const held = (d) => ['preg', 'post'].some((m) => cy[m]?.since && d >= cy[m].since && (!cy[m].until || d <= cy[m].until)) || (cy.post?.birth && d >= cy.post.birth && d < addDays(cy.post.birth, 84));
  // v0.9.70 : par date ; une baisse voulue (reprise, décharge, retour de maladie) remet le compteur à zéro,
  // et les séances douces ou courtes ne comptent pas ; les séries notées font foi quand elles existent
  const ss = once('ssort', () => [...S.sessions].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))), nn = norm(name);
  const cut = ss.reduce((k, s, i) => (s.back || s.deload || s.recov ? i : k), -1);
  // v0.9.89 : « Alléger et repartir » remet aussi le compteur de cet exercice à zéro (sinon la carte revient à chaque séance)
  const reset = [own(S.stuckReset, norm(name)) || '', offDays(dk(), name).pop() || ''].sort().pop();   // v0.10.318 : charge notée sans l'app : on repart de là
  const own2 = RM ? new Set(sessOf(name)) : null, res = ss.slice(cut + 1).filter((s) => (!own2 || own2.has(s)) && !s.soft && !s.short && s.date > reset && !held(s.date)).flatMap((s) => s.results.filter((r) => norm(r.name) === nn && r.outcome !== 'skip' && r.next !== 'part'));   // v0.10.239 : une séance raccourcie n'est pas une stagnation
  if (res.length < 5) return null;
  // v0.10.246 : la charge vient de monter, ou les séances suivaient un cycle : « Tu stagnes » sous « +2,5 kg » se contredisait
  if (res[res.length - 1].next === 'weight' || res.slice(-4).some((r) => r.pz)) return null;
  // v0.10.309 : l'app vient d'alléger (16 → 13 reps) et chaque séance remonte d'une rep : « Tu stagnes » sous « une rep de plus aujourd'hui » se contredisait. Au prochain raté, la carte revient
  const lst = res[res.length - 1]; if (!all && (lst.next === 'deload' || (['reps', 'own'].includes(lst.next) && lst.outcome !== 'fail' && res.slice(-4).some((r) => r.next === 'deload')))) return null;
  // v0.10.315 : charge tenue par la personne (sans Stedy+, ou progression manuelle) et réussie : personne n'a essayé plus lourd, ce n'est pas un blocage. Deux ratés sur quatre, si
  const mine4 = res.slice(-4).filter((r) => r.outcome !== 'fail'); if (mine4.length > 2 && (res.slice(-8).some((r) => r.next === 'own') || mine4.every((r) => r.next === 'manual' || r.next === 'hold'))) return null;
  // assistance (charge négative, ex. tractions assistées) : moins d'assistance = mieux, et plus de reps = mieux aussi
  // v0.10.234 : dès qu'il y a eu de l'assistance, la même échelle jusqu'à zéro (sinon « tu stagnes » le jour où on s'en passe enfin)
  const aid = res.some((r) => r.w < 0), sc = (w, reps) => (aid ? (U() === 'lb' ? 220 : 100) + w : w || 1) * (1 + reps / 30);
  const score = (r) => {
    if (r.log?.length) return Math.max(...r.log.map((l) => sc((l.w ?? r.w) || 0, l.l != null ? Math.min(l.l, l.r) : l.reps || 0)));
    const reps = r.outcome === 'fail' || r.outcome === 'easy' ? (r.actual ?? r.reps) : r.reps; return sc(r.w || 0, reps);
  };
  const before = Math.max(...res.slice(0, -4).map(score));
  const recent = Math.max(...res.slice(-4).map(score));
  // v0.10.228 : après une montée de charge, les reps repartent du bas et l'ancienne force estimée n'est pas encore rattrapée : quatre réussites qui montent, ce n'est pas stagner
  const L4 = res.slice(-4); if (L4.every((r) => r.outcome === 'done' || r.outcome === 'easy') && L4.every((r, i) => !i || score(r) >= score(L4[i - 1]) - 1e-9) && score(L4[3]) > score(L4[0]) + 1e-9) return null;
  return recent <= before + 1e-9 ? { since: 4 } : null;
}

/** v0.9.70 · change l'objectif de séances par semaine sans réécrire le passé : l'ancien objectif reste celui
    des semaines déjà commencées avant (perWeekLog : [{ until: dernier jour, n }], du plus ancien au plus récent). */
export function setPerWeek(n) {
  const old = +S.settings.perWeek || 3, nv = Math.min(7, Math.max(1, Math.round(+n) || 1));
  if (old === nv) return;
  const until = addDays(weekStart(dk()), -1), log = S.settings.perWeekLog || (S.settings.perWeekLog = []);
  // v0.10.171 : les sports notés comptent aussi comme passé (sinon l'objectif changé rejugeait les semaines d'avant)
  if ((S.sessions.some((s) => s.date <= until) || Object.keys(S.activities || {}).some((d) => d <= until && (S.activities[d] || []).length)) && !(log.length && log[log.length - 1].until >= until)) log.push({ until, n: old });
  S.settings.perWeek = nv;
}
/** v0.9.88 · change l'objectif de calories sans rejuger le passé : les jours d'avant gardent l'objectif d'alors
    (kcalLog : [{ until: dernier jour, kcal }], du plus ancien au plus récent). */
export function setKcal(v) {
  const old = +S.settings.kcal || 2000, nv = Math.max(800, Math.round(+v) || old);
  S.settings.kcalSince = dk();
  if (old === nv) return;
  const until = addDays(dk(), -1), log = S.settings.kcalLog || (S.settings.kcalLog = []);
  if (Object.keys(S.meals || {}).some((d) => d <= until) || Object.keys(S.food || {}).some((d) => d <= until)) {
    if (log.length && log[log.length - 1].until >= until) log[log.length - 1] = { until, kcal: log[log.length - 1].kcal };   // déjà changé aujourd'hui : la veille garde l'objectif d'hier
    else log.push({ until, kcal: old });
    if (log.length > 60) log.splice(0, log.length - 60);
  }
  S.settings.kcal = nv;
}
// v0.10.274 · le journal ne parle que du passé : aujourd'hui et la suite suivent l'objectif actuel, même si une ligne est datée du futur (horloge en avance, vol vers l'ouest)
export const kcalBaseAt = (d) => +((d < dk() && (S.settings.kcalLog || []).find((e) => e.until >= d)?.kcal) || S.settings.kcal) || 2000;
/** Objectif de la semaine qui commence le jour ws. */
export const perWeekAt = (ws) => Math.min(7, Math.max(1, +((ws < weekStart(dk()) && (S.settings.perWeekLog || []).find((e) => e.until >= ws)?.n) || S.settings.perWeek) || 3));

export function defaults() {
  return {
    settings: {
      // v0.9.71 : valeurs neutres si on passe la présentation (repère de 2 000 kcal, aucun objectif de poids inventé, 3 séances)
      name: '', perWeek: 3, sound: true, voice: true, notif: false, theme: 'auto', fx: true,
      kcal: 2000, protein: 100, kcalSince: dk(), seasonStart: dk(),
      plan: [],   // rempli à la présentation, ou au premier objectif de poids
    },
    templates: defaultTemplates(),
    sessions: [],   // { id, tplId, name, date, duration, results:[{ name, sets, reps, w, outcome, actual, next, record, kp?: la hausse a attendu (js/session.ts, doneLast) }], cardio?: { track, stage, feel, kcal, km, mod, vig, up } }
    active: null,   // séance en cours
    weights: [],
    food: {},       // { 'AAAA-MM-JJ': 'ok' | 'mid' | 'no' } : calories atteintes ?
    lastBackup: null,
    library: {},    // progression des exercices hors programme (remplacements)
    off: [],        // entraînements faits sans l'app (offapp.ts) : { id, d, at, x: [{ name, inc, bw, p }] }, jamais comptés comme des séances
    meals: {},      // { 'AAAA-MM-JJ': [{ id, name, kcal, p, slot, pl }] } (pl : le repas dans ce moment)
    measures: [],   // { date, arm, chest, waist, thigh, hips, calf } en cm, une fois par mois environ
    activities: {}, // { 'AAAA-MM-JJ': [{ id, sport, name, min, int, kcal, own }] } : sports en plus du programme
    social: { pid: uid(), challenges: [], friends: [] },   // défis et résumés d'amis reçus par lien (voir social.ts)
    // menu : menu de la semaine (menu.ts). Absent tant qu'il n'y en a pas : une valeur vide ici passerait pour un choix et effacerait celui du compte à la première synchro
    cycle: { on: false },   // cycle menstruel (voir cycle.ts) : { on, mode, len, plen, periods: [{ s, e }], log: { 'AAAA-MM-JJ': { flow, sym, en } } }
    onboarded: false,
  };
}

/** Complète les anciennes données (versions précédentes de l'app). */
/* v0.9.68 · noms simplifiés : ceux venus d'un programme personnel (anglais de machine, précisions inutiles).
   Programme, historique, séance en cours, charges connues, réglages de machine, type de barre et défis suivent ;
   un nom ancien reçu d'un ami (résumé, défi) est lu avec le nouveau nom. */
export const RENAMED = {
  'Chest press (prise horizontale)': 'Chest press', 'Converging chest press': 'Chest press convergente',
  'Cable lateral raise': 'Élévations latérales poulie', 'Dumbbell lateral raise': 'Élévations latérales haltères',
  'Machine shoulder press': 'Développé épaules machine', 'Cable pushdown': 'Extension triceps poulie', 'Overhead cable extension': 'Extension triceps poulie nuque',
  'Lat pulldown': 'Tirage vertical', 'Abdominal machine': 'Crunch machine', 'Mollets (machine)': 'Mollets debout machine',
  'Oiseau machine (reverse pec deck)': 'Oiseau machine', 'Dips (barres parallèles)': 'Dips', 'Tractions supination (chin-up)': 'Tractions supination',
  'Pompes piquées (pike push-up)': 'Pompes piquées',
};
const RENAMED_N = Object.fromEntries(Object.entries(RENAMED).map(([a, b]) => [norm(a), b]));
/** Nom actuel d'un exercice (un ancien nom est traduit, sans tenir compte des majuscules). */
/** v0.9.69 · à remettre à zéro quand un exercice en remplace un autre en séance : charge d'avant, cycle, technique… */
export const SWAP_RESET = { up0: undefined, kp: undefined, hw: undefined, rest0: undefined, firstW: undefined, gap: undefined, gapF: undefined, limit: undefined, tech: undefined, ss: undefined, prog: undefined, base: undefined, back: undefined, bk: undefined, hs: undefined, pre: undefined, pz: undefined, prir: undefined, br: undefined, pw: undefined };   // v0.10.108 : pre aussi (sinon l'exercice remplaçant « rattrapait » la charge de l'ancien)
export const exName = (n) => (typeof n === 'string' && own(RENAMED_N, norm(n))) || n;
function renameExercises(d) {
  const fix = (o) => { if (!o) return; if (o.name) o.name = exName(o.name); if (o.orig) o.orig = exName(o.orig); };
  for (const t of d.templates || []) for (const x of t.exercises || []) fix(x);
  for (const s of d.sessions || []) for (const r of s.results || []) fix(r);
  for (const it of [...(d.active?.items || []), ...(Array.isArray(d.active?.src) ? d.active.src : [])]) fix(it);
  for (const e of Array.isArray(d.off) ? d.off : []) for (const x of e.x || []) fix(x);
  const rekey = (o) => { if (!o || typeof o !== 'object') return; for (const k of Object.keys(o)) { const nk = norm(exName(k)); if (nk !== k) { if (!(nk in o)) o[nk] = o[k]; delete o[k]; } } };
  rekey(d.library); rekey(d.exMemo); rekey(d.settings?.bars);
  for (const c of d.social?.challenges || []) if (c.x) c.x = exName(c.x);
}
export function migrate(d) {
  for (const t of d.templates) {
    if (!Array.isArray(t.exercises)) t.exercises = [];   // séance cardio : un parcours, pas d'exercices
    if (t.id === 'legs' && !t.exercises.length && !t.cardio) t.exercises = defaultLegs();
    for (const x of t.exercises) {
      if (!Number.isFinite(x.reps)) x.reps = 10;   // v0.10.184 : exercice importé sans reps (fourchette NaN sinon)
      if (x.min == null) x.min = Math.max(1, x.reps - 2);
      if (x.max == null) x.max = x.reps + 2;
      if (x.fails == null) x.fails = 0;
      if (x.bw == null && catalogOf(x.name)?.bw) x.bw = true;   // exercices au poids du corps : pas de charge à choisir
    }
  }
  if (!d.settings.goal) d.settings.goal = 'muscle';   // les anciens profils étaient tous en prise de masse
  renameExercises(d);
  // v0.9.39 : la machine de tractions assistées compte en assistance (négatif) : la progression la fait baisser vers 0
  if (!d.settings.assistMig) {
    const isA = (n) => norm(n || '') === norm('Tractions assistées'), flip = (o) => { if (o && isA(o.name) && o.w > 0) o.w = -o.w; };
    for (const t of d.templates || []) for (const x of t.exercises || []) { flip(x); if (isA(x.name)) x.bw = true; }
    for (const s of d.sessions || []) for (const r of s.results || []) { flip(r); for (const l of (isA(r.name) && r.log) || []) if (l.w > 0) l.w = -l.w; }
    const lib = d.library?.[norm('Tractions assistées')]; if (lib) { if (lib.w > 0) lib.w = -lib.w; lib.bw = true; }
    d.settings.assistMig = true;
  }
  return d;
}

/* Copie de secours : une fois par jour, avant la première sauvegarde, l'état de la veille est recopié
   à part (KEY.bak). Si la donnée principale devient illisible (écriture coupée, batterie à plat),
   l'app repart de cette copie au lieu de tout perdre. */
export const BAK = KEY + '.bak', BAK_DAY = KEY + '.bakday';
export function readStore(k) {
  try { const d = JSON.parse(localStorage.getItem(k)); return d && typeof d === 'object' ? d : null; } catch (e) { return null; }
}
export let RESTORED = false;
/** v0.9.69 · la donnée principale était lisible mais inutilisable : on ne la recopie surtout pas dans la copie de secours. */
let LOAD_FAILED = false;
/** v0.10.88 · langue du téléphone : 'fr' si le français vient en tête de ses langues, sinon 'en'. */
export function phoneLang(langs = (typeof navigator !== 'undefined' && (navigator.languages?.length ? navigator.languages : [navigator.language])) || []) {
  return /^fr\b/i.test(String(langs[0] || 'fr')) ? 'fr' : 'en';
}
/** Rien d'enregistré sur ce téléphone (ni données, ni copie de secours) : vraie première ouverture. */
export function phoneLangFresh() { try { return !localStorage.getItem(KEY) && !localStorage.getItem(BAK); } catch (e) { return true; } }   // v0.10.289 : mémoire refusée = rien d'enregistré non plus (un téléphone en anglais restait en français)
/** v0.10.289 · '' quand tout s'enregistre ; 'full' : mémoire pleine ; 'off' : le navigateur refuse. L'accueil le dit tant que ça dure (js/home.ts › storeCard). */
export let NOSTORE: '' | 'full' | 'off' = '';
let toldFull = 0;
const whyNoStore = () => { try { return localStorage.length === 0 ? 'off' : 'full'; } catch (e) { return 'off'; } };
const storeIs = (v: '' | 'full' | 'off') => { if (v === NOSTORE) return; NOSTORE = v; try { globalThis.dispatchEvent?.(new Event('forme:store')); } catch (e) { /* hors navigateur */ } };
/** v0.10.184 · copie de la donnée abîmée : si la mémoire est pleine, on libère d'abord les copies de moindre valeur (jamais la copie de secours, lue juste après) */
const keepCorrupt = (raw) => { for (const drop of [null, KEY + '.avant', KEY + '.base']) { try { if (drop) localStorage.removeItem(drop); localStorage.setItem(KEY + '.corrupt', raw); return; } catch (e) { /* encore pleine */ } } };
export function load() {
  LOAD_FAILED = false;
  try { localStorage.getItem(KEY); } catch (e) { NOSTORE = 'off'; }
  for (const k of [KEY, BAK]) {
    const d = readStore(k);
    if (!d) {
      // v0.10.107 · écriture coupée (JSON illisible) : gardée à part comme une donnée abîmée, et jamais recopiée en copie de secours
      if (k === KEY) { let raw = null; try { raw = localStorage.getItem(KEY); } catch (e) { /* rien */ } if (raw) { LOAD_FAILED = true; keepCorrupt(raw); } }
      continue;
    }
    // v0.10.233 : on repart de la copie de la veille : la base de synchro, elle, date d'aujourd'hui. Elle ferait effacer du compte ce qui a été noté depuis
    try { const st = hydrate(d); if (k === BAK) { RESTORED = true; try { localStorage.removeItem(KEY + '.base'); } catch (e2) { /* rien */ } } return st; }
    catch (e) {
      // gardée à part pour pouvoir la récupérer, puis on essaie la copie de secours (avant v0.9.69 : départ à zéro, et la copie était écrasée)
      if (k === KEY) { LOAD_FAILED = true; let raw = null; try { raw = localStorage.getItem(KEY); } catch (e2) { /* rien */ } if (raw) keepCorrupt(raw); }
    }
  }
  if (LOAD_FAILED) try { localStorage.removeItem(KEY + '.base'); } catch (e) { /* rien */ }
  return defaults();
}
/** Données lues (téléphone, fichier ou sauvegarde en ligne) → état complet, aux formats de cette version. */
/** v0.9.72 · données lues (téléphone, sauvegarde importée, compte) remises d'aplomb avant usage : les listes sont des listes,
    une séance a une date et des résultats, une pesée a une date et un poids, les réglages chiffrés sont des nombres.
    Ce qui ne peut pas servir est écarté plutôt que de faire planter l'app. */
/** v0.10.143 · un fichier de sauvegarde peut venir de n'importe qui : les nombres restent des nombres, les identifiants des
    identifiants simples, les valeurs de liste des valeurs connues. Sinon un texte (« "><img onerror=…> ») finissait dans la page.
    Une valeur saine n'est jamais modifiée ; seul ce qui ne se lit pas comme prévu est remplacé ou retiré. */
function deepClean(out) {
  const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  const N = (o, keys, defs = {}) => {
    if (!obj(o)) return o;
    let c = null;
    for (const k of keys) {
      const v = o[k];
      if (v == null || (typeof v === 'number' && Number.isFinite(v))) continue;
      const n = typeof v === 'string' && v.trim() !== '' ? +v : typeof v === 'boolean' ? NaN : NaN;
      c ||= { ...o };
      if (Number.isFinite(n)) c[k] = n; else if (k in defs) c[k] = defs[k]; else delete c[k];
    }
    return c || o;
  };
  const okId = (v) => (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && /^[\w-]{1,64}$/.test(v));
  const ID = (o, k = 'id') => (obj(o) && o[k] != null && !okId(o[k]) ? { ...o, [k]: uid() } : o);
  const LOG = (l) => N(l, ['reps', 'w', 'l', 'r', 'rir']);
  const EX = ['sets', 'min', 'reps', 'max', 'w', 'inc', 'rest', 'fails', 'pre', 'base', 'back', 'setsDone', 'warmDone', 'actual'];
  const EXD = { sets: 3, reps: 10, rest: 90, inc: 2.5, fails: 0 };
  const item = (x) => { if (!obj(x)) return x; x = ID(N(x, EX, EXD)); return Array.isArray(x.log) ? { ...x, log: x.log.map(LOG) } : x; };
  out.templates = out.templates.map((t) => { t = ID(t); return Array.isArray(t.exercises) ? { ...t, exercises: t.exercises.map(item) } : t; });
  out.sessions = out.sessions.map((x) => {
    x = ID(N(x, ['duration', 'end', 'start', 'kept']));
    if (Array.isArray(x.results)) x = { ...x, results: x.results.map((r) => { r = N(r, ['sets', 'reps', 'w', 'actual', 'min', 'max', 'kp']); return obj(r) && Array.isArray(r.log) ? { ...r, log: r.log.map(LOG) } : r; }) };
    // v0.10.184 : « full » (séance cardio allée au bout) est un booléen : passé dans N, il était effacé à chaque chargement (« arrêtée avant la fin » partout)
    if (obj(x.cardio)) { x = { ...x, cardio: N(x.cardio, ['kcal', 'km', 'n', 'mod', 'vig', 'stage']) }; if (x.cardio.full != null && typeof x.cardio.full !== 'boolean') { const { full, ...c } = x.cardio; x = { ...x, cardio: c }; } }
    return x;
  });
  if (obj(out.active)) { out.active = N(out.active, ['start']); if (Array.isArray(out.active.items)) out.active = { ...out.active, items: out.active.items.map(item) }; if (out.active.src !== undefined) { const { src, ...a } = out.active; out.active = Array.isArray(src) ? { ...a, src: src.filter(obj).map(item) } : a; } }
  const MEAL = ['kcal', 'p', 'c', 'f', 'q', 'g', 'bk', 'bp', 'bc', 'bf'];
  if (obj(out.meals)) { const m = {}; for (const [k, L] of Object.entries<any>(out.meals)) m[k] = Array.isArray(L) ? L.map((x) => { x = ID(N(x, MEAL)); if (obj(x) && x.u != null && x.u !== 'g' && x.u !== 'ml') x = (({ u, ...y }) => y)(x); if (obj(x) && x.m != null && x.m !== 'q' && x.m !== 'g') x = (({ m: _, ...y }) => y)(x); if (obj(x) && x.pl != null && !(typeof x.pl === 'string' && /^[\w-]{1,24}$/.test(x.pl))) x = (({ pl, ...y }) => y)(x); return x; }) : L; out.meals = m; }
  if (obj(out.activities)) { const m = {}; for (const [k, L] of Object.entries<any>(out.activities)) m[k] = Array.isArray(L) ? L.map((x) => ID(N(x, ['kcal', 'min', 'km']))) : L; out.activities = m; }
  if (Array.isArray(out.goals)) out.goals = out.goals.map(ID);
  if (out.skills !== undefined) {   // v0.10.230 : défis solo (js/skills.ts)
    const n = (v, a, b, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d), D = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v), seen = new Set<string>();
    out.skills = (Array.isArray(out.skills) ? out.skills : []).filter((r) => r && typeof r === 'object' && typeof r.id === 'string' && !seen.has(r.id) && seen.add(r.id) && D(r.at)).map((r) => ({ id: r.id, at: r.at, k: Math.round(n(r.k, 0, 9, 0)), m: r.m == null ? null : n(r.m, 1, 600, null), n: Math.round(n(r.n, 0, 99, 0)), adj: n(r.adj, 0.6, 1.4, 1), aim: Math.round(n(r.aim, 1, 600, 10)), ...(D(r.last) ? { last: r.last } : {}), ...(D(r.done) ? { done: r.done } : {}), hist: (Array.isArray(r.hist) ? r.hist : []).filter((h) => h && D(h.id) && typeof h.v === 'number').map((h) => ({ id: h.id, k: Math.round(n(h.k, 0, 9, 0)), v: n(h.v, 0, 600, 0) })).slice(-60) }));
  }
  if (Array.isArray(out.recipes)) out.recipes = out.recipes.map(ID);
  if (Array.isArray(out.shop)) out.shop = out.shop.map((x) => { x = ID(N(x, ['g'])); return obj(x) && x.u != null && x.u !== 'g' && x.u !== 'ml' ? (({ u, ...y }) => y)(x) : x; });
  if (obj(out.mob)) { const m = {}; for (const [k, L] of Object.entries<any>(out.mob)) m[k] = Array.isArray(L) ? L.map((x) => ID(N(x, ['min']))) : L; out.mob = m; }
  if (obj(out.food)) { const f = {}; for (const [k, v] of Object.entries(out.food)) if (v === 'ok' || v === 'mid' || v === 'no') f[k] = v; out.food = f; }
  if (obj(out.social)) {
    const so = { ...out.social };
    if (Array.isArray(so.friends)) so.friends = so.friends.map((f) => ID(ID(N(f, ['m28', 'ws', 'total', 'rec', 'bd'])), 'pid'));
    if (Array.isArray(so.challenges)) so.challenges = so.challenges.map((c) => ID(N(c, ['g'])));
    if (so.meetOk != null) so.meetOk = obj(so.meetOk) ? Object.fromEntries(Object.entries(so.meetOk).filter(([, v]) => typeof v === 'string' && v.length < 12).slice(0, 40)) : {};   // rendez-vous acceptés par message (meet.ts)
    if (so.duos != null) so.duos = obj(so.duos) ? Object.fromEntries(Object.entries(so.duos).filter(([, v]) => typeof v === 'string' && v.length < 40).slice(0, 200)) : {};   // séries à deux (duo.ts)
    out.social = so;
  }
  if (obj(out.settings) && obj(out.settings.gear)) {
    const g = {};
    for (const [u, v] of Object.entries<any>(out.settings.gear)) {
      if (!obj(v)) continue;
      let x = N(v, ['bar']);
      if (obj(x.db)) x = { ...x, db: N(x.db, ['step', 'max']) };
      if (x.plates != null) x = { ...x, plates: Array.isArray(x.plates) ? x.plates.map(Number).filter((n) => Number.isFinite(n) && n > 0) : [] };
      g[u] = x;
    }
    out.settings = { ...out.settings, gear: g };
  }
}
export function sanitize(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('données illisibles');
  const day = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  // une liste principale remplacée par autre chose : donnée abîmée (load() reprend alors la copie de secours)
  for (const k of ['sessions', 'templates', 'weights']) if (d[k] !== undefined && !Array.isArray(d[k])) throw new Error(`données abîmées : ${k}`);
  const out = { ...d };
  // v0.10.127 · un élément abîmé (null, texte…) à l'intérieur d'une séance ne fait plus planter un écran entier ;
  // seuls les éléments illisibles partent, tout ce qui se lit reste tel quel
  const fine = (r) => (!Array.isArray(r.log) ? (r.log === undefined ? r : (({ log, ...x }) => x)(r)) : r.log.every(obj) ? r : { ...r, log: r.log.filter(obj) });
  out.sessions = (Array.isArray(d.sessions) ? d.sessions : []).filter((s) => obj(s) && day(s.date)).map((s) => (Array.isArray(s.results) ? (s.results.every((r) => obj(r) && (r.log === undefined || (Array.isArray(r.log) && r.log.every(obj)))) ? s : { ...s, results: s.results.filter(obj).map(fine) }) : { ...s, results: [] }));
  out.templates = (Array.isArray(d.templates) ? d.templates : []).filter(obj).map((t) => (typeof t.name === 'string' ? t : { ...t, name: String(t.name ?? '') || 'Séance' })).map((t) => (Array.isArray(t.exercises) ? (t.exercises.every(obj) ? t : { ...t, exercises: t.exercises.filter(obj) }) : { ...t, exercises: [] }));   // v0.10.107 : un exercice abîmé (null, texte) est retiré seul, au lieu de faire rejeter toute la sauvegarde
  // v0.10.185 : une pesée écrite en texte avec une virgule (« 80,5 », fichier retouché ou d'un autre outil) est relue au lieu d'être jetée
  out.weights = (Array.isArray(d.weights) ? d.weights : []).filter((w) => obj(w) && day(w.date) && (numText(w.kg) ?? 0) > 0).map((w) => (typeof w.kg === 'number' ? w : { ...w, kg: numText(w.kg) }));
  // v0.10.140 · données de santé sorties des parties synchronisées : séance « retour de maladie » → décharge (même effet),
  // pause de série « pour maladie » → marque gardée dans care (local seulement)
  if (out.sessions.some((s) => s.recov)) out.sessions = out.sessions.map((s) => (s.recov ? (({ recov, ...x }) => ({ ...x, deload: true }))(s) : s));
  if (obj(d.settings) && Array.isArray(d.settings.rankPauses) && d.settings.rankPauses.some((p) => p?.care)) {
    const open = d.settings.rankPauses.find((p) => p?.care && !p.e);
    out.settings = { ...d.settings, rankPauses: d.settings.rankPauses.map((p) => (p?.care ? (({ care, ...x }) => x)(p) : p)) };
    if (open && day(open.s)) out.care = { ...(obj(d.care) ? d.care : {}), pauseS: open.s };
  }
  if (d.settings != null && !obj(d.settings)) out.settings = {};
  if (obj(out.settings)) {
    const st = { ...out.settings };
    for (const k of ['perWeek', 'kcal', 'protein']) if (st[k] != null && !Number.isFinite(+st[k])) delete st[k]; else if (st[k] != null) st[k] = +st[k];
    if (st.kcalOwn !== undefined && !/^\d{4}-\d\d-\d\d$/.test(String(st.kcalOwn))) delete st.kcalOwn;
    if (st.plan !== undefined && !Array.isArray(st.plan)) delete st.plan;   // v0.10.128 : null aussi
    // v0.10.166 : prénom, langue, thème, unité… qui ne sont pas du texte → valeur par défaut (un prénom abîmé bloquait tous les onglets)
    for (const k of ['name', 'lang', 'theme', 'unit', 'goal', 'kcalSince', 'seasonStart']) if (st[k] != null && typeof st[k] !== 'string') delete st[k];
    if (st.plus !== undefined) { const p = st.plus; if (!obj(p) || typeof p.on !== 'boolean') delete st.plus; else st.plus = { on: p.on, plan: p.plan === 'month' ? 'month' : 'year', since: /^\d{4}-\d\d-\d\d$/.test(p.since) ? p.since : '', at: Number.isFinite(+p.at) ? +p.at : 0, ...(day(p.trial) && p.trial >= '2026-01-01' && dk(fromKey(p.trial)) === p.trial ? { trial: p.trial } : {}) }; }   // v0.10.311 ; trial : v0.10.315
    if (st.skin !== undefined && !(typeof st.skin === 'string' && /^[a-z0-9:,_-]{0,40}$/.test(st.skin))) delete st.skin;   // v0.10.326 : thème de couleurs
    if (st.plusFree !== undefined && !(day(st.plusFree) && dk(fromKey(st.plusFree)) === st.plusFree)) delete st.plusFree;
    // v0.10.318 : alléger au retour
    if (st.easeBack !== undefined && st.easeBack !== false) delete st.easeBack;
    if (st.backPick !== undefined && !(typeof st.backPick === 'string' && /^(full|less|light):\d{4}-\d\d-\d\d$/.test(st.backPick))) delete st.backPick;
    if (st.plusSeen !== undefined && !['soon', 'end'].includes(st.plusSeen)) delete st.plusSeen;
    if (st.plusPop !== undefined) { const p = st.plusPop, ok = (d) => day(d) && dk(fromKey(d)) === d; if (!obj(p)) delete st.plusPop; else st.plusPop = { ...(ok(p.hi) ? { hi: p.hi } : {}), ...(ok(p.end) ? { end: p.end } : {}), ...(ok(p.me) ? { me: p.me } : {}), ...(Array.isArray(p.up) ? { up: [...new Set(p.up.filter(ok))].sort().slice(-24) } : {}) }; }
    { const F: any = obj(st.profile) ? st.profile.focus : undefined; if (F !== undefined && !(obj(F) && typeof F.id === 'string' && [F.t, F.keep].every((l) => l === undefined || (Array.isArray(l) && l.every((x) => typeof x === 'string'))))) { st.profile = { ...st.profile }; delete st.profile.focus; } }   // v0.10.318
    if (st.plusGift !== undefined && !(day(st.plusGift) && dk(fromKey(st.plusGift)) === st.plusGift && st.plusGift <= addDays(dk(), 7))) delete st.plusGift;   // très loin dans le futur : l'horloge était fausse
    if (st.spendGift !== undefined && st.spendGift !== 'seen' && !(day(st.spendGift) && dk(fromKey(st.spendGift)) === st.spendGift && st.spendGift <= addDays(dk(), 7))) delete st.spendGift;
    if (st.spendFrom !== undefined && !day(st.spendFrom)) delete st.spendFrom;
    if (st.prevProg !== undefined && !(obj(st.prevProg) && Array.isArray(st.prevProg.ids) && st.prevProg.ids.every((x) => typeof x === 'string'))) delete st.prevProg;
    if (st.badgesWon !== undefined) { if (!Array.isArray(st.badgesWon)) delete st.badgesWon; else if (!st.badgesWon.every((b) => typeof b === 'string')) st.badgesWon = st.badgesWon.filter((b) => typeof b === 'string'); }
    // v0.10.184 : journaux des objectifs et pauses du rang : une liste d'objets, sinon l'accueil plantait (« .find is not a function »)
    for (const k of ['kcalLog', 'perWeekLog', 'rankPauses']) if (st[k] !== undefined && !Array.isArray(st[k])) delete st[k]; else if (st[k]) st[k] = st[k].filter(obj);
    out.settings = st;
  }
  for (const k of ['food', 'library', 'meals', 'activities', 'customEx', 'mob', 'water']) if (d[k] != null && !obj(d[k])) delete out[k];
  // v0.10.127 · repas et activités par jour : une liste d'objets ; pesées de plan et mesures : des objets datés
  const num = (v) => (Number.isFinite(+v) && v !== '' && v !== null && typeof v !== 'object' ? +v : 0);
  const dayList = (m, fix) => { const o = {}; let ch = false; for (const [k, v] of Object.entries(m)) { if (!Array.isArray(v)) { ch = true; continue; } const l = v.filter(obj).map(fix); if (l.length !== v.length || l.some((x, i) => x !== v[i])) ch = true; o[k] = l; } return ch ? o : m; };
  if (obj(out.meals)) out.meals = dayList(out.meals, (m) => (typeof m.kcal === 'number' && Number.isFinite(m.kcal) && typeof m.p === 'number' && Number.isFinite(m.p) && typeof m.name === 'string' ? m : { ...m, name: typeof m.name === 'string' ? m.name : String(m.name ?? ''), kcal: num(m.kcal), p: num(m.p) }));
  if (obj(out.activities)) out.activities = dayList(out.activities, (a) => {
    // v0.10.216 : nom, durée, dépense et distance lisibles (une activité correcte n'est pas touchée)
    const bad = ['min', 'kcal', 'km'].filter((k) => (k !== 'km' || a[k] !== undefined) && !Number.isFinite(a[k]));
    if (!bad.length && (a.name === undefined || typeof a.name === 'string')) return a;
    const b = { ...a }; for (const k of bad) b[k] = num(a[k]); if (b.name !== undefined && typeof b.name !== 'string') b.name = 'Sport';   // pas de SPORT ici : sanitize tourne au chargement, avant sa définition
    return b;
  });
  if (obj(out.water)) { const w = {}; for (const [k, v] of Object.entries(out.water)) if (day(k) && num(v) > 0) w[k] = Math.min(15000, Math.round(num(v))); out.water = w; }
  // v0.10.214 · sortie libre en cours : complète, sinon oubliée
  if (out.outing != null) { const o = out.outing, r = o?.run; out.outing = obj(o) && obj(r) && ['walk', 'run', 'bike'].includes(o.act) && num(r.t0) > 0 && num(r.t0) <= Date.now() ? { act: o.act, km: Math.max(0, num(o.km)), seen: num(o.seen), laps: (Array.isArray(o.laps) ? o.laps : []).map(num).filter((x) => x > 0), run: { t0: num(r.t0), paused: Math.max(0, num(r.paused)), pause: r.pause ? num(r.pause) || null : null } } : null; }
  if (out.sessions.some((x) => x.note !== undefined && typeof x.note !== 'string')) out.sessions = out.sessions.map((x) => (typeof x.note === 'string' || x.note === undefined ? x : (({ note, ...y }) => y)(x)));
  // v0.10.209 · recettes et courses : des listes d'objets, ingrédients [nom, nombres…]
  if (out.goals !== undefined) out.goals = (Array.isArray(out.goals) ? out.goals : []).filter((g) => obj(g) && typeof g.x === 'string' && num(g.r) > 0 && day(g.at) && !isNaN(+fromKey(g.at))).map((g) => ({ id: typeof g.id === 'string' && g.id ? g.id : uid(), x: g.x, w: Math.min(1000, Math.max(0, num(g.w))), r: Math.min(600, Math.max(1, Math.round(num(g.r)))), at: g.at, s0: num(g.s0), ...(day(g.done) ? { done: g.done } : {}) }));
  // v0.10.318 · entraînements notés sans l'app : une date, des noms et des nombres ; le reste s'oublie
  if (out.off !== undefined) {
    const fin = (v, a, b) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : undefined), seen = new Set<string>();
    const vals = (o) => { const n: any = {}; if (obj(o)) { for (const k of ['w', 'pre']) if (fin(o[k], -500, 1000) != null) n[k] = fin(o[k], -500, 1000); for (const k of ['reps', 'min', 'max', 'fails']) if (fin(o[k], 0, 900) != null) n[k] = Math.round(fin(o[k], 0, 900)); if (o.limit) n.limit = true; } return n; };
    const place = (p) => (obj(p) && obj(p.now) && (p.lib || (typeof p.t === 'string' && typeof p.i === 'string')) ? { ...(p.lib ? { lib: 1 } : { t: p.t.slice(0, 64), i: p.i.slice(0, 64) }), ...(obj(p.was) ? { was: vals(p.was) } : {}), now: vals(p.now) } : null);
    out.off = (Array.isArray(out.off) ? out.off : []).filter((e) => obj(e) && day(e.d) && !isNaN(+fromKey(e.d)) && typeof e.id === 'string' && /^[\w-]{1,64}$/.test(e.id) && !seen.has(e.id) && seen.add(e.id)).slice(-200)
      .map((e) => ({ id: e.id, d: e.d, at: fin(e.at, 0, 1e14) ?? 0, x: (Array.isArray(e.x) ? e.x : []).filter((x) => obj(x) && typeof x.name === 'string' && x.name && Array.isArray(x.p)).map((x) => ({ name: x.name.slice(0, 80), inc: fin(x.inc, 0.1, 100) ?? 2.5, ...(x.bw ? { bw: true } : {}), ...(x.rep ? { rep: true } : {}), ...(fin(x.at, 0, 1e14) != null ? { at: fin(x.at, 0, 1e14) } : {}), p: x.p.map(place).filter(Boolean) })).filter((x) => x.p.length) }));
  }
  // v0.10.238 · crans des machines
  if (out.steps !== undefined) { const o = {}; if (obj(out.steps)) for (const [k, p] of Object.entries<any>(out.steps)) if (obj(p)) { const l = Array.isArray(p.l) ? [...new Set(p.l.map(num).filter((v) => v > 0 && v <= 1000))].sort((a: any, b: any) => a - b).slice(0, 60) : null, s = num(p.s); o[k] = l?.length ? { l } : s >= 0.25 && s <= 100 ? { s, ...(num(p.o) > 0 && num(p.o) <= 1000 ? { o: num(p.o) } : {}) } : {}; } out.steps = o; }
  // v0.10.237 · codes-barres retenus et repas types : des nombres bornés et des textes, rien d'autre
  if (out.scans !== undefined || out.mealSets !== undefined) {
    const fin = (v, max = 1e4) => Math.min(max, Math.max(0, num(v))), food = (x) => ({ n: String(x.n).slice(0, 80), k: fin(x.k), p: fin(x.p, 1000), ...(x.c != null ? { c: fin(x.c, 1000), f: fin(x.f, 1000) } : {}), ...(num(x.g) > 0 ? { g: fin(x.g, 3000), u: x.u === 'ml' ? 'ml' : 'g' } : {}), ...(num(x.q) > 0 ? { q: Math.min(100, num(x.q)) } : {}), ...(x.m === 'g' || x.m === 'q' ? { m: x.m } : {}), ...(x.pu ? { pu: 1 } : {}) });
    if (out.scans !== undefined) { const o = {}; if (obj(out.scans)) for (const [k, x] of Object.entries<any>(out.scans)) if (/^\d{8,14}$/.test(k) && obj(x) && typeof x.n === 'string') o[k] = { ...food(x), g: fin(x.g, 3000), at: num(x.at), ...(x.own ? { own: true } : {}) }; out.scans = o; }
    if (out.mealSets !== undefined) out.mealSets = (Array.isArray(out.mealSets) ? out.mealSets : []).filter((s) => obj(s) && typeof s.name === 'string' && Array.isArray(s.items)).map((s) => ({ id: typeof s.id === 'string' && /^[\w-]{1,64}$/.test(s.id) ? s.id : uid(), name: s.name.slice(0, 40), slot: ['Petit-déj', 'Déjeuner', 'Collation', 'Dîner'].includes(s.slot) ? s.slot : 'Déjeuner', items: s.items.filter((x) => obj(x) && typeof x.n === 'string').map(food) })).filter((s) => s.items.length).slice(0, 60);
  }
  // v0.10.311 · menu de la semaine : des jours, des identifiants et des portions, rien d'autre ; illisible, il s'oublie
  if (out.menu !== undefined) {
    const m = out.menu, days = (D) => { const d = {}; if (obj(D)) for (const k of Object.keys(D).filter((x) => day(x) && obj(D[x])).sort().slice(-8)) { const o = {}; if (D === m?.d && k >= dk() && !Object.keys(D[k]).length) d[k] = o; for (const c of ['P', 'D', 'C', 'S']) { const e = D[k][c]; if (Array.isArray(e) && typeof e[0] === 'string' && e[0] && num(e[1]) > 0) o[c] = [e[0].slice(0, 80), Math.min(6, num(e[1])), ...(e[2] ? [1] : [])]; } if (Object.keys(o).length) d[k] = o; } return d; };
    const d = obj(m) ? days(m.d) : {}, sh = obj(m) ? days(m.sh) : {};
    if (day(m?.s) && Object.keys(d).length) out.menu = { s: m.s, g: num(m.g), at: num(m.at), d, ...(Object.keys(sh).length ? { sh } : {}) }; else delete out.menu;
  }
  // v0.10.363 · recettes au cœur : des identifiants et des dates
  if (out.favs !== undefined) out.favs = obj(out.favs) ? Object.fromEntries(Object.entries<any>(out.favs).filter(([k, v]) => /^[\w-]{1,80}$/.test(k) && num(v) > 0).map(([k, v]) => [k, num(v)]).slice(-300)) : {};
  for (const k of ['recipes', 'shop'] as const) if (out[k] !== undefined) out[k] = Array.isArray(out[k]) ? out[k].filter(obj) : [];
  if (out.recipes) out.recipes = out.recipes.map((r) => ({ id: typeof r.id === 'string' && r.id ? r.id : uid(), name: typeof r.name === 'string' ? r.name : '', n: Math.max(1, num(r.n)), ing: (Array.isArray(r.ing) ? r.ing : []).filter((x) => Array.isArray(x) && typeof x[0] === 'string').map((x) => [x[0], ...[1, 2, 3, 4, 5].map((i) => num(x[i]))]), steps: (Array.isArray(r.steps) ? r.steps : []).filter((x) => typeof x === 'string') }));
  if (out.shop) out.shop = out.shop.filter((x) => typeof x.n === 'string').map((x) => ((x.g === undefined || Number.isFinite(x.g)) && typeof x.id === 'string' ? x : { ...x, g: num(x.g), id: typeof x.id === 'string' ? x.id : uid() }));
  // v0.10.363 · une ligne d'avant notée en poids cuit (« Pâtes cuites 500 g ») prend son nom et son poids au magasin, une seule fois
  if (out.shop) out.shop = out.shop.map((x) => { if (!(x.g > 0)) return x; const [n, g] = buyOf(x.n, x.g); return n === x.n ? x : { ...x, n, g: Math.round(g) }; });
  if (obj(out.mob)) out.mob = dayList(out.mob, (a) => (typeof a.min === 'number' && Number.isFinite(a.min) && typeof a.r === 'string' ? a : { ...a, min: num(a.min), r: typeof a.r === 'string' ? a.r : '' }));
  // v0.10.274 · zones ménagées et maladie (viennent aussi d'un fichier) : des dates lisibles, sinon oubliées
  if (out.care != null) {
    const c = out.care, ok = obj(c), sick = ok && obj(c.sick) && day(c.sick.s) ? c.sick : null;
    out.care = ok ? { ...c, neckOk: c.neckOk === true || undefined, zones: (Array.isArray(c.zones) ? c.zones : []).filter((z) => obj(z) && typeof z.z === 'string' && day(z.s) && (z.e == null || day(z.e))), sick, after: Math.max(0, num(c.after)), at: day(c.at) ? c.at : undefined, ...(c.hid === undefined ? {} : { hid: obj(c.hid) ? Object.fromEntries(Object.entries<any>(c.hid).filter(([, l]) => Array.isArray(l)).map(([k, l]) => [k, l.filter((n) => typeof n === 'string')])) : undefined }) } : { zones: [], sick: null, after: 0 };
  }
  // v0.10.128 · cycle : symptômes d'un jour toujours une liste
  if (obj(d.cycle) && obj(d.cycle.log) && Object.values(d.cycle.log).some((L: any) => !obj(L) || (L.sym !== undefined && !Array.isArray(L.sym)))) {
    const log = {}; for (const [k, L] of Object.entries<any>(d.cycle.log)) if (obj(L)) log[k] = L.sym === undefined || Array.isArray(L.sym) ? L : (({ sym, ...x }) => x)(L);
    out.cycle = { ...d.cycle, log };
  }
  if (obj(out.social)) { const so = { ...out.social }; let ch = false; for (const k of ['friends', 'challenges']) if (so[k] != null && !(Array.isArray(so[k]) && so[k].every(obj))) { so[k] = Array.isArray(so[k]) ? so[k].filter(obj) : []; ch = true; } if (ch) out.social = so; } else if (d.social != null) delete out.social;
  // v0.10.149 : mensurations : seulement des nombres (« 35,5 » écrit à la main affichait NaN)
  if (d.measures != null) out.measures = Array.isArray(d.measures) ? d.measures.filter((m) => obj(m) && day(m.date)).map((m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, k === 'date' || typeof v === 'number' ? v : typeof v === 'string' ? numText(v) : null]).filter(([k, v]) => k === 'date' || (typeof v === 'number' && Number.isFinite(v) && v > 0)))) : [];
  if (obj(out.settings) && Array.isArray(out.settings.plan) && !out.settings.plan.every((p) => obj(p) && day(p.date) && Number.isFinite(p.kg))) out.settings = { ...out.settings, plan: out.settings.plan.filter((p) => obj(p) && day(p.date) && Number.isFinite(+p.kg)).map((p) => (typeof p.kg === 'number' ? p : { ...p, kg: +p.kg })) };
  // v0.10.128 : séance en cours sans liste d'exercices lisible → abandonnée ; un exercice illisible part seul
  if (d.active != null && !obj(d.active)) out.active = null;
  // v0.10.164 : séance cardio sans blocs lisibles → abandonnée (sinon l'écran plantait à chaque ouverture, sans sortie)
  else if (obj(d.active) && d.active.kind === 'cardio' && !(Array.isArray(d.active.blocks) && d.active.blocks.length && d.active.blocks.every((b) => obj(b) && Number.isFinite(b.s) && b.s > 0))) out.active = null;
  else if (obj(d.active) && !(Array.isArray(d.active.items) ? d.active.items.every(obj) : d.active.kind === 'cardio' && d.active.items == null)) out.active = { ...d.active, items: Array.isArray(d.active.items) ? d.active.items.filter(obj) : [] };
  deepClean(out);   // v0.10.143

  return out;
}
export function hydrate(d) {
  d = sanitize(d);
  const base = defaults();
  // données d'une version précédente : pas besoin de la présentation
  return migrate({ ...base, ...d, settings: { ...base.settings, ...(d.settings || {}) }, food: d.food || {}, library: d.library || {}, meals: d.meals || {}, activities: d.activities && typeof d.activities === 'object' ? d.activities : {}, measures: Array.isArray(d.measures) ? d.measures : [],
    social: { ...base.social, ...(d.social && typeof d.social === 'object' ? d.social : {}) }, cycle: d.cycle && typeof d.cycle === 'object' ? d.cycle : { on: false }, onboarded: d.onboarded ?? true });
}

/** Avant d'effacer : la donnée principale et toutes ses copies partent (sinon save() recopierait l'ancienne en secours). */
export function forgetLocal() {
  natWipe();   // v0.10.383 : app installée, les fichiers déjà exportés s'effacent aussi
  try { for (const k of [KEY, BAK, BAK_DAY, KEY + '.avant', KEY + '.avant.at', KEY + '.avant.why', KEY + '.corrupt', KEY + '.flow', KEY + '.envoi', KEY + '.tel', LAST_UNIT]) localStorage.removeItem(k); } catch (e) { /* rien */ }
  spareDrop(true);
}
/** v0.9.69 · la copie d'avant une reprise de sauvegarde ne reste que 14 jours : chaque copie complète prend de la place sur le téléphone. */
export function dropOldCopies(now = Date.now()) {
  try {
    if (!localStorage.getItem(KEY + '.avant')) return;
    const at = +localStorage.getItem(KEY + '.avant.at') || 0;
    if (!at) localStorage.setItem(KEY + '.avant.at', String(now));
    else if (now - at > 14 * 864e5) { localStorage.removeItem(KEY + '.avant'); localStorage.removeItem(KEY + '.avant.at'); localStorage.removeItem(KEY + '.avant.why'); }
  } catch (e) { /* rien */ }
}

/** Retirer la copie d'avant (plus de place, ou import refusé). */
export const dropBefore = () => { try { for (const k of ['', '.at', '.why']) localStorage.removeItem(KEY + '.avant' + k); } catch (e) { /* rien */ } };
/** Copie faite par un import, sur les données de quel compte (jamais proposée à un autre ; une copie « import-compte » d'avant la v0.10.274 ne dit pas ce que le fichier avait apporté : elle reste sans bouton). */
export const importWhy = () => (S.owner ? `import-compte:${S.owner}` : 'import');
/** v0.10.82 · copie de l'état actuel avant un remplacement (fichier importé, retour en arrière) ; gardée 14 jours (dropOldCopies). */
export function keepBefore(why = importWhy(), imp: string[] | null = null) {   // v0.10.105 : la raison de la copie ; seul un import se propose à l'annulation. imp : ce que le fichier apporte (sync.ts, undoImport)
  // v0.10.136 : stockage plein → aucune copie, et surtout pas l'ANCIENNE copie laissée en place (« Annuler l'import » remettait
  // alors des données plus vieilles que celles d'avant l'import). Rend false pour que l'appelant puisse le dire.
  const ks = [KEY + '.avant', KEY + '.avant.at', KEY + '.avant.why'];
  try {
    for (const k of ks) localStorage.removeItem(k);
    localStorage.setItem(KEY + '.avant', JSON.stringify(imp ? { ...S, imp } : S)); localStorage.setItem(KEY + '.avant.at', String(Date.now())); localStorage.setItem(KEY + '.avant.why', why);
    return true;
  } catch (e) { try { for (const k of ks) localStorage.removeItem(k); } catch (e2) { /* rien */ } return false; }
}
/** Date de la copie d'avant, ou 0 s'il n'y en a pas (lecture légère : le contenu n'est pas relu). */
export function beforeAt() {
  // v0.10.105 : seulement une copie faite par un import, sur les données de ce compte (ou d'aucun compte). Les copies de
  // synchro (connexion, retour d'une sauvegarde) ne sont pas des imports : les remettre après une déconnexion, puis se
  // reconnecter, ferait croire à la fusion que les séances récentes ont été effacées, et les effacerait du compte.
  try { return localStorage.getItem(KEY + '.avant') && localStorage.getItem(KEY + '.avant.why') === importWhy() ? +localStorage.getItem(KEY + '.avant.at') || Date.now() : 0; } catch (e) { return 0; }
}

S = load();
dropOldCopies();
/** Remplace tout l'état (nouvelle installation, sauvegarde reprise, données effacées). */
let RM: Map<string, any> | null = null;
export function setS(v) { S = v; RM?.clear(); }
/** Compteur de modifications : une page d'onglet gardée en mémoire n'est réutilisée que si rien n'a changé depuis. */
export let DATA_V = 0;
/* v0.9.76 · enregistrement plus léger : plusieurs save() dans un même geste (un appui qui note la série, lance le repos
   et met à jour la progression) n'écrivent qu'au plus deux fois : tout de suite, puis une fois à la fin du geste
   avec le dernier état. Rien n'attend un minuteur : une fermeture brutale ne perd rien. */
let SAVE_BUSY = false, SAVE_AGAIN = false;
export const SAVE_STATS = { writes: 0, calls: 0, bytes: 0 };
const nextTick = (fn) => (typeof queueMicrotask === 'function' ? queueMicrotask(fn) : Promise.resolve().then(fn));
export function save() {
  RM?.clear();   // une donnée change pendant l'affichage (défi jugé…) : rien de ce qui était retenu ne vaut plus
  DATA_V++;
  SAVE_STATS.calls++;
  if (SAVE_BUSY) { SAVE_AGAIN = true; return; }
  SAVE_BUSY = true;
  writeNow();
  nextTick(saveFlush);
}
/** Fin du geste : écrit le dernier état s'il a changé depuis la première écriture. */
export function saveFlush() {
  SAVE_BUSY = false;
  if (SAVE_AGAIN) { SAVE_AGAIN = false; writeNow(); }
}
/** Donnée près de la limite du navigateur (environ 5 Mo) : prévenu une fois par jour, avant qu'elle soit pleine. */
const STORE_WARN = 3.5e6;
/* v0.10.107 · deux fenêtres de Stedy ouvertes (l'app installée en arrière-plan + un onglet) : celle restée derrière
   écrasait, à sa prochaine sauvegarde, ce que l'autre avait noté. Quand une autre fenêtre enregistre, celle-ci se sait
   périmée : elle n'écrit plus, et se recharge avec les données à jour dès qu'on y revient ou qu'on la touche
   (le geste est alors à refaire, sur des données justes). */
/** v0.10.233 · base de synchro gardée en mémoire quand elle ne tient plus dans le téléphone (js/sync.ts) : sans elle, chaque synchro défaisait les réglages d'ici. */
export const MEM: { base: string | null, sent?: string | null, tel?: string } = { base: null };
/* v0.10.309 · mémoire pleine : la donnée entière est gardée à part, dans IndexedDB (bien plus grand que localStorage), et reprise à
   l'ouverture suivante. Avant, une séance commencée avec la mémoire pleine perdait ses séries dès que le téléphone fermait l'app.
   La clé SPARE dit que la copie à part est la plus récente : elle part à la première écriture qui passe de nouveau ici. */
export const SPARE = KEY + '.plein';
export let SPARE_ON = false;
let spareQ: Promise<any> = Promise.resolve(), spareN = 0, spareUsed = false;
const spareDo = (mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest, base = SPARE) => new Promise<any>((ok, ko) => {
  const r = indexedDB.open(base, 1); setTimeout(() => ko(new Error('muet')), 8000);   // un téléphone qui ne répond pas ne bloque ni l'ouverture, ni les copies suivantes
  r.onupgradeneeded = () => { r.result.createObjectStore('s'); }; r.onerror = r.onblocked = () => ko(r.error);
  r.onsuccess = () => { const db = r.result; try { const t = db.transaction('s', mode), q = fn(t.objectStore('s')); t.oncomplete = () => { db.close(); ok(q.result); }; t.onabort = t.onerror = () => { db.close(); ko(t.error); }; } catch (e) { db.close(); ko(e); } };
});
const spareIs = (v: boolean) => { if (v === SPARE_ON) return; SPARE_ON = v; try { globalThis.dispatchEvent?.(new Event('forme:store')); } catch (e) { /* hors navigateur */ } };
/** Copie à part pas reprise à l'ouverture (illisible, ou le téléphone ne répondait pas) : la première écriture l'écrasait, ou l'effaçait. Elle est d'abord
    rangée dans une base voisine (ASIDE), gardée jusqu'à « Repartir de zéro ». Lecture refusée pour de bon : il n'y a rien à sauver ; toujours muet : on n'écrit pas par-dessus. */
const ASIDE = SPARE + '.cote';
let spareBad = false;
const spareSafe = async () => {
  if (!spareBad) return;
  const old = await spareDo('readonly', (s) => s.get('etat')).catch((e) => { if (e?.message === 'muet') throw e; });
  if (old) await spareDo('readwrite', (s) => s.put(old, Date.now()), ASIDE);
  spareBad = false;
};
function spareKeep(json: string) {
  const n = ++spareN; spareUsed = true;
  spareQ = spareQ.then(() => (n === spareN ? spareSafe().then(() => spareDo('readwrite', (s) => s.put(json, 'etat'))) : null)).then(() => {
    if (n !== spareN) return;   // une écriture plus récente est passée depuis
    // la valeur change à chaque copie : une autre fenêtre ouverte l'apprend et se sait périmée, comme pour un enregistrement normal
    const v = localStorage.getItem(SPARE) === '1' ? '2' : '1';
    // plus un octet de libre : la date de la copie de secours laisse sa place à la clé, plus courte
    try { localStorage.setItem(SPARE, v); } catch (e) { localStorage.removeItem(BAK_DAY); localStorage.setItem(SPARE, v); }
    spareIs(true);
  }).catch(() => { if (n === spareN) spareIs(false); });
}
function spareDrop(all = false) {
  spareN++; let was = spareUsed; try { was ||= !!localStorage.getItem(SPARE); localStorage.removeItem(SPARE); } catch (e) { /* rien */ }
  spareUsed = false; spareIs(false);
  const wipe = (k = SPARE) => { try { indexedDB.deleteDatabase(k); } catch (e) { /* rien */ } };   // attend la fin d'une copie en route, passe avant la suivante
  if (all) { spareBad = false; wipe(); wipe(ASIDE); }
  else if (was) { if (spareBad) spareQ = spareQ.then(spareSafe).then(() => wipe()).catch(() => { /* reste où elle est */ }); else wipe(); }
}
/** À l'ouverture : la copie à part remplace la donnée du téléphone, restée à la dernière écriture passée. */
export const spareWaits = () => { try { return !!localStorage.getItem(SPARE); } catch (e) { return false; } };
export async function spareBack() {
  try {
    const json = await spareDo('readonly', (s) => s.get('etat'));
    if (!json) throw new Error('vide');
    setS(hydrate(JSON.parse(json))); SPARE_ON = spareUsed = true;
    save();   // de la place depuis : tout revient au même endroit
  } catch (e) {
    spareBad = true;
    // illisible, ou le téléphone ne répond pas : on ouvre sur la donnée d'ici sans rien écrire (l'ouverture suivante réessaie). La base de synchro,
    // elle, peut être plus récente : la garder ferait effacer du compte ce qui a été noté depuis (comme pour la copie de la veille, load)
    try { localStorage.removeItem(KEY + '.base'); } catch (e2) { /* rien */ }
  }
}
let OUTDATED = false;
/** v0.10.289 : le rechargement avalait l'appui et ramenait à l'accueil sans un mot ; l'onglet est gardé, et s'il y avait un geste, on le dit (js/main.ts › boot). */
const AGAIN = 'forme.again';
export const againFrom = (): { tab: string, tap: boolean } | null => { try { const r = JSON.parse(sessionStorage.getItem(AGAIN) || 'null'); sessionStorage.removeItem(AGAIN); return r && typeof r.tab === 'string' ? { tab: r.tab, tap: r.tap === true } : null; } catch (e) { return null; } };
const refresh = (e) => { if (!OUTDATED) return; try { sessionStorage.setItem(AGAIN, JSON.stringify({ tab: UI.tab, tap: !!e })); } catch (e2) { /* rien */ } try { e?.preventDefault?.(); e?.stopPropagation?.(); location.reload(); } catch (e2) { /* rien */ } };
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (e) => { if ((e.key === KEY || e.key === SPARE) && e.newValue) OUTDATED = true; });
  window.addEventListener('pointerdown', refresh, true);
  window.addEventListener('keydown', refresh, true);
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(null); });
}
export const isOutdated = () => OUTDATED;
function writeNow() {
  if (OUTDATED) return;   // une autre fenêtre a enregistré plus récent : on ne l'écrase pas (rechargement au prochain geste)
  SAVE_STATS.writes++;
  // v0.9.69 · la donnée principale d'abord, la copie de secours ensuite (et seulement si elle a de la place) ;
  // la sauvegarde en ligne part même si le téléphone est plein : c'est alors le seul filet
  try {
    const prev = !LOAD_FAILED && localStorage.getItem(BAK_DAY) !== dk() && readStore(KEY) ? localStorage.getItem(KEY) : null;
    const json = JSON.stringify(S);
    SAVE_STATS.bytes = json.length;
    if (json.length > STORE_WARN && localStorage.getItem(KEY + '.warn') !== dk() && typeof toast === 'function') {
      try { localStorage.setItem(KEY + '.warn', dk()); } catch (e) { /* plein : l'enregistrement principal passe avant (v0.10.107) */ }
      toast(tr('Mémoire du téléphone presque pleine pour Stedy : exporte une sauvegarde dans Profil'));
    }
    try { localStorage.setItem(KEY, json); }
    // v0.10.169 : la base de synchro aussi (copie entière ; sans elle, la synchro suivante réunit au lieu d'écraser)
    // v0.10.184 : la donnée abîmée n'est pas effacée tant qu'elle n'a pas été récupérée (LOAD_FAILED : c'est peut-être la seule copie des derniers jours)
    // v0.10.249 : une copie à la fois, la base de synchro en dernier (après 2 ou 3 ans de repas, retirer la copie de secours suffit ; avant, tout partait d'un coup)
    catch (e) {
      const extra = [LAST_UNIT, KEY + '.envoi', KEY + '.avant', ...(LOAD_FAILED ? [] : [KEY + '.corrupt']), BAK, KEY + '.base'].filter((k) => localStorage.getItem(k) != null); let done = false;
      for (const k of extra) { if (k === KEY + '.base') MEM.base = localStorage.getItem(k) || MEM.base; localStorage.removeItem(k); try { localStorage.setItem(KEY, json); done = true; break; } catch (e2) { /* encore pleine : la suivante */ } }
      if (!done) throw e;
    }
    storeIs(''); if (spareUsed || localStorage.getItem(SPARE)) spareDrop();
    if (prev) {
      try { localStorage.setItem(BAK, prev); }
      catch (e) { localStorage.removeItem(BAK); }
      try { localStorage.setItem(BAK_DAY, dk()); } catch (e) { /* la donnée principale est enregistrée : pas d'alerte « mémoire pleine » pour ça */ }
    }
  } catch (e) {
    // mémoire du navigateur pleine : on prévient au lieu de perdre la saisie en silence
    // v0.10.289 : dit après le message du geste (« Pesée enregistrée » le recouvrait), à la première fois puis toutes les 5 min ; le détail est sur l'accueil
    const was = NOSTORE; storeIs(whyNoStore());
    if (NOSTORE === 'full') try { spareKeep(JSON.stringify(S)); } catch (e2) { /* rien */ }
    if (NOSTORE === 'full' && (was !== 'full' || Date.now() - toldFull > 3e5)) { toldFull = Date.now(); setTimeout(() => Promise.race([spareQ, new Promise((r) => setTimeout(r, 2000))]).then(() => toast(tr(SPARE_ON ? 'Mémoire pleine : tes notes sont gardées à part. Regarde l\'accueil' : 'Mémoire pleine, plus rien ne s\'enregistre : regarde l\'accueil'))), 60); }
  } finally {
    if (typeof backupSoon === 'function') backupSoon();   // sauvegarde en ligne, si un compte est connecté (sync.ts)
  }
}

export const UI: UiState = { tab: 'home', open: null, summary: null, statEx: '', editTpl: null, lastOpen: null, justSet: null, rank: false };
/** v0.10.189 : la séance du récap, retrouvée par son id (la synchro trie les séances par date : ce n'est pas toujours la dernière). */
export const summarySession = () => (UI.summary?.id ? S.sessions.find((x) => x.id === UI.summary.id) : null) || S.sessions[S.sessions.length - 1];

/* ---------------- Calculs ---------------- */

/** v0.10.287 · un nombre ne se sépare pas de son unité en fin de ligne (« repos 120 s », « 6-10 reps », « 50 kg »). */
export const glue = (s: string) => s.replace(/(\d) (?=(?:s|min|reps|pas|steps|kg|lb|t|km|mi|kcal)\b|°C)/g, '$1\u00a0');
export const tplById = (id) => S.templates.find((t) => t.id === id);

export function nextTemplate() {
  const rot = S.templates.filter((t) => t.rotation && tplReady(t));
  if (!rot.length) return null;
  // v0.9.90 : après une reconstruction du programme (nouveaux identifiants), on suit la rotation par le nom de la dernière séance
  const same = (t, x) => t.id === x.tplId || (!!x.name && norm(t.name) === norm(x.name));
  const lim = addDays(dk(), 1), last = S.sessions.filter((x) => x.date <= lim || String(x.id)[0] === '~').sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).reverse().find((x) => rot.some((t) => same(t, x)));
  if (!last) return rot[0];
  const i = rot.findIndex((t) => t.id === last.tplId), j = i >= 0 ? i : rot.findIndex((t) => same(t, last));
  return rot[(j + 1) % rot.length];
}

/** v0.10.278 · Une séance ajoutée prend son tour APRÈS celle qui est prévue (avant : elle passait devant tout le programme). */
export function addToRotation(t) {
  const nx = t.rotation ? nextTemplate() : null, at = S.templates.findIndex((x) => x.emergency);
  if (nx) behind(t, nx); else if (at >= 0) S.templates.splice(at, 0, t); else S.templates.push(t);
  return t;
}
/** t juste après nx, qui reste la prochaine ; juste avant si la dernière séance faite est t, ou porte son nom (sinon nx était sautée). */
function behind(t, nx) {
  const put = (d) => { const i = S.templates.indexOf(t); if (i >= 0) S.templates.splice(i, 1); S.templates.splice(S.templates.indexOf(nx) + d, 0, t); };
  put(1); if (nextTemplate() !== nx) put(0);
}
/** Remettre une séance dans la rotation, sans qu'elle passe devant celle qui était prévue. */
export function setRotation(t, on) {
  if (!on || t.rotation) { t.rotation = !!on; return; }
  const nx = nextTemplate(); t.rotation = true;
  if (nx && nextTemplate() !== nx) behind(t, nx);
}
/** Mon programme d'abord, puis le reste, chacun dans son ordre (choix d'une séance à plusieurs endroits). */
export const turnFirst = (L: any[]) => [...L].sort((a, b) => +!!b.rotation - +!!a.rotation);
/** Avancer ou reculer une séance dans l'ordre de la rotation. */
export function moveRotation(t, d) {
  const R = S.templates.filter((x) => x.rotation), i = R.indexOf(t), o = R[i + d]; if (i < 0 || !o) return false;
  const a = S.templates.indexOf(t), b = S.templates.indexOf(o); [S.templates[a], S.templates[b]] = [S.templates[b], S.templates[a]]; return true;
}
export const weekStart = (k) => { const d = fromKey(k); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dk(d); };

/* ---------- Échauffement : 2 ou 3 séries légères, calculées, avant le premier exercice lourd ----------
   Pour le 1er exercice de la séance, puis pour le 1er exercice de chaque gros muscle (pecs, dos, quadriceps).
   Elles ne comptent pas dans la progression : elles préparent les articulations (l'épaule en particulier). */
export function warmupSets(it, i, items) {
  if (!it.w || it.w < (U() === 'lb' ? 45 : 20)) return null;
  const g = groupOf(it.name);
  const first = i === 0 || (BIG.includes(g) && !items.slice(0, i).some((x) => groupOf(x.name) === g));
  if (!first) return null;
  const plan = it.w < (U() === 'lb' ? 90 : 40) ? [[0.5, 8], [0.75, 4]] : [[0.4, 8], [0.6, 5], [0.8, 2]];
  const bar = barW(barOf(it.name)), inc = it.inc || 2.5;
  const out = [];
  for (const [p, reps] of plan) {
    const w0 = Math.max(bar, inc, roundTo(it.w * p, inc)), n = nearLoad(it.name, w0), w = n ? n.lo || n.hi || w0 : w0;   // v0.10.238 : un cran qui existe
    if (w < it.w && !out.some((x) => x.w === w)) out.push({ w, reps });
  }
  return out.length ? out : null;
}

/* ---------- Disques : quoi mettre de chaque côté de la barre ---------- */
export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
export const PLATES_LB = [55, 45, 35, 25, 10, 5, 2.5];
export const BAR_CHOICES = { kg: [20, 15, 10], lb: [45, 35, 25] };
/** Mes disques (v0.9.43) : ceux que j'ai vraiment, et le poids de ma barre. Par défaut : tout, barre standard. */
export const gear = () => S.settings.gear?.[U()] || {};
export const platesList = () => (gear().plates?.length ? [...gear().plates].sort((a, b) => b - a) : U() === 'lb' ? PLATES_LB.filter((p) => p < 55) : PLATES);   // v0.10.245 : le 55 lb est rare, il se coche si la salle en a
export const barW = (type) => (type === 'bar' ? gear().bar ?? (U() === 'lb' ? 45 : 20) : type === 'ez' ? (U() === 'lb' ? 25 : 10) : 0);
/** Couleur du disque : la même échelle en livres (45 lb ≈ 20 kg…). */
const discCls = (p) => (U() === 'lb' ? ({ 55: 'd25', 45: 'd20', 35: 'd15', 25: 'd10', 10: 'd5', 5: 'd2_5', 2.5: 'd1_25' }[p] || 'd5') : `d${String(p).replace('.', '_')}`);
export const kgP = (p) => dec(p);   // 1,25 reste 1,25 (kg() arrondit au dixième)
export const BARS = {
  bar: { label: 'Barre olympique', sub: 'barre standard (réglable dans Mes disques)', w: 20 },
  ez: { label: 'Barre EZ', sub: 'barre coudée', w: 10 },
  machine: { label: 'Machine à disques', sub: 'presse, hack squat… (sans barre)', w: 0 },
  none: { label: 'Pas de disques', sub: 'machine à plaques, haltères, poulie', w: 0 },
};
/** Type de charge d'un exercice : réglé par l'utilisateur, sinon deviné d'après le nom. */
export function barOf(name) {
  const set = own(S.settings.bars, norm(name));
  if (set) return set;
  const n = fold(name);
  if (plateOnly(name)) return 'none';   // v0.10.318 : un disque dans la main ou sur le front, pas de barre
  if (/\bez\b/.test(n)) return 'ez';
  if (/\bbarre\b/.test(n) && !['d', 'c'].includes(catalogOf(name)?.equip)) return 'bar';   // v0.10.249 : « Barre au front haltères » n'a pas de barre
  if (/landmine/.test(n)) return 'machine';   // v0.10.211 : un bout de barre au sol, pas 20 kg à soulever
  if (/presse a cuisses|hack squat|t-bar|mollets a la presse|smith/.test(n)) return 'machine';
  if (catalogOf(name)?.equip === 'b') return 'bar';   // v0.9.43 : exercice à la barre du catalogue, même sans « barre » dans le nom
  return 'none';
}
/** Disques par côté (du plus lourd au plus léger) et le reste impossible à faire. */
export function platesFor(total, type) {
  const bar = barW(type), P = platesList();
  const r2 = (v) => Math.round(v * 100) / 100;   // au centième : 1,25 kg doit rester 1,25
  const side = r2((total - bar) / 2);
  if (side <= 0) return { list: [], rest: 0, bar, empty: true };
  // v0.9.43 : le moins de disques possible avec ceux que j'ai (au quart près), pas seulement « du plus lourd au plus léger »
  const q = (v) => Math.round(v * 4), S0 = Math.floor(side * 4 + 1e-6), best = new Array(S0 + 1).fill(Infinity), pick = new Array(S0 + 1).fill(0);
  best[0] = 0;
  for (let s = 1; s <= S0; s++) for (const p of P) { const k = q(p); if (k <= s && best[s - k] + 1 < best[s]) { best[s] = best[s - k] + 1; pick[s] = p; } }
  let s = S0; while (s > 0 && best[s] === Infinity) s--;
  const list = []; for (let t = s; t > 0; t -= q(pick[t])) list.push(pick[t]);
  list.sort((a, b) => b - a);
  return { list, rest: r2(side - s / 4) < 0.01 ? 0 : r2(side - s / 4), bar };
}
/** Charges faisables les plus proches avec mes disques (en dessous et au-dessus). */
export function nearLoads(total, type) {
  const step = U() === 'lb' ? 0.5 : 0.25, ok = (v) => v >= barW(type) && !platesFor(v, type).rest;
  total = Math.round(total / step) * step;
  let lo = null, hi = null;
  for (let k = 1; k <= 400 && (lo == null || hi == null); k++) {
    if (lo == null && ok(round2(total - k * step))) lo = round2(total - k * step);
    if (hi == null && ok(round2(total + k * step))) hi = round2(total + k * step);
  }
  return { lo, hi };
}
export const plateTxt = (w, type) => { const P = platesFor(w, type); return P.empty ? tr('barre seule') : P.list.map(kgP).join(' + ') || '–'; };
export function platesHTML(w, type, big = false) {
  const P = platesFor(w, type);
  const discs = P.list.map((p) => `<i class="disc ${discCls(p)}" title="${kgP(p)} ${U()}"><b>${kgP(p)}</b></i>`).join('');
  const near = P.rest > 0 ? nearLoads(w, type) : null;
  return `<div class="plates ${big ? 'big' : ''}">
    <div class="plate-bar ${discs ? '' : 'none'}">${P.bar ? '<span class="bar-end"></span>' : ''}${discs || `<span class="small muted">${tr(P.bar ? 'barre seule' : 'sans disque')}</span>`}</div>
    <span class="small muted">${P.empty ? '' : tr('{x} par côté', { x: `<b class="plate-txt">${P.list.map(kgP).join(' + ')}</b>` })}${P.bar ? ` · ${tr(BARS[type].label).toLowerCase()} ${kgP(P.bar)} ${U()}` : ''}${P.rest > 0 ? ` · ${tr('manque {w}', { w: `${kg(P.rest * 2)} ${U()}` })}` : ''}</span>
    ${near && (near.lo || near.hi) ? `<span class="small plate-near">${tr('Avec tes disques : {x}', { x: [near.lo, near.hi].filter(Boolean).map((v) => `<b>${kg(v)} ${U()}</b>`).join(` ${tr('ou')} `) })}</span>` : ''}</div>`;
}
export function openPlates(i) {
  const it = S.active.items[i], cur = barOf(it.name);
  $('#sheet-title').textContent = tr(cur === 'none' && catalogOf(it.name)?.equip === 'd' ? 'Mes haltères' : 'Disques');
  UI.gearI = i;
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin-top:4px">${esc(tr(it.name))} · ${kg(liveW(it))} ${U()}</p>
    ${cur !== 'none' && it.w ? platesHTML(liveW(it), cur, true) : ''}
    <div class="section-label">${tr('Avec quoi tu charges ?')}</div>
    ${Object.entries<any>(BARS).map(([k, b]) => `<button class="block choice ${k === cur ? 'on' : ''}" data-action="plate-type" data-i="${i}" data-t="${k}"><b>${tr(b.label)}</b><span class="small muted">${k === 'bar' || k === 'ez' ? tr('barre de {w}', { w: `${kgP(barW(k))} ${U()}` }) : tr(b.sub)}</span></button>`).join('')}
    ${cur !== 'none' ? gearHTML() : catalogOf(it.name)?.equip === 'd' ? dbHTML() : ''}`;
  showSheet();
}
/** Mes disques et ma barre (v0.9.43) : depuis la feuille Disques d'un exercice, ou Entraînement › Mon matériel. */
export function gearHTML() {
  const have = new Set(platesList()), all = U() === 'lb' ? PLATES_LB : PLATES, bar = barW('bar');
  return `<div class="section-label">${tr('Les disques que j\'ai')} <span class="muted" style="text-transform:none;letter-spacing:0;font-weight:500">· ${tr('touche ceux que tu n\'as pas')}</span></div>
    <div class="gear-plates">${all.map((p) => `<button class="disc-chip ${have.has(p) ? 'on' : ''}" data-action="gear-plate" data-p="${p}" aria-pressed="${have.has(p)}"><i class="disc ${discCls(p)}"></i><b>${kgP(p)}</b></button>`).join('')}</div>
    <div class="section-label">${tr('Ma barre olympique')}</div>
    <div class="seg gear-bar">${BAR_CHOICES[U()].map((b) => `<button class="${bar === b ? 'on' : ''}" data-action="gear-bar" data-b="${b}">${b} ${U()}</button>`).join('')}</div>
    <p class="small muted" style="margin-top:6px">${tr('L\'app te dit quoi mettre de chaque côté avec tes disques, et propose la charge faisable la plus proche quand il manque un disque.')}</p>
    ${dbHTML()}`;
}
/** Mes haltères : aussi seule, depuis un exercice aux haltères. */
export function dbHTML() {
  const db = dbGear();
  const steps = [['all', tr('Tous'), tr('Tous')], ...DB_STEPS[U()].map((s) => [String(s), `${kgP(s)} ${U()}`, tr('tous les {w}', { w: `${kgP(s)} ${U()}` })])], cur = String(db?.step ?? 'all');
  return `<div class="section-label">${tr('Mes haltères')} <span class="muted" style="text-transform:none;letter-spacing:0;font-weight:500">· ${tr('écart entre deux paires')}</span></div>
    <div class="seg gear-db" style="--cols:${steps.length}" role="group" aria-label="${tr('Mes haltères')}">${steps.map(([v, l, full]) => `<button class="${cur === v ? 'on' : ''}" aria-pressed="${cur === v}" aria-label="${full}" data-action="gear-db" data-k="step" data-v="${v}">${l}</button>`).join('')}</div>
    ${db ? `<p class="small muted" style="margin:10px 0 6px">${tr('La plus lourde')}</p><div class="chips">${[...new Set([...DB_MAX[U()], db.max])].sort((a, b) => a - b).map((m) => `<button class="chip ${db.max === m ? 'on' : ''}" aria-pressed="${db.max === m}" data-action="gear-db" data-k="max" data-v="${m}">${kgP(m)} ${U()}</button>`).join('')}</div><button class="chip db-one ${onePair() ? 'on' : ''}" aria-pressed="${onePair()}" data-action="gear-db" data-k="one">${db.step === db.max ? ic('check') : ''}${tr('C\'est ma seule paire')}</button>` : ''}
    <p class="small muted" style="margin-top:6px">${db && db.step === db.max ? tr('Une seule paire : on progresse en répétitions, pas en charge.') : db ? tr('Paires de {a} à {b} : l\'app propose la paire la plus proche quand la charge prévue n\'existe pas.', { a: kgP(db.step), b: `${db.max} ${U()}` }) : tr('Salle bien équipée : toutes les charges sont possibles.')}</p>`;
}
/** v0.9.71 · inventaire d'haltères : écart entre deux paires et la plus lourde (null = salle complète). */
export const DB_STEPS = { kg: [1, 2, 2.5], lb: [2.5, 5] };
export const DB_MAX = { kg: [3, 5, 6, 8, 10, 12, 15, 20, 30, 40, 50], lb: [5, 10, 15, 25, 35, 50, 75, 100] };
export const dbGear = () => { const d = gear().db; return d?.step > 0 ? { step: d.step, max: d.max || (U() === 'lb' ? 50 : 20) } : null; };
/* v0.10.238 · Crans d'une machine : beaucoup de piles vont de 5 en 5 ou de 7 en 7, et l'app proposait 42,5 kg partout.
   S.steps[nom] : s (écart) et o (premier cran s'il n'est pas s : 2, 9, 16… 44), ou l (les crans un par un, pour une pile irrégulière). */
export const stepsOf = (name, P = S.steps) => { const p = own(P, norm(name)); return p && (p.s > 0 || p.l?.length) ? p : null; };
export function nearStep(name, w, P = S.steps) {
  const p = stepsOf(name, P); if (!p || !(w > 0)) return null;
  if (p.l?.length) {
    if (p.l.some((v) => Math.abs(v - w) < 0.02)) return null;
    const lo = p.l.filter((v) => v < w).pop() ?? null, hi = p.l.find((v) => v > w) ?? null; return { lo, hi, over: hi == null };
  }
  const o = p.o || p.s, k = (w - o) / p.s; if (k >= -0.02 && Math.abs(k - Math.round(k)) < 0.02) return null;
  return { lo: k > 0 ? round2(Math.floor(k) * p.s + o) : null, hi: round2(Math.max(0, Math.ceil(k)) * p.s + o), over: false };
}
/** Charges déjà prévues ramenées sur les crans de leur machine : celui du dessous, sauf si celui du dessus est tout près.
    À appeler quand des charges arrivent sans passer par snapLoad : unité changée, programme refait ou reçu, crans réglés (only : cet exercice). */
export function alignLoads(d: any = S, only = '', all = false) {
  const P = d?.steps; if (!P || typeof P !== 'object' || !Object.keys(P).length) return;
  const fix = (k, w) => { const n = w > 0 ? nearStep(k, w, P) : null; return !n ? w : n.lo == null || (n.hi != null && n.hi - w <= (n.hi - n.lo) / 4) ? n.hi ?? w : n.lo; };
  const on = (k, x, F) => { if (!x || typeof x !== 'object' || !stepsOf(k, P) || (only && k !== only)) return; for (const f of F) if (x[f] > 0) x[f] = fix(k, x[f]); };
  for (const t of d.templates || []) for (const x of t.exercises || []) on(norm(x.name), x, ['w', 'pre']);
  for (const k of Object.keys(d.library || {})) on(k, d.library[k], ['w', 'pre']);
  for (const x of d.active?.src || []) on(norm(x.name), x, ['w', 'pre']);
  for (const e of d.off || []) for (const x of e.x || []) for (const p of x.p || []) for (const o of [p.was, p.now]) on(norm(x.name), o, ['w', 'pre']);
  for (const it of d.active?.items || []) if (all || (!it.outcome && !it.setsDone)) on(norm(it.name), it, ['w', 'w0', 'base', 'back', 'pre']); else on(norm(it.name), it, ['back', 'pre', 'base']);
}
/** La séance en cours, dans l'unité des données qui vont remplacer celles du téléphone (import, synchro) : une séance en kg posée sur un programme en livres faisait passer 100 kg à 100 lb. */
export function activeFor(d: any) {
  const a = S.active, u = (x) => (x?.settings?.unit === 'lb' ? 'lb' : 'kg'); if (!a || u(S) === u(d)) return a || null;
  const o = { settings: { unit: u(S) }, active: JSON.parse(JSON.stringify(a)) }; convertData(o, u(d)); alignLoads({ steps: d?.steps, active: o.active }, '', true); return o.active;
}
/** Les charges qui existent autour de w pour cet exercice (haltères réglés, crans de la machine), ou null si w existe ou si on ne sait pas. */
export const nearLoad = (name, w) => (catalogOf(name)?.equip === 'd' ? nearDumbbells(w) : plateOnly(name) ? nearPlates(w) : nearStep(name, w));
/** v0.10.318 · Un disque tenu à la main (pince, cou) : on ne met pas de barre, et la charge est un disque, ou deux tenus ensemble. */
export const plateOnly = (name) => /\bdisque\b/.test(fold(name)) && catalogOf(name)?.equip === 'b';
export function nearPlates(w) {
  if (!(w > 0)) return null;
  const P = platesList(), L = [...new Set(P.flatMap((a) => [a, ...P.map((b) => round2(a + b))]))].sort((a, b) => a - b);
  if (L.some((v) => Math.abs(v - w) < 0.02)) return null;
  const lo = L.filter((v) => v < w).pop() ?? null, hi = L.find((v) => v > w) ?? null; return { lo, hi, over: hi == null };
}
/** v0.10.251 · La paire du dessus remplace-t-elle une charge qui n'existe pas ? Moitié plus lourd au plus (ou +1 kg, +2,5 lb). Haltères seulement : sur une machine, le premier cran est le plus léger possible. */
export const upOk = (name, w, hi) => hi > 0 && ((catalogOf(name)?.equip !== 'd' && !plateOnly(name)) || hi <= Math.max(w * 1.5, w + (U() === 'lb' ? 2.5 : 1)) + 1e-6);
/** v0.10.313 · Conseillé trop léger pour ses haltères (2 kg, une seule paire de 5) : une liste dit « très léger », pas une charge qu'on n'a pas. La séance dit quoi prendre. */
export const tooLight = (name, w) => { const n = w > 0 && catalogOf(name)?.equip === 'd' ? nearLoad(name, w) : null; return !!n && !n.over && !n.lo && !upOk(name, w, n.hi); };
/** Une seule paire : l'écart vaut la paire. */
export const onePair = () => { const d = dbGear(); return !!d && d.step === d.max; };
/** Les paires les plus proches d'une charge d'haltère (lo, hi), ou null si elle existe ou s'il n'y a pas d'inventaire. */
export function nearDumbbells(w) {
  const d = dbGear();
  if (!d || !(w > 0)) return null;
  const k = w / d.step;
  // v0.10.251 : la plus lourde existe toujours, même hors de l'écart (5 kg avec des paires de 2 en 2 : « Pas de paire de 5 kg » juste après l'avoir prescrite)
  if ((Math.abs(k - Math.round(k)) < 1e-6 && w <= d.max + 1e-6) || Math.abs(w - d.max) < 1e-6) return null;
  const over = w > d.max, lo = over ? d.max : Math.floor(k + 1e-6) * d.step, hi = Math.min(d.max, Math.ceil(k - 1e-6) * d.step);
  return { lo: lo > 0 && (over || lo >= d.step) ? round2(lo) : null, hi: over ? null : round2(hi), over };
}
export function openGear() {
  UI.gearI = null;
  $('#sheet-title').textContent = tr('Mes disques');
  $('#sheet-body').innerHTML = `${gearHTML()}`;
  showSheet();
}
/** Change l'unité des charges : programme, historique, séance en cours et paliers convertis une fois. */
export function convertLoads(to) {
  const from = U(), was = loadsNow(), last = LASTU || lastUnit(), back = last && last.from === to && last.to === from ? last : null; if (from === to) return;
  convertData(S, to);
  // v0.10.309 : passer en kilos pour voir puis revenir faisait monter des charges (haltères de 25 lb → 12,5 kg → 30 lb) ; ce qui n'a pas changé entre-temps reprend sa valeur
  if (back) for (const [k, o] of loadsOf()) { const a = back.a.get(k); if (a && was.get(k) === back.b.get(k)) Object.assign(o, JSON.parse(a)); }
  LASTU = { from, to, a: was, b: loadsNow() };
  try { localStorage.setItem(LAST_UNIT, JSON.stringify({ from, to, l: [...was].map(([k, a]) => [k, a, LASTU.b.get(k)]) })); } catch (e) { try { localStorage.removeItem(LAST_UNIT); } catch (e2) { /* rien */ } }
}
const LAST_UNIT = KEY + '.unite';
/** Le même, relu après une fermeture : revenir le lendemain arrondissait encore (25 lb → 12,5 kg → 30 lb). Sur ce téléphone seulement. */
function lastUnit() {
  try { const o = JSON.parse(localStorage.getItem(LAST_UNIT)), m = (i) => new Map<string, string>(o.l.map((x) => [x[0], x[i]])); return { from: o.from, to: o.to, a: m(1), b: m(2) }; } catch (e) { return null; }
}
/** Le dernier changement d'unité, avant et après, tant que l'app est ouverte. */
let LASTU: { from: string; to: string; a: Map<string, string>; b: Map<string, string> } | null = null;
/** Ce qui porte une charge prévue : exercices du programme, charges retenues, séance en cours, crans des machines. */
const loadsOf = () => new Map<string, any>([...(S.templates || []).flatMap((t) => (t.exercises || []).map((x, i): [string, any] => [`t${t.id}/${x.id ?? i}/${x.name}`, x])), ...Object.entries<any>(S.library || {}).filter(([, l]) => l && typeof l === 'object').map(([k, l]): [string, any] => [`l${k}`, l]),
  ...(S.active?.items || []).map((it, i): [string, any] => [`a${S.active.id ?? ''}/${i}/${it.name}`, it]), ...Object.entries<any>(S.steps || {}).filter(([, p]) => p && typeof p === 'object').map(([k, p]): [string, any] => [`s${k}`, p]),
  ...(S.active?.src || []).map((x, i): [string, any] => [`c${S.active.id ?? ''}/${i}/${x.name}`, x]), ...(S.off || []).flatMap((e) => e.x.flatMap((x, i) => x.p.flatMap((p, j) => (['was', 'now'] as const).filter((k) => p[k]).map((k): [string, any] => [`o${e.id}/${i}/${j}/${k}`, p[k]]))))]);
const loadsNow = () => new Map([...loadsOf()].map(([k, o]): [string, string] => [k, JSON.stringify(Object.fromEntries(['w', 'inc', 'pre', 'w0', 'base', 'back', 's', 'o', 'l'].filter((f) => o[f] !== undefined).map((f) => [f, o[f]])))]));
/** v0.9.70 · convertit les charges d'un jeu de données (état de l'app, copie du compte) dans l'unité voulue ;
    sert aussi à la synchro : deux appareils réglés différemment sont ramenés à la même unité avant d'être réunis. */
export function convertData(S, to) {
  if (!S?.settings) return;
  const from = S.settings.unit === 'lb' ? 'lb' : 'kg'; if (from === to) return;
  const f = to === 'lb' ? LB : 1 / LB, inc = (i) => (i == null ? i : to === 'lb' ? incToLb(i) : incToKg(i));
  // charge prévue : arrondie au palier de l'exercice dans la nouvelle unité (faisable avec les disques), historique au dixième
  const plan = (v, i) => { if (v == null) return v; const g = Math.max(to === 'lb' ? 1 : 0.5, i || (to === 'lb' ? 5 : 2.5)); return round2(Math.round((v * f) / g) * g); };
  // v0.10.124 : l'historique au millième (affiché au dixième) : kg → lb → kg ne change plus une charge passée (135 lb restait 134,9)
  const hist = (v) => (v == null ? v : Math.round(v * f * 1000) / 1000);
  // v0.10.108 : la charge d'avant à rattraper (pre) change d'unité avec le reste (sinon +18 kg par séance ou rattrapage figé)
  for (const t of S.templates || []) for (const x of t.exercises || []) { x.inc = inc(x.inc); x.w = plan(x.w, x.inc); if (x.pre != null) x.pre = plan(x.pre, x.inc); }
  for (const k of Object.keys(S.library || {})) { const l = S.library[k]; if (!l || typeof l !== 'object') continue; l.inc = inc(l.inc); l.w = plan(l.w, l.inc); if (l.pre != null) l.pre = plan(l.pre, l.inc); }
  for (const x of S.active?.src || []) { x.inc = inc(x.inc); x.w = plan(x.w, x.inc); if (x.pre != null) x.pre = plan(x.pre, x.inc); }
  for (const e of S.off || []) for (const x of e.x || []) { x.inc = inc(x.inc); for (const p of x.p || []) for (const o of [p.was, p.now]) if (o) for (const k of ['w', 'pre']) if (o[k] != null) o[k] = plan(o[k], x.inc); }   // v0.10.318
  for (const p of Object.values<any>(S.steps || {})) { const c = (v) => { const r = round2(v * f); return to === 'lb' || round2(r * LB) === round2(v) ? r : Math.round(v * f * 1000) / 1000; }; if (p?.s) p.s = c(p.s); if (p?.o) p.o = c(p.o); if (p?.l) p.l = p.l.map(c); }   // v0.10.238
  for (const s of S.sessions || []) for (const r of s.results || []) { r.w = hist(r.w); for (const l of r.log || []) l.w = hist(l.w); }
  if (S.active?.items) for (const it of S.active.items) { it.inc = inc(it.inc); it.w = plan(it.w, it.inc); if (it.w0 != null) it.w0 = plan(it.w0, it.inc); if (it.base != null) it.base = plan(it.base, it.inc); if (it.back != null) it.back = plan(it.back, it.inc); if (it.pre != null) it.pre = plan(it.pre, it.inc); if (it.up0) it.up0 = { ...it.up0, w: plan(it.up0.w, it.inc) }; for (const l of it.log || []) l.w = hist(l.w); }
  S.settings.unit = to;
  alignLoads(S, '', true);   // v0.10.238 : sur les crans des machines, convertis eux aussi
}

export function targetAt(k) {
  const p = [...S.settings.plan].filter((x) => x.date && x.kg).sort((a, b) => a.date.localeCompare(b.date));
  if (!p.length) return null;
  if (k <= p[0].date) return p[0].kg;
  for (let i = 1; i < p.length; i++) if (k <= p[i].date) {
    const t = daysBetween(p[i - 1].date, k) / Math.max(1, daysBetween(p[i - 1].date, p[i].date));
    return p[i - 1].kg + (p[i].kg - p[i - 1].kg) * t;
  }
  return p[p.length - 1].kg;
}

/** Mémoire le temps d'UN affichage (rien ne change pendant render) : une même lecture n'est calculée qu'une fois. */
export function duringRender(fn: () => void) { if (RM) return fn(); RM = new Map(); try { fn(); } finally { RM = null; } }
export function once<V>(k: string, fn: () => V): V { if (!RM) return fn(); if (RM.has(k)) return RM.get(k); const v = fn(); RM.set(k, v); return v; }
/** Sans cette mémoire : un calcul qui remplace S le temps d'une simulation (upcoming, socialGain). */
export function aside<V>(fn: () => V): V { const keep = RM; RM = null; try { return fn(); } finally { RM = keep; } }
/** Oublie une lecture (la donnée vient de changer pendant l'affichage). */
export const forget = (k: string) => { RM?.delete(k); };
/** Séances qui contiennent un exercice, rangées par nom normalisé, le temps d'un affichage (hors affichage : toutes les séances). */
export const sessOf = (name, all = S.sessions) => (!RM || all !== S.sessions ? all : once('byEx', () => { const m = new Map<string, any[]>(); for (const s of S.sessions) for (const k of new Set<string>((s.results || []).map((r) => norm(r.name)))) { const l = m.get(k); if (l) l.push(s); else m.set(k, [s]); } return m; }).get(norm(name)) || []);
export const avg7 = (k) => once('avg7|' + k, () => avg7N(k));
function avg7N(k) {
  const from = addDays(k, -6);
  const v = S.weights.filter((w) => w.date >= from && w.date <= k).map((w) => w.kg);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

export function weightStatus() {
  const k = dk();
  const plan = [...S.settings.plan].sort((a, b) => a.date.localeCompare(b.date));
  const lastW = S.weights.reduce((a, b) => (!a || b.date >= a.date ? b : a), null);
  const now = avg7(k) ?? lastW?.kg ?? null;
  // v0.10.126 : sans pesée depuis plus de 2 semaines, pas de verdict (« au-dessus du plan ») tiré d'un vieux chiffre
  const stale = avg7(k) == null && lastW ? daysBetween(lastW.date, k) : 0;
  const prev = avg7(addDays(k, -7));
  const t = targetAt(k);
  const cur = avg7(k), tPrev = targetAt(addDays(k, -7));
  // sens de l'objectif : +1 le poids doit monter, −1 descendre, 0 rester stable
  const dir = plan.length >= 2 ? Math.sign(round1(plan[plan.length - 1].kg - plan[0].kg)) : 1;
  const d = (a, b) => (a != null && b != null ? (a - b) * (dir || 1) : null);
  // v0.10.229 : la vitesse actuelle compte aussi, pas seulement l'écart accumulé (vacances, eau) : au moins 80 % de la baisse prévue sur 7 jours
  let A = cur == null ? null : { kg: cur, t }, B = prev == null ? null : { kg: prev, t: tPrev };
  // v0.10.231 · pesées toujours espacées (tous les 10 à 14 jours) : les deux dernières, chacune comparée au plan de son jour, pour ne pas
  // rester sans conseil. Trois pesées de suite à 6-21 jours : un retour de vacances après des pesées quotidiennes attend une vraie semaine.
  // La dernière date d'au moins une semaine après le dernier changement de calories : sinon elle ne dit rien de lui.
  if (!A || !B) {
    const [x, y, z] = S.weights.filter((w) => w.date <= k).sort((a, b) => b.date.localeCompare(a.date)), far = (a, b) => !!(a && b) && daysBetween(b.date, a.date) >= 6 && daysBetween(b.date, a.date) <= 21;
    if (far(x, y) && far(y, z) && daysBetween(x.date, k) <= 14 && x.date >= addDays(S.settings.kcalSince || '2000-01-01', 7)) { A = { kg: x.kg, t: targetAt(x.date) }; B = { kg: y.kg, t: targetAt(y.date) }; }
  }
  const both = !!(A && B && A.t != null && B.t != null);
  const behind = both && dir !== 0 && d(A.kg, A.t) < -0.2 && d(B.kg, B.t) < -0.2;
  // v0.10.251 : en prise de poids, seulement si le poids monte encore plus vite que prévu (après les fêtes, il redescendait et l'app disait « trop vite »), et au même seuil que « en avance »
  const ahead = both && dir !== 0 && d(A.kg, A.t) > (dir > 0 ? 1 : 0.8) && d(B.kg, B.t) > 0.8 && (dir < 0 || A.kg - B.kg > A.t - B.t);
  // v0.10.231 : en maintien, seulement si le poids s'éloigne encore depuis trois semaines (un poids stabilisé un peu plus haut n'est pas une dérive)
  const k3 = addDays(k, -21), old = avg7(k3) ?? S.weights.filter((w) => w.date >= addDays(k, -35) && w.date <= addDays(k, -14)).sort((a, b) => Math.abs(daysBetween(a.date, k3)) - Math.abs(daysBetween(b.date, k3)))[0]?.kg;
  const drift = both && dir === 0 && old != null && Math.abs(A.kg - A.t) > 1.5 && Math.abs(B.kg - B.t) > 1.5 && (A.kg - old) * Math.sign(A.kg - A.t) >= (S.weights.filter((w) => w.date > addDays(k, -7) && w.date <= k).length >= 3 ? 0.4 : 0.8);   // une pesée isolée bouge plus qu'une moyenne
  // v0.10.315 : en prise de poids, la balance descend vraiment depuis trois semaines (mêmes seuils) : ce n'est plus un simple retard
  const lost = both && dir > 0 && old != null && old - A.kg >= (S.weights.filter((w) => w.date > addDays(k, -7) && w.date <= k).length >= 3 ? 0.4 : 0.8);
  const onPace = both && (A.kg - B.kg) * (dir || 1) >= (A.t - B.t) * (dir || 1) * 0.8;
  return { now, onPace, stale: stale > 14 ? stale : 0, target: t, gap: now != null && t != null ? now - (cur == null && lastW ? targetAt(lastW.date) ?? t : t) : null,   // v0.10.276 : sans pesée cette semaine, « 0,3 kg de retard » était fabriqué par le calendrier
    dir, behind, ahead, drift, lost, start: plan[0] || [...S.weights].sort((a, b) => a.date.localeCompare(b.date))[0], final: plan[plan.length - 1], today: S.weights.find((w) => w.date === k) };
}
/** Lecture du poids par rapport au plan : « dans les temps », « 0,8 kg de retard », « stable »… et sa couleur. */
export function weightTxt(W) {
  if (W.gap == null || (W.dir < 0 && typeof cycleRedFlag === 'function' && cycleRedFlag())) return { text: '', tone: '' };   // v0.10.275 : règles absentes : pas de « au-dessus du plan »
  if (W.stale) return { text: tr('dernière pesée il y a {n} jours', { n: W.stale }), tone: '' };   // v0.10.126
  const g = round1(W.gap);
  if (W.dir === 0) return Math.abs(g) <= 1 ? { text: tr('stable'), tone: 'good' } : { text: tr('{w} par rapport au plan', { w: `${g > 0 ? '+' : ''}${bwN(g)} ${BU()}` }), tone: 'warn' };
  // v0.9.92 · objectif atteint : on le dit, en vert (plus « plus vite que prévu » en orange)
  if (W.final && W.now != null && (W.dir < 0 ? W.now <= W.final.kg + 0.2 : W.now >= W.final.kg - 0.2)) return { text: tr('objectif atteint'), tone: 'good' };
  const on = g * W.dir >= -0.2;
  if (on) return { text: tr(g * W.dir > 1 ? (W.dir > 0 ? 'en avance' : 'plus vite que prévu') : 'dans les temps'), tone: g * W.dir > 1 && W.dir < 0 ? 'warn' : 'good' };
  return { text: W.dir > 0 ? tr('{w} de retard', { w: `${bwN(-g)} ${BU()}` }) : tr('{w} au-dessus du plan', { w: `${bwN(g)} ${BU()}` }), tone: 'warn' };
}

/* ---------- Repas : total du jour, et statut des calories ----------
   Le statut d'un jour vient du bilan rapide (Atteint / Presque / Non) s'il est donné,
   sinon des repas notés : ≥ 100 % = atteint (95 % une fois la journée passée), ≥ 85 % = presque, en dessous = non (une fois la journée passée). */
/** Jour affiché dans Nutrition (aujourd'hui par défaut, ou un jour passé à compléter). */
export const fday = () => (UI.foodDay && UI.foodDay < dk() ? UI.foodDay : dk());
export const mealsOf = (d) => S.meals?.[d] || [];
export const kcalOf = (d) => mealsOf(d).reduce((s, m) => s + (m.kcal || 0), 0);
export const protOf = (d) => mealsOf(d).reduce((s, m) => s + (m.p || 0), 0);
export const carbOf = (d) => mealsOf(d).reduce((s, m) => s + (m.c || 0), 0);
export const fatOf = (d) => mealsOf(d).reduce((s, m) => s + (m.f || 0), 0);
export const kcalToday = () => kcalOf(dk());

/* ---------- Activités en plus du programme (foot, course, vélo…) ----------
   Notées jour par jour, elles s'ajoutent à l'objectif de calories de ce jour-là. Dépense nette :
   (MET − 1) × poids × durée, MET tirés du Compendium des activités physiques, × l'intensité ressentie.
   On peut aussi taper le chiffre d'une montre : il est pris tel quel. */
export const SPORTS = [
  ['walk', 'Marche rapide', 4.3, 'steps'], ['run', 'Course à pied', 9.8, 'steps'], ['bike', 'Vélo', 7.5, 'bike'], ['swim', 'Natation', 7, 'waves'],
  ['foot', 'Football', 7, 'ball'], ['basket', 'Basket, hand, volley', 6.5, 'ball'], ['racket', 'Tennis, padel, badminton', 6.5, 'ball'], ['fight', 'Sport de combat', 9, 'zap'],
  ['hike', 'Randonnée', 6, 'steps'], ['climb', 'Escalade', 7.5, 'up'], ['dance', 'Danse', 5.5, 'heart'], ['yoga', 'Yoga, pilates, étirements', 2.8, 'heart'],
  ['ellip', 'Vélo elliptique', 5, 'activity'], ['row', 'Rameur', 7, 'waves'], ['rope', 'Corde à sauter', 11, 'heart'],
  ['cardio', 'Cardio, HIIT', 8, 'flame'], ['ski', 'Ski, glisse', 7, 'up'], ['work', 'Travaux, jardinage, déménagement', 4.5, 'dumbbell'],
];
export const SPORT: Record<string, any> = Object.fromEntries(SPORTS.map(([k, name, met, icon]) => [k, { k, name, met, icon }]));
export const INTENSITY: Record<string, { name: string; f: number }> = { easy: { name: 'Tranquille', f: 0.75 }, mid: { name: 'Normal', f: 1 }, hard: { name: 'Intense', f: 1.25 } };
export const actsOf = (d) => S.activities?.[d] || [];
export const actKcalOf = (d) => actsOf(d).reduce((s, a) => s + (a.kcal || 0), 0);
/** Calories d'une activité : MET × intensité, au poids actuel. */
export function sportKcal(sport, minutes, intensity = 'mid', bodyKg = weightStatus().now || S.settings.plan?.[0]?.kg || 70) {
  const s = SPORT[sport] || SPORT.cardio;
  return metKcalNet(s.met * (INTENSITY[intensity]?.f || 1), bodyKg, minutes);
}
export const metKcalNet = (met, bodyKg, minutes) => Math.max(0, Math.round((met - 1) * bodyKg * minutes / 60));
/** Objectif de calories d'un jour : la base + ce que les activités en plus ont brûlé. */
export const kcalGoalOf = (d) => (typeof mamaKcal === 'function' ? mamaKcal(d) ?? kcalBaseAt(d) : kcalBaseAt(d)) + actKcalOf(d);   // grossesse, allaitement : js/mama.ts

/** v0.9.82 · en sèche ou en maintien, dépasser l'objectif de plus de 10 % n'est pas « atteint » (grossesse et allaitement à part). */
export const foodOver = (d) => ['fat', 'fit'].includes(S.settings.goal) && !(typeof mamaKcal === 'function' && mamaKcal(d) != null)
  && !S.food[d] && kcalOf(d) > kcalGoalOf(d) * 1.1;
export function foodStatus(d) {
  if (S.food[d]) return S.food[d];
  const ms = mealsOf(d);
  if (!ms.length) return null;
  const r = kcalOf(d) / kcalGoalOf(d);
  if (foodOver(d)) return 'mid';
  if (r >= (d < dk() ? 0.95 : 1)) return 'ok';   // v0.10.255 : un repas ne se note pas à 5 % près ; le jour même, « Reste à manger » fait foi
  // v0.9.88 : en sèche ou en maintien, 90 à 110 % de l'objectif est un bon jour (manger un peu moins n'est pas un écart)
  if (r >= 0.9 && ['fat', 'fit'].includes(S.settings.goal) && !(typeof mamaKcal === 'function' && mamaKcal(d) != null)) return 'ok';
  if (r >= 0.85) return 'mid';
  return d < dk() ? 'no' : null;
}
/** Tous les jours avec un statut calories : { date: 'ok' | 'mid' | 'no' } */
export function foodMap() {
  const out = {};
  for (const d of new Set<any>([...Object.keys(S.food), ...Object.keys(S.meals || {})])) { const v = foodStatus(d); if (v) out[d] = v; }
  return out;
}

/** Bilan calories des 7 derniers jours (aujourd'hui inclus). */
export function foodWeek(k = dk()) {
  const days = [...Array(7)].map((_, i) => addDays(k, i - 6));
  const vals = days.map((d) => foodStatus(d));
  return { days, vals, ok: vals.filter((v) => v === 'ok').length, logged: vals.filter(Boolean).length };
}

/**
 * Conseil nutrition automatique, d'après la courbe de poids et la régularité des calories.
 * On ne propose de changer l'objectif qu'au plus une fois toutes les 2 semaines.
 */
export function nutritionAdvice(base = nutritionAdviceBase) {
  // cycle (js/cycle.ts) : plus de règles depuis 3 mois = jamais de déficit proposé ; rétention d'eau = on ne juge pas la balance
  if (typeof cycleRedFlag === 'function' && cycleRedFlag()) {
    const A: any = advisedNutrition(), k = A?.red ? A.kcal : 0, up = k > S.settings.kcal + 25;   // v0.10.275 : le déficit en cours est remis en question, pas seulement le suivant
    return { tone: 'warn', text: tr('Pas de règles depuis plus de 3 mois : parles-en à un médecin. Manger trop peu pour ce que l\'on dépense est une cause fréquente chez les sportives. Stedy ne te proposera pas de baisser tes calories.') + (up ? ` ${tr('En attendant, manger à hauteur de ce que tu dépenses est le plus sûr.')}` : ''),
      ...(up ? { action: 'kcal-up', kcal: k, label: tr('Revenir à {k} kcal (poids stable)', { k: nf(k) }) } : { action: 'cycle-open', label: tr('Voir mon cycle') }) };
  }
  // grossesse, début du post-partum, allaitement : calories fixées par js/mama.ts, pas de conseil fondé sur la balance
  if (typeof mamaKcal === 'function' && mamaKcal(dk()) != null) {
    const g = pregGain();
    if (g && g.gained > g.hi + 1) return { tone: 'info', text: tr('Ta prise de poids ({g}) est au-dessus du repère à ce terme ({lo} à {hi}). Parles-en à ta sage-femme : pas de régime pendant la grossesse.', { g: `${bwN(g.gained)} ${BU()}`, lo: bwN(g.lo), hi: `${bwN(g.hi)} ${BU()}` }) };
    if (g && g.gained < g.lo - 1) return { tone: 'info', text: tr('Ta prise de poids ({g}) est sous le repère à ce terme ({lo} à {hi}). Parles-en à ta sage-femme, et vérifie que tu manges assez pour ton activité.', { g: `${bwN(g.gained)} ${BU()}`, lo: bwN(g.lo), hi: `${bwN(g.hi)} ${BU()}` }) };
    const I: any = postInfo(), ask = S.cycle?.post?.bfAsk;
    if (I?.breast && (I.days >= 365 || (S.cycle.mode !== 'post' && I.days >= 90)) && !(ask && daysBetween(ask, dk()) < 90)) return { tone: 'info', text: tr('Tu allaites toujours ? Ton objectif compte encore environ 400 kcal par jour pour le lait.'), action: 'mama-bf', label: tr('Répondre') };
    return null;
  }
  const adv: any = base();
  const W1 = adv && !adv.goal && !adv.low && adv.action !== 'goal-set' ? weightStatus() : null;   // v0.10.255 : « le poids ne descend pas » non plus, le premier jour des règles
  if (W1 && (adv.action === 'kcal-down' || (adv.ask && W1.dir >= 0 && W1.gap > 0) || (W1.dir < 0 && W1.behind && !cycleLate())) && typeof cycleWater === 'function' && cycleWater()) return { ...(adv.ask ? { ask: 1 } : {}), tone: 'info', text: tr('Tu es dans les jours de rétention d\'eau (avant et au début des règles) : le poids peut monter sans que ce soit du gras. On refait le point après tes règles.') };
  // v0.10.315 : maigre, ou malade, on ne propose jamais de manger moins
  if ((adv?.action === 'kcal-down' || adv?.less) && (sickOn() || noDeficit(profileOf(), weightStatus().now))) return null;
  // v0.10.315 · changer l'objectif d'après la balance, c'est le coach (Stedy+). Seules les branches marquées adj ; tout le reste (santé, régularité, butées) est pour tous
  return adv?.adj && !plusOn() ? { lock: 1, tone: 'info', text: ownAdvice(adv.adj), action: 'plan-go', label: tr('Revoir mon objectif') } : adv;
}
/** Sans Stedy+ : ce qui se passe et quoi faire, sans nouveau chiffre. Jamais « mange moins » à qui veut perdre : sans plancher affiché, ce serait risqué. */
const sore = () => careZones().some((z) => ['lowback', 'hip', 'knee', 'ankle'].includes(z.z)), frail = () => profileOf().age >= 70 || !!mamaMode() || !!cutOf() || afterLeft() > 0, noWalk = () => sore() || frail();   // dos, hanche, genou, cheville à ménager : pas « marche plus »
const ownAdvice = (k: string) => (k === 'fast' && frail() ? tr('Ton poids monte plus vite que prévu. Garde tes repas et tes protéines, et allonge plutôt la durée de ton objectif.')
  : (k === 'loss' || k === 'up') && noWalk() ? tr(k === 'loss' ? 'Ton poids ne descend pas comme prévu, alors que tu tiens tes calories. Le calcul de départ est une estimation : allonge plutôt la durée de ton objectif.' : sore() ? 'Ton poids monte doucement ces dernières semaines. Tu pourras bouger un peu plus quand ta douleur sera passée.' : 'Ton poids monte doucement ces dernières semaines. Garde tes habitudes : on refait le point dans deux semaines.')
  : k === 'gain' ? tr('Ton poids ne monte pas comme prévu, alors que tu tiens tes calories. Le calcul de départ est une estimation, et tu dépenses sans doute un peu plus : une collation de plus par jour peut suffire.')
  : k === 'fast' ? tr('Ton poids monte plus vite que prévu, et trop vite, c\'est surtout du gras. Allège un peu tes repas, sans toucher aux protéines, ou allonge la durée de ton objectif.')
  : k === 'loss' ? tr('Ton poids ne descend pas comme prévu, alors que tu tiens tes calories. Le calcul de départ est une estimation : marche un peu plus chaque jour, ou allonge la durée de ton objectif.')
  : tr('Ton poids monte doucement ces dernières semaines. Marcher un peu plus chaque jour peut suffire à le garder stable.'));
export function nutritionAdviceBase() {
  if (typeof mamaNoGoal === 'function' && mamaNoGoal()) return null;   // v0.10.246 : enceinte ou jeune maman : la balance ne donne pas de conseil
  const K = (n) => nf(n);   // v0.10.8 : 1 950 kcal, comme ailleurs (1,950 en anglais)
  const W = weightStatus(), F = foodWeek(), st = S.settings;
  // v0.9.90 · objectif de poids atteint, ou plan terminé : on ne continue pas le déficit (ou le surplus) indéfiniment
  if (W.dir !== 0 && W.now != null && W.final && !(typeof mamaKcal === 'function' && mamaKcal() != null)) {
    const reached = W.dir < 0 ? W.now <= W.final.kg + 0.2 : W.now >= W.final.kg - 0.2, over = W.final.date < dk();
    if (reached || over) return { goal: reached ? 'reached' : 'over', kg: W.final.kg, early: reached ? daysBetween(dk(), W.final.date) : 0, tone: reached ? 'good' : 'info', text: reached ? tr('Objectif atteint : {w} ! Passe en maintien pour garder ce résultat, ou fixe-toi un nouvel objectif dans Profil.', { w: bwT(W.final.kg) }) : tr('Ton plan de poids est terminé. Passe en maintien, ou fixe-toi un nouvel objectif dans Profil.'), action: 'goal-set', label: tr('Passer en maintien'), g: 'fit' };
  }
  // v0.10.255 · trop peu mangé : avant tout le reste (l'app ne disait rien à 900 ou 1 100 kcal par jour). Malade, on mange moins : rien
  const A0: any = W.dir < 0 && typeof advisedNutrition === 'function' ? advisedNutrition() : null, low = A0?.under ? null : foodLow();
  if (low) return low.k === 'low' ? { low: 1, tone: 'warn', text: tr('Tu notes environ {a} kcal par jour, pour {b} prévues. Si rien ne manque, c\'est trop peu : remonte vers {b}, tu gardes ton muscle et ton énergie.', { a: K(low.a), b: K(low.b) }) }
    : { low: 1, tone: 'info', text: tr('Tes journées notées restent bien sous ton objectif. S\'il manque des repas, ajoute-les. Sinon, tu manges trop peu : remonte vers {b} kcal.', { b: K(low.b) }) };
  const since = daysBetween(st.kcalSince || '2000-01-01', dk()), settled = since >= 14, F2 = foodWeek(addDays(dk(), -7)), wk = weekAvg();
  // v0.10.245 : la semaine d'avant compte aussi (« malgré tes calories » après une seule bonne semaine), et pas de reproche dans les 7 jours qui suivent un changement
  const fresh = since < 7, before = F2.logged >= 4 && F2.ok < Math.min(5, F2.logged);
  // v0.9.88 : le conseil ne propose jamais de passer la butée (plancher, zone d'un mineur, sous-poids)
  const A: any = typeof advisedNutrition === 'function' ? advisedNutrition() : null;
  const lo = A ? (A.minor || A.under || A.red ? Math.max(A.lo || 0, A.under || A.red ? A.tdee - 25 : 0) : A.dir === 0 ? kcalBounds(-1, A.tdee, A.bmr, profileOf().sex, profileOf().level).hard.lo : A.lo || 0) : 0,
    // v0.10.229 : en perte de poids, jamais au-dessus du calcul conseillé (l'eau perdue au début faisait remonter les calories jusqu'à la dépense) ; en maintien, un plancher
    hi = A && A.dir < 0 && !A.red && !A.under ? Math.max(A.kcal, st.kcal) : A?.hi ?? Infinity;
  const upTo = Math.min(st.kcal + 200, hi), downTo = Math.max(st.kcal - 150, Math.ceil(lo / 50) * 50);
  const up = upTo > st.kcal ? { action: 'kcal-up', label: tr('Passer à {k} kcal', { k: K(upTo) }), kcal: upTo } : {}, down = downTo < st.kcal ? { action: 'kcal-down', label: tr('Passer à {k} kcal', { k: K(downTo) }), kcal: downTo } : {};
  const atFloor = !('action' in down), atTop = !('action' in up);
  // v0.10.315 · un ajustement d'après la balance (Stedy+). Avant 18 ans, ou poids sous le bas de la zone santé : le conseil et son bouton restent pour tous
  const P0 = profileOf(), adj = (k: string) => (isMinor(P0) || noDeficit(P0, W.now) ? {} : { adj: k });
  // v0.10.283 : moins de 4 jours connus sur 14 (repas notés, ou Atteint / Presque / Non) : on demande, on ne change rien (2 150, 2 350, 2 550, 2 750 proposées à qui n'avait jamais rien noté). « Tu perds plus vite que prévu » reste. ask : l'accueil n'en parle pas
  const known = [...Array(14)].map((_, i) => addDays(dk(), -i)).filter((d) => S.food[d] || foodNoted(d)), blind = known.length < 4;
  const askPlan = { ask: 1, tone: 'info', text: tr('Ton poids ne suit pas encore le plan, mais je ne sais pas ce que tu manges : note 3 ou 4 jours, ou touche Atteint, Presque ou Non le soir.') };
  // quatre jours cochés « Atteint » sur quatre connus : tenu (« que 4 jours sur 7 » répondait à qui venait de faire ce qu'on lui demande) ; un jour sur deux, presque tous ratés : pas « malgré tes calories »
  const okIn = known.filter((d) => foodStatus(d) === 'ok').length, loose = F.logged >= 4 ? F.ok < Math.min(5, F.logged) : okIn * 2 < known.length;
  // moins de 4 jours notés sur les 7 derniers : on compte ceux des deux semaines (« 0 jour sur 7 » répondait à qui n'avait rien noté cette semaine)
  const N = { k: K(st.kcal), n: okIn, m: known.length };
  if (W.dir > 0) {   // le poids doit monter
    if (W.behind) {
      if (fresh || (blind && !settled)) return null;
      if (blind) return askPlan;
      if (loose && F.logged < 4) return { tone: 'warn', text: tr(pl(okIn) ? 'Tu es sous la courbe, mais tu n\'as atteint tes {k} kcal que {n} jours sur les {m} notés. Avant d\'augmenter, vise la régularité.' : 'Tu es sous la courbe, mais tu n\'as atteint tes {k} kcal que {n} jour sur les {m} notés. Avant d\'augmenter, vise la régularité.', N) };
      if (loose) return { tone: 'warn', text: tr(pl(F.ok) ? 'Tu es sous la courbe, mais tu n\'as atteint tes {k} kcal que {n} jours sur 7. Avant d\'augmenter, vise la régularité.' : 'Tu es sous la courbe, mais tu n\'as atteint tes {k} kcal que {n} jour sur 7. Avant d\'augmenter, vise la régularité.', { k: K(st.kcal), n: F.ok }) };
      if (settled && before) return { tone: 'info', text: tr('Tu es sous la courbe, mais tu étais loin de tes calories la semaine d\'avant. Continue comme ces derniers jours : on fait le point dans une semaine.') };
      if (settled && atTop) return { tone: 'info', text: tr('Sous la courbe depuis 2 semaines, mais tes calories sont déjà au maximum conseillé : allonge plutôt la durée de ton objectif.') };
      if (settled) return { tone: 'warn', text: tr('Sous la courbe depuis 2 semaines malgré tes calories : passe à {k} kcal. Par exemple {a} et {b} en plus.', { k: K(upTo), a: tr(dietOk('Lait entier') ? 'un grand verre de lait entier' : 'un grand verre de boisson au soja'), b: tr((st.avoid || []).includes('g') ? 'une banane' : '40 g de flocons d\'avoine') }), ...up, ...(W.lost ? {} : adj('gain')) };
    }
    if (W.ahead && wk.n >= 4 && wk.kcal > wk.aim * 1.1) return { less: 1, tone: 'info', text: tr('Ton poids monte vite, et tu manges {a} kcal par jour pour {b} prévues : reviens à {b} avant de changer ton objectif.', { a: K(wk.kcal), b: K(wk.aim) }) };
    if (W.ahead && settled && !atFloor && blind) return { ask: 1, tone: 'info', text: tr('Ton poids monte plus vite que prévu, mais je ne sais pas ce que tu manges : note 3 ou 4 jours, ou touche Atteint, Presque ou Non le soir.') };
    if (W.ahead && settled && !atFloor) return { tone: 'info', text: tr('Tu prends du poids un peu vite, ce qui ajoute surtout du gras : passe à {k} kcal.', { k: K(downTo) }), ...down, ...adj('fast') };
  } else if (W.dir < 0) {   // le poids doit descendre
    // v0.10.231 : déjà au bas de la zone santé (ancien objectif, ou 70 ans passés entre-temps) : on propose le maintien, pas de bouger plus
    if (A?.under) return { tone: 'info', text: tr(A.minor && A.bmi >= 18.5 ? 'Avant 18 ans, pas besoin de descendre plus : ton corps grandit encore. Passe en maintien.' : profileOf().age >= 70 ? 'Ton poids est déjà bas pour ta taille et ton âge : Stedy ne propose pas de descendre plus. Passe en maintien.' : 'Ton poids est déjà bas pour ta taille : Stedy ne propose pas de descendre plus. Passe en maintien.'), action: 'goal-set', label: tr('Passer en maintien'), g: 'fit' };
    if (W.behind && (W.onPace || !settled || sickOn())) return null;   // v0.10.255 : 14 jours, pas 7 (0,3 kg attendus en 9 jours se perdent dans les variations)
    if (W.behind && blind) return askPlan;
    if (W.behind && loose && F.logged < 4) return { tone: 'warn', text: tr(pl(okIn) ? 'Le poids ne descend pas comme prévu, mais tu n\'as tenu tes {k} kcal que {n} jours sur les {m} notés. Avant de baisser, vise la régularité.' : 'Le poids ne descend pas comme prévu, mais tu n\'as tenu tes {k} kcal que {n} jour sur les {m} notés. Avant de baisser, vise la régularité.', N) };
    if (W.behind && loose) return { tone: 'warn', text: tr(pl(F.ok) ? 'Le poids ne descend pas comme prévu, mais tu n\'as tenu tes {k} kcal que {n} jours sur 7. Avant de baisser, vise la régularité.' : 'Le poids ne descend pas comme prévu, mais tu n\'as tenu tes {k} kcal que {n} jour sur 7. Avant de baisser, vise la régularité.', { k: K(st.kcal), n: F.ok }) };
    if (W.behind && settled && before) return { tone: 'info', text: tr('Le poids ne descend pas comme prévu, mais tu étais loin de tes calories la semaine d\'avant. Continue comme ces derniers jours : on fait le point dans une semaine.') };
    if (W.behind && settled && atFloor) return { tone: 'info', text: noWalk() || isMinor(P0) ? tr('Ton poids ne descend pas comme prévu, alors que tu tiens tes calories. Le calcul de départ est une estimation : allonge plutôt la durée de ton objectif.') : tr('Le poids ne descend pas comme prévu, mais tes calories sont déjà au plus bas conseillé : bouge un peu plus (marche) ou allonge la durée de ton objectif.') };
    if (W.behind && settled) return { tone: 'warn', text: tr('Le poids ne descend pas comme prévu depuis 2 semaines : passe à {k} kcal, en gardant les protéines.', { k: K(downTo) }), ...down, ...adj('loss') };
    if (W.ahead && settled && !atTop) return { tone: 'info', text: tr('Tu perds plus vite que prévu : au-delà, tu perds aussi du muscle. Remonte à {k} kcal.', { k: K(upTo) }), ...up };
  } else if (W.drift && settled) {
    if (W.gap > 0 ? atFloor : atTop) return null;
    // un poids qui descend sans être voulu reste signalé sur l'accueil, comme « tu perds plus vite que prévu » (72 ans, 3 kg en deux mois) ; il s'efface quand le poids se stabilise
    if (blind) return { ...(W.gap > 0 ? { ask: 1 } : {}), tone: 'info', text: W.gap > 0 ? tr('Ton poids monte plus vite que prévu, mais je ne sais pas ce que tu manges : note 3 ou 4 jours, ou touche Atteint, Presque ou Non le soir.') : tr('Ton poids descend sans que ce soit prévu, mais je ne sais pas ce que tu manges : note 3 ou 4 jours, ou touche Atteint, Presque ou Non le soir.') };
    return W.gap > 0 ? { tone: 'info', text: tr('Le poids monte doucement : passe à {k} kcal pour rester stable.', { k: K(downTo) }), ...down, ...adj('up') } : { tone: 'info', text: tr('Le poids descend doucement : passe à {k} kcal pour rester stable.', { k: K(upTo) }), ...up };
  }
  return null;
}

/** Évolution de chaque exercice : charge de la 1re séance → charge prescrite aujourd'hui. */
/** v0.10.266 · charge la plus lourde tenue au nombre de reps prévu, séries montées en route comprises (60, 60 puis 65 : 65). */
export const topW = (r) => (r?.w > 0 && Array.isArray(r.log) ? Math.max(r.w, ...r.log.filter((l) => l && l.w > 0 && l.reps >= r.reps).map((l) => l.w)) : r?.w);
/** v0.10.276 · Reps tenues sur toutes les séries d'un exercice (la plus petite, à la charge la plus lourde tenue). */
export const repsAt = (r) => { const W = topW(r) || 0, L = (Array.isArray(r.log) ? r.log : []).filter((l) => Math.abs((l.w ?? r.w ?? 0) - W) <= 0.01).map((l) => l.reps || 0); return L.length ? Math.min(...L) : (r.outcome === 'fail' || r.outcome === 'easy' ? (r.actual ?? r.reps) : r.reps) || 0; };   // une série plus lourde ratée (60 × 10, 10 puis 65 × 6) ne fait pas « 6 reps à 60 kg »
export function progressList() {
  const first = new Map<any, any>(), firstR = new Map<any, any>();
  // v0.10.195 : le point de départ est une charge vraiment soulevée (un exercice passé ne compte pas)
  for (const s of S.sessions) for (const r of s.results) if (r.w > 0 && r.outcome && r.outcome !== 'skip' && !first.has(norm(r.name))) { first.set(norm(r.name), topW(r)); firstR.set(norm(r.name), repsAt(r)); }   // assistance (charge négative) : hors liste
  // une seule lecture de l'historique : la charge la plus lourde réussie, et les reps tenues à cette charge
  const seen = new Set<any>(), out = [], bestOf = new Map<string, { w: number; r: number }>();
  for (const s of S.sessions) for (const r of s.results || []) if (r.w > 0 && (r.outcome === 'done' || r.outcome === 'easy')) {
    const k = norm(r.name), W = topW(r), b = bestOf.get(k); if (!b || W > b.w) bestOf.set(k, { w: W, r: repsAt(r) }); else if (W === b.w) b.r = Math.max(b.r, repsAt(r));
  }
  for (const t of S.templates) for (const x of t.exercises) {
    const n = norm(x.name);
    if (seen.has(n) || !first.has(n) || !(x.w > 0)) continue;
    seen.add(n);
    // v0.10.246 : l'arrivée aussi est une charge réussie, pas celle prévue la prochaine fois
    const b = bestOf.get(n), best = b?.w || 0, r0 = firstR.get(n) || 0;
    // à charge égale, les reps gagnées (« 60 → 60 kg » sous « Progrès » à quelqu'un qui avait pris deux reps partout)
    if (best) out.push({ name: x.name, from: first.get(n), to: best, ...(best === first.get(n) && b.r > r0 && r0 > 0 ? { r0, r1: b.r } : {}) });
  }
  const up = (p) => (p.to - p.from) / p.from + (p.r1 ? (p.r1 - p.r0) / 100 : 0);   // les charges d'abord, puis les reps
  return out.sort((a, b) => up(b) - up(a));
}
