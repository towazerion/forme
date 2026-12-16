# Audit complet de Forme (v0.9.68, 16 décembre 2026)

Méthode : lecture de tout le code, du schéma Supabase et du README, découpée en quatre axes (logique d'entraînement, sécurité et données, architecture et accessibilité, produit et sciences du sport). S'y ajoutent un parcours complet en vue mobile avec un profil neuf (présentation, séance, repas, profil) et des scripts de vérification lancés sur les cas douteux.
État de départ : `npm test` 209/209, build OK, aucune erreur dans la console.

Légende : **[vérifié]** = reproduit par un script, dans le navigateur ou lu sans ambiguïté dans le code.

---

## 1. À corriger tout de suite (bugs graves en production)

| # | Problème | Où | Effet |
|---|---|---|---|
| C1 | **Les exercices au poids du corps ne peuvent pas être validés** [vérifié] | `main.ts:535` : le contrôle « Choisis d'abord la charge » oublie `!it.bw` (l'écran de séance, lui, le prévoit, `session.ts:41`) | « Exercice réussi », « Tout fait », « Trop facile » et « Raté » sont refusés sur Pompes, Tractions, Planche… Les programmes « Poids du corps » et « Sans matériel » ne progressent jamais. |
| C2 | **Faille XSS dans le fil d'amis et le fil public** [vérifié] | `amis.ts:134-142`, `public.ts:149-151` : `d.min`, `d.sets`, `d.rec` affichés sans échappement ; `post_event` (schema.sql:298) accepte n'importe quel JSON | Un compte malveillant publie `min: "<img onerror=…>"`, et le code s'exécute chez ses amis, ses co-membres de club ou tout visiteur de son profil public. Il peut voler le jeton de connexion (dans localStorage), lire leurs sauvegardes et photos, et se propager. |
| C3 | **Une donnée locale mal formée peut effacer tout l'historique** [vérifié] | `core.ts:539-546` + `save()` | Si `hydrate()` plante (ex. `templates: null`), l'app repart de zéro **sans essayer la copie de secours**, puis écrase cette copie au premier enregistrement. Le lendemain, tout est perdu. |
| C4 | **Remplacer un exercice en semaine de décharge, en reprise ou en cycle reprend la charge de l'ancien** [vérifié] | `main.ts:375-388` (`swap-pick`) : garde `base`, `back`, `pz`… | Chest press 100 kg remplacé par Leg extension → la Leg extension passe à 100 kg dans le programme. |
| C5 | **Mémoire pleine : plus rien n'est enregistré, et la sauvegarde en ligne s'arrête aussi** | `core.ts:565-578` : la copie de secours est écrite avant les vraies données, dans le même `try`, et `backupSoon()` est dans ce `try` | Il existe 4 copies complètes des données (principale, secours, base de synchro, « avant »). Le quota Safari (~5 Mo) est donc atteint vers 1,2 Mo de vraies données. |

---

## 2. Sécurité et vie privée

**Important**
- **Aucune CSP** (`index.html`) : possible en balise `<meta>` sur GitHub Pages. C'est la deuxième ligne de défense contre une XSS comme C2.
- **Un lien de club fait rejoindre sans confirmation** (`clubs.ts:223`). Quelqu'un envoie `#c=CODE`, la victime connectée rejoint le club et ouvre son fil et ses photos de séance à l'auteur du lien. → Feuille de confirmation avec aperçu avant `join_guild`.
- **Défis falsifiables** :
  - `set_score` accepte un score après la fin du défi.
  - Dans un défi de club, un seul membre qui envoie 100 000 fait réussir tout le monde.
  - `put_challenge` avec un id existant contourne toutes les règles de `join_challenge` : duel réservé, limite de places, défi terminé.
- **Données de santé sur le serveur** : poids, mensurations et repas partent toujours dans la sauvegarde en ligne. Seul le cycle dépend d'un accord. Le commentaire « chiffré par le serveur » (`schema.sql:481`) est trompeur. → Étendre l'accord (RGPD art. 9) ou rétablir le chiffrement côté client.
- **Âge adulte simplement déclaré** pour accéder au fil public et aux commentaires d'inconnus.

