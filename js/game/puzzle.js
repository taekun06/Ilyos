      /* =====================================================================
         PUZZLES — le cabinet d'énigmes

         Une collection d'énigmes à budget fermé : un plateau taillé à la main,
         une main de cartes figée, un objectif. Tout se résout DANS UN SEUL
         TOUR — la main EST le budget, et c'est elle qui fait la difficulté.

         Ce fragment ne modifie aucune règle. Il construit un `state` normal,
         laisse le joueur agir avec les vrais handlers d'ui.js, et se contente
         d'observer l'état pour décider si l'énigme est résolue ou perdue. Les
         prédicats d'objectif appellent les MÊMES fonctions que le jeu réel
         (isCrownValidationCell, validationBloqueeParAdversaire,
         artifactCarriedBy) : aucune seconde version des règles ne vit ici.

         Deux libertés sont accordées aux définitions, parce qu'une énigme n'est
         pas une partie :
         - `sanctuary: false` retire la croix centrale (isSanctuary est
           ENVELOPPÉE, jamais réécrite) ;
         - `villages` absent retire les villages du joueur concerné, ce qui rend
           la validation de couronne impossible et force un autre objectif.

         Point d'entrée : l'événement `ilyos-puzzle-requested` (émis par
         js/version-bootstrap.js au clic sur PUZZLES) ou `ILYOS_PUZZLE.open()`.
         ===================================================================== */

      /* La campagne parle de SANCTUAIRES, pas d'énigmes numérotées. Le joueur
         ne doit jamais lire « Puzzle 12/17 » : il lit un nom de lieu et l'état
         de son réveil. Les identifiants internes (p01…p17) ne bougent pas —
         c'est sur eux que la progression est enregistrée. */
      const PUZZLE_ACTES = {
        PROLOGUE: "Prologue · La première lueur",
        I: "Acte I · Les Voies éteintes",
        II: "Acte II · Les Îles se souviennent",
        III: "Acte III · La Dissonance",
        CONFLUENCE: "Confluence",
        IV: "Acte IV · Les Cimes",
        V: "Acte V · Les Grands Archipels",
        VI: "Acte VI · Les Mécanismes",
        VII: "Acte VII · Les Six Couleurs",
        VIII: "Acte VIII · Les Trônes dispersés",
        IX: "Acte IX · Les Bâtisseurs",
        X: "Acte X · Les Murs étoilés",
        XI: "Acte XI · Le Grand Œuvre",
        XII: "Acte XII · Les Murs mouvants",
        XIII: "Acte XIII · Les Grands Remparts",
        XIV: "Acte XIV · Les Gestes rares",
        XV: "Acte XV · Les Couronnes lancées",
        XVI: "Acte XVI · Les Geôliers"
      };

      /* Les trois principes anciens ne sont JAMAIS présentés comme des
         catégories : un symbole discret sur la fiche, rien de plus. */
      const PUZZLE_PRINCIPES = {
        MESURE: { signe: "◆", nom: "La Mesure" },
        CADENCE: { signe: "◇", nom: "La Cadence" },
        TRACE: { signe: "◈", nom: "La Trace" }
      };

      const PUZZLE_STORAGE_KEY = "ilyos.puzzles.progress";
      const PUZZLE_DEV_KEY = "ilyos.puzzles.dev";

      /* Rempli par js/game/puzzle-levels.js. Déclaré ici pour que le moteur ne
         dépende pas de l'ordre d'évaluation des fragments. */
      const PUZZLES = [];

      const PUZZLE = {
        active: false,
        menuOpen: false,
        index: -1,
        def: null,
        budget: 0,
        restarted: false,
        /* Numéro de montage, incrémenté à chaque puzzleStart. Sert à donner une
           identité distincte aux gardiens d'une énigme à l'autre. */
        serie: 0,
        ended: false,
        pollTimer: null,
        dom: null,
        menuDom: null,
        prevRenderMode: null,
        lastFrame: null,
        everStarted: false,
        spent: 0,
        markerKey: null,
        rivalTurn: 0,
        replying: false,
        islandsByKey: {},
        charsByKey: {},
        /* Minuterie de l'objectif : il paraît, se laisse lire, s'efface. */
        objectifTimer: null
      };

      /* ---------- Sanctuaire optionnel ---------------------------------
         La croix centrale est de la terre indestructible dans une partie
         normale. Certaines énigmes ont besoin d'un plateau entièrement libre :
         on ENVELOPPE isSanctuary au lieu d'en écrire une seconde version, pour
         que isLand(), la validité des rotations et le reste du moteur restent
         la seule autorité. */
      const puzzleIsSanctuaryBase = isSanctuary;
      isSanctuary = function isSanctuaryPuzzleAware(r, c) {
        if (PUZZLE.active && PUZZLE.def && PUZZLE.def.sanctuary === false) return false;
        return puzzleIsSanctuaryBase(r, c);
      };

      /* Un Relais de campagne peut occuper trois cases qui ne sont pas dans
         un coin. On conserve le château et toutes les règles de validation
         existantes ; seule la forme de sa zone vient alors de la définition. */
      const puzzleCornerCrownCellsBase = cornerCrownCellsForVillage;
      cornerCrownCellsForVillage = function cornerCrownCellsForVillagePuzzleAware(village) {
        const relais = PUZZLE.active && PUZZLE.def?.validation;
        const villageDuJoueur = state?.players?.[0] && villagesForPlayer(state.players[0])
          .some(v => v.r === village?.r && v.c === village?.c);
        if (relais && villageDuJoueur) return relais.map(([r, c]) => [r, c]);
        return puzzleCornerCrownCellsBase(village);
      };

      /* ---------- Couronne validée --------------------------------------
         Dans une partie, une couronne validée renaît au sanctuaire. Dans une
         énigme elle a fini son voyage : elle quitte le plateau. Sans cela, une
         énigme à deux couronnes se gagnerait en validant deux fois la même,
         revenue au centre à mi-chemin du village. */
      const puzzleResetArtifactBase = resetArtifactObject;
      resetArtifactObject = function resetArtifactObjectPuzzleAware(artifact) {
        if (PUZZLE.active && artifact) {
          artifact.active = false;
          artifact.carrierId = null;
          return;
        }
        puzzleResetArtifactBase(artifact);
      };

      /* UNE COURONNE ÉTEINTE LE RESTE. ensureArtifactState() (core.js) rallume
         la première couronne « par précaution » à chaque lecture : juste en
         partie, faux en énigme, où une énigme SANS couronne en voyait surgir
         une au centre du plateau (Destinée) et où une couronne validée
         revenait en jeu sur la case du village. */
      const puzzleEnsureArtifactBase = ensureArtifactState;
      ensureArtifactState = function ensureArtifactStatePuzzleAware() {
        const eteinte = !!(state && state.puzzle && state.artifact && state.artifact.active === false);
        puzzleEnsureArtifactBase();
        if (eteinte) state.artifact.active = false;
      };

      /* ---------- Formes autorisées ------------------------------------
         `placement: { formes: { domino: 1 } }` n'ouvre que les formes listées,
         chacune en nombre compté. Sans cette liste, une énigme qui rouvre la
         pose offrirait les neuf formes à volonté — une Croix pose un pont
         n'importe où et dissout le puzzle. */
      function puzzleFormesAutorisees() {
        return PUZZLE.active && PUZZLE.def?.placement?.formes || null;
      }
      const puzzleShapeLimitReachedBase = shapeLimitReached;
      shapeLimitReached = function shapeLimitReachedPuzzleAware(shapeKey) {
        const formes = puzzleFormesAutorisees();
        if (!formes) return puzzleShapeLimitReachedBase(shapeKey);
        const nombre = formes[shapeKey] || 0;
        return shapeUsageCountForOwner(state.currentPlayer, shapeKey) >= nombre;
      };

      /* Îles encore posables dans l'énigme en cours, ou null si elle ne compte
         pas ses formes. Le HUD l'affiche sur le bouton Île (ui.js). */
      function puzzleIlesRestantes() {
        const formes = puzzleFormesAutorisees();
        if (!formes || !state) return null;
        return Object.keys(formes).reduce((total, forme) =>
          total + Math.max(0, (formes[forme] || 0) - shapeUsageCountForOwner(0, forme)), 0);
      }

      /* `placement.plusieursParTour` : l'énigme laisse poser toutes ses îles
         dans le même tour (les six couleurs à deux îles). Le compte des formes
         reste la seule limite. */
      function puzzlePoseEncoreOuverte() {
        return !!(PUZZLE.active && PUZZLE.def?.placement?.plusieursParTour && (puzzleIlesRestantes() || 0) > 0);
      }

      /* Dans une énigme, poser une île n'est JAMAIS une obligation : c'est un
         coup comme un autre, à jouer au bon moment ou pas du tout. Sans cela,
         le tour ne pourrait plus finir une fois le stock de formes épuisé. */
      const puzzleObligationIleBase = obligationIleRemplie;
      obligationIleRemplie = function obligationIleRempliePuzzleAware(source = state) {
        if (PUZZLE.active && source?.puzzle) return true;
        return puzzleObligationIleBase(source);
      };

      /* ---------- Comptage exact des cartes -----------------------------
         Le budget ne peut pas se déduire de « ce qu'il reste » : quand la pioche
         se vide, drawCards() REMÉLANGE la défausse et rend des cartes déjà
         dépensées (voir ui.js). Une énigme multi-tours se croirait alors
         inépuisable et ne pourrait jamais être déclarée perdue.

         On compte donc à la source. consumeAvailableActions est le seul point
         de passage d'une carte jouée, et il rend le nombre réellement consommé ;
         on l'enveloppe comme card-rules-physical-reserve.js l'a fait avant nous,
         en ne comptant que le joueur humain — le rival puise dans un paquet
         vide et ne dépense rien. */
      const puzzleConsumeBase = consumeAvailableActions;
      consumeAvailableActions = function consumeAvailableActionsPuzzleAware(type, count = 1, player = currentPlayer()) {
        const depense = puzzleConsumeBase(type, count, player);
        if (PUZZLE.active && player && player.id === 0) PUZZLE.spent += depense;
        return depense;
      };

      /* L'annulation rend les cartes au joueur ; le compteur doit les rendre
         aussi. On recalcule alors la dépense par différence — exact ici, parce
         qu'une énigme ne remélange jamais sa défausse (voir puzzlePlayRivalTurn)
         et que l'historique d'annulation ne franchit pas les tours. */
      function puzzlePotentialLeft() {
        const joueur = state?.players?.[0];
        if (!joueur) return 0;
        try {
          return (joueur.deck?.length || 0)
            + availableActionCount("MOVE", joueur)
            + availableActionCount("PUSH", joueur)
            + availableActionCount("MAGIC", joueur);
        } catch (_) { return 0; }
      }

      const puzzleRestoreUndoBase = restoreUndoSnapshot;
      restoreUndoSnapshot = function restoreUndoSnapshotPuzzleAware() {
        const restaure = puzzleRestoreUndoBase();
        if (restaure && PUZZLE.active) {
          PUZZLE.spent = Math.max(0, PUZZLE.budget - puzzlePotentialLeft());
        }
        return restaure;
      };

      /* ---------- Progression ------------------------------------------- */
      function puzzleLoadProgress() {
        try { return JSON.parse(localStorage.getItem(PUZZLE_STORAGE_KEY) || "{}") || {}; }
        catch (_) { return {}; }
      }

      function puzzleSaveProgress(progress) {
        try { localStorage.setItem(PUZZLE_STORAGE_KEY, JSON.stringify(progress)); } catch (_) { }
      }

      /* CHANTIER DES TRANSITIONS — tout est ouvert.
         Régler un voyage demande de l'atteindre des dizaines de fois, et les
         Sanctuaires intéressants sont en fin de campagne. Exiger de résoudre
         les dix-sept précédents rendrait le travail impraticable.

         À REMETTRE quand les transitions seront réglées : il suffit de rendre
         sa ligne à la fonction ci-dessous. La progression, elle, continue
         d'être enregistrée normalement — rien n'est perdu. */
      const PUZZLE_TOUT_OUVERT = true;

      function puzzleDevUnlocked() {
        if (PUZZLE_TOUT_OUVERT) return true;
        try { if (localStorage.getItem(PUZZLE_DEV_KEY) === "1") return true; } catch (_) { }
        try { return /[?&]dev=puzzles(&|$)/.test(location.search); } catch (_) { return false; }
      }

      function puzzleUnlocked(index) {
        if (index <= 0 || puzzleDevUnlocked()) return true;
        const progress = puzzleLoadProgress();
        const precedent = PUZZLES[index - 1];
        return !!(precedent && progress[precedent.id] && progress[precedent.id].solved);
      }

      /* ---------- Main de cartes ---------------------------------------
         Une définition écrit sa main soit en liste (["MOVE","PUSH"]) soit en
         comptes ({MOVE:4, PUSH:7}), la seconde forme étant seule lisible quand
         le budget dépasse la dizaine. */
      function puzzleHandList(hand) {
        if (Array.isArray(hand)) return hand.slice();
        const liste = [];
        ["MOVE", "PUSH", "MAGIC"].forEach(type => {
          for (let i = 0; i < (hand?.[type] || 0); i++) liste.push(type);
        });
        return liste;
      }

      /* Une énigme multi-tours écrit sa PIOCHE, tour 1 en tête :

           deck: [ ["MOVE","MOVE","PUSH"], ["PUSH","PUSH"] ]

         drawCards() tire par `deck.pop()`, donc par la FIN du tableau : la
         liste est aplatie puis retournée ici, et la définition reste lisible
         dans l'ordre où le joueur verra les cartes. */
      function puzzleDeckList(deck) {
        if (!deck) return [];
        const tours = Array.isArray(deck[0]) ? deck : [deck];
        return tours.flat();
      }

      function puzzleIsMultiTurn(def = PUZZLE.def) {
        return !!(def && def.deck);
      }

      /* Cartes encore disponibles : la main, la réserve, ET ce qui dort dans la
         pioche. Sans ce dernier terme, une énigme multi-tours se croirait
         perdue dès son premier tour, et le compteur afficherait un budget déjà
         dépensé. */
      function puzzleCardsSpent() {
        return PUZZLE.spent;
      }

      function puzzleCardsLeft() {
        return Math.max(0, PUZZLE.budget - PUZZLE.spent);
      }

      /* ---------- Fabrique de plateau ----------------------------------- */
      function puzzleBuildState(def) {
        setBoardSize(def.board || 11);

        const noms = ["TOI", "LES RIVAUX"];
        const players = noms.map((name, i) => {
          const villages = (def.villages?.[i] || []).map(([r, c]) => ({ r, c }));
          return {
            id: i, name, color: PLAYER_COLORS[i], icon: PLAYER_ICONS[i],
            isAI: false, aiDifficulty: null,
            village: villages[0] || null, villages,
            score: 0, deck: [], discard: [], hand: [],
            stash: { MOVE: 0, PUSH: 0, MAGIC: 0 }
          };
        });

        state = {
          players, soloMode: false, onlineMode: false, visualMode: "alternative",
          startingBoardMode: "classic", startingBoardPreset: null,
          turnDurationSeconds: 0, setupSelectionPending: false, draft: null,
          aiDifficulty: null, currentPlayer: 0, round: 1, turn: 1,
          islands: [], characters: [],
          artifact: { id: "crown-1", r: CENTER.r, c: CENTER.c, carrierId: null, active: false },
          secondArtifact: { id: "crown-2", r: CENTER.r, c: CENTER.c, carrierId: null, active: false },
          extraArtifacts: [],
          /* Murs étoilés (murs.js) : `def.murs` les pose au départ, chacun
             nommé par sa `key` — c'est ce nom que les solutions emploient. */
          murs: (def.murs || []).map((m, k) => ({ id: m.key || `MUR${k + 1}`, o: m.o, i: m.i, j: m.j, n: m.n })),
          phase: "ACTION_SELECT",
          /* disableSecondCrown : sans lui, activateSecondCrownIfNeeded()
             fait surgir une seconde couronne dès qu'un gardien ramasse la
             première (voir core.js). Une énigme compte ses couronnes une par
             une — signalé en jeu sur la sixième, où passer la couronne à un
             allié en faisait apparaître une seconde. */
          rules: {
            allowDissolve: false, islandLimitPerPlayer: 0,
            shapeLimitPerOwner: 0, disableSecondCrown: true,
            /* Une énigme qui rouvre la pose peut la rendre PAYANTE (deux
               cartes, la règle du mode personnalisé) : invoquer un Gardien
               devient alors un choix d'optimisation, pas un cadeau. */
            ilesPayantes: !!def.placement?.payante
          },
          /* La pose est neutralisée : une énigme se résout avec les cartes
             qu'on lui donne, pas en fabriquant du terrain. Une définition peut
             la rouvrir avec `placement: true`. */
          islandPlacedThisTurn: !def.placement,
          centerCrownTakenThisTurn: false,
          couronnesEnAttente: [], treasureDropFromId: null, crownPickupCell: null,
          selectedIslandShape: null, placementCells: null, placementOriginIndex: 0,
          placementRotationSteps: 0, hoverAnchor: null, pendingSpawnIslandId: null,
          fxCells: [], inputLocked: false, aiThinking: false, timerExpiring: false,
          turnTimeLeft: null, turnDeadline: null,
          selectedActionCardId: null, selectedActionType: null, selectedActionCount: 1,
          pushForceChoice: 1, crownStealTargetId: null, aiCrownMemory: {},
          crownPickupArtifactId: null, treasureDropArtifactId: null, crownTransferTargetIds: [],
          selectedCharId: null, selectedIslandId: null, selectedMagicPivot: null,
          magicPreviewDirection: 0, magicPreviewSteps: 0, magicPreviewCells: null,
          magicPreviewValid: false, magicHoverIslandId: null, magicHoverPivot: null,
          actionHoverCell: null, smartHoverType: null, smartHoverPath: [],
          smartPushForce: null, smartPushTargets: new Set(), pushOptions: [],
          pushHoverOptionId: null, pushTargetId: null, pendingDirectMoveTarget: null,
          reachable: new Set(), nextIslandId: 1, nextCharId: 100,
          undoHistory: [], winner: null,
          puzzle: true
        };

        /* Terrain : une entrée = une île. Le découpage appartient à l'auteur de
           l'énigme, puisque c'est lui qui décide ce qui peut pivoter. */
        PUZZLE.islandsByKey = {};
        (def.islands || []).forEach(entry => {
          const cells = Array.isArray(entry) ? entry : entry.cells;
          const id = tutoAddIsland(cells.map(([r, c]) => [r, c]), 0);
          if (!Array.isArray(entry) && entry.key) PUZZLE.islandsByKey[entry.key] = id;
        });

        /* Une case de village est de la TERRE au sens des règles — isLand()
           passe par villageAt() — mais rien ne la DESSINE : le château se
           retrouve suspendu à l'écart des îles, comme s'il flottait seul.
           On matérialise donc chaque coin de village qu'aucune île ne couvre.
           Sans effet sur les règles (la case était déjà praticable) ni sur les
           rotations (villageAt les refusait déjà), et le plateau redevient
           lisible. */
        Object.values(def.villages || {}).forEach(coins => {
          (coins || []).forEach(([r, c]) => {
            if (!islandAt(r, c)) tutoAddIsland([[r, c]], 0);
          });
        });

        /* Gardiens. `crown: 1|2` fait porter la couronne correspondante. */
        PUZZLE.serie++;
        PUZZLE.charsByKey = {};
        (def.guardians || []).forEach(g => {
          /* IDENTITÉ PROPRE À CHAQUE MONTAGE. `state.nextCharId` repart à 100 pour
             chaque énigme : sans le numéro de série, les gardiens s'appelaient
             `pz-100`, `pz-101` PARTOUT. syncKayKitCharacters croyait alors
             reconnaître un gardien déjà là, réutilisait son visuel et le
             TÉLÉPORTAIT — au lieu de jouer playCharacterSpawn. C'est ce qui
             faisait surgir les gardiens du Sanctuaire suivant au lieu de les
             faire entrer. */
          const char = { id: `pz${PUZZLE.serie}-${state.nextCharId++}`, player: g.p || 0, r: g.r, c: g.c };
          /* CHACUN SA COULEUR. Quand l'énigme attend chaque Gardien sur SA case
             (assignedCells), le chevalier prend la couleur de cette case :
             c'est le seul appariement, sans signe à déchiffrer. */
          const rangCouleur = Number.isInteger(g.couleur) ? g.couleur
            : def.goal?.type === "assignedCells" && g.key
              ? Object.keys(def.goal.pairs || {}).indexOf(g.key) + 1 : 0;
          if (rangCouleur > 0 && PUZZLE_SCEAU_COLORS[rangCouleur] != null) char.teinte = PUZZLE_SCEAU_COLORS[rangCouleur];
          state.characters.push(char);
          if (g.key) PUZZLE.charsByKey[g.key] = char.id;
          if (g.crown) {
            const crown = puzzleCrownSlot(g.crown);
            if (PUZZLE_SCEAU_COLORS[g.crown] != null && def.goal?.type === "couleursAuTrone") crown.teinte = PUZZLE_SCEAU_COLORS[g.crown];
            crown.active = true;
            crown.carrierId = char.id;
            crown.r = g.r;
            crown.c = g.c;
          }
        });

        /* Couronnes au sol. */
        (def.crowns || []).forEach(entry => {
          const crown = puzzleCrownSlot(entry.slot || 1);
          if (PUZZLE_SCEAU_COLORS[entry.slot] != null && def.goal?.type === "couleursAuTrone") crown.teinte = PUZZLE_SCEAU_COLORS[entry.slot];
          crown.active = true;
          crown.carrierId = null;
          crown.r = entry.r;
          crown.c = entry.c;
        });

        if (puzzleIsMultiTurn(def)) {
          /* Multi-tours : on remplit la PIOCHE et on laisse le vrai drawCards()
             distribuer. Toute la boucle de tour du jeu reste en place —
             beginTurn(), scoreCrownsAtTurnStart(), la réserve de fin de tour —
             et seule la composition du paquet est écrite d'avance. */
          const pioche = puzzleDeckList(def.deck);
          PUZZLE.budget = pioche.length;
          state.players[0].deck = pioche
            .map((action, i) => ({ id: `PZ-D${i}`, action, used: false }))
            .reverse();
          drawCards(state.players[0], 5);
        } else {
          const main = puzzleHandList(def.hand);
          state.players[0].hand = main.map((action, i) => ({ id: `PZ-H${i}`, action, used: false }));
          PUZZLE.budget = main.length;
        }
        PUZZLE.rivalTurn = 0;
        PUZZLE.replying = false;
        PUZZLE.spent = 0;
      }

      /* ---------- Objectifs ---------------------------------------------
         Chaque prédicat lit l'état par les fonctions de règles du jeu. Aucun ne
         réimplémente une condition de victoire. */
      const PUZZLE_GOALS = {
        /* Livrer une couronne : exactement l'éligibilité testée par
           scoreCrownsAtTurnStart (porteur vivant, case de validation, aucun
           rival dans les trois cases du village). */
        crownDelivered(def, goal) {
          const joueur = state.players[goal.player ?? 0];
          if (!joueur) return false;
          return (state.characters || []).some(char =>
            char.player === joueur.id
            && !!artifactCarriedBy(char.id)
            && isCrownValidationCell(joueur, char.r, char.c)
            && !validationBloqueeParAdversaire(joueur, char.r, char.c));
        },

        /* Un gardien du joueur sur une case précise. */
        reachCell(def, goal) {
          return (state.characters || []).some(char =>
            char.player === (goal.player ?? 0)
            && char.r === goal.cell[0] && char.c === goal.cell[1]);
        },

        /* Chaque Gardien NOMMÉ sur SA case, en même temps. La différence avec
           occupyCells n'est pas cosmétique : tant que n'importe qui pouvait
           remplir n'importe quelle case, le joueur se contentait d'envoyer
           chacun vers la plus proche et toute contrainte d'ordre se dissolvait.
           En liant le porteur à sa destination, on rend les croisements
           obligatoires — c'est la leçon des Quatre mains, qui n'en avait
           aucune. */
        assignedCells(def, goal) {
          return Object.entries(goal.pairs || {}).every(([cle, cellule]) => {
            const char = characterById(PUZZLE.charsByKey[cle]);
            return !!char && char.player === (goal.player ?? 0)
              && char.r === cellule[0] && char.c === cellule[1];
          });
        },

        /* Des gardiens du joueur sur TOUTES les cases listées, en même temps. */
        occupyCells(def, goal) {
          return (goal.cells || []).every(([r, c]) => {
            const occupant = characterAt(r, c);
            return !!occupant && occupant.player === (goal.player ?? 0);
          });
        },

        /* Plus aucun gardien adverse en jeu. */
        eliminateAll(def, goal) {
          const adverse = goal.enemy ?? 1;
          return !(state.characters || []).some(char => char.player === adverse);
        },

        /* Une couronne — portée ou au sol — sur une case précise. */
        crownAtCell(def, goal) {
          return activeArtifacts().some(crown => {
            const porteur = crown.carrierId ? characterById(crown.carrierId) : null;
            const r = porteur ? porteur.r : crown.r;
            const c = porteur ? porteur.c : crown.c;
            return r === goal.cell[0] && c === goal.cell[1];
          });
        },

        /* Chaque case listée porte une couronne (portée ou au sol). */
        crownsAtCells(def, goal) {
          return (goal.cells || []).every(([r, c]) =>
            PUZZLE_GOALS.crownAtCell(def, { cell: [r, c] }));
        },

        /* Un gardien du joueur, PORTANT une couronne, sur une case précise. */
        carryToCell(def, goal) {
          const char = characterAt(goal.cell[0], goal.cell[1]);
          return !!char && char.player === (goal.player ?? 0) && !!artifactCarriedBy(char.id);
        },

        /* Points réellement marqués. À la différence de crownDelivered, qui
           constate une position, celui-ci attend que scoreCrownsAtTurnStart ait
           accordé le point au début du tour suivant — la vraie règle, seule
           applicable dès qu'une énigme dure plus d'un tour. */
        scored(def, goal) {
          const joueur = state.players[goal.player ?? 0];
          return !!joueur && (joueur.score || 0) >= (goal.count ?? 1);
        },

        /* LES SIX COULEURS : chaque Gardien teint (`couleur: k`) porte la
           couronne de SA couleur (rang k) et se tient sur SON trône
           (`goal.trones[k]`), tous en même temps. N'importe qui peut porter,
           passer ou lancer n'importe quelle couronne en route : seule
           l'arrivée est appariée. */
        couleursAuTrone(def, goal) {
          return Object.entries(goal.trones || {}).every(([rang, [r, c]]) => {
            const char = characterAt(r, c);
            if (!char || char.player !== (goal.player ?? 0)) return false;
            const g = (def.guardians || []).find(x => PUZZLE.charsByKey[x.key] === char.id);
            if (!g || g.couleur !== Number(rang)) return false;
            const couronne = artifactCarriedBy(char.id);
            return !!couronne && couronne.id === `crown-${rang}`;
          });
        },

        /* Tous les objectifs listés, simultanément. Permet des énigmes à
           double contrainte sans inventer un prédicat par combinaison. */
        all(def, goal) {
          return (goal.goals || []).every(sous => {
            const predicat = PUZZLE_GOALS[sous.type];
            return !!predicat && !!predicat(def, sous);
          });
        }
      };

      function puzzleGoalReached() {
        const def = PUZZLE.def;
        if (!def || !state) return false;
        const predicat = PUZZLE_GOALS[def.goal?.type];
        if (!predicat) return false;
        try { return !!predicat(def, def.goal); } catch (_) { return false; }
      }

      /* ---------- Échec ---------------------------------------------------
         Une énigme est perdue quand plus rien ne peut changer : aucune carte
         jouable, ou plus aucun gardien pour agir. Une définition peut ajouter
         sa propre condition (`fail`), toujours évaluée APRÈS l'objectif. */
      function puzzleFailed() {
        const def = PUZZLE.def;
        if (!def || !state) return false;
        /* Pendant la riposte du rival et pendant la bascule de tour, l'état est
           transitoire : la main est vide entre la défausse et la pioche, et un
           Gardien peut avoir quitté le jeu en validant sa couronne. Juger là
           reviendrait à déclarer perdue une énigme en train d'être gagnée. */
        if (PUZZLE.replying || state.currentPlayer !== 0 || state.turnTransitioning) return false;
        if (!(state.characters || []).some(char => char.player === 0)) return true;
        if (typeof def.fail === "function") {
          try { if (def.fail()) return true; } catch (_) { }
        }
        return puzzleCardsLeft() <= 0;
      }

      /* ---------- Feuille de style --------------------------------------
         Tout est préfixé et ne vise que des identifiants propres aux énigmes.
         Le chrome de jeu masqué reprend la liste du tutoriel : une énigme se
         joue dans un seul tour, sans fin de tour, sans annulation, sans pose. */
      function puzzleInjectStyle() {
        if (document.getElementById("ilyos-puzzle-style")) return;
        const style = document.createElement("style");
        style.id = "ilyos-puzzle-style";
        style.textContent = `
          /* Pendant une séquence, le calque CAPTE les clics : c'est ce qui
             permet de la passer, et cela évite au passage qu'un clic destiné
             à l'interrompre sélectionne un Gardien sur le plateau. */
          #puzzleLayer.reveil{pointer-events:auto;}
          #puzzleLayer{position:fixed;inset:0;z-index:1500001;pointer-events:none;
            font-family:'Nunito Sans','Inter',system-ui,sans-serif;color:#eaf1ff;}
          /* ================= LE HUD DES VOIES =================
             Or et nuit, rien d'autre. Chaque commande est un rond de verre
             sombre cerclé d'or : faible au repos, il ne s'allume qu'au
             regard. Aucun panneau, aucune barre, aucun portrait — le plateau
             garde l'écran, c'est lui qu'on regarde.

             Les compteurs DÉPLACER/POUSSER/MAGIE ne sont PAS refaits ici : ce
             sont les vrais boutons du HUD (#hudV2MoveCount…), simplement
             redessinés en ronds le temps d'une énigme. Aucun handler dupliqué,
             aucune règle touchée — voir le bloc « chrome de jeu » plus bas. */
          #puzzleLayer{--pz-or:#f6e2ae;--pz-or-vif:#fff3d4;
            --pz-cercle:rgba(255,232,170,.72);--pz-nuit:rgba(6,10,22,.58);}

          #puzzleLayer button{pointer-events:auto;cursor:pointer;font:inherit;
            font-size:12px;color:var(--pz-or);background:var(--pz-nuit);
            border:1px solid var(--pz-cercle);border-radius:999px;padding:7px 14px;
            letter-spacing:.03em;backdrop-filter:blur(6px);
            transition:color .22s ease,border-color .22s ease,
              background .22s ease,box-shadow .22s ease,transform .16s ease;}
          #puzzleLayer button:hover{color:var(--pz-or-vif);
            border-color:rgba(246,226,174,.62);background:rgba(20,30,58,.42);
            box-shadow:0 0 16px rgba(246,226,174,.2);}
          #puzzleLayer button:active{transform:translateY(1px);}

          /* Le rond commun — retour, objectif, outils. Porté aussi bien par un
             <button> que par un <span> à l'intérieur d'un bouton étiqueté. */
          #puzzleLayer .pz-rond{box-sizing:border-box;display:inline-flex;
            align-items:center;justify-content:center;width:38px;height:38px;
            padding:0;border-radius:999px;color:var(--pz-or);
            background:var(--pz-nuit);border:1.5px solid var(--pz-cercle);
            backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
            box-shadow:0 4px 14px rgba(0,0,0,.28),inset 0 0 10px rgba(246,226,174,.05);
            transition:color .22s ease,border-color .22s ease,box-shadow .22s ease;}
          #puzzleLayer .pz-rond svg{width:18px;height:18px;fill:none;
            stroke:currentColor;stroke-width:1.6;stroke-linecap:round;
            stroke-linejoin:round;}
          #puzzleLayer .pz-rond.pz-plein svg{fill:currentColor;stroke:none;}
          #puzzleLayer button.pz-rond:hover{background:rgba(20,30,58,.44);
            box-shadow:0 4px 16px rgba(0,0,0,.3),0 0 18px rgba(246,226,174,.26);}

          #puzzleLayer .pz-retour{position:absolute;top:16px;left:18px;z-index:8;}
          /* La colonne de droite se glisse SOUS le bouton Menu du jeu, que le
             bloc « chrome » ramène au même bord (.ov2-top est à 20px, et son
             rond fait 38px comme celui-ci). */
          #puzzleLayer .pz-side{position:absolute;top:66px;right:20px;z-index:8;
            display:flex;flex-direction:column;align-items:center;gap:5px;}
          #puzzleLayer .pz-key{min-width:18px;height:18px;padding:0 5px;
            box-sizing:border-box;display:inline-flex;align-items:center;
            justify-content:center;border-radius:5px;
            background:rgba(6,10,22,.78);border:1px solid rgba(255,232,170,.4);
            font-size:10.5px;font-weight:800;color:#fff1cf;}

          /* L'OBJECTIF ET LE COMPTE. Une plaque sombre en haut, au centre :
             l'objectif, puis les cartes et l'optimal — ce qu'affichait
             l'ancien cadre « Cartes 5 / 7 · optimal : 3 », disparu avec lui
             et regretté. Elle reste plusieurs secondes au départ, le temps de
             lire les deux lignes, puis rend le ciel ; O (ou le rond à
             couronne) la rappelle. Le voile sombre n'est pas un luxe : posé nu
             sur le ciel doré, le texte ne se lisait pas. */
          #puzzleLayer .pz-brief{position:absolute;top:16px;left:50%;
            transform:translateX(-50%) translateY(-8px);z-index:7;
            display:flex;flex-direction:column;align-items:center;gap:7px;
            max-width:min(620px,calc(100vw - 300px));padding:11px 24px 12px;
            text-align:center;border-radius:16px;
            background:linear-gradient(180deg,rgba(14,22,42,.86),rgba(6,10,22,.84));
            border:1px solid rgba(255,232,170,.42);
            box-shadow:0 10px 28px rgba(0,0,0,.38),inset 0 1px 0 rgba(255,240,200,.10);
            backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);
            opacity:0;pointer-events:none;
            transition:opacity .7s ease,transform .7s ease;}
          #puzzleLayer .pz-brief.show{opacity:1;
            transform:translateX(-50%) translateY(0);}
          #puzzleLayer .pz-brief-ligne{display:flex;align-items:center;gap:10px;}
          #puzzleLayer .pz-brief-icone{flex:0 0 auto;line-height:0;}
          #puzzleLayer .pz-brief-icone svg{width:16px;height:16px;
            fill:var(--pz-or);filter:drop-shadow(0 0 9px rgba(246,226,174,.55));}
          #puzzleLayer .pz-goal{font-size:14px;font-weight:600;letter-spacing:.01em;
            color:#fff4dc;line-height:1.4;text-shadow:0 1px 3px rgba(0,0,0,.8);}
          #puzzleLayer .pz-score{display:flex;align-items:center;justify-content:center;
            flex-wrap:wrap;gap:6px 14px;font-size:12px;letter-spacing:.03em;
            color:rgba(246,226,174,.82);}
          #puzzleLayer .pz-score[hidden]{display:none;}
          #puzzleLayer .pz-score b{color:#fff3d4;font-size:13px;font-weight:800;}
          #puzzleLayer .pz-score .pz-sep{width:4px;height:4px;border-radius:50%;
            background:rgba(246,226,174,.5);}
          #puzzleLayer .pz-score .pz-trop b{color:#ffb38a;}

          /* Le plan du rival reste PUBLIC — c'est une donnée de l'énigme, pas
             du décor de duel — mais il se tient désormais en marge, sans
             cadre : quelques lignes claires sur le ciel. */
          #puzzleLayer .pz-plan{position:absolute;top:150px;right:20px;z-index:7;
            max-width:230px;font-size:11px;line-height:1.55;text-align:right;
            color:rgba(214,228,255,.62);text-shadow:0 1px 9px rgba(0,0,0,.85);}
          #puzzleLayer .pz-plan-title{font-size:9px;letter-spacing:.18em;
            color:rgba(246,226,174,.55);margin-bottom:5px;}
          #puzzleLayer .pz-plan-line{opacity:.45;}
          #puzzleLayer .pz-plan-line b{color:rgba(246,226,174,.6);margin-right:4px;}
          #puzzleLayer .pz-plan-line.next{opacity:1;color:#ffd9ac;}
          #puzzleLayer .pz-plan-line.next b{color:var(--pz-or-vif);}
          #puzzleLayer .pz-plan-line.done{opacity:.22;text-decoration:line-through;}

          /* Bas gauche : annuler, recommencer. Discrets, mais LISIBLES : un
             rond et un mot posés sur une plaquette sombre, comme les actions —
             le mot doré nu disparaissait sur le ciel clair. */
          #puzzleLayer .pz-tools{position:absolute;left:20px;bottom:22px;z-index:7;
            display:flex;align-items:center;gap:10px;}
          #puzzleLayer .pz-tool{display:flex;align-items:center;gap:8px;
            padding:4px 14px 4px 4px;border-radius:999px;
            background:rgba(6,10,22,.72);border:1px solid rgba(255,232,170,.30);
            box-shadow:0 4px 14px rgba(0,0,0,.32);
            backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
            color:#fff1cf;font-size:12px;font-weight:700;letter-spacing:.03em;}
          #puzzleLayer .pz-tool .pz-rond{width:30px;height:30px;
            background:rgba(255,232,170,.10);border-color:rgba(255,232,170,.6);box-shadow:none;}
          #puzzleLayer .pz-tool .pz-rond svg{width:15px;height:15px;}
          #puzzleLayer .pz-tool:hover{background:rgba(20,30,58,.86);
            border-color:rgba(255,232,170,.62);color:#fff3d4;
            box-shadow:0 4px 14px rgba(0,0,0,.32),0 0 16px rgba(246,226,174,.24);}
          #puzzleLayer .pz-tool[disabled]{opacity:.5;cursor:default;}
          #puzzleLayer .pz-tool[disabled]:hover{background:rgba(6,10,22,.72);
            border-color:rgba(255,232,170,.30);box-shadow:0 4px 14px rgba(0,0,0,.32);}

          /* ================= LES SIGNES =================
             Ce que l'image de référence appelle de la magie : des glyphes et
             de la poussière de lumière autour du plateau. Tout est IMMOBILE :
             aucune animation ni boucle JS, et rien ne capte le pointeur. */
          #puzzleLayer .pz-signes{position:absolute;inset:0;z-index:1;
            overflow:hidden;pointer-events:none;opacity:0;
            transition:opacity 1.8s ease;}
          #puzzleLayer .pz-signes.on{opacity:1;}
          /* PLUS D'ARCS. Les huit grands orbes d'or (jusqu'à 3 000 px de large,
             filtrés et masqués) étaient recomposés par-dessus le plateau 3D à
             chaque image : mesuré le 2026-11-15, une énigme au repos dessinait
             quatre fois moins d'images que le solo, et autant que lui une fois
             les arcs masqués. Ils sont retirés (Taekun) ; restent les glyphes
             et la poussière de lumière, qui ne coûtent rien. */
          #puzzleLayer .pz-glyphe{position:absolute;font-size:15px;
            color:rgba(255,238,196,.85);
            text-shadow:0 0 10px rgba(255,214,140,.9),0 0 22px rgba(255,190,90,.5);
            opacity:.7;}
          #puzzleLayer .pz-mote{position:absolute;width:3px;height:3px;
            border-radius:50%;background:rgba(255,246,222,1);
            box-shadow:0 0 8px rgba(255,224,160,.95),0 0 18px rgba(255,196,96,.45);
            opacity:.6;}
          /* Qui a demandé moins de mouvement n'en reçoit aucun : les signes
             sont un supplément d'âme, jamais une information. */
          @media (prefers-reduced-motion:reduce){
            #puzzleLayer .pz-signes{display:none;}}

          @media (orientation:portrait) and (max-width:820px){
            #puzzleLayer .pz-retour,#puzzleLayer .pz-side,#puzzleLayer .pz-brief,
            #puzzleLayer .pz-plan,#puzzleLayer .pz-tools,
            #puzzleLayer .pz-signes{display:none !important;}}

          /* Petits écrans : la phrase d'objectif se resserre, le plan du rival
             passe sous elle, les outils se réduisent à leurs ronds. */
          /* Fenêtre étroite : la plaque ne tient plus entre le retour et le
             Menu ; elle descend d'un rang, entre les deux colonnes. */
          @media (max-width:900px){
            #puzzleLayer .pz-brief{top:62px;max-width:calc(100vw - 150px);}}
          @media (max-width:680px){
            #puzzleLayer .pz-brief{padding:9px 14px 10px;gap:5px;}
            #puzzleLayer .pz-goal{font-size:12.5px;}
            #puzzleLayer .pz-score{font-size:11px;gap:4px 10px;}
            #puzzleLayer .pz-plan{top:auto;bottom:96px;right:14px;max-width:46vw;}
            #puzzleLayer .pz-tools{left:14px;bottom:16px;gap:12px;}
            #puzzleLayer .pz-tool span:not(.pz-rond){display:none;}}

          /* L'ÉCHEC seul s'annonce — et en bas de l'écran, sur deux lignes,
             jamais sur un panneau qui recouvre le plateau qu'on vient de
             perdre. La RÉUSSITE, elle, ne s'annonce pas du tout : le
             Sanctuaire s'éveille et le voyage part (voir puzzleShowEnd). */
          #puzzleLayer .pz-end{position:absolute;left:50%;bottom:104px;z-index:12;
            transform:translateX(-50%);display:flex;flex-direction:column;
            align-items:center;gap:12px;max-width:min(560px,86vw);
            pointer-events:auto;text-align:center;padding:0 20px;
            animation:pz-in .6s ease both;}
          @keyframes pz-in{from{opacity:0}to{opacity:1}}
          #puzzleLayer .pz-end p{margin:0;color:#ffe9c4;line-height:1.6;font-size:13.5px;
            text-shadow:0 1px 10px rgba(0,0,0,.85),0 0 24px rgba(0,0,0,.55);}
          /* Le réveil du Sanctuaire. Trois calques seulement : une lueur qui
             monte du sol, une phrase posée sur le ciel, un fondu. Le reste du
             mouvement vient de la CAMÉRA, qui recule — c'est elle qui donne
             l'échelle, pas un effet. */
          #puzzleLayer .pz-bloom{position:absolute;inset:0;z-index:5;pointer-events:none;
            opacity:0;background:radial-gradient(circle at 50% 58%,
              rgba(255,238,190,.95),rgba(255,206,120,.35) 42%,rgba(255,200,110,0) 70%);}
          #puzzleLayer .pz-bloom.on{animation:pz-bloom-k 2.6s ease-out;}
          @keyframes pz-bloom-k{0%{opacity:0}12%{opacity:1}100%{opacity:0}}

          /* Le ciel d'ILYOS est CLAIR : un texte doré posé dessus sans voile
             se perd dans les nuages. Le dégradé est porté par l'élément
             lui-même — un ::before en z-index négatif ne peint pas de façon
             fiable sous un parent en opacité animée. */
          #puzzleLayer .pz-caption{position:absolute;left:50%;bottom:24%;
            transform:translateX(-50%) translateY(10px);z-index:9;
            width:min(760px,92vw);padding:26px 40px;text-align:center;opacity:0;
            background:radial-gradient(ellipse at center,
              rgba(4,6,14,.72),rgba(4,6,14,.42) 52%,rgba(4,6,14,0) 78%);
            transition:opacity 1s ease, transform 1s ease;
            font-family:'Cinzel Decorative','Almendra',serif;
            font-size:clamp(16px,2.2vw,22px);line-height:1.65;color:#ffeec6;
            text-shadow:0 2px 18px rgba(0,0,0,.75),0 0 34px rgba(255,206,120,.35);}
          #puzzleLayer .pz-caption.show{opacity:1;transform:translateX(-50%) translateY(0);}

          /* LA RÉPONSE AU LOIN. Un autre Sanctuaire s'allume par-delà l'archipel
             — le joueur n'apprend jamais lequel. Posé haut et sur le côté, à
             hauteur d'horizon : sur le plateau, ce serait un effet de plus ;
             au loin, c'est quelqu'un. */
          #puzzleLayer .pz-lointain{position:absolute;left:76%;top:34%;z-index:6;
            width:190px;height:190px;margin:-95px 0 0 -95px;pointer-events:none;opacity:0;
            background:radial-gradient(circle at 50% 50%,
              rgba(255,246,214,.92) 0%,rgba(255,222,150,.55) 14%,
              rgba(255,206,120,.20) 34%,rgba(255,200,110,0) 66%);}
          #puzzleLayer .pz-lointain.on{animation:pz-loin-k 3s ease-in-out;}
          @keyframes pz-loin-k{0%{opacity:0;transform:scale(.55)}
            34%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.12)}}

          #puzzleLayer .pz-fade{position:absolute;inset:0;z-index:11;pointer-events:none;
            background:#04060d;opacity:0;transition:opacity .7s ease;}
          /* LA BRUME DE L'OUVERTURE. Elle est peinte ICI, au-dessus de l'image,
             et non dans la scène : le brouillard 3D ne touche que les objets
             compris entre ses deux distances, or au départ de la cinématique le
             monde est tout entier au-delà — et le dôme, l'archipel lointain et
             les poussières portent fog:false. La brume de scène n'avait donc
             aucun effet visible, quelle que soit sa densité. Un voile, lui, se
             voit toujours. */
          /* Discrète, et pesant vers le BAS — là où le monde se trouve. Un
             premier essai couvrait tout l'écran d'un blanc dense : le vide
             étoilé devenait un aplat gris et on ne voyait plus rien du tout.
             Une brume qui cache tout ne se distingue pas d'un écran vide. */
          #puzzleLayer .pz-brume{position:absolute;inset:0;z-index:10;pointer-events:none;
            opacity:0;transition:opacity 1.2s ease;
            background:
              radial-gradient(130% 62% at 50% 104%, rgba(226,234,248,.72) 0%,
                rgba(198,214,240,.42) 42%, rgba(168,190,224,.14) 74%, rgba(150,175,214,0) 100%),
              linear-gradient(180deg, rgba(180,200,232,0) 34%, rgba(206,222,246,.30) 100%);}
          #puzzleLayer .pz-brume.on{opacity:1;}
          #puzzleLayer .pz-fade.on{opacity:1;}

          /* Le nom du lieu où l'on vient d'arriver, sur le noir, puis tenu
             pendant que l'archipel se découvre dessous. */
          /* Le nom se tient d'abord sur le noir, puis sur le ciel quand le rideau
             se lève : il lui faut son propre voile, comme à la vérité. */
          #puzzleLayer .pz-lieu{position:absolute;left:50%;top:44%;z-index:13;
            transform:translate(-50%,-50%);width:min(860px,94vw);padding:40px 40px 46px;
            text-align:center;opacity:0;pointer-events:none;transition:opacity .9s ease;
            background:radial-gradient(ellipse at center,
              rgba(4,6,14,.66),rgba(4,6,14,.34) 54%,rgba(4,6,14,0) 78%);}
          #puzzleLayer .pz-lieu.show{opacity:1;}
          #puzzleLayer .pz-lieu .acte{display:block;font-size:11.5px;letter-spacing:.24em;
            text-transform:uppercase;color:#c3d2ee;margin-bottom:14px;
            text-shadow:0 1px 12px rgba(0,0,0,.9);}
          #puzzleLayer .pz-lieu .nom{display:block;font-family:'Cinzel Decorative','Almendra',serif;
            font-size:clamp(24px,4.2vw,40px);letter-spacing:.08em;color:#ffe3ab;
            text-shadow:0 2px 26px rgba(0,0,0,.8),0 0 46px rgba(255,206,120,.3);}

          /* Pendant le réveil, le chrome de jeu s'efface : on regarde le ciel,
             on ne joue plus. */
          #gameScreen.puzzle-reveil #hudV2Top,
          #gameScreen.puzzle-reveil #hudV2Dock,
          #gameScreen.puzzle-reveil #turnRibbon,
          #gameScreen.puzzle-reveil #ilyosHudOrganicV2,
          #gameScreen.puzzle-reveil #hudV2Toast,
          #gameScreen.puzzle-reveil .hud-v2-vignette,
          body.puzzle-reveil #toast,
          /* Les couronnes se valident AU DÉBUT du tour suivant : la distribution
             des cartes vole donc à l'écran au moment exact où le Sanctuaire
             s'éveille. Ces cartes vivent sur <body>, hors de #gameScreen. */
          body.puzzle-reveil > .card-cycle-v7-card,
          body.puzzle-reveil > .card-cycle-v7-count{opacity:0 !important;
            transition:opacity .8s ease;pointer-events:none;}
          #puzzleLayer.reveil .pz-brief,
          #puzzleLayer.reveil .pz-plan,
          #puzzleLayer.reveil .pz-tools,
          #puzzleLayer.reveil .pz-retour,
          #puzzleLayer.reveil .pz-side,
          #puzzleLayer.reveil .pz-signes{opacity:0;transition:opacity .8s ease;
            pointer-events:none;}
          /* EXCEPTION : l'ouverture des Voies garde ses signes célestes.
             Les glyphes et les poussières sont TOUT ce qu'il
             y a à voir pendant les premières secondes, quand la caméra est à
             240 unités d'altitude et que le monde 3D est hors de portée. Les
             masquer comme le reste du chrome — ce que fait toute séquence —
             laissait un aplat bleu parfaitement vide. Ce sont eux qui font le
             ciel habité du plan d'ouverture, pas le décor 3D. */
          /* Éteints par défaut pendant l'ouverture : leur opacité est écrite
             image par image depuis la chute (voir surAvancement). Ils ne
             s'allument que dans les toutes dernières secondes — allumés plus
             tôt, ils donnaient un ciel déjà entièrement écrit alors qu'on est
             encore loin, et il ne restait rien à découvrir en arrivant. */
          #puzzleLayer.reveil.ouverture .pz-signes{opacity:0;transition:none;}

          #puzzleLayer .pz-verite{display:inline-block;margin-bottom:10px;
            font-family:'Cinzel Decorative','Almendra',serif;font-size:16px;
            line-height:1.6;color:#ffe3ab;letter-spacing:.02em;}
          #puzzleLayer .pz-cout{opacity:.55;font-size:12.5px;}
          #puzzleMenu .pz-signe{font-size:14px;color:#8fa6d2;opacity:.8;}
          #puzzleLayer .pz-end-actions{display:flex;gap:12px;flex-wrap:wrap;justify-content:center;}

          /* Au-dessus de l'iframe du menu (z-index 2147483000, voir
             js/version-bootstrap.js) : l'écran de sélection s'ouvre alors que
             #gameScreen est encore masqué, donc l'iframe est toujours visible
             et la recouvrir est plus sûr que de lutter contre syncFrame(). */
          #puzzleMenu{position:fixed;inset:0;z-index:2147483100;overflow:auto;
            background:radial-gradient(circle at 50% 18%,rgba(18,30,62,.97),rgba(5,8,18,.99));
            font-family:'Nunito Sans','Inter',system-ui,sans-serif;color:#eaf1ff;
            padding:34px 20px 48px;animation:pz-in .4s ease both;}
          #puzzleMenu h1{font-family:'Cinzel Decorative','Almendra',serif;
            font-size:clamp(24px,4vw,36px);text-align:center;margin:0 0 6px;
            letter-spacing:.1em;color:#ffd98a;}
          #puzzleMenu .pz-sub{text-align:center;color:#9fb2d8;font-size:13px;margin-bottom:26px;}
          #puzzleMenu .pz-grid{display:grid;gap:14px;max-width:960px;margin:0 auto;
            grid-template-columns:repeat(auto-fill,minmax(196px,1fr));}
          #puzzleMenu .pz-card{position:relative;text-align:left;padding:15px 16px 14px;
            border-radius:16px;background:linear-gradient(180deg,rgba(18,30,60,.9),rgba(11,18,38,.9));
            border:1px solid rgba(120,160,225,.28);cursor:pointer;color:inherit;
            font:inherit;transition:transform .16s,border-color .2s,box-shadow .2s;}
          #puzzleMenu .pz-card:hover:not([disabled]){transform:translateY(-3px);
            border-color:rgba(180,210,255,.55);box-shadow:0 14px 34px rgba(0,0,0,.5);}
          #puzzleMenu .pz-card[disabled]{opacity:.42;cursor:not-allowed;}
          #puzzleMenu .pz-num{font-size:11px;letter-spacing:.18em;color:#8fa6d2;}
          #puzzleMenu .pz-name{font-family:'Cinzel Decorative','Almendra',serif;
            font-size:16px;margin:3px 0 6px;color:#ffe3ab;line-height:1.25;}
          #puzzleMenu .pz-line{font-size:12px;color:#a9bbdd;line-height:1.45;min-height:2.6em;}
          #puzzleMenu .pz-foot{display:flex;justify-content:space-between;align-items:center;
            margin-top:10px;font-size:11.5px;color:#8fa6d2;}
          #puzzleMenu .pz-foot .stars{letter-spacing:2px;color:#ffcf7a;}
          #puzzleMenu .pz-back{display:block;margin:30px auto 0;cursor:pointer;font:inherit;
            font-size:13px;padding:10px 22px;border-radius:999px;color:#c8d4ee;
            background:rgba(9,16,34,.92);border:1px solid rgba(120,150,210,.4);}
          #puzzleMenu .pz-back:hover{background:rgba(24,38,68,.96);color:#eef3ff;}

          /* Chrome de jeu masqué : une énigme tient dans un seul tour. */
          /* Fin de tour : masquée quand l'énigme tient dans un seul tour, rendue
             au joueur dès qu'elle en dure plusieurs — c'est alors lui qui
             décide quand laisser le rival jouer sa réplique. */
          #gameScreen.puzzle-one-turn #endTurnBtn,
          #gameScreen.puzzle-one-turn #ov2End,
          #gameScreen.puzzle-on #turnTimer,
          #gameScreen.puzzle-on #ov2Timer,
          #gameScreen.puzzle-on [data-hud="timer"],
          #gameScreen.puzzle-on .turn-timer,
          #gameScreen.puzzle-on [data-hud-render],
          #gameScreen.puzzle-on .kaykit-camera-hint,
          #gameScreen.puzzle-on .kaykit-camera-controls,
          #gameScreen.puzzle-on .kaykit-control-btn,
          #gameScreen.puzzle-on .kaykit-ui,
          #gameScreen.puzzle-on .kaykit-controls,
          #gameScreen.puzzle-on [data-hud-render-toggle],
          #gameScreen.puzzle-on .hud-v2-render-toggle,
          #gameScreen.puzzle-on #instruction,
          #gameScreen.puzzle-on .ov2-instruction,
          #gameScreen.puzzle-on #newGameBtn,
          #gameScreen.puzzle-on .hud-v2-popover-render-grid,
          #gameScreen.puzzle-on .hud-v2-coordinate-help,
          /* L'intitulé de la section et le séparateur qui la suit : sans eux,
             « RENDU DU PLATEAU » restait affiché au-dessus d'un vide. :has()
             n'est pas indispensable — s'il n'est pas compris, la règle est
             simplement ignorée et il ne reste qu'un titre orphelin. */
          #gameScreen.puzzle-on .hud-v2-popover-section-label:has(+ .hud-v2-popover-render-grid),
          #gameScreen.puzzle-on .hud-v2-popover-divider:has(+ .hud-v2-popover-section-label + .hud-v2-popover-camera-grid){display:none !important;}

          /* Le panneau descend sous le bandeau de l'énigme. #puzzleLayer est en
             z-index 1500001 sur <body> : aucun sélecteur ne peut faire passer
             le popover au-dessus depuis l'intérieur de #gameScreen, et son
             premier intitulé se retrouvait caché derrière le titre du
             Sanctuaire. Les boutons, eux, restaient cliquables — le calque est
             en pointer-events:none. */
          #gameScreen.puzzle-on #hudV2GearPopover{margin-top:58px !important;}

          /* LA ROUE RESTE, et son contenu avec — sauf le rendu 2D.

             Elle était masquée avec le reste du chrome, ce qui privait le
             joueur des Règles, du Son et du réglage de Ciel pendant tout le
             mode où il en a le plus besoin : on y passe de longues minutes
             sur la même position. Ne restent interdits que « Nouvelle partie »,
             qui n'a aucun sens dans une énigme — « ← Les Voies » et
             « ↺ Recommencer » font le travail proprement — et la bascule 2D,
             qui casse six énigmes : le plateau tactique écarte les
             destinations hors grille, et une poussée qui éjecte par le BORD
             n'y a aucun repère cliquable. Les presets de CAMÉRA, eux, sont
             rendus : la caméra est déjà libre à l'orbite, et le cadrage
             imposé par puzzleFrame ne se ré-applique que dans les deux
             premières secondes. */
          #gameScreen.puzzle-no-place #ov2Island,
          #gameScreen.puzzle-no-place #islandSelector{display:none !important;}
          /* Le plateau tactique 2D est de nouveau AUTORISÉ. Il était interdit
             parce qu'il écartait les destinations hors grille : une poussée
             qui éjecte par le BORD du plateau n'y avait aucun repère
             cliquable, alors que la 3D pose son ☠ dans le vide — et c'est le
             coup gagnant de six énigmes. La vue 2D dessine désormais ces
             éjections dans sa marge et les exécute par ILYOS_BENCH.executerPoussee(),
             le seul chemin possible puisqu'aucune case du plateau d'origine ne
             peut recevoir ce clic. */

          /* ================= LE CHROME DE DUEL S'EFFACE =================
             Le HUD réellement à l'écran est #ilyosHudOrganicV2 (voir
             js/hud-organique-v2.js) : un calque qui RELAIE les clics vers les
             boutons historiques (#hudV2MoveCount, #cancelCardBtn, …). C'est
             donc lui qu'on habille — jamais qu'on remplace. Aucun handler
             n'est redéfini, aucune règle n'est touchée : les mêmes boutons,
             avec le même état activé/désactivé et la même mise à jour, portent
             simplement une autre forme le temps d'une énigme.

             Disparaissent : les deux bandeaux de joueur (portraits, « TOI »,
             « LES RIVAUX », scores, « À VOUS »), « TOUR I », le minuteur, le
             ruban de tour et le bouton d'annulation du dock — le nôtre est en
             bas à gauche. Restent : le Menu, ramené en rond en haut à droite,
             et les trois actions, redessinées en ronds.

             Les !important sont ici une nécessité, pas un raccourci : les
             quatre couches de css/hud-organique-v2*.css et
             css/hud-consolidation-v12.css en portent elles-mêmes sur ces mêmes
             propriétés. Le préfixe « body.puzzle-mode » non plus n'est pas
             décoratif : ces couches écrivent
             « body[data-visual-mode] #gameScreen … », dont le « body » suffit
             à l'emporter à égalité de classes — un flex-basis de 38 px gagnait
             ainsi contre nos ronds, qui sortaient ovales. */
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-side,
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 #ov2Turn,
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 #ov2Timer,
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-undo,
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-dock:before,
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-dock:after,
          #gameScreen.puzzle-on #hudV2Top,
          #gameScreen.puzzle-on .hud-v2-vignette,
          #gameScreen.puzzle-on #turnRibbon{display:none !important;}

          /* Le bandeau du haut n'est plus qu'une ancre pour le Menu, poussé
             contre le bord droit. Le losange d'origine (9px, tourné à 45°)
             devient le rond ☰ de la maquette. */
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-top{
            top:16px !important;left:20px !important;right:20px !important;
            height:auto !important;gap:0 !important;transform:none !important;
            grid-template-columns:1fr !important;justify-items:end !important;
            pointer-events:none !important;}
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-turn{
            min-width:0 !important;width:auto !important;height:auto !important;
            padding:0 !important;gap:0 !important;clip-path:none !important;
            background:none !important;border:0 !important;
            box-shadow:none !important;backdrop-filter:none !important;
            -webkit-backdrop-filter:none !important;
            pointer-events:auto !important;}
          /* LE MENU, en haut à droite. Le bouton du duel est une pilule
             « ☰ MENU » centrée sous la plaque du tour (css/menu-jeu.css) ;
             l'ancienne passe la rognait en rond de 38 px au milieu du ciel, et
             ses trois traits dessinés s'ajoutaient à ceux de l'icône. On garde
             la pilule — icône et mot, plus lisible qu'un rond muet — mais on la
             range dans l'angle, au vocabulaire or et nuit du HUD des Voies. Le
             survol ne doit pas réintroduire le translateX(-50%) du duel. */
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 #ov2Gear,
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 #ov2Gear:hover,
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 #ov2Gear[aria-expanded="true"]{
            position:fixed !important;top:16px !important;right:20px !important;
            left:auto !important;transform:none !important;
            height:38px !important;min-width:0 !important;width:auto !important;
            padding:0 16px 0 13px !important;gap:9px !important;
            display:inline-flex !important;align-items:center !important;
            border-radius:999px !important;
            background:linear-gradient(180deg,rgba(14,22,42,.86),rgba(6,10,22,.82)) !important;
            border:1.5px solid rgba(255,232,170,.72) !important;
            box-shadow:0 6px 18px rgba(0,0,0,.34),inset 0 1px 0 rgba(255,240,200,.12) !important;
            backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);
            color:#f6e2ae !important;line-height:1 !important;
            font:700 11.5px/1 'Nunito Sans','Inter',system-ui,sans-serif !important;
            letter-spacing:.18em !important;}
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 #ov2Gear:hover,
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 #ov2Gear[aria-expanded="true"]{
            color:#fff3d4 !important;border-color:rgba(255,240,200,.95) !important;
            box-shadow:0 6px 18px rgba(0,0,0,.34),0 0 18px rgba(246,226,174,.34) !important;}
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 #ov2Gear svg{
            width:16px !important;height:16px !important;}
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 #ov2Gear::before,
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 #ov2Gear::after{
            content:none !important;display:none !important;}

          /* ---- Les trois actions ----
             Un rond par verbe, au-dessus d'une étiquette. Première version :
             verre très clair, mot doré à 62 % et compteur de 11 px — élégant
             sur la maquette, illisible en jeu : le ciel d'ILYOS est doré et
             lumineux, et tout ce qui était translucide s'y fondait (signalé).
             Le rond est donc désormais un verre FONCÉ et franc, l'icône garde
             sa couleur de verbe, et le mot comme le compteur sont posés sur
             une plaquette sombre — c'est elle qui garantit le contraste, quel
             que soit le ciel derrière. Le compteur devient une pastille sur le
             rond : on lit « combien » sans chercher sous le mot. */
          /* left:50% va avec le translateX : le portrait du duel ancre le dock
             a gauche (left:8px) et la rangee sortait de l'ecran au telephone. */
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-dock{
            bottom:20px !important;gap:clamp(16px,2.4vw,30px) !important;
            left:50% !important;right:auto !important;
            transform:translateX(-50%) !important;}
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-action{
            position:relative !important;
            width:92px !important;height:auto !important;padding:0 !important;
            color:#f6e2ae !important;}
          /* La plaque hexagonale d'origine s'efface : c'est l'icône elle-même
             qui porte désormais le rond. */
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-action:before{
            display:none !important;}
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-action .ov2-ico{
            box-sizing:border-box !important;
            width:clamp(52px,4.8vw,60px) !important;
            height:clamp(52px,4.8vw,60px) !important;
            flex:0 0 auto !important;
            padding:12px !important;margin-bottom:7px !important;
            border-radius:999px !important;
            background:radial-gradient(circle at 50% 35%,rgba(30,40,70,.94),rgba(6,10,22,.92) 72%) !important;
            border:2px solid rgba(255,232,170,.86) !important;
            backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px);
            box-shadow:0 6px 18px rgba(0,0,0,.45),
              0 0 0 3px rgba(6,10,22,.28),
              inset 0 0 14px rgba(246,226,174,.10) !important;
            filter:none !important;
            transition:border-color .22s ease,box-shadow .22s ease,
              background .22s ease,transform .18s ease !important;}
          /* L'icône de DÉPLACER porte un rétrécissement de 8 % qui lui est
             propre (voir css/hud-consolidation-v12.css) : dans un rond, il se
             lisait comme un bouton plus petit que ses deux voisins. */
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-move-footprints{
            transform:none !important;}
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-action strong{
            display:inline-block !important;text-transform:lowercase !important;
            font-family:'Nunito Sans','Inter',system-ui,sans-serif !important;
            font-size:12.5px !important;font-weight:800 !important;
            letter-spacing:.04em !important;line-height:1 !important;
            min-height:0 !important;padding:5px 11px 6px !important;
            border-radius:999px !important;
            background:rgba(6,10,22,.78) !important;
            border:1px solid rgba(255,232,170,.30) !important;
            color:#fff1cf !important;
            text-shadow:0 1px 2px rgba(0,0,0,.9) !important;}
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-action strong::first-letter{
            text-transform:uppercase !important;}
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-action small{
            position:absolute !important;top:-3px !important;
            left:calc(50% + 14px) !important;margin:0 !important;
            min-width:30px !important;height:22px !important;min-height:0 !important;
            padding:0 7px !important;box-sizing:border-box !important;
            display:flex !important;align-items:center !important;justify-content:center !important;
            border-radius:999px !important;
            background:linear-gradient(180deg,#ffe7a6,#e2b552) !important;
            border:1.5px solid rgba(6,10,22,.85) !important;
            box-shadow:0 3px 8px rgba(0,0,0,.4) !important;
            font:900 12.5px/1 'Nunito Sans','Inter',system-ui,sans-serif !important;
            color:#1b1405 !important;text-shadow:none !important;}
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-action:hover:not(:disabled) .ov2-ico,
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-action.ov2-selected .ov2-ico{
            border-color:#fff3d4 !important;
            background:radial-gradient(circle at 50% 35%,rgba(58,70,112,.96),rgba(14,20,40,.94) 72%) !important;
            transform:translateY(-2px) !important;
            box-shadow:0 8px 24px rgba(0,0,0,.45),
              0 0 0 3px rgba(255,232,170,.20),
              0 0 26px rgba(246,226,174,.55),
              inset 0 0 18px rgba(246,226,174,.16) !important;}
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-action.ov2-selected strong{
            background:linear-gradient(180deg,#ffe7a6,#e2b552) !important;
            border-color:rgba(6,10,22,.85) !important;
            color:#1b1405 !important;text-shadow:none !important;}
          /* Épuisée : plus sombre, mais jamais effacée — une action impossible
             doit rester lisible, sinon on la cherche au lieu de la voir. */
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-action:disabled{
            opacity:.62 !important;filter:saturate(.35) !important;}
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-action:disabled .ov2-ico{
            border-color:rgba(246,226,174,.34) !important;
            box-shadow:0 4px 12px rgba(0,0,0,.35) !important;}
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-action:disabled small{
            background:rgba(40,44,58,.95) !important;color:#c9c2b0 !important;
            border-color:rgba(255,232,170,.25) !important;}

          /* Fin du tour : gardée pour les énigmes à plusieurs tours (les autres
             la masquent déjà), mais ramenée au même vocabulaire d'or et de
             nuit — le bloc doré du duel pesait à lui seul plus que tout le
             reste du HUD. */
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-end{
            width:auto !important;height:38px !important;padding:0 18px !important;
            right:20px !important;bottom:24px !important;gap:9px !important;
            border-radius:999px !important;clip-path:none !important;
            background:rgba(7,12,26,.30) !important;
            border:1px solid rgba(246,226,174,.32) !important;
            box-shadow:0 4px 14px rgba(0,0,0,.28) !important;
            color:#f6e2ae !important;}
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-end svg{
            width:16px !important;height:16px !important;}
          body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-end b{
            font-family:inherit !important;font-size:11.5px !important;
            font-weight:600 !important;letter-spacing:.06em !important;}

          /* Les piles PIOCHE/DÉFAUSSE ne disent rien dans une énigme d'un seul
             tour : tout est déjà en main, et les trois compteurs le disent
             mieux. Elles restent partout où la pioche compte vraiment. */
          #gameScreen.puzzle-on.puzzle-one-turn #ov2DeckHud,
          #gameScreen.puzzle-on.puzzle-one-turn #ov2DiscardHud{display:none !important;}

          /* La bascule 2D vit sur <body>, hors de #gameScreen. Elle reste — le
             plateau tactique est un vrai recours dans une énigme — mais elle
             quitte l'angle où le Menu vient de s'installer, et prend la même
             sobriété que le reste. */
          body.puzzle-mode #plateauTactiqueBtn{
            top:auto !important;bottom:24px !important;right:20px !important;
            padding:8px 14px !important;font-size:11px !important;
            background:rgba(6,10,22,.72) !important;
            border-color:rgba(255,232,170,.36) !important;
            color:#fff1cf !important;}
          /* Sauf quand « Fin du tour » occupe déjà ce coin. */
          body.puzzle-mode.puzzle-multi #plateauTactiqueBtn{bottom:74px !important;}
          /* Telephone en portrait : la rangee d'actions occupe toute la
             largeur du bas, la bascule passe juste au-dessus, a droite. */
          @media (orientation:portrait) and (max-width:820px){
            body.puzzle-mode #plateauTactiqueBtn,
            body.puzzle-mode.puzzle-multi #plateauTactiqueBtn{bottom:112px !important;right:12px !important;}
            /* L'interface téléphone (css/portrait-mobile.css) range la bascule
               en haut : son « top » l'emportait sur le « top:auto » d'ici, et
               le bouton s'étirait du haut jusqu'à 112 px du bas. */
            html:root body.puzzle-mode #plateauTactiqueBtn{
              top:auto !important;left:auto !important;transform-origin:bottom right !important;}}
          /* Même conflit pour la rangée d'actions : l'interface téléphone la
             cale entre Annuler et FIN, et le translateX(-50%) d'ici la
             poussait alors à moitié hors de l'écran. */
          html[data-interface-tel="on"] body.puzzle-mode[data-visual-mode] #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-dock{
            transform:none !important;}
          /* Téléphone à l'horizontale : l'interface téléphone réduit les ronds
             à 28 px et range la bascule 2D en haut à gauche. Les 12 px de
             marge d'ici ne laissaient alors plus aucune place au pictogramme,
             et le « bottom » de la bascule l'étirait sur toute la hauteur. */
          @media (orientation:landscape) and (max-height:500px){
            html[data-interface-tel="on"] body.puzzle-mode #gameScreen.puzzle-on #ilyosHudOrganicV2 .ov2-action .ov2-ico{
              padding:4px !important;}
            html[data-interface-tel="on"] body.puzzle-mode #plateauTactiqueBtn{bottom:auto !important;}}
          /* Les barres de rotation se rangent en bas à droite (voir
             css/hud-consolidation-v12.css), juste au-dessus de la bascule 2D —
             et de « Fin du tour » quand l'énigme dure plusieurs tours. */
          body.puzzle-mode #gameScreen.puzzle-on{--ov2-rotation-bottom:72px !important;}
          /* Le message bref du jeu (#toast, sur <body>) s'ouvrait à 57 px du
             haut : sous la plaque de l'objectif, qui le masquait à moitié. */
          body.puzzle-mode #toast{top:98px !important;}
          body.puzzle-mode.puzzle-multi #gameScreen.puzzle-on{--ov2-rotation-bottom:122px !important;}
        `;
        document.head.appendChild(style);
      }

      /* ---------- Caméra -------------------------------------------------
         Même contrainte que le tutoriel : ne jamais couper orbit.enabled, et
         ré-imposer le cadrage plusieurs fois pour gagner la course contre
         js/camera-start-face-auto-v1.js, qui recentre le plateau ~520 ms après
         l'affichage. */
      function puzzleFrame(r, c, zoomBoost) {
        PUZZLE.lastFrame = { r, c };
        /* Dès que le joueur tourne ou zoome lui-même, les recadrages de
           rattrapage ci-dessous ne lui reprennent plus la caméra. */
        PUZZLE.cameraTouchee = false;
        try {
          const orbite = typeof kaykit3D !== "undefined" && kaykit3D?.orbit;
          if (orbite && !orbite.__puzzleEcoute) {
            orbite.__puzzleEcoute = true;
            orbite.addEventListener("start", () => { if (PUZZLE.active) PUZZLE.cameraTouchee = true; });
          }
        } catch (_) { }
        const go = tries => {
          let ok = false;
          try {
            if (typeof kaykitFollowCell === "function" && typeof kaykit3D !== "undefined" && kaykit3D) {
              kaykit3D.autoFit = false;
              kaykitFollowCell(r, c, { duration: 720, force: true, cinematique: true, zoomBoost: zoomBoost || 0 });
              ok = true;
            }
          } catch (_) { }
          /* Caméra LIBRE (retour de Taekun, 20/10/2026) : rotation, zoom et
             déplacement restent au joueur. On garde seulement ce qui empêche
             le recentrage automatique d'écraser le cadrage de l'énigme. */
          try {
            if (typeof kaykit3D !== "undefined" && kaykit3D) {
              kaykit3D.autoFit = false;
              kaykit3D.userRotated = true;
              if (kaykit3D.orbit) {
                kaykit3D.orbit.enabled = true;
                kaykit3D.orbit.enableRotate = true;
                kaykit3D.orbit.enablePan = true;
                kaykit3D.orbit.enableZoom = true;
              }
            }
          } catch (_) { }
          if (!ok && tries > 0) setTimeout(() => go(tries - 1), 350);
        };
        go(8);
        [350, 700, 1100, 1600, 2400].forEach(delay => setTimeout(() => {
          if (PUZZLE.active && !PUZZLE.cameraTouchee && PUZZLE.lastFrame
            && PUZZLE.lastFrame.r === r && PUZZLE.lastFrame.c === c) go(0);
        }, delay));
      }

      /* Centre de gravité de l'énigme : le milieu du terrain, à défaut le
         centre du plateau. Une définition peut imposer `focus: [r,c]`. */
      function puzzleFocusCell(def) {
        if (Array.isArray(def.focus)) return def.focus;
        const cells = [];
        (def.islands || []).forEach(entry => {
          (Array.isArray(entry) ? entry : entry.cells).forEach(cell => cells.push(cell));
        });
        /* Les cases MARQUÉES comptent autant que le terrain dans le cadrage :
           plusieurs d'entre elles tombent dans le vide, hors de toute île, et
           le centre de gravité du seul terrain les laissait au ras de l'écran
           ou sous la barre d'action — signalé en jeu sur la neuvième. */
        puzzleMarkedCells(def).forEach(marque => cells.push([marque.r, marque.c]));
        if (!cells.length) return [CENTER.r, CENTER.c];
        const sr = cells.reduce((total, cell) => total + cell[0], 0);
        const sc = cells.reduce((total, cell) => total + cell[1], 0);
        return [Math.round(sr / cells.length), Math.round(sc / cells.length)];
      }

      /* ---------- Marquage des cases objectif ---------------------------
         Le joueur ne voit AUCUNE coordonnée : un énoncé qui en cite est
         illisible. Les cases qui comptent sont donc marquées sur le plateau,
         et les énoncés n'y renvoient plus que par « la case marquée ».

         Elles sont DÉDUITES de l'objectif, jamais déclarées une seconde fois :
         un énoncé et son marquage ne peuvent pas diverger.

         Le groupe est à part. `actionPreviewGroup` est balayé à chaque case
         survolée (voir refreshKayKitHoverPreviews) : un marqueur permanent y
         clignoterait sans arrêt. */
      const PUZZLE_MARKER_COLORS = {
        /* Trois couleurs, trois sens, et rien de plus à retenir : bleu, il faut
           un Gardien à toi ; or, il faut une couronne ; violet, le rival arrive.
           Les teintes sont SATURÉES à dessein — un pastel posé en
           MeshBasicMaterial sur une île vert vif ou un ciel clair vire au blanc
           et perd son sens (vérifié à l'écran sur le premier jet). */
        guardian: 0x1f8fff,   // amène un Gardien ici
        carrier: 0x1f8fff,    // un Gardien PORTANT une couronne (même famille)
        crown: 0xf0a800,      // pose une couronne ici
        threat: 0x9a63e0,     // le rival a annoncé qu'il viendrait là
        /* Le sceau porte un RANG : la case et le Gardien attendu portent le
           même signe, et c'est la seule chose qui les appareille. */
        sceau: 0xffd98a
      };

      /* Une couleur PAR RANG. Les bâtons de comptage seuls ne suffisaient pas :
         vus de la caméra de jeu, quatre sceaux dorés posés aux quatre bouts d'un
         plateau se ressemblent, et les insignes portés par des Gardiens en file
         se recouvrent. La teinte se lit d'un coup d'oeil là où le compte demande
         qu'on s'approche ; les bâtons restent, pour qui distingue mal les
         couleurs. Quatre teintes franches, aucune verte — le vert se perdrait
         sur les îles. */
      const PUZZLE_SCEAU_COLORS = {
        1: 0x2b9dff,   // bleu
        2: 0xff4d4d,   // rouge
        3: 0xffc93c,   // jaune — lisible depuis que la case porte son fond de nuit
        4: 0xc86bff,   // violet
        /* Énigmes des six couleurs : deux teintes de plus. Le vert, écarté
           plus haut, reste lisible ici parce que la couleur est portée par la
           couronne, le chevalier et le trône — jamais par la seule case. */
        5: 0x3ddc84,   // vert
        6: 0xff8a2b    // orange
      };
      /* Mode daltonien : six teintes qui restent
         distinctes en protanopie, deutéranopie et tritanopie (écart minimal
         ~37 contre 5 pour la palette d'origine, bleu/violet en deutéranopie). */
      const PUZZLE_SCEAU_COLORS_BASE = { ...PUZZLE_SCEAU_COLORS };
      const PUZZLE_SCEAU_COLORS_DALTONIEN = { 1: 0x44eeee, 2: 0xcc0066, 3: 0xeecc00, 4: 0x8800ee, 5: 0x8888ee, 6: 0x886600 };
      function puzzleCouleursDaltonien() {
        Object.assign(PUZZLE_SCEAU_COLORS, ilyosDaltonienTeintes() ? PUZZLE_SCEAU_COLORS_DALTONIEN : PUZZLE_SCEAU_COLORS_BASE);
      }
      puzzleCouleursDaltonien();
      ILYOS_DALTONIEN_ECOUTEURS.push(puzzleCouleursDaltonien);

      /* La couronne de rang k : les deux emplacements historiques d'abord,
         puis les couronnes supplémentaires (state.extraArtifacts, lues par
         artifactSlots). Créée à la demande, inactive tant qu'on ne la pose pas. */
      function puzzleCrownSlot(rang) {
        if (rang === 2) return state.secondArtifact;
        if (!rang || rang === 1) return state.artifact;
        state.extraArtifacts ||= [];
        const id = `crown-${rang}`;
        let couronne = state.extraArtifacts.find(a => a.id === id);
        if (!couronne) {
          couronne = { id, r: CENTER.r, c: CENTER.c, carrierId: null, active: false };
          state.extraArtifacts.push(couronne);
        }
        return couronne;
      }

      function puzzleGoalCellsFrom(goal, sortie = []) {
        if (!goal) return sortie;
        const pousser = (cells, kind) =>
          (cells || []).forEach(([r, c]) => sortie.push({ r, c, kind }));
        switch (goal.type) {
          case "occupyCells": pousser(goal.cells, "guardian"); break;
          /* Le RANG distingue les sceaux entre eux : sans lui, quatre cases
             identiques ne diraient pas laquelle attend qui. */
          case "couleursAuTrone":
            Object.entries(goal.trones || {}).forEach(([rang, [r, c]]) =>
              sortie.push({ r, c, kind: "trone", rang: Number(rang) }));
            break;
          case "assignedCells":
            Object.values(goal.pairs || {}).forEach(([r, c], index) =>
              sortie.push({ r, c, kind: "sceau", rang: index + 1 }));
            break;
          case "reachCell": pousser([goal.cell], "guardian"); break;
          case "carryToCell": pousser([goal.cell], "carrier"); break;
          case "crownAtCell": pousser([goal.cell], "crown"); break;
          case "crownsAtCells": pousser(goal.cells, "crown"); break;
          case "all": (goal.goals || []).forEach(sous => puzzleGoalCellsFrom(sous, sortie)); break;
          default: break;
        }
        return sortie;
      }

      /* Les cases que le rival a ANNONCÉES. Son plan est public : le montrer
         sur le plateau évite d'avoir à le décrire en coordonnées. */
      function puzzleThreatCells(def) {
        const tour = def.replies?.[PUZZLE.rivalTurn] || [];
        return tour
          .filter(step => step.a === "MOVE" && Array.isArray(step.to))
          .map(step => ({ r: step.to[0], c: step.to[1], kind: "threat" }));
      }

      function puzzleMarkedCells(def) {
        return [...puzzleGoalCellsFrom(def.goal), ...puzzleThreatCells(def)];
      }

      /* Interrogé par ui.js pour autoriser le clic direct sur une case marquée.
         Rend faux hors énigme, pour ne rien changer à une partie normale. */
      function puzzleIsMarkedCell(r, c) {
        if (!PUZZLE.active || !PUZZLE.def) return false;
        return puzzleMarkedCells(PUZZLE.def).some(marque => marque.r === r && marque.c === c);
      }

      function puzzleMarkerGroup() {
        if (typeof kaykit3D === "undefined" || !kaykit3D || !kaykit3D.fxGroup) return null;
        if (typeof THREE === "undefined") return null;
        let groupe = kaykit3D.puzzleMarkerGroup;
        if (!groupe || !groupe.parent) {
          groupe = new THREE.Group();
          groupe.name = "ilyos-puzzle-markers";
          kaykit3D.fxGroup.add(groupe);
          kaykit3D.puzzleMarkerGroup = groupe;
        }
        return groupe;
      }

      /* Le glyphe est posé AU SOL, dans le carré, et non flottant au-dessus :
         il désigne alors la case elle-même au lieu de planer à côté d'elle.

         Les glyphes d'échecs (\u265F \u265A \u265B) ont été essayés et abandonnés :
         à la distance de caméra du jeu, une case fait une vingtaine de pixels
         et leurs détails tournent à la bouillie. On dessine donc des marques
         GÉOMÉTRIQUES — traits épais, silhouettes fermées — qui gardent leur
         forme une fois réduites. Une vraie rune gravée pourra les remplacer :
         il suffira de charger une image à la place du tracé, le reste ne
         bouge pas. */
      function puzzleGlyphTexture(kind, couleur, rang = 0) {
        const taille = 256;
        const canevas = document.createElement("canvas");
        canevas.width = canevas.height = taille;
        const ctx = canevas.getContext("2d");
        ctx.translate(taille / 2, taille / 2);
        ctx.lineJoin = "round";
        ctx.lineCap = "round";

        const teinte = "#" + couleur.toString(16).padStart(6, "0");
        const tracerCouronne = () => {
          ctx.beginPath();
          ctx.moveTo(-72, 44);
          ctx.lineTo(-72, -26);
          ctx.lineTo(-36, 14);
          ctx.lineTo(0, -52);
          ctx.lineTo(36, 14);
          ctx.lineTo(72, -26);
          ctx.lineTo(72, 44);
          ctx.closePath();
        };
        const tracerChevron = () => {
          ctx.beginPath();
          ctx.moveTo(-62, -46);
          ctx.lineTo(62, -46);
          ctx.lineTo(0, 34);
          ctx.closePath();
          ctx.moveTo(-62, 52);
          ctx.lineTo(62, 52);
          ctx.lineTo(62, 72);
          ctx.lineTo(-62, 72);
          ctx.closePath();
        };
        const tracerCroix = () => {
          ctx.beginPath();
          ctx.moveTo(-56, -56); ctx.lineTo(56, 56);
          ctx.moveTo(56, -56); ctx.lineTo(-56, 56);
        };

        // Le contour sombre est tracé d'abord, en dessous : c'est lui qui
        // détache la marque du vert vif d'une île comme du ciel clair.
        ctx.strokeStyle = "rgba(8,14,28,.92)";
        ctx.fillStyle = teinte;

        if (kind === "threat") {
          tracerCroix();
          ctx.lineWidth = 46; ctx.stroke();
          ctx.strokeStyle = teinte;
          ctx.lineWidth = 28; ctx.stroke();
        } else if (kind === "sceau") {
          /* LE SCEAU : un losange fin, et dedans une des quatre LUMIÈRES —
             croissant, étoile, croix, anneau. Le rang ne se compte plus, il se
             reconnaît : c'est une SILHOUETTE, seule chose qui survive à vingt
             pixels sous une vue inclinée. Les hachures essayées avant étaient
             une texture, et une texture disparaît à cette taille. Le disque
             plein a été écarté : à côté de l'anneau, seul le trou les séparait.

             LE MOTIF EST CLAIR, PAS COLORÉ. Une forme saturée posée sur le vert
             vif d'une île perd la moitié de son contraste ; un motif ivoire
             cerné de sa teinte et nimbé d'un halo se détache des deux fonds du
             jeu — l'herbe et le ciel — sans rien devoir à la couleur, qui ne
             sert plus qu'à l'appariement. */
          const halo = (couleurHalo, force) => {
            ctx.shadowColor = couleurHalo;
            ctx.shadowBlur = force;
          };
          const sansHalo = () => { ctx.shadowBlur = 0; ctx.shadowColor = "transparent"; };

          const d = 104;
          const losange = (k = 1) => {
            const t = d * k;
            ctx.beginPath();
            ctx.moveTo(0, -t); ctx.lineTo(t, 0); ctx.lineTo(0, t); ctx.lineTo(-t, 0);
            ctx.closePath();
          };

          /* LE FOND SOMBRE, et c'est lui qui fait tout. Un premier essai posait
             un motif ivoire à même la case : sur le vert clair d'une île, clair
             sur clair, il ne restait rien. Le sceau porte donc son propre fond
             de nuit — le motif ne dépend plus du terrain sur lequel il tombe,
             et c'est ce que faisait l'image de référence sans qu'on le
             remarque. */
          losange(.94);
          ctx.fillStyle = "rgba(9,14,30,.88)";
          ctx.fill();

          // Cartouche : deux traits fins plutôt qu'un épais — c'est ce qui fait
          // la différence entre une bordure et un bijou.
          /* Halo COURT. Un halo large était superbe sur la texture et
             catastrophique à l'écran : le rendu passe par un bloom, qui
             ramassait ces pixels clairs et blanchissait toute la zone — îles
             comprises. Le contraste vient désormais du fond de nuit, pas de la
             lueur. */
          halo(teinte, 10);
          losange(1);
          ctx.strokeStyle = teinte; ctx.lineWidth = 9; ctx.stroke();
          sansHalo();
          losange(.84);
          ctx.strokeStyle = teinte; ctx.lineWidth = 4; ctx.stroke();

          /* UNE COULEUR, PAS UN SIGNE. Les quatre lumières (croissant, étoile,
             croix, anneau) demandaient d'être déchiffrées ; la case porte
             maintenant un losange plein de la couleur de SON chevalier
             (Taekun, 2026-11-15). */
          losange(.62);
          halo(teinte, 12);
          ctx.fillStyle = teinte; ctx.fill();
          sansHalo();
          ctx.strokeStyle = "rgba(255,246,226,.85)"; ctx.lineWidth = 4; ctx.stroke();

        } else {
          if (kind === "guardian") tracerChevron(); else tracerCouronne();
          ctx.lineWidth = 26; ctx.stroke();
          ctx.fill();
        }

        const texture = new THREE.CanvasTexture(canevas);
        texture.userData = { ilyosTransient: true };
        return texture;
      }

      /* Cadre carré FIN. Une LineLoop ne convient pas : `linewidth` est ignoré
         par presque tous les pilotes, le trait resterait un cheveu à toute
         distance. On construit donc une vraie surface — un carré percé d'un
         carré — dont l'épaisseur se maîtrise au millième. */
      function puzzleFrameGeometry(exterieur, epaisseur) {
        const demi = exterieur / 2;
        const interieur = demi - epaisseur;
        const forme = new THREE.Shape();
        forme.moveTo(-demi, -demi);
        forme.lineTo(demi, -demi);
        forme.lineTo(demi, demi);
        forme.lineTo(-demi, demi);
        forme.closePath();
        const trou = new THREE.Path();
        trou.moveTo(-interieur, -interieur);
        trou.lineTo(interieur, -interieur);
        trou.lineTo(interieur, interieur);
        trou.lineTo(-interieur, interieur);
        trou.closePath();
        forme.holes.push(trou);
        return new THREE.ShapeGeometry(forme);
      }

      /* Équerres d'angle : quatre petits « L » qui tiennent les coins. C'est ce
         qui donne au marqueur sa lecture de VISEUR — la case est désignée, pas
         seulement encadrée — tout en gardant le trait fin. */
      function puzzleCornerPieces(exterieur, epaisseur, longueur) {
        const demi = exterieur / 2;
        const bord = demi - epaisseur / 2;
        const morceaux = [];
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => {
          morceaux.push({ w: longueur, h: epaisseur, x: sx * (demi - longueur / 2), y: sy * bord });
          morceaux.push({ w: epaisseur, h: longueur, x: sx * bord, y: sy * (demi - longueur / 2) });
        });
        return morceaux;
      }

      /* Cadre pointillé : la case n'est PAS encore de la terre. Tirets faits de
         vraies petites surfaces, pour la même raison que le cadre plein. */
      function puzzleDashedFrameGeometries(exterieur, epaisseur, tirets = 7) {
        const demi = exterieur / 2;
        const pas = exterieur / tirets;
        const plein = pas * .52;
        const morceaux = [];
        for (let i = 0; i < tirets; i++) {
          const centre = -demi + pas * (i + .5);
          morceaux.push({ w: plein, h: epaisseur, x: centre, y: demi - epaisseur / 2 });
          morceaux.push({ w: plein, h: epaisseur, x: centre, y: -demi + epaisseur / 2 });
          morceaux.push({ w: epaisseur, h: plein, x: -demi + epaisseur / 2, y: centre });
          morceaux.push({ w: epaisseur, h: plein, x: demi - epaisseur / 2, y: centre });
        }
        return morceaux;
      }

      /* ---------- L'AURA DE LA CASE OBJECTIF -----------------------------
         La case qui compte doit se voir sans qu'on ait à la chercher : un
         anneau de runes qui tourne très lentement, trois scintillements, et
         — quand l'objectif tient en une ou deux cases — un faisceau très doux
         qui monte vers le ciel.

         Tout est additif, sans écriture de profondeur, et posé UNIQUEMENT sur
         les cases d'objectif : au plus quatre par énigme, construites une fois
         par plateau. Aucune boucle nouvelle non plus — l'anneau et les
         scintillements sont portés par les listes d'animation déjà en place
         (userData.slowSpin et userData.pulse, voir kaykit3d.js), le faisceau
         ne bouge pas du tout. */
      function puzzleRunesTexture(couleur) {
        const taille = 256;
        const canevas = document.createElement("canvas");
        canevas.width = canevas.height = taille;
        const ctx = canevas.getContext("2d");
        const teinte = "#" + new THREE.Color(couleur).getHexString();
        ctx.translate(taille / 2, taille / 2);
        ctx.lineCap = "round";

        /* ÉPAISSEURS. Une case fait une soixantaine de pixels à l'écran pour
           256 dans cette texture : un trait de 2 px y devient un demi-pixel,
           c'est-à-dire rien. Le premier jet était invisible en jeu pour cette
           seule raison. Tout est donc tracé large, et doublé d'un liseré
           sombre — sans lui, l'or se dissout sur une île vert clair, comme
           pour les cadres de case (voir puzzleAddMarker). */
        const cercle = (largeur, style, alpha) => {
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = style;
          ctx.lineWidth = largeur;
          ctx.beginPath();
          ctx.arc(0, 0, taille * .37, 0, Math.PI * 2);
          ctx.stroke();
        };
        /* Seize tirets, un sur quatre plus long : c'est ce qui rend la
           rotation LISIBLE. Un anneau lisse tournerait sans qu'on le voie
           tourner, et l'effet ne coûterait que sa consommation. */
        const tirets = (largeur, style, alpha) => {
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = style;
          ctx.lineWidth = largeur;
          for (let i = 0; i < 16; i++) {
            const a = i * Math.PI / 8;
            const r1 = taille * .41;
            const r2 = taille * (i % 4 === 0 ? .482 : .445);
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
            ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
            ctx.stroke();
          }
        };
        cercle(10, "rgba(10,16,32,.5)", 1);
        tirets(14, "rgba(10,16,32,.5)", 1);
        cercle(5, teinte, .8);
        tirets(8, teinte, 1);
        const texture = new THREE.CanvasTexture(canevas);
        texture.userData = { ilyosTransient: true };
        return texture;
      }

      /* Le faisceau : un dégradé vertical peint une fois, porté par un
         cylindre ouvert. Une vraie lumière volumétrique demanderait une passe
         de rendu ; ceci ne coûte qu'une bande de triangles, et se lit pareil
         sous la caméra inclinée du jeu. */
      function puzzleFaisceauTexture(couleur) {
        const canevas = document.createElement("canvas");
        canevas.width = 8;
        canevas.height = 128;
        const ctx = canevas.getContext("2d");
        const teinte = new THREE.Color(couleur);
        const rgb = `${Math.round(teinte.r * 255)},${Math.round(teinte.g * 255)},${Math.round(teinte.b * 255)}`;
        const degrade = ctx.createLinearGradient(0, 128, 0, 0);
        degrade.addColorStop(0, `rgba(${rgb},.5)`);
        degrade.addColorStop(.3, `rgba(${rgb},.18)`);
        degrade.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = degrade;
        ctx.fillRect(0, 0, 8, 128);
        const texture = new THREE.CanvasTexture(canevas);
        texture.userData = { ilyosTransient: true };
        return texture;
      }

      /* LE GRAND CERCLE. Autour de la case qui compte, très large et très
         fin : deux cercles concentriques, des rayons qui s'échappent, et
         quatre losanges aux quatre vents. C'est le motif de l'image de
         référence — celui qui fait qu'un Sanctuaire ne ressemble pas à une
         case de plateau. Il ne se pose que là où il y a un faisceau, donc au
         plus deux fois par énigme. */
      function puzzleGrandCercleTexture(couleur) {
        const taille = 512;
        const canevas = document.createElement("canvas");
        canevas.width = canevas.height = taille;
        const ctx = canevas.getContext("2d");
        const teinte = "#" + new THREE.Color(couleur).getHexString();
        ctx.translate(taille / 2, taille / 2);
        ctx.lineCap = "round";
        ctx.strokeStyle = teinte;
        ctx.fillStyle = teinte;

        /* ÉPAISSEURS, encore. Ce cercle de 512 pixels est projeté sur environ
           150 pixels d'écran : tout y est divisé par plus de trois, et un trait
           de 3 px n'y survit pas — le premier jet était purement et simplement
           invisible en jeu. */
        const cercles = (largeur, style, alpha) => {
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = style;
          ctx.lineWidth = largeur;
          [.30, .455].forEach(rayon => {
            ctx.beginPath();
            ctx.arc(0, 0, taille * rayon, 0, Math.PI * 2);
            ctx.stroke();
          });
        };
        /* Trente-deux rayons entre les deux cercles, un sur huit traversant :
           la couronne de lumière du dessin, sans le coût d'une texture
           chargée. */
        const rayons = (largeur, style, alpha) => {
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = style;
          ctx.lineWidth = largeur;
          for (let i = 0; i < 32; i++) {
            const a = i * Math.PI / 16;
            const traversant = i % 8 === 0;
            const r1 = taille * (traversant ? .24 : .40);
            const r2 = taille * (traversant ? .49 : .445);
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
            ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
            ctx.stroke();
          }
        };
        /* Les quatre vents. */
        const vents = (demi, style, alpha) => {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = style;
          for (let i = 0; i < 4; i++) {
            const a = i * Math.PI / 2 + Math.PI / 4;
            const x = Math.cos(a) * taille * .378;
            const y = Math.sin(a) * taille * .378;
            ctx.beginPath();
            ctx.moveTo(x, y - demi);
            ctx.lineTo(x + demi, y);
            ctx.lineTo(x, y + demi);
            ctx.lineTo(x - demi, y);
            ctx.closePath();
            ctx.fill();
          }
        };

        // Le liseré sombre d'abord, l'or par-dessus : sur un ciel clair comme
        // sur une île, c'est ce qui garde le trait lisible.
        cercles(22, "rgba(10,16,32,.42)", 1);
        rayons(18, "rgba(10,16,32,.42)", 1);
        vents(34, "rgba(10,16,32,.42)", 1);
        cercles(13, teinte, .8);
        rayons(9, teinte, .68);
        vents(26, teinte, .95);

        const texture = new THREE.CanvasTexture(canevas);
        texture.userData = { ilyosTransient: true };
        return texture;
      }

      /* Un point de lumière, en dégradé radial. */
      function puzzleEtincelleTexture() {
        const canevas = document.createElement("canvas");
        canevas.width = canevas.height = 64;
        const ctx = canevas.getContext("2d");
        const degrade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        degrade.addColorStop(0, "rgba(255,255,255,1)");
        degrade.addColorStop(.34, "rgba(255,240,200,.55)");
        degrade.addColorStop(1, "rgba(255,220,150,0)");
        ctx.fillStyle = degrade;
        ctx.fillRect(0, 0, 64, 64);
        const texture = new THREE.CanvasTexture(canevas);
        texture.userData = { ilyosTransient: true };
        return texture;
      }

      function puzzleAddAura(groupe, p, couleur, cote, faisceau) {
        const transitoire = objet => {
          objet.userData = { ...(objet.userData || {}), ilyosTransient: true };
          return objet;
        };
        const additif = map => new THREE.MeshBasicMaterial({
          map, transparent: true, blending: THREE.AdditiveBlending,
          depthWrite: false, depthTest: false
        });

        /* L'anneau se POSE, il ne s'ajoute pas. L'additif a été essayé et
           abandonné : sur une île vert clair ou une dalle bleutée, ajouter de
           l'or sature vers le blanc et l'anneau disparaît exactement là où on
           en a besoin. Le mélange normal, lui, tient sur tous les fonds — c'est
           déjà le choix fait pour les glyphes de case. */
        const anneau = new THREE.Mesh(
          transitoire(new THREE.PlaneGeometry(cote * 1.36, cote * 1.36)),
          transitoire(new THREE.MeshBasicMaterial({
            map: puzzleRunesTexture(couleur), transparent: true, opacity: .9,
            depthWrite: false, depthTest: false
          }))
        );
        anneau.rotation.x = -Math.PI / 2;
        anneau.position.set(p.x, p.y + .07, p.z);
        anneau.renderOrder = 42;
        anneau.userData.slowSpin = true;
        groupe.add(anneau);
        kaykit3D.animatedObjects.push(anneau);

        /* Trois scintillements, jamais au même rythme : ce sont eux qui font
           respirer la case sans que rien n'y bouge vraiment. */
        [[.5, .33], [-.44, .48], [.09, -.52]].forEach(([dx, dz], i) => {
          const etincelle = new THREE.Mesh(
            transitoire(new THREE.PlaneGeometry(.17, .17)),
            transitoire(Object.assign(additif(puzzleEtincelleTexture()), { opacity: .95 }))
          );
          etincelle.rotation.x = -Math.PI / 2;
          etincelle.position.set(p.x + dx, p.y + .09, p.z + dz);
          etincelle.renderOrder = 43;
          etincelle.userData.pulse = true;
          etincelle.userData.pulsePhase = i * 2.1 + p.x * .3;
          groupe.add(etincelle);
          kaykit3D.animatedObjects.push(etincelle);
        });

        if (!faisceau) return;

        /* Le grand cercle se pose SOUS l'anneau de runes et tourne dans
           l'AUTRE SENS : deux vitesses contraires font un mécanisme, une seule
           ferait un tourniquet.

           Le sens inverse ne demande aucun réglage nouveau dans la boucle
           d'animation, qui ne sait qu'une chose (rotation.z = temps × .16,
           voir kaykit3d.js) : le plan est simplement RETOURNÉ — rotation.x
           positive au lieu de négative — ce qui suffit à inverser à l'écran
           une rotation identique. Il est double face, et le motif est
           symétrique, donc rien ne se voit du retournement.

           Mélange normal, comme l'anneau : l'additif se dissout sur les îles
           claires. */
        const grand = new THREE.Mesh(
          transitoire(new THREE.PlaneGeometry(cote * 3.4, cote * 3.4)),
          transitoire(new THREE.MeshBasicMaterial({
            map: puzzleGrandCercleTexture(couleur), transparent: true, opacity: .75,
            side: THREE.DoubleSide, depthWrite: false, depthTest: false
          }))
        );
        grand.rotation.x = Math.PI / 2;
        grand.position.set(p.x, p.y + .06, p.z);
        grand.renderOrder = 40;
        grand.userData.slowSpin = true;
        groupe.add(grand);
        kaykit3D.animatedObjects.push(grand);

        const hauteur = 4.2;
        const rayon = cote * .3;
        const colonne = new THREE.Mesh(
          /* Ouvert aux deux bouts, légèrement évasé vers le haut : le regard y
             lit une lumière qui s'échappe, pas un tuyau posé sur la case. */
          transitoire(new THREE.CylinderGeometry(rayon * 2.1, rayon, hauteur, 18, 1, true)),
          transitoire(Object.assign(additif(puzzleFaisceauTexture(couleur)), {
            opacity: .2, side: THREE.DoubleSide, depthTest: true
          }))
        );
        colonne.position.set(p.x, p.y + hauteur / 2, p.z);
        colonne.renderOrder = 41;
        groupe.add(colonne);
      }

      /* Le TRÔNE des six couleurs : celui des Balises (rotationConstruireTrone),
         sans estrade, teint à la couleur qu'il attend — liseré, coussin,
         tenture et gemme. Il regarde le centre du plateau, comme en Balises. */
      function puzzleAddTrone(groupe, r, c, rang) {
        if (typeof rotationConstruireTrone !== "function") return;
        const teinte = PUZZLE_SCEAU_COLORS[rang] ?? 0xffd98a;
        const trone = rotationConstruireTrone(true);
        const etat = trone.userData.rotationParties?.cadreMat;
        if (etat) {
          etat.color.set(teinte).convertSRGBToLinear();
          etat.emissive.set(teinte).convertSRGBToLinear();
          etat.emissiveIntensity = .5;
        }
        /* Mode daltonien : le blason du dossier, et une plaque
           dorée sur la tenture, prennent la forme de la couleur attendue. */
        const parties = trone.userData.rotationParties;
        if (ilyosDaltonienSymboles() && parties?.siege && parties.blason) {
          const dos = kaykitSymboleRang(rang, etat, .2);
          dos.position.copy(parties.blason.position);
          parties.siege.remove(parties.blason);
          parties.siege.add(dos);
          const face = kaykitSymboleRang(rang, parties.orMat, .17);
          face.position.set(0, .82, -.165);
          parties.siege.add(face);
        }
        const p = kaykitCellPosition(r, c, 0);
        trone.position.set(p.x, kaykitCellSurfaceY(r, c), p.z);
        const centre = (GRID - 1) / 2;
        const versCentre = kaykitCellPosition(centre, centre, 0);
        trone.rotation.y = Math.atan2(versCentre.x - p.x, versCentre.z - p.z);
        trone.traverse(o => { o.userData = { ...(o.userData || {}), ilyosTransient: true }; });
        groupe.add(trone);
      }

      /* Assis sur son trône, couronne en tête : le trône de la bonne couleur
         reçoit son Gardien comme celui des Balises. Les autres modes gardent
         leur propre pose (chaîne vers la fonction précédente). */
      const puzzlePoseAssiseAvant = kaykitPoseAssise;
      kaykitPoseAssise = function puzzlePoseAssiseTrone(visual) {
        if (!PUZZLE.active || PUZZLE.def?.goal?.type !== "couleursAuTrone") return puzzlePoseAssiseAvant(visual);
        const g = (state.characters || []).find(x => String(x.id) === visual.id);
        if (!g) return null;
        const def = (PUZZLE.def.guardians || []).find(x => PUZZLE.charsByKey[x.key] === g.id);
        const cible = def && PUZZLE.def.goal.trones?.[def.couleur];
        if (!cible || cible[0] !== g.r || cible[1] !== g.c) return null;
        const p = kaykitCellPosition(g.r, g.c, 0);
        const centre = (GRID - 1) / 2;
        const versCentre = kaykitCellPosition(centre, centre, 0);
        const assise = ROTATION_TRONE_ASSISE * ROTATION_TRONE_ECHELLE;
        return { facing: Math.atan2(versCentre.x - p.x, versCentre.z - p.z), hauteur: assise - .105, avance: .08, portee: true };
      };

      function puzzleAddMarker(marque) {
        const groupe = puzzleMarkerGroup();
        if (!groupe) return;
        const { r, c, kind, rang } = marque;
        if (kind === "trone") { puzzleAddTrone(groupe, r, c, rang); return; }
        const couleur = (kind === "sceau" && PUZZLE_SCEAU_COLORS[rang])
          || PUZZLE_MARKER_COLORS[kind] || PUZZLE_MARKER_COLORS.guardian;
        /* Hauteur du DESSUS DES ÎLES, y compris pour une case vide.
           kaykitCellSurfaceY() rend le niveau du plateau (.05) là où il n'y a
           pas de terre, contre .47 pour une île : en vue inclinée, le marqueur
           d'une case vide se retrouvait projeté nettement à côté de la grille
           — signalé en jeu comme un décalage. Une dalle fantôme doit se tenir
           là où le sol arrivera, pas 40 centimètres plus bas. */
        const p = kaykitCellPosition(r, c, KAYKIT_LEVELS.islandTop + .014);
        /* Une case sans terre reste une cible légitime — c'est même le sujet
           des énigmes où la rotation d'une île vient créer le sol. Elle se
           distingue par son cadre pointillé, et rien d'autre. */
        const surTerre = isLand(r, c);
        const cote = KAYKIT_CELL_SPACING * .9;
        const epaisseur = .046;

        const transitoire = objet => {
          objet.userData = { ...(objet.userData || {}), ilyosTransient: true };
          return objet;
        };
        const couche = (geo, mat, hauteur, ordre, dx = 0, dz = 0) => {
          const maille = new THREE.Mesh(transitoire(geo), transitoire(mat));
          maille.rotation.x = -Math.PI / 2;
          maille.position.set(p.x + dx, p.y + hauteur, p.z + dz);
          maille.renderOrder = ordre;
          groupe.add(maille);
          return maille;
        };
        const trait = (couleurTrait, opacite) => new THREE.MeshBasicMaterial({
          color: couleurTrait, transparent: true, opacity: opacite,
          side: THREE.DoubleSide, depthWrite: false, depthTest: false
        });

        /* L'aplat : la surface teintée qui remplit l'intérieur du carré, par
           opposition au cadre qui n'en dessine que le contour. C'est lui qui
           fait lire « cette CASE est une cible » plutôt que « il y a un trait
           ici », et dans le vide c'est lui qui donne au marqueur l'épaisseur
           d'une dalle fantôme au lieu d'un cadre suspendu. */
        couche(
          new THREE.PlaneGeometry(cote, cote),
          new THREE.MeshBasicMaterial({
            color: kind === "sceau" ? new THREE.Color(couleur).convertSRGBToLinear() : couleur,
            transparent: true,
            opacity: kind === "sceau" ? .82 : (surTerre ? .34 : .24),
            side: THREE.DoubleSide, depthWrite: false, depthTest: true
          }),
          .075, 44
        );

        /* Liseré sombre glissé sous le cadre : c'est lui qui garde le trait fin
           lisible sur un ciel clair, où une couleur seule se dissoudrait. */
        const poserMorceaux = (morceaux, materiau, hauteur, ordre) => {
          morceaux.forEach(t => couche(
            new THREE.PlaneGeometry(t.w, t.h), materiau.clone(), hauteur, ordre, t.x, -t.y
          ));
        };

        if (surTerre) {
          couche(puzzleFrameGeometry(cote + .022, epaisseur + .026), trait(0x0a1020, .45), .098, 48);
          couche(puzzleFrameGeometry(cote, epaisseur), trait(couleur, 1), .102, 50);
          // Les équerres ne sont posées que sur la terre : dans le vide, le
          // pointillé porte déjà toute la lecture, en ajouter les surchargerait.
          poserMorceaux(puzzleCornerPieces(cote + .05, epaisseur + .018, .2), trait(couleur, 1), .104, 51);
        } else {
          const ombre = puzzleDashedFrameGeometries(cote, epaisseur + .022);
          poserMorceaux(ombre, trait(0x0a1020, .45), .098, 48);
          poserMorceaux(puzzleDashedFrameGeometries(cote, epaisseur), trait(couleur, .95), .102, 50);
        }

        /* Le glyphe, à plat dans le carré. Il bat très légèrement — assez pour
           attirer l'oeil au premier regard, pas assez pour tirer dessus pendant
           toute la durée de l'énigme. */
        /* La case d'un chevalier de couleur est une DALLE PLEINE de sa couleur,
           sans motif : il n'y a rien d'autre à lire que la teinte. */
        if (kind === "sceau") return;
        const glyphe = couche(
          new THREE.PlaneGeometry(cote * .74, cote * .74),
          new THREE.MeshBasicMaterial({
            map: puzzleGlyphTexture(kind, couleur, rang),
            /* 80 % pour les glyphes ordinaires : ils désignent la case, ils ne la
               remplacent pas. Le SCEAU, lui, se rend plein : il porte son propre
               fond de nuit, et le diluer rendait ce fond gris — donc le motif
               illisible sur une île claire, ce qu'on cherchait justement à
               éviter. */
            transparent: true, opacity: kind === "sceau" ? 1 : (surTerre ? 1 : .88),
            depthWrite: false, depthTest: false
          }),
          .106, 52
        );
        glyphe.userData.pulse = true;
        glyphe.userData.pulsePhase = (r * 5 + c) * .41;
        kaykit3D.animatedObjects.push(glyphe);

        /* La menace annoncée par le rival garde son cadre nu : elle désigne un
           danger, pas une destination — l'auréoler d'or la ferait lire comme
           un but. */
        if (kind !== "threat") puzzleAddAura(groupe, p, couleur, cote, !!marque.faisceau);
      }

      /* Reconstruit seulement quand les cases marquées changent : le groupe
         survit aux survols, et la scène ne se refait pas à chaque battement
         d'horloge du moteur d'énigmes. */
      function puzzleRefreshMarkers() {
        if (!PUZZLE.active || !PUZZLE.def) return;
        const cells = puzzleMarkedCells(PUZZLE.def);
        const cle = JSON.stringify(cells);
        const groupe = puzzleMarkerGroup();
        if (!groupe) return;
        if (cle === PUZZLE.markerKey && groupe.children.length) return;
        PUZZLE.markerKey = cle;
        if (typeof clearKayKitGroup === "function") clearKayKitGroup(groupe);
        /* LE CŒUR : une seule case reçoit le grand cercle et le faisceau.
           Deux colonnes de lumière suffisaient déjà à blanchir l'île qui les
           sépare — quatre en feraient une forêt, et le plateau qu'elles sont
           là pour désigner disparaîtrait derrière elles. La couronne passe
           avant : quand une énigme demande de POSER quelque chose, c'est là
           que le regard doit aller. */
        const buts = cells.filter(marque => marque.kind !== "threat");
        const coeur = buts.find(marque => marque.kind === "crown") || buts[0];
        cells.forEach(marque => puzzleAddMarker(marque === coeur ? { ...marque, faisceau: true } : marque));
      }

      /* Plus de signe porté : le chevalier est TEINT de la couleur de sa case
         (voir `teinte` au montage, appliquée par createCharacterVisual). On ne
         fait ici que retirer d'anciens socles s'il en restait. */
      function puzzleRefreshSceaux() {
        const poses = PUZZLE.sceaux || (PUZZLE.sceaux = []);
        if (poses.length) { poses.forEach(sp => sp.parent?.remove(sp)); poses.length = 0; }
      }

      function puzzleClearMarkers() {
        PUZZLE.markerKey = null;
        (PUZZLE.sceaux || []).forEach(sp => sp.parent?.remove(sp));
        PUZZLE.sceaux = [];
        const groupe = typeof kaykit3D !== "undefined" && kaykit3D
          ? kaykit3D.puzzleMarkerGroup : null;
        if (groupe && typeof clearKayKitGroup === "function") clearKayKitGroup(groupe);
      }

      /* ---------- Surcouche en jeu ---------------------------------------
         Quatre choses, pas une de plus : un retour, un menu doublé d'un
         objectif, la phrase de l'énigme, et de quoi défaire. Le reste de ce
         que le joueur peut faire vit déjà dans le HUD du jeu, qui est
         simplement habillé autrement le temps d'une énigme. */
      /* Traits de la même famille que les icônes du HUD (HUD_V2_ICONS, voir
         js/game/ui.js) : même viewBox, même épaisseur, mêmes bouts ronds. La
         couronne est empruntée telle quelle — c'est la même couronne. */
      const PUZZLE_ICONES = {
        retour: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4.5L7.5 12l7.5 7.5"/></svg>',
        annuler: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M5.6 2.9v3.9h3.9"/></svg>',
        recommencer: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 12a8.5 8.5 0 1 1-2.6-6.1"/><path d="M18.4 2.9v3.9h-3.9"/></svg>'
      };

      function puzzleCouronneSVG() {
        try { return HUD_V2_ICONS.CROWN; } catch (_) { return "♛"; }
      }

      /* L'objectif ne s'installe pas : il passe. Le temps de le lire, puis il
         rend le ciel. La touche O et le rond à couronne le rappellent à tout
         moment — c'est cela qui autorise à ne PAS l'afficher en permanence. */
      /* Deux durées : à l'arrivée, il y a deux lignes à lire et l'on découvre
         le plateau en même temps — 4,6 s ne suffisaient pas (signalé). Un
         rappel par O, lui, est une vérification : plus bref. */
      const PUZZLE_OBJECTIF_DUREE = { arrivee: 11000, rappel: 6500 };
      function puzzleShowObjectif(duree = PUZZLE_OBJECTIF_DUREE.rappel) {
        const dom = PUZZLE.dom;
        if (!dom || !dom.brief) return;
        try { puzzleSyncOverlay(); } catch (_) { }
        dom.brief.classList.add("show");
        clearTimeout(PUZZLE.objectifTimer);
        PUZZLE.objectifTimer = setTimeout(() => {
          dom.brief && dom.brief.classList.remove("show");
        }, duree);
      }

      /* Les signes : glyphes et poussière de lumière. Les positions
         sortent d'une suite déterministe — deux ouvertures du même Sanctuaire
         donnent le même ciel, et rien ne saute d'une image à l'autre. Rien ne
         tourne ensuite : ni boucle JS ni animation CSS. */
      function puzzleBuildSignes(hote) {
        if (!hote) return;
        hote.innerHTML = "";
        let graine = 7;
        const suivant = () => (graine = (graine * 1103515245 + 12345) % 2147483648) / 2147483648;
        const glyphes = ["✦", "✧", "◈", "◇", "✶", "✷"];
        for (let i = 0; i < 12; i++) {
          const glyphe = document.createElement("span");
          glyphe.className = "pz-glyphe";
          glyphe.textContent = glyphes[i % glyphes.length];
          glyphe.style.left = `${(5 + suivant() * 88).toFixed(1)}%`;
          glyphe.style.top = `${(8 + suivant() * 72).toFixed(1)}%`;
          suivant(); // tirage gardé : les positions suivantes restent les mêmes
          hote.appendChild(glyphe);
        }
        for (let i = 0; i < 26; i++) {
          const mote = document.createElement("i");
          mote.className = "pz-mote";
          mote.style.left = `${(3 + suivant() * 94).toFixed(1)}%`;
          mote.style.top = `${(28 + suivant() * 64).toFixed(1)}%`;
          suivant(); suivant(); // tirages gardés : même ciel qu'avant
          hote.appendChild(mote);
        }
        requestAnimationFrame(() => hote.classList.add("on"));
      }

      function puzzleBuildOverlay() {
        if (PUZZLE.dom) return PUZZLE.dom;
        const layer = document.createElement("div");
        layer.id = "puzzleLayer";
        layer.innerHTML = `
          <div class="pz-signes" aria-hidden="true"></div>
          <button type="button" class="pz-rond pz-retour" data-pz="menu"
            title="Les Voies" aria-label="Revenir aux Voies">${PUZZLE_ICONES.retour}</button>
          <div class="pz-side">
            <button type="button" class="pz-rond pz-plein" data-pz="objectif"
              title="Objectif (O)" aria-label="Objectif">${puzzleCouronneSVG()}</button>
            <span class="pz-key" aria-hidden="true">O</span>
          </div>
          <div class="pz-brief" role="status" aria-live="polite">
            <div class="pz-brief-ligne">
              <span class="pz-brief-icone" aria-hidden="true">${puzzleCouronneSVG()}</span>
              <span class="pz-goal"></span>
            </div>
            <div class="pz-score" hidden></div>
          </div>
          <div class="pz-plan" hidden></div>
          <div class="pz-bloom"></div>
          <div class="pz-lointain"></div>
          <div class="pz-caption"></div>
          <div class="pz-brume"></div>
          <div class="pz-fade"></div>
          <div class="pz-lieu"></div>
          <div class="pz-tools">
            <button type="button" class="pz-tool" data-pz="undo">
              <span class="pz-rond">${PUZZLE_ICONES.annuler}</span><span>Annuler</span>
            </button>
            <button type="button" class="pz-tool" data-pz="restart">
              <span class="pz-rond">${PUZZLE_ICONES.recommencer}</span><span>Recommencer</span>
            </button>
          </div>`;
        document.body.appendChild(layer);
        layer.querySelector('[data-pz="restart"]').addEventListener("click", () => puzzleRestart());
        layer.querySelector('[data-pz="menu"]').addEventListener("click", () => puzzleBackToMenu());
        layer.querySelector('[data-pz="objectif"]').addEventListener("click", () => puzzleShowObjectif());
        /* ANNULER passe par le handler du jeu, pas par une seconde annulation :
           handleCancelButton() sait déjà arbitrer entre désélectionner et
           défaire réellement le dernier coup (voir turns.js). Le bouton du HUD
           (#cancelCardBtn) reste en place, simplement masqué — c'est lui qui
           dicte ici l'état activé/désactivé, dans puzzleSyncOverlay. */
        layer.querySelector('[data-pz="undo"]').addEventListener("click", () => {
          try { handleCancelButton(); } catch (_) { }
        });
        puzzleBuildSignes(layer.querySelector(".pz-signes"));
        PUZZLE.dom = {
          layer,
          goal: layer.querySelector(".pz-goal"),
          score: layer.querySelector(".pz-score"),
          brief: layer.querySelector(".pz-brief"),
          undo: layer.querySelector('[data-pz="undo"]'),
          plan: layer.querySelector(".pz-plan"),
          bloom: layer.querySelector(".pz-bloom"),
          lointain: layer.querySelector(".pz-lointain"),
          caption: layer.querySelector(".pz-caption"),
          fade: layer.querySelector(".pz-fade"),
          brume: layer.querySelector(".pz-brume"),
          signes: layer.querySelector(".pz-signes"),
          lieu: layer.querySelector(".pz-lieu")
        };
        return PUZZLE.dom;
      }

      function puzzleSyncOverlay() {
        const dom = PUZZLE.dom;
        const def = PUZZLE.def;
        if (!dom || !def) return;
        /* L'objectif, et rien d'autre. Le nom du lieu a déjà été lu pendant le
           voyage, et le budget est écrit sur les trois compteurs du bas : le
           répéter dans un cadre ne dirait rien de plus. */
        const phrase = def.brief || "";
        if (dom.goal.textContent !== phrase) dom.goal.textContent = phrase;
        /* Le compte, sous l'objectif : cartes restantes sur le budget, puis
           l'optimal (`par`, établi par le chercheur). Les compteurs du bas
           disent ce qu'on PEUT jouer ; cette ligne dit où l'on en est. */
        if (dom.score) {
          const depense = puzzleCardsSpent();
          const restant = puzzleCardsLeft();
          const html = PUZZLE.budget
            ? `<span>Cartes <b>${restant}</b> / ${PUZZLE.budget}</span>`
              + (def.par ? `<i class="pz-sep"></i><span${depense > def.par ? ' class="pz-trop"' : ""}>`
                + `Dépensées <b>${depense}</b></span>`
                + `<i class="pz-sep"></i><span>Optimal <b>${def.par}</b></span>` : "")
            : "";
          if (dom.score.innerHTML !== html) dom.score.innerHTML = html;
          dom.score.hidden = !html;
        }
        /* Annuler suit exactement le bouton du jeu : même handler, même
           disponibilité — rien n'est décidé ici. */
        if (dom.undo && els.cancelCardBtn) dom.undo.disabled = !!els.cancelCardBtn.disabled;

        /* Le plan du rival est PUBLIC. Une énigme se lit comme un problème
           d'échecs : la difficulté est d'y répondre, pas de le deviner. La
           ligne du tour à venir est mise en avant, les tours déjà joués
           s'éteignent. */
        const plan = def.rivalPlan || [];
        dom.plan.hidden = !plan.length;
        if (plan.length) {
          dom.plan.innerHTML = `<div class="pz-plan-title">LE RIVAL JOUERA</div>`
            + plan.map((ligne, i) => `<div class="pz-plan-line${
              i < PUZZLE.rivalTurn ? " done" : (i === PUZZLE.rivalTurn ? " next" : "")
            }"><b>T${i + 1}</b> ${ligne}</div>`).join("");
        }
      }

      /* ---------- Fin d'énigme -------------------------------------------- */
      function puzzleStarsFor(def, depense) {
        let etoiles = 1;
        if (!PUZZLE.restarted) etoiles = 2;
        if (def.par && depense <= def.par && !PUZZLE.restarted) etoiles = 3;
        return etoiles;
      }

      function puzzleRecordSolved(def, depense, etoiles) {
        const progress = puzzleLoadProgress();
        const avant = progress[def.id] || {};
        progressionPuzzleResolu(!avant.solved);
        progress[def.id] = {
          solved: true,
          best: Number.isFinite(avant.best) ? Math.min(avant.best, depense) : depense,
          stars: Math.max(avant.stars || 0, etoiles)
        };
        puzzleSaveProgress(progress);
      }

      /* Où se trouve le Sanctuaire : le coin du village du joueur. Les deux
         énigmes qui n'en ont pas — celle sans rival, celle sans couronne —
         retombent sur le cadrage de la définition. */
      function puzzleSanctuaireCell(def) {
        const coins = def.villages?.[0];
        if (coins && coins.length) return coins[0];
        return puzzleFocusCell(def);
      }

      /* LE RÉVEIL. Version courte et volontairement sobre : la lueur monte, la
         caméra RECULE — c'est elle qui donne l'échelle du réseau, pas un effet
         — et la vérité s'inscrit sur le ciel. Quatre secondes, interruptibles
         d'un clic. La carte de fin ne vient qu'après.

         Les variantes annoncées (Voie qui se divise, rayon interrompu, réponse
         au loin) attendent qu'il y ait une carte des Voies : les écrire
         maintenant serait décorer un réseau qui n'existe pas encore. */
      /* L'échafaudage commun aux deux séquences — l'approche et le réveil.
         Toutes deux effacent le même chrome, se passent du même geste et
         doivent se démonter même si un appel de caméra jette. Le corps reçoit
         `attendre`, qui rend la main dès que le joueur veut passer. */
      /* `sortie` choisit ce qui interrompt la séquence :
           - par défaut, le moindre geste (clic ou touche) — c'est ce que veulent
             le prologue et les voyages, où le joueur veut surtout aller jouer ;
           - "echap", ÉCHAP et rien d'autre. Réservé à l'ouverture des Voies :
             elle dure une demi-minute et se regarde, un clic parasite ou une
             touche effleurée ne doit pas la faire sauter. */
      async function puzzleSequence(corps, { sortie = "geste" } = {}) {
        const dom = PUZZLE.dom;
        if (!dom || PUZZLE.sequenceEnCours) return;
        PUZZLE.sequenceEnCours = true;
        PUZZLE.sequenceSaute = false;

        /* Le geste qui DÉCLENCHE une séquence ne doit pas l'interrompre : le
           clic sur « Sanctuaire suivant » est encore en train de remonter le
           DOM quand ce code s'exécute, et un écouteur posé sur le calque le
           recevrait aussitôt — le voyage se jouait en entier en moins d'une
           seconde. On n'arme donc la sortie qu'une fois ce clic passé. */
        const passer = () => { PUZZLE.sequenceSaute = true; };
        const echapSeul = sortie === "echap";
        const surTouche = echapSeul
          ? (event => { if (event.key === "Escape") passer(); })
          : passer;
        const armement = setTimeout(() => {
          if (!echapSeul) dom.layer.addEventListener("click", passer, { once: true });
          /* `once` ne convient pas en mode ÉCHAP : la première touche venue
             consommerait l'écouteur sans rien interrompre, et ÉCHAP n'aurait
             plus personne pour l'entendre. */
          window.addEventListener("keydown", surTouche, echapSeul ? false : { once: true });
        }, 260);
        const attendre = async ms => {
          const fin = Date.now() + ms;
          while (Date.now() < fin && !PUZZLE.sequenceSaute) await tutoWait(60);
        };

        try {
          dom.layer.classList.add("reveil");
          els.gameScreen && els.gameScreen.classList.add("puzzle-reveil");
          document.body.classList.add("puzzle-reveil");
          await corps(dom, attendre);
        } finally {
          clearTimeout(armement);
          dom.layer.removeEventListener("click", passer);
          window.removeEventListener("keydown", surTouche);
          dom.caption.classList.remove("show");
          dom.bloom.classList.remove("on");
          dom.lointain.classList.remove("on");
          dom.lieu.classList.remove("show");
          dom.fade.classList.remove("on");
          dom.fade.style.removeProperty("opacity");
          /* La brume n'est PAS rendue ici. Elle n'appartient qu'à l'ouverture,
             qui la remet à zéro elle-même ; la rendre au CSS depuis ce finally
             partagé effaçait le style que l'ouverture venait de poser, et le
             voile restait visible après un ÉCHAP. */
          dom.layer.classList.remove("reveil", "ouverture");
          els.gameScreen && els.gameScreen.classList.remove("puzzle-reveil");
          document.body.classList.remove("puzzle-reveil");
          PUZZLE.sequenceEnCours = false;
        }
      }

      /* ---------- L'OUVERTURE DES VOIES -------------------------------------

         Une seule fois, à la toute première entrée dans la campagne : on tombe
         d'un ciel vide jusqu'au premier Sanctuaire, sans coupure.

         Rien n'est ajouté à la scène. L'écran vide du départ n'est pas un décor
         peint : à 240 unités d'altitude le monde passe derrière la brume
         (fogFar 145) et disparaît tout seul. Ce qui reste — les anneaux dorés
         des Voies et les étoiles — appartient déjà au ciel du jeu.

         Les nombres ci-dessous ont été réglés à l'écran avant d'être écrits ici.
         Ils vont ensemble : changer `recul` sans savoir qu'il est écrêté à
         maxZoom (voir kaykitJouerCinematique) ne fait rien du tout. */
      /* L'azimut de départ : la caméra arrive DE CÔTÉ et se redresse en
         tombant. Elle finit à zéro, c'est-à-dire pile sur la vue de face du
         jeu. C'est ce quart de tour qui fait glisser les îles lointaines les
         unes derrière les autres — sans lui, la descente est un rail. */
      const PUZZLE_OUVERTURE_DEPART = { recul: 800, inclinaison: -62, hauteur: 160, azimut: -300 };
      const PUZZLE_OUVERTURE_ARRIVEE = { inclinaison: 37.2, hauteur: -.5, azimut: 0 };
      const PUZZLE_OUVERTURE_DUREE = 21000;
      /* L'écran noir ne se TIENT plus : il s'ouvre.

         Il y avait un palier de 2,6 s à pleine opacité, puis un fondu. Deux
         temps, donc une attente : rien ne commençait avant la fin du premier.
         Il ne reste du palier que de quoi couvrir la mise en place de la caméra
         — un quart de seconde — et la dissolution part aussitôt, très longue.
         Elle se termine bien après que la chute est engagée, si bien qu'on ne
         voit jamais ni un écran noir immobile, ni un rideau qui se lève d'un
         coup : le monde s'éclaircit pendant qu'on tombe déjà dedans. */
      /* Le noir PLEIN, avant que quoi que ce soit ne bouge. Il couvre la mise
         en place de la caméra — c'était sa seule raison d'être — mais il dure
         maintenant assez pour se lire comme un temps : on arrive de nulle part,
         il ne se passe rien, puis on tombe. Le mouvement ne démarre qu'après.
         Réglable : ILYOS_CINE.pause(). */
      const PUZZLE_OUVERTURE_NOIR = 1000;
      const PUZZLE_OUVERTURE_FONDU = 8500;   // la dissolution, réglable : ILYOS_CINE.noir()

      /* Le recul d'arrivée n'est PAS une constante. Le preset de vue face
         calcule le sien à partir du plateau (voir ILYOS_frontCameraDistance) ;
         une valeur écrite en dur ne tombait pas dessus, et la caméra sautait de
         trois unités à l'image exacte où la cinématique rendait la main. Le
         point d'arrivée se demande donc à celui qui en décide. */
      /* Le départ recopie les constantes, puis laisse la console imposer les
         réglages qu'on a réellement envie d'essayer (voir ILYOS_CINE). */
      function puzzleOuvertureDepart() {
        const depart = Object.assign({}, PUZZLE_OUVERTURE_DEPART);
        if (window.ILYOS_CINE) {
          depart.azimut = window.ILYOS_CINE.azimut();
          depart.hauteur = window.ILYOS_CINE.altitude();
        }
        return depart;
      }

      function puzzleOuvertureArrivee() {
        const arrivee = Object.assign({}, PUZZLE_OUVERTURE_ARRIVEE);
        let recul = NaN;
        try { recul = Number(window.ILYOS_frontCameraDistance?.()); } catch (_) { }
        arrivee.recul = Number.isFinite(recul) ? recul : 17;
        return arrivee;
      }

      /* À CHAQUE venue sur le premier Sanctuaire — pas seulement la première.
         L'appelant limite déjà aux vraies entrées : un « Recommencer » ne la
         rejoue pas, sans quoi elle deviendrait une taxe d'une demi-minute sur
         l'essai-erreur, qui est le mode de jeu normal d'une énigme. */
      function puzzleOuvertureDue(def) {
        return !!def && def.id === "p01-seuil";
      }

      function puzzleOuvertureVoies() {
        return puzzleSequence(async (dom, attendre) => {
          /* Les voiles sont écrits en style direct pendant toute l'ouverture.
             Ils DOIVENT être rendus au CSS ensuite, sinon une opacité figée
             reste sur le calque et le voyage entre Sanctuaires, qui réutilise le
             même voile, ne peut plus le piloter. Le corps est donc enveloppé
             ici : les retours anticipés de la sortie ÉCHAP passent aussi par là. */
          const rendreLesVoiles = () => {
            /* La brume n'appartient QU'À l'ouverture : on la laisse à zéro, sans
               la rendre au CSS. Le voile noir, lui, est partagé avec les voyages
               entre Sanctuaires — il doit redevenir pilotable, d'où les deux
               temps ci-dessous. */
            if (dom.brume) {
              dom.brume.classList.remove("on");
              dom.brume.style.transition = "none";
              dom.brume.style.opacity = "0";
            }
            /* Les signes gardent leur classe `on` : c'est elle qui les rend
               visibles en jeu normal, et la retirer les éteignait pour de bon
               une fois l'ouverture finie. On ne leur enlève que l'opacité
               écrite à la main. */
            if (dom.signes) {
              dom.signes.style.removeProperty("transition");
              dom.signes.style.removeProperty("opacity");
            }
            [dom.fade].forEach(el => {
              if (!el) return;
              el.classList.remove("on");
              /* On IMPOSE zéro d'abord, transition coupée. Se contenter de
                 retirer les styles laissait le voile figé à la valeur qu'il
                 avait au moment du saut : la règle CSS rendait bien zéro, mais
                 rien ne déclenchait de nouvelle transition depuis une opacité
                 écrite à la main image par image. Un ÉCHAP au début laissait
                 donc l'écran voilé pour de bon. */
              el.style.transition = "none";
              el.style.opacity = "0";
              /* Puis on rend la main au CSS, une fois zéro appliqué : le voile
                 redevient pilotable par les autres séquences, qui s'en servent
                 pour les voyages entre Sanctuaires. */
              requestAnimationFrame(() => {
                el.style.removeProperty("transition");
                el.style.removeProperty("opacity");
              });
            });
          };
          try {
            return await puzzleOuvertureCorps(dom, attendre);
          } finally {
            rendreLesVoiles();
          }
        }, { sortie: "echap" });
      }

      async function puzzleOuvertureCorps(dom, attendre) {
        {
          /* 1. LE NOIR. Il couvre la mise en place : la caméra est téléportée
                hors du monde pendant qu'il est encore opaque, donc le saut
                n'est jamais vu. */
          /* Le noir entre vite (on vient d'un clic) et s'en va très lentement :
             c'est la sortie qui porte la sensation, pas l'entrée. La durée est
             posée ici plutôt que dans la feuille de style — le même voile sert
             aux transitions entre Sanctuaires, où un fondu de trois secondes
             serait interminable. */
          /* Le voile de brume est posé SOUS le noir, donc invisible pour
             l'instant : quand le noir se lèvera, il découvrira du laiteux et non
             l'image nette. C'est là toute la progression. */
          if (dom.brume) {
            dom.brume.style.transition = "none";
            dom.brume.style.opacity = "1";
          }
          dom.layer.classList.add("ouverture");
          /* Aucune transition CSS pendant l'ouverture : l'opacité est écrite
             image par image depuis le mouvement (voir surAvancement plus bas).
             Une transition lancée à côté court sur sa propre horloge, et celle
             posée ici ne démarrait même pas — la classe était retirée avant le
             premier affichage, si bien que l'écran noir ne s'est jamais vu. */
          dom.fade.style.transition = "none";
          dom.fade.style.opacity = "1";
          // Le temps que le noir soit réellement opaque : la caméra est
          // téléportée derrière lui, jamais devant.
          await attendre(window.ILYOS_CINE ? window.ILYOS_CINE.pause() : PUZZLE_OUVERTURE_NOIR);
          if (PUZZLE.sequenceSaute) return;

          let mouvement = Promise.resolve(false);
          try {
            if (typeof kaykitJouerCinematique === "function") {
              mouvement = kaykitJouerCinematique({
                depart: puzzleOuvertureDepart(),
                arrivee: puzzleOuvertureArrivee(),
                duree: window.ILYOS_CINE ? window.ILYOS_CINE.duree() : PUZZLE_OUVERTURE_DUREE,
                /* AUCUNE attente : la chute commence DERRIÈRE le noir. Quand
                   celui-ci se lève, la caméra est déjà lancée — on hérite d'un
                   mouvement en cours au lieu d'assister à un démarrage. Le temps
                   passé caché est le prix à payer, et il est faible. */
                attente: 0,
                /* L'écran s'ouvre AU RYTHME DE LA CHUTE, pas sur une horloge à
                   part : dès la première image le noir commence à céder. */
                surAvancement(t) {
                  dom.fade.style.opacity = String(1 - adoucir(Math.min(1, t / partNoir)));
                  if (dom.brume) {
                    dom.brume.style.opacity = String(1 - adoucir(Math.min(1, t / partBrume)));
                  }
                  if (dom.signes) {
                    const u = seuilSignes >= 1 ? 1 : (t - seuilSignes) / (1 - seuilSignes);
                    dom.signes.style.opacity = String(adoucir(Math.max(0, Math.min(1, u))));
                  }
                }
              });
            }
          } catch (_) { }

          /* Les cercles ne s'allument que dans la dernière ligne droite : on
             prend la part du trajet qui reste quand il ne manque plus que
             `signes` millisecondes. */
          const dureeTotale = window.ILYOS_CINE ? window.ILYOS_CINE.duree() : PUZZLE_OUVERTURE_DUREE;
          const seuilSignes = Math.max(0, Math.min(.98,
            1 - (window.ILYOS_CINE ? window.ILYOS_CINE.signes() : 4000) / dureeTotale));

          /* La part du plongeon que dure chaque voile. Le noir s'efface sur le
             premier quart, la brume sur la première moitié : ils se recouvrent,
             donc l'image s'éclaircit sans palier ni rupture. */
          const partNoir = Math.max(.02, Math.min(.9,
            (window.ILYOS_CINE ? window.ILYOS_CINE.noir() : PUZZLE_OUVERTURE_FONDU)
            / (window.ILYOS_CINE ? window.ILYOS_CINE.duree() : PUZZLE_OUVERTURE_DUREE)));
          const partBrume = Math.min(.95, partNoir * 1.9);
          /* Le voile s'en va vite au début puis s'attarde : sans cette courbe,
             une disparition linéaire se lit comme un rideau qu'on tire. */
          const adoucir = u => 1 - Math.pow(1 - u, 2.2);

          /* 2. LE FONDU, très étalé. Le monde n'apparaît pas : c'est le noir
                qui s'en va. Ce qu'on découvre dessous est un ciel vide, et la
                brume est encore presque fermée — elle ne s'ouvrira qu'en
                tombant (voir kaykitCinematiqueBrume). */

          /* 3. LA CHUTE, puis la caméra rendue au jeu par le preset de vue face
                lui-même — la dernière image du mouvement est la première du
                jeu, sans raccord à régler. */
          while (!PUZZLE.sequenceSaute
            && typeof kaykitCinematiqueEnCours === "function"
            && kaykitCinematiqueEnCours()) {
            await tutoWait(80);
          }
          /* Sauter, c'est poser t = 1 — le même chemin que la fin normale, donc
             aucun état à demi appliqué et aucune caméra restée verrouillée. */
          if (PUZZLE.sequenceSaute) {
            try { kaykitArreterCinematique(); } catch (_) { }
          }
          await mouvement;
        }
      }

      /* L'APPROCHE. Le premier Sanctuaire reprend le prologue de l'ancienne
         Première Ascension, en sous-titres. Il passe par puzzleSequence : un clic
         ou une touche rend donc immédiatement la main, sans nouveau système.
         Les autres approches gardent leur phrase courte et silencieuse. */
      function puzzleApproche(def) {
        if (!def.avant && !def.prologue) return;
        return puzzleSequence(async (dom, attendre) => {
          if (def.prologue) {
            // Sous-titres seuls : la voix de synthèse est coupée (demande du 02/10).
            const dire = async (texte, duree) => {
              dom.caption.textContent = texte;
              dom.caption.classList.add("show");
              await attendre(duree);
              dom.caption.classList.remove("show");
            };

            await attendre(450);
            if (PUZZLE.sequenceSaute) return;
            await dire("Ton village s'est éteint.", 2600);
            if (PUZZLE.sequenceSaute) return;
            await attendre(500);
            if (PUZZLE.sequenceSaute) return;
            try {
              if (typeof kaykitFollowCell === "function") {
                kaykitFollowCell(6, 6, {
                  duration: 3600, force: true, cinematique: true, zoomBoost: -1.4
                });
              }
            } catch (_) { }
            await attendre(1100);
            if (PUZZLE.sequenceSaute) return;
            await dire("Rien ne mène plus jusqu'à lui.", 3200);
            if (PUZZLE.sequenceSaute) return;
            await attendre(500);
            return;
          }

          await attendre(500);
          dom.caption.innerHTML = def.avant;
          dom.caption.classList.add("show");
          await attendre(2600);
          dom.caption.classList.remove("show");
          await attendre(600);
        });
      }

      /* L'objectif paraît APRÈS les phrases d'arrivée, pas sous elles : la
         séquence masque le chrome, et la plaque se serait éteinte avant même
         d'avoir été vue. */
      function puzzleApprocheEtObjectif(def) {
        return Promise.resolve(puzzleApproche(def)).then(() => {
          if (PUZZLE.active && PUZZLE.def === def && !PUZZLE.ended) {
            puzzleShowObjectif(PUZZLE_OBJECTIF_DUREE.arrivee);
          }
        });
      }

      function puzzleReveil(def) {
        return puzzleSequence(async (dom, attendre) => {
          const [r, c] = puzzleSanctuaireCell(def);
          dom.bloom.classList.add("on");
          try { playSfx("crown"); } catch (_) { }
          try {
            if (typeof kaykitFollowCell === "function") {
              kaykitFollowCell(r, c, { duration: 900, force: true, cinematique: true, zoomBoost: 1.4 });
            }
          } catch (_) { }
          await attendre(900);

          /* Le recul : zoomBoost NÉGATIF éloigne (voir kaykitFollowCell, la
             distance vaut base - zoomBoost). C'est le seul moment où le joueur
             voit son archipel en entier. */
          try {
            if (typeof kaykitFollowCell === "function") {
              kaykitFollowCell(r, c, { duration: 2200, force: true, cinematique: true, zoomBoost: -3.4 });
            }
          } catch (_) { }

          /* Un autre Sanctuaire répond, par-delà l'archipel. Le joueur ne saura
             jamais lequel : c'est la seule chose qui lui dit qu'il n'est pas
             seul à rallumer des Voies. */
          dom.lointain.classList.add("on");

          if (def.verite) {
            dom.caption.innerHTML = `« ${def.verite} »`;
            dom.caption.classList.add("show");
            await attendre(2600);
            dom.caption.classList.remove("show");
            await attendre(500);
          } else {
            await attendre(1500);
          }

          /* La ligne d'enseignement, qui vivait sur la carte de fin. Sans
             carte, elle se pose ici, sur le même ciel que la vérité — le
             joueur la lit sans avoir rien à cliquer. */
          if (def.winLine) {
            dom.caption.innerHTML = def.winLine;
            dom.caption.classList.add("show");
            await attendre(2400);
            dom.caption.classList.remove("show");
            await attendre(500);
          }
          dom.lointain.classList.remove("on");
        });
      }

      /* ---------- LE DÉPART ------------------------------------------------
         Ce qui manquait entre deux Sanctuaires : le sentiment d'ALLER quelque
         part. Le procédé est celui de Lara Croft GO — un seul plateau existe à
         la fois, et c'est le MOUVEMENT qui raconte le voyage, pas une seconde
         géométrie. Le Gardien s'avance hors de l'archipel sur une passerelle
         qui se pose sous ses pas, la caméra part avec lui, et le noir ne tombe
         qu'une fois qu'il marche déjà. Le rideau cesse alors d'être une
         coupure : il devient une sortie de champ. Même code, sensation
         inverse.

         Rien ici ne touche aux règles. La passerelle est décorative, la marche
         est jouée sur le VISUEL du gardien (playCharacterMove) sans que sa case
         logique bouge d'un pouce, et le plateau suivant se construit derrière
         le noir exactement comme avant. L'oracle des solutions ne voit
         strictement rien de cette séquence — il tourne d'ailleurs avec
         ilyosSimulationActive, qui court-circuite et la marche et la caméra. */

      const PUZZLE_DEPART = {
        pas: 4,          // cases parcourues hors du plateau
        marche: 2600,    // durée de la marche, ms
        avance: 500      // ms de marche restants QUAND le noir tombe
      };

      /* Vers où « l'avant » ? Pas vers r décroissant par principe : le joueur a
         pu tourner autour du plateau, et le monde ne change pas de sens parce
         que le cadrage a changé. On lit donc la direction que regarde vraiment
         la caméra et on la rabat sur l'axe de grille dominant : le départ suit
         toujours le haut de l'écran. */
      function puzzleDirectionDepart() {
        const defaut = [-1, 0];
        try {
          const camera = kaykit3D?.camera;
          const cible = kaykit3D?.orbit?.target || kaykit3D?.viewTarget;
          if (!camera || !cible) return defaut;
          /* kaykitCellPosition : x croît avec la colonne, z croît avec la
             ligne. La direction du regard est donc directement lisible en
             coordonnées de grille. */
          const dx = cible.x - camera.position.x;
          const dz = cible.z - camera.position.z;
          if (Math.abs(dx) < 1e-3 && Math.abs(dz) < 1e-3) return defaut;
          return Math.abs(dz) >= Math.abs(dx)
            ? [Math.sign(dz), 0]
            : [0, Math.sign(dx)];
        } catch (_) { return defaut; }
      }

      /* Celui de mes gardiens qui est déjà le plus avancé dans cette direction.
         C'est le seul dont le départ ne ressemble pas à un demi-tour, et il a le
         moins de plateau à traverser avant d'atteindre le vide. */
      function puzzleGardienDuDepart(dir) {
        const miens = (state?.characters || []).filter(char => char.player === 0);
        if (!miens.length) return null;
        const avance = char => char.r * dir[0] + char.c * dir[1];
        return miens.reduce((a, b) => (avance(b) > avance(a) ? b : a));
      }

      /* LA PASSERELLE. Quelques dalles posées dans le vide, hors de la grille —
         kaykitCellPosition est de l'arithmétique pure, sans borne, et
         kaykitCellSurfaceY rend le niveau du plateau pour toute case sans île :
         un gardien peut donc marcher au-delà du bord, à plat.

         Les dalles ne s'allument pas d'un coup : chacune arrive juste avant le
         pas qui va s'y poser. C'est le « le chemin se construit parce que
         j'avance » du document, obtenu sans un seul asset nouveau. */
      function puzzlePasserelle(depart, dir, longueur, cadence) {
        if (typeof THREE === "undefined" || typeof kaykit3D === "undefined") return null;
        if (!kaykit3D?.fxGroup) return null;

        const groupe = new THREE.Group();
        const cote = KAYKIT_CELL_SPACING * .58;
        const epaisseur = .09;
        const geometrie = new THREE.BoxGeometry(cote, epaisseur, cote);
        const dalles = [];
        const cellules = [];

        for (let i = 1; i <= longueur; i++) {
          const r = depart[0] + dir[0] * i;
          const c = depart[1] + dir[1] * i;
          /* Une case déjà couverte par une île est du sol : y poser une dalle
             ne ferait qu'un plan qui lutte avec le dessus de l'île. */
          if (typeof islandAt === "function" && islandAt(r, c)) continue;
          cellules.push([r, c]);
          /* Hauteur d'île : le gardien marche SUR la dalle. C'est la même
             hauteur que kaykitCellSurfaceY rend pour une case de passerelle. */
          const p = kaykitCellPosition(r, c, KAYKIT_LEVELS.islandTop - epaisseur / 2);
          /* Un matériau par dalle : elles doivent s'éclaircir chacune à son
             tour, et une opacité est portée par le matériau, pas par le mesh. */
          const materiau = new THREE.MeshBasicMaterial({
            color: 0x5a6a86, fog: true, transparent: true, opacity: 0, toneMapped: false
          });
          const dalle = new THREE.Mesh(geometrie, materiau);
          dalle.position.set(p.x, p.y, p.z);
          groupe.add(dalle);
          dalles.push({ materiau, debut: (i - 1) * cadence });
        }

        kaykit3D.fxGroup.add(groupe);
        /* Déclarer les dalles AVANT la marche : c'est ce qui donne au gardien
           un sol à hauteur d'île sur tout le trajet, y compris sur les cases
           vides encore à l'intérieur du plateau. */
        try { kaykitSetPasserelle(cellules); } catch (_) { }

        const depuis = performance.now();
        const montee = 380;
        let vivante = true;
        const animer = () => {
          if (!vivante) return;
          const ecoule = performance.now() - depuis;
          dalles.forEach(dalle => {
            const t = (ecoule - dalle.debut) / montee;
            dalle.materiau.opacity = t <= 0 ? 0 : (t >= 1 ? 1 : t * t * (3 - 2 * t));
          });
          requestAnimationFrame(animer);
        };
        requestAnimationFrame(animer);

        return {
          groupe,
          dispose() {
            vivante = false;
            try { kaykitClearPasserelle(); } catch (_) { }
            try {
              kaykit3D?.fxGroup?.remove(groupe);
              dalles.forEach(dalle => dalle.materiau.dispose());
              geometrie.dispose();
            } catch (_) { }
          }
        };
      }

      /* La séquence elle-même. Rend une fonction de démontage, que le voyage
         appelle UNE FOIS LE NOIR POSÉ : démonter plus tôt ferait disparaître la
         passerelle sous les pieds du gardien. */
      async function puzzleDepart(attendre, { camera = true } = {}) {
        const dir = puzzleDirectionDepart();

        /* Le départ ne DÉPEND PAS d'un gardien. Certaines énigmes vident le
           plateau en se résolvant — La charnière des cieux valide sa couronne
           et il ne reste plus personne — et la séquence entière sautait alors
           en silence. Quand il n'y a plus de gardien, c'est le chemin lui-même
           qui part vers l'avant, depuis le Sanctuaire : les dalles s'allument
           l'une après l'autre et la caméra les suit. */
        const gardien = puzzleGardienDuDepart(dir);
        const origine = gardien
          ? [gardien.r, gardien.c]
          : puzzleSanctuaireCell(PUZZLE.def || {});
        if (!origine) return null;

        let visual = null;
        try {
          if (gardien && typeof characterVisualById === "function") {
            visual = characterVisualById(gardien.id);
          }
        } catch (_) { }

        const pas = PUZZLE_DEPART.pas;
        const cadence = PUZZLE_DEPART.marche / pas;
        const passerelle = puzzlePasserelle(origine, dir, pas, cadence);

        const route = [[origine[0], origine[1]]];
        for (let i = 1; i <= pas; i++) route.push([origine[0] + dir[0] * i, origine[1] + dir[1] * i]);

        try {
          if (visual && typeof playCharacterMove === "function") {
            playCharacterMove(visual, route, PUZZLE_DEPART.marche);
          }
        } catch (_) { }

        /* La caméra vise une case ENCORE plus loin que l'arrivée du gardien :
           il marche donc vers le bas du cadre pendant que le regard, lui, est
           déjà porté sur ce qui vient. Le léger recul (zoomBoost négatif) ouvre
           le paysage au moment du départ. */
        /* `camera: false` quand c'est LE MONDE qui glisse : la caméra doit
           alors rester rigoureusement immobile, sans quoi la parallaxe se
           brouille et l'on ne sait plus qui bouge de l'archipel ou du regard. */
        try {
          if (camera && typeof kaykitFollowCell === "function") {
            kaykitFollowCell(origine[0] + dir[0] * (pas + 2), origine[1] + dir[1] * (pas + 2), {
              duration: PUZZLE_DEPART.marche + 400, force: true, cinematique: true, zoomBoost: -1.2
            });
          }
        } catch (_) { }

        await attendre(Math.max(0, PUZZLE_DEPART.marche - PUZZLE_DEPART.avance));

        const fin = () => {
          passerelle?.dispose();
          /* Le visuel est resté en cours de marche, hors de la grille. Les
             identifiants de gardiens repartent de zéro à chaque énigme
             (`pz-${state.nextCharId++}`) : sans ce nettoyage, le gardien du
             Sanctuaire SUIVANT peut hériter du même visuel, et
             syncKayKitCharacters ne le replace pas tant que `move` est posé —
             il resterait planté dans le vide. */
          if (visual) {
            visual.move = null;
            visual.settle = null;
            try { visual.animator?.toIdle({ fade: .12 }); } catch (_) { }
          }
        };
        /* Le groupe de dalles et le visuel du gardien sont rendus à l'appelant :
           le glissement les emmène dans le souvenir du plateau quitté, au lieu
           de les faire disparaître sous les yeux du joueur. */
        return { fin, groupe: passerelle?.groupe || null, visual };
      }

      /* ---------- LE MONDE QUI GLISSE --------------------------------------
         La transition « le monde s'étend », et la seule des trois où RIEN
         n'est masqué ni substitué derrière un rideau.

         Le principe, celui de Lara Croft GO : la caméra ne bouge pas, c'est
         l'archipel qui défile. L'ancien Sanctuaire s'éloigne et s'enfonce sous
         le cadre ; le prochain, dessiné à l'avance dans ses vraies formes,
         arrive exactement au centre. Quand il y est, on échange l'aperçu contre
         le vrai plateau et l'on remet le décalage à zéro — dans la même image,
         au même endroit. Il n'y a rien à cacher, donc pas de noir.

         Trois compensations, et l'affaire tient toute entière dedans :
         - le CIEL est décalé de l'inverse, sinon il partirait avec l'archipel
           (kaykitDecalerArchipel) — c'est lui qui donne la parallaxe ;
         - l'APERÇU est remonté de la hauteur dont l'ancien plateau s'enfonce,
           pour rester à niveau pendant que l'autre coule ;
         - le DÉCALAGE revient à zéro à la bascule, parce que tous les cadrages
           de caméra du moteur sont exprimés en coordonnées locales. */
      const PUZZLE_GLISSEMENT = {
        duree: 3400,   // ms de défilement
        avance: 13,    // cases parcourues vers l'avant
        chute: 8.5     // unités dont l'ancien archipel s'enfonce
      };

      /* Rend false si l'aperçu n'a pas pu être bâti — bloc KayKit pas encore
         chargé. L'appelant retombe alors sur la voie au noir, qui, elle, ne
         dépend d'aucun asset. */
      async function puzzleGlissement(index, def, attendre, dir, depart) {
        if (typeof kaykitSouvenirDuPlateau !== "function") return false;

        const zero = kaykitCellPosition(0, 0, 0);
        const un = kaykitCellPosition(dir[0], dir[1], 0);
        const dx = (un.x - zero.x) * PUZZLE_GLISSEMENT.avance;
        const dz = (un.z - zero.z) * PUZZLE_GLISSEMENT.avance;
        const chute = PUZZLE_GLISSEMENT.chute;

        /* LA BASCULE A LIEU MAINTENANT, au tout début — c'est l'inversion.
           Auparavant le vrai plateau n'arrivait qu'à la fin, et l'on voyait
           les gardiens, les couronnes et les arbres surgir d'un coup sur un
           décor jusque-là nu. Désormais le Sanctuaire qui approche est le VRAI
           depuis la première image, et c'est celui qu'on QUITTE qu'on remplace
           par un souvenir cloné — pixel pour pixel, donc invisible.

           Le sens est aussi le bon : un lieu qu'on laisse derrière soi a le
           droit de se simplifier en s'éloignant ; un lieu qu'on découvre n'a
           pas le droit de se peupler sous nos yeux. */
        const souvenir = kaykitSouvenirDuPlateau(depart?.groupe ? [depart.groupe] : []);
        if (!souvenir) return false;
        souvenir.position.set(-dx, 0, -dz);
        /* Le gardien part avec son monde ; puis les originaux — dalles de la
           passerelle comprises — sont démontés. Le souvenir en porte déjà le
           clone au même endroit : rien ne disparaît à l'écran. */
        if (depart?.visual) kaykitEmmenerVisuel(souvenir, depart.visual, { x: -dx, y: 0, z: -dz });
        if (depart?.fin) depart.fin();

        puzzleStart(index, { muet: true });
        /* Le souvenir se tient à `-d` du repère, et le repère part de `+d` :
           l'ancien plateau reste donc EXACTEMENT là où il était, tandis que le
           nouveau, à l'origine locale, se trouve encore loin devant. */
        kaykitDecalerArchipel(dx, 0, dz);

        /* Le cadrage du Sanctuaire suivant est visé sur toute la durée du
           voyage plutôt qu'imposé d'un coup à l'arrivée. C'est ce qui
           supprime le recul brusque qui trahissait l'échange : à l'arrivée la
           caméra est déjà en place, et plus rien ne bouge.

           puzzleStart vient d'armer ses rappels de cadrage à 350, 700, 1100,
           1600 et 2400 ms ; on les désarme, sinon ils écraseraient ce
           mouvement lent (voir puzzleArrivee pour le détail de cette course). */
        PUZZLE.lastFrame = null;
        try {
          if (typeof kaykitFollowCell === "function") {
            const [fr, fc] = puzzleFocusCell(def);
            /* VISER LA DISTANCE JUSTE, pas celle où l'on se trouve. Un cadrage
               cinématique part de la distance courante ; c'était en réalité le
               recadrage au redimensionnement qui donnait ensuite au plateau son
               échelle correcte. Maintenant qu'il ne peut plus interrompre le
               voyage, c'est au voyage de viser juste — sinon on arriverait
               proprement, mais trop près, avec une partie du plateau hors
               champ. distance = base - zoomBoost, d'où le calcul. */
            let ecart = def.zoom || 0;
            try {
              const juste = kaykitFitDistance(kaykit3D.camera.aspect, kaykit3D.viewMode);
              if (Number.isFinite(juste)) ecart = kaykit3D.zoomDistance - juste + (def.zoom || 0);
            } catch (_) { }
            kaykitFollowCell(fr, fc, {
              duration: PUZZLE_GLISSEMENT.duree, force: true,
              cinematique: true, zoomBoost: ecart,
              /* Le voyage POSSÈDE la caméra jusqu'à son terme. Sans cette
                 protection, le montage du plateau suivant appelle
                 resizeKayKit3D(true), qui recadrait en 360 ms et coupait le
                 plan à un demi-seconde de son départ. */
              priorite: 4, maintien: PUZZLE_GLISSEMENT.duree + 400
            });
          }
        } catch (_) { }

        const depuis = performance.now();
        let actif = true;
        const animer = () => {
          if (!actif) return;
          const t = Math.min(1, (performance.now() - depuis) / PUZZLE_GLISSEMENT.duree);
          const e = t * t * (3 - 2 * t);
          // Le repère revient de `+d` à zéro : le nouveau Sanctuaire arrive.
          kaykitDecalerArchipel(dx * (1 - e), 0, dz * (1 - e));
          // Le souvenir garde sa place dans le repère et s'enfonce seul.
          souvenir.position.set(-dx, -chute * e, -dz);
          if (t < 1) requestAnimationFrame(animer);
        };
        requestAnimationFrame(animer);

        await attendre(PUZZLE_GLISSEMENT.duree);

        actif = false;
        kaykitDecalerArchipel(0, 0, 0);
        kaykitRetirerSouvenir(souvenir);
        return true;
      }

      /* L'ARRIVÉE. Le pendant du départ, et ce qui manquait le plus : on ne se
         RÉVEILLAIT pas devant le nouveau plateau, on y apparaissait. La caméra
         est donc posée en retrait, dans l'axe d'où l'on vient, puis glisse
         jusqu'au cadrage de jeu pendant que le rideau se lève. Le joueur
         reprend la main sur un mouvement qui s'achève, pas sur une image qui
         surgit.

         Deux précautions, toutes deux apprises en le regardant tourner :

         • puzzleStart réimpose son cadrage à 350, 700, 1100, 1600 et 2400 ms.
           Ces rappels écraseraient le glissement. On les désarme en effaçant
           PUZZLE.lastFrame, que puzzleFrame teste avant chaque rappel — et
           c'est sans risque ici : la course qu'ils protègent est celle contre
           camera-start-face-auto-v1.js, qui ne s'arme qu'au passage de
           gameScreen de caché à visible, donc jamais entre deux Sanctuaires.

         • La distance de jeu est RELEVÉE avant le recul, et le glissement la
           vise explicitement. Un cadrage cinématique part de la distance où
           l'on est : viser « zoomBoost 0 » après un recul aurait figé la
           caméra sur la distance du recul. */
      function puzzleArrivee(def, dir) {
        const [fr, fc] = puzzleFocusCell(def);
        const zoom = def.zoom || 0;
        PUZZLE.lastFrame = null;

        let distanceJeu = null;
        try { distanceJeu = kaykit3D?.zoomDistance ?? null; } catch (_) { }

        const recul = 3;
        try {
          if (typeof kaykitFollowCell === "function") {
            /* `dir` pointait vers l'AVANT au moment du départ : l'arrière du
               nouveau plateau se trouve donc à -dir. */
            kaykitFollowCell(fr - dir[0] * recul, fc - dir[1] * recul, {
              duration: 1, force: true, cinematique: true, zoomBoost: zoom - 3.4
            });
          }
        } catch (_) { }

        return function glisser(duree) {
          try {
            if (typeof kaykitFollowCell !== "function") return;
            const actuelle = kaykit3D?.zoomDistance;
            /* distance = base - zoomBoost, base = distance actuelle : viser
               `actuelle - distanceJeu` ramène exactement au cadrage de jeu,
               que la distance ait bougé pendant le recul ou non. */
            const retour = (Number.isFinite(actuelle) && Number.isFinite(distanceJeu))
              ? actuelle - distanceJeu
              : zoom;
            kaykitFollowCell(fr, fc, {
              duration: duree, force: true, cinematique: true, zoomBoost: retour
            });
          } catch (_) { }
        };
      }

      /* LE VOYAGE. Ce qui remplace un retour au menu entre deux Sanctuaires :
         on part dans le noir, l'archipel suivant se découvre dessous pendant
         que son nom se tient à l'écran, puis la main revient.

         Le fondu au noir n'est pas qu'une élégance : puzzleFrame ré-impose son
         cadrage à 350, 700, 1100, 1600 et 2400 ms pour gagner sa course contre
         camera-start-face-auto-v1.js. Toute la mise en place se fait donc
         derrière le noir, et l'on ne relève le rideau qu'une fois l'archipel
         posé — sinon le joueur verrait la caméra se battre avec elle-même. */
      async function puzzleVoyage(index) {
        const def = PUZZLES[index];
        if (!def || !PUZZLE.dom) { puzzleStart(index); return; }

        await puzzleSequence(async (dom, attendre) => {
          dom.layer.querySelectorAll(".pz-end").forEach(node => node.remove());

          const dir = puzzleDirectionDepart();

          /* VOIE DU MONDE QUI GLISSE. Caméra immobile pendant le départ du
             gardien : c'est l'archipel qui va bouger, et deux mouvements à la
             fois n'en laisseraient lire aucun. */
          const depart = await puzzleDepart(attendre, { camera: false });
          const glisse = await puzzleGlissement(index, def, attendre, dir, depart);
          if (!glisse && depart) depart.fin();
          if (glisse) {
            dom.lieu.innerHTML = `<span class="acte">${PUZZLE_ACTES[def.acte] || ""}</span>`
              + `<span class="nom">${def.title}</span>`;
            dom.lieu.classList.add("show");
            await attendre(2200);
            dom.lieu.classList.remove("show");
            await attendre(900);
            return;
          }

          /* VOIE AU NOIR. Repli quand le souvenir n'a pas pu être cloné : le
             gardien est déjà parti et démonté, on enchaîne sur le rideau. */
          dom.fade.classList.add("on");
          await attendre(760);

          puzzleStart(index, { muet: true });

          dom.lieu.innerHTML = `<span class="acte">${PUZZLE_ACTES[def.acte] || ""}</span>`
            + `<span class="nom">${def.title}</span>`;
          dom.lieu.classList.add("show");

          /* Le temps que le cadrage d'ouverture se pose une première fois. Le
             recul d'arrivée part de LUI : sans cette attente, on reculerait
             depuis un cadrage encore en train de bouger. */
          await attendre(980);
          const glisser = puzzleArrivee(def, dir);
          await attendre(140);

          /* Le rideau se lève sur une caméra DÉJÀ en mouvement : l'archipel se
             découvre pendant l'approche, il n'apparaît pas tout posé. */
          const approche = 2600;
          glisser(approche);
          dom.fade.classList.remove("on");
          await attendre(approche - 700);
          dom.lieu.classList.remove("show");
          await attendre(900);
        });

        // La phrase d'entrée, si ce Sanctuaire en porte une, vient seulement
        // après le nom du lieu : deux textes à la fois n'en font lire aucun.
        // Hors de la séquence précédente, qui n'en autorise qu'une à la fois.
        puzzleApprocheEtObjectif(def);
      }

      /* UNE seule ligne au réveil, jamais deux (charte narrative). Quand le
         Sanctuaire porte une « vérité », c'est elle qu'on lit — une phrase
         mythologique qui dit ce que le joueur vient de comprendre, jamais quelle
         mécanique il a employée. Les Sanctuaires ordinaires gardent leur ligne
         d'enseignement, plus discrète : onze des dix-sept n'ont pas de vérité,
         et c'est ce qui donne du poids aux six autres. */
      function puzzleShowEnd({ won }) {
        if (!PUZZLE.dom || PUZZLE.ended) return;
        PUZZLE.ended = true;
        clearInterval(PUZZLE.pollTimer);
        PUZZLE.pollTimer = null;
        if (state) state.inputLocked = true;

        const def = PUZZLE.def;
        const depense = puzzleCardsSpent();
        const etoiles = won ? puzzleStarsFor(def, depense) : 0;
        if (won) puzzleRecordSolved(def, depense, etoiles);

        /* AUCUNE PORTE ENTRE DEUX SANCTUAIRES. Une carte de victoire, un
           bouton « Continuer », un écran intermédiaire : autant de gestes
           demandés à quelqu'un qui vient justement de finir de réfléchir. La
           réussite se lit sur le plateau qui s'illumine — c'est le réveil — et
           le voyage part tout seul derrière. La progression, elle, est déjà
           enregistrée ci-dessus : rien n'est perdu à ne pas l'afficher. */
        if (won) {
          const resolu = PUZZLE.index;
          puzzleReveil(def).then(() => {
            /* Le joueur a pu quitter pendant le réveil, ou en relancer un
               autre : on ne l'emmène nulle part s'il n'est plus là. */
            if (!PUZZLE.active || PUZZLE.index !== resolu) return;
            if (PUZZLES[resolu + 1]) puzzleVoyage(resolu + 1);
            else puzzleBackToMenu();
          });
          return;
        }
        puzzleCarteDeFin(def);
      }

      /* L'ÉCHEC est le seul moment où une énigme doit dire quelque chose :
         il n'y a plus de quoi agir, et sans un mot le joueur resterait devant
         un plateau muet à chercher un coup qui n'existe plus. Une ligne et
         deux gestes, posés en bas de l'écran — jamais un panneau qui recouvre
         la position qu'on vient de perdre, et qu'on voudra relire. */
      function puzzleCarteDeFin(def) {
        if (!PUZZLE.dom) return;
        const panneau = document.createElement("div");
        panneau.className = "pz-end";
        panneau.innerHTML = `
          <p>${def.failLine || "Il ne reste plus de quoi agir."}</p>
          <div class="pz-end-actions">
            <button type="button" data-pz="again">↺ Recommencer</button>
            <button type="button" data-pz="back">← Les Voies</button>
          </div>`;
        PUZZLE.dom.layer.appendChild(panneau);
        panneau.querySelector('[data-pz="again"]').addEventListener("click", () => puzzleRestart());
        panneau.querySelector('[data-pz="back"]').addEventListener("click", () => puzzleBackToMenu());
      }

      /* ---------- Boucle d'observation ------------------------------------
         L'objectif est testé AVANT l'échec : une énigme résolue avec sa
         dernière carte est une réussite, pas une main vide. */
      function puzzleTick() {
        if (!PUZZLE.active || PUZZLE.ended || !state) return;
        if (!PUZZLE.def.placement) state.islandPlacedThisTurn = true;
        puzzleSyncOverlay();
        puzzleRefreshMarkers();
        puzzleRefreshSceaux();
        if (puzzleGoalReached()) { puzzleShowEnd({ won: true }); return; }
        // C'est au rival : on joue ses coups écrits, puis on rend la main.
        if (state.currentPlayer === 1 && !PUZZLE.replying && !state.turnTransitioning) {
          puzzlePlayRivalTurn();
          return;
        }
        if (puzzleFailed()) puzzleShowEnd({ won: false });
      }

      /* ---------- Le rival ---------------------------------------------
         Une énigme est un DUEL LOCAL : `players[1].isAI` vaut false, et le jeu
         rend simplement la main au joueur 2 en fin de tour. Il ne manque donc
         personne pour cliquer à sa place — c'est tout ce que fait ce bloc. La
         boucle de tour du jeu (endTurn / beginTurn / scoreCrownsAtTurnStart)
         n'est ni contournée ni réécrite.

         Les coups du rival sont écrits d'avance et affichés au joueur : une
         énigme se lit comme un problème d'échecs, sans surprise. Un coup devenu
         illégal — la case visée occupée entre-temps, par exemple — est SAUTÉ,
         jamais forcé : occuper la case avant lui est une parade légitime, et
         c'est même la solution courte de la douzième énigme. */
      function puzzleRivalStepLegal(step) {
        const char = characterById(PUZZLE.charsByKey[step.who]);
        if (!char) return null;
        if (step.a === "MOVE") {
          const chemin = shortestMovementPath(char, step.to[0], step.to[1], 99);
          if (!chemin) return null;
          return { type: "MOVE", charId: char.id, r: step.to[0], c: step.to[1], cost: chemin.cost ?? chemin.length };
        }
        if (step.a === "PUSH") {
          const dr = step.on[0] - char.r;
          const dc = step.on[1] - char.c;
          if (Math.abs(dr) + Math.abs(dc) !== 1) return null;
          return { type: "PUSH", pusherId: char.id, r: step.on[0], c: step.on[1], force: step.force };
        }
        return null;
      }

      async function puzzlePlayRivalTurn() {
        if (PUZZLE.replying || !PUZZLE.active) return;
        PUZZLE.replying = true;
        state.inputLocked = true;

        const script = PUZZLE.def.replies?.[PUZZLE.rivalTurn] || [];
        for (const step of script) {
          if (!PUZZLE.active) break;
          const action = puzzleRivalStepLegal(step);
          if (!action) continue;
          appliquerActionNoyau(action);
          tutoRender();
          await tutoWait(700);
        }
        PUZZLE.rivalTurn++;
        puzzleSyncOverlay();

        if (!PUZZLE.active) { PUZZLE.replying = false; return; }
        /* La pose reste neutralisée pour le rival aussi : sans ça endTurn(true)
           lui poserait une île automatique (voir createAutomaticIslandAndSpawn)
           et ferait apparaître un Gardien que l'énigme n'a jamais prévu. */
        if (!PUZZLE.def.placement) state.islandPlacedThisTurn = true;
        /* La pioche d'une énigme est écrite, pas cyclique : on vide la défausse
           avant que beginTurn() ne redistribue, sinon drawCards() la remélange
           et rend au joueur des cartes qu'il a déjà dépensées. */
        if (state.players?.[0]) state.players[0].discard.length = 0;
        try { await endTurn(true); } catch (_) { }
        if (!PUZZLE.def.placement && state) state.islandPlacedThisTurn = true;
        PUZZLE.replying = false;
        if (PUZZLE.active && state) state.inputLocked = false;
      }

      /* ---------- Garde-fous ---------------------------------------------
         Il n'en reste AUCUN. Les trois d'origine sont tombés un par un, chacun
         parce que sa raison d'être avait disparu.

         Échap et le clic droit étaient verrouillés parce qu'ils déclenchent
         l'annulation du dernier coup, laquelle cassait le décompte de cartes
         d'une énigme. Ce n'est plus vrai depuis que restoreUndoSnapshot
         recalcule PUZZLE.spent à chaque retour en arrière (voir plus haut) :
         l'annulation est devenue exacte, et l'interdire ne protégeait plus
         rien — elle privait seulement le joueur des deux gestes les plus
         naturels pour défaire un coup, dans le mode où l'on se trompe le plus.
         Échap referme aussi les fenêtres Règles et Son, donc les verrouiller
         rendait ces fenêtres impossibles à fermer au clavier.

         « T » était intercepté parce que la vue 2D ne savait pas cliquer une
         éjection par le bord du plateau. Elle le sait maintenant : elle dessine
         ces repères dans sa marge et les exécute par identifiant. */
      /* O comme Objectif. Le seul raccourci ajouté par les énigmes : il ne
         consomme pas la touche (pas de preventDefault) et laisse donc intacts
         tous ceux du jeu — flèches de rotation, caméra, Échap. */
      function puzzleKeyGuard(event) {
        if (!PUZZLE.active) return;
        if (event.key !== "o" && event.key !== "O") return;
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        const cible = event.target;
        if (cible && (cible.isContentEditable
          || /^(INPUT|TEXTAREA|SELECT)$/.test(cible.tagName || ""))) return;
        puzzleShowObjectif();
      }

      /* Le clic droit sec sur le canevas annule le dernier coup — c'est le
         geste du jeu, et une énigme n'a plus de raison de s'en priver. La
         fonction reste, vide, parce que le démontage la retire toujours des
         écouteurs : la supprimer obligerait à toucher trois autres endroits
         pour rien. */
      function puzzleRightClickGuard() { }

      /* ---------- Lancement d'une énigme ----------------------------------- */
      /* `replay` = le joueur RECOMMENCE (il perd l'étoile du sans-faute).
         `force`  = on contourne le verrou de progression (API de test, écran de
         fin). Les deux étaient confondus : lancer une énigme par
         ILYOS_PUZZLE.start() la comptait comme reprise et lui retirait ses
         étoiles avant même le premier coup. */
      /* `muet` coupe l'approche : l'oracle et le chercheur relancent des énigmes
         en boucle, et une phrase d'entrée qui capte les clics pendant trois
         secondes n'a aucun sens là. */
      /* `def` : une définition qui ne vit pas dans PUZZLES (le mode Boucles,
         boucles.js, monte ses sanctuaires sur ce moteur). L'index vaut alors -1
         et rien de la campagne des Voies ne la voit. */
      function puzzleStart(index, { replay = false, force = false, muet = false, def: defDonnee = null } = {}) {
        const def = defDonnee || PUZZLES[index];
        if (!def) return;
        if (!defDonnee && !force && !puzzleUnlocked(index)) return;

        puzzleCloseMenu();
        puzzleInjectStyle();
        puzzleBuildOverlay();

        const reprise = PUZZLE.active && PUZZLE.index === index;
        PUZZLE.restarted = replay ? true : (reprise ? PUZZLE.restarted : false);
        PUZZLE.index = index;
        PUZZLE.def = def;
        PUZZLE.ended = false;
        PUZZLE.active = true;
        PUZZLE.everStarted = true;

        // Efface un éventuel écran de fin resté du tour précédent.
        PUZZLE.dom.layer.querySelectorAll(".pz-end").forEach(node => node.remove());

        try { if (typeof stopTurnTimer === "function") stopTurnTimer(); } catch (_) { }
        try { if (typeof aiRunToken !== "undefined") aiRunToken++; } catch (_) { }
        try { if (PUZZLE.prevRenderMode === null) PUZZLE.prevRenderMode = boardRenderMode; } catch (_) { }
        try { boardRenderMode = "3d"; } catch (_) { }

        /* Deux énigmes de MÊME taille n'appellent pas setBoardSize, donc rien
           ne vide le cache des châteaux : le village de l'énigme précédente
           restait accroché à la scène, flottant dans le vide au-dessus du
           nouvel archipel. Se voyait en enchaînant « Sanctuaire suivant ». */
        try { clearKayKitVillages(); } catch (_) { }
        /* Le sol du sanctuaire aussi : une énigme n'en a jamais, mais celui de
           la partie précédente restait accroché à la scène. */
        try { clearKayKitCrownCross(); } catch (_) { }

        puzzleBuildState(def);

        try { applyVisualMode("alternative"); } catch (_) { }
        try { if (typeof applyBoardRenderMode === "function") applyBoardRenderMode("3d", { persist: false }); } catch (_) { }
        try { els.setupScreen.classList.add("hidden"); } catch (_) { }
        try { els.gameScreen.classList.remove("hidden"); } catch (_) { }
        try { if (typeof startAmbient === "function") startAmbient(); } catch (_) { }
        els.gameScreen && els.gameScreen.classList.add("puzzle-on");
        els.gameScreen && els.gameScreen.classList.toggle("puzzle-no-place", !def.placement);
        els.gameScreen && els.gameScreen.classList.toggle("puzzle-one-turn", !puzzleIsMultiTurn(def));
        document.body.classList.add("puzzle-mode");
        /* Lu par la seule règle qui vise un élément hors de #gameScreen : la
           bascule 2D, qui doit s'écarter de « Fin du tour ». */
        document.body.classList.toggle("puzzle-multi", puzzleIsMultiTurn(def));
        // Une session précédente a pu laisser la vue tactique allumée.
        try { window.ILYOS_PLATEAU_2D?.activer(false); } catch (_) { }

        window.addEventListener("keydown", puzzleKeyGuard, true);
        ["contextmenu", "pointerdown", "mousedown", "mouseup", "auxclick"].forEach(type =>
          window.addEventListener(type, puzzleRightClickGuard, true));

        /* La bande-son du Cabinet. Elle ne démarrait que sur
           `ilyos-puzzle-requested`, émis par le seul bouton PUZZLES du menu :
           toute autre façon d'ouvrir une énigme la laissait muette. `start` ne
           fait rien si elle tourne déjà, donc le chemin par le menu est
           inchangé et la piste n'est jamais reprise à zéro. */
        try { window.ILYOS_PUZZLE_MUSIC?.start?.(); } catch (_) { }

        tutoRender();
        puzzleSyncOverlay();
        puzzleShowObjectif(PUZZLE_OBJECTIF_DUREE.arrivee);
        const [fr, fc] = puzzleFocusCell(def);
        puzzleFrame(fr, fc, def.zoom || 0);

        clearInterval(PUZZLE.pollTimer);
        PUZZLE.pollTimer = setInterval(puzzleTick, 300);

        /* La phrase d'entrée à la PREMIÈRE venue seulement : la relire à chaque
           « Recommencer » deviendrait une taxe sur l'essai-erreur, qui est le
           mode de jeu normal d'une énigme. */
        if (!muet && !replay && !reprise) {
          /* L'ouverture précède le prologue : on arrive dans le monde, puis le
             monde parle. Les deux ne se chevauchent pas — puzzleSequence n'en
             autorise qu'une à la fois. */
          if (puzzleOuvertureDue(def)) {
            puzzleOuvertureVoies().then(() => puzzleApprocheEtObjectif(def));
          } else {
            puzzleApprocheEtObjectif(def);
          }
        }
      }

      function puzzleRestart() {
        if (PUZZLE.index < 0) return;
        puzzleStart(PUZZLE.index, { replay: true, force: true });
      }

      /* ---------- Sortie ---------------------------------------------------- */
      function puzzleTeardown() {
        PUZZLE.active = false;
        PUZZLE.ended = true;
        clearInterval(PUZZLE.pollTimer);
        PUZZLE.pollTimer = null;
        clearTimeout(PUZZLE.objectifTimer);
        PUZZLE.objectifTimer = null;
        window.removeEventListener("keydown", puzzleKeyGuard, true);
        ["contextmenu", "pointerdown", "mousedown", "mouseup", "auxclick"].forEach(type =>
          window.removeEventListener(type, puzzleRightClickGuard, true));
        puzzleClearMarkers();
        els.gameScreen && els.gameScreen.classList.remove("puzzle-on", "puzzle-no-place", "puzzle-one-turn");
        document.body.classList.remove("puzzle-mode", "puzzle-multi");
        if (PUZZLE.dom) { PUZZLE.dom.layer.remove(); PUZZLE.dom = null; }
        try { tutoUnlockCamera(); } catch (_) { }
        if (state) { state.puzzle = false; state.inputLocked = false; }
      }

      function puzzleBackToMenu() {
        puzzleTeardown();
        try { els.gameScreen.classList.add("hidden"); } catch (_) { }
        puzzleOpenMenu();
      }

      function puzzleQuitToHome() {
        const aJoue = PUZZLE.everStarted;
        puzzleCloseMenu();
        puzzleTeardown();
        /* Sortir de la seule liste n'a rien sali : l'iframe du menu est déjà
           là, sous l'écran de sélection, il suffit de le retirer. Après une
           énigme en revanche `state` porte un plateau taillé main, et seul un
           rechargement garantit une partie normale ensuite. */
        if (!aJoue) return;
        try {
          els.gameScreen.classList.add("hidden");
          els.setupScreen.classList.remove("hidden");
        } catch (_) { }
        try { location.reload(); } catch (_) { }
      }

      /* ---------- Écran de sélection ---------------------------------------- */
      function puzzleCloseMenu() {
        if (PUZZLE.menuDom) { PUZZLE.menuDom.remove(); PUZZLE.menuDom = null; }
        PUZZLE.menuOpen = false;
      }

      function puzzleOpenMenu() {
        puzzleInjectStyle();
        puzzleCloseMenu();
        const progress = puzzleLoadProgress();
        const resolus = PUZZLES.filter(def => progress[def.id]?.solved).length;

        const menu = document.createElement("div");
        menu.id = "puzzleMenu";
        const cartes = PUZZLES.map((def, index) => {
          const ouvert = puzzleUnlocked(index);
          const fiche = progress[def.id] || {};
          const etoiles = fiche.stars || 0;
          const signe = PUZZLE_PRINCIPES[def.principe];
          return `
            <button type="button" class="pz-card" data-index="${index}"${ouvert ? "" : " disabled"}>
              <div class="pz-num">${PUZZLE_ACTES[def.acte] || ""}</div>
              <div class="pz-name">${ouvert ? def.title : "Sanctuaire ignoré"}</div>
              <div class="pz-line">${ouvert
                ? (fiche.solved ? "Sanctuaire éveillé" : "Sanctuaire dormant")
                : "La Voie ne mène pas encore jusqu'ici."}</div>
              <div class="pz-foot">
                <span class="stars">${ouvert ? "★".repeat(etoiles) + "☆".repeat(3 - etoiles) : "🔒"}</span>
                <span class="pz-signe" title="${signe ? signe.nom : ""}">${ouvert && signe ? signe.signe : ""}</span>
              </div>
            </button>`;
        }).join("");

        menu.innerHTML = `
          <h1>LES VOIES D'ILYOS</h1>
          <div class="pz-sub">${resolus} / ${PUZZLES.length} Sanctuaires éveillés — réveillez les Sanctuaires oubliés.</div>
          <div class="pz-grid">${cartes}</div>
          <button type="button" class="pz-back">← Retour au menu</button>`;
        document.body.appendChild(menu);
        menu.querySelectorAll(".pz-card").forEach(carte => {
          carte.addEventListener("click", () => {
            if (carte.hasAttribute("disabled")) return;
            puzzleStart(Number(carte.dataset.index));
          });
        });
        menu.querySelector(".pz-back").addEventListener("click", () => puzzleQuitToHome());
        PUZZLE.menuDom = menu;
        PUZZLE.menuOpen = true;
      }

      /* ---------- Vérification des solutions de référence --------------------
         Chaque définition porte sa solution optimale. Ce n'est pas de la
         documentation : c'est l'oracle de test. `_verify(i)` la rejoue sur un
         plateau neuf et rend le verdict, en refusant toute action qu'un joueur
         ne pourrait pas produire lui-même :
         - un déplacement doit exister au sens de shortestMovementPath ;
         - une force de poussée ne peut dépasser les cartes PUSH disponibles,
           exactement comme le plafond `maxForce` de computePushOptionsForTarget.

         Sans ces deux gardes, l'oracle validerait des solutions injouables. */
      function puzzleResolveAction(step) {
        const charId = step.who ? PUZZLE.charsByKey[step.who] : null;
        if (step.a === "MOVE") {
          const char = characterById(charId);
          if (!char) return { error: `gardien ${step.who} introuvable` };
          const budget = availableActionCount("MOVE");
          const chemin = shortestMovementPath(char, step.to[0], step.to[1], budget);
          if (!chemin) return { error: `déplacement impossible vers ${step.to} (budget ${budget})` };
          const cout = chemin.cost ?? chemin.length;
          return { action: { type: "MOVE", charId, r: step.to[0], c: step.to[1], cost: cout }, cout };
        }
        if (step.a === "PUSH") {
          const budget = availableActionCount("PUSH");
          if (step.force > budget) return { error: `force ${step.force} > ${budget} cartes PUSH` };
          return {
            action: { type: "PUSH", pusherId: charId, r: step.on[0], c: step.on[1], force: step.force },
            cout: step.force
          };
        }
        /* Transmission et dépôt sont GRATUITS : ni l'un ni l'autre ne passe
           par consumeSelectedActionCore (voir la phase DROP_TREASURE dans
           ui.js). L'oracle les rejoue avec les fonctions du jeu, sans coût,
           pour que la solution de référence décrive vraiment ce que le joueur
           fera à la souris. */
        if (step.a === "TRANSFER") {
          const source = characterById(charId);
          const cible = characterById(PUZZLE.charsByKey[step.to]);
          if (!source || !cible) return { error: `transmission : gardien introuvable` };
          if (Math.abs(source.r - cible.r) + Math.abs(source.c - cible.c) !== 1) {
            return { error: "transmission : gardiens non adjacents" };
          }
          const couronne = artifactCarriedBy(source.id);
          if (!couronne) return { error: `${step.who} ne porte aucune couronne` };
          if (!giveArtifactToCharacter(couronne, cible)) {
            return { error: `${step.to} porte déjà une couronne` };
          }
          return { action: null, cout: 0 };
        }
        /* Ramassage d'une couronne au sol par un Gardien ADJACENT : gratuit
           lui aussi (phase PICKUP_CROWN d'ui.js). C'est le geste qui manquait
           au vocabulaire, et dont l'oubli a faussé plusieurs `par`. */
        if (step.a === "PICKUP") {
          const char = characterById(charId);
          if (!char) return { error: "ramassage : gardien introuvable" };
          const [cr, cc] = step.on;
          if (Math.abs(char.r - cr) + Math.abs(char.c - cc) > 1) {
            return { error: "ramassage : couronne non adjacente" };
          }
          const couronne = looseArtifactAt(cr, cc);
          if (!couronne) return { error: `aucune couronne au sol en ${step.on}` };
          if (!giveArtifactToCharacter(couronne, char)) {
            return { error: `${step.who} porte déjà une couronne` };
          }
          return { action: null, cout: 0 };
        }
        if (step.a === "DROP") {
          const source = characterById(charId);
          if (!source) return { error: "dépôt : gardien introuvable" };
          const couronne = artifactCarriedBy(source.id);
          if (!couronne) return { error: `${step.who} ne porte aucune couronne` };
          const [dr, dc] = step.on;
          if (Math.abs(source.r - dr) + Math.abs(source.c - dc) !== 1) {
            return { error: "dépôt : case non adjacente" };
          }
          if (!isLand(dr, dc) || characterAt(dr, dc) || looseArtifactAt(dr, dc)) {
            return { error: `dépôt impossible sur ${step.on}` };
          }
          couronne.carrierId = null;
          couronne.r = dr;
          couronne.c = dc;
          return { action: null, cout: 0 };
        }
        /* Pose d'île avec invocation : `cells` absolues, `spawn` la case où le
           Gardien apparaît, `key` le nom sous lequel les coups suivants le
           désignent. Le coût est celui du jeu (payerIle) : deux cartes si la
           pose est payante, rien sinon. */
        if (step.a === "POSE") {
          if (state.islandPlacedThisTurn) return { error: "une seule île par tour" };
          if (shapeLimitReached(step.forme)) return { error: `forme ${step.forme} non disponible` };
          if (!step.cells.every(([r, c]) => inside(r, c) && !isLand(r, c))) {
            return { error: `pose impossible en ${JSON.stringify(step.cells)}` };
          }
          if (!peutPayerIle(state.players[0])) return { error: "pas de quoi payer l'île" };
          return {
            action: { type: "POSE", shapeKey: step.forme, cells: step.cells, owner: 0, spawn: step.spawn },
            cout: ilesPayantes() ? COUT_ILE_PAYANTE : 0,
            nouveau: step.key || null,
            /* `ile` : le nom sous lequel les coups suivants désignent l'île
               posée (une rotation de l'île qu'on vient de poser). */
            nouvelleIle: step.ile || null
          };
        }
        if (step.a === "MAGIC") {
          const islandId = PUZZLE.islandsByKey[step.island];
          if (islandId == null) return { error: `île ${step.island} introuvable` };
          if (availableActionCount("MAGIC") < 1) return { error: "aucune carte MAGIE" };
          return {
            action: {
              type: "MAGIC", islandId, pivot: step.pivot,
              direction: step.direction ?? 1, turns: step.turns ?? 2,
              /* « mur » : le mur seul ; « deux » : l'île et ses murs. */
              ...(step.mode ? { mode: step.mode } : {})
            },
            cout: 1
          };
        }
        /* Poussée d'un mur : `mur` est sa key, `force` le nombre de crans. */
        if (step.a === "POUSSER_MUR") {
          const budget = availableActionCount("PUSH");
          if (step.force > budget) return { error: `force ${step.force} > ${budget} cartes PUSH` };
          if (!murParId(step.mur)) return { error: `mur ${step.mur} introuvable` };
          return {
            action: { type: "POUSSER_MUR", murId: step.mur, pusherId: charId, force: step.force },
            cout: step.force
          };
        }
        return { error: `action inconnue ${step.a}` };
      }

      function puzzleVerify(index) {
        const def = PUZZLES[index];
        if (!def) return { id: null, ok: false, raison: "énigme inexistante" };
        if (!Array.isArray(def.solution) || !def.solution.length) {
          return { id: def.id, ok: false, raison: "aucune solution de référence" };
        }

        const etatReel = state;
        const actifAvant = PUZZLE.active;
        const defAvant = PUZZLE.def;
        try {
          PUZZLE.active = true;
          PUZZLE.def = def;
          puzzleBuildState(def);

          const journal = [];
          for (let i = 0; i < def.solution.length; i++) {
            const resolu = puzzleResolveAction(def.solution[i]);
            if (resolu.error) {
              return { id: def.id, ok: false, raison: `coup ${i + 1} : ${resolu.error}`, journal };
            }
            if (resolu.action) {
              const resultat = appliquerActionNoyau(resolu.action);
              if (!resultat) {
                return { id: def.id, ok: false, raison: `coup ${i + 1} refusé par le noyau (${resolu.action.type})`, journal };
              }
              if (resolu.nouveau && resultat.gardienId) PUZZLE.charsByKey[resolu.nouveau] = resultat.gardienId;
              if (resolu.nouvelleIle && resultat.ileId != null) PUZZLE.islandsByKey[resolu.nouvelleIle] = resultat.ileId;
            }
            journal.push(`${resolu.action ? resolu.action.type : def.solution[i].a} ${resolu.cout}`);
          }

          const depense = puzzleCardsSpent();
          const atteint = puzzleGoalReached();
          return {
            id: def.id,
            ok: atteint && (!def.par || depense === def.par),
            atteint,
            depense,
            par: def.par ?? null,
            restant: puzzleCardsLeft(),
            journal,
            raison: atteint
              ? (def.par && depense !== def.par ? `objectif atteint mais ${depense} cartes au lieu de ${def.par}` : "")
              : "objectif non atteint"
          };
        } catch (error) {
          return { id: def.id, ok: false, raison: `exception : ${error && error.message}` };
        } finally {
          PUZZLE.active = actifAvant;
          PUZZLE.def = defAvant;
          state = etatReel;
        }
      }

      /* Une énigme multi-tours ne PEUT pas être vérifiée à côté du jeu : sa
         correction dépend de la vraie boucle de tour — la défausse qui devient
         réserve, la pioche des cinq cartes suivantes, le point accordé par
         scoreCrownsAtTurnStart, la riposte du rival. On la joue donc pour de
         bon, sur le vrai plateau, et on regarde le résultat.

         `solution` prend ici une liste par TOUR : [[coups du tour 1], [tour 2]].
         Chaque tour est suivi d'une vraie fin de tour, la dernière comprise —
         sans quoi le point ne serait jamais accordé. */
      /* `keep` laisse l'énigme EN PLACE au lieu de la démonter : le sondage
         de victoire la voit alors gagnée et joue le réveil, ce qu'un test
         visuel ne peut obtenir autrement qu'en rejouant tout à la souris. */
      async function puzzleVerifyLive(index, { keep = false } = {}) {
        const def = PUZZLES[index];
        const tours = def.solution || [];
        puzzleStart(index, { force: true, muet: true });
        await tutoWait(350);

        const journal = [];
        for (let t = 0; t < tours.length; t++) {
          for (let i = 0; i < tours[t].length; i++) {
            const resolu = puzzleResolveAction(tours[t][i]);
            if (resolu.error) {
              return { id: def.id, ok: false, raison: `T${t + 1} coup ${i + 1} : ${resolu.error}`, journal };
            }
            const resultat = resolu.action ? appliquerActionNoyau(resolu.action) : null;
            if (resolu.action && !resultat) {
              return { id: def.id, ok: false, raison: `T${t + 1} coup ${i + 1} refusé par le noyau`, journal };
            }
            if (resolu.nouveau && resultat?.gardienId) PUZZLE.charsByKey[resolu.nouveau] = resultat.gardienId;
            if (resolu.nouvelleIle && resultat?.ileId != null) PUZZLE.islandsByKey[resolu.nouvelleIle] = resultat.ileId;
            journal.push(`T${t + 1} ${resolu.action ? resolu.action.type : tours[t][i].a} ${resolu.cout}`);
            tutoRender();
          }

          if (puzzleGoalReached()) break;
          state.islandPlacedThisTurn = true;
          try { await endTurn(true); } catch (_) { }
          // Le tick joue la riposte puis rend la main : on attend ce retour.
          const limite = Date.now() + 12000;
          while (Date.now() < limite
            && !(state.currentPlayer === 0 && !PUZZLE.replying && !state.turnTransitioning)) {
            await tutoWait(80);
          }
          if (puzzleGoalReached()) break;
        }

        const atteint = puzzleGoalReached();
        const depense = puzzleCardsSpent();
        const conforme = atteint && (!def.par || depense === def.par);
        const rapport = {
          id: def.id, ok: conforme, atteint, depense, par: def.par ?? null,
          restant: puzzleCardsLeft(), journal,
          raison: atteint
            ? (def.par && depense !== def.par ? `objectif atteint mais ${depense} cartes au lieu de ${def.par}` : "")
            : "objectif non atteint"
        };
        if (!keep) puzzleTeardown();
        return rapport;
      }

      /* Les énigmes d'un seul tour passent par l'oracle détaché, instantané et
         sans effet de bord ; les multi-tours sont réellement jouées. */
      async function puzzleVerifyAll() {
        const resultats = [];
        for (let index = 0; index < PUZZLES.length; index++) {
          /* Une énigme `wip` est jouable mais n'a pas encore de solution de
             référence vérifiée : la passer à l'oracle ne dirait rien d'utile.
             Le marqueur rend l'inachèvement visible dans le code plutôt que de
             le cacher derrière un `par` inventé. */
          if (PUZZLES[index].wip) continue;
          resultats.push(puzzleIsMultiTurn(PUZZLES[index])
            ? await puzzleVerifyLive(index)
            : puzzleVerify(index));
        }
        return resultats;
      }

      /* ---------- Chercheur de raccourcis --------------------------------
         Une solution de référence qui marche ne prouve RIEN sur son coût : elle
         dit qu'un chemin existe, pas qu'il est le moins cher. Quatre `par`
         annoncés se sont révélés faux en jeu, tous pour la même raison — un
         geste GRATUIT oublié : un Gardien voisin d'une couronne au sol la
         ramasse sans dépenser de carte (voir la phase PICKUP_CROWN d'ui.js).

         Ce chercheur explore l'espace des coups par coût croissant et s'arrête
         au premier chemin qui atteint l'objectif. Il n'écrit aucune règle : il
         énumère les coups avec les fonctions du jeu — movementRange pour les
         déplacements, collectUnifiedPushOptions pour les poussées,
         calculateIslandRotationAroundPivot pour les rotations — et les applique
         par appliquerActionNoyau.

         RELAXATION ASSUMÉE : la recherche donne toutes les cartes de la pioche
         d'emblée et ne termine jamais de tour. Sur une énigme d'un seul tour
         c'est exact ; sur une énigme multi-tours cela rend une BORNE
         INFÉRIEURE, qu'il faut confronter au découpage des tours. Un optimum
         trouvé sous cette borne est donc toujours un vrai problème ; l'inverse
         demande vérification. */
      const PUZZLE_SEARCH_MAX_NODES = 60000;

      function puzzleSearchActions() {
        const actions = [];
        const aMoi = char => char && char.player === 0;

        /* Gratuits d'abord : ramassage, transmission, dépôt. Ils ne coûtent
           aucune carte et sont précisément ce que les `par` ignoraient. */
        activeArtifacts().filter(a => a.carrierId === null && Number.isFinite(a.r)).forEach(couronne => {
          orthogonalNeighbors(couronne.r, couronne.c).forEach(([r, c]) => {
            const voisin = characterAt(r, c);
            if (aMoi(voisin) && !artifactCarriedBy(voisin.id)) {
              actions.push({ a: "PICKUP", charId: voisin.id, crownId: couronne.id, cout: 0 });
            }
          });
        });

        (state.characters || []).filter(aMoi).forEach(porteur => {
          const couronne = artifactCarriedBy(porteur.id);
          if (!couronne) return;
          orthogonalNeighbors(porteur.r, porteur.c).forEach(([r, c]) => {
            const voisin = characterAt(r, c);
            if (aMoi(voisin) && !artifactCarriedBy(voisin.id)) {
              actions.push({ a: "TRANSFER", fromId: porteur.id, toId: voisin.id, cout: 0 });
            } else if (!voisin && isLand(r, c) && !looseArtifactAt(r, c)) {
              actions.push({ a: "DROP", charId: porteur.id, r, c, cout: 0 });
            }
          });
        });

        const budgetMove = availableActionCount("MOVE");
        if (budgetMove > 0) {
          (state.characters || []).filter(aMoi).forEach(char => {
            const portee = movementRange(char, budgetMove);
            portee.forEach(cle => {
              const [r, c] = cle.split(",").map(Number);
              const cout = portee.costs?.get(cle);
              if (Number.isFinite(cout) && cout > 0) {
                actions.push({ a: "MOVE", charId: char.id, r, c, cout });
              }
            });
          });
        }

        if (availableActionCount("PUSH") > 0) {
          collectUnifiedPushOptions().forEach(option => {
            const cible = option.targetType === "crown"
              ? artifactById(option.targetId)
              : characterById(option.targetId);
            if (!cible) return;
            actions.push({
              a: "PUSH", pusherId: option.pusherId,
              r: cible.r, c: cible.c, force: option.force, cout: option.force
            });
          });
        }

        /* Pose d'île : toutes les orientations des formes autorisées, toutes
           les places libres, et chaque case d'invocation. Énorme, mais une
           seule fois par tour — la recherche cesse de l'énumérer dès la pose. */
        const formes = puzzleFormesAutorisees();
        if (formes && !state.islandPlacedThisTurn && peutPayerIle(state.players[0])) {
          Object.keys(formes).filter(forme => !shapeLimitReached(forme)).forEach(forme => {
            puzzleOrientations(forme).forEach(rel => {
              for (let r = 0; r < GRID; r++) {
                for (let c = 0; c < GRID; c++) {
                  const cells = rel.map(([dr, dc]) => [r + dr, c + dc]);
                  if (!cells.every(([a, b]) => inside(a, b) && !isLand(a, b))) continue;
                  cells.forEach(spawn => actions.push({
                    a: "POSE", forme, cells, spawn, cout: ilesPayantes() ? COUT_ILE_PAYANTE : 0
                  }));
                }
              }
            });
          });
        }

        if (availableActionCount("MAGIC") > 0) {
          (state.islands || []).forEach(ile => {
            ile.cells.forEach(([pr, pc]) => {
              [[1, 1], [-1, 1], [1, 2]].forEach(([direction, turns]) => {
                const rotation = calculateIslandRotationAroundPivot(ile, pr, pc, direction, turns);
                if (rotation?.valid) {
                  actions.push({
                    a: "MAGIC", islandId: ile.id, pivot: [pr, pc],
                    direction, turns, cout: 1
                  });
                }
              });
            });
            /* Une île qui porte un mur : tourner le mur seul, ou l'île et
               ses murs ensemble. Le mur seul ne dépend que de l'extrémité
               choisie : un coup par position d'arrivée. */
            if (mursActifs() && mursPortesParIle(ile).length) {
              const vusMur = new Set();
              ile.cells.forEach(([pr, pc]) => {
                [1, 2, 3].forEach(steps => {
                  ["mur", "deux"].forEach(mode => {
                    const plan = planMagieMurs(ile, [pr, pc], steps, mode);
                    if (!plan?.valid) return;
                    if (mode === "mur") {
                      const cle = JSON.stringify(plan.murs.map(x => x.apres));
                      if (vusMur.has(cle)) return;
                      vusMur.add(cle);
                    }
                    const { direction, turns } = murCrans(steps);
                    actions.push({ a: "MAGIC", islandId: ile.id, pivot: [pr, pc], direction, turns, mode, cout: 1 });
                  });
                });
              });
            }
          });
        }

        if (mursActifs() && availableActionCount("PUSH") > 0) {
          (state.characters || []).filter(aMoi).forEach(char => {
            optionsPousseeMur(char, availableActionCount("PUSH")).forEach(option => {
              actions.push({ a: "POUSSER_MUR", charId: char.id, murId: option.murId, force: option.force, cout: option.force });
            });
          });
        }

        return actions;
      }

      /* Les orientations distinctes d'une forme : quatre quarts de tour, plus
         le miroir pour les formes qui se retournent. */
      function puzzleOrientations(forme) {
        const base = SHAPES[forme]?.cells || [];
        const vues = new Map();
        const variantes = SHAPES[forme]?.flippable ? [base, base.map(([r, c]) => [r, -c])] : [base];
        variantes.forEach(cellules => {
          let courant = cellules.map(([r, c]) => [r, c]);
          for (let k = 0; k < 4; k++) {
            courant = courant.map(([r, c]) => [c, -r]);
            const mr = Math.min(...courant.map(x => x[0]));
            const mc = Math.min(...courant.map(x => x[1]));
            const norme = courant.map(([r, c]) => [r - mr, c - mc]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
            vues.set(JSON.stringify(norme), norme);
          }
        });
        return [...vues.values()];
      }

      function puzzleSearchApply(action) {
        if (action.a === "POSE") {
          return !!appliquerActionNoyau({
            type: "POSE", shapeKey: action.forme, cells: action.cells, owner: 0, spawn: action.spawn
          });
        }
        if (action.a === "PICKUP") {
          const char = characterById(action.charId);
          const couronne = artifactById(action.crownId);
          return !!(char && couronne && giveArtifactToCharacter(couronne, char));
        }
        if (action.a === "TRANSFER") {
          const source = characterById(action.fromId);
          const cible = characterById(action.toId);
          const couronne = source ? artifactCarriedBy(source.id) : null;
          return !!(cible && couronne && giveArtifactToCharacter(couronne, cible));
        }
        if (action.a === "DROP") {
          const char = characterById(action.charId);
          const couronne = char ? artifactCarriedBy(char.id) : null;
          if (!couronne) return false;
          couronne.carrierId = null;
          couronne.r = action.r;
          couronne.c = action.c;
          return true;
        }
        /* Les coups de recherche portent `a:` (vocabulaire des définitions) ;
           le noyau attend `type:`. Sans cette traduction, appliquerActionNoyau
           tombait sur son `default` et rejetait TOUT en silence — la recherche
           n'explorait qu'un seul nœud. */
        if (action.a === "MOVE") {
          return !!appliquerActionNoyau({
            type: "MOVE", charId: action.charId, r: action.r, c: action.c, cost: action.cout
          });
        }
        if (action.a === "PUSH") {
          return !!appliquerActionNoyau({
            type: "PUSH", pusherId: action.pusherId, r: action.r, c: action.c, force: action.force
          });
        }
        if (action.a === "MAGIC") {
          return !!appliquerActionNoyau({
            type: "MAGIC", islandId: action.islandId, pivot: action.pivot,
            direction: action.direction, turns: action.turns,
            ...(action.mode ? { mode: action.mode } : {})
          });
        }
        if (action.a === "POUSSER_MUR") {
          return !!appliquerActionNoyau({
            type: "POUSSER_MUR", murId: action.murId, pusherId: action.charId, force: action.force
          });
        }
        return false;
      }

      /* Toutes les cartes en main d'emblée : c'est la relaxation décrite plus
         haut, seule façon d'explorer sans simuler les fins de tour. */
      /* `serie` FIGE l'identité des Gardiens. puzzleBuildState numérote chaque
         montage (pz1-100, pz2-100…) pour que le rendu ne confonde pas deux
         énigmes ; mais le chercheur reconstruit le plateau à CHAQUE nœud et
         rejoue des coups qui désignent les Gardiens par leur identifiant. Sans
         ce gel, chaque reconstruction changeait les noms, tout rejeu au-delà
         du premier coup échouait en silence, et la recherche concluait
         « aucune solution » après une seule couche — y compris sur des
         énigmes dont la solution de référence passe. */
      function puzzleSearchBuild(def, serie = null) {
        if (Number.isFinite(serie)) PUZZLE.serie = serie - 1;
        puzzleBuildState(def);
        const joueur = state.players[0];
        (joueur.deck || []).forEach(carte => joueur.hand.push({ ...carte, used: false }));
        joueur.deck = [];
      }

      function puzzleSearchReplay(def, chemin, serie = null) {
        puzzleSearchBuild(def, serie);
        for (const action of chemin) {
          if (!puzzleSearchApply(action)) return false;
        }
        return true;
      }

      /* Le chemin trouvé, réécrit dans le vocabulaire des définitions
         (`solution`), pour le coller tel quel dans une énigme. */
      function puzzleSearchEtapes(def, chemin, serie = null) {
        try {
          puzzleSearchBuild(def, serie);
          const cleGardien = id => Object.keys(PUZZLE.charsByKey).find(k => PUZZLE.charsByKey[k] === id) || id;
          const cleIle = id => Object.keys(PUZZLE.islandsByKey).find(k => PUZZLE.islandsByKey[k] === id) || id;
          const etapes = [];
          for (const action of chemin) {
            let etape = null;
            if (action.a === "MOVE") etape = { a: "MOVE", who: cleGardien(action.charId), to: [action.r, action.c] };
            else if (action.a === "PUSH") etape = { a: "PUSH", who: cleGardien(action.pusherId), on: [action.r, action.c], force: action.force };
            else if (action.a === "MAGIC") etape = { a: "MAGIC", island: cleIle(action.islandId), pivot: action.pivot, turns: action.turns, direction: action.direction, ...(action.mode ? { mode: action.mode } : {}) };
            else if (action.a === "POUSSER_MUR") etape = { a: "POUSSER_MUR", who: cleGardien(action.charId), mur: action.murId, force: action.force };
            else if (action.a === "PICKUP") { const c = artifactById(action.crownId); etape = { a: "PICKUP", who: cleGardien(action.charId), on: [c.r, c.c] }; }
            else if (action.a === "TRANSFER") etape = { a: "TRANSFER", who: cleGardien(action.fromId), to: cleGardien(action.toId) };
            else if (action.a === "DROP") etape = { a: "DROP", who: cleGardien(action.charId), on: [action.r, action.c] };
            else return null;
            etapes.push(etape);
            if (!puzzleSearchApply(action)) return null;
          }
          return etapes;
        } catch (_) { return null; }
      }

      function puzzleSearchLabel(action) {
        if (action.a === "MOVE") return `MOVE ${action.charId}->${action.r},${action.c} (${action.cout})`;
        if (action.a === "PUSH") return `PUSH ${action.pusherId} sur ${action.r},${action.c} f${action.force}`;
        if (action.a === "MAGIC") return `MAGIC île${action.islandId} pivot ${action.pivot} t${action.turns}d${action.direction}${action.mode ? " " + action.mode : ""}`;
        if (action.a === "POUSSER_MUR") return `POUSSER_MUR ${action.charId} mur ${action.murId} f${action.force}`;
        if (action.a === "PICKUP") return `PICKUP ${action.charId}`;
        if (action.a === "TRANSFER") return `TRANSFER ${action.fromId}->${action.toId}`;
        if (action.a === "DROP") return `DROP ${action.charId} en ${action.r},${action.c}`;
        if (action.a === "POSE") return `POSE ${action.forme} ${JSON.stringify(action.cells)} gardien ${action.spawn}`;
        return action.a;
      }

      /* Recherche par coût croissant (files par coût : les coûts sont de petits
         entiers, une file à seaux suffit et évite tout tri). */
      /* `noeudsMax` : certaines énigmes ne se tranchent pas sous le plafond de
         nœuds par défaut, et un barème non prouvé est un barème que le joueur
         finira par battre. */
      function puzzleSolve(index, plafond = null, secondesMax = 60, noeudsMax = null) {
        const def = PUZZLES[index];
        if (!def) return { id: null, error: "énigme inexistante" };

        const etatReel = state;
        const actifAvant = PUZZLE.active;
        const defAvant = PUZZLE.def;
        const depart = Date.now();
        const finAu = depart + secondesMax * 1000;
        /* Présentation COUPÉE pendant toute la recherche, comme pour les
           simulations du planner (withSimulatedState) : sans ce drapeau,
           chaque coup essayé déclenchait sons, effets et synchronisation 3D,
           et une poussée coûtait six millisecondes au lieu d'une fraction.
           La recherche plafonnait alors à quelques nœuds par seconde. */
        const simulationAvant = ilyosSimulationActive;
        try {
          ilyosSimulationActive = true;
          PUZZLE.active = true;
          PUZZLE.def = def;

          const budget = puzzleDeckList(def.deck).length || puzzleHandList(def.hand).length;
          const coutMax = Number.isFinite(plafond) ? plafond : budget;
          const seaux = [];
          const vus = new Set();
          const pousser = (cout, chemin) => {
            if (cout > coutMax) return;
            (seaux[cout] ||= []).push(chemin);
          };

          /* L'objectif `scored` attend le point accordé par
             scoreCrownsAtTurnStart, donc un changement de tour — que la
             recherche ne simule jamais. On lui substitue l'état DEPUIS LEQUEL
             ce point sera accordé, c'est-à-dire exactement l'éligibilité que
             cette fonction teste : porteur vivant sur une case de validation
             libre de tout rival. Sans cette substitution, la recherche ne
             trouve jamais rien sur les énigmes multi-tours. */
          const butReel = def.goal?.type === "scored"
            ? { type: "crownDelivered", player: def.goal.player ?? 0 }
            : def.goal;
          const atteint = () => {
            const predicat = PUZZLE_GOALS[butReel?.type];
            try { return !!predicat && !!predicat(def, butReel); } catch (_) { return false; }
          };

          puzzleSearchBuild(def);
          const serie = PUZZLE.serie;
          if (atteint()) return { id: def.id, cout: 0, chemin: [] };
          vus.add(strategicStateFingerprint());
          const coupsRacine = puzzleSearchActions().map(puzzleSearchLabel);
          pousser(0, []);

          let noeuds = 0;
          for (let cout = 0; cout <= coutMax; cout++) {
            const file = seaux[cout];
            if (!file) continue;
            while (file.length) {
              const chemin = file.shift();
              if (++noeuds > (noeudsMax || PUZZLE_SEARCH_MAX_NODES) || Date.now() > finAu) {
                return {
                  id: def.id, epuise: true, noeuds, coutMax,
                  secondes: Math.round((Date.now() - depart) / 100) / 10,
                  error: Date.now() > finAu
                    ? `exploration interrompue après ${secondesMax} s (${noeuds} nœuds)`
                    : `exploration interrompue à ${noeuds} nœuds`
                };
              }
              if (!puzzleSearchReplay(def, chemin, serie)) continue;

              /* L'objectif se teste ICI, au dépilement, et non à la génération
                 des successeurs. Un successeur porte son coût TOTAL : en
                 rendant la main dès qu'il atteignait le but, la recherche
                 renvoyait le premier chemin gagnant rencontré, pas le moins
                 cher — sur une énigme à grande main, une seule marche de treize
                 cases trouvée depuis le seau 1 l'emportait sur une solution à
                 cinq cartes jamais explorée. Les seaux étant parcourus par coût
                 croissant, le premier chemin dépilé qui atteint le but est
                 optimal. */
              if (atteint()) {
                return {
                  id: def.id, cout, noeuds,
                  secondes: Math.round((Date.now() - depart) / 100) / 10,
                  chemin: chemin.map(puzzleSearchLabel),
                  etapes: puzzleSearchEtapes(def, chemin, serie)
                };
              }

              /* Un INSTANTANÉ du nœud, pris une seule fois. Chaque successeur
                 le restaure au lieu de reconstruire le plateau et de rejouer
                 tout le chemin : le rejeu coûtait O(profondeur) par arête, ce
                 qui rendait la recherche inutilisable dès qu'une énigme passait
                 la dizaine de cartes (vingt minutes sans réponse sur le boss).
                 snapshotState/applyStateSnapshot sont ceux du jeu, synchrones,
                 et déjà employés par l'annulation. */
              const instantane = snapshotState();
              const coups = puzzleSearchActions();

              for (const action of coups) {
                const suivant = cout + action.cout;
                if (suivant > coutMax) continue;
                if (!applyStateSnapshot(JSON.parse(instantane))) break;
                if (!puzzleSearchApply(action)) continue;
                const empreinte = strategicStateFingerprint();
                if (vus.has(empreinte)) continue;
                vus.add(empreinte);
                pousser(suivant, [...chemin, action]);
              }
            }
          }
          return {
            id: def.id, cout: null, noeuds, coutMax, coupsRacine,
            secondes: Math.round((Date.now() - depart) / 100) / 10,
            message: `aucune solution à ${coutMax} cartes ou moins`
          };
        } catch (error) {
          return { id: def.id, error: `exception : ${error && error.message}` };
        } finally {
          ilyosSimulationActive = simulationAvant;
          PUZZLE.active = actifAvant;
          PUZZLE.def = defAvant;
          state = etatReel;
        }
      }

      /* ---------- Audit de conception -------------------------------------
         Le chercheur d'optimum ne tient pas les grandes énigmes. Cet audit
         répond à d'autres questions, moins ambitieuses mais décisives quand on
         dessine un plateau :

         - quelles rotations sont légales, et OÙ elles emmènent les cases ;
         - qui elles transportent — Gardien, rival ou couronne posée ;
         - quelles cases un Gardien peut atteindre à pied, donc quelles régions
           sont réellement séparées ;
         - quelles îles ne servent à rien.

         Il ne prouve rien sur le coût. Il montre la topologie, ce qui suffit à
         repérer un raccourci qui saute une moitié du puzzle. */
      function puzzleAudit(index = PUZZLE.index) {
        const def = PUZZLES[index];
        if (!def) return { error: "énigme inexistante" };

        const etatReel = state;
        const actifAvant = PUZZLE.active;
        const defAvant = PUZZLE.def;
        try {
          PUZZLE.active = true;
          PUZZLE.def = def;
          puzzleBuildState(def);

          const nom = ile => Object.keys(PUZZLE.islandsByKey)
            .find(cle => PUZZLE.islandsByKey[cle] === ile.id) || `île${ile.id}`;

          /* Toutes les rotations légales, avec ce qu'elles emportent. */
          const rotations = [];
          (state.islands || []).forEach(ile => {
            ile.cells.forEach(([pr, pc]) => {
              [[1, 1], [-1, 1], [1, 2]].forEach(([direction, turns]) => {
                const rot = calculateIslandRotationAroundPivot(ile, pr, pc, direction, turns);
                if (!rot?.valid) return;
                const passagers = (rot.characterMoves || [])
                  .filter(m => m.char.r !== m.r || m.char.c !== m.c)
                  .map(m => `${m.char.player === 0 ? "allié" : "RIVAL"} ${m.char.r},${m.char.c}->${m.r},${m.c}`);
                rotations.push({
                  ile: nom(ile),
                  pivot: [pr, pc],
                  tour: turns === 2 ? "180" : (direction === 1 ? "90+" : "90-"),
                  cases: rot.absCells.map(([r, c]) => `${r},${c}`).join(" "),
                  passagers
                });
              });
            });
          });

          /* LE contrôle décisif : pour CHAQUE rotation légale, on l'applique et
             on redemande au moteur si un Gardien du sud atteint le village à
             pied. Vérifier les adjacences à l'œil ne marche pas — une diagonale
             franchit un coin, et deux corrections successives m'ont échappé
             pour cette raison. Ici c'est movementRange qui répond. */
          const ponts = [];
          const convois = [];
          const depots = [];
          rotations.forEach(rot => {
            const avant = snapshotState();
            const ile = state.islands.find(i => nom(i) === rot.ile);
            const calc = ile && calculateIslandRotationAroundPivot(
              ile, rot.pivot[0], rot.pivot[1],
              rot.tour === "90-" ? -1 : 1, rot.tour === "180" ? 2 : 1);
            if (calc?.valid) {
              applyMagicRotationCore(ile.id, calc);
              const ouvre = (state.characters || [])
                .filter(ch => ch.player === 0 && ch.r >= 4)
                .some(ch => [...movementRange(ch, 99)]
                  .some(k => k === "0,0" || k === "1,0" || k === "0,1"));
              if (ouvre) ponts.push(`${rot.ile} pivot ${rot.pivot} ${rot.tour} -> [${rot.cases}]`);
              /* Second angle mort, tout aussi coûteux : une rotation qui
                 n'ouvre AUCUNE route mais convoie un Gardien sur une longue
                 distance. Un trajet gratuit de quatre cases vaut quatre
                 DÉPLACER, et peut contourner une région entière. */
              /* Indépendant des occupants : ce qui compte n'est pas qui se
                 tient sur l'île MAINTENANT, mais où un passager SERAIT déposé
                 s'il y montait en cours de partie. On regarde donc le trajet de
                 chaque CASE. Ne pas le faire m'a coûté deux raccourcis : la
                 passerelle dressée dépose son passager au pied du village, et
                 personne n'est dessus au premier tour. */
              ile.cells.forEach(([cr, cc], i) => {
                const [nr, nc] = calc.absCells[i] || [];
                if (!Number.isFinite(nr)) return;
                const d = Math.abs(cr - nr) + Math.abs(cc - nc);
                if (d >= 3) {
                  convois.push(`${rot.ile} pivot ${rot.pivot} ${rot.tour} : ${cr},${cc}->${nr},${nc} (${d} cases)`);
                }
                /* Un passager déposé au nord, ou à une diagonale du nord, a
                   franchi le gouffre sans le franchir. */
                if (cr >= 4 && nr <= 2) {
                  depots.push(`${rot.ile} pivot ${rot.pivot} ${rot.tour} : ${cr},${cc}->${nr},${nc} (dépose au NORD)`);
                }
              });
            }
            applyStateSnapshot(JSON.parse(avant));
          });

          /* Régions accessibles à pied : un budget énorme révèle la topologie
             réelle, diagonales comprises. */
          const pied = (state.characters || []).filter(ch => ch.player === 0).map(ch => {
            const portee = movementRange(ch, 99);
            return {
              gardien: `${ch.r},${ch.c}`,
              atteint: [...portee].length,
              village: [...portee].some(k => k === "0,0" || k === "1,0" || k === "0,1")
            };
          });

          return { id: def.id, rotations, pied, ponts, convois, depots };
        } catch (error) {
          return { error: `exception : ${error && error.message}` };
        } finally {
          PUZZLE.active = actifAvant;
          PUZZLE.def = defAvant;
          state = etatReel;
        }
      }

      /* ---------- Câblage ---------------------------------------------------- */
      window.addEventListener("ilyos-puzzle-requested", () => puzzleOpenMenu());

      window.ILYOS_PUZZLE = {
        open: puzzleOpenMenu,
        /* Les points d'entrée de test démarrent MUETS : un test pilote des
           clics, et l'approche les avalerait. Passer { muet: false } pour
           observer la séquence elle-même. */
        start: (index, options) => puzzleStart(index, { force: true, muet: true, ...options }),
        /* Adressage par IDENTIFIANT : l'ordre de la campagne n'est plus celui
           des identifiants, et un test qui vise un index vise le mauvais
           Sanctuaire dès qu'on réordonne. */
        startById: (id, options) => puzzleStart(PUZZLES.findIndex(def => def.id === id),
          { force: true, muet: true, ...options }),
        restart: puzzleRestart,
        /* Rejoue l'ouverture sur le Sanctuaire en cours, sans toucher à la clé
           qui dit qu'elle a déjà été vue. Une cinématique ne se règle qu'en la
           regardant tourner ; l'atteindre en vidant le stockage à chaque essai
           n'est pas praticable. */
        playOpeningCinematic: () => puzzleOuvertureVoies(),
        /* Joue la TRANSITION vers un Sanctuaire depuis celui en cours, sans
           passer par une victoire. Une transition ne se règle qu'en la
           regardant tourner des dizaines de fois ; l'atteindre en résolvant
           l'énigme à chaque essai n'est pas praticable, et la voie live de
           l'oracle ne convient qu'aux énigmes multi-tours. */
        voyage: index => puzzleVoyage(index),
        voyageById: id => puzzleVoyage(PUZZLES.findIndex(def => def.id === id)),
        exit: puzzleQuitToHome,
        list: () => PUZZLES.map((def, index) => ({
          index, id: def.id, title: def.title, board: def.board || 11, par: def.par ?? null
        })),
        /* Oracle de test : rejoue la solution de référence d'une énigme, ou de
           toutes, sans toucher à la partie en cours. */
        verify: (index, options) => (options?.live || puzzleIsMultiTurn(PUZZLES[index]))
          ? puzzleVerifyLive(index, options)
          : puzzleVerify(index),
        verifyAll: puzzleVerifyAll,
        /* Joue sur l'énigme EN COURS les n premiers coups de sa solution de
           référence (une énigme d'un seul tour) : captures et mise au point,
           sans cliquer chaque geste. Rend null, ou le message d'erreur. */
        rejouer: (n, depuis = 0) => {
          const def = PUZZLE.def;
          if (!PUZZLE.active || !def || puzzleIsMultiTurn(def)) return "énigme d'un tour non lancée";
          const coups = (def.solution || []).slice(depuis, Number.isFinite(n) ? n : undefined);
          for (const step of coups) {
            const resolu = puzzleResolveAction(step);
            if (resolu.error) return resolu.error;
            if (resolu.action) {
              const resultat = appliquerActionNoyau(resolu.action);
              if (!resultat) return `refusé : ${JSON.stringify(step)}`;
              if (resolu.nouveau && resultat.gardienId) PUZZLE.charsByKey[resolu.nouveau] = resultat.gardienId;
              if (resolu.nouvelleIle && resultat.ileId != null) PUZZLE.islandsByKey[resolu.nouvelleIle] = resultat.ileId;
            }
          }
          tutoRender();
          return null;
        },
        /* Cherche le chemin le MOINS CHER vers l'objectif. Sert à établir les
           `par` sur preuve plutôt que sur la solution qu'on avait en tête. */
        solve: (index, plafond, secondesMax, noeudsMax) =>
          puzzleSolve(index, plafond, secondesMax, noeudsMax),
        /* Banc de conception : cherche sur une définition qui n'est pas
           (encore) dans la campagne, puis la retire. N'écrit rien d'autre. */
        /* Rejoue la solution d'une définition hors catalogue (conception). */
        essaiVerif: def => {
          PUZZLES.push(def);
          try { return puzzleVerify(PUZZLES.length - 1); }
          finally { PUZZLES.pop(); }
        },
        essai: (def, plafond, secondesMax, noeudsMax) => {
          PUZZLES.push(def);
          try { return puzzleSolve(PUZZLES.length - 1, plafond, secondesMax, noeudsMax); }
          finally { PUZZLES.pop(); }
        },
        /* Topologie d'une énigme : rotations légales, ce qu'elles transportent,
           et ce qu'un Gardien atteint à pied. */
        audit: puzzleAudit,
        unlockAll: () => { try { localStorage.setItem(PUZZLE_DEV_KEY, "1"); } catch (_) { } },
        /* Force un recalcul des marqueurs (mise au point du rendu). */
        refreshMarkers: () => { PUZZLE.markerKey = null; puzzleRefreshMarkers(); },
        /* Vue de l'état pour les tests : une énigme se pilote par clics
           simulés, et sans ce point d'observation il faudrait deviner où elle
           en est. N'écrit rien. */
        _debug: () => ({
          active: PUZZLE.active,
          menuOpen: PUZZLE.menuOpen,
          /* Le déblocage linéaire est suspendu pendant le chantier des
             transitions. Exposé ici pour que le test du menu vérifie le
             comportement RÉEL au lieu d'être assoupli : il exige toutes les cartes
             ouvertes tant que ce drapeau tient, et le verrou linéaire dès
             qu'il retombe. */
          toutOuvert: PUZZLE_TOUT_OUVERT,
          index: PUZZLE.index,
          id: PUZZLE.def?.id || null,
          /* Les coins de village de la définition. Un test qui vise « la case
             du village » doit la LIRE, pas la graver : la refonte du premier
             Sanctuaire l'a déplacée et le test cliquait alors dans le vide. */
          villages: PUZZLE.def?.villages || null,
          ended: PUZZLE.ended,
          /* Les règles sont appliquées de façon synchrone, mais l'animation qui
             les raconte garde la main verrouillée quelques centaines de
             millisecondes. Sans ce témoin, un test qui enchaîne deux gestes
             voit son second clic avalé sans rien dire. */
          inputLocked: !!state?.inputLocked,
          currentPlayer: state?.currentPlayer,
          rivalTurn: PUZZLE.rivalTurn || 0,
          replying: !!PUZZLE.replying,
          score: state?.players?.[0]?.score || 0,
          budget: PUZZLE.budget,
          restant: puzzleCardsLeft(),
          depense: puzzleCardsSpent(),
          goal: PUZZLE.active ? puzzleGoalReached() : null,
          fail: PUZZLE.active ? puzzleFailed() : null,
          hand: state?.players?.[0]?.hand?.map(card => card.action) || [],
          /* Options de poussée en attente. La difficulté d'une énigme tient
             souvent au CHOIX de la force ; sans cette vue, un test ne peut pas
             vérifier que le bon coup est seulement proposé. */
          pushOptions: (state?.pushOptions || []).map(option => ({
            force: option.force, fell: !!option.fell,
            r: option.r, c: option.c,
            lastLand: [option.lastLandR, option.lastLandC]
          })),
          chars: (state?.characters || []).map(ch => ({ id: ch.id, p: ch.player, r: ch.r, c: ch.c })),
          crowns: (state ? artifactSlots() : [])
            .filter(crown => crown && crown.active)
            .map(crown => ({ id: crown.id, r: crown.r, c: crown.c, carrierId: crown.carrierId }))
        })
      };
