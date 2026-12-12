      /* ==================================================================
         PORTAILS À LA MAJORITÉ (Taekun, décembre 2026)

         Option de partie `rules.portails` (Personnalisé) ou `?portails=1`.

         - Pendant son tour, on peut défausser 2 cartes (main ou réserve, dans
           l'ordre Déplacer, Pousser, Magie, comme les îles payantes) pour
           INVOQUER un gardien.
         - Il apparaît sur une case libre (sans gardien ni couronne au sol)
           d'une île que l'on a posée soi-même, et où l'on a PLUS de gardiens
           que l'adversaire : au moins un, donc. Les îles de mise en place
           n'appartiennent à personne et ne servent pas de portail.
         - Une invocation par tour, 6 gardiens au maximum.
         - Le gardien invoqué arrive ENDORMI : il ne se déplace pas, ne pousse
           pas, ne prend ni ne reçoit de couronne avant le début du prochain
           tour de son camp. Il occupe sa case, compte pour la majorité, bloque
           un village et peut être poussé comme les autres.
         - La pose d'île reste obligatoire et fait toujours naître son gardien.

         Action de moteur : INVOCATION { r, c }.
      ================================================================== */
      const COUT_PORTAIL = 2;

      /* `?portails=1` dans l'adresse : la partie classique avec portails. */
      const PORTAILS_PAR_ADRESSE = (() => {
        try { return new URLSearchParams(location.search).get("portails") === "1"; } catch (erreur) { return false; }
      })();

      function portailsActifs(source = state) {
        if (!source) return false;
        if (source.rules?.portails) return true;
        return PORTAILS_PAR_ADRESSE && !source.puzzle && !source.tutorial && !source.quick && !source.boucles;
      }

      function gardienEndormi(gardien) {
        return !!gardien && !!gardien.endormi;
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
        return (state.islands || []).filter(ile =>
          ile.owner === playerId && !ile.fromSetup && majoriteSurIle(ile, playerId).majoritaire);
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
        if (!canCreateGuardian(playerId)) return `${MAX_GUARDIANS_PER_PLAYER} gardiens au maximum`;
        if (cartesDisponibles(state.players[playerId]) < COUT_PORTAIL) return `il faut ${COUT_PORTAIL} cartes`;
        if (!casesDePortail(playerId).length) return "aucune île où tu es majoritaire";
        return null;
      }

      function peutInvoquer(playerId = state?.currentPlayer) {
        return !!state && !refusInvocation(playerId);
      }

      function payerPortail(player) {
        if (!player || cartesDisponibles(player) < COUT_PORTAIL) return null;
        const payes = [];
        for (const type of ORDRE_PAIEMENT_ILE) {
          while (payes.length < COUT_PORTAIL && availableActionCount(type, player) > 0) {
            if (consumeAvailableActions(type, 1, player) < 1) break;
            payes.push(type);
          }
        }
        return payes.length === COUT_PORTAIL ? payes : null;
      }

      /** Noyau de l'invocation, partagé par le jeu, le CPU et le moteur. */
      function applyInvocationCore(r, c) {
        const playerId = state.currentPlayer;
        if (refusInvocation(playerId) || !caseDePortail(playerId, r, c)) return null;
        const paiement = payerPortail(state.players[playerId]);
        if (!paiement) return null;
        const gardien = { id: `char-${state.nextCharId++}`, player: playerId, r, c, endormi: true };
        state.characters.push(gardien);
        state.invocationFaiteCeTour = true;
        return { type: "INVOCATION", charId: gardien.id, r, c, cout: paiement };
      }

      /** Début du tour d'un camp : ses gardiens se réveillent. */
      function reveillerGardiens(playerId) {
        if (!state) return;
        state.invocationFaiteCeTour = false;
        (state.characters || []).forEach(g => {
          if (g.endormi && g.player === playerId) delete g.endormi;
        });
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
         clic sur l'une d'elles fait naître le gardien endormi. Un nouveau
         clic sur INVOQUER, ou sur une autre action, abandonne le choix. */
      function invocationPortailEnCours() {
        return !!state && state.phase === "PLACE_SPAWN" && !!state.portailInvocation;
      }

      function quitterInvocationPortail({ rendre = true } = {}) {
        if (!state?.portailInvocation) return;
        state.portailInvocation = false;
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
        const action = { type: "INVOCATION", r, c };
        if (reglesRefuserAuJoueur(action)) return;
        saveUndoSnapshot();
        const applique = applyInvocationCore(r, c);
        if (!applique) { discardLastUndoSnapshot(); refuserAction("Invocation impossible."); return; }
        reglesNoter(action);
        state.portailInvocation = false;
        state.phase = "ACTION_SELECT";
        state.hoverAnchor = null;
        resetKayKitPointerFeedback();
        renderAll();
        animateCellPulse(r, c, "spawn-arrival");
        playSfx("spawn");
      }
