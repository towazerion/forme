import { tr } from './i18n.ts';
import { catalogOf, esc, muscleColor } from './core.ts';
import { has3d, place3d } from './demo3d.ts';
import { FACE, fitPose, gearSvg, workSvg, type Kit, type P, type Pose } from './demogear.ts';
import { LIB, MORE_DEMOS } from './library.ts';
/* Stedy · demo.ts : petites démos animées des exercices (v0.9.73).
   Une silhouette en traits, vue de profil, qui va et vient entre la position de départ et celle d'arrivée.
   Une démo par type de mouvement (≈ 15), choisie d'après le catalogue : schéma (squat, tirage…) et, pour
   l'isolation, le muscle travaillé. Pas d'image à télécharger : tout est dessiné ici, en SVG.
   Mouvement réduit demandé par le téléphone : la silhouette reste immobile (position d'arrivée).
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/** h tête · n cou · p hanche · k genou · f pied · k2/f2 l'autre jambe · e coude · w main (repère 120 × 120, sol à y = 116). */
interface Demo { a: Pose; b: Pose; prop?: string; label: string }

const STAND: Pose = { h: [60, 26], n: [60, 38], p: [59, 68], k: [60, 92], f: [60, 116], e: [61, 54], w: [62, 70] };
const s = (o: Partial<Pose>): Pose => ({ ...STAND, ...o });
const BENCH = '<rect x="22" y="84" width="74" height="6" rx="3" class="demo-prop"/><rect x="54" y="90" width="5" height="26" class="demo-prop"/>';
const SEAT = '<rect x="38" y="84" width="34" height="6" rx="3" class="demo-prop"/><rect x="52" y="90" width="5" height="26" class="demo-prop"/>';
const INC = '<polygon points="47,89 54,86 31,44 24,48" class="demo-prop"/><rect x="46" y="86" width="30" height="6" rx="3" class="demo-prop"/><rect x="56" y="92" width="5" height="24" class="demo-prop"/>';
const BARS_DIP = '<rect x="40" y="63" width="44" height="3" rx="1.5" class="demo-prop"/><rect x="80" y="66" width="3" height="50" class="demo-prop"/>';
const WALL = '<rect x="36" y="30" width="4" height="86" rx="2" class="demo-prop"/>';
const BAR_TOP = '<rect x="30" y="4" width="60" height="3" rx="1.5" class="demo-prop"/>';

