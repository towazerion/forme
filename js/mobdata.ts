/* Stedy · mobdata.ts (v0.10.206) : les mouvements de mobilité et d'étirement, et les routines guidées.
   Module « feuille » (aucun import), lu par js/mobility.ts.
   Repères : dynamique avant l'effort, étirements tenus après ou à part (Behm et al., Appl Physiol Nutr Metab 2016) ;
   10 à 30 s par étirement, 30 à 60 s chez les plus âgés, 2 à 3 fois par semaine
   (ACSM, Guidelines for Exercise Testing and Prescription, 11e éd.).
   two : à faire de chaque côté · f : B sur le dos, P à plat ventre, K à genoux, J élan ou appuis, T torsion ou ventre comprimé. */

export interface Move { name: string; sec: number; two?: number; f?: string; cue: string }
export const MOVES: Record<string, Move> = {
  doorway: { name: 'Pectoraux contre un mur', sec: 30, two: 1, cue: 'Avant-bras contre un mur ou un cadre de porte, coude à hauteur d\'épaule, tourne le buste à l\'opposé.' },
  crossarm: { name: 'Épaule croisée', sec: 25, two: 1, cue: 'Ramène un bras tendu devant la poitrine, l\'autre main le tire doucement vers toi.' },
  triover: { name: 'Triceps derrière la tête', sec: 25, two: 1, cue: 'Coude vers le plafond, main dans le dos, l\'autre main appuie doucement sur le coude.' },
  sidebendst: { name: 'Flanc debout', sec: 25, two: 1, cue: 'Un bras au-dessus de la tête, penche-toi du côté opposé sans avancer le buste.' },
  child: { name: 'Posture de l\'enfant', sec: 40, f: 'K', cue: 'Genoux écartés, assieds-toi sur les talons, bras loin devant, front vers le sol, respire dans le dos.' },
  catcow: { name: 'Chat-vache', sec: 40, f: 'K', cue: 'À quatre pattes, arrondis le dos en expirant, creuse-le doucement en inspirant.' },
  threadn: { name: 'Rotation du dos à quatre pattes', sec: 30, two: 1, f: 'K', cue: 'Une main derrière la tête, ouvre le coude vers le plafond, puis ramène-le vers l\'autre bras.' },
  seatedtwist: { name: 'Torsion assise', sec: 25, two: 1, f: 'T', cue: 'Assieds-toi dos droit, croise une jambe et tourne le buste vers le genou plié.' },
  fold: { name: 'Flexion avant, jambes tendues', sec: 30, f: 'T', cue: 'Assieds-toi jambes tendues, penche-toi depuis les hanches, dos long. Plie un peu les genoux si besoin.' },
  hamst: { name: 'Ischios, pied sur une chaise', sec: 30, two: 1, cue: 'Talon sur une chaise basse calée contre un mur, jambe presque tendue, penche-toi dos plat.' },
  quadst: { name: 'Quadriceps debout', sec: 25, two: 1, cue: 'Une main en appui, attrape ta cheville, genoux l\'un à côté de l\'autre, bassin rentré.' },
  hipflex: { name: 'Fléchisseurs de hanche', sec: 30, two: 1, f: 'K', cue: 'Un genou au sol, serre la fesse de ce côté et avance le bassin sans cambrer.' },
  adductk: { name: 'Papillon assis', sec: 30, cue: 'Assieds-toi, plantes de pieds jointes, dos droit, laisse les genoux descendre.' },
  fig4: { name: 'Fessier, jambe croisée sur une chaise', sec: 30, two: 1, cue: 'Assieds-toi, cheville sur le genou opposé, penche-toi dos droit jusqu\'à sentir la fesse s\'étirer.' },
  fig4lie: { name: 'Fessier, allongé jambe croisée', sec: 30, two: 1, f: 'B', cue: 'Sur le dos, cheville sur le genou opposé, ramène la cuisse vers toi.' },
  pigeon: { name: 'Pigeon', sec: 40, two: 1, f: 'K', cue: 'Jambe avant pliée au sol, l\'autre loin derrière, bassin de face. Évite si ton genou est sensible.' },
  calfst: { name: 'Mollet jambe tendue', sec: 30, two: 1, cue: 'Mains au mur, jambe arrière tendue, talon au sol, avance le bassin.' },
  soleus: { name: 'Mollet genou fléchi', sec: 25, two: 1, cue: 'Même position, plie le genou arrière en gardant le talon au sol.' },
  neck: { name: 'Cou sur le côté', sec: 20, two: 1, cue: 'Oreille vers l\'épaule, l\'autre épaule basse. Sans tirer sur la tête.' },
  chin: { name: 'Menton rentré', sec: 30, cue: 'Regarde droit devant, recule la tête comme pour faire un double menton, tiens 3 secondes.' },
  wristflex: { name: 'Avant-bras, paume vers le haut', sec: 20, two: 1, cue: 'Bras tendu, paume vers le haut, tire doucement les doigts vers le bas.' },
  wristext: { name: 'Avant-bras, paume vers le bas', sec: 20, two: 1, cue: 'Bras tendu, main relâchée vers le bas, ramène doucement le dos de la main vers toi.' },
  kneechest: { name: 'Genou vers la poitrine', sec: 25, two: 1, f: 'B', cue: 'Sur le dos, ramène un genou vers toi avec les mains, l\'autre jambe reste au sol.' },
  sphinx: { name: 'Sphinx', sec: 30, f: 'P', cue: 'À plat ventre sur les avant-bras, poitrine ouverte, épaules basses, fesses relâchées.' },
  legswing: { name: 'Balancier de jambe avant-arrière', sec: 25, two: 1, f: 'J', cue: 'Une main en appui, balance la jambe d\'avant en arrière, buste droit.' },
  latswing: { name: 'Balancier de jambe sur le côté', sec: 25, two: 1, f: 'J', cue: 'Face au mur, les deux mains en appui, balance la jambe de gauche à droite devant toi, sans tourner le bassin.' },
  armcirc: { name: 'Cercles de bras', sec: 30, cue: 'Bras tendus, de petits cercles puis de plus en plus grands, dans les deux sens.' },
  dislocate: { name: 'Passages d\'épaules à la serviette', sec: 35, cue: 'Serviette tendue, mains très écartées, passe-la au-dessus de la tête puis derrière toi, sans forcer.' },
  wallslide: { name: 'Glissés de bras au mur', sec: 35, cue: 'Dos et avant-bras contre le mur, monte les bras en Y sans décoller les côtes.' },
  anklewall: { name: 'Cheville, genou vers le mur', sec: 30, two: 1, cue: 'Pied à une main du mur, avance le genou jusqu\'à le toucher sans décoller le talon.' },
  hip9090: { name: 'Hanches 90/90', sec: 40, cue: 'Assieds-toi, genoux pliés pieds écartés, bascule les deux genoux d\'un côté puis de l\'autre.' },
  inchworm: { name: 'Marche des mains', sec: 35, f: 'T', cue: 'Pose les mains au sol, avance-les jusqu\'en planche, reviens vers les pieds et redresse-toi.' },
  deepsq: { name: 'Squat profond tenu', sec: 30, f: 'J', cue: 'Pieds un peu plus larges que les épaules, descends bas, coudes contre les genoux, dos long.' },
  slowsq: { name: 'Squats lents', sec: 40, cue: 'Descends en 3 secondes jusqu\'où tu es à l\'aise, remonte en poussant dans les talons.' },
  march: { name: 'Montées de genoux sur place', sec: 40, cue: 'Marche sur place en montant les genoux, bras actifs. Sans sauter.' },
  lungerot: { name: 'Grande fente avec rotation', sec: 35, two: 1, f: 'JT', cue: 'Grande fente, main au sol à l\'intérieur du pied, ouvre l\'autre bras vers le plafond.' },
  hipcirc: { name: 'Cercles de hanches', sec: 30, cue: 'Mains sur les hanches, grands cercles lents dans un sens puis dans l\'autre.' },
  scappush: { name: 'Pompes des omoplates', sec: 30, cue: 'En planche ou contre un mur, bras tendus : rapproche puis écarte les omoplates.' },
  bridgem: { name: 'Pont fessier lent', sec: 40, f: 'B', cue: 'Monte les hanches en 2 secondes, serre les fessiers, redescends vertèbre par vertèbre.' },
  wristcirc: { name: 'Cercles de poignets', sec: 20, cue: 'Doigts croisés, fais des cercles avec les poignets dans les deux sens.' },
  chairext: { name: 'Dos ouvert sur la chaise', sec: 30, cue: 'Sur ta chaise, mains derrière la tête, ouvre la poitrine vers le plafond au-dessus du dossier.' },
  shroll: { name: 'Épaules en arrière', sec: 25, cue: 'Grands cercles d\'épaules lents vers l\'arrière, bras relâchés.' },
  breathe: { name: 'Respiration lente', sec: 60, cue: 'Inspire par le nez 4 secondes, expire 6 secondes, épaules relâchées.' },
  legswall: { name: 'Jambes contre le mur', sec: 60, f: 'B', cue: 'Sur le dos, jambes en appui contre un mur, bras relâchés, respire lentement.' },
};

