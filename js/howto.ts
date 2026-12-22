import { tr } from './i18n.ts';
import { S, catalogOf, esc } from './core.ts';
import { ageNow } from './plan.ts';
import { LIB, MORE_ERRORS } from './library.ts';
import { ic } from './ui.ts';
/* Forme · howto.ts : « Bien faire » chaque exercice (v0.10.11).
   La fiche exercice avait déjà une démo animée (js/demo.ts) et une consigne d'une ligne (CUES, js/plan.ts).
   On y ajoute, repliés pour ne pas allonger la fiche :
   - « Bien se placer » : la mise en place, pour les gros exercices où elle compte le plus ;
   - « Erreurs à éviter » : 3 erreurs fréquentes, par famille de mouvement (et en plus, pour certains exercices) ;
   - « Respiration et sécurité » : respiration de la famille, sécurité du matériel, et la règle de la douleur.
   Repères généraux d'entraînement (NSCA, Essentials of Strength Training and Conditioning, 4e éd. ;
   ACSM, Guidelines for Exercise Testing and Prescription, 11e éd.), pas un avis médical.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/** Famille de mouvement d'un exercice : son schéma, ou pour l'isolation, d'après le muscle et le nom. */
export function howtoKind(name) {
  const c = catalogOf(name);
  if (!c) return null;
  if (LIB[c.name]?.h) return LIB[c.name].h;   // v0.10.205
  const p = c.pattern, g = c.g || '', n = String(c.name || name).toLowerCase();
  if (/secondes/.test(n) && p === 'core') return 'hold';
  // v0.10.172 : hip thrust et ponts : genoux fléchis, la fiche du soulevé de terre ne convient pas
  if (/hip thrust|glute bridge|pont fessier/.test(n)) return 'bridge';
  if (p !== 'iso') return p || null;
  if (g === 'Biceps') return 'curl';
  if (g === 'Triceps') return 'triceps';
  if (g === 'Épaules') return 'raise';
  if (g === 'Arrière d\'épaule') return 'rearfly';
  if (g === 'Pectoraux') return 'fly';
  if (g === 'Quadriceps') return 'legext';
  if (g === 'Ischios') return /lombaire/.test(n) ? 'backext' : 'legcurl';
  if (g === 'Fessiers') return 'glute';
  if (g.startsWith('Dos')) return /shrug/.test(n) ? 'shrug' : 'pullover';
  return null;
}

