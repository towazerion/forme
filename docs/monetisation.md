# Monétisation : première idée

14 décembre 2026. Mini audit, avant toute décision. Modèle visé : **freemium sans publicité, avec un abonnement « Forme+ »**.

## Principe : faire payer le coach, pas l'accès

Forme a deux forces : le **coach** (programme, progression, nutrition) et le **social** (amis, séries à deux, défis, clubs, fil public).

- **Le social reste gratuit.** C'est ce qui fait venir les gens : un ami n'entre dans un duel ou une série à deux que s'il a l'app. Le faire payer couperait le bouche-à-oreille.
- **La santé et la sécurité restent gratuites** : adaptations au cycle, à la grossesse, au post-partum, aux blessures. Les faire payer serait mal vu et délicat éthiquement.
- **On fait payer ce qui fait gagner du temps ou progresser plus vite** : le coach qui s'adapte tout seul, et les analyses.

## Gratuit ou Forme+

| Gratuit (doit vraiment suffire pour s'entraîner) | Forme+ |
|---|---|
| Un programme créé à l'inscription, séances guidées, minuteur | **Coach adaptatif** : charges réajustées après chaque séance, semaine de récupération automatique, programme recalculé après une absence |
| Historique et records illimités | Plusieurs programmes, programme recréé à volonté, choix avancés (split, durée, matériel) |
| Nutrition simple : objectif calories et protéines, journal | **Nutrition adaptative** : calories et macros réajustées selon la courbe du poids, idées de repas |
| Cycle, grossesse, blessures : adaptations de sécurité | **Analyses** : volume par muscle, force estimée dans le temps, bilan mensuel détaillé, Bilan de l'année complet (un aperçu reste gratuit) |
| Tout le social : amis, fil, réactions, défis, clubs, fil public | Photos de progression illimitées et comparateur avant/après (gratuit : une dizaine) |
| Compte, sauvegarde, export de ses données | Petits plus visuels : thèmes, tenues de Lumi |

Jamais payant :
- l'export de ses données (droit RGPD à la portabilité) ;
- le rang (le classement compte la régularité, il ne s'achète pas) ;
- la sécurité (santé, blessures, signalements, blocage).

## Prix des concurrents (vérifiés le 14 décembre 2026, prix américains)

| App | Mois | An | À vie | Ce qu'elle fait |
|---|---|---|---|---|
| Hevy Pro | 2,99 $ | 23,99 $ | 74,99 $ | Carnet d'entraînement + social |
| Strong PRO | 4,99 $ | 29,99 $ | 99,99 $ | Carnet d'entraînement |
| Fitbod | 15,99 $ | 95,99 $ | – | Coach adaptatif (essai 7 jours ; anciens abonnés : 79,99 $/an) |
| MyFitnessPal Premium | 19,99 $ | 79,99 $ | – | Nutrition (Premium+ : 99,99 $/an) |

Les prix changent selon le pays et les promotions. Hevy fait par exemple -50 % sur la première année.

## Prix proposé

Forme fait coach **et** nutrition : elle se place entre les carnets (25 à 30 $ par an) et les coachs (80 à 100 $ par an).

- **5,99 € par mois ou 39,99 € par an** (environ -45 %). On met en avant l'offre annuelle.
- **Essai gratuit de 7 jours**, seulement sur l'offre annuelle, avec un rappel 2 jours avant la fin.
- **Offre « fondateurs »** au lancement : 24,99 € par an, gardé tant qu'on reste abonné. Elle récompense les testeurs et crée de l'urgence.
- **Plus tard, une offre « Duo »** à environ 59,99 € par an pour deux comptes. Elle colle à « S'entraîner ensemble » et aux séries à deux.
- **Pas d'offre « à vie » au début.** Elle rapporte vite mais ne finance pas les serveurs dans la durée. On peut l'ajouter ensuite comme promotion.

D'après RevenueCat, les apps les plus chères convertissent plutôt mieux (2,8 % contre 1,4 % pour les apps bon marché). Il ne faut donc pas avoir peur d'être au-dessus de Hevy.

## Taux de conversion estimé

Repères trouvés (sources différentes, définitions différentes : des ordres de grandeur, pas des promesses) :

- **Freemium, toutes catégories :** environ 2 % des téléchargements deviennent payants (RevenueCat : 2,1 % à 35 jours ; Airbridge : 2,2 % ; plus largement 2 à 5 %).
- **Santé et fitness :** catégorie qui convertit plutôt bien. Médiane d'environ 4 % des téléchargements selon un guide Adapty (10 % des meilleures apps : 12 %), méthode non vérifiée.
- **Essai devenu payant :** 35 % en santé et fitness (Adapty, 16 000 apps). Mais c'est aussi la catégorie où l'on garde le moins d'abonnés au premier renouvellement (30 % selon Airbridge).

**Estimation pour Forme :**

| Scénario | Téléchargements → payant | Utilisateurs actifs du mois → abonnés |
|---|---|---|
| Prudent (offre affichée sans essai) | ~1,5 % | ~2 à 3 % |
| Visé (essai bien placé, offre au bon moment) | ~3 à 4 % | ~5 à 8 % |

Pour donner l'échelle : 1 000 utilisateurs actifs × 5 % = 50 abonnés, soit environ 1 500 à 1 700 € par an après la commission des stores (15 %). Supabase en offre payante coûte environ 25 $ par mois, soit environ 300 € par an : **une dizaine d'abonnés annuels suffisent à payer les serveurs**.

## Comment maximiser la conversion

Le vrai levier, c'est la **rétention** : quelqu'un qui s'entraîne trois semaines de suite convertit bien mieux qu'un nouvel inscrit, et se réabonne.

1. **Proposer l'offre au bon moment** :
   - à la fin de l'inscription, quand le programme personnalisé apparaît (« ton coach ajustera tes charges chaque semaine, essaie 7 jours ») ;
   - après le premier record, ou après deux semaines régulières ;
   - quand la nutrition voit un plateau de poids (« on réajuste tes calories ? »).
2. **Faire goûter avant de faire payer** : le coach adaptatif marche pendant les 2 premières semaines, puis s'arrête (« tes charges ne s'ajusteront plus toutes seules »). Ce qu'on perd motive plus qu'une liste de fonctions.
3. **Un essai honnête** : prévenir 2 jours avant la fin, résilier en un geste. Moins de résiliations en colère, de remboursements et de mauvais avis.
4. **Un essai plus long, à tester** : selon RevenueCat, les essais de 17 à 32 jours convertissent mieux (médiane 42,5 %) que ceux de moins de 4 jours (25,5 %). Comparer 7 et 14 jours.
5. **Le social** :
   - un mois offert quand un ami invité s'abonne ;
   - un badge Forme+ discret dans le fil ;
   - l'offre Duo.
6. **Lumi présente l'offre**, sur le même ton que le reste de l'app, pas un écran de vente générique.
7. **Garder et récupérer les abonnés** :
   - une question au moment de résilier (« pourquoi ? ») ;
   - une offre de retour à -50 % après 30 jours ;
   - le Bilan de l'année comme moment de réabonnement en décembre et janvier ;
   - soigner le premier renouvellement, le point faible du fitness : un bilan « ce que ton coach a fait cette année » une semaine avant.
8. **Mesurer** : aujourd'hui l'app n'a aucune statistique. Il faut quelques compteurs anonymes, gardés dans Supabase, sans outil de pistage extérieur :
   - inscription terminée ;
   - offre vue ;
   - essai commencé ;
   - essai devenu payant ;
   - utilisateurs encore actifs à 7 et 30 jours ;
   - résiliations.

   À ajouter dans la page de confidentialité.

## Points pratiques avant de facturer

- **Statut** : pour vendre, il faut un statut (par exemple micro-entrepreneur).
- **Obligations légales** : prix affichés toutes taxes comprises, renouvellement automatique clairement annoncé, droit de rétractation de 14 jours pour le contenu numérique (à gérer), conditions de vente à ajouter à `conditions.html`.
- **Stores** : dans l'app iOS et Android, l'abonnement passe en principe par l'achat intégré d'Apple et Google (15 % de commission pour les petits développeurs). Sur la version web, un paiement direct coûte moins cher. Les règles d'Apple sur les liens de paiement extérieurs changent selon les pays : à vérifier au moment de la sortie.
- **Un seul abonnement partagé** entre web, iOS et Android. Il faut un service qui réunit les achats des stores, ou le faire soi-même dans Supabase : à décider avec la sortie sur les stores (voir la mémoire « Forme packaging » : Capacitor).

## Ordre conseillé

> **Décidé le 14 décembre 2026** : on commencera la monétisation par les compteurs anonymes (point 8). Rien n'est fait pour l'instant : on y revient quand on passe à la monétisation.

1. Compteurs anonymes (point 8), pour connaître la rétention actuelle.
2. Construire le coach adaptatif et la nutrition adaptative : ce sont eux qui justifieront le prix.
3. Écran d'offre avec Lumi, essai, offre fondateurs ; tester d'abord sur le web.
4. Achats intégrés au moment de la sortie sur les stores.

## Sources

- Hevy : [comparatif des prix sur hevyapp.com](https://www.hevyapp.com/hevy-pricing-comparison/), [Adapty, paywall de Hevy](https://adapty.io/paywall-library/hevy/)
- Strong : [fiche App Store](https://apps.apple.com/app/strong/id464254577), [revue SensAI 2026](https://www.sensai.fit/blog/strong-app-review-2026)
- Fitbod : [centre d'aide Fitbod](https://help.fitbod.me/hc/en-us/articles/360004904714), [revue SensAI 2026](https://www.sensai.fit/blog/fitbod-review-2026)
- MyFitnessPal : [nutrola.app, prix 2026](https://nutrola.app/en/blog/how-much-does-myfitnesspal-cost-now-2026)
- Comparatif : [SensAI, Fitbod vs Strong vs Hevy](https://www.sensai.fit/blog/fitness-app-comparison)
- Conversion :
  - [RevenueCat, State of Subscription Apps 2026](https://www.revenuecat.com/state-of-subscription-apps-2026/) ;
  - [RevenueCat, durée des essais](https://www.revenuecat.com/blog/growth/free-trial-length) ;
  - [Adapty, State of in-app subscriptions 2026](https://adapty.io/state-of-in-app-subscriptions-2026) ;
  - [Adapty, du freemium au premium](https://adapty.io/blog/freemium-to-premium-conversion-techniques) ;
  - [Airbridge, paywall strict ou freemium en 2026](https://www.airbridge.io/en/blog/hard-paywall-vs-freemium-2026).