**Mineur**
- `profiles` : toutes les colonnes (`invited_by`, `adult`, `pub_ban_until`…) sont lisibles par quiconque voit le profil, y compris une simple demande d'ami en attente ou un co-participant de défi.
- `public_extras` renvoie les prénoms de personnes non publiques qui ont réagi.
- Suppression de compte : une erreur de listage des photos du fil est avalée, donc des photos peuvent rester. Les purges (90 j…) ne se font qu'à la prochaine écriture → `pg_cron`.
- `log_error` : un quota global de 300/h, ouvert sans compte, permet de faire taire tous les vrais rapports d'erreur.
- Déconnexion sans `?scope=local` : déconnecte tous les appareils, qui vident ensuite leur file d'envoi en silence (à vérifier).
- Import de sauvegarde JSON non validé. Plusieurs `value="${…}"` ne sont pas échappés (`settings.ts:201`, `progress.ts:145`, `mama.ts:355`, `cardio.ts:382`). Un fichier piégé injecte du code, ensuite synchronisé.
- Modération : `set_profile`, `create_guild`, `rename_guild` et `put_challenge` n'appellent pas `clean_text`.

**Sain** : RLS sur toutes les tables. Toutes les fonctions SECURITY DEFINER vérifient `me()` avec `search_path=''`. Stockage privé par dossier. Le cycle n'est jamais visible des amis. Échappement présent partout ailleurs (~310 `esc(`).

---

## 3. Logique d'entraînement et données

**Important**
- **Paliers de 1,25 kg arrondis au dixième** [vérifié] : 50 → 51,3 → 52,6… Les charges ne tombent plus sur les disques (`session.ts:329/445/452`). → Arrondir au centième.
- **Synchro entre appareils** :
  - La fusion se fait champ par champ sur `w` et `reps` [vérifié] : téléphone 50×11 + tablette 52,5×8 donnent 52,5×11.
  - kg/lb mélangés après une synchro [vérifié].
  - Si la base de synchro est perdue, c'est le compte qui gagne et les suppressions reviennent.
- **« Tu stagnes » juste après une baisse voulue** (reprise, décharge, séance douce) [vérifié]. Cela peut même déclencher une proposition de décharge.
- **Changer le nombre de séances par semaine réécrit le passé** [vérifié] : la meilleure série de semaines tombe à 0 et des badges gagnés sont retirés (`rank.ts:147`).
- **Durée de cardio non plafonnée** : téléphone verrouillé jusqu'au lendemain → séance de 14 h (fausse les badges et ce que voient les amis).
- **Échecs répétés à la charge minimale** : le bas de fourchette descend pour toujours (8 → 6 → 4 → … → 1 rep).
- **Séance validée en sautant presque tout** [vérifié dans le navigateur] : 1 exercice fait, 5 passés, 1 minute → « Séance validée », progrès, badge, niveau Bronze, et la séance compte pour la série et les défis. → Seuil minimal (ex. au moins la moitié des exercices) avant de compter.

**Mineur**
- Aucune validation des données relues (`null`, `NaN`) : une sauvegarde en ligne mal formée fait planter la synchro à chaque essai, en silence.
- 4 formules de force max différentes : une planche de 60 s avec 10 kg de lest donne « 30 kg de force max ».
- Lest ignoré dans le niveau de force : des tractions +20 kg × 5 valent moins que 12 tractions sans lest.
- L'ordre du tableau `S.sessions` sert d'ordre chronologique.
- `platesFor` affiche « barre seule » sous le poids de la barre, sans avertir.
- Caches périmés (`pausesEff`), `levelState` recalculé plusieurs fois par rendu.
- Code de remplacement d'exercice dupliqué (`careAdjust` / `swap-pick`, cause de C4).

---

## 4. Sciences du sport (programmation)

