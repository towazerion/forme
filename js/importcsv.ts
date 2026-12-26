/* Forme · importcsv.ts (v0.10.32) : reprendre son historique depuis Strong ou Hevy.
   L'utilisateur exporte un CSV depuis l'autre app (Strong : Réglages › Exporter les données ; Hevy : Profil › Réglages ›
   Exporter les séances), puis le choisit ici. Tout se passe sur le téléphone : rien n'est envoyé, rien n'est remplacé.
   Les séances sont AJOUTÉES (jamais d'écrasement) ; chacune garde une étiquette « src » : réimporter le même fichier n'ajoute rien.
   Les noms d'exercices reconnus prennent le nom du catalogue Forme (records et graphiques continus) ; les autres gardent leur nom.
   Échauffements et lignes de cardio (distance ou durée sans répétitions) sont ignorés ; v0.10.133 : planche/gainage en durée gardés (secondes). */
import { redoRecords } from './histedit.ts';
import { catalogOf, norm, $, CATALOG, S, U, dk, fmtDate, fold, fromKg, keepBefore, save } from './core.ts';
import { DICT_EN, enLoaded, nf, pl, tr } from './i18n.ts';
import { levelKeep } from './level.ts';
import { render } from './render.ts';
import { closeSheet, showSheet, toast } from './ui.ts';

const LB = 0.45359237;

/** CSV → lignes de cellules (guillemets, guillemets doublés, retours à la ligne entre guillemets ; virgule ou point-virgule). */
export function parseCSV(text: string): string[][] {
  const t = String(text || '').replace(/^\uFEFF/, '');
  const first = t.split(/\r?\n/, 1)[0] || '';
  const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const rows: string[][] = []; let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && t[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

// v0.10.121 : « 62,5 », « 1 234,5 », « 1.234,5 » et « 1,234.5 » : le dernier séparateur est la virgule décimale
const num = (v) => {
  let t = String(v ?? '').trim().replace(/[\s\u00a0\u202f]/g, '');
  const c = t.lastIndexOf(','), d = t.lastIndexOf('.');
  if (c >= 0 && d >= 0) t = c > d ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  else t = t.replace(',', '.');
  const n = parseFloat(t); return Number.isFinite(n) ? n : null;
};
/** v0.10.121 · « 6:30 PM » → 18 h 30 (exports en anglais américain). */
const h24 = (h, ap) => { let x = +(h || 12); if (/p/i.test(ap || '') && x < 12) x += 12; if (/a/i.test(ap || '') && x === 12) x = 0; return x; };
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
/** v0.10.134 · mois en anglais ou en français, abrégés ou non (« Jan », « janv. », « février », « août »…). */
const monthOf = (w: string) => {
  const k = w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f.]/g, '');
  if (/^juil/.test(k)) return 7;
  if (/^juin/.test(k)) return 6;
  if (/^fev/.test(k)) return 2;
  if (/^avr/.test(k)) return 4;
  if (/^mai$/.test(k)) return 5;
  if (/^aou/.test(k)) return 8;
  return MON[k.slice(0, 3)] || 0;
};
/** Ordre jour/mois des dates « 05/03/2026 » d'un fichier : un nombre > 12 tranche ; sinon jour d'abord, sauf téléphone réglé en anglais américain. */
export function dateOrder(values: string[]): 'dmy' | 'mdy' {
  let d = false, m = false;
  for (const v of values) { const x = String(v || '').trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-]\d{2,4}/); if (x) { if (+x[1] > 12) d = true; if (+x[2] > 12) m = true; } }
  if (d !== m) return d ? 'dmy' : 'mdy';
  return /^en-us/i.test(globalThis.navigator?.language || '') ? 'mdy' : 'dmy';
}
/** « 2023-01-15 10:30:00 », « 2023-01-15T10:30 », « 15 Jan 2023, 10:30 », « 15 janv. 2023 10:30 », « 15/01/2023 10:30 » → Date locale (ou null). */
export function parseWhen(v, order: 'dmy' | 'mdy' = 'dmy'): Date | null {
  const s = String(v || '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp][Mm])?)?/);
  // v0.10.188 : jour vérifié comme pour jj/mm (« 2023-02-30 » ne devient plus le 2 mars)
  if (m) { const d = new Date(+m[1], +m[2] - 1, +m[3], h24(m[4], m[7]), +(m[5] || 0), +(m[6] || 0)); return d.getDate() === +m[3] && d.getMonth() === +m[2] - 1 ? d : null; }
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?![\d])(?:[ T,]+(\d{1,2})[:h](\d{2})(?::(\d{2}))?\s*([AaPp][Mm])?)?/);   // v0.10.134
  if (m) {
    const day = order === 'mdy' ? +m[2] : +m[1], mon = order === 'mdy' ? +m[1] : +m[2], y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    const d = new Date(y, mon - 1, day, h24(m[4], m[7]), +(m[5] || 0), +(m[6] || 0));
    return mon >= 1 && mon <= 12 && d.getDate() === day ? d : null;
  }
  m = s.match(/^(\d{1,2}) ([^\d\s,]+) (\d{4}),? ?(?:à )?(\d{1,2})?[:h]?(\d{2})?\s*([AaPp][Mm])?/);
  if (m && monthOf(m[2])) { const d = new Date(+m[3], monthOf(m[2]) - 1, +m[1], h24(m[4], m[6]), +(m[5] || 0)); return d.getDate() === +m[1] ? d : null; }
  // v0.10.165 : sans année lisible (ligne décalée : « 12 », « 3 »), pas de séance fantôme en 2001
  if (!/\b(19|20)\d{2}\b/.test(s)) return null;
  const d = new Date(s);
  return isNaN(+d) ? null : d;
}
/** Durée Strong : « 1h 5m », « 45m », « 30s » ou un nombre de secondes. */
export function parseDur(v): number {
  const s = String(v || '').trim();
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(+s);
  const h = +(s.match(/(\d+)\s*h/)?.[1] || 0), mi = +(s.match(/(\d+)\s*m(?!s)/)?.[1] || 0), se = +(s.match(/(\d+)\s*s/)?.[1] || 0);
  return h * 3600 + mi * 60 + se;
}

