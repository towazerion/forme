import { tr } from './i18n.ts';
import { CATALOG, catalogOf } from './core.ts';
import { LIB } from './library.ts';
/* Stedy · demo.ts : quel geste pour quel exercice (v0.9.73).
   Chaque exercice du catalogue a son geste, décrit en une phrase simple. Depuis la 0.10.392, c'est toujours le mannequin 3D qui le montre (js/demo3d.ts) : plus de silhouette dessinée.
   Un exercice à toi montre celui du catalogue qui a le même geste. Module ES (point d'entrée : js/app.ts). */

/** Les gestes, en une phrase. */
export const GESTES: Record<string, string> = {
  'squat': 'descendre les hanches en arrière, genoux fléchis, puis remonter',
  'hinge': 'pencher le buste dos plat en reculant les hanches, puis se redresser',
  'lunge': 'un grand pas, descendre le genou arrière vers le sol, puis remonter',
  'hpush': 'descendre la charge vers la poitrine, puis pousser bras tendus',
  'vpush': 'pousser la charge des épaules jusqu\'au-dessus de la tête',
  'vpull': 'tirer la barre vers le haut de la poitrine en abaissant les coudes',
  'hpull': 'tirer vers le ventre en serrant les omoplates, puis tendre les bras',
  'core': 'enrouler le haut du dos avec les abdos, puis redescendre lentement',
  'plank': 'tenir le corps aligné des épaules aux talons, sur les avant-bras',
  'calf': 'monter sur la pointe des pieds, marquer une pause, redescendre',
  'curl': 'plier le coude sans bouger le haut du bras, puis redescendre lentement',
  'pushdown': 'coudes collés au corps, tendre les bras vers le bas',
  'raise': 'monter les bras jusqu\'à hauteur d\'épaules, sans balancer',
  'rearfly': 'buste penché, écarter les bras jusqu\'à la ligne des épaules',
  'flyseat': 'coudes légèrement fléchis, ramener les bras devant la poitrine, puis revenir lentement',
  'flycable': 'coudes légèrement fléchis, ramener les mains devant toi en arc, puis revenir lentement',
  'pushup': 'corps gainé, descendre la poitrine vers le sol, puis pousser bras tendus',
  'dips': 'descendre en pliant les coudes vers l\'arrière, buste un peu penché, puis remonter',
  'bridge': 'pieds à plat, pousser dans les talons pour monter les hanches, puis redescendre',
  'latraise': 'vue de face : monter les bras sur les côtés jusqu\'à hauteur d\'épaules, sans balancer',
  'latseat': 'vue de face, assis : monter les bras sur les côtés jusqu\'à hauteur d\'épaules, sans balancer',
  'incpress': 'dos sur le banc incliné, descendre la charge vers le haut de la poitrine, puis pousser',
  'incfly': 'dos sur le banc incliné, coudes légèrement fléchis, ouvrir les bras en arc, puis refermer',
  'decpress': 'tête plus basse que les hanches, descendre la charge vers le bas de la poitrine, puis pousser',
  'floorskull': 'allongé au sol, bras à la verticale, plier seulement les coudes, puis tendre',
  'deadlift': 'dos plat, pousser le sol avec les jambes puis tendre les hanches, reposer en contrôle',
  'presscalf': 'jambes presque tendues, pousser la plateforme avec la pointe des pieds, puis revenir lentement',
  'hipthrust': 'haut du dos sur le banc, pousser dans les talons pour monter les hanches, puis redescendre',
  'shrug': 'bras tendus, monter les épaules vers les oreilles, marquer une pause, redescendre',
  'facepull': 'tirer la corde vers le visage, coudes hauts et écartés, puis tendre les bras',
  'legraise': 'dos plaqué au sol, monter les jambes sans élan, puis redescendre lentement',
  'pullover': 'bras presque tendus, ramener les mains des hauteurs jusqu\'aux cuisses',
  'pullbench': 'bras presque tendus, descendre la charge derrière la tête, puis la ramener au-dessus de la poitrine',
  'tkick': 'une main et un genou sur le banc, coude collé au corps, tendre le bras vers l\'arrière',
  'balance': 'sur une jambe, genou d\'appui souple, une main près du mur, regard fixe',
  'tandem': 'poser le talon juste devant les orteils, un pas après l\'autre, le long du mur',
  'legext': 'tendre la jambe, marquer une pause en haut, redescendre lentement',
  'legcurl': 'plier le genou pour ramener le talon sous les fesses, puis tendre',
  'kickback': 'pousser la jambe vers l\'arrière en serrant le fessier, sans cambrer',
  'flybench': 'coudes légèrement fléchis, ouvrir les bras en arc jusqu\'à hauteur des épaules, puis refermer',
  'abduct': 'vue de face, assis : écarter les genoux contre la résistance, puis revenir lentement',
  'adduct': 'vue de face, assis : ramener les genoux l\'un vers l\'autre, puis rouvrir lentement',
  'chestseat': 'assis dos calé, pousser les poignées devant la poitrine, puis revenir lentement',
  'floorpress': 'allongé au sol, descendre jusqu\'à poser les coudes, puis pousser bras tendus',
  'standpress': 'un pied devant, pousser les mains devant la poitrine, puis revenir lentement',
  'landmine': 'pousser le bout de la barre vers le haut et vers l\'avant',
  'upright': 'monter les coudes jusqu\'à hauteur d\'épaules, mains près du corps',
  'rotator': 'vue de face : coude collé au corps, ouvrir l\'avant-bras vers l\'extérieur, puis revenir',
  'skull': 'bras à la verticale, plier seulement les coudes, puis tendre',
  'overtri': 'coudes près des oreilles, tendre les bras vers le plafond',
  'hang': 'suspendu bras tendus, épaules engagées, sans se balancer',
  'pullup': 'partir bras tendus, monter la poitrine vers la barre, redescendre lentement',
  'bentrow': 'buste penché dos plat, tirer les coudes vers l\'arrière, puis tendre les bras',
  'proneBench': 'buste posé sur le banc incliné, tirer les coudes vers l\'arrière, puis tendre les bras',
  'proneFly': 'buste posé sur le banc incliné, monter les bras presque tendus, puis redescendre lentement',
  'proneCurl': 'buste posé sur le banc incliné, plier les coudes sans bouger le haut des bras',
  'highrow': 'poulie haute, tirer les coudes vers le bas et l\'arrière',
  'renegade': 'en planche, tirer un bras à la fois sans tourner les hanches',
  'standrow': 'debout, tirer les coudes vers l\'arrière en serrant les omoplates',
  'standfly': 'vue de face : bras presque tendus devant toi, les écarter à hauteur d\'épaules, puis revenir',
  'preacher': 'bras posés sur le pupitre, plier les coudes, puis redescendre lentement',
  'wrist': 'avant-bras posés sur les cuisses, enrouler seulement les poignets',
  'birddog': 'à quatre pattes, tendre le bras et la jambe opposés, puis revenir',
  'taps': 'en planche bras tendus, toucher l\'épaule opposée sans bouger les hanches',
  'climber': 'en planche bras tendus, ramener un genou vers la poitrine puis l\'autre',
  'bicycle': 'amener l\'épaule vers le genou opposé, l\'autre jambe tendue, puis changer',
  'revcrunch': 'ramener les genoux vers la poitrine en décollant le bassin, puis redescendre lentement',
  'hollow': 'bas du dos plaqué au sol, épaules et jambes décollées',
  'vup': 'monter bras et jambes tendus en même temps, puis redescendre lentement',
  'twist': 'assis buste incliné, tourner les épaules d\'un côté à l\'autre',
  'sideplank': 'sur le côté, en appui sur l\'avant-bras, monter le bassin jusqu\'à l\'alignement',
  'pallof': 'vue de face, le câble vient du côté : tendre les bras devant la poitrine sans te laisser tourner, puis revenir',
  'chop': 'vue de face : tourner le buste en diagonale, des mains en haut d\'un côté à la hanche opposée',
  'sidebend': 'vue de face : se pencher du côté de l\'haltère, puis se redresser',
  'hangraise': 'suspendu, monter les genoux au-dessus des hanches sans élan, puis redescendre',
  'carry': 'marcher droit à petits pas, une charge dans la main, épaules basses',
  'legpress': 'dos calé, pousser la plateforme sans verrouiller les genoux, puis revenir lentement',
  'sidelunge': 'vue de face : un grand pas de côté, plier une jambe, l\'autre reste tendue',
  'jumplunge': 'descendre en fente, sauter en changeant de jambe, amortir en souplesse',
  'stepup': 'pied entier sur la marche, monter en poussant dans le talon, redescendre en contrôle',
  'wallsit': 'dos plaqué au mur, genoux à 90°, tenir en respirant calmement',
  'sissy': 'avancer les genoux en penchant le corps d\'un bloc vers l\'arrière, puis remonter',
  'jump': 'fléchir, sauter sur la caisse, se réceptionner pieds à plat',
  'jumpsquat': 'fléchir, sauter vers le haut, amortir genoux souples',
  'burpee': 'mains au sol, reculer les pieds en planche, revenir et se relever',
  'slrdl': 'sur une jambe, pencher le buste pendant que l\'autre jambe part en arrière',
  'swing': 'reculer les hanches, puis les pousser vers l\'avant pour lancer la kettlebell à hauteur de poitrine',
  'standcurl': 'debout, ramener le talon vers la fesse, puis redescendre lentement',
  'slidecurl': 'hanches hautes, faire glisser les talons au loin puis les ramener',
  'backseat': 'assis, reculer le buste jusqu\'à l\'alignement, puis revenir lentement',
  'superman': 'à plat ventre, décoller légèrement les bras et les jambes, tenir',
  'standabd': 'vue de face : debout, écarter la jambe sur le côté sans pencher le buste',
  'sideleg': 'allongé sur le côté, monter la jambe tendue, puis redescendre lentement',
  'clam': 'sur le côté, genoux pliés, talons collés, ouvrir le genou du dessus',
  'donkey': 'à quatre pattes, pousser le talon vers le plafond, puis redescendre',
  'hydrant': 'à quatre pattes, ouvrir le genou sur le côté sans basculer le bassin',
  'latwalk': 'vue de face : genoux fléchis, faire un pas de côté, puis rapprocher l\'autre pied',
  'wallpush': 'mains au mur, approcher la poitrine en pliant les coudes, puis repousser',
  'incpush': 'mains sur le support, descendre la poitrine vers le bord, puis pousser',
  'kneepush': 'genoux au sol, corps droit, descendre la poitrine, puis pousser',
  'decpush': 'pieds surélevés, corps gainé, descendre la poitrine vers le sol, puis pousser',
  'benchdip': 'dos près du bord, plier les coudes vers l\'arrière, puis remonter',
  'dipseat': 'assis, pousser les poignées vers le bas, coudes près du corps, puis remonter lentement',
  'pike': 'hanches hautes, descendre la tête vers le sol entre les mains, puis pousser',
  'invrow': 'allongé sous la barre, corps droit, tirer la poitrine vers elle, puis redescendre',
  'towelrow': 'penché en arrière, tirer la poitrine vers la porte, puis tendre les bras lentement',
  'pronepull': 'à plat ventre, tirer la serviette vers le front, puis tendre les bras',
  'ytw': 'à plat ventre, décoller les bras de quelques centimètres, pouces vers le haut',
  'deadbug': 'dos plaqué au sol, tendre un bras et la jambe opposée, puis revenir',
  'seatcrunch': 'assis, enrouler le buste vers l\'avant avec les abdos, puis revenir lentement',
  'kneelcrunch': 'à genoux, enrouler le dos pour amener les coudes vers les cuisses, puis remonter',
  'abwheel': 'à genoux, rouler loin devant sans creuser le dos, puis revenir',
  'situp': 'pieds au sol, enrouler le dos pour s\'asseoir, puis redescendre lentement',
  'hangleg': 'suspendu, monter les jambes devant soi sans élan, puis redescendre lentement',
  'kneeraise': 'dos plaqué au sol, ramener les genoux au-dessus des hanches, puis redescendre',
  'kneeplank': 'en appui sur les avant-bras et les genoux, tenir le corps droit',
  'sidehold': 'sur le côté, en appui sur l\'avant-bras, tenir le bassin aligné',
  'sideknee': 'sur le côté, genoux pliés, monter le bassin et tenir',
  'backext': 'hanches sur l\'appui, se pencher dos plat, puis remonter jusqu\'à l\'alignement',
  'nordic': 'pieds bloqués, descendre le corps d\'un bloc le plus lentement possible',
  'pronecurlleg': 'à plat ventre, ramener les talons vers les fesses, puis redescendre lentement',
  'sitstand': 'se lever en poussant dans les talons, puis se rasseoir en contrôle',
  'bulgarian': 'pied arrière surélevé, descendre le bassin tout droit, puis remonter',
  'revfly': 'vue de dos, assis face à l\'appui : ouvrir les bras jusqu\'à la ligne des épaules, puis revenir',
  'incurl': 'assis incliné, bras pendants, plier les coudes sans les avancer',
  'conccurl': 'assis, coude contre la cuisse, plier le bras, puis redescendre lentement',
  'vpushseat': 'assis dos droit, pousser des épaules jusqu\'au-dessus de la tête',
  'pistol': 'en se tenant, descendre sur une jambe, l\'autre devant, puis remonter',
  'standadd': 'vue de face : debout, ramener la jambe vers l\'autre sans pencher le buste',
  'sideadd': 'allongé sur le côté, monter la jambe du dessous, puis redescendre lentement',
  'seatpunch': 'assis, tendre un bras devant soi, puis l\'autre',
  'seatraise': 'assis, monter les bras devant soi, puis redescendre lentement',
  'seatsqueeze': 'assis, tirer les coudes vers l\'arrière en serrant les omoplates',
  'seatmarch': 'assis, lever un genou, reposer le pied, puis l\'autre',
  'seattwist': 'vue de face, assis bras croisés : tourner les épaules d\'un côté, puis de l\'autre',
  'seatknee': 'assis, tendre une jambe devant soi, tenir, puis redescendre lentement',
  'seatcalf': 'assis, monter les talons le plus haut possible, puis redescendre lentement',
  'tibialis': 'dos au mur, jambes tendues, monter les pointes de pieds, puis redescendre',
  'neckfront': 'la paume sur le front, pousser doucement sans que la tête bouge',
  'neckback': 'les mains derrière la tête, pousser doucement en arrière sans que la tête bouge',
  'neckside': 'vue de face : la paume au-dessus de l\'oreille, pousser doucement sans que la tête bouge',
  'chintuck': 'dos au mur, reculer le menton tout droit, tenir 2 secondes, puis relâcher',
  'necklift': 'menton rentré, lever un peu la tête, puis la reposer lentement',
  'neckliftside': 'sur le côté, lever la tête, puis la reposer lentement',
  'neckprone': 'à plat ventre, la tête dans le vide, la relever dans l\'alignement du dos',
  'neckbandfront': 'élastique derrière toi, avancer la tête lentement, puis revenir',
  'neckbandback': 'élastique devant toi, reculer la tête jusqu\'à la verticale, puis revenir',
  'neckbandside': 'vue de face : ramener la tête au milieu, puis laisser revenir lentement',
  'neckplatefront': 'allongé, la tête dans le vide, enrouler le cou en tenant le disque sur le front',
  'neckplateback': 'à plat ventre, la tête dans le vide, la relever en tenant le disque derrière',
  'pinch': 'bras le long du corps, serrer le disque entre le pouce et les doigts',
  'palmlift': 'à quatre pattes, doigts au sol, décoller les paumes, puis les reposer',
  'wring': 'tordre la serviette dans un sens, puis dans l\'autre',
  'wristturn': 'avant-bras posé, tourner la paume vers le haut, puis vers le bas',
  'benchrow': 'une main et un genou sur le banc, dos plat, tirer le coude vers la hanche, puis tendre le bras',
  'pendlay': 'buste parallèle au sol, tirer la barre du sol vers le ventre, puis la reposer à chaque fois',
  'pullassist': 'à genoux sur l\'appui de la machine, bras tendus, monter la poitrine vers la barre, redescendre lentement',
  'pullneg': 'partir menton au-dessus de la barre, descendre en 4 à 5 secondes, remonter avec la chaise',
  'pikeup': 'mains sur le support, hanches hautes, descendre la tête entre les mains, puis pousser',
  'pikedown': 'pieds surélevés, hanches au-dessus des épaules, descendre la tête vers le sol, puis pousser',
  'overtriseat': 'assis dos calé, coudes près des oreilles, tendre les bras vers le plafond',
  'triseat': 'assis dos calé, coudes sur l\'appui, tendre les bras vers le bas, puis revenir lentement',
  'chairraise': 'avant-bras sur les appuis, dos contre le dossier, monter les genoux en enroulant le bassin',
  'copenhagen': 'sur l\'avant-bras, jambe du dessus posée sur le banc, tenir le bassin haut',
  'flutter': 'bas du dos plaqué au sol, petits battements des jambes tendues',
  'hack': 'dos plaqué au dossier, descendre en pliant les genoux, puis pousser sans verrouiller',
  'hpress': 'dos calé, pousser la plateforme droit devant sans verrouiller les genoux, puis revenir lentement',
  'towelcurl': 'assis, serviette sous un pied qui résiste : plier les coudes, puis redescendre lentement',
  'revlunge': 'reculer un pied, descendre le genou arrière vers le sol, puis revenir',
  'supplunge': 'une main sur l\'appui, reculer un pied, descendre le genou arrière vers le sol, puis revenir',
  'splitlunge': 'un pied devant, un derrière, descendre à la verticale, puis remonter',
  'floorrow': 'assis au sol, tirer l\'élastique vers le ventre en serrant les omoplates, puis tendre les bras',
  'hipthrust1': 'haut du dos sur le banc, un pied au sol, l\'autre jambe en l\'air, monter les hanches, puis redescendre',
  'bridge1': 'un seul pied au sol, l\'autre genou vers la poitrine, monter les hanches, puis redescendre',
  'rackpull': 'barre sur les supports juste sous les genoux, dos plat, se redresser en poussant les hanches, puis reposer',
  'frog': 'plantes de pieds l\'une contre l\'autre, genoux ouverts, monter les hanches, puis redescendre',
  'proneRear': 'buste posé sur le banc incliné, écarter les bras jusqu\'à la ligne des épaules, puis redescendre',
  'boxsquat': 's\'asseoir en contrôle sur le banc, dos tendu, puis remonter',
  'heelsquat': 'talons surélevés, buste droit, descendre entre les genoux, puis remonter',
};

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
  if (p !== 'iso') return GESTES[p] ? p : null;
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