export interface Routine { id: string; fam: 'before' | 'after' | 'daily'; name: string; sub: string; mv: [string, number?][] }
export const ROUTINES: Routine[] = [
  { id: 'wup', fam: 'before', name: 'Échauffement haut du corps', sub: 'Avant une séance push, pull ou haut du corps', mv: [['armcirc'], ['dislocate'], ['wallslide'], ['threadn'], ['scappush'], ['shroll', 20], ['wristcirc']] },
  { id: 'wlow', fam: 'before', name: 'Échauffement bas du corps', sub: 'Avant une séance jambes', mv: [['march'], ['hipcirc'], ['legswing', 20], ['latswing', 20], ['slowsq'], ['lungerot', 25], ['anklewall', 20]] },
  { id: 'wfull', fam: 'before', name: 'Échauffement complet', sub: 'Avant une séance corps entier', mv: [['march'], ['armcirc'], ['hipcirc', 25], ['inchworm'], ['slowsq'], ['lungerot', 25], ['wallslide', 30]] },
  { id: 'wrun', fam: 'before', name: 'Avant de courir', sub: '5 minutes pour réveiller chevilles et hanches', mv: [['march'], ['hipcirc', 25], ['legswing', 20], ['latswing', 20], ['anklewall', 20], ['slowsq', 30], ['march', 30]] },
  { id: 'cup', fam: 'after', name: 'Étirements haut du corps', sub: 'Après une séance push, pull ou haut du corps', mv: [['doorway'], ['crossarm'], ['triover'], ['sidebendst'], ['wristflex', 15], ['wristext', 15], ['child']] },
  { id: 'clow', fam: 'after', name: 'Étirements bas du corps', sub: 'Après une séance jambes', mv: [['quadst'], ['hamst'], ['hipflex'], ['fig4'], ['calfst'], ['adductk']] },
  { id: 'cfull', fam: 'after', name: 'Étirements complets', sub: 'Après une séance, ou un jour de repos', mv: [['doorway'], ['crossarm'], ['hamst'], ['quadst'], ['hipflex'], ['fig4'], ['calfst'], ['child']] },
  { id: 'crun', fam: 'after', name: 'Après la course', sub: 'Mollets, cuisses et hanches', mv: [['calfst'], ['soleus'], ['quadst'], ['hamst'], ['hipflex'], ['fig4']] },
  { id: 'wake', fam: 'daily', name: 'Réveil en douceur', sub: '5 minutes pour se dérouiller', mv: [['breathe', 30], ['catcow'], ['child', 30], ['threadn', 20], ['hipcirc'], ['sidebendst', 20], ['slowsq', 30], ['armcirc']] },
  { id: 'desk', fam: 'daily', name: 'Pause bureau', sub: 'Sans te changer, sur ta chaise', mv: [['shroll'], ['neck'], ['chin'], ['chairext'], ['wristflex', 15], ['wristext', 15], ['fig4', 25], ['sidebendst', 20]] },
  { id: 'back', fam: 'daily', name: 'Bas du dos', sub: 'Mobilité douce, sans forcer', mv: [['catcow'], ['child'], ['kneechest'], ['threadn'], ['fig4lie'], ['bridgem']] },
  { id: 'hips', fam: 'daily', name: 'Hanches ouvertes', sub: 'Si tu passes beaucoup de temps sur une chaise', mv: [['hipcirc'], ['hip9090'], ['hipflex'], ['pigeon', 35], ['adductk'], ['deepsq']] },
  { id: 'shoulders', fam: 'daily', name: 'Épaules mobiles', sub: 'Pour lever les bras sans gêne', mv: [['shroll'], ['armcirc'], ['wallslide'], ['dislocate'], ['threadn'], ['doorway'], ['chairext']] },
  { id: 'ankles', fam: 'daily', name: 'Chevilles et squat profond', sub: 'Pour descendre plus bas au squat', mv: [['anklewall', 40], ['calfst'], ['soleus'], ['hip9090'], ['deepsq', 45], ['slowsq']] },
  { id: 'sleep', fam: 'daily', name: 'Avant de dormir', sub: 'Lent et calme, lumière basse', mv: [['child', 60], ['catcow', 30], ['fold', 40], ['fig4lie'], ['kneechest'], ['legswall', 90], ['breathe', 90]] },
];