/* ---------- Noms d'exercices : de l'anglais de Strong/Hevy vers le catalogue ---------- */
const STOP = new Set(['the', 'a', 'de', 'du', 'la', 'le', 'des', 'a', 'au', 'avec', 'with', 'on', 'en', 'et', 'and']);
const SYN: Record<string, string> = { barbell: 'barre', dumbbell: 'halteres', dumbbells: 'halteres', cable: 'poulie', machine: 'machine', smith: 'smith', bodyweight: '', weighted: 'leste', incline: 'incline', decline: 'decline', seated: 'assis', standing: 'debout', 'ez': 'ez' };
/** Clé de comparaison : mots en minuscules, sans accents ni ponctuation, triés (l'ordre « Bench Press (Barbell) » / « Barbell bench press » n'importe pas). */
export const exKey = (n) => [...new Set(fold(n).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter((w) => w && !STOP.has(w)))].sort().join(' ');
/** Noms courants de Strong et Hevy qui ne se déduisent pas mot à mot. */
const ALIAS: Record<string, string> = {
  'bench press barbell': 'Développé couché barre', 'bench press dumbbell': 'Développé couché haltères', 'incline bench press barbell': 'Développé incliné barre',
  'incline bench press dumbbell': 'Développé incliné haltères', 'squat barbell': 'Squat barre', 'back squat barbell': 'Squat barre', 'deadlift barbell': 'Soulevé de terre',
  'romanian deadlift barbell': 'Soulevé de terre roumain barre', 'romanian deadlift dumbbell': 'Soulevé de terre roumain haltères', 'overhead press barbell': 'Développé militaire barre',
  'shoulder press dumbbell': 'Développé militaire haltères', 'overhead press dumbbell': 'Développé militaire haltères', 'lat pulldown cable': 'Tirage vertical',
  'lat pulldown machine': 'Tirage vertical machine', 'seated row cable': 'Rowing assis', 'leg press': 'Presse à cuisses', 'leg press machine': 'Presse à cuisses',
  'leg extension machine': 'Leg extension', 'lying leg curl machine': 'Leg curl allongé', 'seated leg curl machine': 'Leg curl assis', 'pull up': 'Tractions', 'chin up': 'Tractions supination',
  'bicep curl dumbbell': 'Curl biceps haltère', 'hammer curl dumbbell': 'Curl marteau', 'triceps pushdown cable': 'Extension triceps poulie',
  'hip thrust barbell': 'Hip thrust barre', 'lateral raise dumbbell': 'Élévations latérales haltères', 'chest fly dumbbell': 'Écarté haltères', 'bent over row barbell': 'Rowing barre buste penché',
  'push up': 'Pompes', 'plank': 'Planche (secondes)', 'side plank': 'Gainage latéral (secondes)', 'dip': 'Dips', 'dips': 'Dips', 'calf raise standing': 'Mollets debout machine', 'standing calf raise': 'Mollets debout machine',
  // v0.10.215 · noms de Hevy et Strong, un par un (un export type : sur 212 noms courants, 99 reconnus avant, 202 après)
  'ab wheel': 'Roulette abdominale', 'arnold press dumbbell': 'Développé Arnold', 'back extension hyperextension': 'Extensions lombaires (banc à 45°)', 'bench dip': 'Dips sur banc',
  'bench press cable': 'Développé debout à la poulie', 'bench press close grip barbell': 'Développé couché prise serrée', 'close grip bench press': 'Développé couché prise serrée',
  'bicep curl barbell': 'Curl barre droite', 'bicep curl cable': 'Curl poulie', 'bicep curl machine': 'Curl biceps machine', 'bicycle crunch': 'Crunch bicyclette',
  'bulgarian split squat': 'Fentes bulgares', 'bulgarian split squat dumbbell': 'Fentes bulgares', 'burpee': 'Burpees', 'cable fly crossovers': 'Écarté poulie vis-à-vis',
  'cable crossover': 'Écarté poulie vis-à-vis', 'cable pull through': 'Pull-through à la poulie', 'calf press machine': 'Mollets à la presse', 'calf press on leg press': 'Mollets à la presse',
  'chest dip': 'Dips', 'chest dip weighted': 'Dips', 'triceps dip': 'Dips', 'triceps dip weighted': 'Dips', 'chest fly machine': 'Pec deck (butterfly)', 'chest press machine': 'Chest press',
  'iso lateral chest press machine': 'Chest press convergente', 'chest supported incline row dumbbell': 'Rowing haltères appui poitrine', 'dead hang': 'Suspension (secondes)',
  'decline bench press barbell': 'Développé décliné barre', 'decline chest press machine': 'Développé décliné machine', 'decline push up': 'Pompes déclinées (pieds surélevés)',
  'diamond push up': 'Pompes diamant', 'ez bar biceps curl': 'Curl barre EZ', 'bicep curl ez bar': 'Curl barre EZ', 'farmers walk': 'Marche du fermier haltères (secondes)',
  'farmer s walk': 'Marche du fermier haltères (secondes)', 'hammer curl cable': 'Curl poulie à la corde', 'hanging knee raise': 'Relevés de genoux suspendu',
  'hanging leg raise': 'Relevés de jambes', 'incline bench press smith machine': 'Développé incliné à la Smith machine', 'incline chest fly dumbbell': 'Écarté incliné haltères',
  'incline chest press machine': 'Développé incliné machine', 'incline push up': 'Pompes surélevées (mains sur un support)', 'incline push ups': 'Pompes surélevées (mains sur un support)',
  'inverted row': 'Rowing inversé (sous une table ou une barre)', 'iso lateral row machine': 'Rowing machine appui pectoral', 'lat pulldown close grip cable': 'Tirage prise serrée',
  'lat pulldown wide grip cable': 'Tirage vertical prise large', 'lat pulldown underhand cable': 'Tirage vertical supination', 'reverse grip lat pulldown cable': 'Tirage vertical supination',
  'leg press horizontal machine': 'Presse à cuisses horizontale', 'seated leg press machine': 'Presse à cuisses horizontale', 'leg raise parallel bars': 'Relevés de genoux à la chaise romaine',
  'knee raise captain s chair': 'Relevés de genoux à la chaise romaine', 'lunge dumbbell': 'Fentes haltères', 'lying leg raise': 'Relevés de jambes allongé',
  'mountain climber': 'Grimpeur (mountain climber)', 'nordic hamstrings curls': 'Nordic curl', 'nordic hamstring curl': 'Nordic curl',
  'overhead press smith machine': 'Développé épaules à la Smith machine', 'pallof press': 'Pallof press poulie', 'pallof press cable': 'Pallof press poulie', 'pendlay row barbell': 'Rowing Pendlay',
  'preacher curl barbell': 'Curl pupitre barre EZ', 'preacher curl ez bar': 'Curl pupitre barre EZ', 'pull up assisted': 'Tractions assistées', 'chin up assisted': 'Tractions assistées',
  'pull up weighted': 'Tractions', 'chin up weighted': 'Tractions supination', 'wide pull up': 'Tractions prise large', 'push up knees': 'Pompes sur les genoux', 'push up weighted': 'Pompes',
  'rear delt reverse fly cable': 'Oiseau poulie vis-à-vis', 'rear delt reverse fly dumbbell': 'Oiseau haltères', 'rear delt reverse fly machine': 'Oiseau machine',
  'reverse fly dumbbell': 'Oiseau haltères', 'reverse fly machine': 'Oiseau machine', 'renegade row dumbbell': 'Rowing renégat', 'reverse curl barbell': 'Curl inversé barre EZ',
  'reverse curl ez bar': 'Curl inversé barre EZ', 'reverse curl dumbbell': 'Curl inversé haltères', 'reverse curl cable': 'Curl inversé poulie', 'seated wrist curl barbell': 'Flexions des poignets barre EZ', 'wrist curl barbell': 'Flexions des poignets barre EZ',
  'wrist curl dumbbell': 'Flexions des poignets haltères', 'reverse wrist curl dumbbell': 'Extensions des poignets haltères', 'plate pinch': 'Pince de disque (secondes)', 'towel hang': 'Suspension à la serviette (secondes)',
  'neck curl': 'Flexion du cou au disque', 'neck extension': 'Extension du cou au disque', 'lying neck curls weighted': 'Flexion du cou au disque', 'lying neck extension weighted': 'Extension du cou au disque', 'lying neck curls': 'Lever la tête, allongé sur le dos',
  'reverse lunge dumbbell': 'Fentes arrière haltères', 'rope straight arm pulldown': 'Pullover poulie à la corde', 'straight arm lat pulldown cable': 'Pullover poulie haute',
  'russian twist weighted': 'Russian twist', 'seated cable row v grip cable': 'Rowing assis', 'seated cable row bar wide grip': 'Rowing poulie prise large',
  'seated row machine': 'Rowing machine appui pectoral', 'seated dip machine': 'Dips machine', 'seated incline curl dumbbell': 'Curl incliné haltères',
  'seated overhead press dumbbell': 'Développé militaire haltères', 'shoulder press machine': 'Développé épaules machine', 'shoulder press machine plates': 'Développé épaules machine',
  'shoulder taps': 'Planche toucher d\'épaules', 'shrug barbell': 'Shrugs barre', 'shrug dumbbell': 'Shrugs haltères', 'shrug machine': 'Shrugs machine',
  'single arm cable row': 'Rowing poulie basse un bras', 'single arm lat pulldown': 'Tirage vertical un bras', 'single arm triceps pushdown cable': 'Extension triceps poulie un bras',
  'single leg extensions': 'Leg extension une jambe', 'single leg press machine': 'Presse à cuisses une jambe', 'single leg standing calf raise dumbbell': 'Mollets une jambe haltère',
  'sissy squat weighted': 'Sissy squat', 'skullcrusher barbell': 'Barre au front (EZ)', 'skullcrusher dumbbell': 'Barre au front haltères', 'standing calf raise barbell': 'Mollets debout barre',
  'standing calf raise smith': 'Mollets à la Smith machine', 'step up': 'Step-up (poids du corps)', 'straight leg deadlift': 'Soulevé de terre jambes tendues',
  'stiff leg deadlift barbell': 'Soulevé de terre jambes tendues', 'triceps extension dumbbell': 'Extension triceps haltère nuque',
  'triceps kickback dumbbell': 'Kickback haltère', 'triceps pushdown': 'Extension triceps poulie', 'triceps pushdown cable straight bar': 'Extension triceps poulie',
  'upright row barbell': 'Tirage menton barre EZ', 'v up': 'V-ups', 'wall sit': 'Chaise contre un mur (secondes)', 'zottman curl dumbbell': 'Curl Zottman', 'dumbbell row': 'Rowing haltère un bras',
  'bent over one arm row dumbbell': 'Rowing haltère un bras', 'good morning': 'Good morning barre', 'hip abductor machine': 'Abducteurs machine', 'hip adductor machine': 'Adducteurs machine',
  'goblet squat kettlebell': 'Goblet squat kettlebell', 'kettlebell swing': 'Swing kettlebell', 'copenhagen plank': 'Planche Copenhague (secondes)', 'hollow hold': 'Gainage creux (secondes)',
  'flutter kicks': 'Battements de jambes (secondes)',
};
/** v0.10.50 · alias vérifiés contre le catalogue (les tests le garantissent) : avant, 8 visaient des noms absents et restaient sans effet. */
export const IMPORT_ALIAS = ALIAS;
let NAMES: Map<string, string> | null = null;
/** Index : clé → nom du catalogue, à partir des noms français ET de leur traduction anglaise. */
function names() {
  if (NAMES) return NAMES;
  // v0.10.188 : index gardé seulement une fois les noms anglais chargés (sinon un premier essai hors ligne le figeait sans eux)
  const map = new Map<string, string>();
  if (enLoaded()) NAMES = map;
  const all = Object.values(CATALOG).flat().map((x: any) => x[0]);
  for (const fr of all) {
    map.set(exKey(fr), fr);
    if (DICT_EN[fr]) map.set(exKey(DICT_EN[fr]), fr);
  }
  for (const [k, fr] of Object.entries(ALIAS)) if (all.includes(fr)) map.set(exKey(k), fr);
  return map;
}
/** Nom Forme pour un nom venu d'ailleurs (null si inconnu : on garde alors le nom d'origine). */
export function matchEx(name: string): string | null {
  const N = names(), k = exKey(name);
  if (N.has(k)) return N.get(k);
  const syn = exKey(k.split(' ').map((w) => SYN[w] ?? w).join(' '));   // « barbell » → « barre », etc.
  return N.get(syn) || null;
}