export const DEMOS: Record<string, Demo> = {
  squat: { label: 'descendre les hanches en arrière, genoux fléchis, puis remonter',
    a: s({ e: [50, 42], w: [56, 34] }),
    b: { h: [70, 52], n: [64, 62], p: [46, 88], k: [74, 92], f: [60, 116], e: [56, 66], w: [62, 58] } },
  hinge: { label: 'pencher le buste dos plat en reculant les hanches, puis se redresser',
    a: s({ e: [61, 54], w: [62, 72] }),
    b: { h: [84, 52], n: [74, 57], p: [44, 66], k: [57, 90], f: [60, 116], e: [71, 73], w: [67, 89] } },
  lunge: { label: 'un grand pas, descendre le genou arrière vers le sol, puis remonter',
    a: { h: [40, 26], n: [40, 38], p: [39, 68], k: [40, 92], f: [40, 116], k2: [36, 92], f2: [32, 116], e: [41, 54], w: [42, 70] },
    b: { h: [60, 50], n: [60, 62], p: [58, 90], k: [80, 92], f: [80, 116], k2: [46, 110], f2: [32, 116], e: [61, 76], w: [62, 92] } },
  hpush: { label: 'descendre la charge vers la poitrine, puis pousser bras tendus', prop: BENCH,
    a: { h: [28, 76], n: [38, 80], p: [76, 80], k: [96, 72], f: [100, 116], e: [40, 64], w: [40, 50] },
    b: { h: [28, 76], n: [38, 80], p: [76, 80], k: [96, 72], f: [100, 116], e: [48, 87], w: [51, 70] } },
  vpush: { label: 'pousser la charge des épaules jusqu\'au-dessus de la tête',
    a: s({ e: [72, 48], w: [66, 36] }),
    b: s({ e: [66, 22], w: [63, 6] }) },
  vpull: { label: 'tirer la barre vers le haut de la poitrine en abaissant les coudes', prop: SEAT + BAR_TOP,
    a: { h: [56, 40], n: [56, 52], p: [55, 82], k: [80, 82], f: [82, 116], e: [60, 30], w: [62, 8] },
    b: { h: [50, 41], n: [51, 53], p: [55, 82], k: [80, 82], f: [82, 116], e: [50, 70], w: [65, 54] } },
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
    a: s({ t: [68, 116] }),
    b: { h: [60, 18], n: [60, 30], p: [59, 60], k: [60, 84], f: [61, 108], t: [68, 116], e: [61, 46], w: [62, 62] } },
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
    b: { h: [90, 46], n: [80, 50], p: [52, 64], k: [60, 90], f: [60, 116], e: [74, 44], w: [70, 34] } },
  // v0.10.56 · écartés : le développé s'affichait (coude qui plie, bras qui pousse). Vu de profil, les mains passent
  // de la ligne des épaules à devant la poitrine, coudes légèrement fléchis et fixes.
  flyseat: { label: 'coudes légèrement fléchis, ramener les bras devant la poitrine, puis revenir lentement', prop: SEAT + '<rect x="49" y="34" width="22" height="50" rx="4" class="demo-prop"/>',
    a: { h: [60, 38], n: [60, 51], p: [60, 82], k: [51, 88], f: [51, 115], k2: [69, 88], f2: [69, 115], e: [43, 57], w: [27, 53] },
    b: { h: [60, 38], n: [60, 51], p: [60, 82], k: [51, 88], f: [51, 115], k2: [69, 88], f2: [69, 115], e: [46, 62], w: [55, 56] } },
  flycable: { label: 'coudes légèrement fléchis, ramener les mains devant toi en arc, puis revenir lentement',
    a: { h: [66, 28], n: [64, 40], p: [58, 68], k: [68, 92], f: [72, 116], k2: [52, 92], f2: [44, 116], e: [56, 48], w: [49, 44] },
    b: { h: [66, 28], n: [64, 40], p: [58, 68], k: [68, 92], f: [72, 116], k2: [52, 92], f2: [44, 116], e: [76, 47], w: [89, 48] } },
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
  // v0.10.243 · mouvements qui montraient leur voisin : élévations latérales (dessinées vers l'avant), développé incliné et décliné (à plat), soulevé de terre (sans partir du sol)
  latraise: { label: 'vue de face : monter les bras sur les côtés jusqu\'à hauteur d\'épaules, sans balancer',
    a: { h: [60, 25], n: [60, 38], p: [60, 70], k: [54, 92], f: [53, 116], k2: [66, 92], f2: [67, 116], e: [49, 56], w: [46, 73] },
    b: { h: [60, 25], n: [60, 38], p: [60, 70], k: [54, 92], f: [53, 116], k2: [66, 92], f2: [67, 116], e: [43, 43], w: [25, 41] } },
  latseat: { label: 'vue de face, assis : monter les bras sur les côtés jusqu\'à hauteur d\'épaules, sans balancer', prop: SEAT,
    a: { h: [60, 38], n: [60, 51], p: [60, 82], k: [51, 88], f: [51, 115], k2: [69, 88], f2: [69, 115], e: [49, 67], w: [46, 83] },
    b: { h: [60, 38], n: [60, 51], p: [60, 82], k: [51, 88], f: [51, 115], k2: [69, 88], f2: [69, 115], e: [43, 56], w: [25, 54] } },
  incpress: { label: 'dos sur le banc incliné, descendre la charge vers le haut de la poitrine, puis pousser', prop: INC,
    a: { h: [30, 48], n: [37, 58], p: [55, 84], k: [79, 84], f: [80, 116], e: [40, 43], w: [42, 27] },
    b: { h: [30, 48], n: [37, 58], p: [55, 84], k: [79, 84], f: [80, 116], e: [42, 71], w: [48, 55] } },
  incfly: { label: 'dos sur le banc incliné, coudes légèrement fléchis, ouvrir les bras en arc, puis refermer', prop: INC,
    a: { h: [30, 48], n: [37, 58], p: [55, 84], k: [79, 84], f: [80, 116], e: [40, 43], w: [43, 29] },
    b: { h: [30, 48], n: [37, 58], p: [55, 84], k: [79, 84], f: [80, 116], e: [36, 66], w: [41, 63] } },
  decpress: { label: 'tête plus basse que les hanches, descendre la charge vers le bas de la poitrine, puis pousser', prop: '<polygon points="18,98 20,104 82,84 80,78" class="demo-prop"/><line x1="80" y1="81" x2="101" y2="83" class="demo-bar"/><circle cx="102" cy="83" r="4.5" class="demo-gear"/><circle cx="84" cy="77" r="4.5" class="demo-gear"/><rect x="52" y="90" width="5" height="26" class="demo-prop"/>',
    a: { h: [21, 86], n: [31, 85], p: [68, 74], k: [90, 66], f: [95, 88], e: [35, 69], w: [37, 54] },
    b: { h: [21, 86], n: [31, 85], p: [68, 74], k: [90, 66], f: [95, 88], e: [41, 87], w: [44, 70] } },
  floorskull: { label: 'allongé au sol, bras à la verticale, plier seulement les coudes, puis tendre',
    a: { h: [22, 106], n: [32, 107], p: [62, 110], k: [80, 92], f: [92, 114], e: [33, 90], w: [34, 74] },
    b: { h: [22, 106], n: [32, 107], p: [62, 110], k: [80, 92], f: [92, 114], e: [31, 90], w: [17, 97] } },
  deadlift: { label: 'dos plat, pousser le sol avec les jambes puis tendre les hanches, reposer en contrôle',
    a: { h: [84, 54], n: [77, 63], p: [47, 80], k: [71, 91], f: [62, 116], e: [74, 84], w: [70, 104] },
    b: s({ e: [62, 54], w: [64, 71] }) },
  presscalf: { label: 'jambes presque tendues, pousser la plateforme avec la pointe des pieds, puis revenir lentement',
    a: { h: [24, 66], n: [32, 76], p: [48, 102], k: [71, 88], f: [94, 78], t: [90, 67], e: [40, 92], w: [52, 102] },
    b: { h: [24, 66], n: [32, 76], p: [48, 102], k: [71, 87], f: [95, 77], t: [101, 66], e: [40, 92], w: [52, 102] } },
  // hip thrust : le haut du dos sur un banc (la démo était celle du pont au sol)
  hipthrust: { label: 'haut du dos sur le banc, pousser dans les talons pour monter les hanches, puis redescendre', prop: '<rect x="8" y="86" width="32" height="30" rx="3" class="demo-prop"/>',
    a: { h: [22, 70], n: [32, 78], p: [58, 103], k: [82, 90], f: [84, 116], e: [40, 92], w: [54, 96] },
    b: { h: [20, 76], n: [31, 81], p: [62, 82], k: [85, 84], f: [84, 116], e: [44, 74], w: [58, 74] } },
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
    b: { h: [28, 76], n: [38, 80], p: [76, 80], k: [96, 72], f: [100, 116], e: [39, 87], w: [43, 83] } },   // pas plus bas que l'épaule (consigne), d'où un bras court vu de profil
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

