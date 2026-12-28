      /* =====================================================================
         AVENTURE SOLO — « La Grande Traversée » (régions : AVENTURE_REGIONS)

         Choix de Taekun (doc « Campagne solo : aventure continue », 15/11) :
         forme A (monde ouvert, ponts qu'on fait pivoter, îles trouvées qu'on
         pose, duel sur place), but de C (ton village t'a confié sa couronne,
         tu la portes jusqu'au sanctuaire), briques 1 (ton héros), 2
         (compagnons recrutés), 3 (duel sur place), 4 (les lieux) et 8
         (sauvegarde continue).

         Une seule partie 3D, jamais d'écran de partie :
         — EXPLORATION : le héros marche librement (clic sur une case de terre
           reliée), sans cartes. Un clic sur le pivot doré d'un pont le fait
           tourner d'un quart de tour (le suivant possible). Une île trouvée
           va dans le sac ; on la pose près de soi, on peut la reprendre.
         — DUEL SUR PLACE : en entrant dans l'arène d'un rival, ses gardiens
           se lèvent et la partie reprend ses vraies règles (cartes, CPU), sur
           le terrain tel qu'on l'a laissé. Pas de pose d'île. Gagné : un
           porteur de ta troupe passe la Porte ou atteint le sanctuaire (point validé au début de ton
           tour, comme au village). Perdu : le
           rival ramène la couronne chez lui. On reprend
           alors juste avant l'arène.
         — PRÉPARER LE TERRAIN : le rival est visible de loin. Depuis la berge
           d'en face, tout son terrain est à portée : on y pose les îles
           trouvées (deux sont hors du chemin) et on fait pivoter deux îles de
           l'arène, `tours` quarts de tour au total. Entrer = attaquer. Perdu,
           on revient devant l'arène avec ses tours, pour repenser le terrain.
         — LA TROUPE : chaque personnage a un don (AVENTURE_DONS), utile en
           voyage et en duel. Un seul des deux voyageurs croisés te suit.
         — CHACUN SE RELÈVE UNE FOIS : la couronne reste sur la dernière case et
           le tombé revient au début du tour de son camp, à l'entrée de
           l'arène (toi) ou devant son village (le rival). La seconde chute
           est définitive : héros perdu = duel perdu, rivaux tous perdus =
           duel gagné.
         — Le rival vaincu te rejoint : il marche derrière toi. Deux défaites
           de suite devant le même rival : il baisse d'un niveau.
         — LES BRISANTS (région II) : une île fissurée tombe dès que plus
           personne ne s'y tient après y être passé. En duel, elle tombe à
           l'ouverture du tour qui suit. Trois routes mènent à la berge ; aux
           haltes, on peut toujours revenir (↺) si le chemin s'est effondré.
           L'arène gagnée se ressoude : le sanctuaire reste toujours atteignable.
         — LES MOULINS (région III) : une île à moulin tourne d'un quart (sens
           horaire) à chaque pas du voyage — une marche, ou un clic sur soi
           pour attendre — et emporte ceux qui s'y tiennent. En duel, au début
           de chacun de tes tours. Bloquée (gardien, île posée), elle ne bouge
           pas ; tournée par magie autour d'une autre case, elle s'arrête.
           Des liserés cuivrés montrent où elle sera ensuite.
         — LES VENTS (région IV) : un couloir de vent emporte qui s'y arrête
           jusqu'à la première case après le couloir. Une girouette (à trois
           cases) le retourne. En duel, le vent souffle au début de chacun de
           tes tours, sur les deux camps : il s'arrête derrière un gardien, et
           qui s'arrête au-dessus du vide tombe. Depuis la berge, retourner un
           vent de l'arène coûte un quart de tour.
         — Au sanctuaire, la troupe passe d'elle-même à la région suivante.

         Tout le monde de la région vit dans `AV` (module) et se sauvegarde à
         chaque pas sur l'appareil (AVENTURE_CLE). `state.rules.aventure` ne
         porte que ce que les règles et le planner doivent voir : duel en
         cours et cases de la Porte.

         Lancement : bouton ☼ AVENTURE du menu, ou ?aventure dans l'adresse.
         ===================================================================== */
      // ?aventure=brisants ouvre directement une région, avec sa sauvegarde à elle.
      const AVENTURE_DIRECTE = new URLSearchParams(location.search).get("aventure") || "";
      const AVENTURE_CLE = "ilyos-aventure-v1" + (AVENTURE_DIRECTE ? `-${AVENTURE_DIRECTE}` : "");
      const AVENTURE_GRID = 21;

      const AVENTURE_HEROS = [
        { modele: "hero0", portrait: "assets/hud/knight-portrait.png" },
        { modele: "hero1", portrait: "assets/hud/mage-portrait.png" },
        { modele: "hero2", portrait: "assets/collection/portrait-rogue.webp" },
        { modele: "hero3", portrait: "assets/collection/portrait-barbarian.webp" }
      ];

      /* Un don par personnage, une carte par tour en duel (sauf le chevalier).
         Les dons de voyage sont lus par avDon(). */
      const AVENTURE_DONS = {
        hero0: { nom: "Chevalier", portrait: "assets/hud/knight-portrait.png", texte: "Se rattrape à sa première chute" },
        hero1: { nom: "Mage", portrait: "assets/hud/mage-portrait.png", carte: "MAGIC", texte: "Un quart de tour de plus avant le duel" },
        hero2: { nom: "Rôdeuse", portrait: "assets/collection/portrait-rogue.webp", carte: "MOVE", texte: "Saute par-dessus une case de vide" },
        hero2Hooded: { nom: "Éclaireur du Gué", portrait: "assets/collection/portrait-rogue-hooded.webp", carte: "MOVE", texte: "Saute par-dessus une case de vide" },
        hero3: { nom: "Barbare", portrait: "assets/collection/portrait-barbarian.webp", carte: "PUSH", texte: "Brise les rochers" },
        heroSkeletonWarrior: { nom: "Naufragé", portrait: "assets/collection/portrait-skeleton-warrior.webp", carte: "PUSH", texte: "Fidèle depuis sa défaite" },
        heroSkeletonMage: { nom: "Meunier", portrait: "assets/collection/portrait-skeleton-mage.webp", carte: "MAGIC", texte: "Connaît les moulins" },
        heroSkeletonRogue: { nom: "Voltigeur", portrait: "assets/collection/portrait-skeleton-rogue.webp", carte: "MOVE", texte: "Marche avec le vent" }
      };
      const AV_CARTES = { MOVE: "assets/cartes/kaykit/deplacer-face.webp", PUSH: "assets/cartes/kaykit/pousser-gazon.webp", MAGIC: "assets/cartes/kaykit/magie-gazon.webp" };

      /* Région I. Coordonnées [ligne, colonne] sur 21 × 21 ; ligne 0 au nord.
         Ton village au sud-est, le camp du Gué au nord-est, le sanctuaire à
         l'ouest. Chaque île est dessinée à la main. */
      const AVENTURE_REGIONS = [{
        id: "levant",
        nom: "Les Îles du Levant",
        depart: [19, 19],
        village: { r: 20, c: 20 },
        iles: {
          // Le hameau et la prairie
          H1: [[20, 18], [20, 19], [19, 19], [19, 20]],
          H2: [[18, 18], [18, 19], [17, 18], [17, 19]],
          D1: [[18, 17], [18, 16], [17, 16], [17, 15]],
          H3: [[16, 18], [16, 17], [15, 17]],
          H4: [[14, 16], [14, 17], [15, 16]],
          // Le pont du Levant (pivot doré au milieu)
          P1: [[12, 15], [12, 16], [12, 17]],
          // La berge nord
          N1: [[10, 15], [10, 16], [9, 16]],
          N2: [[9, 17], [8, 17], [8, 18]],
          // L'arène du Gué
          R1: [[5, 17], [5, 18], [4, 17], [4, 18]],
          R8: [[5, 15], [5, 16], [6, 15]],
          R4: [[3, 15], [3, 16], [3, 17], [4, 16]],
          R2: [[2, 17], [2, 18], [1, 18]],
          RV: [[0, 19], [1, 19], [1, 20]],
          R5: [[2, 13], [2, 14], [3, 14]],
          R7: [[4, 14], [5, 14], [5, 13]],
          R6: [[2, 11], [2, 12], [1, 12]],
          R9: [[5, 12], [4, 12], [4, 11]],
          G: [[2, 10], [3, 10], [4, 10]],
          // Vers le sanctuaire
          W1: [[2, 9], [2, 8], [2, 7], [1, 8]],
          P2: [[0, 6], [1, 6], [2, 6]],
          T: [[5, 6], [5, 5], [6, 5]],
          S: [[1, 2], [2, 1], [2, 2], [2, 3], [3, 2]],
          // Îles lointaines, pour le paysage
          F1: [[13, 4], [13, 5], [14, 5]],
          F2: [[17, 9], [17, 10], [18, 10]],
          F3: [[9, 2], [9, 3], [10, 3]],
          F4: [[11, 19], [12, 19], [12, 20]],
          F5: [[15, 11], [16, 11], [16, 12]],
          F6: [[19, 12], [20, 12], [20, 13]]
        },
        ponts: { P1: [12, 16], P2: [2, 6], R5: [2, 14], R9: [4, 12] },
        // La berge d'où l'on prépare, le rectangle façonnable [r0, c0, r1, c1],
        // le cadrage [r, c, côté] et les quarts de tour permis dans l'arène.
        preparation: { berge: ["N1", "N2"], zone: [1, 9, 9, 19], cadre: [5.5, 15, 11], tours: 2 },
        arene: ["R1", "R8", "R4", "R2", "RV", "R5", "R7", "R6", "R9", "G"],
        sanctuaire: "S",
        objets: [
          { id: "ile-prairie", r: 17, c: 15, forme: [[0, 0], [1, 0], [1, 1]] },
          // Hors du chemin : on les atteint en se servant de la première île.
          { id: "ile-est", r: 12, c: 20, forme: [[0, 0], [1, 0], [2, 0]] },
          // Sous un rocher, à deux pas du départ : il faut un barbare.
          { id: "ile-rocher", r: 20, c: 18, forme: [[0, 0], [0, 1], [1, 0], [1, 1]] }
        ],
        rochers: [{ id: "rocher-hameau", r: 20, c: 18 }],
        // Deux voyageurs isolés à l'ouest ; un seul te suivra.
        rencontre: { places: [[15, 11], [16, 11]], modeles: ["hero3", "hero1", "hero2"] },
        rival: {
          id: "gue", nom: "LE GUÉ", modele: "hero2Hooded",
          portrait: "assets/collection/portrait-rogue-hooded.webp",
          gardiens: [[2, 14], [3, 17]], niveau: "normal",
          porte: [[2, 10], [3, 10], [4, 10]], village: { r: 0, c: 20 }
        },
        decor: [
          // prairie
          ["F:Tree_1_A", 17, 15, 1.1, .3, -.25, -.2], ["F:Tree_2_B", 18, 16, 1.0, 1.2, -.2, .2],
          ["F:Bush_1_A", 17, 16, 0.32, 0, 0.36, 0.36], ["F:Grass_1_A", 18, 17, 0.25, 0, 0.36, -0.36],
          ["F:Tree_3_A", 16, 18, .9, 2.1, .3, .25], ["F:Grass_2_A", 15, 17, 0.25, 1, -0.36, 0.36],
          ["F:Rock_1_C", 17, 19, 0.32, .4, 0.36, -0.36],
          ["F:Bush_2_B", 14, 17, 0.32, 2, 0.36, -0.36],
          // berge nord
          ["F:Tree_4_A", 10, 15, 1.15, .5, -.25, -.2], ["F:Rock_2_A", 8, 18, 0.32, 0, 0.36, -0.36],
          ["F:Bush_3_A", 9, 17, 0.32, 1, 0.36, 0.36], ["F:Grass_1_B", 9, 16, 0.25, 0, -0.36, -0.36],
          // camp du Gué
          ["MP:tent", 1, 18, .85, .9], ["MP:weaponrack", 5, 18, .5, .3, .2, -.25],
          ["MP:flag_red", 0, 19, 1.0, 0, -.2, -.2], ["MP:barrel", 2, 18, .32, 0, .25, -.25],
          ["MP:crate_A_big", 4, 18, .38, .5, .25, .25], ["F:Tree_Bare_1_B", 5, 13, 1.2, 2, -.2, .2],
          ["F:Rock_3_D", 1, 12, 0.32, 0, -0.36, -0.36], ["MP:target", 3, 15, .6, 1.2, -.3, -.3],
          ["F:Bush_1_C", 5, 14, 0.32, 0, -0.36, 0.36],
          // la Porte et l'ouest
          ["MB:neutral/wall_straight_gate", 3, 10, .95, Math.PI / 2],
          ["F:Tree_2_A", 1, 8, 1.0, 2.5, -.2, -.2], ["F:Rock_1_A", 2, 7, 0.32, 0, 0.36, 0.36],
          ["F:Tree_Bare_2_A", 6, 5, 1.2, 1.7], ["F:Rock_2_B", 5, 5, 0.32, 0, -0.36, 0.36],
          // le sanctuaire
          ["MB:yellow/building_tower_A_yellow", 1, 2, 1.35, 0], ["F:Rock_3_B", 3, 2, 0.32, .2, 0.36, 0.36],
          ["F:Bush_3_B", 2, 1, 0.32, 0, -0.36, -0.36],
          // îles lointaines
          ["F:Tree_1_B", 13, 5, 1.0, .3], ["F:Tree_Bare_1_A", 17, 10, 1.3, .8], ["F:Rock_1_D", 9, 3, .5, .3],
          ["F:Tree_3_B", 12, 19, .95, 1.1], ["F:Bush_2_C", 16, 12, .32, 0, .34, .34], ["F:Tree_4_B", 20, 12, 1.0, 2]
        ]
      }, {
        /* Région II. Tu arrives à l'est ; trois routes partent du carrefour A2
           et se rejoignent sur la berge (B1-B3) : au nord, courte et fissurée ;
           au centre, derrière un rocher ; au sud, longue et sûre, par deux
           ponts, avec deux voyageurs. */
        id: "brisants",
        nom: "Les Brisants",
        phrase: "Les îles fendues tombent derrière toi",
        depart: [10, 19],
        village: { r: 20, c: 20 },
        iles: {
          A1: [[9, 19], [10, 19], [10, 20], [11, 19]],
          A2: [[10, 18], [10, 17], [11, 17]],
          // Route du nord
          NF1: [[9, 17], [8, 17], [8, 16]],
          NF2: [[7, 16], [6, 16], [6, 15]],
          NF3: [[6, 14], [5, 14], [5, 13]],
          // Route du centre
          C1: [[10, 16], [10, 15], [11, 15]],
          C2: [[10, 14], [9, 14], [9, 13], [10, 13]],
          C3: [[10, 12]],
          // Route du sud
          S1: [[12, 17], [13, 17], [13, 16]],
          PA: [[15, 15], [15, 16], [15, 17]],
          S2: [[17, 16], [17, 15], [18, 15]],
          S3: [[17, 14], [17, 13], [18, 13]],
          S4: [[16, 13], [16, 12], [16, 11]],
          PB: [[14, 10], [14, 11], [14, 12]],
          S5: [[12, 11], [12, 10], [11, 10]],
          // La berge
          B1: [[10, 11], [10, 10], [9, 10]],
          B2: [[8, 10], [7, 10], [7, 11]],
          B3: [[6, 11], [5, 11], [6, 10]],
          // L'arène des Naufragés
          E1: [[7, 8], [7, 7], [6, 8]],
          E2: [[8, 7], [9, 7], [9, 6]],
          // Tournée, elle ouvre la voie de la Porte.
          E3: [[10, 4], [10, 5], [10, 6]],
          U1: [[6, 7], [5, 7], [5, 6]],
          U2: [[4, 6], [4, 5], [3, 5]],
          U3: [[3, 4], [3, 3], [2, 3]],
          U4: [[2, 2], [1, 2], [2, 1]],
          RV: [[0, 1], [1, 1], [1, 0]],
          M1: [[8, 5], [8, 4], [7, 4]],
          M0: [[5, 3], [5, 4], [6, 3]],
          M2: [[9, 3], [9, 2], [10, 2]],
          M3: [[11, 2], [11, 3]],
          // Le parvis, puis la Porte au bout.
          K: [[12, 3], [12, 4], [12, 5]],
          G: [[12, 0], [12, 1], [12, 2]],
          // Le sanctuaire
          W1: [[13, 4], [14, 4], [14, 3]],
          S: [[16, 3], [15, 3], [16, 2], [16, 4], [17, 3]],
          // Îles lointaines
          F1: [[2, 18], [2, 19], [3, 19]],
          F2: [[19, 19], [18, 19], [18, 20]],
          F3: [[19, 7], [19, 8], [18, 8]],
          F4: [[2, 11], [2, 12], [1, 12]],
          F5: [[14, 7], [15, 7]]
        },
        fissurees: ["NF1", "NF2", "NF3", "C3", "E2", "M1", "M3"],
        haltes: ["A1", "B1", "B2", "B3"],
        ponts: { PA: [15, 16], PB: [14, 11], E3: [10, 5], M1: [8, 5], M0: [5, 4] },
        preparation: { berge: ["B1", "B2", "B3"], zone: [1, 0, 13, 9], cadre: [7, 5.5, 14], tours: 2 },
        arene: ["E1", "E2", "E3", "U1", "U2", "U3", "U4", "RV", "M0", "M1", "M2", "M3", "K", "G"],
        sanctuaire: "S",
        // Plus la route est longue ou gardée, plus l'île trouvée sert au duel.
        objets: [
          { id: "ile-nord", r: 5, c: 13, forme: [[0, 0], [1, 0]] },
          { id: "ile-coeur", r: 9, c: 13, forme: [[0, 1], [1, 1], [2, 1], [2, 0]] },
          { id: "ile-sud", r: 12, c: 10, forme: [[0, 0], [0, 1], [1, 1]] }
        ],
        rochers: [{ id: "rocher-brisants", r: 10, c: 15 }],
        rencontre: { places: [[18, 15], [18, 13]], modeles: ["hero1", "hero2", "hero0", "hero3"] },
        rival: {
          id: "naufrages", nom: "LES NAUFRAGÉS", modele: "heroSkeletonWarrior",
          portrait: "assets/collection/portrait-skeleton-warrior.webp",
          gardiens: [[5, 6], [10, 4], [12, 4]], niveau: "hard",
          porte: [[12, 0], [12, 1], [12, 2]], village: { r: 0, c: 0 }
        },
        // Rien sur les îles fissurées : le décor ne tombe pas avec elles.
        decor: [
          ["F:Tree_Bare_1_A", 9, 19, 1.25, .4, -.2, -.2], ["MP:crate_long_empty", 11, 19, .3, .5, .1, .1],
          ["MP:barrel", 10, 20, .32, 0, .25, -.25], ["F:Rock_2_A", 11, 17, .34, .6, .32, .32],
          ["F:Tree_Bare_1_C", 11, 15, 1.2, 1.4], ["F:Rock_1_C", 9, 14, .34, 1, .3, -.32], ["F:Grass_1_A", 10, 13, .25, 0, -.34, .34],
          ["F:Tree_1_A", 13, 17, 1.05, .3, .22, .2], ["F:Bush_1_A", 12, 17, .32, 0, .34, -.34],
          ["F:Tree_2_B", 17, 16, 1.0, 1.2, .24, .22], ["F:Grass_2_A", 17, 14, .25, 1, .34, .34],
          ["F:Tree_3_A", 16, 13, .95, 2.1, .25, .25], ["F:Bush_2_B", 16, 11, .32, 2, -.34, .34],
          ["F:Rock_3_D", 12, 10, .34, .3, -.32, .32],
          ["F:Tree_4_A", 7, 11, 1.1, .5, .24, .2], ["MP:target", 5, 11, .55, 2.6, .2, -.2], ["F:Bush_3_A", 9, 10, .3, 1, .36, .36],
          ["MB:neutral/building_destroyed", 1, 1, .8, .6, 0, 0], ["MP:tent", 2, 3, .8, .4],
          ["MP:flag_green", 1, 0, 1.0, 0, -.2, -.2], ["MP:crate_open", 4, 6, .36, .5, .25, -.25],
          ["F:Tree_Bare_2_B", 5, 7, 1.15, 2, .24, -.2], ["F:Tree_Bare_1_B", 9, 2, 1.25, .9, -.2, .2], ["MP:barrel", 3, 5, .3, 0, .28, -.28],
          ["F:Rock_3_B", 6, 3, .34, .2, -.3, .3],
          ["MB:neutral/wall_straight_gate", 12, 1, .95, 0],
          ["F:Tree_2_A", 14, 3, 1.0, 2.5, -.2, .2], ["MB:yellow/building_tower_A_yellow", 17, 3, 1.35, 0],
          ["F:Bush_3_B", 16, 2, .32, 0, -.36, .36], ["F:Rock_1_A", 16, 4, .32, 0, .36, .36],
          ["F:Tree_1_B", 2, 19, 1.0, .3], ["F:Tree_Bare_2_A", 18, 19, 1.3, .8], ["F:Tree_3_B", 19, 8, .95, 1.1],
          ["F:Tree_4_B", 2, 12, 1.0, 2], ["F:Tree_Bare_1_A", 14, 7, 1.2, 1]
        ]
      }, {
        /* Région III. Départ au sud-ouest. Deux routes de moulins, par le nord
           (N1, N2) ou par l'est (E1, E2), se rejoignent à la berge (B1-B3).
           N0 et V sont hors du chemin : une île en plus chacune. Les moulins
           droits font pont un pas sur deux ; ceux en équerre (m2, m4) se
           prennent en marche. */
        id: "moulins",
        nom: "Les Moulins du Ciel",
        phrase: "Les moulins tournent à chacun de tes pas",
        depart: [18, 2],
        village: { r: 20, c: 0 },
        iles: {
          A1: [[18, 2], [18, 1], [17, 2], [19, 2]],
          m1: [[14, 2], [15, 2], [16, 2]],
          // Route du nord
          N1: [[13, 2], [12, 2], [12, 3]],
          m2: [[12, 6], [12, 5], [13, 5]],
          N0: [[10, 5], [9, 5], [9, 6]],
          N2: [[12, 7], [12, 8], [13, 8]],
          // Route de l'est
          E1: [[15, 4], [15, 5], [16, 5]],
          m3: [[16, 6], [16, 7], [16, 8]],
          V: [[18, 7], [18, 8], [19, 7]],
          E2: [[16, 9], [15, 9], [15, 10]],
          m4: [[14, 10], [13, 10], [13, 9]],
          // La berge
          B1: [[13, 12], [12, 12], [12, 13]],
          B2: [[12, 14], [11, 14], [11, 13]],
          B3: [[12, 15], [12, 16], [11, 16]],
          // L'arène des Meuniers. À l'arrêt, ses moulins relient l'entrée à la Porte.
          X1: [[9, 13], [9, 14], [8, 14]],
          a1: [[5, 14], [6, 14], [7, 14]],
          X2: [[6, 12], [6, 11], [7, 11]],
          a2: [[4, 10], [5, 10], [6, 10]],
          G: [[3, 10], [2, 10], [2, 9]],
          X4: [[4, 14], [3, 14], [3, 13]],
          a3: [[2, 11], [2, 12], [2, 13]],
          a4: [[3, 15], [3, 16], [3, 17]],
          X3: [[5, 16], [6, 16], [6, 17]],
          U2: [[4, 18], [5, 18], [6, 18]],
          U1: [[2, 19], [2, 18], [3, 18]],
          RV: [[0, 19], [1, 19], [1, 20]],
          // Le sanctuaire
          W1: [[2, 8], [2, 7], [3, 7]],
          S: [[3, 5], [3, 6], [2, 5], [4, 5], [3, 4]],
          // Îles lointaines
          F1: [[17, 14], [17, 15], [18, 15]],
          F2: [[8, 1], [8, 2], [7, 1]],
          F3: [[15, 18], [14, 18], [14, 19]],
          F4: [[19, 11], [20, 11]],
          F5: [[9, 19], [10, 19]]
        },
        moulins: { m1: [15, 2], m2: [12, 5], m3: [16, 7], m4: [13, 10], a1: [6, 14], a2: [5, 10], a3: [2, 12], a4: [3, 16] },
        // Depuis la berge, un quart de tour décale un moulin de l'arène.
        ponts: { a1: [6, 14], a2: [5, 10], a3: [2, 12], a4: [3, 16] },
        preparation: { berge: ["B1", "B2", "B3"], zone: [1, 9, 10, 20], cadre: [7, 14.5, 15], tours: 2 },
        arene: ["X1", "a1", "X2", "a2", "G", "X4", "a3", "a4", "X3", "U2", "U1", "RV"],
        sanctuaire: "S",
        objets: [
          { id: "ile-nord", r: 12, c: 8, forme: [[0, 0], [0, 1]] },
          { id: "ile-est", r: 15, c: 9, forme: [[0, 0], [0, 1], [1, 1]] },
          { id: "ile-pic", r: 9, c: 6, forme: [[0, 0], [1, 0], [2, 0], [2, 1]] },
          { id: "ile-carree", r: 18, c: 8, forme: [[0, 0], [0, 1], [1, 0], [1, 1]] }
        ],
        rival: {
          id: "meuniers", nom: "LES MEUNIERS", modele: "heroSkeletonMage",
          portrait: "assets/collection/portrait-skeleton-mage.webp",
          gardiens: [[3, 14], [6, 12], [5, 16], [2, 10]], niveau: "hard",
          porte: [[3, 10], [2, 10], [2, 9]], village: { r: 0, c: 20 }
        },
        // Rien sur les moulins : le décor ne tourne pas avec eux.
        decor: [
          ["F:Tree_1_A", 18, 1, 1.1, .3, -.25, -.2], ["F:Bush_1_A", 19, 2, .32, 0, .34, .34], ["F:Grass_1_A", 17, 2, .25, 0, -.34, -.34],
          ["F:Tree_3_A", 12, 2, 1, 2.1, -.25, -.25], ["F:Rock_1_C", 12, 3, .32, .4, .34, -.34],
          ["F:Tree_4_A", 9, 5, 1.15, .5, -.25, -.2], ["F:Rock_2_A", 10, 5, .32, 0, -.36, .34],
          ["F:Tree_2_B", 13, 8, 1, 1.2, .24, .22], ["MP:sack", 12, 7, .26, .4, -.3, -.32],
          ["F:Tree_2_A", 15, 5, 1, 2.5, .24, -.24], ["F:Bush_2_B", 16, 5, .32, 2, -.34, .34],
          ["F:Tree_1_B", 19, 7, 1, .3, -.2, .2], ["MP:wheelbarrow", 18, 7, .3, .9, -.24, .1],
          ["MP:crate_open", 16, 9, .34, .4, .22, .22], ["F:Grass_2_A", 15, 10, .25, 1, .34, .34],
          ["F:Tree_3_B", 13, 12, .95, 1.1, .24, .22], ["MP:target", 12, 16, .55, 2.6, .2, .2], ["F:Bush_3_A", 12, 14, .3, 1, .36, .36],
          ["MP:resource_lumber", 9, 13, .26, .5, -.24, .2], ["F:Tree_Bare_1_B", 7, 11, 1.15, 2, -.2, .2],
          ["MP:sack", 3, 13, .26, 0, -.3, -.3], ["F:Rock_3_D", 6, 17, .34, .3, .32, .32], ["MP:crate_A_big", 5, 18, .36, .5, .25, 0],
          ["MB:red/building_mine_red", 1, 19, .8, -.6], ["MP:tent", 2, 19, .8, .9], ["MP:flag_red", 0, 19, 1, 0, -.2, -.2], ["MP:barrel", 4, 18, .32, 0, .25, -.25],
          ["MB:neutral/wall_straight_gate", 2, 9, .95, Math.PI / 2],
          ["F:Tree_4_B", 3, 7, 1, 2, .2, .2], ["MB:yellow/building_tower_A_yellow", 2, 5, 1.35, 0],
          ["F:Bush_3_B", 3, 4, .32, 0, -.36, .36], ["F:Rock_1_A", 4, 5, .32, 0, .36, .36],
          ["MB:yellow/building_windmill_yellow", 17, 14, 1.5, .5], ["F:Tree_1_C", 18, 15, 1, .8],
          ["MB:red/building_windmill_red", 8, 1, 1.5, .9], ["F:Tree_2_C", 7, 1, .9, .3],
          ["MB:yellow/building_windmill_yellow", 14, 18, 1.5, -.4], ["F:Bush_2_C", 14, 19, .32, 0],
          ["F:Tree_Bare_2_A", 19, 11, 1.2, .8], ["F:Tree_4_C", 9, 19, 1, 1.4]
        ]
      }, {
        /* Région IV. Départ au sud-est. Route de l'ouest (K1, K2) ou du nord
           (K3, K4), l'une et l'autre avec une île en plus derrière un vent à
           retourner (O1, Q). Les deux mènent à la berge (B1-B3).
           Un couloir : ses cases dans l'ordre du vent, d'un bord à l'autre ;
           `contre` = il souffle d'abord dans l'autre sens. Toujours deux cases
           de vide au moins : l'Éclaireur en saute une. */
        id: "vents",
        nom: "La Côte des Vents",
        phrase: "Le vent t'emporte au bout de son couloir",
        depart: [18, 18],
        village: { r: 20, c: 20 },
        iles: {
          A1: [[18, 18], [18, 19], [17, 18], [19, 18]],
          A2: [[18, 17], [18, 16], [19, 17]],
          A3: [[16, 18], [16, 19], [15, 19]],
          // Route de l'ouest
          H1: [[17, 15], [16, 15], [16, 14]],
          C1: [[18, 13], [18, 12], [17, 12]],
          C2: [[17, 11], [16, 11], [16, 10], [16, 9]],
          O1: [[19, 9], [19, 10], [20, 9], [20, 8]],
          // Route du nord
          E1: [[13, 18], [12, 18], [12, 19]],
          E2: [[12, 17], [12, 16]],
          E3: [[11, 19], [10, 19], [11, 18]],
          Q: [[7, 19], [6, 19], [6, 20]],
          H5: [[9, 20], [10, 20]],
          H4: [[11, 15], [10, 15], [10, 14]],
          // La berge
          B1: [[12, 9], [13, 9], [13, 10]],
          B2: [[12, 10], [11, 10], [11, 11]],
          B3: [[12, 11], [12, 12], [12, 13], [11, 12]],
          // L'arène des Voltigeurs
          X1: [[9, 11], [9, 10], [8, 10]],
          X2: [[7, 10], [6, 10], [6, 9]],
          X3: [[6, 12], [6, 13], [5, 13]],
          X4: [[4, 13], [4, 14]],
          X5: [[6, 7], [6, 6], [5, 6]],
          X6: [[3, 8], [3, 9], [4, 9], [5, 9]],
          X8: [[3, 10], [3, 11], [3, 12]],
          X9: [[3, 13], [3, 14], [2, 14]],
          U1: [[2, 1], [2, 2], [3, 2]],
          U2: [[4, 2], [5, 2], [5, 3], [6, 3]],
          U3: [[3, 3], [3, 4]],
          RV: [[0, 1], [1, 1], [1, 0]],
          G: [[2, 15], [3, 15], [4, 15]],
          // Le sanctuaire
          W1: [[3, 16]],
          S: [[3, 18], [2, 18], [4, 18], [3, 19]],
          // Îles lointaines
          F1: [[18, 3], [18, 4], [19, 4]],
          F2: [[12, 3], [12, 4], [11, 3]],
          F3: [[15, 5], [15, 6]],
          F4: [[0, 9], [0, 10]],
          F5: [[8, 14], [8, 15]]
        },
        vents: {
          K1: { cases: [[18, 16], [18, 15], [18, 14], [18, 13]], girouette: [17, 15] },
          K2: { cases: [[13, 9], [14, 9], [15, 9], [16, 9], [17, 9], [18, 9], [19, 9]], girouette: [16, 10] },
          K3: { cases: [[16, 18], [15, 18], [14, 18], [13, 18]], girouette: [15, 19] },
          K4: { cases: [[12, 16], [12, 15], [12, 14], [12, 13]], girouette: [11, 15], contre: true },
          K5: { cases: [[7, 19], [8, 19], [9, 19], [10, 19]], girouette: [9, 20] },
          K6: { cases: [[3, 16], [3, 17]] },
          V1: { cases: [[6, 11], [6, 10], [6, 9], [6, 8], [6, 7], [6, 6], [6, 5], [6, 4]], girouette: [5, 6], arene: true },
          V2: { cases: [[3, 3], [3, 4], [3, 5], [3, 6], [3, 7]], girouette: [2, 2], arene: true },
          V3: { cases: [[2, 12], [3, 12], [4, 12], [5, 12]], girouette: [2, 14], arene: true }
        },
        ponts: {},
        preparation: { berge: ["B1", "B2", "B3"], zone: [1, 0, 10, 16], cadre: [6.5, 8.5, 16], tours: 2 },
        arene: ["X1", "X2", "X3", "X4", "X5", "X6", "X8", "X9", "U1", "U2", "U3", "RV", "G"],
        sanctuaire: "S",
        objets: [
          // Au milieu du vide : on la prend en vol.
          { id: "ile-vol", r: 18, c: 14, forme: [[0, 0], [1, 0]] },
          { id: "ile-nord", r: 12, c: 18, forme: [[0, 0], [1, 0], [1, 1]] },
          { id: "ile-sud", r: 20, c: 8, forme: [[0, 0], [0, 1], [0, 2]] },
          { id: "ile-aire", r: 6, c: 20, forme: [[0, 0], [0, 1], [1, 0], [1, 1]] }
        ],
        rival: {
          id: "voltigeurs", nom: "LES VOLTIGEURS", modele: "heroSkeletonRogue",
          portrait: "assets/collection/portrait-skeleton-rogue.webp",
          gardiens: [[3, 14], [3, 4], [4, 14], [5, 6]], niveau: "hard",
          porte: [[2, 15], [3, 15], [4, 15]], village: { r: 0, c: 0 }
        },
        decor: [
          ["F:Tree_1_A", 18, 19, 1.1, .3, .22, -.2], ["F:Bush_1_A", 19, 18, .32, 0, .34, .34], ["F:Grass_1_A", 17, 18, .25, 0, -.34, -.34],
          ["F:Tree_2_B", 19, 17, 1, 1.2, -.2, .22], ["F:Rock_1_C", 18, 12, .32, .4, -.34, .34],
          ["F:Tree_3_A", 17, 12, 1, 2.1, .24, -.25], ["F:Bush_2_B", 17, 11, .32, 2, -.34, .34],
          ["F:Tree_4_A", 19, 10, 1.15, .5, .25, .2], ["MP:barrel", 20, 8, .3, 0, -.28, -.28],
          ["F:Tree_2_A", 16, 14, 1, 2.5, -.2, 0], ["F:Tree_1_B", 12, 19, 1, .3, .24, .2], ["F:Rock_2_A", 11, 18, .32, 0, -.32, -.32],
          ["F:Tree_3_B", 6, 20, .9, 1.1, .26, -.24], ["F:Bush_3_A", 6, 19, .3, 1, -.34, -.34],
          ["F:Tree_4_C", 10, 14, 1, 1.4, .1, 0],
          ["F:Tree_Bare_1_A", 13, 10, 1.15, .4, .24, .22], ["MP:target", 11, 12, .55, 2.6, .22, -.22], ["F:Grass_2_A", 12, 11, .25, 1, .34, .34],
          ["MP:crate_A_big", 9, 10, .36, .5, -.25, .22], ["F:Rock_3_D", 7, 10, .3, .3, .34, -.32],
          ["F:Tree_Bare_1_B", 6, 13, 1.1, 2, .25, .22], ["F:Bush_1_C", 4, 14, .3, 0, .34, .34], ["MP:crate_open", 3, 9, .34, .4, .24, -.24],
          ["F:Tree_Bare_2_B", 5, 2, 1.15, 2, -.2, .2], ["MP:weaponrack", 2, 1, .5, .3, -.2, .25],
          ["MB:neutral/building_scaffolding", 1, 1, .9, .3], ["MP:tent", 4, 2, .75, .9, -.1, 0], ["MP:flag_red", 1, 0, 1, 0, -.2, -.2],
          ["MB:neutral/wall_straight_gate", 3, 15, .95, Math.PI / 2],
          ["MB:yellow/building_tower_A_yellow", 2, 18, 1.35, 0], ["F:Bush_3_B", 4, 18, .32, 0, .34, .34], ["F:Rock_1_A", 3, 19, .32, 0, .34, -.34],
          ["F:Tree_1_C", 18, 3, 1.1, .8], ["F:Rock_1_D", 19, 4, .5, .3], ["F:Tree_2_C", 12, 4, 1, .3], ["F:Tree_Bare_2_A", 11, 3, 1.2, .8],
          ["F:Tree_4_B", 15, 5, 1, 2], ["F:Tree_3_A", 0, 10, .9, 1], ["F:Tree_1_A", 8, 15, 1, 2]
        ]
      }];

      let aventurePreparation = false;
      let AV = null;          // le monde de la région en cours
      let avOccupe = false;   // marche, rotation ou annonce en cours

      function aventure(source = state) {
        return source?.rules?.aventure || null;
      }
      const aventureDuel = (source = state) => !!aventure(source)?.duel;
      const avRegionDe = id => AVENTURE_REGIONS.find(r => r.id === id) || AVENTURE_REGIONS[0];
      const avRegion = () => avRegionDe(AV?.region || aventure()?.region); // dans le Worker, pas d'AV
      const avRegionSuivante = id => AVENTURE_REGIONS[AVENTURE_REGIONS.indexOf(avRegionDe(id)) + 1] || null;
      const avNumero = () => ["I", "II", "III", "IV"][AVENTURE_REGIONS.indexOf(avRegion())];

      /* ---------- Sauvegarde continue --------------------------------------- */
      function avLire() {
        try { return JSON.parse(localStorage.getItem(AVENTURE_CLE)) || null; } catch (_) { return null; }
      }
      function avEcrire() {
        if (!AV || !state || !aventure()) return;
        const heros = characterById(AV.herosId);
        if (!heros) return;
        AV.pos = [heros.r, heros.c];
        AV.iles = state.islands.filter(is => is.avCle).map(is => ({ cle: is.avCle, cells: is.cells.map(([r, c]) => [r, c]), sac: is.avSac || null }));
        AV.compagnons = (state.characters || []).filter(g => g.avRecrue).map(g => ({ modele: g.modele, r: g.r, c: g.c, portrait: g.avPortrait }));
        AV.rivaux = (state.characters || []).filter(g => g.avRival).map(g => [g.r, g.c]);
        try { localStorage.setItem(AVENTURE_CLE, JSON.stringify(AV)); } catch (_) { }
      }

      /* ---------- Hooks : taille, règles, rendu ------------------------------ */
      const aventureNormalizeBase = normalizeBoardSize;
      normalizeBoardSize = function normalizeBoardSizeAventure(taille) {
        // Le Worker du CPU reçoit la taille avant la position : il l'accepte telle quelle.
        if ((aventurePreparation || aventure() || MOTEUR_DANS_WORKER) && Number(taille) === AVENTURE_GRID) return AVENTURE_GRID;
        return aventureNormalizeBase(taille);
      };
      const aventureIsSanctuaryBase = isSanctuary;
      isSanctuary = function isSanctuaryAventure(r, c) {
        return aventure() ? false : aventureIsSanctuaryBase(r, c);
      };
      // Pas de pose d'île en duel, et la partie ne s'arrête jamais faute de place.
      const aventureLimiteBase = islandLimitReachedForPlayer;
      islandLimitReachedForPlayer = function islandLimitReachedForPlayerAventure(playerId) {
        return aventure() ? true : aventureLimiteBase(playerId);
      };
      const aventureFinPoseBase = finParPoseImpossible;
      finParPoseImpossible = function finParPoseImpossibleAventure(playerId) {
        return aventure() ? false : aventureFinPoseBase(playerId);
      };
      // En duel, le « village » du voyageur est la Porte de l'arène.
      const aventureCasesVillageBase = cornerCrownCellsForVillage;
      cornerCrownCellsForVillage = function cornerCrownCellsForVillageAventure(village) {
        const av = aventure();
        if (av?.duel && village && state?.players?.[0]
          && villagesForPlayer(state.players[0]).some(v => v.r === village.r && v.c === village.c)) {
          return av.porte.map(([r, c]) => [r, c]);
        }
        return aventureCasesVillageBase(village);
      };
      // Un rival à la Porte n'interdit pas le sanctuaire, et l'inverse.
      const aventureCasesDeBase = villageCellsContaining;
      villageCellsContaining = function villageCellsContainingAventure(player, r, c) {
        const cases = aventureCasesDeBase(player, r, c);
        if (!cases || !aventureDuel() || player?.id !== 0) return cases;
        const estPorte = p => avRegion().rival.porte.some(q => q[0] === p[0] && q[1] === p[1]);
        return cases.filter(p => estPorte(p) === estPorte([r, c]));
      };
      // Un seul point décide du duel (aussi dans les calculs du CPU).
      const aventureScoreBase = scoreCrownForPlayer;
      scoreCrownForPlayer = function scoreCrownForPlayerAventure(player, char, throughExit = false, artifact = artifactCarriedBy(char?.id), options = {}) {
        if (!aventureDuel()) return aventureScoreBase(player, char, throughExit, artifact, options);
        player.score = 1;
        state.winner = player.id;
        if (!ilyosSimulationActive) setTimeout(() => avFinDuel(player.id === 0), 900);
        return undefined;
      };
      // La couronne ne retourne jamais au centre : elle revient au héros.
      const aventureResetBase = resetArtifactObject;
      resetArtifactObject = function resetArtifactObjectAventure(artifact) {
        if (!aventure() || !artifact) return aventureResetBase(artifact);
        const heros = (state.characters || []).find(g => g.id === AV?.herosId) || (state.characters || []).find(g => g.avHeros);
        // En duel, une couronne poussée dans le vide reste au bord le plus proche.
        const bord = aventureDuel() && artifact === state.artifact ? avCaseLibreProche(artifact.r, artifact.c) : null;
        if (bord) {
          artifact.active = true;
          artifact.carrierId = null;
          [artifact.r, artifact.c] = bord;
        } else if (heros && artifact === state.artifact) {
          artifact.active = true;
          artifact.carrierId = heros.id;
          artifact.r = heros.r;
          artifact.c = heros.c;
        } else {
          artifact.active = false;
          artifact.carrierId = null;
        }
      };
      // Chaque gardien de l'aventure garde son propre modèle KayKit.
      const aventureHerosAssetBase = resolveHeroAssetKey;
      resolveHeroAssetKey = function resolveHeroAssetKeyAventure(character, index) {
        if (aventure() && character?.modele && KAYKIT_ASSETS[character.modele]) {
          return character.modele;
        }
        return aventureHerosAssetBase(character, index);
      };
      // Le portrait du HUD est celui du héros choisi et du rival de la région.
      const aventurePortraitBase = progressionPortraitDuJoueur;
      progressionPortraitDuJoueur = function progressionPortraitDuJoueurAventure(joueur) {
        if (!aventure() || !AV || !joueur) return aventurePortraitBase(joueur);
        return joueur.id === 0 ? avPortraitHeros() : avRegion().rival.portrait;
      };
      // Pas de plongeon d'ouverture : on arrive déjà auprès du héros.
      const aventurePlongeeBase = kaykitPlongeeOuverture;
      kaykitPlongeeOuverture = function kaykitPlongeeOuvertureAventure(...args) {
        if (aventurePreparation || aventure()) return false;
        return aventurePlongeeBase(...args);
      };
      // Duel : une seule couronne à gagner, pas trois.
      const aventureScoreHudBase = rotationScoreHud;
      rotationScoreHud = function rotationScoreHudAventure(joueur) {
        if (!aventureDuel()) return aventureScoreHudBase(joueur);
        const gagne = (joueur?.score || 0) > 0;
        return `<span class="hud-v2-balises-score av-score${gagne ? " is-gagne" : ""}" title="Une couronne décide du duel">${AV_COURONNE_SVG}</span>`;
      };
      // La sauvegarde de l'aventure est la sienne : pas de « Reprendre » classique.
      const aventureSaveBase = saveLocalSessionNow;
      saveLocalSessionNow = function saveLocalSessionNowAventure(...args) {
        if (aventure()) return;
        return aventureSaveBase(...args);
      };

      /* ---------- Mise en place du monde ------------------------------------ */
      function avAjouterIle(cle, cells) {
        const id = tutoAddIsland(cells, 0);
        const ile = state.islands.find(is => is.id === id);
        ile.avCle = cle;
        return ile;
      }

      function avInstaller() {
        const region = avRegion();
        state.rules = { ...(state.rules || {}), disableSecondCrown: true, aventure: { region: region.id, duel: false, porte: region.rival.porte } };
        state.players[0].name = "VOYAGEUR";
        state.players[1].name = region.rival.nom;
        state.players[1].isAI = true;
        state.players[1].nomPropre = true;
        state.players[1].aiDifficulty = region.rival.niveau;
        state.players[0].villages = [{ ...region.village }];
        state.players[0].village = { ...region.village };
        state.players[1].villages = [{ ...region.rival.village }];
        state.players[1].village = { ...region.rival.village };
        state.players.forEach(p => { p.score = 0; });
        state.islands = [];
        state.characters = [];
        const sauvees = new Map((AV.iles || []).filter(i => !i.sac).map(i => [i.cle, i.cells]));
        Object.entries(region.iles).filter(([cle]) => !AV.tombees.includes(cle)).forEach(([cle, cells]) => avAjouterIle(cle, sauvees.get(cle) || cells));
        (AV.iles || []).filter(i => i.sac).forEach(i => {
          const ile = avAjouterIle(i.cle, i.cells);
          ile.avSac = i.sac;
        });
        const [hr, hc] = AV.pos || region.depart;
        state.characters.push({ id: "av-heros", player: 0, r: hr, c: hc, modele: AV.heros, avHeros: true });
        AV.herosId = "av-heros";
        (AV.compagnons || []).forEach((g, i) => {
          // Arrivée dans une région : la troupe se range autour du héros.
          const [r, c] = g.r == null ? avCaseLibreProche(hr, hc) : [g.r, g.c];
          state.characters.push({ id: `av-compagnon-${i}`, player: 0, r, c, modele: g.modele, avRecrue: true, avPortrait: g.portrait });
        });
        if (!AV.vaincus.includes(region.rival.id)) avPlacerRival(AV.rivaux?.length ? AV.rivaux : region.rival.gardiens);
        avPlacerEtrangers();
        state.nextCharId = 400;
        state.currentPlayer = 0;
        state.round = 1;
        state.artifact.active = true;
        state.artifact.carrierId = "av-heros";
        state.artifact.r = hr;
        state.artifact.c = hc;
        if (state.secondArtifact) { state.secondArtifact.active = false; state.secondArtifact.carrierId = null; }
        state.couronnesEnAttente = [];
        state.islandPlacedThisTurn = true;
        // Modèles différés (rival, recrues) : chargés dès l'arrivée.
        [region.rival.modele, ...avModelesRencontre(), AV.heros, ...(AV.compagnons || []).map(g => g.modele)]
          .forEach(m => { try { ensureKayKitAsset(m); } catch (_) { } });
      }

      // Le rival attend chez lui, visible de loin : on prépare en le voyant.
      function avPlacerRival(places) {
        const rival = avRegion().rival;
        const modele = rival.modele;
        places.forEach(([r, c], i) => {
          if (characterAt(r, c)) return;
          state.characters.push({ id: `av-${rival.id}-${i}`, player: 1, r, c, modele, avRival: rival.id });
        });
      }

      // Les deux voyageurs croisés : jamais le même personnage que le héros.
      function avModelesRencontre() {
        const deja = [AV.heros, ...(state?.characters || []).filter(g => g.avRecrue).map(g => g.modele)];
        return AV.rencontre || !avRegion().rencontre ? [] : avRegion().rencontre.modeles.filter(m => !deja.includes(m)).slice(0, 2);
      }
      function avPlacerEtrangers() {
        const places = avRegion().rencontre?.places || [];
        avModelesRencontre().forEach((modele, i) => {
          const [r, c] = places[i];
          if (characterAt(r, c)) return;
          state.characters.push({ id: `av-etranger-${i}`, player: 0, r, c, modele, avEtranger: true });
        });
      }

      /* ---------- Îles fissurées --------------------------------------------- */
      // L'arène gagnée se ressoude : plus rien n'y tombe.
      const avFissuree = ile => !!ile && (avRegion().fissurees || []).includes(ile.avCle)
        && !(avRegion().arene.includes(ile.avCle) && AV.vaincus.includes(avRegion().rival.id));
      const avOccupee = ile => (state.characters || []).some(g => ile.cells.some(([r, c]) => r === g.r && c === g.c));

      function avFaireTomber(ile) {
        if (!ilyosSimulationActive) effondrementAnimerChute(ile);
        state.islands = state.islands.filter(is => is.id !== ile.id);
        if (state.selectedIslandId === ile.id) state.selectedIslandId = null;
        const couronne = state.artifact;
        if (couronne?.active && !couronne.carrierId && ile.cells.some(([r, c]) => r === couronne.r && c === couronne.c)) resetArtifactObject(couronne);
      }
      // En voyage : `cases` = celles que la troupe vient de fouler.
      function avEffondrer(cases) {
        if (!avRegion().fissurees) return;
        state.islands.filter(avFissuree).forEach(ile => {
          const foulee = AV.foulees.includes(ile.avCle)
            || ile.cells.some(([r, c]) => cases.some(p => p[0] === r && p[1] === c));
          if (!foulee) return;
          if (!AV.foulees.includes(ile.avCle)) AV.foulees.push(ile.avCle);
          if (avOccupee(ile)) return;
          AV.tombees.push(ile.avCle);
          avFaireTomber(ile);
        });
      }
      // En duel, à l'ouverture d'un tour. Tout est dans les règles : le CPU le voit.
      function avEffondrerDuel() {
        const av = aventure();
        if (!av.fissures?.length) return;
        const foulees = new Set(av.foulees || []);
        state.islands.filter(is => av.fissures.includes(is.id)).forEach(ile => {
          if (avOccupee(ile)) foulees.add(ile.id);
          else if (foulees.has(ile.id)) { foulees.delete(ile.id); avFaireTomber(ile); }
        });
        avMajRegle({ foulees: [...foulees] });
      }
      /* ---------- Moulins ---------------------------------------------------- */
      // En duel, la règle porte la liste (le CPU la voit) ; en voyage, la région.
      function avMoulins() {
        const av = aventure();
        const liste = av?.duel ? (av.moulins || []).map(m => [state.islands.find(is => is.id === m.id), [m.r, m.c]])
          : Object.entries(avRegion().moulins || {}).map(([cle, p]) => [state.islands.find(is => is.avCle === cle), p]);
        const gagnee = AV?.vaincus.includes(avRegion().rival.id);
        return liste.filter(([ile, p]) => ile && ile.cells.some(([r, c]) => r === p[0] && c === p[1])
          && !(gagnee && avRegion().arene.includes(ile.avCle)));
      }
      // Un quart de tour chacun ; rend true si quelque chose a bougé.
      function avTournerMoulins() {
        const tournes = [];
        avMoulins().forEach(([ile, [pr, pc]]) => {
          const rotation = calculateIslandRotationAroundPivot(ile, pr, pc, 1, 1);
          if (!rotation.valid) return;
          avAppliquerRotation(ile, rotation);
          tournes.push([ile, pr, pc]);
        });
        if (!tournes.length || ilyosSimulationActive) return tournes.length > 0;
        tournes.forEach(([ile, pr, pc]) => playIslandMagicRotation(ile.id, 90, pr, pc, 500));
        playSfx("island");
        kaykitGelerCalqueIles(true);
        setTimeout(() => kaykitGelerCalqueIles(false), 500);
        return true;
      }
      function avAppliquerRotation(ile, rotation) {
        ile.cells = rotation.absCells;
        ile.relCells = rotation.relCells;
        ile.anchor = rotation.anchor;
        (rotation.characterMoves || []).forEach(d => { d.char.r = d.r; d.char.c = d.c; });
        (rotation.artifactMoves || []).forEach(d => { d.artifact.r = d.r; d.artifact.c = d.c; });
      }
      // Un pas du voyage : les moulins tournent, puis `suite`.
      function avPasDesMoulins(suite) {
        if (!avTournerMoulins()) return suite();
        avOccupe = true;
        AV.piste = [];
        renderAll();
        setTimeout(() => {
          avOccupe = false;
          renderAll();
          const heros = avHeros();
          if (heros) avCadrer(heros.r, heros.c, 500);
          suite();
        }, 520);
      }

      /* ---------- Vents ------------------------------------------------------ */
      // Couloirs actifs, cases dans l'ordre du souffle ; `fin` = première case
      // après le couloir. En duel, la règle porte la liste (le CPU la voit).
      function avVents() {
        const av = aventure();
        if (av?.duel) return av.vents || [];
        const gagnee = AV?.vaincus.includes(avRegion().rival.id);
        return Object.entries(avRegion().vents || {}).filter(([, v]) => !(gagnee && v.arene)).map(([id, v]) => {
          const cases = !!v.contre !== !!AV?.vents?.[id] ? [...v.cases].reverse() : v.cases;
          const [a, b] = cases;
          const d = [b[0] - a[0], b[1] - a[1]];
          const bout = cases[cases.length - 1];
          return { id, cases, d, fin: [bout[0] + d[0], bout[1] + d[1]], girouette: v.girouette || null, arene: !!v.arene };
        });
      }
      const avDansVent = (r, c) => avVents().some(v => v.cases.some(p => p[0] === r && p[1] === c));
      const avGirouetteEn = (r, c) => avVents().find(v => v.girouette && v.girouette[0] === r && v.girouette[1] === c) || null;
      function avGirouetteActive(vent) {
        if (vent.arene) return avPrepare() && AV.tours > 0;
        return avPortee(...vent.girouette);
      }

      // Le trajet d'un gardien pris dans un couloir : jusqu'au bout, ou jusqu'à
      // la case qui précède un autre gardien.
      function avVol(vent, r, c) {
        const i = vent.cases.findIndex(p => p[0] === r && p[1] === c);
        if (i < 0) return [];
        const vol = [];
        for (const p of [...vent.cases.slice(i + 1), vent.fin]) {
          if (!inside(...p) || characterAt(...p)) break;
          vol.push(p);
        }
        return vol;
      }
      // En duel, à l'ouverture de ton tour : les deux camps, le plus avancé d'abord.
      function avSoufflerDuel() {
        const emportes = new Set();
        let souffle = false;
        avVents().forEach(vent => {
          [...vent.cases].reverse().forEach(([r, c]) => {
            const g = characterAt(r, c);
            if (!g || emportes.has(g.id)) return;
            const vol = avVol(vent, r, c);
            if (!vol.length) return;
            emportes.add(g.id);
            souffle = true;
            const [fr, fc] = vol[vol.length - 1];
            if (!isLand(fr, fc)) {
              // Arrêté au-dessus du vide : la couronne reste sur la dernière terre.
              const [br, bc] = [...vol].reverse().find(p => isLand(...p)) || [r, c];
              g.r = br; g.c = bc;
              removeCharacterFromGame(g, br, bc, { dr: vent.d[0], dc: vent.d[1], toR: fr, toC: fc });
              return;
            }
            g.r = fr; g.c = fc;
            resolveArtifactForCharacter(g);
            queueKayKitActionAnimation(g.id, "move", 200 + vol.length * 130, { r: fr, c: fc }, vol, null, [r, c]);
          });
        });
        if (souffle && !ilyosSimulationActive) playSfx("move");
      }
      // Près du héros, reliée à lui par la terre et à l'abri du vent.
      function avPlaceTroupe(r, c, g) {
        const vues = new Set([avCle(r, c)]);
        const file = [[r, c]];
        while (file.length) {
          const [pr, pc] = file.shift();
          if (!avDansVent(pr, pc) && !state.characters.some(o => o !== g && o.r === pr && o.c === pc)) return [pr, pc];
          [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => {
            const n = [pr + dr, pc + dc];
            if (!isLand(...n) || vues.has(avCle(...n)) || avDansArene(...n)) return;
            vues.add(avCle(...n));
            file.push(n);
          });
        }
        return avCaseLibreProche(r, c, g);
      }
      // En voyage : le héros s'envole, la troupe le rejoint à l'abri du vent.
      function avSoufflerVoyage() {
        const heros = avHeros();
        const vent = heros && avVents().find(v => v.cases.some(p => p[0] === heros.r && p[1] === heros.c));
        const vol = vent ? avVol(vent, heros.r, heros.c) : [];
        // Au voyage, on ne tombe pas : on s'agrippe à la dernière terre.
        while (vol.length && !isLand(...vol[vol.length - 1])) vol.pop();
        if (!vol.length) return false;
        const depart = [heros.r, heros.c];
        const duree = 260 + vol.length * 150;
        avOccupe = true;
        AV.piste = [];
        [heros.r, heros.c] = vol[vol.length - 1];
        state.characters.filter(g => g.avRecrue).forEach((g, i) => {
          const de = [g.r, g.c];
          const place = avPlaceTroupe(heros.r, heros.c, g);
          if (!place || (place[0] === g.r && place[1] === g.c)) return;
          [g.r, g.c] = place;
          queueKayKitActionAnimation(g.id, "move", duree + 120 * (i + 1), { r: g.r, c: g.c }, [depart, ...vol.slice(0, -1), place], null, de);
        });
        playMovePath(vol, duree);
        queueKayKitActionAnimation(heros.id, "move", duree, { r: heros.r, c: heros.c }, vol, () => {
          avOccupe = false;
          renderAll();
          avApresMarche(vol, false);
        }, depart);
        avCadrer(heros.r, heros.c, Math.max(500, duree));
        renderAll();
        return true;
      }
      function avTournerVent(vent) {
        if (vent.arene) AV.tours -= 1;
        AV.vents[vent.id] = !AV.vents[vent.id];
        queueKayKitActionAnimation(AV.herosId, "magic", 1000, { r: vent.girouette[0], c: vent.girouette[1] });
        playSfx("magic");
        renderAll();
        avEcrire();
        avSync3D();
      }

      // Après la victoire, la Porte doit rester atteignable : l'arène reprend sa
      // forme d'avant le duel, à défaut sa forme d'origine.
      function avRouvrirArene(photo) {
        const region = avRegion();
        const heros = avHeros();
        if (!heros) return;
        const ouverte = () => region.rival.porte.some(([r, c]) => (heros.r === r && heros.c === c) || avChemin([heros.r, heros.c], [r, c]));
        const poser = iles => {
          state.islands = iles;
          state.characters.forEach(g => {
            const seul = !state.characters.some(o => o !== g && o.r === g.r && o.c === g.c);
            if (isLand(g.r, g.c) && seul) return;
            const place = avCaseLibreProche(g.r, g.c, g);
            if (place) [g.r, g.c] = place;
          });
          if (kaykit3D) kaykit3D.islandsSignature = null;
        };
        if (photo?.iles) poser(photo.iles);
        if (ouverte()) return;
        AV.sac.forEach(p => { p.pose = false; });
        poser(state.islands.filter(is => !is.avSac && !region.arene.includes(is.avCle)));
        region.arene.forEach(cle => avAjouterIle(cle, region.iles[cle]));
        poser(state.islands);
        // Resté de l'autre côté d'un vent retombé : le héros rejoint la Porte.
        if (ouverte()) return;
        const seuil = avCaseLibreProche(...region.rival.porte[1], heros);
        if (seuil) [heros.r, heros.c] = seuil;
      }

      /* ---------- Dons et relève --------------------------------------------- */
      const avDon = modeles => (state?.characters || []).some(g => g.player === 0 && !g.avEtranger && modeles.includes(g.modele));
      const avSaute = () => avDon(["hero2", "hero2Hooded"]);
      const avToursPermis = () => avRegion().preparation.tours + (avDon(["hero1"]) ? 1 : 0);
      const avMajRegle = champs => { state.rules = { ...state.rules, aventure: { ...aventure(), ...champs } }; };

      // Case de terre libre la plus proche (la case elle-même comprise), à
      // l'abri du vent si possible.
      function avCaseLibreProche(r, c, exclu = null) {
        let mieux = null, dMin = Infinity;
        const abri = avVents().length > 0;
        state.islands.forEach(ile => ile.cells.forEach(([ir, ic]) => {
          const d = Math.abs(ir - r) + Math.abs(ic - c) + (abri && avDansVent(ir, ic) ? 3 : 0);
          if (d >= dMin || state.characters.some(g => g !== exclu && g.r === ir && g.c === ic)) return;
          dMin = d; mieux = [ir, ic];
        }));
        return mieux;
      }

      const aventureRetirerBase = removeCharacterFromGame;
      removeCharacterFromGame = function removeCharacterFromGameAventure(char, ...args) {
        const av = aventure();
        if (!av?.duel || !char || char.creature) return aventureRetirerBase(char, ...args);
        // Chevalier : sa première chute du duel, il se rattrape.
        if (char.player === 0 && char.modele === "hero0" && !av.rattrape) {
          const bord = avCaseLibreProche(char.r, char.c, char);
          if (bord) {
            avMajRegle({ rattrape: true });
            [char.r, char.c] = bord;
            const couronne = artifactCarriedBy(char.id);
            if (couronne) [couronne.r, couronne.c] = bord;
            if (!ilyosSimulationActive) playSfx("victory");
            return undefined;
          }
        }
        if (!(av.tombes || []).includes(char.id)) {
          avMajRegle({ releve: [...(av.releve || []), { ...char }], tombes: [...(av.tombes || []), char.id] });
        }
        return aventureRetirerBase(char, ...args);
      };

      // 1 : ton héros ne se relèvera plus ; 0 : plus aucun rival ; null sinon.
      function avIssueParChute() {
        const tous = [...state.characters, ...(aventure()?.releve || [])];
        if (!tous.some(g => g.avHeros)) return 1;
        return tous.some(g => g.player === 1 && !g.creature) ? null : 0;
      }

      // Les tombés d'un camp reviennent à leur point d'entrée.
      function avRelever(camp) {
        const av = aventure();
        const siens = (av?.releve || []).filter(g => g.player === camp);
        if (!siens.length) return;
        const v = avRegion().rival.village;
        const [er, ec] = camp === 0 ? (av.entree || avRegion().depart) : [v.r, v.c];
        siens.forEach(g => {
          const place = avCaseLibreProche(er, ec);
          if (place) state.characters.push({ ...g, r: place[0], c: place[1] });
        });
        avMajRegle({ releve: av.releve.filter(g => g.player !== camp) });
      }

      // Ouverture d'un tour de duel : relève du camp, puis les cartes de la
      // troupe (une par don), qui ne restent jamais dans son paquet.
      const aventureOuvertureBase = applyTurnStartCore;
      applyTurnStartCore = function applyTurnStartCoreAventure(options) {
        const joueur = state.players[state.currentPlayer];
        const concerne = aventureDuel() && joueur?.id === 0;
        if (concerne) {
          const propre = carte => !String(carte.id).startsWith("AV-");
          joueur.deck = joueur.deck.filter(propre);
          joueur.discard = joueur.discard.filter(propre);
        }
        if (aventureDuel() && joueur) {
          avEffondrerDuel();
          // Pas au tout premier tour : on entre dans l'arène qu'on a sous les yeux.
          if (joueur.id === 0 && state.turn > 1) { avTournerMoulins(); avSoufflerDuel(); }
          avRelever(joueur.id);
        }
        const ouverture = aventureOuvertureBase(options);
        if (concerne && ouverture?.continuer) {
          state.characters.filter(g => g.player === 0 && AVENTURE_DONS[g.modele]?.carte).forEach(g => {
            joueur.hand.push({ id: `AV-${g.id}-${state.turn}`, action: AVENTURE_DONS[g.modele].carte, used: false });
          });
        }
        return ouverture;
      };

      // En duel d'aventure, rien n'est tiré au sort : le voyageur attaque.
      const aventureToastBase = showToast;
      showToast = function showToastAventure(message, ...args) {
        if (aventureDuel() && String(message).startsWith("Tirage au sort")) return undefined;
        return aventureToastBase(message, ...args);
      };

      const aventureStartBase = startLocalGame;
      startLocalGame = function startLocalGameAventure(...args) {
        try {
          return aventureStartBase(...args);
        } finally {
          aventurePreparation = false;
        }
      };

      const aventureBeginTurnBase = beginTurn;
      beginTurn = function beginTurnAventure(...args) {
        if (aventurePreparation && state && !aventure()) {
          avInstaller();
          aventurePreparation = false;
          const resultat = aventureBeginTurnBase(...args);
          avEntrerExploration({ arrivee: true });
          return resultat;
        }
        return aventureBeginTurnBase(...args);
      };

      const aventureRenderAllBase = renderAll;
      renderAll = function renderAllAventure(...args) {
        const r = aventureRenderAllBase(...args);
        if (aventureDuel() && !ilyosSimulationActive && state.winner === null && !avOccupe) {
          const issue = avIssueParChute();
          if (issue !== null) { state.winner = issue; setTimeout(() => avFinDuel(issue === 0), 900); }
        }
        if (aventure() && !aventureDuel()) avMajHud();
        return r;
      };

      // Le niveau du rival est celui de sa région (le menu n'en règle qu'un pour
      // toute la partie), et un duel à un point ne se gagne pas en épargnant.
      const aventureConfigBase = aiConfig;
      aiConfig = function aiConfigAventure() {
        const niveau = aventureDuel() && state.players[state.currentPlayer]?.aiDifficulty;
        return AI_LEVELS[niveau] || aventureConfigBase();
      };
      const AV_CARTE_GARDEE = 60;
      const aventureReglagesBase = cpuReglagesJoueur;
      cpuReglagesJoueur = function cpuReglagesJoueurAventure(playerId) {
        const base = aventureReglagesBase(playerId);
        return aventureDuel() ? { ...base, carteConservee: AV_CARTE_GARDEE } : base;
      };

      /* ---------- Exploration : clics et survol ------------------------------ */
      const aventureClicBase = onCellClick;
      onCellClick = function onCellClickAventure(event) {
        if (!aventure() || aventureDuel()) return aventureClicBase(event);
        const r = Number(event.currentTarget.dataset.r);
        const c = Number(event.currentTarget.dataset.c);
        avClic(r, c);
      };
      const aventureSurvolBase = onCellEnter;
      onCellEnter = function onCellEnterAventure(event) {
        if (!aventure() || aventureDuel()) return aventureSurvolBase(event);
        const r = Number(event.currentTarget.dataset.r);
        const c = Number(event.currentTarget.dataset.c);
        avSurvol(r, c);
      };

      function avHeros() { return characterById(AV?.herosId); }
      const avCle = (r, c) => `${r},${c}`;
      const avPortee = (r, c, heros = avHeros()) => !!heros && Math.abs(heros.r - r) + Math.abs(heros.c - c) <= 3;

      /* Préparer le terrain : le héros est sur la berge (ou sur une île qu'il a
         posée devant l'arène) et le rival tient encore. */
      function avPrepare(heros = avHeros()) {
        const region = avRegion();
        if (!heros || !AV || AV.vaincus.includes(region.rival.id) || avDansArene(heros.r, heros.c)) return false;
        const ile = islandAt(heros.r, heros.c);
        return !!ile && (region.preparation.berge.includes(ile.avCle) || (!!ile.avSac && avDansZone(heros.r, heros.c)));
      }
      function avDansZone(r, c) {
        const [r0, c0, r1, c1] = avRegion().preparation.zone;
        return r >= r0 && r <= r1 && c >= c0 && c <= c1;
      }
      const avAtteint = (r, c, heros = avHeros()) => avPortee(r, c, heros) || (avPrepare(heros) && avDansZone(r, c));
      const avEstArene = ile => avRegion().arene.includes(ile?.avCle) && !AV.vaincus.includes(avRegion().rival.id);
      // Un pivot de l'arène ne répond que depuis la berge, tant qu'il reste des tours.
      function avPivotActif(ile, r, c, heros = avHeros()) {
        if (avEstArene(ile)) return avPrepare(heros) && AV.tours > 0;
        return avPortee(r, c, heros);
      }
      function avCadrer(r, c, duree) {
        if (!avPrepare()) return avCamera(r, c, { duree });
        const [cr, cc, cote] = avRegion().preparation.cadre;
        avCamera(cr, cc, { duree, recul: typeof kaykitReculPourCarre === "function" ? kaykitReculPourCarre(cote) : 12, polaire: .62 });
      }

      // Chemin le plus court sur la terre, à travers les compagnons.
      function avChemin(depart, arrivee) {
        const libre = (r, c) => {
          if (!isLand(r, c)) return false;
          if (avRocherEn(r, c)) return false;
          const g = characterAt(r, c);
          return !g || (g.player === 0 && !g.avEtranger);
        };
        const saute = avSaute();
        if (!libre(arrivee[0], arrivee[1])) return null;
        const prec = new Map([[avCle(...depart), null]]);
        const file = [depart];
        while (file.length) {
          const [r, c] = file.shift();
          if (r === arrivee[0] && c === arrivee[1]) break;
          for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            let nr = r + dr, nc = c + dc;
            // La rôdeuse saute une case de vide, tout droit.
            if (saute && inside(nr, nc) && !isLand(nr, nc)) { nr += dr; nc += dc; }
            if (!inside(nr, nc) || prec.has(avCle(nr, nc)) || !libre(nr, nc)) continue;
            prec.set(avCle(nr, nc), [r, c]);
            file.push([nr, nc]);
          }
        }
        if (!prec.has(avCle(...arrivee))) return null;
        const chemin = [];
        for (let p = arrivee; p && !(p[0] === depart[0] && p[1] === depart[1]); p = prec.get(avCle(...p))) chemin.unshift(p);
        return chemin;
      }

      const avRocherEn = (r, c) => (avRegion().rochers || []).find(o => o.r === r && o.c === c && !AV.brises.includes(o.id)) || null;
      const avIleDeCle = cle => state.islands.find(is => is.avCle === cle);
      function avDansArene(r, c) {
        const ile = islandAt(r, c);
        return !!ile && avRegion().arene.includes(ile.avCle) && !AV.vaincus.includes(avRegion().rival.id);
      }
      function avPivotEn(r, c) {
        const region = avRegion();
        for (const [cle] of Object.entries(region.ponts)) {
          const ile = avIleDeCle(cle);
          const pivot = ile && avPivotIle(ile);
          if (pivot && pivot[0] === r && pivot[1] === c) return ile;
        }
        return null;
      }
      // Le pivot suit l'île : la case qui était le pivot au départ reste fixe
      // (une rotation autour d'elle ne la déplace pas).
      function avPivotIle(ile) {
        const p = avRegion().ponts[ile.avCle];
        return p && ile.cells.some(([r, c]) => r === p[0] && c === p[1]) ? p : null;
      }

      function avClic(r, c) {
        if (avOccupe || !state || state.winner !== null) return;
        const heros = avHeros();
        if (!heros) return;
        // Pose de l'île du sac
        if (AV.pose) return avPoser(r, c);
        // Pivot doré d'un pont : il tourne
        const pont = avPivotEn(r, c);
        if (pont) {
          if (!avPivotActif(pont, r, c)) {
            // Pivot hors d'atteinte : la case reste une case où marcher.
            if (avEstArene(pont)) return refuserAction(avPrepare() ? "Plus de tour : le terrain est fixé." : "Prépare le terrain depuis la berge.");
            return refuserAction("Approche-toi du pont.");
          }
          return avTournerPont(pont);
        }
        const vent = avGirouetteEn(r, c);
        if (vent) {
          if (avGirouetteActive(vent)) return avTournerVent(vent);
          if (vent.arene) return refuserAction(avPrepare() ? "Plus de tour : le terrain est fixé." : "Prépare le terrain depuis la berge.");
          return refuserAction("Approche-toi de la girouette.");
        }
        // Rocher : un barbare le brise.
        const rocher = avRocherEn(r, c);
        if (rocher) {
          if (!avPortee(r, c)) return refuserAction("Approche-toi du rocher.");
          if (!avDon(["hero3"])) return refuserAction("Il faudrait un barbare.");
          const costaud = state.characters.find(g => g.player === 0 && !g.avEtranger && g.modele === "hero3");
          AV.brises.push(rocher.id);
          queueKayKitActionAnimation(costaud.id, "push", 700, { r, c });
          playSfx("push");
          kaykitChoc?.(1);
          avEcrire();
          avDecorRetirer();
          return avSync3D();
        }
        if (characterAt(r, c)?.avEtranger) {
          if (!avPortee(r, c)) return refuserAction("Approche-toi d'eux.");
          return avChoisirCompagnon();
        }
        // Un clic sur soi : on attend un pas, les moulins tournent.
        if (heros.r === r && heros.c === c && avMoulins().length) return avPasDesMoulins(() => { avEcrire(); avSync3D(); });
        const chemin = avChemin([heros.r, heros.c], [r, c]);
        if (!chemin || !chemin.length) {
          if (!(heros.r === r && heros.c === c)) playSfx("error");
          return;
        }
        avMarcher(chemin);
      }

      function avSurvol(r, c) {
        if (!AV || avOccupe) return;
        if (AV.pose) {
          state.hoverAnchor = [r, c];
          updatePlacementPreview(r, c);
          return;
        }
        const heros = avHeros();
        const cible = heros && (avPortee(r, c) && (characterAt(r, c)?.avEtranger || (avRocherEn(r, c) && avDon(["hero3"]))) ? [r, c] : avPivotEn(r, c) ? (avPivotActif(avPivotEn(r, c), r, c) ? [r, c] : null)
          : avGirouetteEn(r, c) ? (avGirouetteActive(avGirouetteEn(r, c)) ? [r, c] : null)
          : (avChemin([heros.r, heros.c], [r, c])?.length ? [r, c] : null));
        const avant = AV.survol ? AV.survol.join(",") : "";
        AV.survol = cible;
        if ((cible ? cible.join(",") : "") !== avant) avSync3D();
      }

      /* ---------- Marche ----------------------------------------------------- */
      function avMarcher(cheminComplet) {
        const heros = avHeros();
        // On s'arrête au seuil de l'arène : le rival se lève là.
        let chemin = cheminComplet;
        const entree = chemin.findIndex(([r, c]) => avDansArene(r, c));
        if (entree >= 0) chemin = chemin.slice(0, entree + 1);
        const depart = [heros.r, heros.c];
        const trace = [depart, ...chemin];
        const duree = 120 + chemin.length * 260;
        avOccupe = true;
        AV.survol = null;
        AV.avantArene = entree >= 0 ? (trace[trace.length - 2] || depart) : null;
        // Les compagnons suivent dans les pas du héros.
        const compagnons = state.characters.filter(g => g.avRecrue);
        const piste = [...(AV.piste || []), ...trace].filter((p, i, t) => i === 0 || p[0] !== t[i - 1][0] || p[1] !== t[i - 1][1]);
        compagnons.forEach((g, i) => {
          let cible = piste[piste.length - 2 - i];
          // Le moulin a pu emporter la case, ou séparer la troupe : au plus près du héros.
          if ((avRegion().moulins || avRegion().vents) && (!cible || !isLand(...cible) || state.characters.some(o => o !== g && o !== heros && o.r === cible[0] && o.c === cible[1]))) {
            const [ar, ac] = chemin[chemin.length - 1];
            const memoire = [heros.r, heros.c];
            [heros.r, heros.c] = [ar, ac];
            cible = avRegion().vents ? avPlaceTroupe(ar, ac, g) : avCaseLibreProche(ar, ac, g);
            [heros.r, heros.c] = memoire;
          }
          if (!cible || (cible[0] === g.r && cible[1] === g.c)) return;
          const sonChemin = avChemin([g.r, g.c], cible) || [cible];
          const de = [g.r, g.c];
          g.r = cible[0]; g.c = cible[1];
          queueKayKitActionAnimation(g.id, "move", duree, { r: g.r, c: g.c }, sonChemin, null, de);
        });
        AV.piste = piste.slice(-6);
        heros.r = chemin[chemin.length - 1][0];
        heros.c = chemin[chemin.length - 1][1];
        playMovePath(chemin, duree);
        queueKayKitActionAnimation(heros.id, "move", duree, { r: heros.r, c: heros.c }, chemin, () => {
          avOccupe = false;
          renderAll();
          avApresMarche(chemin);
        }, depart);
        avCadrer(heros.r, heros.c, Math.max(500, duree));
        renderAll();
      }

      const avEstHalte = heros => !!heros && (avRegion().haltes || []).includes(islandAt(heros.r, heros.c)?.avCle);
      function avRetourHalte() {
        if (avOccupe || !AV?.halte || aventureDuel()) return;
        avAnnulerPose();
        // Une halte sert autant de fois qu'il faut.
        const halte = JSON.parse(JSON.stringify(AV.halte));
        playSfx("magic");
        avRestaurer(AV.halte);
        AV.halte = halte;
        avEcrire();
      }

      function avApresMarche(chemin, pas = true) {
        const heros = avHeros();
        // Îles trouvées sur le chemin
        const region = avRegion();
        region.objets.forEach(o => {
          if (AV.ramasses.includes(o.id)) return;
          if (!chemin.some(([r, c]) => r === o.r && c === o.c)) return;
          AV.ramasses.push(o.id);
          AV.sac.push({ id: o.id, forme: o.forme.map(p => [...p]), pose: false });
          playSfx("card");
          kaykitApresRamassage?.(heros.id, () => {});
        });
        avEffondrer(chemin);
        const enChemin = !avDansArene(heros.r, heros.c) && !avIleDeCle(region.sanctuaire)?.cells.some(([r, c]) => r === heros.r && c === heros.c);
        if (pas && enChemin && avSoufflerVoyage()) { renderAll(); return avEcrire(); }
        if (pas && enChemin && avMoulins().length) return avPasDesMoulins(() => { avEcrire(); avSync3D(); });
        renderAll();
        if (avEstHalte(heros)) AV.halte = avPhoto();
        avEcrire();
        avSync3D();
        if (avDansArene(heros.r, heros.c)) return avDefi();
        if (!AV.rencontre && islandAt(heros.r, heros.c)?.cells.some(([r, c]) => characterAt(r, c)?.avEtranger)) return avChoisirCompagnon();
        const sanctuaire = avIleDeCle(region.sanctuaire);
        if (sanctuaire && sanctuaire.cells.some(([r, c]) => r === heros.r && c === heros.c) && !AV.fini) avFinRegion();
      }

      /* ---------- Un compagnon à choisir -------------------------------------- */
      function avFicheDon(modele, attribut) {
        const d = AVENTURE_DONS[modele];
        return `<button type="button" class="av-fiche" ${attribut}><span class="av-pt" style="background-image:url(${d.portrait})"></span>
          <b>${d.nom}</b><small>${d.texte}</small>${d.carte ? `<em><i style="background-image:url(${AV_CARTES[d.carte]})"></i>+1 par tour</em>` : ""}</button>`;
      }
      function avChoisirCompagnon() {
        const etrangers = state.characters.filter(g => g.avEtranger);
        if (!etrangers.length) return;
        const carte = avVoile(`
          <div class="av-kicker">Un seul te suivra</div>
          <h2 class="av-titre">Deux voyageurs</h2>
          <div class="av-fiches">${etrangers.map(g => avFicheDon(g.modele, `data-g="${g.id}"`)).join("")}</div>
          <div class="av-actions"><button type="button" class="av-btn" data-g="">Plus tard</button></div>`);
        carte.addEventListener("click", ev => {
          const b = ev.target.closest("[data-g]");
          if (!b) return;
          avFermerVoile();
          if (b.dataset.g) avRecruter(b.dataset.g);
        });
      }
      function avRecruter(id) {
        const recrue = state.characters.find(g => g.id === id && g.avEtranger);
        if (!recrue) return;
        AV.rencontre = recrue.modele;
        state.characters = state.characters.filter(g => !g.avEtranger || g === recrue);
        delete recrue.avEtranger;
        recrue.id = `av-compagnon-${state.characters.filter(g => g.avRecrue).length}`;
        recrue.avRecrue = true;
        recrue.avPortrait = AVENTURE_DONS[recrue.modele].portrait;
        AV.tours = avToursPermis();
        AV.piste = [];
        queueKayKitActionAnimation(recrue.id, "victory", 1200);
        playSfx("crown");
        renderAll();
        avEcrire();
        avSync3D();
      }

      /* ---------- Ponts ------------------------------------------------------ */
      function avTournerPont(ile) {
        const [pr, pc] = avPivotIle(ile);
        let rotation = null, quarts = 0;
        for (const essai of [1, 2, 3]) {
          const r = calculateIslandRotationAroundPivot(ile, pr, pc, 1, essai);
          if (r.valid) { rotation = r; quarts = essai; break; }
        }
        if (!rotation) return refuserAction("Le pont est bloqué.");
        if (avEstArene(ile)) AV.tours -= 1;
        avOccupe = true;
        const degres = quarts === 3 ? -90 : quarts * 90;
        queueKayKitActionAnimation(AV.herosId, "magic", 1000, { r: pr, c: pc });
        playIslandMagicRotation(ile.id, degres, pr, pc, 500);
        playSfx("magic");
        avAppliquerRotation(ile, rotation);
        AV.piste = [];
        kaykitGelerCalqueIles(true);
        animateIslandLiftRotation(ile.id, quarts * 90, () => {
          kaykitGelerCalqueIles(false);
          avOccupe = false;
          renderAll();
          avEcrire();
          avSync3D();
        });
      }

      /* ---------- Le sac : îles trouvées ------------------------------------- */
      function avChoisirSac(i) {
        if (avOccupe || aventureDuel()) return;
        const piece = AV.sac[i];
        if (!piece) return;
        if (piece.pose) {
          // Reprendre l'île posée, si personne n'est dessus.
          const ile = state.islands.find(is => is.avSac === piece.id);
          if (ile && state.characters.some(g => ile.cells.some(([r, c]) => r === g.r && c === g.c))) {
            return refuserAction("Quelqu'un se tient sur cette île.");
          }
          if (ile) state.islands = state.islands.filter(is => is !== ile);
          piece.pose = false;
          playSfx("card");
          renderAll();
          avEcrire();
          avSync3D();
          return;
        }
        if (AV.pose && AV.pose.i === i) {
          // Deuxième clic : la forme tourne d'un quart de tour.
          const min = f => ({ r: Math.min(...f.map(p => p[0])), c: Math.min(...f.map(p => p[1])) });
          const t = piece.forme.map(([r, c]) => [c, -r]);
          const m = min(t);
          piece.forme = t.map(([r, c]) => [r - m.r, c - m.c]);
          playSfx("card");
        } else {
          AV.pose = { i };
        }
        state.phase = "PLACE_ISLAND";
        state.selectedIslandShape = "tuto";
        state.placementCells = piece.forme.map(p => [...p]);
        state.placementOriginIndex = 0;
        if (state.hoverAnchor) updatePlacementPreview(...state.hoverAnchor);
        avMajHud(true);
        scheduleKayKitSync();
      }

      function avAnnulerPose() {
        if (!AV?.pose) return;
        AV.pose = null;
        clearPlacementPreview(true);
        state.phase = "ACTION_SELECT";
        state.placementCells = null;
        state.selectedIslandShape = null;
        state.hoverAnchor = null;
        avMajHud(true);
        scheduleKayKitSync();
      }

      function avPoser(r, c) {
        const piece = AV.sac[AV.pose.i];
        const cells = previewAbsoluteCells(r, c);
        const libre = cells.length && cells.every(([cr, cc]) => inside(cr, cc) && !isLand(cr, cc) && !villageAt(cr, cc));
        if (!libre) return refuserAction("Cette forme ne tient pas ici.");
        if (!(cells.some(([cr, cc]) => avPortee(cr, cc)) || cells.every(([cr, cc]) => avAtteint(cr, cc)))) return refuserAction("Pose l'île près de toi.");
        const ile = avAjouterIle(`sac-${piece.id}`, cells);
        ile.avSac = piece.id;
        piece.pose = true;
        avAnnulerPose();
        playIslandDrop(ile.id);
        playSfx("island");
        renderAll();
        avEcrire();
        avSync3D();
      }

      /* ---------- Caméra ----------------------------------------------------- */
      function avCamera(r, c, { duree = 700, recul = null, polaire = null } = {}) {
        if (!kaykit3D?.camera) return;
        const tel = typeof kaykitVueTelephone === "function" && kaykitVueTelephone();
        const p = kaykitCellPosition(r, c, .35);
        kaykit3D.cameraMode = "free";
        kaykit3D.autoFit = false;
        kaykit3D.userRotated = true;
        kaykitAllerSousAngle(new THREE.Vector3(p.x, p.y, p.z), recul ?? (tel ? 7.2 : 6.2), polaire ?? .92, duree);
      }

      // Le titre et la vue d'ensemble attendent que la scène soit à l'écran : sur
      // une machine lente, ils passaient pendant le chargement.
      function avQuandFluide(suite) {
        const debut = performance.now();
        let avant = debut, fluides = 0;
        const image = () => {
          const t = performance.now();
          const la = kaykit3D?.characterVisuals?.has(String(AV?.herosId));
          fluides = la && t - avant < 400 ? fluides + 1 : 0;
          avant = t;
          if (fluides >= 4 || t - debut > 4000) return suite();
          requestAnimationFrame(image);
        };
        requestAnimationFrame(image);
      }

      /* ---------- Entrer en exploration ------------------------------------- */
      function avEntrerExploration({ arrivee = false } = {}) {
        document.body.classList.add("av-exploration");
        document.body.classList.add("av-on");
        avStyle();
        avMajHud(true);
        state.phase = "ACTION_SELECT";
        state.inputLocked = false;
        state.players[0].isAI = false; // le banc peut l'avoir confié au CPU
        state.selectedCharId = null;
        state.reachable = new Set();
        els.gameScreen.classList.remove("ai-turn");
        stopTurnTimer?.();
        renderAll();
        const heros = avHeros();
        if (!AV.halte && avEstHalte(heros)) AV.halte = avPhoto();
        if (arrivee) avEcrire();
        const cadrer = () => { if (heros) avCadrer(heros.r, heros.c, arrivee ? 1400 : 800); avSync3D(); };
        if (!arrivee) return cadrer();
        // Une région neuve se montre d'abord en entier, sous son titre : le rival,
        // la Porte et le sanctuaire. Une reprise revient droit au héros.
        const neuve = !AV.vue;
        AV.vue = true;
        const ensemble = () => { avCamera(11, 10, { duree: 900, recul: typeof kaykitReculPourCarre === "function" ? kaykitReculPourCarre(17) : 18, polaire: .6 }); avSync3D(); };
        const depart = heros && [heros.r, heros.c].join();
        const montrer = t => neuve && t < 2600 ? ensemble() : cadrer();
        montrer(0);
        // Les couches d'ouverture de partie reprennent la caméra : on recadre
        // après elles, sauf si le voyageur est déjà parti.
        const region = AV.region;
        avQuandFluide(() => {
          if (!aventure() || AV?.region !== region) return;
          avTitreRegion();
          [0, 400, 1200, 2600].forEach(t => setTimeout(() => {
            const ici = avHeros();
            if (!avOccupe && aventure() && !aventureDuel() && ici && [ici.r, ici.c].join() === depart) montrer(t);
          }, t));
        });
      }

      /* ---------- Duel sur place --------------------------------------------- */
      function avPhoto() {
        return {
          iles: state.islands.map(is => ({ ...is, cells: is.cells.map(p => [...p]), relCells: (is.relCells || []).map(p => [...p]), anchor: { ...is.anchor } })),
          characters: state.characters.map(g => ({ ...g })),
          artifact: { ...state.artifact },
          AV: JSON.parse(JSON.stringify({ ...AV, pose: null, halte: null, photoDuel: null }))
        };
      }

      function avDefi() {
        const region = avRegion();
        const rival = region.rival;
        // Retour possible juste avant l'arène, si le duel tourne mal.
        const photo = avPhoto();
        const heros = avHeros();
        if (AV.avantArene) {
          const h = photo.characters.find(g => g.id === heros.id);
          [h.r, h.c] = AV.avantArene;
          photo.artifact.r = h.r; photo.artifact.c = h.c;
          photo.AV.pos = [...AV.avantArene];
        }
        AV.photoDuel = photo;
        avOccupe = true;
        playSfx("crown");
        kaykitChoc?.(1);
        renderAll();
        avBandeau(`<span class="av-pt" style="background-image:url(${rival.portrait})"></span><b>${rival.nom}</b>${AV_EPEES_SVG}`);
        const [pr, pc] = [(heros.r + rival.porte[1][0]) / 2, (heros.c + rival.porte[1][1]) / 2];
        avCamera(pr, pc, { duree: 1300, recul: typeof kaykitReculPourCarre === "function" ? kaykitReculPourCarre(10) : 11, polaire: .78 });
        setTimeout(() => avCommencerDuel(), 2100);
      }

      // Là où la couronne décide du duel : la Porte, et le sanctuaire derrière
      // elle (aux Brisants, on peut l'atteindre sans passer la Porte).
      function avBut() {
        const sanctuaire = avIleDeCle(avRegion().sanctuaire)?.cells || [];
        return [...avRegion().rival.porte, ...sanctuaire].map(([r, c]) => [r, c]);
      }

      function avCommencerDuel() {
        avOccupe = false;
        document.getElementById("avBandeau")?.remove();
        document.body.classList.remove("av-exploration");
        // Les voyageurs non recrutés ne se battent pas ; ils attendent hors du duel.
        state.characters = state.characters.filter(g => !g.avEtranger);
        const heros = avHeros();
        state.players[1].aiDifficulty = AV.defaites >= 2 ? "easy" : avRegion().rival.niveau;
        avMajRegle({ fissures: state.islands.filter(avFissuree).map(is => is.id), foulees: [], moulins: avMoulins().map(([ile, [r, c]]) => ({ id: ile.id, r, c })), vents: avVents().filter(v => v.arene), duel: true, porte: avBut(), releve: [], tombes: [], rattrape: false, entree: [heros.r, heros.c] });
        state.players.forEach(p => { p.score = 0; p.hand = []; p.discard = []; p.deck = createDeck(p.id); p.stash = { MOVE: 0, PUSH: 0, MAGIC: 0 }; });
        state.winner = null;
        state.currentPlayer = 0;
        state.turn = 1;
        state.round = 1;
        avMajHud(true);
        beginTurn();
        setTimeout(() => {
          const a = document.getElementById("hudV2ActiveName"), o = document.getElementById("hudV2OpponentName");
          if (a) a.textContent = "VOYAGEUR";
          if (o) o.textContent = avRegion().rival.nom;
        }, 300);
      }

      function avFinDuel(victoire) {
        if (!aventureDuel()) return;
        aiRunToken++;
        stopTurnTimer?.();
        const region = avRegion();
        if (victoire) {
          // Toute la troupe se relève après une victoire.
          avRelever(0);
          (AV.photoDuel?.characters || []).filter(g => g.avRecrue && !characterById(g.id)).forEach(g => {
            const place = avCaseLibreProche(avHeros().r, avHeros().c);
            if (place) state.characters.push({ ...g, r: place[0], c: place[1] });
          });
        }
        avMajRegle({ duel: false });
        if (!victoire) {
          avOccupe = true;
          AV.defaites += 1;
          const carte = avVoile(`
            <div class="av-rival" style="background-image:url(${region.rival.portrait})"></div>
            <h2 class="av-titre">${region.rival.nom}</h2>
            <p class="av-texte">${avHeros() ? "Il a ramené ta couronne chez lui." : "Tu es tombé deux fois."}</p>
            <div class="av-actions"><button type="button" class="av-btn is-or" data-av="reprendre">↺ Reprendre</button></div>`);
          carte.querySelector("[data-av='reprendre']").addEventListener("click", () => {
            avFermerVoile();
            avRestaurer(AV.photoDuel);
          });
          return;
        }
        // Victoire : un gardien du rival se joint à la troupe, les autres s'effacent.
        AV.vaincus.push(region.rival.id);
        const rivaux = state.characters.filter(g => g.avRival === region.rival.id);
        let recrue = rivaux[0] || null;
        rivaux.slice(1).forEach(g => { queueKayKitCharacterFall?.(g.id, null); });
        state.characters = state.characters.filter(g => !g.avRival || g === recrue);
        const heros = avHeros();
        if (!recrue && heros) {
          const voisin = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dr, dc]) => [heros.r + dr, heros.c + dc]).find(([r, c]) => isLand(r, c) && !characterAt(r, c));
          if (voisin) {
            recrue = { id: `av-${region.rival.id}-r`, r: voisin[0], c: voisin[1], modele: region.rival.modele };
            state.characters.push(recrue);
          }
        }
        if (recrue) {
          recrue.player = 0;
          recrue.avRecrue = true;
          recrue.avPortrait = region.rival.portrait;
          delete recrue.avRival;
          queueKayKitActionAnimation(recrue.id, "victory", 1200);
        }
        if (heros) {
          state.artifact.active = true;
          state.artifact.carrierId = heros.id;
          queueKayKitActionAnimation(heros.id, "victory", 1400);
        }
        state.winner = null;
        state.players.forEach(p => { p.score = 0; p.hand = []; });
        state.currentPlayer = 0;
        avRouvrirArene(AV.photoDuel);
        if (heros) { state.artifact.r = heros.r; state.artifact.c = heros.c; }
        AV.defaites = 0;
        AV.halte = null;
        AV.photoDuel = null;
        AV.piste = [];
        avPlacerEtrangers();
        playSfx("crown");
        avBandeau(`<span class="av-pt" style="background-image:url(${region.rival.portrait})"></span><i>✦</i><span class="av-pt is-heros" style="background-image:url(${avPortraitHeros()})"></span>`);
        setTimeout(() => document.getElementById("avBandeau")?.remove(), 2600);
        avEntrerExploration();
        avVersSanctuaire();
        avEcrire();
      }

      // Duel gagné : la vue s'ouvre du héros jusqu'au sanctuaire, le but qui reste.
      function avVersSanctuaire() {
        const heros = avHeros();
        const but = avIleDeCle(avRegion().sanctuaire)?.cells[0];
        if (!heros || !but) return;
        const cote = Math.max(Math.abs(heros.r - but[0]) * 1.5, Math.abs(heros.c - but[1])) + 5;
        avCamera((heros.r + but[0]) / 2, (heros.c + but[1]) / 2, { duree: 1400, recul: typeof kaykitReculPourCarre === "function" ? kaykitReculPourCarre(cote) : 14, polaire: .7 });
      }

      function avRestaurer(photo) {
        if (!photo) return;
        aiRunToken++;
        state.islands = photo.iles;
        state.characters = photo.characters;
        Object.assign(state.artifact, photo.artifact);
        AV = { ...photo.AV, photoDuel: null, halte: AV.halte, defaites: AV.defaites };
        AV.tours = avToursPermis();
        state.rules = { ...state.rules, aventure: { ...aventure(), duel: false } };
        state.winner = null;
        state.players.forEach(p => { p.score = 0; p.hand = []; });
        state.currentPlayer = 0;
        avOccupe = false;
        kaykit3D && (kaykit3D.islandsSignature = null);
        avEntrerExploration();
        avEcrire();
      }

      /* ---------- Fin de la région ------------------------------------------ */
      function avFinRegion() {
        AV.fini = true;
        avEcrire();
        const heros = avHeros();
        if (heros) queueKayKitActionAnimation(heros.id, "victory", 1600);
        playSfx("crown");
        if (avRegionSuivante(AV.region)) { avOccupe = true; setTimeout(avPasserRegion, 1700); return; }
        setTimeout(() => {
          const carte = avVoile(`
            <div class="av-kicker">Région ${avNumero()}</div>
            <h2 class="av-titre">${avRegion().nom}</h2>
            <div class="av-troupe">${[avPortraitHeros(), ...state.characters.filter(g => g.avRecrue).map(g => g.avPortrait)].map(src => `<span class="av-pt" style="background-image:url(${src})"></span>`).join("")}<span class="av-cour">♛</span></div>
            <p class="av-texte">La couronne veille sur le sanctuaire. La suite du voyage arrive bientôt.</p>
            <div class="av-actions">
              <button type="button" class="av-btn" data-av="rester">Rester</button>
              <button type="button" class="av-btn is-or" data-av="menu">Menu</button>
            </div>`);
          carte.addEventListener("click", ev => {
            const a = ev.target.closest("[data-av]")?.dataset.av;
            if (a === "rester") avFermerVoile();
            if (a === "menu") avQuitter();
          });
        }, 1500);
      }

      // Le monde de la région suivante : même héros, même troupe, sac neuf.
      function avMondeSuivant(monde) {
        return { version: 1, heros: monde.heros, region: avRegionSuivante(monde.region).id, vaincus: monde.vaincus,
          compagnons: (monde.compagnons || []).map(g => ({ modele: g.modele, portrait: g.portrait, r: null, c: null })) };
      }
      // Sans écran de partie : la brume se referme sur la troupe et s'ouvre plus loin.
      function avPasserRegion() {
        const brume = document.createElement("div");
        brume.id = "avBrume";
        document.body.appendChild(brume);
        requestAnimationFrame(() => brume.classList.add("is-la"));
        setTimeout(() => {
          AV = avMonde(avMondeSuivant(AV));
          avDecorRetirer();
          // Les villages 3D ne se bâtissent qu'une fois par case : ceux d'avant s'en vont.
          [kaykit3D?.villageRegistry, kaykit3D?.hameauRegistry].forEach(registre => {
            if (!registre) return;
            disposeKayKitObjects([...registre.values()].filter(Boolean));
            registre.clear();
          });
          avInstaller();
          if (kaykit3D) kaykit3D.islandsSignature = null;
          avOccupe = false;
          avEntrerExploration({ arrivee: true });
          setTimeout(() => brume.classList.remove("is-la"), 700);
          setTimeout(() => brume.remove(), 1700);
        }, 800);
      }

      /* ---------- 3D : pivots, îles à ramasser, survol, décor ---------------- */
      const AV_OR = 0xffc63d;
      const avMatOr = () => new THREE.MeshBasicMaterial({ color: AV_OR, transparent: true, opacity: .9, depthWrite: false, toneMapped: false });

      function avAnneauPivot(r, c, actif) {
        const g = new THREE.Group();
        const p = kaykitCellPosition(r, c, kaykitCellSurfaceY(r, c) + .03);
        const s = KAYKIT_CELL_SPACING;
        const mat = avMatOr();
        mat.opacity = actif ? 1 : .5;
        const anneau = new THREE.Mesh(new THREE.RingGeometry(s * .25, s * .315, 40, 1, .5, Math.PI * 1.55), mat);
        anneau.rotation.x = -Math.PI / 2;
        g.add(anneau);
        // pointe de flèche au bout de l'arc : « ça tourne »
        const pointe = new THREE.Mesh(new THREE.CircleGeometry(s * .085, 3), mat);
        pointe.rotation.x = -Math.PI / 2;
        const a = .5 + Math.PI * 1.55;
        pointe.position.set(Math.cos(a) * s * .285, 0, -Math.sin(a) * s * .285);
        pointe.rotation.z = a + Math.PI;
        g.add(pointe);
        const coeur = new THREE.Mesh(new THREE.CircleGeometry(s * .06, 20), mat);
        coeur.rotation.x = -Math.PI / 2;
        g.add(coeur);
        g.position.set(p.x, p.y, p.z);
        return g;
      }

      /* Moulin : une roue dentée de cuivre au pivot, et le liseré des cases où
         l'île se posera au prochain pas (rien si elle est bloquée). */
      const AV_CUIVRE = 0xff9a52;
      function avRoueMoulin(ile, [pr, pc]) {
        const g = new THREE.Group();
        const s = KAYKIT_CELL_SPACING;
        const mat = opacite => new THREE.MeshBasicMaterial({ color: AV_CUIVRE, transparent: true, opacity: opacite, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
        const plat = (geo, m, r, c, y, rot = 0) => {
          const o = new THREE.Mesh(geo, m);
          const p = kaykitCellPosition(r, c, y);
          o.rotation.set(-Math.PI / 2, 0, rot);
          o.position.set(p.x, p.y, p.z);
          g.add(o);
          return o;
        };
        const y = kaykitCellSurfaceY(pr, pc) + .05;
        const roue = mat(.95);
        plat(new THREE.RingGeometry(s * .2, s * .29, 32), roue, pr, pc, y);
        plat(new THREE.CircleGeometry(s * .07, 20), roue, pr, pc, y);
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4;
          const dent = plat(new THREE.PlaneGeometry(s * .09, s * .09), roue, pr, pc, y, a);
          dent.position.x += Math.cos(a) * s * .325;
          dent.position.z -= Math.sin(a) * s * .325;
        }
        const rotation = calculateIslandRotationAroundPivot(ile, pr, pc, 1, 1);
        if (rotation.valid) rotation.absCells.filter(([r, c]) => !ile.cells.some(p => p[0] === r && p[1] === c)).forEach(([r, c]) => {
          plat(new THREE.RingGeometry(s * .56, s * .62, 4, 1), mat(.6), r, c, y, Math.PI / 4);
          plat(new THREE.PlaneGeometry(s * .8, s * .8), mat(.1), r, c, y);
        });
        return g;
      }

      /* Couloir de vent : des chevrons peints sur chaque case, vide compris, et
         le liseré de la case où il dépose (rouge si c'est le vide). */
      const AV_VENT = 0xbdf3ff;
      let avChevronsTexture = null;
      function avCouloir(vent, visee) {
        if (!avChevronsTexture) {
          const toile = document.createElement("canvas");
          toile.width = toile.height = 256;
          const x = toile.getContext("2d");
          x.lineCap = x.lineJoin = "round";
          // Pointes vers la droite.
          [[34, "rgba(20,40,70,.45)"], [20, "#fff"]].forEach(([l, couleur]) => {
            x.lineWidth = l; x.strokeStyle = couleur;
            [62, 142].forEach(px => { x.beginPath(); x.moveTo(px, 66); x.lineTo(px + 52, 128); x.lineTo(px, 190); x.stroke(); });
          });
          avChevronsTexture = new THREE.CanvasTexture(toile);
        }
        const g = new THREE.Group();
        const s = KAYKIT_CELL_SPACING;
        const y = Math.max(...vent.cases.filter(p => isLand(...p)).map(p => kaykitCellSurfaceY(...p)), 0) + .05;
        const mat = new THREE.MeshBasicMaterial({ map: avChevronsTexture, color: visee ? AV_OR : AV_VENT, transparent: true, opacity: visee ? 1 : .8, depthWrite: false, toneMapped: false });
        vent.cases.forEach(([r, c]) => {
          const dalle = new THREE.Mesh(new THREE.PlaneGeometry(s * .82, s * .82), mat);
          const p = kaykitCellPosition(r, c, y);
          dalle.rotation.set(-Math.PI / 2, 0, Math.atan2(-vent.d[0], vent.d[1]));
          dalle.position.set(p.x, p.y, p.z);
          g.add(dalle);
        });
        const [fr, fc] = vent.fin;
        const lisere = new THREE.Mesh(new THREE.RingGeometry(s * .56, s * .62, 4, 1),
          new THREE.MeshBasicMaterial({ color: isLand(fr, fc) ? AV_VENT : 0xff5a5a, transparent: true, opacity: .8, depthWrite: false, toneMapped: false }));
        const p = kaykitCellPosition(fr, fc, y);
        lisere.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
        lisere.position.set(p.x, p.y, p.z);
        g.add(lisere);
        return g;
      }
      // Girouette : une manche à air tendue dans le sens du vent, et l'anneau
      // doré de ce qui se tourne.
      function avMancheAAir(vent, active, anneau) {
        const [r, c] = vent.girouette;
        const g = new THREE.Group();
        const s = KAYKIT_CELL_SPACING;
        const teinte = couleur => new THREE.MeshStandardMaterial({ color: couleur, roughness: .8, side: THREE.DoubleSide });
        const mat = new THREE.Mesh(new THREE.CylinderGeometry(s * .025, s * .035, s * .95, 8), teinte(0x8a5a3a));
        mat.position.y = s * .475;
        g.add(mat);
        const manche = new THREE.Group();
        [[.15, .125, 0xd9481c], [.125, .1, 0xe6d3b0], [.1, .075, 0xd9481c], [.075, .05, 0xe6d3b0]].forEach(([a, b, couleur], i) => {
          const o = new THREE.Mesh(new THREE.CylinderGeometry(s * b, s * a, s * .16, 14, 1, true), teinte(couleur));
          o.rotation.z = -Math.PI / 2;
          o.position.set(s * (.1 + i * .16), -s * .018 * i * i, 0);
          manche.add(o);
        });
        manche.position.y = s * .86;
        manche.rotation.y = Math.atan2(-vent.d[0], vent.d[1]);
        g.add(manche);
        g.traverse(o => { o.castShadow = !!o.isMesh; });
        const p = kaykitCellPosition(r, c, kaykitCellSurfaceY(r, c));
        g.position.set(p.x, p.y, p.z);
        const tout = new THREE.Group();
        tout.add(g);
        if (anneau) tout.add(avAnneauPivot(r, c, active));
        return tout;
      }

      /* Fentes peintes sur une case fissurée : une seule texture pour toutes,
         tournée d'un quart selon la case. Rougeoyante = quelqu'un y est passé. */
      let avFentesTexture = null;
      function avFentes(r, c, quart, brulante) {
        if (!avFentesTexture) {
          const toile = document.createElement("canvas");
          toile.width = toile.height = 256;
          const x = toile.getContext("2d");
          const branches = [
            [[0, 92], [48, 104], [82, 86], [120, 122], [150, 118], [186, 150], [256, 142]],
            [[120, 122], [108, 164], [132, 196], [122, 256]],
            [[150, 118], [162, 74], [148, 44], [170, 0]],
            [[186, 150], [206, 190], [238, 206]], [[82, 86], [70, 48], [40, 30]], [[108, 164], [66, 188], [44, 226]]
          ];
          [[34, "rgba(255,120,50,.38)"], [21, "rgba(255,196,120,.95)"], [13, "rgba(30,12,38,1)"]].forEach(([l, couleur]) => {
            x.strokeStyle = couleur; x.lineJoin = x.lineCap = "round";
            branches.forEach((points, i) => {
              x.lineWidth = i < 3 ? l : l * .7;
              x.beginPath();
              points.forEach(([px, py], k) => k ? x.lineTo(px, py) : x.moveTo(px, py));
              x.stroke();
            });
          });
          avFentesTexture = new THREE.CanvasTexture(toile);
        }
        const s = KAYKIT_CELL_SPACING * .94;
        const p = kaykitCellPosition(r, c, kaykitCellSurfaceY(r, c) + .05);
        const mat = new THREE.MeshBasicMaterial({ map: avFentesTexture, transparent: true, depthWrite: false, toneMapped: false,
          color: brulante ? 0xffffff : 0xc9b4c8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
        const dalle = new THREE.Mesh(new THREE.PlaneGeometry(s, s), mat);
        dalle.rotation.set(-Math.PI / 2, 0, quart * Math.PI / 2);
        dalle.position.set(p.x, p.y, p.z);
        return dalle;
      }

      function avIlotARamasser(o) {
        const g = new THREE.Group();
        const p = kaykitCellPosition(o.r, o.c, kaykitCellSurfaceY(o.r, o.c) + .22);
        const s = KAYKIT_CELL_SPACING * .2;
        const herbe = new THREE.MeshStandardMaterial({ color: 0x3fae74, roughness: .85, emissive: 0x1d5a3a, emissiveIntensity: .35 });
        const roche = new THREE.MeshStandardMaterial({ color: 0x3a3458, roughness: .9 });
        o.forme.forEach(([dr, dc]) => {
          const bloc = new THREE.Mesh(new THREE.BoxGeometry(s * .96, s * .35, s * .96), herbe);
          bloc.position.set((dc - .5) * s, 0, (dr - .5) * s);
          const pied = new THREE.Mesh(new THREE.BoxGeometry(s * .8, s * .7, s * .8), roche);
          pied.position.set((dc - .5) * s, -s * .5, (dr - .5) * s);
          g.add(bloc, pied);
        });
        const halo = new THREE.Mesh(new THREE.RingGeometry(KAYKIT_CELL_SPACING * .2, KAYKIT_CELL_SPACING * .24, 32), avMatOr());
        halo.rotation.x = -Math.PI / 2;
        halo.position.y = -.2;
        g.add(halo);
        g.position.set(p.x, p.y, p.z);
        g.rotation.y = .5;
        return g;
      }

      function avSync3D() {
        if (!kaykit3D?.dynamicGroup) return;
        const av = aventure();
        // Grille et sol du sanctuaire central : cachés hors duel.
        const grille = kaykit3D.boardGridObjects || {};
        ["grid", "majorGrid", "gridFill"].forEach(n => { if (grille[n]) grille[n].visible = !av || !!av.duel; });
        if (kaykit3D.crownCrossGroup) kaykit3D.crownCrossGroup.visible = !av;
        const actuel = kaykit3D.aventureCalque;
        const heros = av ? avHeros() : null;
        const cle = av && AV ? `${av.duel}|${AV.region}|${avRegion().moulins ? state.characters.map(g => `${g.r},${g.c}`).join(";") : ""}|${avVents().map(v => v.d).join(";")}|${(av.foulees || []).join()}|${AV.foulees.join()}|${AV.vaincus.length}|${heros?.r},${heros?.c}|${AV.tours}|${AV.ramasses.join(";")}|${(AV.survol || []).join(",")}|${state.islands.map(is => `${is.id}:${is.cells.join(";")}`).join("/")}` : null;
        if (actuel && actuel.parent && actuel.userData.cle === cle) return;
        if (actuel) { disposeKayKitObjects([actuel]); kaykit3D.aventureCalque = null; }
        if (!av || !AV) { avDecorRetirer(); return; }
        avDecor();
        const calque = new THREE.Group();
        calque.userData.cle = cle;
        state.islands.filter(is => av.duel ? av.fissures?.includes(is.id) : avFissuree(is)).forEach(is => {
          const brulante = av.duel ? av.foulees?.includes(is.id) : AV.foulees.includes(is.avCle);
          is.cells.forEach(([r, c], i) => calque.add(avFentes(r, c, (is.id + i) % 4, brulante)));
        });
        avMoulins().forEach(([ile, p]) => calque.add(avRoueMoulin(ile, p)));
        avVents().forEach(v => {
          const visee = !av.duel && !!v.girouette && AV.survol?.[0] === v.girouette[0] && AV.survol?.[1] === v.girouette[1];
          calque.add(avCouloir(v, visee));
          if (v.girouette) calque.add(avMancheAAir(v, !av.duel && avGirouetteActive(v), !av.duel));
        });
        if (!av.duel) {
          // Le rival se repère de loin : un anneau à sa couleur sous chacun.
          state.characters.filter(g => g.avRival).forEach(g => {
            const p = kaykitCellPosition(g.r, g.c, kaykitCellSurfaceY(g.r, g.c) + .04);
            const anneau = new THREE.Mesh(new THREE.RingGeometry(KAYKIT_CELL_SPACING * .3, KAYKIT_CELL_SPACING * .4, 36),
              new THREE.MeshBasicMaterial({ color: 0xc07bff, transparent: true, opacity: .95, depthWrite: false, toneMapped: false }));
            anneau.rotation.x = -Math.PI / 2;
            anneau.position.set(p.x, p.y, p.z);
            calque.add(anneau);
          });
          Object.keys(avRegion().ponts).forEach(k => {
            const ile = avIleDeCle(k);
            const p = ile && avPivotIle(ile);
            if (p) calque.add(avAnneauPivot(p[0], p[1], avPivotActif(ile, p[0], p[1], heros)));
          });
          avRegion().objets.forEach(o => { if (!avRocherEn(o.r, o.c) && !AV.ramasses.includes(o.id)) calque.add(avIlotARamasser(o)); });
          if (AV.survol) {
            const [r, c] = AV.survol;
            const p = kaykitCellPosition(r, c, kaykitCellSurfaceY(r, c) + .03);
            const m = avMatOr();
            m.opacity = .55;
            const anneau = new THREE.Mesh(new THREE.RingGeometry(KAYKIT_CELL_SPACING * .36, KAYKIT_CELL_SPACING * .42, 4, 1), m);
            anneau.rotation.x = -Math.PI / 2;
            anneau.rotation.z = Math.PI / 4;
            anneau.position.set(p.x, p.y, p.z);
            calque.add(anneau);
          }
        }
        calque.traverse(o => { o.raycast = () => {}; });
        kaykit3D.dynamicGroup.add(calque);
        kaykit3D.aventureCalque = calque;
      }

      // Décor posé une fois par partie : arbres, camp, porte, sanctuaire.
      const avModeles = new Map();
      function avChargerModele(url) {
        if (!avModeles.has(url)) {
          avModeles.set(url, new Promise(ok => kaykit3D.loader.load(url, g => ok(g.scene), undefined, () => ok(null))));
        }
        return avModeles.get(url);
      }
      function avUrlDecor(nom) {
        const [k, n] = nom.split(":");
        if (k === "F") return `assets/kaykit/forestNature/${n}_Color1.gltf`;
        if (k === "MP") return `assets/kaykit/medieval/decoration/props/${n}.gltf`;
        if (k === "MN") return `assets/kaykit/medieval/decoration/nature/${n}.gltf`;
        if (k === "MB") return `assets/kaykit/medieval/buildings/${n}.gltf`;
        return null;
      }
      function avDecor() {
        if (kaykit3D.aventureDecor?.parent) return;
        const groupe = new THREE.Group();
        groupe.name = "aventureDecor";
        kaykit3D.aventureDecor = groupe;
        (kaykit3D.root || kaykit3D.scene).add(groupe);
        const s = KAYKIT_CELL_SPACING;
        const rochers = (avRegion().rochers || []).filter(o => !AV.brises.includes(o.id)).map(o => ["F:Rock_3_D", o.r, o.c, .62, .6]);
        [...avRegion().decor, ...rochers].forEach(([nom, r, c, haut, rot = 0, dx = 0, dz = 0]) => {
          const url = avUrlDecor(nom);
          if (!url) return;
          avChargerModele(url).then(source => {
            if (!source || groupe !== kaykit3D?.aventureDecor) return;
            const m = source.clone(true);
            const bb = new THREE.Box3().setFromObject(m);
            const h = Math.max(.001, bb.max.y - bb.min.y);
            const k = haut * s / h;
            const g = new THREE.Group();
            g.add(m);
            g.scale.setScalar(k);
            const v = kaykitCellPosition(r, c, kaykitCellSurfaceY(r, c));
            g.position.set(v.x + dx * s, v.y - bb.min.y * k, v.z + dz * s);
            g.rotation.y = rot;
            m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.raycast = () => {}; } });
            groupe.add(g);
            kaykitOmbresARefaire = true;
          });
        });
      }
      function avDecorRetirer() {
        const d = kaykit3D?.aventureDecor;
        if (!d) return;
        d.parent?.remove(d);
        kaykit3D.aventureDecor = null;
      }

      const aventureSyncSceneBase = syncKayKitScene;
      syncKayKitScene = function syncKayKitSceneAventure() {
        aventureSyncSceneBase();
        try { avSync3D(); } catch (erreur) { console.warn("[ILYOS] aventure 3D", erreur); }
      };

      /* ---------- Interface ------------------------------------------------- */
      function avPortraitHeros() {
        return (AVENTURE_HEROS.find(h => h.modele === AV?.heros) || AVENTURE_HEROS[0]).portrait;
      }

      function avStyle() {
        if (document.getElementById("aventureStyle")) return;
        const style = document.createElement("style");
        style.id = "aventureStyle";
        style.textContent = `
          body.av-exploration #hudV2Top, body.av-exploration #hudV2Dock, body.av-exploration #turnRibbon,
          body.av-exploration .hud-v2-vignette, body.av-exploration #kaykitEnsembleBtn, body.av-exploration #plateauTactiqueBtn,
          body.av-exploration #ilyosHudOrganicV2, body.av-exploration .card-cycle-v7-card, body.av-exploration #altModeIntro,
          body.av-exploration #toast, html body.av-exploration[data-visual-mode] .kaykit-cursor-label.visible[data-kind], body.av-exploration .kaykit-status, body.av-exploration .v67-event-layer,
          body.av-exploration .turn-context, body.av-exploration #hudV2IslandDrawer { display:none !important; }
          html body.av-on[data-visual-mode] #gameScreen #ilyosHudOrganicV2 :is(#ov2Island,#ov2Invoke), body.av-on #hudV2IslandStatus { display:none !important; }
          .av-score{display:inline-flex;align-items:center}
          .av-score .av-cour{width:26px;height:21px;opacity:.5;filter:grayscale(.6)}
          .av-score.is-gagne .av-cour{opacity:1;filter:drop-shadow(0 0 6px rgba(255,210,90,.8))}
          #avHud{position:fixed;left:16px;top:14px;z-index:80;display:flex;align-items:center;gap:12px;pointer-events:none;font-family:Cinzel,Georgia,serif}
          #avHud .av-pt{width:70px;height:70px;border-width:3px}
          #avHud .av-col{display:flex;flex-direction:column;gap:7px}
          #avHud .av-nom{color:#f6e7c1;font-size:16px;letter-spacing:.14em;text-shadow:0 2px 4px rgba(0,0,0,.6)}
          #avHud .av-troupe{display:flex;gap:6px;align-items:center}
          #avHud .av-slot{width:26px;height:26px;border-radius:50%;border:1.5px dashed rgba(246,231,193,.5);background:rgba(16,20,40,.45) center 22%/150% auto no-repeat}
          #avHud .av-slot.plein{border:2px solid #ddb653;background-color:#1b2140}
          #avHud .av-cour{width:30px;height:24px;margin-right:2px;filter:drop-shadow(0 0 6px rgba(255,210,90,.8))}
          #avRegion{position:fixed;right:18px;top:16px;z-index:80;display:flex;align-items:center;gap:14px;color:#f6e7c1;font-family:Cinzel,Georgia,serif;
            font-size:14px;letter-spacing:.22em;text-shadow:0 2px 6px rgba(0,0,0,.7);text-transform:uppercase}
          #avRegion button{pointer-events:auto;width:38px;height:38px;border-radius:50%;border:1px solid rgba(221,182,83,.6);background:rgba(14,16,32,.7);
            color:#f6e7c1;font-size:17px;cursor:pointer}
          #avSac{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:80;display:flex;gap:10px}
          #avSac button{width:58px;height:58px;border-radius:14px;cursor:pointer;display:grid;place-items:center;padding:0;
            background:linear-gradient(180deg,rgba(28,34,64,.92),rgba(14,16,32,.92));border:1px solid rgba(221,182,83,.55);box-shadow:0 6px 14px rgba(0,0,0,.35)}
          #avSac .av-tours{display:flex;align-items:center;gap:6px;padding:0 14px;border-radius:14px;background:linear-gradient(180deg,rgba(28,34,64,.92),rgba(14,16,32,.92));border:1px solid rgba(221,182,83,.55)}
          #avSac .av-tours i{display:grid}
          #avSac .av-tours .is-use{opacity:.25;filter:grayscale(1)}
          #avSac button.is-choisi{border:2px solid #ffd879;box-shadow:0 0 0 3px rgba(255,216,121,.25),0 6px 14px rgba(0,0,0,.35)}
          #avSac button.is-pose{opacity:.55}
          #avSac button.is-pose::after{content:"↺";position:absolute;margin:34px 0 0 34px;color:#ffd879;font:700 15px system-ui}
          .av-pt{display:inline-block;width:46px;height:46px;border-radius:50%;background:#1b2140 50% 26%/150% auto no-repeat;border:2px solid #ddb653;
            box-shadow:0 0 0 2px rgba(0,0,0,.4),0 6px 14px rgba(0,0,0,.35);flex:none}
          #avTitre{position:fixed;left:0;right:0;top:13%;z-index:85;pointer-events:none;text-align:center;color:#fff3d6;
            font:400 44px/1.1 Cinzel,Georgia,serif;letter-spacing:.12em;text-shadow:0 3px 18px rgba(0,0,0,.65),0 0 30px rgba(255,200,110,.35);transition:opacity 1s ease}
          #avTitre small{display:block;margin-bottom:10px;font:700 12px/1 system-ui;letter-spacing:.34em;color:#ffd879;text-transform:uppercase}
          #avTitre em{display:block;margin-top:14px;font:400 17px/1.3 Cinzel,Georgia,serif;letter-spacing:.06em;color:#f6e7c1}
          #avTitre.is-parti{opacity:0}
          #avBrume{position:fixed;inset:0;z-index:84;pointer-events:none;opacity:0;transition:opacity .75s ease;background:radial-gradient(ellipse at 50% 45%,#2a2f5c,#0b0d1e 75%)}
          #avBrume.is-la{opacity:1}
          #avBandeau{position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:90;pointer-events:none;display:flex;align-items:center;gap:16px;
            padding:12px 34px 12px 14px;border-radius:999px;color:#f6e7c1;font:400 24px/1 Cinzel,Georgia,serif;letter-spacing:.18em;
            background:linear-gradient(90deg,rgba(40,18,60,0),rgba(40,18,60,.9) 16%,rgba(40,18,60,.9) 84%,rgba(40,18,60,0));text-shadow:0 2px 5px rgba(0,0,0,.6)}
          #avBandeau .av-pt{width:62px;height:62px;border-color:#8052bc}
          #avBandeau .av-pt.is-heros{border-color:#ddb653}
          #avBandeau i{font-style:normal;color:#ffd879}
          .av-voile{position:fixed;inset:0;z-index:2147483600;display:grid;place-items:center;padding:18px;
            background:radial-gradient(ellipse at 50% 35%,rgba(26,32,70,.72),rgba(5,7,16,.9));color:#f6ecd4;font-family:system-ui,sans-serif}
          .av-carte{width:min(460px,100%);padding:26px;border-radius:22px;text-align:center;
            background:linear-gradient(180deg,rgba(24,28,52,.96),rgba(12,14,30,.97));border:1px solid rgba(255,216,121,.42);box-shadow:0 24px 60px rgba(0,0,0,.55)}
          .av-kicker{font:700 11px/1 system-ui;letter-spacing:.24em;color:#ffd879;text-transform:uppercase}
          .av-titre{margin:10px 0 8px;font:700 28px/1.1 Cinzel,Georgia,serif;color:#fff6df;letter-spacing:.04em}
          .av-texte{margin:0 0 18px;font-size:15px;line-height:1.45;color:#e4dccb}
          .av-rival{width:92px;height:92px;margin:0 auto;border-radius:50%;background:#2a1640 50% 26%/150% auto no-repeat;border:3px solid #8052bc}
          .av-troupe{display:flex;justify-content:center;align-items:center;gap:10px;margin:14px 0 16px}
          .av-troupe .av-cour{font-size:30px;color:#ffd879;text-shadow:0 0 12px rgba(255,210,90,.8)}
          .av-fiches{display:grid;grid-template-columns:repeat(2,1fr);gap:12px;margin:18px 0 20px}
          .av-fiche{display:flex;flex-direction:column;align-items:center;gap:6px;padding:14px 10px 12px;border-radius:16px;cursor:pointer;color:#f6ecd4;
            background:linear-gradient(180deg,rgba(44,52,96,.75),rgba(18,22,46,.85));border:1px solid rgba(221,182,83,.35);transition:transform .12s,border-color .12s}
          .av-fiche:hover,.av-fiche:focus-visible{border-color:#ffd879;transform:translateY(-3px)}
          .av-fiche .av-pt{width:72px;height:72px}
          .av-fiche b{font:700 16px/1.1 Cinzel,Georgia,serif;color:#fff6df}
          .av-fiche small{font-size:13px;line-height:1.3;color:#e4dccb}
          .av-fiche em{display:flex;align-items:center;gap:7px;margin-top:auto;font:700 13px system-ui;color:#ffd879}
          .av-fiche em i{width:24px;height:34px;background:center/contain no-repeat}
          @media (max-height:520px){.av-heros.av-fiches{grid-template-columns:repeat(4,1fr)}.av-carte:has(.av-heros){width:min(720px,100%);padding:14px}
            .av-fiches{margin:8px 0}.av-fiche .av-pt{width:52px;height:52px}}
          .av-actions{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
          .av-btn{padding:12px 22px;border-radius:999px;cursor:pointer;font:700 13px system-ui;letter-spacing:.08em;text-transform:uppercase;
            background:transparent;color:#e4dccb;border:1px solid rgba(255,216,121,.35)}
          .av-btn.is-or{background:linear-gradient(180deg,#ffe29a,#e0b552);color:#1b1530;border-color:#ffe29a}
          @media (max-height:520px){
            #avHud .av-pt{width:50px;height:50px}#avHud .av-nom{font-size:12px}#avHud .av-slot{width:20px;height:20px}
            #avRegion{font-size:11px}#avTitre{font-size:28px}#avSac button{width:46px;height:46px}#avBandeau{font-size:16px;top:16%}#avBandeau .av-pt{width:44px;height:44px}
          }
          @media (max-width:640px){#avRegion span{display:none}}
        `;
        document.head.appendChild(style);
      }

      function avFormeSvg(forme) {
        const s = 9, h = Math.max(...forme.map(p => p[0])) + 1, l = Math.max(...forme.map(p => p[1])) + 1;
        const ox = (40 - l * (s + 2)) / 2, oy = (40 - h * (s + 2)) / 2;
        return `<svg width="40" height="40" viewBox="0 0 40 40">${forme.map(([r, c]) => `<rect x="${ox + c * (s + 2)}" y="${oy + r * (s + 2)}" width="${s}" height="${s}" rx="2" fill="#7fd9a8" stroke="#2c5e48"/>`).join("")}</svg>`;
      }
      const AV_EPEES_SVG = `<svg class="av-epees" width="30" height="30" viewBox="0 0 30 30" fill="none" stroke="#ffd879" stroke-width="2.2" stroke-linecap="round"><path d="M5 5l15 15M25 5L10 20M17 23l6-6M7 17l6 6M21 21l4 4M9 21l-4 4"/></svg>`;
      const AV_TOUR_SVG = `<svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="#ffc63d" stroke-width="2.6" stroke-linecap="round"><path d="M21 13a8 8 0 1 1-3-6.2"/><path d="M18.6 2.6l-.4 4.6-4.6-.4" stroke-linejoin="round"/></svg>`;
      const AV_COURONNE_SVG = `<svg class="av-cour" viewBox="0 0 30 24"><path d="M3 8l6 5 6-10 6 10 6-5-2 13H5z" fill="#ffcf3f" stroke="#a87a1a" stroke-width="1.2"/><circle cx="15" cy="16" r="2.2" fill="#ff2f4d"/></svg>`;

      let avHudCle = "";
      function avMajHud(force = false) {
        if (!AV || !aventure()) return;
        avStyle();
        const exploration = !aventureDuel();
        const compagnons = (state.characters || []).filter(g => g.avRecrue);
        const cle = `${exploration}|${AV.region}|${!!AV.halte}|${compagnons.map(g => g.avPortrait).join(",")}|${AV.sac.map(p => `${p.pose}:${p.forme.join(";")}`).join("/")}|${AV.pose?.i}|${avPrepare()}:${AV.tours}`;
        if (!force && cle === avHudCle && document.getElementById("avHud")) return;
        avHudCle = cle;
        ["avHud", "avSac", "avRegion"].forEach(id => document.getElementById(id)?.remove());
        if (!exploration) return;
        const hud = document.createElement("div");
        hud.id = "avHud";
        const slots = Array.from({ length: Math.max(3, compagnons.length) }, (_, i) => compagnons[i]
          ? `<span class="av-slot plein" style="background-image:url(${compagnons[i].avPortrait})"></span>`
          : `<span class="av-slot"></span>`).join("");
        hud.innerHTML = `<span class="av-pt" style="background-image:url(${avPortraitHeros()})"></span><div class="av-col"><div class="av-nom">VOYAGEUR</div><div class="av-troupe">${AV_COURONNE_SVG}${slots}</div></div>`;
        document.body.appendChild(hud);
        const region = document.createElement("div");
        region.id = "avRegion";
        region.innerHTML = `<span>${avRegion().nom}</span>${AV.halte ? `<button type="button" data-halte aria-label="Revenir à la dernière halte" title="Revenir à la dernière halte">↺</button>` : ""}<button type="button" data-menu aria-label="Menu" title="Menu">☰</button>`;
        region.querySelector("[data-menu]").addEventListener("click", () => avMenu());
        region.querySelector("[data-halte]")?.addEventListener("click", () => avRetourHalte());
        document.body.appendChild(region);
        const prepare = avPrepare();
        if (AV.sac.length || prepare) {
          const sac = document.createElement("div");
          sac.id = "avSac";
          sac.innerHTML = AV.sac.map((p, i) => `<button type="button" data-i="${i}" class="${p.pose ? "is-pose" : ""}${AV.pose?.i === i ? " is-choisi" : ""}" aria-label="Île du sac">${avFormeSvg(p.forme)}</button>`).join("")
            + (prepare ? `<span class="av-tours" role="img" aria-label="Quarts de tour restants : ${AV.tours}">${Array.from({ length: avToursPermis() }, (_, i) => `<i class="${i < AV.tours ? "" : "is-use"}">${AV_TOUR_SVG}</i>`).join("")}</span>` : "");
          sac.addEventListener("click", ev => {
            const b = ev.target.closest("[data-i]");
            if (b) avChoisirSac(Number(b.dataset.i));
          });
          document.body.appendChild(sac);
        }
      }

      // À l'arrivée : le nom de la région, en grand, puis il s'efface.
      function avTitreRegion() {
        avStyle();
        document.getElementById("avTitre")?.remove();
        const t = document.createElement("div");
        t.id = "avTitre";
        t.innerHTML = `<small>Région ${avNumero()}</small>${avRegion().nom}${avRegion().phrase ? `<em>${avRegion().phrase}</em>` : ""}`;
        // Laisse la scène se poser avant d'annoncer la région.
        t.classList.add("is-parti");
        document.body.appendChild(t);
        setTimeout(() => t.classList.remove("is-parti"), 600);
        setTimeout(() => t.classList.add("is-parti"), 3600);
        setTimeout(() => t.remove(), 4700);
      }

      function avBandeau(html) {
        avStyle();
        document.getElementById("avBandeau")?.remove();
        const b = document.createElement("div");
        b.id = "avBandeau";
        b.innerHTML = html;
        document.body.appendChild(b);
      }

      function avVoile(contenu) {
        avStyle();
        avFermerVoile();
        const voile = document.createElement("div");
        voile.id = "avVoile";
        voile.className = "av-voile";
        const carte = document.createElement("div");
        carte.className = "av-carte";
        carte.innerHTML = contenu;
        voile.appendChild(carte);
        document.body.appendChild(voile);
        return carte;
      }
      function avFermerVoile() { document.getElementById("avVoile")?.remove(); }

      function avMenu() {
        const carte = avVoile(`
          <div class="av-kicker">La Grande Traversée</div>
          <h2 class="av-titre">${avRegion().nom}</h2>
          <p class="av-texte">Ton voyage est gardé à chaque pas.</p>
          <div class="av-actions">
            <button type="button" class="av-btn" data-av="recommencer">Recommencer</button>
            <button type="button" class="av-btn" data-av="menu">Menu</button>
            <button type="button" class="av-btn is-or" data-av="continuer">Continuer</button>
          </div>`);
        carte.addEventListener("click", ev => {
          const a = ev.target.closest("[data-av]")?.dataset.av;
          if (a === "continuer") avFermerVoile();
          if (a === "menu") avQuitter();
          if (a === "recommencer") {
            try { localStorage.removeItem(AVENTURE_CLE); } catch (_) { }
            try { sessionStorage.setItem("ilyos.aventure", "1"); } catch (_) { }
            avQuitter();
          }
        });
      }

      function avQuitter() {
        state = null;
        try { location.reload(); } catch (_) { }
      }

      /* Clavier en exploration : les raccourcis de partie (Entrée = fin du
         tour, A Z E R, V…) n'ont pas de sens sans tour et finiraient le tour
         pour rien. Seules les touches de caméra passent. Échap annule la pose,
         sinon ouvre le menu de l'aventure. */
      const AV_TOUCHES_CAMERA = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "-", "=", "PageUp", "PageDown", "F11"]);
      window.addEventListener("keydown", ev => {
        if (!AV || !aventure() || aventureDuel()) return;
        const balise = ev.target?.tagName?.toUpperCase?.() || "";
        if (["INPUT", "TEXTAREA", "SELECT"].includes(balise)) return;
        if (AV_TOUCHES_CAMERA.has(ev.key)) return;
        ev.stopImmediatePropagation();
        if (ev.key === "Escape") {
          ev.preventDefault();
          if (AV.pose) avAnnulerPose();
          else if (document.getElementById("avVoile")) { if (!avOccupe) avFermerVoile(); }
          else avMenu();
        }
      }, true);
      document.addEventListener("contextmenu", ev => {
        if (AV?.pose && aventure() && !aventureDuel()) { ev.preventDefault(); avAnnulerPose(); }
      });

      /* ---------- Lancement ------------------------------------------------- */
      function avChoisirHeros() {
        const carte = avVoile(`
          <div class="av-kicker">La Grande Traversée</div>
          <h2 class="av-titre">Ton héros</h2>
          <div class="av-heros av-fiches">${AVENTURE_HEROS.map((h, i) => avFicheDon(h.modele, `data-h="${i}"`)).join("")}</div>
          <p class="av-texte">Ton village t'a confié sa couronne. Porte-la jusqu'au sanctuaire.</p>
          <div class="av-actions"><button type="button" class="av-btn" data-av-retour>Retour</button></div>`);
        /* Sans ce bouton, seul Échap ramenait au menu : au toucher, ouvrir
           l'Aventure obligeait à choisir un héros et à lancer le voyage. */
        carte.addEventListener("click", ev => {
          if (ev.target.closest("[data-av-retour]")) { avFermerVoile(); return; }
          const b = ev.target.closest("[data-h]");
          if (!b) return;
          avFermerVoile();
          const heros = AVENTURE_HEROS[Number(b.dataset.h)].modele;
          avLancer({ heros, ...avTroupeDirecte(heros) });
        });
      }

      // Entrée directe dans une région (?aventure=…) : la troupe qu'on y amènerait.
      function avTroupeDirecte(heros) {
        const region = AVENTURE_REGIONS.find(r => r.id === AVENTURE_DIRECTE);
        if (!region || region === AVENTURE_REGIONS[0]) return {};
        const avant = AVENTURE_REGIONS.slice(0, AVENTURE_REGIONS.indexOf(region));
        const troupe = [];
        avant.forEach(a => {
          const recrue = a.rencontre?.modeles.find(m => m !== heros && !troupe.includes(m));
          troupe.push(...[recrue, a.rival.modele].filter(Boolean));
        });
        return { region: region.id, vaincus: avant.map(a => a.rival.id),
          compagnons: troupe.map(modele => ({ modele, portrait: AVENTURE_DONS[modele].portrait, r: null, c: null })) };
      }

      function avOuvrir() {
        const sauve = avLire();
        if (sauve?.version === 1 && sauve.heros) return avLancer(sauve);
        avChoisirHeros();
      }

      function avMonde(depart) {
        const region = avRegionDe(depart.region);
        return {
          version: 1, region: region.id, heros: depart.heros,
          pos: depart.pos || null, iles: depart.iles || [], sac: depart.sac || [], ramasses: depart.ramasses || [],
          vaincus: depart.vaincus || [], compagnons: depart.compagnons || [], rivaux: depart.rivaux || null,
          rencontre: depart.rencontre || null, brises: depart.brises || [], tombees: depart.tombees || [], vents: depart.vents || {}, foulees: depart.foulees || [],
          tours: depart.tours ?? region.preparation.tours + ([depart.heros, ...(depart.compagnons || []).map(g => g.modele)].includes("hero1") ? 1 : 0),
          defaites: depart.defaites || 0, vue: !!depart.vue, halte: depart.halte || null, fini: !!depart.fini, piste: []
        };
      }

      function avLancer(depart) {
        // Une région finie avant que la suivante n'existe : on y passe à la reprise.
        AV = avMonde(depart.fini && avRegionSuivante(depart.region) ? avMondeSuivant(depart) : depart);
        const champ = (id, valeur) => { const el = document.getElementById(id); if (el) el.value = valeur; };
        els.playerCount.value = "1";
        renderSetupFields();
        const select = document.getElementById("boardSizeSelect");
        if (select && ![...select.options].some(o => o.value === String(AVENTURE_GRID))) {
          const o = document.createElement("option");
          o.value = String(AVENTURE_GRID);
          o.textContent = "21 × 21";
          o.hidden = true;
          select.appendChild(o);
        }
        champ("boardSizeSelect", String(AVENTURE_GRID));
        champ("startingBoardSelect", "classic");
        champ("turnTimerSelect", "0");
        champ("aiDifficultySelect", "easy");
        aventurePreparation = true;
        (document.getElementById("altStartBtn") || els.startBtn).click();
      }

      window.ILYOS_AVENTURE = {
        ouvrir: () => avOuvrir(),
        lancer: (heros = "hero0") => { try { localStorage.removeItem(AVENTURE_CLE); } catch (_) { } avLancer({ heros }); },
        recruter: i => { const g = state.characters.filter(x => x.avEtranger)[i]; if (g) { avFermerVoile(); avRecruter(g.id); } },
        /* Banc : fait tomber un combattant du duel, puis relève un camp. */
        chute: id => { const g = characterById(id); if (g) { removeCharacterFromGame(g, g.r, g.c); renderAll(); } },
        relever: camp => { avRelever(camp); renderAll(); },
        etat: () => AV ? {
          ...JSON.parse(JSON.stringify({ ...AV, photoDuel: null, halte: !!AV.halte })), duel: aventureDuel(), occupe: avOccupe,
          heros: (h => h ? [h.r, h.c] : null)(avHeros()), winner: state?.winner ?? null,
          rivaux: (state?.characters || []).filter(g => g.player === 1).map(g => [g.r, g.c]),
          troupe: (state?.characters || []).filter(g => g.player === 0 && !g.avEtranger).map(g => [g.modele, g.r, g.c])
        } : null,
        /* Banc et captures : gestes de l'exploration. */
        clic: (r, c) => avClic(r, c),
        sac: i => avChoisirSac(i),
        poser: (r, c) => { if (AV?.pose) { state.hoverAnchor = [r, c]; avPoser(r, c); } },
        survol: (r, c) => avSurvol(r, c),
        halte: () => avRetourHalte(),
        camera: (r, c, o) => avCamera(r, c, o || {}),
        /* Banc : centre d'une case à l'écran, pour un vrai clic ou un vrai toucher. */
        ecran: (r, c) => {
          const p = kaykitCellPosition(r, c, isLand(r, c) ? kaykitCellSurfaceY(r, c) : 0);
          const v = new THREE.Vector3(p.x, p.y, p.z).project(kaykit3D.camera);
          const b = kaykit3D.renderer.domElement.getBoundingClientRect();
          return [b.left + (v.x + 1) / 2 * b.width, b.top + (1 - v.y) / 2 * b.height];
        },
        /* Banc : le duel en cours joué par le CPU des deux côtés. */
        toutCPU: (voyageur = "normal", rival = null) => {
          if (!aventureDuel()) return false;
          state.players[0].isAI = true;
          state.players[0].aiDifficulty = voyageur;
          if (rival) state.players[1].aiDifficulty = rival;
          const token = ++aiRunToken;
          setTimeout(() => runAITurn(token), 50);
          return true;
        },
        /* Banc : clôt le duel en cours comme gagné ou perdu. */
        terminerDuel: victoire => { if (aventureDuel()) { state.winner = victoire ? 0 : 1; avFinDuel(!!victoire); } },
        reprendre: () => { avFermerVoile(); avRestaurer(AV?.photoDuel); },
        effacer: () => { try { localStorage.removeItem(AVENTURE_CLE); } catch (_) { } }
      };

      if (/[?&]aventure\b/.test(location.search)) setTimeout(() => avOuvrir(), 900);
      try {
        if (sessionStorage.getItem("ilyos.aventure") === "1") {
          sessionStorage.removeItem("ilyos.aventure");
          setTimeout(() => avOuvrir(), 900);
        }
      } catch (_) { }