/** v0.10.248 · Le geste en une phrase simple, ou ''. */
export const moveTxt = (name) => { const k = demoKey(name), l = tr(k === 'vpull' && catalogOf(name)?.equip === 'e' ? 'tirer l\'élastique vers le haut de la poitrine en abaissant les coudes' : (k && GESTES[k]) || '').replace(/^(?:vue de (?:face|dos)|(?:front|back) view)\s*[:,]\s*/i, ''); return l ? l[0].toUpperCase() + l.slice(1) : ''; };

/** v0.10.392 · L'exercice du catalogue qui montre ce geste : lui-même, ou pour un exercice à toi celui qui lui ressemble le plus (même geste, puis même matériel, puis même muscle). '' : nom inconnu. */
let ALL: { n: string; k: string | null; e: string; g: string }[] | null = null;
export function figOf(name): string {
  const c = catalogOf(name); if (!c) return '';
  if (!c.custom) return c.name;
  ALL ||= Object.entries<any>(CATALOG).flatMap(([g, l]) => l.map((x) => ({ n: x[0], k: demoKey(x[0]), e: x[5], g })));
  const key = demoKey(name), pt = (x) => (x.k === key ? 4 : 0) + (x.g === c.g ? 2 : 0) + (x.e === c.equip ? 1 : 0);
  return ALL.reduce((a, b) => (pt(b) > pt(a) ? b : a)).n;
}