/** Trois erreurs fréquentes par famille. Chaque ligne : l'erreur, puis quoi faire à la place. */
export const HOWTO_ERRORS: Record<string, string[]> = {
  squat: [
    'Talons qui décollent : garde le poids sur tout le pied.',
    'Genoux qui rentrent vers l\'intérieur : pousse-les dans l\'axe des pieds.',
    'Dos qui s\'arrondit en bas : descends seulement tant que le dos reste droit.',
  ],
  hinge: [
    'Dos qui s\'arrondit : garde la poitrine ouverte et le dos plat du début à la fin.',
    'Plier les genoux comme pour un squat : ce sont les hanches qui reculent.',
    'Se pencher en arrière en haut : finis debout en serrant les fessiers, sans cambrer.',
  ],
  lunge: [
    'Genou avant qui rentre vers l\'intérieur : garde-le dans l\'axe du pied.',
    'Pas trop court : le talon avant décolle et le genou force. Fais un pas plus grand.',
    'Buste qui plonge vers l\'avant : reste grand, regard droit devant.',
  ],
  hpush: [
    'Coudes écartés à angle droit : garde-les à environ 45° du corps, c\'est plus doux pour les épaules.',
    'Bassin qui décolle du banc, ou hanches qui tombent pendant les pompes : reste gainé.',
    'Rebondir en bas : descends en contrôle, sans rebond.',
  ],
  vpush: [
    'Cambrer le bas du dos pour pousser : serre les fessiers et les abdos.',
    'Pousser devant le visage : la charge monte à la verticale, au-dessus de la tête.',
    'Hausser les épaules vers les oreilles en bas du mouvement.',
  ],
  vpull: [
    'Se balancer pour tirer : le mouvement part des omoplates, le buste reste calme.',
    'Tirer derrière la nuque : tire toujours devant, vers le haut de la poitrine.',
    'Remonter sans freiner : reviens bras tendus en 2 secondes.',
  ],
  hpull: [
    'Arrondir le dos ou se redresser pour tirer : le buste reste fixe.',
    'Tirer avec les biceps : pense à ramener les coudes en arrière.',
    'Hausser les épaules : garde-les basses, loin des oreilles.',
  ],
  core: [
    'Tirer sur la nuque avec les mains : regard vers le plafond, menton dégagé.',
    'Bas du dos qui se creuse : plaque-le et rentre le nombril.',
    'Aller vite : c\'est la lenteur qui fait travailler les abdos, pas l\'élan.',
  ],
  hold: [
    'Hanches qui tombent ou fesses trop hautes : corps aligné de la tête aux talons.',
    'Bloquer sa respiration : respire calmement pendant tout le maintien.',
    'Tenir coûte que coûte : arrête dès que le bas du dos se creuse.',
  ],
  calf: [
    'Amplitude trop courte : descends le talon bas et monte haut.',
    'Rebondir : marque une pause en haut et en bas.',
    'Plier les genoux pour s\'aider : les jambes restent presque tendues.',
  ],
  balance: [
    'Regarder ses pieds : fixe un point devant toi.',
    'S\'éloigner de tout appui : garde une chaise ou un mur à portée de main.',
    'Verrouiller le genou : garde-le très légèrement fléchi.',
  ],
  curl: [
    'Balancer le buste pour monter la charge : prends plus léger.',
    'Coudes qui avancent : ils restent le long du corps.',
    'Lâcher la descente : redescends en 2 secondes.',
  ],
  triceps: [
    'Coudes qui s\'écartent ou bougent : seuls les avant-bras travaillent.',
    'Peser de tout son poids sur la charge : reste droit, abdos serrés.',
    'Mouvement trop court : tends complètement les bras à chaque rep.',
  ],
  raise: [
    'Donner de l\'élan avec le buste ou les jambes.',
    'Monter trop haut en haussant les épaules : arrête à hauteur d\'épaules.',
    'Prendre trop lourd : sur ce mouvement, un petit poids bien contrôlé suffit.',
  ],
  rearfly: [
    'Plier les bras comme pour un rowing : garde-les presque tendus.',
    'Hausser les épaules : garde-les basses.',
    'Aller vite : marque une pause bras écartés.',
  ],
  fly: [
    'Descendre trop bas : arrête quand tu sens l\'étirement, sans passer sous la ligne des épaules.',
    'Plier puis tendre les coudes : leur angle reste fixe, c\'est l\'épaule qui bouge.',
    'Prendre trop lourd : l\'écarté se fait léger et contrôlé.',
  ],
  legext: [
    'Lancer la charge : monte en 1 seconde, redescends en 2.',
    'Décoller les fesses du siège : tiens les poignées.',
    'Machine mal réglée : l\'axe de la machine est aligné avec ton genou.',
  ],
  legcurl: [
    'Lever les hanches pour s\'aider : elles restent collées au banc ou au siège.',
    'Amplitude partielle : va jusqu\'au bout dans les deux sens.',
    'Boudin mal placé : il se cale juste au-dessus des talons.',
  ],
  bridge: [
    'Cambrer le bas du dos en haut : finis côtes basses et bassin rentré, le corps droit des épaules aux genoux.',
    'Pieds mal placés : en haut, les tibias sont à la verticale (trop loin, ce sont les ischios qui travaillent).',
    'Pousser sur la pointe des pieds ou genoux qui rentrent : pousse dans les talons, genoux dans l\'axe des pieds.',
  ],
  glute: [
    'Cambrer le bas du dos pour aller plus loin : c\'est la hanche qui bouge, pas le dos.',
    'Utiliser l\'élan : marque une pause en fin de mouvement.',
    'Forcer l\'amplitude : va seulement jusqu\'où le bassin reste immobile.',
  ],
  backext: [
    'Monter au-delà de l\'alignement : arrête quand le corps est droit, sans te cambrer.',
    'Aller vite : monte et descends en contrôle.',
    'Tirer sur la nuque : mains croisées sur la poitrine, regard vers le sol.',
  ],
  shrug: [
    'Rouler les épaules : monte et descends à la verticale.',
    'Plier les bras : ce sont les épaules qui montent, les bras restent tendus.',
    'Amplitude trop courte : monte les épaules vers les oreilles et marque une pause.',
  ],
  pullover: [
    'Plier les coudes : garde les bras presque tendus.',
    'Cambrer le dos quand les bras passent au-dessus de la tête : gaine le ventre.',
    'Aller trop loin : arrête quand tu sens l\'étirement sous les bras.',
  ],
};

