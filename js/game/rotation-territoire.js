      /* =====================================================================
         MODE ROTATION — but TERRITOIRE (maquette du 29/11, règles du doc
         « Deckbuilding dans Ilyos — propositions », section Territoire).

         — Une île appartient au camp qui a le plus de gardiens dessus ; à
           égalité ou vide, à celui qui l'a posée. Le sanctuaire est neutre.
         — Décompte C « archipel relié » : seules comptent les cases des îles
           à toi reliées à ton village (ses 3 cases du coin) par une chaîne
           de tes îles (côte à côte). Couper la chaîne adverse lui fait perdre tout ce qui est
           au-delà. Le décompte A (toutes les cases de tes îles) reste
           disponible pour comparer : state.rotation.comptage = "cases".
         — Décompte à chaque tour (choix de Taekun, 2026-12-28) : au début
           de ton tour, tu marques autant de points que de cases reliées à
           tes villages. Compté une seule fois à la fin, le dernier à jouer
           coupait la chaîne adverse sans riposte et gagnait 23 parties sur
           30 entre CPU ; cumulé, 13 contre 10.
         — Fin : plus de place pour poser une île, ou au bout de 12 manches.
           Le plus de points gagne ; égalité : le plus de gardiens debout,
           sinon match nul.
         — Pose classique : une île par tour, qui fait apparaître un gardien.
         — Pas de couronnes (butSansCouronnes, rotation.js).

         Le HUD montre le total et, en petit, les cases tenues en direct ;
         `player.score` (le total) n'est écrit qu'à l'ouverture du tour (même
         moment en partie et dans l'anticipation du planner, sinon il croit
         l'état réel différent).
         ===================================================================== */
      const TERRITOIRE_MANCHES = 12;

      function butTerritoire(source = state) {
        return source?.rotation?.but === "territoire";
      }

      /* Appelé par rotationInstaller (rotation.js). */
      function territoireInstaller() {
        Object.assign(state.rotation, { manches: TERRITOIRE_MANCHES, comptage: "relie" });
        state.rules = { ...(state.rules || {}), disableSecondCrown: true };
        rotationRangerCouronnes();
      }

      /** Camp d'un joueur : lui seul, ou son équipe en 2 contre 2. */
      function territoireCamp(playerId) {
        return gardiensPartages() ? playerId % 2 : playerId;
      }

      function territoireGardiens(source = state) {
        return (source.characters || []).filter(g => !g.creature && !estNeutre(g) && source.players[g.player]);
      }

      /** Propriétaire (camp) de chaque île : Map id → camp ou null. */
      function territoireProprietaires(source = state) {
        const parCase = new Map();
        territoireGardiens(source).forEach(g => parCase.set(`${g.r},${g.c}`, territoireCamp(g.player)));
        const proprio = new Map();
        (source.islands || []).forEach(ile => {
          const compte = new Map();
          ile.cells.forEach(([r, c]) => {
            const camp = parCase.get(`${r},${c}`);
            if (camp !== undefined) compte.set(camp, (compte.get(camp) || 0) + 1);
          });
          let meilleur = 0, tete = [];
          compte.forEach((n, camp) => {
            if (n > meilleur) { meilleur = n; tete = [camp]; } else if (n === meilleur) tete.push(camp);
          });
          const poseur = Number.isInteger(ile.owner) ? territoireCamp(ile.owner) : null;
          proprio.set(ile.id, tete.length === 1 ? tete[0] : poseur);
        });
        return proprio;
      }

      /** Pour chaque camp : cases comptées (reliées à un village) et cases
       *  possédées mais coupées. */
      function territoireCarte(source = state) {
        const proprio = territoireProprietaires(source);
        const camps = new Map();
        const caseCamp = new Map();
        (source.islands || []).forEach(ile => {
          const camp = proprio.get(ile.id);
          if (camp === null || camp === undefined) return;
          ile.cells.forEach(([r, c]) => caseCamp.set(`${r},${c}`, camp));
        });
        const relie = source.rotation?.comptage !== "cases";
        (source.players || []).forEach(p => {
          const camp = territoireCamp(p.id);
          if (!camps.has(camp)) camps.set(camp, { comptees: new Set(), coupees: new Set(), chateaux: [] });
          camps.get(camp).chateaux.push(...villagesForPlayer(p).flatMap(v => cornerCrownCellsForVillage(v)));
        });
        camps.forEach((zone, camp) => {
          const miennes = [...caseCamp].filter(([, k]) => k === camp).map(([cle]) => cle);
          if (!relie) { miennes.forEach(cle => zone.comptees.add(cle)); return; }
          const file = zone.chateaux.map(([r, c]) => [r, c]);
          const vues = new Set(file.map(([r, c]) => `${r},${c}`));
          while (file.length) {
            const [r, c] = file.shift();
            [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => {
              const cle = `${r + dr},${c + dc}`;
              if (vues.has(cle) || caseCamp.get(cle) !== camp) return;
              vues.add(cle);
              zone.comptees.add(cle);
              file.push([r + dr, c + dc]);
            });
          }
          miennes.forEach(cle => { if (!zone.comptees.has(cle)) zone.coupees.add(cle); });
        });
        return camps;
      }

      function territoireScores(source = state) {
        const carte = territoireCarte(source);
        return (source.players || []).map(p => carte.get(territoireCamp(p.id))?.comptees.size || 0);
      }

      /* Ouverture du tour de `player` : son camp marque ses cases reliées.
         Une seule fois par tour, et rien après la dernière manche. */
      function territoireDecompter(player) {
        if (!butTerritoire() || !player || state.winner !== null) return;
        if ((state.round || 1) > (state.rotation.manches || TERRITOIRE_MANCHES)) return;
        if (state.rotation.dernierDecompte === state.turn) return;
        state.rotation = { ...state.rotation, dernierDecompte: state.turn };
        const cases = territoireScores()[state.players.indexOf(player)] || 0;
        if (!cases) return;
        state.players.forEach(p => { if (memeEquipe(p.id, player.id)) p.score = (p.score || 0) + cases; });
      }

      /** Index du vainqueur, ou null (match nul). Égalité de points : le
       *  plus de gardiens debout. */
      function territoireVainqueur() {
        const joueurs = gardiensPartages() ? state.players.slice(0, 2) : state.players;
        const debout = id => territoireGardiens().filter(g => memeEquipe(g.player, id)).length;
        const cles = joueurs.map(p => [p.score || 0, debout(p.id)]);
        let tete = [0];
        for (let i = 1; i < cles.length; i++) {
          const [s, d] = cles[i], [ts, td] = cles[tete[0]];
          if (s > ts || (s === ts && d > td)) tete = [i];
          else if (s === ts && d === td) tete.push(i);
        }
        return tete.length === 1 ? joueurs[tete[0]].id : null;
      }

      function territoireFin(cause) {
        if (ilyosSimulationActive) return;
        stopTurnTimer();
        const scores = state.players.map(p => `${p.name} ${p.score || 0}`).join(" · ");
        if (state.winner === MATCH_NUL) { setTimeout(() => showEgalite(scores, `${cause} : autant de points et de gardiens debout des deux côtés.`), 900); return; }
        const gagnant = state.players[state.winner];
        if (!gagnant) return;
        const egalite = state.players.some(p => !memeEquipe(p.id, gagnant.id) && (p.score || 0) === (gagnant.score || 0));
        playVictoryCelebration(gagnant.id);
        setTimeout(() => showVictory(gagnant, `${cause} : ${gagnant.name} a marqué ${gagnant.score || 0} points de territoire`
          + (egalite ? ", à égalité de points mais avec plus de gardiens debout." : ".")), 1500);
      }

      /* Ouverture de tour : décompte, puis fin au bout des manches. */
      const territoireScoreDebutBase = scoreCrownsAtTurnStart;
      scoreCrownsAtTurnStart = function scoreCrownsAtTurnStartTerritoire(player, options = {}) {
        if (!butTerritoire()) return territoireScoreDebutBase(player, options);
        if (options.immediat || state.winner !== null) return 0;
        territoireDecompter(player);
        if ((state.round || 1) > (state.rotation.manches || TERRITOIRE_MANCHES)) {
          const v = territoireVainqueur();
          state.winner = v === null ? MATCH_NUL : v;
          territoireFin(`${state.rotation.manches || TERRITOIRE_MANCHES} manches jouées`);
        }
        return 0;
      };

      /* Plus de place pour poser : même décompte, même départage. */
      const territoireVainqueurBase = vainqueurAuxCouronnes;
      vainqueurAuxCouronnes = function vainqueurAuxCouronnesTerritoire() {
        return butTerritoire() ? territoireVainqueur() : territoireVainqueurBase();
      };
      const territoirePleinBase = terminerPartiePlateauPlein;
      terminerPartiePlateauPlein = function terminerPartiePlateauPleinTerritoire() {
        if (!butTerritoire()) return territoirePleinBase();
        territoireFin(plateauSansPlace() ? "Plus aucune île ne peut être posée" : `${currentPlayer()?.name || "Un joueur"} ne peut plus poser d’île`);
      };

      /* HUD : une petite île à la couleur du camp, le total des points,
         puis en petit les cases tenues, qui seront marquées au début du
         prochain tour du joueur. */
      const territoireScoreHudBase = rotationScoreHud;
      rotationScoreHud = function rotationScoreHudTerritoire(joueur) {
        if (!butTerritoire() || !joueur) return territoireScoreHudBase(joueur);
        const couleur = joueur.color || PLAYER_COLORS[joueur.id] || "#e8c98a";
        const enDirect = territoireScores()[state.players.indexOf(joueur)] ?? 0;
        return `<span class="hud-v2-balises-score hud-v2-territoire-score" title="Points marqués · cases reliées à tes villages, marquées au début de ton tour">`
          + `<span class="hud-v2-territoire-icone" aria-hidden="true" style="--camp:${couleur}"></span>`
          + `<b>${joueur.score || 0}</b><small class="hud-v2-territoire-direct">+${enDirect}</small></span>`;
      };

      /* Annonces : premier tour, puis dernière manche. */
      const territoireBeginTurnBase = beginTurn;
      beginTurn = function beginTurnTerritoire() {
        const resultat = territoireBeginTurnBase();
        if (!butTerritoire() || ilyosSimulationActive || state.winner !== null) return resultat;
        const manches = state.rotation.manches || TERRITOIRE_MANCHES;
        if (state.turn === 1 && !state.rotation.annonce) {
          state.rotation.annonce = true;
          setTimeout(() => showToast(`Rotation · Territoire : une île est à qui a le plus de gardiens dessus. Au début de ton tour, chaque case de tes îles reliée à tes villages te rapporte 1 point. ${manches} manches.`), 1400);
        } else if (state.round === manches && debutDeManche() && !state.rotation.derniereManche) {
          state.rotation.derniereManche = true;
          setTimeout(() => showToast("Dernière manche : le dernier décompte de chacun approche."), 1200);
        }
        return resultat;
      };

      /* ---------- IA ------------------------------------------------------- */
      /* Évaluation provisoire de la maquette : cases reliées, cases coupées,
         gardiens en jeu et gardiens exposés au vide. À régler au banc si le
         mode est validé. */
      // carte : carte gardée en réserve. Self-play : 130 contre 0 25-15 ; 260 pas mieux.
      const TERRITOIRE_POIDS = { case: 320, coupee: 70, gardien: 260, expose: 380, cible: 220, carte: 130 };

      function territoireEvaluer(playerId) {
        const moi = state.players[playerId];
        if (!moi) return 0;
        if (state.winner !== null && state.winner !== undefined) {
          if (state.winner === MATCH_NUL) return 0;
          return memeEquipe(state.winner, playerId) ? 1e7 : -1e7;
        }
        const carte = territoireCarte();
        const monCamp = territoireCamp(playerId);
        let valeur = 0;
        carte.forEach((zone, camp) => {
          const signe = camp === monCamp ? 1 : -1;
          valeur += signe * (zone.comptees.size * TERRITOIRE_POIDS.case + zone.coupees.size * TERRITOIRE_POIDS.coupee);
        });
        const gardiens = territoireGardiens();
        const miens = gardiens.filter(g => memeEquipe(g.player, playerId));
        const siens = gardiens.filter(g => !memeEquipe(g.player, playerId));
        valeur += (miens.length - siens.length) * TERRITOIRE_POIDS.gardien;
        const adverse = state.players.find(p => !memeEquipe(p.id, playerId));
        avecGrilleTerre(() => {
          miens.forEach(g => { valeur -= plannerGraviteExpulsion(playerId, g.r, g.c, true) * TERRITOIRE_POIDS.expose; });
          if (adverse) siens.forEach(g => { valeur += plannerGraviteExpulsion(adverse.id, g.r, g.c, true) * TERRITOIRE_POIDS.cible; });
        });
        valeur += plannerTotalConservable(playerId) * TERRITOIRE_POIDS.carte;
        if (plannerTraceEval) plannerTraceEval.push({ terme: "territoire", montant: valeur, note: null });
        return valeur;
      }

      const territoireEvaluerEtatBase = evaluerEtatStrategique;
      evaluerEtatStrategique = function evaluerEtatStrategiqueTerritoire(playerId) {
        return butTerritoire() ? territoireEvaluer(playerId) : territoireEvaluerEtatBase(playerId);
      };

      const territoireAiConfigBase = aiConfig;
      aiConfig = function aiConfigTerritoire() {
        const cfg = territoireAiConfigBase();
        return butTerritoire() && !cfg.globalPlanning ? { ...cfg, globalPlanning: true } : cfg;
      };

      /* ---------- Rendu 3D ------------------------------------------------- */
      /* Un liseré à la couleur du camp longe le pourtour de son territoire
         RELIÉ (plusieurs îles côte à côte forment une seule zone). Les îles
         à lui mais coupées de leurs villages portent un liseré fin et sombre : on
         voit sans texte ce qui ne compte plus. Statique, rien qui tourne. */
      function territoireConstruire(carte) {
        const groupe = new THREE.Group();
        groupe.name = "territoire-liseres";
        const L = KAYKIT_BLOCK_SIZE;
        const sombre = new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: .9, metalness: 0 });
        sombre.userData = { ilyosTransient: true };
        const tracer = (cases, chateaux, couleur, epais) => {
          if (!cases.size) return;
          const matiere = new THREE.MeshBasicMaterial({ color: couleur, toneMapped: false });
          matiere.userData = { ilyosTransient: true };
          const e = epais ? .12 : .055, h = epais ? .055 : .035;
          const nom = epais ? "fort" : "fin";
          const barreH = kaykitGeometry(`territoire-${nom}-h`, () => new THREE.BoxGeometry(L, h, e));
          const barreV = kaykitGeometry(`territoire-${nom}-v`, () => new THREE.BoxGeometry(e, h, L));
          const ombreH = kaykitGeometry(`territoire-${nom}-oh`, () => new THREE.BoxGeometry(L + .02, h * .6, e + .04));
          const ombreV = kaykitGeometry(`territoire-${nom}-ov`, () => new THREE.BoxGeometry(e + .04, h * .6, L + .02));
          cases.forEach(cle => {
            const [r, c] = cle.split(",").map(Number);
            const p = kaykitCellPosition(r, c, kaykitCellSurfaceY(r, c));
            [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dr, dc]) => {
              const voisine = `${r + dr},${c + dc}`;
              if (cases.has(voisine) || chateaux.has(voisine)) return;
              const horizontale = dr !== 0;
              const x = p.x + dc * (L / 2 - e / 2);
              const z = p.z + dr * (L / 2 - e / 2);
              const ombre = new THREE.Mesh(horizontale ? ombreH : ombreV, sombre);
              ombre.position.set(x, p.y + h * .3, z);
              const barre = new THREE.Mesh(horizontale ? barreH : barreV, matiere);
              barre.position.set(x, p.y + h / 2 + .004, z);
              groupe.add(ombre, barre);
            });
          });
        };
        carte.forEach((zone, camp) => {
          const joueur = state.players[camp];
          const couleur = new THREE.Color(joueur?.color || PLAYER_COLORS[camp] || "#ffffff");
          const chateaux = new Set(zone.chateaux.map(([r, c]) => `${r},${c}`));
          tracer(zone.comptees, chateaux, couleur, true);
          tracer(zone.coupees, new Set(), couleur.clone().multiplyScalar(.45), false);
        });
        groupe.traverse(o => { o.raycast = () => {}; });
        return groupe;
      }

      function territoireSync3D() {
        if (!kaykit3D?.dynamicGroup) return;
        const actif = butTerritoire() && !state.draft;
        const carte = actif ? territoireCarte() : null;
        const cle = carte ? [...carte].map(([camp, z]) => `${camp}:${[...z.comptees].sort().join(";")}|${[...z.coupees].sort().join(";")}`).join("/")
          + `@${(state.islands || []).map(is => is.cells.join(";")).join("/")}` : null;
        const actuel = kaykit3D.territoireLiseres;
        if (actuel && actuel.parent && actuel.userData.cle === cle) return;
        if (actuel) {
          disposeKayKitObjects([actuel]);
          kaykit3D.territoireLiseres = null;
        }
        if (!carte) return;
        const groupe = territoireConstruire(carte);
        groupe.userData.cle = cle;
        kaykit3D.dynamicGroup.add(groupe);
        kaykit3D.territoireLiseres = groupe;
      }

      const territoireSyncSceneBase = syncKayKitScene;
      syncKayKitScene = function syncKayKitSceneTerritoire() {
        territoireSyncSceneBase();
        try {
          territoireSync3D();
        } catch (erreur) {
          console.warn("[ILYOS] territoire 3D", erreur);
        }
      };

      window.ILYOS_TERRITOIRE = {
        scores: () => (butTerritoire() ? territoireScores() : null),
        proprietaires: () => (butTerritoire() ? Object.fromEntries(territoireProprietaires()) : null),
        comptage(mode) {
          if (!butTerritoire()) return null;
          state.rotation.comptage = mode === "cases" ? "cases" : "relie";
          renderAll();
          return state.rotation.comptage;
        },
        /* Banc et captures : raccourcir la partie. */
        manches(n) {
          if (!butTerritoire()) return null;
          state.rotation.manches = Math.max(1, Number(n) || TERRITOIRE_MANCHES);
          return state.rotation.manches;
        },
        evaluer: playerId => (butTerritoire() ? Math.round(territoireEvaluer(playerId)) : null)
      };