**Solide** :
- double progression ;
- variantes plus faciles ou plus dures ;
- filtres âge, IMC et niveau ;
- cardio progressif en paliers ;
- Mifflin-St Jeor avec planchers ;
- grossesse et post-partum sourcés ;
- pas de « cycle syncing » ;
- signaux d'alerte blessure.

**À revoir** :
1. **Alerte « muscles en récupération » quasi permanente** [vérifié dans le code]. Les gros muscles sont comptés à 72 h, or un full body 3×/semaine les retravaille à 48 h. L'accueil dit presque à chaque séance « vas-y plus doucement, ou choisis une autre séance » : c'est contradictoire et démotivant.
2. **Volume généré incohérent avec les fourchettes de l'app** (simulation de 7 profils) :
   - Débutant 3×45 min : pectoraux 6 séries/sem, bras 2, sous les fourchettes affichées dans Progrès.
   - Intermédiaire haut/bas : pectoraux 7 contre dos 13 et jambes 14.
   - Confirmé 6 j : dos 28, quadriceps 22, abdos 18, au-dessus des plafonds. La boucle de remplissage met 3 polyarticulaires lourds à 5 séries d'affilée.
   - Une seule fourchette pour tous les niveaux, et aucun crédit aux muscles secondaires.
3. Hip thrust en 4-6 reps en objectif force. Repos de 150 s sur du 4-6 RM (180 s est la norme).
4. Full body B débutant : les **Extensions lombaires** servent de premier exercice (créneau « charnière »).
5. Durées annoncées sous-estimées d'environ 10-15 min (échauffement et installation non comptés).
6. Paliers de 2 kg sur les haltères d'isolation (+25 % sur un curl à 8 kg). Aucun inventaire d'haltères à la maison, donc des charges impossibles.
7. Protéines à 2,2 g/kg du poids **total** : ~240 g/j pour 110 kg. → Utiliser le poids visé si IMC ≥ 30.
8. « Surtout du cardio » à 2-4 j : 0 ou 1 séance de renfo, sous le repère OMS de 2 par semaine.
9. `careSwap` ne filtre ni le niveau ni l'âge.
10. Décharge réservée au mode avancé.
11. Facteurs machine → barre fixes dans le niveau de force (presse 0,5…) : peu fiables d'une machine à l'autre, alors qu'ils décident du passage Débutant → Intermédiaire.

---

## 5. Expérience utilisateur (constatée en vue mobile)

- **« Passer » la présentation laisse le programme personnel d'origine** : Push avec Chest press convergente, objectif 75 kg (+5 kg), 3 000 kcal. Des valeurs par défaut neutres seraient plus sûres (ou rendre la présentation obligatoire, en 3 questions minimum).
- **Charge à choisir avant toute série** : la charge suggérée (« Suggestion : 27,5 kg ») est affichée, mais « Série 1 terminée » et « Tout fait » restent bloqués tant qu'on n'a pas ouvert le sélecteur et validé. → Pré-remplir avec la suggestion, ou un bouton « Prendre 27,5 kg ». Un appui de moins par exercice, à chaque première fois.
- **Décalages de mise en page** :
  - choisir « Femme » déplie la section cycle sous les champs âge/taille/poids ;
  - l'encart de conseil disparaît après le choix de la charge ;
  - la feuille de présentation change de hauteur pendant son animation.

  Ces décalages font rater des appuis (constaté 3 fois pendant le test).
