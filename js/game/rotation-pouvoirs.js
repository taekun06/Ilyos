      /* =====================================================================
         MODE ROTATION — cartes à POUVOIR du marché.

         Doc « Ilyos — nouvelles cartes du mode Rotation », cases cochées par
         Taekun le 2026-11-02 (Bond est déjà dans rotation-paquet.js). Une
         ligne chacune, jouables telles quelles en jeu de plateau :

         — Échange : ton gardien échange sa place avec un gardien adverse
           collé à lui.
         — Charge : ton gardien avance d'une case, puis pousse en force 1 dans
           la même direction.
         — Filée : ton gardien avance en ligne droite jusqu'à être bloqué.
         — Grappin : tire d'une case vers ton gardien un gardien aligné, à 3
           cases au plus, sans rien entre eux.
         — Souffle : pousse d'une case tous les gardiens collés au tien,
           alliés compris.
         — Ancre : jusqu'à ton prochain tour, ce gardien résiste aux poussées
           de force 1 (il cède à une force 2 ou plus).
         — Inspiration : pioche 2 cartes.
         — Rappel : reprends en main une carte de ta défausse.
         — Offrande : exile une carte de ta main, puis pioche-en une.

         Comme toute carte du marché, elles ne vont jamais en réserve : jouées,
         elles partent à la défausse ; non jouées, elles restent en main. Elles
         ne valent AUCUNE action de base (paquetCartesFortes les écarte) : le
         planner, qui ne lit les cartes que par les comptes, ne les dépense
         donc jamais par erreur.

         Une action est une DONNÉE, comme pour le moteur de règles :
           POUVOIR { action, charId, r, c }   (Échange, Charge, Filée, Grappin,
                                               Souffle, Ancre)
           POUVOIR { action, choix }          (Rappel, Offrande : la carte visée)
           POUVOIR { action }                 (Inspiration)
         pouvoirAppliquer() la joue, en partie réelle comme en simulation ;
         seule pouvoirJouer() y ajoute la présentation (annulation, gestes,
         sons). Le CPU les choisit en comparant l'évaluation du planner avant
         et après (plannerChoisirPouvoir), au début et à la fin de son tour.
         ===================================================================== */

      const POUVOIR_DIRECTIONS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      const POUVOIR_PORTEE_GRAPPIN = 3;

      function pouvoirDef(action) {
        const def = PAQUET_CARTES[action];
        return def?.pouvoir ? def : null;
      }

      function pouvoirCarteEnMain(player, action) {
        return (player?.hand || []).find(c => c && !c.used && c.action === action) || null;
      }

      /** Case où un gardien peut se tenir : terre libre, sans œuf ni pièce. */
      function pouvoirCaseLibre(r, c) {
        return inside(r, c) && isLand(r, c) && !characterAt(r, c) && !poussableDuModeAt(r, c);
      }

      function pouvoirAdversaire(gardien, autre) {
        return !!autre && !autre.creature && autre.player !== gardien.player;
      }

      /* ---------- Cibles : où le pouvoir de ce gardien peut s'appliquer --- */
      function pouvoirCibles(action, gardien) {
        const def = pouvoirDef(action);
        if (!def || !gardien || gardien.creature) return [];
        const cibles = [];
        switch (action) {
          case "ECHANGE":
            POUVOIR_DIRECTIONS.forEach(([dr, dc]) => {
              const r = gardien.r + dr, c = gardien.c + dc;
              if (passageBloque(gardien.r, gardien.c, r, c)) return;
              if (pouvoirAdversaire(gardien, characterAt(r, c))) cibles.push([r, c]);
            });
            break;
          case "CHARGE":
            // La cible est la pièce chargée, deux cases plus loin.
            POUVOIR_DIRECTIONS.forEach(([dr, dc]) => {
              const r1 = gardien.r + dr, c1 = gardien.c + dc;
              const r2 = r1 + dr, c2 = c1 + dc;
              if (!pouvoirCaseLibre(r1, c1) || passageBloque(gardien.r, gardien.c, r1, c1)) return;
              if (porteurBloqueParCouronne(gardien, r1, c1)) return;
              if (!inside(r2, c2) || !occupantPoussable(r2, c2)) return;
              if (pouvoirApresPas(gardien, r1, c1, () => resoudrePousseeBloc(r2, c2, dr, dc, 1))) cibles.push([r2, c2]);
            });
            break;
          case "FILEE":
            POUVOIR_DIRECTIONS.forEach(([dr, dc]) => {
              const chemin = pouvoirCheminFilee(gardien, dr, dc);
              if (chemin.length) cibles.push(chemin[chemin.length - 1]);
            });
            break;
          case "GRAPPIN":
            POUVOIR_DIRECTIONS.forEach(([dr, dc]) => {
              for (let k = 1; k <= POUVOIR_PORTEE_GRAPPIN; k++) {
                const r = gardien.r + dr * k, c = gardien.c + dc * k;
                if (!inside(r, c) || passageBloque(r - dr, c - dc, r, c)) return;
                const occupant = occupantPoussable(r, c);
                if (!occupant) continue;
                // La première pièce de la ligne arrête le câble : un gardien
                // au-delà de la case collée se tire, rien d'autre.
                if (k >= 2 && occupant.kind === "char" && resoudrePousseeBloc(r, c, -dr, -dc, 1)) cibles.push([r, c]);
                return;
              }
            });
            break;
          case "SOUFFLE":
            if (POUVOIR_DIRECTIONS.some(([dr, dc]) => {
              const r = gardien.r + dr, c = gardien.c + dc;
              return !!characterAt(r, c) && !passageBloque(gardien.r, gardien.c, r, c) && !!resoudrePousseeBloc(r, c, dr, dc, 1);
            })) cibles.push([gardien.r, gardien.c]);
            break;
          case "ANCRE":
            if (gardien.ancre == null) cibles.push([gardien.r, gardien.c]);
            break;
          default:
            break;
        }
        return cibles;
      }

      /** Évalue `fn` comme si le gardien était déjà en (r, c). */
      function pouvoirApresPas(gardien, r, c, fn) {
        const de = [gardien.r, gardien.c];
        gardien.r = r; gardien.c = c;
        try { return fn(); } finally { gardien.r = de[0]; gardien.c = de[1]; }
      }

      /** Filée : les cases traversées, jusqu'à la dernière où il s'arrête. */
      function pouvoirCheminFilee(gardien, dr, dc) {
        const chemin = [];
        let r = gardien.r, c = gardien.c;
        while (pouvoirCaseLibre(r + dr, c + dc) && !passageBloque(r, c, r + dr, c + dc)) {
          r += dr; c += dc;
          chemin.push([r, c]);
        }
        // Un porteur ne s'arrête jamais sur une couronne au sol : il recule.
        while (chemin.length && porteurBloqueParCouronne(gardien, ...chemin[chemin.length - 1])) chemin.pop();
        return chemin;
      }

      /** Gardiens du joueur au trait qui ont au moins une cible. */
      function pouvoirGardiensPossibles(action, playerId = state?.currentPlayer) {
        return (state?.characters || []).filter(g => !g.creature && g.player === playerId && pouvoirCibles(action, g).length);
      }

      /* ---------- Exécution (règle seule, aussi en simulation) ----------- */
      function pouvoirPas(etapes, gardien, vers, chemin = null) {
        const de = [gardien.r, gardien.c];
        gardien.r = vers[0];
        gardien.c = vers[1];
        resolveArtifactCore(gardien);
        etapes.push({ kind: "pas", id: gardien.id, de, vers: [vers[0], vers[1]], chemin: chemin || [[vers[0], vers[1]]] });
      }

      function pouvoirPoussee(etapes, pousseur, r, c, dr, dc) {
        const plan = resoudrePousseeBloc(r, c, dr, dc, 1);
        if (!plan) return false;
        appliquerPousseeBloc(plan, dr, dc);
        etapes.push({ kind: "poussee", pousseurId: pousseur.id, de: [pousseur.r, pousseur.c], cible: [r, c], mouvements: plan.mouvements });
        compterStatistique(state.currentPlayer, "poussees");
        return true;
      }

      /** Joue l'effet d'une carte sur le plateau. Rend les étapes, ou null. */
      function pouvoirExecuterPlateau(action, gardien, r, c) {
        if (!pouvoirCibles(action, gardien).some(([cr, cc]) => cr === r && cc === c)) return null;
        const etapes = [];
        const dr = Math.sign(r - gardien.r), dc = Math.sign(c - gardien.c);
        switch (action) {
          case "ECHANGE": {
            const autre = characterAt(r, c);
            const ici = [gardien.r, gardien.c];
            autre.r = ici[0]; autre.c = ici[1];
            etapes.push({ kind: "pas", id: autre.id, de: [r, c], vers: ici, chemin: [ici] });
            gardien.r = r; gardien.c = c;
            etapes.push({ kind: "pas", id: gardien.id, de: ici, vers: [r, c], chemin: [[r, c]] });
            break;
          }
          case "CHARGE":
            pouvoirPas(etapes, gardien, [gardien.r + dr, gardien.c + dc]);
            if (!pouvoirPoussee(etapes, gardien, r, c, dr, dc)) return null;
            break;
          case "FILEE": {
            const chemin = pouvoirCheminFilee(gardien, dr, dc);
            pouvoirPas(etapes, gardien, [r, c], chemin);
            break;
          }
          case "GRAPPIN":
            if (!pouvoirPoussee(etapes, gardien, r, c, -dr, -dc)) return null;
            break;
          case "SOUFFLE": {
            // Chaque voisin, l'un après l'autre : une file déjà poussée ne
            // l'est pas deux fois (la case collée s'est vidée).
            POUVOIR_DIRECTIONS.forEach(([vr, vc]) => {
              const nr = gardien.r + vr, nc = gardien.c + vc;
              if (characterAt(nr, nc) && !passageBloque(gardien.r, gardien.c, nr, nc)) pouvoirPoussee(etapes, gardien, nr, nc, vr, vc);
            });
            if (!etapes.length) return null;
            break;
          }
          case "ANCRE":
            gardien.ancre = gardien.player;
            etapes.push({ kind: "ancre", id: gardien.id });
            break;
          default:
            return null;
        }
        return etapes;
      }

      /** Cartes que Rappel / Offrande peuvent désigner (une par sorte). */
      function pouvoirChoixPossibles(action, player = currentPlayer()) {
        if (!player) return [];
        const sortes = new Set();
        if (action === "RAPPEL") {
          /* Pas de Rappel par un Rappel : rejouée en boucle, la paire ne
             faisait rien d'autre (mesuré en self-play, 12 rappels pour rien). */
          (player.discard || []).forEach(c => { if (c && !c.temporaire && c.action !== "RAPPEL") sortes.add(c.action); });
        } else if (action === "OFFRANDE") {
          if (paquetTaille(player) - 1 <= PAQUET_MINIMUM) return [];
          let offrandes = 0;
          (player.hand || []).forEach(c => {
            if (!c || c.used) return;
            if (c.action === "OFFRANDE" && !offrandes++) return; // la carte jouée elle-même
            sortes.add(c.action);
          });
        }
        return [...sortes];
      }

      /** Pourquoi ce pouvoir ne peut pas se jouer maintenant ; null s'il peut. */
      function pouvoirRefus(action, player = currentPlayer()) {
        const def = pouvoirDef(action);
        if (!def || !paquetActif()) return "Carte inconnue.";
        if (!player || player !== currentPlayer()) return "Ce n’est pas ton tour.";
        if (state.winner !== null && state.winner !== undefined) return "La partie est finie.";
        if (!pouvoirCarteEnMain(player, action)) return `${def.nom} n’est pas dans ta main.`;
        if (def.pouvoir === "cible" || def.pouvoir === "gardien") {
          if (!pouvoirGardiensPossibles(action, player.id).length) return `${def.nom} : aucun gardien ne peut s’en servir ici.`;
        }
        /* Une Inspiration par tour : sur un petit paquet, elle se repiochait et
           se rejouait jusqu'à 4 fois par tour (+3 cartes, 5 victoires sur 6). */
        if (action === "INSPIRATION" && player.inspirationTour === state.turn) return "Une seule Inspiration par tour.";
        if (def.pouvoir === "choix" && !pouvoirChoixPossibles(action, player).length) {
          return action === "RAPPEL" ? "Rappel : rien à reprendre dans ta défausse." : "Offrande : rien à exiler (paquet minimum atteint).";
        }
        return null;
      }

      /** Joue une action POUVOIR dans `state`. Rend { etapes } ou null. */
      function pouvoirAppliquer(action) {
        const player = currentPlayer();
        const def = pouvoirDef(action?.action);
        if (!def || pouvoirRefus(action.action, player)) return null;
        const carte = pouvoirCarteEnMain(player, action.action);
        let etapes = [];
        if (def.pouvoir === "cible" || def.pouvoir === "gardien") {
          const gardien = characterById(action.charId);
          if (!gardien || gardien.player !== player.id || gardien.creature) return null;
          const r = def.pouvoir === "gardien" ? gardien.r : action.r;
          const c = def.pouvoir === "gardien" ? gardien.c : action.c;
          etapes = pouvoirExecuterPlateau(action.action, gardien, r, c);
          if (!etapes) return null;
          paquetDefausserForte(player, carte);
        } else if (action.action === "INSPIRATION") {
          // Pioche d'abord : la carte, encore en main, ne peut pas se repiocher.
          drawCards(player, (player.hand || []).length + 2);
          player.inspirationTour = state.turn;
          paquetDefausserForte(player, carte);
          etapes.push({ kind: "pioche", n: 2 });
        } else if (action.action === "RAPPEL") {
          if (!pouvoirChoixPossibles("RAPPEL", player).includes(action.choix)) return null;
          const i = (player.discard || []).findIndex(c => c && !c.temporaire && c.action === action.choix);
          const [reprise] = player.discard.splice(i, 1);
          const enMain = { ...reprise, used: false, fromStash: false };
          if (carteForte(enMain)) enMain.restant = PAQUET_CARTES[enMain.action].valeur;
          paquetDefausserForte(player, carte);
          player.hand.push(enMain);
          etapes.push({ kind: "rappel", carte: action.choix });
        } else if (action.action === "OFFRANDE") {
          if (!pouvoirChoixPossibles("OFFRANDE", player).includes(action.choix)) return null;
          paquetDefausserForte(player, carte);
          const i = player.hand.findIndex(c => c && !c.used && c.action === action.choix);
          if (i < 0) return null;
          player.hand.splice(i, 1);
          const marche = state.rotation?.marche;
          if (marche) marche.exils[player.id] = (marche.exils[player.id] || 0) + 1;
          drawCards(player, player.hand.length + 1);
          etapes.push({ kind: "offrande", carte: action.choix });
        } else {
          return null;
        }
        return { etapes };
      }

      /* Arbitre en ligne (regles.js) : une carte à pouvoir est un coup du
         journal, contrôlé et rejoué par le même pouvoirAppliquer. */
      REGLES_CHAMPS.POUVOIR = ["action", "charId", "r", "c", "choix"];
      const pouvoirControleBase = reglesControleAvant;
      reglesControleAvant = function reglesControleAvantPouvoirs(action) {
        if (action.type !== "POUVOIR") return pouvoirControleBase(action);
        return pouvoirRefus(action.action);
      };
      const pouvoirNoyauBase = reglesExecuterNoyau;
      reglesExecuterNoyau = function reglesExecuterNoyauPouvoirs(action) {
        return action.type === "POUVOIR" ? pouvoirAppliquer(action) : pouvoirNoyauBase(action);
      };

      /* ---------- Ancre : la poussée de force 1 ne la déplace pas -------- */
      const pouvoirResoudreBase = resoudrePousseeBloc;
      resoudrePousseeBloc = function resoudrePousseeBlocAncre(startR, startC, dr, dc, force, options) {
        const plan = pouvoirResoudreBase(startR, startC, dr, dc, force, options);
        if (!plan || Math.max(1, Math.floor(force || 1)) > 1) return plan;
        const ancre = plan.mouvements.some(mv => mv.kind === "char" && characterById(mv.id)?.ancre != null);
        return ancre ? null : plan;
      };

      // L'ancre tient jusqu'au début du prochain tour de son joueur.
      const pouvoirBeginTurnBase = beginTurn;
      beginTurn = function beginTurnPouvoirs(...args) {
        const resultat = pouvoirBeginTurnBase.apply(this, args);
        pouvoirLeverAncres();
        return resultat;
      };
      function pouvoirLeverAncres() {
        if (!state?.characters || state.rotation?.choix?.ouvertureEnAttente) return;
        state.characters.forEach(g => { if (g.ancre != null && g.ancre === state.currentPlayer) delete g.ancre; });
      }

      /* ---------- Aperçu : ce que le pouvoir produirait ----------------- */
      /** Les pièces déplacées, au format des aperçus de poussée (kaykit3d). */
      function pouvoirImpacts(etapes) {
        const parId = new Map();
        const ajouter = impact => {
          const cle = `${impact.type}:${impact.id}`;
          const avant = parId.get(cle);
          parId.set(cle, avant ? { ...impact, from: avant.from } : impact);
        };
        (etapes || []).forEach(e => {
          if (e.kind === "pas") ajouter({ type: "character", id: e.id, from: e.de, to: e.vers, fell: false });
          if (e.kind !== "poussee") return;
          e.mouvements.forEach(mv => ajouter({
            type: mv.kind === "char" ? "character" : mv.kind, id: mv.id, from: mv.from,
            to: mv.chute ? null : mv.to, fell: !!mv.chute, vide: mv.chute ? mv.vide || null : null, lastLand: mv.to
          }));
        });
        return [...parId.values()].map(impact => ({
          ...impact, carrying: impact.type === "character" && characterCarriesCrown(impact.id)
        }));
      }

      /** Simule le pouvoir sur une copie et rend ses impacts (sans rien toucher). */
      function pouvoirSimulerImpacts(action, charId, r, c) {
        try {
          return withSimulatedState(cloneStateForSimulation(), () => {
            const resultat = pouvoirAppliquer({ type: "POUVOIR", action, charId, r, c });
            return resultat ? pouvoirImpacts(resultat.etapes) : null;
          });
        } catch (erreur) {
          return null;
        }
      }

      /* ---------- Geste du joueur ---------------------------------------- */
      /* Carte de plateau jouée : le plateau entre en « mode pouvoir ». Au
         repos, des anneaux fins montrent les gardiens qui peuvent s'en servir,
         puis les cases visées ; au survol, le résultat final (pièces à leur
         place d'arrivée, chute en rouge), comme pour la poussée. Un nouveau
         clic sur la carte, ou ailleurs, abandonne. */
      let pouvoirMode = null; // { action, charId }

      function pouvoirPlateauEnCours() {
        if (!pouvoirMode || !state || ilyosSimulationActive) return false;
        if (state.phase !== "ACTION_SELECT" || !pouvoirCarteEnMain(currentPlayer(), pouvoirMode.action)) {
          pouvoirMode = null;
          return false;
        }
        return true;
      }
      function pouvoirActionEnCours() {
        return pouvoirPlateauEnCours() ? pouvoirMode.action : (pouvoirChoixOuvert?.action || null);
      }
      function pouvoirQuitter(rendre = true) {
        pouvoirMode = null;
        pouvoirFermerChoix();
        if (rendre && state) renderAll();
      }

      function pouvoirJouerCarte(action) {
        if (!state || state.inputLocked || !canLocalPlayerAct()) return;
        if (!["ACTION_SELECT", "ACTION", "SMART_CHAR"].includes(state.phase)) return;
        const def = pouvoirDef(action);
        if (!def) return;
        if (pouvoirActionEnCours() === action) { pouvoirQuitter(); return; }
        pouvoirQuitter(false);
        const refus = pouvoirRefus(action);
        if (refus) { refuserAction(refus); renderAll(); return; }
        if (state.phase !== "ACTION_SELECT") cancelSelectedCard();
        if (def.pouvoir === "instant") { pouvoirJouer({ type: "POUVOIR", action }); return; }
        if (def.pouvoir === "choix") { pouvoirOuvrirChoix(action); return; }
        const gardiens = pouvoirGardiensPossibles(action);
        pouvoirMode = { action, charId: def.pouvoir === "cible" && gardiens.length === 1 ? gardiens[0].id : null };
        playSfx("card");
        renderAll();
        refreshKayKitHoverPreviews();
      }

      function pouvoirClicCase(r, c) {
        const { action } = pouvoirMode;
        const def = pouvoirDef(action);
        const clique = characterAt(r, c);
        const eligible = clique && !clique.creature && clique.player === state.currentPlayer && pouvoirCibles(action, clique).length > 0;
        if (def.pouvoir === "gardien") {
          if (eligible) pouvoirJouer({ type: "POUVOIR", action, charId: clique.id, r, c });
          else pouvoirQuitter();
          return;
        }
        const gardien = pouvoirMode.charId ? characterById(pouvoirMode.charId) : null;
        if (gardien && pouvoirCibles(action, gardien).some(([cr, cc]) => cr === r && cc === c)) {
          pouvoirJouer({ type: "POUVOIR", action, charId: gardien.id, r, c });
          return;
        }
        if (eligible && clique.id !== pouvoirMode.charId) {
          pouvoirMode = { action, charId: clique.id };
          playSfx("card");
          renderAll();
          refreshKayKitHoverPreviews();
          return;
        }
        pouvoirQuitter();
      }

      const pouvoirClicBase = onCellClick;
      onCellClick = function onCellClickPouvoirs(event) {
        if (!pouvoirPlateauEnCours()) return pouvoirClicBase(event);
        if (!state || state.winner !== null || state.inputLocked || !canLocalPlayerAct()) return;
        pouvoirClicCase(Number(event.currentTarget.dataset.r), Number(event.currentTarget.dataset.c));
      };

      /** Joue le pouvoir pour de vrai : annulation, règle, puis mise en scène. */
      function pouvoirJouer(action) {
        const def = pouvoirDef(action.action);
        const joueur = currentPlayer();
        const acteur = action.charId ? characterById(action.charId) : null;
        const releve = typeof tourAdverseReleve === "function" && tourAdverseReleve();
        const avant = releve ? snapshotState() : null;
        if (!joueur?.isAI) saveUndoSnapshot();
        const resultat = pouvoirAppliquer(action);
        pouvoirMode = null;
        pouvoirFermerChoix();
        if (!resultat) {
          if (!joueur?.isAI) discardLastUndoSnapshot();
          if (!joueur?.isAI) refuserAction(`${def?.nom || "Carte"} : impossible ici.`);
          renderAll();
          return false;
        }
        // Journal du tour : l'arbitre en ligne rejoue aussi les pouvoirs.
        reglesNoter({ type: "POUVOIR", action: action.action, charId: action.charId, r: action.r, c: action.c, choix: action.choix });
        carteJoueeEnvol(def.type, joueur);
        try { pouvoirPresenter(resultat.etapes, acteur, action); } catch (erreur) { console.warn("[ILYOS] pouvoir", erreur); }
        if (releve) {
          try { pouvoirRelever(resultat.etapes, acteur, avant); } catch (erreur) { /* le rejeu n'est qu'un plus */ }
        }
        resetKayKitPointerFeedback();
        renderAll();
        scheduleKayKitSync();
        return true;
      }

      /** Gestes, sons et message court. Rien ici ne touche à la règle. */
      function pouvoirPresenter(etapes, acteur, action) {
        const def = pouvoirDef(action.action);
        const anime = isKayKitBoardActive() && !kaykitReducedMotion();
        const pas = etapes.filter(e => e.kind === "pas");
        const poussees = etapes.filter(e => e.kind === "poussee");
        if (anime) {
          pas.forEach(e => {
            const duree = Math.min(1400, 160 + e.chemin.length * 300);
            queueKayKitActionAnimation(e.id, "move", duree, { r: e.vers[0], c: e.vers[1] }, e.chemin, null, e.de);
          });
          // La poussée suit le pas de la Charge ; elle part tout de suite sinon.
          const delai = pas.length && poussees.length ? 380 : 0;
          if (poussees.length) {
            setTimeout(() => {
              const premier = poussees[0];
              queueKayKitActionAnimation(premier.pousseurId, "attack", 900, { r: premier.cible[0], c: premier.cible[1], force: 1 });
              poussees.forEach(e => e.mouvements
                .filter(mv => mv.kind === "char" && !mv.chute && characterById(mv.id))
                .forEach(mv => queueKayKitActionAnimation(mv.id, "hurt", 850, { r: e.de[0], c: e.de[1], force: 1 })));
              kaykitAuContact(() => kaykitChoc(1));
            }, delai);
          }
        }
        const tombes = poussees.reduce((n, e) => n + e.mouvements.filter(mv => mv.chute).length, 0);
        if (poussees.length && !tombes) playSfx("push");
        else if (!poussees.length) playSfx(def.pouvoir === "instant" || def.pouvoir === "choix" ? "card" : "crownTake");
        if (acteur && etapes.some(e => e.kind === "ancre")) animateCellPulse(acteur.r, acteur.c, "spawn-arrival");
        const detail = action.choix ? ` (${PAQUET_CARTES[action.choix]?.nom || ACTIONS[action.choix]?.name || action.choix})` : "";
        showToast(`${currentPlayer().name} joue ${def.nom}${detail}${tombes ? ` : ${tombes} gardien${tombes > 1 ? "s" : ""} tombe${tombes > 1 ? "nt" : ""}` : ""}.`);
      }

      /** Rejeu du tour adverse (tour-adverse.js) : pas et chutes du pouvoir. */
      function pouvoirRelever(etapes, acteur, avant) {
        const pas = etapes.filter(e => e.kind === "pas").map(e => ({ id: e.id, de: e.de, vers: e.vers }));
        const poussees = etapes.filter(e => e.kind === "poussee");
        poussees.forEach(e => e.mouvements.forEach(mv => {
          if (mv.kind === "char" && !mv.chute) pas.push({ id: mv.id, de: mv.from, vers: mv.to });
        }));
        const chutes = [];
        poussees.forEach(e => e.mouvements.forEach(mv => {
          if (mv.kind === "char" && mv.chute) chutes.push({ id: mv.id, direction: [Math.sign(mv.vide[0] - mv.from[0]), Math.sign(mv.vide[1] - mv.from[1])] });
        }));
        if (chutes.length && acteur) {
          const e = poussees[0];
          tourAdverseAjouter({ type: "push", pusherId: acteur.id, cible: e.cible, de: e.de, chutes, touches: pas.map(p => p.id), force: 1 }, avant);
        } else if (pas.length) {
          tourAdverseAjouter({ type: "loups-pas", pas }, avant);
        }
      }

      /* ---------- Rappel et Offrande : désigner une carte --------------- */
      let pouvoirChoixOuvert = null; // { action, panneau }
      function pouvoirFermerChoix() {
        if (!pouvoirChoixOuvert) return;
        pouvoirChoixOuvert.panneau?.remove();
        pouvoirChoixOuvert = null;
      }
      function pouvoirOuvrirChoix(action) {
        if (typeof document === "undefined" || !els?.gameScreen) return;
        const def = pouvoirDef(action);
        const sortes = pouvoirChoixPossibles(action);
        const panneau = document.createElement("div");
        panneau.className = "rt-pouvoir-choix";
        panneau.setAttribute("role", "dialog");
        panneau.setAttribute("aria-label", def.nom);
        const cartes = sortes.map(sorte => {
          const forte = PAQUET_CARTES[sorte] && carteForte({ action: sorte });
          const type = PAQUET_CARTES[sorte]?.type || sorte;
          const nom = PAQUET_CARTES[sorte]?.nom || ACTIONS[sorte]?.name || sorte;
          const marque = forte ? paquetMarque(PAQUET_CARTES[sorte]) : "";
          return `<button type="button" class="rt-mcarte rt-ccarte rt-mcarte-${String(type).toLowerCase()}" data-pouvoir-choix="${sorte}" title="${nom}">
            <span class="rt-mcarte-ico">${HUD_V2_ICONS[type] || ""}${marque ? `<em>${marque}</em>` : ""}</span><b>${nom}</b></button>`;
        }).join("");
        panneau.innerHTML = `<div class="rt-choix-boite rt-pouvoir-boite">
          <div class="rt-marche-tete"><span>${def.nom.toUpperCase()}</span><small>${def.texte}</small></div>
          <div class="rt-choix-cartes">${cartes}</div></div>`;
        panneau.addEventListener("click", evenement => {
          evenement.stopPropagation();
          const bouton = evenement.target.closest("[data-pouvoir-choix]");
          if (bouton) pouvoirJouer({ type: "POUVOIR", action, choix: bouton.dataset.pouvoirChoix });
          else if (!evenement.target.closest(".rt-pouvoir-boite")) pouvoirQuitter();
        });
        ["pointerdown", "mousedown", "touchstart", "wheel"].forEach(t => panneau.addEventListener(t, e => e.stopPropagation(), { passive: true }));
        els.gameScreen.appendChild(panneau);
        pouvoirChoixOuvert = { action, panneau };
        playSfx("card");
        renderAll();
      }

      /* Le mode s'efface dès qu'une autre action commence ou que le tour
         passe ; la carte en cours garde sa lueur dans la main. */
      const pouvoirRenderAllBase = renderAll;
      renderAll = function renderAllPouvoirs(...args) {
        if (pouvoirChoixOuvert && (!state || state.phase !== "ACTION_SELECT" || !pouvoirCarteEnMain(currentPlayer(), pouvoirChoixOuvert.action))) pouvoirFermerChoix();
        pouvoirPlateauEnCours();
        return pouvoirRenderAllBase.apply(this, args);
      };

      /** Classes du plateau tactique 2D (qui ne lit que les classes). */
      function pouvoirClassesCase(r, c) {
        if (!pouvoirPlateauEnCours()) return [];
        const { action, charId } = pouvoirMode;
        const def = pouvoirDef(action);
        const ici = characterAt(r, c);
        if (charId && ici?.id === charId) return ["selected-character"];
        const gardien = charId ? characterById(charId) : null;
        if (gardien && pouvoirCibles(action, gardien).some(([cr, cc]) => cr === r && cc === c)) return ["reachable"];
        if (ici && !ici.creature && ici.player === state.currentPlayer && pouvoirCibles(action, ici).length) {
          return def.pouvoir === "gardien" ? ["reachable"] : ["direct-move-candidate"];
        }
        return [];
      }

      /* ---------- 3D : anneaux au repos, résultat au survol -------------- */
      function pouvoirCleApercu() {
        if (!pouvoirPlateauEnCours()) return null;
        const survol = kaykit3D?.hoverCell;
        return [pouvoirMode.action, pouvoirMode.charId, survol ? survol.r : null, survol ? survol.c : null];
      }

      const POUVOIR_TEINTE = { MOVE: 0xd9922f, PUSH: 0xff8a32 };
      function pouvoirAnneau(r, c, couleur, rayon = .19, opacite = .78) {
        const groupe = kaykit3D?.actionPreviewGroup;
        if (!groupe) return;
        const p = kaykitCellPosition(r, c, kaykitCellSurfaceY(r, c) + .026);
        const anneau = new THREE.Mesh(
          kaykitGeometry(`pouvoir-anneau-${rayon}`, () => new THREE.TorusGeometry(rayon, .024, 8, 28)),
          new THREE.MeshBasicMaterial({ color: couleur, transparent: true, opacity: opacite, depthWrite: false, side: THREE.DoubleSide })
        );
        anneau.material.userData = { ilyosTransient: true };
        anneau.rotation.x = -Math.PI / 2;
        anneau.position.set(p.x, p.y, p.z);
        anneau.renderOrder = 22;
        groupe.add(anneau);
        registerKayKitFadeIn(anneau);
      }

      /** Appelé par refreshKayKitHoverPreviews (kaykit3d.js) en mode pouvoir. */
      function pouvoirDessinerApercu() {
        const { action, charId } = pouvoirMode;
        const def = pouvoirDef(action);
        const teinte = POUVOIR_TEINTE[def.type] || 0xf4d28e;
        const survol = kaykit3D?.hoverCell;
        const gardien = charId ? characterById(charId) : null;
        // Les gardiens qui peuvent jouer la carte : anneau d'or fin à leurs pieds.
        pouvoirGardiensPossibles(action).forEach(g => {
          if (g.id === charId) pouvoirAnneau(g.r, g.c, 0xffe3a0, .27, .95);
          else pouvoirAnneau(g.r, g.c, 0xf4d28e, .27, .55);
        });
        if (gardien) pouvoirCibles(action, gardien).forEach(([r, c]) => pouvoirAnneau(r, c, teinte));
        if (!survol) return;
        // Au survol : le résultat final, comme pour une poussée.
        let auteur = gardien, cible = null;
        if (def.pouvoir === "gardien") {
          const ici = characterAt(survol.r, survol.c);
          if (ici && !ici.creature && ici.player === state.currentPlayer && pouvoirCibles(action, ici).length) { auteur = ici; cible = [ici.r, ici.c]; }
        } else if (gardien && pouvoirCibles(action, gardien).some(([r, c]) => r === survol.r && c === survol.c)) {
          cible = [survol.r, survol.c];
        }
        if (!auteur || !cible) return;
        if (action === "ANCRE") {
          pouvoirAnneau(cible[0], cible[1], 0xffd76a, .31, 1);
          return;
        }
        const impacts = pouvoirSimulerImpacts(action, auteur.id, cible[0], cible[1]);
        if (impacts?.length) renderPushBlockPreview(impacts);
      }

      /** Survol pendant le mode pouvoir : curseur et réticule sobres. */
      const pouvoirIntentionBase = kaykitHoverIntent;
      kaykitHoverIntent = function kaykitHoverIntentPouvoirs(r, c, hitAction) {
        if (!pouvoirPlateauEnCours()) return pouvoirIntentionBase(r, c, hitAction);
        // Sans texte ni croix rouge : les anneaux disent déjà où agir.
        return pouvoirClassesCase(r, c).length > 0
          ? { kind: "invocation", actionable: true, color: 0xf4d28e, label: "" }
          : { kind: "neutral", actionable: false, color: 0x9aa3ad, label: "" };
      };

      /* Gardiens ancrés : un fin sceau d'or au sol, posé une fois par
         synchronisation de la scène (rien n'est animé). */
      const pouvoirSyncSceneBase = syncKayKitScene;
      syncKayKitScene = function syncKayKitScenePouvoirs() {
        pouvoirSyncSceneBase();
        try { pouvoirSyncAncres3D(); } catch (erreur) { console.warn("[ILYOS] ancres 3D", erreur); }
      };
      function pouvoirSyncAncres3D() {
        if (!kaykit3D?.scene) return;
        const ancres = (state?.characters || []).filter(g => g.ancre != null);
        let groupe = kaykit3D.pouvoirAncres;
        const cle = ancres.map(g => `${g.id}@${g.r},${g.c}`).join("|");
        if (groupe && groupe.userData.cle === cle) return;
        if (groupe) [...groupe.children].forEach(o => { groupe.remove(o); o.material?.dispose?.(); });
        if (!ancres.length) { if (groupe) { groupe.visible = false; groupe.userData.cle = cle; } return; }
        if (!groupe) {
          groupe = new THREE.Group();
          groupe.name = "pouvoir-ancres";
          kaykit3D.scene.add(groupe);
          kaykit3D.pouvoirAncres = groupe;
        }
        groupe.userData.cle = cle;
        groupe.visible = true;
        ancres.forEach(g => {
          const p = kaykitCellPosition(g.r, g.c, kaykitCellSurfaceY(g.r, g.c) + .03);
          [[.3, .03, 1], [.37, .014, .7]].forEach(([rayon, epaisseur, opacite]) => {
            const anneau = new THREE.Mesh(
              kaykitGeometry(`ancre-sceau-${rayon}`, () => new THREE.TorusGeometry(rayon, epaisseur, 8, 36)),
              new THREE.MeshBasicMaterial({ color: 0xf2c65a, transparent: true, opacity: opacite, depthWrite: false, side: THREE.DoubleSide })
            );
            anneau.rotation.x = -Math.PI / 2;
            anneau.position.set(p.x, p.y, p.z);
            anneau.renderOrder = 19;
            groupe.add(anneau);
          });
        });
      }

      /* ---------- Le CPU ------------------------------------------------- */
      /* Seuils d'évaluation (mêmes unités que PLAN_POIDS : un point validé
         vaut 6 300). Une carte à pouvoir reste en main d'un tour à l'autre :
         le CPU peut attendre le bon moment au lieu de la gâcher. */
      PLAN_POIDS.pouvoirSeuil = 80;
      PLAN_POIDS.pouvoirSeuilAncre = 60;

      /* L'évaluateur mesure les menaces d'expulsion sans passer par
         resoudrePousseeBloc (plannerVideAPortee) : un gardien ancré n'y
         tombe qu'à partir d'une force 2. C'est ce qui donne sa valeur à
         l'Ancre pour le CPU, et ce qui lui fait respecter celle de l'autre. */
      const pouvoirVideAPorteeBase = plannerVideAPortee;
      plannerVideAPortee = function plannerVideAPorteeAncre(r, c, dr, dc, force) {
        const besoin = pouvoirVideAPorteeBase(r, c, dr, dc, force);
        if (besoin !== 1 || characterAt(r, c)?.ancre == null) return besoin;
        return force >= 2 ? 2 : 0;
      };

      /** Toutes les actions POUVOIR légales du joueur au trait. */
      function pouvoirsCandidats(playerId, moment = "debut") {
        const player = state?.players?.[playerId];
        if (!player || !paquetActif() || player !== currentPlayer()) return [];
        const vues = new Set();
        const liste = [];
        (player.hand || []).forEach(carte => {
          const def = pouvoirDef(carte?.action);
          if (!def || carte.used || vues.has(carte.action)) return;
          vues.add(carte.action);
          const action = carte.action;
          if (pouvoirRefus(action, player)) return;
          if (action === "ANCRE" ? moment !== "fin" : (moment === "fin" && (def.pouvoir === "instant" || def.pouvoir === "choix"))) return;
          if (def.pouvoir === "instant") { liste.push({ type: "POUVOIR", action }); return; }
          if (def.pouvoir === "choix") {
            pouvoirChoixPossibles(action, player).forEach(choix => liste.push({ type: "POUVOIR", action, choix }));
            return;
          }
          pouvoirGardiensPossibles(action, playerId).forEach(g => {
            pouvoirCibles(action, g).forEach(([r, c]) => liste.push({ type: "POUVOIR", action, charId: g.id, r, c }));
          });
        });
        return liste;
      }

      /** Le pouvoir que le CPU joue maintenant, ou null.
       *  — Inspiration : toujours, en début de tour (plus de cartes à planifier).
       *  — Rappel : la carte la plus précieuse de la défausse.
       *  — Offrande : une Boue, sinon un Déplacer en trop.
       *  — Plateau : le coup qui améliore le plus l'évaluation du planner. */
      function plannerChoisirPouvoir(playerId, moment = "debut") {
        const candidats = pouvoirsCandidats(playerId, moment);
        if (!candidats.length) return null;
        const player = state.players[playerId];
        const inspiration = candidats.find(a => a.action === "INSPIRATION");
        if (inspiration) return inspiration;
        const valeur = sorte => (PAQUET_PRIORITE[sorte] ?? 0) + (PLAN_POIDS.paquetPreference?.[sorte] || 0);
        const rappels = candidats.filter(a => a.action === "RAPPEL").sort((a, b) => valeur(b.choix) - valeur(a.choix));
        if (rappels.length && valeur(rappels[0].choix) >= 2) return rappels[0];
        const offrande = candidats.find(a => a.action === "OFFRANDE" && a.choix === "BOUE")
          || (paquetCompte(player, "MOVE") > 4 ? candidats.find(a => a.action === "OFFRANDE" && a.choix === "MOVE") : null);
        if (offrande) return offrande;

        const plateau = candidats.filter(a => a.charId);
        if (!plateau.length) return null;
        const noter = () => evaluateStrategicState(playerId);
        const base = noter();
        let meilleur = null, gain = -Infinity;
        plateau.forEach(action => {
          const note = withSimulatedState(cloneStateForSimulation(), () => (pouvoirAppliquer(action) ? noter() : -Infinity));
          if (note - base > gain) { gain = note - base; meilleur = action; }
        });
        const seuil = meilleur?.action === "ANCRE" ? PLAN_POIDS.pouvoirSeuilAncre : PLAN_POIDS.pouvoirSeuil;
        return meilleur && gain > seuil ? meilleur : null;
      }

      /** Le CPU joue ses pouvoirs (au plus 4), avec un temps pour les voir. */
      async function pouvoirsJouerIA(playerId, moment, encore = () => true) {
        let joues = 0;
        for (let i = 0; i < 4 && encore(); i++) {
          let action = null;
          try { action = cpuAvecStyle(playerId, () => plannerChoisirPouvoir(playerId, moment)); } catch (erreur) { console.warn("[ILYOS] pouvoir CPU", erreur); }
          if (!action || !pouvoirJouer(action)) break;
          joues++;
          await sleep(action.charId ? 1100 : 650);
        }
        return joues;
      }

      const pouvoirRunAIBase = runAITurn;
      runAITurn = async function runAITurnPouvoirs(token) {
        while (state && choixEnCours()) await sleep(250);
        if (state && token === aiRunToken && isCurrentPlayerAI() && paquetActif() && state.winner === null && !ilyosSimulationActive) {
          const joueur = state.currentPlayer;
          await pouvoirsJouerIA(joueur, "debut", () => !!state && token === aiRunToken && state.currentPlayer === joueur && state.winner === null);
        }
        return pouvoirRunAIBase(token);
      };

      const pouvoirEndTurnBase = endTurn;
      endTurn = async function endTurnPouvoirs(force = false) {
        const joueur = state && currentPlayer();
        if (joueur?.isAI && paquetActif() && state.winner === null && !ilyosSimulationActive && !choixEnCours()) {
          const id = state.currentPlayer;
          try { await pouvoirsJouerIA(id, "fin", () => !!state && state.currentPlayer === id && state.winner === null); } catch (erreur) { console.warn("[ILYOS] pouvoir CPU", erreur); }
        }
        pouvoirMode = null;
        pouvoirFermerChoix();
        return pouvoirEndTurnBase(force);
      };

      /* Self-play (diagnostics.js) : les mêmes choix que pouvoirsJouerIA, sans
         attente ni présentation, pour que les bancs jouent aussi les pouvoirs.
         pouvoirJournal compte les cartes jouées (mesure d'équilibre). */
      const pouvoirJournal = [];
      function pouvoirsJouerSimule(playerId, moment) {
        let joues = 0;
        for (let i = 0; i < 4 && state.winner === null && state.currentPlayer === playerId; i++) {
          let action = null;
          try { action = cpuAvecStyle(playerId, () => plannerChoisirPouvoir(playerId, moment)); } catch (erreur) { action = null; }
          if (!action || !pouvoirAppliquer(action)) break;
          pouvoirJournal.push({ joueur: playerId, tour: state.turn, action: action.action, choix: action.choix ?? null });
          joues++;
        }
        return joues;
      }

      window.ILYOS_ROTATION_POUVOIRS = {
        /* Bancs : cibles, candidats et application, sur l'état courant. */
        cibles: (action, charId) => pouvoirCibles(action, characterById(charId)),
        candidats: (playerId, moment) => pouvoirsCandidats(playerId ?? state?.currentPlayer, moment),
        choixIA: (playerId, moment) => plannerChoisirPouvoir(playerId ?? state?.currentPlayer, moment),
        appliquer: action => !!pouvoirAppliquer({ type: "POUVOIR", ...action }),
        jouer: action => pouvoirJouer({ type: "POUVOIR", ...action }),
        carte: action => pouvoirJouerCarte(action),
        mode: () => (pouvoirPlateauEnCours() ? { ...pouvoirMode } : null),
        clic: (r, c) => (pouvoirPlateauEnCours() ? (pouvoirClicCase(r, c), true) : false),
        impacts: (action, charId, r, c) => pouvoirSimulerImpacts(action, charId, r, c),
        journal: (vider = false) => { const copie = pouvoirJournal.slice(); if (vider) pouvoirJournal.length = 0; return copie; }
      };
