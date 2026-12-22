import { tr } from './i18n.ts';
import { catalogOf, esc } from './core.ts';
import { LIB, MORE_DEMOS } from './library.ts';
/* Forme · demo.ts : petites démos animées des exercices (v0.9.73).
   Une silhouette en traits, vue de profil, qui va et vient entre la position de départ et celle d'arrivée.
   Une démo par type de mouvement (≈ 15), choisie d'après le catalogue : schéma (squat, tirage…) et, pour
   l'isolation, le muscle travaillé. Pas d'image à télécharger : tout est dessiné ici, en SVG.
   Mouvement réduit demandé par le téléphone : la silhouette reste immobile (position d'arrivée).
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

type P = [number, number];
/** h tête · n cou · p hanche · k genou · f pied · k2/f2 l'autre jambe · e coude · w main (repère 120 × 120, sol à y = 116). */
interface Pose { h: P; n: P; p: P; k: P; f: P; k2?: P; f2?: P; e: P; w: P }
interface Demo { a: Pose; b: Pose; prop?: string; label: string }

const STAND: Pose = { h: [60, 26], n: [60, 38], p: [59, 68], k: [60, 92], f: [60, 116], e: [61, 54], w: [62, 70] };
const s = (o: Partial<Pose>): Pose => ({ ...STAND, ...o });
const BENCH = '<rect x="22" y="84" width="74" height="6" rx="3" class="demo-prop"/><rect x="54" y="90" width="5" height="26" class="demo-prop"/>';
const SEAT = '<rect x="38" y="84" width="34" height="6" rx="3" class="demo-prop"/><rect x="52" y="90" width="5" height="26" class="demo-prop"/>';
const BARS_DIP = '<rect x="40" y="63" width="44" height="3" rx="1.5" class="demo-prop"/><rect x="80" y="66" width="3" height="50" class="demo-prop"/>';
const WALL = '<rect x="36" y="30" width="4" height="86" rx="2" class="demo-prop"/>';
const BAR_TOP = '<rect x="30" y="4" width="60" height="3" rx="1.5" class="demo-prop"/>';

