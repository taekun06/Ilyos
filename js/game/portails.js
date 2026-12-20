      /* ==================================================================
         PORTAILS À LA MAJORITÉ (Taekun, décembre 2026)

         Option de partie `rules.portails` (Personnalisé), couche « Portails »
         du mode Rotation, ou `?portails=1`.

         - Pendant son tour, on peut défausser 2 cartes (main ou réserve) pour
           INVOQUER un gardien. Le joueur choisit ces 2 cartes : par défaut
           Déplacer, puis Pousser, puis Magie, et un clic sur une action du
           dock pendant l'invocation change la carte payée.
         - Il apparaît sur une case libre (sans gardien ni couronne au sol)
           d'une île que l'on a posée soi-même, et où l'on a PLUS de gardiens
           que l'adversaire : au moins un, donc. Les îles de mise en place
           n'appartiennent à personne et ne servent pas de portail.
         - Une invocation par tour, 6 gardiens au maximum.
         - Le gardien invoqué agit tout de suite (Taekun, 12/12).
         - La pose d'île reste obligatoire et fait toujours naître son gardien.
         - Option `rules.invocationLibre` (Taekun, 20/12) : plus de majorité,
           toute case libre de n'importe laquelle de SES îles, celles du draft
           ou du setup comprises.
         - Option `rules.premierSansInvocation` : le premier joueur n'invoque
           pas à son premier tour (le tour 1 de la partie).

         Action de moteur : INVOCATION { r, c, paiement? } — paiement : les
         2 types de cartes payés (["PUSH", "MAGIC"]…), sinon l'ordre par défaut.
      ================================================================== */
      const COUT_PORTAIL = 2;
      const TYPES_PAIEMENT_PORTAIL = ["MOVE", "PUSH", "MAGIC"];

      /* `?portails=1` dans l'adresse : la partie classique avec portails. */
      const PORTAILS_PAR_ADRESSE = (() => {
        try { return new URLSearchParams(location.search).get("portails") === "1"; } catch (erreur) { return false; }
      })();

      /* ARMÉE DU TERRAIN (option rules.armeeTerrain, Taekun 12/12) : la pose
         d'île ne fait plus naître de gardien, sauf pour un camp qui n'en a
         plus aucun (île de secours). Les portails sont le seul recrutement ;
         les îles de mise en place (setup, draft) du joueur servent aussi de
         portail. */
      function armeeTerrain(source = state) {
        return !!source?.rules?.armeeTerrain;
      }

      /** La pose de ce joueur fait-elle naître son gardien ? */
      function poseFaitNaitreGardien(ownerId) {
        return !armeeTerrain() || guardianCount(ownerId) === 0;
      }

      /** Une pose de ce joueur ajouterait-elle un gardien ? (planner) */
      function poseCreeGardien(playerId) {
        return canCreateGuardian(playerId) && poseFaitNaitreGardien(playerId);
      }

      function portailsActifs(source = state) {
        if (!source) return false;
        if (source.rules?.portails || armeeTerrain(source) || source.rotation?.couches?.portails) return true;
        return PORTAILS_PAR_ADRESSE && !source.puzzle && !source.tutorial && !source.quick && !source.boucles;
      }

      /** Gardiens des deux camps sur les cases de l'île (créatures exclues). */
      function majoriteSurIle(ile, playerId) {
        let miens = 0;
        let autres = 0;
        for (const [r, c] of ile.cells) {
          const g = characterAt(r, c);
          if (!g || g.creature) continue;
          if (g.player === playerId) miens++;
          else autres++;
        }
        return { miens, autres, majoritaire: miens > autres };
      }

      /** Îles du joueur qui servent de portail en ce moment. */
      function portailsDuJoueur(playerId) {
        if (!portailsActifs() || !state) return [];
        if (state.rules?.invocationLibre) return (state.islands || []).filter(ile => ile.owner === playerId);
        return (state.islands || []).filter(ile =>
          ile.owner === playerId && (!ile.fromSetup || armeeTerrain()) && majoriteSurIle(ile, playerId).majoritaire);
      }

      /** Cases où le joueur peut invoquer maintenant, sans compter le coût. */
      function casesDePortail(playerId) {
        const cases = [];
        for (const ile of portailsDuJoueur(playerId)) {
          for (const [r, c] of ile.cells) {
            if (!characterAt(r, c) && !looseArtifactAt(r, c)) cases.push([r, c]);
          }
        }
        return cases;
      }

      function caseDePortail(playerId, r, c) {
        return casesDePortail(playerId).some(([pr, pc]) => pr === r && pc === c);
      }

      /** Raison pour laquelle le joueur au trait ne peut pas invoquer, ou null. */
      function refusInvocation(playerId = state?.currentPlayer) {
        if (!portailsActifs()) return "pas de portails dans cette partie";
        if (playerId !== state.currentPlayer) return "seul le joueur qui a la main invoque";
        if (state.invocationFaiteCeTour) return "une invocation a déjà eu lieu ce tour";
        if (state.rules?.premierSansInvocation && state.turn === 1) return "pas d’invocation au premier tour";
        if (!canCreateGuardian(playerId)) return `${MAX_GUARDIANS_PER_PLAYER} gardiens au maximum`;
        if (cartesDisponibles(state.players[playerId]) < COUT_PORTAIL) return `il faut ${COUT_PORTAIL} cartes`;
        if (!casesDePortail(playerId).length) {
          return state.rules?.invocationLibre ? "aucune case libre sur tes îles" : "aucune île où tu es majoritaire";
        }
        return null;
      }

      function peutInvoquer(playerId = state?.currentPlayer) {
        return !!state && !refusInvocation(playerId);
      }

      /** Les 2 cartes par défaut : Déplacer, puis Pousser, puis Magie. */
      function paiementPortailParDefaut(player) {
        const liste = [];
        for (const type of ORDRE_PAIEMENT_ILE) {
          const n = Math.min(availableActionCount(type, player), COUT_PORTAIL - liste.length);
          for (let i = 0; i < n; i++) liste.push(type);
        }
        return liste.length === COUT_PORTAIL ? liste : null;
      }

      /** Le joueur a-t-il bien ces cartes en main ou en réserve ? */
      function paiementPortailValide(paiement, player) {
        if (!Array.isArray(paiement) || paiement.length !== COUT_PORTAIL || !player) return false;
        if (!paiement.every(type => TYPES_PAIEMENT_PORTAIL.includes(type))) return false;
        return TYPES_PAIEMENT_PORTAIL.every(type =>
          paiement.filter(t => t === type).length <= availableActionCount(type, player));
      }

      function payerPortail(player, paiement = null) {
        if (!player || cartesDisponibles(player) < COUT_PORTAIL) return null;
        const voulu = paiement ? (paiementPortailValide(paiement, player) ? paiement : null) : paiementPortailParDefaut(player);
        if (!voulu) return null;
        const payes = [];
        for (const type of voulu) {
          if (consumeAvailableActions(type, 1, player) < 1) break;
          payes.push(type);
        }
        return payes.length === COUT_PORTAIL ? payes : null;
      }

      /** Noyau de l'invocation, partagé par le jeu, le CPU et le moteur. */
      function applyInvocationCore(r, c, paiement = null) {
        const playerId = state.currentPlayer;
        if (refusInvocation(playerId) || !caseDePortail(playerId, r, c)) return null;
        if (paiement && !paiementPortailValide(paiement, state.players[playerId])) return null;
        const paye = payerPortail(state.players[playerId], paiement);
        if (!paye) return null;
        const gardien = { id: `char-${state.nextCharId++}`, player: playerId, r, c };
        state.characters.push(gardien);
        state.invocationFaiteCeTour = true;
        return { type: "INVOCATION", charId: gardien.id, r, c, cout: paye };
      }

      /* CPU : quelques invocations, sur les cases les plus utiles (près d'une
         couronne, d'un village à défendre ou à attaquer). L'évaluation juge
         ensuite, comme pour tout coup. */
      const PLAN_INVOCATION_MAX = 4;
      function plannerCandidatsInvocation(playerId) {
        if (!peutInvoquer(playerId)) return [];
        const reperes = [
          ...activeArtifacts().map(a => {
            const p = a.carrierId ? characterById(a.carrierId) : null;
            return p ? [p.r, p.c] : [a.r, a.c];
          }),
          ...state.players.flatMap(p => (p.villages || (p.village ? [p.village] : [])).map(v => [v.r, v.c]))
        ];
        const proximite = (r, c) => reperes.length
          ? Math.min(...reperes.map(([pr, pc]) => Math.abs(r - pr) + Math.abs(c - pc)))
          : 0;
        return casesDePortail(playerId)
          .map(([r, c]) => ({ r, c, d: proximite(r, c) }))
          .sort((a, b) => a.d - b.d)
          .slice(0, PLAN_INVOCATION_MAX)
          .map(({ r, c }) => ({ type: "INVOCATION", r, c }));
      }

      /* ---------------------------------------------------------------- jeu
         Le joueur clique INVOQUER : les cases de ses portails s'allument
         (mêmes anneaux que l'invocation après une pose, PLACE_SPAWN), puis un
         clic sur l'une d'elles fait naître le gardien. Pendant le choix, les
         actions Déplacer, Pousser et Magie du dock désignent les 2 cartes
         payées (la plus ancienne des deux est remplacée). Un nouveau clic sur
         INVOQUER abandonne le choix. */
      function invocationPortailEnCours() {
        return !!state && state.phase === "PLACE_SPAWN" && !!state.portailInvocation;
      }

      function quitterInvocationPortail({ rendre = true } = {}) {
        if (!state?.portailInvocation) return;
        state.portailInvocation = false;
        state.portailPaiement = null;
        if (state.phase === "PLACE_SPAWN" && !state.pendingSpawnIslandId) state.phase = "ACTION_SELECT";
        state.hoverAnchor = null;
        if (rendre) renderAll();
      }

      function commencerInvocationPortail() {
        if (!state || state.winner !== null || state.inputLocked || !canLocalPlayerAct()) return;
        if (invocationPortailEnCours()) { quitterInvocationPortail(); return; }
        if (state.phase === "PLACE_SPAWN" || state.phase === "PLACE_ISLAND" || state.phase === "CHOOSE_ISLAND_SHAPE") {
          refuserAction("Termine d’abord la pose de l’île.");
          return;
        }
        const refus = refusInvocation(state.currentPlayer);
        if (refus) { refuserAction(`Invocation impossible : ${refus}.`); return; }
        if (!prepareActionSwitch()) return;
        state.phase = "PLACE_SPAWN";
        state.portailInvocation = true;
        state.portailPaiement = paiementPortailParDefaut(currentPlayer());
        state.pendingSpawnIslandId = null;
        state.selectedCharId = null;
        state.selectedActionType = null;
        state.selectedIslandId = null;
        state.reachable = new Set();
        state.hoverAnchor = null;
        renderAll();
      }

      function invoquerSurCase(r, c) {
        if (!caseDePortail(state.currentPlayer, r, c)) {
          refuserAction("Choisis une case allumée d’une île où tu es majoritaire.");
          return;
        }
        const paiement = paiementPortailValide(state.portailPaiement, currentPlayer())
          ? [...state.portailPaiement] : paiementPortailParDefaut(currentPlayer());
        const action = { type: "INVOCATION", r, c, paiement };
        if (reglesRefuserAuJoueur(action)) return;
        saveUndoSnapshot();
        const applique = applyInvocationCore(r, c, paiement);
        if (!applique) { discardLastUndoSnapshot(); refuserAction("Invocation impossible."); return; }
        reglesNoter(action);
        state.portailInvocation = false;
        state.portailPaiement = null;
        state.phase = "ACTION_SELECT";
        state.hoverAnchor = null;
        resetKayKitPointerFeedback();
        renderAll();
        animateCellPulse(r, c, "spawn-arrival");
        playSfx("spawn");
      }

      /** Cartes payées choisies, par type : { MOVE: 1, PUSH: 1 }… */
      function paiementPortailParType() {
        const compte = {};
        if (!invocationPortailEnCours()) return compte;
        (state.portailPaiement || []).forEach(type => { compte[type] = (compte[type] || 0) + 1; });
        return compte;
      }

      /** Pendant l'invocation, un clic sur une action du dock paie avec elle :
       *  elle remplace la plus ancienne des 2 cartes choisies. */
      function choisirPaiementPortail(type) {
        if (!invocationPortailEnCours() || !TYPES_PAIEMENT_PORTAIL.includes(type)) return false;
        const joueur = currentPlayer();
        const actuel = paiementPortailValide(state.portailPaiement, joueur)
          ? state.portailPaiement : (paiementPortailParDefaut(joueur) || []);
        const avec = [...actuel, type];
        for (let i = 0; i < avec.length - 1; i++) {
          const essai = avec.filter((_, k) => k !== i);
          if (paiementPortailValide(essai, joueur)) {
            state.portailPaiement = essai;
            playSfx("card");
            renderAll();
            return true;
          }
        }
        refuserAction("Tu n’as pas d’autre carte de ce type.");
        return true;
      }
