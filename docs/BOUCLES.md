# Mode Boucles — « Le monde garde »

Mode solo où le temps revient en arrière, mais pas le monde. Code :
`js/game/boucles.js` (fragment du bundle, placé après `puzzle-levels.js`),
monté sur le moteur des énigmes (`js/game/puzzle.js`). Test :
`tests/boucles.spec.js`.

## Règles

- Un sanctuaire se joue en quelques **boucles**. Chaque boucle a sa **main**
  (déplacer, pousser, magie, îles à poser), écrite d'avance et visible pour
  toutes les boucles dans la frise du bas.
- Les règles sont celles d'Ilyos : déplacement (diagonale = 2 cartes), poussée
  de toute la file, magie à 90/180/270 autour d'un pivot, pose d'île qui fait
  naître un Gardien, passe, ramassage et dépôt de la couronne.
- **Finir la boucle** (le bouton de fin du tour) : chaque Gardien et la
  couronne retournent à leur **point de départ**, marqué au sol (anneau bleu
  pâle pour un Gardien, doré pour la couronne). Un Gardien tombé revient aussi.
- **Le monde garde** : les îles restent comme on les a laissées. Un point de
  départ est une case d'île : il tourne avec elle.
- Une **île posée** reste, et le Gardien qu'elle a fait naître renaît sur elle
  à chaque boucle.
- **Victoire** : un Gardien qui porte la couronne sur une case du village.
  La **couronne d'or** se gagne au nombre minimal de boucles (`or`).
- On peut revenir au début de n'importe quelle boucle passée (clic sur la
  frise, ou écran de fin de la dernière boucle).

## Sanctuaires

| Id | Nom | Boucles | Or | Idée |
|----|-----|---------|----|------|
| b4-seuil | Le Seuil | 3 | 2 | tourner l'île de la couronne choisit où elle reparaît |
| b4-marcheuse | La Marcheuse | 3 | 3 | trois magies font marcher l'île du départ jusqu'au village |
| b4-heritier | L'Héritier | 3 | 3 | la Passerelle posée fait naître un Gardien qui revient |
| b4-relais | Le Relais | 3 | 3 | deux départs à préparer, puis une passe |
| b4-virage | Le Virage | 3 | 3 | l'île coudée fait naître le Gardien qui recevra la couronne |
| b4-epaule | L'Épaule | 4 | 4 | la couronne marche sur deux boucles, un allié pousse le porteur |
| b4-horloge | L'Horloge | 4 | 4 | une île tourne une fois, l'autre marche deux fois, puis une passe |

`or` est un **minimum prouvé** : un chercheur exhaustif hors moteur (modèle
fidèle aux règles des énigmes, étendu aux boucles) énumère tous les mondes
possibles à la fin de chaque boucle (îles + points de départ) et n'en trouve
aucun qui gagne plus tôt. Les sanctuaires ont été trouvés par montée de
colline sur ce chercheur, en gardant ceux où presque aucun monde ne mène à la
victoire (par exemple 1 sur 6 439 pour la Marcheuse) et où chaque boucle sert
(avec une boucle vidée, plus de victoire). Outils et niveaux bruts :
`/mnt/project-files/nouvelle-experience/v4/` du projet.

`ILYOS_BOUCLES.verifier()` rejoue la solution de référence de chaque
sanctuaire sur le vrai moteur (sans écran, aussi sous Node), avec la même
remise aux points de départ que le jeu, et contrôle la victoire à la boucle
`or`.

## Mise en œuvre

- `bouclesDefMoteur` traduit un sanctuaire en définition d'énigme (main de la
  boucle 1, pose ouverte) passée à `puzzleStart(-1, { def })`.
- Les points de départ vivent **sur les îles** (`ile.bcDeparts`, indices dans
  `ile.cells`) : ils tournent avec elles, et l'annulation (JSON de
  `snapshotState`) les ramène sans code de plus.
- `bouclesFinirBoucle` montre chaque Gardien regagner son anneau (même identité
  d'une boucle à l'autre).
- `bouclesRemonter(k)` : remise aux points de départ et main de la boucle k.
  Sert au jeu et au vérificateur.
- Crochets : `endTurn` (finir la boucle), `puzzleFailed` (jamais d'échec faute
  de cartes), `puzzleShowEnd` (victoire), `applyIslandPlacementCore` (départ du
  Gardien né d'une pose par le noyau), `reglesNoterApparition` (le même, posé à
  la main), `renderControls` (libellé du bouton).
- Repères 3D : un anneau par point de départ dans `kaykit3D.fxGroup`,
  reconstruit seulement quand un départ change de case.

L'ancienne version à échos (PR #144, sanctuaires Relais/Pivot/Cascade) a été
remplacée : Taekun la trouvait trop proche d'un calcul de coopération d'échos.
