import { coachStart } from './plusui.ts';
import { progN } from './proglib.ts';
import { $, NOSTORE, S, UI, addDays, catalogOf, daysBetween, dk, norm, save, timed, weightStatus, LB, neckEx } from './core.ts';
import { careZones, recovLeft, sickOn } from './care.ts';
import { cycleRedFlag } from './cycle.ts';
import { lumi } from './home.ts';
import { getLang, tr } from './i18n.ts';
import { FL } from './flow.ts';
import { foodLow } from './foodlog.ts';
import { mamaAlert, mamaMode, mamaQuiet } from './mama.ts';
import { inSess } from './pace.ts';
import { periodAt } from './period.ts';
import { isMinor, levelUpState, profileOf, noDeficit } from './plan.ts';
import { openAsk, openHi, openMonthEnd, openNow, openOffer, openPlusMine, openPlusStop, openPlusTrial, plans, plusBurst, poTab, poView } from './plusoffer.ts';
import { REC_FREE, forme, recOk } from './recipes.ts';
import { pauseOn } from './rank.ts';
import { cardioIn, mamaIn, monthDeep, reviewMonth } from './review.ts';
import { RECIPES } from './content.ts';
import { circuitList } from './circuits.ts';
import { render } from './render.ts';
import { sheetBack } from './saisie.ts';
import { coachNext, dayEase, doneLast, easedDay, todayLoad } from './session.ts';
import { accountRead, whenRead } from './sync.ts';
import { buzz, closeSheet, toast } from './ui.ts';
/* Stedy · plus.ts (v0.10.311, partage revu en 0.10.315) : Stedy+, l'abonnement.
   Stedy (gratuit) = un bon carnet guidé : la séance, la dernière fois, les repas, l'historique. Stedy+ = le coach qui décide : quand monter, de combien, quoi manger, quoi changer.
   Pour l'instant c'est un essai de l'app : un appui l'active, un autre l'arrête, aucun paiement n'existe et c'est écrit à l'écran.
   - 30 jours offerts à tous (0.10.316 ; 14 avant : les calories ajustées et « Ta vraie dépense » arrivaient après la fin) (`trialStart`), sans carte, puis retour tout seul au gratuit.
   - `plusOn()` est le SEUL endroit qui dit si la personne a Stedy+ (abonnée ou en essai) : un vrai paiement (magasins d'apps, serveur) se branchera ici. `paid()` : abonnée.
   - `plusAsk(clé, faire)` se pose sur l'action FINALE d'une fonction Stedy+ (jamais sur l'ouverture : on peut toujours regarder).
   - Les hausses de charge passent toutes par `nextPrescription` (session.ts) : un seul verrou.
   - Ce qui est commencé continue sans Stedy+ (programme pris, cycle lancé, menu fait) : rien n'est effacé ni caché, seuls les nouveaux départs demandent Stedy+.
   - Jamais dans Stedy+ : la santé et la sécurité (alléger, reprendre, ménager, alertes de poids et de repas), le social, le niveau, la série, l'historique, les données et leur export.
   - Les écrans sont dans plusoffer.ts. On les ouvre en touchant une fonction Stedy+ (`plusAsk` : une petite feuille sur elle seule), une ligne ou le Profil (`openPlus` : la page entière).
   - Plein écran venu de lui-même (0.10.320) : `plusNudge` est la SEULE porte, `plusMay` la règle. « Ton mois offert » une fois, « Ton mois avec Stedy+ » une fois, puis une invitation par mois au plus,
     après un bon moment (record, bilan d'un bon mois) ; deux invitations sans suite : plus jamais. Jamais en séance, avant 18 ans (ni à un âge inconnu, sauf « Ton mois offert », qui ne propose rien), enceinte ou après
     une naissance, malade ou en convalescence, une zone à ménager, une alerte de repas ou du cycle, pendant un autre message, ni le même jour qu'un autre ou que l'offre ouverte par la personne.
     Avec un compte, il attend que le compte soit relu : l'autre téléphone l'a peut-être déjà montré. Rien n'est envoyé : les jours sont dans S.settings.plusPop.
   S.settings.plus = { on, plan: 'year' | 'month', since: jour du premier départ, at: heure du dernier changement (fusion entre appareils), trial: premier jour offert (le plus ancien gagne) }. */

