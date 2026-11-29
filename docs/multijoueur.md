# Jeu en ligne : architecture

Objectif : jouer contre un ami à distance, dans une appli publiée sur le Play Store et l'App
Store. Les choix ci-dessous visent la sortie, pas un prototype.

## Vue d'ensemble

```
 Téléphone A ──┐                         ┌── Téléphone B
  (Phaser)     │   coups (HTTPS)         │    (Phaser)
               ├──────────► Fonction ◄───┤
               │            « arbitre »  │
               │               │         │
               │          Postgres       │
               │     (parties, vues)     │
               │               │         │
               └──◄── Realtime (vue de A)┘──◄── vue de B
```

- **Supabase** héberge tout : comptes, base Postgres, temps réel, fonctions serveur. GitHub Pages
  (et plus tard l'appli Capacitor) ne sert que le jeu lui-même.
- **L'arbitre** (`src/reseau/arbitre.ts`) est du TypeScript pur qui réutilise `src/engine`. Il
  tourne dans une Edge Function (Deno), dans les tests (Vitest) et dans `SalleMemoire` (jeu
  hors ligne pour développer). Une seule implémentation des règles : pas de divergence possible
  entre l'écran et le serveur.
- **Les vues** (`src/reseau/vue.ts`) : après chaque coup, le serveur calcule la vue de chaque
  camp et l'écrit dans une table que seul ce joueur peut lire (sécurité au niveau des lignes).
  Le temps réel la pousse au téléphone. L'état complet n'est lisible par aucun téléphone.
- **Le téléphone** ne parle qu'à l'interface `ServeurParties` (`src/reseau/client.ts`) :
  `ouvrir`, `rejoindre`, `envoyer`, `lire`, `suivre`, `mesParties`.

## Comptes

- Connexion **anonyme** à la première partie en ligne : pas d'inscription, juste un pseudo.
- Plus tard, le compte anonyme est **relié** à Apple ou Google (Supabase « linkIdentity ») sans
  perdre ses parties ni ses amis. Sign in with Apple sera obligatoire sur l'App Store dès qu'une
  autre connexion sociale existe.

## Tables

| Table         | Contenu                                                    | Lisible par             |
| ------------- | ---------------------------------------------------------- | ----------------------- |
| `profils`     | pseudo, code ami, date de création                         | tout compte connecté    |
| `parties`     | `PartieServeur` complète (état non masqué, version, délai) | personne (serveur seul) |
| `vues`        | une ligne par (partie, camp) : `VueJoueur`                 | le joueur de ce camp    |
| `amis`        | une ligne par sens : (compte, ami)                         | le compte               |
| `invitations` | partie ouverte pour un ami précis, tant qu'elle attend     | l'invité et l'hôte      |

Écritures uniquement par les fonctions serveur. Un coup = une transaction qui vérifie la version
(verrou optimiste), écrit la partie et les deux vues.

## Reprise, abandon, temps

- Le téléphone garde l'id de sa partie ; au retour (réseau, appli rouverte), il relit sa vue et
  se réabonne. `mesParties` retrouve les parties en cours sur un autre appareil.
- Temps par tour (DR.3, DR.12) : l'échéance est stockée dans la partie. Toute demande arrivée
  après l'échéance clôt la partie (le joueur en retard perd) ; les deux téléphones la demandent
  quand le compte à rebours tombe à zéro, et le menu en ligne clôt les parties échues en
  s'ouvrant. Pas de tâche planifiée : une partie n'est lue que par ses deux joueurs, elle est
  donc toujours close avant d'être vue.
- Abandon : depuis l'aide « ? » pendant la partie, deux touchers (« Abandonner », « Sûr ? »).

## Chacun son tour et « Mes parties » (DM)

- En invitant, l'hôte choisit **En direct** (2 min par tour, le retardataire perd, comme avant)
  ou **Chacun son tour** (`reglages.mode = 'correspondance'`, 24 h par tour).
- Chacun son tour, le temps passé ne clôt rien : le retardataire peut encore jouer. Dès que son
  adversaire se manifeste (menu, « Mes parties », pendule de la partie), l'arbitre confie le camp
  absent à l'ordi (`PartieServeur.ordi`, niveau moyen, qui ne lit que la vue de son camp) et
  l'ordi joue tout de suite, puis répond à chaque coup jusqu'à la fin. Le joueur remplacé peut
  regarder la partie mais plus y jouer (refus `remplace`). Toujours pas de tâche planifiée.
- « Mes parties » liste toutes les parties du compte (à toi, à lui, en attente, finies depuis
  moins de 3 jours), se met à jour en temps réel (`suivreMesParties`) et ouvre une partie d'un
  toucher. L'accueil montre une pastille rouge : parties où c'est à toi + invitations, seulement
  si ce téléphone a déjà un compte (pas de connexion pour rien).
- Pas de migration : tout tient dans `parties.donnees` et `vues.vue`. Il faut seulement
  redéployer la fonction `arbitre`.

## Amis (DR.12)

- Chaque joueur choisit un pseudo (2 à 16 lettres) en entrant dans le jeu en ligne ; il reçoit un
  code ami de 6 lettres.
- On devient amis en jouant une partie ensemble, ou en tapant le code ami de l'autre (dans les
  deux sens).