const BACKREST = '<polygon points="34,86 40,86 41,38 35,38" class="demo-prop"/>', FLATB = '<rect x="26" y="92" width="76" height="6" rx="3" class="demo-prop"/><rect x="36" y="98" width="5" height="18" class="demo-prop"/><rect x="88" y="98" width="5" height="18" class="demo-prop"/>';
const FRONT = { h: [60, 25], n: [60, 38], p: [60, 70], k: [54, 92], f: [52, 116], k2: [66, 92], f2: [68, 116] } as any, FSEAT = { h: [60, 38], n: [60, 51], p: [60, 82], k: [51, 88], f: [51, 115], k2: [69, 88], f2: [69, 115] } as any;
const BR = { h: [92, 60], n: [82, 64], p: [50, 68], k: [57, 92], f: [57, 116], k2: [48, 90], f2: [30, 90], e2: [86, 77], w2: [87, 91] } as any;
Object.assign(DEMOS, {
  vpushseat: { ...DEMOS.vpushseat, prop: SEAT + BACKREST },
  benchrow: { label: 'une main et un genou sur le banc, dos plat, tirer le coude vers la hanche, puis tendre le bras', prop: FLATB, a: { ...BR, e: [80, 81], w: [79, 98] }, b: { ...BR, e: [62, 60], w: [65, 77] } },
  tkick: { label: 'une main et un genou sur le banc, coude collé au corps, tendre le bras vers l\'arrière', prop: FLATB, a: { ...BR, e: [65, 63], w: [67, 80] }, b: { ...BR, e: [65, 63], w: [48, 60] } },
  pendlay: { label: 'buste parallèle au sol, tirer la barre du sol vers le ventre, puis la reposer à chaque fois', a: { h: [92, 67], n: [81, 71], p: [49, 72], k: [65, 93], f: [60, 116], e: [79, 88], w: [77, 105] }, b: { h: [92, 67], n: [81, 71], p: [49, 72], k: [65, 93], f: [60, 116], e: [63, 66], w: [69, 82] } },
  pullassist: { label: 'à genoux sur l\'appui de la machine, bras tendus, monter la poitrine vers la barre, redescendre lentement', prop: BAR_MID, a: { h: [67, 46], n: [61, 55], p: [59, 84], k: [63, 106], f: [42, 108], e: [61, 39], w: [61, 24] }, b: { h: [66, 21], n: [59, 33], p: [57, 62], k: [62, 84], f: [41, 86], e: [46, 41], w: [60, 24] } },
  pullneg: { label: 'partir menton au-dessus de la barre, descendre en 4 à 5 secondes, remonter avec la chaise', prop: BAR_MID, a: DEMOS.pullup.b, b: DEMOS.pullup.a },
  pike: { label: DEMOS.pike.label, a: DEMOS.pike.a, b: { ...DEMOS.pike.b, h: [22, 106], n: [32, 98], p: [63, 70], k: [81, 91], e: [46, 102] } },
  pikeup: { label: 'mains sur le support, hanches hautes, descendre la tête entre les mains, puis pousser', prop: '<rect x="10" y="100" width="36" height="16" rx="2" class="demo-prop"/>', a: { h: [42, 91], n: [49, 81], p: [71, 61], k: [84, 88], f: [96, 114], e: [38, 90], w: [28, 99] }, b: { h: [25, 90], n: [36, 84], p: [68, 70], k: [83, 91], f: [96, 114], e: [47, 92], w: [28, 99] } },
  pikedown: { label: 'pieds surélevés, hanches au-dessus des épaules, descendre la tête vers le sol, puis pousser', prop: BOX, a: { h: [39, 88], n: [44, 77], p: [62, 51], k: [80, 71], f: [96, 91], e: [39, 95], w: [34, 113] }, b: { h: [29, 106], n: [38, 97], p: [59, 71], k: [78, 81], f: [96, 91], e: [51, 103], w: [34, 113] } },
  overtriseat: { label: 'assis dos calé, coudes près des oreilles, tendre les bras vers le plafond', prop: SEAT + '<polygon points="34,86 40,86 41,60 35,60" class="demo-prop"/>', a: s({ ...DEMOS.vpushseat.a, e: [51, 35], w: [38, 46] }), b: s({ ...DEMOS.vpushseat.a, e: [51, 35], w: [52, 18] }) },
  triseat: { label: 'assis dos calé, coudes sur l\'appui, tendre les bras vers le bas, puis revenir lentement', prop: SEAT + BACKREST, a: s({ ...DEMOS.vpushseat.a, e: [62, 68], w: [73, 52] }), b: s({ ...DEMOS.vpushseat.a, e: [62, 68], w: [81, 77] }) },
  chairraise: { label: 'avant-bras sur les appuis, dos contre le dossier, monter les genoux en enroulant le bassin', prop: '<rect x="42" y="26" width="4" height="90" rx="2" class="demo-prop"/><rect x="47" y="30" width="6" height="46" rx="3" class="demo-prop"/><rect x="46" y="58" width="38" height="5" rx="2.5" class="demo-prop"/>', a: s({ e: [61, 55], w: [77, 55], k: [61, 92], f: [59, 112] }), b: s({ e: [61, 55], w: [77, 55], p: [61, 68], k: [84, 62], f: [85, 86] }) },
  copenhagen: { label: 'sur l\'avant-bras, jambe du dessus posée sur le banc, tenir le bassin haut', prop: '<rect x="84" y="91" width="34" height="6" rx="3" class="demo-prop"/><rect x="99" y="97" width="5" height="19" class="demo-prop"/>', a: { h: [21, 80], n: [32, 84], p: [64, 87], k: [84, 88], f: [107, 87], k2: [83, 97], f2: [97, 105], e: [33, 112], w: [38, 115], e2: [36, 68], w2: [40, 52] }, b: { h: [21, 79], n: [32, 83], p: [64, 86], k: [84, 88], f: [107, 87], k2: [83, 97], f2: [97, 105], e: [33, 112], w: [38, 115], e2: [36, 67], w2: [40, 51] } },
  flutter: { label: 'bas du dos plaqué au sol, petits battements des jambes tendues', a: { ...DEMOS.hollow.a, k: [84, 107], f: [107, 103], k2: [82, 99], f2: [102, 87] }, b: { ...DEMOS.hollow.a, k: [82, 99], f: [102, 87], k2: [84, 107], f2: [107, 103] } },
  pallof: { label: 'vue de face, le câble vient du côté : tendre les bras devant la poitrine sans te laisser tourner, puis revenir', a: { ...FRONT, e: [45, 54], w: [57, 51] }, b: { ...FRONT, e: [51, 51], w: [58, 60] } },
  chop: { label: 'vue de face : tourner le buste en diagonale, des mains en haut d\'un côté à la hanche opposée', a: { h: [63, 26], n: [61, 38], p: [60, 70], k: [53, 92], f: [48, 116], k2: [67, 92], f2: [72, 116], e: [73, 28], w: [88, 20], e2: [77, 36], w2: [88, 20] }, b: { h: [56, 28], n: [58, 40], p: [60, 71], k: [52, 93], f: [48, 116], k2: [66, 93], f2: [72, 116], e: [44, 57], w: [37, 74], e2: [53, 62], w2: [37, 74] } },
  seattwist: { label: 'vue de face, assis bras croisés : tourner les épaules d\'un côté, puis de l\'autre', prop: SEAT, a: { ...FSEAT, h: [64, 38], n: [61, 51], e: [54, 65], w: [71, 60], e2: [77, 63], w2: [60, 62] }, b: { ...FSEAT, h: [56, 38], n: [59, 51], e: [43, 63], w: [60, 62], e2: [66, 65], w2: [49, 60] } },
  standfly: { label: 'vue de face : bras presque tendus devant toi, les écarter à hauteur d\'épaules, puis revenir', a: { ...FRONT, e: [49, 48], w: [54, 42] }, b: { ...FRONT, e: [43, 43], w: [25, 41] } },
  revfly: { label: 'vue de dos, assis face à l\'appui : ouvrir les bras jusqu\'à la ligne des épaules, puis revenir', prop: SEAT, a: { ...FSEAT, e: [47, 61], w: [54, 55] }, b: { ...FSEAT, e: [43, 56], w: [26, 54] } },
  rotator: { label: 'vue de face : coude collé au corps, ouvrir l\'avant-bras vers l\'extérieur, puis revenir', a: { ...FRONT, e: [48, 56], w: [63, 57], e2: [71, 55], w2: [73, 72] }, b: { ...FRONT, e: [48, 56], w: [30, 55], e2: [71, 55], w2: [73, 72] } },
  hack: { label: 'dos plaqué au dossier, descendre en pliant les genoux, puis pousser sans verrouiller', prop: '<line x1="25" y1="8" x2="66" y2="116" class="demo-bar"/>', a: { h: [43, 32], n: [47, 43], p: [58, 72], k: [73, 90], f: [82, 113], e: [54, 55], w: [62, 47] }, b: { h: [49, 48], n: [53, 59], p: [64, 88], k: [88, 87], f: [82, 113], e: [60, 71], w: [68, 63] } },
  hpress: { label: 'dos calé, pousser la plateforme droit devant sans verrouiller les genoux, puis revenir lentement', prop: '<rect x="20" y="90" width="38" height="6" rx="3" class="demo-prop"/><polygon points="24,92 31,92 24,44 17,45" class="demo-prop"/><rect x="36" y="96" width="5" height="20" class="demo-prop"/><rect x="14" y="108" width="102" height="4" rx="2" class="demo-prop"/>', a: { h: [29, 45], n: [32, 57], p: [38, 86], k: [58, 66], f: [77, 82], e: [38, 72], w: [47, 88] }, b: { h: [29, 45], n: [32, 57], p: [38, 86], k: [65, 77], f: [93, 80], e: [38, 72], w: [47, 88] } },
  towelcurl: { label: 'assis, serviette sous un pied qui résiste : plier les coudes, puis redescendre lentement', prop: SEAT, a: { h: [51, 42], n: [51, 54], p: [49, 83], k: [75, 83], f: [82, 107], k2: [74, 84], f2: [72, 116], e: [54, 71], w: [71, 78] }, b: { h: [51, 42], n: [51, 54], p: [49, 83], k: [72, 71], f: [80, 94], k2: [74, 84], f2: [72, 116], e: [54, 71], w: [68, 60] } },
  revlunge: { label: 'reculer un pied, descendre le genou arrière vers le sol, puis revenir', a: { h: [80, 26], n: [80, 38], p: [79, 68], k: [80, 92], f: [80, 116], k2: [76, 92], f2: [74, 116], e: [81, 54], w: [82, 70] }, b: DEMOS.lunge.b },
  supplunge: { label: 'une main sur l\'appui, reculer un pied, descendre le genou arrière vers le sol, puis revenir', prop: '<rect x="93" y="60" width="4" height="56" rx="2" class="demo-prop"/><rect x="93" y="88" width="24" height="5" rx="2" class="demo-prop"/><rect x="112" y="93" width="4" height="23" class="demo-prop"/>', a: { h: [80, 26], n: [80, 38], p: [79, 68], k: [80, 92], f: [80, 116], k2: [76, 92], f2: [74, 116], e: [84, 53], w: [94, 61] }, b: { ...DEMOS.lunge.b, e: [77, 70], w: [94, 61] } },
  splitlunge: { label: 'un pied devant, un derrière, descendre à la verticale, puis remonter', a: { h: [60, 31], n: [60, 43], p: [58, 73], k: [74, 92], f: [80, 116], k2: [47, 95], f2: [32, 116], e: [61, 59], w: [62, 75] }, b: DEMOS.lunge.b },
  floorrow: { label: 'assis au sol, tirer l\'élastique vers le ventre en serrant les omoplates, puis tendre les bras', a: { h: [44, 70], n: [42, 81], p: [40, 111], k: [66, 103], f: [92, 112], e: [58, 88], w: [74, 92] }, b: { h: [40, 70], n: [39, 81], p: [40, 111], k: [66, 103], f: [92, 112], e: [22, 92], w: [42, 95] } },
  hipthrust1: { ...DEMOS.hipthrust, label: 'haut du dos sur le banc, un pied au sol, l\'autre jambe en l\'air, monter les hanches, puis redescendre', a: { ...DEMOS.hipthrust.a, k2: [76, 85], f2: [98, 76] }, b: { ...DEMOS.hipthrust.b, k2: [83, 70], f2: [103, 56] } },
  bridge1: { ...DEMOS.bridge, label: 'un seul pied au sol, l\'autre genou vers la poitrine, monter les hanches, puis redescendre', a: { ...DEMOS.bridge.a, k2: [56, 86], f2: [79, 82] }, b: { ...DEMOS.bridge.b, k2: [54, 68], f2: [77, 64] } },
  rackpull: { label: 'barre sur les supports juste sous les genoux, dos plat, se redresser en poussant les hanches, puis reposer', a: DEMOS.hinge.b, b: DEMOS.hinge.a },
  kickback: { ...DEMOS.kickback, prop: '<rect x="70" y="82" width="26" height="4" rx="2" class="demo-prop"/><rect x="86" y="86" width="4" height="30" class="demo-prop"/>' },
  tibialis: { ...DEMOS.tibialis, a: { h: [47, 27], n: [47, 39], p: [46, 69], k: [54, 92], f: [62, 115], t: [72, 116], e: [47, 55], w: [48, 71] }, b: { h: [47, 27], n: [47, 39], p: [46, 69], k: [54, 92], f: [62, 115], t: [69, 106], e: [47, 55], w: [48, 71] } },
  frog: { label: 'plantes de pieds l\'une contre l\'autre, genoux ouverts, monter les hanches, puis redescendre', a: { ...DEMOS.bridge.a, k: [74, 101], f: [83, 114] }, b: { ...DEMOS.bridge.b, p: [62, 94], k: [76, 99], f: [83, 114] } },
  proneRear: { label: 'buste posé sur le banc incliné, écarter les bras jusqu\'à la ligne des épaules, puis redescendre', prop: INCLINE, a: DEMOS.proneFly.a, b: { ...DEMOS.proneFly.b, e: [71, 47], w: [65, 37] } },
  preacher: { ...DEMOS.preacher, prop: SEAT + '<polygon points="58,61 62,57 90,79 86,84" class="demo-prop"/><rect x="82" y="80" width="5" height="36" class="demo-prop"/>' },
  sissy: { ...DEMOS.sissy, prop: '<rect x="82" y="52" width="4" height="64" rx="2" class="demo-prop"/>', a: { ...DEMOS.sissy.a, e: [70, 54], w: [82, 58] }, b: { ...DEMOS.sissy.b, h: [40, 45], n: [46, 55], p: [62, 80], e: [64, 62], w: [82, 58] } },
  backext: { ...DEMOS.backext, prop: '<polygon points="49,87 55,92 78,70 72,64" class="demo-prop"/><rect x="60" y="82" width="5" height="34" class="demo-prop"/><line x1="62" y1="110" x2="31" y2="100" class="demo-bar"/><circle cx="33" cy="91" r="5" class="demo-gear"/>' },
});
Object.assign(DEMOS.boxsquat = { ...DEMOS.squat }, { label: 's\'asseoir en contrôle sur le banc, dos tendu, puis remonter', prop: '<rect x="24" y="93" width="30" height="23" rx="2" class="demo-prop"/>' });
Object.assign(DEMOS.heelsquat = { ...DEMOS.squat }, { label: 'talons surélevés, buste droit, descendre entre les genoux, puis remonter', prop: '<rect x="53" y="112" width="11" height="6" rx="1.5" class="demo-prop"/>', a: s({ f: [60, 110], t: [68, 116] }), b: { h: [66, 50], n: [62, 61], p: [48, 88], k: [76, 90], f: [60, 110], t: [68, 116], e: [56, 66], w: [62, 58] } });
{ const M = (k, a, b: any = null) => { DEMOS[k].a = { ...DEMOS[k].a, ...a }; DEMOS[k].b = { ...DEMOS[k].b, ...(b || a) } as any; };
  M('renegade', { e2: [32, 94], w2: [32, 113] }); M('taps', { e2: [32, 94], w2: [32, 113] }); M('birddog', { e2: [80, 95], w2: [80, 114] }); M('deadbug', { e2: [34, 90], w2: [34, 72] });
  M('sidehold', { w: [38, 115], e2: [36, 67], w2: [41, 51] }, { w: [38, 115], e2: [36, 66], w2: [41, 50] }); M('sideplank', { w: [38, 115], e2: [37, 71], w2: [42, 55] }, { w: [38, 115], e2: [36, 67], w2: [41, 51] }); M('sideknee', { w: [38, 115], e2: [37, 73], w2: [42, 57] }, { w: [38, 115], e2: [36, 68], w2: [41, 52] });
  M('seatcalf', { f: [72, 115], t: [80, 116] }, { k: [74, 77], f: [71, 107], t: [80, 116] }); M('landmine', {}, { e: [80, 40], w: [91, 30] });
  M('towelrow', { w: [90, 58] }); M('hydrant', {}, { k: [47, 85], f: [26, 87] }); M('donkey', {}, { k: [22, 77], f: [24, 51] }); M('superman', {}, { h: [24, 100], n: [34, 104], k: [86, 108], f: [108, 103], e: [19, 101], w: [5, 98] });
  M('slrdl', {}, { e: [78, 74], w: [71, 90] }); M('sidelunge', { e: [49, 53], w: [58, 50] }, { e: [35, 72], w: [44, 69] });
  M('dips', {}, { k: [66, 96], f: [54, 111] }); }