export type PlusKey = 'coach' | 'unblock' | 'focus' | 'session' | 'away' | 'cycle' | 'programs' | 'level' | 'circuits' | 'run' | 'tech' | 'kcal' | 'phrase' | 'left' | 'menu' | 'recipes' | 'spend' | 'curves' | 'muscles' | 'month' | 'year' | 'photos' | 'theme' | 'custom' | 'goals' | 'myrec';
export const PLUS_PRICE = { month: 4.99, year: 39.99 };   // v0.10.388 : 7,99 → 4,99 par mois. Le seul endroit à changer
export const TRIAL_DAYS = 30;
/** Dans l'ordre de l'écran. s : en une ligne (listes) ; d : en une phrase (l'offre ouverte depuis cette fonction) ; a : l'action qui l'ouvre. */
export const PLUS: { k: PlusKey; g: 'coach' | 'train' | 'food' | 'look' | 'style'; ic: string; t: string; s: string; d: string; a: [string, Record<string, string>?] }[] = [
  { k: 'coach', g: 'coach', ic: 'up', t: 'Le coach monte tes charges', s: 'Quand, de combien, et pourquoi', d: 'Après chaque séance, il décide quand monter, de combien, et te dit pourquoi.', a: ['coach-open'] },
  { k: 'unblock', g: 'coach', ic: 'swap', t: 'Débloquer un exercice', s: 'Alléger, changer ou relancer', d: 'Un exercice n\'avance plus : le coach allège, change ou relance, en un appui.', a: ['goto', { tab: 'progress', p: 'strength' }] },
  { k: 'focus', g: 'coach', ic: 'target', t: 'Mes priorités', s: 'Carrure, bras, fessiers, avant-bras…', d: 'Choisis ce que tu veux développer : ton programme penche de ce côté, sans rallonger tes séances.', a: ['fo-open'] },
  { k: 'goals', g: 'coach', ic: 'flag', t: 'Cinq objectifs de charge', s: 'Au lieu de 2 à la fois', d: 'Vise jusqu\'à 5 charges à la fois, avec ton avancée et une date estimée. 2 sont gratuits.', a: ['goto', { tab: 'progress', p: 'strength' }] },
  { k: 'session', g: 'train', ic: 'zap', t: 'Séance sur mesure', s: 'Selon ton temps et tes muscles du jour', d: 'Ton temps, tes muscles du jour, ton matériel : la séance est prête, avec tes charges.', a: ['sm-open'] },
  { k: 'away', g: 'train', ic: 'home', t: 'La même séance ailleurs', s: 'Adaptée à la maison ou à l\'hôtel', d: 'Ta séance du jour, adaptée à ce que tu as chez toi ou à l\'hôtel.', a: ['away-open'] },
  { k: 'cycle', g: 'train', ic: 'activity', t: 'Cycles de 8 et 12 semaines', s: 'Volume, force, puis une semaine légère', d: 'Volume, force, puis une semaine légère : ta force est comparée au début et à la fin.', a: ['period-open'] },
  { k: 'programs', g: 'train', ic: 'dumbbell', t: 'Tous les programmes', s: '{n} au lieu de 3, pour tous les niveaux', d: 'Les {n} programmes tout prêts. 3 restent gratuits : salle, maison et sans matériel.', a: ['pl-list'] },
  { k: 'level', g: 'coach', ic: 'flag', t: 'Le niveau suivant', s: 'Ton programme grandit avec toi', d: 'Quand tu es prêt, ton programme passe au niveau suivant : plus de séries, d\'autres exercices.', a: ['prog-go'] },
  { k: 'circuits', g: 'train', ic: 'clock', t: 'Tous les circuits', s: '{c} au lieu de 8', d: 'Les {c} circuits guidés : intense, abdos, fessiers, haltères, kettlebell. 8 restent gratuits.', a: ['ci-list'] },
  { k: 'run', g: 'train', ic: 'steps', t: 'La course après 30 min', s: 'Endurance et fractionné', d: 'Endurance ou fractionné : l\'app monte les paliers quand tu es prêt. « De zéro à 30 min » reste gratuit.', a: ['prog-go'] },
  { k: 'tech', g: 'train', ic: 'sliders', t: 'Techniques avancées', s: 'Drop set, repos-pause, progression au choix', d: 'Drop set, repos-pause, et ta règle de progression pour chaque exercice. En mode avancé.', a: ['prog-go'] },
  { k: 'custom', g: 'train', ic: 'plus', t: 'Exercices perso sans limite', s: 'Au lieu de 3', d: 'Crée tous les exercices qui te manquent, avec leur muscle et leur matériel. 3 sont gratuits, et ceux que tu as déjà restent.', a: ['ex-browse'] },
  { k: 'kcal', g: 'food', ic: 'scale', t: 'Calories ajustées', s: 'Après 2 à 3 semaines de pesées', d: 'Quand ton poids ne suit plus le plan, le coach te dit de combien changer tes calories. Tu valides.', a: ['goto', { tab: 'food' }] },
  { k: 'phrase', g: 'food', ic: 'chat', t: 'Un repas en une phrase', s: '« 2 œufs, 80 g de riz, une pomme »', d: 'Écris tout ton repas d\'un coup : il est compté en un appui.', a: ['meal-add'] },
  { k: 'left', g: 'food', ic: 'food', t: 'Que manger maintenant ?', s: 'Des idées avec ce qu\'il te reste', d: 'Des idées qui tombent juste dans les calories et les protéines qu\'il te reste.', a: ['lf-open'] },
  { k: 'menu', g: 'food', ic: 'calendar', t: 'Menu de la semaine', s: 'Selon ton objectif, avec les courses', d: 'Tes repas de la semaine selon ton objectif et ton régime, et la liste de courses.', a: ['wm-open'] },
  { k: 'recipes', g: 'food', ic: 'bulb', t: 'Toutes les recettes', s: '{r} pour ton régime, au lieu de {f}', d: 'Les {r} recettes de ton régime, avec les étapes et la liste de courses. {f} restent gratuites.', a: ['rc-open'] },
  { k: 'myrec', g: 'food', ic: 'plus', t: 'Tes recettes sans limite', s: 'Au lieu de 5', d: 'Écris toutes tes recettes, avec les calories par portion. 5 sont gratuites, et celles que tu as déjà restent.', a: ['rc-open'] },
  { k: 'spend', g: 'food', ic: 'flame', t: 'Ta vraie dépense', s: 'Après 3 à 5 semaines de repas et de pesées', d: 'Ce que tu dépenses par jour, calculé avec tes repas et ta balance, pas avec une formule.', a: ['sp-open'] },
  { k: 'curves', g: 'look', ic: 'progress', t: 'Tes courbes depuis le début', s: 'Au lieu des 3 derniers mois', d: 'Ta force, exercice par exercice, depuis ta toute première séance.', a: ['goto', { tab: 'progress', p: 'strength' }] },
  { k: 'muscles', g: 'look', ic: 'target', t: 'Muscles à la loupe', s: 'Tes séries sur 4 et 12 semaines', d: 'Tes séries par muscle sur 4 et 12 semaines. En mode avancé, un objectif pour chacun.', a: ['sub-open', { s: 'muscles' }] },
  { k: 'month', g: 'look', ic: 'calendar', t: 'Bilan du mois', s: 'Ce qui monte, ce qui stagne, quoi faire', d: 'Ce qui monte, ce qui stagne, muscle par muscle, et quoi faire le mois prochain.', a: ['bm-open'] },
  { k: 'year', g: 'look', ic: 'trophy', t: 'Bilan de l\'année', s: 'Tes records et tes habitudes en détail', d: 'Ton année en entier : tes records, tes meilleures semaines, tes habitudes.', a: ['by-open'] },
  { k: 'photos', g: 'look', ic: 'camera', t: 'Avant / après', s: 'Deux photos, un curseur', d: 'Deux photos de ton choix, l\'une sur l\'autre, avec un curseur.', a: ['pc-open'] },
  { k: 'theme', g: 'style', ic: 'palette', t: 'Thèmes de couleurs', s: 'Quatorze thèmes, et le tien', d: 'Quatorze thèmes, et le tien avec deux couleurs au choix. Celui que tu choisis reste, même si tu arrêtes.', a: ['skin-open'] },
];
/** Avant 18 ans, « Ta vraie dépense » ne donne jamais de chiffre (spend.ts) et les conseils de calories sont gratuits (nutritionAdvice) : on ne les promet pas. */
export const plusList = () => PLUS.filter((x) => (!['spend', 'kcal'].includes(x.k) || !isMinor(profileOf())) && (x.k !== 'level' || !!levelUpState()));   // plus de niveau au-dessus : on ne le promet pas
/** L'offre, sujet par sujet : ce que fait Stedy+, puis ce que fait Stedy. [icône, sujet, Stedy+, gratuit] */
export const PLUS_VS: [string, string, string, string][] = [
  ['up', 'Tes charges', 'Le coach décide quand monter, de combien, et te dit pourquoi', 'celles de la dernière fois, c\'est toi qui montes'],
  ['dumbbell', 'Ton programme', 'Il grandit avec toi. Séance sur mesure, cycles, {n} programmes tout prêts', 'un programme sur mesure, 3 tout prêts'],
  ['target', 'Tes priorités', 'Plus de séries là où tu veux progresser, même durée de séance', 'tu vois ce que ça changerait, avec tes séries'],
  ['swap', 'Un exercice qui bloque', 'La solution, en un appui', 'signalé'],
  ['scale', 'Tes calories', 'Ajustées avec ta balance et ta vraie dépense', 'un objectif de départ, et les alertes de santé'],
  ['food', 'Tes repas', 'Tout un repas en une phrase, le menu et les courses, {r} recettes', 'recherche, code-barres, {f} recettes'],
  ['clock', 'Circuits guidés', 'Les {c}', '8'],
  ['steps', 'La course', 'Endurance et fractionné, palier par palier', 'de zéro à 30 min'],
  ['sliders', 'Techniques avancées', 'Drop set, repos-pause, et ta règle de progression par exercice', 'superset, série au max et top set'],
  ['progress', 'Tes progrès', 'Courbes depuis le début, muscles à la loupe, bilans, avant / après', 'tout l\'historique, tes records, 3 mois de courbes'],
  ['plus', 'Ce que tu crées', 'Exercices et recettes sans limite, 5 objectifs de charge', '3 exercices, 5 recettes, 2 objectifs à la fois'],
  ['palette', 'Les couleurs', 'Quatorze thèmes, et le tien', 'les couleurs d\'origine, clair ou sombre'],
];
/** Ce que Stedy garde gratuit, dit en clair sur l'écran de l'offre. */
export const PLUS_FREE = [
  'Ton programme, tes séances guidées, les remplacements',
  'Alléger quand il faut : reprise, fatigue, blessure, maladie, semaine légère',
  'Le journal des repas, le code-barres et les alertes si tu manges trop peu',
  'Tout ton historique, tes records, ton niveau de force et ta série',
  'Tes amis, les défis et les clubs',
  'Tout ce qui touche à ta santé : cycle, grossesse, blessure, maladie',
  'Ta sauvegarde et l\'export de tes données',
];

