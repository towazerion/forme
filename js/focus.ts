/* Forme · focus.ts (v0.10.318) : « Mes priorités ». Un but (dos en V, bras, fessiers…) ou 1 à 3 muscles précis, et le programme penche de ce côté.
   Rien n'est tiré au hasard : on part du programme que Forme aurait fait (plan.ts › buildProgram), puis on déplace des séries, une par une.
   - les muscles choisis montent (BUMP, puis HI au plus), passent plus tôt dans la séance et reviennent au moins deux fois par semaine ;
   - la durée choisie ne bouge pas : ce qui monte est pris aux autres, jamais sous l'entretien (floorOf), jamais un mouvement de base en moins, jamais plus pousser que tirer ;
   - un débutant ne reçoit qu'un petit accent ; avant 16 ans et dès 65 ans aussi. Dès 60 ans, les autres muscles gardent 80 % de leurs séries (Bickel, 2011 : un tiers du volume ne suffit plus).
   Les chiffres suivent la recherche sur le volume par muscle. Une série indirecte compte pour une demie, comme dans stats.ts.
   Sans priorité, buildProgram ne passe jamais par ici : le programme reste le même qu'avant. */
import { careLoad, neckShut, neckSoft } from './care.ts';
import { ALSO, CATALOG, JOINT, S, U, capacityOf, catalogOf, dk, equipSet, fits, fold, groupOf, lvOf, newExercise, norm, uid } from './core.ts';
import { own } from './i18n.ts';
import { mamaAdjust, mamaFlag, mamaMode, pregInfo } from './mama.ts';
import { COMPOUND, isMinor, planExercise, tplMinutes } from './plan.ts';
import { shortGroup } from './session.ts';
import { MUSCLE_RANGE, setCredit } from './stats.ts';

/* ---------- Muscles précis ----------
   Plus fin que les groupes du catalogue, sans y toucher. ex : les exercices qui le visent, du plus au moins intéressant ; half : ceux qui aident (une demi-série).
   v, z : la vue et les zones du corps dessiné. big : gros muscle (plafond plus haut). late : reste en fin de séance. x : pas un muscle (but « polyvalent »), jamais proposé à la carte. */