/** Respiration par famille ; à défaut, la règle générale. */
const BREATH_DEFAULT = 'Expire pendant l\'effort, inspire en revenant à la position de départ. Ne retiens pas ta respiration.';
export const HOWTO_BREATH: Record<string, string> = {
  squat: 'Inspire et gaine le ventre en haut, garde ce gainage en descendant, expire en remontant.',
  hinge: 'Inspire et gaine le ventre avant de descendre, expire en te redressant.',
  bridge: 'Inspire en bas, expire en montant ; serre les fessiers une seconde en haut avant de redescendre.',
  hold: 'Respire calmement et régulièrement pendant tout le maintien, sans bloquer.',
  hang: 'Respire calmement et régulièrement pendant tout le maintien, sans bloquer.',
  carry: 'Respire régulièrement pendant toute la marche, ventre serré, sans bloquer.',
  balance: 'Respire normalement : bloquer sa respiration fait perdre l\'équilibre.',
};

/** Mise en place des exercices où elle compte le plus. */
export const HOWTO_SETUP: Record<string, string> = {
  'Squat barre': 'Barre sur le haut du dos, pas sur la nuque. Pieds écartés à la largeur des épaules, pointes légèrement ouvertes. Recule d\'un ou deux pas du rack, pas plus.',
  'Front squat': 'Barre posée sur l\'avant des épaules, près du cou, coudes hauts devant toi. Pieds à la largeur des épaules.',
  'Soulevé de terre': 'Barre au-dessus du milieu du pied, tibias proches de la barre. Mains juste à l\'extérieur des jambes, épaules légèrement devant la barre, dos plat avant de tirer.',
  'Soulevé de terre roumain barre': 'Pars debout, barre en main. Genoux souples, la barre glisse le long des cuisses ; descends jusqu\'à mi-tibia, ou plus tôt si le dos veut s\'arrondir.',
  'Soulevé de terre roumain haltères': 'Haltères devant les cuisses, genoux souples. Ils glissent le long des jambes ; descends tant que le dos reste plat.',
  'Développé couché barre': 'Yeux sous la barre, omoplates serrées et basses, pieds bien à plat au sol. La barre descend vers le bas des pectoraux.',
  'Développé couché haltères': 'Assieds-toi avec les haltères sur les cuisses, allonge-toi en les ramenant contre la poitrine. Omoplates serrées, pieds au sol.',
  'Développé incliné barre': 'Banc incliné à 30° environ. Omoplates serrées ; la barre descend vers le haut de la poitrine.',
  'Développé militaire barre': 'Barre posée sur le haut de la poitrine, mains un peu plus écartées que les épaules. Recule la tête pour laisser passer la barre, puis avance-la une fois la barre au-dessus du front.',
  'Rowing barre buste penché': 'Buste penché à 45° environ, genoux fléchis, dos plat. La barre part sous les genoux et monte vers le nombril.',
  'Hip thrust barre': 'Bas des omoplates contre le banc, barre sur le pli de la hanche avec une mousse. En haut, les tibias sont verticaux.',
  'Tractions': 'Mains un peu plus écartées que les épaules. Pars bras tendus, épaules basses. Moins de 4 tractions ? Commence par les tractions assistées.',
  'Dips': 'Buste un peu penché en avant. Descends jusqu\'à ce que les épaules arrivent à hauteur des coudes, pas plus bas si l\'épaule tire.',
  'Fentes bulgares': 'Pied arrière posé sur le banc par les lacets. Pied avant assez loin pour que le genou reste au-dessus du pied en bas.',
  'Presse à cuisses': 'Pieds à mi-hauteur de la plateforme, écartés à la largeur des épaules. Descends tant que le bas du dos reste collé au dossier, sans verrouiller les genoux en haut.',
  'Hack squat machine': 'Dos et épaules bien calés, pieds à la largeur des épaules. Descends tant que le bassin reste collé au dossier.',
  'Nordic curl': 'Chevilles bien coincées (sous un canapé, ou tenues par quelqu\'un), coussin sous les genoux. Commence par la seule descente, très lente.',
  'Pompes': 'Mains un peu plus écartées que les épaules, corps gainé de la tête aux talons. Trop dur ? Passe aux pompes surélevées.',
  'Squat sauté': 'Réceptionne-toi sur l\'avant du pied puis tout le pied, genoux souples. À éviter si tu as mal aux genoux.',
  'Roulette abdominale': 'Commence à genoux et va seulement jusqu\'où le dos reste plat.',
  'Good morning barre': 'Charge légère : c\'est un exercice de contrôle et de souplesse des ischios, pas de force.',
  'Rowing haltère un bras': 'Main et genou du même côté sur le banc, dos plat et parallèle au sol. L\'haltère monte vers la hanche.',
  'Goblet squat': 'Haltère tenu debout contre la poitrine, coudes sous l\'haltère. Pieds un peu plus écartés que les épaules.',
  // v0.10.216 (source : docs/forme/outils/donnees/placements.py)
  'Développé militaire haltères': 'Banc presque vertical, dos calé, pieds à plat. Monte les haltères sur les cuisses, puis aux épaules l\'un après l\'autre. Coudes un peu en avant du corps, pas sur les côtés.',
  'Développé incliné haltères': 'Banc à 30° environ : plus haut, ce sont les épaules qui travaillent. Omoplates serrées et basses, pieds au sol.',
  'Chest press': 'Siège réglé pour que les poignées arrivent au milieu de la poitrine. Dos et tête contre le dossier, omoplates serrées.',
  'Tirage vertical': 'Cale les cuisses sous le boudin. Mains un peu plus larges que les épaules, buste très légèrement en arrière, poitrine haute.',
  'Rowing assis': 'Pieds calés, genoux souples, dos droit. Pars bras tendus sans arrondir le bas du dos.',
  'Leg extension': 'Dossier réglé pour que le pli du genou soit au bord du siège, en face de l\'axe de la machine. Boudin juste au-dessus des chevilles.',
  'Leg curl': 'Genou en face de l\'axe de la machine, boudin juste au-dessus des talons. Hanches et ventre collés à l\'appui pendant tout le mouvement.',
  'Face pull': 'Poulie à hauteur du visage, corde tenue pouces vers toi. Recule d\'un pas, un pied devant l\'autre pour l\'équilibre.',
  'Élévations latérales haltères': 'Debout, genoux souples, haltères le long des cuisses, coudes un peu fléchis. Penche-toi à peine vers l\'avant.',
  'Barre au front (EZ)': 'Allongé, pieds au sol, barre au-dessus des épaules, mains un peu moins larges que les épaules. Prends une charge que tu peux reposer sans aide.',
  'Développé couché prise serrée': 'Mains à la largeur des épaules, pas plus serré : les poignets te remercieront. Omoplates serrées, pieds au sol.',
  'Planche (secondes)': 'Coudes sous les épaules, avant-bras parallèles, pieds écartés à la largeur des hanches. Serre les fessiers et rentre légèrement le bassin.',
  'Gainage latéral (secondes)': 'Coude juste sous l\'épaule, pieds l\'un sur l\'autre ou l\'un devant l\'autre. Monte le bassin jusqu\'à former une ligne droite.',
  'Fentes haltères': 'Haltères le long du corps. Pieds écartés à la largeur des hanches, comme sur deux rails : tu gardes mieux l\'équilibre.',
  'Soulevé de terre sumo': 'Pieds nettement plus larges que les épaules, pointes ouvertes, tibias proches de la barre. Mains entre les jambes, hanches basses, dos plat.',
  'Box squat barre': 'Banc ou caisse stable, à hauteur de genou environ. Barre sur le haut du dos, sécurités du rack réglées juste sous le point le plus bas.',
  'Push press': 'Barre sur l\'avant des épaules, coudes un peu en avant, pieds à la largeur des hanches, tout le pied au sol.',
  'Swing kettlebell': 'Kettlebell au sol, un pas devant toi. Pieds un peu plus larges que les épaules, recule les hanches, dos plat, attrape-la à deux mains. Sois déjà à l\'aise au soulevé de terre kettlebell.',
  'Pallof press poulie': 'Poulie à hauteur de poitrine, de profil. Éloigne-toi d\'un ou deux pas, pieds à la largeur des épaules, mains contre la poitrine.',
  'Rowing haltères appui poitrine': 'Banc à 30 ou 45°, poitrine posée en haut du dossier, pointes de pieds au sol. Laisse pendre les bras sous les épaules.',
  'Tractions avec élastique': 'Passe l\'élastique dans lui-même autour de la barre, vérifie qu\'il n\'est pas abîmé, puis glisse un pied ou un genou dedans. Tiens-toi à la barre avant de charger l\'élastique. Cale-le bien au milieu du pied, et garde la main dessus pour en sortir : s\'il glisse, il peut te frapper au visage.',
  'Tractions négatives': 'Chaise stable sous la barre. Monte dessus, menton au-dessus de la barre, puis quitte la chaise et freine la descente. Repose les pieds avant de recommencer.',
  'Hip thrust haltère': 'Haut du dos au bord d\'un banc stable, haltère tenu sur le pli des hanches avec une serviette. En haut, les tibias sont verticaux.',
  'Marche du fermier haltères (secondes)': 'Dégage le passage. Haltères de chaque côté des pieds, plie les genoux, dos plat, et lève-les comme un soulevé de terre.',
};