export const paid = () => S.settings.plus?.on === true;
/** Jours offerts qui restent (aujourd'hui compris). Une horloge remise à l'heure ne donne jamais plus que l'essai entier. */
export const trialLeft = (today = dk()) => { const t = S.settings.plus?.trial; return t ? Math.min(TRIAL_DAYS, Math.max(0, TRIAL_DAYS - daysBetween(t, today))) : 0; };
/** v0.10.317 · la personne a choisi de voir la version gratuite, à partir de ce jour : une séance d'avant, corrigée depuis, reste comptée par le coach. Aujourd'hui compte toujours, même si l'horloge avançait quand elle a choisi. */
const freeFrom = (today: string) => { const f = S.settings.plusFree; return !!f && (today >= f || today === dk()); };
/** L'essai est en cours, ou n'a pas encore commencé (rien de noté) : dans le doute, on n'enferme personne. */
export const trialOn = (today = dk()) => !paid() && (!S.settings.plus?.trial || (trialLeft(today) > 0 && !freeFrom(today)));
/** v0.10.317 · la version gratuite, essayée pendant les jours offerts : tout se comporte comme après l'essai, et on revient d'un appui. Les jours continuent de compter. */
export const freeTry = (today = dk()) => !paid() && freeFrom(today) && trialLeft(today) > 0;
export const plusOn = (today = dk()) => paid() || trialOn(today);
/** v0.10.327 · ce qu'on crée soi-même : combien en gratuit. Seule la création d'un de plus est arrêtée ; ce qui existe se voit, se modifie et sert toujours, et en supprimer un libère une place. */
export const FREE_MAX = { custom: 3, goals: 2, myrec: 5 };
export const madeN = (k: keyof typeof FREE_MAX) => (k === 'custom' ? Object.keys(S.customEx || {}).length : k === 'goals' ? (Array.isArray(S.goals) ? S.goals : []).filter((g: any) => g && typeof g.x === 'string' && g.r > 0 && !g.done).length : (Array.isArray(S.recipes) ? S.recipes : []).length);
/** Jamais d'arrêt en séance, en notant une séance passée ou en recopiant son programme (on doit pouvoir écrire ce qu'on fait), ni quand on se soigne (l'exercice vient peut-être d'un kiné) : ni offre, ni étiquette. */
export const roomPass = (k: keyof typeof FREE_MAX) => inSess() || plusHealth() || (k === 'custom' && ['session', 'hist', 'off', 'ob'].includes(UI.pickFor));
export const roomFor = (k: keyof typeof FREE_MAX) => plusOn() || madeN(k) < FREE_MAX[k] || roomPass(k);
/** Départ de l'essai, une fois pour toutes : fin de la présentation, première ouverture de la 0.10.315 pour qui est déjà là, compte retrouvé sur un nouveau téléphone. Rend vrai s'il vient de partir.
    Une date un peu dans le futur reste (c'est peut-être CE téléphone qui retarde, et la plus ancienne gagne partout) ; très loin dans le futur, l'horloge était fausse : on repart d'aujourd'hui. */