type Row = any[];
type Target = { n: string; g: string; fam: 'push' | 'pull' | 'low' | 'mid'; v: 'f' | 'b'; z: string[]; hi: [number, number, number]; ex: string[]; more?: (n: string, g: string, P: string) => boolean; half?: (n: string, g: string, P: string) => boolean; late?: boolean; x?: boolean; first?: 'swap' };
const BIG_HI: [number, number, number] = [12, 16, 20], MID_HI: [number, number, number] = [10, 14, 18], LOW_HI: [number, number, number] = [8, 10, 12];
export const TARGETS: Record<string, Target> = {
  upchest: { n: 'Haut des pectoraux', g: 'Pectoraux', fam: 'push', v: 'f', z: ['chest'], hi: LOW_HI, first: 'swap',
    ex: ['Développé incliné haltères', 'Développé incliné machine', 'Développé incliné barre', 'Développé incliné convergent', 'Développé incliné à la Smith machine', 'Écarté incliné haltères', 'Écarté poulie basse', 'Développé incliné élastique', 'Pompes déclinées (pieds surélevés)'],
    half: (n, g, P) => g === 'Pectoraux' && P === 'hpush' && !/decline|dips/.test(n) },
  chest: { n: 'Pectoraux', g: 'Pectoraux', fam: 'push', v: 'f', z: ['chest'], hi: BIG_HI, more: (n, g) => g === 'Pectoraux',
    ex: ['Développé couché barre', 'Chest press', 'Développé couché haltères', 'Développé incliné haltères', 'Développé incliné machine', 'Écarté poulie vis-à-vis', 'Pec deck (butterfly)', 'Chest press convergente', 'Écarté haltères', 'Dips', 'Développé debout élastique', 'Écarté élastique', 'Pompes', 'Pompes déclinées (pieds surélevés)', 'Pompes surélevées (mains sur un support)', 'Pompes sur les genoux', 'Pompes contre un mur'] },
  side: { n: 'Côtés d\'épaules', g: 'Épaules', fam: 'push', v: 'f', z: ['delt'], hi: MID_HI,
    ex: ['Élévations latérales haltères', 'Élévations latérales poulie', 'Élévations latérales machine', 'Élévations latérales assis haltères', 'Élévations latérales élastique', 'Élévations latérales avec deux bouteilles'],
    half: (n, g, P) => P === 'vpush' || /tirage menton/.test(n) },
  rear: { n: 'Arrière d\'épaules', g: 'Arrière d\'épaule', fam: 'pull', v: 'b', z: ['delt'], hi: MID_HI, more: (n, g) => g === 'Arrière d\'épaule',
    ex: ['Face pull', 'Oiseau machine', 'Oiseau haltères', 'Oiseau poulie vis-à-vis', 'Oiseau haltères appui poitrine', 'Face pull élastique', 'Écartés élastique (pull-apart)', 'Y-T-W allongé au sol', 'Serrage d\'omoplates assis'],
    half: (n, g, P) => P === 'hpull' },
  width: { n: 'Dos en largeur', g: 'Dos (tirage vertical)', fam: 'pull', v: 'b', z: ['lats'], hi: BIG_HI, more: (n, g, P) => (g === 'Dos (tirage vertical)' && !/suspension/.test(n)) || P === 'vpull',
    ex: ['Tirage vertical', 'Tractions', 'Tirage prise serrée', 'Tirage vertical prise large', 'Tractions assistées', 'Tirage vertical prise neutre', 'Tractions prise neutre', 'Pullover poulie haute', 'Tirage vertical un bras', 'Tractions avec élastique', 'Tractions négatives', 'Tirage vertical élastique', 'Pullover haltère', 'Pullover élastique', 'Tirage allongé à la serviette'],
    half: (n, g, P) => P === 'hpull' },
  thick: { n: 'Dos en épaisseur', g: 'Dos (tirage horizontal)', fam: 'pull', v: 'b', z: ['scap'], hi: BIG_HI, more: (n, g, P) => P === 'hpull',
    ex: ['Rowing assis', 'Rowing machine appui pectoral', 'Rowing haltère un bras', 'Rowing T-bar', 'Rowing barre buste penché', 'Rowing haltères appui poitrine', 'Rowing poulie prise large', 'Rowing poulie basse un bras', 'Rowing haltères buste penché', 'Rowing kettlebell un bras', 'Rowing élastique', 'Rowing debout élastique', 'Rowing inversé (sous une table ou une barre)', 'Rowing à la serviette (porte)'],
    half: (n, g, P) => P === 'vpull' || /rack pull/.test(n) },
  traps: { n: 'Trapèzes', g: 'Dos (tirage horizontal)', fam: 'pull', v: 'b', z: ['traps'], hi: LOW_HI,
    ex: ['Shrugs haltères', 'Shrugs machine', 'Shrugs barre', 'Shrugs élastique', 'Tirage menton haltères'],
    half: (n, g, P) => P === 'hpull' || /marche du fermier|rack pull|tirage menton|face pull|en y/.test(n) },
  lowback: { n: 'Bas du dos', g: 'Ischios', fam: 'low', v: 'b', z: ['low'], hi: [4, 6, 8], late: true,
    ex: ['Extensions lombaires (banc à 45°)', 'Extensions lombaires machine', 'Good morning poids du corps', 'Superman (secondes)'],
    half: (n, g, P) => (g === 'Ischios' && P === 'hinge') || /rack pull/.test(n) },
  biceps: { n: 'Biceps', g: 'Biceps', fam: 'pull', v: 'f', z: ['bi'], hi: MID_HI, more: (n, g) => g === 'Biceps',
    ex: ['Curl biceps haltère', 'Curl poulie', 'Curl incliné haltères', 'Curl barre EZ', 'Curl marteau', 'Curl pupitre machine', 'Curl concentré', 'Curl biceps machine', 'Curl élastique', 'Curl serviette (le pied résiste)'],
    half: (n, g, P) => P === 'hpull' || P === 'vpull' || /curl inverse/.test(n) },
  triceps: { n: 'Triceps', g: 'Triceps', fam: 'push', v: 'b', z: ['tri'], hi: MID_HI, more: (n, g) => g === 'Triceps',
    ex: ['Extension triceps poulie', 'Extension triceps poulie nuque', 'Extension triceps poulie à la corde', 'Barre au front (EZ)', 'Extension triceps haltère nuque', 'Barre au front haltères', 'Extension triceps au sol haltères', 'Extension triceps machine', 'Kickback haltère', 'Extension triceps élastique', 'Extension triceps élastique nuque', 'Pompes prise serrée', 'Dips sur banc'],
    half: (n, g, P) => P === 'hpush' || P === 'vpush' },
  forearm: { n: 'Avant-bras', g: 'Avant-bras', fam: 'pull', v: 'f', z: ['fore'], hi: [6, 8, 10], late: true, more: (n, g) => g === 'Avant-bras',
    ex: ['Flexions des poignets haltères', 'Curl inversé haltères', 'Extensions des poignets haltères', 'Curl inversé poulie', 'Curl inversé barre EZ', 'Flexions des poignets barre EZ', 'Marche du fermier haltères (secondes)', 'Marche du fermier kettlebells (secondes)', 'Pince de disque (secondes)', 'Flexions des poignets élastique', 'Curl inversé élastique', 'Extensions des poignets élastique', 'Suspension (secondes)', 'Levées de paumes à quatre pattes', 'Essorer une serviette (secondes)'] },
  neck: { n: 'Cou', g: 'Cou', fam: 'mid', v: 'f', z: ['neck'], hi: [4, 4, 4], late: true, more: (n, g) => g === 'Cou',
    ex: ['Flexion du cou au disque', 'Extension du cou au disque', 'Flexion du cou élastique', 'Extension du cou élastique', 'Lever la tête, allongé sur le dos', 'Lever la tête, à plat ventre', 'Cou vers l\'avant contre la main (secondes)', 'Cou vers l\'arrière contre les mains (secondes)', 'Cou sur le côté contre la main (secondes par côté)', 'Rentrer le menton contre un mur'] },
  abs: { n: 'Abdos', g: 'Abdos', fam: 'mid', v: 'f', z: ['abs'], hi: LOW_HI, late: true, more: (n, g, P) => g === 'Abdos' && P === 'core' && !/oblique|lateral|rotation|twist|bucheron|marche|copenhague|flexion/.test(n),
    ex: ['Crunch poulie', 'Crunch machine', 'Relevés de genoux à la chaise romaine', 'Relevés de genoux suspendu', 'Roulette abdominale', 'Crunch', 'Crunch inversé', 'Planche (secondes)', 'Relevés de genoux allongé', 'Dead bug', 'Planche sur les genoux (secondes)'] },
  obl: { n: 'Obliques', g: 'Abdos', fam: 'mid', v: 'f', z: ['obl'], hi: LOW_HI, late: true, more: (n) => /gainage lateral|crunch obliques|crunch bicyclette|rotation du buste|russian twist|planche laterale|bucheron|marche valise|flexion laterale|pallof/.test(n),
    ex: ['Bûcheron à la poulie', 'Rotation du buste machine', 'Pallof press poulie', 'Marche valise haltère (secondes)', 'Gainage latéral (secondes)', 'Flexion latérale haltère', 'Pallof press élastique', 'Marche valise kettlebell (secondes)', 'Russian twist', 'Crunch obliques', 'Gainage latéral sur les genoux (secondes)', 'Rotation du buste assis'] },
  glutes: { n: 'Fessiers', g: 'Fessiers', fam: 'low', v: 'b', z: ['glutes'], hi: BIG_HI, more: (n, g) => g === 'Fessiers' && !/abduct|adduct|coquillage|marche laterale/.test(n),
    ex: ['Hip thrust barre', 'Hip thrust machine', 'Hip thrust haltère', 'Hip thrust à la Smith machine', 'Fentes arrière haltères', 'Kickback poulie', 'Kickback fessier machine', 'Glute bridge haltère', 'Squat sumo haltère', 'Pont fessier une jambe', 'Glute bridge', 'Kickback élastique', 'Frog pump', 'Extension de hanche à quatre pattes'],
    half: (n, g, P) => P === 'squat' || P === 'lunge' || (P === 'hinge' && g === 'Ischios') },
  gside: { n: 'Côté des fessiers', g: 'Fessiers', fam: 'low', v: 'b', z: ['glutes'], hi: LOW_HI, more: (n) => /abduct|coquillage|marche laterale/.test(n),
    ex: ['Abducteurs machine', 'Abduction à la poulie', 'Abductions élastique', 'Marche latérale élastique (pas)', 'Coquillage élastique', 'Abduction allongé sur le côté', 'Coquillage', 'Abduction à quatre pattes'],
    half: (n, g, P) => P === 'lunge' || /une jambe/.test(n) },
  quads: { n: 'Quadriceps', g: 'Quadriceps', fam: 'low', v: 'f', z: ['quads'], hi: BIG_HI, more: (n, g) => g === 'Quadriceps',
    ex: ['Presse à cuisses', 'Squat barre', 'Hack squat machine', 'Goblet squat', 'Leg extension', 'Fentes bulgares', 'Fentes haltères', 'Step-up haltères', 'Squat haltères', 'Goblet squat kettlebell', 'Squat bulgare (poids du corps)', 'Fentes marchées (poids du corps)', 'Squat poids du corps', 'Fentes arrière avec appui', 'Chaise contre un mur (secondes)', 'Squat sur chaise (assis-debout)'],
    half: (n, g, P) => g === 'Fessiers' && (P === 'lunge' || P === 'squat') },
  hams: { n: 'Ischios', g: 'Ischios', fam: 'low', v: 'b', z: ['hams'], hi: BIG_HI, more: (n, g) => g === 'Ischios' && !/lombaires|superman/.test(n),
    ex: ['Leg curl assis', 'Soulevé de terre roumain barre', 'Soulevé de terre roumain haltères', 'Leg curl', 'Leg curl allongé', 'Soulevé de terre roumain à la Smith machine', 'Soulevé de terre kettlebell', 'Leg curl glissé (serviette)', 'Soulevé de terre roumain une jambe (poids du corps)', 'Good morning poids du corps'],
    half: (n, g, P) => g === 'Fessiers' && (P === 'hinge' || P === 'lunge') },
  inner: { n: 'Intérieur des cuisses', g: 'Fessiers', fam: 'low', v: 'f', z: ['add'], hi: LOW_HI, more: (n) => /adduct|copenhague|sumo/.test(n),
    ex: ['Adducteurs machine', 'Adduction à la poulie', 'Squat sumo haltère', 'Adduction élastique', 'Fentes latérales haltère', 'Fentes latérales (poids du corps)', 'Adduction allongé sur le côté'],
    half: (n) => /fentes laterales/.test(n) },
  calves: { n: 'Mollets', g: 'Mollets', fam: 'low', v: 'b', z: ['calves', 'sol'], hi: MID_HI, late: true, more: (n, g) => g === 'Mollets' && !/pointes/.test(n),
    ex: ['Mollets debout machine', 'Mollets à la presse', 'Mollets assis', 'Mollets debout haltères', 'Mollets une jambe haltère', 'Mollets à la Smith machine', 'Mollets assis haltères', 'Mollets une jambe (poids du corps)', 'Mollets debout (poids du corps)', 'Mollets assis (poids du corps)'] },
  // « Corps polyvalent » : ce que le programme d'origine travaille peu. Pousser, tirer, s'accroupir, se pencher y sont déjà, et y restent (KEEP)
  oneleg: { n: 'Une jambe à la fois', g: 'Quadriceps', fam: 'low', v: 'f', z: ['quads'], hi: [6, 8, 10], x: true, more: (n, g, P) => P === 'lunge' || (/une jambe|pistol/.test(n) && P !== 'iso' && P !== 'balance' && P !== 'calf'),
    ex: ['Fentes haltères', 'Step-up haltères', 'Fentes bulgares', 'Fentes arrière haltères', 'Squat bulgare (poids du corps)', 'Step-up (poids du corps)', 'Fentes marchées (poids du corps)', 'Fentes arrière avec appui'] },
  carry: { n: 'Porter', g: 'Abdos', fam: 'mid', v: 'f', z: ['fore'], hi: [4, 6, 6], x: true, late: true, more: (n) => /marche du fermier|marche valise/.test(n),
    ex: ['Marche du fermier haltères (secondes)', 'Marche valise haltère (secondes)', 'Marche du fermier kettlebells (secondes)', 'Marche valise kettlebell (secondes)'] },
  brace: { n: 'Gainage', g: 'Abdos', fam: 'mid', v: 'f', z: ['abs', 'obl'], hi: [6, 8, 8], x: true, late: true, more: (n, g, P) => P === 'core' && /planche|gainage|pallof|dead bug|bird dog|marche valise/.test(n),
    ex: ['Dead bug', 'Gainage latéral (secondes)', 'Pallof press poulie', 'Planche (secondes)', 'Bird dog', 'Pallof press élastique', 'Gainage latéral sur les genoux (secondes)', 'Planche sur les genoux (secondes)'] },
};
/** Les muscles qu'on peut choisir un par un, dans l'ordre de la liste. */
export const PICKS = ['upchest', 'chest', 'side', 'rear', 'width', 'thick', 'traps', 'lowback', 'biceps', 'triceps', 'forearm', 'neck', 'abs', 'obl', 'glutes', 'gside', 'quads', 'hams', 'inner', 'calves'];

