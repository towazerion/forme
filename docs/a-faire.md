# Forme : ce qu'il reste à faire

Mis à jour le 14 décembre 2026 (v0.9.54). Ce document rassemble tout ce qui est prévu, quelle que soit sa source : l'audit du 13 décembre, la liste de `docs/social.md` et les décisions prises en cours de route. Il suit l'ordre de marche retenu le 13 décembre :

1. Le social.
2. Quelques fonctionnalités.
3. Les bugs.
4. Trier les écrans.
5. En faire une vraie app.

Le détail technique du social reste dans [`social.md`](social.md) ; ici, une ligne par chantier.

Légende : **à faire** · *à décider* · ✓ fait (gardé quand ça éclaire le reste).

---

## 1. Le social : finitions

L'essentiel est fait (v0.9.7 à v0.9.17) :
- compte et synchronisation ;
- amis et fil ;
- encouragements et commentaires ;
- défis et duel ;
- clubs, avec invitation par lien ou depuis l'app ;
- cartes de partage ;
- cloche des notifications dans l'app, sur chaque onglet (v0.9.26) ;
- les amis comptent les activités comme l'app : résumé de la semaine, clubs, duel, défis (v0.9.28). Pas de publication des activités dans le fil (décidé le 14 décembre).

Il reste :

