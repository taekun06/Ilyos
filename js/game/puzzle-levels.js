      /* =====================================================================
         PUZZLES — la collection

         Cinquante-huit énigmes, de la leçon de poussée aux Derniers Recours.
         Le moteur vit dans js/game/puzzle.js ; ce fragment ne contient que des données, et leur ORDRE est celui de la campagne :
         « Les Voies d'Ilyos » se joue de haut en bas de ce tableau, pas dans
         l'ordre des identifiants, qui ne dit plus que l'ancienneté.

         Chaque définition porte sa SOLUTION DE RÉFÉRENCE. Ce n'est pas de la
         documentation décorative : `ILYOS_PUZZLE.verify(i)` la rejoue sur un
         plateau neuf, refuse tout déplacement qui n'existe pas au sens de
         shortestMovementPath et toute force de poussée qui dépasse les cartes
         disponibles, puis vérifie que l'objectif tombe ET que le coût est
         exactement `par`. Une énigme dont la solution ne passe plus est une
         énigme cassée, et le test le dit.

         Conventions de terrain :
         - une case n'est de la TERRE que si une île la couvre, ou si c'est la
           case d'un village (villageAt). Tout le reste est le vide ;
         - `sanctuary: false` partout : la croix centrale de terre indestructible
           n'a aucun sens sur un plateau taillé pour une énigme, et elle
           invaliderait la moitié des rotations ;
         - les villages restent aux COINS, seuls endroits où
           cornerCrownCellsForVillage produit des cases cohérentes. Les énigmes
           sans village n'en déclarent aucun et visent un autre objectif ;
         - UNE ÎLE D'UNE SEULE CASE NE PIVOTE PAS. Son seul pivot possible est
           elle-même, et une rotation autour de son propre centre la laisse en
           place : elle est immobile par construction et ne transporte
           personne. C'est le moyen le plus simple de figer un terrain — et il
           est INVISIBLE, puisqu'une région découpée en îles d'une case
           ressemble à l'écran à une île entière. À préférer aux dégagements et
           aux collisions dès qu'on veut qu'un morceau de plateau ne bouge
           jamais ;
         - à l'inverse, toute île de plusieurs cases alignées est un VÉHICULE :
           pivotée par une extrémité elle se translate de sa longueur moins un,
           et emporte ce qui se tient dessus. Une île de trois projette donc une
           case à deux de distance, et une diagonale franchit un coin : il faut
           trois rangées de dégagement pour qu'aucune rotation ne relie deux
           régions censées rester séparées ;
         - aucun texte lu par le joueur ne cite de COORDONNÉES. Le jeu n'en
           affiche nulle part : un énoncé qui en donne est illisible. Les cases
           qui comptent sont marquées sur le plateau, déduites de `goal` et de
           `replies` par le moteur, et les textes n'y renvoient que par
           « la case marquée ».
         ===================================================================== */

      PUZZLES.push(
        /* -----------------------------------------------------------------
           01 — Tutoriel invisible. La géométrie conduit naturellement le
           joueur de MOVE à PUSH 1, puis lui fait découvrir qu'un Veilleur
           poussé hors de la terre chute. Les coordonnées de conception sont
           données en (x,y) ; ce fichier les stocke en (r,c), soit (y,x). */
        {
          id: "p01-seuil",
          acte: "PROLOGUE",
          title: "La Première Lueur",
          tagline: "Une voie, deux Veilleurs, et la lumière au bout.",
          brief: "Ramène la couronne jusqu'au Relais.",
          prologue: true,
          board: 13,
          sanctuary: false,
          focus: [2, 2],
          villages: { 0: [[2, 2]] },
          validation: [[2, 2], [2, 3], [3, 2]],
          islands: [
            [
              [2, 2], [2, 3],
              [3, 2], [3, 3], [3, 4],
              [4, 2], [4, 3], [4, 4], [4, 5],
              [5, 5], [5, 6], [5, 7],
              [6, 6], [6, 7], [6, 8],
              [7, 7], [7, 8], [7, 9],
              [8, 8], [8, 9],
              [9, 8], [9, 9], [9, 10],
              [10, 10], [10, 11],
              [11, 9], [11, 10], [11, 11]
            ]
          ],
          guardians: [
            { key: "G", p: 0, r: 10, c: 10, crown: 1 },
            { key: "R1", p: 1, r: 9, c: 9 },
            { key: "R2", p: 1, r: 5, c: 5 }
          ],
          hand: { MOVE: 22, PUSH: 3, MAGIC: 0 },
          par: 17,
          goal: { type: "crownDelivered", player: 0 },
          winTitle: "Le Relais s'éveille",
          winLine: "La première voie d'Ilyos brille de nouveau.",
          failLine: "La lumière n'a pas encore atteint le Relais.",
          solution: [
            { a: "MOVE", who: "G", to: [9, 10] },
            { a: "PUSH", who: "G", on: [9, 9], force: 1 },
            { a: "MOVE", who: "G", to: [5, 6] },
            { a: "PUSH", who: "G", on: [5, 5], force: 1 },
            { a: "MOVE", who: "G", to: [3, 2] }
          ]
        },
        /* -----------------------------------------------------------------
           02 — Le pivot. Une barre qui tourne autour de son EXTRÉMITÉ se
           translate de toute sa longueur et emmène son passager ; autour de son
           cœur, elle revient sur elle-même. C'est toute la différence entre
           franchir le gouffre et perdre sa seule carte Magie. */
        {
          id: "p02-pont",
          acte: "I",
          principe: "TRACE",
          title: "Le pont dérobé",
          tagline: "Le gouffre est trop large pour marcher. La barre, elle, tourne.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 11,
          sanctuary: false,
          focus: [3, 0],
          villages: { 0: [[0, 0]] },
          islands: [
            [[0, 1], [1, 0]],
            { key: "B", cells: [[4, 0], [5, 0], [6, 0]] }
          ],
          guardians: [
            { key: "G", p: 0, r: 6, c: 0, crown: 1 },
            { p: 1, r: 1, c: 0 }
          ],
          hand: { MAGIC: 1, PUSH: 2, MOVE: 2 },
          par: 4,
          goal: { type: "crownDelivered", player: 0 },
          winTitle: "La barre s'est couchée",
          winLine: "Pivotée par son bout, elle t'a porté de l'autre côté.",
          failLine: "Sans la barre, le gouffre ne se franchit pas.",
          solution: [
            { a: "MAGIC", island: "B", pivot: [4, 0], turns: 2 },
            { a: "PUSH", who: "G", on: [1, 0], force: 2 },
            { a: "MOVE", who: "G", to: [1, 0] }
          ]
        },
        /* -----------------------------------------------------------------
           03 — La chaîne. Une pièce DÉTACHÉE du bloc plafonne la poussée juste
           avant elle : pousser fort dans une file trouée ne fait avancer d'une
           case que le morceau collé, et brûle autant de cartes que la force
           demandée. Il faut d'abord refermer le trou, puis pousser une fois. */
        {
          id: "p03-domino",
          acte: "I",
          principe: "MESURE",
          title: "La file",
          tagline: "Une file trouée avale les cartes sans rien déplacer.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 11,
          sanctuary: false,
          focus: [0, 3],
          villages: { 0: [[0, 0]] },
          islands: [
            [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [1, 0]]
          ],
          guardians: [
            { key: "G", p: 0, r: 0, c: 5, crown: 1 },
            { p: 1, r: 0, c: 4 },
            { p: 1, r: 0, c: 3 },
            { p: 1, r: 0, c: 1 }
          ],
          hand: { PUSH: 5, MOVE: 4, MAGIC: 1 },
          par: 9,
          goal: { type: "crownDelivered", player: 0 },
          winTitle: "Toute la file est tombée",
          winLine: "Refermer le trou d'abord : ensuite une seule poussée suffit.",
          failLine: "La file tient encore, et il ne reste rien pour la briser.",
          solution: [
            { a: "PUSH", who: "G", on: [0, 4], force: 1 },
            { a: "MOVE", who: "G", to: [0, 4] },
            { a: "PUSH", who: "G", on: [0, 3], force: 4 },
            { a: "MOVE", who: "G", to: [0, 1] }
          ]
        },
        /* -----------------------------------------------------------------
           05 — Tout à la fois : une chaîne à éjecter par le bord de la
           corniche, une barre-navette pour franchir le gouffre, un dernier
           rival à décrocher du village. Les quatre cartes MOVE de la marche
           sont comptées au plus juste. */
        {
          id: "p05-longue-marche",
          acte: "I",
          principe: "MESURE",
          title: "La longue marche",
          tagline: "Éjecter, traverser, déloger. Onze cartes exactement utiles.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 13,
          sanctuary: false,
          focus: [4, 2],
          villages: { 0: [[0, 0]] },
          islands: [
            [[1, 0]],
            { key: "B", cells: [[3, 1], [4, 1], [5, 1]] },
            [[5, 2], [5, 3], [5, 4], [5, 5]]
          ],
          guardians: [
            { key: "G", p: 0, r: 5, c: 5, crown: 1 },
            { p: 1, r: 5, c: 4 },
            { p: 1, r: 5, c: 3 },
            { p: 1, r: 1, c: 0 }
          ],
          hand: { PUSH: 6, MOVE: 5, MAGIC: 1 },
          par: 11,
          goal: { type: "crownDelivered", player: 0 },
          winTitle: "La marche est finie",
          winLine: "La corniche s'arrête à la barre : au-delà, il n'y a que le ciel.",
          failLine: "Le chemin est ouvert, mais il ne reste plus de quoi le prendre.",
          solution: [
            { a: "PUSH", who: "G", on: [5, 4], force: 4 },
            { a: "MOVE", who: "G", to: [5, 1] },
            { a: "MAGIC", island: "B", pivot: [3, 1], turns: 2 },
            { a: "PUSH", who: "G", on: [1, 0], force: 1 },
            { a: "MOVE", who: "G", to: [1, 0] }
          ]
        },
        /* -----------------------------------------------------------------
           06 — La règle que rien n'a encore montrée : une couronne ne tombe
           JAMAIS. Elle survole le vide et se pose sur sa case d'arrivée. Aucun
           Gardien ne franchira ce gouffre — mais la couronne, si. Encore
           faut-il la faire lâcher, et ne laisser personne sur sa case
           d'atterrissage. */
        {
          id: "p06-couronne-vole",
          acte: "II",
          principe: "TRACE",
          avant: "Quelqu'un attend déjà sur l'autre rive.",
          verite: "La lumière atteint les terres que nul Gardien ne peut fouler.",
          title: "La couronne qui vole",
          tagline: "Personne ne traversera. La couronne, elle, ne tombe jamais.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 13,
          sanctuary: false,
          villages: { 0: [[0, 0]] },
          islands: [
            [[1, 0], [2, 0], [3, 0]],
            [[7, 0], [8, 0], [9, 0]],
            [[0, 1]]
          ],
          guardians: [
            { key: "A", p: 0, r: 8, c: 0, crown: 1 },
            { key: "C", p: 0, r: 3, c: 0 },
            { p: 1, r: 0, c: 1 }
          ],
          /* Aucune carte MAGIE. Ce n'est pas un interdit : une barre de trois
             cases translate ses passagers de deux cases par rotation, et le
             chercheur d'optimum a montré qu'avec une seule MAGIE on faisait
             pivoter la corniche pour rétrécir le gouffre — la couronne n'avait
             alors plus rien à franchir. Sans cette carte, le vide reste du
             vide. */
          hand: { PUSH: 6, MOVE: 4 },
          par: 8,
          goal: { type: "crownDelivered", player: 0 },
          winTitle: "Elle a franchi le vide",
          winLine: "Une couronne ne tombe jamais : elle survole et se pose.",
          failLine: "La couronne est du mauvais côté du gouffre.",
          solution: [
            { a: "MOVE", who: "C", to: [2, 0] },
            { a: "DROP", who: "A", on: [7, 0] },
            { a: "PUSH", who: "A", on: [7, 0], force: 4 },
            { a: "PICKUP", who: "C", on: [3, 0] },
            { a: "MOVE", who: "C", to: [0, 0] },
            { a: "PUSH", who: "C", on: [0, 1], force: 1 }
          ]
        },
        /* -----------------------------------------------------------------
           09 — Deux couronnes, deux transports différents. L'une survole le
           gouffre ; l'autre ne bouge pas d'un pouce et se laisse EMPORTER par
           l'île qui pivote sous elle — une rotation déplace les couronnes au
           sol comme elle déplace les Gardiens. Et l'ordre compte : occuper la
           case d'arrivée avant le vol condamne le vol. */
        {
          id: "p09-fardeau",
          acte: "II",
          principe: "TRACE",
          title: "Le fardeau",
          tagline: "Deux couronnes, deux façons de voyager. Aucune ne marche.",
          brief: "Pose une couronne sur la case marquée d'or, et tiens l'autre en main sur la case bleue.",
          board: 11,
          sanctuary: false,
          islands: [
            { key: "B", cells: [[3, 5], [4, 5], [5, 5]] },
            [[6, 5], [7, 5]],
            [[9, 5], [9, 6]]
          ],
          crowns: [
            { slot: 1, r: 5, c: 5 },
            { slot: 2, r: 7, c: 5 }
          ],
          guardians: [
            { key: "G1", p: 0, r: 6, c: 5 },
            { key: "G2", p: 0, r: 9, c: 6 }
          ],
          hand: { PUSH: 4, MOVE: 2, MAGIC: 1 },
          par: 4,
          goal: {
            type: "all",
            goals: [
              { type: "crownAtCell", cell: [1, 5] },
              { type: "carryToCell", player: 0, cell: [9, 5] }
            ]
          },
          winTitle: "Les deux fardeaux sont posés",
          winLine: "L'île qui tourne emporte ce qui dort sur elle.",
          failLine: "Une couronne est restée en chemin.",
          solution: [
            { a: "PUSH", who: "G1", on: [7, 5], force: 2 },
            { a: "MOVE", who: "G2", to: [9, 5] },
            { a: "MAGIC", island: "B", pivot: [3, 5], turns: 2 }
          ]
        },
        /* -----------------------------------------------------------------
           08 — Une rotation de 90° change une rangée en colonne ET emmène tous
           ceux qui se tiennent dessus. L'énigme n'est pas la rotation : c'est
           l'ESPACEMENT à donner aux passagers AVANT de tourner, sachant qu'une
           poussée trop forte jette son propre Gardien de tête dans le vide. */
        {
          id: "p08-ronde",
          acte: "II",
          principe: "TRACE",
          title: "La ronde",
          tagline: "Trois passagers, une rotation. Reste à bien les asseoir.",
          brief: "Place un Gardien sur chacune des trois cases marquées.",
          board: 11,
          sanctuary: false,
          islands: [
            { key: "A", cells: [[4, 4], [4, 5], [4, 6], [4, 7], [4, 8]] }
          ],
          guardians: [
            { key: "G1", p: 0, r: 4, c: 4 },
            { key: "G2", p: 0, r: 4, c: 5 },
            { key: "G3", p: 0, r: 4, c: 6 },
            { p: 1, r: 4, c: 7 }
          ],
          hand: { PUSH: 3, MAGIC: 1, MOVE: 1 },
          par: 3,
          goal: { type: "occupyCells", player: 0, cells: [[4, 4], [7, 4], [8, 4]] },
          winTitle: "La rangée est devenue colonne",
          winLine: "Un quart de tour emporte ses passagers là où ils étaient assis.",
          failLine: "Mal assis, mal portés.",
          solution: [
            { a: "PUSH", who: "G1", on: [4, 5], force: 2 },
            { a: "MAGIC", island: "A", pivot: [4, 4], turns: 1, direction: 1 }
          ]
        },
        /* -----------------------------------------------------------------
           19 — LA DIAGONALE. Elle existe, elle franchit un coin, et elle coûte
           DEUX. C'est-à-dire exactement ce que coûtent les deux pas droits
           qu'elle remplace : une diagonale n'est jamais un raccourci, c'est un
           PASSAGE — elle ne sert que là où les deux cases droites sont du vide.
           Le couloir grand ouvert vers l'ouest ne mène nulle part ; l'escalier
           qui monte en biais est la seule route, et il n'y a pas de quoi le
           gravir en entier. Reste la barre, qui ne se couche pas là où on
           l'attend : pivotée par son autre bout, elle emmène son passager
           jusqu'au pied de l'escalier. */
        {
          id: "p19-la-corde-oblique",
          acte: "II",
          principe: "TRACE",
          title: "La corde oblique",
          tagline: "Un couloir large qui ne mène nulle part, un escalier de biais qu'on ne peut pas gravir.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 11,
          sanctuary: false,
          focus: [4, 2],
          villages: { 0: [[0, 0]] },
          islands: [
            { key: "B", cells: [[6, 3], [6, 4], [6, 5]] },
            [[6, 2]], [[6, 1]], [[6, 0]], [[5, 0]],
            [[3, 2]], [[2, 1]], [[2, 0]], [[1, 0]]
          ],
          guardians: [
            { key: "G", p: 0, r: 6, c: 5, crown: 1 }
          ],
          hand: { MOVE: 6, MAGIC: 1, PUSH: 3 },
          par: 7,
          goal: { type: "crownDelivered", player: 0 },
          winTitle: "La corde s'est tendue",
          winLine: "Deux cases par pas de biais : l'escalier ne pardonne pas un détour.",
          failLine: "L'escalier est encore au-dessus de toi.",
          solution: [
            { a: "MAGIC", island: "B", pivot: [6, 3], turns: 1, direction: -1 },
            { a: "MOVE", who: "G", to: [3, 2] },
            { a: "MOVE", who: "G", to: [2, 1] },
            { a: "MOVE", who: "G", to: [1, 0] }
          ]
        },
        /* -----------------------------------------------------------------
           10 — La navette. Une seule île, un seul Gardien, aucun rival. Une
           barre pivotée par son extrémité se translate de toute sa longueur et
           emmène son passager — à condition qu'il se tienne à l'AUTRE bout. Le
           passager doit donc redescendre la barre entre deux rotations, et un
           quart de tour, au bon moment, fait tourner le couloir. */
        {
          id: "p10-escalier",
          acte: "II",
          principe: "TRACE",
          verite: "Ce mécanisme n'a pas été bâti pour relier. Il a été bâti pour faire passer un seul voyageur.",
          title: "L'escalier",
          tagline: "Une barre, quatre rotations, et un passager qui doit courir.",
          brief: "Amène ton Gardien sur la case marquée.",
          board: 13,
          sanctuary: false,
          islands: [
            { key: "F", cells: [[6, 2], [6, 3], [6, 4]] }
          ],
          guardians: [
            { key: "G", p: 0, r: 6, c: 2 }
          ],
          hand: { MAGIC: 4, MOVE: 7 },
          /* Optimum PROUVÉ par ILYOS_PUZZLE.solve : six cartes, pas dix. Les
             rotations s'enchaînent sans les allers-retours à pied que la
             conception croyait obligatoires — un quart de tour bien choisi
             replace le passager du bon côté du pivot suivant. La navette reste
             la seule route ; seule la « taxe de marche » était imaginaire. */
          par: 6,
          goal: { type: "reachCell", player: 0, cell: [10, 8] },
          winTitle: "La barre t'a porté jusqu'au bout",
          winLine: "Toujours à l'autre bout du pivot : c'est la seule place qui avance.",
          failLine: "La barre a tourné sans t'emmener.",
          solution: [
            { a: "MAGIC", island: "F", pivot: [6, 4], turns: 1, direction: -1 },
            { a: "MAGIC", island: "F", pivot: [8, 4], turns: 1, direction: 1 },
            { a: "MAGIC", island: "F", pivot: [8, 6], turns: 1, direction: -1 },
            { a: "MAGIC", island: "F", pivot: [10, 6], turns: 1, direction: 1 },
            { a: "MOVE", who: "G", to: [10, 8] }
          ]
        },
        /* -----------------------------------------------------------------
           07 — Ni village, ni couronne, ni sanctuaire : une corniche nue et
           quatre rivaux. Le premier bloc est plafonné par un rival détaché
           qu'on ne voit pas comme un obstacle ; une poussée à pleine force n'y
           gagnerait qu'une case et viderait la main. Il faut souder la file
           d'une carte, puis l'éjecter d'un seul geste. */
        {
          id: "p07-vide-allie",
          acte: "II",
          principe: "MESURE",
          avant: "Il n'y a rien à rallumer ici.",
          verite: "Le sceau du Sanctuaire est celui de ceux qui le gardaient.",
          title: "Le vide pour seul allié",
          tagline: "Quatre rivaux, aucune couronne. La corniche fera le reste.",
          brief: "Fais tomber les quatre rivaux hors du plateau.",
          board: 11,
          sanctuary: false,
          islands: [
            [[5, 1], [5, 2], [5, 3], [5, 4], [5, 5], [5, 6], [5, 7]]
          ],
          guardians: [
            { key: "G", p: 0, r: 5, c: 7 },
            { p: 1, r: 5, c: 6 },
            { p: 1, r: 5, c: 5 },
            { p: 1, r: 5, c: 3 },
            { p: 1, r: 5, c: 2 }
          ],
          hand: { PUSH: 7, MOVE: 2 },
          par: 7,
          goal: { type: "eliminateAll" },
          winTitle: "La corniche est nue",
          winLine: "Une pièce détachée arrête un bloc. Colle-la d'abord, pousse ensuite.",
          failLine: "Il en reste debout, et la main est vide.",
          solution: [
            { a: "PUSH", who: "G", on: [5, 6], force: 1 },
            { a: "MOVE", who: "G", to: [5, 6] },
            { a: "PUSH", who: "G", on: [5, 5], force: 5 }
          ]
        },
        /* -----------------------------------------------------------------
           11 — Tout, sans marge. Douze cartes pour douze cartes de solution.
           Le porteur ne franchira jamais le gouffre : il faut le SACRIFIER
           pour que sa couronne tombe au bord, l'envoyer voler seule jusqu'à
           l'autre rive, y amener le second Gardien par deux tours de navette,
           lui faire ramasser la couronne, puis décrocher le rival campé sur la
           dernière case du village. Une seule carte gaspillée et l'énigme est
           perdue. */
        {
          id: "p11-dernier-souffle",
          acte: "III",
          principe: "TRACE",
          verite: "Certaines lumières ne passent que de main morte.",
          title: "Le dernier souffle",
          tagline: "Il est seul sur son rocher, et il ne peut rien poser.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 13,
          sanctuary: false,
          villages: { 0: [[0, 0]] },
          islands: [
            [[1, 0], [2, 0]],
            [[7, 0]],
            [[8, 0]],
            [[0, 1]]
          ],
          guardians: [
            { key: "A", p: 0, r: 7, c: 0, crown: 1 },
            { key: "B", p: 0, r: 8, c: 0 },
            { key: "C", p: 0, r: 1, c: 0 },
            { p: 1, r: 0, c: 1 }
          ],
          /* Poser une couronne est GRATUIT : un sacrifice n'est donc jamais
             nécessaire… sauf si le porteur n'a aucune case libre où poser. A
             est seul sur son rocher — le vide de trois côtés, B sur le
             quatrième — donc il ne peut ni marcher, ni poser. Sa couronne ne
             touchera le sol que s'il tombe. C'est la géométrie qui force le
             sacrifice, aucune règle. */
          hand: { PUSH: 8, MOVE: 3 },
          par: 8,
          goal: { type: "crownDelivered", player: 0 },
          winTitle: "Le dernier souffle",
          winLine: "Il a fallu en perdre un pour que la couronne arrive.",
          failLine: "La couronne est restée entre ses mains, de l'autre côté du vide.",
          solution: [
            { a: "PUSH", who: "B", on: [7, 0], force: 1 },
            { a: "PUSH", who: "B", on: [7, 0], force: 5 },
            { a: "PICKUP", who: "C", on: [2, 0] },
            { a: "MOVE", who: "C", to: [0, 0] },
            { a: "PUSH", who: "C", on: [0, 1], force: 1 }
          ]
        },
        /* -----------------------------------------------------------------
           12 — Le rival annonce qu'il ira sur (1,0), une des trois cases du
           village. Le réflexe est de l'en déloger une fois assis ; la vraie
           réponse est de lui prendre la place d'avance, avec le Gardien qui ne
           porte rien. Cinq cartes suffisent alors, six si on le laisse
           s'installer. */
        {
          id: "p12-squatteur",
          acte: "III",
          principe: "CADENCE",
          verite: "Toute action possède son instant.",
          title: "La place prise",
          tagline: "Il annonce où il va s'asseoir. Assieds-toi, puis ne fais plus rien.",
          brief: "Valide ta couronne — elle ne compte qu'au début de ton prochain tour.",
          board: 11,
          sanctuary: false,
          focus: [1, 0],
          villages: { 0: [[0, 0]] },
          islands: [
            [[1, 0], [2, 0], [3, 0]],
            [[0, 1]],
            [[1, 1]]
          ],
          guardians: [
            { key: "G", p: 0, r: 2, c: 0, crown: 1 },
            { key: "G2", p: 0, r: 3, c: 0 },
            { key: "R1", p: 1, r: 1, c: 1 },
            { key: "R2", p: 1, r: 0, c: 1 }
          ],
          deck: [
            ["MOVE", "MOVE", "PUSH", "MOVE", "MOVE"],
            ["MOVE", "PUSH", "MOVE", "PUSH", "MOVE"]
          ],
          /* Optimum réel : 3, et c'est un vrai coup de TEMPO — le premier de
             la collection. On monte d'une case sur le siège du rival, puis on
             TERMINE SON TOUR avec des cartes en main. Le rival ne peut plus
             s'y asseoir, sa case est prise ; son coup est simplement sauté. Il
             ne reste qu'à monter et pousser le second.

             Ni l'abattre (quatre cartes) ni foncer au village (le rival prend
             le siège derrière soi) ne valent ce simple arrêt. Le bon coup est
             de ne rien jouer de plus. */
          par: 3,
          rivalPlan: ["il se poste sur la case marquée — une case de ton village."],
          replies: [
            [{ a: "MOVE", who: "R1", to: [1, 0] }]
          ],
          goal: { type: "scored", player: 0, count: 1 },
          winTitle: "La place était prise",
          winLine: "Prendre la place ne coûte rien. Le bon coup était de s'arrêter là.",
          failLine: "Il s'est installé sur ton village, et tu n'as plus de quoi l'en sortir.",
          solution: [
            [
              { a: "MOVE", who: "G", to: [1, 0] }
            ],
            [
              { a: "MOVE", who: "G", to: [0, 0] },
              { a: "PUSH", who: "G", on: [0, 1], force: 1 }
            ]
          ]
        },
        /* -----------------------------------------------------------------
           LA DESCENTE — le bon coup ne va pas vers l'objectif.

           Refonte complète. L'ancienne version promettait que « le plus court
           chemin passe par lui » : c'était faux, le Veilleur descendait la
           colonne d'à côté et on le délogeait au passage pour une carte, sans
           y penser. Il n'y avait pas d'énigme.

           Ici il ne peut PAS être poussé — le paquet ne contient aucune carte
           POUSSER, et rien d'autre ne l'atteint. Sa route est écrite et se
           termine sur une case du village, ce qui interdit toute validation.
           La seule parade est d'envoyer le SECOND Gardien se poster sur la case
           qu'il doit traverser : un coup annoncé devient illégal quand la case
           est prise, et il reste planté là pour le reste de l'énigme.

           Ce geste s'éloigne de la couronne et ne rapporte rien sur le moment.
           C'est tout le sujet. Et il ne souffre aucun retard : la case doit
           être prise avant sa première riposte, donc dès le premier tour, sur
           des cartes que le porteur réclame. Aller au Sanctuaire en ligne
           droite réussit jusqu'au troisième tour, où l'on découvre que la place
           est tenue et qu'il ne reste rien pour s'en occuper. */
        {
          id: "p14-course",
          acte: "III",
          principe: "CADENCE",
          title: "La descente",
          tagline: "Il descend vers ton Sanctuaire, et rien ne peut le toucher.",
          brief: "Valide ta couronne — elle ne compte qu'au début de ton prochain tour.",
          board: 13,
          sanctuary: false,
          focus: [3, 1],
          villages: { 0: [[0, 0]] },
          /* La colonne du porteur et la voie du Veilleur ne se touchent NULLE
             PART : une colonne de vide les sépare, et le seul lien entre les
             deux est la diagonale qui joint la dernière case de la voie à la
             place du Sanctuaire. Cette case est donc un vrai point de passage
             obligé — sans quoi le blocage ne vaut rien, car une riposte annonce
             une DESTINATION et le moteur lui cherche un chemin : la première
             version offrait un détour, et le Veilleur passait tranquillement à
             côté du Gardien posté. */
          islands: [
            [[0, 1]], [[1, 0]], [[2, 0]], [[3, 0]], [[4, 0]], [[5, 0]],
            [[6, 0]], [[7, 0]], [[8, 0]],
            [[1, 2]], [[2, 2]], [[1, 3]]
          ],
          guardians: [
            { key: "G", p: 0, r: 8, c: 0, crown: 1 },
            { key: "H", p: 0, r: 1, c: 3 },
            { key: "R", p: 1, r: 2, c: 2 }
          ],
          /* Une carte de marge au second tour, pas zéro : une main vidée à la
             dernière carte empêche le tour suivant de commencer, et la couronne
             ne compte QU'AU DÉBUT du tour suivant. Sans cette carte, l'énigme
             se jouait juste et ne se gagnait jamais. */
          deck: [
            ["MOVE", "MOVE", "MOVE", "MOVE", "MOVE"],
            ["MOVE", "MOVE", "MOVE", "MOVE"]
          ],
          par: 8,
          rivalPlan: [
            "le Veilleur monte d'une case.",
            "puis il se pose sur la place du Sanctuaire."
          ],
          replies: [
            [{ a: "MOVE", who: "R", to: [1, 2] }],
            [{ a: "MOVE", who: "R", to: [0, 1] }]
          ],
          goal: { type: "scored", player: 0, count: 1 },
          winTitle: "La descente s'est arrêtée",
          winLine: "Une case prise à temps vaut mieux qu'une poussée qu'on n'a pas.",
          failLine: "Il s'est assis sur la place, et rien ne l'en délogera.",
          solution: [
            [
              { a: "MOVE", who: "H", to: [1, 2] },
              { a: "MOVE", who: "G", to: [4, 0] }
            ],
            [
              { a: "MOVE", who: "G", to: [1, 0] }
            ]
          ]
        },
        /* -----------------------------------------------------------------
           13 — Le rival annonce qu'il va se poster sur la SEULE case où la
           couronne peut se poser, et une couronne en vol ne se pose pas sur une
           case occupée. Le paquet du tour 1 ne contient qu'une carte POUSSER :
           impossible d'y lancer le vol, ce tour est fait pour nettoyer la rive
           — puis s'en écarter, sinon c'est ton propre Gardien qui l'encombre. */
        {
          id: "p13-intercepteur",
          acte: "III",
          principe: "CADENCE",
          verite: "Ils connaissent les Voies mieux que toi.",
          title: "L'intercepteur",
          tagline: "Il va se poster là où ta couronne doit atterrir.",
          brief: "Valide ta couronne — elle ne compte qu'au début de ton prochain tour.",
          board: 13,
          sanctuary: false,
          focus: [4, 0],
          villages: { 0: [[0, 0]] },
          islands: [
            [[1, 0], [2, 0], [3, 0]],
            [[3, 1]],
            [[7, 0], [8, 0]]
          ],
          guardians: [
            { key: "A", p: 0, r: 7, c: 0, crown: 1 },
            { key: "B", p: 0, r: 8, c: 0 },
            { key: "C", p: 0, r: 1, c: 0 },
            { key: "R", p: 1, r: 3, c: 1 }
          ],
          deck: [
            ["MOVE", "MOVE", "PUSH", "MOVE", "MOVE"],
            ["PUSH", "PUSH", "PUSH", "PUSH", "PUSH"],
            ["MOVE", "MOVE", "MOVE", "PUSH"]
          ],
          /* Optimum réel : 8. La première solution de référence en dépensait
             douze — elle envoyait le receveur MARCHER jusqu'au rival puis
             revenir, alors qu'il suffit de descendre d'une case pour le
             pousser. Le chercheur, lui, annonce 6 : sa relaxation ignore le
             tour adverse, or le rival vient se placer sur la trajectoire et
             une pièce en travers PLAFONNE la poussée — le vol s'effondre à
             trois cases, qui sont du vide, et le moteur le refuse. */
          par: 8,
          rivalPlan: ["il se poste sur la case marquée, la seule où ta couronne peut se poser."],
          replies: [
            [{ a: "MOVE", who: "R", to: [3, 0] }]
          ],
          goal: { type: "scored", player: 0, count: 1 },
          winTitle: "La rive était libre",
          winLine: "Nettoyer la case d'arrivée, puis s'en écarter : un vol ne pardonne pas l'encombrement.",
          failLine: "La couronne n'avait nulle part où se poser.",
          solution: [
            [
              { a: "PUSH", who: "B", on: [7, 0], force: 1 }
            ],
            [
              { a: "MOVE", who: "C", to: [2, 0] },
              { a: "PUSH", who: "C", on: [3, 0], force: 1 },
              { a: "PUSH", who: "B", on: [7, 0], force: 4 },
              { a: "PICKUP", who: "C", on: [3, 0] }
            ],
            [
              { a: "MOVE", who: "C", to: [1, 0] }
            ]
          ]
        },
        /* -----------------------------------------------------------------
           15 — Le relais du vide.

           Trois Gardiens, deux terres, un gouffre entre elles. Aucun ne
           traversera : c'est la COURONNE qui voyage, parce qu'elle seule ne
           tombe pas. Encore faut-il la déposer au bord avant de la pousser,
           et trouver la force juste — 1 et 2 ne rencontrent que du vide, le
           moteur refuse alors la poussée sans rien dépenser.

           Et à l'arrivée, le village ne s'allume pas : un rival campe sur
           l'une de ses trois cases. Il n'a pas besoin de tomber, seulement
           de s'écarter. */
        {
          id: "p15-relais-du-vide",
          acte: "III",
          principe: "MESURE",
          verite: "Le chemin le plus proche n'est pas toujours le chemin le plus court.",
          title: "Le relais du vide",
          tagline: "Aucun Gardien ne traversera. La lumière, elle, peut voyager.",
          brief: "Valide ta couronne — elle ne compte qu'au début de ton prochain tour.",
          board: 11,
          sanctuary: false,
          villages: { 0: [[10, 10]] },
          islands: [
            [[3, 6], [4, 6], [5, 6], [6, 6], [7, 6], [8, 6], [8, 7]],
            [[8, 10], [9, 10], [10, 10], [10, 9], [10, 8]]
          ],
          crowns: [{ slot: 1, r: 3, c: 6 }],
          guardians: [
            { key: "A", p: 0, r: 4, c: 6 },
            { key: "B", p: 0, r: 8, c: 6 },
            { key: "C", p: 0, r: 9, c: 10 },
            { key: "R", p: 1, r: 10, c: 9 }
          ],
          /* A commence collé à la couronne : il la ramasse sans dépenser une
             carte. B, lui, devrait descendre toute l'échine puis la remonter —
             la même besogne lui coûte trois fois plus. Et A ne peut pas finir
             le travail seul : la seule case d'où l'on pose sur (8,7) est celle
             que B occupe. La transmission n'est donc pas un ornement, c'est le
             seul pont entre les deux moitiés de la solution. */
          deck: [
            ["MOVE", "MOVE", "MOVE", "MOVE", "MOVE"],
            ["PUSH", "PUSH", "PUSH", "PUSH", "PUSH"],
            ["MOVE", "MOVE", "PUSH"]
          ],
          par: 7,
          goal: { type: "scored", player: 0, count: 1 },
          winTitle: "Le relais est passé",
          winLine: "Une couronne se pousse aussi sur la terre ferme — et le premier tour ne servait à rien.",
          failLine: "La couronne est restée du mauvais côté du gouffre.",
          /* L'optimum prouvé n'est pas celui qu'on avait en tête, et il est
             meilleur : plutôt que de PORTER la couronne le long de l'échine, A
             la pose et la POUSSE — deux cartes au lieu de trois pas. Le premier
             tour ne sert alors qu'au ramassage, qui est gratuit : on le termine
             sans avoir rien dépensé, et les cinq DÉPLACER non joués passent en
             réserve. Terminer un tour les mains vides est ici le bon coup. */
          solution: [
            [
              { a: "PICKUP", who: "A", on: [3, 6] }
            ],
            [
              { a: "DROP", who: "A", on: [5, 6] },
              { a: "PUSH", who: "A", on: [5, 6], force: 2 },
              { a: "PICKUP", who: "B", on: [7, 6] },
              { a: "DROP", who: "B", on: [8, 7] },
              { a: "PUSH", who: "B", on: [8, 7], force: 3 }
            ],
            [
              { a: "PICKUP", who: "C", on: [8, 10] },
              { a: "MOVE", who: "C", to: [10, 10] },
              { a: "PUSH", who: "C", on: [10, 9], force: 1 }
            ]
          ]
        },
        /* -----------------------------------------------------------------
           16 — La charnière des cieux.

           L'épreuve jumelle de la précédente, et son exact contraire : ici la
           couronne ne quitte jamais son porteur, c'est le MONDE qui bouge.

           Deux rotations, deux usages opposés de la même carte. La première
           prend la passerelle par son extrémité haute : elle se translate de
           toute sa longueur et emporte son passager quatre lignes plus loin,
           sans dépenser un seul déplacement. La seconde prend le bras par la
           case OÙ SE TIENT le Gardien : il ne bouge pas d'un pouce, mais le
           chemin, lui, se dresse et va chercher la terrasse.

           Déplacer le voyageur, ou déplacer la route. */
        {
          id: "p16-charniere",
          acte: "III",
          principe: "TRACE",
          verite: "Les îles ne portent pas les chemins. Elles sont les chemins.",
          title: "La charnière des cieux",
          tagline: "Une passerelle qui marche, et le bord du monde au bout.",
          brief: "Valide ta couronne — elle ne compte qu'au début de ton prochain tour.",
          board: 11,
          sanctuary: false,
          /* Cadrage imposé : le terrain pèse vers le haut (deux rangées
             pleines), et le centre de gravité calculé laissait le Gardien de
             départ sous la barre d'action. */
          focus: [5, 2],
          villages: { 0: [[0, 0]] },
          islands: [
            /* Départ en Z. Aucune conséquence de règle : il brouille la
               lecture, là où un îlot d'une seule case annonçait trop clairement
               qu'on n'y ferait rien. */
            { key: "DEPART", cells: [[8, 2], [8, 3], [9, 1], [9, 2]] },
            { key: "PASSERELLE", cells: [[5, 2], [6, 2], [7, 2]] },
            { key: "BRAS", cells: [[3, 3], [3, 4], [3, 5]] },
            { key: "TERRASSE", cells: [[1, 0], [1, 1], [1, 2], [1, 3], [1, 4]] },
            { key: "PERCHOIR", cells: [[0, 1], [0, 2]] },
            /* TROIS PIERRES ISOLÉES. Une île d'une seule case ne pivote pas :
               son unique pivot est elle-même, et tourner autour de son propre
               centre la laisse en place. Ces trois-là sont donc du terrain
               FIGÉ par construction, et c'est tout leur intérêt.

               [3,0] est le verrou : il interdit à la terrasse de se coucher en
               échelle dans la colonne 0 — sa rotation par [1,0] visait
               exactement [1,0] à [5,0], et cette échelle ouvrait une route
               droite jusqu'au village. Il a d'abord été essayé à deux cases,
               en [3,0]-[4,0] : le Gardien y montait depuis le dépôt de la
               passerelle, s'en servait de monture et l'énigme tombait à six.
               Réduit à une case, il ne peut plus servir de rien.

               [6,0] est un cul-de-sac. Il touche la case où la passerelle
               couchée dépose son passager, invite à y descendre, et ne mène
               nulle part : aucune de ses autres voisines n'est de la terre.

               [5,5] verrouille le bras. Sa rotation par [3,5] vers le sud
               visait [3,5],[4,5],[5,5] ; elle est désormais impossible. */
            [[3, 0]], [[6, 0]], [[5, 5]]
          ],
          guardians: [
            { key: "G", p: 0, r: 8, c: 2, crown: 1 },
            { key: "R", p: 1, r: 0, c: 1 }
          ],
          deck: [
            ["MOVE", "MAGIC", "MOVE"],
            ["MAGIC", "MOVE", "MOVE"],
            ["MAGIC", "MOVE", "PUSH"]
          ],
          /* Optimum 7, prouvé une première fois par recherche exhaustive
             (788 224 nœuds) puis rejoué en direct sur les trois tours réels.

             Il est passé à 6 le temps que le verrou soit une île de DEUX cases
             en [3,0]-[4,0] : le Gardien y montait depuis le dépôt de la
             passerelle et s'en servait de monture. Réduit à une seule case, il
             ne peut plus pivoter, donc plus rien porter. Re-prouvé à 7 sous
             plafond 7 en 706 052 nœuds avec les trois pierres, et le chercheur
             retrouve la solution de référence à la carte près.

             La ligne ne touche NI [3,0] NI [6,0] NI [5,5] : elle passe par la
             colonne 2 au départ, la colonne 0 le temps d'un pivot, puis la
             colonne 1 pour tout le reste — et la case d'arrivée, [2,1],
             n'existe pas au départ. C'est la passerelle qui vient se poser
             dessous. Les trois pierres ne sont là que pour fermer des routes
             et en faire miroiter d'autres.

             Il valait 8 au départ, et c'était faux. Le chercheur testait
             l'objectif à la GÉNÉRATION des successeurs et rendait la main au
             premier chemin gagnant rencontré, pas au moins cher ; il validait
             donc la solution qu'on lui présentait au lieu de la contredire.

             Ce que la vraie ligne fait, et qui n'était pas prévu : la
             PASSERELLE pivote TROIS FOIS sur elle-même, chaque rotation la
             reposant plus près du Sanctuaire avec son passager dessus — une
             île de trois cases n'est pas un pont, c'est une monture. Puis la
             couronne déposée est poussée vers le nord : le bloc poussé la
             contient ELLE et le Veilleur collé derrière, qui sort du plateau.
             Une seule poussée de force 1 fait le travail que trois rotations
             faisaient dans l'ancienne solution.

             DÉFAUT ASSUMÉ : la terrasse, le perchoir et le bras ne servent
             plus à rien dans la ligne optimale. Trois pièces de décor, là où
             une seule était déjà de trop. L'énigme reste juste et se tient,
             mais elle n'enseigne plus les trois usages de la Magie qu'elle
             était censée enseigner — c'est une refonte, pas une retouche, et
             elle attend un arbitrage. */
          par: 8,
          goal: { type: "scored", player: 0, count: 1 },
          winTitle: "La charnière a tourné",
          winLine: "La passerelle s'est déplacée trois fois sous tes pieds, et la couronne poussée a emporté le Veilleur par-dessus bord.",
          failLine: "Le chemin ne s'est pas ouvert.",
          /* Trois emplois de la MÊME carte, tous différents :
             - la passerelle TRANSPORTE le Gardien par-dessus le vide ;
             - le perchoir emporte le RIVAL hors des cases du village, là où
               l'on aurait cru devoir le pousser ;
             - la terrasse, longue barre de cinq cases, pivote en ÉCHELLE
               verticale : le Gardien n'est pas dessus, c'est la route qui vient
               le chercher.

             RÉSERVE : le bras n'est touché par aucune de ces trois rotations.
             Il reste du décor, et une pièce inutile est un défaut — le même que
             le troisième Gardien du Relais avant sa refonte. */
          par: 7,
          solution: [
            [
              { a: "MOVE", who: "G", to: [7, 2] }
            ],
            [
            ],
            [
              { a: "MAGIC", island: "PASSERELLE", pivot: [5, 2], turns: 1, direction: 1 },
              { a: "MAGIC", island: "PASSERELLE", pivot: [5, 1], turns: 1, direction: -1 },
              { a: "MAGIC", island: "PASSERELLE", pivot: [4, 1], turns: 2, direction: 1 },
              { a: "DROP", who: "G", on: [1, 1] },
              { a: "PUSH", who: "G", on: [1, 1], force: 1 },
              { a: "MOVE", who: "G", to: [0, 1] }
            ]
          ]
        },
        /* -----------------------------------------------------------------
           LA PLUS COURTE TRACE — celle que personne ne marche.

           Refonte. La première version demandait de repérer deux barres et de
           monter dessus : que la rotation transporte plus vite que le pied, on
           le sait depuis la deuxième énigme du jeu. Il n'y avait rien à
           chercher, et le grand tour à dix-huit cartes n'était pas une
           tentation mais un décor.

           Le sujet est maintenant que LA COURONNE VOYAGE SEULE. Elle n'a besoin
           de personne : posée sur une île, une rotation l'emporte avec le
           terrain ; poussée, elle survole le vide et se dépose sur la dernière
           terre à portée. Le Gardien, lui, ne va nulle part — il n'y a d'ailleurs
           aucune route pour lui.

           Et la difficulté n'est pas de le deviner mais de le PLACER. Pousser
           exige d'être derrière : c'est la rotation, et elle seule, qui décide
           de quel côté de la couronne on se retrouve. Sur les six pivots
           possibles, un seul laisse le Gardien au sud de la couronne avec de la
           terre au nord ; les cinq autres se jouent, coûtent une carte, et ne
           mènent à rien.

           Optimum 6, PROUVÉ par recherche exhaustive sous plafond 6. */
        {
          id: "p20-la-plus-courte-trace",
          acte: "III",
          principe: "TRACE",
          title: "La plus courte trace",
          tagline: "Aucune route ne mène là-bas. La couronne n'en a pas besoin.",
          brief: "Dépose la couronne sur la case marquée.",
          board: 13,
          sanctuary: false,
          focus: [6, 2],
          villages: {},
          islands: [
            { key: "SOCLE", cells: [[9, 1], [9, 2], [9, 3]] },
            /* La cible, hors d'atteinte de tout pied : une île d'une case ne
               pivote pas et rien ne la relie au reste. */
            [[2, 1]],
            /* Le leurre : une belle barre de quatre, parfaitement pivotable, et
               qui ne rapproche de rien. Elle est là pour qu'on y passe du
               temps. */
            { key: "LEURRE", cells: [[5, 5], [6, 5], [7, 5], [8, 5]] }
          ],
          guardians: [
            { key: "G", p: 0, r: 9, c: 2, crown: 1 }
          ],
          /* UNE SEULE MAGIE, et c'est le coeur de l'énigme. Avec trois, le
             chercheur faisait MARCHER le socle vers le nord en l'enroulant sur
             lui-même, la couronne dessus, et terminait d'une poussée de 1 :
             quatre cartes, et la leçon contournée. C'est en outre l'idée de la
             charnière, déjà jouée. Une carte de Magie ne donne qu'un pivot :
             il faut choisir le bon, et la couronne doit ensuite franchir le
             vide toute seule. */
          hand: { MOVE: 6, PUSH: 6, MAGIC: 1 },
          par: 6,
          goal: { type: "crownAtCell", cell: [2, 1] },
          winTitle: "La trace la plus courte",
          winLine: "Personne n'a marché jusque-là. La couronne y est allée seule.",
          failLine: "La couronne est restée au sud.",
          solution: [
            { a: "DROP", who: "G", on: [9, 3] },
            { a: "MAGIC", island: "SOCLE", pivot: [9, 1], turns: 1, direction: -1 },
            { a: "PUSH", who: "G", on: [7, 1], force: 5 }
          ]
        },
        /* -----------------------------------------------------------------
           DESTINÉE — le quatrième Gardien entre, et l'énigme ne tient que
           parce qu'ils sont quatre.

           Elle remplace « Les quatre mains », qui ne tenait pas : quatre
           pointes interchangeables et quatre Gardiens laissaient chacun courir
           vers la plus proche, et toute contrainte se dissolvait dans le libre
           choix. Ici chaque case porte un SIGNE, chaque Gardien porte le même,
           et aucun ne peut prendre la place d'un autre.

           La case de chacun est à l'OPPOSÉ de lui. Les quatre trajets se
           croisent donc tous au carrefour, qui ne fait qu'une case, et les bras
           ne font qu'une case de large : personne ne double personne. Il faut
           GARER quelqu'un sur un bras déjà libéré, le temps que les autres
           passent — un aller-retour qui ne rapporte rien et sans lequel rien
           n'avance.

           Le Veilleur assis au carrefour ne peut être chassé que vers l'ouest :
           au nord comme au sud, le bloc poussé emporterait un allié dans le
           vide, et seul le Gardien de l'est est placé pour pousser dans la
           bonne direction. La géométrie désigne le pousseur.

           PAS DE BARÈME. La solution de référence coûte 23 cartes et n'est pas
           prouvée optimale : le chercheur n'a jamais tenu l'échelle d'une
           énigme à quatre Gardiens. Annoncer un chiffre non prouvé, c'est
           exactement ce qui s'est fait battre six fois. */
        {
          id: "p22-destinee",
          acte: "III",
          principe: "TRACE",
          avant: "Ils étaient trois.",
          verite: "Le carrefour en demandait quatre.",
          title: "Destinée",
          tagline: "Quatre chevaliers, quatre couleurs, et jamais la case la plus proche.",
          brief: "Conduis chaque chevalier sur la case de sa couleur.",
          board: 11,
          sanctuary: false,
          focus: [5, 5],
          villages: {},
          islands: [
            [[2, 5]], [[3, 5]], [[4, 5]], [[5, 5]], [[6, 5]], [[7, 5]], [[8, 5]],
            [[5, 2]], [[5, 3]], [[5, 4]], [[5, 6]], [[5, 7]], [[5, 8]]
          ],
          guardians: [
            { key: "A", p: 0, r: 4, c: 5 },
            { key: "B", p: 0, r: 5, c: 6 },
            { key: "C", p: 0, r: 6, c: 5 },
            { key: "D", p: 0, r: 7, c: 5 },
            { key: "R", p: 1, r: 5, c: 5 }
          ],
          hand: { MOVE: 20, PUSH: 5 },
          goal: {
            type: "assignedCells", player: 0,
            pairs: { A: [8, 5], B: [5, 2], C: [2, 5], D: [5, 8] }
          },
          winTitle: "Chacun à sa place",
          winLine: "Un carrefour d'une case et quatre routes qui s'y croisent : il fallait en garer un.",
          failLine: "Un chevalier n'est pas sur sa couleur.",
          solution: [
            { a: "PUSH", who: "B", on: [5, 5], force: 4 },
            { a: "MOVE", who: "B", to: [5, 2] },
            { a: "MOVE", who: "A", to: [5, 4] },
            { a: "MOVE", who: "C", to: [2, 5] },
            { a: "MOVE", who: "D", to: [5, 8] },
            { a: "MOVE", who: "A", to: [8, 5] }
          ]
        },
        /* =================================================================
           17 — L'ARCHIPEL DES NEUF MENSONGES

           L'examen. Aucune règle nouvelle : tout ce que les seize précédentes
           ont appris, et rien d'autre. Neuf îles, quatre Gardiens, quatre
           rivaux, cinq tours de pioche écrite.

           Le thème est dans le titre : ce qui semble être un bon chemin peut
           être vrai localement sans être la bonne solution globale. Chaque île
           est un véhicule potentiel — le chercheur d'optimum l'a assez montré —
           et AUCUN pivot n'est interdit. Ce sont les distances, les collisions
           et la rareté des cartes qui rendent les mauvais chemins coûteux.

           Le rôle passe de main en main : A porte, B relaie, C envoie, D
           valide. Aucun Gardien ne fait le trajet entier.
           ================================================================= */
        {
          id: "p17-neuf-mensonges",
          acte: "CONFLUENCE",
          avant: "Tu connais désormais les Voies. Ne crois pas pour autant ce qu'elles te montrent.",
          title: "L'archipel des neuf mensonges",
          tagline: "Tu as appris à déplacer le monde. Maintenant le monde va te mentir.",
          brief: "Valide ta couronne — elle ne compte qu'au début de ton prochain tour.",
          board: 13,
          sanctuary: false,
          focus: [6, 5],
          villages: { 0: [[0, 0]] },
          islands: [
            /* Nord-ouest : le village et sa dernière serrure. */
            /* LE NORD TIENT SUR LA SEULE RANGÉE 0, et c'est structurel. Une
               île de trois cases projette une case à DEUX de distance quand on
               la pivote par une extrémité, et une diagonale franchit un coin :
               il faut donc trois rangées de dégagement entre la terre du sud
               (rangée 4) et celle du nord pour qu'aucune rotation ne vienne
               déposer un passager au pied du village. Trois tentatives de
               colmatage cas par cas ont échoué avant ce constat. */
            { key: "SEUIL", cells: [[0, 1], [0, 2], [0, 3]] },
            /* Le gouffre de la rangée 3 sépare le Virage de la Passerelle :
               aucun Gardien ne le franchit, une couronne poussée si. */
            { key: "PASSERELLE", cells: [[4, 1], [4, 2], [4, 3]] },
            /* Le faux chemin court : deux cases qui ne se touchent que par un
               coin. Une diagonale coûte DEUX déplacements (movementEdges), donc
               ce raccourci apparent est le plus cher du plateau. */
            /* Chaîne diagonale de trois. La troisième case, (7,1), n'est là
               que pour COLLISIONNER : sans elle, la croix pleine pivotée à 180°
               autour de (7,4) translatait tout le corridor de quatre colonnes
               vers l'ouest et venait toucher cette région — un convoi gratuit
               qui contournait la croix creuse, pourtant le cœur de l'énigme.
               Signalé en jouant. Elle ne connecte rien de neuf : elle ne touche
               que (6,0), en diagonale, et reste un cul-de-sac. */
            /* Chaîne diagonale. (5,2) est la plate-forme d'où l'on pousse la
               couronne vers le nord ; (7,0) n'est là que pour COLLISIONNER avec
               l'arrivée d'une rotation de la croix pleine qui, sans elle,
               translatait tout le corridor de quatre colonnes vers l'ouest. */
            { key: "DOMINO", cells: [[5, 2], [6, 1], [7, 0]] },
            /* Croix creuse : le cœur. Son centre (5,4) est vide, et selon son
               orientation elle relie la Passerelle, reçoit un Gardien, ou ferme
               une route. */
            { key: "CROIX_CREUSE", cells: [[4, 4], [5, 3], [5, 5], [6, 4]] },
            /* Croix pleine : le problème de poussée. Le rival en occupe le
               centre, et il faut le déloger pour traverser. */
            /* Bras ouest allongé À DESSEIN : le rival qui en occupe le centre
               se DÉPLACE d'une poussée de force 1, mais il faut une force 4
               pour l'envoyer par-dessus le bord. L'élimination spectaculaire
               coûte donc trois cartes de plus, et ce sont exactement celles
               qui manqueront à la fin. */
            { key: "CROIX_PLEINE", cells: [[6, 6], [7, 3], [7, 4], [7, 5], [7, 6], [7, 7], [8, 6]] },
            /* Carrefour : le moyeu. Trois branches en partent, toutes
               plausibles. */
            { key: "CARREFOUR", cells: [[8, 8], [8, 9], [8, 10], [9, 9]] },
            /* Serpent : le faux raccourci majeur. Sa rotation ouvre une route
               vers le nord qui gagne vraiment — mais plus cher. */
            { key: "SERPENT", cells: [[6, 10], [6, 11], [5, 11], [5, 12]] },
            /* La première machine : le V qui transporte le porteur. */
            { key: "V", cells: [[10, 10], [11, 10], [11, 9]] },
            /* Le départ. Quatre sorties, aucune évidente. */
            { key: "CARRE", cells: [[10, 11], [10, 12], [11, 11], [11, 12]] }
          ],
          guardians: [
            { key: "A", p: 0, r: 11, c: 12, crown: 1 },
            { key: "B", p: 0, r: 8, c: 9 },
            { key: "C", p: 0, r: 5, c: 3 },
            { key: "D", p: 0, r: 0, c: 3 },
            { key: "R1", p: 1, r: 7, c: 6 },
            { key: "R2", p: 1, r: 6, c: 11 },
            { key: "R3", p: 1, r: 0, c: 1 }
          ],
          /* La pioche donne cinq cartes par tour. Les cartes non jouées passent
             en réserve : ne rien dépenser n'est pas perdre. */
          deck: [
            ["MOVE", "MOVE", "MOVE", "MOVE", "MOVE"],
            ["MAGIC", "PUSH", "PUSH", "PUSH", "PUSH"],
            ["MOVE", "MOVE", "MOVE", "MAGIC", "MAGIC"],
            ["MOVE", "MOVE", "MOVE", "MOVE", "PUSH"],
            ["MOVE", "MOVE", "MOVE", "PUSH", "PUSH"],
            ["MOVE", "MOVE", "MOVE", "PUSH", "PUSH"]
          ],
          /* AUCUN `par`. La solution de référence ci-dessous est vérifiée
             LÉGALE par l'oracle, mais rien ne dit qu'elle soit la moins chère :
             le chercheur d'optimum ne tient pas cette échelle. Annoncer un
             barème non prouvé serait répéter une erreur déjà commise cinq fois.
             L'oracle vérifie donc que l'énigme reste SOLUBLE, et rien d'autre. */
          par: null,
          /* Le nord tenant sur une seule rangée, le rival n'a aucun trajet à
             faire : il CAMPE déjà sur la case de validation, et sa seule
             présence verrouille le village. Il ne peut pas non plus être
             emporté par une rotation — la seule arrivée possible de son île
             chevaucherait le village, ce que le moteur refuse. */
          rivalPlan: [
            "il campe déjà sur ton village. Rien ne l'en fera bouger — sauf toi."
          ],
          replies: [],
          goal: { type: "scored", player: 0, count: 1 },
          winTitle: "L'archipel s'illumine",
          winLine: "Aucun Gardien n'a fait le trajet. La lumière, elle, l'a fait en entier.",
          failLine: "Un chemin te semblait bon. Il l'était — mais pas jusqu'au bout.",
          /* AUDIT DE TOPOLOGIE (ILYOS_PUZZLE.audit) — ce que le chercheur ne
             peut pas dire, l'audit le dit. Cinquante-trois rotations légales
             recensées, et la propriété qui tient tout le puzzle :

             AUCUN Gardien du sud ne peut marcher jusqu'au village. Le gouffre
             de la rangée 3 sépare le plateau en deux, et seul D, isolé au nord
             sur quatre cases, atteint la zone de validation. Le relais n'est
             donc pas une élégance, c'est la seule issue.

             Deux rotations franchissent ce gouffre — la Passerelle dressée en
             pont, la Croix creuse qui dépose son passager au nord. Toutes deux
             sont LÉGALES et volontairement conservées : ce sont de vraies
             routes alternatives, simplement plus chères, puisqu'elles obligent
             un porteur du sud à faire tout le trajet nord alors que D est déjà
             sur place. Une fausse piste n'est pas une défaite.

             Le rival du village, lui, ne se déloge par aucune rotation : sa
             seule autre case ferait chevaucher le village, ce que le moteur
             refuse. La menace finale ne se contourne pas.

             Le chercheur d'optimum, en revanche, n'aboutit pas ici : quatre
             alliés, quatre rivaux et dix îles donnent un branchement qu'il ne
             couvre pas — 48 000 nœuds en deux minutes sans conclure. */
          /* SOLUTION DE RÉFÉRENCE — légale, vérifiée par l'oracle sous les
             vraies règles et la vraie structure de tours. Ce n'est PAS un
             optimum : le chercheur ne tient pas cette échelle, et rien ne dit
             qu'on ne fait pas mieux. Elle prouve seulement que l'énigme est
             soluble, et elle montre le relais voulu — A porte, B relaie, C
             convoie, D reçoit et valide.

             Aucun Gardien ne fait le trajet entier, et la couronne franchit le
             gouffre de la rangée 3 sans personne : elle est posée puis poussée,
             et ramassée gratuitement de l'autre côté. */
          solution: [
            [
              { a: "MOVE", who: "A", to: [11, 10] },
              { a: "MOVE", who: "C", to: [6, 4] }
            ],
            [
              { a: "MAGIC", island: "V", pivot: [10, 10], turns: 2 },
              { a: "MOVE", who: "A", to: [8, 10] },
              { a: "TRANSFER", who: "A", to: "B" }
            ],
            [
              { a: "MOVE", who: "B", to: [7, 7] },
              { a: "PUSH", who: "B", on: [7, 6], force: 1 },
              { a: "DROP", who: "B", on: [7, 6] },
              { a: "PUSH", who: "B", on: [7, 6], force: 2 },
              { a: "PICKUP", who: "C", on: [7, 4] }
            ],
            [
              { a: "MOVE", who: "C", to: [4, 2] }
            ],
            [
              { a: "MOVE", who: "C", to: [5, 2] },
              { a: "DROP", who: "C", on: [4, 2] },
              { a: "PUSH", who: "C", on: [4, 2], force: 4 },
              { a: "PICKUP", who: "D", on: [0, 2] }
            ],
            [
              { a: "MOVE", who: "D", to: [0, 2] },
              { a: "PUSH", who: "D", on: [0, 1], force: 2 },
              { a: "MOVE", who: "D", to: [0, 1] }
            ]
          ]
        },
        /* =================================================================
           ACTE IV — LES CIMES

           Après la Confluence, des énigmes d'un seul tour, longues et sans
           marge, dont l'optimum est PROUVÉ par le chercheur (ILYOS_PUZZLE.solve
           explore tout l'espace des coups sous le barème) et dont la solution
           optimale est UNIQUE à l'ordre près des gestes gratuits. Aucune règle
           nouvelle : seulement des usages que la campagne n'a jamais combinés.
           ================================================================= */

        /* -----------------------------------------------------------------
           LA CHARNIÈRE GARDÉE

           Le rival est assis sur le bout de la barre, et c'est exactement là
           qu'il faut la faire pivoter : un Gardien sur le pivot ne bouge pas,
           il ne gêne donc rien. Le chasser coûterait des cartes qui manqueront
           au lancer.

           La barre se dresse, le porteur y POSE la couronne au bout, puis va
           s'asseoir au milieu en enjambant sa propre couronne ; la barre se
           recouche, et les deux reviennent alignés, la couronne devant — à
           quatre cases d'une terre que personne ne peut atteindre à pied. Le
           second rival, collé au départ, n'est là que pour être poussé à tort.

           Optimum 12 PROUVÉ (131 000 nœuds), solution unique. */
        {
          id: "p24-charniere-gardee",
          acte: "IV",
          principe: "TRACE",
          avant: "Au-dessus de la Confluence, les Voies se resserrent.",
          verite: "Un pivot occupé tourne quand même.",
          title: "La charnière gardée",
          tagline: "Il s'est assis sur la charnière. Laisse-le : elle tournera quand même.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 11,
          sanctuary: false,
          focus: [3, 3],
          villages: { 0: [[0, 0]] },
          islands: [
            [[0, 1]], [[1, 0]], [[2, 0]], [[3, 0]],
            { key: "BARRE", cells: [[3, 4], [3, 5], [3, 6]] },
            [[3, 7]], [[4, 7]], [[5, 7]]
          ],
          guardians: [
            { key: "G", p: 0, r: 5, c: 7, crown: 1 },
            { key: "H", p: 0, r: 3, c: 0 },
            { key: "R1", p: 1, r: 0, c: 1 },
            { key: "R2", p: 1, r: 3, c: 6 },
            { key: "R3", p: 1, r: 4, c: 7 }
          ],
          hand: { MOVE: 7, PUSH: 7, MAGIC: 2 },
          par: 12,
          goal: { type: "crownDelivered", player: 0 },
          winTitle: "La charnière a tourné",
          winLine: "Il gardait le pivot. Un pivot ne bouge pas : il n'a rien gardé.",
          failLine: "La barre pouvait tourner avec lui dessus.",
          solution: [
            { a: "MAGIC", island: "BARRE", pivot: [3, 6], turns: 1, direction: -1 },
            { a: "DROP", who: "G", on: [5, 6] },
            { a: "MOVE", who: "H", to: [2, 0] },
            { a: "MOVE", who: "G", to: [4, 6] },
            { a: "MAGIC", island: "BARRE", pivot: [3, 6], turns: 1, direction: 1 },
            { a: "PUSH", who: "G", on: [3, 4], force: 4 },
            { a: "PICKUP", who: "H", on: [3, 0] },
            { a: "MOVE", who: "H", to: [0, 0] },
            { a: "PUSH", who: "H", on: [0, 1], force: 1 }
          ]
        },
        /* -----------------------------------------------------------------
           LE BÉLIER

           (Le Passager clandestin, même gouffre moins une case au nord, a été
           retiré le 2026-11-15 : celle-ci le contient en entier.)
           Un rival barre la route au pied de la barre : poussé d'UNE case, il
           monte dessus et c'est la barre retournée qui l'emporte. Le receveur est au bout de la rangée, et
           un rival dort sur la seule case où la couronne peut atterrir.

           On le décale d'une case vers le château : la couronne se pose à sa
           place. Mais il est maintenant entre elle et le village, et il n'y a
           plus personne à l'ouest pour le pousser. Une couronne au sol se
           POUSSE, et une poussée emporte toute la file : poussée vers l'ouest,
           elle devient un bélier, chasse le rival par-dessus le coin du plateau
           et s'arrête d'elle-même sur le château. Il ne reste qu'à la suivre.

           Optimum 17 PROUVÉ (383 000 nœuds), solution unique. */
        {
          id: "p25-belier",
          acte: "IV",
          principe: "MESURE",
          verite: "La lumière ne tombe jamais. Elle pousse.",
          title: "Le bélier",
          tagline: "Personne ne peut pousser le dernier rival. Sauf la couronne.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 11,
          sanctuary: false,
          focus: [4, 2],
          villages: { 0: [[0, 0]] },
          islands: [
            [[0, 1]], [[1, 0]], [[0, 2]], [[0, 3]], [[0, 4]],
            { key: "BARRE", cells: [[4, 3], [5, 3], [6, 3]] },
            [[7, 3]], [[8, 3]]
          ],
          guardians: [
            { key: "G", p: 0, r: 8, c: 3, crown: 1 },
            { key: "H", p: 0, r: 0, c: 4 },
            { key: "R1", p: 1, r: 1, c: 0 },
            { key: "R2", p: 1, r: 0, c: 3 },
            { key: "R3", p: 1, r: 7, c: 3 }
          ],
          /* Une seule carte de marge. */
          hand: { MOVE: 8, PUSH: 8, MAGIC: 2 },
          par: 17,
          goal: { type: "crownDelivered", player: 0 },
          winTitle: "Le bélier a frappé",
          winLine: "Une couronne poussée emporte la file entière. Même un rival.",
          failLine: "Il restait un rival que personne ne pouvait atteindre.",
          solution: [
            { a: "PUSH", who: "G", on: [7, 3], force: 1 },
            { a: "MOVE", who: "G", to: [7, 3] },
            { a: "MAGIC", island: "BARRE", pivot: [5, 3], turns: 2 },
            { a: "DROP", who: "G", on: [6, 3] },
            { a: "PUSH", who: "H", on: [0, 3], force: 1 },
            { a: "MOVE", who: "G", to: [5, 3] },
            { a: "MAGIC", island: "BARRE", pivot: [4, 3], turns: 2 },
            { a: "PUSH", who: "G", on: [2, 3], force: 2 },
            { a: "PUSH", who: "H", on: [0, 3], force: 3 },
            { a: "MOVE", who: "H", to: [0, 0] },
            { a: "PUSH", who: "H", on: [1, 0], force: 1 }
          ]
        },
        /* =================================================================
           ACTE V — LES GRANDS ARCHIPELS

           Treize cases de côté, treize îles, et chacune est une vraie forme
           du jeu : toutes pivotent, aucune case n'est figée en cachette. Le
           plateau entier sert, plusieurs routes gagnent, et la moins chère ne
           se voit pas d'abord. L'île à poser (et le Gardien qu'elle invoque)
           fait partie du problème : on n'en a qu'une.

           Ces énigmes dépassent le chercheur exhaustif. `par` y est la
           MEILLEURE SOLUTION CONNUE, trouvée par une recherche guidée hors
           moteur puis rejouée ici par l'oracle : rien ne prouve qu'on ne fait
           pas mieux, et l'énigme reste gagnée au-dessus du barème tant que la
           pioche suffit.
           ================================================================= */

        /* -----------------------------------------------------------------
           L'ARCHIPEL SANS PONT

           Une couronne, du coin sud-est au village du nord-ouest, et pas un
           seul pont. Personne ne garde le village côté joueur : c'est l'île
           posée qui y invoque un Gardien, et ce Gardien, placé de côté, fait
           tomber les deux rivaux d'une carte chacun.

           Ligne connue en 14 : le Carré pivote et dépose le porteur au pied
           du Carrefour ; la couronne, posée dessus, tourne AVEC lui jusqu'au
           Serpent déjà retourné ; un lancer de quatre cases la pose sur la
           Croix creuse, qui la porte seule jusqu'au Mât ; une dernière
           poussée, et le Gardien invoqué la cueille. Quatre Gardiens, aucun
           ne fait le trajet.

           Autres routes vérifiées, plus chères : par la Croix pleine en
           poussant la couronne À TRAVERS le rival (18), par le sud. */
        {
          id: "p27-archipel-sans-pont",
          acte: "V",
          principe: "TRACE",
          verite: "Ce qui ne se franchit pas se déplace.",
          title: "L'archipel sans pont",
          tagline: "Treize îles, aucune ne touche l'autre. Toutes tournent.",
          brief: "Valide ta couronne — elle ne compte qu'au début de ton prochain tour.",
          board: 13,
          sanctuary: false,
          focus: [6, 6],
          villages: { 0: [[0, 0]] },
          placement: { formes: { l3: 1 } },
          islands: [
            { key: "SEUIL", cells: [[0, 1], [0, 2], [0, 3]] },
            { key: "VOL", cells: [[0, 8], [0, 10], [1, 9]] },
            { key: "GUET", cells: [[1, 0], [2, 0], [2, 1]] },
            { key: "FLECHE", cells: [[1, 12], [2, 12], [3, 12]] },
            { key: "MAT", cells: [[3, 0], [4, 0], [5, 0]] },
            { key: "CREUSE", cells: [[5, 3], [6, 2], [6, 4], [7, 3]] },
            { key: "CROIX", cells: [[5, 7], [6, 6], [6, 7], [6, 8], [7, 7]] },
            { key: "SERPENT", cells: [[5, 11], [5, 12], [6, 10], [6, 11]] },
            { key: "CARREFOUR", cells: [[8, 11], [9, 10], [9, 11], [9, 12]] },
            { key: "COUDE", cells: [[9, 2], [10, 2], [10, 3]] },
            { key: "ECLAIR", cells: [[11, 1], [11, 2], [12, 2], [12, 3]] },
            { key: "CARRE", cells: [[11, 11], [11, 12], [12, 11], [12, 12]] },
            { key: "QUAI", cells: [[12, 6], [12, 7], [12, 8]] }
          ],
          guardians: [
            { key: "G", p: 0, r: 12, c: 12, crown: 1 },
            { key: "B", p: 0, r: 5, c: 11 },
            { key: "C", p: 0, r: 5, c: 0 },
            { key: "Q", p: 1, r: 0, c: 1 },
            { key: "P", p: 1, r: 1, c: 0 },
            { key: "R", p: 1, r: 6, c: 7 }
          ],
          deck: [
            ["MAGIC", "MAGIC", "PUSH", "PUSH", "PUSH"],
            ["MAGIC", "MOVE", "PUSH", "PUSH", "PUSH"],
            ["MAGIC", "MOVE", "MOVE", "PUSH", "MOVE"],
            ["MOVE", "MOVE", "PUSH", "PUSH", "MOVE"]
          ],
          par: 14,
          rivalPlan: [
            "ils campent sur ton village et n'en bougeront pas."
          ],
          replies: [],
          goal: { type: "scored", player: 0, count: 1 },
          winTitle: "L'archipel a tourné",
          winLine: "Quatre Gardiens, et aucun n'a fait le voyage. Les îles l'ont fait pour eux.",
          failLine: "Il restait une île à faire tourner.",
          solution: [
            [
              { a: "POSE", forme: "l3", cells: [[1, 1], [1, 2], [2, 2]], spawn: [1, 1], key: "N" },
              { a: "MAGIC", island: "CARRE", pivot: [11, 11], turns: 2 },
              { a: "MAGIC", island: "SERPENT", pivot: [6, 10], turns: 2 },
              { a: "PUSH", who: "N", on: [1, 0], force: 1 },
              { a: "PUSH", who: "N", on: [0, 1], force: 1 }
            ],
            [
              { a: "DROP", who: "G", on: [9, 10] },
              { a: "MAGIC", island: "CARREFOUR", pivot: [8, 11], turns: 1, direction: 1 },
              { a: "PICKUP", who: "B", on: [7, 10] },
              { a: "MOVE", who: "B", to: [7, 8] },
              { a: "DROP", who: "B", on: [7, 7] },
              { a: "PUSH", who: "B", on: [7, 7], force: 4 }
            ],
            [
              { a: "MAGIC", island: "CREUSE", pivot: [6, 2], turns: 2 },
              { a: "PICKUP", who: "C", on: [5, 1] },
              { a: "MOVE", who: "C", to: [4, 0] },
              { a: "MOVE", who: "N", to: [1, 0] },
              { a: "DROP", who: "C", on: [3, 0] },
              { a: "PUSH", who: "C", on: [3, 0], force: 1 },
              { a: "PICKUP", who: "N", on: [2, 0] }
            ]
          ]
        },
        /* -----------------------------------------------------------------
           L'ARCHIPEL AUX DEUX COURONNES

           Le même archipel, privé de son Quai, et DEUX couronnes : l'une part
           du coin sud-est, l'autre du sud-ouest. Elles ne se valident pas
           ensemble — la première compte au début d'un tour, quitte le
           plateau, et son porteur reste assis sur la case que la seconde
           devra prendre.

           Ligne connue en 25 : le Seuil pivote et emporte le rival loin du
           village ; l'Éclair monte en trois rotations et dépose la première
           couronne sur la Croix creuse, qui la retourne jusqu'au Mât. Le
           Carré, lui, roule le long du sud en trois rotations, un lancer de
           quatre cases rend la seconde couronne à l'Éclair revenu la
           chercher, et la dernière poussée emporte TOUTE la file : le
           Gardien assis avance sur le château, la couronne prend sa place.

           La route de l'est (Carrefour, Serpent, Croix pleine), celle de
           L'archipel sans pont, marche toujours et coûte plus cher. */
        {
          id: "p28-deux-couronnes",
          acte: "V",
          principe: "TRACE",
          verite: "Deux chemins qui se croisent n'en font pas un.",
          title: "L'archipel aux deux couronnes",
          tagline: "Deux couronnes, deux coins, et une seule porte.",
          brief: "Valide les deux couronnes — chacune ne compte qu'au début de ton prochain tour.",
          board: 13,
          sanctuary: false,
          focus: [6, 6],
          villages: { 0: [[0, 0]] },
          placement: { formes: { l3: 1 } },
          islands: [
            { key: "SEUIL", cells: [[0, 1], [0, 2], [0, 3]] },
            { key: "VOL", cells: [[0, 8], [0, 10], [1, 9]] },
            { key: "GUET", cells: [[1, 0], [2, 0], [2, 1]] },
            { key: "FLECHE", cells: [[1, 12], [2, 12], [3, 12]] },
            { key: "MAT", cells: [[3, 0], [4, 0], [5, 0]] },
            { key: "CREUSE", cells: [[5, 3], [6, 2], [6, 4], [7, 3]] },
            { key: "CROIX", cells: [[5, 7], [6, 6], [6, 7], [6, 8], [7, 7]] },
            { key: "SERPENT", cells: [[5, 11], [5, 12], [6, 10], [6, 11]] },
            { key: "CARREFOUR", cells: [[8, 11], [9, 10], [9, 11], [9, 12]] },
            { key: "COUDE", cells: [[9, 2], [10, 2], [10, 3]] },
            { key: "ECLAIR", cells: [[11, 1], [11, 2], [12, 2], [12, 3]] },
            { key: "CARRE", cells: [[11, 11], [11, 12], [12, 11], [12, 12]] }
          ],
          guardians: [
            { key: "G", p: 0, r: 12, c: 12, crown: 1 },
            { key: "H", p: 0, r: 12, c: 3, crown: 2 },
            { key: "B", p: 0, r: 5, c: 11 },
            { key: "C", p: 0, r: 5, c: 0 },
            { key: "Q", p: 1, r: 0, c: 1 },
            { key: "P", p: 1, r: 1, c: 0 },
            { key: "R", p: 1, r: 6, c: 7 }
          ],
          deck: [
            ["MAGIC", "PUSH", "MAGIC", "MAGIC", "MOVE"],
            ["MAGIC", "MAGIC", "MAGIC", "PUSH", "MOVE"],
            ["MAGIC", "MOVE", "MAGIC", "MAGIC", "PUSH"],
            ["PUSH", "PUSH", "PUSH", "MAGIC", "MOVE"],
            ["MOVE", "MOVE", "PUSH", "MOVE", "MAGIC"],
            ["MOVE", "MOVE", "MOVE", "MOVE", "PUSH"],
            ["MOVE", "MOVE", "PUSH", "MAGIC", "MOVE"]
          ],
          par: 25,
          rivalPlan: [
            "ils campent sur ton village et n'en bougeront pas."
          ],
          replies: [],
          goal: { type: "scored", player: 0, count: 2 },
          winTitle: "Les deux sont rentrées",
          winLine: "Deux couronnes, une seule porte : la première a dû laisser sa place à la seconde.",
          failLine: "Il manque une couronne au village.",
          solution: [
            [
              { a: "POSE", forme: "l3", cells: [[1, 1], [1, 2], [2, 2]], spawn: [1, 1], key: "N" },
              { a: "MAGIC", island: "SEUIL", pivot: [0, 3], turns: 1, direction: -1 },
              { a: "PUSH", who: "N", on: [1, 0], force: 1 },
              { a: "MAGIC", island: "ECLAIR", pivot: [12, 3], turns: 1, direction: 1 },
              { a: "MAGIC", island: "ECLAIR", pivot: [10, 4], turns: 2 }
            ],
            [
              { a: "MAGIC", island: "ECLAIR", pivot: [9, 4], turns: 1, direction: -1 },
              { a: "DROP", who: "H", on: [7, 3] },
              { a: "MAGIC", island: "CREUSE", pivot: [6, 2], turns: 2 },
              { a: "PICKUP", who: "C", on: [5, 1] },
              { a: "MAGIC", island: "MAT", pivot: [4, 0], turns: 2 },
              { a: "MOVE", who: "N", to: [1, 0] },
              { a: "DROP", who: "C", on: [2, 0] },
              { a: "PICKUP", who: "N", on: [2, 0] }
            ],
            [
              { a: "MAGIC", island: "CARRE", pivot: [12, 11], turns: 1, direction: -1 },
              { a: "MAGIC", island: "CARRE", pivot: [11, 10], turns: 2 },
              { a: "MAGIC", island: "CARRE", pivot: [10, 9], turns: 2 },
              { a: "DROP", who: "G", on: [9, 8] }
            ],
            [
              { a: "PUSH", who: "G", on: [9, 8], force: 4 },
              { a: "MAGIC", island: "ECLAIR", pivot: [8, 3], turns: 1, direction: -1 },
              { a: "MOVE", who: "H", to: [7, 3] },
              { a: "PICKUP", who: "H", on: [7, 4] },
              { a: "MOVE", who: "H", to: [6, 2] }
            ],
            [
              { a: "MOVE", who: "H", to: [5, 1] }
            ],
            [
              { a: "MOVE", who: "H", to: [4, 0] },
              { a: "TRANSFER", who: "H", to: "C" },
              { a: "DROP", who: "C", on: [2, 0] },
              { a: "PUSH", who: "H", on: [3, 0], force: 1 },
              { a: "MOVE", who: "C", to: [1, 0] }
            ]
          ]
        },
        /* =================================================================
           ACTE VI — LES MÉCANISMES

           Cinq énigmes, une mécanique chacune poussée à bout : la magie en
           engrenage, la file entière, les passes, le vol, la pose d'île.
           Chacune a été trouvée par une recherche qui durcit le plateau pas à
           pas, et son optimum est PROUVÉ par une recherche exhaustive hors
           moteur (règles recopiées, voir les outils dans le dossier du projet),
           puis rejoué ici par l'oracle.
           ================================================================= */

        /* -----------------------------------------------------------------
           LES DEUX ENGRENAGES — Acte VI, la magie.
           La Roue part du nord, roule trois fois vers le sud-est et vient
           CHERCHER le porteur ; une quatrième rotation le ramène au bord du rocher.
           La couronne, posée sur le rocher, est poussée d'une case sur le Bras,
           que le second Gardien fait pivoter deux fois jusqu'au village.

           Optimum 10 PROUVÉ (793165 nœuds), solution unique. */
        {
          id: "p29-engrenages",
          acte: "VI",
          principe: "TRACE",
          verite: "Une île qui tourne deux fois a marché.",
          title: "Les deux engrenages",
          tagline: "Ton porteur ne fera presque pas un pas. Les îles, si.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 11,
          sanctuary: false,
          focus: [3, 4],
          villages: {0: [[0, 0]]},
          islands: [
            [[0, 1]],
            [[1, 0]],
            [[2, 2]],
            [[3, 5]],
            [[5, 7]],
            [[6, 7]],
            {key: "ROUE", cells: [[1, 4], [1, 5], [0, 5]]},
            {key: "BRAS", cells: [[2, 3], [3, 3], [3, 4]]}
          ],
          guardians: [
            {key: "G", p: 0, r: 5, c: 7, crown: 1},
            {key: "H", p: 0, r: 2, c: 3}
          ],
          hand: {MOVE: 3, PUSH: 1, MAGIC: 6},
          par: 10,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "Les engrenages ont tourné",
          winLine: "Ni l'un ni l'autre n'a traversé : ce sont les îles qui ont marché.",
          failLine: "Une île devait encore tourner.",
          solution: [
            {a: "MAGIC", island: "ROUE", pivot: [1, 4], turns: 1, direction: 1},
            {a: "MAGIC", island: "ROUE", pivot: [2, 5], turns: 2, direction: 1},
            {a: "MAGIC", island: "ROUE", pivot: [3, 6], turns: 2, direction: 1},
            {a: "MOVE", who: "G", to: [4, 7]},
            {a: "MAGIC", island: "ROUE", pivot: [4, 6], turns: 1, direction: -1},
            {a: "DROP", who: "G", on: [3, 5]},
            {a: "PUSH", who: "G", on: [3, 5], force: 1},
            {a: "MOVE", who: "H", to: [3, 3]},
            {a: "PICKUP", who: "H", on: [3, 4]},
            {a: "MAGIC", island: "BRAS", pivot: [2, 3], turns: 2, direction: 1},
            {a: "MAGIC", island: "BRAS", pivot: [1, 2], turns: 1, direction: -1},
            {a: "MOVE", who: "H", to: [0, 1]}
          ]
        },
        /* -----------------------------------------------------------------
           LE CONVOI — Acte VI, la file entière.
           Trois rivaux tiennent la colonne qui mène au village. Le porteur fait le
           tour pour confier la couronne au Gardien du pied de colonne ; celui-ci
           resserre la file, pose la couronne DEVANT lui et pousse le tout : la
           colonne entière monte, les rivaux de tête passent par-dessus le bord, et
           la couronne, qui ne tombe jamais, s'arrête la première et freine ceux qui la suivent.

           Optimum 10 PROUVÉ (400276 nœuds), solution unique. */
        {
          id: "p30-convoi",
          acte: "VI",
          principe: "MESURE",
          verite: "Une couronne dans la file en est le frein.",
          title: "Le convoi",
          tagline: "Une seule poussée pour toute la colonne. Encore faut-il savoir où elle s'arrêtera.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 11,
          sanctuary: false,
          focus: [3, 2],
          villages: {0: [[0, 0]]},
          islands: [
            [[0, 1]],
            [[1, 0]],
            [[2, 0]],
            [[3, 0]],
            [[3, 1]],
            [[3, 2]],
            [[4, 0]],
            [[4, 1]],
            [[5, 0]],
            [[6, 0]],
            [[5, 1]],
            [[3, 3]],
            [[6, 1]],
            [[3, 4]],
            [[4, 3]],
            [[3, 5]],
            [[5, 3]],
            [[6, 2]],
            [[2, 3]],
            [[3, 6]]
          ],
          guardians: [
            {key: "G", p: 0, r: 3, c: 3, crown: 1},
            {key: "A", p: 0, r: 6, c: 0},
            {key: "B", p: 0, r: 5, c: 0},
            {key: "R", p: 1, r: 4, c: 0},
            {key: "S", p: 1, r: 0, c: 1},
            {key: "T", p: 1, r: 2, c: 0},
            {key: "U", p: 1, r: 3, c: 2}
          ],
          hand: {MOVE: 4, PUSH: 6, MAGIC: 0},
          par: 10,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "Le convoi est passé",
          winLine: "Une poussée, toute une colonne, et la couronne pour frein.",
          failLine: "La colonne ne s'est pas arrêtée au bon endroit.",
          solution: [
            {a: "MOVE", who: "G", to: [4, 3]},
            {a: "MOVE", who: "G", to: [5, 3]},
            {a: "MOVE", who: "G", to: [6, 2]},
            {a: "DROP", who: "G", on: [6, 1]},
            {a: "PICKUP", who: "A", on: [6, 1]},
            {a: "PUSH", who: "A", on: [5, 0], force: 1},
            {a: "DROP", who: "A", on: [5, 0]},
            {a: "PUSH", who: "A", on: [5, 0], force: 4},
            {a: "PICKUP", who: "B", on: [1, 0]},
            {a: "PUSH", who: "B", on: [0, 1], force: 1}
          ]
        },
        /* -----------------------------------------------------------------
           LA CHAÎNE DES MAINS — Acte VI, les passes.
           Un seul déplacement dans la main : la couronne change de mains cinq fois,
           portée par les rotations du Bac et du Coude, déposée, ramassée, puis
           poussée jusqu'au Coude retourné sous le village.

           Optimum 7 PROUVÉ (1291021 nœuds), 4 fins optimales distinctes. */
        {
          id: "p31-chaine-des-mains",
          acte: "VI",
          principe: "CADENCE",
          verite: "La couronne voyage plus vite que ceux qui la portent.",
          title: "La chaîne des mains",
          tagline: "Quatre Gardiens, une couronne, et un seul pas pour tout le monde.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 11,
          sanctuary: false,
          focus: [3, 3],
          villages: {0: [[0, 0]]},
          islands: [
            [[1, 2]],
            [[1, 0]],
            [[2, 0]],
            [[3, 6]],
            [[0, 3]],
            {key: "BAC", cells: [[6, 4], [6, 5], [6, 6]]},
            {key: "COUDE", cells: [[3, 3], [4, 3], [4, 4]]},
            {key: "QUAI", cells: [[1, 3], [1, 4], [1, 5]]}
          ],
          guardians: [
            {key: "G", p: 0, r: 6, c: 6, crown: 1},
            {key: "A", p: 0, r: 1, c: 5},
            {key: "B", p: 0, r: 1, c: 3},
            {key: "C", p: 0, r: 6, c: 4},
            {key: "R", p: 1, r: 1, c: 0}
          ],
          hand: {MOVE: 1, PUSH: 3, MAGIC: 4},
          par: 7,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "La chaîne a tenu",
          winLine: "Personne n'a fait le voyage : la couronne l'a fait, de main en main.",
          failLine: "Il manquait une main au bon endroit.",
          solution: [
            {a: "DROP", who: "G", on: [6, 5]},
            {a: "PICKUP", who: "C", on: [6, 5]},
            {a: "MAGIC", island: "COUDE", pivot: [3, 3], turns: 2, direction: 1},
            {a: "MAGIC", island: "BAC", pivot: [6, 4], turns: 1, direction: -1},
            {a: "MAGIC", island: "BAC", pivot: [4, 4], turns: 2, direction: 1},
            {a: "DROP", who: "C", on: [1, 4]},
            {a: "PICKUP", who: "B", on: [1, 4]},
            {a: "DROP", who: "B", on: [1, 2]},
            {a: "MOVE", who: "C", to: [2, 3]},
            {a: "PUSH", who: "B", on: [2, 3], force: 1},
            {a: "MAGIC", island: "COUDE", pivot: [2, 2], turns: 2, direction: 1},
            {a: "PUSH", who: "B", on: [1, 2], force: 1},
            {a: "PICKUP", who: "C", on: [1, 1]}
          ]
        },
        /* -----------------------------------------------------------------
           LE LARCIN — Acte VI, le vol de couronne.
           Un rival tient la couronne au fond d'une impasse. La reprendre est gratuit,
           encore faut-il se tenir à côté de lui ; puis il faut écarter le gardien
           du passage, faire pivoter deux fois l'Échelle pour remonter, et chasser
           d'une seule poussée le rival assis sur le village, par-dessus le coin.

           Optimum 15 PROUVÉ (1807798 nœuds), solution unique. */
        {
          id: "p32-larcin",
          acte: "VI",
          principe: "TRACE",
          verite: "Ce qu'un rival porte, un voisin le prend.",
          title: "Le larcin",
          tagline: "Ta couronne est sur une tête rivale. Approche-toi : la prendre ne coûte rien.",
          brief: "Reprends la couronne et ramène-la jusqu'à ton village.",
          board: 11,
          sanctuary: false,
          focus: [3, 3],
          villages: {0: [[0, 0]]},
          islands: [
            [[0, 1]],
            [[1, 0]],
            [[4, 3]],
            [[3, 4]],
            [[6, 4]],
            [[5, 4]],
            [[5, 3]],
            [[5, 0]],
            [[3, 0]],
            [[3, 3]],
            [[6, 5]],
            [[6, 2]],
            [[0, 5]],
            [[3, 2]],
            [[5, 2]],
            [[5, 5]],
            [[4, 0]],
            [[4, 1]],
            [[4, 2]],
            [[3, 1]],
            [[2, 1]],
            [[6, 1]],
            {key: "ECHELLE", cells: [[2, 5], [1, 5], [3, 6], [2, 6]]}
          ],
          guardians: [
            {key: "K", p: 1, r: 5, c: 2, crown: 1},
            {key: "G", p: 0, r: 6, c: 5},
            {key: "R", p: 1, r: 0, c: 1},
            {key: "S", p: 1, r: 4, c: 3}
          ],
          hand: {MOVE: 10, PUSH: 5, MAGIC: 2},
          par: 15,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "Le larcin a réussi",
          winLine: "Rien ne coûte moins cher qu'une couronne reprise.",
          failLine: "Le rival gardait encore le chemin.",
          solution: [
            {a: "MOVE", who: "G", to: [6, 4]},
            {a: "MOVE", who: "G", to: [5, 3]},
            {a: "TRANSFER", who: "K", to: "G"},
            {a: "PUSH", who: "G", on: [4, 3], force: 1},
            {a: "MOVE", who: "G", to: [4, 3]},
            {a: "MAGIC", island: "ECHELLE", pivot: [1, 5], turns: 1, direction: 1},
            {a: "MOVE", who: "G", to: [3, 4]},
            {a: "MOVE", who: "G", to: [2, 4]},
            {a: "MAGIC", island: "ECHELLE", pivot: [2, 3], turns: 1, direction: -1},
            {a: "MOVE", who: "G", to: [0, 2]},
            {a: "PUSH", who: "G", on: [0, 1], force: 2},
            {a: "MOVE", who: "G", to: [0, 1]}
          ]
        },
        /* -----------------------------------------------------------------
           L'ÎLE QUI MANQUAIT — Acte VI, la pose d'île.
           Le porteur est seul sur son rocher. L'île posée à côté invoque le Gardien
           qui prend la couronne ; puis c'est CETTE île, à peine posée, qui pivote et
           l'emporte vers le village.

           Optimum 8 PROUVÉ (759774 nœuds), solution unique. */
        {
          id: "p33-ile-posee",
          acte: "VI",
          principe: "MESURE",
          verite: "Une île posée tourne comme les autres.",
          title: "L'île qui manquait",
          tagline: "Personne ne peut aller la chercher. Pose celui qui le fera.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 11,
          sanctuary: false,
          focus: [3, 3],
          villages: {0: [[0, 0]]},
          placement: {formes: {l3: 1}},
          islands: [
            [[0, 1]],
            [[1, 0]],
            [[1, 2]],
            [[3, 3]],
            [[4, 2]],
            [[3, 4]],
            [[6, 1]],
            [[0, 6]],
            [[0, 5]],
            [[6, 5]],
            [[6, 0]],
            [[5, 5]],
            {key: "CROIX", cells: [[2, 1], [2, 2], [2, 3], [3, 2]]}
          ],
          guardians: [
            {key: "G", p: 0, r: 5, c: 5, crown: 1},
            {key: "R", p: 1, r: 1, c: 0}
          ],
          hand: {MOVE: 6, PUSH: 2, MAGIC: 1},
          par: 8,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "L'île a trouvé sa place",
          winLine: "L'île que tu as posée a fait le voyage à ta place.",
          failLine: "L'île n'était pas au bon endroit.",
          solution: [
            {a: "POSE", forme: "l3", cells: [[3, 5], [4, 5], [4, 6]], spawn: [4, 6], key: "N1", ile: "POSEE"},
            {a: "DROP", who: "G", on: [4, 5]},
            {a: "PICKUP", who: "N1", on: [4, 5]},
            {a: "MAGIC", island: "POSEE", pivot: [3, 5], turns: 2, direction: 1},
            {a: "MOVE", who: "N1", to: [2, 3]},
            {a: "MOVE", who: "N1", to: [1, 2]},
            {a: "MOVE", who: "N1", to: [0, 1]},
            {a: "MOVE", who: "N1", to: [0, 0]},
            {a: "PUSH", who: "N1", on: [1, 0], force: 1}
          ]
        },
        /* =================================================================
           ACTE VII — LES SIX COULEURS

           Six Gardiens teints, six couronnes de leur couleur, six trônes. Le
           but `couleursAuTrone` : chacun assis sur SON trône, SA couronne en
           tête, tous en même temps. N'importe qui peut porter, passer ou lancer
           n'importe quelle couronne en route. La main est exactement celle de
           la meilleure solution connue : aucune carte de marge.
           ================================================================= */

        /* -----------------------------------------------------------------
           LA TABLE TOURNANTE — Acte VII, les six couleurs.
           Six Gardiens, six couronnes, six trônes. Chacun porte la couronne de son
           voisin ; la Table, une croix, tourne sur elle-même et met chacun face à
           sa sortie. Les couronnes se passent gratuitement de main en main par le
           centre, à condition de laisser une case libre pour les poser.

           Meilleure solution connue : 16 cartes, trouvée par une recherche guidée hors moteur puis rejouée ici par l'oracle. Le plateau dépasse toute recherche exhaustive : rien ne prouve qu'on ne fait pas mieux. La main est EXACTEMENT celle de cette solution. */
        {
          id: "p34-table-tournante",
          acte: "VII",
          principe: "CADENCE",
          verite: "Six couleurs, une seule table.",
          title: "La table tournante",
          tagline: "Chacun tient la couronne d'un autre. La table, elle, tourne pour tout le monde.",
          brief: "Assieds chaque Gardien sur le trône de sa couleur, sa propre couronne en tête.",
          board: 13,
          sanctuary: false,
          focus: [6, 6],
          villages: {},
          islands: [
            [[3, 6]],
            [[4, 6]],
            [[5, 5]],
            {key: "TABLE", cells: [[5, 6], [6, 5], [6, 6], [6, 7], [7, 6]]},
            [[6, 3]],
            [[6, 4]],
            [[6, 8]],
            [[6, 9]],
            [[7, 7]],
            [[8, 6]],
            [[9, 6]]
          ],
          guardians: [
            {key: "BL", p: 0, r: 6, c: 7, crown: 2, couleur: 1},
            {key: "RO", p: 0, r: 9, c: 6, crown: 3, couleur: 2},
            {key: "JA", p: 0, r: 6, c: 6, crown: 4, couleur: 3},
            {key: "VI", p: 0, r: 5, c: 6, crown: 5, couleur: 4},
            {key: "VE", p: 0, r: 7, c: 6, crown: 6, couleur: 5},
            {key: "OR", p: 0, r: 6, c: 5, crown: 1, couleur: 6}
          ],
          hand: {MOVE: 13, PUSH: 0, MAGIC: 3},
          par: 16,
          goal: {type: "couleursAuTrone", trones: {1: [3, 6], 2: [6, 9], 3: [9, 6], 4: [6, 3], 5: [5, 5], 6: [7, 7]}},
          winTitle: "Chacun sur son trône",
          winLine: "Six couleurs, et chacune est rentrée chez elle.",
          failLine: "Un Gardien n'avait pas sa couronne, ou pas son trône.",
          solution: [
            {a: "DROP", who: "OR", on: [5, 5]},
            {a: "MAGIC", island: "TABLE", pivot: [6, 6], turns: 1, direction: -1},
            {a: "DROP", who: "VE", on: [7, 7]},
            {a: "MOVE", who: "OR", to: [7, 7]},
            {a: "TRANSFER", who: "JA", to: "VE"},
            {a: "TRANSFER", who: "BL", to: "JA"},
            {a: "PICKUP", who: "BL", on: [5, 5]},
            {a: "MOVE", who: "VI", to: [6, 4]},
            {a: "MOVE", who: "BL", to: [4, 6]},
            {a: "MAGIC", island: "TABLE", pivot: [6, 6], turns: 1, direction: -1},
            {a: "DROP", who: "BL", on: [3, 6]},
            {a: "DROP", who: "VE", on: [5, 5]},
            {a: "TRANSFER", who: "JA", to: "VE"},
            {a: "PICKUP", who: "BL", on: [3, 6]},
            {a: "DROP", who: "VI", on: [6, 5]},
            {a: "TRANSFER", who: "VE", to: "JA"},
            {a: "DROP", who: "BL", on: [3, 6]},
            {a: "DROP", who: "OR", on: [7, 6]},
            {a: "DROP", who: "JA", on: [6, 7]},
            {a: "PICKUP", who: "BL", on: [3, 6]},
            {a: "PICKUP", who: "OR", on: [7, 6]},
            {a: "MOVE", who: "RO", to: [8, 6]},
            {a: "DROP", who: "BL", on: [3, 6]},
            {a: "PICKUP", who: "JA", on: [6, 5]},
            {a: "TRANSFER", who: "JA", to: "VE"},
            {a: "PICKUP", who: "BL", on: [3, 6]},
            {a: "DROP", who: "RO", on: [9, 6]},
            {a: "MOVE", who: "RO", to: [7, 6]},
            {a: "DROP", who: "BL", on: [3, 6]},
            {a: "PICKUP", who: "JA", on: [6, 7]},
            {a: "MAGIC", island: "TABLE", pivot: [6, 6], turns: 1, direction: -1},
            {a: "TRANSFER", who: "JA", to: "RO"},
            {a: "MOVE", who: "RO", to: [6, 8]},
            {a: "DROP", who: "RO", on: [6, 9]},
            {a: "TRANSFER", who: "VE", to: "JA"},
            {a: "DROP", who: "JA", on: [5, 6]},
            {a: "MOVE", who: "RO", to: [6, 9]},
            {a: "MOVE", who: "BL", to: [3, 6]},
            {a: "PICKUP", who: "VE", on: [5, 5]},
            {a: "MOVE", who: "VI", to: [6, 3]},
            {a: "DROP", who: "VE", on: [6, 4]},
            {a: "PICKUP", who: "JA", on: [5, 6]},
            {a: "TRANSFER", who: "JA", to: "VE"},
            {a: "MOVE", who: "JA", to: [7, 6]},
            {a: "DROP", who: "VE", on: [5, 5]},
            {a: "PICKUP", who: "VI", on: [6, 4]},
            {a: "MOVE", who: "JA", to: [8, 6]},
            {a: "MOVE", who: "VE", to: [5, 5]},
            {a: "MOVE", who: "JA", to: [9, 6]}
          ]
        },
        /* -----------------------------------------------------------------
           LE TRÉSOR ÉPARPILLÉ — Acte VII, les six couleurs.
           Quatre couronnes reposent sur le Coffre, une croix au milieu du vide ;
           les deux autres sont sur les mauvaises têtes. L'anneau qui relie les trônes
           est brisé en quatre endroits : il faut tourner le Coffre, lancer, passer
           et se relayer, chaque carte comptée.

           Meilleure solution connue : 48 cartes, trouvée par une recherche guidée hors moteur puis rejouée ici par l'oracle. Le plateau dépasse toute recherche exhaustive : rien ne prouve qu'on ne fait pas mieux. La main est EXACTEMENT celle de cette solution. */
        {
          id: "p35-tresor-eparpille",
          acte: "VII",
          principe: "MESURE",
          verite: "Une couronne lancée arrive avant celui qui la porte.",
          title: "Le trésor éparpillé",
          tagline: "Quatre couronnes au milieu du gouffre, deux sur les mauvaises têtes, et l'anneau est brisé.",
          brief: "Assieds chaque Gardien sur le trône de sa couleur, sa propre couronne en tête.",
          board: 13,
          sanctuary: false,
          focus: [6, 6],
          villages: {},
          islands: [
            [[3, 3]],
            [[3, 4]],
            [[3, 6]],
            [[3, 7]],
            [[3, 8]],
            [[3, 9]],
            [[4, 3]],
            [[4, 9]],
            [[5, 3]],
            [[6, 3]],
            [[6, 9]],
            [[7, 9]],
            [[8, 3]],
            [[8, 9]],
            [[9, 3]],
            [[9, 4]],
            [[9, 5]],
            [[9, 6]],
            [[9, 8]],
            [[9, 9]],
            {key: "COFFRE", cells: [[5, 6], [6, 5], [6, 6], [6, 7], [7, 6]]},
            {key: "PONT", cells: [[10, 5], [10, 6], [10, 7]]}
          ],
          guardians: [
            {key: "BL", couleur: 1, r: 9, c: 6},
            {key: "RO", couleur: 2, r: 3, c: 6},
            {key: "JA", couleur: 3, r: 6, c: 3},
            {key: "VI", couleur: 4, r: 6, c: 9},
            {key: "VE", couleur: 5, r: 6, c: 6, crown: 6},
            {key: "OR", couleur: 6, r: 10, c: 6, crown: 5}
          ],
          crowns: [{r: 5, c: 6, slot: 1}, {r: 6, c: 7, slot: 2}, {r: 7, c: 6, slot: 3}, {r: 6, c: 5, slot: 4}],
          hand: {MOVE: 40, PUSH: 4, MAGIC: 4},
          par: 48,
          goal: {type: "couleursAuTrone", trones: {1: [3, 8], 2: [9, 4], 3: [4, 9], 4: [8, 3], 5: [3, 3], 6: [9, 9]}},
          winTitle: "Le trésor est rendu",
          winLine: "Six couronnes éparpillées, six têtes, six trônes.",
          failLine: "Un Gardien n'avait pas sa couronne, ou pas son trône.",
          solution: [
            {a: "TRANSFER", who: "OR", to: "BL"},
            {a: "MOVE", who: "VI", to: [7, 9]},
            {a: "MAGIC", island: "COFFRE", pivot: [6, 7], turns: 1, direction: -1},
            {a: "PICKUP", who: "VI", on: [7, 8]},
            {a: "DROP", who: "VI", on: [6, 9]},
            {a: "DROP", who: "VE", on: [7, 8]},
            {a: "PICKUP", who: "VE", on: [8, 7]},
            {a: "MOVE", who: "VI", to: [7, 8]},
            {a: "DROP", who: "VI", on: [7, 9]},
            {a: "TRANSFER", who: "VE", to: "VI"},
            {a: "MAGIC", island: "COFFRE", pivot: [7, 6], turns: 2, direction: 1},
            {a: "PUSH", who: "VE", on: [8, 5], force: 1},
            {a: "MOVE", who: "BL", to: [8, 5]},
            {a: "TRANSFER", who: "BL", to: "VE"},
            {a: "MOVE", who: "VI", to: [8, 3]},
            {a: "MAGIC", island: "COFFRE", pivot: [6, 5], turns: 2, direction: 1},
            {a: "MOVE", who: "JA", to: [5, 3]},
            {a: "PICKUP", who: "JA", on: [5, 4]},
            {a: "MOVE", who: "VE", to: [5, 4]},
            {a: "MOVE", who: "VE", to: [4, 3]},
            {a: "PUSH", who: "JA", on: [4, 3], force: 1},
            {a: "MOVE", who: "JA", to: [5, 4]},
            {a: "DROP", who: "JA", on: [5, 5]},
            {a: "MAGIC", island: "COFFRE", pivot: [5, 6], turns: 2, direction: 1},
            {a: "MOVE", who: "BL", to: [5, 7]},
            {a: "MOVE", who: "JA", to: [6, 9]},
            {a: "MOVE", who: "BL", to: [4, 7]},
            {a: "MOVE", who: "BL", to: [3, 7]},
            {a: "PUSH", who: "RO", on: [3, 7], force: 1},
            {a: "PUSH", who: "JA", on: [7, 9], force: 1},
            {a: "MOVE", who: "OR", to: [10, 7]},
            {a: "MOVE", who: "JA", to: [5, 8]},
            {a: "MOVE", who: "JA", to: [4, 9]},
            {a: "MOVE", who: "RO", to: [4, 7]},
            {a: "MOVE", who: "RO", to: [5, 8]},
            {a: "MOVE", who: "RO", to: [6, 9]},
            {a: "MOVE", who: "RO", to: [7, 9]},
            {a: "MOVE", who: "RO", to: [8, 9]},
            {a: "MOVE", who: "OR", to: [9, 8]},
            {a: "DROP", who: "RO", on: [9, 9]},
            {a: "MOVE", who: "OR", to: [9, 9]},
            {a: "MOVE", who: "RO", to: [9, 8]},
            {a: "MOVE", who: "RO", to: [10, 7]},
            {a: "MOVE", who: "RO", to: [10, 6]},
            {a: "MOVE", who: "RO", to: [9, 5]},
            {a: "MOVE", who: "RO", to: [9, 4]}
          ]
        },
        /* -----------------------------------------------------------------
           LES USURPATEURS — Acte VII, les six couleurs.
           Six rivaux occupent les six trônes et portent les six couronnes. On les
           dépouille d'un voisinage (le vol ne coûte rien), on les pousse dans le vide,
           puis les couronnes doivent encore changer de mains pour que chaque couleur
           retrouve la sienne. L'Arène, au centre, tourne et roule pour raccourcir les trajets.

           Meilleure solution connue : 56 cartes, trouvée par une recherche guidée hors moteur puis rejouée ici par l'oracle. Le plateau dépasse toute recherche exhaustive : rien ne prouve qu'on ne fait pas mieux. La main est EXACTEMENT celle de cette solution. */
        {
          id: "p36-usurpateurs",
          acte: "VII",
          principe: "TRACE",
          verite: "Un trône se reprend comme une couronne : par le voisin.",
          title: "Les usurpateurs",
          tagline: "Six rivaux sur six trônes, chacun avec une couronne qui n'est pas la sienne.",
          brief: "Reprends les six couronnes, chasse les usurpateurs, et assieds chacun sur le trône de sa couleur.",
          board: 13,
          sanctuary: false,
          focus: [6, 6],
          villages: {},
          islands: [
            [[3, 6]],
            [[4, 6]],
            [[6, 7]],
            [[6, 8]],
            [[6, 9]],
            [[7, 6]],
            [[8, 6]],
            [[9, 6]],
            [[6, 4]],
            [[6, 3]],
            [[3, 9]],
            [[4, 8]],
            [[5, 7]],
            [[9, 3]],
            [[8, 4]],
            [[7, 5]],
            [[2, 6]],
            [[6, 10]],
            [[10, 6]],
            [[6, 2]],
            [[2, 9]],
            [[10, 3]],
            {key: "ARENE", cells: [[5, 5], [5, 6], [6, 5], [6, 6]]}
          ],
          guardians: [
            {key: "BL", couleur: 1, r: 5, c: 5},
            {key: "RO", couleur: 2, r: 5, c: 6},
            {key: "JA", couleur: 3, r: 6, c: 5},
            {key: "VI", couleur: 4, r: 6, c: 6},
            {key: "VE", couleur: 5, r: 4, c: 8},
            {key: "OR", couleur: 6, r: 8, c: 4},
            {key: "U1", p: 1, r: 2, c: 6, crown: 3},
            {key: "U2", p: 1, r: 6, c: 10, crown: 6},
            {key: "U3", p: 1, r: 10, c: 6, crown: 5},
            {key: "U4", p: 1, r: 6, c: 2, crown: 2},
            {key: "U5", p: 1, r: 2, c: 9, crown: 4},
            {key: "U6", p: 1, r: 10, c: 3, crown: 1}
          ],
          hand: {MOVE: 40, PUSH: 16, MAGIC: 0},
          par: 56,
          goal: {type: "couleursAuTrone", trones: {1: [2, 6], 2: [6, 10], 3: [10, 6], 4: [6, 2], 5: [2, 9], 6: [10, 3]}},
          winTitle: "Les trônes sont rendus",
          winLine: "Six usurpateurs dans le vide, six couleurs chez elles.",
          failLine: "Un trône est encore mal tenu.",
          solution: [
            {a: "PUSH", who: "BL", on: [6, 5], force: 1},
            {a: "MOVE", who: "JA", to: [7, 6]},
            {a: "PUSH", who: "RO", on: [6, 6], force: 1},
            {a: "PUSH", who: "VI", on: [8, 6], force: 1},
            {a: "TRANSFER", who: "U3", to: "JA"},
            {a: "DROP", who: "JA", on: [8, 6]},
            {a: "PICKUP", who: "VI", on: [8, 6]},
            {a: "DROP", who: "VI", on: [6, 6]},
            {a: "PICKUP", who: "RO", on: [6, 6]},
            {a: "DROP", who: "RO", on: [5, 7]},
            {a: "MOVE", who: "BL", to: [4, 6]},
            {a: "PUSH", who: "RO", on: [4, 6], force: 1},
            {a: "TRANSFER", who: "U1", to: "BL"},
            {a: "DROP", who: "BL", on: [4, 6]},
            {a: "PICKUP", who: "RO", on: [4, 6]},
            {a: "DROP", who: "RO", on: [6, 6]},
            {a: "PUSH", who: "JA", on: [10, 6], force: 1},
            {a: "PICKUP", who: "VI", on: [6, 6]},
            {a: "DROP", who: "VI", on: [8, 6]},
            {a: "MOVE", who: "OR", to: [9, 3]},
            {a: "TRANSFER", who: "U6", to: "OR"},
            {a: "MOVE", who: "OR", to: [8, 4]},
            {a: "PICKUP", who: "JA", on: [8, 6]},
            {a: "MOVE", who: "OR", to: [7, 5]},
            {a: "TRANSFER", who: "OR", to: "VI"},
            {a: "MOVE", who: "VI", to: [6, 6]},
            {a: "TRANSFER", who: "VI", to: "RO"},
            {a: "MOVE", who: "JA", to: [10, 6]},
            {a: "DROP", who: "RO", on: [4, 6]},
            {a: "MOVE", who: "RO", to: [5, 7]},
            {a: "DROP", who: "RO", on: [5, 6]},
            {a: "PUSH", who: "VI", on: [5, 6], force: 1},
            {a: "PICKUP", who: "BL", on: [3, 6]},
            {a: "MOVE", who: "RO", to: [6, 7]},
            {a: "PUSH", who: "VI", on: [6, 7], force: 2},
            {a: "TRANSFER", who: "U2", to: "RO"},
            {a: "MOVE", who: "RO", to: [6, 8]},
            {a: "DROP", who: "RO", on: [6, 7]},
            {a: "PUSH", who: "RO", on: [6, 7], force: 2},
            {a: "PICKUP", who: "OR", on: [6, 5]},
            {a: "MOVE", who: "VI", to: [6, 3]},
            {a: "TRANSFER", who: "U4", to: "VI"},
            {a: "MOVE", who: "VI", to: [6, 4]},
            {a: "MOVE", who: "VI", to: [6, 5]},
            {a: "MOVE", who: "VI", to: [6, 6]},
            {a: "DROP", who: "VI", on: [6, 7]},
            {a: "MOVE", who: "OR", to: [8, 4]},
            {a: "PICKUP", who: "RO", on: [6, 7]},
            {a: "MOVE", who: "VE", to: [3, 9]},
            {a: "TRANSFER", who: "U5", to: "VE"},
            {a: "MOVE", who: "VE", to: [4, 8]},
            {a: "MOVE", who: "VE", to: [5, 7]},
            {a: "DROP", who: "VE", on: [6, 7]},
            {a: "PUSH", who: "RO", on: [6, 7], force: 2},
            {a: "PICKUP", who: "VI", on: [6, 5]},
            {a: "MOVE", who: "RO", to: [6, 9]},
            {a: "PUSH", who: "RO", on: [6, 10], force: 1},
            {a: "DROP", who: "RO", on: [6, 10]},
            {a: "MOVE", who: "OR", to: [9, 3]},
            {a: "PUSH", who: "OR", on: [10, 3], force: 1},
            {a: "DROP", who: "OR", on: [10, 3]},
            {a: "MOVE", who: "VE", to: [5, 6]},
            {a: "PICKUP", who: "VE", on: [4, 6]},
            {a: "MOVE", who: "VI", to: [6, 3]},
            {a: "MOVE", who: "VE", to: [5, 7]},
            {a: "MOVE", who: "VE", to: [4, 8]},
            {a: "PUSH", who: "VI", on: [6, 2], force: 1},
            {a: "DROP", who: "VI", on: [6, 2]},
            {a: "MOVE", who: "VE", to: [3, 9]},
            {a: "PUSH", who: "VE", on: [2, 9], force: 1},
            {a: "MOVE", who: "VE", to: [2, 9]},
            {a: "MOVE", who: "RO", to: [6, 10]},
            {a: "MOVE", who: "VI", to: [6, 2]},
            {a: "MOVE", who: "OR", to: [10, 3]}
          ]
        },
        /* =================================================================
           ACTE VIII — LES TRÔNES DISPERSÉS

           Les six couleurs sur un archipel troué qui couvre tout le plateau :
           trônes et couronnes partout, et deux îles à poser dans le même tour
           (placement.plusieursParTour). Les deux poses sont gratuites mais
           comptées ; la main reste exactement celle de la meilleure solution
           connue.
           ================================================================= */

        /* -----------------------------------------------------------------
           LES COINS DU VIDE — Acte VIII, les trônes dispersés.
           Un archipel troué couvre tout le plateau. Deux trônes, au nord-ouest et
           au sud-est, sont séparés de la terre par le vide : le Virage et la
           Passerelle, posés dans le même tour, sont les deux seuls ponts posables.
           Huit magies, deux rivaux dont un porteur.

           Meilleure solution connue : 47 cartes, trouvée par une recherche guidée hors moteur puis rejouée ici par l'oracle. Le plateau dépasse toute recherche exhaustive : rien ne prouve qu'on ne fait pas mieux. La main est EXACTEMENT celle de cette solution. */
        {
          id: "p37-coins-du-vide",
          acte: "VIII",
          principe: "MESURE",
          verite: "Un pont posé au bon moment vaut dix pas.",
          title: "Les coins du vide",
          tagline: "Deux trônes flottent au bord du gouffre. Tu as deux îles : pas une de plus.",
          brief: "Assieds chaque Gardien sur le trône de sa couleur, sa propre couronne en tête.",
          board: 13,
          sanctuary: false,
          focus: [6, 6],
          villages: {},
          placement: {formes: {line3: 1, l3: 1}, plusieursParTour: true},
          islands: [
            [[0, 0]],
            [[2, 12]],
            [[6, 6]],
            [[9, 0]],
            [[12, 4]],
            [[12, 12]],
            {key: "A", cells: [[0, 4], [0, 5], [0, 6], [1, 5]]},
            {key: "B", cells: [[0, 8], [0, 9], [1, 8], [1, 9]]},
            {key: "C", cells: [[0, 10], [0, 11], [0, 12]]},
            {key: "D", cells: [[1, 4], [2, 4], [2, 5]]},
            {key: "E", cells: [[1, 7], [2, 6], [2, 7], [3, 7]]},
            {key: "F", cells: [[1, 11], [2, 10], [2, 11], [3, 11]]},
            [[1, 12]],
            {key: "H", cells: [[2, 9], [3, 9], [4, 9]]},
            {key: "I", cells: [[3, 0], [3, 1], [4, 1]]},
            {key: "J", cells: [[3, 2], [3, 3], [3, 4]]},
            {key: "K", cells: [[3, 6], [4, 5], [4, 6]]},
            {key: "L", cells: [[3, 8], [4, 8], [5, 8]]},
            {key: "M", cells: [[3, 12], [4, 12], [5, 12]]},
            {key: "N", cells: [[4, 0], [5, 0], [5, 1]]},
            {key: "O", cells: [[4, 3], [5, 2], [5, 3]]},
            [[4, 4]],
            {key: "Q", cells: [[4, 10], [4, 11], [5, 10], [5, 11]]},
            {key: "R", cells: [[5, 5], [6, 4], [6, 5], [7, 5]]},
            {key: "S", cells: [[5, 6], [5, 7], [6, 7], [6, 8]]},
            {key: "T", cells: [[6, 0], [7, 0], [7, 1]]},
            {key: "U", cells: [[6, 2], [6, 3], [7, 2]]},
            {key: "V", cells: [[6, 9], [7, 9], [8, 9]]},
            {key: "W", cells: [[6, 10], [7, 10], [7, 11], [8, 10]]},
            {key: "X", cells: [[6, 12], [7, 12], [8, 12]]},
            {key: "Y", cells: [[7, 4], [8, 3], [8, 4], [8, 5], [9, 4]]},
            {key: "Z", cells: [[7, 6], [7, 7], [8, 7]]},
            {key: "A1", cells: [[8, 0], [8, 1], [8, 2], [9, 1]]},
            {key: "B1", cells: [[8, 8], [9, 7], [9, 8], [9, 9]]},
            [[8, 11]],
            {key: "D1", cells: [[9, 3], [10, 2], [10, 3], [10, 4]]},
            {key: "E1", cells: [[9, 6], [10, 5], [10, 6]]},
            {key: "F1", cells: [[10, 0], [10, 1], [11, 0], [11, 1]]},
            {key: "G1", cells: [[10, 7], [11, 6], [11, 7], [12, 7]]},
            {key: "H1", cells: [[11, 3], [11, 4], [12, 3]]},
            {key: "I1", cells: [[11, 5], [12, 5], [12, 6]]},
            {key: "J1", cells: [[12, 0], [12, 1], [12, 2]]}
          ],
          guardians: [
            {key: "BL", couleur: 1, r: 4, c: 6},
            {key: "RO", couleur: 2, r: 5, c: 12},
            {key: "JA", couleur: 3, r: 11, c: 3},
            {key: "VI", couleur: 4, r: 9, c: 1},
            {key: "VE", couleur: 5, r: 9, c: 8},
            {key: "OR", couleur: 6, r: 12, c: 6},
            {key: "U1", p: 1, r: 5, c: 8, crown: 5},
            {key: "U2", p: 1, r: 11, c: 7, crown: 1},
            {key: "U3", p: 1, r: 8, c: 7}
          ],
          crowns: [{r: 7, c: 10, slot: 2}, {r: 8, c: 4, slot: 3}, {r: 9, c: 3, slot: 4}, {r: 12, c: 7, slot: 6}],
          hand: {MOVE: 37, PUSH: 2, MAGIC: 8},
          par: 47,
          goal: {type: "couleursAuTrone", trones: {1: [0, 0], 2: [2, 12], 3: [6, 6], 4: [9, 0], 5: [12, 4], 6: [12, 12]}},
          winTitle: "Les six trônes sont occupés",
          winLine: "Deux îles posées, et le vide n'avait plus de coins.",
          failLine: "Il te manque une carte : un pont mal placé, ou un pas de trop.",
          solution: [
            {a: "POSE", forme: "line3", cells: [[0, 1], [1, 1], [2, 1]], ile: "POSEE1"},
            {a: "POSE", forme: "l3", cells: [[10, 10], [10, 11], [11, 11]], ile: "POSEE2"},
            {a: "MOVE", who: "OR", to: [11, 6]},
            {a: "TRANSFER", who: "U2", to: "OR"},
            {a: "MOVE", who: "JA", to: [11, 4]},
            {a: "DROP", who: "OR", on: [11, 5]},
            {a: "PICKUP", who: "JA", on: [11, 5]},
            {a: "MOVE", who: "JA", to: [10, 4]},
            {a: "MOVE", who: "JA", to: [9, 4]},
            {a: "MAGIC", island: "Y", pivot: [8, 4], turns: 2, direction: 1},
            {a: "DROP", who: "JA", on: [6, 4]},
            {a: "PICKUP", who: "JA", on: [8, 4]},
            {a: "MOVE", who: "BL", to: [4, 5]},
            {a: "MOVE", who: "JA", to: [6, 5]},
            {a: "DROP", who: "JA", on: [5, 5]},
            {a: "PICKUP", who: "JA", on: [6, 4]},
            {a: "PICKUP", who: "BL", on: [5, 5]},
            {a: "DROP", who: "BL", on: [4, 6]},
            {a: "DROP", who: "JA", on: [5, 5]},
            {a: "PICKUP", who: "BL", on: [5, 5]},
            {a: "MOVE", who: "BL", to: [3, 4]},
            {a: "MAGIC", island: "J", pivot: [3, 2], turns: 1, direction: -1},
            {a: "DROP", who: "BL", on: [1, 1]},
            {a: "MAGIC", island: "G1", pivot: [11, 7], turns: 1, direction: 1},
            {a: "MAGIC", island: "G1", pivot: [11, 8], turns: 2, direction: 1},
            {a: "MAGIC", island: "X", pivot: [8, 12], turns: 2, direction: 1},
            {a: "MAGIC", island: "W", pivot: [7, 11], turns: 1, direction: 1},
            {a: "MOVE", who: "RO", to: [6, 12]},
            {a: "PICKUP", who: "RO", on: [6, 11]},
            {a: "MOVE", who: "RO", to: [5, 12]},
            {a: "MAGIC", island: "M", pivot: [4, 12], turns: 2, direction: 1},
            {a: "MOVE", who: "JA", to: [5, 6]},
            {a: "PICKUP", who: "JA", on: [4, 6]},
            {a: "MAGIC", island: "Z", pivot: [7, 7], turns: 1, direction: -1},
            {a: "DROP", who: "JA", on: [6, 6]},
            {a: "MOVE", who: "BL", to: [1, 1]},
            {a: "MOVE", who: "BL", to: [0, 0]},
            {a: "MOVE", who: "JA", to: [5, 7]},
            {a: "TRANSFER", who: "U1", to: "JA"},
            {a: "MOVE", who: "JA", to: [6, 7]},
            {a: "MOVE", who: "JA", to: [7, 7]},
            {a: "MOVE", who: "VE", to: [9, 7]},
            {a: "DROP", who: "JA", on: [8, 7]},
            {a: "MOVE", who: "VI", to: [9, 0]},
            {a: "PICKUP", who: "VE", on: [8, 7]},
            {a: "MOVE", who: "VE", to: [9, 6]},
            {a: "MOVE", who: "VE", to: [10, 5]},
            {a: "MOVE", who: "VE", to: [9, 4]},
            {a: "PUSH", who: "VE", on: [9, 3], force: 2},
            {a: "PICKUP", who: "VI", on: [9, 1]},
            {a: "MOVE", who: "OR", to: [11, 10]},
            {a: "DROP", who: "OR", on: [11, 11]},
            {a: "MOVE", who: "RO", to: [2, 12]},
            {a: "MOVE", who: "VE", to: [10, 4]},
            {a: "MOVE", who: "VE", to: [11, 4]},
            {a: "MOVE", who: "VE", to: [12, 4]},
            {a: "MOVE", who: "OR", to: [11, 11]},
            {a: "MOVE", who: "OR", to: [12, 12]},
            {a: "MOVE", who: "JA", to: [6, 6]}
          ]
        },
        /* -----------------------------------------------------------------
           LE LAC AUX TRÔNES — Acte VIII, les trônes dispersés.
           Un anneau de terre trouée entoure un lac. Deux trônes y flottent seuls :
           le Virage et le Carrefour, posés dans le même tour, doivent les relier
           à la rive ; les rotations rapprochent le reste. Trois rivaux, deux porteurs.

           Meilleure solution connue : 40 cartes, trouvée par une recherche guidée hors moteur puis rejouée ici par l'oracle. Le plateau dépasse toute recherche exhaustive : rien ne prouve qu'on ne fait pas mieux. La main est EXACTEMENT celle de cette solution. */
        {
          id: "p38-lac-aux-trones",
          acte: "VIII",
          principe: "TRACE",
          verite: "Au milieu du lac, on n'arrive qu'en apportant la rive.",
          title: "Le lac aux trônes",
          tagline: "Deux trônes au milieu de l'eau, quatre sur la rive, et les couronnes aux quatre coins.",
          brief: "Assieds chaque Gardien sur le trône de sa couleur, sa propre couronne en tête.",
          board: 13,
          sanctuary: false,
          focus: [6, 6],
          villages: {},
          placement: {formes: {l3: 1, t4: 1}, plusieursParTour: true},
          islands: [
            [[2, 12]],
            [[6, 1]],
            [[5, 5]],
            [[7, 8]],
            [[10, 0]],
            [[12, 11]],
            {key: "A", cells: [[0, 0], [0, 1], [0, 2]]},
            {key: "B", cells: [[0, 3], [1, 2], [1, 3], [2, 2]]},
            {key: "C", cells: [[0, 4], [1, 4], [1, 5], [2, 5]]},
            {key: "D", cells: [[0, 6], [1, 6], [2, 6]]},
            {key: "E", cells: [[0, 7], [0, 8], [0, 9]]},
            {key: "F", cells: [[0, 11], [0, 12], [1, 11], [1, 12]]},
            {key: "G", cells: [[1, 0], [2, 0], [2, 1], [3, 1]]},
            {key: "H", cells: [[1, 8], [2, 7], [2, 8]]},
            {key: "I", cells: [[1, 9], [1, 10], [2, 10]]},
            [[2, 4]],
            [[2, 11]],
            [[3, 0]],
            {key: "M", cells: [[3, 2], [4, 2], [5, 2]]},
            [[3, 3]],
            {key: "O", cells: [[3, 9], [3, 10], [4, 10], [4, 11]]},
            {key: "P", cells: [[3, 12], [4, 12], [5, 12]]},
            {key: "Q", cells: [[4, 1], [5, 0], [5, 1], [6, 0]]},
            {key: "R", cells: [[5, 10], [5, 11], [6, 11], [6, 12]]},
            {key: "S", cells: [[6, 2], [7, 1], [7, 2]]},
            {key: "T", cells: [[7, 0], [8, 0], [9, 0]]},
            {key: "U", cells: [[7, 11], [7, 12], [8, 12]]},
            {key: "V", cells: [[8, 1], [9, 1], [10, 1]]},
            {key: "W", cells: [[8, 10], [9, 9], [9, 10], [10, 9]]},
            {key: "X", cells: [[9, 2], [9, 3], [10, 3], [10, 4]]},
            {key: "Y", cells: [[9, 11], [9, 12], [10, 12]]},
            {key: "Z", cells: [[10, 5], [11, 5], [11, 6]]},
            {key: "A1", cells: [[10, 7], [10, 8], [11, 8], [11, 9]]},
            {key: "B1", cells: [[10, 11], [11, 11], [11, 12], [12, 12]]},
            {key: "C1", cells: [[11, 0], [11, 1], [12, 0]]},
            {key: "D1", cells: [[11, 2], [11, 3], [12, 2]]},
            {key: "E1", cells: [[11, 7], [12, 6], [12, 7]]},
            {key: "F1", cells: [[11, 10], [12, 9], [12, 10]]},
            {key: "G1", cells: [[12, 3], [12, 4], [12, 5]]}
          ],
          guardians: [
            {key: "BL", couleur: 1, r: 1, c: 8},
            {key: "RO", couleur: 2, r: 11, c: 10},
            {key: "JA", couleur: 3, r: 9, c: 0},
            {key: "VI", couleur: 4, r: 10, c: 7},
            {key: "VE", couleur: 5, r: 11, c: 1},
            {key: "OR", couleur: 6, r: 11, c: 6},
            {key: "U1", p: 1, r: 3, c: 1, crown: 2},
            {key: "U2", p: 1, r: 0, c: 6, crown: 5},
            {key: "U3", p: 1, r: 0, c: 3}
          ],
          crowns: [{r: 0, c: 11, slot: 1}, {r: 6, c: 2, slot: 3}, {r: 7, c: 11, slot: 4}, {r: 11, c: 5, slot: 6}],
          hand: {MOVE: 30, PUSH: 2, MAGIC: 8},
          par: 40,
          goal: {type: "couleursAuTrone", trones: {1: [2, 12], 2: [6, 1], 3: [5, 5], 4: [7, 8], 5: [10, 0], 6: [12, 11]}},
          winTitle: "Le lac est traversé",
          winLine: "Deux îles posées, six couronnes assises.",
          failLine: "Il te manque une carte : le lac a gardé un trône.",
          solution: [
            {a: "PICKUP", who: "OR", on: [11, 5]},
            {a: "DROP", who: "OR", on: [11, 7]},
            {a: "POSE", forme: "l3", cells: [[6, 6], [6, 7], [7, 6]], ile: "POSEE1"},
            {a: "POSE", forme: "t4", cells: [[7, 4], [8, 4], [8, 5], [9, 4]], ile: "POSEE2"},
            {a: "MAGIC", island: "D", pivot: [2, 6], turns: 2, direction: 1},
            {a: "MOVE", who: "OR", to: [11, 7]},
            {a: "MAGIC", island: "E1", pivot: [12, 7], turns: 1, direction: 1},
            {a: "MOVE", who: "RO", to: [11, 9]},
            {a: "DROP", who: "OR", on: [12, 9]},
            {a: "MAGIC", island: "A1", pivot: [10, 7], turns: 2, direction: 1},
            {a: "MOVE", who: "RO", to: [8, 5]},
            {a: "MAGIC", island: "POSEE2", pivot: [7, 4], turns: 2, direction: 1},
            {a: "PICKUP", who: "RO", on: [6, 2]},
            {a: "MAGIC", island: "POSEE2", pivot: [5, 4], turns: 2, direction: 1},
            {a: "DROP", who: "RO", on: [5, 5]},
            {a: "TRANSFER", who: "U2", to: "RO"},
            {a: "MAGIC", island: "POSEE2", pivot: [5, 4], turns: 2, direction: 1},
            {a: "MOVE", who: "RO", to: [6, 2]},
            {a: "MOVE", who: "RO", to: [6, 1]},
            {a: "MOVE", who: "JA", to: [8, 1]},
            {a: "DROP", who: "RO", on: [7, 1]},
            {a: "PICKUP", who: "JA", on: [7, 1]},
            {a: "MOVE", who: "VE", to: [10, 1]},
            {a: "DROP", who: "JA", on: [9, 1]},
            {a: "PICKUP", who: "VE", on: [9, 1]},
            {a: "MOVE", who: "VE", to: [10, 0]},
            {a: "MOVE", who: "BL", to: [1, 9]},
            {a: "MOVE", who: "BL", to: [1, 10]},
            {a: "MOVE", who: "BL", to: [1, 11]},
            {a: "PICKUP", who: "BL", on: [0, 11]},
            {a: "MOVE", who: "OR", to: [12, 9]},
            {a: "MOVE", who: "OR", to: [12, 10]},
            {a: "MOVE", who: "OR", to: [12, 11]},
            {a: "MAGIC", island: "W", pivot: [9, 9], turns: 2, direction: 1},
            {a: "MOVE", who: "BL", to: [2, 12]},
            {a: "MOVE", who: "VI", to: [9, 8]},
            {a: "MAGIC", island: "W", pivot: [8, 9], turns: 2, direction: 1},
            {a: "PICKUP", who: "VI", on: [7, 11]},
            {a: "MOVE", who: "VI", to: [7, 9]},
            {a: "DROP", who: "VI", on: [7, 8]},
            {a: "MOVE", who: "RO", to: [5, 1]},
            {a: "MOVE", who: "RO", to: [4, 1]},
            {a: "TRANSFER", who: "U1", to: "RO"},
            {a: "MOVE", who: "RO", to: [5, 1]},
            {a: "MOVE", who: "RO", to: [6, 1]},
            {a: "MOVE", who: "VI", to: [7, 8]},
            {a: "MOVE", who: "JA", to: [7, 1]},
            {a: "MOVE", who: "JA", to: [6, 2]},
            {a: "PUSH", who: "RO", on: [6, 2], force: 2},
            {a: "MOVE", who: "JA", to: [5, 5]}
          ]
        },
        /* -----------------------------------------------------------------
           LE DAMIER TROUÉ — Acte VIII, les trônes dispersés.
           Trous partout, îles de neuf formes (dominos et V en diagonale compris).
           Deux trônes au fond de poches vides, au nord et à l'ouest. Le Serpent et
           la Croix creuse se posent dans le même tour. Trois rivaux, deux porteurs.

           Meilleure solution connue : 49 cartes, trouvée par une recherche guidée hors moteur puis rejouée ici par l'oracle. Le plateau dépasse toute recherche exhaustive : rien ne prouve qu'on ne fait pas mieux. La main est EXACTEMENT celle de cette solution. */
        {
          id: "p39-damier-troue",
          acte: "VIII",
          principe: "CADENCE",
          verite: "Une île creuse se traverse en diagonale.",
          title: "Le damier troué",
          tagline: "Un plateau percé de partout. Le Serpent et la Croix creuse sont tes seuls raccourcis.",
          brief: "Assieds chaque Gardien sur le trône de sa couleur, sa propre couronne en tête.",
          board: 13,
          sanctuary: false,
          focus: [6, 6],
          villages: {},
          placement: {formes: {s4: 1, crossHollow: 1}, plusieursParTour: true},
          islands: [
            [[0, 7]],
            [[4, 12]],
            [[6, 0]],
            [[8, 1]],
            [[11, 4]],
            [[12, 12]],
            {key: "A", cells: [[0, 0], [1, 0], [2, 0]]},
            {key: "B", cells: [[0, 1], [1, 2]]},
            {key: "C", cells: [[0, 3], [0, 4], [1, 3]]},
            {key: "D", cells: [[0, 5], [1, 5], [2, 5]]},
            {key: "E", cells: [[0, 9], [1, 9], [2, 9]]},
            {key: "F", cells: [[0, 10], [0, 11], [1, 11]]},
            [[0, 12]],
            {key: "H", cells: [[1, 12], [2, 12], [3, 12]]},
            {key: "I", cells: [[2, 1], [3, 1], [3, 2]]},
            {key: "J", cells: [[2, 2], [3, 3]]},
            {key: "K", cells: [[2, 4], [3, 4], [4, 4]]},
            {key: "L", cells: [[2, 10], [3, 10], [4, 10]]},
            {key: "M", cells: [[3, 6], [4, 5], [4, 6], [5, 6]]},
            {key: "N", cells: [[3, 7], [3, 8], [3, 9]]},
            {key: "O", cells: [[3, 11], [4, 11], [5, 11]]},
            {key: "P", cells: [[4, 0], [4, 1], [5, 1]]},
            {key: "Q", cells: [[4, 3], [5, 2], [5, 3], [6, 2]]},
            {key: "R", cells: [[4, 8], [5, 7], [5, 9], [6, 8]]},
            {key: "S", cells: [[5, 0], [6, 1]]},
            {key: "T", cells: [[5, 5], [6, 4], [6, 5], [7, 4]]},
            {key: "U", cells: [[5, 8], [6, 9]]},
            {key: "V", cells: [[5, 12], [6, 11]]},
            {key: "W", cells: [[6, 6], [7, 6], [7, 7]]},
            {key: "X", cells: [[6, 10], [7, 10], [7, 11], [8, 10]]},
            {key: "Y", cells: [[7, 3], [8, 3], [9, 3]]},
            {key: "Z", cells: [[7, 8], [8, 9]]},
            {key: "A1", cells: [[7, 12], [8, 12], [9, 12]]},
            {key: "B1", cells: [[8, 4], [8, 5], [9, 5]]},
            {key: "C1", cells: [[8, 6], [9, 6], [9, 7], [10, 7]]},
            {key: "D1", cells: [[8, 8], [9, 8], [10, 8]]},
            {key: "E1", cells: [[9, 10], [10, 10], [11, 10]]},
            {key: "F1", cells: [[9, 11], [10, 12]]},
            {key: "G1", cells: [[10, 0], [10, 1], [10, 2]]},
            {key: "H1", cells: [[10, 3], [10, 4], [10, 5]]},
            {key: "I1", cells: [[10, 9], [11, 9], [12, 9]]},
            {key: "J1", cells: [[11, 0], [12, 0], [12, 1]]},
            {key: "K1", cells: [[11, 2], [11, 3], [12, 2]]},
            {key: "L1", cells: [[11, 5], [11, 6], [12, 5]]},
            {key: "M1", cells: [[11, 7], [12, 6], [12, 7], [12, 8]]},
            {key: "N1", cells: [[11, 11], [11, 12], [12, 11]]},
            [[12, 4]]
          ],
          guardians: [
            {key: "BL", couleur: 1, r: 3, c: 1},
            {key: "RO", couleur: 2, r: 2, c: 12},
            {key: "JA", couleur: 3, r: 5, c: 7},
            {key: "VI", couleur: 4, r: 4, c: 0},
            {key: "VE", couleur: 5, r: 10, c: 4},
            {key: "OR", couleur: 6, r: 11, c: 7},
            {key: "U1", p: 1, r: 12, c: 7, crown: 1},
            {key: "U2", p: 1, r: 7, c: 10, crown: 6},
            {key: "U3", p: 1, r: 5, c: 9}
          ],
          crowns: [{r: 4, c: 8, slot: 2}, {r: 6, c: 2, slot: 3}, {r: 2, c: 1, slot: 4}, {r: 8, c: 4, slot: 5}],
          hand: {MOVE: 37, PUSH: 4, MAGIC: 8},
          par: 49,
          goal: {type: "couleursAuTrone", trones: {1: [0, 7], 2: [4, 12], 3: [6, 0], 4: [8, 1], 5: [11, 4], 6: [12, 12]}},
          winTitle: "Le damier est rempli",
          winLine: "Six couleurs, six trônes, pas une carte de reste.",
          failLine: "Il te manque une carte : un trou de trop sur ton chemin.",
          solution: [
            {a: "TRANSFER", who: "U1", to: "OR"},
            {a: "PICKUP", who: "BL", on: [2, 1]},
            {a: "DROP", who: "BL", on: [4, 1]},
            {a: "PICKUP", who: "VI", on: [4, 1]},
            {a: "POSE", forme: "s4", cells: [[1, 7], [1, 8], [2, 6], [2, 7]], ile: "POSEE1"},
            {a: "POSE", forme: "crossHollow", cells: [[7, 1], [8, 0], [8, 2], [9, 1]], ile: "POSEE2"},
            {a: "MOVE", who: "VI", to: [5, 0]},
            {a: "MAGIC", island: "S", pivot: [6, 1], turns: 2, direction: 1},
            {a: "DROP", who: "VI", on: [7, 1]},
            {a: "PICKUP", who: "VI", on: [6, 2]},
            {a: "MOVE", who: "OR", to: [10, 7]},
            {a: "DROP", who: "OR", on: [9, 7]},
            {a: "MAGIC", island: "S", pivot: [6, 1], turns: 1, direction: 1},
            {a: "MAGIC", island: "Z", pivot: [7, 8], turns: 1, direction: 1},
            {a: "DROP", who: "VI", on: [6, 0]},
            {a: "PUSH", who: "OR", on: [9, 7], force: 1},
            {a: "MAGIC", island: "Z", pivot: [7, 8], turns: 1, direction: 1},
            {a: "PICKUP", who: "JA", on: [6, 7]},
            {a: "MAGIC", island: "K1", pivot: [11, 2], turns: 1, direction: 1},
            {a: "MAGIC", island: "H1", pivot: [10, 3], turns: 1, direction: 1},
            {a: "MAGIC", island: "B1", pivot: [9, 5], turns: 1, direction: -1},
            {a: "PICKUP", who: "VI", on: [7, 1]},
            {a: "MOVE", who: "VE", to: [11, 4]},
            {a: "PICKUP", who: "VE", on: [10, 4]},
            {a: "MOVE", who: "RO", to: [3, 12]},
            {a: "MOVE", who: "VI", to: [8, 1]},
            {a: "MAGIC", island: "M", pivot: [4, 6], turns: 1, direction: 1},
            {a: "MOVE", who: "JA", to: [4, 7]},
            {a: "PUSH", who: "JA", on: [4, 8], force: 3},
            {a: "MOVE", who: "RO", to: [4, 12]},
            {a: "PICKUP", who: "RO", on: [4, 11]},
            {a: "MOVE", who: "BL", to: [3, 2]},
            {a: "MOVE", who: "BL", to: [3, 3]},
            {a: "MOVE", who: "BL", to: [3, 4]},
            {a: "MOVE", who: "BL", to: [2, 5]},
            {a: "MOVE", who: "BL", to: [2, 6]},
            {a: "MOVE", who: "BL", to: [2, 7]},
            {a: "DROP", who: "JA", on: [3, 7]},
            {a: "PICKUP", who: "BL", on: [3, 7]},
            {a: "MOVE", who: "BL", to: [1, 7]},
            {a: "MOVE", who: "BL", to: [0, 7]},
            {a: "MOVE", who: "OR", to: [10, 8]},
            {a: "MOVE", who: "OR", to: [10, 9]},
            {a: "MOVE", who: "OR", to: [9, 10]},
            {a: "MOVE", who: "OR", to: [8, 10]},
            {a: "TRANSFER", who: "U2", to: "OR"},
            {a: "MOVE", who: "OR", to: [9, 10]},
            {a: "MOVE", who: "OR", to: [10, 10]},
            {a: "MOVE", who: "JA", to: [4, 6]},
            {a: "MOVE", who: "JA", to: [4, 5]},
            {a: "MOVE", who: "JA", to: [4, 4]},
            {a: "MOVE", who: "JA", to: [4, 3]},
            {a: "MOVE", who: "OR", to: [11, 11]},
            {a: "MOVE", who: "JA", to: [5, 2]},
            {a: "MOVE", who: "JA", to: [5, 1]},
            {a: "MOVE", who: "OR", to: [12, 12]},
            {a: "MOVE", who: "JA", to: [6, 0]}
          ]
        },
        /* =================================================================
           ACTE IX — LES BÂTISSEURS

           La pose d'île au cœur de l'énigme : trois îles posées dans le même
           tour, chacune invoque un Gardien. Une île posée se fait tourner,
           porte un voleur contre un rival, ou devient la piste où retombe une
           couronne lancée. Main exacte de la meilleure solution connue.
           ================================================================= */

        /* -----------------------------------------------------------------
           LE RADEAU — Acte IX, les bâtisseurs.
           Le porteur attend sur un rocher au sud-est, le village est au nord-ouest,
           et rien ne les relie. Trois îles se posent dans le même tour ; chacune
           invoque un Gardien, et une île posée tourne comme les autres : on voyage
           DESSUS, la couronne passant de main en main.

           Meilleure solution connue : 10 cartes, trouvée par une recherche guidée hors moteur puis rejouée ici par l'oracle. Le plateau dépasse toute recherche exhaustive : rien ne prouve qu'on ne fait pas mieux. La main est EXACTEMENT celle de cette solution. */
        {
          id: "p40-radeau",
          acte: "IX",
          principe: "TRACE",
          verite: "Une île posée sous tes pieds est aussi un bateau.",
          title: "Le radeau",
          tagline: "Ton porteur est seul au bout du monde. Trois îles à poser, et elles savent tourner.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 13,
          sanctuary: false,
          focus: [6, 6],
          villages: {0: [[0, 0]]},
          placement: {formes: {line3: 1, l3: 1, t4: 1}, plusieursParTour: true},
          islands: [
            [[0, 0]],
            [[0, 1]],
            [[1, 0]],
            [[12, 12]],
            {key: "A", cells: [[1, 1], [1, 2], [2, 1]]},
            {key: "B", cells: [[2, 6], [2, 7], [3, 6]]},
            {key: "C", cells: [[4, 3], [4, 4], [5, 3]]},
            {key: "D", cells: [[5, 8], [5, 9], [5, 10], [6, 10]]},
            {key: "E", cells: [[7, 1], [7, 2], [8, 2]]},
            {key: "F", cells: [[7, 5], [8, 5], [8, 6]]},
            {key: "G", cells: [[8, 11], [9, 11]]},
            {key: "H", cells: [[10, 8], [11, 8], [11, 9]]}
          ],
          guardians: [
            {key: "G", p: 0, r: 12, c: 12, crown: 1},
            {key: "R", p: 1, r: 5, c: 9}
          ],
          hand: {MOVE: 6, PUSH: 1, MAGIC: 3},
          par: 10,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "Le radeau a touché terre",
          winLine: "Trois îles posées, et l'océan a traversé pour toi.",
          failLine: "Il te manque une carte : une île posée au mauvais endroit.",
          solution: [
            {a: "POSE", forme: "line3", cells: [[9, 12], [10, 12], [11, 12]], spawn: [11, 12], key: "N1", ile: "POSEE1"},
            {a: "TRANSFER", who: "G", to: "N1"},
            {a: "MAGIC", island: "POSEE1", pivot: [9, 12], turns: 2, direction: 1},
            {a: "POSE", forme: "l3", cells: [[6, 11], [6, 12], [7, 11]], spawn: [6, 11], key: "N2", ile: "POSEE2"},
            {a: "MOVE", who: "N1", to: [6, 12]},
            {a: "TRANSFER", who: "N1", to: "N2"},
            {a: "PUSH", who: "N1", on: [6, 11], force: 1},
            {a: "MAGIC", island: "D", pivot: [5, 8], turns: 2, direction: 1},
            {a: "POSE", forme: "t4", cells: [[2, 5], [3, 4], [3, 5], [4, 5]], spawn: [2, 5], key: "N3", ile: "POSEE3"},
            {a: "MOVE", who: "N2", to: [4, 5]},
            {a: "MAGIC", island: "POSEE3", pivot: [2, 5], turns: 1, direction: 1},
            {a: "MOVE", who: "N2", to: [1, 2]},
            {a: "MOVE", who: "N2", to: [0, 1]}
          ]
        },
        /* -----------------------------------------------------------------
           LE LARCIN DES INVOQUÉS — Acte IX, les bâtisseurs.
           Le rival garde la couronne sur un rocher du sud-est. Un Gardien invoqué
           sur une île posée contre lui la prend gratuitement ; trois îles, trois
           rotations et un lancer la ramènent au nord-ouest.

           Meilleure solution connue : 13 cartes, trouvée par une recherche guidée hors moteur puis rejouée ici par l'oracle. Le plateau dépasse toute recherche exhaustive : rien ne prouve qu'on ne fait pas mieux. La main est EXACTEMENT celle de cette solution. */
        {
          id: "p41-larcin-des-invoques",
          acte: "IX",
          principe: "MESURE",
          verite: "Celui qu'on invoque à côté d'un voleur devient le voleur.",
          title: "Le larcin des invoqués",
          tagline: "Un rival tient ta couronne au bout de l'archipel. Fais apparaître quelqu'un à côté de lui.",
          brief: "Reprends la couronne et ramène-la jusqu'à ton village.",
          board: 13,
          sanctuary: false,
          focus: [6, 6],
          villages: {0: [[0, 0]]},
          placement: {formes: {line3: 1, l3: 1, square: 1}, plusieursParTour: true},
          islands: [
            [[0, 0]],
            [[0, 1]],
            [[1, 0]],
            [[12, 12]],
            {key: "A", cells: [[2, 2], [2, 3], [3, 2]]},
            {key: "B", cells: [[3, 8], [4, 7], [4, 8], [4, 9], [5, 8]]},
            {key: "C", cells: [[6, 0], [6, 1], [6, 2]]},
            {key: "D", cells: [[7, 6], [8, 5], [8, 6]]},
            {key: "E", cells: [[7, 11], [8, 10], [8, 11]]},
            {key: "F", cells: [[10, 1], [11, 1], [11, 2]]},
            {key: "G", cells: [[11, 10], [11, 11], [11, 12], [12, 11]]}
          ],
          guardians: [
            {key: "G", p: 0, r: 4, c: 8},
            {key: "R", p: 1, r: 12, c: 12, crown: 1}
          ],
          hand: {MOVE: 6, PUSH: 4, MAGIC: 3},
          par: 13,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "Le rival n'a rien vu venir",
          winLine: "Trois invoqués, une couronne reprise.",
          failLine: "Il te manque une carte : le larcin est arrivé trop tard.",
          solution: [
            {a: "POSE", forme: "l3", cells: [[9, 11], [9, 12], [10, 11]], spawn: [10, 11], key: "N1", ile: "POSEE1"},
            {a: "MOVE", who: "N1", to: [11, 12]},
            {a: "TRANSFER", who: "R", to: "N1"},
            {a: "MAGIC", island: "G", pivot: [11, 10], turns: 2, direction: 1},
            {a: "POSE", forme: "line3", cells: [[8, 8], [9, 8], [10, 8]], spawn: [8, 8], key: "N2", ile: "POSEE2"},
            {a: "MOVE", who: "N1", to: [10, 8]},
            {a: "MAGIC", island: "POSEE2", pivot: [8, 8], turns: 2, direction: 1},
            {a: "DROP", who: "N1", on: [5, 8]},
            {a: "MAGIC", island: "B", pivot: [3, 8], turns: 1, direction: 1},
            {a: "POSE", forme: "square", cells: [[2, 0], [2, 1], [3, 0], [3, 1]], spawn: [3, 1], key: "N3", ile: "POSEE3"},
            {a: "PUSH", who: "G", on: [3, 6], force: 4},
            {a: "PICKUP", who: "N3", on: [3, 2]},
            {a: "MOVE", who: "N3", to: [2, 1]},
            {a: "MOVE", who: "N3", to: [1, 0]}
          ]
        },
        /* -----------------------------------------------------------------
           L'ATTERRISSAGE — Acte IX, les bâtisseurs.
           La couronne est au sud, deux rivaux gardent le centre. Les îles posées
           tracent la route, puis la dernière, posée près du village, devient la
           piste où la couronne lancée retombe dans les mains d'un invoqué.

           Meilleure solution connue : 15 cartes, trouvée par une recherche guidée hors moteur puis rejouée ici par l'oracle. Le plateau dépasse toute recherche exhaustive : rien ne prouve qu'on ne fait pas mieux. La main est EXACTEMENT celle de cette solution. */
        {
          id: "p42-atterrissage",
          acte: "IX",
          principe: "CADENCE",
          verite: "Une couronne lancée s'arrête où tu as bâti.",
          title: "L'atterrissage",
          tagline: "La couronne volera loin. À toi de décider où elle tombera.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 13,
          sanctuary: false,
          focus: [6, 6],
          villages: {0: [[0, 0]]},
          placement: {formes: {line3: 2, l3: 1}, plusieursParTour: true},
          islands: [
            [[0, 0]],
            [[0, 1]],
            [[1, 0]],
            [[12, 12]],
            {key: "A", cells: [[0, 12], [1, 10], [1, 11], [1, 12]]},
            {key: "B", cells: [[2, 5], [3, 4], [3, 5], [3, 6]]},
            {key: "C", cells: [[4, 11], [5, 10], [5, 11]]},
            {key: "D", cells: [[5, 2], [6, 1], [6, 2]]},
            {key: "E", cells: [[7, 6], [7, 7], [7, 8], [8, 7]]},
            {key: "F", cells: [[9, 0], [9, 1], [10, 1]]},
            {key: "G", cells: [[10, 8], [11, 7], [11, 8], [12, 8]]}
          ],
          guardians: [
            {key: "G", p: 0, r: 5, c: 11},
            {key: "R", p: 1, r: 7, c: 7},
            {key: "S", p: 1, r: 3, c: 5}
          ],
          crowns: [{r: 12, c: 8}],
          hand: {MOVE: 10, PUSH: 4, MAGIC: 1},
          par: 15,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "Atterrissage parfait",
          winLine: "La couronne est tombée exactement où tu avais bâti.",
          failLine: "Il te manque une carte : la couronne est tombée trop court.",
          solution: [
            {a: "MAGIC", island: "G", pivot: [10, 8], turns: 1, direction: 1},
            {a: "POSE", forme: "l3", cells: [[8, 5], [8, 6], [9, 6]], spawn: [9, 6], key: "N1", ile: "POSEE1"},
            {a: "MOVE", who: "N1", to: [10, 6]},
            {a: "MOVE", who: "N1", to: [9, 6]},
            {a: "MOVE", who: "N1", to: [8, 5]},
            {a: "POSE", forme: "line3", cells: [[7, 3], [7, 4], [7, 5]], spawn: [7, 5], key: "N2", ile: "POSEE2"},
            {a: "MOVE", who: "N1", to: [7, 4]},
            {a: "MOVE", who: "N1", to: [7, 3]},
            {a: "POSE", forme: "line3", cells: [[1, 1], [1, 2], [1, 3]], spawn: [1, 1], key: "N3", ile: "POSEE3"},
            {a: "MOVE", who: "N1", to: [6, 2]},
            {a: "DROP", who: "N1", on: [5, 2]},
            {a: "PUSH", who: "N1", on: [5, 2], force: 4},
            {a: "PICKUP", who: "N3", on: [1, 2]},
            {a: "MOVE", who: "N3", to: [0, 1]}
          ]
        },
        /* =================================================================
           ACTE X — LES MURS ÉTOILÉS

           Les murs de murs.js entrent dans les énigmes (`def.murs`) : ils
           bloquent le pas, la poussée et la couronne lancée, se poussent
           (POUSSER_MUR, une carte Pousser par cran) et tournent à la Magie,
           seuls (`mode: "mur"`) ou avec leur île (`mode: "deux"`). Plateaux
           assez petits pour que le chercheur DU JEU prouve chaque optimum.
           ================================================================= */

        /* -----------------------------------------------------------------
           LE NID SCELLÉ — Acte X, les murs étoilés.
           Deux murs ferment le village, à l'est et au sud ; même la diagonale est
           coupée. Le porteur traverse l'archipel par deux rotations, puis fait
           glisser le mur de l'est d'un cran pour entrer.

           Optimum 8 PROUVÉ par le chercheur du jeu lui-même (ILYOS_PUZZLE.solve : recherche exhaustive par coût croissant, règles réelles des murs, 281 841 nœuds), puis rejoué ici par l'oracle. Sans les murs, 7 suffisent. */
        {
          id: "p43-nid-scelle",
          acte: "X",
          principe: "TRACE",
          verite: "Un mur qui ferme une porte peut aussi glisser.",
          title: "Le nid scellé",
          tagline: "Ton village est muré à l'est et au sud. Les murs ne s'ouvrent pas : ils se poussent.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 11,
          sanctuary: false,
          focus: [3, 3],
          villages: {0: [[0, 0]]},
          islands: [
            {key: "NID", cells: [[0, 0], [0, 1], [1, 0], [1, 1]]},
            {key: "B", cells: [[0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4]]},
            {key: "C", cells: [[2, 0], [3, 0], [4, 0], [2, 1], [3, 1], [4, 1]]},
            {key: "D", cells: [[2, 2], [2, 3], [3, 2], [3, 3]]},
            {key: "E", cells: [[2, 5], [3, 5], [4, 5], [4, 4], [4, 3]]},
            {key: "F", cells: [[5, 1], [6, 1], [6, 2], [6, 3]]},
            {key: "QUAI", cells: [[5, 6], [6, 6], [6, 5], [7, 6]]}
          ],
          guardians: [
            {key: "G", p: 0, r: 6, c: 6, crown: 1},
            {key: "R", p: 1, r: 3, c: 3}
          ],
          murs: [{key: "EST", o: "v", i: 0, j: 2, n: 2}, {key: "SUD", o: "h", i: 2, j: 0, n: 2}],
          hand: {MOVE: 5, PUSH: 1, MAGIC: 2},
          par: 8,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "Le nid est ouvert",
          winLine: "Un mur poussé d'un cran, et le village respire.",
          failLine: "Il te manque une carte : le mur est resté en place.",
          solution: [
            {a: "MAGIC", island: "QUAI", pivot: [5, 6], turns: 2, direction: 1},
            {a: "MOVE", who: "G", to: [4, 5]},
            {a: "MAGIC", island: "E", pivot: [2, 5], turns: 2, direction: 1},
            {a: "MOVE", who: "G", to: [0, 2]},
            {a: "POUSSER_MUR", who: "G", mur: "EST", force: 1},
            {a: "MOVE", who: "G", to: [0, 1]}
          ]
        },
        /* -----------------------------------------------------------------
           LES GARDE-FOUS — Acte X, les murs étoilés.
           Trois rivaux occupent les trois cases du village. Au nord et à l'ouest,
           deux murs longent le bord du plateau : pousser un rival vers le dehors
           ne fait plus rien, le mur le retient. Il faut faire tourner le village
           lui-même, rivaux compris, sans les murs.

           Optimum 7 PROUVÉ par le chercheur du jeu lui-même (recherche exhaustive par coût croissant, règles réelles des murs, 53 831 nœuds), puis rejoué ici par l'oracle. Sans les garde-fous, 4 suffisent : les murs coûtent trois cartes. */
        {
          id: "p44-garde-fous",
          acte: "X",
          principe: "CADENCE",
          verite: "Un garde-fou protège aussi tes ennemis.",
          title: "Les garde-fous",
          tagline: "Trois rivaux tiennent ton village, et deux murs les empêchent de tomber.",
          brief: "Chasse les rivaux du village et ramène-y la couronne.",
          board: 11,
          sanctuary: false,
          focus: [1, 1],
          villages: {0: [[0, 0]]},
          islands: [
            {key: "NID", cells: [[0, 0], [0, 1], [1, 0], [1, 1]]},
            {key: "QUAI", cells: [[0, 2], [1, 2], [2, 2], [2, 3], [2, 4]]}
          ],
          guardians: [
            {key: "G", p: 0, r: 2, c: 4, crown: 1},
            {key: "R1", p: 1, r: 0, c: 1},
            {key: "R2", p: 1, r: 1, c: 0},
            {key: "R3", p: 1, r: 0, c: 0}
          ],
          murs: [{key: "OUEST", o: "v", i: 0, j: 0, n: 2}, {key: "NORD", o: "h", i: 0, j: 0, n: 2}, {key: "SEUIL", o: "h", i: 2, j: 0, n: 2}],
          hand: {MOVE: 4, PUSH: 1, MAGIC: 2},
          par: 7,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "Les garde-fous n'ont servi à rien",
          winLine: "Le village a tourné, les rivaux avec.",
          failLine: "Il te manque une carte : un rival est resté contre son mur.",
          solution: [
            {a: "MAGIC", island: "QUAI", pivot: [2, 3], turns: 2, direction: 1},
            {a: "MAGIC", island: "NID", pivot: [1, 1], turns: 1, direction: 1},
            {a: "MOVE", who: "G", to: [0, 0]},
            {a: "PUSH", who: "G", on: [0, 1], force: 1}
          ]
        },
        /* -----------------------------------------------------------------
           LA PORTE TOURNANTE — Acte X, les murs étoilés.
           Le Couloir longe le village, fermé par la Barre. Une Magie sur le Couloir
           peut tourner l'île seule, le mur seul, ou les deux : seule la rotation
           des DEUX emporte le porteur au pied du village ET la Barre avec lui.

           Optimum 7 PROUVÉ par le chercheur du jeu lui-même (recherche exhaustive par coût croissant, règles réelles des murs, 409 299 nœuds), puis rejoué ici par l'oracle. Le piège : tourner l'île SANS son mur laisse la Barre en travers. */
        {
          id: "p45-porte-tournante",
          acte: "X",
          principe: "MESURE",
          verite: "Une porte tourne avec son gond.",
          title: "La porte tournante",
          tagline: "Le couloir mène au village, mais la Barre en ferme le bout. Fais tourner la porte entière.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 11,
          sanctuary: false,
          focus: [3, 3],
          villages: {0: [[0, 0]]},
          islands: [
            {key: "NID", cells: [[0, 0], [0, 1], [1, 0], [1, 1]]},
            {key: "COULOIR", cells: [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4], [2, 5], [2, 6]]},
            {key: "PORTE", cells: [[3, 5], [4, 5], [4, 4]]},
            {key: "TOUR", cells: [[0, 4], [0, 5], [1, 5]]},
            {key: "AILE", cells: [[4, 7], [5, 7], [5, 6], [6, 6]]},
            {key: "SOCLE", cells: [[7, 3], [7, 4], [8, 4]]}
          ],
          guardians: [
            {key: "G", p: 0, r: 6, c: 6, crown: 1}
          ],
          murs: [{key: "BARRE", o: "h", i: 2, j: 0, n: 2}, {key: "BATTANT", o: "h", i: 4, j: 4, n: 2}],
          hand: {MOVE: 5, PUSH: 0, MAGIC: 2},
          par: 7,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "La porte a tourné",
          winLine: "L'île et son mur ont tourné ensemble.",
          failLine: "Il te manque une carte : la Barre est restée en travers.",
          solution: [
            {a: "MAGIC", island: "AILE", pivot: [5, 7], turns: 1, direction: 1},
            {a: "MOVE", who: "G", to: [2, 5]},
            {a: "MAGIC", island: "COULOIR", pivot: [2, 3], turns: 2, direction: 1, mode: "deux"},
            {a: "MOVE", who: "G", to: [1, 0]}
          ]
        },
        /* -----------------------------------------------------------------
           LE BAC ET LA FRONDE — Acte XI, les leviers.
           Le porteur lâche la couronne et la pousse sur le Bac, qui pivote deux
           fois pour la livrer au second Gardien ; le Coude tourne, et le rival
           de la porte finit chassé.

           Optimum 8 PROUVÉ (109359 nœuds, recherche par coût croissant). */
        {
          id: "p46-bac-et-fronde",
          acte: "XI",
          principe: "TRACE",
          verite: "Un rival bien placé est un mur sur lequel on s'appuie.",
          title: "Le bac et la fronde",
          tagline: "Le rival garde la porte. Il ne la gardera pas longtemps.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 11,
          sanctuary: false,
          focus: [3, 3],
          villages: {0: [[0, 0]]},
          islands: [
            [[0, 1]],
            [[1, 0]],
            [[2, 4]],
            [[5, 2]],
            {key: "BAC", cells: [[6, 4], [6, 5], [6, 6]]},
            {key: "COUDE", cells: [[2, 1], [3, 1], [3, 2]]}
          ],
          guardians: [
            {key: "G", p: 0, r: 6, c: 6, crown: 1},
            {key: "H", p: 0, r: 3, c: 2},
            {key: "R", p: 1, r: 1, c: 0}
          ],
          hand: {MOVE: 3, PUSH: 2, MAGIC: 3},
          par: 8,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "La fronde a lâché",
          winLine: "Le bac a porté, le coude a lancé, la porte s'est ouverte.",
          failLine: "Un levier n'a pas encore servi.",
          solution: [
            {a: "DROP", who: "G", on: [6, 5]},
            {a: "PUSH", who: "G", on: [6, 5], force: 1},
            {a: "MAGIC", island: "BAC", pivot: [6, 4], turns: 1, direction: -1},
            {a: "MAGIC", island: "BAC", pivot: [4, 4], turns: 1, direction: 1},
            {a: "PICKUP", who: "H", on: [4, 2]},
            {a: "MAGIC", island: "COUDE", pivot: [2, 1], turns: 1, direction: -1},
            {a: "MOVE", who: "H", to: [0, 0]},
            {a: "PUSH", who: "H", on: [1, 0], force: 1}
          ]
        },
        /* -----------------------------------------------------------------
           LE GRAND ŒUVRE — Acte XI, toutes les mécaniques d'un seul tour.
           La Barre tourne pour ouvrir le chemin, le Crochet tourne deux fois
           pour fermer la brèche du nord ; le Gardien du sud traverse en
           diagonale, vole la couronne au rival, la lâche, et l'autre Gardien
           entre au village. Le Crochet tourne encore : la couronne, poussée de
           trois cases, traverse le vide jusqu'au pied du village, où elle est
           ramassée ; le rival qui tient la dernière case est chassé.

           Toute la main sert (16 cartes). Optimum 16 PROUVÉ hors moteur
           (recherche par coût croissant, 289 554 nœuds), solution unique ;
           conçu par montée de colline sur « magie + vol + passes + lancer ». */
        {
          id: "p47-grand-oeuvre",
          acte: "XI",
          principe: "TRACE",
          verite: "Chaque carte de la main a une seule place.",
          title: "Le grand œuvre",
          tagline: "Seize cartes, seize gestes. Aucun n'est de trop, aucun n'est évident.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 11,
          sanctuary: false,
          focus: [3, 3],
          villages: {0: [[0, 0]]},
          islands: [
            [[0, 1]],
            [[1, 0]],
            [[2, 0]],
            [[3, 1]],
            [[3, 2]],
            [[3, 3]],
            [[4, 4]],
            [[5, 5]],
            [[6, 6]],
            {key: "CROCHET", cells: [[1, 3], [1, 4], [0, 4]]},
            {key: "BARRE", cells: [[2, 4], [2, 5], [2, 6]]}
          ],
          guardians: [
            {key: "G", p: 0, r: 6, c: 6},
            {key: "H", p: 0, r: 1, c: 0},
            {key: "R", p: 1, r: 4, c: 4, crown: 1},
            {key: "T", p: 1, r: 2, c: 5},
            {key: "S", p: 1, r: 0, c: 1}
          ],
          hand: {MOVE: 8, PUSH: 4, MAGIC: 4},
          par: 16,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "Le grand œuvre est accompli",
          winLine: "Deux îles, un vol, un lancer par-dessus le vide : pas une carte de trop.",
          failLine: "Il restait une carte, ou il en manquait une.",
          solution: [
            {a: "MAGIC", island: "BARRE", pivot: [2, 6], turns: 1, direction: -1},
            {a: "MAGIC", island: "CROCHET", pivot: [1, 4], turns: 1, direction: -1},
            {a: "MAGIC", island: "CROCHET", pivot: [2, 4], turns: 2, direction: 1},
            {a: "MOVE", who: "G", to: [5, 5]},
            {a: "MOVE", who: "G", to: [4, 6]},
            {a: "MOVE", who: "G", to: [3, 5]},
            {a: "MOVE", who: "G", to: [3, 4]},
            {a: "TRANSFER", who: "R", to: "G"},
            {a: "DROP", who: "G", on: [3, 5]},
            {a: "MOVE", who: "H", to: [0, 0]},
            {a: "MAGIC", island: "CROCHET", pivot: [2, 4], turns: 2, direction: 1},
            {a: "PUSH", who: "G", on: [1, 3], force: 3},
            {a: "PICKUP", who: "H", on: [1, 0]},
            {a: "PUSH", who: "H", on: [0, 1], force: 1}
          ]
        },
        /* -----------------------------------------------------------------
           L'ARCHIPEL DES SEPT FORMES — Acte XI, toutes les mécaniques.
           Sept îles de sept formes (barre, serpent, domino, équerre, T, carré,
           croix), une couronne tenue par un rival au cœur d'une forteresse,
           deux rivaux sur la porte du village, et six Gardiens : l'armée est
           pleine, la pose d'île ne fait donc naître PERSONNE, elle ne sert que
           de pont (deux cartes).

           Deux routes connues. Sans pont, le chevalier du sud-est traverse
           tout l'archipel (29 cartes, toute la main). Avec le pont posé au
           pied de la forteresse, le Gardien oublié du sud vole la couronne, la
           lance par-dessus le vide jusqu'au Domino qui tourne, et la Barre la
           ramène au village : 19 cartes, meilleure connue (recherche en
           faisceau, plateau trop grand pour une preuve exhaustive). */
        {
          id: "p48-sept-formes",
          acte: "XI",
          principe: "TRACE",
          verite: "Le plus court chemin passe par le Gardien qu'on oublie.",
          title: "L'archipel des sept formes",
          tagline: "Sept îles, six Gardiens, une forteresse. Et un pont qui n'existe pas encore.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 13,
          sanctuary: false,
          focus: [6, 6],
          villages: {0: [[0, 0]]},
          islands: [
            [[0, 1]],
            [[4, 8]],
            [[5, 8]],
            [[6, 5]],
            [[5, 5]],
            [[6, 7]],
            [[7, 5]],
            [[7, 7]],
            [[8, 6]],
            [[11, 4]],
            [[12, 4]],
            [[8, 7]],
            [[12, 0]],
            [[0, 12]],
            [[12, 9]],
            {key: "BARRE", cells: [[2, 2], [2, 3], [2, 4]]},
            {key: "SERPENT", cells: [[6, 10], [6, 11], [7, 9], [7, 10]]},
            {key: "DOMINO", cells: [[4, 5], [4, 6]]},
            {key: "EQUERRE", cells: [[4, 0], [5, 0], [5, 1]]},
            {key: "TE", cells: [[3, 11], [2, 11], [1, 11], [2, 12]]},
            {key: "CARRE", cells: [[10, 11], [10, 12], [11, 11], [11, 12]]},
            {key: "CROIX", cells: [[8, 9], [9, 8], [9, 9], [9, 10], [10, 9]]}
          ],
          guardians: [
            {key: "G", p: 0, r: 11, c: 12},
            {key: "H", p: 0, r: 2, c: 2},
            {key: "K", p: 0, r: 12, c: 4},
            {key: "R", p: 1, r: 8, c: 6, crown: 1},
            {key: "U", p: 1, r: 4, c: 5},
            {key: "V", p: 1, r: 5, c: 5},
            {key: "X", p: 1, r: 4, c: 8},
            {key: "S", p: 1, r: 0, c: 1},
            {key: "T", p: 1, r: 2, c: 3},
            {key: "A", p: 0, r: 12, c: 0},
            {key: "B", p: 0, r: 0, c: 12},
            {key: "C", p: 0, r: 12, c: 9}
          ],
          hand: {MOVE: 14, PUSH: 8, MAGIC: 7},
          placement: {formes: {l3: 1}, payante: true},
          par: 19,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "Les sept formes ont parlé",
          winLine: "Un pont, un vol, un lancer, trois îles qui tournent : la couronne est rentrée.",
          failLine: "La couronne n'est pas rentrée, ou la main n'a pas suffi.",
          solution: [
            {a: "MAGIC", island: "BARRE", pivot: [2, 2], turns: 2, direction: 1},
            {a: "MAGIC", island: "BARRE", pivot: [2, 1], turns: 1, direction: -1},
            {a: "PUSH", who: "H", on: [0, 1], force: 1},
            {a: "MOVE", who: "K", to: [11, 4]},
            {a: "POSE", forme: "l3", cells: [[9, 5], [9, 6], [10, 5]], ile: "PONT"},
            {a: "MOVE", who: "K", to: [10, 5]},
            {a: "MOVE", who: "K", to: [9, 6]},
            {a: "TRANSFER", who: "R", to: "K"},
            {a: "MAGIC", island: "PONT", pivot: [9, 5], turns: 1, direction: -1},
            {a: "MOVE", who: "K", to: [7, 5]},
            {a: "DROP", who: "K", on: [6, 5]},
            {a: "MAGIC", island: "DOMINO", pivot: [4, 5], turns: 2, direction: 1},
            {a: "PUSH", who: "K", on: [6, 5], force: 2},
            {a: "MAGIC", island: "DOMINO", pivot: [4, 4], turns: 2, direction: 1},
            {a: "MAGIC", island: "BARRE", pivot: [3, 1], turns: 1, direction: 1},
            {a: "PICKUP", who: "H", on: [4, 3]},
            {a: "MAGIC", island: "BARRE", pivot: [3, 1], turns: 1, direction: -1},
            {a: "MOVE", who: "H", to: [0, 1]}
          ]
        },
        /* -----------------------------------------------------------------
           LE VILLAGE ASSIÉGÉ — Acte XI, l'invocation et la file.
           Trois rivaux tiennent le village lui-même. La couronne, volée au
           sud-est, voyage sur le Mât qui tourne, est poussée par-dessus le
           vide jusqu'au Crochet ; une île posée fait naître un Gardien DANS
           le siège, et la file des rivaux est repoussée jusqu'à libérer la
           place.

           10 cartes : meilleure connue (recherche en faisceau, 20 000 états
           par couche). La recherche exhaustive dépasse la mémoire dès 4 cartes
           (la pose multiplie les états) : le minimum n'est pas prouvé.
           Conçue par montée de colline en exigeant magie sur 2 îles, vol,
           lancer, poussée de file, pose ET invocation utilisée. */
        {
          id: "p49-village-assiege",
          acte: "XI",
          principe: "TRACE",
          verite: "On ne reprend pas un village : on y fait naître quelqu'un.",
          title: "Le village assiégé",
          tagline: "Ton village est occupé. Ta couronne est à l'autre bout. Ta main est petite.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 11,
          sanctuary: false,
          focus: [4, 4],
          villages: {0: [[0, 0]]},
          islands: [
            [[1, 0]],
            [[3, 2]],
            [[3, 4]],
            [[3, 1]],
            [[3, 3]],
            [[0, 1]],
            {key: "CROCHET", cells: [[5, 2], [5, 1], [6, 1]]},
            {key: "MAT", cells: [[5, 7], [6, 7], [7, 7]]}
          ],
          guardians: [
            {key: "R", p: 1, r: 7, c: 7, crown: 1},
            {key: "T", p: 1, r: 5, c: 2},
            {key: "H", p: 0, r: 3, c: 1},
            {key: "S", p: 1, r: 0, c: 1},
            {key: "U", p: 1, r: 1, c: 0},
            {key: "W", p: 1, r: 0, c: 0},
            {key: "G", p: 0, r: 5, c: 7}
          ],
          hand: {MOVE: 10, PUSH: 6, MAGIC: 5},
          placement: {formes: {l3: 1}, payante: true},
          par: 10,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "Le siège est levé",
          winLine: "Un vol, un lancer, une île posée au milieu des assiégeants.",
          failLine: "Le village est encore tenu.",
          solution: [
            {a: "MOVE", who: "G", to: [6, 7]},
            {a: "TRANSFER", who: "R", to: "G"},
            {a: "DROP", who: "G", on: [5, 7]},
            {a: "MAGIC", island: "MAT", pivot: [5, 7], turns: 1, direction: 1},
            {a: "MAGIC", island: "MAT", pivot: [5, 5], turns: 2, direction: 1},
            {a: "PUSH", who: "G", on: [5, 3], force: 1},
            {a: "MAGIC", island: "CROCHET", pivot: [5, 1], turns: 1, direction: -1},
            {a: "PICKUP", who: "H", on: [4, 1]},
            {a: "POSE", forme: "l3", cells: [[1, 1], [1, 2], [2, 1]], spawn: [1, 1], key: "N1", ile: "POSEE"},
            {a: "DROP", who: "H", on: [2, 1]},
            {a: "PUSH", who: "N1", on: [1, 0], force: 1},
            {a: "PUSH", who: "H", on: [2, 1], force: 1},
            {a: "PICKUP", who: "N1", on: [1, 1]},
            {a: "PUSH", who: "N1", on: [0, 0], force: 1}
          ]
        },
        /* -----------------------------------------------------------------
           LE BALAI — Acte XII, les murs mouvants.
           Trois rivaux tiennent tout le village. Sous lui, un mur étoilé.
           Poussé de face, un mur glisse d'une ligne par carte et balaie la
           file de chaque case qu'il traverse : deux crans, et le village est
           vide. Encore faut-il atteindre le mur.

           Optimum 8 PROUVÉ par le chercheur du jeu (recherche exhaustive par
           coût croissant, règles réelles des murs, 334 888 nœuds). */
        {
          id: "p50-balai",
          acte: "XII",
          principe: "TRACE",
          verite: "Un mur qui avance emporte tout ce qu'il traverse.",
          title: "Le balai",
          tagline: "Trois rivaux dans ton village. Un seul mur pour les chasser tous.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 11,
          sanctuary: false,
          focus: [3, 2],
          villages: {0: [[0, 0]]},
          islands: [
            {key: "NID", cells: [[0, 0], [0, 1], [1, 0], [1, 1]]},
            {key: "QUAI", cells: [[2, 0], [2, 1], [2, 2]]},
            {key: "PONT", cells: [[4, 2], [4, 3], [5, 3]]},
            {key: "ROC", cells: [[6, 4], [6, 5]]}
          ],
          guardians: [
            {key: "G", p: 0, r: 6, c: 5, crown: 1},
            {key: "R1", p: 1, r: 0, c: 1},
            {key: "R2", p: 1, r: 1, c: 0},
            {key: "R3", p: 1, r: 1, c: 1}
          ],
          murs: [{key: "BALAI", o: "h", i: 2, j: 0, n: 2}],
          hand: {MOVE: 4, PUSH: 2, MAGIC: 2},
          par: 8,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "Le village est balayé",
          winLine: "Deux crans de mur, trois rivaux dans le vide.",
          failLine: "Le mur n'a pas avancé assez loin.",
          solution: [
            {a: "MAGIC", island: "ROC", pivot: [6, 4], turns: 2, direction: 1},
            {a: "MOVE", who: "G", to: [5, 3]},
            {a: "MAGIC", island: "PONT", pivot: [4, 2], turns: 2, direction: 1},
            {a: "MOVE", who: "G", to: [2, 1]},
            {a: "POUSSER_MUR", who: "G", mur: "BALAI", force: 2},
            {a: "MOVE", who: "G", to: [1, 0]}
          ]
        },
        /* -----------------------------------------------------------------
           LA BUTÉE — Acte XII, les murs mouvants.
           La couronne doit traverser le vide jusqu'au hameau, mais un mur se
           dresse en travers de la Rive : poussé de face au-dessus du vide, il
           ne borde plus aucune île et tombe. Lancée, la couronne atterrit au
           pied de l'autre Gardien. Reste le Verrou qui ferme le village : on
           ne le traverse pas, on le fait glisser dans sa longueur.
           Le rival et le Sceau sont là pour qui passe par la porte.

           Optimum 11 PROUVÉ par le chercheur du jeu (recherche exhaustive par
           coût croissant, règles réelles des murs, 7 002 nœuds). */
        {
          id: "p51-butee",
          acte: "XII",
          principe: "MESURE",
          verite: "Un mur qui ne touche plus aucune île tombe.",
          title: "La butée",
          tagline: "Un mur arrête la couronne. Un autre ferme le village. Aucun n'est là où il faut.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 11,
          sanctuary: false,
          focus: [2, 3],
          villages: {0: [[0, 0]]},
          islands: [
            [[0, 0]],
            [[0, 1]],
            [[1, 0]],
            {key: "HAMEAU", cells: [[2, 0], [2, 1], [3, 1]]},
            {key: "RIVE", cells: [[2, 4], [2, 5], [2, 6]]}
          ],
          guardians: [
            {key: "G", p: 0, r: 2, c: 6, crown: 1},
            {key: "H", p: 0, r: 3, c: 1},
            {key: "R", p: 1, r: 2, c: 0}
          ],
          murs: [{key: "SCEAU", o: "h", i: 2, j: 0, n: 1}, {key: "BUTEE", o: "v", i: 1, j: 4, n: 2}, {key: "VERROU", o: "v", i: 1, j: 1, n: 1}],
          hand: {MOVE: 6, PUSH: 5, MAGIC: 0},
          par: 11,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "La couronne a franchi le vide",
          winLine: "Un mur dans le vide, un lancer, un verrou qui glisse.",
          failLine: "Un mur est resté en travers.",
          solution: [
            {a: "MOVE", who: "G", to: [2, 4]},
            {a: "POUSSER_MUR", who: "G", mur: "BUTEE", force: 1},
            {a: "MOVE", who: "G", to: [2, 5]},
            {a: "DROP", who: "G", on: [2, 4]},
            {a: "PUSH", who: "G", on: [2, 4], force: 3},
            {a: "MOVE", who: "H", to: [2, 1]},
            {a: "POUSSER_MUR", who: "H", mur: "VERROU", force: 1},
            {a: "MOVE", who: "H", to: [1, 0]}
          ]
        },
        /* -----------------------------------------------------------------
           LA FORTERESSE AUX QUATRE PORTES — Acte XIII, les grands remparts.
           Le village est muré sur ses quatre côtés, deux rivaux dedans. La
           couronne part du coin opposé d'un plateau 13×13. Plusieurs pistes
           se valent presque : faire « marcher » le Quai par trois Magies,
           lancer la couronne sur la Lance puis faire tourner la Tour, ou
           marcher. Et quatre portes : la case du coin (1,1) en ouvre deux à
           la fois, et chaque mur poussé de face balaie le rival qu'il borde.

           12 = MEILLEURE CONNUE, non prouvée (13×13 avec Magie : la recherche
           exhaustive dépasse la mémoire). Deux lignes différentes à 12, toutes
           deux rejouées dans le vrai moteur : le Quai qui marche (ci-dessous)
           et la Lance + la Tour. Faisceau de 60 000 positions sans mieux. */
        {
          id: "p52-forteresse",
          acte: "XIII",
          principe: "TRACE",
          verite: "Une seule case ouvre deux portes.",
          title: "La forteresse aux quatre portes",
          tagline: "Ton village est muré des quatre côtés. La couronne est à l'autre bout du monde.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 13,
          sanctuary: false,
          focus: [5, 5],
          villages: {0: [[0, 0]]},
          islands: [
            [[0, 0]],
            [[0, 1]],
            [[1, 0]],
            [[1, 1]],
            {key: "NORD", cells: [[0, 2], [0, 3], [0, 4], [0, 5]]},
            {key: "OUEST", cells: [[2, 0], [3, 0], [4, 0], [5, 0]]},
            {key: "TOUR", cells: [[2, 2], [2, 3], [3, 2]]},
            {key: "LANCE", cells: [[5, 5], [6, 5], [7, 5], [8, 5], [9, 5]]},
            {key: "ECHELLE", cells: [[1, 8], [2, 8], [3, 8], [4, 8], [5, 8]]},
            {key: "QUAI", cells: [[9, 6], [9, 7], [9, 8], [9, 9]]},
            {key: "DEPART", cells: [[10, 9], [10, 10]]},
            {key: "PONTON", cells: [[6, 8], [7, 8], [8, 8]]}
          ],
          guardians: [
            {key: "G", p: 0, r: 10, c: 10, crown: 1},
            {key: "H", p: 0, r: 2, c: 3},
            {key: "R1", p: 1, r: 0, c: 1},
            {key: "R2", p: 1, r: 1, c: 0}
          ],
          murs: [
            {key: "HERSE", o: "v", i: 2, j: 3, n: 1},
            {key: "GRILLE", o: "v", i: 10, j: 10, n: 1},
            {key: "PORTEN", o: "v", i: 0, j: 2, n: 1},
            {key: "PORTEO", o: "h", i: 2, j: 0, n: 1},
            {key: "TOIT", o: "h", i: 1, j: 1, n: 1},
            {key: "FLANC", o: "v", i: 1, j: 1, n: 1}
          ],
          hand: {MOVE: 6, PUSH: 4, MAGIC: 3},
          par: 12,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "Les quatre portes n'ont rien gardé",
          winLine: "Une île qui marche, une main tendue, deux murs balayés depuis un seul coin.",
          failLine: "Un rival tient encore une porte.",
          solution: [
            {a: "MOVE", who: "G", to: [9, 9]},
            {a: "MAGIC", island: "QUAI", pivot: [9, 6], turns: 1, direction: -1},
            {a: "MAGIC", island: "QUAI", pivot: [6, 6], turns: 2, direction: 1},
            {a: "MAGIC", island: "QUAI", pivot: [3, 6], turns: 1, direction: 1},
            {a: "TRANSFER", who: "G", to: "H"},
            {a: "POUSSER_MUR", who: "G", mur: "HERSE", force: 1},
            {a: "MOVE", who: "H", to: [2, 2]},
            {a: "MOVE", who: "H", to: [1, 1]},
            {a: "POUSSER_MUR", who: "H", mur: "TOIT", force: 1},
            {a: "POUSSER_MUR", who: "H", mur: "FLANC", force: 1},
            {a: "MOVE", who: "H", to: [0, 1]}
          ]
        },
        /* -----------------------------------------------------------------
           PAR-DESSUS LA DOUVE — Acte XIII, les grands remparts.
           Une terre de 9×9 trouée d'une douve, sans aucune Magie. Le village
           est enfermé dans un carré de 3×3 par deux longs remparts, deux
           rivaux dedans. Trois murs dans la plaine ferment chacune des routes
           à pied. Les pistes : marcher en poussant un mur de plaine, lancer
           la couronne par-dessus la douve vers l'aide, puis choisir le balai
           — le rempart sud poussé vers le nord ou la tour poussée vers
           l'ouest. Trois crans, et toute la rangée est vidée.

           Optimum 17 PROUVÉ (main exacte : toutes les cartes) par recherche
           exhaustive par coût croissant hors moteur (règles des murs recopiées,
           9,6 millions de positions). Exactement 4 lignes optimales, toutes
           rejouées dans le vrai moteur : le même lancer, puis la tour ou le
           rempart, poussé de trois crans d'un coup ou en un puis deux. */
        {
          id: "p53-douve",
          acte: "XIII",
          principe: "CADENCE",
          verite: "Un mur poussé de trois crans vide toute une rangée.",
          title: "Par-dessus la douve",
          tagline: "Deux remparts enferment ton village. Trois murs ferment la plaine. Une douve te sépare de ton aide.",
          brief: "Ramène la couronne jusqu'à ton village.",
          board: 11,
          sanctuary: false,
          focus: [4, 4],
          villages: {0: [[0, 0]]},
          islands: [
            [[0, 0]],
            [[0, 1]],
            [[1, 0]],
            [[0, 2], [0, 3], [0, 4], [0, 5]],
            [[0, 7], [0, 8]],
            [[1, 1], [1, 2], [1, 3], [1, 4]],
            [[1, 5], [1, 6], [1, 7], [1, 8]],
            [[2, 0], [2, 1], [2, 2], [2, 3]],
            [[2, 5], [2, 6]],
            [[2, 8]],
            [[3, 0], [3, 1], [3, 2], [3, 3]],
            [[3, 4]],
            [[3, 7], [3, 8]],
            [[4, 0]],
            [[4, 2], [4, 3], [4, 4]],
            [[4, 6], [4, 7], [4, 8]],
            [[5, 0]],
            [[5, 2]],
            [[5, 6], [5, 7], [5, 8]],
            [[6, 0], [6, 1], [6, 2], [6, 3]],
            [[6, 5], [6, 6], [6, 7], [6, 8]],
            [[7, 0], [7, 1], [7, 2]],
            [[7, 4], [7, 5], [7, 6]],
            [[7, 8]],
            [[8, 0], [8, 1], [8, 2], [8, 3]],
            [[8, 5], [8, 6], [8, 7], [8, 8]]
          ],
          guardians: [
            {key: "G", p: 0, r: 8, c: 8, crown: 1},
            {key: "H", p: 0, r: 4, c: 4},
            {key: "R1", p: 1, r: 0, c: 1},
            {key: "R2", p: 1, r: 1, c: 0},
            {key: "R3", p: 1, r: 5, c: 7}
          ],
          murs: [
            {key: "REMPART", o: "h", i: 3, j: 0, n: 3},
            {key: "TOUR", o: "v", i: 0, j: 3, n: 3},
            {key: "LONGUE", o: "v", i: 6, j: 6, n: 3},
            {key: "BARRE", o: "h", i: 6, j: 0, n: 3},
            {key: "GRILLE", o: "h", i: 2, j: 6, n: 3}
          ],
          hand: {MOVE: 12, PUSH: 5, MAGIC: 0},
          par: 17,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "Le balai a tout emporté",
          winLine: "Un lancer par-dessus la douve, puis un rempart qui balaie la rangée entière.",
          failLine: "Il manque une carte : un rival tient encore le village.",
          solution: [
            {a: "MOVE", who: "G", to: [7, 8]},
            {a: "MOVE", who: "G", to: [6, 8]},
            {a: "MOVE", who: "G", to: [5, 8]},
            {a: "MOVE", who: "G", to: [4, 7]},
            {a: "DROP", who: "G", on: [4, 6]},
            {a: "MOVE", who: "H", to: [3, 4]},
            {a: "PUSH", who: "G", on: [4, 6], force: 2},
            {a: "PICKUP", who: "H", on: [4, 4]},
            {a: "MOVE", who: "H", to: [2, 3]},
            {a: "POUSSER_MUR", who: "H", mur: "TOUR", force: 3},
            {a: "MOVE", who: "H", to: [1, 2]},
            {a: "MOVE", who: "H", to: [0, 1]}
          ]
        },
        /* -----------------------------------------------------------------
           LA MOISSON — Acte XIV, les gestes rares.
           Six rivaux, deux cartes POUSSER : aucune poussée ordinaire ne suffit, un
           mur poussé de face doit emporter trois rivaux d'un coup, deux fois. Il
           faut donc aligner les rivaux contre le mur en tournant leurs îles, et le
           mur doit ensuite servir une seconde fois ailleurs qu'à son départ.
           Piège : une rotation de trop laisse de la terre derrière un rival, et il
           recule au lieu de tomber.

           Optimum 10 PROUVÉ (main exacte) par recherche exhaustive par coût
           croissant hors moteur, avec élagage sûr (rivaux restants > trois par
           carte POUSSER). Une seule solution trouvée, rejouée dans le vrai moteur. */
        {
          id: "p54-moisson",
          acte: "XIV",
          principe: "MESURE",
          verite: "Un mur ne sert pas qu'une fois.",
          title: "La moisson",
          tagline: "Six rivaux. Deux cartes Pousser. Compte bien.",
          brief: "Fais tomber les six rivaux hors du plateau.",
          focus: [3, 4],
          board: 11,
          sanctuary: false,
          villages: {},
          islands: [
            {key: "IA", cells: [[1, 2], [2, 2], [3, 2]]},
            {key: "IB", cells: [[3, 6], [3, 7], [4, 6]]},
            {key: "IC", cells: [[2, 5], [3, 5]]},
            [[4, 3]],
            [[5, 4]],
            [[5, 5]],
            [[4, 7]]
          ],
          guardians: [
            {key: "R1", p: 1, r: 2, c: 5},
            {key: "R2", p: 1, r: 2, c: 2},
            {key: "R3", p: 1, r: 3, c: 5},
            {key: "R4", p: 1, r: 3, c: 2},
            {key: "R5", p: 1, r: 3, c: 7},
            {key: "A", p: 0, r: 5, c: 5},
            {key: "R6", p: 1, r: 1, c: 2}
          ],
          murs: [
            {key: "M1", o: "h", i: 4, j: 2, n: 3}
          ],
          hand: {MOVE: 4, PUSH: 2, MAGIC: 4},
          par: 10,
          goal: {type: "eliminateAll"},
          winTitle: "Six rivaux, deux gestes",
          winLine: "Les îles les ont alignés, le mur a fait le reste.",
          failLine: "Il reste un rival debout, et plus rien pour le pousser.",
          solution: [
            {a: "MOVE", who: "A", to: [5, 4]},
            {a: "MAGIC", island: "IA", pivot: [3, 2], turns: 1, direction: 1},
            {a: "MAGIC", island: "IC", pivot: [2, 5], turns: 2, direction: 1},
            {a: "MAGIC", island: "IB", pivot: [4, 6], turns: 1, direction: -1},
            {a: "MOVE", who: "A", to: [4, 3]},
            {a: "POUSSER_MUR", who: "A", mur: "M1", force: 1},
            {a: "MOVE", who: "A", to: [3, 3]},
            {a: "MAGIC", island: "IA", pivot: [3, 4], turns: 1, direction: 1, mode: "deux"},
            {a: "POUSSER_MUR", who: "A", mur: "M1", force: 1}
          ]
        },
        /* -----------------------------------------------------------------
           LE PASSEUR — Acte XIV, les gestes rares.
           Trois rives séparées, une seule île mobile. Chacun est presque chez lui,
           mais porte la couronne d'un autre. Ce ne sont pas les Gardiens qui
           voyagent : ils posent leur couronne sur la Barque, et c'est elle qui fait
           la tournée. Trois rotations pour trois livraisons.

           Optimum 10 PROUVÉ avec cette main (exacte) par recherche exhaustive par
           coût croissant hors moteur (2,2 millions de positions). */
        {
          id: "p55-passeur",
          acte: "XIV",
          principe: "TRACE",
          verite: "Celui qui voyage n'est pas celui qui arrive.",
          title: "Le passeur",
          tagline: "Trois rives, une seule barque, et chacun porte la couronne d'un autre.",
          brief: "Assieds chaque Gardien sur le trône de sa couleur, sa propre couronne en tête.",
          focus: [5, 5],
          board: 11,
          sanctuary: false,
          villages: {},
          islands: [
            {key: "I1", cells: [[5, 3], [5, 4], [5, 5]]},
            [[4, 3]],
            [[3, 3]],
            [[6, 5]],
            [[7, 5]],
            [[3, 7]],
            [[4, 7]],
            [[3, 8]]
          ],
          guardians: [
            {key: "BL", p: 0, r: 3, c: 3, crown: 2, couleur: 1},
            {key: "RO", p: 0, r: 7, c: 5, crown: 3, couleur: 2},
            {key: "JA", p: 0, r: 3, c: 7, crown: 1, couleur: 3}
          ],
          hand: {MOVE: 7, PUSH: 0, MAGIC: 3},
          par: 10,
          goal: {type: "couleursAuTrone", trones: {1: [3, 3], 2: [7, 5], 3: [3, 8]}},
          winTitle: "La tournée est finie",
          winLine: "Trois rotations, trois couronnes rendues.",
          failLine: "Une couronne est restée sur la mauvaise rive.",
          solution: [
            {a: "MOVE", who: "BL", to: [4, 3]},
            {a: "DROP", who: "BL", on: [5, 3]},
            {a: "MOVE", who: "RO", to: [6, 5]},
            {a: "DROP", who: "RO", on: [5, 5]},
            {a: "MAGIC", island: "I1", pivot: [5, 4], turns: 1, direction: -1},
            {a: "PICKUP", who: "RO", on: [6, 4]},
            {a: "MOVE", who: "JA", to: [4, 7]},
            {a: "MAGIC", island: "I1", pivot: [4, 4], turns: 1, direction: -1},
            {a: "DROP", who: "JA", on: [4, 6]},
            {a: "MAGIC", island: "I1", pivot: [4, 5], turns: 2, direction: 1},
            {a: "PICKUP", who: "JA", on: [4, 6]},
            {a: "PICKUP", who: "BL", on: [4, 4]},
            {a: "MOVE", who: "BL", to: [3, 3]},
            {a: "MOVE", who: "RO", to: [7, 5]},
            {a: "MOVE", who: "JA", to: [3, 8]}
          ]
        },
        /* -----------------------------------------------------------------
           LES CINQ EXILÉS — Acte XIV, les gestes rares.
           Un 13×13, onze îles mobiles, cinq Gardiens rejetés aux bords du monde et
           quatre rivaux en travers. N'importe quel Gardien peut prendre n'importe
           quelle case de la croix : qui va où est la première décision, et l'ordre
           d'arrivée la seconde, car le premier assis gêne les suivants.

           23 = MEILLEURE CONNUE, non prouvée (13×13 avec Magie : la recherche
           exhaustive est hors de portée). Faisceaux de 10 000 positions sans mieux ;
           un faisceau de 4 000 ne trouve aucune solution. */
        {
          id: "p56-exiles",
          acte: "XIV",
          principe: "CADENCE",
          verite: "Le premier arrivé ferme la porte aux autres.",
          title: "Les cinq exilés",
          tagline: "Cinq Gardiens aux cinq bouts du monde, et une croix qui les attend.",
          brief: "Réunis tes cinq Gardiens sur les cinq cases marquées, au centre.",
          focus: [6, 6],
          board: 13,
          sanctuary: false,
          villages: {},
          islands: [
            {key: "I1", cells: [[12, 7], [11, 8], [11, 7], [11, 6], [10, 7]]},
            {key: "I2", cells: [[7, 10], [7, 9], [6, 11], [6, 10]]},
            {key: "I3", cells: [[2, 7], [2, 8], [3, 7], [3, 8]]},
            {key: "I4", cells: [[5, 3], [4, 3], [6, 4], [5, 4]]},
            {key: "I5", cells: [[9, 3], [9, 4], [9, 5], [10, 4]]},
            {key: "I6", cells: [[1, 3], [0, 2], [1, 2], [2, 2], [1, 1]]},
            {key: "I7", cells: [[3, 4], [4, 5], [3, 5], [2, 5], [3, 6]]},
            {key: "I8", cells: [[1, 12], [1, 11], [2, 11]]},
            {key: "I9", cells: [[12, 2], [11, 2], [10, 2]]},
            {key: "I10", cells: [[5, 7], [6, 8], [5, 8], [4, 8], [5, 9]]},
            {key: "I11", cells: [[9, 6], [8, 6], [8, 5]]},
            [[6, 6]],
            [[5, 6]],
            [[6, 5]],
            [[6, 7]],
            [[7, 6]],
            [[2, 6]],
            [[4, 6]]
          ],
          guardians: [
            {key: "A", p: 0, r: 1, c: 3},
            {key: "B", p: 0, r: 9, c: 3},
            {key: "C", p: 0, r: 1, c: 12},
            {key: "D", p: 0, r: 2, c: 11},
            {key: "E", p: 0, r: 11, c: 2},
            {key: "R1", p: 1, r: 9, c: 6},
            {key: "R2", p: 1, r: 2, c: 5},
            {key: "R3", p: 1, r: 6, c: 5},
            {key: "R4", p: 1, r: 3, c: 7}
          ],
          hand: {MOVE: 12, PUSH: 4, MAGIC: 8},
          par: 23,
          goal: {type: "occupyCells", player: 0, cells: [[6, 6], [5, 6], [6, 5], [6, 7], [7, 6]]},
          winTitle: "Tous rentrés",
          winLine: "Cinq routes, une seule croix, et personne n'est resté dehors.",
          failLine: "Une case de la croix est restée vide.",
          solution: [
            {a: "MAGIC", island: "I8", pivot: [2, 11], turns: 2, direction: 1},
            {a: "MAGIC", island: "I8", pivot: [3, 10], turns: 2, direction: 1},
            {a: "MAGIC", island: "I5", pivot: [9, 4], turns: 2, direction: 1},
            {a: "MAGIC", island: "I9", pivot: [10, 2], turns: 2, direction: 1},
            {a: "MOVE", who: "B", to: [8, 5]},
            {a: "MOVE", who: "E", to: [9, 3]},
            {a: "MAGIC", island: "I5", pivot: [8, 4], turns: 2, direction: 1},
            {a: "PUSH", who: "B", on: [7, 5], force: 1},
            {a: "MOVE", who: "C", to: [3, 9]},
            {a: "PUSH", who: "C", on: [4, 9], force: 1},
            {a: "MOVE", who: "C", to: [4, 8]},
            {a: "MAGIC", island: "I10", pivot: [5, 8], turns: 2, direction: 1},
            {a: "MAGIC", island: "I6", pivot: [2, 2], turns: 1, direction: 1},
            {a: "MOVE", who: "A", to: [3, 4]},
            {a: "MAGIC", island: "I7", pivot: [3, 5], turns: 1, direction: -1},
            {a: "MOVE", who: "D", to: [6, 7]},
            {a: "PUSH", who: "C", on: [6, 7], force: 1},
            {a: "MOVE", who: "C", to: [6, 7]},
            {a: "MOVE", who: "A", to: [5, 6]},
            {a: "MOVE", who: "B", to: [7, 6]}
          ]
        },
        /* -----------------------------------------------------------------
           LES TROIS PHARES — Acte XV, les couronnes lancées.
           Trois îlots perdus dans le vide, qu'aucun Gardien ne peut atteindre à
           pied. Une couronne au sol poussée par une carte POUSSER vole au-dessus du
           vide et se pose sur la terre la plus lointaine à sa portée : la force de
           la poussée est donc une distance de tir. Un seul Gardien, trois couronnes,
           et deux îles à tourner pour mettre chaque couronne en face de son phare.
           
           Optimum 15 PROUVÉ (main exacte) par recherche exhaustive par coût
           croissant hors moteur (2,7 millions de positions). Deux lignes optimales,
           qui ne diffèrent que par le dernier tir. Rejouée dans le vrai moteur. */
        {
          id: "p57-phares",
          acte: "XV",
          principe: "MESURE",
          verite: "La force d'une poussée est une distance.",
          title: "Les trois phares",
          tagline: "Trois îlots que nul ne peut atteindre. Trois couronnes à y lancer.",
          brief: "Pose une couronne sur chacun des trois îlots isolés.",
          focus: [5, 5],
          board: 11,
          sanctuary: false,
          villages: {},
          islands: [
            {key: "IA", cells: [[3, 6], [3, 7], [2, 7], [1, 7]]},
            {key: "IC", cells: [[5, 7], [6, 7], [6, 6], [5, 6]]},
            [[6, 5]],
            [[5, 5]],
            [[3, 1]],
            [[1, 4]],
            [[9, 5]]
          ],
          guardians: [
            {key: "B", p: 0, r: 6, c: 6}
          ],
          crowns: [
            {r: 3, c: 6, slot: 1},
            {r: 3, c: 7, slot: 2},
            {r: 5, c: 7, slot: 3}
          ],
          hand: {MOVE: 5, PUSH: 7, MAGIC: 3},
          par: 15,
          goal: {type: "crownsAtCells", cells: [[3, 1], [1, 4], [9, 5]]},
          winTitle: "Les trois phares brillent",
          winLine: "Trois tirs par-dessus le vide, et pas un de trop.",
          failLine: "Une couronne a manqué son phare, et la main est vide.",
          solution: [
            {a: "MOVE", who: "B", to: [5, 6]},
            {a: "PICKUP", who: "B", on: [5, 7]},
            {a: "MOVE", who: "B", to: [5, 5]},
            {a: "DROP", who: "B", on: [6, 5]},
            {a: "MAGIC", island: "IA", pivot: [3, 6], turns: 1, direction: -1},
            {a: "MAGIC", island: "IA", pivot: [2, 4], turns: 1, direction: 1},
            {a: "PUSH", who: "B", on: [6, 5], force: 3},
            {a: "MOVE", who: "B", to: [4, 4]},
            {a: "DROP", who: "B", on: [3, 4]},
            {a: "PICKUP", who: "B", on: [4, 3]},
            {a: "PUSH", who: "B", on: [3, 4], force: 1},
            {a: "DROP", who: "B", on: [3, 4]},
            {a: "PUSH", who: "B", on: [3, 4], force: 1},
            {a: "MOVE", who: "B", to: [3, 4]},
            {a: "MAGIC", island: "IA", pivot: [3, 4], turns: 1, direction: -1},
            {a: "PUSH", who: "B", on: [3, 3], force: 2}
          ]
        },
        /* -----------------------------------------------------------------
           L'AIGUILLAGE — Acte XV, les couronnes lancées.
           Un pont d'une seule case de large. Trois Gardiens doivent chacun prendre la
           place du suivant ; personne ne peut doubler personne. Au milieu, une île de
           trois cases tourne sur elle-même : un demi-tour échange ses deux bouts, et
           une poussée sur son propre Gardien fait glisser toute la file. Une petite
           île au bout du pont comble le dernier trou.
           
           Optimum 16 PROUVÉ (main exacte) par recherche exhaustive par coût
           croissant hors moteur (1,5 million de positions). Solution unique.
           Rejouée dans le vrai moteur. */
        {
          id: "p58-aiguillage",
          acte: "XV",
          principe: "TRACE",
          verite: "Un demi-tour échange les deux bouts.",
          title: "L'aiguillage",
          tagline: "Un pont trop étroit pour se croiser, et une île qui tourne au milieu.",
          brief: "Amène chaque Gardien sur la case de sa couleur.",
          focus: [5, 5],
          board: 11,
          sanctuary: false,
          villages: {},
          islands: [
            {key: "T1", cells: [[5, 4], [5, 5], [5, 6]]},
            [[5, 1]],
            [[5, 2]],
            [[5, 3]],
            [[5, 7]],
            [[5, 9]],
            {key: "T3", cells: [[4, 8], [3, 8]]}
          ],
          guardians: [
            {key: "A", p: 0, r: 5, c: 1},
            {key: "B", p: 0, r: 5, c: 5},
            {key: "C", p: 0, r: 5, c: 9}
          ],
          hand: {MOVE: 10, PUSH: 3, MAGIC: 3},
          par: 16,
          goal: {type: "assignedCells", pairs: {A: [5, 5], B: [5, 9], C: [5, 1]}},
          winTitle: "Chacun à sa place",
          winLine: "Personne ne s'est croisé : c'est le pont qui a tourné.",
          failLine: "Deux Gardiens se font face sur le pont, et aucun ne peut passer.",
          solution: [
            {a: "MOVE", who: "A", to: [5, 2]},
            {a: "MOVE", who: "A", to: [5, 3]},
            {a: "MOVE", who: "A", to: [5, 4]},
            {a: "MAGIC", island: "T1", pivot: [5, 5], turns: 2, direction: 1},
            {a: "MAGIC", island: "T3", pivot: [4, 8], turns: 2, direction: 1},
            {a: "MOVE", who: "C", to: [5, 8]},
            {a: "MOVE", who: "C", to: [5, 7]},
            {a: "PUSH", who: "C", on: [5, 6], force: 1},
            {a: "MOVE", who: "C", to: [5, 6]},
            {a: "MAGIC", island: "T1", pivot: [5, 5], turns: 2, direction: 1},
            {a: "MOVE", who: "B", to: [5, 7]},
            {a: "MOVE", who: "B", to: [5, 8]},
            {a: "MOVE", who: "B", to: [5, 9]},
            {a: "PUSH", who: "A", on: [5, 4], force: 2},
            {a: "MOVE", who: "C", to: [5, 1]}
          ]
        },
        /* -----------------------------------------------------------------
           SANS UN PAS — Acte XV, les couronnes lancées.
           Aucune carte DÉPLACER. Les Gardiens ne marchent pas : ils sont portés par
           les îles qui tournent, poussés par leurs alliés, et la couronne passe de
           main en main (passe gratuite). Il faut faire remonter la couronne du coin
           sud-est jusqu'au village.
           
           Optimum 8 PROUVÉ par recherche exhaustive par coût croissant hors moteur
           (tous les coûts inférieurs épuisés). Plusieurs lignes optimales : l'ordre
           des rotations et l'île qui sert de relais varient. Rejouée dans le vrai
           moteur. */
        {
          id: "p59-sans-un-pas",
          acte: "XV",
          principe: "CADENCE",
          verite: "On peut voyager loin sans faire un pas.",
          title: "Sans un pas",
          tagline: "Pas une seule carte Déplacer. La couronne doit pourtant traverser le monde.",
          brief: "Ramène la couronne au village, sans jamais marcher.",
          focus: [4, 4],
          board: 11,
          sanctuary: false,
          villages: {0: [[0, 0]]},
          islands: [
            {key: "I1", cells: [[1, 2], [2, 2], [3, 2]]},
            {key: "I2", cells: [[4, 2], [4, 3], [4, 4]]},
            {key: "I3", cells: [[5, 5], [6, 5], [6, 6]]},
            {key: "I4", cells: [[7, 7], [8, 7], [8, 8]]},
            [[5, 6]]
          ],
          guardians: [
            {key: "B", p: 0, r: 4, c: 3},
            {key: "C", p: 0, r: 5, c: 6},
            {key: "D", p: 0, r: 8, c: 8, crown: 1}
          ],
          hand: {MOVE: 0, PUSH: 2, MAGIC: 6},
          par: 8,
          goal: {type: "crownDelivered", player: 0},
          winTitle: "Arrivée sans avoir marché",
          winLine: "Les îles ont porté, les alliés ont poussé, la couronne a passé.",
          failLine: "La couronne est restée loin du village.",
          solution: [
            {a: "MAGIC", island: "I3", pivot: [5, 5], turns: 1, direction: 1},
            {a: "MAGIC", island: "I4", pivot: [7, 7], turns: 2, direction: 1},
            {a: "TRANSFER", who: "D", to: "C"},
            {a: "MAGIC", island: "I2", pivot: [4, 4], turns: 2, direction: 1},
            {a: "PUSH", who: "D", on: [5, 6], force: 1},
            {a: "MAGIC", island: "I2", pivot: [4, 4], turns: 2, direction: 1},
            {a: "MAGIC", island: "I2", pivot: [4, 2], turns: 1, direction: 1},
            {a: "PUSH", who: "B", on: [4, 2], force: 1},
            {a: "MAGIC", island: "I1", pivot: [1, 2], turns: 1, direction: 1}
          ]
        },
        /* -----------------------------------------------------------------
           LES CAGES — Acte XVI, les geôliers.
           Le but est inversé : ce sont les RIVAUX qu'il faut mettre en place. Trois
           rivaux, trois cases marquées au bord du vide. Une poussée trop forte les
           jette dans le vide, une poussée trop faible les laisse en chemin, et un
           rival poussé dans une file entraîne tout ce qui est derrière lui, alliés
           compris. Deux îles tournent pour ouvrir les bons angles.
           
           16 = MEILLEURE CONNUE avec cette main (exacte). Recherche exhaustive :
           aucune solution à 13 cartes ou moins (3,5 millions de positions) ;
           faisceaux de 60 000 et 200 000 positions : rien sous 16. Rejouée dans le
           vrai moteur. */
        {
          id: "p60-cages",
          acte: "XVI",
          principe: "MESURE",
          verite: "Pousser juste, c'est aussi savoir s'arrêter.",
          title: "Les cages",
          tagline: "Trois rivaux, trois cages au bord du vide. Ne les fais pas tomber.",
          brief: "Pousse les trois rivaux sur les trois cases marquées, sans en perdre un seul.",
          focus: [4, 5],
          board: 11,
          sanctuary: false,
          villages: {},
          islands: [
            {key: "IA", cells: [[3, 3], [3, 4], [3, 5], [4, 3]]},
            {key: "IB", cells: [[5, 5], [5, 6], [6, 6], [6, 5]]},
            {key: "IC", cells: [[3, 7], [4, 7], [5, 7]]},
            [[4, 4]],
            [[4, 5]],
            [[4, 6]],
            [[5, 3]],
            [[6, 3]],
            [[7, 5]],
            [[2, 5]]
          ],
          guardians: [
            {key: "A", p: 0, r: 6, c: 3},
            {key: "B", p: 0, r: 3, c: 7},
            {key: "R1", p: 1, r: 4, c: 4},
            {key: "R2", p: 1, r: 5, c: 5},
            {key: "R3", p: 1, r: 4, c: 6}
          ],
          hand: {MOVE: 8, PUSH: 6, MAGIC: 2},
          par: 16,
          goal: {type: "occupyCells", player: 1, cells: [[2, 5], [7, 5], [5, 3]]},
          winTitle: "Les trois sont en cage",
          winLine: "Chaque poussée a eu la bonne force.",
          failLine: "Un rival est tombé, ou il est resté hors de sa cage.",
          solution: [
            {a: "MAGIC", island: "IB", pivot: [6, 5], turns: 1, direction: -1},
            {a: "PUSH", who: "A", on: [6, 4], force: 1},
            {a: "MOVE", who: "A", to: [6, 4]},
            {a: "MAGIC", island: "IB", pivot: [6, 5], turns: 1, direction: 1},
            {a: "PUSH", who: "A", on: [6, 5], force: 1},
            {a: "MOVE", who: "A", to: [4, 5]},
            {a: "MOVE", who: "B", to: [4, 7]},
            {a: "PUSH", who: "B", on: [4, 6], force: 1},
            {a: "MOVE", who: "A", to: [3, 3]},
            {a: "PUSH", who: "A", on: [4, 3], force: 1},
            {a: "MOVE", who: "B", to: [4, 6]},
            {a: "MOVE", who: "B", to: [5, 5]},
            {a: "PUSH", who: "B", on: [4, 5], force: 2}
          ]
        },
        /* -----------------------------------------------------------------
           LE BÉLIER — Acte XVII, les derniers recours.
           Une couronne au sol transmet la poussée : posée (gratuitement) entre son
           Gardien et un rival, elle le pousse à distance, sans avoir à marcher
           jusqu'à lui. La main est trop courte pour s'en passer.
           
           PROUVÉ par recherche exhaustive hors moteur : le même plateau sans ses
           couronnes est impossible avec cette main. 11 = toute la main, donc rien à
           gaspiller ; c'est la MEILLEURE CONNUE, non prouvée (faisceau de 250 000
           positions : rien à 10 ou moins). Rejouée dans le vrai moteur. */
        {
          id: "p62-belier",
          acte: "XVII",
          principe: "MESURE",
          verite: "Une couronne sert aussi à frapper.",
          title: "Le bélier",
          tagline: "Quatre rivaux, trois couronnes, et trop peu de pas pour aller jusqu'à eux.",
          brief: "Fais tomber les quatre rivaux hors du plateau.",
          focus: [5, 5],
          board: 11,
          sanctuary: false,
          villages: {},
          islands: [
            {key: "IA", cells: [[3, 3], [3, 4], [3, 5], [2, 4]]},
            {key: "IB", cells: [[5, 6], [5, 7], [5, 8], [6, 7]]},
            {key: "IC", cells: [[7, 5], [7, 6], [8, 6]]},
            [[4, 4]],
            [[4, 7]],
            [[5, 4]],
            [[5, 5]],
            [[3, 6]],
            [[4, 6]],
            [[6, 5]]
          ],
          guardians: [
            {key: "A", p: 0, r: 5, c: 5},
            {key: "B", p: 0, r: 6, c: 7},
            {key: "R1", p: 1, r: 4, c: 4},
            {key: "R2", p: 1, r: 5, c: 6},
            {key: "R3", p: 1, r: 7, c: 6},
            {key: "R4", p: 1, r: 3, c: 4}
          ],
          crowns: [
            {r: 2, c: 4, slot: 1},
            {r: 3, c: 3, slot: 2},
            {r: 5, c: 4, slot: 3}
          ],
          hand: {MOVE: 3, PUSH: 4, MAGIC: 4},
          par: 11,
          goal: {type: "eliminateAll"},
          winTitle: "Plus un seul rival",
          winLine: "La couronne a frappé là où tu ne pouvais pas aller.",
          failLine: "Il reste un rival debout, et la main est vide.",
          solution: [
            {a: "MOVE", who: "B", to: [5, 7]},
            {a: "MAGIC", island: "IA", pivot: [3, 3], turns: 2, direction: 1},
            {a: "MAGIC", island: "IA", pivot: [3, 2], turns: 1, direction: 1},
            {a: "MAGIC", island: "IA", pivot: [4, 2], turns: 2, direction: 1},
            {a: "PUSH", who: "B", on: [5, 6], force: 1},
            {a: "PICKUP", who: "A", on: [5, 3]},
            {a: "PUSH", who: "A", on: [4, 4], force: 1},
            {a: "MAGIC", island: "IC", pivot: [7, 5], turns: 2, direction: 1},
            {a: "DROP", who: "A", on: [6, 4]},
            {a: "PUSH", who: "A", on: [6, 4], force: 1},
            {a: "MOVE", who: "A", to: [6, 5]},
            {a: "PUSH", who: "A", on: [5, 5], force: 1}
          ]
        },
        /* -----------------------------------------------------------------
           LE SACRIFICE — Acte XVII, les derniers recours.
           Rien n'oblige à garder tous ses Gardiens. Un allié est coincé au bout de
           la jetée, derrière deux rivaux : le sauver coûte trop cher, et la poussée
           qui vide la jetée doit l'emporter avec eux.
           
           Optimum 12 PROUVÉ (main exacte) par recherche exhaustive hors moteur ;
           solution unique. PROUVÉ aussi : aucune solution, avec cette main, ne garde
           les trois Gardiens. Rejouée dans le vrai moteur. */
        {
          id: "p63-sacrifice",
          acte: "XVII",
          principe: "MESURE",
          verite: "On ne ramène pas toujours tout le monde.",
          title: "Le sacrifice",
          tagline: "Quatre rivaux, trois Gardiens, et une main trop courte pour sauver tout le monde.",
          brief: "Fais tomber les quatre rivaux hors du plateau.",
          focus: [5, 5],
          board: 11,
          sanctuary: false,
          villages: {},
          islands: [
            {key: "IA", cells: [[5, 4], [5, 5]]},
            {key: "IB", cells: [[6, 7], [7, 7], [7, 8], [8, 7]]},
            {key: "IC", cells: [[2, 8], [2, 9], [1, 9]]},
            [[5, 2]],
            [[5, 3]],
            [[5, 6]],
            [[9, 8]],
            [[3, 3]],
            [[3, 8]]
          ],
          guardians: [
            {key: "A", p: 0, r: 5, c: 6},
            {key: "B", p: 0, r: 5, c: 2},
            {key: "C", p: 0, r: 9, c: 8},
            {key: "R1", p: 1, r: 5, c: 3},
            {key: "R2", p: 1, r: 8, c: 7},
            {key: "R3", p: 1, r: 2, c: 8},
            {key: "R4", p: 1, r: 5, c: 4}
          ],
          hand: {MOVE: 5, PUSH: 5, MAGIC: 2},
          par: 12,
          goal: {type: "eliminateAll"},
          winTitle: "La jetée est vide",
          winLine: "Il l'avait compris avant toi : il fallait pousser quand même.",
          failLine: "Il reste un rival debout, et plus assez de cartes.",
          solution: [
            {a: "MAGIC", island: "IC", pivot: [2, 8], turns: 2, direction: 1},
            {a: "MAGIC", island: "IC", pivot: [3, 7], turns: 2, direction: 1},
            {a: "PUSH", who: "A", on: [4, 6], force: 1},
            {a: "MOVE", who: "A", to: [5, 5]},
            {a: "PUSH", who: "A", on: [5, 4], force: 3},
            {a: "MOVE", who: "A", to: [5, 6]},
            {a: "MOVE", who: "A", to: [6, 7]},
            {a: "MOVE", who: "A", to: [7, 7]},
            {a: "PUSH", who: "A", on: [8, 7], force: 1}
          ]
        },
        /* -----------------------------------------------------------------
           LE DÉMÉNAGEMENT — Acte XVII, les derniers recours.
           Un porteur peut traverser une couronne au sol, jamais s'arrêter dessus.
           Un Gardien seul, trois couronnes sur une jetée d'une case de large : il
           faut les poser et les reprendre dans le bon ordre pour ne pas se barrer la
           route, avec une seule rotation, et lancer la dernière sur l'îlot isolé.
           
           Optimum 13 PROUVÉ (toute la main) par recherche exhaustive hors moteur,
           traversée des couronnes comprise ; une seule solution trouvée. Si un
           porteur pouvait s'arrêter sur une couronne, 9 cartes suffiraient.
           Rejouée dans le vrai moteur. */
        {
          id: "p64-demenagement",
          acte: "XVII",
          principe: "CADENCE",
          verite: "Poser au bon endroit, c'est déjà préparer le retour.",
          title: "Le déménagement",
          tagline: "Un seul Gardien, trois couronnes, et un couloir où elles se gênent.",
          brief: "Pose une couronne sur chacune des trois cases marquées.",
          focus: [5, 5],
          board: 11,
          sanctuary: false,
          villages: {},
          islands: [
            {key: "IA", cells: [[4, 5], [3, 5], [4, 6]]},
            [[5, 1]],
            [[5, 2]],
            [[5, 3]],
            [[5, 4]],
            [[5, 6]],
            [[5, 7]],
            [[5, 9]]
          ],
          guardians: [
            {key: "A", p: 0, r: 5, c: 2}
          ],
          crowns: [
            {r: 5, c: 1, slot: 1},
            {r: 5, c: 3, slot: 2},
            {r: 5, c: 4, slot: 3}
          ],
          hand: {MOVE: 10, PUSH: 2, MAGIC: 1},
          par: 13,
          goal: {type: "crownsAtCells", cells: [[3, 5], [5, 2], [5, 9]]},
          winTitle: "Tout est à sa place",
          winLine: "Tu as porté trois couronnes sans jamais t'en faire un mur.",
          failLine: "Une couronne barre la route, et la main est vide.",
          solution: [
            {a: "MOVE", who: "A", to: [5, 3]},
            {a: "DROP", who: "A", on: [5, 2]},
            {a: "MOVE", who: "A", to: [5, 4]},
            {a: "MAGIC", island: "IA", pivot: [4, 5], turns: 1, direction: -1},
            {a: "DROP", who: "A", on: [4, 4]},
            {a: "MOVE", who: "A", to: [5, 3]},
            {a: "PICKUP", who: "A", on: [5, 2]},
            {a: "DROP", who: "A", on: [5, 4]},
            {a: "MOVE", who: "A", to: [5, 2]},
            {a: "PICKUP", who: "A", on: [5, 1]},
            {a: "MOVE", who: "A", to: [5, 3]},
            {a: "DROP", who: "A", on: [5, 2]},
            {a: "PICKUP", who: "A", on: [5, 4]},
            {a: "MOVE", who: "A", to: [4, 5]},
            {a: "DROP", who: "A", on: [3, 5]},
            {a: "PICKUP", who: "A", on: [4, 4]},
            {a: "MOVE", who: "A", to: [5, 6]},
            {a: "DROP", who: "A", on: [5, 7]},
            {a: "PUSH", who: "A", on: [5, 7], force: 2}
          ]
        }
      );