export const DEMOS: Record<string, Demo> = {
  squat: { label: 'descendre les hanches en arrière, genoux fléchis, puis remonter',
    a: s({ e: [50, 42], w: [56, 34] }),
    b: { h: [70, 52], n: [64, 62], p: [46, 88], k: [74, 92], f: [60, 116], e: [56, 66], w: [62, 58] } },
  hinge: { label: 'pencher le buste dos plat en reculant les hanches, puis se redresser',
    a: s({ e: [61, 54], w: [62, 72] }),
    b: { h: [94, 52], n: [84, 56], p: [52, 66], k: [60, 90], f: [60, 116], e: [84, 72], w: [84, 88] } },
  lunge: { label: 'un grand pas, descendre le genou arrière vers le sol, puis remonter',
    a: s({ k2: [56, 92], f2: [52, 116] }),
    b: { h: [60, 50], n: [60, 62], p: [58, 90], k: [80, 92], f: [80, 116], k2: [46, 110], f2: [32, 116], e: [61, 76], w: [62, 92] } },
  hpush: { label: 'descendre la charge vers la poitrine, puis pousser bras tendus', prop: BENCH,
    a: { h: [28, 76], n: [38, 80], p: [76, 80], k: [96, 72], f: [100, 116], e: [40, 64], w: [40, 50] },
    b: { h: [28, 76], n: [38, 80], p: [76, 80], k: [96, 72], f: [100, 116], e: [28, 74], w: [42, 68] } },
  vpush: { label: 'pousser la charge des épaules jusqu\'au-dessus de la tête',
    a: s({ e: [72, 48], w: [66, 36] }),
    b: s({ e: [66, 22], w: [63, 6] }) },
  vpull: { label: 'tirer la barre vers le haut de la poitrine en abaissant les coudes', prop: SEAT + BAR_TOP,
    a: { h: [56, 40], n: [56, 52], p: [55, 82], k: [80, 82], f: [82, 116], e: [60, 30], w: [62, 8] },
    b: { h: [54, 40], n: [55, 52], p: [55, 82], k: [80, 82], f: [82, 116], e: [44, 68], w: [56, 48] } },
  hpull: { label: 'tirer vers le ventre en serrant les omoplates, puis tendre les bras', prop: SEAT,
    a: { h: [52, 44], n: [50, 54], p: [46, 82], k: [72, 76], f: [94, 86], e: [70, 60], w: [90, 62] },
    b: { h: [48, 44], n: [47, 54], p: [46, 82], k: [72, 76], f: [94, 86], e: [28, 64], w: [48, 66] } },
  core: { label: 'enrouler le haut du dos avec les abdos, puis redescendre lentement',
    a: { h: [22, 106], n: [32, 108], p: [70, 110], k: [86, 92], f: [100, 114], e: [26, 100], w: [24, 96] },
    b: { h: [36, 86], n: [44, 94], p: [70, 110], k: [86, 92], f: [100, 114], e: [40, 86], w: [36, 82] } },
  // v0.10.11 · planche et gainage : la démo du crunch s'affichait (« enrouler le haut du dos »), à l'opposé de la consigne.
  // Corps aligné sur les avant-bras, immobile : seul un léger souffle anime la silhouette.
  plank: { label: 'tenir le corps aligné des épaules aux talons, sur les avant-bras',
    a: { h: [22, 84], n: [32, 88], p: [66, 99], k: [86, 106], f: [106, 113], e: [33, 112], w: [48, 113] },
    b: { h: [22, 83], n: [32, 87], p: [66, 98], k: [86, 105], f: [106, 113], e: [33, 112], w: [48, 113] } },
  calf: { label: 'monter sur la pointe des pieds, marquer une pause, redescendre',
    a: s({}),
    b: { h: [60, 18], n: [60, 30], p: [59, 60], k: [60, 84], f: [62, 110], e: [61, 46], w: [62, 62] } },
  curl: { label: 'plier le coude sans bouger le haut du bras, puis redescendre lentement',
    a: s({ e: [61, 56], w: [63, 76] }),
    b: s({ e: [61, 56], w: [72, 40] }) },
  pushdown: { label: 'coudes collés au corps, tendre les bras vers le bas',
    a: s({ e: [62, 58], w: [74, 48] }),
    b: s({ e: [62, 58], w: [66, 76] }) },
  raise: { label: 'monter les bras jusqu\'à hauteur d\'épaules, sans balancer',
    a: s({ e: [62, 54], w: [63, 72] }),
    b: s({ e: [76, 40], w: [92, 38] }) },
  rearfly: { label: 'buste penché, écarter les bras jusqu\'à la ligne des épaules',
    a: { h: [90, 46], n: [80, 50], p: [52, 64], k: [60, 90], f: [60, 116], e: [80, 66], w: [80, 82] },
    b: { h: [90, 46], n: [80, 50], p: [52, 64], k: [60, 90], f: [60, 116], e: [72, 44], w: [62, 36] } },
  // v0.10.56 · écartés : le développé s'affichait (coude qui plie, bras qui pousse). Vu de profil, les mains passent
  // de la ligne des épaules à devant la poitrine, coudes légèrement fléchis et fixes.
  flyseat: { label: 'coudes légèrement fléchis, ramener les bras devant la poitrine, puis revenir lentement', prop: SEAT,
    a: { h: [56, 40], n: [56, 52], p: [55, 82], k: [80, 82], f: [82, 116], e: [44, 56], w: [34, 54] },
    b: { h: [56, 40], n: [56, 52], p: [55, 82], k: [80, 82], f: [82, 116], e: [70, 58], w: [84, 58] } },
  flycable: { label: 'coudes légèrement fléchis, ramener les mains devant toi en arc, puis revenir lentement',
    a: { h: [66, 28], n: [64, 40], p: [58, 68], k: [68, 92], f: [72, 116], k2: [52, 92], f2: [44, 116], e: [50, 46], w: [38, 42] },
    b: { h: [66, 28], n: [64, 40], p: [58, 68], k: [68, 92], f: [72, 116], k2: [52, 92], f2: [44, 116], e: [76, 48], w: [88, 54] } },
  // v0.10.57 · pompes, dips, pont fessier et shrugs avaient la démo d'un autre mouvement (développé couché, soulevé de terre, tirage).
  pushup: { label: 'corps gainé, descendre la poitrine vers le sol, puis pousser bras tendus',
    a: { h: [24, 70], n: [32, 75], p: [68, 93], k: [88, 103], f: [108, 113], e: [32, 94], w: [32, 113] },
    b: { h: [22, 94], n: [31, 98], p: [68, 105], k: [88, 109], f: [108, 113], e: [46, 100], w: [32, 113] } },
  dips: { label: 'descendre en pliant les coudes vers l\'arrière, buste un peu penché, puis remonter', prop: BARS_DIP,
    a: { h: [60, 20], n: [60, 32], p: [59, 62], k: [64, 84], f: [56, 104], e: [60, 48], w: [60, 62] },
    b: { h: [63, 34], n: [62, 46], p: [58, 76], k: [63, 98], f: [55, 116], e: [44, 54], w: [60, 62] } },
  bridge: { label: 'pieds à plat, pousser dans les talons pour monter les hanches, puis redescendre',
    a: { h: [22, 106], n: [32, 108], p: [62, 110], k: [80, 92], f: [92, 114], e: [40, 112], w: [50, 113] },
    b: { h: [22, 106], n: [32, 104], p: [62, 92], k: [82, 88], f: [92, 114], e: [40, 112], w: [50, 113] } },
  shrug: { label: 'bras tendus, monter les épaules vers les oreilles, marquer une pause, redescendre',
    a: s({ e: [61, 54], w: [62, 72] }),
    b: s({ n: [60, 32], e: [61, 47], w: [62, 64] }) },
  // v0.10.58 · fin de la revue des démos : face pull (montrait l'oiseau penché), relevés de jambes (le crunch),
  // pullovers (le tirage vertical), kickback triceps (l'extension à la poulie debout).
  facepull: { label: 'tirer la corde vers le visage, coudes hauts et écartés, puis tendre les bras',
    a: s({ e: [76, 40], w: [92, 38] }),
    b: s({ e: [46, 32], w: [70, 26] }) },
  legraise: { label: 'dos plaqué au sol, monter les jambes sans élan, puis redescendre lentement',
    a: { h: [22, 106], n: [32, 108], p: [62, 110], k: [84, 111], f: [106, 112], e: [40, 112], w: [50, 113] },
    b: { h: [22, 106], n: [32, 108], p: [62, 110], k: [70, 89], f: [78, 67], e: [40, 112], w: [50, 113] } },
  pullover: { label: 'bras presque tendus, ramener les mains des hauteurs jusqu\'aux cuisses',
    a: { h: [64, 27], n: [63, 39], p: [58, 68], k: [60, 92], f: [60, 116], e: [72, 26], w: [82, 14] },
    b: { h: [64, 27], n: [63, 39], p: [58, 68], k: [60, 92], f: [60, 116], e: [68, 54], w: [72, 69] } },
  pullbench: { label: 'bras presque tendus, descendre la charge derrière la tête, puis la ramener au-dessus de la poitrine', prop: BENCH,
    a: { h: [28, 76], n: [38, 80], p: [76, 80], k: [96, 72], f: [100, 116], e: [40, 64], w: [41, 49] },
    b: { h: [28, 76], n: [38, 80], p: [76, 80], k: [96, 72], f: [100, 116], e: [23, 75], w: [8, 72] } },
  tkick: { label: 'buste penché, coude collé au corps, tendre le bras vers l\'arrière',
    a: { h: [90, 46], n: [80, 50], p: [52, 64], k: [60, 90], f: [60, 116], e: [64, 56], w: [64, 72] },
    b: { h: [90, 46], n: [80, 50], p: [52, 64], k: [60, 90], f: [60, 116], e: [64, 56], w: [48, 61] } },
  // v0.10.59 · équilibre : un mur à portée de main (comme la consigne), seul un léger balancement anime la silhouette.
  balance: { label: 'sur une jambe, genou d\'appui souple, une main près du mur, regard fixe', prop: WALL,
    a: { h: [60, 26], n: [60, 38], p: [59, 68], k: [61, 92], f: [60, 116], k2: [72, 84], f2: [68, 104], e: [52, 52], w: [44, 58] },
    b: { h: [62, 26], n: [61, 38], p: [59, 68], k: [61, 92], f: [60, 116], k2: [72, 83], f2: [68, 103], e: [53, 52], w: [44, 57] } },
  tandem: { label: 'poser le talon juste devant les orteils, un pas après l\'autre, le long du mur', prop: WALL,
    a: { h: [58, 26], n: [58, 38], p: [57, 68], k: [56, 92], f: [52, 116], k2: [62, 92], f2: [64, 116], e: [50, 52], w: [44, 58] },
    b: { h: [66, 26], n: [66, 38], p: [65, 68], k: [68, 91], f: [75, 116], k2: [64, 92], f2: [64, 116], e: [56, 52], w: [44, 58] } },
  legext: { label: 'tendre la jambe, marquer une pause en haut, redescendre lentement', prop: SEAT,
    a: { h: [48, 44], n: [48, 56], p: [48, 84], k: [72, 84], f: [72, 110], e: [52, 70], w: [60, 82] },
    b: { h: [48, 44], n: [48, 56], p: [48, 84], k: [72, 84], f: [96, 80], e: [52, 70], w: [60, 82] } },
  legcurl: { label: 'plier le genou pour ramener le talon sous les fesses, puis tendre', prop: SEAT,
    a: { h: [48, 44], n: [48, 56], p: [48, 84], k: [72, 84], f: [96, 84], e: [52, 70], w: [60, 82] },
    b: { h: [48, 44], n: [48, 56], p: [48, 84], k: [72, 84], f: [66, 108], e: [52, 70], w: [60, 82] } },
  kickback: { label: 'pousser la jambe vers l\'arrière en serrant le fessier, sans cambrer',
    a: { h: [84, 40], n: [78, 46], p: [54, 62], k: [58, 88], f: [58, 116], k2: [56, 86], f2: [54, 112], e: [80, 64], w: [82, 80] },
    b: { h: [84, 40], n: [78, 46], p: [54, 62], k: [58, 88], f: [58, 116], k2: [32, 70], f2: [12, 72], e: [80, 64], w: [82, 80] } },
  // v0.10.76 · les 4 derniers exercices sans démo. Écarté : de profil sur le banc, bras au-dessus de la poitrine puis ouverts.
  flybench: { label: 'coudes légèrement fléchis, ouvrir les bras en arc jusqu\'à hauteur des épaules, puis refermer', prop: BENCH,
    a: { h: [28, 76], n: [38, 80], p: [76, 80], k: [96, 72], f: [100, 116], e: [40, 64], w: [41, 50] },
    b: { h: [28, 76], n: [38, 80], p: [76, 80], k: [96, 72], f: [100, 116], e: [34, 82], w: [37, 93] } },   // pas plus bas que l'épaule (consigne), d'où un bras court vu de profil
  // Abducteurs et adducteurs : seule démo de face (de profil, l'écart des genoux ne se voit pas). Assis, mains aux poignées.
  abduct: { label: 'vue de face, assis : écarter les genoux contre la résistance, puis revenir lentement', prop: SEAT,
    a: { h: [60, 42], n: [60, 54], p: [60, 82], k: [50, 88], f: [52, 114], k2: [70, 88], f2: [68, 114], e: [48, 68], w: [44, 80] },
    b: { h: [60, 42], n: [60, 54], p: [60, 82], k: [36, 88], f: [42, 114], k2: [84, 88], f2: [78, 114], e: [48, 68], w: [44, 80] } },
  adduct: { label: 'vue de face, assis : ramener les genoux l\'un vers l\'autre, puis rouvrir lentement', prop: SEAT,
    a: { h: [60, 42], n: [60, 54], p: [60, 82], k: [36, 88], f: [42, 114], k2: [84, 88], f2: [78, 114], e: [48, 68], w: [44, 80] },
    b: { h: [60, 42], n: [60, 54], p: [60, 82], k: [52, 88], f: [53, 114], k2: [68, 88], f2: [67, 114], e: [48, 68], w: [44, 80] } },
};