export function trialStart(today = dk()) {
  const p: any = S.settings.plus, t = p?.trial;
  const late = () => S.sessions.some((s) => s.date > today) || S.weights.some((w) => w.date > today) || Object.keys(S.meals || {}).some((k) => k > today);   // des notes d'après « aujourd'hui » : c'est ce téléphone qui retarde, la date ne bouge pas
  if (!S.onboarded || today < '2026-10-01' || (t && (t <= addDays(today, 60) || late()))) return false;
  S.settings.plus = { on: false, plan: 'year', since: '', at: 0, ...(p || {}), trial: today }; return true;
}
/** 4,99 € / €4.99 */
export const eur = (n: number) => { const t = n.toFixed(2); return getLang() === 'fr' ? `${t.replace('.', ',')} €` : `€${t}`; };
/** Prix par mois de l'offre à l'année, arrondi au centime du dessous, et l'économie en %. */
export const plusYearly = () => ({ perMonth: Math.floor(PLUS_PRICE.year / 12 * 100) / 100, off: Math.floor((1 - PLUS_PRICE.year / (PLUS_PRICE.month * 12)) * 100) });
/** Fin de la première présentation : l'essai offert, en une ligne. Jamais enceinte ou après une naissance ; sans prix, donc à tout âge. */
export const plusHello = (d: any) => !S.onboarded && !paid() && !S.settings.plus?.trial && !['preg', 'post'].includes(d?.cycle);
/** Pas le moment de parler d'abonnement de nous-mêmes : séance, grossesse ou naissance, maladie et sa convalescence, zone à ménager, alerte du cycle, poids trop bas pour sa taille (avant 18 ans, l'app n'en parle déjà pas). */
export const plusQuiet = () => !!S.active || plusHealth();
/** La même chose, sans la séance en cours : ce qui tient à la santé. */
export const plusHealth = () => !!mamaMode() || mamaQuiet() || !!mamaAlert() || !!sickOn() || recovLeft() > 0 || careZones().length > 0 || cycleRedFlag() || (!isMinor(profileOf()) && noDeficit(profileOf(), weightStatus().now));
/** Âge inconnu (présentation passée) : rien ne vient de lui-même après l'inscription, et l'accord d'un parent reste écrit sur l'offre. */
export const ageAsk = () => profileOf().age == null;


let after: null | (() => any) = null;
/** À poser sur l'action finale. Abonné ou en essai : on fait. Sinon : une petite feuille s'ouvre sur cette fonction, et l'action part toute seule si la personne active Stedy+.
    En pleine séance, aucune offre : un mot, et la séance continue. */
export function plusAsk(k: PlusKey, go: () => any) {
  if (plusOn()) { go(); return true; }
  if (inSess()) { toast(tr('Stedy+ : à voir après ta séance')); return false; }
  after = go; UI.plusFrom = k; UI.plusPlan = UI.plusPlan || 'year'; herself(); openAsk(k); return false;
}
/** « encore 9 jours », « dernier jour » : aujourd'hui compris. */
export const leftTxt = (n = trialLeft()) => tr(n <= 1 ? 'dernier jour' : 'encore {n} jours', { n });
/** v0.10.313 : ce que cette personne voit vraiment, selon son âge, son matériel et son régime. {n} programmes, {c} circuits, {r} recettes dont {f} gratuites. */
export const plusTxt = (t: string) => { const R = /\{[rf]\}/.test(t) ? RECIPES.map(forme).filter(recOk) : []; return tr(t, { n: progN(), c: circuitList().length, r: R.length, f: R.filter((x) => REC_FREE.has(x.id)).length }); };
/** Elle vient d'ouvrir l'offre elle-même : rien ne s'ouvrira tout seul aujourd'hui, même si l'app est relancée. */
function herself() { const P = S.settings.plusPop, d = dk(); if (P?.me !== d) { S.settings.plusPop = { ...(P || {}), me: d }; save(); } }
/** L'écran de l'offre, ouvert par la personne. k : la fonction ou l'écran d'où elle vient. Abonnée : sa formule. En essai : ce que le coach a déjà fait. */
export function openPlus(k: PlusKey | '' = '', go: null | (() => any) = null) {
  after = go; if (paid()) return openPlusMine();
  herself();
  UI.plusPlan = UI.plusPlan || 'year'; UI.plusFrom = k;
  if (trialOn()) return openPlusTrial();
  openOffer(k);
}

/* ---------- Le coach, avec ses vraies séances ---------- */