- « Mes amis » → « Inviter » : la partie s'ouvre pour cet ami ; il voit « X t'invite à jouer ! »
  en haut de son menu (en temps réel) et rejoint d'un toucher. Le code reste affiché aussi.
- Le pseudo de l'adversaire remplace « ton ami » pendant la partie.

## Tester sans réseau

`?serveur=memoire` dans l'adresse remplace Supabase par un serveur dans la page
(`SalleMemoire`). L'ami se joue alors depuis la console ou un test Playwright :
`window.__salle.client('ami').rejoindre(code)`.

## Appli mobile (plus tard)

- Empaquetage **Capacitor** : le même build Vite dans une coquille iOS/Android.
- Liens d'invitation : d'abord un lien web (`…/?code=ABCDEF`) et le code à taper ; ensuite les
  liens universels (iOS) et App Links (Android) pour ouvrir l'appli directement.
- Notifications « c'est ton tour » : à prévoir avec les parties longues.

## Étapes

1. Arbitre, vues masquées, serveur en mémoire, tests. ← fait
2. Projet Supabase : tables, sécurité, comptes anonymes, fonction arbitre. ← fait
3. Écran : jouer en ligne, inviter par lien ou code, partie en direct, reprise. ← fait
4. Amis, abandon et temps à l'écran. ← fait
5. Chacun son tour, « Mes parties », l'ordi qui remplace l'absent. ← fait (DM)
6. Notifications « c'est ton tour » (avec l'appli des stores), comptes Apple/Google.

## Projet Supabase et mise en ligne du serveur

- Projet `la-cour-des-grands` (réf. `cewqffjgtwilsjyjsgtl`, Paris `eu-west-3`, offre gratuite),
  créé le 27/11. Adresse et clé publique : `src/game/enLigne/config.ts`.
- Base : `supabase/migrations/` (appliquée telle quelle). La table `parties` n'a volontairement
  aucune règle d'accès : seul le serveur la lit (l'alerte « RLS sans règle » est attendue).
- Fonction `arbitre` : `supabase/functions/arbitre/index.ts`. Le paquet `arbitre.js` est généré
  par `npm run serveur:construire` (un test vérifie qu'il est à jour). À la mise en ligne, le
  `arbitre.js` envoyé à Supabase est une ligne qui importe ce paquet depuis le dépôt public,
  **épinglé sur un commit** : la version jouée par le serveur est donc toujours une version
  relue du dépôt. Après un changement de règles : reconstruire, pousser, redéployer en épinglant
  le nouveau commit.
- Réglage à faire une fois dans le tableau de bord : Authentication → Sign In / Providers →
  « Allow anonymous sign-ins ». Avant la sortie : ajouter un captcha (Turnstile) à la connexion
  anonyme pour éviter les comptes créés en masse, et passer en offre Pro (pas de mise en veille).