/** v0.10.221 · Exercices dont la démo se choisit par le nom : le schéma ou le muscle en donnait une voisine (pompes au mur dessinées au sol, relevés suspendus dessinés allongé…). */
const BY_NAME: Record<string, string> = {
  'Pompes contre un mur': 'wallpush',
  'Pompes surélevées (mains sur un support)': 'incpush',
  'Pompes sur les genoux': 'kneepush',
  'Pompes déclinées (pieds surélevés)': 'decpush',
  'Dips sur banc': 'benchdip',
  'Dips machine': 'dipseat',
  'Pompes piquées mains surélevées': 'pikeup',
  'Pompes piquées': 'pike',
  'Pompes piquées pieds surélevés': 'pikedown',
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
  'Élévations latérales assis haltères': 'latseat',
  'Écarté incliné haltères': 'incfly',
  'Extension triceps au sol haltères': 'floorskull',
  'Mollets à la presse': 'presscalf',
  'Soulevé de terre': 'deadlift',
  'Soulevé de terre sumo': 'deadlift',
  'Soulevé de terre barre hexagonale': 'deadlift',
  'Soulevé de terre kettlebell': 'deadlift',
  'Développé épaules à la Smith machine': 'vpushseat', 'Développé militaire haltères': 'vpushseat', 'Élévations latérales machine': 'latseat',
  'Rowing haltère un bras': 'benchrow', 'Rowing kettlebell un bras': 'benchrow', 'Rowing Pendlay': 'pendlay', 'Rowing élastique': 'floorrow',
  'Tractions assistées': 'pullassist', 'Tractions négatives': 'pullneg', 'Extension triceps haltère nuque': 'overtriseat', 'Extension triceps machine': 'triseat',
  'Relevés de genoux à la chaise romaine': 'chairraise', 'Planche Copenhague (secondes)': 'copenhagen', 'Battements de jambes (secondes)': 'flutter',
  'Hack squat machine': 'hack', 'Pendulum squat': 'hack', 'Presse à cuisses horizontale': 'hpress', 'Curl serviette (le pied résiste)': 'towelcurl', 'Box squat barre': 'boxsquat', 'Goblet squat talons surélevés': 'heelsquat',
  'Fentes arrière avec appui': 'supplunge', 'Fentes arrière haltères': 'revlunge', 'Fentes croisées haltères': 'revlunge', 'Rack pull': 'rackpull', 'Fentes à la Smith machine': 'splitlunge',
  'Hip thrust une jambe': 'hipthrust1', 'Pont fessier une jambe': 'bridge1', 'Frog pump': 'frog', 'Oiseau haltères appui poitrine': 'proneRear', 'Leg curl': 'pronecurlleg',
};
/** La démo qui correspond à un exercice du catalogue (ou d'une fiche perso), ou null. */
export function demoKey(name) {
  const c = catalogOf(name);
  if (!c) return null;
  const p = c.pattern, g = c.g || '', n = String(name).toLowerCase();
  if (Object.hasOwn(BY_NAME, c.name)) return BY_NAME[c.name];
  // v0.10.243 : incliné, décliné, élévations sur les côtés
  if (/^élévations latérales/.test(n)) return 'latraise';
  if (/^développé incliné (barre|haltères|à la smith)/.test(n)) return 'incpress';
  if (/^développé décliné barre/.test(n)) return 'decpress';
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
  if (/hip thrust/.test(n)) return 'hipthrust';
  if (/glute bridge|pont fessier/.test(n)) return 'bridge';
  if (/^shrugs/.test(n)) return 'shrug';
  if (/adducteur/.test(n)) return 'adduct';
  if (/^face pull/.test(n)) return 'facepull';
  if (/^relevés de (jambes|genoux)/.test(n)) return 'legraise';
  if (/^pullover poulie/.test(n)) return 'pullover';
  if (/^pullover haltère/.test(n)) return 'pullbench';
  if (/^kickback haltère/.test(n)) return 'tkick';
  if (p !== 'iso') return DEMOS[p] ? p : null;
  if (g === 'Biceps') return 'curl';
  if (g === 'Avant-bras') return 'wrist'; if (g === 'Cou') return 'neckfront';   // exercices perso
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

const pts = (q: Pose, ...keys: (keyof Pose)[]) => keys.map((k) => (q[k]! || (k === 'k2' ? q.k : q.f)).join(',')).join(' ');

/** La démo d'un exercice, pose ajustée à son matériel ; de face, le bras droit est le miroir du gauche. */
function demoOf(name) {
  const key = demoKey(name), d = key ? DEMOS[key] : null, c = catalogOf(name); if (!d || !key) return null;
  let [a, b] = fitPose(c?.name || name, key, c?.equip || 'w', d.a, d.b);
  if (FACE.has(key)) { const one = /poulie/i.test(c?.name || '') && key === 'latraise', m = (q: Pose, o = q): Pose => ({ ...q, e2: q.e2 || [2 * q.n[0] - o.e[0], o.e[1]], w2: q.w2 || [2 * q.n[0] - o.w[0], o.w[1]] }); [a, b] = [m(a), m(b, one ? a : b)]; }
  const load = !!c && ('bdc'.includes(c.equip) || /smith/i.test(c.name)), top = Math.min(0, Math.floor(Math.min(a.w[1], b.w[1], a.h[1] + 4, b.h[1] + 4) - (load ? 13 : 5)));
  return { d: { ...d, a, b }, key, c, load, top };
}
/** SVG de la démo (animée sauf mouvement réduit), ou '' si l'exercice n'en a pas. */
/** v0.10.248 · Le geste en une phrase simple (la légende de la démo), ou ''. */
export const moveTxt = (name) => { const D = demoOf(name), l = tr(D?.key === 'vpull' && D.c?.equip === 'e' ? 'tirer l\'élastique vers le haut de la poitrine en abaissant les coudes' : D?.d.label || '').replace(/^(?:vue de (?:face|dos)|(?:front|back) view)\s*[:,]\s*/i, ''); return l ? l[0].toUpperCase() + l.slice(1) : ''; };
export function demoSvg(name, still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const D = demoOf(name); if (!D) return '';
  return poseSvg(D.d, still, 2.6, tr(D.d.label), D.c ? { name: D.c.name, key: D.key, eq: D.c.equip, g: D.c.g } : null, D.top);
}
/** v0.10.227 · Petite démo cadrée sur le mouvement, pour la carte de l'exercice en séance : 5 allers-retours, puis immobile. */
export function demoThumb(name) {
  const D = demoOf(name); if (!D) return '';
  const P = [D.d.a, D.d.b].flatMap((q) => Object.entries(q).filter(([, v]) => v).map(([k, [x, y]]) => { const m = k === 'h' ? 8 : k[0] === 'w' && D.load ? 12 : 4; return [x - m, y - m, x + m]; }));
  if (/^(legpress|presscalf|hpress)$/.test(D.key)) P.push([60, 56, 117]);   // la plateforme en entier
  const x0 = Math.min(...P.map((p) => p[0])), x1 = Math.max(...P.map((p) => p[2])), y0 = Math.min(...P.map((p) => p[1])), size = Math.min(134, Math.max(x1 - x0, 119 - y0, 64)), cx = size >= 120 ? 60 : Math.min(120 - size / 2, Math.max(size / 2, (x0 + x1) / 2));
  return demoSvg(name).replace(/viewBox="[^"]*"/, `viewBox="${Math.round(cx - size / 2)} ${Math.round(119 - size)} ${Math.round(size)} ${Math.round(size)}"`).replace(/<figcaption>.*?<\/figcaption>/, '').replaceAll('repeatCount="indefinite"', 'repeatCount="5"');
}
/** v0.10.243 · Petits dessins fixes d'une longue liste (295 exercices) : chacun n'est dessiné qu'en arrivant à l'écran. */
export const demoSlot = (name) => `<span class="ex-mini" data-demo="${esc(name)}" aria-hidden="true"></span>`;
let seen: any = null;
export function fillDemos(root: any = typeof document !== 'undefined' ? document : null) {
  const L = root?.querySelectorAll?.('.ex-mini:empty') || []; if (!L.length) return;
  const put = (e) => { if (!e.closest('.po-rows') && has3d(e.dataset.demo)) { e.dataset.th = e.dataset.demo; e.classList.add('d3-th'); place3d(); return; } e.innerHTML = demoSvg(e.dataset.demo, true).replace(/<figcaption>.*?<\/figcaption>/, ''); };
  if (typeof IntersectionObserver !== 'function') { L.forEach(put); return; }
  seen?.disconnect(); seen = new IntersectionObserver((E) => { for (const x of E) if (x.isIntersecting) { seen.unobserve(x.target); put(x.target); } }, { rootMargin: '200px 0px' });
  L.forEach((e) => seen.observe(e));
}
/** Dessin d'un mouvement de mobilité (js/mobdata.ts) : immobile dans les listes, lent et sans légende dans le lecteur. */
export function moveSvg(m, still = false) {
  const calm = still || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  return poseSvg({ prop: PROPS[m.prop] || '', a: s(m.a), b: s({ ...m.a, ...m.b }), label: '' }, calm, 4.6);
}
/** Une silhouette : l'autre jambe en retrait, le buste plus épais que les membres, un pied à plat ; puis le matériel et le muscle qui travaille (demogear.ts). */
function poseSvg(d: Demo, still: boolean, dur: number, caption = '', x: { name: string; key: string; eq: string; g: string } | null = null, top = 0) {
  const lines: [string, (keyof Pose)[]][] = [['leg2', ['f2', 'k2', 'p']], ['leg', ['f', 'k', 'p']], ['torso', ['p', 'n']], ['arm', ['n', 'e', 'w']], ['arm', ['n', 'e2', 'w2']]];
  const T = `dur="${dur}s" repeatCount="indefinite" calcMode="spline" keyTimes="0;.5;1" keySplines=".45 0 .55 1;.45 0 .55 1"`;
  const anim = (attr, A, B) => (still || String(A) === String(B) ? '' : `<animate attributeName="${attr}" values="${A};${B};${A}" ${T}/>`);
  const mv = (A: P, B: P) => (still || String(A) === String(B) ? '' : `<animateTransform attributeName="transform" type="translate" values="${A};${B};${A}" ${T}/>`);
  const K: Kit = { a: d.a, b: d.b, still, an: anim, mv }, q = still ? d.b : d.a;
  // le pied : seulement s'il est à plat au sol dans les deux positions
  const flat = (k: P, f: P) => f[1] >= 113 && Math.abs(k[0] - f[0]) < 26 && k[1] < 106, foot = (kk: 'k' | 'k2', ff: 'f' | 'f2', cls) => { const A = d.a[ff], B = d.b[ff]; return !(x && FACE.has(x.key)) && A && B && flat(d.a[kk]!, A) && flat(d.b[kk]!, B) ? `<polyline class="demo-${cls}" points="${(still ? B : A).join(',')} ${(still ? B : A)[0] + 7},${(still ? B : A)[1]}">${anim('points', `${A} ${A[0] + 7},${A[1]}`, `${B} ${B[0] + 7},${B[1]}`)}</polyline>` : ''; };
  const toe = d.a.t && d.b.t ? `<polyline class="demo-leg" points="${q.f} ${q.t}">${anim('points', `${d.a.f} ${d.a.t}`, `${d.b.f} ${d.b.t}`)}</polyline>` : '';
  const part = ([cls, keys]: [string, (keyof Pose)[]]) => ((cls === 'leg2' && !d.a.k2 && !d.b.k2) || (keys[1] === 'e2' && !d.a.e2) ? '' : `<polyline class="demo-${cls}" points="${pts(q, ...keys)}">${anim('points', pts(d.a, ...keys), pts(d.b, ...keys))}</polyline>`);
  const head = `<circle class="demo-head" r="7.4" cx="${q.h[0]}" cy="${q.h[1]}">${anim('cx', d.a.h[0], d.b.h[0])}${anim('cy', d.a.h[1], d.b.h[1])}</circle>`;
  const gear = x ? gearSvg(x.name, x.key, x.eq, K) : { under: '', over: '' }, work = x ? workSvg(x.g, muscleColor(x.g), x.name, x.key, K) : '', arm = /^(Biceps|Triceps|Épaules|Arrière|Avant)/.test(x?.g || '');
  return `<figure class="ex-demo"><svg viewBox="${top ? top / 2 : 0} ${top} ${120 - top} ${120 - top}" aria-hidden="true">
    <line x1="4" y1="118" x2="116" y2="118" class="demo-floor"/>${d.prop || ''}${gear.under}${foot('k2', 'f2', 'leg2')}${part(lines[0])}${toe || foot('k', 'f', 'leg')}${part(lines[1])}${part(lines[2])}${head}${arm ? '' : work}${part(lines[4])}${part(lines[3])}${arm ? work : ''}${gear.over}</svg>${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`;
}