/** Un exercice prêt à monter. w, reps : ce que le programme redemande sans Stedy+ ; n : réussites de suite à cette charge ; to : ce que le coach demanderait. */
export type Ready = { name: string; bw: boolean; w: number | null; reps: number; n: number; to: { w: number | null; reps: number }; k: 'w' | 'r'; rg?: string };
const UPS = ['weight', 'reps', 'range'];
/** Aujourd'hui, le coach ne ferait rien monter : on ne montre aucune hausse, même en exemple (tout ce qui allège ou retient une séance, une pause, un cycle lancé). */
const holdOn = (today: string) => plusQuiet() || easedDay() || pauseOn(today) || !!periodAt(today);
export const rangeOf = (x: any) => `${x.min ?? x.reps}-${Math.max(x.max ?? x.reps, x.reps)}`;
const OKS = ['done', 'easy'], loadOf = (o: any) => o?.w || 0;
/** Réussi en gratuit, et la hausse du coach attend encore. cx à 0 (js/plusui.ts) : c'est jugé, plus rien à annoncer (hausse refusée avec « Annuler », ou aucune possible). Le rang, lui, ne lit que `rise`. */
export const waits = (r: any) => r.next === 'own' && !!r.rise && r.cx !== 0;
/** Répétitions tenues sur toutes les séries d'un exercice réussi : ce qui a été fait, s'il y en a eu plus que demandé. */
const repsHeld = (r: any) => Math.max(r.reps, r.log?.length ? Math.min(...r.log.map((l: any) => (l.l != null ? Math.min(l.l, l.r) : l.reps || 0))) : r.actual ?? r.reps);
/** Ce que le coach aurait fait monter, avec son vrai calcul (coachNext) sur la DERNIÈRE séance de chaque exercice du programme. Les hausses de charge d'abord, puis les réussites les plus longues.
    Tout ce qui s'affiche doit être vrai, sinon l'exercice est sauté : la dernière charge soulevée est celle que le programme redemande (pas une charge changée à la main, ni une séance importée) ;
    la séance elle-même avait vu une hausse possible (rise) ; le même mouvement réglé autrement ailleurs (lourd 3-5, léger 12-15) ne prête pas sa charge ;
    la séance du jour la redemande vraiment (pas allégée parce qu'il n'a pas été refait depuis une reprise), et la hausse n'attendrait pas (charges gardées au retour). Jamais le cou. */
export function coachReady(today = dk()): Ready[] {
  if (holdOn(today)) return [];
  const E = dayEase(), from = addDays(today, -45), L = S.sessions.filter((s) => s.results?.length && s.date <= today).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.end || 0) - (a.end || 0))), out: Ready[] = [], seen = new Set<string>();
  const P = S.templates.filter((t) => t.rotation), hist = new Map<string, { s: any; R: any[] }[]>();
  for (const s of L) for (const r of s.results) if (r?.outcome && r.outcome !== 'skip') { const k = norm(r.name), H = hist.get(k) || []; hist.set(k, H); if (H.at(-1)?.s === s) H.at(-1)!.R.push(r); else H.push({ s, R: [r] }); }
  for (const t of P) for (const x of t.exercises || []) {
    const k = norm(x.name), H = hist.get(k), a = H?.[0], r = a?.R[0]; if (seen.has(k) || !a || !r || a.s.date < from || neckEx(x.name)) continue;
    if (x.pre || (!x.bw && x.w == null) || (S.settings.advanced && x.prog === 'manual')) continue;
    if (P.some((o) => (o.exercises || []).some((y) => y !== x && norm(y.name) === k && (o === t || rangeOf(y) !== rangeOf(x)))) && (a.s.tplId !== t.id || t.exercises.filter((y) => norm(y.name) === k).length > 1)) continue;
    if (a.s.soft || a.s.deload || a.s.back || !waits(r) || r.w < 0) continue;
    const held = (h: any) => h.R.every((q: any) => OKS.includes(q.outcome) && !q.imp && Math.abs(loadOf(q) - loadOf(x)) < 0.001 && repsHeld(q) >= x.reps); if (!held(a)) continue;
    const c: any = coachNext({ ...x, name: x.name, w: r.w ?? null, reps: r.reps, fails: 0, outcome: r.outcome, actual: r.actual, log: r.log, prog: S.settings.advanced ? x.prog : undefined });
    if (!UPS.includes(c.kind)) continue;
    const up = loadOf(c) > loadOf(x) + 0.001; if (!up && (Math.abs(loadOf(c) - loadOf(x)) > 0.001 || c.reps <= x.reps || x.reps < r.reps)) continue;   // comparé à ce que le programme redemande déjà
    const d: any = todayLoad(x, E, t); if ((d.w ?? null) !== (x.w ?? null) || (d.reps ?? x.reps) !== x.reps || doneLast(x, t, today)) continue;   // laissé de côté, ou charge gardée : l'app ne demande pas ça aujourd'hui
    let n = 0; for (const h of H!) { if (!held(h)) break; n++; }
    seen.add(k); out.push({ name: x.name, bw: !!x.bw, w: x.w ?? null, reps: x.reps, n, to: { w: c.w ?? null, reps: c.reps }, k: up ? 'w' : 'r', rg: rangeOf(x) });
  }
  return out.sort((a, b) => +(b.k === 'w') - +(a.k === 'w') || b.n - a.n);
}
/** Un exemple inventé, et présenté comme tel, quand il n'y a pas encore de séance à montrer. Le calcul, lui, est le vrai : s'il ne monte pas (haltères réglés autrement), aucun exemple. Aucun non plus sans musculation au programme. */
export function coachDemo(today = dk()): Ready | null {
  const X = S.templates.flatMap((t) => (t.rotation ? t.exercises || [] : [])); if (holdOn(today) || !X.length) return null;
  const own = !X.some((x) => !x.bw && !timed(x.name)), lb = S.settings.unit === 'lb';
  const x: any = own ? { name: 'Pompes', bw: true, w: null, reps: 12, min: 8, max: 15, inc: 0 } : { name: 'Développé couché barre', w: lb ? 95 : 40, reps: 12, min: 8, max: 12, inc: lb ? 5 : 2.5 };
  const c: any = coachNext({ ...x, fails: 0, outcome: 'done', log: [] }), up = (c.w || 0) > (x.w || 0); if (!UPS.includes(c.kind) || (!up && c.reps <= x.reps)) return null;
  return { name: x.name, bw: !!x.bw, w: x.w, reps: x.reps, n: 1, to: { w: c.w ?? null, reps: c.reps }, k: up ? 'w' : 'r' };
}
/** Ce que l'app avait prévu après un résultat, dans l'unité d'aujourd'hui. L'historique suit un changement d'unité, pas cette suite (nx) : le rapport entre les deux dit dans quelle unité elle a été écrite. t : l'écart que l'arrondi peut laisser. */
interface Nx { w: number | null; reps: number; t: number }
function nxOf(r: any): Nx | null {
  if (!Array.isArray(r.nx)) return null; const w = r.nx[0], q = w > 0 && r.w > 0 ? w / r.w : 1, lb = S.settings.unit === 'lb';
  // une hausse n'est jamais sous la charge faite, et ne la double presque jamais ; à charge égale, le rapport est exactement celui des unités
  if (lb && q < (r.next === 'weight' ? 0.99 : r.next === 'period' ? 0.68 : 0.48)) return { w: w * LB, reps: r.nx[1], t: 2.5 };
  if (!lb && q > 2.1) return { w: w / LB, reps: r.nx[1], t: 1.25 };
  return { w, reps: r.nx[1], t: 0.001 };
}
/** Ce que le coach a vraiment fait entre deux jours : hausses décidées (charge, répétitions), charges qui ont monté, repas notés, calories ajustées, séances de cardio faites. Rien n'est arrondi vers le haut, rien n'est compté deux fois.
    Pas la remontée après une pause (re, gap) : elle est pour tous. on : les jours qui comptent (plusui.ts › coachDone : ceux où le coach décidait). C'est le seul compte de son travail. */
