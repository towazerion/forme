# Forme : coach de salle

Icône de l'app : Lumi en pixel art (32×32, 5 couleurs) sur un fond clair dépoli aux lueurs Aurore (`icons/app-*.png`, `icons/app-icon.svg`). Logo : « Ogive », le chevron du haut s'enroule en anneau de progression et le second monte dessous, en verre (`icons/icon.svg`, rendu Blender ; sert dans les partages et les écrans vides). Mascotte : « Lumi », un galet pêche aux grands yeux, qui guide le démarrage et félicite au bilan (modèle 3D temps réel `icons/lumi.bin` depuis `forme-refs/blender/mascotte.py`, et version dessinée `lumi()` dans `js/home.ts`). Les écrans vides et le bilan montrent aussi l'objet en verre 3D de la séance.

App web mobile installable (PWA) pour Android, sans dépendance ni serveur.
- Données : sur l'appareil (localStorage, clé `forme.v3`).
- Photos : dans IndexedDB (base `forme`).
- Partie sociale sans compte ni serveur : défis et comparaison entre amis par lien ou QR code (voir « Amis »).

## Principe
L'app dit quoi faire, l'utilisateur valide. Pendant l'entraînement, on ne saisit rien, sauf la charge d'un exercice jamais fait.

### Accueil
- La prochaine séance, repliée : nom, durée estimée, muscles travaillés, « Démarrer » et « Autre séance » côte à côte. Un geste la déplie pour voir tous les exercices (l'app s'en souvient). Son objet en verre 3D (haltère pour pousser, kettlebell pour tirer, disque pour les jambes) se tourne du doigt.
- La série (streak), en semaines : une semaine compte quand les séances prévues sont faites (la semaine en cours dès qu'elle est complète). La semaine joker et les pauses du rang la gardent. Paliers fêtés à 2, 4, 8, 12, 26 et 52 semaines.
- Une carte « Aujourd'hui » : la série en vedette (flamme, semaines d'affilée) et la pastille du rang (ouvre l'écran Rang), les 3 choses du jour en anneaux (séance, calories, pesée ; chacun ouvre son action), puis la semaine en points.
- En bas, le poids vers l'objectif (« dans les temps » ou retard) ; un geste ouvre Progrès › Corps.
- Un rappel de sauvegarde si la dernière date de plus de 14 jours.

### Nutrition (onglet séparé)
- Les repas du jour : anneau de calories, reste à manger, protéines, glucides et lipides. Dans la même carte : noter sa journée sans tout détailler (Atteint, Presque, Non) et les idées de collations, qui s'ouvrent dans une feuille du bas. « Ajouter un repas » propose tes repas fréquents, une liste d'aliments et plats courants et les collations ; on peut aussi saisir un repas perso.
- La recherche (sans accents : « pates » trouve « Pâtes ») fouille aussi la table officielle **Ciqual 2025** de l'Anses, intégrée à l'app (`js/foods.ts` et `js/ciqual.ts`, marche hors ligne ; la grande table ne se charge qu'à la première recherche) : 171 aliments courants avec un nom court et une portion habituelle, puis les ~3 100 autres aliments de la table (pour 100 g). Source : Anses, Table de composition nutritionnelle des aliments Ciqual 2025, licence ouverte Etalab (https://ciqual.anses.fr). Quelques produits absents de la table (whey, caséine, gainer, skyr, barre protéinée…) gardent des valeurs moyennes du commerce.
- Chaque aliment se règle en portions (½, 1, 1½…) ; ceux qui se pèsent (riz, pâtes, viande, produits scannés…) se règlent aussi en grammes : ± 10 g, des raccourcis (100, 200, 300 g…) ou la quantité tapée au clavier. Les calories s'affichent en direct. Toucher un repas du jour permet de corriger sa quantité ou de le supprimer.
- « Créer un repas perso » ouvre un petit formulaire (le nom reprend la recherche en cours). Un repas perso peut recevoir son poids, pour le régler ensuite en grammes.
- Les repas du jour tiennent chacun sur une ligne (nom, protéines, calories) ; on touche la ligne pour corriger ou supprimer.
- « Comme hier » refait en un geste le même repas qu'hier au même moment.
- Scanner un code-barres (icône à côté de la recherche) : calories et protéines viennent d'Open Food Facts (seul le code-barres est envoyé). Le code n'est accepté que si sa clé de contrôle est bonne et qu'il est lu deux fois de suite. En secours : « Prendre le code en photo » (plus net) ou taper les chiffres.
- Les flèches en haut (ou une case du calendrier) permettent de compléter un jour passé ; la pesée propose aussi Hier et Avant-hier.
- **Sport en plus du programme** (bouton « Sport », à côté de « Ajouter un repas ») : foot, course, vélo, natation, randonnée… On choisit le sport, la durée (raccourcis de 15 min à 2 h) et l'intensité (tranquille, normal, intense) ; l'app estime la dépense nette, (MET − 1) × poids × durée, avec les MET du Compendium des activités physiques. On peut aussi taper le chiffre de sa montre. Cette dépense s'ajoute à l'objectif de calories **de ce jour-là seulement** (anneau, « reste à manger », accueil, statut atteint/presque). Données dans `S.activities`.
- Les repas suffisent : à 100 % de l'objectif du jour, le jour compte « atteint » (85 % = presque).
- Ou le bilan rapide en un geste (Atteint / Presque / Non), qui prime sur les repas.
- 4 idées de collations caloriques par jour, mises en avant quand le jour est noté « Presque » ou « Non ».
- Une seule carte de suivi : le calendrier des 4 dernières semaines, avec le score des 7 derniers jours.
- Un conseil automatique :
  - sous la courbe 2 semaines malgré les calories → +200 kcal ;
  - calories rarement atteintes → viser la régularité ;
  - prise trop rapide → −150 kcal.
  On ne propose pas de changer l'objectif plus d'une fois toutes les 2 semaines.

### Séance
- Première fois sur un exercice avec charge : l'app suggère une charge de départ prudente (fraction du poids de corps selon le mouvement, le matériel et le niveau ; haltères : par main), à ajuster. Les exercices au poids du corps n'en demandent pas.
- Un exercice à la fois. En haut, ce qui sert à chaque série : l'objectif, le gros bouton, les issues. Échauffement, disques, « la dernière fois » et « remplacer » sont dans une ligne « Détails » qui les résume (l'échauffement restant s'affiche en orange). Les issues sont écrites en toutes lettres : « Tout fait », « Trop facile », « Raté », « Passer ».
- « Série n terminée » lance le repos. « Annuler la dernière série » corrige un appui de trop.
- Changer la charge en pleine séance : toucher la charge ouvre le réglage. « − » et « + » avancent du cran choisi (0,5 · 1 · 2,5 · 5 kg ; 1 · 2,5 · 5 · 10 lb), et toucher le chiffre permet de taper la valeur exacte (27,5 ou 31,3). Une valeur hors limites est ramenée dans les bornes, avec un message.
- Minuteur de repos : un fil de progression, « −15 » et « +15 » secondes, « Passer » ; bip et vibration sur les 3 dernières secondes.
- Échauffement calculé avant le 1er exercice lourd et le 1er exercice de chaque gros muscle (2 à 3 séries légères à cocher, hors progression).
- Disques : pour un exercice à la barre ou une machine à disques, l'app dessine les disques à mettre de chaque côté. Le type de charge se règle avec « disques » sous la charge (deviné d'après le nom sinon).
- À la fin : confettis, durée, séries, tonnage soulevé, points, records et gains de force mis en avant. « Partager » et « Terminer » restent en bas de l'écran pendant qu'on fait défiler le bilan.
- L'écran reste allumé (Wake Lock).
- Une notification optionnelle signale la fin du repos quand l'app est en arrière-plan.

### Mode avancé (v0.9.35)
Un interrupteur dans Profil › Réglages › Général (allumé d'office si l'on choisit « Confirmé » au démarrage). Les débutants gardent l'app simple ; les pratiquants avancés ont plus de liberté :
- **Séance libre** : dans « Autre séance ». Elle démarre vide, on ajoute les exercices au fil de l'eau (catalogue ou exercice perso). Charges et progression sont reprises pour un exercice déjà fait. À la fin, « Garder cette séance » l'ajoute au programme avec ses exercices et ses séries.
- **Retouches pendant n'importe quelle séance** : « Ajouter un exercice » sous la liste ; dans « Détails » de l'exercice ouvert : une série de plus ou de moins, monter ou descendre l'exercice, le retirer (tant qu'aucune série n'est faite). Un exercice ajouté garde sa progression pour la fois suivante (`S.library`).
- **Séries notées une à une (v0.9.36)** : chaque « Série terminée » note la série à l'objectif (reps et charge) ; une pastille par série, touchée pour corriger les reps, la charge et, si on veut, les reps en réserve (RIR 0 à 4+). « Tout fait » complète les séries restantes et lit le résultat dans les séries : toutes à l'objectif = réussi, une en dessous = raté (reps de la plus dure), toutes au-dessus = facile. Tonnage et force estimée utilisent les vraies séries ; l'historique les montre.
- **Progression au choix (v0.9.37)** : par exercice, dans l'éditeur de séance : Auto (double progression, par défaut), Linéaire (+1 palier à chaque réussite, mêmes reps ; deux échecs allègent toujours), Manuelle (l'app ne change rien).
- **Semaine de décharge (v0.9.37)** : après 5 semaines pleines d'affilée avec de la muscu, l'accueil propose une semaine légère (7 jours : une série de moins, charges à 90 %). Les charges d'avant sont gardées pour la suite ; « Plus tard » repousse d'une semaine, « Arrêter » met fin à la décharge. La reprise après une coupure passe avant.
- **Techniques avancées (v0.9.38)** : par exercice, dans l'éditeur. *Max* (dernière série au max de reps : 2 de plus que l'objectif ou davantage = facile, la progression saute une étape) ; *Drop set* (après la dernière série, enchaîner à 80 % jusqu'à l'échec : rappel affiché) ; *Top set* (série 1 lourde, les autres à 90 %, la progression suit la série lourde) ; *Superset avec le suivant* (les deux exercices s'enchaînent sans repos, le repos vient après la paire). Une ligne d'aide bleue dit quoi faire à chaque série. Sans mode avancé, ces réglages sont ignorés.
- **Réglages de machine (v0.9.39, pour tous)** : dans « Détails » d'un exercice, « Noter mes réglages » (siège, dossier, prise, poulie… en raccourcis). Ils s'affichent sous le nom de l'exercice à chaque séance (`S.exMemo`, par nom d'exercice, synchronisé).
- **Lest et assistance (v0.9.39)** : un exercice au poids du corps peut recevoir une charge : positive = lest (ceinture, gilet), négative = assistance (machine, élastique). La progression ajoute du lest ou retire de l'assistance ; deux échecs remettent un peu d'assistance. Pas de tonnage ni de force estimée en négatif. La machine « Tractions assistées » passe sur ce modèle (ses anciennes charges deviennent de l'assistance : avant, la progression augmentait l'aide).
- **Fiche d'un exercice (v0.9.40, pour tous)** : bouton « Fiche » en haut de l'exercice en séance, records de Progrès › Muscles, éditeur de séance. Elle réunit les réglages de machine, la force estimée, la charge réussie la plus lourde, les **records par reps** (meilleure charge tenue pour au moins 1, 3, 5, 8, 10, 12, 15 reps ; un repère dominé par un plus haut à la même charge n'est pas répété), la courbe et les 8 dernières fois.
- **Progression guidée par l'effort (v0.9.41)** : après chaque série notée, une rangée « il t'en restait combien ? » (0 à 4+) se répond d'un appui. 0 à la dernière série = « à la limite » : on consolide (charge et reps gardées). 3 ou plus à toutes les séries = de la marge : +2 reps au lieu de +1 (linéaire : +2 paliers). Sans reps en réserve notées, rien ne change.
- **Un côté à la fois (v0.9.41)** : reconnu par le nom (un bras, une jambe, bulgare…) ou réglé dans l'éditeur. Chaque série note gauche et droite (corrigeables), le tonnage compte les deux côtés, la fiche et la séance signalent le côté le plus faible quand l'écart dépasse ~6 % sur les dernières séries.
- **Objectifs par muscle (v0.9.42)** : dans Progrès › Muscles, un trait montre les séries que le programme prévoit par semaine (chaque séance de la rotation revient séances par semaine ÷ séances de la rotation fois). Toucher un muscle ouvre son objectif : Priorité (fourchette ×1,3), Normal, Entretien (la moitié du minimum au minimum), et ses exercices du programme avec ± une série, pour corriger d'un geste un manque ou un excès.
- **Circuits et repos-pause (v0.9.42)** : « Enchaîner avec le suivant » se cumule : 2 exercices = superset, 3 ou plus = circuit. On passe à l'exercice suivant du tour sans repos ; le repos vient à la fin du tour, puis retour au premier qui a encore des séries. Technique *Repos-pause* : après la dernière série, un minuteur de 15 s pour encore quelques reps, deux fois.
- **Livres et mes disques (v0.9.43)** : Profil › Réglages › Général › *Unité des charges* kg ou lb. Changer d'unité convertit une fois programme, historique et paliers (5 lb ↔ 2,5 kg) ; le poids du corps et la nutrition restent en kg, le tonnage partagé avec les amis reste calculé en kg. *Mes disques et ma barre* : on décoche les disques qu'on n'a pas et on choisit sa barre (20/15/10 kg ou 45/35/25 lb) ; l'app calcule le chargement avec le moins de disques possible, et en séance, si la charge prévue n'est pas faisable, propose d'un geste les deux charges faisables les plus proches. Le développé couché, le squat et les autres exercices à la barre du catalogue sont reconnus même sans « barre » dans le nom.
- **Ménager une zone, suivre une maladie (v0.9.44)** : depuis « Pas au top aujourd'hui ? › Malade ou blessé ? ». *Ménager une zone* : on touche l'épaule, le coude, le poignet, le bas du dos, la hanche, le genou ou la cheville sur la silhouette, et on choisit la durée (1, 2, 4 semaines ou sans date). Un aperçu montre l'effet sur le programme ; pendant ce temps, chaque séance remplace les exercices qui sollicitent fort la zone (même muscle, matériel disponible), retire ceux qui n'ont pas d'équivalent, et garde les autres avec le repère « gêne jusqu'à 3 sur 10 ». *Malade* : « au-dessus du cou » (séance douce proposée) ou « fièvre, courbatures, toux, ventre » (repos) ; le rang se met en pause tout seul, l'app invite à consulter si ça dure (5 ou 10 jours), et « Je vais mieux » donne 2 séances allégées (une série de moins, charges à 90 %, progression en pause). Ces données restent sur le téléphone (jamais synchronisées ni partagées).
- **Cycle de progression (v0.9.45, mode avancé)** : Profil › Programme › *Cycle de progression*, 8 semaines (Volume puis Force) ou 12 (Volume, Force puis Pic), chaque bloc de 3 semaines suivi d'une semaine de décharge. Sur les exercices de base, les reps suivent le bloc et la charge vient de la force estimée des 4 dernières semaines, reps en réserve comprises (3, 2 puis 1 en réserve au fil du bloc), bornée entre 75 et 115 % de la charge habituelle ; l'isolation garde sa progression. La charge du programme suit la force (2 paliers au plus par séance). À la fin, un bilan compare la force au début et à la fin. Hors cycle, la semaine de décharge est aussi proposée quand 3 exercices stagnent depuis 4 séances (après 3 semaines d'entraînement).
- **Passe de bugs (v0.9.46)** : parcours complet sur une installation neuve (présentation, première séance, repas, onglets) sans erreur. Corrigé : l'app rouverte après minuit (restée en arrière-plan) se redessine pour le nouveau jour ; une séance oubliée ouverte jusqu'au lendemain le dit en tête de séance, compte pour son jour, et sa durée est estimée au lieu d'afficher des heures (y compris dans le fil des amis).
- **Mode avancé coupé (v0.9.47)** : les réglages faits en mode avancé restent enregistrés mais se mettent en veille. La progression linéaire ou manuelle d'un exercice et la priorité d'un muscle ne s'appliquent plus en cachette (progression automatique, fourchette normale) ; tout revient en rallumant le mode avancé.
- **Onglet Amis plus lisible (v0.9.48)** : en haut du Fil, une carte « Ta semaine » résume ta place au classement, tes séries à deux et ton duel (le détail s'ouvre d'un geste). Tes amis s'affichent en ronds : vert s'ils se sont entraînés aujourd'hui, flamme de votre série, en orange quand ils décrochent ; « Motiver » est dans leur fiche. Les cartes de séance sont plus courtes (chiffres sur une ligne, réactions en icônes). Défis passe avant Clubs, avec une pastille quand un défi t'attend, et se range en « En cours », « À rejoindre », « Lancer un défi » et « Partager ».
- **Fil public préparé (v0.9.49, coupé)** : le serveur et l'app savent gérer un profil public (18 ans et plus, sur choix, avec un nom public), les abonnements sans accord, Découvrir et Abonnements sous le Fil, la visibilité « Public » d'une séance, les réactions et commentaires d'inconnus (que l'on peut couper). Un filtre de mots refuse les commentaires grossiers, entre amis aussi. Tout reste invisible tant que `CLOUD.publicFeed` est faux (ouverture après les stores). Au passage, la photo d'une séance n'est plus lisible que par qui voit la séance (une séance passée en « Moi » garde sa photo pour soi).
- **Fil public prêt à ouvrir (v0.9.50, toujours coupé)** : fiche d'un profil public (abonnés, régularité, séances publiques du mois, Signaler, Bloquer), liste de mes abonnés et abonnements (retirer un abonné), signalements précis (commentaire, séance, profil), écran de modération pour l'équipe de Forme (classer, supprimer, retirer du public, suspendre 30 jours), commentaire caché après 3 signalements, photos des séances publiques chargées seulement sur « Voir la photo ». Nouvelle page `conditions.html` (conditions d'utilisation), confidentialité mise à jour. Les signalements (y compris ceux des commentaires entre amis) passent déjà par le nouveau circuit.
- **Fil public ouvert (v0.9.51)** : `CLOUD.publicFeed = true`. Essayé avant sur la vraie base à deux comptes (profil public, séance publique, Découvrir, Abonnements, fiche, commentaire, réaction, mot interdit refusé, signalement, modération, abonnés), dans une transaction annulée : rien n'est resté. Pour le refermer : remettre `publicFeed` à `false` (tout disparaît de l'app, les données restent).
- **Miniatures et suivre un ami (v0.9.52)** : une photo de séance part aussi en miniature (~600 px, ~50 Ko, `<u>_t.jpg`, mêmes règles de lecture). Le fil public montre la miniature ; un toucher charge la photo entière. Les anciennes photos sans miniature gardent un bouton « Voir la photo ». La fiche d'un ami avec un profil public montre son @nom et « Suivre ».
- **Profil enrichi (v0.9.53)** : photo de profil (carré de 256 px, ~20 Ko, espace `avatars`, `<id>/a.jpg`), ou Lumi, ou l'initiale ; bio de 140 caractères (même filtre de mots que les commentaires) ; « Montrer mon objectif » (coupé par défaut) ; vitrine de 3 badges gagnés, sans les badges de tonnage ; « Membre depuis », « Amis depuis ». Un seul nom : celui du profil, qui est aussi le pseudo du compte (`set_profile_card`). La photo se voit partout où l'initiale se voyait (fil, bande Tes amis, clubs, commentaires, en haut à droite) ; « Aperçu » montre la fiche telle que les amis la voient. Lisible par ceux qui voient déjà le profil, et par les adultes si le profil est public ; signalable depuis la fiche d'un ami ; la modération voit et peut retirer photo et bio (`js/profile.ts`).
- **Recadrer la photo de profil (v0.9.54)** : une photo choisie s'ouvre d'abord dans « Recadrer » : on la fait glisser, on zoome (pincer, curseur ou molette, jusqu'à × 4) dans un rond ; l'image couvre toujours tout le cadre. Seul le carré choisi (256 px) part sur le compte.
- **Niveau de force (v0.9.55)** : le rang d'engagement laisse la place à un niveau de force, avec les mêmes emblèmes (Bronze, Argent, Or, Platine, Diamant, Élite). Cinq familles de mouvements (jambes, hanches et dos, poussée, épaules, tirage) : la meilleure série de chacune est ramenée à un équivalent barre (machines, haltères et poids du corps compris) et comparée à des repères selon le poids, l'âge et le sexe ; le niveau est celui de la majorité des familles et ne redescend jamais. Qui le voit : personne, les amis ou tout le monde (adultes), demandé une fois, rien de coché d'avance ; seul le nom du niveau part, jamais le poids ni les charges. La régularité reste suivie par la série de semaines (et sa pause, dans Progrès › Activité). L'ancien rang devient un badge (`js/level.ts`).
- **Niveau sur 6 mois (v0.9.56)** : le niveau de force ne compte plus que les séries des 6 derniers mois, sans compter les semaines de pause, de maladie, de grossesse ni les 12 semaines après la naissance ; il peut donc redescendre si la force n'est pas retrouvée. Chaque série est comparée au poids du corps du jour où elle a été faite. Trois semaines avant une baisse, l'écran du niveau et la carte de Progrès › Muscles disent quelle série refaire et avant quand ; le meilleur niveau atteint reste affiché. La pause de la série n'a plus de bouton dans Progrès › Régularité : elle se met depuis « Pas au top aujourd'hui ? › Malade ou blessé », et seule une ligne « Reprendre » s'affiche pendant une pause.
- **Pause limitée, niveau sur 3 mois (v0.9.57)** : la pause de la série s'arrête à la première séance qui suit et ne dépasse pas 4 semaines sur 12 mois en tout (une maladie déclarée compte dedans) ; le joker d'une semaine par mois reste. Plus de pause automatique pendant une grossesse ou après la naissance : la série suit les mêmes règles, mais l'accueil remplace « Encore N séances cette semaine » par « À ton rythme ». Le niveau de force compte désormais les 3 derniers mois (alerte 2 semaines avant une baisse) ; pendant une grossesse ou après la naissance il est calculé normalement, sans aucune alerte de baisse.
- **Programme selon l'âge et la corpulence, passage de niveau automatique, bilan unique (v0.9.58)** : avant 16 ans, exercices les plus simples, 10 répétitions au moins avec une charge et charges de départ plus légères ; à 16-17 ans, jamais au-delà d'intermédiaire ni de séries de 4 ; à partir de 65 ans, un exercice d'équilibre dans chaque séance (sur une jambe, marche talon-pointe), 3 séries au plus et 30 s de repos en plus ; à 75 ans, les variantes les plus simples ; avec un IMC de 30 ou plus, pas de sauts ni d'appuis durs pour les articulations, et le poids du corps en version accessible (charges de départ calculées sur un IMC de 27 au plus). Débutant → Intermédiaire (6 mois, 20 semaines entraînées, 6 des 8 dernières, niveau de force Argent) et Intermédiaire → Confirmé (2 ans, 70 semaines, Or) se font tout seuls à la fin d'une séance, jamais moins de 8 semaines après un changement de niveau ni avant 18 ans pour Confirmé ; le programme est reconstruit avec les charges gardées, ou seulement ses séries ajustées s'il a été retouché ; l'avancée est visible dans Profil › Mon plan. Dans Progrès › Activité, « Cette semaine » et le mois forment une seule carte « Bilan » avec un choix Semaine / Mois. Corrections après relecture complète : charge NaN d'un exercice remplacé pendant un cycle ; poids du corps limité à 30 reps (puis la variante plus dure) et reps qui ne baissent plus quand la fourchette monte ; allègement jamais sous la barre vide et toujours d'un vrai palier ; un RIR 0 ne bloque plus la progression qu'une séance ; la charge de reprise ne reste plus dans le programme ; « Refaire mon programme » remet les reps dans la nouvelle fourchette ; plus de Nordic curl pour les débutants ; séances qui tiennent dans le temps choisi ; force à 6-8 reps pour débutants et haltères ; corde à sauter remplacée par la marche si les articulations sont à ménager ; calories conseillées qui ne partent plus dans le mauvais sens une fois l'objectif dépassé ; grossesse sans date : jamais de déficit ; badges de série gardés ; pause comptée en semaines entières ; « Repos ou marche douce » enregistre ce qui est affiché ; graphique de poids qui ne plante plus ; tractions assistées hors « Depuis le début » ; tuile poids verte selon l'objectif ; compteur de la semaine aligné sur la série.
- **Confirmé dès 16 ans, corps entier à 3 jours, sans aucun matériel (v0.9.59)** : à 16-17 ans, le passage automatique à Confirmé est possible et le niveau choisi compte (les reps restent au moins à 8 avec une charge) ; à 3 séances par semaine, intermédiaires et confirmés ont aussi un programme corps entier (chaque muscle 3 fois par semaine) ; nouveau choix « Sans aucun matériel » avec des tirages à la serviette (rowing à une porte, tirage allongé, Y-T-W, curl) pour ne plus dépendre d'un élastique ; les tractions assistées partent d'une vraie assistance (selon le poids, le niveau, le sexe et l'âge), qui diminue avec les progrès, puis les vraies tractions sont proposées ; les aliments à 0 kcal (eau, thé) s'ajoutent.
- **16-17 ans confirmés comme des adultes (v0.9.60)** : à 16-17 ans en niveau Confirmé, plus de minimum de 8 reps ni de séries de force allongées ; la précaution reste pour les débutants et intermédiaires de cet âge, et pour les moins de 16 ans.
- **Objectif de poids jamais coincé (v0.9.61)** : quand la durée raccourcie fait passer l'objectif au-delà de la limite de calories, le bouton qui revient vers le poids actuel reste actif ; seul celui qui s'en éloigne est bloqué.
- **Repartir de zéro sans gêner ses amis (v0.9.62)** : « Effacer » (Profil › Données) garde le compte, le profil, les amis et les clubs, fait quitter les défis en cours (le score n'y retombe plus à zéro pour les autres, et les défis de club ne réinscrivent pas d'office), et demande s'il faut aussi effacer les anciennes publications du fil, photos comprises ; le message de confirmation dit ce qui reste en ligne.
- **« Ta semaine » compacte (v0.9.63)** : dans le fil des amis, le classement, les séries à deux et le duel tiennent sur une rangée de tuiles au lieu de trois lignes ; un geste ouvre toujours le détail.
- **« Ta semaine » dans Défis (v0.9.64)** : le classement et les séries à deux retrouvent leurs lignes lisibles, en haut de l'onglet Défis (le duel y est déjà en grand) ; le Fil commence par tes amis et n'affiche qu'une alerte quand une série à deux est en danger.
- **Tri du fil sous son titre (v0.9.65)** : Amis, Abonnements et Découvrir sont rangés sous « Fil », qu'ils trient.
- **Espacements et petits écrans (v0.9.66)** : l'étape « Ton plan » de l'accueil n'est plus coupée à droite et le texte d'une séance ne passe plus sous ses icônes ; grilles (boutons, badges) qui tiennent jusqu'à 320 px ; titres de groupe, Retour/Fermer et marges du bas des cartes harmonisés ; les blocs qui se déplient (Mon plan, Mon programme, badges, réglages, détails d'un exercice, Voir plus…) s'ouvrent avec une micro-animation, sans la rejouer à chaque geste.

### Cardio (`js/cardio.ts`)
Marche, course à pied, vélo, vélo elliptique, rameur et corde à sauter, guidés comme la muscu.
- **Paliers** : chaque séance suit un parcours (`TRACKS`) de paliers, échauffement et retour au calme compris. Un palier est soit continu (« 20 min de marche rapide »), soit fractionné (« 8 × (1 min course rapide + 1 min trot) »). « Course à pied » pour un débutant suit un programme de zéro à 30 min de course (14 paliers). Les séances du même parcours partagent leur progression.
- **Effort** : trois niveaux jugés au test de la parole (tranquille : phrases complètes ; soutenu : phrases courtes ; intense : quelques mots). Pas de fractionné pour « je reprends à zéro », ni après 60 ans (sauf la marche).
- **Progression** : à la fin, « Facile » monte d'un palier, « Bien » monte après le 2e « Bien », « Trop dur » ou une séance arrêtée avant la fin fait refaire le palier ; deux échecs de suite redescendent d'un palier. Le temps par séance du profil plafonne la durée. On peut changer d'activité, de type (endurance ou fractionné) ou de palier dans Profil › la séance.
- **Pendant la séance** : un anneau compte le bloc en cours avec sa couleur d'effort, la frise montre toute la séance, « Pause » et « Bloc suivant ». Bip et vibration sur les 3 dernières secondes, une voix annonce chaque bloc (réglable : Profil › « Voix pendant le cardio »). Quitter propose « Terminer maintenant » (ce qui est fait est gardé) ou « Abandonner ». Distance facultative à la fin (allure calculée).
- **Calories** : MET de l'activité selon l'effort, nettes du repos ; elles comptent déjà dans l'objectif du jour.
- **Récupération** : une séance qui porte (course, corde, marche…) fatigue les jambes 24 h (36 h avec du fractionné intense), ce que l'accueil et le choix de séance prennent en compte.
- **Cœur en forme** (Progrès › Activité) : minutes d'effort sur 7 jours face au repère de l'OMS de 150 min (une minute intense compte double), avec le palier de chaque parcours.

### Cycle menstruel (`js/cycle.ts`)
Proposé au démarrage si « Femme » (règles naturelles, contraception hormonale, ménopause, ou plus tard), et pour tout le monde dans Profil › Réglages › Cycle menstruel.

**Le parti pris, d'après les études** : pas de programme calé sur la phase (« cycle syncing »). Les méta-analyses ne trouvent pas d'effet fiable de la phase sur la force ni sur ses progrès, et conseillent d'adapter à chaque femme (McNulty 2020, Colenso-Semple 2023). Forme adapte donc au **ressenti du jour** et met en avant ce qui est solide.
- **Suivi** : « Règles aujourd'hui » / « Fin des règles » en un geste sur l'accueil ; ressenti du jour (énergie 1 à 5, saignements, 10 symptômes). Cycle habituel = médiane des 6 derniers cycles (le réglage sert tant que moins de 2 cycles sont notés). Phases estimées : règles, folliculaire, ovulation (≈ 13 jours avant les règles suivantes ; phase lutéale de 12,4 ± 2,4 j, Bull 2019), lutéale, avant les règles, retard. Toujours présentées comme des **estimations** : ni contraception ni outil de fertilité.
- **Séance** : jour difficile noté (énergie ≤ 2, douleur qui arrête, ou 2 symptômes physiques) → « Version douce » sur l'accueil : une série de moins par exercice, charges et reps gardées. Un jour avec des symptômes, un échec ne compte pas pour l'allègement (on retente sans baisser).
- **Assiette** (carte dans Nutrition) : fer pendant les règles (repère Anses 11 mg/j, 16 mg si règles abondantes ; vitamine C avec le fer végétal), faim d'avant les règles expliquée (≈ +170 kcal/j en moyenne, Tucker 2025) sans changer l'objectif, calcium contre les symptômes prémenstruels (1 200 mg/j, Thys-Jacobs 1998), conseils contre les crampes (activité : Cochrane 2019 ; gingembre : petit effet). Aliments repères et quantités par portion : table Ciqual 2025 (`CY_FOODS`, codes Ciqual en commentaire).
- **Balance** : pendant la rétention d'eau (avant et au début des règles, pic le 1er jour : White 2011), Forme ne propose pas de baisser les calories, et le dit dans Progrès › Corps.
- **Signaux de santé** (invitation à consulter, jamais un diagnostic) : plus de règles depuis 3 mois (et alors plus aucun déficit proposé : REDs, consensus CIO 2023), retard de plus de 7 jours, cycles hors 24-38 j (21-45 j chez les ados, FIGO / ACOG), cycles irréguliers au-delà de 7 à 9 jours d'écart, règles de plus de 8 jours, règles abondantes ou douleurs fortes répétées, moral très bas avant les règles (TDPM).
- **Contraception hormonale** : pas de phases (effet sur la performance minime, Elliott-Sale 2020) ; saignements et ressenti seulement. **Ménopause** : conseils muscu lourde et impacts pour les os (LIFTMOR), protéines ≥ 1,2 g/kg, calcium.
- **« Comprendre mon cycle »** : ce que disent les études, idées reçues, et la liste des sources.
- **Confidentialité** : données de santé dans `S.cycle`, sur le téléphone seulement ; jamais dans les liens, images, résumé ni mode en ligne (testé). « Effacer les données du cycle » dans les réglages.

### Grossesse et après l'accouchement (`js/mama.ts`)
Deux modes du suivi du cycle : « Enceinte » (terme prévu) et « Après l'accouchement » (date, césarienne, allaitement, feu vert de la consultation postnatale). Proposés au démarrage (« Enceinte », « Jeune maman ») et dans Profil › Réglages › Cycle menstruel.
- **Grossesse** : semaines d'aménorrhée et trimestre sur l'accueil, conseil du trimestre, rappel de l'accord médical (contre-indications de la recommandation canadienne 2019 dans « Quand arrêter »). Le programme continue : **la charge ne monte plus** (les répétitions peuvent encore monter), et un conseil s'affiche sur les exercices à adapter : sur le dos dès le 2e trimestre (OMS 2020), abdos en flexion et sauts dès 14 SA, à plat ventre, charges lourdes (pas d'apnée). Rappel « tu dois pouvoir parler, pas chanter » et lien « Quand arrêter » à chaque séance (signes ACOG / canadiens).
- **Calories** : jamais de déficit ; besoins d'avant la grossesse + 0, 340, 452 kcal/j selon le trimestre (IOM ; EFSA : +70, +260, +500). Prise de poids comparée aux repères IOM 2009 selon l'IMC d'avant (carte poids de l'accueil, Progrès › Corps), sans objectif de poids ; un écart renvoie vers la sage-femme, jamais vers un régime.
- **Assiette** : acide folique (1er trimestre), aliments à éviter (liste Santé publique France : listériose, toxoplasmose, salmonelle), poisson et mercure (Anses), iode, café, « deux fois mieux, pas deux fois plus ».
- **Après l'accouchement** : 3 étapes : récupération (avant 6 semaines ou sans feu vert : marche, respiration, périnée, charges gardées), reprise en douceur (6 à 12 semaines : une série de moins, 1re séance à 70 % des charges d'avant puis progression normale), retour aux impacts (≥ 12 semaines, sans fuites, pesanteur ni douleur : Goom, Donnelly, Brockwell 2019). Allaitement : +330 kcal/j (+400 après 6 mois, IOM), perte de poids lente seulement (−300 kcal après 8 semaines si l'objectif est la sèche ; ~0,5 kg/semaine : Lovelady 2000). Signes pour consulter, moral (baby blues, dépression post-partum, 3114).
- **Périnée** : fiche guidée et case « fait aujourd'hui » (Cochrane 2020 : fuites de fin de grossesse divisées par ~2,5). La rééducation après l'accouchement n'est pas systématique en France (HAS) : Forme renvoie vers la sage-femme en cas de symptômes.
- **Ressenti** : symptômes propres (nausées, bassin, jambes lourdes, fuites, cicatrice…) ; un signe grave (saignements, perte de liquide, contractions, vue trouble, mollet gonflé, fièvre) affiche « arrête le sport et appelle ».
- Données dans `S.cycle.preg` / `S.cycle.post` / `S.cycle.pf`, jamais partagées (testé).

### Catalogue d'exercices (`CATALOG`, `js/core.ts`)
Une centaine d'exercices classés par muscle, chacun avec sa fourchette de reps, son palier, son matériel (machine ou poulie, barre, haltères, poids du corps, agrès de salle, élastique) et son schéma de mouvement (pousser/tirer horizontal ou vertical, squat, charnière, fente, isolation, gainage, mollets). Les exercices sans charge (pompes, tractions, gainage, élastiques) sont marqués `bw` : pas de charge à choisir, et la fourchette de reps monte de 2 quand on dépasse le haut (gainages : +10 s).

### Remplacer un exercice
Machine prise ou absente : le bouton « Remplacer » propose des équivalents du même groupe musculaire (catalogue `CATALOG`). Deux portées possibles :
- **aujourd'hui seulement** : la progression de l'exercice de remplacement est gardée dans `S.library` pour la fois suivante ;
- **pour toutes les séances** : l'exercice est remplacé dans le programme.

### Stagnation
Un exercice stagne quand il n'a battu aucune meilleure performance (charge × (1 + reps/30)) sur ses 4 dernières séances.
- **En séance**, un encadré propose : alléger d'environ 10 % et repartir, changer d'exercice, ou continuer.
- **Dans Progrès**, une carte « À surveiller » liste les exercices concernés.

### Démarrage guidé (`js/main.ts`, `js/plan.ts`)
Au premier lancement, Lumi pose six questions et construit tout : objectif (prendre du muscle, perdre du gras, rester en forme, gagner en force), toi (prénom, sexe, âge, taille, poids ; seul le poids est obligatoire), niveau (débutant, intermédiaire, confirmé), matériel (salle, maison avec haltères et élastiques, poids du corps), cardio (pas de cardio, en complément avec 1 ou 2 séances par semaine, ou surtout du cardio avec un peu de renforcement ; l'activité ; la forme en cardio), rythme (2 à 6 séances, 30 à 75 min, et la journée hors sport : plutôt assis, souvent debout, physique). Le récap montre les séances créées, les calories et protéines, et l'objectif de poids proposé (réglable au demi-kilo, sur 3 à 12 mois), puis « C'est parti ». « Passer » crée un programme de départ avec les réponses par défaut. On relance le même parcours, pré-rempli, depuis Profil › Réglages › Objectif et nutrition › « Refaire mon programme » (les charges déjà connues sont reprises exercice par exercice).

Ce que le plan calcule :
- **Programme** : la trame dépend des jours (2–3 : full body A/B/C, ou Push/Pull/Legs à partir d'intermédiaire ; 4 : haut/bas ×2 ; 5 : haut, bas, push, pull, legs ; 6 : push/pull/legs ×2), plus une séance « Express (20 min) » de secours. Les séances de cardio s'intercalent entre celles de muscu ; en mode « surtout du cardio », la muscu se réduit à 0 à 2 séances « Renfo » de 30 min. Au plus une séance intense par semaine. Chaque séance est une liste de créneaux (schéma de mouvement + muscle) ; l'exercice vient du catalogue, filtré par le matériel, machines d'abord pour un débutant, barres d'abord pour un confirmé. Le nombre d'exercices suit la durée disponible. Force : 4-6 reps et 150 s de repos sur les gros mouvements ; forme : fourchettes un peu plus hautes ; confirmé : 4 séries sur les gros mouvements.
- **Difficulté, niveau et âge** (`LV`, `JOINT`, `capacityOf` dans `js/core.ts`) : chaque exercice a une difficulté (1 accessible, 2 intermédiaire, 3 exigeant). Un débutant ne reçoit que du niveau 1, un intermédiaire jusqu'au 2, un confirmé tout ; à partir de 60 ans, jamais au-delà du 2. Les mouvements durs pour les articulations (sauts, pompes piquées, dips, soulevé de terre, développé militaire barre…) sont écartés à partir de 60 ans, et dès 45 ans pour un débutant. Après 55 ans : 2 reps de plus par série (charges plus légères), 15 s de repos en plus, force en 6-8 reps, et une charge de départ plus prudente. Exemple : un débutant de 55 ans au poids du corps commence par des squats sur chaise, des pompes surélevées ou sur les genoux et un développé épaules à l'élastique, pas par des pompes piquées.
- **Nutrition** : dépense = métabolisme de base (Mifflin-St Jeor) × activité de la journée (1,4 assis, 1,55 debout, 1,75 physique) + dépense des séances de muscu (MET 4,5) et de cardio (MET de l'activité), en moyenne par jour. Puis l'objectif : muscle +350 kcal par kg/mois visé, sèche −7 700 kcal par kg, forme 0, force selon le rythme. Trois zones (v0.9.19) : conseillée (surplus +150 à +500 ; déficit au plus −750, jamais sous 1,1 × le métabolisme), possible avec un avertissement en orange, jusqu'à une butée plus large selon le niveau (v0.9.20) : débutant déficit −1 250 et surplus +1 250, jamais sous 0,85 × le métabolisme ni 1 200 kcal (femme) / 1 500 (homme) ; intermédiaire −1 500 / +1 500, 0,8 ×, 1 100 / 1 400 ; confirmé −1 750 / +2 000, 0,75 ×, 1 000 / 1 300. Avant 18 ans, pas de marge : la butée est la zone conseillée (v0.9.21). Avec un IMC de 30 ou plus, le déficit se compte en poids : jusqu'à environ 1 % du poids par semaine, plancher jusqu'à 0,7 × le métabolisme, planchers absolus gardés (v0.9.23). À la butée : chiffre en rouge avec un verrou, le bouton de l'objectif de poids grisé, une secousse et une vibration si on insiste. Le message de la butée rappelle toujours, sur une ligne à part, qu'on peut régler ses calories à la main dans Profil : là, aucune limite, un objectif au-delà de la butée est seulement signalé en rouge. Protéines : 2,0 / 2,2 / 1,6 / 1,8 g par kg. Sans âge ni taille : ~31 kcal/kg. Le récap et Profil expliquent le calcul en une phrase.
- **Objectif de poids** : rythme réaliste selon l'objectif, le niveau, l'âge et le sexe (muscle : +0,4 à +1 kg/mois, ×0,8 après 40 ans, ×0,6 après 55 ans, ×0,6 pour une femme ; sèche : au plus ~0,5 % du poids par semaine ; forme : stable).

Les écrans suivent l'objectif : lecture du poids (« dans les temps », « au-dessus du plan », « stable »), conseils nutrition (monter ou baisser les calories dans le bon sens), idées de collations seulement quand il faut manger plus.

### Progression (double progression)
Chaque exercice a une fourchette de reps (min–max).
- **Fait** : +1 rep. Au-delà du max : +1 palier de charge et retour au min.
- **Facile** : on passe directement aux reps réussies, avec la même règle de charge.
- **Raté** : on retente. Au 2e échec d'affilée, la charge baisse d'environ 10 % et on repart au min.
- **Passer** : inchangé.

### Variantes plus faciles ou plus dures (`CHAINS`, `variantOf`, `js/core.ts`)
Les exercices d'un même mouvement sont rangés du plus facile au plus dur (pompes contre un mur → surélevées → sur les genoux → pompes → déclinées ; squat sur chaise → squat → squat bulgare → pistol ; presse → goblet squat → squat barre → front squat…). En séance, avant la 1re série, « Plus facile » et « Plus dur » passent à la variante voisine que le matériel permet, pour aujourd'hui ou pour toutes les séances. L'app la propose d'elle-même après un échec (plus facile) ou quand un exercice au poids du corps est en haut de sa fourchette (plus dur).

La nouvelle prescription s'applique à tous les exercices du même nom. Les records (meilleure charge réussie) sont signalés en fin de séance.

### Rang (`js/rank.ts`)
Une promotion ouvre un écran plein de fête (ancien → nouvel emblème, confettis, prochain objectif).

Rang d'engagement : il mesure à quel point on tient son programme et progresse par rapport à soi, jamais les charges comparées aux autres, ni l'alimentation, ni le poids. Pastille dans la carte « Aujourd'hui » de l'accueil ; un appui ouvre l'écran Rang (palier garanti, ce qu'il manque pour le niveau suivant, projection, protections, barème). Les amis voient le palier, pas les points.

**Rangs :** Bronze, Argent, Or, Platine et Diamant, chacun avec 3 niveaux (III → I) de 100 points. Puis Élite, à 1500 points. Chaque rang a son emblème, rendu en 3D dans Blender : un blason ailé en métal avec, au centre, le chevron du logo en gemme lumineuse. Les ornements se multiplient d'un rang à l'autre (Bronze : une paire de lames ; Argent : + aile en V ; Or : + couronne ; Platine : + lames et gemmes ; Diamant : + pointe ; Élite : + anneau doré). Images de face dans `icons/rangs/<rang>.webp`. Sur l'écran du rang, l'emblème est un vrai modèle 3D affiché en temps réel (`icons/rangs/<rang>.bin`, 19 à 83 Ko, triangles exportés de Blender, métal éclairé en studio et gemme lumineuse) : il tourne doucement seul et se fait pivoter librement du doigt, avec de l'élan. Sources : `forme-refs/blender/rangs.py`, `rangs_blender.py` (rendus) et `rangs_export.py` (modèles), hors du dépôt.

**Points gagnés :**
- séance faite : 45 points par semaine répartis sur les séances prévues (+15 à 3 séances par semaine) ;
- séance complète (aucune série sautée) : +5 ;
- séance en plus du programme : +10, une par semaine au plus ;
- progression : +3 par exercice ; record : +10 (3 par séance au plus) ;
- sport noté : +10 (un par jour) ;
- semaine complète : +20, et +5 par semaine d'affilée en plus (jusqu'à +25).

**Points perdus :** séance manquée dans la semaine : −10, compté le dimanche.

**Protections :** le rang atteint (Bronze, Argent…) est garanti jusqu'à la fin de la saison ; une semaine joker par mois (la 1re semaine incomplète du mois ne coûte rien et garde la série) ; pause (blessure, maladie, vacances : `settings.rankPauses`) ; depuis v0.9.57 elle s'arrête à la première séance qui suit et ne dépasse pas 4 semaines sur 12 mois, sans exception automatique pour la grossesse.

**Saisons :** 3 mois, à partir de `settings.seasonStart`. À la fin d'une saison, un badge du meilleur rang, et on repart un rang en dessous (Or → Argent III).

**Durées** (vérifiées par les tests) : à 3 séances par semaine, toutes faites, avec 2 progrès par semaine : Or en 7 semaines, Diamant en 12 ; Élite demande en plus des records ou des séances en plus.

Le rang est recalculé depuis l'historique : rien n'est stocké en plus. Les promotions sont fêtées en fin de séance.

### Progrès
- Récap de la semaine.
- Poids comparé à la courbe cible (moyenne sur 7 jours).
- Récupération des muscles (silhouettes face et dos) : 48 h pour les petits muscles, 72 h pour les gros. L'accueil prévient si la prochaine séance touche des muscles pas encore récupérés, et « Faire une autre séance » conseille celle qui les ménage.
- Charges, force max estimée sur 1 rep (formule d'Epley), records, historique.
- Photos mensuelles, avec une comparaison avant / maintenant.
- Dans l'historique, une séance notée par erreur peut être supprimée (elle sort du rang et de la série ; les charges déjà ajustées restent).

### Progrès (trois onglets)
- **Activité** : d'abord le calendrier de régularité des 18 dernières semaines (toucher un jour ouvre la séance), puis la semaine, les semaines d'affilée à l'objectif, le bilan du mois comparé au mois d'avant et l'historique. Toucher une séance ouvre son détail (durée, séries, tonnage, chaque exercice) avec « Partager » et « Supprimer ».
- **Muscles** : récupération par muscle sur une silhouette anatomique face et dos, séries par muscle sur 7 jours comparées à la fourchette conseillée, courbe de force, records (les 5 meilleurs, puis « Voir les … »), exercices qui stagnent.
- **Corps** : poids actuel et objectif (« dans les temps » ou retard) avec « Me peser », courbe de poids, mensurations (bras, poitrine, taille, cuisse, une fois par mois, avec une lecture « muscle ou gras ? »), photos.

### Muscles : couleurs et silhouette (`js/core.ts`)
- **Une couleur par groupe musculaire**, rangée par famille : pousser en tons chauds (pectoraux rouge, épaules orange, triceps ambre), tirer en tons froids (dos bleu et indigo, biceps violet), jambes en verts et bleu-vert, fessiers rose. Les teintes sont des variables CSS (`--m-pecs`…), avec une version claire et une version sombre. On les retrouve dans les icônes, les listes et le graphique « Séries par muscle ». La carte de récupération garde ses couleurs d'état (prêt, en récupération, fatigué).
- **Silhouette anatomique** face et dos : chaque muscle est une forme fermée aux courbes lisses, calculée à partir de repères anatomiques (`smoothPath` : la courbe passe par les repères). Seule la moitié gauche est décrite, la droite est son reflet exact. Les formes se superposent comme les vrais muscles et portent toutes le même liseré : les séparations sont régulières. Les deux silhouettes ne sont dessinées qu'une fois dans la page (`bodyDefs`) ; chaque icône y renvoie et ne fait que poser ses couleurs (variables `--z-…`), ce qui garde l'affichage léger.

### Amis : défis, comparaison, partage (`js/social.ts`, `js/qr.ts`)
Tout marche **sans compte ni serveur**. Ce qui s'échange tient dans un lien (ou un QR code dessiné par l'app) que l'on envoie soi-même.
- **Défis** : « 12 séances en décembre », « 30 tonnes en 30 jours », « +10 % de force sur un exercice », « 600 min de cardio en un mois ». Deux gestes pour en créer un (un modèle, puis l'objectif). Un défi sert aussi d'objectif mensuel personnel. « Inviter un ami » donne un lien : il l'ouvre, le défi s'ajoute chez lui. Chacun calcule son score sur son téléphone, à partir de ses propres séances ; le classement se met à jour quand on se renvoie le lien (il contient le défi et le score du moment, rien d'autre). Un défi en cours apparaît en une ligne sur l'accueil ; un défi réussi est fêté.
- **Comparaison** : « Mon résumé » donne un lien qui contient seulement des totaux (points de rang, séances, régularité, tonnage, records, badges, force max estimée de 6 exercices). **Jamais** le détail des séances, le poids du corps, les repas, les mensurations ni les photos. L'ami l'ouvre et voit la comparaison ; il peut le garder dans ses amis et renvoyer le sien.
- **Défis** : modèles en tuiles (séances du mois, duel, cardio, en équipe). **Duel de la semaine** à deux, chacun en % de son propre programme (100 % au plus) : on peut gagner quel que soit son niveau.
- **Pas au top aujourd'hui ?** (v0.9.29) : depuis la carte de la séance, trois touches (énergie, sommeil, courbatures) et l'app conseille la séance normale, la version douce (une série de moins), la séance courte (les 3 exercices principaux) ou le repos et une marche douce. « Malade ou blessé ? » donne des repères prudents et met le rang en pause. Les réponses ne sont ni enregistrées ni partagées.
- **Reprise après une coupure** (v0.9.29) : 10 jours ou plus sans muscu, la première séance repart à 90 % des charges (80 % et une série de moins après 3 semaines, 70 % après 6), puis remonte de 15 points si ça passe.
- **Pas de déficit sans règles** (v0.9.29) : quand le suivi du cycle signale 3 mois sans règles, le plan ne propose plus de déficit calorique.
- **Une autre activité** (v0.9.27) : dans « Autre séance », noter une marche, du vélo, de l'elliptique, du rameur, de la natation, un sport collectif… Les calories s'ajoutent à l'objectif du jour. À partir de 20 min, l'activité compte comme une séance de la semaine (série, rang), une fois par semaine, et toutes avec « Surtout du cardio ». La course et les sports à impacts fatiguent les jambes dans la récupération. Les amis voient la même chose : le résumé de la semaine (séries à deux, clubs), le duel et les défis « séances » comptent l'activité comme l'app (v0.9.28). Pas de publication dans le fil.
- **Fil vivant** : commentaires courts (supprimables, signalables), cloche des notifications en haut de chaque onglet (v0.9.26), silhouettes des muscles travaillés, « Faire cette séance » d'un ami (avec tes charges), séance à deux proposée depuis la fiche ami (régularité, trophées), moments publiés au choix, et pour chaque séance : visible par amis et clubs, amis, ou toi seul.
- **Invitations** : qui ouvre un lien d'ami, de club ou de défi sans compte voit qui l'invite et à quoi, puis crée son compte ; « Grâce à toi » compte les inscrits venus par ton lien (badge Recruteur à 3).
- **Carte profil** (image 1080 × 1350) : rang, chiffres, régularité sur 16 semaines, meilleurs records, badges. Le **bilan du mois** est une carte à partager (voir plus bas) : chiffres, calendrier du mois, plus forte progression.
- Un lien reçu ouvre l'app (ou se colle dans Profil › Amis et défis). Son contenu voyage après le « # » de l'adresse : il n'est pas envoyé au serveur qui héberge l'app. Tout ce qui vient d'un lien est vérifié et borné avant d'entrer dans les données.

### Amis en ligne et compte (`js/friends.ts`, `js/sync.ts`, `js/merge.ts`, `js/cloud.ts`, `supabase/`)
Compte proposé dès le premier écran (Supabase, serveur en Europe) ; pour l'instant on peut « Continuer sans compte » (`CLOUD.required` dans `js/cloud.ts`) : seules les fonctions en ligne en ont besoin. Il se crée avec un code reçu par e-mail ou avec Google (bouton officiel de Google, chargé seulement sur cet écran). Avec un compte, les données vivent sur le compte et chaque appareil en garde une copie : l'app marche hors ligne une fois connecté. Se déconnecter synchronise d'abord, puis propose de garder ou de retirer la copie du téléphone ; un autre compte qui se connecte sur le même téléphone ne voit jamais les données du précédent.
- **Connexion** par code à 6 chiffres reçu par e-mail, pseudo visible par les amis. Aussi depuis le premier écran (« J'ai déjà un compte ») pour retrouver ses données sur un nouveau téléphone.
- **Amis** : lien d'invitation (`#f=CODE`) ou QR, code ami à 8 caractères ; accepter, refuser, retirer, bloquer et signaler.
- **Activité** : nom de la séance, durée, séries et records, avec encouragements en un geste (Bravo, Force, En feu ; pas de texte libre). « Ne pas partager » sur le récap ; partage désactivable dans Profil › Réglages › Compte.
- **Motiver** un ami après 3 jours sans séance (une fois par jour). **Défis en ligne** : scores à jour tout seuls, défis d'équipe (on additionne).
- **Jamais partagé** : charges, tonnage, poids, repas, mensurations, photos, cycle, grossesse. Le serveur n'accepte que les clés du résumé listées dans `put_summary`.
- **Synchronisation** dans les deux sens entre le compte et chaque appareil (à l'ouverture, au retour dans l'app, après chaque modification), par fusion élément par élément (`js/merge.ts`) : rien n'est écrasé en bloc, une suppression se propage, deux appareils restent d'accord. Photos de progression comprises. Cycle, grossesse et post-partum seulement avec l'accord explicite de la personne. Réglages › Données dit ce qui est sur le compte et ce qui reste sur le téléphone (la séance en cours). Détails : la doc interne du social (hors du dépôt).
- Jetons, file d'envoi et code rangés à part (`forme.cloud`), jamais dans `S` ni dans les exports ; tout est effacé à la déconnexion.
Mise en route du projet et liste de ce qui est partagé : `supabase/README.md`.

### Cartes à partager (`js/cards.ts`)
Séance (muscu ou cardio), défi, promotion de rang, palier de série, bilan du mois. Trois formats : **Story** (1080 × 1920), **Carré** (1080 × 1080) et **Sur ma photo** (les chiffres posés sur une photo choisie, qui reste sur le téléphone). Style de l'app : nuit, aurore aux couleurs des muscles travaillés, l'objet en verre 3D de la séance (rendu une fois hors écran par `js/fx.ts`), panneaux en verre dépoli, logo. En bas, un **QR code** et le lien : invitation personnelle (qui le scanne devient ami après son inscription), lien du défi (on le rejoint en un geste) ou lien du club. Options : « Montrer les charges » (non par défaut : ni tonnage ni kilos), « Lien d'invitation » (oui par défaut). Jamais le poids, les repas ni le cycle. « Partager » ouvre la feuille de partage du téléphone ; sinon « Enregistrer l'image ». Rien ne part sans ce geste. Les écrans de fête (promotion, série) ont un bouton « Partager ». QR codes dessinés par l'app (`js/qr.ts`), sans service extérieur.

### Badges
19 badges calculés à partir de l'historique (nombre de séances, tonnes soulevées, records, semaines d'affilée, première séance de cardio, 10 h de cardio, une semaine au repère de l'OMS, dernier palier atteint…). Ceux gagnés pendant une séance s'affichent sur le bilan de fin.

### Profil (ancien onglet Réglages)
Depuis la v0.9.31, ce n'est plus un onglet : on l'ouvre en touchant l'avatar en haut à droite de chaque écran (à côté de la cloche), et « Retour » ramène à l'onglet d'où l'on vient. La barre du bas garde 4 onglets : Accueil, Nutrition, Progrès, Amis. De haut en bas :
- **Toi** : Lumi, ton prénom, ton objectif et ton niveau ; le rang sur une petite ligne (il ouvre l'écran du rang ; depuis la v0.9.32 la carte complète du rang est en haut de Progrès › Activité) ; trois chiffres (séances, jours d'affilée, badges : un appui déplie les 15 badges).
- **Mon plan** : replié sur une ligne (objectif, calories, protéines, séances par semaine, poids visé) ; un appui le déplie : l'objectif en 4 puces, les chiffres (calories, protéines, poids visé et sa date), le calcul expliqué, et un bouton pour appliquer le calcul conseillé quand l'objectif de calories s'en écarte de 100 kcal ou plus ; la journée hors sport (assis, debout, physique) ; « Refaire mon programme ».
- **Mon programme**, juste sous ta carte et mis en avant (pastille bleue, muscles travaillés, v0.9.33), replié sur une ligne (nombre de séances et leurs noms ; un appui affiche les séances et « + Nouvelle séance »), puis **Amis et défis** en une seule carte (défis, amis, carte profil, bilan du mois, « J'ai un lien »).
- **Réglages** repliés (Objectif à la main, Général, Cycle menstruel, Compte et données, Rappels ; avec un compte, « Compte et données » regroupe le compte, la synchro, où sont tes données et le fichier de sauvegarde ; sans compte, il reste « Données » ; un seul ouvert à la fois, chacun résumé sur sa ligne).

C'est le seul endroit où l'on modifie quelque chose :
- programme et fourchettes de reps. Dans une séance, chaque exercice tient sur une ligne (nom et résumé) ; on le touche pour le déplier, le régler, le monter, le descendre ou le retirer. « + Nouvelle séance » part d'un modèle (Push, Pull, Legs, Upper, Lower, Full body) ou d'une séance vide ; « Ajouter un exercice » ouvre la liste par muscle avec icônes et recherche, avec les charges déjà connues ;
- objectif de poids ;
- calories et protéines ;
- objectif (4 puces : changer d'objectif recalcule calories, protéines et objectif de poids pour le poids actuel, le programme reste), activité de la journée, profil et « Refaire mon programme » ;
- thème (Auto, Clair, Sombre), fond animé, sons et notification ;
- rappels : jours de séance, heure, pesée du matin. Sans serveur, une app web ne peut pas programmer de notification quand elle est fermée : « Ajouter à mon agenda » crée un fichier d'agenda (.ics), et c'est l'agenda du téléphone qui prévient ;
- sauvegarde, restauration et effacement. La sauvegarde est un fichier JSON, photos comprises, partageable vers Drive.

En plus, l'app garde toute seule une copie de la veille sur le téléphone : si les données deviennent illisibles (écriture coupée, batterie à plat), elle repart de cette copie.

### Navigation et gestes
- **Changer d'onglet** : la nouvelle page arrive en glissant, dans le sens du déplacement. Un balayage horizontal du doigt fait exactement comme un appui sur l'onglet voisin (vers la gauche : onglet suivant ; vers la droite : onglet précédent). Pas de balayage pendant une séance ni sur les objets 3D, curseurs et champs.
- Chaque onglet garde sa page : en y revenant, on la retrouve telle qu'on l'a laissée (même défilement, graphiques et objets 3D déjà là), sans reconstruction. Elle n'est refaite que si les données ont changé entre-temps (`DATA_V`, incrémenté par `save()`) ou si le jour a changé.
- Chaque page porte ses couleurs (boutons, barres, calendrier) dès sa construction ; seul le fond change en douceur.
- **Bouton Retour d'Android** : il ferme d'abord ce qui est ouvert (feuille du bas, écran de fête, rang, édition d'une séance), puis ramène à l'accueil. L'app ne se quitte que depuis l'accueil. En séance, Retour demande avant de quitter. Échap fait de même au clavier.
- **Feuilles du bas** : on peut les tirer vers le bas par la poignée ou le titre pour les fermer. Elles prennent le focus à l'ouverture et le rendent à la fermeture (clavier, lecteur d'écran).
- Toucher l'onglet où l'on est déjà remonte en haut de l'écran. Les onglets de Progrès restent visibles pendant le défilement.
- Un nouvel utilisateur voit un mot d'accueil dans Progrès plutôt que des tableaux vides. La carte Poids de l'accueil ouvre directement Progrès › Corps.

### Apparence
- Identité « Aurore » : des cartes en verre dépoli posées sur une aurore qui bouge lentement. L'aurore prend les couleurs des muscles de la séance (accueil : la prochaine séance ; en séance : l'exercice en cours), et respire pendant le repos. Les boutons principaux sont en verre teinté de ces mêmes couleurs (translucide en sombre, plus opaque en clair pour qu'un texte blanc reste lisible) ; le calendrier de régularité et les jours de séance de la semaine les reprennent aussi ; le reste de l'interface reste neutre. En sombre, l'aurore est adoucie et un peu désaturée. Le fond reste discret, derrière le contenu ; le reflet des cartes suit le doigt.
- Fond animé et objets 3D en WebGL (`js/fx.ts`, sans bibliothèque) : une seule boucle d'animation, à 30 images par seconde pour le fond, en pause hors écran et app cachée. Il se fige si le téléphone demande moins d'animations, se coupe dans Profil › Réglages › Général › Fond animé, et sans WebGL l'app garde des halos en CSS.
- Thème clair ou sombre : « Auto » suit le réglage du téléphone, ou on le force dans Profil › Réglages › Général › Thème.
- Police Inter intégrée à l'app (licence SIL OFL) : même rendu hors ligne, aucun appel à Google.
- Textes contrastés, boutons d'au moins ~44 px sous le doigt, boutons-icônes nommés pour les lecteurs d'écran.

## Fichiers
- `index.html`, `styles.css`, `sw.js` (hors ligne et mises à jour ; sa version et sa liste de fichiers sont écrites à la construction).
- `public/` : copié tel quel (icônes, police, manifeste, page de confidentialité).
- `js/` : modules TypeScript. Chacun importe ce qu'il utilise ; point d'entrée `js/app.ts`, démarrage `boot()` dans `main.ts`.
  - `consts.ts` : constantes et registres lus au chargement des modules (onglets, `VIEWS`, `AFTER`) ; `types.ts`, `globals.d.ts` : types ;
  - `foods.ts`, `ciqual.ts` (chargé à la première recherche) : aliments ; `rank.ts` : rangs ;
  - `core.ts` : données et calculs ; `ui.ts` : son, minuteur, petits composants ;
  - `home.ts`, `nutrition.ts`, `session.ts`, `cardio.ts` (séances de cardio : paliers, chrono guidé, bilan), `progress.ts`, `settings.ts` : un fichier par écran ;
  - `cycle.ts` : cycle menstruel (suivi, phases estimées, ressenti, signaux de santé, conseils séance et assiette, sources) ;
  - `mama.ts` : grossesse et après l'accouchement (semaines, séances adaptées, calories, prise de poids, périnée, signes d'alerte, sources) ;
  - `plan.ts` : objectifs, profil, et ce qu'on en construit (programme, nutrition, objectif de poids) ;
  - `stats.ts` : chiffres d'activité, séries par muscle, calendrier, badges ; `share.ts` : images à partager (séance, carte profil, bilan du mois) ;
  - `qr.ts` : QR code (norme ISO 18004, sans dépendance) ; `social.ts` : défis, comparaison, liens (données dans `S.social`) ;
  - `cloud.ts` : connexion au serveur Supabase ; `sync.ts` : sauvegarde en ligne ; `friends.ts` : actions des amis, compte ; `amis.ts` : onglet Amis ; schéma de la base dans `supabase/schema.sql` (tout le social : la doc interne du social, hors du dépôt) ;
  - `fx.ts` : fond animé « aurore » et objets en verre 3D (WebGL), et le choix de leurs couleurs selon l'écran ;
  - `render.ts` : graphiques, rendu, navigation ; `main.ts` : actions et démarrage.
- `tools/fix-imports.mjs` : recalcule les imports entre modules après un déplacement de code.

## Lancer en local
```
npm install
npm run dev
```
puis ouvrir l'adresse affichée. Pas de service worker en développement : chaque modification s'affiche tout de suite.

## Tests
```
npm test
```
Lance le vérificateur TypeScript, puis les tests (`tests/run.js`) : la progression, les rangs, la série, les calories, les disques, l'échauffement, la récupération, le cardio (paliers, progression, calories, minutes OMS, planification), le cycle menstruel (phases, signaux de santé, séance douce, balance, confidentialité), la grossesse et le post-partum (trimestres, étapes, charges, calories, repères de poids), les aliments, l'anatomie et ses couleurs, le QR code (relu par un décodeur de contrôle écrit à part), les liens, les défis, le résumé de profil, les rappels, la copie de secours, la lecture des anciennes données, et la partie en ligne (serveur simulé). Les tests importent directement les modules `.ts` (Node lit TypeScript). À lancer avant chaque mise en ligne.

## Ce qu'il reste à faire

La feuille de route est tenue à part, hors de ce dépôt.

## Construire
```
npm run build
```
Produit `dist/` : le code regroupé et allégé, `sw.js` avec la version de l'app et la liste de tous les fichiers. C'est `dist/` qui est publié.

## Publier
Automatique : à chaque envoi sur `main`, GitHub Actions (`.github/workflows/pages.yml`) lance `npm test`, construit, puis publie `dist/` sur GitHub Pages (réglage du dépôt : Pages › Source « GitHub Actions »). Si un test échoue, rien n'est publié et l'app en ligne ne change pas. Suivi : onglet Actions du dépôt, ou `gh run list`.

`public/next/` : l'ancienne adresse de test (`/forme/next/`), qui renvoie vers l'app principale et efface sa copie sur les téléphones qui l'avaient ouverte. À garder quelques semaines, puis à supprimer.

## Installer sur Android (GitHub Pages)
1. Ouvrir `https://<pseudo>.github.io/forme/` dans Chrome sur le téléphone.
2. Menu ⋮ > « Installer l'application ».

## Version
La version s'affiche en bas de l'onglet Profil (« Forme v0.4.0 »), avec un bouton « Mettre à jour » qui va chercher la dernière version tout de suite et l'installe (ou dit que l'app est déjà à jour). Elle suit le format majeure.mineure.correctif : `APP_VERSION` dans `js/core.ts` ; la construction reprend ce numéro dans le service worker (c'est ce changement qui déclenche « Nouvelle version prête » sur les téléphones). Correctif (0.4.1) pour une petite correction, mineure (0.5.0) pour une nouveauté visible.

## Mettre à jour sans perdre ses données
- Monter `APP_VERSION` dans `js/core.ts`, lancer `npm test`, puis envoyer sur `main` (la publication suit toute seule).
- L'app s'ouvre toujours tout de suite depuis le téléphone (même avec un réseau faible) ; la nouvelle version se télécharge en arrière-plan, puis une barre « Nouvelle version prête » propose de l'appliquer.
- Rappel de sauvegarde chaque semaine (en haut de l'accueil, en orange, après 2 semaines) et à la fin des séances.
- Les données restent sur le téléphone, liées à l'adresse : ne jamais changer l'adresse du site.
- Ne pas désinstaller l'app ni vider les données de Chrome sans une sauvegarde (Profil › Réglages › Données › Sauver).
- Toute nouvelle version doit savoir lire les anciennes données (voir `migrate()` et `load()`).
- Aucune donnée personnelle dans le code : tout se règle à la présentation ou dans Profil.