// v0.10.205 · démos de js/library.ts : les points absents viennent de la position de départ, puis de la silhouette debout
const INCLINE = '<polygon points="34,104 41,106 92,54 86,49" class="demo-prop"/><rect x="60" y="82" width="5" height="34" class="demo-prop"/>';
const BOX = '<rect x="74" y="92" width="38" height="24" rx="2" class="demo-prop"/>', STEP = '<rect x="68" y="100" width="40" height="16" rx="2" class="demo-prop"/>';
const BAR_MID = '<rect x="30" y="21" width="60" height="3" rx="1.5" class="demo-prop"/>';
const WALLR = '<rect x="98" y="24" width="4" height="92" rx="2" class="demo-prop"/>';
const SUPL = '<rect x="12" y="86" width="38" height="30" rx="2" class="demo-prop"/>';
const LOWBAR = '<rect x="20" y="60" width="42" height="3" rx="1.5" class="demo-prop"/><rect x="20" y="63" width="3" height="53" class="demo-prop"/>';
const SEATINC = SEAT + '<polygon points="42,86 48,86 30,44 24,46" class="demo-prop"/>';
const PROPS = { SUPL, LOWBAR, SEATINC, WALLR, SEAT, BENCH, WALL, BAR_TOP, INCLINE, BOX, STEP, BAR_MID };
for (const [k, d] of Object.entries(MORE_DEMOS)) DEMOS[k] = { label: d.label, prop: PROPS[d.prop] || '', a: s(d.a), b: s({ ...d.a, ...d.b }) };

