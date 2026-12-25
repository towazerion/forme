# Mode en ligne : mise en route Supabase

Le projet est branché (`CLOUD` dans `js/cloud.ts`). L'app s'ouvre sur l'écran de connexion ; pour l'instant on peut continuer sans compte (`CLOUD.required`), seules les fonctions en ligne en demandent un.

## Ce qui est prêt
- `supabase/schema.sql` : tables, règles d'accès, fonctions d'écriture. Vérifié sur Postgres (PGlite) : amis, fil, encouragements, relances, blocage, défis d'équipe, sauvegarde, suppression de compte, accès interdits. **Rejouer le fichier entier après chaque mise à jour** : il n'efface rien.
- `js/cloud.ts` (connexion, file d'envoi), `js/sync.ts` (sauvegarde), `js/friends.ts` (écrans). Testés dans `tests/run.js`.
- Pas encore d'écran pour les guildes (le schéma les prévoit).

## Ce qui part en ligne, et rien d'autre
| Donnée | Qui la voit |
|---|---|
| Pseudo, code ami | Moi, mes amis, les demandes en cours, les membres de mes guildes et de mes défis |
| Résumé (rang, séances, régularité, records, badges, date de la dernière séance) | Moi, mes amis, les membres de mes guildes |
| Lignes de fil (« Push, 50 min, 16 séries, 1 record ») et encouragements | Moi et mes amis |
| Relances « Motiver » | L'ami concerné |
| Défis et scores | Les participants (et les amis de celui qui l'a lancé, pour le rejoindre) |
| Sauvegarde : entraînement, nutrition, réglages | Moi seul (lisible techniquement par le service) |
| Sauvegarde : cycle, grossesse, post-partum (seulement avec un accord explicite, demandé à part) | Moi seul (lisible techniquement par le service) |
| Adresse e-mail | Personne (seulement Supabase, pour envoyer le code) |

Jamais montré aux amis : les charges, le tonnage, le poids du corps, les repas, les mensurations, les photos, le cycle. Les photos de progrès sont seulement sauvegardées, dans un espace privé que seul le compte peut ouvrir.

## Créer le projet (environ 10 minutes)
1. Créer un compte sur supabase.com, puis **New project** :
   - Region : **Europe** (Paris ou Francfort) ;
   - mot de passe de la base : le garder dans un gestionnaire de mots de passe, l'app n'en a pas besoin.
2. **SQL Editor › New query** : coller tout `supabase/schema.sql`, puis **Run**. On peut le relancer sans risque après une mise à jour du fichier.
3. **Authentication › Sign In / Providers › Email** :
   - Email activé, « Confirm email » activé ;
   - Email OTP Length : **6**.
4. **Authentication › Emails › Templates** : dans « Magic Link » **et** « Confirm signup », mettre le code dans le message à la place du lien, par exemple :
   ```
   <h2>Ton code Forme</h2>
   <p>{{ .Token }}</p>
   <p>Il expire dans une heure. Si tu n'as rien demandé, ignore ce message.</p>
   ```
5. **Project Settings › API** : copier **Project URL** et la clé **anon / publishable** dans `js/cloud.ts` :
   ```js
   const CLOUD = { url: 'https://xxxx.supabase.co', key: 'eyJ…' };
   ```
   Cette clé est faite pour être publique. **Ne jamais** mettre la clé `service_role` / `secret` dans l'app.
6. **Envoi des e-mails : obligatoire.** Le service fourni par Supabase n'envoie qu'aux membres de l'équipe du projet (2 par heure) et, sur les projets gratuits récents, interdit de modifier les modèles. Donc **Authentication › Emails › SMTP Settings** :
   - en attendant un domaine : une adresse Gmail dédiée, avec la validation en deux étapes et un **mot de passe d'application** ; Host `smtp.gmail.com`, Port `465`, Username et Sender email = cette adresse, Sender name `Forme` ;
   - avec un domaine : Resend (gratuit jusqu'à 3 000 e-mails par mois), domaine vérifié.
   Puis régler les modèles (étape 4) et **Authentication › Rate Limits** (e-mails par heure).
7. **Connexion avec Google** (facultatif, conseillé) :
   - Google Cloud Console › API et services › **Écran de consentement OAuth** : type Externe, nom « Forme », adresse de contact ;
   - **Identifiants › Créer › ID client OAuth › Application Web** ; Origines JavaScript autorisées : `https://towazerion.github.io` (et `http://localhost:5173` pour les essais) ;
   - Supabase › **Authentication › Sign In / Providers › Google** : activer, coller l'ID client et le code secret (le code secret ne va jamais dans l'app) ;
   - mettre l'ID client dans `js/cloud.ts` (`CLOUD.google`) : il est public, comme la clé anon.
   Le bouton est celui de Google (Google Identity Services) : il s'ouvre dans l'app, sans redirection, donc il marche aussi dans l'app installée. Le script de Google n'est chargé que sur l'écran de compte.

## À savoir
- Formule gratuite : 500 Mo de données et 50 000 utilisateurs actifs par mois. Le projet **se met en pause après 7 jours sans activité** (on le relance d'un clic dans le tableau de bord). La formule Pro (25 $/mois) n'a pas de pause.
- Signalements : table `reports`, à lire dans **Table Editor**.
- Suppression de compte : fonction `delete_me()`. Elle efface tout ce qui est en ligne ; l'app efface ensuite le téléphone.
- Limites contre les abus : 30 demandes d'ami en attente, 200 amis, 30 lignes de fil par jour, 5 guildes par personne, 30 membres par guilde, 50 défis.
- Avec Capacitor plus tard : la connexion par code ne change pas. Pour Google, passer par la connexion native (plugin) et `signInWithIdToken`, même échange côté Supabase. Sur iPhone, Apple exigera aussi « Se connecter avec Apple » dès qu'une connexion Google est proposée.