/** Erreur en plus, propre à un exercice (s'ajoute aux trois de sa famille). */
export const HOWTO_EXTRA: Record<string, string> = {
  'Soulevé de terre': 'Barre qui s\'éloigne des jambes : garde-la au contact des tibias puis des cuisses.',
  'Squat barre': 'Descendre trop vite : contrôle la descente, puis remonte franchement.',
  'Développé couché barre': 'Barre qui rebondit sur la poitrine : touche-la légèrement, sans rebond.',
  'Tractions': 'Demi-rep : pars bras tendus à chaque répétition.',
  'Hip thrust barre': 'Cambrer en haut : le menton rentré, les côtes basses, c\'est le bassin qui bascule.',
};

/** Sécurité selon le matériel (m machine, b barre, d haltères, e élastique, w et g poids du corps). */
export const HOWTO_SAFETY: Record<string, string> = {
  b: 'Barre lourde : règle les sécurités du rack ou demande une parade, et mets des colliers sur les disques.',
  m: 'Règle la machine avant de commencer : l\'axe de rotation est aligné avec l\'articulation qui travaille. Tu peux noter tes réglages dans la fiche.',
  d: 'Ramène les haltères près du corps avant de te relever ou de les poser ; ne les lâche pas de haut.',
  c: 'Kettlebell : garde le poignet droit et de la place autour de toi. Pose-la au sol, ne la lâche pas.',
  e: 'Vérifie l\'élastique avant chaque séance (fissures, usure) et accroche-le solidement : un élastique qui lâche peut blesser.',
  w: 'Choisis la variante qui te permet de faire toutes tes reps proprement, puis passe à la plus difficile.',
  g: 'Choisis la variante qui te permet de faire toutes tes reps proprement ; une assistance ou un élastique aide au début.',
};
const PAIN = 'Une douleur vive, ou dans une articulation, n\'est pas la brûlure normale du muscle : arrête l\'exercice.';