/* ---------- Les buts ---------- */
export const FOCUS: Record<string, { n: string; d: string; t: string[] }> = {
  v: { n: 'Carrure en V', d: 'Plus large en haut : côtés d\'épaules, dos en largeur, haut des pectoraux.', t: ['side', 'width', 'upchest'] },
  arms: { n: 'Bras et avant-bras', d: 'Des bras plus épais, de face comme de profil : biceps, triceps, avant-bras.', t: ['biceps', 'triceps', 'forearm'] },
  upper: { n: 'Haut du corps', d: 'Un buste plus épais : pectoraux, dos et épaules.', t: ['chest', 'thick', 'side'] },
  legs: { n: 'Fessiers et jambes', d: 'Des fessiers plus ronds, des cuisses plus fortes.', t: ['glutes', 'quads', 'hams'] },
  back: { n: 'Dos et posture', d: 'Un dos plus fort pour te tenir droit, assis comme debout.', t: ['thick', 'rear', 'lowback'] },
  all: { n: 'Corps polyvalent', d: 'Utile tous les jours : porter, te pencher, monter, garder l\'équilibre.', t: ['oneleg', 'carry', 'brace'] },
};
/** keep : groupes laissés en entretien, le minimum pour garder ce qu'on a (l'ancien réglage « Priorité, Normal, Entretien » de la fiche d'un muscle, réuni ici). */
export type Focus = { id: string; t?: string[]; keep?: string[] };
/** Une priorité lisible, ou null (« Équilibré », le programme d'origine). Un fichier abîmé ou d'une version future ne plante pas. */
export function focusOf(f: any): Focus | null {
  if (!f || typeof f !== 'object') return null;
  const mine = f.id === 'own', t = mine ? [...new Set<string>((Array.isArray(f.t) ? f.t : []).filter((k) => PICKS.includes(k)))].slice(0, 3) : []; if (!mine && !own(FOCUS, String(f.id))) return null;
  const up = new Set((mine ? t : FOCUS[f.id].t).map((k) => shortGroup(TARGETS[k].g))), keep = [...new Set<string>((Array.isArray(f.keep) ? f.keep : []).filter((g) => typeof g === 'string' && own(MUSCLE_RANGE, g) && !up.has(g)))].slice(0, 6);
  return mine && !t.length && !keep.length ? null : { id: f.id, ...(mine ? { t } : {}), ...(keep.length ? { keep } : {}) };
}
/** Les mêmes priorités, sans le cou. */
export const noNeck = (f: any): Focus | null => { const o = focusOf(f); return o?.t || o?.keep?.includes('Cou') ? focusOf({ ...o, ...(o.t ? { t: o.t.filter((k) => k !== 'neck') } : {}), keep: (o.keep || []).filter((g) => g !== 'Cou') }) : o; };
export const focusTargets = (f: any): string[] => { const o = focusOf(f); return !o ? [] : o.id === 'own' ? o.t! : FOCUS[o.id].t; };
/** Le muscle précis qui répond à un groupe entier (« Dos » en priorité : largeur et épaisseur). */
const OF_GROUP: Record<string, string[]> = { 'Pectoraux': ['chest'], 'Dos': ['width', 'thick'], 'Épaules': ['side'], 'Arr. d\'épaule': ['rear'], 'Biceps': ['biceps'], 'Triceps': ['triceps'], 'Avant-bras': ['forearm'], 'Cou': ['neck'], 'Abdos': ['abs'], 'Quadriceps': ['quads'], 'Ischios': ['hams'], 'Fessiers': ['glutes'], 'Mollets': ['calves'] };
/** L'ancien réglage (settings.musclePrio, mode avancé), jamais appliqué au programme : relu comme une proposition. Il s'efface quand la personne applique ses priorités, pas avant. */
export function oldPrio(): Focus | null {
  const M = S.settings.musclePrio || {}; return focusOf({ id: 'own', t: Object.keys(M).filter((g) => M[g] === 'up').flatMap((g) => OF_GROUP[g] || []), keep: Object.keys(M).filter((g) => M[g] === 'keep') });
}
/** L'ancien réglage pouvait compter plus de trois muscles, et « Dos » en vaut deux : ceux qu'on n'a pas pu reprendre. */
export const oldLeft = (T: string[]) => { const M = S.settings.musclePrio || {}; return T.length < 3 ? [] : Object.keys(M).filter((g) => M[g] === 'up').flatMap((g) => OF_GROUP[g] || []).filter((k) => !T.includes(k)); };
/** Un groupe en priorité, normal ou en entretien, sans toucher au reste. « full » : déjà trois muscles choisis. */
export function prioSet(f: any, g: string, v: 'up' | 'norm' | 'keep'): Focus | null | 'full' {
  const o = focusOf(f), T = focusTargets(o).filter((k) => shortGroup(TARGETS[k].g) !== g), t = v === 'up' ? [...T.filter((k) => !TARGETS[k].x), ...(OF_GROUP[g] || [])] : T, keep = [...(o?.keep || []).filter((x) => x !== g), ...(v === 'keep' ? [g] : [])];
  if (t.length > 3) return 'full';
  return o && o.id !== 'own' && t.join() === FOCUS[o.id].t.join() ? focusOf({ id: o.id, keep }) : focusOf({ id: 'own', t: PICKS.filter((k) => t.includes(k)), keep });
}
export const sameFocus = (a: any, b: any) => JSON.stringify(focusOf(a)) === JSON.stringify(focusOf(b));
/** Ce que les priorités changent aux séries conseillées d'un groupe (stats.ts › muscleRange) : « up » pour un muscle choisi, « less » pour les autres, null sans priorité. */
export function focusPull(g: string): 'up' | 'keep' | 'less' | null {
  const F = focusOf(S.settings.profile?.focus), T = focusTargets(F).filter((k) => !TARGETS[k].x);
  return F?.keep?.includes(g) ? 'keep' : !T.length ? null : T.some((k) => shortGroup(TARGETS[k].g) === g) ? 'up' : 'less';
}

