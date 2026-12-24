      /* =====================================================================
         NOYAUX DE RÈGLES — la vérité du jeu, séparée de sa mise en scène.

         Problème que ce fragment corrige. Les exécuteurs d'actions mélangeaient
         règles, mutation d'état, rendu, animation, son et attentes. Pour le
         déplacement, la mutation logique était même posée DANS le callback de
         fin d'animation :

             queueKayKitActionAnimation(..., () => {
               char.r = r; char.c = c;        // ← la règle, à mi-animation
               resolveArtifactForCharacter(char);
               useSelectedCard(cost);
             });

         Conséquence mesurée au Prompt 1 : l'IA lisait parfois la position d'un
         gardien avant que son déplacement ne se soit matérialisé, rejouait le
         même coup, et sa séquence dépendait du temps réel. À graine figée, le
         puzzle 07 jouait une transmission de plus au premier passage.

         Principe retenu ici : le gameplay est autoritaire, l'animation ne fait
         que raconter le résultat. Ce n'est d'ailleurs pas une invention — c'est
         déjà ce que dit syncKayKitCharacters(), qui ne repositionne un visuel
         que si aucune animation n'est en cours (`if (!visual.move && ...)`).
         Muter l'état immédiatement ne casse donc pas la marche : le visuel
         continue son trajet et se cale à la fin.

         Ces fonctions sont SYNCHRONES et n'effectuent aucun rendu, aucune
         animation, aucun son, aucune attente, aucun accès au DOM. Elles sont
         appelées à la fois par le jeu réel et par la simulation du planner :
         une seule source de vérité, donc aucune divergence possible entre ce
         que l'IA prévoit et ce que le jeu applique.
         ===================================================================== */

      /** Ramassage d'une couronne libre par un gardien arrivant sur sa case.
       *  Version sans message : le toast appartient à la présentation. */
      function resolveArtifactCore(char) {
        if (!char || characterCarriesCrown(char.id)) return null;
        const libre = looseArtifactAt(char.r, char.c);
        if (!libre) return null;
        return giveArtifactToCharacter(libre, char) ? libre : null;
      }

      /** Consomme des cartes et remet la sélection à zéro.
       *  Extrait de useSelectedCard(), dont il ne reste que la présentation
       *  (rendu, bandeau de consommation, toasts). */
      function consumeSelectedActionCore(type, count) {
        if (!type) return 0;
        const depense = consumeAvailableActions(type, count);

        state.selectedActionCardId = null;
        state.selectedActionType = null;
        state.selectedActionCount = 1;
        state.selectedCharId = null;
        state.selectedIslandId = null;
        state.magicHoverIslandId = null;
        state.magicHoverPivot = null;
        state.magicHoverPreviewCells = null;
        state.magicHoverPreviewValid = false;
        state.actionHoverCell = null;
        state.smartHoverType = null;
        state.smartHoverPath = [];
        state.pendingDirectMoveTarget = null;
        state.reachable = new Set();
        state.magicMode = "ile";
        state.phase = "ACTION_SELECT";
        return depense;
      }

      /** Déplacement : mutation logique complète et immédiate.
       *  L'appelant reste responsable de lancer l'animation correspondante, en
       *  lui passant la case de DÉPART renvoyée ici — la position du gardien
       *  ayant déjà changé, elle ne peut plus être relue depuis l'état. */
      function applyMoveCore(charId, r, c, cost) {
        const char = characterById(charId);
        if (!char || porteurBloqueParCouronne(char, r, c)) return null;
        const depuis = [char.r, char.c];
        char.r = r;
        char.c = c;
        const ramassee = resolveArtifactCore(char);
        const depense = consumeSelectedActionCore("MOVE", cost);
        return {
          type: "MOVE",
          charId: char.id,
          depuis,
          vers: [r, c],
          cout: depense,
          couronneRamassee: ramassee ? ramassee.id : null
        };
      }

      /** Poussée : la ligne était déjà déplacée de façon synchrone par
       *  pushCharacter()/pushLooseArtifact(), seule la consommation de carte
       *  restait différée dans le callback d'animation. Le noyau ferme ce
       *  dernier écart. */
      function applyPushCore(pusherId, r, c, force) {
        const pousseur = characterById(pusherId);
        if (!pousseur) return null;
        const dr = r - pousseur.r;
        const dc = c - pousseur.c;
        if (Math.abs(dr) + Math.abs(dc) !== 1) return null;

        // Catapulte : le gardien lancé reprend son équilibre jusqu'à la fin du tour.
        if (gardienLanceCeTour(pousseur)) return null;

        const cible = characterAt(r, c);
        const couronne = cible ? null : looseArtifactAt(r, c);
        const piece = cible || couronne ? null : poussableDuModeAt(r, c);
        if (!cible && !couronne && !piece) return null;

        // Catapulte (option) : pousser son propre gardien le fait voler.
        const vol = cible ? resoudreCatapulte(pousseur, r, c, dr, dc, force) : undefined;
        if (vol === null) return null;

        const resultat = vol
          ? appliquerPousseeDepuis(r, c, dr, dc, force, vol)
          : cible
            ? pushCharacter(cible, dr, dc, force, r, c)
            : couronne
              ? pushLooseArtifact(couronne, dr, dc, force, r, c)
              : appliquerPousseeDepuis(r, c, dr, dc, force);
        if (!resultat) return null;
        if (vol) {
          state.catapulteCeTour = { lanceurId: pousseur.id, lanceId: vol.lanceId };
          // Compte des Catapultes jouées, lu par les bancs de self-play.
          const joueur = state.players?.[state.currentPlayer];
          if (joueur) joueur.catapultes = (joueur.catapultes || 0) + 1;
        }

        const depense = consumeSelectedActionCore("PUSH", force);
        return { type: "PUSH", pusherId, vers: [r, c], force: depense, resultat, catapulte: !!vol };
      }

      function applyFreeDropCore(charId, r, c) {
        const gardien = characterById(charId);
        const couronne = gardien && artifactCarriedBy(charId);
        if (!couronne || Math.abs(gardien.r - r) + Math.abs(gardien.c - c) !== 1
          || !isLand(r, c) || characterAt(r, c) || looseArtifactAt(r, c)) return null;
        couronne.carrierId = null;
        couronne.r = r;
        couronne.c = c;
        return { type: "DEPOT", charId, artifactId: couronne.id, r, c };
      }

      /** Rotation d'île : applique la transformation déjà calculée par
       *  calculateIslandRotationAroundPivot(), y compris le déplacement des
       *  gardiens et des couronnes portés par l'île.
       *
       *  Comme pour le déplacement, la mutation vivait dans le callback de fin
       *  d'animation. Elle est désormais immédiate ; c'est l'appelant qui doit
       *  empêcher la scène de reconstruire le calque d'îles pendant que
       *  l'animation raconte encore la rotation (voir islandRotationEnCours). */
      function applyMagicRotationCore(islandId, rotation, planMurs = null) {
        const ile = state.islands.find(is => is.id === islandId);
        // Murs (murs.js) : « mur » seul — l'île ne bouge pas.
        if (ile && planMurs?.mode === "mur") {
          if (!planMurs.valid) return null;
          const tombes = appliquerMursDuPlan(planMurs);
          const depenseMur = consumeSelectedActionCore("MAGIC", 1);
          return { type: "MAGIC", islandId, mode: "mur", cellulesAvant: ile.cells.map(([r, c]) => [r, c]), cout: depenseMur, mursTombes: tombes };
        }
        if (!ile || !rotation?.valid) return null;
        if (planMurs && !planMurs.valid) return null;

        const avant = ile.cells.map(([r, c]) => [r, c]);
        ile.cells = rotation.absCells;
        ile.relCells = rotation.relCells;
        ile.anchor = rotation.anchor;

        for (const deplacement of rotation.characterMoves || []) {
          deplacement.char.r = deplacement.r;
          deplacement.char.c = deplacement.c;
        }
        for (const deplacement of rotation.artifactMoves || []) {
          deplacement.artifact.r = deplacement.r;
          deplacement.artifact.c = deplacement.c;
        }

        // L'île et ses murs (« les deux »), puis les murs qui ne bordent plus
        // aucune île tombent — même quand l'île tourne seule.
        const mursTombes = appliquerMursDuPlan(planMurs);
        const depense = consumeSelectedActionCore("MAGIC", 1);
        return { type: "MAGIC", islandId, mode: planMurs?.mode || "ile", cellulesAvant: avant, cout: depense, mursTombes };
      }

      /** Pose d'île — macro-action COMPLÈTE.
       *
       *  Une pose n'est pas seulement du terrain. Selon les règles elle
       *  entraîne aussi l'apparition d'un gardien, le choix de sa case, et la
       *  résolution éventuelle d'une couronne si ce gardien apparaît dessus.
       *  Un planner qui ne modéliserait que le terrain sous-évaluerait
       *  systématiquement la pose précoce, alors qu'elle offre une pièce
       *  jouable immédiatement.
       *
       *  Le choix de la case de spawn reprend exactement celui de
       *  createAutomaticIslandAndSpawn : la case libre la plus proche de la
       *  cible de placement automatique. */
      /* spawnCell rend au gardien qui apparaît le statut de DÉCISION. Un joueur
         humain choisit sa case (phase PLACE_SPAWN) ; sans ce paramètre l'IA
         subissait une heuristique, et poser l'île près de l'action ne servait à
         rien si le gardien surgissait à l'autre bout de la forme.

         Omis, le comportement historique est conservé à l'identique : la case
         libre la plus proche de la cible automatique. */
      function applyIslandPlacementCore(shapeKey, cells, ownerId, relCells = null, anchor = null, spawnCell = null) {
        if (!state || !Array.isArray(cells) || !cells.length) return null;
        // Îles payantes : sans les 2 cartes, la pose n'a pas lieu.
        const paiement = payerIle(state.players[ownerId]);
        if (!paiement) return null;

        const cellules = cloneCells(cells);
        const identifiant = state.nextIslandId++;
        const ile = {
          id: identifiant,
          owner: ownerId,
          shapeKey,
          anchor: anchor ? { ...anchor } : { r: cellules[0][0], c: cellules[0][1] },
          relCells: cloneCells(relCells || cellules.map(([r, c]) => [r - cellules[0][0], c - cellules[0][1]])),
          cells: cellules,
          visualVariant: chooseIslandVisualVariant(cellules, identifiant, state.islands)
        };
        state.islands.push(ile);
        /* Une énigme peut ouvrir plusieurs poses dans le même tour
           (placement.plusieursParTour, puzzle.js). */
        state.islandPlacedThisTurn = !puzzlePoseEncoreOuverte();

        let gardien = null;
        let couronneRamassee = null;
        if (canCreateGuardian(ownerId) && poseFaitNaitreGardien(ownerId)) {
          const libres = ile.cells.filter(([r, c]) => !characterAt(r, c));
          let choisie = Array.isArray(spawnCell)
            ? libres.find(([r, c]) => r === spawnCell[0] && c === spawnCell[1]) || null
            : null;
          if (!choisie) {
            const cible = automaticPlacementTarget(ownerId);
            libres.sort((a, b) =>
              (Math.abs(a[0] - cible[0]) + Math.abs(a[1] - cible[1])) -
              (Math.abs(b[0] - cible[0]) + Math.abs(b[1] - cible[1])));
            choisie = libres[0] || ile.cells[0];
          }
          const [sr, sc] = choisie;
          gardien = { id: `char-${state.nextCharId++}`, player: ownerId, r: sr, c: sc };
          state.characters.push(gardien);
          couronneRamassee = resolveArtifactCore(gardien);
        }

        state.phase = "ACTION_SELECT";
        state.pendingSpawnIslandId = null;
        state.selectedIslandShape = null;
        state.placementCells = null;
        state.placementOriginIndex = 0;
        state.hoverAnchor = null;

        return {
          type: "POSE",
          ileId: ile.id,
          forme: shapeKey,
          cellules: ile.cells.map(([r, c]) => [r, c]),
          gardienId: gardien ? gardien.id : null,
          gardienCase: gardien ? [gardien.r, gardien.c] : null,
          couronneRamassee: couronneRamassee ? couronneRamassee.id : null,
          cartesPayees: paiement
        };
      }

      /* ---------------------------------------------------------------------
         ÉTAT STRATÉGIQUE CANONIQUE

         Forme réduite de `state`, dérivée du même inventaire que
         snapshotState() mais débarrassée de tout ce qui ne participe pas aux
         règles : survol, aperçus de magie, portée affichée, effets, minuteurs
         d'interface, sélection en cours.

         Deux usages : comparer un état simulé à un état réel (test de
         fidélité), et servir de base au planner sans lui laisser voir ce qu'un
         joueur ne voit pas.

         INFORMATION CACHÉE. `player.deck` est un tableau MÉLANGÉ et ORDONNÉ :
         le donner au planner reviendrait à lui montrer l'ordre exact des
         pioches à venir. Seul son EFFECTIF est conservé. Les identifiants de
         cartes en main sont également retirés : ils n'ont aucune valeur de
         règle et rendraient deux états identiques comparables comme
         différents.
         ------------------------------------------------------------------- */
      function canonicalStrategicState(source = state) {
        if (!source) return null;
        const trierCellules = cellules =>
          [...(cellules || [])].map(([r, c]) => [r, c]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);

        return {
          tour: source.turn,
          manche: source.round,
          joueurCourant: source.currentPlayer,
          vainqueur: source.winner ?? null,
          ilePoseeCeTour: !!source.islandPlacedThisTurn,
          couronneCentreePriseCeTour: !!source.centerCrownTakenThisTurn,
          catapulteCeTour: source.catapulteCeTour ? { ...source.catapulteCeTour } : null,
          couronnesEnAttente: [...(source.couronnesEnAttente || [])].sort(),
          regles: {
            allowDissolve: !!source.rules?.allowDissolve,
            islandLimitPerPlayer: source.rules?.islandLimitPerPlayer || 0,
            shapeLimitPerOwner: source.rules?.shapeLimitPerOwner
          },
          joueurs: (source.players || []).map(p => ({
            id: p.id,
            score: p.score || 0,
            estIA: !!p.isAI,
            // Effectif seul : jamais l'ordre. Voir la note sur l'information
            // cachée ci-dessus.
            cartesEnPioche: (p.deck || []).length,
            // Triées : deux mains de même composition sont le même état.
            main: (p.hand || []).filter(c => !c.used).map(c => c.action).sort(),
            defausse: (p.discard || []).map(c => c.action).sort(),
            reserve: {
              MOVE: p.stash?.MOVE || 0,
              PUSH: p.stash?.PUSH || 0,
              MAGIC: p.stash?.MAGIC || 0
            }
          })),
          gardiens: (source.characters || [])
            .map(ch => ({ id: ch.id, joueur: ch.player, r: ch.r, c: ch.c }))
            .sort((a, b) => String(a.id).localeCompare(String(b.id))),
          couronnes: [source.artifact, source.secondArtifact, ...(source.extraArtifacts || [])].filter(Boolean).map(a => ({
            id: a.id,
            r: (source.characters || []).find(ch => ch.id === a.carrierId)?.r ?? a.r,
            c: (source.characters || []).find(ch => ch.id === a.carrierId)?.c ?? a.c,
            active: !!a.active,
            porteur: a.carrierId ?? null
          })).sort((a, b) => String(a.id).localeCompare(String(b.id))),
          murs: (source.murs || []).map(m => `${m.o}${m.i},${m.j},${m.n}`).sort(),
          iles: (source.islands || [])
            .map(i => ({
              id: i.id,
              proprietaire: i.owner,
              forme: i.shapeKey,
              deFormation: !!i.fromSetup,
              cellules: trierCellules(i.cells)
            }))
            .sort((a, b) => a.id - b.id)
        };
      }

      /** Empreinte comparable d'un état stratégique. Deux états identiques au
       *  sens des règles produisent la même chaîne, quel que soit l'ordre
       *  interne des tableaux. */
      function strategicStateFingerprint(source = state) {
        return JSON.stringify(canonicalStrategicState(source));
      }

      /* ---------------------------------------------------------------------
         SIMULATION

         Exécute une fonction sur un CLONE de l'état, présentation coupée, puis
         restaure tout. C'est ce qui permet au planner d'appeler exactement les
         mêmes fonctions de règles que le jeu réel au lieu d'en réimplémenter
         une seconde version — le risque principal de toute cette refonte.

         Deux conditions strictes, l'une et l'autre indispensables :

         — SYNCHRONE de bout en bout. Aucun `await`, aucun timer, aucun callback
           différé pendant que la globale `state` désigne le clone : le premier
           retour à la boucle d'événements exposerait le clone au reste du jeu.
           C'est possible précisément parce que les noyaux de règles n'attendent
           plus rien.
         — RESTAURATION EN `finally`. Une exception au milieu d'une simulation
           laisserait sinon le jeu réel branché sur un état de travail.
         ------------------------------------------------------------------- */
      /* COPIE RAPIDE D'UN ÉTAT DE JEU.

         La recherche de l'Expert copie l'état avant chaque coup simulé : près
         de 200 000 copies en douze tours. Avec structuredClone, généraliste
         (cycles, types transférables, sérialisation interne), ces copies
         prenaient un tiers du temps de réflexion (profil sous Node, 10/11).

         Un état de jeu n'est fait que d'objets simples, de tableaux, de Set et
         de valeurs primitives — relevé sur une partie : aucun autre type,
         aucun objet référencé deux fois. Cette copie ne traite donc que cela,
         à la main. Tout le reste (Map, Date, objet à prototype…) est confié à
         structuredClone, sous-arbre par sous-arbre : le résultat reste le
         même, seule la vitesse change.

         Une différence assumée : structuredClone conserve les références
         partagées (un même objet atteint par deux chemins reste un seul objet
         dans la copie) ; ici il serait dédoublé. Un état de jeu n'en contient
         pas, et ne doit pas en contenir : la sauvegarde et le jeu en ligne
         passent par JSON, qui les dédouble déjà. */
      function copieRapide(valeur) {
        if (valeur === null || typeof valeur !== "object") return valeur;
        if (Array.isArray(valeur)) {
          const n = valeur.length;
          const copie = new Array(n);
          for (let i = 0; i < n; i++) {
            const v = valeur[i];
            copie[i] = (v === null || typeof v !== "object") ? v : copieRapide(v);
          }
          return copie;
        }
        const proto = Object.getPrototypeOf(valeur);
        if (proto === Object.prototype || proto === null) {
          const copie = {};
          for (const cle in valeur) {
            const v = valeur[cle];
            copie[cle] = (v === null || typeof v !== "object") ? v : copieRapide(v);
          }
          return copie;
        }
        if (proto === Set.prototype) {
          const copie = new Set();
          for (const v of valeur) copie.add((v === null || typeof v !== "object") ? v : copieRapide(v));
          return copie;
        }
        return structuredClone(valeur);
      }

      function cloneStateForSimulation(source = state) {
        // copieRapide plutôt que JSON : `state` contient des Set (reachable,
        // smartPushTargets) qu'un aller-retour JSON transformerait silencieusement
        // en objets vides.
        const clone = copieRapide({
          players: source.players,
          currentPlayer: source.currentPlayer,
          round: source.round,
          turn: source.turn,
          islands: source.islands,
          characters: source.characters,
          artifact: source.artifact,
          secondArtifact: source.secondArtifact,
          extraArtifacts: source.extraArtifacts || [],
          couronnesEnAttente: source.couronnesEnAttente || [],
          phase: source.phase,
          islandPlacedThisTurn: !!source.islandPlacedThisTurn,
          centerCrownTakenThisTurn: !!source.centerCrownTakenThisTurn,
          catapulteCeTour: source.catapulteCeTour || null,
          rules: source.rules || {},
          nextIslandId: source.nextIslandId,
          nextCharId: source.nextCharId,
          winner: source.winner ?? null,
          selectedActionType: source.selectedActionType,
          selectedActionCount: source.selectedActionCount,
          selectedCharId: source.selectedCharId,
          selectedIslandId: source.selectedIslandId,
          pushForceChoice: source.pushForceChoice || 1,
          // But de la Rotation (balises…) : l'évaluation de l'IA le lit.
          rotation: source.rotation || null,
          murs: source.murs || []
        });
        // Champs attendus par les fonctions de règles, reconstruits vides : ils
        // ne portent aucune information de jeu.
        clone.reachable = new Set();
        clone.undoHistory = [];
        clone.fxCells = [];
        clone.crownTransferTargetIds = [];
        clone.smartHoverPath = [];
        clone.smartPushTargets = new Set();
        clone.inputLocked = false;
        clone.soloMode = !!source.soloMode;
        clone.onlineMode = false;
        return clone;
      }

      function withSimulatedState(clone, fn) {
        const etatReel = state;
        const simulationPrecedente = ilyosSimulationActive;
        /* Formes d'îles à l'essai (bootstrap.js) : une position venue
           d'ailleurs (Worker, self-play) apporte ses règles. Seulement au
           premier niveau : la recherche imbriquée garde les formes en place. */
        const formesAvant = simulationPrecedente ? null : formesEnPlusAppliquees;
        if (!simulationPrecedente) appliquerFormesEnPlus(clone?.rules);
        state = clone;
        ilyosSimulationActive = true;
        try {
          return fn(clone);
        } finally {
          ilyosSimulationActive = simulationPrecedente;
          state = etatReel;
          if (formesAvant !== null) appliquerFormesEnPlus({ formesEnPlus: formesAvant });
        }
      }

      /** Simule une action sur une copie et rend l'empreinte de l'état obtenu,
       *  sans toucher à la partie en cours. */
      function simulateActionFingerprint(action) {
        const clone = cloneStateForSimulation();
        return withSimulatedState(clone, () => {
          appliquerActionNoyau(action);
          return strategicStateFingerprint(clone);
        });
      }

      /** Point d'entrée unique des noyaux, utilisé par la simulation comme par
       *  les tests de fidélité. Une action est une donnée, pas un appel. */
      function appliquerActionNoyau(action) {
        if (!action) return null;
        switch (action.type) {
          case "INVOCATION": return applyInvocationCore(action.r, action.c, action.paiement);
          case "MOVE": return applyMoveCore(action.charId, action.r, action.c, action.cost);
          case "PUSH": return applyPushCore(action.pusherId, action.r, action.c, action.force);
          case "MAGIC": {
            const ile = state.islands.find(is => is.id === action.islandId);
            if (!ile) return null;
            if (action.mode === "mur" || action.mode === "deux") {
              const steps = action.direction === -1 ? 3 : action.turns;
              const plan = planMagieMurs(ile, action.pivot, steps, action.mode);
              return plan ? applyMagicRotationCore(action.islandId, plan.rotation, plan) : null;
            }
            const rotation = calculateIslandRotationAroundPivot(
              ile, action.pivot[0], action.pivot[1], action.direction, action.turns
            );
            return applyMagicRotationCore(action.islandId, rotation);
          }
          case "POUSSER_MUR": return appliquerPousseeMurCore(action.murId, action.pusherId, action.force);
          case "POSE": return applyIslandPlacementCore(
            action.shapeKey, action.cells, action.owner, action.relCells, action.anchor,
            action.spawn || null
          );
          default: return null;
        }
      }

      /* ==================================================================
         POUSSÉE UNIFIÉE (règle V67)

         La poussée déplace tout le bloc collé au pousseur du nombre de cases
         de la force employée. La notion de « force requise » n'existe plus :
         une force 1 recule un bloc de quatre gardiens d'une case.

         - Le bloc mélange gardiens et couronnes au sol, sans trou.
         - Un obstacle — une pièce séparée du bloc par un trou — arrête le bloc
           juste avant lui. Le vide n'est pas un obstacle.
         - Un gardien qui entre dans le vide ou hors du plateau tombe et quitte
           le jeu, en lâchant sa couronne sur sa dernière case valide.
         - Une couronne ne tombe jamais : elle survole le vide et se pose sur sa
           case d'arrivée, ou à défaut sur la dernière case d'île libre
           franchie. Elle plafonne du même coup tout ce qui la suit dans le bloc.
      ================================================================== */

      /* Pièces poussables propres à un mode de jeu (œufs du mode Rotation) :
         [{ kind, id, r, c, ref }]. Vide par défaut ; un fragment de mode la
         remplace. Ces pièces FLOTTENT : poussées, elles survolent le vide,
         ne tombent jamais et s'arrêtent au bord du plateau. */
      function poussablesDuMode() {
        return [];
      }
      function poussableDuModeAt(r, c) {
        return poussablesDuMode().find(p => p.r === r && p.c === c) || null;
      }
      function poussableDuModeParId(id) {
        return poussablesDuMode().find(p => String(p.id) === String(id)) || null;
      }

      function occupantPoussable(r, c) {
        const gardien = characterAt(r, c);
        if (gardien) return { kind: "char", ref: gardien };
        const couronne = looseArtifactAt(r, c);
        if (couronne) return { kind: "crown", ref: couronne };
        const piece = poussableDuModeAt(r, c);
        if (piece) return { kind: piece.kind, ref: piece };
        return null;
      }

      function collectPushBlock(startR, startC, dr, dc) {
        const bloc = [];
        let r = startR;
        let c = startC;
        while (inside(r, c)) {
          const occupant = occupantPoussable(r, c);
          if (!occupant) break;
          bloc.push({ kind: occupant.kind, ref: occupant.ref, r, c });
          // Un mur sépare la file : ce qui est derrière n'est pas poussé.
          if (passageBloque(r, c, r + dr, c + dc)) break;
          r += dr;
          c += dc;
        }
        return bloc;
      }

      /** Calcule, sans rien modifier, ce que produirait la poussée.
       *  Renvoie null si rien ne peut bouger. */
      function resoudrePousseeBloc(startR, startC, dr, dc, force, { depuisMur = null } = {}) {
        // Murs : on ne pousse pas à travers un mur (sauf quand c'est le mur
        // lui-même qui balaie la file, voir murs.js).
        if (depuisMur === null && passageBloque(startR - dr, startC - dc, startR, startC)) return null;
        const bloc = collectPushBlock(startR, startC, dr, dc);
        if (!bloc.length) return null;

        const demande = Math.max(1, Math.floor(force || 1));
        const tete = bloc[bloc.length - 1];

        // Le premier obstacle hors bloc plafonne la poussée. Sortir du plateau
        // n'arrête personne : c'est une chute, pas un blocage.
        let distance = demande;
        for (let pas = 1; pas <= demande; pas++) {
          const r = tete.r + dr * pas;
          const c = tete.c + dc * pas;
          if (passageBloque(r - dr, c - dc, r, c)) { distance = pas - 1; break; }
          if (!inside(r, c)) break;
          if (occupantPoussable(r, c)) { distance = pas - 1; break; }
        }
        if (distance <= 0) return null;

        // Vue d'occupation locale : le bloc se retire, puis chaque pièce
        // réserve sa case d'arrivée au fur et à mesure.
        const occupees = new Set();
        (state.characters || []).forEach(ch => occupees.add(key(ch.r, ch.c)));
        activeArtifacts().forEach(a => {
          if (!a.carrierId && Number.isFinite(a.r)) occupees.add(key(a.r, a.c));
        });
        poussablesDuMode().forEach(p => occupees.add(key(p.r, p.c)));
        bloc.forEach(m => occupees.delete(key(m.r, m.c)));

        const mouvements = [];
        let plafond = distance;

        // De la tête vers la queue : une pièce arrêtée plafonne ses suivantes.
        for (let i = bloc.length - 1; i >= 0; i--) {
          const m = bloc[i];
          if (plafond <= 0) break;

          if (m.kind === "crown") {
            let d = 0;
            const murCouronne = pasAvantMur(m.r, m.c, dr, dc, plafond);
            for (let pas = Math.min(plafond, murCouronne); pas >= 1; pas--) {
              const r = m.r + dr * pas;
              const c = m.c + dc * pas;
              if (!inside(r, c) || !isLand(r, c) || occupees.has(key(r, c))) continue;
              d = pas;
              break;
            }
            if (d <= 0) { plafond = 0; break; }
            const to = [m.r + dr * d, m.c + dc * d];
            occupees.add(key(to[0], to[1]));
            mouvements.push({ kind: "crown", id: m.ref.id, from: [m.r, m.c], to, chute: false });
            plafond = d;
            continue;
          }

          if (m.kind !== "char") {
            // Pièce flottante : elle survole le vide et s'arrête au bord.
            let d = 0;
            for (let pas = Math.min(plafond, pasAvantMur(m.r, m.c, dr, dc, plafond)); pas >= 1; pas--) {
              const r = m.r + dr * pas;
              const c = m.c + dc * pas;
              if (!inside(r, c) || occupees.has(key(r, c))) continue;
              d = pas;
              break;
            }
            if (d <= 0) { plafond = 0; break; }
            const to = [m.r + dr * d, m.c + dc * d];
            occupees.add(key(to[0], to[1]));
            mouvements.push({ kind: m.kind, id: m.ref.id, from: [m.r, m.c], to, chute: false });
            plafond = d;
            continue;
          }

          // Gardien : il avance pas à pas et tombe au premier vide rencontré.
          let vide = null;
          let d = plafond;
          for (let pas = 1; pas <= plafond; pas++) {
            const r = m.r + dr * pas;
            const c = m.c + dc * pas;
            // Garde-fou : un mur arrête le gardien avant le vide.
            if (passageBloque(r - dr, c - dc, r, c)) { d = pas - 1; break; }
            if (!inside(r, c) || !isLand(r, c)) { vide = [r, c]; d = pas - 1; break; }
          }
          const to = [m.r + dr * d, m.c + dc * d];
          if (vide) {
            // Il quitte le jeu : il ne réserve aucune case et ne plafonne rien.
            mouvements.push({ kind: "char", id: m.ref.id, from: [m.r, m.c], to, chute: true, vide });
            continue;
          }
          occupees.add(key(to[0], to[1]));
          mouvements.push({ kind: "char", id: m.ref.id, from: [m.r, m.c], to, chute: false });
          plafond = Math.min(plafond, d);
        }

        if (!mouvements.length) return null;
        const bouge = mouvements.some(mv => mv.chute || mv.from[0] !== mv.to[0] || mv.from[1] !== mv.to[1]);
        if (!bouge) return null;

        return {
          distance,
          mouvements,
          chutes: mouvements.filter(mv => mv.chute).length,
          deplaces: mouvements.filter(mv => !mv.chute).length
        };
      }

      /* ---------------------------------------------------------------------
         CATAPULTE — option du mode Personnalisé (rules.catapulte), maquette
         du 24/12 à juger en jouant (doc « La Catapulte et les idées des
         deckbuildings à plateau »).

         Une phrase de règle : pousser son propre gardien le fait VOLER, en
         ligne droite, de force + 1 cases, par-dessus tout (vide, gardiens,
         couronnes, murs). À l'arrivée :
           — case d'île libre : il atterrit debout ;
           — vide ou hors du plateau : il tombe (sa couronne reste sur sa
             case de départ, la dernière terre qu'il a touchée) ;
           — gardien ou pièce : il atterrit et la CHASSE d'une case dans le
             sens du vol, comme une poussée de force 1 (sinon, interdit) ;
           — couronne au sol : il la ramasse (un porteur ne peut pas s'y
             poser, règle du 23/10).
         Une seule Catapulte par tour ; le gardien lancé ne bouge plus et ne
         pousse plus ce tour-ci. Les autres poussées d'un allié, une fois la
         Catapulte jouée, redeviennent des poussées ordinaires.

         Le plan rendu a la forme de celui de resoudrePousseeBloc() : aperçu,
         exécution et planner le lisent sans rien savoir de plus.
         ------------------------------------------------------------------- */
      function catapulteActive(source = state) {
        return !!source?.rules?.catapulte;
      }

      function gardienLanceCeTour(gardien) {
        const lance = state?.catapulteCeTour?.lanceId;
        return lance != null && !!gardien && String(gardien.id) === String(lance);
      }

      /** undefined : ce n'est pas une Catapulte (poussée ordinaire).
       *  null : Catapulte impossible. Sinon le plan du vol. */
      function resoudreCatapulte(pousseur, startR, startC, dr, dc, force) {
        if (!pousseur || !catapulteActive() || state.catapulteCeTour) return undefined;
        const lance = characterAt(startR, startC);
        if (!lance || lance.neutre || lance.creature || lance.id === pousseur.id
          || lance.player == null || lance.player < 0 || !memeEquipe(lance.player, pousseur.player)) return undefined;

        // Portée : force + 1 (proposée) ; rules.catapultePortee = "exacte" la ramène à la force (banc).
        const portee = Math.max(1, Math.floor(force || 1)) + (state.rules?.catapultePortee === "exacte" ? 0 : 1);
        const ar = startR + dr * portee;
        const ac = startC + dc * portee;
        const depart = [startR, startC];
        const base = { distance: portee, catapulte: true, lanceId: lance.id, depart, arrivee: [ar, ac] };

        if (!inside(ar, ac) || !isLand(ar, ac)) {
          return { ...base, chutes: 1, deplaces: 0,
            mouvements: [{ kind: "char", id: lance.id, from: depart, to: depart, chute: true, vide: [ar, ac], vol: true }] };
        }
        if (porteurBloqueParCouronne(lance, ar, ac)) return null;

        let chasse = null;
        const occupant = occupantPoussable(ar, ac);
        if (occupant && occupant.kind !== "crown") {
          // Le vol passe par-dessus les murs : seul compte ce qui est devant l'arrivée.
          chasse = resoudrePousseeBloc(ar, ac, dr, dc, 1, { depuisMur: "catapulte" });
          const libere = chasse && chasse.mouvements.some(mv => mv.from[0] === ar && mv.from[1] === ac
            && (mv.chute || mv.to[0] !== ar || mv.to[1] !== ac));
          if (!libere) return null;
        }

        const mouvements = [...(chasse ? chasse.mouvements : []),
          { kind: "char", id: lance.id, from: depart, to: [ar, ac], chute: false, vol: true }];
        return { ...base, mouvements,
          chutes: mouvements.filter(mv => mv.chute).length,
          deplaces: mouvements.filter(mv => !mv.chute).length,
          chasse: !!chasse };
      }

      /** Poussée vue depuis le pousseur : Catapulte si elle s'applique,
       *  sinon la poussée ordinaire. Pour l'aperçu et le planner. */
      function resoudrePousseeDe(pousseur, startR, startC, dr, dc, force) {
        const vol = resoudreCatapulte(pousseur, startR, startC, dr, dc, force);
        return vol === undefined ? resoudrePousseeBloc(startR, startC, dr, dc, force) : vol;
      }

      /** Nombre de pas possibles avant le premier mur (plafonné). */
      function pasAvantMur(r, c, dr, dc, plafond) {
        if (!mursActifs()) return plafond;
        for (let pas = 1; pas <= plafond; pas++) {
          if (passageBloque(r + dr * (pas - 1), c + dc * (pas - 1), r + dr * pas, c + dc * pas)) return pas - 1;
        }
        return plafond;
      }

      /** Applique un plan produit par resoudrePousseeBloc(). */
      function appliquerPousseeBloc(plan, dr, dc) {
        if (!plan) return false;
        for (const mv of plan.mouvements) {
          if (mv.kind === "crown") {
            const couronne = artifactById(mv.id);
            if (!couronne) continue;
            couronne.r = mv.to[0];
            couronne.c = mv.to[1];
            continue;
          }
          if (mv.kind !== "char") {
            const piece = poussableDuModeParId(mv.id);
            if (piece?.ref) { piece.ref.r = mv.to[0]; piece.ref.c = mv.to[1]; }
            continue;
          }
          const gardien = characterById(mv.id);
          if (!gardien) continue;
          if (mv.chute) {
            // La dernière case valide reçoit la couronne éventuellement portée.
            removeCharacterFromGame(gardien, mv.to[0], mv.to[1], {
              dr, dc, toR: mv.vide[0], toC: mv.vide[1]
            });
            continue;
          }
          gardien.r = mv.to[0];
          gardien.c = mv.to[1];
          resolveArtifactForCharacter(gardien);
        }
        return true;
      }

      /* ==================================================================
         2 CONTRE 2, DIAGONALE D'ÉQUIPE — gardiens et couronnes en commun

         Avec les villages d'équipe (J1+J3, J2+J4), l'équipe joue comme un
         seul camp : chaque joueur commande aussi les gardiens de son
         coéquipier, et une couronne validée compte pour les deux.

         Plutôt que de réécrire chaque contrôle « ce gardien est-il à moi ? »
         (interface, IA, planner), on confie au début de chaque tour tous les
         gardiens de l'équipe au joueur qui prend la main (char.player). Le
         camp d'origine reste dans char.proprietaire, qui ne sert qu'à
         l'apparence et au plafond de gardiens par joueur.
      ================================================================== */
      function gardiensPartages() {
        return !!state?.rules?.gardiensPartages && state.players?.length === 4;
      }

      function memeEquipe(a, b) {
        return a === b || (gardiensPartages() && a % 2 === b % 2);
      }

      function proprietaireGardien(char) {
        return char?.proprietaire ?? char?.player;
      }

      function confierGardiensEquipe(playerId) {
        if (!gardiensPartages()) return;
        (state.characters || []).forEach(char => {
          if (char.player === playerId || !memeEquipe(char.player, playerId)) return;
          char.proprietaire ??= char.player;
          char.player = playerId;
        });
      }

      /* ==================================================================
         MINION NEUTRE (maquette, ?minion=1) — un gardien qui n'appartient à
         personne. Au début de chaque tour, il passe aux mains du joueur qui
         prend la main (char.player), comme les gardiens d'équipe du 2 contre
         2 : chacun le joue avec ses cartes (déplacer, pousser, passe, magie).
         Il peut porter une couronne et faire ou recevoir des passes, mais il
         ne marque jamais (turns.js). Choix de Taekun, 2026-11-09.
      ================================================================== */
      const MINION_NEUTRE_ACTIF = (() => {
        try { return /[?&]minion=1(&|$)/.test(location.search); } catch (_) { return false; }
      })();

      function estNeutre(char) { return !!char?.neutre; }

      function installerMinionNeutre() {
        const demande = MINION_NEUTRE_ACTIF || !!state?.rotation?.choixCreatures?.neutres?.includes("minion");
        if (!demande || !state || state.quick || state.puzzle) return;
        if ((state.characters || []).some(estNeutre)) return;
        // Case libre la plus proche du sanctuaire, sur la terre ferme.
        let meilleure = null;
        for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) {
          if (!isLand(r, c) || characterAt(r, c) || looseArtifactAt(r, c)) continue;
          const d = Math.abs(r - CENTER.r) + Math.abs(c - CENTER.c);
          if (!meilleure || d < meilleure.d) meilleure = { r, c, d };
        }
        if (!meilleure) return;
        state.characters.push({ id: "minion-neutre", player: state.currentPlayer, neutre: true, r: meilleure.r, c: meilleure.c });
      }

      function confierMinionNeutre(playerId) {
        installerMinionNeutre();
        (state.characters || []).forEach(char => { if (estNeutre(char)) char.player = playerId; });
      }

      /* ==================================================================
         BLOCAGE DE ZONE (règle V67)

         Un gardien adverse posté sur l'une des trois cases d'un village y
         interdit toute validation, même si le porteur se tient sur une autre
         case de ce village. Le blocage est propre à chaque village : occuper
         un village ne neutralise pas le second, à l'opposé du plateau.
      ================================================================== */
      function villageCellsContaining(player, r, c) {
        for (const village of villagesForPlayer(player)) {
          const cells = cornerCrownCellsForVillage(village);
          if (cells.some(([vr, vc]) => vr === r && vc === c)) return cells;
        }
        return null;
      }

      function validationBloqueeParAdversaire(player, r, c) {
        const cells = villageCellsContaining(player, r, c);
        if (!cells) return false;
        return cells.some(([vr, vc]) => {
          const occupant = characterAt(vr, vc);
          return !!occupant && occupant.player !== player.id;
        });
      }

      /* ==================================================================
         PLATEAU SATURÉ — fin de partie (règle V68)

         Poser une île est obligatoire à chaque tour. Quand plus aucune forme
         ne trouve où se poser, la partie ne peut plus avancer : elle s'arrête
         et le joueur qui a validé le plus de couronnes l'emporte ; à égalité,
         celui qui a une couronne au plus près de son village (sinon nul).

         On raisonne sur le PLATEAU, pas sur les stocks : « il n'y a plus de
         place » veut dire qu'aucune forme du jeu ne tient nulle part, quel que
         soit ce qu'il reste en réserve. Un stock épuisé — ou dont aucune forme
         restante ne tient plus — rend seulement la pose facultative pour ce
         joueur : voir poseImpossiblePour.
      ================================================================== */
      function plateauSansPlace() {
        if (!state) return false;
        // Une seule forme qui tient suffit à prouver que la partie continue.
        return !Object.keys(SHAPES).some(formeTientSurPlateau);
      }

      /** Vrai si la forme tient quelque part sur les cases libres, dans l'une
       *  de ses rotations — et de ses miroirs pour une forme retournable, comme
       *  le permet la pose humaine (flipSelectedIsland). */
      function formeTientSurPlateau(shapeKey) {
        const shape = SHAPES[shapeKey];
        if (!shape) return false;
        const depart = normalizeShape(shape.cells);
        const orientations = shape.flippable
          ? [depart, normalizeShape(depart.map(([r, c]) => [r, -c]))]
          : [depart];
        const vues = new Set();
        for (let rotated of orientations) {
          for (let rotation = 0; rotation < 4; rotation++) {
            const signature = rotated.map(([r, c]) => `${r},${c}`).sort().join("|");
            if (!vues.has(signature)) {
              vues.add(signature);
              const hauteur = Math.max(...rotated.map(([r]) => r)) + 1;
              const largeur = Math.max(...rotated.map(([, c]) => c)) + 1;
              for (let r = 0; r <= GRID - hauteur; r++) {
                for (let c = 0; c <= GRID - largeur; c++) {
                  if (!rotated.some(([dr, dc]) => isLand(r + dr, c + dc))) return true;
                }
              }
            }
            rotated = normalizeShape(rotated.map(([r, c]) => [c, -r]));
          }
        }
        return false;
      }

      /** Pose FACULTATIVE pour ce joueur : aucune forme qui lui reste en stock
       *  (shapeLimitPerOwner) ne tient plus sur le plateau, alors que d'autres
       *  formes y tiendraient encore — sinon plateauSansPlace aurait déjà
       *  terminé la partie. Sans cette levée, un joueur humain restait bloqué :
       *  « Fin du tour » exigeait une pose que plus rien ne permettait, et seul
       *  le minuteur de tour débloquait la situation.
       *
       *  Le planner Expert l'ignorait aussi : il n'acceptait comme fin de tour
       *  qu'un état où l'île était posée, rendait un plan vide et laissait la
       *  main à la logique historique pour tout le reste de la partie. La
       *  recherche l'appelle souvent : grille de terre (avecGrilleTerre). */
      function poseImpossiblePour(playerId) {
        if (!state) return false;
        const limite = shapeLimitPerOwner();
        return avecGrilleTerre(() => !Object.keys(SHAPES).some(shapeKey =>
          (!limite || shapeUsageCountForOwner(playerId, shapeKey) < limiteDeForme(shapeKey))
          && formeTientSurPlateau(shapeKey)
        ));
      }

      /* ---------------------------------------------------------------------
         RÈGLES DE PARTIE RÉGLABLES (mode personnalisé)

         Trois réglages, tous lus dans `state.rules`, dont les valeurs par
         défaut redonnent exactement la partie classique :
         — `paquet` : nombre de cartes Déplacer / Pousser / Magie du paquet
           (classique : 8 / 4 / 1, voir CARD_BLUEPRINTS) ;
         — `cartesPiochees` : main tirée au début du tour, de 5 à 8 ;
         — `ilesPayantes` : poser une île coûte 2 cartes ; en échange, la pose
           n'est plus obligatoire. Une seule île par tour, comme avant, et le
           gardien apparaît toujours sur l'île posée ;
         — `gardienRetireAuPoint` : l'ancienne règle, où le gardien qui valide
           une couronne quitte le jeu. Par défaut il reste sur son village ;
         — `validationImmediate` : la couronne est validée dès que son porteur
           arrive sur une case de son village, pendant le tour du joueur qui la
           porte, sans attendre le début de son tour suivant.
         La partie classique, les tutoriels et les énigmes n'ont aucune de ces
         clés : chaque lecteur retombe sur la valeur classique.
         ------------------------------------------------------------------- */
      const PIOCHE_CLASSIQUE = 5;
      const PIOCHE_MIN = 5;
      const PIOCHE_MAX = 8;
      const COUT_ILE_PAYANTE = 2;
      const PAQUET_LIMITES = { MOVE: [2, 12], PUSH: [0, 8], MAGIC: [0, 5] };

      function cartesPiocheesParTour(source = state) {
        const n = Math.round(Number(source?.rules?.cartesPiochees));
        return Number.isFinite(n) && n > 0 ? Math.max(PIOCHE_MIN, Math.min(PIOCHE_MAX, n)) : PIOCHE_CLASSIQUE;
      }

      /** Paquet classique, ou celui que les règles de la partie fixent. */
      function compositionPaquet(rules = state?.rules) {
        const choisi = rules?.paquet;
        if (!choisi) return CARD_BLUEPRINTS.slice();
        return ["MOVE", "PUSH", "MAGIC"].flatMap(type => {
          const [min, max] = PAQUET_LIMITES[type];
          const n = Math.max(min, Math.min(max, Math.round(Number(choisi[type])) || 0));
          return Array(n).fill(type);
        });
      }

      function ilesPayantes(source = state) {
        return !!source?.rules?.ilesPayantes;
      }

      function gardienRetireAuPoint(source = state) {
        return !!source?.rules?.gardienRetireAuPoint;
      }

      function validationImmediate(source = state) {
        return !!source?.rules?.validationImmediate;
      }

      /** La pose du tour est-elle faite, ou n'est-elle pas exigée ? C'est ce
       *  qui autorise à finir le tour, et au planner à s'arrêter. */
      function obligationIleRemplie(source = state) {
        return !!source?.islandPlacedThisTurn || ilesPayantes(source);
      }

      /** Cartes jouables (main et réserve) que le joueur peut engager. */
      function cartesDisponibles(player) {
        return ["MOVE", "PUSH", "MAGIC"].reduce((total, type) => total + availableActionCount(type, player), 0);
      }

      /** Le joueur peut-il payer une île ? Toujours vrai hors îles payantes. */
      function peutPayerIle(player) {
        return !ilesPayantes() || cartesDisponibles(player) >= COUT_ILE_PAYANTE;
      }

      /* Ordre de paiement : Déplacer d'abord (le paquet en compte le plus),
         puis Pousser, puis Magie — la carte la plus rare part en dernier. Une
         règle fixe et annoncée vaut mieux qu'un choix à chaque pose : en jeu de
         plateau, on défausserait simplement deux cartes au choix. */
      const ORDRE_PAIEMENT_ILE = ["MOVE", "PUSH", "MAGIC"];

      /** Prélève le coût d'une île ; rend les types payés, ou null. */
      function payerIle(player) {
        if (!ilesPayantes()) return [];
        if (!player || cartesDisponibles(player) < COUT_ILE_PAYANTE) return null;
        const payes = [];
        for (const type of ORDRE_PAIEMENT_ILE) {
          while (payes.length < COUT_ILE_PAYANTE && availableActionCount(type, player) > 0) {
            if (consumeAvailableActions(type, 1, player) < 1) break;
            payes.push(type);
          }
        }
        return payes;
      }

      /** FIN PAR POSE IMPOSSIBLE — règle unique, lue au début de chaque tour
       *  (jeu, self-play, simulation du planner). Dès que le joueur qui prend
       *  la main ne peut plus poser d'île — plateau saturé, aucune forme de son
       *  stock qui tienne, stock épuisé, ou limite d'îles de la partie atteinte —
       *  la partie s'arrête et le plus de couronnes l'emporte (égalité : départage
       *  par la couronne la plus proche de son village, sinon nul).
       *  Jusqu'au 30/09, seule la saturation du plateau entier arrêtait la
       *  partie ; pour un seul joueur, la pose devenait facultative et la
       *  partie continuait. Tutoriels et énigmes suivent leurs propres règles. */
      function finParPoseImpossible(playerId) {
        if (!state) return false;
        if (plateauSansPlace()) return true;
        if (state.tutorial || state.puzzle || state.quick) return false;
        const ecran = typeof els === "object" && els && els.gameScreen && els.gameScreen.classList;
        if (ecran && ["tutorial-on", "tutorial-discovery", "tutorial-eveil", "puzzle-on"]
          .some(mode => ecran.contains(mode))) return false;
        return islandLimitReachedForPlayer(playerId) || poseImpossiblePour(playerId);
      }

      /** Vainqueur au décompte des couronnes, ou null si personne ne domine.
       *  À égalité de couronnes validées, départage (décisions des 18 et 19/10) :
       *  gagne le joueur qui a une couronne au plus près de son propre village —
       *  en cases orthogonales, jusqu'à la case de validation la plus proche.
       *  Toute couronne en jeu compte, portée ou posée au sol, quel que soit son
       *  porteur. À distance égale, le match reste nul. */
      function vainqueurAuxCouronnes() {
        /* Équipe à couronnes communes : les deux coéquipiers ont toujours le
           même score, ce n'est pas une égalité. On compare J1 à J2. */
        const scores = (gardiensPartages() ? state.players.slice(0, 2) : state.players || [])
          .map(p => p.score || 0);
        const meilleur = Math.max(...scores);
        const exaequo = scores.map((s, i) => s === meilleur ? i : -1).filter(i => i >= 0);
        if (exaequo.length === 1) return exaequo[0];
        const distances = exaequo.map(distanceCouronneAuVillage);
        const plusProche = Math.min(...distances);
        if (!Number.isFinite(plusProche)) return null;
        const premiers = exaequo.filter((_, i) => distances[i] === plusProche);
        return premiers.length === 1 ? premiers[0] : null;
      }

      /** Distance (cases orthogonales) entre la couronne en jeu la plus proche
       *  — portée ou au sol — et une case de validation du camp de `joueurId` ;
       *  Infinity s'il n'y a aucune couronne en jeu. Camp = le joueur seul, ou
       *  toute l'équipe quand les gardiens sont partagés. */
      function distanceCouronneAuVillage(joueurId) {
        const camp = (state.players || []).filter(p => memeEquipe(p.id, joueurId));
        const cases = camp.flatMap(p => crownValidationCellsForPlayer(p));
        let meilleure = Infinity;
        activeArtifacts().forEach(couronne => {
          // Une couronne portée ne met pas à jour ses r/c : c'est son porteur.
          const porteur = couronne.carrierId
            ? (state.characters || []).find(ch => ch.id === couronne.carrierId) : null;
          const r = porteur ? porteur.r : couronne.r;
          const c = porteur ? porteur.c : couronne.c;
          cases.forEach(([vr, vc]) => {
            meilleure = Math.min(meilleure, Math.abs(r - vr) + Math.abs(c - vc));
          });
        });
        return meilleure;
      }