- Bouton « Suivant » hors écran à l'étape Rythme : il faut faire défiler la feuille.
- Le minuteur de repos flotte par-dessus le bas de la carte d'exercice.
- Après la dernière série, il faut encore toucher « Exercice réussi » (pourrait se valider seul).
- Empilement de célébrations en fin de première séance : confettis, Nouveau niveau, badge, fiche niveau de force.
- Petites coquilles : « 1 progressions ». 4 séances proposées par défaut à un débutant (3 serait plus réaliste).
- **Le programme n'a pas d'onglet** : il est caché derrière l'avatar, alors que le social a un onglet entier.
- **Le mode avancé cache des fonctions de base** : noter chaque série (reps et charge), ajouter un exercice en séance, séance libre, RIR.
- **Exercice perso via `prompt()`** natif, sans muscle ni matériel : il est ignoré par les séries par muscle, la récupération, le niveau et le module blessure.
- **Poids du social et de la gamification** : ~31 % du code (hors Ciqual) contre ~23 % pour l'entraînement. Série, joker, pauses, niveau, ancien rang, 19 badges, défis, duels, clubs, fil amis, fil public modéré, 3 formats de cartes, QR. Le fil public modéré est un risque légal et opérationnel lourd pour une petite équipe (DSA, mineurs).
- README incohérent : « sans dépendance ni serveur », programmes par jours, sections en double, 15 badges contre 19.

---

## 6. Architecture, performance, accessibilité

**Mesures** :
- JS initial 633 Ko (220 Ko gzip) ; Ciqual 198 Ko chargé à la demande (bien) ; CSS 183 Ko ;
- ~1,6 Mo précachés par le service worker ;
- `strict: false`, 282 `any` (2 453 erreurs en `--strict`).

- **Un seul gros bundle** chargé au démarrage. → `import()` par fonctionnalité : cycle/mama, cardio, social, cartes et QR, WebGL.
- **Dépendances circulaires partout** : « l'ordre d'import compte », 19 gardes `typeof X === 'function'`. Un import déplacé peut casser l'app sans erreur TypeScript. Cela bloque le découpage.
- **`main.ts` fait 1 028 lignes** : présentation, ~165 actions, un gestionnaire `change` géant, le service worker. → Un registre d'actions où chaque module s'enregistre.
- **TypeScript non strict** : c'est ce qui a laissé passer C1 et C4. → `strictNullChecks` puis `noImplicitAny`, module par module.
- **Aucun test d'interface ni de bout en bout** : `ui.ts` 0/28 exports testés, `nutrition.ts` 1/32. Rien sur les clics, les feuilles, l'import, le hors-ligne. C1 l'aurait été par un simple test « faire une séance de pompes ».
- **CI minimale** : ni ESLint, ni Playwright, ni axe/Lighthouse, ni budget de taille, ni Dependabot ; publication directe sur main.
- **Accessibilité** :
  - feuilles sans piège de focus et fond non `inert` ; la célébration n'est pas un dialogue ;
  - texte `--faint` à 3,0:1 de contraste (minimum 4,5) ;
  - 446 tailles de police en px, 0 en rem : le réglage de taille du téléphone est ignoré ;
  - `button.plain` sous 44 px.
- **Manifest** : icône maskable = icône normale (risque de rognage) ; pas de `shortcuts`, `screenshots`, `id` ; `theme_color` sombre contre méta claire ; `background_color` différent du fond, d'où un flash au lancement. iOS : pas d'écran de lancement ni de `status-bar-style`.
- **Service worker** :
  - tout échec réseau renvoie du HTML, même pour une image ;
  - un seul fichier manquant fait échouer l'installation des 26 fichiers ;
  - le cache Google Fonts est du code mort.
- **Batterie** : `setInterval` 250 ms permanent, `MutationObserver` sur tout le `body`, `save()` synchrone de tout l'état à chaque frappe.
- **Sourcemaps publiées sur Pages** (~2 Mo) ; version dans `package.json` restée à 0.9.4.

**Bon** :
- délégation d'événements unique ;
- échappement quasi systématique ;
- police auto-hébergée ;
- thème appliqué sans flash ;
- WebGL mis en pause hors écran ;
- `prefers-reduced-motion` respecté ;
- mise à jour du SW proposée et non forcée ;
- CI qui bloque si un test échoue.

---

## 7. Ce qui manque face aux apps leaders

Déjà présent, donc à ne pas refaire :
- supersets, RIR, échauffement, disques ;
- minuteur avec notification ;
- 1RM et records, séries par muscle, décharge, blocs ;
- code-barres Open Food Facts, glucides et lipides ;
- photos et mensurations ;
- sauvegarde JSON, rappels `.ics`.