/** Tout le contenu « Bien faire » d'un exercice : { setup, errors[], breath, safety, pain }, ou null s'il n'est pas au catalogue. */
export function howtoOf(name) {
  const c = catalogOf(name), kind = howtoKind(name);
  if (!c || !kind) return null;
  const key = c.name || name;
  const errors = [...(HOWTO_ERRORS[kind] || MORE_ERRORS[kind] || [])];
  if (HOWTO_EXTRA[key]) errors.push(HOWTO_EXTRA[key]);
  return { setup: HOWTO_SETUP[key] || '', errors, breath: HOWTO_BREATH[kind] || BREATH_DEFAULT, safety: HOWTO_SAFETY[c.equip] || '', pain: PAIN };
}

/* v0.10.47 · une consigne selon l'âge, visible au-dessus des blocs repliés (2.3.9 et 2.3.10 du a-faire).
   Moins de 18 ans : la technique avant la charge, encadrement, pas d'échec ni de charge maximale
   (Faigenbaum et al., NSCA Youth Resistance Training position statement, 2009 ; Stricker et al., AAP, Pediatrics 2020).
   65 ans et plus : un appui à portée de main pour l'équilibre, se relever lentement (hypotension orthostatique fréquente :
   ACSM, Guidelines for Exercise Testing and Prescription, 11e éd., adultes âgés). Pas un avis médical. */