/* ---------- Compter ---------- */
const CR = new Map<string, number>();
/** Ce que fait une série de cet exercice pour ce muscle : 1 s'il le vise, 0,5 s'il aide, 0 sinon. */
export function tCredit(name: string, k: string): number {
  const id = `${k}|${norm(name)}`, had = CR.get(id); if (had != null) return had;
  const T = TARGETS[k], c: any = catalogOf(name), g = groupOf(name) || '', n = fold(name), P = c?.pattern || '';
  const v = !g ? 0 : T.ex.includes(c?.name) || T.more?.(n, g, P) || (k === 'forearm' && ALSO[c?.name]) ? 1 : T.half?.(n, g, P) ? 0.5 : 0;
  if (c && !c.custom) CR.set(id, v);
  return v;
}
const lift = (t) => t.rotation !== false && !t.cardio;
/** Séries par semaine pour ce muscle, dans ces séances (chacune faite une fois). */
export const tWeek = (tpls: any[], k: string) => tpls.filter(lift).reduce((n, t) => n + (t.exercises || []).reduce((m, x) => m + (x.sets || 0) * tCredit(x.name, k), 0), 0);
/** Les mêmes, par groupe, comptées comme dans Progrès › Muscles. */
export function gWeek(tpls: any[]) { const o: Record<string, number> = {}; for (const t of tpls.filter(lift)) for (const x of t.exercises || []) for (const [g, v] of setCredit(x.name, x.sets || 0)) o[g] = (o[g] || 0) + v; return o; }