Manque :
1. **Démos visuelles des exercices** (aucune image ni animation ; 35 exercices sur 141 sans consigne). Le plus gros manque pour un débutant.
2. **Noter chaque série pour tout le monde** (Strong et Hevy le font par défaut).
3. **Inventaire d'haltères** (fixes ou réglables) pour la maison.
4. **Notifications push** (rappel de séance, série en danger) via le Supabase existant, à la place des `.ics`.
5. **Export CSV et import Strong/Hevy.**
6. **Vraie fiche « exercice perso »** (muscle, matériel, poids du corps).
7. Mensurations complètes (hanches, cou, mollet, % de gras), eau, suivi sommeil et énergie.
8. Carte du volume hebdomadaire par muscle (la silhouette montre seulement la récupération).
9. Ceinture cardio Bluetooth (Web Bluetooth, Chrome Android) et zones de fréquence cardiaque.
10. Santé connectée (Health Connect / HealthKit) : impossible en PWA pure, il faudrait une coque native.
11. Anglais.

---

## 8. Propositions, par lots

### Lot A : correctifs urgents (≈ 1 jour, à publier vite)
- C1 poids du corps, C2 XSS (échappement client et liste blanche dans `post_event`, `duo_invite`, `put_summary`), C3 copie de secours, C4 remplacement, C5 ordre d'écriture.
- CSP en balise meta.
- Confirmation avant de rejoindre un club.
- Arrondi des paliers au centième. Cardio plafonné. Seuil minimal pour qu'une séance compte.
- Tests de non-régression pour chacun.

### Lot B : justesse de l'entraînement (≈ 2-3 jours)
- Alerte de récupération cohérente avec le programme.
- Volume équilibré par muscle, fourchettes par niveau, synergistes à 0,5, maximum 4 séries par exercice.
- Stagnation qui ignore les baisses voulues ; historique de l'objectif hebdo (badges qui restent gagnés).
- Plancher de reps ; protéines si IMC ≥ 30 ; 2 renfos minimum en cardio ; `careSwap` filtré ; hip thrust ; extensions lombaires jamais en premier ; durées réalistes.
- Fusion de synchro par bloc de progression, et unités stockées en kg.

### Lot C : fluidité au quotidien (≈ 2-3 jours)
- Charge suggérée pré-remplie (un appui de moins).
- Validation automatique après la dernière série.
- Suppression des décalages de mise en page ; « Suivant » toujours visible.
- Valeurs par défaut neutres si on passe la présentation.
- Noter chaque série disponible sans mode avancé.
- Fiche « exercice perso ».
- Inventaire d'haltères.
- Raccourcis PWA (Démarrer la séance, Ajouter un repas, Me peser).

### Lot D : solidité technique (≈ 1 semaine, au fil de l'eau)
- Playwright avec 6 parcours (présentation, séance muscu, séance poids du corps, repas, hors-ligne, import), plus axe.
- ESLint avec `no-cycle`.
- Registre d'actions ; découpage de `main.ts` ; code splitting ; budget de taille.
- `strictNullChecks` progressif ; validation des données dans `hydrate`.
- Base de synchro et historique dans IndexedDB.
- Accessibilité : `inert`, contraste, rem.
- Manifest et iOS ; SW (repli HTML limité aux navigations).
- Sourcemaps hors de Pages ; une seule version.

### Lot E : décisions produit (à trancher ensemble)
- **Démos visuelles** (silhouettes 2 poses par schéma de mouvement, ~10 schémas pour 141 exercices).
- **Notifications push.**
- **Place du social** : garder le fil public modéré ou le mettre en veille ? Donner un onglet au Programme ? Regrouper série, niveau et badges ?
- **Santé et RGPD** : chiffrer la sauvegarde en ligne ou étendre l'accord ?
- Export CSV / import Strong-Hevy ; ceinture cardio ; anglais ; coque native pour Health Connect.