/** v0.10.221 · Exercices dont la démo se choisit par le nom : le schéma ou le muscle en donnait une voisine (pompes au mur dessinées au sol, relevés suspendus dessinés allongé…). */
const BY_NAME: Record<string, string> = {
  'Pompes contre un mur': 'wallpush',
  'Pompes surélevées (mains sur un support)': 'incpush',
  'Pompes sur les genoux': 'kneepush',
  'Pompes déclinées (pieds surélevés)': 'decpush',
  'Dips sur banc': 'benchdip',
  'Dips machine': 'dipseat',
  'Pompes piquées mains surélevées': 'pike',
  'Pompes piquées': 'pike',
  'Pompes piquées pieds surélevés': 'pike',
  'Rowing inversé (sous une table ou une barre)': 'invrow',
  'Rowing à la serviette (porte)': 'towelrow',
  'Tirage allongé à la serviette': 'pronepull',
  'Y-T-W allongé au sol': 'ytw',
  'Dead bug': 'deadbug',
  'Crunch machine': 'seatcrunch',
  'Crunch poulie': 'kneelcrunch',
  'Roulette abdominale': 'abwheel',
  'Rotation du buste machine': 'seattwist',
  'Relevés de jambes': 'hangleg',
  'Relevés de genoux allongé': 'kneeraise',
  'Planche sur les genoux (secondes)': 'kneeplank',
  'Gainage latéral (secondes)': 'sidehold',
  'Gainage latéral sur les genoux (secondes)': 'sideknee',
  'Extensions lombaires (banc à 45°)': 'backext',
  'Nordic curl': 'nordic',
  'Leg curl allongé': 'pronecurlleg',
  'Squat sur chaise (assis-debout)': 'sitstand',
  'Fentes bulgares': 'bulgarian',
  'Squat bulgare (poids du corps)': 'bulgarian',
  'Squat bulgare à la Smith machine': 'bulgarian',
  'Oiseau machine': 'revfly',
  'Curl pupitre machine': 'preacher',
  'Curl biceps machine': 'preacher',
  'Curl incliné haltères': 'incurl',
  'Curl concentré': 'conccurl',
  'Développé épaules machine': 'vpushseat',
  'Développé Arnold': 'vpushseat',
  'Pistol squat assisté': 'pistol',
  'Abductions élastique': 'abduct',
};
/** La démo qui correspond à un exercice du catalogue (ou d'une fiche perso), ou null. */
export function demoKey(name) {
  const c = catalogOf(name);
  if (!c) return null;
  const p = c.pattern, g = c.g || '', n = String(name).toLowerCase();
  if (Object.hasOwn(BY_NAME, c.name)) return BY_NAME[c.name];
  if (LIB[c.name]?.d) return LIB[c.name].d;
  // v0.10.205 : ces exercices montraient un mouvement voisin (tirage assis pour les tractions, rowing assis pour le buste penché…)
  if (/^tractions(?! assist)/.test(n)) return 'pullup';
  if (/buste penché|t-bar|rowing haltère un bras/.test(n)) return 'bentrow';
  if (/^barre au front/.test(n)) return 'skull';
  if (/^extension triceps .*nuque/.test(n)) return 'overtri';
  if (/^step-up/.test(n)) return 'stepup';
  if (/^squat sauté/.test(n)) return 'jumpsquat';
  if (/^(chest press|développé incliné machine|pec press)/.test(n)) return 'chestseat';
  if (/^presse à cuisses/.test(n)) return 'legpress';
  if (/^mollets assis/.test(n)) return 'seatcalf';
  if (/roumain une jambe/.test(n)) return 'slrdl';
  if (p === 'balance') return /talon/.test(n) ? 'tandem' : 'balance';
  if (p === 'core' && /secondes/.test(n)) return 'plank';
  if (/^pompes/.test(n) && !/piquées/.test(n)) return 'pushup';
  if (/^dips( sur banc)?$/.test(n)) return 'dips';
  if (/hip thrust|glute bridge|pont fessier/.test(n)) return 'bridge';
  if (/^shrugs/.test(n)) return 'shrug';
  if (/adducteur/.test(n)) return 'adduct';
  if (/^face pull/.test(n)) return 'facepull';
  if (/^relevés de (jambes|genoux)/.test(n)) return 'legraise';
  if (/^pullover poulie/.test(n)) return 'pullover';
  if (/^pullover haltère/.test(n)) return 'pullbench';
  if (/^kickback haltère/.test(n)) return 'tkick';
  if (p !== 'iso') return DEMOS[p] ? p : null;
  if (g === 'Biceps') return 'curl';
  if (g === 'Triceps') return 'pushdown';
  if (g === 'Épaules') return 'raise';
  if (g === 'Arrière d\'épaule') return 'rearfly';
  if (g === 'Quadriceps') return 'legext';
  if (g === 'Ischios') return /lombaire|good morning/.test(n) ? 'hinge' : 'legcurl';
  if (g === 'Fessiers') return /abduct/.test(n) ? 'abduct' : 'kickback';
  if (g === 'Mollets') return 'calf';
  if (g === 'Abdos') return 'core';
  if (g === 'Pectoraux') return /pec deck|butterfly/.test(n) ? 'flyseat' : /poulie|câble/.test(n) ? 'flycable' : /écarté/.test(n) ? 'flybench' : 'hpush';
  if (g.startsWith('Dos')) return 'vpull';
  return null;
}