export function coachDid(from: string, to = dk(), on = (_d: string) => true) {
  let load = 0, reps = 0, n = 0; const last: Record<string, Nx> = {}, M = new Map<string, { n: string; was: number; first: number; b: number }>(), quiet = mamaIn(from, to);
  for (const s of [...S.sessions].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.end || 0) - (b.end || 0)))) {
    if (s.date > to) break; const inside = s.date >= from && on(s.date); if (inside && s.results?.some((r) => r && !r.imp)) n++;
    for (const r of s.results || []) {
      if (!r?.outcome || r.outcome === 'skip') continue; const k = norm(r.name), q = nxOf(r), w = q ? q.w : null;
      if (q) {   // la même hausse, redite parce qu'elle n'a pas été prise (même séance du programme ; après une pause, décidée dans une autre séance ou avant un programme refait : kp) : une seule fois ; pendant un cycle, la hausse se voit à la charge suivante
        const at = `${s.tplId || ''}|${k}`, o = r.kp ? last[k] : undefined, h = last[at], p = o && (!h || ((o.w || 0) <= (w || 0) + Math.max(o.t, q.t) && ((o.w || 0) > (h.w || 0) || ((o.w || 0) === (h.w || 0) && o.reps > h.reps)))) ? o : h, d = p ? (w || 0) - (p.w || 0) : 0, up = !p || d > Math.max(p.t, q.t); last[at] = last[k] = q;
        if (inside && !s.back) { const ok = OKS.includes(r.outcome); if (r.next === 'weight' ? ok && up && !r.re && !r.gap : r.next === 'period' && !!p && up) load++; else if (ok && (r.next === 'reps' || r.next === 'range') && !(p && Math.abs(d) <= Math.max(p.t, q.t) && q.reps <= p.reps)) reps++; }
      }
      if (!(r.w > 0) || r.outcome === 'fail' || s.soft || s.deload || s.back) continue;
      const x = M.get(k) || { n: r.name, was: 0, first: 0, b: 0 }; M.set(k, x);
      // le départ, pas un progrès : une séance d'avant, une séance importée, la première charge trouvée par l'app (calib : la charge recalée compte aussi)
      if (!inside || r.imp || r.next === 'calib') x.was = Math.max(x.was, r.w, r.next === 'calib' ? w || 0 : 0); else { x.first = x.first || r.w; x.b = Math.max(x.b, r.w); }
    }
  }
  // le départ est la plus lourde charge déjà réussie avant : retrouver sa charge après une pause n'est pas un kilo gagné
  const ex = quiet ? [] : [...M.values()].map((x) => ({ name: x.n, bw: !!catalogOf(x.n)?.bw, a: x.was || x.first, b: x.b })).filter((x) => x.b > x.a + 0.001).sort((a, b) => +neckEx(a.name) - +neckEx(b.name) || b.b / b.a - a.b / a.a);   // le cou en dernier : on n'en montre que trois
  const meals = Object.entries(S.meals || {}).filter(([d]) => d >= from && d <= to).reduce((t, [, L]) => t + new Set((Array.isArray(L) ? L : []).map((m) => m?.slot || '')).size, 0);
  const st = S.settings, kcal = !isMinor(profileOf()) && st.kcalBy != null && st.kcalBy === st.kcal && st.kcalOwn !== st.kcalSince && st.kcalSince >= from && st.kcalSince <= to;
  return { load, reps, ups: load + reps, ex, meals, kcal, sessions: n, runs: cardioIn(from, to).n };
}

/* ---------- Ce qui s'ouvre tout seul ---------- */