- ~~**Onglet Amis plus lisible**~~ : fait (v0.9.48) d'après la maquette du 14 décembre.
- ~~**Préparer le fil public**~~ : fait en v0.9.49 et v0.9.50 (fiche profil, abonnés, modération, conditions d'utilisation, photos à la demande), toujours coupé (`CLOUD.publicFeed`). **Ouvert en v0.9.51.** À suivre : la file de modération (Profil › Compte › Modération) et la bande passante dans Supabase (Usage) (miniatures faites en v0.9.52).
- ~~**Profil enrichi**~~ : fait en v0.9.53 (photo, bio, objectif sur choix, vitrine de badges, un seul nom, aperçu) ; recadrage de la photo en v0.9.54).
- **Bilan de l'année** partageable, sur le modèle de « Year in Sport » de Strava (le bilan du mois existe).
- **Série à deux lancée exprès** (invitation, comme Duolingo), seulement si les séries automatiques avec tous les amis font trop de bruit.
- **Connexion par code e-mail** (domaine et service d'envoi), puis **compte obligatoire** (`CLOUD.required = true`).
- ✓ *Fil public* pour suivre des influenceurs et rejoindre une communauté : ouvert en v0.9.51 (ligne plus haut).

**Avant l'ouverture au public :**
- ~~**Modération des commentaires**~~ : filtre de mots et règles d'âge (v0.9.49), écran de modération et commentaire caché après 3 signalements (v0.9.50).
- **Photos de séance orphelines** : quand une ligne du fil est effacée au bout de 90 jours, sa photo reste stockée. Prévoir un nettoyage avant environ 300 utilisateurs avec photos.
- ~~**Photo d'une séance passée en « Moi »**~~ : réglé en v0.9.49 (la photo suit la visibilité de la séance).

## 2. Quelques fonctionnalités

### 2.1 Adapter le programme à la maladie, aux blessures et à la fatigue (nouveau)

**Ce qui existe déjà, mais en morceaux :**
- **Récupération des muscles** : 48 à 72 h selon le muscle, avec conseil de la séance qui ménage les muscles fatigués.
- **Version douce** : une série de moins, charges gardées. Elle n'est proposée que depuis le suivi du cycle.
- **Grossesse et post-partum** : séances adaptées, reprise à 70 % des charges.
- **Pause du rang** : blessure, maladie ou vacances, sans pénalité.
- **Gestes pendant une séance** : « Remplacer » un exercice, ou passer à une variante plus facile.

**Fait en v0.9.29 :**
- ✓ **« Pas au top aujourd'hui ? »** sur la carte de la séance : énergie, sommeil, courbatures, puis séance normale, douce, courte (3 exercices principaux) ou repos et marche douce. Réponses ni enregistrées ni partagées.
- ✓ **Version douce ouverte à tout le monde**, plus seulement au cycle.
- ✓ **Malade ou blessé** : repères prudents (« au-dessus du cou », signaux d'alerte) et pause du rang en un geste.
- ✓ **Reprise après une coupure** : 10 jours ou plus sans muscu, charges à 90 / 80 / 70 % selon la durée, puis remontée de 15 points si ça passe.
- ✓ **Une autre activité** depuis « Autre séance » (v0.9.27) : marche, vélo, elliptique, rameur… comptée comme séance une fois par semaine.

**Fait en v0.9.44 :**
- ✓ **Ménager une zone** : 7 zones sur la silhouette, durée au choix, aperçu sur le programme ; exercices remplacés (même muscle, zone épargnée), retirés sans équivalent, ou gardés avec le repère 3 sur 10. Sollicitation de chaque exercice déduite de son schéma, de son matériel et de son nom (js/care.ts).
- ✓ **Maladie suivie dans le temps** : léger ou général, rang en pause tout seul, invitation à consulter si ça dure, 2 séances allégées au retour.
- ✓ Données de blessure et de maladie : sur le téléphone seulement.

- ✓ **Semaines d'allègement** (v0.9.45) : proposées aussi quand 3 exercices stagnent ; prévues dans les cycles de 8 ou 12 semaines.

**Ce qu'il manquait au départ :** une entrée unique, visible depuis la séance du jour, du genre « Je ne suis pas au top aujourd'hui ». Selon la réponse, l'app adapte la séance proposée et, si besoin, le programme des jours suivants.

**Pistes :**

1. **Fatigue ou mauvaise nuit (le jour même).**
   - Deux ou trois touches : énergie, sommeil, courbatures.
   - Réponse de l'app : la version douce (une série de moins), ou une séance plus courte (exercices principaux seulement).
   - La progression n'est ni comptée ni pénalisée ce jour-là, comme la séance douce actuelle.
   - Généraliser à tout le monde la version douce, réservée aujourd'hui au cycle.

2. **Malade.** On suit la règle prudente habituelle dite du « au-dessus du cou » :
   - **symptômes légers au-dessus du cou** (nez qui coule, gorge un peu irritée) : séance allégée possible, ou cardio doux ;
   - **fièvre, courbatures générales, toux grasse, troubles digestifs** : repos, l'app ne propose pas de séance ;
   - **au retour** : une ou deux séances allégées avant de reprendre les charges ;
   - au-delà de quelques jours sans amélioration, l'app invite à consulter.

3. **Douleur ou blessure à un endroit.**
   - On indique la zone sur la silhouette (épaule, genou, bas du dos, poignet…).
   - Pendant la période choisie, l'app retire ou remplace les exercices qui la sollicitent. Elle s'appuie pour ça sur les muscles et articulations de chaque exercice, à compléter dans le catalogue.
   - Repère simple pour chaque exercice gardé : une gêne jusqu'à 3 sur 10, qui ne s'aggrave ni pendant ni le lendemain, est acceptable. Au-delà, l'exercice est remplacé.
   - Pas de diagnostic, pas de rééducation : l'app ajuste l'entraînement autour de la zone.
   - **Signaux d'alerte** qui renvoient vers un médecin : douleur vive ou soudaine, gonflement, perte de force ou de mobilité, fourmillements, douleur la nuit.

4. **Reprise après une coupure.** Rien n'existe aujourd'hui en dehors du post-partum.
   - Après une à deux semaines sans séance (maladie, vacances, blessure), la première séance repart un peu plus bas en charges ou en séries. La baisse grandit avec la durée de la coupure, puis l'app remonte en deux ou trois séances.
   - Message bienveillant, sans culpabiliser.

5. **Semaines d'allègement.**
   - Proposer une semaine plus légère quand la fatigue s'accumule : plusieurs jours difficiles notés, stagnation sur plusieurs exercices, longue série de semaines chargées.
   - Ou bien la prévoir dans le programme, toutes les 6 à 8 semaines pour les confirmés.

**Garde-fous :**
- Formulations d'app de bien-être, sans diagnostic ni traitement.
- Données de santé : cette information reste sur le téléphone. Si elle est un jour sauvegardée en ligne, ce sera comme le cycle, avec consentement explicite et chiffrement.
- Jamais partagée aux amis : la carte de partage et le fil disent « séance allégée », sans dire pourquoi.
- Lien avec le rang : une période de maladie ou de blessure met le rang en pause toute seule.
- Sources à citer dans l'app, comme pour le cycle : recommandations de reprise après infection, gestion de la charge selon la douleur.

*À décider* : maquette de l'entrée (sur la carte de la séance ? dans « Autre séance » ?) et ordre de réalisation (fatigue et reprise d'abord, le plus simple ; blessure ensuite, car elle demande d'enrichir le catalogue).

### 2.2 Autres fonctionnalités prévues

- ✓ **Mode avancé** (v0.9.35 à v0.9.38), réglable dans Profil › Réglages › Général, allumé d'office pour « Confirmé » : séance libre, retouches en séance (exercice, série, ordre), séries notées une à une avec reps en réserve, progression au choix par exercice (auto, linéaire, manuelle), semaine de décharge proposée après 5 semaines, techniques (superset, drop set, dernière série au max, top set puis allégées). Le principe « rien à saisir » reste celui par défaut.
- ✓ **Outils du pratiquant** (v0.9.39 à v0.9.43) : réglages de machine mémorisés, lest et assistance (Tractions assistées corrigées : l'assistance baisse quand on progresse), fiche exercice (courbe, records par nombre de reps, historique), progression guidée par l'effort (RIR), un côté à la fois (G/D, écart signalé), objectifs de séries par muscle avec priorité, circuits 3+ et repos-pause, charges en livres et mes disques. Pas fait : import CSV.
- ✓ **Programmes sur 8 à 12 semaines** (v0.9.45) : blocs Volume, Force et Pic, décharge après chaque bloc, bilan de force à la fin.
- **Mesure de ce qui marche** : usage anonyme, avec accord ; remontée des erreurs (✓ v0.9.8) ; retours des utilisateurs depuis l'app.
- **Rappels et notifications** : traités à part (en partie avec Capacitor, voir le 5).

### 2.3 Pour que Forme convienne à tout le monde (repéré le 14 décembre, v0.9.54)

Aujourd'hui, Forme convient surtout à un adulte francophone qui va à la salle et connaît déjà les mouvements. Par ordre d'importance :

1. **Expliquer les exercices** (le plus gros manque) : le catalogue (`js/core.ts`) n'a que le nom, les séries et les reps. Pour chaque exercice : 3 ou 4 consignes courtes, les erreurs fréquentes, puis un schéma ou une animation (voir aussi « Démonstration de chaque exercice » au 5). Les consignes écrites peuvent venir tout de suite, sans attendre les stores.
2. **Connexion par code e-mail** (déjà au 1) : sans compte Google, pas de connexion aujourd'hui.
3. **Vraies notifications** (déjà au 5) : les rappels passent par l'agenda tant qu'il n'y a pas Capacitor.
4. **Aide et contact dans l'app** : une petite foire aux questions, « Nous écrire », « Signaler un problème » (aujourd'hui, le seul contact est l'e-mail en bas des conditions d'utilisation).
5. **Régimes alimentaires** : végétarien, végan, sans porc / halal, allergies (gluten, lactose, fruits à coque) ; repas, aliments proposés et repères de protéines adaptés.
6. **Traduction** (déjà au 5) : tout le texte est en dur en français ; à faire avant les stores si on vise hors de France.
7. **Accessibilité** : lecteur d'écran (VoiceOver, TalkBack), taille de texte du téléphone respectée, contraste du style verre, boutons assez grands, animations réduites si le téléphone le demande. Rien n'a encore été vérifié.
8. **Santé du téléphone** (déjà au 5) : Apple Santé et Health Connect.
9. **Plus de 60 ans et grandes reprises** : programmes équilibre, mobilité, charges plus légères, exercices assis ou appuyés.
10. **Mineurs** : déjà reconnus (pas de fil public, calories et cycle adaptés), mais pas de programme pensé pour eux (technique d'abord, pas de charges maximales).

Déjà couvert : salle, maison, poids du corps ; cardio ; cycle, grossesse, post-partum ; blessures et maladie ; kg ou lb.

### 2.4 Calories (v0.9.19 à v0.9.25, v0.9.29)

- ✓ Trois zones par niveau : conseillée, avec avertissement (orange), butée (rouge, verrou, secousse).
- ✓ Avant 18 ans : la butée est la zone conseillée.
- ✓ IMC de 30 et plus : déficit jusqu'à environ 1 % du poids par semaine.
- ✓ À chaque butée, rappel du réglage manuel dans Profil (sans limite).
- ✓ 3 mois sans règles : plus de déficit proposé.
- *À décider* (proposé le 14 décembre, pas validé) : limiter la durée d'un déficit fort (pause à la maintenance après 8 semaines), surplus confirmé à +1 500 au lieu de +2 000.

## 3. Les bugs

- ✓ **Pénalités du rang pendant la grossesse et le post-partum** : vérifié (v0.9.29), aucune semaine pénalisée pendant la grossesse ni les 12 semaines après la naissance ; un test le garantit.
- ✓ Corrections d'affichage (v0.9.26) : flou imbriqué dans les cartes (bandes et lueurs sous Chrome), reflet qui suivait la souris retiré, boutons − et + du poids qui se décalaient.
- ✓ Bas des cartes qui s'illuminait et clignotait sur Chrome Android (v0.9.34) : plus de flou d'arrière-plan sur les cartes, seulement sur ce qui flotte (onglets, feuilles). Confirmé réglé sur téléphone.
- ✓ **Passe générale** (v0.9.46) : installation neuve parcourue de bout en bout (présentation, séance, repas, onglets) sans erreur ; hors ligne couvert (tous les fichiers en cache, base d'aliments comprise) ; deux appareils couverts par les tests de fusion.
- ✓ **Changement de jour** (v0.9.46) : l'app restée ouverte ou en arrière-plan après minuit se redessine ; une séance oubliée ouverte jusqu'au lendemain compte pour son jour et sa durée est estimée (plus de « 1 200 min » dans le fil).
- **À tester sur téléphone** : rappels et notifications de fin de repos, installation de l'app (PWA), connexion Google sur un deuxième appareil.

## 4. Trier et prioriser les écrans

- ✓ **Accueil réduit à 3 cartes** (en grande partie) : la prochaine séance, « Aujourd'hui » (série, rang, anneaux, semaine, défi), le poids. Le rappel de sauvegarde n'apparaît que si la synchro ne passe plus.
- **Reste** : la carte du cycle s'ajoute en 4ᵉ quand le suivi est activé ; la fondre dans une 3ᵉ carte qui change selon le moment (cycle, poids, défi, conseil). Maquette avant/après d'abord.
- **Un seul système de récompense** : le rang absorbe les badges ; les défis restent côté amis. *À décider* : garder ou non les saisons du rang.
- **Une seule entrée pour la nutrition** : aujourd'hui, collations, bilan rapide et repas détaillés font trois façons de noter ; garder une entrée, avec le niveau de détail au choix.
- **Démarrage progressif** : un premier jour minimal, les fonctions se découvrent au fil des premières semaines (« Tu as fait 3 séances : voici ta récupération musculaire »).
- **Effets 3D et fond animé** : désactivés par défaut sur les téléphones peu puissants.

## 5. En faire une vraie app

- **Capacitor**, puis publication sur l'App Store et Google Play. Coûts : Apple 99 $ par an, Google 25 $ une fois, un Mac ou un service de build en ligne pour iOS.
- **Notifications push et rappels** : la cloche dans l'app existe déjà.
- **Sign in with Apple** : obligatoire sur l'App Store dès qu'il y a la connexion Google.
- **Apple Santé et Health Connect** : pas, poids, calories actives, fréquence cardiaque.
- **Minuteur de repos** sur l'écran verrouillé (Live Activities sur iPhone) et widget.
- **Démonstration de chaque exercice** (animation ou courte vidéo).
- **Traduction** : anglais d'abord, puis espagnol, portugais, allemand ; livres (lbs) ; base d'aliments internationale (Open Food Facts en complément de Ciqual).
- **Conformité** :
  - fiches de confidentialité des stores ;
  - âge minimum ;
  - données de santé (✓ consentement et chiffrement du cycle, v0.9.2 et v0.9.7) ;
  - suppression du compte (✓).
- **Test fermé** avec de vrais utilisateurs (100 à 500), en mesurant le retour à 7 et 30 jours.
- *Plus tard* : montre (valider une série depuis le poignet).

## Décisions en attente

- *Modèle payant* : freemium sans publicité, abonnement « Forme+ » pour le coach adaptatif, la nutrition adaptative et les analyses ; le social, le cycle, la grossesse et les signaux de santé restent gratuits. Première étude (14 décembre) : `docs/monetisation.md` (prix proposé 5,99 €/mois ou 39,99 €/an, essai 7 jours, offre fondateurs ; conversion visée 3 à 4 % des téléchargements). Prochaine étape conseillée : des compteurs anonymes pour mesurer la rétention.
- *Cible et discours* : piste discutée (débutants guidés d'abord, femmes ensuite), pas encore arrêtée.
- *Logo définitif* : le logo actuel est temporaire (maquettes à montrer avant tout changement).

## Écarté pour l'instant

- Messagerie entre amis (WhatsApp fait déjà le travail, modération lourde).
- Classements de force.
- Programmation selon les phases du cycle (« cycle syncing ») : pas de preuves solides, Forme s'adapte au ressenti.
