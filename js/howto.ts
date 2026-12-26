import { NECK_WARN } from './care.ts';
import { gearNow } from './away.ts';
import { tr } from './i18n.ts';
import { S, catalogOf, esc, norm, groupOf } from './core.ts';
import { ageNow, noBench, CHAIR_ROW } from './plan.ts';
import { HOWTO_SETUP, contentOk, loadContent } from './content.ts';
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
  if (g === 'Avant-bras') return 'wrist'; if (g === 'Cou') return 'neckmove';   // v0.10.318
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
    'Buste qui plonge vers l\'avant : grandis-toi, regard droit devant.',
  ],
  hpush: [
    'Coudes écartés à angle droit : garde-les à environ 45° du corps, c\'est plus doux pour les épaules.',
    'Bassin qui décolle du banc, ou hanches qui tombent pendant les pompes : garde le corps gainé.',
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
    'Peser de tout son poids sur la charge : garde le buste droit, abdos serrés.',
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
  b: 'Barre lourde : règle les sécurités du rack ou demande à quelqu\'un de t\'assurer, et bloque les disques avec des colliers.',
  m: 'Règle la machine avant de commencer : l\'axe de rotation est aligné avec l\'articulation qui travaille. Tu peux noter tes réglages dans la fiche.',
  m2: 'Règle le siège et le dossier avant de commencer. Tu peux noter tes réglages dans la fiche.',   // l'axe de rotation : seulement les machines à pivot
  d: 'Ramène les haltères près du corps avant de te relever ou de les poser ; ne les lâche pas de haut.',
  c: 'Kettlebell : garde le poignet droit et de la place autour de toi. Pose-la au sol, ne la lâche pas.',
  e: 'Vérifie l\'élastique avant chaque séance (fissures, usure) et accroche-le solidement : un élastique qui lâche peut blesser.',
  p: 'Garde tes pieds loin du disque : il peut glisser de ta main.',   // v0.10.318 : la pince de disque ; le cou a sa propre mise en garde (care.ts › NECK_WARN), en haut de la fiche
  w: 'Choisis la variante qui te permet de faire toutes tes reps proprement, puis passe à la plus difficile.',
  g: 'Choisis la variante qui te permet de faire toutes tes reps proprement ; une assistance ou un élastique aide au début.',
};
const PAIN = 'Une douleur vive, ou dans une articulation, n\'est pas la brûlure normale du muscle : arrête l\'exercice.';

/** Tout le contenu « Bien faire » d'un exercice : { setup, errors[], breath, safety, pain }, ou null s'il n'est pas au catalogue. */
export function howtoOf(name) {
  const c = catalogOf(name), kind = howtoKind(name);
  if (!c || !kind) return null;
  if (!contentOk) loadContent().catch(() => {});   // chargement manqué à l'ouverture : on réessaie
  const key = c.name || name;
  const errors = [...(HOWTO_ERRORS[kind] || MORE_ERRORS[kind] || [])];
  if (/^mollets assis/i.test(key)) errors.splice(errors.findIndex((x) => /^Plier les genoux/.test(x)), 1, 'Pieds trop avancés : garde les talons sous les genoux.');   // v0.10.221 : assis, les genoux sont pliés
  if (HOWTO_EXTRA[key]) errors.push(HOWTO_EXTRA[key]);
  return { setup: noBench(key, gearNow()) ? CHAIR_ROW : HOWTO_SETUP[key] || '', errors, breath: HOWTO_BREATH[kind] || BREATH_DEFAULT, safety: (groupOf(key) === 'Cou' && c.equip !== 'e') ? '' : /^pince de disque/i.test(key) ? HOWTO_SAFETY.p : c.equip === 'm' && !/leg curl|leg extension|abducteurs|adducteurs|pec deck|curl|crunch/i.test(c.name) ? HOWTO_SAFETY.m2 : HOWTO_SAFETY[c.equip] || '', pain: PAIN };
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
  const first = !S.sessions.some((s) => s.results?.some((r) => norm(r.name) === norm(name) && r.outcome !== 'skip'));   // v0.10.252 : jamais fait : « Bien se placer » est déjà ouvert
  const row = (title, body, open = false) => `<details${open ? ' open' : ''}><summary><span class="grow">${esc(title)}</span>${ic('chevR', 'chev')}</summary>${body}</details>`;
  const note = ageNote();
  return `${groupOf(name) === 'Cou' ? `<div class="hint with-ic howto-age">${ic('shield')}<span>${esc(tr(NECK_WARN))}</span></div>` : ''}${note ? `<div class="hint with-ic howto-age">${ic('info')}<span>${esc(tr(note))}</span></div>` : ''}<div class="faq ex-howto">
    ${h.setup ? row(tr('Bien se placer'), `<p>${esc(tr(h.setup))}</p>`, first) : ''}
    ${h.errors.length ? row(tr('Erreurs à éviter'), `<ul class="howto-list">${h.errors.map((e) => `<li>${esc(tr(e))}</li>`).join('')}</ul>`) : ''}
    ${row(tr('Respiration et sécurité'), `<p>${esc(tr(h.breath))}</p>${h.safety ? `<p>${esc(tr(h.safety))}</p>` : ''}<p>${esc(tr(h.pain))}</p>`)}
  </div>`;
}
