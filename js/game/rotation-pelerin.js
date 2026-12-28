      /* =====================================================================
         MODE ROTATION — but PÈLERIN (maquette du 24/12, règles du doc
         « Deckbuilding dans Ilyos — propositions », section Pèlerin).

         — Un pèlerin neutre part du sanctuaire. Personne ne le commande ni ne
           le porte : on ne peut que le POUSSER (cartes Pousser, une case par
           carte, comme un gardien).
         — À chaque fin de tour, il marche de 2 cases dans le sens de sa
           dernière poussée, tant que la case est une terre libre (sinon il
           s'arrête). Une flèche au sol montre son prochain pas.
         — Il entre sur une des 3 cases d'un de tes villages : tu gagnes.
         — Poussé dans le vide, il tombe et revient au sanctuaire.
         — Pose classique, pas de couronnes. Fin de secours : plus de place
           pour poser, ou 14 manches. Gagne le camp dont un village est le
           plus près du pèlerin ; égalité : match nul.

         — Départ « Chemin » (28/12) : un plateau préparé, en miroir. Une allée
           part du sanctuaire vers chaque bord ; au bout, un côté mène chez
           l'un, l'autre côté chez l'autre. Il manque une île à chaque
           branche : dès le premier tour, on choisit entre pousser, se
           poster au carrefour ou bâtir sa branche (la pose est facultative et
           coûte 2 cartes). Départ « Libre » :
           plateau vide, comme avant.

         Le pèlerin est un personnage de `state.characters` (player -1,
         creature "pelerin") : déplacements bloqués, poussées, chutes et
         rotations d'île le traitent comme une pièce du plateau, et le
         planner le voit dans ses simulations. `state.rotation.pelerinDir`
         (sens du prochain pas) est toujours remplacé, jamais modifié en
         place : un clone de simulation partage state.rotation.
         ===================================================================== */
      const PELERIN_MANCHES = 14;
      /* Cases parcourues à chaque fin de tour (24/12 : 1 case rendait les
         parties trop lentes à démarrer, 9 cases du sanctuaire aux villages). */
      const PELERIN_PAS = 2;

      /* Départ « Chemin » : la moitié du joueur 1, l'autre est son miroir
         (buildSymmetricPreset, comme les duels symétriques). Une disposition
         par taille : étirée du 11×11 au 13×13, l'allée ne touchait plus le
         sanctuaire. */
      const PELERIN_CHEMIN = {
        11: {
          iles: [
            [[0, 1], [1, 1], [1, 2]],
            [[10, 9], [9, 9], [9, 8]],
            [[3, 1], [3, 2], [4, 1], [4, 2]],
            [[7, 9], [7, 8], [6, 9], [6, 8]],
            [[5, 1], [5, 2], [5, 3]],
            [[3, 4], [4, 4], [4, 3]],
            [[7, 6], [6, 6], [6, 7]]
          ],
          gardiens: [[1, 1], [9, 9], [4, 3]]
        },
        13: {
          iles: [
            [[0, 1], [1, 1], [1, 2]],
            [[12, 11], [11, 11], [11, 10]],
            [[3, 1], [4, 1], [5, 1], [5, 2]],
            [[9, 11], [8, 11], [7, 11], [7, 10]],
            [[6, 1], [6, 2], [6, 3], [6, 4]],
            [[5, 5], [5, 4], [5, 3]],
            [[7, 7], [7, 8], [7, 9]]
          ],
          gardiens: [[1, 1], [11, 11], [5, 3]]
        }
      };

      function butPelerin(source = state) {
        return source?.rotation?.but === "pelerin";
      }

      function pelerinPerso(source = state) {
        return (source?.characters || []).find(g => g.creature === "pelerin") || null;
      }

      /** Case de terre libre la plus proche du sanctuaire. */
      function pelerinCaseDepart() {
        let meilleure = null;
        for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) {
          if (!isLand(r, c) || characterAt(r, c) || looseArtifactAt(r, c) || poussableDuModeAt(r, c)) continue;
          const d = Math.abs(r - CENTER.r) + Math.abs(c - CENTER.c);
          if (!meilleure || d < meilleure.d) meilleure = { r, c, d };
        }
        return meilleure ? [meilleure.r, meilleure.c] : [CENTER.r, CENTER.c];
      }

      function pelerinPoser() {
        const [r, c] = pelerinCaseDepart();
        const n = (state.rotation.pelerinNumero || 0) + 1;
        state.rotation = { ...state.rotation, pelerinNumero: n, pelerinDir: null };
        state.characters.push({ id: n === 1 ? "pelerin" : `pelerin-${n}`, player: -1, creature: "pelerin", r, c });
      }

      function pelerinMettreEnPlaceChemin() {
        const depart = PELERIN_CHEMIN[GRID];
        if (!state || state.players.length !== 2 || !depart) return;
        const { islands, characters } = buildSymmetricPreset(depart.iles, depart.gardiens, GRID);
        // fromSetup : ces îles ne comptent pas dans les îles posées du joueur.
        state.islands = islands.map((ile, i) => ({ ...ile, fromSetup: true, visualVariant: i % ISLAND_VISUAL_VARIANTS.length }));
        state.characters = characters;
        state.nextIslandId = Math.max(...islands.map(ile => ile.id)) + 1;
        state.nextCharId = 200;
        /* Pose facultative, à 2 cartes : avec la pose obligatoire, ce plateau
           déjà garni était plein vers le tour 18, avant que le pèlerin
           n'arrive (6 parties d'Expert sur 9, bancs du 28/12). */
        state.rules = { ...(state.rules || {}), ilesPayantes: true };
      }

      /* Appelé par rotationInstaller (rotation.js). */
      function pelerinInstaller(variante = null) {
        Object.assign(state.rotation, {
          manches: PELERIN_MANCHES, pelerinDir: null, pelerinNumero: 0,
          ...(variante === "chemin" ? { variante: "chemin" } : {})
        });
        if (variante === "chemin") pelerinMettreEnPlaceChemin();
        state.rules = { ...(state.rules || {}), disableSecondCrown: true };
        rotationRangerCouronnes();
        if (!pelerinPerso()) pelerinPoser();
      }

      function pelerinGardiens(source = state) {
        return (source.characters || []).filter(g => !g.creature && !estNeutre(g) && source.players[g.player]);
      }

      function pelerinCasesVillages(joueur) {
        return villagesForPlayer(joueur).flatMap(v => cornerCrownCellsForVillage(v));
      }

      /** Distance (cases, à vol d'oiseau) de la case au village le plus
       *  proche du joueur. */
      function pelerinDistance(joueur, r, c) {
        const cases = pelerinCasesVillages(joueur);
        if (!cases.length) return 40;
        let best = Infinity;
        cases.forEach(([vr, vc]) => { best = Math.min(best, Math.abs(vr - r) + Math.abs(vc - c)); });
        return best;
      }

      /** Joueur dont un village contient la case, ou null. */
      function pelerinProprioCase(r, c) {
        return (state.players || []).find(p => pelerinCasesVillages(p).some(([vr, vc]) => vr === r && vc === c)) || null;
      }

      function pelerinVictoire(gagnant) {
        if (!gagnant || (state.winner !== null && state.winner !== undefined)) return;
        state.players.forEach(p => { if (memeEquipe(p.id, gagnant.id)) p.score = 1; });
        state.winner = gagnant.id;
        if (ilyosSimulationActive) return;
        stopTurnTimer();
        triggerScoreAnimation(gagnant.id);
        playVictoryCelebration(gagnant.id);
        setTimeout(() => showVictory(gagnant, `${gagnant.name} a guidé le pèlerin jusqu’à son village.`), 1500);
      }

      function pelerinVerifier() {
        if (!butPelerin() || (state.winner !== null && state.winner !== undefined)) return;
        const p = pelerinPerso();
        if (!p) { pelerinPoser(); return; }
        const proprio = pelerinProprioCase(p.r, p.c);
        if (proprio) pelerinVictoire(proprio);
      }

      /** La case où le pèlerin ira en fin de tour, ou null. */
      function pelerinProchainPas(source = state) {
        const p = pelerinPerso(source);
        const dir = source?.rotation?.pelerinDir;
        if (!p || !dir) return null;
        const r = p.r + dir[0], c = p.c + dir[1];
        if (!inside(r, c) || !isLand(r, c)) return null;
        if (characterAt(r, c) || looseArtifactAt(r, c) || poussableDuModeAt(r, c)) return null;
        if (passageBloque(p.r, p.c, r, c)) return null;
        return [r, c];
      }

      /** Case où le pèlerin finira son pas de fin de tour (lui-même s'il ne
       *  bouge pas), sans rien modifier. */
      function pelerinArrivee(source = state) {
        const p = pelerinPerso(source);
        if (!p) return null;
        const r0 = p.r, c0 = p.c;
        try {
          for (let i = 0; i < PELERIN_PAS; i++) {
            const vers = pelerinProchainPas(source);
            if (!vers) break;
            p.r = vers[0]; p.c = vers[1];
          }
          return [p.r, p.c];
        } finally { p.r = r0; p.c = c0; }
      }

      /* Poussée : on retient le sens. Les autres noyaux : vérifier l'arrivée
         (une rotation d'île peut porter le pèlerin jusqu'à un village). */
      const pelerinPushBase = applyPushCore;
      applyPushCore = function applyPushCorePelerin(pusherId, r, c, force) {
        if (!butPelerin()) return pelerinPushBase.apply(this, arguments);
        const pousseur = characterById(pusherId);
        const avant = pelerinPerso();
        const depuis = avant ? [avant.r, avant.c, avant.id] : null;
        const resultat = pelerinPushBase.apply(this, arguments);
        if (resultat && pousseur && depuis) {
          const apres = pelerinPerso();
          if (apres && apres.id === depuis[2] && (apres.r !== depuis[0] || apres.c !== depuis[1])) {
            state.rotation = { ...state.rotation, pelerinDir: [Math.sign(r - pousseur.r), Math.sign(c - pousseur.c)] };
          }
        }
        if (resultat) pelerinVerifier();
        return resultat;
      };
      [
        [f => (applyMoveCore = f), () => applyMoveCore],
        [f => (applyMagicRotationCore = f), () => applyMagicRotationCore],
        [f => (applyIslandPlacementCore = f), () => applyIslandPlacementCore]
      ].forEach(([ecrire, lire]) => {
        const base = lire();
        ecrire(function pelerinNoyau() {
          const resultat = base.apply(this, arguments);
          if (resultat && butPelerin()) pelerinVerifier();
          return resultat;
        });
      });

      /* Chute : il revient au sanctuaire, sans butin ni récompense. */
      const pelerinRemoveBase = removeCharacterFromGame;
      removeCharacterFromGame = function removeCharacterFromGamePelerin(char, dropR = null, dropC = null, fallDirection = null) {
        if (char?.creature !== "pelerin") return pelerinRemoveBase.apply(this, arguments);
        if (!ilyosSimulationActive) {
          queueKayKitCharacterFall(char.id, fallDirection);
          if (fallDirection) playSfx("fall", { c: char.c, delay: .08 });
        }
        state.characters = state.characters.filter(ch => ch.id !== char.id);
        if (butPelerin()) {
          pelerinPoser();
          if (!ilyosSimulationActive) setTimeout(() => showToast("Le pèlerin tombe dans le vide et revient au sanctuaire."), 700);
        }
      };

      /* Une poussée de force 3 tue les créatures (rotation-creatures.js) :
         jamais le pèlerin, qui avance simplement. */
      const pelerinResoudreBase = resoudrePousseeBloc;
      resoudrePousseeBloc = function resoudrePousseeBlocPelerin() {
        const plan = pelerinResoudreBase.apply(this, arguments);
        if (!plan || !butPelerin()) return plan;
        plan.mouvements.forEach(mv => {
          if (!mv.tuee || characterById(mv.id)?.creature !== "pelerin") return;
          mv.tuee = false;
          mv.chute = false;
          plan.chutes--;
          plan.deplaces++;
        });
        return plan;
      };

      /* Fin de tour : le pas du pèlerin. Le même passage sert à la partie,
         au self-play et à l'anticipation du planner. */
      const pelerinPassageBase = applyPassageTourCore;
      applyPassageTourCore = function applyPassageTourCorePelerin(...args) {
        if (butPelerin() && (state.winner === null || state.winner === undefined)) {
          const p = pelerinPerso();
          const releve = !ilyosSimulationActive && typeof tourAdverseFinDeTour === "function";
          const avant = releve ? snapshotState() : null;
          const de = p ? [p.r, p.c] : null;
          const chemin = [];
          for (let i = 0; p && i < PELERIN_PAS && (state.winner === null || state.winner === undefined); i++) {
            const vers = pelerinProchainPas();
            if (!vers) break;
            p.r = vers[0];
            p.c = vers[1];
            chemin.push(vers);
            pelerinVerifier();
          }
          if (chemin.length && !ilyosSimulationActive) {
            const vers = chemin[chemin.length - 1];
            if (isKayKitBoardActive() && !kaykitReducedMotion()) {
              queueKayKitActionAnimation(p.id, "move", 500 + 300 * chemin.length, { r: vers[0], c: vers[1] }, chemin, null, de);
            }
            // Rejeu du tour adverse : le pas fait partie de la fin du tour.
            if (releve) tourAdverseFinDeTour({ type: "loups-pas", pas: [{ id: p.id, de, vers }] }, avant);
          }
        }
        return pelerinPassageBase.apply(this, args);
      };

      /* ---------- Fin de secours ------------------------------------------ */
      function pelerinVainqueurSecours() {
        const p = pelerinPerso();
        if (!p) return null;
        const joueurs = gardiensPartages() ? state.players.slice(0, 2) : state.players;
        const d = joueurs.map(j => pelerinDistance(j, p.r, p.c));
        const best = Math.min(...d);
        const tete = joueurs.filter((_, i) => d[i] === best);
        return tete.length === 1 ? tete[0].id : null;
      }

      function pelerinFinSecours(cause) {
        if (ilyosSimulationActive) return;
        stopTurnTimer();
        if (state.winner === MATCH_NUL) {
          setTimeout(() => showEgalite("Le pèlerin est à égale distance des deux camps"), 900);
          return;
        }
        const gagnant = state.players[state.winner];
        if (!gagnant) return;
        const p = pelerinPerso();
        playVictoryCelebration(gagnant.id);
        setTimeout(() => showVictory(gagnant, `${cause} : le pèlerin était le plus près d’un village de ${gagnant.name}${p ? ` (${pelerinDistance(gagnant, p.r, p.c)} cases)` : ""}.`), 1500);
      }

      const pelerinScoreDebutBase = scoreCrownsAtTurnStart;
      scoreCrownsAtTurnStart = function scoreCrownsAtTurnStartPelerin(player, options = {}) {
        if (!butPelerin()) return pelerinScoreDebutBase(player, options);
        if (options.immediat || state.winner !== null) return 0;
        if ((state.round || 1) > (state.rotation.manches || PELERIN_MANCHES)) {
          const v = pelerinVainqueurSecours();
          state.winner = v === null ? MATCH_NUL : v;
          pelerinFinSecours(`${state.rotation.manches || PELERIN_MANCHES} manches jouées`);
        }
        return 0;
      };

      const pelerinVainqueurBase = vainqueurAuxCouronnes;
      vainqueurAuxCouronnes = function vainqueurAuxCouronnesPelerin() {
        return butPelerin() ? pelerinVainqueurSecours() : pelerinVainqueurBase();
      };
      const pelerinPleinBase = terminerPartiePlateauPlein;
      terminerPartiePlateauPlein = function terminerPartiePlateauPleinPelerin() {
        if (!butPelerin()) return pelerinPleinBase();
        pelerinFinSecours(plateauSansPlace() ? "Plus aucune île ne peut être posée" : `${currentPlayer()?.name || "Un joueur"} ne peut plus poser d’île`);
      };

      /* HUD : une silhouette à la couleur du camp et la distance qui sépare
         le pèlerin du village le plus proche. */
      const pelerinScoreHudBase = rotationScoreHud;
      rotationScoreHud = function rotationScoreHudPelerin(joueur) {
        if (!butPelerin() || !joueur) return pelerinScoreHudBase(joueur);
        const couleur = joueur.color || PLAYER_COLORS[joueur.id] || "#e8c98a";
        const p = pelerinPerso();
        const d = p ? pelerinDistance(joueur, p.r, p.c) : null;
        return `<span class="hud-v2-balises-score hud-v2-pelerin-score" title="Cases entre le pèlerin et ton village le plus proche">`
          + `<span class="hud-v2-pelerin-icone" aria-hidden="true" style="--camp:${couleur}"></span>`
          + `<b>${d === null ? "–" : d}</b></span>`;
      };

      const pelerinBeginTurnBase = beginTurn;
      beginTurn = function beginTurnPelerin() {
        const resultat = pelerinBeginTurnBase();
        if (!butPelerin() || ilyosSimulationActive || state.winner !== null) return resultat;
        const manches = state.rotation.manches || PELERIN_MANCHES;
        if (state.turn === 1 && !state.rotation.annonce) {
          state.rotation.annonce = true;
          syncKayKitScene?.();
          setTimeout(() => showToast(`Rotation · Pèlerin : pousse le pèlerin jusqu’à un de tes villages. À chaque fin de tour, il marche de 2 cases dans le sens de sa dernière poussée. ${manches} manches.${ilesPayantes() ? " Poser une île est facultatif et coûte 2 cartes." : ""}`), 1400);
        } else if (state.round === manches && debutDeManche() && !state.rotation.derniereManche) {
          state.rotation.derniereManche = true;
          setTimeout(() => showToast("Dernière manche : le village le plus proche du pèlerin l’emporte."), 1200);
        }
        return resultat;
      };

      /* ---------- IA ------------------------------------------------------- */
      /* Évaluation provisoire de la maquette : où sera le pèlerin après son
         pas, qui est posté pour le pousser vers chez soi, gardiens en jeu et
         exposés au vide. À régler au banc si le mode est retenu. */
      const PELERIN_POIDS = { distance: 300, poste: 260, posteAdverse: 380, approche: 150, gardien: 220, expose: 380, cible: 220, carte: 130 };

      function pelerinEvaluer(playerId) {
        const moi = state.players[playerId];
        if (!moi) return 0;
        if (state.winner !== null && state.winner !== undefined) {
          if (state.winner === MATCH_NUL) return 0;
          return memeEquipe(state.winner, playerId) ? 1e7 : -1e7;
        }
        const p = pelerinPerso();
        const adverse = state.players.find(j => !memeEquipe(j.id, playerId));
        let valeur = 0;
        if (p && adverse) {
          const pas = pelerinArrivee() || [p.r, p.c];
          /* Distance par la terre (une case vide coûte 3, comme dans la
             Traversée) : le pèlerin ne franchit pas le vide, il faut lui
             bâtir le chemin. À vol d'oiseau, le CPU ne posait jamais l'île
             qui l'aurait fait sortir du sanctuaire. */
          const dm = Math.min(40, traverseeDistance(pas[0], pas[1], pelerinCasesVillages(moi)));
          const da = Math.min(40, traverseeDistance(pas[0], pas[1], pelerinCasesVillages(adverse)));
          valeur += (da - dm) * PELERIN_POIDS.distance;
          // Gardiens collés au pèlerin, prêts à le pousser vers leur village.
          (state.characters || []).forEach(g => {
            if (g.creature || !state.players[g.player]) return;
            if (Math.abs(g.r - p.r) + Math.abs(g.c - p.c) !== 1) return;
            const camp = memeEquipe(g.player, playerId) ? moi : adverse;
            const vr = p.r + (p.r - g.r), vc = p.c + (p.c - g.c);
            const gain = pelerinDistance(camp, p.r, p.c) - pelerinDistance(camp, vr, vc);
            if (gain <= 0) return;
            valeur += camp === moi ? gain * PELERIN_POIDS.poste : -gain * PELERIN_POIDS.posteAdverse;
          });
          /* Approche : sans elle, aucun gardien ne quittait son village (le
             score ne bouge qu'au contact). Chaque camp gagne à rapprocher
             son gardien le plus proche d'une case d'où pousser vers chez lui. */
          const approche = (camp, liste) => {
            const postes = orthogonalNeighbors(p.r, p.c).filter(([r, c]) =>
              pelerinDistance(camp, p.r + (p.r - r), p.c + (p.c - c)) < pelerinDistance(camp, p.r, p.c));
            if (!postes.length || !liste.length) return 12;
            let best = 12;
            liste.forEach(g => postes.forEach(([r, c]) => { best = Math.min(best, Math.abs(g.r - r) + Math.abs(g.c - c)); }));
            return best;
          };
          const tous = pelerinGardiens();
          valeur += (approche(adverse, tous.filter(g => !memeEquipe(g.player, playerId)))
            - approche(moi, tous.filter(g => memeEquipe(g.player, playerId)))) * PELERIN_POIDS.approche;
        }
        const gardiens = pelerinGardiens();
        const miens = gardiens.filter(g => memeEquipe(g.player, playerId));
        const siens = gardiens.filter(g => !memeEquipe(g.player, playerId));
        valeur += (miens.length - siens.length) * PELERIN_POIDS.gardien;
        avecGrilleTerre(() => {
          miens.forEach(g => { valeur -= plannerGraviteExpulsion(playerId, g.r, g.c, true) * PELERIN_POIDS.expose; });
          if (adverse) siens.forEach(g => { valeur += plannerGraviteExpulsion(adverse.id, g.r, g.c, true) * PELERIN_POIDS.cible; });
        });
        valeur += plannerTotalConservable(playerId) * PELERIN_POIDS.carte;
        if (plannerTraceEval) plannerTraceEval.push({ terme: "pelerin", montant: valeur, note: null });
        return valeur;
      }

      /* Coups proposés : se poster à côté du pèlerin (pour le pousser, ou
         pour le bloquer). */
      const pelerinIntentionsBase = plannerIntentionsGardien;
      plannerIntentionsGardien = function plannerIntentionsGardienPelerin(playerId, gardien) {
        const intentions = pelerinIntentionsBase(playerId, gardien);
        if (!butPelerin()) return intentions;
        const p = pelerinPerso();
        if (!p) return intentions;
        const cibles = orthogonalNeighbors(p.r, p.c).filter(([r, c]) => isLand(r, c) && !characterAt(r, c));
        if (cibles.length) intentions.push({ but: "pelerin", cibles });
        return intentions;
      };

      /* Les poussées du pèlerin passent toujours la sélection du planner,
         classées par ce qu'elles rapprochent de chez soi. */
      const pelerinCandidatsPushBase = plannerCandidatsPush;
      plannerCandidatsPush = function plannerCandidatsPushPelerin(playerId) {
        const options = pelerinCandidatsPushBase(playerId);
        const p = butPelerin() ? pelerinPerso() : null;
        if (!p) return options;
        const moi = state.players[playerId];
        const budget = availableActionCount("PUSH", moi);
        const vues = new Set(options.map(o => `${o.pusherId}:${o.r},${o.c}:${o.force}`));
        const ajouts = [];
        plannerGardiensDe(playerId).forEach(g => {
          if (Math.abs(g.r - p.r) + Math.abs(g.c - p.c) !== 1) return;
          const dr = p.r - g.r, dc = p.c - g.c;
          for (let force = 1; force <= budget; force++) {
            const cle = `${g.id}:${p.r},${p.c}:${force}`;
            if (vues.has(cle)) continue;
            if (!resoudrePousseeBloc(p.r, p.c, dr, dc, force)) continue;
            const gain = pelerinDistance(moi, p.r, p.c) - pelerinDistance(moi, p.r + dr * force, p.c + dc * force);
            ajouts.push({ type: "PUSH", pusherId: g.id, r: p.r, c: p.c, force, indice: 60 + gain * 20 - force, ejection: false });
          }
        });
        return ajouts.length ? [...ajouts, ...options] : options;
      };

      const pelerinEvaluerEtatBase = evaluerEtatStrategique;
      evaluerEtatStrategique = function evaluerEtatStrategiquePelerin(playerId) {
        return butPelerin() ? pelerinEvaluer(playerId) : pelerinEvaluerEtatBase(playerId);
      };

      const pelerinAiConfigBase = aiConfig;
      aiConfig = function aiConfigPelerin() {
        const cfg = pelerinAiConfigBase();
        return butPelerin() && !cfg.globalPlanning ? { ...cfg, globalPlanning: true } : cfg;
      };

      /* ---------- Rendu 3D ------------------------------------------------- */
      /* Le pèlerin : le personnage encapuchonné KayKit, sans sa texture,
         en ivoire et or, pour qu'il n'appartienne à aucun camp. Une fine flèche au sol
         montre son pas de fin de tour (même dessin que celle des loups).
         Rien d'animé en continu. */
      const pelerinModeleBase = creatureModele;
      creatureModele = function creatureModelePelerin(char) {
        return char?.creature === "pelerin" ? "hero2Hooded" : pelerinModeleBase(char);
      };

      /* Teinte ivoire et or, maille par maille : le modèle KayKit arrive
         parfois après le premier rendu (chargement différé), et ses
         nouvelles mailles doivent être teintées à leur tour. Un halo doré
         plat entoure ses pieds. */
      function pelerinHabiller(visuel) {
        visuel.teinteCreature = true;
        visuel.wrapper.traverse(o => {
          if (!o.isMesh || !o.material || o.userData.pelerinTeint || o.userData.pelerinHalo) return;
          o.userData.pelerinTeint = true;
          const teinter = m => {
            const copie = m.clone();
            // La texture du modèle est verte : on la retire, le pèlerin
            // devient une silhouette d'ivoire, sans camp.
            copie.map = null;
            if (copie.color) copie.color.setHex(0xd8c393);
            if (copie.emissive) { copie.emissive.setHex(0x6b4f12); copie.emissiveIntensity = .25; }
            copie.needsUpdate = true;
            return copie;
          };
          o.material = Array.isArray(o.material) ? o.material.map(teinter) : teinter(o.material);
        });
        if (!visuel.pelerinHalo || visuel.pelerinHalo.parent !== visuel.wrapper) {
          const matiere = new THREE.MeshBasicMaterial({ color: 0xffd36b, toneMapped: false, side: THREE.DoubleSide });
          matiere.userData = { ilyosTransient: true };
          const halo = new THREE.Mesh(kaykitGeometry("pelerin-halo", () => new THREE.RingGeometry(.28, .4, 28).rotateX(-Math.PI / 2)), matiere);
          halo.position.y = .045;
          halo.userData.pelerinHalo = true;
          halo.raycast = () => {};
          visuel.wrapper.add(halo);
          visuel.pelerinHalo = halo;
        }
      }

      const pelerinTeinterBase = creaturesTeinter;
      creaturesTeinter = function creaturesTeinterPelerin() {
        const p = pelerinPerso();
        const visuel = p ? kaykit3D?.characterVisuals?.get(String(p.id)) : null;
        if (visuel) pelerinHabiller(visuel);
        return pelerinTeinterBase();
      };

      /* Flèche du pas : la flèche des loups, plus grande, blanche sur une
         ombre sombre, lisible sur l'or du sanctuaire comme sur l'herbe. */
      function pelerinFleche(p, vers) {
        const dr = vers[0] - p.r, dc = vers[1] - p.c;
        const fleche = creaturesFleche(p.r, p.c, dr, dc, false);
        fleche.material.color.setHex(0xffffff);
        fleche.material.opacity = 1;
        fleche.scale.setScalar(1.35);
        fleche.position.x += dc * .12;
        fleche.position.z += dr * .12;
        const ombre = fleche.clone();
        ombre.material = fleche.material.clone();
        ombre.material.color.setHex(0x14182a);
        ombre.material.opacity = .85;
        ombre.scale.setScalar(1.6);
        ombre.position.y -= .01;
        ombre.renderOrder = fleche.renderOrder - 1;
        return [ombre, fleche];
      }

      function pelerinSync3D() {
        if (!kaykit3D?.scene) return;
        let groupe = kaykit3D.pelerinIntention;
        if (groupe) [...groupe.children].forEach(o => { groupe.remove(o); o.material?.dispose?.(); });
        const p = butPelerin() && !state.draft && state.winner === null ? pelerinPerso() : null;
        const vers = p ? pelerinProchainPas() : null;
        if (!vers) { if (groupe) groupe.visible = false; return; }
        if (!groupe) {
          groupe = new THREE.Group();
          groupe.name = "pelerin-intention";
          kaykit3D.scene.add(groupe);
          kaykit3D.pelerinIntention = groupe;
        }
        groupe.visible = true;
        groupe.add(...pelerinFleche(p, vers));
      }

      const pelerinSyncSceneBase = syncKayKitScene;
      syncKayKitScene = function syncKayKitScenePelerin() {
        pelerinSyncSceneBase();
        try {
          pelerinSync3D();
          if (butPelerin()) creaturesTeinter();
        } catch (erreur) {
          console.warn("[ILYOS] pèlerin 3D", erreur);
        }
      };

      window.ILYOS_PELERIN = {
        position: () => { const p = pelerinPerso(); return p ? { id: p.id, r: p.r, c: p.c } : null; },
        direction: () => (butPelerin() ? state.rotation.pelerinDir : null),
        prochainPas: () => (butPelerin() ? pelerinProchainPas() : null),
        distances: () => {
          const p = pelerinPerso();
          return p ? state.players.map(j => pelerinDistance(j, p.r, p.c)) : null;
        },
        /* Banc : poser le pèlerin et son sens. */
        placer(r, c, dir = null) {
          const p = pelerinPerso();
          if (!p) return false;
          p.r = r; p.c = c;
          state.rotation = { ...state.rotation, pelerinDir: dir };
          renderAll(); syncKayKitScene?.();
          return true;
        },
        manches(n) {
          if (!butPelerin()) return null;
          state.rotation.manches = Math.max(1, Number(n) || PELERIN_MANCHES);
          return state.rotation.manches;
        },
        evaluer: playerId => (butPelerin() ? Math.round(pelerinEvaluer(playerId)) : null)
      };
