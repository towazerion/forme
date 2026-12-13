# Mode en ligne : mise en route Supabase

Le projet est branché (`CLOUD` dans `js/cloud.js`). Le compte est obligatoire : l'app s'ouvre sur l'écran de connexion tant qu'on n'est pas connecté.

## Ce qui est prêt
- `supabase/schema.sql` : tables, règles d'accès, fonctions d'écriture. Vérifié sur Postgres (PGlite) : amis, fil, encouragements, relances, blocage, défis d'équipe, sauvegarde, suppression de compte, accès interdits. **Rejouer le fichier entier après chaque mise à jour** : il n'efface rien.
- `js/cloud.js` (connexion, file d'envoi), `js/sync.js` (sauvegarde, chiffrement), `js/friends.js` (écrans). Testés dans `tests/run.js`.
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
| Sauvegarde : cycle, grossesse, post-partum | Personne : chiffré sur le téléphone avec le code de récupération |
| Adresse e-mail | Personne (seulement Supabase, pour envoyer le code) |

Jamais montré aux amis : les charges, le tonnage, le poids du corps, les repas, les mensurations, les photos, le cycle. Les photos ne partent pas du tout.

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
5. **Project Settings › API** : copier **Project URL** et la clé **anon / publishable** dans `js/cloud.js` :
   ```js
   const CLOUD = { url: 'https://xxxx.supabase.co', key: 'eyJ…' };
   ```
   Cette clé est faite pour être publique. **Ne jamais** mettre la clé `service_role` / `secret` dans l'app.
6. Avant la sortie publique : **Authentication › SMTP** avec un vrai service d'envoi (Resend, Brevo…). Le service d'e-mail fourni par Supabase est limité à quelques messages par heure, ce qui suffit pour les tests.

## À savoir
- Formule gratuite : 500 Mo de données et 50 000 utilisateurs actifs par mois. Le projet **se met en pause après 7 jours sans activité** (on le relance d'un clic dans le tableau de bord). La formule Pro (25 $/mois) n'a pas de pause.
- Signalements : table `reports`, à lire dans **Table Editor**.
- Suppression de compte : fonction `delete_me()`. Elle efface tout ce qui est en ligne ; les données du téléphone restent.
- Limites contre les abus : 30 demandes d'ami en attente, 200 amis, 30 lignes de fil par jour, 5 guildes par personne, 30 membres par guilde, 50 défis.
- Avec Capacitor plus tard : rien à changer. La connexion par code n'a pas besoin de lien qui rouvre l'app.