export type Nudge = 'hi' | 'end' | 'record' | 'month';
const GAP = 30;
/** Un bon mois : au moins un exercice a monté dans le bilan qu'on vient de lire, et rien à ménager. */
const goodMonth = (today: string) => { const M = monthDeep(UI.bmM || reviewMonth(today), today); return !M.quiet && M.up.length > 0; };
/** LA règle de tous les pleins écrans de Stedy+ qui viennent d'eux-mêmes. hi : fin de l'inscription ; end : fin des jours offerts ; record, month : une invitation après un bon moment. Ne lit que les données ; `plusNudge` regarde l'écran.
    Un jour noté dans le futur (horloge remise à l'heure) fait taire : dans le doute, on se tait. */
export function plusMay(kind: Nudge, today = dk()) {
  const p: any = S.settings.plus, t = p?.trial, P = S.settings.plusPop || {}, up = P.up || [], all = [P.hi, P.end, ...up].filter(Boolean) as string[];
  if (kind === 'hi' ? t !== today || P.hi : trialLeft(today) > 0) return false;   // le plus fréquent d'abord : cette règle est relue à chaque passage sur l'accueil
  if (!S.onboarded || !t || paid() || isMinor(profileOf()) || plusQuiet() || S.outing || foodLow(today) || all.some((d) => d >= today)) return false;
  if (kind === 'hi') return trialOn(today);
  if (ageAsk() || P.me === today) return false;   // âge inconnu ; ou l'offre déjà ouverte par elle aujourd'hui
  const over = addDays(t, TRIAL_DAYS);
  // fin de l'essai : une fois, dans le mois qui suit ; déjà dite (carte d'avant la 0.10.320), ou version gratuite choisie avant : rien à annoncer
  if (kind === 'end') return !P.end && S.settings.plusSeen !== 'end' && !S.settings.plusFree && daysBetween(over, today) <= GAP;
  // une invitation : un mois après la dernière chose dite, la fin de l'essai ou l'arrêt ; deux sans suite, plus jamais (s'abonner entre les deux remet à zéro)
  if (up.filter((d) => !p.since || d > p.since).length >= 2) return false;
  const last = [over, ...all, ...(p.since && +p.at ? [dk(new Date(+p.at))] : [])].sort().at(-1)!; if (daysBetween(last, today) < GAP) return false;
  return kind === 'month' ? goodMonth(today) : S.sessions.some((s) => s.date === today && s.results?.some((r) => r?.record && !neckEx(r.name)));
}
/** Rien d'autre à l'écran : ni séance, ni sortie, ni lecteur, ni feuille, ni fête, ni message ; et le jour pourra être noté (téléphone plein : l'écran reviendrait à chaque ouverture).
    La fin de l'essai et le record ne s'ouvrent que sur l'accueil : passé ailleurs entre-temps, on ne la suit pas. */
const screenFree = (kind: Nudge) => !NOSTORE && !S.active && (kind === 'hi' || kind === 'month' || (UI.tab === 'home' && !UI.rank)) && !UI.outOn && !FL.o && !UI.summary && !UI.obOpen && !UI.pendingLink && $('#sheet')?.hidden !== false
  && !document.querySelector?.('#celebrate, #gate:not(.closing), #onboard:not(.closing), #update, #flow, #toast.show');
/** La seule porte : décide, note le jour, puis montre. Noté AVANT de montrer : une app fermée d'un geste compte comme un « Pas maintenant ». Rend vrai si l'écran s'est ouvert. */
export function plusNudge(kind: Nudge, today = dk()) {
  if (!plusMay(kind, today) || !screenFree(kind)) return false;
  if (kind !== 'hi' && !accountRead()) { if (kind === 'end') whenRead(() => plusSoon('end')); return false; }   // l'autre téléphone l'a peut-être déjà montré ; une invitation, elle, laisse passer son moment
  const P = S.settings.plusPop || {};
  S.settings.plusPop = kind === 'hi' ? { ...P, hi: today } : kind === 'end' ? { ...P, end: today } : { ...P, up: [...(P.up || []), today] };
  if (kind === 'end') S.settings.plusSeen = 'end';
  after = null; UI.plusAt = Date.now(); UI.plusFrom = ''; UI.plusPlan = UI.plusPlan || 'year'; save();
  if (kind === 'hi') openHi(); else if (kind === 'end') openMonthEnd(); else openOffer('', kind);
  return true;
}
/** Un écran venu de lui-même a pu recevoir un appui destiné à celui d'avant : pendant 700 ms, ses boutons ne font rien (la croix, si). */
const stray = () => Math.abs(Date.now() - (UI.plusAt || 0)) < 700;
/** À appeler quand un écran vient de changer : laisse l'animation finir, puis demande. Une seule demande à la fois. */
let nudgeT: any = 0;
export function plusSoon(kind: Nudge, ms = 700) { if (!plusMay(kind)) return false; clearTimeout(nudgeT); nudgeT = setTimeout(() => plusNudge(kind), ms); return true; }

const seenIt = () => { S.settings.plusSeen = trialLeft() ? 'soon' : 'end'; save(); };
function setPlus(on: boolean, plan?: string) {
  const p: any = S.settings.plus || {};
  S.settings.plus = { ...(p.trial ? { trial: p.trial } : {}), on, plan: (plan || p.plan) === 'month' ? 'month' : 'year', since: on && !p.on ? dk() : p.since || dk(), at: Math.max(Date.now(), (+p.at || 0) + 1) };
  delete S.settings.plusFree; save();
}
/** Rangé à part de `plus`, sans toucher sa date : regarder la version gratuite ne doit jamais effacer un abonnement pris sur un autre appareil. S'abonner ou arrêter y met fin (setPlus) ; « Tout effacer » aussi. */
function setFree(free: boolean) { if (free) S.settings.plusFree = dk(); else delete S.settings.plusFree; save(); }
/** Accueil : l'essai se termine dans trois jours ou moins, dit une fois, fermé d'un geste, jamais quand ce n'est pas le moment ; sans prix. La fin, elle, a son écran (`plusNudge('end')`).
    Avant 18 ans, ou à un âge inconnu, l'écran de fin ne vient pas : une carte dit seulement ce qui change dans ses séances. */
