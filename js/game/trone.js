      /* =====================================================================
         MODE LE TRÔNE (maquette 4 joueurs du 24/12, doc « Ilyos : 5 modes à
         4 joueurs », section « Mode 1 : Le Trône »).

         — Plateau 13×13, un village par coin, pas de couronne.
         — La case centrale du sanctuaire porte le Trône doré. Un seul
           gardien y tient.
         — Règle du doc : commencer son tour avec un de ses gardiens assis
           sur le Trône rapporte 1 point. Le premier à 4 gagne, aussitôt.
         — Celui qui fait quitter le Trône au roi d'un rival pioche 1 carte en
           plus (une fois par tour).
         — Essai du 24/12 entre CPU avec la règle du doc : le roi était chassé
           à CHAQUE tour (une carte Pousser suffit depuis un bras du
           sanctuaire) et personne ne marquait (1 point en 37 tours). Règle
           de la maquette, « survie », par défaut :
             · le roi marque 1 point chaque fois qu'un rival FINIT SON TOUR
               sans l'avoir chassé (s'asseoir ne rapporte rien en soi) ;
             · le roi ne se pousse que vers une case LIBRE : si la case
               derrière lui (dans le sens de la poussée) est occupée, il ne
               bouge pas. Un gardien posté sur le bras opposé le protège.
           Essais écartés (CPU seuls, 24/12) : force 2 fixe pour déloger le
           roi (les CPU gardent leurs cartes Pousser en réserve : 0 point en
           31 tours en 11×11) ; force 1 + 1 par garde collé au Trône (un
           point tous les 10 tours environ).
             · quand plus personne ne peut poser d'île, la plus ancienne île
               vide coule (au lieu de finir la partie « plateau plein »).
           Banc du 24/12 (CPU Normal, 13×13, 4 joueurs) : sans îles qui
           coulent, 2 parties sur 6 finissaient plateau plein avant 4 points
           (3 sur 18 avec une cible de 3) ; avec, 12 sur 12 vont au but, en
           37 à 39 tours de moyenne, pour 3 comme pour 4 points. « Finis ton
           tour assis = +1 » (réglage moment: "fin") va au but aussi, en 30
           tours, mais chaque partie se joue à 1 point près.
           ?trone&regle=doc rend la règle du doc (state.rotation.regle).

         Le Trône est une VARIANTE des Balises (butTrone, rotation.js) : une
         seule balise fixe au centre, cible 4. Décompte au début du tour,
         trône 3D où le gardien s'assoit et évaluation de l'IA viennent des
         Balises. Ce fragment ajoute la carte du régicide, le HUD, les
         intentions du planner et le lancement par l'adresse (?trone).
         ===================================================================== */

      function troneCase() {
        return butTrone() ? state.rotation.balises[0] : null;
      }

      /** Le gardien assis sur le Trône, ou null. */
      function troneRoi() {
        const cellule = troneCase();
        return cellule ? gardienSurBalise(cellule[0], cellule[1]) : null;
      }

      /* ---------- Chasser le roi : +1 carte ----------------------------------
         Après chaque coup du joueur actif : si le roi d'un rival n'est plus
         sur le Trône, le joueur pioche une carte. Partie réelle seulement
         (la pioche est un tirage, l'IA ne la devine pas). */
      function troneChasse(roiAvant) {
        if (!roiAvant || ilyosSimulationActive || !butTrone() || state.winner !== null) return;
        const joueur = currentPlayer();
        if (!joueur || memeEquipe(proprietaireGardien(roiAvant), joueur.id)) return;
        const roi = troneRoi();
        if (roi && roi.id === roiAvant.id) return;
        if (state.rotation.chasseTour === state.turn) return;
        state.rotation = { ...state.rotation, chasseTour: state.turn };
        drawCards(joueur, joueur.hand.length + 1);
        // Une carte piochée ne se défait pas.
        state.undoHistory = [];
        const detrone = state.players[proprietaireGardien(roiAvant)];
        playSfx("draw");
        showToast(`${joueur.name} chasse ${detrone ? detrone.name : "le roi"} du Trône : +1 carte.`);
      }

      [
        ["applyMoveCore", f => (applyMoveCore = f), () => applyMoveCore],
        ["applyPushCore", f => (applyPushCore = f), () => applyPushCore],
        ["applyMagicRotationCore", f => (applyMagicRotationCore = f), () => applyMagicRotationCore]
      ].forEach(([, ecrire, lire]) => {
        const base = lire();
        ecrire(function troneNoyau() {
          const roiAvant = butTrone() && !ilyosSimulationActive ? troneRoi() : null;
          const resultat = base.apply(this, arguments);
          if (resultat && roiAvant) troneChasse(roiAvant);
          return resultat;
        });
      });

      /* ---------- Le roi ne se pousse que vers une case libre ---------------
         Partie réelle, aperçu et planner lisent tous ce même résolveur. */
      function troneGardes(roi = troneRoi()) {
        if (!roi) return 0;
        const [tr, tc] = state.rotation.balises[0];
        const camp = proprietaireGardien(roi);
        return orthogonalNeighbors(tr, tc).filter(([r, c]) => {
          const g = characterAt(r, c);
          return g && !g.creature && !estNeutre(g) && memeEquipe(proprietaireGardien(g), camp);
        }).length;
      }

      /** Directions [dr, dc] dans lesquelles le roi peut être poussé. */
      function troneSortiesLibres() {
        const cellule = troneCase();
        if (!cellule || !troneRoi()) return [];
        return [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dr, dc]) => !characterAt(cellule[0] + dr, cellule[1] + dc));
      }

      const troneResoudreBase = resoudrePousseeBloc;
      resoudrePousseeBloc = function resoudrePousseeBlocTrone(startR, startC, dr, dc, force, options) {
        const plan = troneResoudreBase(startR, startC, dr, dc, force, options);
        if (!plan || !butTrone()) return plan;
        if (state.rotation.regle === "doc") return plan;
        const [tr, tc] = state.rotation.balises[0];
        const delogeRoi = plan.mouvements.some(mv => mv.kind === "char" && mv.from[0] === tr && mv.from[1] === tc);
        return delogeRoi && characterAt(tr + dr, tc + dc) ? null : plan;
      };

      /* ---------- HUD : un petit trône doré, plein pour le roi ------------- */
      const troneScoreHudBase = rotationScoreHud;
      rotationScoreHud = function rotationScoreHudTrone(joueur) {
        if (!butTrone() || !joueur) return troneScoreHudBase(joueur);
        const roi = troneRoi();
        const regne = !!roi && memeEquipe(proprietaireGardien(roi), joueur.id);
        return `<span class="hud-v2-balises-score hud-v2-trone-score${regne ? " regne" : ""}" title="${regne ? "Sur le Trône · " : ""}Points de règne">`
          + `<span class="hud-v2-trone-icone" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M4 1.5h8v7H4z"/><path d="M2.5 8h11v2.5h-11z"/><path d="M3.5 10.5h2v4h-2zM10.5 10.5h2v4h-2z"/></svg></span>`
          + `<b>${joueur.score || 0}</b><small>/${rotationCible()}</small></span>`;
      };

      /* ---------- IA : aller s'asseoir, ou aller pousser le roi ------------
         L'évaluation des Balises compte déjà le Trône tenu et la distance au
         Trône. Ces intentions font générer au planner les déplacements qui y
         mènent : la case du Trône, et les cases voisines d'où l'on pousse. */
      const troneIntentionsBase = plannerIntentionsGardien;
      plannerIntentionsGardien = function plannerIntentionsGardienTrone(playerId, gardien) {
        const intentions = troneIntentionsBase(playerId, gardien);
        const cellule = troneCase();
        if (!cellule) return intentions;
        const roi = troneRoi();
        if (!roi) {
          intentions.push({ but: "trone", cibles: [[cellule[0], cellule[1]]] });
        } else if (memeEquipe(proprietaireGardien(roi), playerId)) {
          // Garde royale : se coller au Trône protège le roi.
          if (gardien.id !== roi.id) {
            const bras = orthogonalNeighbors(cellule[0], cellule[1]).filter(([r, c]) => isLand(r, c) && !characterAt(r, c));
            if (bras.length) intentions.push({ but: "garde", cibles: bras });
          }
        } else {
          const assaut = orthogonalNeighbors(cellule[0], cellule[1]).filter(([r, c]) => isLand(r, c));
          if (assaut.length) intentions.push({ but: "regicide", cibles: assaut });
        }
        return intentions;
      };

      /* Évaluation : en plus des Balises, chaque garde autour d'un roi
         compte (pour son camp, contre les autres). Réglage provisoire. */
      const TRONE_POIDS_GARDE = 400;
      const troneEvaluerBase = evaluerEtatStrategique;
      evaluerEtatStrategique = function evaluerEtatStrategiqueTrone(playerId) {
        const base = troneEvaluerBase(playerId);
        if (!butTrone() || state.winner !== null || state.rotation.regle === "doc") return base;
        const roi = troneRoi();
        if (!roi) return base;
        const gardes = troneGardes(roi);
        const montant = (memeEquipe(proprietaireGardien(roi), playerId) ? 1 : -1) * gardes * TRONE_POIDS_GARDE;
        if (montant && plannerTraceEval) plannerTraceEval.push({ terme: "garde", montant, note: `${gardes} garde(s)` });
        return base + montant;
      };

      /* ---------- Îles qui se libèrent (réglage « coule ») -----------------
         Plus de place pour poser (pour tous, ou pour le joueur qui prend la
         main) : au lieu de finir la partie, la plus ancienne île sans
         personne dessus coule (même règle que le but
         Effondrement), jusqu'à ce qu'une île tienne de nouveau. */
      const troneFinPoseBase = finParPoseImpossible;
      finParPoseImpossible = function finParPoseImpossibleTrone(playerId) {
        if (butTrone() && state.rotation.coule && state.winner === null) {
          for (let i = 0; i < 4 && (plateauSansPlace() || poseImpossiblePour(playerId)); i++) {
            const ile = effondrementProchaineIle();
            if (!ile) break;
            effondrementCouler();
          }
        }
        return troneFinPoseBase(playerId);
      };

      /* ---------- Lancement par l'adresse -----------------------------------
         ?trone : un humain contre 3 CPU ; ?trone=4 quatre humains ;
         ?trone=2 deux humains contre 2 CPU. &cpu=expert règle le niveau,
         &taille=11 un plateau plus petit (13×13 par défaut). */
      /* ---------- Survie : le roi marque à la fin de chaque tour adverse ----
         Partie réelle ET simulation : le planner voit, dans sa riposte
         simulée, le point que son roi gagnera si personne ne le chasse. */
      const tronePassageBase = applyPassageTourCore;
      applyPassageTourCore = function applyPassageTourCoreTrone() {
        const sortant = state.players[state.currentPlayer];
        const roi = butTrone() && state.rotation.regle !== "doc" && state.winner === null && sortant ? troneRoi() : null;
        const maitre = roi ? state.players[proprietaireGardien(roi)] : null;
        // Moment du point : « survie » = à la fin de chaque tour RIVAL où le
        // roi tient encore ; « fin » = à la fin de SON propre tour, assis.
        const marque = maitre && (state.rotation.moment === "fin"
          ? memeEquipe(maitre.id, sortant.id)
          : !memeEquipe(maitre.id, sortant.id));
        if (marque) {
          state.players.forEach(p => { if (memeEquipe(p.id, maitre.id)) p.score = (p.score || 0) + 1; });
          if (maitre.score >= rotationCible()) state.winner = maitre.id;
          if (!ilyosSimulationActive) troneAnnoncerPoint(maitre, roi);
        }
        return tronePassageBase.apply(this, arguments);
      };

      function troneAnnoncerPoint(maitre, roi) {
        state.fxCells ||= [];
        state.fxCells.push({ type: "score", r: roi.r, c: roi.c });
        animateCellPulse(roi.r, roi.c, "crown-burst");
        triggerScoreAnimation(maitre.id);
        playSfx("crownTake");
        if (state.winner === maitre.id) {
          stopTurnTimer();
          playVictoryCelebration(maitre.id);
          setTimeout(() => showVictory(maitre, `${maitre.name} a tenu le Trône jusqu’à ${maitre.score} points et prend le contrôle d’ILYOS.`), 900);
          return;
        }
        showToast(`${maitre.name} tient le Trône : +1 (${maitre.score}/${rotationCible()})`);
      }

      function troneLancerDepuisAdresse() {
        const params = new URLSearchParams(location.search);
        const humains = params.get("trone");
        const sieges = humains === "4" ? "none" : humains === "2" ? "ai24" : "ai234";
        const regler = (id, valeur) => {
          const el = document.getElementById(id);
          if (!el) return;
          el.value = valeur;
          el.dispatchEvent(new Event("change", { bubbles: true }));
        };
        els.playerCount.value = "4";
        renderSetupFields();
        regler("boardSizeSelect", params.get("taille") === "11" ? "11" : "13");
        regler("startingBoardSelect", "classic");
        regler("teamSeatsSelect", sieges);
        regler("teamVillagesSelect", "solo");
        regler("aiDifficultySelect", ["easy", "normal", "hard", "expert"].includes(params.get("cpu")) ? params.get("cpu") : "normal");
        window.ILYOS_ROTATION.demander({ but: "balises", variante: "trone", regle: params.get("regle") === "doc" ? "doc" : "survie", couches: [] });
        (document.getElementById("altStartBtn") || els.startBtn).click();
      }

      window.ILYOS_TRONE = {
        actif: () => butTrone(),
        roi: () => {
          const roi = butTrone() ? troneRoi() : null;
          return roi ? { id: roi.id, joueur: proprietaireGardien(roi) } : null;
        },
        lancer: () => troneLancerDepuisAdresse(),
        /* Banc : tous les sièges au CPU (une partie se joue seule). */
        toutCPU(niveau = "normal") {
          if (!butTrone()) return false;
          state.players.forEach(p => { p.isAI = true; p.aiDifficulty = niveau; });
          const token = ++aiRunToken;
          setTimeout(() => runAITurn(token), 50);
          return true;
        },
        /* Captures et bancs : asseoir un gardien du joueur sur le Trône
           (le Trône doit être libre). Rend l'id du gardien, ou null. */
        asseoir(playerId) {
          const cellule = troneCase();
          if (!cellule || troneRoi()) return null;
          const g = (state.characters || []).find(x => !x.creature && !estNeutre(x) && proprietaireGardien(x) === playerId);
          if (!g) return null;
          g.r = cellule[0];
          g.c = cellule[1];
          renderAll();
          return g.id;
        },
        /* Tests : poser le premier gardien du joueur sur une case libre. */
        placer(playerId, r, c) {
          if (!butTrone() || !isLand(r, c) || characterAt(r, c)) return null;
          const roi = troneRoi();
          const g = (state.characters || []).find(x => !x.creature && !estNeutre(x) && proprietaireGardien(x) === playerId && x !== roi);
          if (!g) return null;
          g.r = r;
          g.c = c;
          renderAll();
          return g.id;
        },
        trone: () => (troneCase() ? [...troneCase()] : null),
        /* Banc : la poussée du roi depuis chaque bras, à cette force, est-elle
           permise ? */
        sortiesLibres: () => troneSortiesLibres(),
        /* Bancs : réglages de la partie en cours (cible, moment, coule). */
        regler(reglages = {}) {
          if (!butTrone()) return null;
          const r = {};
          if (Number(reglages.cible) > 0) r.cible = Number(reglages.cible);
          if (["survie", "fin"].includes(reglages.moment)) r.moment = reglages.moment;
          if (reglages.coule !== undefined) r.coule = !!reglages.coule;
          state.rotation = { ...state.rotation, ...r };
          return { cible: state.rotation.cible, moment: state.rotation.moment || "survie", coule: !!state.rotation.coule };
        },
        poussable(force) {
          const cellule = troneCase();
          if (!cellule) return null;
          return orthogonalNeighbors(cellule[0], cellule[1]).map(([r, c]) =>
            !!resoudrePousseeBloc(cellule[0], cellule[1], cellule[0] - r, cellule[1] - c, force));
        },
        /* Bancs : dernière chasse (tour), journal des points. */
        chasse: () => (butTrone() ? state.rotation.chasseTour ?? null : null),
        /* Banc : placer un gardien du joueur à côté du roi, du côté donné,
           puis le pousser par le vrai noyau de règle. Rend true si le roi a
           quitté le Trône. */
        pousserRoi(playerId) {
          const cellule = troneCase();
          const roi = troneRoi();
          const g = (state.characters || []).find(x => !x.creature && !estNeutre(x) && proprietaireGardien(x) === playerId && x !== roi);
          if (!cellule || !roi || !g) return false;
          // Le pousseur quitte d'abord sa case : elle ne gêne plus le choix.
          const depart = [g.r, g.c];
          g.r = -9; g.c = -9;
          const voisin = orthogonalNeighbors(cellule[0], cellule[1])
            .find(([r, c]) => isLand(r, c) && !characterAt(r, c) && !characterAt(2 * cellule[0] - r, 2 * cellule[1] - c));
          [g.r, g.c] = voisin || depart;
          if (!voisin) return false;
          const resultat = applyPushCore(g.id, cellule[0], cellule[1], 1);
          renderAll();
          return !!resultat && troneRoi()?.id !== roi.id;
        }
      };

      if (/[?&]trone\b/.test(location.search)) {
        setTimeout(() => {
          try {
            troneLancerDepuisAdresse();
          } catch (erreur) {
            console.warn("[ILYOS] lancement du Trône", erreur);
          }
        }, 900);
      }