/* ---------- Lecture d'un export ---------- */
type Row = { key: string, title: string, when: Date, dur: number, ex: string, w: number | null, reps: number | null, sec?: boolean };
export type Parsed = { app: 'strong' | 'hevy', rows: Row[], warm: number, cardio: number, unitKnown: boolean, unit: 'kg' | 'lb' };
/** v0.10.133 · planche et gainage notés en durée (sans répétitions ni distance) : dans Forme, ces exercices « (secondes) » comptent les secondes à la place des répétitions. */
const isTimed = (ex: string) => / \(secondes\)$/.test(matchEx((ex || '').trim()) || '');
const timedReps = (ex: string, sec, dist) => (num(sec) > 0 && !(num(dist) > 0) && isTimed(ex) ? Math.min(600, Math.round(num(sec))) : 0);
export function readExport(text: string): Parsed | null {
  const rows = parseCSV(text);
  if (rows.length < 2) return null;
  const H = rows[0].map((h) => h.trim().toLowerCase()), col = (n) => H.indexOf(n);
  const out: Row[] = []; let warm = 0, cardio = 0;
  if (col('exercise_title') >= 0 && col('start_time') >= 0) {   // Hevy
    const ord = dateOrder(rows.slice(1).map((r) => r[col('start_time')])), lbs = col('weight_lbs') >= 0, wc = lbs ? col('weight_lbs') : col('weight_kg');
    for (const r of rows.slice(1)) {
      const when = parseWhen(r[col('start_time')], ord); if (!when || +when > Date.now() + 864e5) continue;
      if (/warm/i.test(r[col('set_type')] || '')) { warm++; continue; }
      const own = num(r[col('reps')]) > 0 ? num(r[col('reps')]) : 0, sec = timedReps(r[col('exercise_title')], r[col('duration_seconds')], r[col('distance_km')] ?? r[col('distance_miles')]), reps = sec || own;
      if (!reps) { cardio++; continue; }
      const end = parseWhen(r[col('end_time')], ord);
      out.push({ key: `${r[col('title')]}|${r[col('start_time')]}`, title: r[col('title')] || 'Séance', when, dur: end ? Math.max(0, Math.round((+end - +when) / 1000)) : 0,
        ex: (r[col('exercise_title')] || '').trim(), w: num(r[wc]), reps, sec: sec > 0 });
    }
    return out.length ? { app: 'hevy', rows: out, warm, cardio, unitKnown: wc >= 0, unit: lbs ? 'lb' : 'kg' } : null;
  }
  if (col('exercise name') >= 0 && col('date') >= 0) {   // Strong
    // v0.10.121 : les exports récents écrivent l'unité dans l'en-tête (« Weight (kg) », « Weight (lbs) », « Duration (sec) »)
    const ord = dateOrder(rows.slice(1).map((r) => r[col('date')])), pre = (n) => H.findIndex((h) => h === n || h.startsWith(n + ' (')), wi = pre('weight'), di = pre('duration'), ui = col('weight unit');
    const hu = (H[wi] || '').match(/\((kgs?|lbs?)\)/)?.[1], fu = ui >= 0 ? (rows.slice(1).map((r) => (r[ui] || '').trim().toLowerCase()).find(Boolean) || '') : '';
    const su: 'kg' | 'lb' | null = hu ? (hu.startsWith('lb') ? 'lb' : 'kg') : /^lb/.test(fu) ? 'lb' : /^kg/.test(fu) ? 'kg' : null;
    for (const r of rows.slice(1)) {
      const when = parseWhen(r[col('date')], ord); if (!when || +when > Date.now() + 864e5) continue;
      if (/^w/i.test((r[col('set order')] || '').trim())) { warm++; continue; }
      const own = num(r[col('reps')]) > 0 ? num(r[col('reps')]) : 0, sec = timedReps(r[col('exercise name')], r[pre('seconds')], r[pre('distance')]), reps = sec || own;
      if (!reps) { cardio++; continue; }
      out.push({ key: `${r[col('workout name')]}|${r[col('date')]}`, title: r[col('workout name')] || 'Séance', when, dur: parseDur(r[di]),
        ex: (r[col('exercise name')] || '').trim(), w: num(r[wi]), reps, sec: sec > 0 });
    }
    return out.length ? { app: 'strong', rows: out, warm, cardio, unitKnown: !!su, unit: su || U() } : null;
  }
  return null;
}
/** v0.10.50 · identifiant tiré de la séance d'origine : le même fichier importé sur deux appareils avant la synchro
    donne les mêmes id, et la fusion à 3 sources les reconnaît au lieu de doubler chaque séance. */