const pts = (q: Pose, ...keys: (keyof Pose)[]) => keys.map((k) => (q[k] || (k === 'k2' ? q.k : q.f)).join(',')).join(' ');

/** SVG de la démo (animée sauf mouvement réduit), ou '' si l'exercice n'en a pas. */
export function demoSvg(name, still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const key = demoKey(name), d = key ? DEMOS[key] : null;
  return d ? poseSvg(d, still, 2.6, tr(d.label)) : '';
}
/** v0.10.227 · Petite démo cadrée sur le mouvement, pour la carte de l'exercice en séance : 5 allers-retours, puis immobile. */
export function demoThumb(name) {
  const d = DEMOS[demoKey(name) || '']; if (!d) return '';
  const P = [d.a, d.b].flatMap((q) => Object.entries(q).map(([k, [x, y]]) => (k === 'h' ? [x - 8, y - 8, x + 8] : [x - 3, y - 3, x + 3])));
  const x0 = Math.min(...P.map((p) => p[0])), x1 = Math.max(...P.map((p) => p[2])), y0 = Math.min(...P.map((p) => p[1])), s = Math.min(120, Math.max(x1 - x0, 119 - y0, 64)), cx = Math.min(120 - s / 2, Math.max(s / 2, (x0 + x1) / 2));
  return demoSvg(name).replace('viewBox="0 0 120 120"', `viewBox="${Math.round(cx - s / 2)} ${Math.round(119 - s)} ${Math.round(s)} ${Math.round(s)}"`).replace(/<figcaption>.*?<\/figcaption>/, '').replaceAll('repeatCount="indefinite"', 'repeatCount="5"');
}
/** Dessin d'un mouvement de mobilité (js/mobdata.ts) : immobile dans les listes, lent et sans légende dans le lecteur. */
export function moveSvg(m, still = false) {
  const calm = still || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  return poseSvg({ prop: PROPS[m.prop] || '', a: s(m.a), b: s({ ...m.a, ...m.b }), label: '' }, calm, 4.6);
}
function poseSvg(d: Demo, still: boolean, dur: number, caption = '') {
  const lines: [string, (keyof Pose)[]][] = [['leg2', ['f2', 'k2', 'p']], ['leg', ['f', 'k', 'p']], ['torso', ['p', 'n']], ['arm', ['n', 'e', 'w']]];
  const anim = (attr, A, B) => (still ? '' : `<animate attributeName="${attr}" values="${A};${B};${A}" dur="${dur}s" repeatCount="indefinite" calcMode="spline" keyTimes="0;.5;1" keySplines=".45 0 .55 1;.45 0 .55 1"/>`);
  const q = still ? d.b : d.a;
  const body = lines.map(([cls, keys]) => `<polyline class="demo-${cls}" points="${pts(q, ...keys)}">${anim('points', pts(d.a, ...keys), pts(d.b, ...keys))}</polyline>`).join('');
  const head = `<circle class="demo-head" r="7" cx="${q.h[0]}" cy="${q.h[1]}">${anim('cx', d.a.h[0], d.b.h[0])}${anim('cy', d.a.h[1], d.b.h[1])}</circle>`;
  return `<figure class="ex-demo"><svg viewBox="0 0 120 120" aria-hidden="true">
    <line x1="4" y1="117" x2="116" y2="117" class="demo-floor"/>${d.prop || ''}${body}${head}</svg>${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`;
}