export function trialCard(today = dk()) {
  const t = S.settings.plus?.trial, n = trialLeft(today), seen = S.settings.plusSeen; if (!t || paid() || freeFrom(today) || !S.onboarded || plusQuiet() || foodLow(today)) return '';
  const end = n === 0, kid = isMinor(profileOf()), card = (mood: string, b: string, p: string, see: boolean) => `<div class="card soft plus-end">${lumi(mood, 48)}<span class="grow"><b>${b}</b><small>${p}</small>
    <span class="pe-b">${see ? `<button class="tinted" data-action="plus-see" data-seen="1">${tr('Voir Stedy+')}</button>` : ''}<button class="plain" data-action="plus-seen">${tr('D\'accord')}</button></span></span></div>`;
  if (kid || (end && ageAsk())) return !end || seen === 'end' || daysBetween(t, today) > TRIAL_DAYS + 30 ? '' : card('happy', tr('Tes charges, c\'est toi qui les montes'), tr('Elles ne montent plus toutes seules. Tout ce que tu as fait reste.'), false);
  if (end || n > 3 || seen) return '';
  const d = coachDid(t, today).ups;
  return card('wink', `${tr('Stedy+ offert')}${tr(' :')} ${leftTxt(n)}`, `${d > 1 ? `${tr('Ce mois-ci, le coach a décidé {n} hausses pour toi.', { n: d })} ` : ''}${tr('Ensuite, tu repasses en gratuit : c\'est toi qui monteras tes charges. Rien ne s\'efface.')}`, true);
}

export const ACTIONS_PLUS: Record<string, (el: any) => any> = {
  'plus-open': () => openPlus((UI.plusFrom = '')),
  // « Tout voir », depuis la petite feuille, « Ton mois offert » ou « Ton mois avec Stedy+ » : la page entière, et la fonction demandée s'ouvrira quand même après
  'plus-all': () => stray() ? undefined : openPlus((UI.plusFrom || '') as PlusKey, after),
  // « Pas maintenant », « Continuer en gratuit », « C'est parti » : la feuille d'où l'on vient, sinon l'écran
  'plus-no': () => { if (stray()) return; after = null; buzz(6); const back = sheetBack(); if (back) back(); else closeSheet(); },
  // une ligne « Stedy+ » dans un écran (k : la fonction), ou l'annonce de fin d'essai (seen : elle ne revient pas)
  'plus-see': (el) => { if (el.dataset.seen) { seenIt(); render(); } openPlus((el.dataset.k || '') as PlusKey, ['unblock', 'kcal', 'level'].includes(el.dataset.k) ? () => {} : null); },   // activé d'ici : on retrouve l'écran, déjà redessiné
  'po-view': (el) => poView(el.dataset, true),   // l'aperçu de la page d'offre : Gratuit ou Stedy+, séance, repas ou progrès
  'po-tab': (el) => { buzz(6); poTab(el.dataset.v); },
  'plus-seen': () => { seenIt(); buzz(6); render(); },
  'plus-plan': (el) => {
    const v = el.dataset.v === 'month' ? 'month' : 'year', same = paid() ? S.settings.plus!.plan === v : UI.plusPlan === v; if (same) return;
    buzz(6); if (paid()) { setPlus(true, v); toast(tr(v === 'month' ? 'Formule au mois' : 'Formule à l\'année')); } UI.plusPlan = v;
    const b = $('#plus-plans'); if (b) { b.innerHTML = plans(v); (b.querySelector?.(`[data-v="${v}"]`) as any)?.focus?.({ preventScroll: true }); }
  },
  'plus-start': () => {
    if (paid() || stray()) return; const go = after, first = !S.settings.plus?.since, say = coachStart(); after = null;
    setPlus(true, UI.plusPlan); buzz(20); closeSheet(); if (!inSess()) render();
    say(go ? tr('Stedy+ est actif. Aucun paiement.') : '');   // et ce que le coach vient de faire monter, avec « Annuler » ; sans fonction demandée, l'écran qui s'ouvre le dit déjà
    if (go) { if (first) plusBurst(); setTimeout(go, 260); }   // la feuille se ferme d'abord : la fonction demandée s'ouvre toute seule
    else setTimeout(() => { openNow(); if (first) plusBurst(); }, 260);
  },
  // pendant les jours offerts : voir la version gratuite, puis revenir (et ouvrir la fonction demandée, s'il y en avait une)
  'plus-free': () => { if (!trialOn() || !trialLeft()) return; setFree(true); buzz(10); closeSheet(); if (!inSess()) render(); toast(tr('Version gratuite. Pour revenir : Profil › Stedy+'), () => { setFree(false); if (!inSess()) render(); }); },
  'plus-back': () => { if (!freeTry()) return; const go = after, say = coachStart(); after = null; setFree(false); buzz(10); closeSheet(); if (!inSess()) render(); say(`${tr('Stedy+ t\'est offert')}${tr(' :')} ${leftTxt()}.`); if (go) setTimeout(go, 260); },
  'plus-stop': () => openPlusStop(),
  'plus-stop-ok': () => { if (!trialLeft()) S.settings.plusSeen = 'end'; setPlus(false); UI.plusPlan = S.settings.plus.plan; buzz(10); closeSheet(); if (!inSess()) render(); toast(tr(trialOn() ? 'Stedy+ est arrêté. Il te reste tes jours offerts.' : 'Stedy+ est arrêté. Tout ce que tu as fait reste.'), () => { setPlus(true); if (!inSess()) render(); }); },
};