export const AGE_NOTES = {
  young: 'Moins de 18 ans : la technique passe avant la charge. Apprends chaque mouvement avec un adulte formé (coach, professeur d\'EPS) et garde toujours 2 ou 3 reps en réserve : pas de série jusqu\'à l\'échec ni de charge maximale.',
  senior: '65 ans et plus : garde un appui à portée de main (mur, chaise, barre) pour les exercices debout, et relève-toi lentement après un exercice au sol ou assis : la tension peut baisser d\'un coup.',
};
/** La consigne d'âge du profil, ou '' (âge inconnu, ou entre 18 et 64 ans). */
export function ageNote(age = ageNow(S.settings.profile || {})) {
  const a = +age || 0;
  return !a ? '' : a < 18 ? AGE_NOTES.young : a >= 65 ? AGE_NOTES.senior : '';
}

/** Bloc replié de la fiche exercice, ou '' s'il n'y a rien à dire. */
export function howtoHTML(name) {
  const h = howtoOf(name);
  if (!h) return '';
  const row = (title, body) => `<details><summary><span class="grow">${esc(title)}</span>${ic('chevR', 'chev')}</summary>${body}</details>`;
  const note = ageNote();
  return `${note ? `<div class="hint with-ic howto-age">${ic('info')}<span>${esc(tr(note))}</span></div>` : ''}<div class="faq ex-howto">
    ${h.setup ? row(tr('Bien se placer'), `<p>${esc(tr(h.setup))}</p>`) : ''}
    ${h.errors.length ? row(tr('Erreurs à éviter'), `<ul class="howto-list">${h.errors.map((e) => `<li>${esc(tr(e))}</li>`).join('')}</ul>`) : ''}
    ${row(tr('Respiration et sécurité'), `<p>${esc(tr(h.breath))}</p>${h.safety ? `<p>${esc(tr(h.safety))}</p>` : ''}<p>${esc(tr(h.pain))}</p>`)}
  </div>`;
}
