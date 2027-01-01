# PokéClicker, refonte privée

Fork personnel de [pokeclicker/pokeclicker](https://github.com/pokeclicker/pokeclicker) (branche `develop`, v0.10.26). Il apporte trois choses :

- une interface refaite pour le téléphone et l'ordinateur ;
- les scripts communautaires intégrés nativement ;
- les scripts cassés réparés pour la version actuelle du jeu.

## Lancer en local

Node 24 (`~/.local/node/bin` sur cette machine).

```sh
export PATH=~/.local/node/bin:$PATH
npm ci && git submodule update --init --depth 1
npx gulp build          # sortie dans build/
npm start               # serveur de dev avec rechargement
```

## Déploiement (Vercel, projet `pkclkr2`)

Le site est déployé comme site statique déjà compilé, depuis `dist/`. Ce dossier est ignoré par Git ; il contient le lien `.vercel/`, un `vercel.json` (sans installation ni build) et un `.vercelignore` qui exclut `.env*`.

```sh
export PATH=~/.local/node/bin:$PATH
NODE_ENV=production npx gulp build
rsync -a --delete --exclude .vercel --exclude vercel.json --exclude .vercelignore --exclude .env.local --exclude .gitignore build/ dist/
cd dist && vercel deploy          # preview, protégée par l'authentification Vercel
vercel deploy --prod              # production publique : https://pkclkr2.vercel.app
```

## Architecture : une couche posée sur le jeu

Le code du jeu n'est presque pas touché, pour pouvoir récupérer les mises à jour. Seules deux lignes changent dans les fichiers d'origine :

| Fichier d'origine | Modification |
|---|---|
| `src/index.html` | `@import "redesign/shell.html"` avant `<div id="game">` |
| `src/modules/index.ts` | `import './redesign';` en dernière ligne |

Tout le reste se trouve dans des dossiers propres au fork :

- `src/modules/redesign/Shell.ts` : la coque à six pages.
  - Au démarrage, elle déplace les modules du jeu dans ses emplacements. Les blocs Knockout `<!-- ko if -->` qui les entourent sont déplacés avec eux.
  - Un module inconnu ajouté par une future mise à jour atterrit sur la page Activités.
- `src/modules/redesign/automation/` : le cadre d'automatisation (`Automation.ts`) et les fonctions portées (`features.ts`).
- `src/components/redesign/shell.html` : le balisage de la coque.
- `src/styles/redesign/*.less` : la peau. Toutes les règles sont préfixées par `html.rd`, donc l'interface classique reste intacte.
- `src/assets/fonts/redesign/` : Figtree et Barlow Semi Condensed (SIL OFL), auto-hébergées.
- `src/assets/images/redesign/icons.svg` : les icônes Lucide (ISC).

Pour revenir à l'interface d'origine : Menu > Interface classique. Le choix est stocké dans `localStorage['rd.enabled']`. Pour réactiver la refonte, exécuter dans la console :

```js
localStorage.removeItem('rd.enabled'); location.reload();
```

### Récupérer une mise à jour du jeu

```sh
git fetch upstream develop
git merge upstream/develop
```

Seules les deux lignes ci-dessus peuvent entrer en conflit. Après une mise à jour, vérifier que les identifiants listés dans `SLOTS` (`Shell.ts`) existent toujours.

## Pages

Mine › Treasures est refait : total vendable (diamants, plaques) avec « Tout vendre », filtre À vendre / Tous, et une ligne par trésor avec sa valeur, un cadenas (le verrou de vente du jeu) et un bouton qui vend la pile. Toucher la ligne ouvre la vente partielle du jeu.


L'écran d'accueil (choix de la sauvegarde) garde le logo sur un fond neutre : les sauvegardes forment une liste (toucher = charger, bouton ⋯ = télécharger, importer par-dessus, supprimer) et « Nouvelle sauvegarde » / « Importer » restent en bas de l'écran.


| Page | Contenu |
|---|---|
| Combat | Interrupteurs auto-clic, auto-arène et auto-donjon, combat, carte, monnaies, Poké Balls (avec « Zéro délai ») |
| Progrès | Onglets Quêtes, Histoires et Succès. Choisir un succès à suivre emmène à son lieu (route, arène, donjon) s'il est débloqué |
| Objets | Objets Oak, objets de combat |
| Pokémon | Liste des Pokémon |
| Activités | Pension, ferme, souterrain, raccourcis |
| Menu | Automatisation (une ligne par fonction, réglages en dépliant), son, sauvegarde, interface, menu du jeu en grille |

Disposition selon l'écran :

- **Mobile** : barre d'onglets en bas, Menu en haut à droite. Les fenêtres s'ouvrent en feuille : glisser la poignée vers le bas (ou la toucher) la ferme. Une mini-barre de combat reste visible sur les autres pages ; touchez le sprite pour attaquer, le nom pour revenir au combat.
- **Ordinateur** (1100 px et plus) : rail de navigation à gauche, combat ancré dans une colonne, page active à droite. La page Combat affiche la carte en grand.

### Pages repensées pour l'iPhone (30/11/2026)

Les pages suivent des pratiques de jeu mobile plutôt que la mise en page d'origine : l'état important lisible d'un coup d'œil, une action en un toucher pour récolter, les actions fréquentes à portée du pouce, les détails dans des feuilles. Les règles du jeu ne changent pas : chaque bouton appelle la méthode du jeu. Code : `src/modules/redesign/pages.ts` (objet global `RedesignPages`), balisage dans `shell.html`, styles dans `92-pages.less` et `90-native.less`.

| Où | Quoi |
|---|---|
| Barre du haut | Toucher le nom du lieu ouvre la feuille **Voyager** : routes, puis villes et donjons de la région, avec ● / ✶ et cadenas. Changer de région reste sur la carte. |
| Compteur Pokédex | En haut à droite : formes attrapées sur le total des formes des régions sorties (variantes, Méga, Gigamax, formes régionales et d’événement comprises ; une forme sans région ou d’ID ≤ 0 s’ajoute au total une fois attrapée), puis formes shiny. Les espèces (formes regroupées) sont dans l’info-bulle. Code : `dexStats` dans `Shell.ts`. |
| Onglets | Pastilles : quêtes à réclamer (Progrès), œufs prêts + baies mûres (Activités). |
| Combat | Interrupteurs d'automatisation dans une barre en bas, au-dessus des onglets (dans la zone du pouce). Un toucher sur l'ennemi le fait réagir et affiche les dégâts du clic à l'endroit touché. La carte suit le voyage sous-régional à 8 px ; le nom du lieu survolé flotte en haut de la carte au lieu d'occuper une rangée. |
| Progrès | Trois anneaux en haut (quêtes du jour réclamées, histoires terminées, succès débloqués) servent aussi d’onglets. **Du jour** : une carte par quête (anneau de progression, récompense, état), toucher la carte = Commencer / Réclamer ; Nouvelles quêtes et Liste dans l’en-tête. **Histoires** : une ligne par histoire en cours (anneau = étapes faites, étape courante), toucher déplie les tâches sur place ; « Mettre en pause » est dans la ligne dépliée (règles du jeu : pas l’histoire principale, et seulement en ville ou sur une route ; la raison est affichée sinon). Les histoires en pause sont regroupées dessous, chacune avec « Reprendre » (et « Tout reprendre » à partir de deux) : la reprise se fait d’ici, sans retourner au tableau d’affichage d’origine comme le demande le jeu. Histoires d’événement dessous. **Succès** : le succès suivi avec son palier (par exemple 5/6, en points), « Y aller » s’il a un lieu ; terminé sans palier suivant, il passe en « Débloqué » et propose de suivre le plus proche. Dessous, « Presque débloqués » : six cartes, une par succès (son prochain palier), filtre Tous / Sur la carte (ceux qui ont un lieu, même pas commencés). La liste ne bouge pas tant qu’elle est affichée (seuls les pourcentages avancent) : la carte touchée reste en place marquée « Suivi », un succès débloqué entre-temps reste coché ; elle se recalcule à l’ouverture de la section ou au changement de filtre. Les paliers sont reconnus champ par champ (même exigence, autre seuil). Les modules du jeu restent liés mais cachés (`#rd-slot-progress`). |
| Objets | Tous les objets Oak en tuiles dans le module : toucher pour équiper ou retirer, niveau, compte actif. Les boutons 1 à 5 sont titrés « Préréglages ». |
| Pokémon | Recherche par nom (sans accents) ou numéro, branchée sur la liste du jeu (`PartyController.getSortedList`). |
| Activités | Une carte par activité, sans les modules du jeu (cachés) : **Pension** (un anneau par œuf avec le Pokémon dedans, toucher un œuf prêt le fait éclore ; « Faire éclore (n) » et « + prix » pour acheter un emplacement sont au bout de la ligne d’état), **Ferme** (mini-carte des 25 parcelles ; à côté : mûres et prochaine récolte, en croissance / vides, Récolter et Planter), **Souterrain** (trésors trouvés de la mine en cours). Quand l’auto-éclosion ou l’auto-récolte tourne, la carte affiche un état stable (Pension : « Auto · n en incubation » ; Ferme : « Auto · n parcelles », baie replantée, mini-carte d’une seule teinte) sans surbrillance, bouton de récolte ni pastille d’onglet : l’état « prêt » ne dure qu’un tick et clignotait. Chaque carte porte ses interrupteurs (auto-éclosion, éclosion instantanée, 12 œufs, auto-récolte, pousse instantanée, auto-mine, recharge et découverte instantanées) ; « Gérer » ouvre la fenêtre complète du jeu. Raccourcis en pastilles. Sur téléphone, pas de titre de page (comme Combat) et des cartes resserrées : les trois cartes tiennent sans défilement sur un iPhone 15 Pro Max en app d’écran d’accueil, en français comme en anglais. Fenêtre de la pension sur téléphone : un seul défilement (le corps de la feuille), la liste n’a plus le sien. Styles : `94-progress-activities.less`, `86-touch.less`. |
| Menu | Nombre d'automatisations actives sur chaque groupe replié. |

Finition (règles d'Emil Kowalski) : les feuilles glissent à l'entrée (340 ms) et à la sortie (240 ms), fermeture au geste rapide (> 0,11 px/ms) ou au quart de la hauteur, résistance vers le haut ; survols réservés à la souris ; pas de sélection de texte ni de menu contextuel sur les commandes ; retour d'appui `scale(.97)` ; pas d'animation au changement d'onglet. L'avertissement « Mobile Device Detected » du jeu n'est plus affiché sous la refonte.

## Scripts : état de l'intégration

L'audit complet a été fait le 05/11/2026 contre la v0.10.26. Les scripts viennent de [Ephenia/Pokeclicker-Scripts](https://github.com/Ephenia/Pokeclicker-Scripts) (GPL-3.0).

### Intégrés

| Script d'origine | État | Réparation |
|---|---|---|
| enhancedautoclicker | Intégré : clic (1 à 2500 clics/s, mesuré, au plus un Pokémon vaincu par passage), auto-arène, auto-donjon | Au-delà de 20/s, le clic dépasse la limite du jeu, comme le script d’origine (100/s). Aucune fonction du jeu n’est remplacée : l’arène utilise la relance automatique du jeu (payante jusqu’à 100 victoires) au lieu de la relance gratuite du script, et le donjon paie l’entrée en jetons à chaque passage. Trois parcours : boss direct, coffres puis boss, tout. Les deux s’arrêtent si on quitte le lieu, si on perd ou s’il n’y a plus de jetons. |
| enhancedautohatchery | Intégré | Mode fossile retiré (les œufs fossiles n'existent plus depuis 0.10.24). Boucle bornée. |
| simpleautofarmer | Intégré | `farming.berryData` remplacé par `plot.berryData`. Choix de la replantation. |
| enhancedautomine | Réécrit | Nouveau souterrain : mine en instance, durabilité des outils. Relance la mine si l'auto-relance du jeu est coupée. |
| autoquestcompleter | Intégré | Respecte le nombre d'emplacements. Rafraîchissement payant seulement sur option. |
| autobattleitems | Intégré | Choix des objets, rachat optionnel. |
| autobattlefrontier | Intégré : « Auto Frontier » | Relance une partie depuis l’étape 1 après une défaite ; une partie quittée garde son point de reprise et attend. |
| autosafarizone | Intégré : « Auto Safari » | `berryList` devenu `berryInventory`. Un seul planificateur, attentes en temps et non en ticks. Entre et paie l’entrée (points de quête) depuis la ville du Safari, va vers les shiny visibles, ramasse les objets avant la dernière Ball, cherche les rencontres (herbe ou eau), caillou puis Ball ; options : objets, appâts, non capturés, Pokérus contagieux, animations ×2, nouvelle entrée à la fin des Balls. Le bouton Leave l’arrête. Interrupteur dans la barre d’état de la fenêtre Safari. |
| (propre au fork) Auto-purification | Automatisation | Purifie un Pokémon obscur dès que le flux de la chambre d’Orre est plein (méthode `purify()` du jeu), puis vise le suivant : le plus fort d’abord, ou celui choisi dans la chambre (puis le premier de la liste). Le coût en flux ne dépend que du nombre déjà purifié. La cible est choisie d’avance, car le jeu ne recharge le flux d’une sauvegarde que si un Pokémon est sélectionné. La notification « Maximum Flow » (15 min) est retenue tant que c’est actif, remplacée par « X est purifié ». Interrupteur dans la fenêtre Purify Chamber. |
| catchspeedadjuster | Intégré (règle modifiée) | Le délai d'origine est restauré quand on désactive. |
| oakitemsunlimited | Intégré (règle modifiée), étendu | « Objets Oak : sans limite » : tous les objets Oak équipables à la fois (au lieu de 3). Interrupteur dans l’en-tête du module. À la désactivation, les objets au-delà de la limite normale sont retirés. |
| (propre au fork) Pension : 12 œufs | Règle modifiée | 12 œufs en même temps. Les emplacements sont ajoutés avant la lecture de la sauvegarde ; la sauvegarde garde le nombre d’emplacements achetés. Le jeu officiel ignore les œufs 5 à 12 et rend leurs Pokémon à l’équipe. À la désactivation, les œufs en cours finissent. |
| (propre au fork) Éclosion instantanée | Règle modifiée | Les œufs sont prêts dès qu’ils sont posés ; l’auto-éclosion les fait éclore aussitôt. Interrupteurs de la pension (Auto-éclosion, Éclosion instantanée, 12 œufs) en rangée sous le titre du module. |
| (propre au fork) Ferme accélérée | Règle modifiée | Instantanée par défaut (la baie passe au début de sa maturité), ou ×2 à ×100 jusqu’à maturité. Une baie mûre dure le temps habituel avant de flétrir. Interrupteur dans le module Ferme et la fenêtre de la ferme. Rien dans la sauvegarde. |
| (propre au fork) Débloquer toutes les baies | Outil de triche, définitif | Un bouton, pas un interrupteur (`once` dans `Automation.ts`) : Menu › Outils de triche et pied de la fenêtre de la ferme. Débloque toutes les baies et donne une baie à planter de chaque sorte absente du stock (sans stock, une baie débloquée ne se plante pas). Écrit dans la sauvegarde, après confirmation ; les succès de baies débloquées suivent, les statistiques de récolte ne bougent pas. |
| (propre au fork) Mine : recharge rapide | Règle modifiée | Instantanée par défaut (outils toujours à 100 %, sans coût de durabilité), ou ×2 à ×50. Interrupteur dans le module Souterrain et l’onglet Dig. Rien dans la sauvegarde. |
| (propre au fork) Mine : découverte instantanée | Règle modifiée | Une mine recherchée est trouvée aussitôt (compte à rebours amené à sa fin, annonce habituelle). Interrupteur dans l’onglet Dig et la fenêtre « Find mine ». |
| infiniteseasonalevents | Intégré : « Événements toute l’année » (Menu › Règles modifiées) | Le script donnait à tous les événements les deux mêmes objets `Date` (finir l’un décalait tous les autres d’un an), se battait contre les minuteries du jeu avec de fausses dates et attendait exactement 10 événements. Ici les dates ne bougent pas : un événement retenu est seulement marqué démarré (ce que lisent toutes les conditions d’événement via `isActive()`) ; ses notifications sont coupées et sa fin naturelle le reporte simplement à l’an prochain. La liste vient de `App.game.specialEvents.events`, donc un nouvel événement apparaît seul (coché par défaut). Fenêtre « Événements toute l’année » : interrupteur général, une case par événement (dates, sprites, état), Tout cocher / Tout décocher. Accessible depuis le détail de la fonction, l’entrée « Events: choose » du menu du jeu (aussi en interface classique) et un bouton dans la fenêtre Events du jeu. À la désactivation, un événement hors de ses dates s’arrête ; dans ses dates, le jeu le termine à l’heure. Rien dans la sauvegarde ; choix dans `localStorage['rd.events']`. Les histoires d’événement (Egg Hunt, How blu mouse?), que le jeu ne propose qu’aux tableaux d’affichage des villes, sont aussi listées dans Progrès › Histoires (carte repliable) tant qu’elles ne sont pas commencées : Commencer, ou l’événement à activer (en pause, elles passent avec les autres histoires en pause). Mêmes règles que le tableau (après le tutoriel, événement actif). L’événement bonus du script (« Ephenia’s Gift ») n’est pas repris. |
| simpleweatherchanger | Intégré (règle modifiée) : « Météo au choix » | Les 11 météos du jeu, appliquées à toutes les régions par `Weather.regionalWeather` (bonus de type, conditions, carte et bateau suivent). Le tirage du jeu au changement d’heure est aussitôt recouvert. À la désactivation, la météo normale (qui ne dépend que de la date) est tirée de nouveau. L’appli météo garde ses prévisions. Rien dans la sauvegarde. |
| (propre au fork) Frontier : temps figé, dégâts | Règles modifiées | Chronomètre toujours plein ; dégâts ×2, ×10, ×100 ou K.O. en un coup (Battle Frontier seulement). Interrupteurs sur la fiche Battle Frontier. |

### À faire

| Script | Ce qu'il faut corriger |
|---|---|
| syntheticshinysynapse | Envelopper les vrais points d'appel au lieu d'analyser la pile d'appels |
| debugcheatstools | `PokemonLocations.getPokemonLocations`. Sauvegarde automatique avant toute modification. |
| omegaproteingains, perkypokeruspandemic, challengemodechanger, overnightberrygrowth | Fonctionnent ; à porter |
| catchfilterfantasia | Recoupe les filtres de Poké Balls natifs ; à évaluer |
| additionalvisualsettings | La refonte couvre l'aspect ; options de performance à porter |

### Écartés

| Script | Raison |
|---|---|
| discordcodegenerator | Écrase l'identifiant Discord de la sauvegarde et remet à zéro les codes réclamés. |
| scriptfixerupper | Inutile : les réglages du fork sont rangés sous `rd.*`. |

Les réglages d'automatisation sont stockés dans `localStorage['rd.automation']`.

## Sauvegarde

Le site du fork est sur un autre domaine que pokeclicker.com, donc la sauvegarde n'est pas partagée automatiquement. Pour la transférer :

1. Sur pokeclicker.com : Start Menu > Save > Download Save.
2. Sur le fork : écran des sauvegardes > Import Save.

La version du fork doit être supérieure ou égale à celle de la sauvegarde.

## Licences

Le jeu est sous ISC. Les scripts intégrés sont sous GPL-3.0, donc ce fork devient GPL-3.0 s'il est distribué un jour. Il est privé pour l'instant.