export function importId(src: string) {
  let h1 = 5381, h2 = 52711;
  for (let i = 0; i < src.length; i++) { const c = src.charCodeAt(i); h1 = (h1 * 33) ^ c; h2 = (h2 * 31) ^ c; }
  return 'imp' + (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
}
/** Lignes → séances Forme (poids convertis dans l'unité de l'app). Les séances déjà importées sont écartées. */
export function toSessions(P: Parsed, unit: 'kg' | 'lb' = P.unit) {
  const have = new Set(S.sessions.map((s) => s.src).filter(Boolean));
  // v0.10.165 : même séance réimportée depuis un export dans une autre langue ou après un renommage : reconnue à son heure de début (à la minute)
  const minute = (t) => Math.round(t / 60000);
  const haveAt = new Set(S.sessions.filter((s) => typeof s.src === 'string' && s.src.startsWith(`${P.app}:`) && Number.isFinite(s.end)).map((s) => minute(s.end - (s.duration || 0) * 1000)));
  const byW = new Map<string, Row[]>();
  for (const r of P.rows) { if (!byW.has(r.key)) byW.set(r.key, []); byW.get(r.key).push(r); }
  const conv = (w) => (w == null || w <= 0 ? 0 : Math.round(fromKg(unit === 'lb' ? w * LB : w) * 100) / 100);
  const sessions = [], matched = new Set<string>(), kept = new Set<string>(); let dup = 0;
  for (const [key, rs] of byW) {
    const src = `${P.app}:${key}`;
    if (have.has(src) || haveAt.has(minute(+rs[0].when))) { dup++; continue; }
    const byEx = new Map<string, Row[]>();
    for (const r of rs) { if (!r.ex) continue; const k = isTimed(r.ex) && !r.sec ? `${r.ex}\u0001` : r.ex; if (!byEx.has(k)) byEx.set(k, []); byEx.get(k).push(r); }   // un exercice tenu : les lignes en secondes d'un côté, celles en répétitions de l'autre
    const results = [...byEx].map(([kx, sets]) => {
      const ex = kx.replace('\u0001', '');
      // v0.10.218 : noté en répétitions (sans durée), un exercice « (secondes) » garde son nom d'origine : 30 reps ne sont pas 30 s
      const m = matchEx(ex), fr = m && isTimed(ex) && !sets.some((x) => x.sec) ? null : m; (fr ? matched : kept).add(ex);
      // v0.10.188 : une série au-delà de 500 kg (faute de frappe « 1000 » pour « 100,0 ») est écartée : sinon ce record faux ne serait jamais battu
      const ok = sets.filter((x) => !(x.w > 0 && (unit === 'lb' ? x.w * LB : x.w) > 500));
      if (!ok.length) return null;
      const help = /assist/i.test(fr || '') ? -1 : 1;   // v0.10.215 : dans ces applis, la charge des tractions assistées est l'aide ; dans Forme elle est négative
      const log = ok.map((x) => ({ w: conv(x.w) * help || 0, reps: Math.round(x.reps) }));
      const top = log.reduce((a, b) => (b.w > a.w || (b.w === a.w && b.reps > a.reps) ? b : a));
      return { name: fr || ex, sets: log.length, reps: top.reps, w: top.w || null, outcome: 'done', actual: null, next: null, record: false, log, bw: !top.w, imp: P.app };
    }).filter(Boolean);
    if (!results.length) continue;
    const w0 = rs[0].when;
    sessions.push({ id: importId(src), name: rs[0].title, date: dk(w0), end: +w0 + (rs[0].dur || 0) * 1000, duration: rs[0].dur || 0, results, src });
  }
  sessions.sort((a, b) => a.date.localeCompare(b.date) || a.end - b.end);
  return { sessions, dup, matched: matched.size, kept: kept.size };
}
/** v0.10.222 · Noms gardés tels quels par un ancien import et reconnus depuis : ancien nom → nom de Forme. */
export function oldNames(): Map<string, string> {
  const m = new Map<string, string>();
  for (const s of S.sessions) for (const r of s.results || []) {
    if (!r.imp || m.has(r.name) || catalogOf(r.name)) continue;
    const fr = matchEx(r.name); if (fr && !/ \(secondes\)$/.test(fr)) m.set(r.name, fr);
  }
  return m;
}
const topSet = (log) => log.reduce((a, b) => (!a || b.w > a.w || (b.w === a.w && b.reps > a.reps) ? b : a), null);
/** Les renomme partout : séances, objectif de charge et note de réglages. Sinon l'exercice aurait deux courbes, et l'objectif n'avancerait plus. */
export function renameOld() {
  const m = oldNames(); if (!m.size) return 0;
  S.sessions = S.sessions.map((s) => {
    if (!(s.results || []).some((r) => r.imp && m.has(r.name))) return s;
    const results = [], renamed = new Set(s.results.filter((r) => r.imp && m.has(r.name)).map((r) => m.get(r.name)));
    for (const r of s.results) {
      const fr = r.imp ? m.get(r.name) || (renamed.has(r.name) ? r.name : null) : null; if (!fr) { results.push(r); continue; }
      let x = { ...r, name: fr };
      if (/assist/i.test(fr) && r.name !== fr) { const log = (r.log || []).map((l) => ({ ...l, w: l.w > 0 ? -l.w : l.w || 0 })), t = topSet(log); x = { ...x, log, ...(t ? { w: t.w || null, reps: t.reps, bw: !t.w } : {}) }; }
      // déjà un résultat de ce nom dans la séance : les séries sont réunies
      const k = results.findIndex((y) => y.name === fr && y.imp && y.log && x.log);
      if (k < 0) { results.push(x); continue; }
      const log = [...results[k].log, ...x.log], t = topSet(log); results[k] = { ...results[k], log, sets: log.length, w: t.w || null, reps: t.reps, bw: !t.w };
    }
    return { ...s, results };
  });
  for (const [a, b] of m) {
    if (!/assist/i.test(b) && Array.isArray(S.goals)) S.goals = S.goals.map((g) => (g.x === a && !S.goals.some((o) => o.x === b) ? { ...g, x: b } : g));
    const memo = S.exMemo; if (memo?.[norm(a)] && !memo[norm(b)]) { S.exMemo = { ...memo, [norm(b)]: memo[norm(a)] }; delete S.exMemo[norm(a)]; }
    if (/assist/i.test(b)) continue;   // la charge y change de sens : le programme garde son nom
    for (const t of S.templates || []) if (!t.exercises?.some((x) => norm(x.name) === norm(b))) for (const x of t.exercises || []) if (norm(x.name) === norm(a)) x.name = b;
    for (const o of [S.library, S.settings?.bars]) if (o && norm(a) in o) { if (!(norm(b) in o)) o[norm(b)] = o[norm(a)]; delete o[norm(a)]; }
  }
  return m.size;
}
/** Ajoute les séances (triées par date avec celles déjà là). Jamais de suppression ni de remplacement. */
export function addSessions(list) {
  if (!list.length) return 0;
  renameOld();
  S.sessions = [...S.sessions, ...list].sort((a, b) => String(a.date).localeCompare(String(b.date)) || (a.end || 0) - (b.end || 0));
  redoRecords(new Set(list.flatMap((s) => (s.results || []).map((r) => norm(r.name)))), list.map((s) => String(s.date)).sort()[0]);   // v0.10.234 : trophées recalculés avec l'historique ajouté
  save();
  return list.length;
}

/* ---------- Écran ---------- */
let PENDING: Parsed | null = null, UNIT: 'kg' | 'lb' = 'kg';
const fmtD = (d) => fmtDate(d, { day: 'numeric', month: 'short', year: 'numeric' });
function sheetHTML() {
  const P = PENDING, R = toSessions(P, UNIT), n = R.sessions.length, old = oldNames().size;
  const span = !n ? '' : R.sessions[0].date === R.sessions[n - 1].date ? fmtD(R.sessions[0].date) : `${fmtD(R.sessions[0].date)} → ${fmtD(R.sessions[n - 1].date)}`;
  const skipped = [P.warm ? tr(pl(P.warm) ? '{n} séries d\'échauffement' : '{n} série d\'échauffement', { n: nf(P.warm) }) : '', P.cardio ? tr(pl(P.cardio) ? '{n} lignes de cardio' : '{n} ligne de cardio', { n: nf(P.cardio) }) : ''].filter(Boolean).join(' · ');
  return `<p class="small muted" style="margin:0 0 12px">${tr('Fichier {a} : les séances s\'ajoutent à ton historique. Rien n\'est remplacé ni envoyé.', { a: P.app === 'hevy' ? 'Hevy' : 'Strong' })}</p>
    <div class="card soft imp-sum">
      <b>${n ? tr(pl(n) ? '{n} séances à ajouter' : '{n} séance à ajouter', { n: nf(n) }) : tr('Rien de nouveau à ajouter')}</b>
      ${span ? `<small>${span}</small>` : ''}
      ${R.matched || R.kept ? `<small>${[R.matched ? tr(pl(R.matched) ? '{n} exercices reconnus' : '{n} exercice reconnu', { n: R.matched }) : '', R.kept ? tr(pl(R.kept) ? '{n} gardés sous leur nom' : '{n} gardé sous son nom', { n: R.kept }) : ''].filter(Boolean).join(' · ')}</small>` : ''}
      ${R.dup ? `<small>${tr(pl(R.dup) ? '{n} séances déjà importées, ignorées' : '{n} séance déjà importée, ignorée', { n: R.dup })}</small>` : ''}
      ${old ? `<small>${tr(pl(old) ? '{n} exercices d\'un ancien import reconnus : leur nom sera mis à jour' : '{n} exercice d\'un ancien import reconnu : son nom sera mis à jour', { n: old })}</small>` : ''}
      ${skipped ? `<small>${tr('Ignoré : {x}', { x: skipped })}</small>` : ''}
    </div>
    ${P.unitKnown ? '' : `<div class="section-label">${tr('Unité des charges dans ce fichier')}</div>
      <div class="seg mini portion-mode imp-unit" role="group" aria-label="${tr('Unité des charges dans ce fichier')}">${(['kg', 'lb'] as const).map((u) => `<button class="${UNIT === u ? 'on' : ''}" data-action="imp-unit" data-u="${u}" aria-pressed="${UNIT === u}">${u}</button>`).join('')}</div>`}
    <p class="small muted" style="margin:12px 2px">${tr('Les séances importées comptent dans tes records, tes graphiques, tes badges, ta série et ton niveau de force. Ton programme ne change pas.')}</p>
    <button class="primary block" data-action="imp-go" ${n || old ? '' : 'disabled'}>${tr(n || !old ? 'Ajouter à mon historique' : 'Mettre à jour les noms')}</button>
    <button class="plain block" data-action="imp-cancel">${tr('Annuler')}</button>`;
}
export function openImport(text: string) {
  const P = readExport(text);
  if (!P) { toast(tr('Ce fichier n\'est pas un export Strong ou Hevy reconnu')); return; }
  PENDING = P; UNIT = P.unit;
  $('#sheet-title').textContent = tr('Importer mon historique');
  $('#sheet-body').innerHTML = sheetHTML();
  showSheet();
}
export const ACTIONS_IMPORT = {
  'imp-pick': () => $('#csv-file')?.click(),
  // v0.10.188 : le focus reste sur l'unité choisie (le contenu de la feuille est refait)
  'imp-unit': (el) => { UNIT = el.dataset.u === 'lb' ? 'lb' : 'kg'; $('#sheet-body').innerHTML = sheetHTML(); $(`#sheet-body [data-action="imp-unit"][data-u="${UNIT}"]`)?.focus({ preventScroll: true }); },
  'imp-cancel': () => { PENDING = null; closeSheet(); },
  'imp-go': () => {
    if (!PENDING) return;
    const R = toSessions(PENDING, UNIT);
    const kept = keepBefore(undefined, R.sessions.map((s) => `sessions ${s.id}`));   // v0.10.105 : l'import Strong/Hevy s'annule aussi (Réglages › Données), comme un fichier
    const n = addSessions(R.sessions), fixed = n ? 0 : renameOld(); if (fixed) save();
    // v0.10.188 : niveau recalé sans fête (sinon la séance suivante fêtait « Or → Or »)
    levelKeep();
    PENDING = null; closeSheet(); render();
    toast((fixed ? tr('Noms mis à jour') : tr(pl(n) ? '{n} séances ajoutées à ton historique' : '{n} séance ajoutée à ton historique', { n: nf(n) })) + (kept ? '' : ` · ${tr('pas de place pour une copie : import non annulable')}`));   // v0.10.136
  },
};
export const csvPick = '<input type="file" id="csv-file" accept=".csv,text/csv,text/comma-separated-values" hidden>';
