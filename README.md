# Forme : coach de salle

Mascotte : Kettle, un petit kettlebell avec son bandeau (`icons/icon.svg`, fonction `mascot()`).

App web mobile installable (PWA) pour Android, sans dépendance ni serveur.
- Données : sur l'appareil (localStorage, clé `forme.v3`).
- Photos : dans IndexedDB (base `forme`).
- Contexte personnel : [../docs/physique_context.md](../docs/physique_context.md).

## Principe
L'app dit quoi faire, l'utilisateur valide. Pendant l'entraînement, on ne saisit rien, sauf la charge d'un exercice jamais fait.

### Accueil
- La prochaine séance, repliée : nom, durée estimée, muscles travaillés et Démarrer. Un geste la déplie pour voir tous les exercices (l'app s'en souvient).
- La série (streak) : un jour compte s'il y a une séance validée ou les calories atteintes. Paliers fêtés à 3, 7, 14, 30, 50, 100, 200 et 365 jours.
- Les 3 choses du jour : séance (déplie la séance), calories (ouvre l'ajout de repas), pesée. Puis la semaine en points.
- Le poids vers l'objectif ; un geste ouvre Progrès. Les progrès par exercice sont dans Progrès.
- Un rappel de sauvegarde si la dernière date de plus de 14 jours.

### Nutrition (onglet séparé)
- Les repas du jour : anneau de calories, reste à manger, protéines, glucides et lipides. « Ajouter un repas » propose tes repas fréquents, une liste d'aliments et plats courants et les collations ; on peut aussi saisir un repas perso.
- La recherche (sans accents : « pates » trouve « Pâtes ») fouille aussi la table officielle **Ciqual 2025** de l'Anses, intégrée à l'app (`js/foods.js` et `js/ciqual.js`, marche hors ligne ; la grande table ne se charge qu'à la première recherche) : 171 aliments courants avec un nom court et une portion habituelle, puis les ~3 100 autres aliments de la table (pour 100 g). Source : Anses, Table de composition nutritionnelle des aliments Ciqual 2025, licence ouverte Etalab (https://ciqual.anses.fr). Quelques produits absents de la table (whey, caséine, gainer, skyr, barre protéinée…) gardent des valeurs moyennes du commerce.
- Chaque aliment se règle en portions (½, 1, 1½…) ; ceux qui se pèsent (riz, pâtes, viande, produits scannés…) se règlent aussi en grammes : ± 10 g, des raccourcis (100, 200, 300 g…) ou la quantité tapée au clavier. Les calories s'affichent en direct. Toucher un repas du jour permet de corriger sa quantité ou de le supprimer.
- Un repas perso peut recevoir son poids, pour le régler ensuite en grammes.
- « Comme hier » refait en un geste le même repas qu'hier au même moment.
- Scanner un code-barres (icône à côté de la recherche) : calories et protéines viennent d'Open Food Facts (seul le code-barres est envoyé). Le code n'est accepté que si sa clé de contrôle est bonne et qu'il est lu deux fois de suite. En secours : « Prendre le code en photo » (plus net) ou taper les chiffres.
- Les flèches en haut (ou une case du calendrier) permettent de compléter un jour passé ; la pesée propose aussi Hier et Avant-hier.
- Les repas suffisent : à 100 % de l'objectif, le jour compte « atteint » (85 % = presque).
- Ou le bilan rapide en un geste (Atteint / Presque / Non), qui prime sur les repas.
- 4 idées de collations caloriques par jour, mises en avant quand le jour est noté « Presque » ou « Non ».
- Les 7 derniers jours, puis un calendrier sur 4 semaines.
- Un conseil automatique :
  - sous la courbe 2 semaines malgré les calories → +200 kcal ;
  - calories rarement atteintes → viser la régularité ;
  - prise trop rapide → −150 kcal.
  On ne propose pas de changer l'objectif plus d'une fois toutes les 2 semaines.

### Séance
- Un exercice à la fois, avec le rappel de « la dernière fois ».
- « Série n terminée » lance le repos. « Annuler la dernière série » corrige un appui de trop.
- Échauffement calculé avant le 1er exercice lourd et le 1er exercice de chaque gros muscle (2 à 3 séries légères à cocher, hors progression).
- Disques : pour un exercice à la barre ou une machine à disques, l'app dessine les disques à mettre de chaque côté. Le type de charge se règle avec « disques » sous la charge (deviné d'après le nom sinon).
- À la fin : confettis, durée, séries, tonnage soulevé, points, records et gains de force mis en avant.
- L'écran reste allumé (Wake Lock).
- Une notification optionnelle signale la fin du repos quand l'app est en arrière-plan.

### Remplacer un exercice
Machine prise ou absente : le bouton « Remplacer » propose des équivalents du même groupe musculaire (catalogue `CATALOG`). Deux portées possibles :
- **aujourd'hui seulement** : la progression de l'exercice de remplacement est gardée dans `S.library` pour la fois suivante ;
- **pour toutes les séances** : l'exercice est remplacé dans le programme.

### Stagnation
Un exercice stagne quand il n'a battu aucune meilleure performance (charge × (1 + reps/30)) sur ses 4 dernières séances.
- **En séance**, un encadré propose : alléger d'environ 10 % et repartir, changer d'exercice, ou continuer.
- **Dans Progrès**, une carte « À surveiller » liste les exercices concernés.

### Présentation
Au premier lancement : 5 écrans de présentation, puis le choix du prénom. On peut les revoir depuis Réglages.

### Progression (double progression)
Chaque exercice a une fourchette de reps (min–max).
- **Fait** : +1 rep. Au-delà du max : +1 palier de charge et retour au min.
- **Facile** : on passe directement aux reps réussies, avec la même règle de charge.
- **Raté** : on retente. Au 2e échec d'affilée, la charge baisse d'environ 10 % et on repart au min.
- **Passer** : inchangé.

La nouvelle prescription s'applique à tous les exercices du même nom. Les records (meilleure charge réussie) sont signalés en fin de séance.

### Rang (`js/rank.js`)
Une promotion ouvre un écran plein de fête (ancien → nouvel emblème, confettis, prochain objectif).

Badge en haut de l'accueil ; un appui ouvre l'écran Rang.

**Rangs :** Bronze, Argent, Or, Platine et Diamant, chacun avec 3 niveaux (III → I) de 100 points. Puis Élite, à 1500 points. Chaque rang a son emblème SVG original : bouclier (Bronze), ailé (Argent), couronné (Or), gemme ailée (Platine), gemme couronnée (Diamant), grand bouclier royal avec rayons (Élite). Des chevrons sous l'emblème indiquent le niveau (III, II, I).

**Points gagnés :**
- séance : +20 (une par jour) ;
- progression : +3 par exercice ;
- record : +10 ;
- semaine complète : +25 ;
- calories atteintes : +5, presque : +2 ;
- pesée : +2.

**Points perdus :**
- séance manquée dans la semaine : −15 ;
- calories manquées : −5.

**Saisons :** 3 mois, à partir de `settings.seasonStart`. À la fin d'une saison, on garde 40 % des points et un badge du meilleur rang.

Le rang est recalculé depuis l'historique : rien n'est stocké en plus. Les promotions sont fêtées en fin de séance.

### Progrès
- Récap de la semaine.
- Poids comparé à la courbe cible (moyenne sur 7 jours).
- Récupération des muscles (silhouettes face et dos) : 48 h pour les petits muscles, 72 h pour les gros. L'accueil prévient si la prochaine séance touche des muscles pas encore récupérés, et « Faire une autre séance » conseille celle qui les ménage.
- Charges, force max estimée sur 1 rep (formule d'Epley), records, historique.
- Photos mensuelles, avec une comparaison avant / maintenant.
- Dans l'historique, une séance notée par erreur peut être supprimée (elle sort du rang et de la série ; les charges déjà ajustées restent).

### Progrès (trois onglets)
- **Activité** : d'abord le calendrier de régularité des 18 dernières semaines (toucher un jour ouvre la séance), puis la semaine, les semaines d'affilée à l'objectif, le bilan du mois comparé au mois d'avant, les badges, et l'historique. Toucher une séance ouvre son détail (durée, séries, tonnage, chaque exercice) avec « Partager » et « Supprimer ».
- **Muscles** : récupération par muscle sur une silhouette anatomique face et dos, séries par muscle sur 7 jours comparées à la fourchette conseillée, courbe de force, records (les 5 meilleurs, puis « Voir les … »), exercices qui stagnent.
- **Corps** : courbe de poids, mensurations (bras, poitrine, taille, cuisse, une fois par mois, avec une lecture « muscle ou gras ? »), photos.

### Partager une séance
À la fin d'une séance ou depuis son détail : une image (1080 × 1350) avec le nom, la durée, les séries, le tonnage, les exercices et les records. « Partager » ouvre la feuille de partage du téléphone ; sinon « Enregistrer l'image ». Rien ne part sans ce geste.

### Badges
15 badges calculés à partir de l'historique (nombre de séances, tonnes soulevées, records, semaines d'affilée…). Ceux gagnés pendant une séance s'affichent sur le bilan de fin.

### Réglages
C'est le seul endroit où l'on modifie quelque chose :
- programme et fourchettes de reps. « + Nouvelle séance » part d'un modèle (Push, Pull, Legs, Upper, Lower, Full body) ou d'une séance vide ; « Ajouter un exercice » ouvre la liste par muscle avec icônes et recherche, avec les charges déjà connues ;
- objectif de poids ;
- calories et protéines ;
- thème (Auto, Clair, Sombre), sons et notification ;
- sauvegarde, restauration et effacement. La sauvegarde est un fichier JSON, photos comprises, partageable vers Drive.

En plus, l'app garde toute seule une copie de la veille sur le téléphone : si les données deviennent illisibles (écriture coupée, batterie à plat), elle repart de cette copie.

### Apparence
- Thème clair ou sombre : « Auto » suit le réglage du téléphone, ou on le force dans Réglages > Général > Thème.
- Police Inter intégrée à l'app (licence SIL OFL) : même rendu hors ligne, aucun appel à Google.
- Textes contrastés, boutons d'au moins ~44 px sous le doigt, boutons-icônes nommés pour les lecteurs d'écran.

## Fichiers
- `index.html`, `styles.css`, `sw.js` (hors ligne et mises à jour), `fonts/`, `icons/`.
- `js/` : chargés dans l'ordre d'`index.html`, ils partagent leurs variables.
  - `foods.js`, `ciqual.js` : aliments ; `rank.js` : rangs ;
  - `core.js` : données et calculs ; `ui.js` : son, minuteur, petits composants ;
  - `home.js`, `nutrition.js`, `session.js`, `progress.js`, `settings.js` : un fichier par écran ;
  - `stats.js` : chiffres d'activité, séries par muscle, calendrier, badges ; `share.js` : image de séance ;
  - `render.js` : graphiques, rendu, navigation ; `main.js` : actions et démarrage.

## Lancer en local
```
python -m http.server 5173 --directory forme
```
puis ouvrir http://localhost:5173.

## Tests
```
node tests/run.js
```
Vérifie la progression, les rangs, la série, les calories, les disques, l'échauffement, la récupération, les aliments, la copie de secours et la lecture des anciennes données. Chaque fichier de `js/` y tourne séparément, comme dans le navigateur. À lancer avant chaque mise en ligne.

## Installer sur Android (GitHub Pages)
1. Mettre le dépôt sur GitHub, puis Settings > Pages > « Deploy from a branch », branche `main`, dossier `/ (root)`.
2. Ouvrir `https://<pseudo>.github.io/forme/` dans Chrome sur le téléphone.
3. Menu ⋮ > « Installer l'application ».

## Mettre à jour sans perdre ses données
- Incrémenter `VERSION` dans `sw.js`, puis `git commit` et `git push`.
- L'app s'ouvre toujours tout de suite depuis le téléphone (même avec un réseau faible) ; la nouvelle version se télécharge en arrière-plan, puis une barre « Nouvelle version prête » propose de l'appliquer.
- Rappel de sauvegarde chaque semaine (en haut de l'accueil, en orange, après 2 semaines) et à la fin des séances.
- Les données restent sur le téléphone, liées à l'adresse : ne jamais changer l'adresse du site.
- Ne pas désinstaller l'app ni vider les données de Chrome sans une sauvegarde (Réglages > Sauver).
- Toute nouvelle version doit savoir lire les anciennes données (voir `migrate()` et `load()`).
- Aucune donnée personnelle dans le code : tout se règle à la présentation ou dans Réglages.