/* ---------- Le programme avec des priorités ---------- */
const LV3 = { new: 0, mid: 1, adv: 2 };
/** Le cran des tableaux : avant 16 ans et dès 65 ans, celui d'un débutant, quel que soit le niveau. */
const lvIx = (p: any) => { const K = capacityOf(p); return K.kid || K.senior ? 0 : LV3[p.level] ?? 0; };
/** Séries en plus par semaine et par muscle, selon le nombre de priorités : une seule pèse plus que trois. */
const BUMP = [[4, 3, 2], [6, 5, 4], [8, 6, 5]], BUMP_SOFT = [3, 2, 2];
/** Le minimum utile d'un muscle que le programme d'origine ne travaille pas. */
const LEAST = [4, 6, 8];
const one = (x) => COMPOUND.includes(catalogOf(x.name)?.pattern);
/** Les exercices possibles pour ce muscle : matériel, niveau, âge, articulations. Le cou suit ses propres règles d'âge ; grossesse et zones ménagées sont vues le jour même (care.ts, mama.ts). */
export function targetEx(k: string, p: any): Row[] {
  const allow = equipSet(p, true), { cap, gentle } = capacityOf(p), senior = p.age >= 65, T = TARGETS[k];
  if (k === 'neck' && isMinor(p)) return [];
  const rows = T.ex.map((n) => (CATALOG[groupOf(n)] || []).find((c) => c[0] === n)).filter((c): c is Row => !!c && fits(allow, c[0], c[5]) && lvOf(c) <= cap && !(gentle && JOINT.has(c[0]))
    && !(k === 'neck' && senior && !neckSoft(c[0])) && !(allow.includes('e') && /serviette|y-t-w/i.test(c[0])));   // avec un élastique, pas la serviette (plan.ts › candidates)
  const kit = rows.filter((c) => !'we'.includes(c[5])), L = kit.length && (p.equip === 'gym' || kit.length > 1) && !(k === 'brace' || k === 'neck') ? kit : rows;
  // débutant, jeune ou aîné : la barre après les machines et les haltères ; confirmé : l'ordre de la table
  const soft = p.level === 'new' || p.age >= 65 || (p.age > 0 && p.age < 16);
  return L.map((c, i) => [i + (soft && c[5] === 'b' ? 4 : 0) + (k === 'neck' && soft && !neckSoft(c[0]) ? 20 : 0), c] as [number, Row]).sort((a, b) => a[0] - b[0]).map(([, c]) => c);
}
/** Le cou : toujours une flexion et une extension, une série légère de chaque, deux fois par semaine (Stronger By Science ; étude de 1997 : squat et tirages ne suffisent pas). */
const NECK2 = [['Flexion du cou au disque', 'Extension du cou au disque'], ['Flexion du cou élastique', 'Extension du cou élastique'], ['Lever la tête, allongé sur le dos', 'Lever la tête, à plat ventre'], ['Cou vers l\'avant contre la main (secondes)', 'Cou vers l\'arrière contre les mains (secondes)']];
export function neckPair(p: any): Row[] { const C = targetEx('neck', p), at = (n: string) => C.findIndex((c) => c[0] === n), P = NECK2.filter((q) => q.every((n) => at(n) >= 0)).sort((a, b) => at(a[0]) - at(b[0]))[0]; return P ? P.map((n) => C[at(n)]) : []; }
const KEEP = ['hpush', 'vpush', 'hpull', 'vpull', 'hinge'];
const LEG = new Set(['squat', 'hinge', 'lunge']);
const pat = (x) => catalogOf(x.name)?.pattern || '';
/** Le même geste avec un autre matériel (développé incliné machine et haltères, tirage vertical et prise large) : jamais deux dans une séance, une série de plus au premier suffit. */
export const stemOf = (n: string) => fold(n).replace(/chest press/, 'developpe couche').replace(/developpe (?:epaules|debout)/, 'developpe militaire').replace(/curl biceps/, 'curl').replace(/'/g, ' ').replace(/\b(?:halteres?|barre|ez|machine|poulie|elastique|smith|kettlebell|disque|convergente|a la|au|avec|prise (?:large|neutre))\b/g, ' ').replace(/\s+/g, ' ').trim();
/** Le nombre de séries d'un muscle qu'on laisse tranquille : la moitié, et jamais sous le minimum d'entretien ; débutant et moins de 16 ans, 60 % ; dès 60 ans, 80 %. */
function floorOf(g: string, base: number, p: any, rest = false) {
  const lo = Math.max(2, (MUSCLE_RANGE[g] || [6])[0] * [0.6, 0.8, 1][lvIx(p)] / 2);
  if (rest && !(p.age >= 60)) return Math.min(base, lo);   // « Entretien » choisi : le minimum
  return Math.min(base, Math.max(lo, base * (p.age >= 60 ? 0.8 : p.level === 'new' || capacityOf(p).kid ? 0.6 : 0.5)));
}
const memo = new Map<string, string>();
/** Le programme d'origine (`base`, de buildProgram), penché vers les muscles choisis. Rend un nouveau programme ; les séances de cardio et l'express ne bougent pas. */
export function focusProgram(base: any[], p: any): any[] {
  const T = focusTargets(p.focus), rest = focusOf(p.focus)?.keep || []; if (!T.length && !rest.length) return base;
  const key = JSON.stringify([p, U(), mamaMode() && [dk(), (pregInfo() as any)?.due], S.weights.at(-1)?.kg, base.map((t) => [t.name, (t.exercises || []).map((x) => [x.name, x.sets, x.w])])]), had = memo.get(key);
  let ex: any[][];
  if (had) ex = JSON.parse(had);
  else { ex = lean(base, p, T, rest); if (memo.size > 40) memo.clear(); memo.set(key, JSON.stringify(ex)); }
  let i = 0;
  return base.map((t) => (lift(t) ? { ...t, exercises: ex[i++].map((x) => ({ ...x, id: uid() })) } : t));
}
function lean(base: any[], p: any, T: string[], rest: string[], last = false): any[][] {
  const K = capacityOf(p), soft = K.kid || K.senior, lv = lvIx(p), minutes = p.cardio === 'main' ? Math.min(30, p.minutes || 45) : p.minutes || 45;
  let D: any[][] = base.filter(lift).map((t) => t.exercises.map((x) => ({ ...x }))); if (!D.length) return D;
  const N = D.length, tp = (L: any[][]) => L.map((exercises) => ({ exercises })), W = (L, k) => tWeek(tp(L), k), W0 = Object.fromEntries(T.map((k) => [k, W(D, k)])), G0 = gWeek(tp(D));
  const top = (x) => (soft || (p.level === 'new' && !one(x)) ? 3 : 4), lim = D.map((d) => Math.max(tplMinutes(d), minutes + 2)), most = D.map((d) => Math.max(d.length, minutes >= 75 ? 8 : minutes >= 60 ? 7 : minutes >= 45 ? 6 : 4) + 1);   // un petit exercice de plus que d'habitude, si la durée tient
  const can: Record<string, Row[]> = Object.fromEntries(T.map((k) => [k, targetEx(k, p)])), pair = T.includes('neck') ? neckPair(p) : [], Q = T.filter((k) => (k === 'neck' ? pair : can[k]).length), len = (d) => d.length - +(d.filter((x) => groupOf(x.name) === 'Cou').length > 1), bump = (soft ? BUMP_SOFT : BUMP[lv])[Math.max(0, T.length - 1)];
  const goal = Object.fromEntries(Q.map((k) => [k, Math.max(W0[k], Math.min(TARGETS[k].hi[lv], k === 'neck' ? 2 * Math.min(2, N) : Math.max(W0[k] + bump, k === 'carry' ? 4 : LEAST[lv])))]));
  const mine = (x) => Q.some((k) => tCredit(x.name, k) === 1), direct = (d, k) => d.reduce((n, x) => n + (tCredit(x.name, k) === 1 ? x.sets : 0), 0), days = (L, k) => L.filter((d) => direct(d, k) > 0).length;
  const fl = Object.fromEntries(Object.entries(G0).map(([g, v]) => [g, floorOf(g, v, p, rest.includes(g))])), pats = new Set(D.flat().map(pat)), had = new Set(D.flat().map((x) => shortGroup(groupOf(x.name) || '')));
  const push = (L) => L.flat().reduce((n, x) => n + (/^[hv]push$/.test(pat(x)) ? x.sets : 0), 0), pull = (L) => L.flat().reduce((n, x) => n + (/^[hv]pull$/.test(pat(x)) ? x.sets : 0), 0), bal = Math.min(1, pull(D) / Math.max(1, push(D)));
  const base0 = D.map((d) => ({ low: d.some((x) => LEG.has(pat(x))), up: d.some((x) => one(x) && !LEG.has(pat(x))) }));
  // grossesse ou reprise : une priorité n'ajoute jamais un exercice à éviter que rien ne remplacerait le jour même (jugé au terme : le programme dure)
  const mm = mamaMode(), due: any = (pregInfo() as any)?.due, end = due > dk() ? due : dk(), left = (d: any[]) => mamaAdjust(d, end).hard, left0 = mm ? D.map(left) : [];
  /** Rien d'oublié, rien de dangereux : chaque muscle garde son minimum et au moins un exercice à lui, chaque mouvement de base reste, et on tire autant qu'on pousse. Et un muscle choisi ne perd jamais une série, même quand aucun exercice ne le vise ici. */
  const sane = (L: any[][]) => { const G = gWeek(tp(L)), F = L.flat(), P = new Set(F.map(pat)), own = new Set(F.map((x) => shortGroup(groupOf(x.name) || '')));
    return T.every((k) => W(L, k) >= W0[k] - 0.01) && Object.entries(fl).every(([g, v]) => (G[g] || 0) >= v - 0.01) && [...had].every((g) => own.has(g)) && KEEP.every((m) => !pats.has(m) || P.has(m)) && (!(pats.has('squat') || pats.has('lunge')) || P.has('squat') || P.has('lunge')) && (!pats.has('balance') || P.has('balance')) && pull(L) >= push(L) * bal * 0.9 - 0.01 && (!mm || L.every((d, i) => left(d) <= left0[i]))
    && L.every((d, i) => (['low', 'up'] as const).every((f) => !base0[i][f] || d.some((x) => one(x) && (f === 'low') === LEG.has(pat(x))))); };   // une séance du corps entier garde un mouvement des jambes et un du haut
  /** Fait de la place dans la séance i : une série en moins au muscle qui a le plus de marge, sinon un petit exercice en moins. good : au second essai, aucune autre priorité ne doit y perdre. */
  let good: ((M: any[][]) => boolean) | null = null;
  const room = (L: any[][], i: number, ...keep: string[]): any[][] | null => {
    for (let g = 0; g < 30; g++) {
      const d = L[i], long = tplMinutes(d) > lim[i], many = len(d) > most[i]; if (!long && !many) return L;
      const G = gWeek(tp(L)), slack = (x) => { const h = shortGroup(groupOf(x.name) || ''); return ((G[h] || 0) - (fl[h] || 0)) / Math.max(1, G0[h] || 1); }, free = d.filter((x) => !mine(x) && !keep.includes(x.name) && pat(x) !== 'balance').sort((a, b) => slack(b) - slack(a) || +one(a) - +one(b));
      const less = !many ? free.filter((x) => x.sets > 2).map((x) => L.map((e, j) => (j === i ? e.map((y) => (y === x ? { ...y, sets: y.sets - 1 } : y)) : e))) : [];
      const drop = [...free].sort((a, b) => +one(a) - +one(b) || slack(b) - slack(a)).map((x) => L.map((e, j) => (j === i ? e.filter((y) => y !== x) : e)));
      const nx = [...less, ...drop].find((M) => sane(M) && (!good || good(M))); if (!nx) return null; L = nx;
    }
    return null;
  };
  const fams = (d) => new Set(d.map((x) => ({ hpush: 'push', vpush: 'push', hpull: 'pull', vpull: 'pull', squat: 'low', hinge: 'low', lunge: 'low' })[pat(x)]).filter(Boolean)), F0 = D.map(fams);
  const fit = (i, k) => (TARGETS[k].fam === 'mid' || F0[i].has(TARGETS[k].fam) ? 2 : N <= 4 && TARGETS[k].hi[2] < 20 ? 1 : 0);
  const cap = [6, 8, 9][lv], twice = Math.min(2, N);
  /** Une série de plus pour k, de la façon la plus simple qui respecte tout. */
  const step = (L: any[][], k: string): any[][] | null => {
    const w0 = W(L, k), rare = days(L, k) < twice, ok = (M: any[][] | null) => !!M && sane(M) && (W(M, k) > w0 || (rare && days(M, k) > days(L, k))) && Q.every((o) => o === k || W(M, o) >= Math.min(W(L, o), goal[o]) - 0.01) && Q.every((o) => o === k || days(M, o) >= Math.min(days(L, o), twice)) ? M : null;
    const near = (i: number) => N > 3 && [i - 1, i + 1].some((j) => direct(L[(j + N) % N], k) > 0);   // le cou : jamais deux séances qui se suivent (48 h de récupération, session.ts › recHours)
    const S1 = L.map((_, i) => i).filter((i) => fit(i, k) && (k !== 'neck' || (days(L, k) < 2 && !near(i))) && direct(L[i], k) < cap).sort((a, b) => (rare ? +(direct(L[a], k) > 0) - +(direct(L[b], k) > 0) : 0) || fit(b, k) - fit(a, k) || direct(L[a], k) - direct(L[b], k) || tplMinutes(L[a]) - lim[a] - (tplMinutes(L[b]) - lim[b]) || a - b);
    const week = new Set(L.flat().map((x) => norm(x.name)));
    const pickFor = (i: number, out: any = null) => { const d = new Set(L[i].map((x) => norm(x.name))), twin = new Set(L[i].filter((x) => x !== out).map((x) => stemOf(x.name))), P = new Set(L[i].filter(one).map(pat)); return can[k].map((c, j) => [j + (P.has(c[6]) ? 3 : 0) + (week.has(norm(c[0])) && !(c[7] === 'bw' && COMPOUND.includes(c[6])) ? 1.5 : 0), c] as [number, Row]).filter(([, c]) => !d.has(norm(c[0])) && !twin.has(stemOf(c[0]))).sort((a, b) => a[0] - b[0]).map(([, c]) => c).slice(0, 3); };
    const mk = (c: Row, sets: number) => ({ ...planExercise(c, p), sets });
    const more = (i: number) => { const x = L[i].filter((y) => tCredit(y.name, k) === 1 && y.sets < top(y)).sort((a, b) => a.sets - b.sets)[0]; return x ? room(L.map((d, j) => (j === i ? d.map((y) => (y === x ? { ...y, sets: y.sets + 1 } : y)) : d)), i, x.name) : null; };
    const add = (i: number) => { const g = TARGETS[k].g; if (L[i].filter((y) => tCredit(y.name, k) === 1).length >= 2 || L[i].filter((y) => groupOf(y.name) === g).length >= 3) return null;
      for (const c of pickFor(i)) { const M = ok(room(L.map((d, j) => (j === i ? [...d, mk(c, 2)] : d)), i, c[0])); if (M) return M; } return null; };
    /** À la place d'un voisin du même muscle qui ne le vise pas (un développé à plat devient incliné) : rien de plus à faire. */
    const trade = (i: number) => { for (const x of L[i]) if (!mine(x) && groupOf(x.name) === TARGETS[k].g) for (const c of pickFor(i, x)) if (c[6] === pat(x) || pat(x) === 'iso') { const M = ok(room(L.map((d, j) => (j === i ? d.map((y) => (y === x ? mk(c, x.sets) : y)) : d)), i, c[0])); if (M) return M; } return null; };
    const ops = TARGETS[k].first === 'swap' ? [trade, more, add] : [more, add, trade];
    if (k === 'neck') { for (const i of S1) if (!direct(L[i], k)) { const M = ok(room(L.map((d, j) => (j === i ? [...d, ...pair.map((c) => mk(c, 1))] : d)), i, '')); if (M) return M; } return null; }
    for (const o of rare ? [ops.filter((f) => f !== more), [more]] : [ops]) for (const f of o) for (const i of S1) { if (rare && f !== more && direct(L[i], k) > 0) continue; const M = f === more ? ok(f(i)) : f(i); if (M) return M; }
    return null;
  };
  // en entretien : une série de moins à la fois, les petits exercices d'abord, jusqu'au minimum ; le temps gagné va aux priorités, sinon la séance raccourcit
  for (let g = 0; g < 40 && rest.length; g++) {
    const F = D.flat().filter((x) => rest.includes(shortGroup(groupOf(x.name) || '')) && !mine(x)).sort((a, b) => +one(a) - +one(b) || b.sets - a.sets);
    const M = [...F.filter((x) => x.sets > 2).map((x) => D.map((d) => d.map((y) => (y === x ? { ...y, sets: y.sets - 1 } : y)))), ...F.map((x) => D.map((d) => d.filter((y) => y !== x)))].find(sane); if (!M) break; D = M;
  }
  // un muscle en entretien que le programme d'origine ne travaille pas (cou, avant-bras, parfois mollets) : deux séries, sinon « entretien » voudrait dire « plus rien ». last : au second essai, chaque priorité monte d'abord d'un cran, quand ces deux séries leur prenaient toute la place
  const gone = rest.filter((g) => !had.has(g)), keepUp = () => { for (const g of gone) {
    const R: Row[][] = g === 'Cou' ? [neckPair(p)] : targetEx(OF_GROUP[g][0], p).slice(0, 3).map((c) => [c]), at = D.map((_, i) => i).sort((a, b) => tplMinutes(D[a]) - lim[a] - (tplMinutes(D[b]) - lim[b]) || a - b);
    for (const i of at) { const M = R.filter((r) => r.length && !D[i].some((x) => r.some((c) => stemOf(c[0]) === stemOf(x.name)))).map((r) => room(D.map((d, j) => (j === i ? [...d, ...r.map((c) => ({ ...planExercise(c, p), sets: 2 / r.length }))] : d)), i, ...r.map((c) => c[0]))).find((L) => L && sane(L)); if (M) { D = M; had.add(g); fl[g] = 2; break; } }
  } };
  const climb = (most = 90) => { for (let g = 0, stuck = new Set<string>(); g < 90 && most > 0; g++) {
    const k = Q.filter((o) => !stuck.has(o) && (W(D, o) < goal[o] - 0.01 || days(D, o) < twice)).sort((a, b) => +(days(D, b) < twice) - +(days(D, a) < twice) || (W(D, a) - W0[a]) - (W(D, b) - W0[b]) || Q.indexOf(a) - Q.indexOf(b))[0]; if (!k) break;
    let M = step(D, k);
    if (!M) { const L = D; good = (X) => Q.every((o) => W(X, o) >= Math.min(W(L, o), goal[o]) - 0.01 && days(X, o) >= Math.min(days(L, o), twice)); M = step(D, k); good = null; }   // le premier retrait trouvé touchait une autre priorité : on en cherche un qui n'y touche pas
    if (M) { D = M; stuck = new Set(); most--; } else stuck.add(k);
  } };
  if (last) climb(Q.length); keepUp(); climb();
  if (!last && gone.length && Q.some((k) => W0[k] < goal[k] - 0.01) && Q.every((k) => W(D, k) <= W0[k] + 0.01)) return lean(base, p, T, rest, true);
  return D.map((d) => arrange(d, Q));
}
/** L'ordre d'une séance : les mouvements de base des muscles choisis d'abord, puis leurs exercices ciblés, puis le reste comme avant. Poignets, cou, bas du dos, abdos et mollets restent à la fin : fatigués avant, ils gênent tout le reste. */
export function arrange(d: any[], Q: string[]): any[] {
  const late = (x) => Q.filter((k) => tCredit(x.name, k) === 1).every((k) => TARGETS[k].late), mine = (x) => Q.some((k) => tCredit(x.name, k) === 1), bal = d.filter((x) => pat(x) === 'balance'), L = d.filter((x) => pat(x) !== 'balance');
  const C = L.filter(one), I = L.filter((x) => !one(x)), P1 = C.filter(mine), I1 = I.filter((x) => mine(x) && !late(x)), end = (x) => ({ calf: 1, core: 3 } as any)[pat(x)] || (groupOf(x.name) === 'Avant-bras' ? 4 : groupOf(x.name) === 'Cou' ? 5 : tCredit(x.name, 'lowback') === 1 ? 2 : 0);
  const rest = I.filter((x) => !I1.includes(x)).sort((a, b) => end(a) - end(b)), help = (x) => I1.some((y) => Q.some((k) => tCredit(y.name, k) === 1 && tCredit(x.name, k) === 0.5));
  const c2 = C.filter((x) => !P1.includes(x)), lead = P1.length || !I1.length ? [] : c2.filter((x, i) => i === 0 || help(x));
  const out = [...P1, ...lead, ...I1, ...c2.filter((x) => !lead.includes(x)), ...rest];
  out.splice(Math.min(3, out.length), 0, ...bal);   // 65 ans et plus : l'équilibre reste après les mouvements principaux
  return out;
}

/* ---------- Avant et après ---------- */
const near5 = (n: number) => Math.round(n / 5) * 5;
export type FocusDiff = { prio: { k: string; a: number; b: number; days: number }[]; up: { g: string; a: number; b: number }[]; down: { g: string; a: number; b: number }[]; same: string[]; gain: number; loss: number; min: [number, number]; ses: { name: string; add: any[]; rm: any[]; ch: { x: any; a: number; b: number }[]; min: number; first: string }[]; still: boolean };
/** Ce qui change entre deux programmes, en séries par semaine. per : combien de fois par semaine revient chaque séance (1 si on fait tout son programme). */
export function focusDiff(before: any[], after: any[], f: any, per = 1): FocusDiff {
  const A = before.filter(lift), B = after.filter(lift), T = focusTargets(f), r = (v) => Math.round((v || 0) * per), GA = gWeek(A), GB = gWeek(B);
  const prio = T.map((k) => ({ k, a: r(tWeek(A, k)), b: r(tWeek(B, k)), days: Math.round(B.filter((t) => t.exercises.some((x) => tCredit(x.name, k) === 1)).length * per) }));
  const mine = new Set(T.map((k) => shortGroup(TARGETS[k].g))), G = Object.keys(MUSCLE_RANGE).filter((g) => GA[g] || GB[g]).map((g) => ({ g, a: r(GA[g]), b: r(GB[g]) }));
  const up = G.filter((x) => x.b > x.a && !mine.has(x.g)), down = G.filter((x) => x.b < x.a), avg = (L) => near5(L.reduce((n, t) => n + tplMinutes(t.exercises), 0) / Math.max(1, L.length));
  const ses = B.map((t, i) => {
    const o = A.find((x) => x.name === t.name && A.filter((y) => y.name === t.name).indexOf(x) === B.filter((y) => y.name === t.name).indexOf(t)) || A[i], was = (o?.exercises || []) as any[], at = (L, x) => L.find((y) => norm(y.name) === norm(x.name));
    return { name: t.name, add: t.exercises.filter((x) => !at(was, x)), rm: was.filter((x) => !at(t.exercises, x)), ch: t.exercises.filter((x) => at(was, x) && at(was, x).sets !== x.sets).map((x) => ({ x, a: at(was, x).sets, b: x.sets })), min: near5(tplMinutes(t.exercises)), first: t.exercises[0] && was[0] && norm(was[0].name) !== norm(t.exercises[0].name) ? t.exercises[0].name : '' };
  });
  const sig = (L) => JSON.stringify(L.map((t) => t.exercises.map((x) => [norm(x.name), x.sets])));
  return { prio, up, down, same: G.filter((x) => x.a === x.b && !mine.has(x.g)).map((x) => x.g), gain: prio.reduce((n, x) => n + Math.max(0, x.b - x.a), 0), loss: down.reduce((n, x) => n + x.a - x.b, 0), min: [avg(A), avg(B)], ses, still: sig(A) === sig(B) };
}

/* ---------- Un programme à soi ---------- */
export type FocusAdd = { k: string; now: number; ok: boolean; tpl?: any; xs?: any[]; min?: number };
/** Programme recopié, choisi tout prêt ou modifié à la main : on n'y touche pas. Pour chaque muscle choisi, un exercice à ajouter, dans la séance qui convient ; ou rien, s'il a déjà assez de séries. */
export function focusAdds(f: any, p: any): FocusAdd[] {
  const L = S.templates.filter((t) => t.rotation && !t.cardio && t.exercises?.length), rot = S.templates.filter((t) => t.rotation && (t.cardio || t.exercises?.length)).length, per = L.length ? (S.settings.perWeek || 3) / rot : 1;
  return focusTargets(f).map((k) => {
    const T = TARGETS[k], now = Math.round(tWeek(L, k) * per), on = (t) => t.exercises.filter((x) => tCredit(x.name, k) === 1).length, week = new Set(L.flatMap((t) => t.exercises.map((x) => norm(x.name))));
    const want = Math.max(k === 'neck' || k === 'carry' ? 4 : LEAST[lvIx(p)], Math.round(T.hi[lvIx(p)] * 0.75)), full = now >= want || L.filter(on).length * per >= 4;
    if (full || (k === 'neck' && neckShut(p)) || (k === 'neck' && L.filter(on).length >= 2)) return { k, now, ok: full };
    const C = targetEx(k, p).filter((c) => careLoad(c[0]).l < 2 && !(mamaFlag(c[0]) as any)?.swap).sort((a, b) => +week.has(norm(a[0])) - +week.has(norm(b[0])));
    const fam = (t) => T.fam === 'mid' || t.exercises.some((x) => ({ push: /push/, pull: /pull/, low: /squat|hinge|lunge|calf/ } as any)[T.fam]?.test(pat(x)) || shortGroup(groupOf(x.name) || '') === shortGroup(T.g));
    for (const t of L.filter((x) => fam(x) && on(x) < 2).sort((a, b) => on(a) - on(b) || tplMinutes(a.exercises) - tplMinutes(b.exercises))) for (const R of k === 'neck' ? (C.length ? [neckPair(p)] : []) : C.map((c) => [c])) {
      if (!R.length || t.exercises.some((x) => R.some((c) => stemOf(x.name) === stemOf(c[0])))) continue;
      const xs = R.map((c) => { const plan = planExercise(c, p), had = S.templates.some((q) => q.exercises?.some((x) => norm(x.name) === norm(c[0]))) || own(S.library, norm(c[0])), x = { ...newExercise(c[0]), ...(had ? {} : { min: plan.min, reps: plan.reps, max: plan.max, w: plan.w, ...(plan.bw ? { bw: true } : {}) }), sets: plan.sets, rest: plan.rest }; return x; });
      const min = tplMinutes([...t.exercises, ...xs]); if (min > Math.max((p.minutes || 45) + 10, tplMinutes(t.exercises) + 6)) continue;
      return { k, now, ok: false, tpl: t, xs, min };
    }
    return { k, now, ok: false };
  });
}
