# Forme · le social

Tout ce qui touche aux amis, au fil, aux défis et au compte : ce qui existe, où c'est dans le code, les règles à ne pas casser, et ce qui reste à faire.
À mettre à jour à chaque changement du social.

## Les règles de toujours

- **Jamais de charges, de poids, de repas ni de cycle chez les amis.** On partage la régularité : séances, durée, séries, records (le nom de l'exercice, pas les kilos), rang, badges.
- **Le classement compte la régularité** (séances faites sur prévues), jamais la force : un débutant peut finir premier.
- **Pas de texte libre entre utilisateurs** pour l'instant (réactions toutes faites seulement) : l'app est ouverte dès 15 ans et il n'y a pas de modération.
- **Rien n'est public** : tout se voit entre amis acceptés des deux côtés. Pas de fil « Découvrir » avec des inconnus.
- Chaque séance peut être **retirée du fil** (« Ne pas partager » à la fin de la séance, « Retirer du fil » sur la carte) ; le partage se coupe dans Profil › Compte.
- **Bloquer et signaler** depuis la fiche d'un ami.

## Ce qui existe (v0.9.3)

### Compte
- Connexion **Google seule** pour l'instant (`CLOUD.google` dans `js/cloud.ts`). L'e-mail (code à 6 chiffres) est codé mais éteint (`CLOUD.email = false`) : il faut un service d'envoi (Gmail ou un domaine + Resend).
- Compte **facultatif** pour l'instant (`CLOUD.required = false`) : « Continuer sans compte » sur l'écran de connexion. À remettre à `true` quand l'e-mail marchera.
- Projet Google Cloud « Forme » (écran de consentement publié). Supabase : projet en Europe, offre gratuite.
- Page de confidentialité : `confidentialite.html` (liée depuis l'écran de compte et Profil › Compte).

### Clubs (`js/clubs.ts`, v0.9.9)
Clubs privés, sur invitation (lien `#c=CODE`, QR code ou code à 8 caractères) : la salle, les collègues, la famille. 30 membres au plus, 5 clubs par personne. Pas d'annuaire ni de clubs publics, pas de texte libre (rien à modérer).
- **Objectif de la semaine** calculé tout seul : `round(0,8 × somme des séances prévues par membre)` ; jauge colorée par membre (moi en corail, les autres dans l'ordre d'arrivée). Calcul : `clubWeek()`.
- **Série du club** : semaines d'affilée avec l'objectif atteint (la semaine en cours compte dès qu'elle l'est) ; alerte les 3 derniers jours si elle est en danger.
- **Régularité de la semaine** (faites sur prévues, jamais les charges), séances des 4 dernières semaines à tous, **fil du club** (séances et cardio des membres, réaction « Bravo »).
- **Défi du club** (v0.9.10) : un défi d'équipe pour le mois (séances ou minutes de cardio, objectif proposé ≈ objectif de la semaine × semaines du mois), lancé par n'importe quel membre, **un seul en cours par club** (`club_busy`). Chaque membre y est inscrit d'office par son app (`joinClubChallenges()`), sauf s'il l'a quitté (`social.chLeft`) ; il peut revenir avec « Participer ». Total de tous et ma part : `clubChallenge()`. Pas de ligne dans le fil des amis. Serveur : `challenges.guild`, `put_challenge(…, p_guild)`, `join_challenge` ouvert aux membres du club, scores lisibles par le club (`club_challenge()`).
- **Réglages** : renommer, couleur, changer le code (créateur) ; voir les membres, retirer (créateur), signaler ; quitter (le plus ancien membre devient créateur, le club vide disparaît).
- **Inviter un ami depuis l'app** (v0.9.17) : « Inviter » ouvre la liste de mes amis (à inviter, invité cette semaine, déjà membre) et, en dessous, le lien pour les autres. L'ami voit l'invitation en haut de Amis › Clubs (Rejoindre / Non merci), dans la cloche et sur l'accueil. Le code du club ne circule pas : `club_invite(p_guild, p_other)` (membre du club, ami, pas déjà membre, une invitation par ami et par club sur 7 jours, 30 par jour) écrit une relance `kind = 'club'`, `data = { g, n }` ; `club_answer(p_id, p_yes)` rejoint (mêmes limites que `join_guild`, l'invitant doit être encore membre) ou efface.
- Serveur : `create_guild`, `join_guild`, `leave_guild`, `kick_member`, `rename_guild`, `set_guild_color`, `new_guild_code` ; le fil et les réactions s'ouvrent aux membres d'un même club (`shares_guild`).

### Accueil des invités, parrainage, duel (v0.9.15)
- **Aperçu d'invitation** : qui ouvre un lien sans compte voit, sur l'écran de compte, qui l'invite et à quoi (« Léa t'invite dans le club … · 6 membres », le défi du club et sa jauge ; ou le défi reçu par lien). Lu sur le serveur sans compte par `invite_preview` : seulement le prénom, le nom du club, sa couleur, le nombre de membres et le défi en cours. Les codes (8 caractères parmi 32) ne se devinent pas.
- **Lien de club** : `#c=CODE~CODEAMI` (le club, et qui invite). Après l'inscription, l'invitant est noté (`set_inviter`) comme pour `#f=`.
- **Parrainage** : « Grâce à toi » dans Défis (nombre de comptes créés avec mon lien, `invite_count`), badge **Recruteur** à 3.
- **Modèles de défis** : 4 tuiles en haut de Défis (séances du mois, duel, cardio, en équipe).
- **Duel de la semaine** : un défi de type `p` à deux (x = l'ami défié), chacun en % de **son** programme de la semaine (une séance par jour, 100 % au plus). Gagné à la fin de la semaine si on fait mieux ; égalité possible. Seul l'ami défié peut le rejoindre (`join_challenge`). Proposé le week-end : il porte sur la semaine suivante. Jamais dans le fil. Badge **Duelliste** au premier duel gagné.

### La vie du fil (`js/feedlife.ts`, v0.9.16)
- **Commentaires** sous chaque ligne (séance ou moment) : 140 caractères, lus par ceux qui voient la ligne. Je supprime les miens et ceux de mes lignes ; je signale ceux des autres (ils disparaissent de mon fil). Pas de `<` ni `>`, 50 par jour, 100 par ligne, impossible avec quelqu'un que j'ai bloqué.
- **Cloche** en haut de l'accueil et d'Amis : demandes d'amis, réactions et commentaires sur mes lignes, « Je t'attends », propositions de séance à deux et de duel. Pastille = nouveautés depuis la dernière ouverture (`notifSeen`). Pas de notification push.
- **Visibilité** de chaque ligne : Amis et clubs (par défaut), Amis, Moi. Réglage des nouvelles séances dans Profil › Compte ; une puce sur mes lignes change celle d'une séance. Côté serveur : `data.v`, `sees_event()` dans la règle de lecture du fil, des réactions et des commentaires.
- **Silhouettes** face et dos sur chaque séance, muscles travaillés en couleur.
- **Faire cette séance** sur la séance d'un ami : mêmes exercices (`data.ex`, sans charges), avec mes charges connues ; hors programme (le programme ne change pas, mais la progression des exercices communs avance).
- **Séance à deux** depuis la fiche ami (« S'entraîner ensemble ») : l'ami reçoit le nom de la séance et ses exercices, et la lance d'un geste (cloche ou accueil). Une par jour et par ami.
- **Fiche ami** : régularité des 10 dernières semaines, trophées (badges), « Proposer un duel », « S'entraîner ensemble ».
- **Moments** (choix explicite, Profil › Compte, coupé par défaut) : nouveau rang et séries de semaines publiés dans le fil.

### Onglet « Amis » (`js/amis.ts`)
5e onglet de la barre du bas. Trois parties : **Fil**, **Défis** et **Clubs** (dans cet ordre depuis la v0.9.48 ; pastille rouge sur Défis quand un duel ou un défi d'ami attend).

Rangement du Fil depuis la v0.9.48 (maquette validée le 14 décembre) : demandes d'amis, carte **« Ta semaine »** (`weekCard()` : place au classement, séries à deux, duel ; un geste ouvre le classement complet, les séries ou le duel), **amis en ronds** (`friendsStrip()` : vert = séance aujourd'hui, flamme = série à deux, orange = 3 jours ou plus sans séance ; un geste ouvre la fiche, où se trouve « Motiver »), puis le fil. Cartes de séance compactes : chiffres sur une ligne, réactions en icônes groupées (nom en bulle d'aide et pour les lecteurs d'écran), dernier commentaire seulement quand ils sont repliés. La place du futur fil public est prévue sous le Fil (« Amis », « Abonnements », « Découvrir »), pas encore affichée.

- **Séries à deux** : semaines d'affilée où les deux amis ont fait leurs séances prévues. Automatique avec chaque ami (pas d'invitation à envoyer). La semaine en cours compte dès qu'elle est bouclée. Carte cerclée d'orange quand la série est en danger (2 derniers jours de la semaine, pas encore bouclée). Calcul : `duoStreak()`.
- **Classement de la semaine** : séances faites sur prévues, remis à zéro le lundi. Calcul : `weekBoard()`.
- **Fil** : une carte par séance avec nom, muscles travaillés (silhouettes), durée, séries, records, bandeau « Nouveau record · <exercice> », photo facultative, réactions, qui a réagi, badge « Avec <ami> » si deux amis ont fini à moins de 2 h d'écart (`togetherWith()`).
- **Réactions toutes faites** : Bravo, Costaud, En feu (`CHEERS` dans `js/friends.ts` ; les clés `bravo`, `force`, `feu` sont fixées par le serveur). Toucher la même réaction la retire.
- **Le Fil ne montre que mes amis et moi** : le serveur renvoie aussi les séances des membres de mes clubs, rangées à part (`gfeed` dans le cache, `cloudRefresh()`).
- **Tes amis** : en ronds ; la fiche donne rang, régularité, trophées, « Motiver » après 3 jours sans séance (une relance par jour au plus), duel, séance à deux. Le rond « + » ouvre Inviter / J'ai un code / Mon code.
- **Défis** (`defisHTML()`) : En cours (duel, mes défis, défis terminés repliés), À rejoindre (propositions de duel, défis des amis), Lancer un défi (4 modèles courts + « Sur mesure »), Partager (ma carte, bilan du mois, « J'ai un lien »), résumés reçus par lien, parrainage.
- Sans compte, l'onglet montre l'invitation à créer un compte et les défis par lien.

### Photo de séance
- Proposée sur l'écran de fin de séance (« Ajouter une photo pour tes amis »), **par défaut**, toujours facultative. Se coupe dans Profil › Compte (« Proposer une photo après la séance », `S.settings.feedPhoto`).
- Réduite à 1080 px (JPEG), envoyée dans l'espace de fichiers **« feed »**, dossier = identifiant du compte, nom = identifiant de la séance. Lisible par moi et mes amis seulement.
- La ligne du fil est marquée `ph: 1` par `set_event_photo` ; retirer la photo ou la séance supprime aussi le fichier.

### Accueil
- Une ligne discrète, la plus utile : demande d'ami, relance reçue, encouragement reçu, amis entraînés aujourd'hui (`onlineHomeLine()`). Sans compte, après 2 séances : « Entraîne-toi avec un ami ».

### Données et synchronisation (liées au compte, v0.9.7)
- Avec un compte, **le compte est la référence** ; chaque appareil en garde une copie (ouverture immédiate, hors ligne). Sans compte, tout reste sur le téléphone et rien n'est envoyé.
- Synchronisation dans les deux sens (`backupNow()` dans `js/sync.ts`) : à l'ouverture, au retour dans l'app, au retour du réseau, 20 s après une modification, en quittant l'app. Une petite requête (`updated_at`) suffit quand rien n'a changé ailleurs.
- **Fusion à trois** (`js/merge.ts`) : ce téléphone, le compte, et leur dernier état commun (« base », `forme.v3.base`). Changé d'un seul côté → on prend ce changement ; listes (séances, repas, pesées, règles, photos…) réunies élément par élément ; suppression propagée sans trace ; modifiée d'un côté et supprimée de l'autre → la modification reste ; vrai conflit sur une même valeur → ce téléphone gagne (le compte gagne à la toute première synchronisation, et le programme n'est jamais mélangé avec un autre).
- Garde-fous : téléphone vidé (données du navigateur effacées) = reprise du compte, jamais « tout supprimer » ; modification pendant l'échange = on recommence ; première connexion avec des données des deux côtés = réunies (copie de ce téléphone gardée dans `forme.v3.avant`).
- Restent sur le téléphone (`LOCAL_ONLY`) : séance en cours, date du dernier export, compte propriétaire. Cycle et grossesse : sur le compte seulement avec l'accord explicite (`S.settings.healthCloud`), sinon hors fusion.
- Photos de progression (espace privé « photos ») : mêmes règles, grâce à la liste des photos connues des deux côtés (`photoKnown`).
- Déconnexion : garder une copie ici, ou la retirer (téléphone prêté ou vendu). « Effacer » avec un compte efface aussi le compte (`cloudWipeData`), « Importer » remplace les deux.
- Écriture conditionnelle (v0.9.8) : `put_backup_if(…, p_expect)` refuse (« conflict ») si le compte a changé depuis la lecture (verrou sur la ligne : deux écritures ne se croisent pas) ; l'app relit, réunit et renvoie (4 essais). Serveur sans cette fonction : repli sur `put_backup`.

### Erreurs de l'app (v0.9.8)
- `js/errors.ts` : erreurs non prévues (window `error`, `unhandledrejection`) envoyées à `log_error` : version, écran, message, pile d'appels (noms de fichiers), type d'appareil. Ni compte, ni e-mail (masqués), ni données. Réseau et extensions ignorés ; 5 erreurs différentes au plus par ouverture ; jamais en développement.
- Table `app_errors` : aucune lecture ni écriture par l'API (seulement le tableau de bord Supabase › Table Editor). 300 par heure au plus, effacées après 90 jours. Ouverte aux téléphones sans compte (clé publique).
- Les piles d'appels pointent vers le code construit (`assets/index-….js:1:12345`) : la construction produit des fichiers `.map` (non chargés par l'app) pour retrouver la ligne du code source.

## Où sont les données (Supabase, `supabase/schema.sql`)

| Table / espace | Contenu | Qui lit |
|---|---|---|
| `profiles` | pseudo, code ami ; v0.9.53 : `bio`, `av` ('', 'lumi', 'photo'), `av_v`, `show_goal`, `goal`, `per_week` (vides si l'objectif n'est pas montré), `showcase` (3 badges), `created_at` | moi, mes amis, ceux avec qui j'ai une demande, membres de mes défis/guildes |
| `summaries` | résumé : `lp, total, m28, ws, rec, bd, last, pw, wk, w0, bl` (badges, v0.9.16) | moi, mes amis, membres de mes clubs |
| `friendships` | demandes et amitiés | les deux personnes |
| `feed` | lignes du fil (`data` : `n, min, sets, rec, g, rn, ex, km, ph, u, v` ; moments : `lp` ou `s`) | selon `v` (`sees_event`) : `a` amis et clubs, `f` amis, `m` moi ; effacées après 90 jours |
| `comments` | commentaires (140 caractères, pas de `<` `>`) | ceux qui voient la ligne ; 50 par jour, 100 par ligne |
| `cheers` | réactions | auteur, destinataire, amis et membres des clubs du destinataire |
| `nudges` | relances « Je t'attends », propositions de séance à deux (`kind = 'duo'`, `data` : `n, ex`) et invitations de club (`kind = 'club'`, `data` : `g, n`) | les deux personnes ; 30 jours |
| `challenges`, `challenge_members` | défis et scores (`guild` : défi du club) | membres, amis du créateur, membres du club |
| `guilds`, `guild_members` | clubs (nom, code, créateur, couleur 0 à 5) et leurs membres | membres |
| `blocks`, `reports` | blocages, signalements | moi (blocages) ; personne (signalements, lus dans le tableau de bord) |
| `backups` | sauvegarde du téléphone | moi |
| espace `photos` | photos de progression | moi |
| espace `feed` | photos de séance | moi, mes amis |
| espace `avatars` (v0.9.53) | photo de profil `<id>/a.jpg`, 256 Ko au plus | `can_read_avatar` : moi, ceux qui voient mon profil, les adultes si mon profil est public, l'équipe de modération ; jamais en cas de blocage |

Écritures : uniquement par des fonctions (`put_summary`, `post_event`, `set_event_photo`, `set_event_vis`, `cheer`, `add_comment`, `delete_comment`, `nudge`, `duo_invite`, `request_friend`…), jamais en direct sur les tables. Les tests (`tests/run.js`) vérifient ces règles sur `schema.sql`.

Résumé (`cloudSummary()` dans `js/cloud.ts`) : `pw` séances prévues par semaine, `wk` séances faites (semaine en cours puis les 9 d'avant), `w0` lundi de la semaine en cours. Un ami avec une version plus ancienne n'envoie pas `wk` : il n'apparaît ni dans les séries ni dans le classement jusqu'à sa mise à jour.

## Jusqu'où tient l'architecture (mesuré le 13 décembre 2026)

Mesures (`backupParts()` sur des comptes de synthèse, 4 séances par semaine) :

| Compte | Sauvegarde brute | Compressée (estimation réaliste) |
|---|---|---|
| 3 mois, sans repas notés | 47 Ko | ~10 Ko |
| 1 an, repas notés | 290 Ko | ~60–100 Ko |
| 1 an, repas + cycle | 310 Ko | ~60–100 Ko |
| 3 ans, repas + cycle | 920 Ko | ~200–300 Ko |

Photos : 1280 px (progression) ou 1080 px (séance), JPEG. ~50 Ko pour une image lisse, **~150–300 Ko pour une vraie photo de téléphone** (estimation, à vérifier sur de vraies photos).

Seuils (offre gratuite Supabase : 500 Mo de base, 1 Go de fichiers, ~5 Go de bande passante par mois ; à revérifier sur la page des tarifs) :

- **Bande passante** : la première limite. Avant la v0.9.4, chaque photo du fil était retéléchargée à chaque ouverture de l'app (jusqu'à ~50 Mo par mois et par utilisateur actif, soit **~100 utilisateurs**). Depuis, les photos sont gardées sur le téléphone (cache « forme-feed », 80 au plus) : chacune n'est téléchargée qu'une fois par ami.
- **Fichiers (1 Go)** : environ 3 à 5 Mo par utilisateur qui met des photos (progression + séances des 90 derniers jours, si les photos orphelines sont nettoyées), soit **~300 à 500 utilisateurs actifs avec photos**. Sans nettoyage, ça grossit sans fin.
- **Base (500 Mo)** : ~100 Ko par compte d'un an, soit **~3 000 à 5 000 comptes**.
- Connexions : 50 000 utilisateurs actifs par mois, loin devant.

Offre payante (~25 $ par mois + l'usage) : **~10 000 à 50 000 utilisateurs actifs** sans changer de code.

Au-delà (~50 000 à 100 000) :
1. Sauvegarde par morceaux (n'envoyer que ce qui a changé) au lieu de la sauvegarde entière.
2. Miniatures pour le fil, réseau de diffusion (CDN), nettoyage des photos orphelines.
3. Fil préparé à l'avance au lieu d'être reconstruit à chaque ouverture.
4. Remontée des plantages, suivi des coûts.

## Fichiers

- `js/amis.ts` : l'onglet (séries, classement, fil, photos de séance).
- `js/friends.ts` : actions (encourager, motiver, inviter, accepter…), écran de connexion, compte, ligne de l'accueil, accord santé.
- `js/cloud.ts` : requêtes Supabase, file d'envoi hors ligne, résumé, ligne du fil.
- `js/sync.ts` : synchronisation avec le compte et photos de progression.
- `js/merge.ts` : fusion à trois (pure, testée).
- `js/errors.ts` : rapports d'erreur.
- `js/social.ts` : défis et résumés par lien (sans compte ni serveur).
- `js/cards.ts` (v0.9.14) : cartes à partager (séance, défi, promotion, série, bilan du mois) en story, carré ou sur photo, avec QR code d'invitation ; charges masquées par défaut.
- `js/qr.ts` : QR codes dessinés par l'app.
- `js/feedlife.ts` (v0.9.16) : commentaires, cloche, fiche ami enrichie, séance à deux, « Faire cette séance », moments, visibilité.
- `js/profile.ts` (v0.9.53) : profil (photo, bio, objectif montré, vitrine), avatars chargés à la demande et gardés dans le cache du navigateur, « Modifier le profil », « Aperçu ».
- `supabase/schema.sql` + `supabase/README.md` : base, règles d'accès, installation.

## À faire, dans l'ordre envisagé

Vue d'ensemble de toute l'app (pas seulement le social) : [`a-faire.md`](a-faire.md).

1. ~~**Modération des commentaires**~~ : filtre de mots et règles d'âge faits en v0.9.49, écran de modération en v0.9.50.
3. **Bilan de l'année** partageable (façon « Year in Sport ») ; le bilan du mois est une carte depuis v0.9.14.
4. **Lancer une série à deux** de façon explicite (invitation, comme Duolingo) si les séries automatiques avec tout le monde font trop de bruit.
5. **Notifications push** (la cloche dans l'app existe depuis v0.9.16) : demande un service de notifications push.
6. **Photos de séance orphelines** (à faire avant ~300 utilisateurs avec photos, voir les seuils plus haut) : quand le serveur efface une ligne du fil après 90 jours, sa photo reste dans l'espace « feed ». Prévoir un nettoyage (fonction planifiée côté Supabase, ou à l'envoi suivant).
7. **E-mail** : connexion par code (domaine + Resend), puis compte obligatoire (`CLOUD.required = true`).
8. **Sign in with Apple** au moment de la sortie sur l'App Store.

Écartés pour l'instant : messagerie (WhatsApp fait déjà le travail, modération lourde), classements de force.

## Fil public : décisions du 14 décembre 2026

Le fil public (suivre des influenceurs, rejoindre une communauté) se **prépare maintenant** et s'ouvre après la sortie sur les stores. Décisions :
- **Profil public réservé aux adultes (18 ans et plus), et seulement sur choix** : coupé par défaut ; les 15-17 ans restent entre amis, sans profil public ni apparition dans « Découvrir ».
- **Inconnus : réactions et commentaires** sur une séance publique. Il faut donc, avant l'ouverture : filtre de mots, limite par jour, signalement traité (au début par l'éditeur de l'app), blocage, et la possibilité de couper les commentaires d'inconnus sur son profil.
- **S'abonner librement**, sans accord (comme Strava ou Instagram en public) : on voit les séances publiques de la personne, rien d'autre. L'amitié reste à double accord et garde ses avantages (séries à deux, duel, séance à deux, fil complet).
- Les règles de toujours tiennent : jamais de charges, de poids, de repas ni de cycle, même en public ; une séance n'est publique que si son auteur l'a choisi.
- **Préparé en v0.9.49** (installé sur Supabase le 14 décembre, coupé dans l'app par `CLOUD.publicFeed = false`, `js/public.ts`) :
  - profil : `adult` (envoyé par l'app d'après l'âge du profil), `pub`, `handle` (nom public unique, 3 à 20 caractères `a-z 0-9 _ .`, sans mot interdit), `strangers_cm` ; fonction `set_public` (repasser en privé remet les lignes publiques en « Amis et clubs », un mineur perd ses abonnements) ;
  - `follows` (abonnements sans accord, 500 au plus, 100 par jour ; un blocage les efface ; `drop_follower` retire un abonné) ;
  - lignes : visibilité `p` (« Public ») permise seulement avec un profil public ; les amis et clubs la voient comme `a` ; la table du fil reste fermée aux inconnus ;
  - lecture : `public_feed('follow' | 'discover')` (14 derniers jours, 30 lignes, séances et cardio, jamais le code ami), `public_people()` (profils publics les plus réguliers : m28, ws, rang), `public_extras(ids)` (réactions, commentaires et prénoms des lignes publiques affichées, pour que l'actualisation des amis ne télécharge pas ceux de tout le monde), `public_names(ids)` ;
  - réagir et commenter : un inconnu adulte peut, sauf si l'auteur a coupé les commentaires d'inconnus (`closed`) ; 20 commentaires d'inconnu par jour ;
  - **filtre de mots** (`banned_words`, illisible par l'API, `clean_text()`) : appliqué à tous les commentaires, amis compris (`bad_words`) ; la liste se complète dans l'éditeur SQL ;
  - **photos de séance** : lisibles seulement par qui voit la ligne (`can_read_photo`), ce qui règle aussi la photo d'une séance passée en « Moi ».
- Dans l'app (visible quand l'interrupteur sera mis) : « Amis / Abonnements / Découvrir » sous le Fil pour les 18 ans et plus, profils à suivre, bouton Suivre sur chaque séance publique, réglage « Profil public » dans Profil › Compte, « Public » dans la visibilité des séances.
- **Fait en v0.9.50** (SQL installé le 14 décembre) :
  - `public_profile(id)` : fiche d'un profil public (prénom, @nom, abonnés, abonnements, m28, ws, séances « Public » des 30 derniers jours ; jamais de charges) ; `my_follows()` : mes abonnés et abonnements ;
  - `report_item(kind, ref, target, reason)` : signaler un commentaire, une séance ou un profil (le serveur retrouve l'auteur, doublons ignorés, 10 par jour) ; `reports` gagne `kind`, `ref`, `status`, `handled_at` ; les signalements traités sont effacés au bout d'un an ;
  - modération : table `admins` (illisible par l'API), `is_admin()`, `mod_queue()`, `mod_action(id, 'dismiss' | 'remove' | 'suspend')`. Suspendre = profil public coupé 30 jours (`pub_ban_until`), séances publiques remises en « Amis et clubs », plus de commentaires chez les inconnus. Un commentaire signalé par 3 personnes est caché du fil public en attendant ;
  - app : fiche profil (toucher le nom sur une séance publique), « Abonnés et abonnements » dans Profil › Compte, « Signaler » sous une séance publique, ligne « Modération » dans Profil › Compte pour les modérateurs ;
  - `public/conditions.html` (conditions d'utilisation) et `confidentialite.html` (signalements, âge 18+, profil public) ; lien depuis Profil › Compte et depuis le réglage « Profil public ».
- **Devenir modérateur** : dans l'éditeur SQL de Supabase, `insert into public.admins select id from auth.users where email = '<ton e-mail>';`.
- **Bande passante (mesurée le 14 décembre)** : sortie réelle du mois ~29 Mo pour tout le projet. Une ouverture de Découvrir = `public_feed` (30 lignes, ~13 Ko brut) + `public_people` (~2 Ko) + `public_extras` (~10 à 25 Ko), soit ~10 Ko compressés, gardés 2 minutes. Les photos (~150 à 300 Ko) ne sont téléchargées que sur « Voir la photo » puis gardées sur le téléphone. Ordre de grandeur : ~1 Mo par mois et par utilisateur pour le texte, ~30 Mo s'il ouvre 5 photos par jour. Avec l'offre gratuite (5 Go), ~150 utilisateurs publics très actifs ; offre payante (250 Go) ~8 000. **Miniatures faites en v0.9.52** (~600 px, ~50 Ko) : Découvrir montre la miniature, la photo entière seulement au toucher.
- **Ouvert le 14 décembre 2026 (v0.9.51)**, avant les stores, à la demande de l'éditeur. Modérateur en place (table `admins`). Essai à deux comptes réels joué sur la base dans une transaction annulée (10 étapes : séance publique, Découvrir, Abonnements, fiche, commentaire et réaction, mot interdit refusé, signalement, file de modération, retrait du public, abonnés) : tout passe, rien n'est resté. Refermer = `CLOUD.publicFeed = false`.

## Inspirations (étude du 13 décembre 2026)

- **Strava** : bravos et commentaires (14 milliards de bravos en 2025 ; 3,1 fois plus avec une photo), clubs (1 million), défis de groupe privés, activités de groupe, bilan annuel, confidentialité par activité.
- **Hevy** : fil des gens suivis, j'aime et commentaires, partage en story, séance visible par soi seul.
- **Duolingo** : séries entre amis (+22 % de leçons faites selon eux), quêtes entre amis, ligues.
