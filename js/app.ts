// Point d'entrée : charge les modules dans le même ordre que les anciens <script> d'index.html.
// L'ordre compte : chaque module exécute son code de premier niveau à l'import.
import { boot } from './main.ts';
import './consts.ts';
import './mobdata.ts';   // v0.10.206 : mouvements et routines de mobilité
import './mealtext.ts';   // v0.10.223 : repas écrit en une phrase
import './content.ts';   // v0.10.222 : recettes, fiches et placements, chargés après l'ouverture
import './library.ts';   // v0.10.205 : suite du catalogue d'exercices
import './foods.ts';
import './rank.ts';
import './skins.ts';   // v0.10.326 : thèmes de couleurs
import { loadContent } from './content.ts';
import { loadEN } from './i18n.ts';
import { S, phoneLang, phoneLangFresh, spareBack, spareWaits } from './core.ts';
import './ui.ts';
import './gestes.ts';   // v0.10.292 : balayer, tirer une feuille
import './micro.ts';   // v0.10.403 : les petits mouvements
import './glide.ts';   // v0.10.292 : la pastille des barres à choix glisse
import './saisie.ts';   // v0.10.295 : saisie gardée, retour à la liste d'avant
import './home.ts';
import './ean.ts';   // v0.10.201 : code-barres sans BarcodeDetector (iPhone)
import './nutrition.ts';
import './foodobj.ts';   // v0.10.349 : images et tuiles des aliments
import './plate.ts';   // v0.10.350 : l'assiette en images
import './compose.ts';   // v0.10.350 : composer son repas
import './qty.ts';   // v0.10.352 : régler, retirer, déplacer sans changer d'écran
import './foodday.ts';   // v0.10.349 : l'écran Nutrition et ses feuilles
import './recipes.ts';
import './skills.ts';   // v0.10.230 : défis solo
import './circuits.ts';   // v0.10.213 : circuits guidés
import './outing.ts';   // v0.10.214 : sortie libre
import './news.ts';
import './learn.ts';
import './clubmeet.ts';   // v0.10.388 : rendez-vous d'un club
import './clublook.ts';   // v0.10.401 : icône et photo d'un club
import './defis.ts';   // v0.10.401 : les défis proposés
import './clubrecap.ts';   // v0.10.380 : bilan de la semaine d'un club
import './guest.ts';   // v0.10.380 : inviter, invité d'un jour
import './water.ts';   // v0.10.210
import './tools.ts';
import './session.ts';
import './cardio.ts';
import './gps.ts';   // v0.10.213
import './flow.ts';   // v0.10.206 : lecteur à blocs minutés
import './flowback.ts';   // v0.10.288 : circuit, mobilité ou défi laissé en route
import './mobility.ts';
import './cycle.ts';
import './feel.ts';
import './care.ts';
import './period.ts';
import './mama.ts';
import './stats.ts';
import './level.ts';
import './plan.ts';
import './demo.ts';
import './howto.ts';
import './progress.ts';
import './lifts.ts';   // v0.10.214 : objectifs de charge
import './foodlog.ts';   // v0.10.237 : ajouts à la suite, codes retenus, repas types, moyenne de la semaine
import './find.ts';   // v0.10.247 : chercher dans Stedy
import './exswap.ts';   // v0.10.377 : remplacer, ranger, retirer un exercice du programme
import './train.ts';   // v0.10.336 : Entraînement (programme, autre séance, exercices)
import './natif.ts';   // v0.10.382 : l'app installée sur le téléphone
import './platvif.ts';   // v0.10.359 : l'assiette de Nutrition en volume
import './objets.ts';   // v0.10.336 : objets 3D des séances
import './comeback.ts';   // v0.10.318 : au retour d'une pause, alléger est un choix
import './offapp.ts';   // v0.10.318 : « Séances sans l'app »
import './plus.ts';   // v0.10.311 : Stedy+
import './plusoffer.ts';   // v0.10.320 : les écrans de Stedy+
import './plusui.ts';   // v0.10.318 : ce qui montre la différence entre gratuit et Stedy+
import './made.ts';   // v0.10.311 : « Séance sur mesure » (Stedy+)
import './focus.ts';   // v0.10.318 : « Mes priorités », les règles
import './focusview.ts';   // v0.10.318 : « Mes priorités », l'écran
import './aisle.ts';   // v0.10.363 : les courses par rayon
import './dishes.ts';   // v0.10.363 : choisir ses plats, favoris
import './menu.ts';   // v0.10.311 : « Que manger maintenant ? » et menu de la semaine
import './aim.ts';   // v0.10.409 : poids visé et date, d'un appui
import './spend.ts';   // v0.10.311 : « Ta vraie dépense »
import './review.ts';   // v0.10.311 : bilan du mois et de l'année
import './compare.ts';   // v0.10.311 : photos avant / après
import './rhythm.ts';   // v0.10.282 : « Mon rythme »
import './away.ts';   // v0.10.241 : la même séance avec le matériel du jour
import './pace.ts';   // v0.10.239 : temps restant, finir plus vite, séance réduite
import './restbig.ts';   // v0.10.239 : repos en grand, voix pendant la muscu
import './demo3d.ts';   // v0.10.330 : mannequin 3D pendant la séance
import './sesswarm.ts';   // v0.10.333 : l'écran d'échauffement avant la séance
import './sessmove.ts';   // v0.10.331 : passages d'un écran à l'autre pendant la séance
import './sessheet.ts';   // v0.10.330 : options et liste des exercices
import './steps.ts';   // v0.10.238 : crans des machines
import './day.ts';   // v0.10.236 : séance ou repos aujourd'hui, bilan de la semaine
import './live.ts';   // v0.10.235 : dernière fois, reps, meilleure série, repos, comparaison
import './histedit.ts';   // v0.10.208 : séance passée, correction, note
import './share.ts';
import './qr.ts';
import './cardsLazy.ts';   // v0.10.1 : cards.ts ne se charge qu'au premier partage
import './feedlife.ts';
import './social.ts';
import './cloud.ts';
import './merge.ts';
import './sync.ts';
import './errors.ts';
import './clubs.ts';
import './friends.ts';
import './push.ts';   // v0.10.386 : prévenu hors de l'app (éteint)
import './amis.ts';
import './duo.ts';
import './moves.ts';
import './after.ts';
import './meet.ts';
import './public.ts';
import './profile.ts';
import './importcsv.ts';   // v0.10.32 : historique Strong ou Hevy
import './obplan.ts';
import './minetext.ts';   // v0.10.201 : présentation, programme déjà fait et exercices remplacés
import './proglib.ts';   // v0.10.207 : programmes tout prêts
import './theme.ts';   // v0.10.326
import './settings.ts';
import './fx.ts';
import './render.ts';

// v0.10.88 · première ouverture (rien d'enregistré sur ce téléphone) : la langue suit celle du téléphone,
// français si elle est en tête de ses langues, anglais sinon. Les données déjà là gardent leur langue ; on change
// dès le premier écran (choix Français / English) et dans Réglages.
if (S.settings && !S.settings.lang && !S.onboarded && phoneLangFresh()) S.settings.lang = phoneLang();
// v0.10.75 · dictionnaire anglais chargé à la demande : attendu avant le premier affichage si l'app est en anglais (pas de flash en français)
// v0.10.309 · mémoire pleine la dernière fois : ce qui a été gardé à part est repris avant le premier affichage
const open = () => { if (S.settings?.lang === 'en') loadEN().catch(() => {}).finally(boot); else boot(); };
if (spareWaits()) spareBack().finally(open); else open();
// v0.10.222 · les gros textes ensuite : le premier affichage ne les attend pas
setTimeout(() => loadContent().catch(() => {}), 300);
