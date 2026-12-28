      /* =====================================================================
         MODE ROTATION — but TRAVERSÉE (maquette du 30/11, règles du doc
         « Deckbuilding dans Ilyos — propositions », section Traversée).

         — Un de tes gardiens est « en route » dès qu'il se tient sur une des
           3 cases d'un de tes villages : ce village devient son départ.
         — Il entre sur une des 3 cases de son ARRIVÉE : tu gagnes. L'arrivée
           se choisit avant la partie (Taekun, 28/12) : TON AUTRE village, ou
           un village ADVERSE (`state.rotation.arrivee === "adverse"`).
         — Pose classique (une île par tour), pas de couronnes. Le chemin se
           construit île par île ; l'adversaire le casse (magie, poussée,
           barrage).
         — Fin de secours : plus de place pour poser, ou 12 manches. Gagne le
           camp dont un gardien en route est le plus près de son arrivée ;
           égalité : match nul.

         `state.rotation.enRoute` : id du gardien → index (dans
         villagesForPlayer) de son village de départ. Mis à jour après chaque
         coup par les noyaux de règles, donc aussi dans l'anticipation du
         planner, toujours par copie (un clone peut partager l'objet).
         ===================================================================== */
      const TRAVERSEE_MANCHES = 12;
      // Coût d'une case vide dans la distance : il faudra y poser une île.
      const TRAVERSEE_COUT_VIDE = 3;

      function butTraversee(source = state) {
        return source?.rotation?.but === "traversee";
      }

      /* Appelé par rotationInstaller (rotation.js). */
      function traverseeInstaller(arrivee = null, depart = null) {
        Object.assign(state.rotation, {
          manches: TRAVERSEE_MANCHES,
          enRoute: {},
          ...(arrivee === "adverse" ? { arrivee: "adverse" } : {})
        });
        state.rules = { ...(state.rules || {}), disableSecondCrown: true };
        rotationRangerCouronnes();
        if (depart === "relais") traverseeMiseEnPlaceRelais();
      }

      /* Départ « Relais » : un setup dessiné pour chaque arrivée. Tous les
         gardiens sont déjà en route, partis du village le plus proche d'eux
         (du plus lointain pour ceux qui ont « passé » le centre) : la première
         décision est de courir, de couper ou de protéger. */
      function traverseeMiseEnPlaceRelais() {
        if (state.players.length !== 2) return;
        const setup = traverseeArriveeAdverse() ? "relais" : "relaisCroise";
        const { characters, passes } = symmetricSetup(setup);
        const parCamp = characters.length / 2;
        applyStartingBoardMode("symmetric", setup);
        state.rotation.setup = setup;
        state.rotation.enRoute = Object.fromEntries(traverseeGardiens().map(g => {
          const passe = passes.includes(characters.findIndex(x => x.id === g.id) % parCamp);
          const distances = villagesForPlayer(traverseeJoueurDe(g)).map(v => Math.abs(v.r - g.r) + Math.abs(v.c - g.c));
          return [g.id, distances.indexOf(passe ? Math.max(...distances) : Math.min(...distances))];
        }));
      }

      function traverseeArriveeAdverse() {
        return state?.rotation?.arrivee === "adverse";
      }

      /** Le joueur qui possède ce gardien (ou ses villages, en équipe). */
      function traverseeJoueurDe(g) {
        return state.players[proprietaireGardien(g)] || state.players[g.player];
      }

      /** Villages où ce joueur peut arriver en étant parti de `depart`
       *  (index d'un de ses villages). */
      function traverseeVillagesArrivee(joueur, depart) {
        if (traverseeArriveeAdverse()) {
          return state.players.filter(p => !memeEquipe(p.id, joueur.id)).flatMap(p => villagesForPlayer(p));
        }
        return villagesForPlayer(joueur).filter((_, i) => i !== depart);
      }

      function traverseeCasesArrivee(joueur, depart) {
        return traverseeVillagesArrivee(joueur, depart).flatMap(v => cornerCrownCellsForVillage(v));
      }

      function traverseeGardiens(source = state) {
        return (source.characters || []).filter(g => !g.creature && !estNeutre(g) && source.players[g.player]);
      }

      /** Index du village du joueur sur lequel se tient la case, ou -1. */
      function traverseeVillageDe(joueur, r, c) {
        return villagesForPlayer(joueur).findIndex(v =>
          cornerCrownCellsForVillage(v).some(([vr, vc]) => vr === r && vc === c));
      }

      /* Après chaque coup : départs et arrivées. Rend le gardien arrivé, ou
         null. */
      function traverseeApres() {
        if (!butTraversee() || !state || (state.winner !== null && state.winner !== undefined)) return null;
        const avant = state.rotation.enRoute || {};
        const apres = {};
        let arrive = null;
        traverseeGardiens().forEach(g => {
          const joueur = traverseeJoueurDe(g);
          const ici = traverseeVillageDe(joueur, g.r, g.c);
          const depart = avant[g.id];
          const arrivee = depart !== undefined
            && traverseeCasesArrivee(joueur, depart).some(([r, c]) => r === g.r && c === g.c);
          if (arrivee && !arrive) arrive = g;
          // Un départ n'est remplacé que par un autre départ, jamais par l'arrivée.
          apres[g.id] = ici >= 0 && !arrivee ? ici : depart;
          if (apres[g.id] === undefined) delete apres[g.id];
        });
        const change = Object.keys(apres).length !== Object.keys(avant).length
          || Object.keys(apres).some(id => apres[id] !== avant[id]);
        if (change) state.rotation = { ...state.rotation, enRoute: apres };
        if (arrive) traverseeVictoire(arrive);
        return arrive;
      }

      function traverseeVictoire(gardien) {
        const gagnant = state.players[gardien.player];
        if (!gagnant) return;
        state.players.forEach(p => { if (memeEquipe(p.id, gagnant.id)) p.score = 1; });
        state.winner = gagnant.id;
        if (ilyosSimulationActive) return;
        stopTurnTimer();
        triggerScoreAnimation(gagnant.id);
        playVictoryCelebration(gagnant.id);
        setTimeout(() => showVictory(gagnant,
          traverseeArriveeAdverse()
            ? `${gagnant.name} a traversé l’archipel jusqu’à un village adverse.`
            : `${gagnant.name} a traversé l’archipel d’un village à l’autre.`), 1500);
      }

      /* Les noyaux de règles : partie réelle, self-play et planner. */
      [
        ["applyMoveCore", f => (applyMoveCore = f), () => applyMoveCore],
        ["applyPushCore", f => (applyPushCore = f), () => applyPushCore],
        ["applyMagicRotationCore", f => (applyMagicRotationCore = f), () => applyMagicRotationCore],
        ["applyIslandPlacementCore", f => (applyIslandPlacementCore = f), () => applyIslandPlacementCore]
      ].forEach(([, ecrire, lire]) => {
        const base = lire();
        ecrire(function traverseeNoyau() {
          const resultat = base.apply(this, arguments);
          if (resultat && butTraversee()) traverseeApres();
          return resultat;
        });
      });

      /* ---------- Distances ----------------------------------------------- */
      /** Coût du plus court chemin d'une case à un ensemble de cases : 1 par
       *  case de terre, TRAVERSEE_COUT_VIDE par case vide à combler. */
      function traverseeDistance(r0, c0, cibles) {
        const N = GRID;
        const dist = new Float64Array(N * N).fill(Infinity);
        const fin = new Set(cibles.map(([r, c]) => r * N + c));
        const terre = new Uint8Array(N * N);
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) terre[r * N + c] = isLand(r, c) ? 1 : 0;
        // File à seaux : coûts entiers et petits.
        const seaux = [[r0 * N + c0]];
        dist[r0 * N + c0] = 0;
        for (let d = 0; d < seaux.length; d++) {
          const seau = seaux[d];
          if (!seau) continue;
          for (const i of seau) {
            if (dist[i] !== d) continue;
            if (fin.has(i)) return d;
            const r = Math.floor(i / N), c = i % N;
            for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const nr = r + dr, nc = c + dc;
              if (nr < 0 || nc < 0 || nr >= N || nc >= N) continue;
              const j = nr * N + nc;
              const nd = d + (terre[j] ? 1 : TRAVERSEE_COUT_VIDE);
              if (nd < dist[j]) { dist[j] = nd; (seaux[nd] ||= []).push(j); }
            }
          }
        }
        return Infinity;
      }

      /** Distance qui reste au gardien : jusqu'à son arrivée s'il est en
       *  route, sinon jusqu'à un de ses villages plus la traversée entière. */
      function traverseeReste(g) {
        const joueur = traverseeJoueurDe(g);
        const villages = villagesForPlayer(joueur);
        if (!villages.length || !traverseeVillagesArrivee(joueur, 0).length) return Infinity;
        const depart = state.rotation.enRoute?.[g.id];
        if (depart !== undefined) return traverseeDistance(g.r, g.c, traverseeCasesArrivee(joueur, depart));
        // De village à village, sans les deux cases d'angle déjà franchies.
        const traversee = Math.min(...traverseeVillagesArrivee(joueur, 0)
          .map(v => Math.abs(villages[0].r - v.r) + Math.abs(villages[0].c - v.c))) - 2;
        return traverseeDistance(g.r, g.c, villages.flatMap(v => cornerCrownCellsForVillage(v))) + traversee;
      }

      /** Meilleure distance restante de chaque joueur (Infinity sans gardien). */
      function traverseeMeilleures() {
        const gardiens = traverseeGardiens();
        return state.players.map(p => {
          let best = Infinity;
          gardiens.filter(g => memeEquipe(g.player, p.id)).forEach(g => { best = Math.min(best, traverseeReste(g)); });
          return best;
        });
      }

      /** Fin de secours : le gardien en route le plus près de son arrivée. */
      function traverseeVainqueurSecours() {
        const gardiens = traverseeGardiens().filter(g => state.rotation.enRoute?.[g.id] !== undefined);
        const parJoueur = state.players.map(p => {
          let best = Infinity;
          gardiens.filter(g => memeEquipe(g.player, p.id)).forEach(g => { best = Math.min(best, traverseeReste(g)); });
          return best;
        });
        const joueurs = gardiensPartages() ? state.players.slice(0, 2) : state.players;
        const meilleur = Math.min(...joueurs.map(p => parJoueur[p.id]));
        if (!Number.isFinite(meilleur)) return null;
        const tete = joueurs.filter(p => parJoueur[p.id] === meilleur);
        return tete.length === 1 ? tete[0].id : null;
      }

      function traverseeFinSecours(cause) {
        if (ilyosSimulationActive) return;
        stopTurnTimer();
        if (state.winner === MATCH_NUL) {
          setTimeout(() => showEgalite("Aucun gardien plus près de son arrivée que l’autre"), 900);
          return;
        }
        const gagnant = state.players[state.winner];
        if (!gagnant) return;
        const reste = traverseeMeilleures()[gagnant.id];
        playVictoryCelebration(gagnant.id);
        setTimeout(() => showVictory(gagnant, `${cause} : le gardien en route de ${gagnant.name} était le plus près de son arrivée${Number.isFinite(reste) ? ` (${reste} cases)` : ""}.`), 1500);
      }

      const traverseeScoreDebutBase = scoreCrownsAtTurnStart;
      scoreCrownsAtTurnStart = function scoreCrownsAtTurnStartTraversee(player, options = {}) {
        if (!butTraversee()) return traverseeScoreDebutBase(player, options);
        if (options.immediat || state.winner !== null) return 0;
        if ((state.round || 1) > (state.rotation.manches || TRAVERSEE_MANCHES)) {
          const v = traverseeVainqueurSecours();
          state.winner = v === null ? MATCH_NUL : v;
          traverseeFinSecours(`${state.rotation.manches || TRAVERSEE_MANCHES} manches jouées`);
        }
        return 0;
      };

      const traverseeVainqueurBase = vainqueurAuxCouronnes;
      vainqueurAuxCouronnes = function vainqueurAuxCouronnesTraversee() {
        return butTraversee() ? traverseeVainqueurSecours() : traverseeVainqueurBase();
      };
      const traverseePleinBase = terminerPartiePlateauPlein;
      terminerPartiePlateauPlein = function terminerPartiePlateauPleinTraversee() {
        if (!butTraversee()) return traverseePleinBase();
        traverseeFinSecours(plateauSansPlace() ? "Plus aucune île ne peut être posée" : `${currentPlayer()?.name || "Un joueur"} ne peut plus poser d’île`);
      };

      /* HUD : une flamme, pleine si un gardien est en route, et la distance
         qui reste au mieux placé. */
      const traverseeScoreHudBase = rotationScoreHud;
      rotationScoreHud = function rotationScoreHudTraversee(joueur) {
        if (!butTraversee() || !joueur) return traverseeScoreHudBase(joueur);
        const couleur = joueur.color || PLAYER_COLORS[joueur.id] || "#e8c98a";
        const enRoute = traverseeGardiens().some(g => memeEquipe(g.player, joueur.id) && state.rotation.enRoute?.[g.id] !== undefined);
        const reste = traverseeMeilleures()[state.players.indexOf(joueur)];
        return `<span class="hud-v2-balises-score hud-v2-traversee-score" title="Cases qui restent au gardien le mieux placé">`
          + `<span class="hud-v2-traversee-flamme${enRoute ? "" : " vide"}" aria-hidden="true" style="--camp:${couleur}"></span>`
          + `<b>${Number.isFinite(reste) ? reste : "–"}</b></span>`;
      };

      const traverseeBeginTurnBase = beginTurn;
      beginTurn = function beginTurnTraversee() {
        const resultat = traverseeBeginTurnBase();
        if (!butTraversee() || ilyosSimulationActive || state.winner !== null) return resultat;
        const manches = state.rotation.manches || TRAVERSEE_MANCHES;
        if (state.turn === 1 && !state.rotation.annonce) {
          state.rotation.annonce = true;
          setTimeout(() => showToast(`Rotation · Traversée : ${state.rotation.setup
            ? "tes coureurs portent déjà la flamme"
            : "fais entrer un gardien dans un de tes villages"}, ${traverseeArriveeAdverse() ? "amène-le dans un village adverse" : "puis amène-le dans ton autre village"}. ${manches} manches.`), 1400);
        } else if (state.round === manches && debutDeManche() && !state.rotation.derniereManche) {
          state.rotation.derniereManche = true;
          setTimeout(() => showToast("Dernière manche : le gardien le plus près de son arrivée l’emporte."), 1200);
        }
        return resultat;
      };

      /* ---------- IA ------------------------------------------------------- */
      /* Évaluation provisoire de la maquette : distance qui reste aux deux
         camps, gardiens en jeu, gardiens exposés au vide. */
      // carte : carte gardée en réserve. Self-play : 130 contre 0 21-9-10 ; 260 moins bien.
      const TRAVERSEE_POIDS = { distance: 260, enRoute: 400, gardien: 220, expose: 380, cible: 220, carte: 130 };

      function traverseeEvaluer(playerId) {
        if (!state.players[playerId]) return 0;
        if (state.winner !== null && state.winner !== undefined) {
          if (state.winner === MATCH_NUL) return 0;
          return memeEquipe(state.winner, playerId) ? 1e7 : -1e7;
        }
        const gardiens = traverseeGardiens();
        const miens = gardiens.filter(g => memeEquipe(g.player, playerId));
        const siens = gardiens.filter(g => !memeEquipe(g.player, playerId));
        const meilleur = liste => Math.min(40, ...liste.map(traverseeReste));
        let valeur = (meilleur(siens) - meilleur(miens)) * TRAVERSEE_POIDS.distance;
        const enRoute = liste => liste.some(g => state.rotation.enRoute?.[g.id] !== undefined) ? 1 : 0;
        valeur += (enRoute(miens) - enRoute(siens)) * TRAVERSEE_POIDS.enRoute;
        valeur += (miens.length - siens.length) * TRAVERSEE_POIDS.gardien;
        const adverse = state.players.find(p => !memeEquipe(p.id, playerId));
        avecGrilleTerre(() => {
          miens.forEach(g => { valeur -= plannerGraviteExpulsion(playerId, g.r, g.c, true) * TRAVERSEE_POIDS.expose; });
          if (adverse) siens.forEach(g => { valeur += plannerGraviteExpulsion(adverse.id, g.r, g.c, true) * TRAVERSEE_POIDS.cible; });
        });
        valeur += plannerTotalConservable(playerId) * TRAVERSEE_POIDS.carte;
        if (plannerTraceEval) plannerTraceEval.push({ terme: "traversee", montant: valeur, note: null });
        return valeur;
      }

      /* Coups proposés au planner : aller dans un de ses villages (pour
         partir), puis vers l'autre (pour arriver), et bloquer l'arrivée d'un
         gardien adverse en route. Sans intention, le coup n'est jamais généré
         et l'évaluation ne peut pas le choisir. */
      const traverseeIntentionsBase = plannerIntentionsGardien;
      plannerIntentionsGardien = function plannerIntentionsGardienTraversee(playerId, gardien) {
        const intentions = traverseeIntentionsBase(playerId, gardien);
        if (!butTraversee()) return intentions;
        const joueur = state.players[proprietaireGardien(gardien)] || state.players[playerId];
        const depart = state.rotation.enRoute?.[gardien.id];
        const cibles = (depart === undefined
          ? villagesForPlayer(joueur).flatMap(v => cornerCrownCellsForVillage(v))
          : traverseeCasesArrivee(joueur, depart)).filter(([r, c]) => isLand(r, c));
        if (cibles.length) intentions.push({ but: depart === undefined ? "depart" : "arrivee", cibles });
        const barrage = [];
        traverseeGardiens().filter(g => !memeEquipe(g.player, playerId) && state.rotation.enRoute?.[g.id] !== undefined).forEach(g => {
          barrage.push(...traverseeCasesArrivee(traverseeJoueurDe(g), state.rotation.enRoute[g.id]).filter(([r, c]) => isLand(r, c)));
        });
        if (barrage.length) intentions.push({ but: "barrage", cibles: barrage });
        return intentions;
      };

      const traverseeEvaluerEtatBase = evaluerEtatStrategique;
      evaluerEtatStrategique = function evaluerEtatStrategiqueTraversee(playerId) {
        return butTraversee() ? traverseeEvaluer(playerId) : traverseeEvaluerEtatBase(playerId);
      };

      const traverseeAiConfigBase = aiConfig;
      aiConfig = function aiConfigTraversee() {
        const cfg = traverseeAiConfigBase();
        return butTraversee() && !cfg.globalPlanning ? { ...cfg, globalPlanning: true } : cfg;
      };

      /* ---------- Rendu 3D ------------------------------------------------- */
      /* Une petite flamme à la couleur du camp au-dessus de chaque gardien en
         route, et un liseré à sa couleur autour du village qu'il doit
         atteindre. Statique, rien qui tourne. */
      function traverseeFlamme(couleur) {
        const groupe = new THREE.Group();
        groupe.name = "traversee-flamme";
        const vive = new THREE.MeshBasicMaterial({ color: couleur, toneMapped: false });
        const coeur = new THREE.MeshBasicMaterial({ color: 0xfff3c4, toneMapped: false });
        vive.userData = coeur.userData = { ilyosTransient: true };
        const corps = new THREE.Mesh(kaykitGeometry("traversee-flamme-corps", () => new THREE.SphereGeometry(.075, 12, 8)), vive);
        corps.scale.set(1, 1.6, 1);
        const pointe = new THREE.Mesh(kaykitGeometry("traversee-flamme-pointe", () => new THREE.ConeGeometry(.055, .16, 12)), vive);
        pointe.position.y = .14;
        const centre = new THREE.Mesh(kaykitGeometry("traversee-flamme-coeur", () => new THREE.SphereGeometry(.035, 10, 6)), coeur);
        centre.position.y = -.01;
        groupe.add(corps, pointe, centre);
        groupe.position.y = 1.02;
        groupe.scale.setScalar(1.5);
        groupe.traverse(o => { o.raycast = () => {}; });
        return groupe;
      }

      function traverseeConstruireArrivees(cibles) {
        const groupe = new THREE.Group();
        groupe.name = "traversee-arrivees";
        const L = KAYKIT_BLOCK_SIZE, e = .11, h = .055;
        const barreH = kaykitGeometry("traversee-barre-h", () => new THREE.BoxGeometry(L, h, e));
        const barreV = kaykitGeometry("traversee-barre-v", () => new THREE.BoxGeometry(e, h, L));
        cibles.forEach(({ cases, couleur }) => {
          const matiere = new THREE.MeshBasicMaterial({ color: couleur, toneMapped: false });
          matiere.userData = { ilyosTransient: true };
          const dedans = new Set(cases.map(([r, c]) => `${r},${c}`));
          cases.forEach(([r, c]) => {
            const p = kaykitCellPosition(r, c, kaykitCellSurfaceY(r, c));
            [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dr, dc]) => {
              if (dedans.has(`${r + dr},${c + dc}`)) return;
              const horizontale = dr !== 0;
              const barre = new THREE.Mesh(horizontale ? barreH : barreV, matiere);
              barre.position.set(p.x + dc * (L / 2 - e / 2), p.y + h / 2 + .004, p.z + dr * (L / 2 - e / 2));
              groupe.add(barre);
            });
          });
        });
        groupe.traverse(o => { o.raycast = () => {}; });
        return groupe;
      }

      function traverseeSync3D() {
        if (!kaykit3D?.dynamicGroup || !kaykit3D.characterVisuals) return;
        const actif = butTraversee() && !state.draft;
        const enRoute = actif ? (state.rotation.enRoute || {}) : {};
        // Flammes : une par gardien en route, enfant de son visuel.
        kaykit3D.characterVisuals.forEach((visual, id) => {
          const voulue = enRoute[id] !== undefined;
          const flamme = visual.traverseeFlamme;
          if (voulue && (!flamme || flamme.parent !== visual.wrapper)) {
            const nouvelle = traverseeFlamme(visual.teamColor || 0xffffff);
            visual.wrapper.add(nouvelle);
            visual.traverseeFlamme = nouvelle;
          } else if (!voulue && flamme) {
            disposeKayKitObjects([flamme]);
            visual.traverseeFlamme = null;
          }
        });
        // Villages d'arrivée allumés ; un coureur choisi n'allume que la sienne.
        const cibles = [];
        if (actif) {
          const choisi = enRoute[state.selectedCharId] !== undefined ? state.selectedCharId : null;
          traverseeGardiens().filter(g => choisi === null || g.id === choisi).forEach(g => {
            const depart = enRoute[g.id];
            if (depart === undefined) return;
            const joueur = traverseeJoueurDe(g);
            traverseeVillagesArrivee(joueur, depart).forEach(v => {
              const cle = `${v.r},${v.c}`;
              if (cibles.some(x => x.cle === cle)) return;
              cibles.push({ cle, cases: cornerCrownCellsForVillage(v).filter(([r, c]) => isLand(r, c)), couleur: new THREE.Color(joueur.color || PLAYER_COLORS[joueur.id] || "#ffffff") });
            });
          });
        }
        const cle = cibles.map(x => x.cle).sort().join("/");
        const actuel = kaykit3D.traverseeArrivees;
        if (actuel && actuel.parent && actuel.userData.cle === cle) return;
        if (actuel) { disposeKayKitObjects([actuel]); kaykit3D.traverseeArrivees = null; }
        if (!cibles.length) return;
        const groupe = traverseeConstruireArrivees(cibles);
        groupe.userData.cle = cle;
        kaykit3D.dynamicGroup.add(groupe);
        kaykit3D.traverseeArrivees = groupe;
      }

      const traverseeSyncSceneBase = syncKayKitScene;
      syncKayKitScene = function syncKayKitSceneTraversee() {
        traverseeSyncSceneBase();
        try {
          traverseeSync3D();
        } catch (erreur) {
          console.warn("[ILYOS] traversée 3D", erreur);
        }
      };

      window.ILYOS_TRAVERSEE = {
        enRoute: () => (butTraversee() ? { ...(state.rotation.enRoute || {}) } : null),
        /* Banc : gardiens et villages de chaque joueur. */
        plateau: () => ({
          gardiens: traverseeGardiens().map(g => ({ id: g.id, j: g.player, r: g.r, c: g.c })),
          villages: state.players.map(p => villagesForPlayer(p).map(v => cornerCrownCellsForVillage(v)))
        }),
        restes: () => (butTraversee() ? traverseeMeilleures() : null),
        manches(n) {
          if (!butTraversee()) return null;
          state.rotation.manches = Math.max(1, Number(n) || TRAVERSEE_MANCHES);
          return state.rotation.manches;
        },
        /* Banc (scripts/verif-traversee.js) : un départ de self-play converti
           en partie de Traversée. */
        depart(json, { arrivee = null, depart = null, setup = null } = {}) {
          return withSimulatedState(JSON.parse(json), () => {
            if (setup) applyStartingBoardMode("symmetric", setup);
            state.rotation = null;
            rotationInstaller({ but: "traversee", couches: [], arrivee, depart });
            rotationOuvertureSansIle();
            return snapshotState();
          });
        },
        /* Banc : pose un gardien et rend l'état, départs et arrivée jugés. */
        poser(json, id, r, c) {
          return withSimulatedState(JSON.parse(json), () => {
            Object.assign(state.characters.find(g => g.id === id), { r, c });
            traverseeApres();
            return JSON.parse(snapshotState());
          });
        },
        evaluer: playerId => (butTraversee() ? Math.round(traverseeEvaluer(playerId)) : null)
      };
