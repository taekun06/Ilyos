      /* =====================================================================
         LA TABLE D'OS — apprendre le jeu en affrontant un squelette

         Ossian, un squelette mage géant, est assis derrière le plateau. Le
         joueur ne connaît pas les règles : il ne sait que se déplacer. Le duel
         avance en cinq manches, une règle de plus à chaque fois, et Ossian
         utilise toujours la nouvelle action CONTRE le joueur avant qu'il ne
         l'ait. Puis une tablette d'os gravée se brise : l'action est à lui.

           I   Déplacer + le but (rapporter une couronne au village)
           II  Poser une île
           III Pousser
           IV  Voler la couronne
           V   Magie
           puis un vrai duel complet, en trois couronnes.

         Une manche se gagne à la PREMIÈRE couronne validée. Perdue, on la
         rejoue. La progression est retenue sur l'appareil.

         Ce fragment ne change aucune règle de la partie normale. Il prépare
         une partie solo ordinaire (startLocalGame, comme la campagne) puis la
         restreint le temps d'une manche, par les mêmes points d'entrée que
         les autres modes : composition des pioches, islandLimitReachedForPlayer
         (pas d'île en manche I), applyFreeStealCore et beginCrownRecovery (pas
         de vol avant la manche IV). Tout passe par `state.rules.tableOs`, que
         la simulation du CPU recopie : Ossian joue avec les mêmes limites.

         Léger par construction : le géant est UN modèle KayKit déjà présent
         (Skeleton_Mage), figé dans une pose (une seule mise à jour du
         squelette par changement d'humeur), et les tablettes sont du SVG.

         Point d'entrée : l'événement `ilyos-table-os-requested` (bouton
         ☠ TABLE D'OS du menu) ou `window.ILYOS_TABLE_OS.ouvrir()`.
         ===================================================================== */

      const TOS_STOCKAGE = "ilyos-table-os-v1";
      const TOS_PORTRAIT = "assets/collection/portrait-skeleton-mage.webp";
      const TOS_ROMAINS = ["I", "II", "III", "IV", "V"];

      /* Une manche : les cartes de la pioche, ce qui est permis, la scène que
         joue Ossian avant de donner la règle, et l'endroit du HUD où la
         tablette vient se poser. */
      const TOS_MANCHES = [
        { cartes: ["MOVE"], ile: false, vol: false, demo: "couronne", vers: "ov2LeftScore", glyphes: ["MOVE", "CROWN"], ia: "easy" },
        { cartes: ["MOVE"], ile: true, vol: false, demo: "ile", vers: "ov2Island", glyphes: ["ISLAND"], ia: "easy" },
        { cartes: ["MOVE", "PUSH"], ile: true, vol: false, demo: "poussee", vers: "ov2Push", glyphes: ["PUSH"], ia: "easy" },
        { cartes: ["MOVE", "PUSH"], ile: true, vol: true, demo: "vol", vers: "ov2LeftScore", glyphes: ["STEAL"], ia: "easy" },
        { cartes: ["MOVE", "PUSH", "MAGIC"], ile: true, vol: true, demo: "magie", vers: "ov2Magic", glyphes: ["MAGIC"], ia: "normal" }
      ];
      const TOS_DUEL = TOS_MANCHES.length + 1;

      /* Villages : un seul chacun, face à face. Le tien en bas à gauche,
         celui d'Ossian en haut à droite, sous le regard du géant. */
      const TOS_VILLAGE_TOI = { r: 10, c: 0 };
      const TOS_VILLAGE_OSSIAN = { r: 0, c: 10 };
      const tosMiroir = cells => cells.map(([r, c]) => [10 - r, 10 - c]);

      /* Manche I : pas d'île à poser, donc des sentiers déjà là, larges de
         deux cases (un gardien seul ne peut pas barrer la route de l'autre). */
      const TOS_SENTIER = [
        [[9, 0], [10, 1], [9, 1], [9, 2], [8, 1], [8, 2]],
        [[7, 2], [7, 3], [6, 2], [6, 3]],
        [[5, 2], [5, 3]],
        [[6, 4], [7, 4]]
      ];

      const TOS = {
        manche: 0,          // 1 à 5, 6 = duel complet ; 0 hors du mode
        phase: "off",       // demo | jeu | fin
        demande: null,
        enPreparation: null,
        geant: null,
        pose: null,
        dom: null,
        jeton: 0
      };

      /* ---------- Progression ------------------------------------------- */
      function tosCharger() {
        try {
          const brut = JSON.parse(localStorage.getItem(TOS_STOCKAGE) || "null");
          return { atteinte: Math.max(1, Math.min(TOS_DUEL, Number(brut?.atteinte) || 1)), vaincu: !!brut?.vaincu };
        } catch (_) { return { atteinte: 1, vaincu: false }; }
      }
      function tosEnregistrer(p) {
        try { localStorage.setItem(TOS_STOCKAGE, JSON.stringify(p)); } catch (_) { }
      }

      function tosRegles(source = state) { return source?.rules?.tableOs || null; }
      function tosManche(source = state) {
        const t = tosRegles(source);
        return t ? TOS_MANCHES[t.manche - 1] || null : null;
      }

      /* ---------- Limites de la manche (jeu réel ET simulation) ---------- */
      const tosLimiteIleBase = islandLimitReachedForPlayer;
      islandLimitReachedForPlayer = function islandLimitReachedForPlayerTableOs(playerId) {
        const m = tosManche();
        if (m && !m.ile) return true;
        return tosLimiteIleBase(playerId);
      };
      const tosFinPoseBase = finParPoseImpossible;
      finParPoseImpossible = function finParPoseImpossibleTableOs(playerId) {
        const m = tosManche();
        if (m && !m.ile) return false;
        return tosFinPoseBase(playerId);
      };
      const tosVolBase = applyFreeStealCore;
      applyFreeStealCore = function applyFreeStealCoreTableOs(...args) {
        const m = tosManche();
        if (m && !m.vol) return null;
        return tosVolBase(...args);
      };
      const tosRecuperationBase = beginCrownRecovery;
      beginCrownRecovery = function beginCrownRecoveryTableOs(claimers, options = {}) {
        const m = tosManche();
        if (m && !m.vol && options.stealTargetId) {
          tosRefusScelle();
          return false;
        }
        return tosRecuperationBase(claimers, options);
      };

      // Portrait et nom d'Ossian dans le HUD.
      const tosPortraitBase = progressionPortraitDuJoueur;
      progressionPortraitDuJoueur = function progressionPortraitDuJoueurTableOs(joueur) {
        if (tosRegles() && joueur && joueur.id === 1) return TOS_PORTRAIT;
        return tosPortraitBase(joueur);
      };

      /* Caméra plus basse (24° au lieu de 37°) : le géant se voit derrière le
         plateau. Le réglage public de l'inclinaison de face est posé le temps
         du mode, puis rendu tel quel ; le téléphone garde son cadrage. */
      const TOS_INCLINAISON = 24;
      function tosCamera(actif) {
        if (actif) {
          if (!("inclinaisonAvant" in TOS)) TOS.inclinaisonAvant = window.ILYOS_FRONT_PITCH_DEG;
          if (kaykitVueTelephone()) return;
          window.ILYOS_FRONT_PITCH_DEG = TOS_INCLINAISON;
          try { window.ILYOS_applyFrontCameraPreset?.(); } catch (_) { }
        } else if ("inclinaisonAvant" in TOS) {
          window.ILYOS_FRONT_PITCH_DEG = TOS.inclinaisonAvant;
          delete TOS.inclinaisonAvant;
        }
      }

      /* ---------- Mise en place ---------------------------------------- */
      function tosPioche(joueurId, cartes) {
        const compo = CARD_BLUEPRINTS.map(a => (cartes.includes(a) ? a : "MOVE"));
        return createDeck(joueurId, compo);
      }

      function tosInstaller(demande) {
        if (!state) return;
        const n = demande.manche;
        const m = TOS_MANCHES[n - 1] || null;
        state.rules = {
          ...(state.rules || {}),
          disableSecondCrown: n !== TOS_DUEL,
          tableOs: { manche: n }
        };
        const [toi, ossian] = state.players;
        toi.villages = [{ ...TOS_VILLAGE_TOI }];
        toi.village = { ...TOS_VILLAGE_TOI };
        ossian.villages = [{ ...TOS_VILLAGE_OSSIAN }];
        ossian.village = { ...TOS_VILLAGE_OSSIAN };
        ossian.name = "OSSIAN";
        ossian.nomPropre = true;
        ossian.heros = "heroSkeletonMinion";
        state.aiDifficulty = m ? m.ia : "normal";
        if (m) {
          state.players.forEach((p, i) => {
            p.deck = tosPioche(i, m.cartes);
            p.hand = [];
            p.discard = [];
            p.reserveCards = [];
            p.stash = { MOVE: 0, PUSH: 0, MAGIC: 0 };
          });
        }
        tosPlateau(n);
        state.currentPlayer = 0;
        state.islandPlacedThisTurn = m ? !m.ile : false;
        state.tableOsDemo = !!m;
        try { clearKayKitVillages(); } catch (_) { }
      }

      // La position de départ de la manche (la démonstration la rejoue après).
      function tosPlateau(n) {
        state.islands = [];
        state.characters = [];
        state.nextIslandId = 1;
        Object.assign(state.artifact, { active: true, carrierId: null, r: CENTER.r, c: CENTER.c });
        Object.assign(state.secondArtifact, { active: false, carrierId: null, r: CENTER.r, c: CENTER.c });
        state.couronnesEnAttente = [];
        state.centerCrownTakenThisTurn = false;
        if (n === 1) {
          TOS_SENTIER.forEach(cells => tutoAddIsland(cells, 0));
          TOS_SENTIER.forEach(cells => tutoAddIsland(tosMiroir(cells), 1));
          state.characters.push({ id: `tos-${n}-toi`, player: 0, r: 9, c: 1 });
          state.characters.push({ id: `tos-${n}-os`, player: 1, r: 1, c: 9 });
        }
        state.players.forEach(p => { p.score = 0; });
        state.nextCharId = Math.max(state.nextCharId || 100, 400);
      }

      /* ---------- Lancement --------------------------------------------- */
      function tosLancer(n) {
        TOS.manche = n;
        const m = TOS_MANCHES[n - 1];
        const champ = (id, valeur) => { const el = document.getElementById(id); if (el) el.value = valeur; };
        els.playerCount.value = "1";
        try { renderSetupFields(); } catch (_) { }
        champ("boardSizeSelect", "11");
        champ("startingBoardSelect", "classic");
        champ("turnTimerSelect", "0");
        champ("aiDifficultySelect", m ? m.ia : "normal");
        tosFermer();
        TOS.demande = { manche: n };
        try { ensureKayKitAsset("heroSkeletonMage"); ensureKayKitAsset("heroSkeletonMinion"); } catch (_) { }
        (document.getElementById("altStartBtn") || els.startBtn).click();
        // Lancé depuis la frise ouverte au menu : le menu s'efface devant la partie.
        const cadre = document.getElementById("ilyos-menu-v11-frame");
        if (cadre && !els.gameScreen.classList.contains("hidden")) {
          cadre.hidden = true;
          document.body.classList.remove("ilyos-menu-v11-active");
        }
      }

      /* « Rejouer » sur l'écran de fin du duel : le duel recommence contre
         Ossian, pas une partie ordinaire. (replay() demande la dernière
         Rotation juste avant de relancer : c'est le point d'entrée commun.) */
      const tosRedemanderBase = rotationRedemanderDerniere;
      rotationRedemanderDerniere = function rotationRedemanderDerniereTableOs(...args) {
        const t = tosRegles();
        if (t) {
          TOS.jeton++;
          TOS.duelFini = false;
          TOS.manche = t.manche;
          TOS.demande = { manche: t.manche };
          return undefined;
        }
        return tosRedemanderBase(...args);
      };

      const tosStartBase = startLocalGame;
      startLocalGame = function startLocalGameTableOs() {
        const demande = TOS.demande;
        TOS.demande = null;
        if (!demande) { TOS.manche = 0; TOS.phase = "off"; tosCamera(false); }
        TOS.enPreparation = demande;
        try {
          return tosStartBase();
        } finally {
          TOS.enPreparation = null;
        }
      };

      // La plongée d'ouverture passerait à travers le géant : la table est déjà là.
      const tosPlongeeBase = kaykitPlongeeOuverture;
      kaykitPlongeeOuverture = function kaykitPlongeeOuvertureTableOs(...args) {
        if (TOS.enPreparation || tosRegles()) return undefined;
        return tosPlongeeBase(...args);
      };

      const tosBeginTurnBase = beginTurn;
      beginTurn = function beginTurnTableOs(...args) {
        if (TOS.enPreparation && state && !tosRegles()) {
          tosInstaller(TOS.enPreparation);
          TOS.enPreparation = null;
          tosCamera(true);
        }
        /* Manche finie (la frise va s'ouvrir) : plus aucun tour ne commence,
           sinon le CPU continuerait à poser des îles sous la frise. */
        if (tosRegles() && TOS.phase === "fin") return undefined;
        /* Manche qui commence : Ossian montre d'abord la nouvelle règle, mains
           vides ; le vrai premier tour (pioche, bandeau) ne s'ouvre qu'après. */
        if (state && state.tableOsDemo && !ilyosSimulationActive) {
          state.tableOsDemo = false;
          TOS.phase = "demo";
          TOS.donne = false;
          state.inputLocked = true;
          tosCorps();
          renderAll();
          scheduleKayKitSync();
          const jeton = TOS.jeton;
          tosAttendreScene(jeton).then(ok => (ok ? tosDemonstration(jeton) : false)).then(fini => {
            if (!fini || jeton !== TOS.jeton || !tosRegles()) return;
            TOS.phase = "jeu";
            tosCorps();
            tosBeginTurnBase(...args);
          });
          return undefined;
        }
        const resultat = tosBeginTurnBase(...args);
        if (tosRegles() && TOS.phase !== "jeu" && TOS.manche === TOS_DUEL) {
          TOS.phase = "jeu";
          tosCorps();
          // Pas de démonstration avant le duel : le géant arrive dès que son modèle est chargé.
          const jeton = TOS.jeton;
          tosAttendreScene(jeton).then(() => { if (jeton === TOS.jeton && TOS.geant) scheduleKayKitSync(); });
        }
        return resultat;
      };

      /* Fin de manche : à la première couronne validée. Vérifiée à chaque
         dessin, comme la victoire de la campagne. */
      const tosRenderAllBase = renderAll;
      renderAll = function renderAllTableOs(...args) {
        const r = tosRenderAllBase(...args);
        if (ilyosSimulationActive) return r;
        const t = tosRegles();
        if (!t) { if (TOS.geant) tosRetirerGeant(); return r; }
        tosAssurerGeant();
        if (TOS.phase === "jeu" && t.manche < TOS_DUEL && state.winner === null) {
          const marque = state.players.findIndex(p => (p.score || 0) >= 1);
          if (marque >= 0) tosFinManche(marque === 0);
        }
        if (t.manche === TOS_DUEL && state.winner !== null && state.winner !== undefined && !TOS.duelFini) {
          TOS.duelFini = true;
          if (state.winner === 0) tosEnregistrer({ ...tosCharger(), vaincu: true });
          tosPoser(state.winner === 0 ? "vaincu" : "rire");
        }
        return r;
      };

      const tosTourCpuBase = runAITurn;
      runAITurn = function runAITurnTableOs(...args) {
        if (tosRegles() && TOS.phase === "fin") return Promise.resolve();
        return tosTourCpuBase(...args);
      };

      /* Plateau plein sans couronne validée : la manche se départage comme
         une partie (couronne la plus proche de son village), sans l'écran de
         victoire d'une vraie partie. */
      const tosPlateauPleinBase = terminerPartiePlateauPlein;
      terminerPartiePlateauPlein = function terminerPartiePlateauPleinTableOs(...args) {
        const t = tosRegles();
        if (t && t.manche < TOS_DUEL && !ilyosSimulationActive) {
          if (TOS.phase === "jeu") tosFinManche(state.winner === 0);
          return undefined;
        }
        return tosPlateauPleinBase(...args);
      };

      function tosFinManche(gagne) {
        TOS.phase = "fin";
        state.inputLocked = true;
        try { aiRunToken++; } catch (_) { }
        try { stopTurnTimer(); } catch (_) { }
        const n = tosRegles().manche;
        tosPoser(gagne ? "vaincu" : "rire");
        if (gagne) {
          const p = tosCharger();
          if (p.atteinte < n + 1) tosEnregistrer({ ...p, atteinte: n + 1 });
        }
        setTimeout(() => tosFrise(gagne ? n + 1 : n, { gagne, perdu: !gagne }), 1700);
      }

      /* ---------- Démonstrations d'Ossian -------------------------------- */
      // TOS.lenteur > 1 étire les temps morts des démonstrations (captures).
      const tosPause = ms => new Promise(res => setTimeout(res, ms * (TOS.lenteur || 1)));

      /* La démonstration attend la fin de la plongée d'ouverture et le géant
         (son modèle est chargé à la demande). */
      async function tosAttendreScene(jeton) {
        const debut = performance.now();
        await tosPause(1200);
        while (jeton === TOS.jeton && !TOS.geant && performance.now() - debut < 9000) {
          tosAssurerGeant();
          await tosPause(200);
        }
        await tosPause(500);
        return jeton === TOS.jeton;
      }

      async function tosDemonstration(jeton) {
        const t = tosRegles();
        const m = tosManche();
        if (!t || !m || jeton !== TOS.jeton) return false;
        const vivant = () => jeton === TOS.jeton && tosRegles()?.manche === t.manche;
        const courant = state.currentPlayer;
        const mainOssian = state.players[1].hand;
        tosPoser("geste");
        try {
          await TOS_DEMOS[m.demo](vivant);
        } catch (e) {
          console.warn("[ILYOS] démonstration d'Ossian interrompue", e);
        }
        if (!vivant()) return false;
        await tosPause(900);
        // La position de départ revient, la main du joueur reste la sienne.
        state.players[1].hand = mainOssian;
        tosPlateau(t.manche);
        state.currentPlayer = courant;
        state.phase = "ACTION_SELECT";
        state.selectedActionType = null;
        state.selectedCharId = null;
        state.reachable = new Set();
        state.islandPlacedThisTurn = !m.ile;
        tosPoser("repos");
        renderAll();
        scheduleKayKitSync();
        tosPlateauEntier();
        await tosTablette(m);
        return vivant();
      }

      function tosGardien(id, player, r, c) {
        const g = { id, player, r, c };
        state.characters.push(g);
        return g;
      }
      function tosDessiner() { renderAll(); scheduleKayKitSync(); }
      // Retour au plateau entier, cadrage automatique : le géant est dans le champ.
      function tosPlateauEntier() {
        if (!kaykit3D || kaykitVueTelephone()) return;
        try {
          kaykit3D.vueRapprochee = false;
          kaykitTelephoneCadrer(null, { duree: 600 });
          kaykit3D.autoFit = true;
        } catch (_) { }
      }
      function tosSuivre() {
        /* Les démonstrations se jouent plateau entier : le géant reste dans
           le cadre, et le geste se lit à sa place sur le plateau. */
      }
      async function tosPas(g, chemin, vivant) {
        for (const [r, c] of chemin) {
          if (!vivant()) return;
          g.r = r; g.c = c;
          const porte = artifactCarriedBy(g.id);
          if (porte) { porte.r = r; porte.c = c; }
          try { playSfx("move", { c }); } catch (_) { }
          tosDessiner();
          await tosPause(560);
        }
      }
      function tosPreparerTour(type) {
        state.currentPlayer = 1;
        state.players[1].hand = [type, "MOVE"].map((action, i) => ({ id: `TOS-${action}-${i}-${Date.now()}`, action, used: false }));
      }

      const TOS_DEMOS = {
        // I — Ossian rapporte la couronne à son village : c'est le but.
        async couronne(vivant) {
          const g = tosGardien("tos-demo-1", 1, 2, 8);
          giveArtifactToCharacter(state.artifact, g);
          Object.assign(state.artifact, { r: 2, c: 8 });
          tosDessiner();
          tosSuivre(1, 9);
          await tosPause(800);
          tosCarteOs(g, "MOVE");
          await tosPause(900);
          await tosPas(g, [[1, 8], [1, 9], [0, 9]], vivant);
          if (!vivant()) return;
          state.currentPlayer = 1;
          scoreCrownsAtTurnStart(state.players[1]);
          document.body.classList.remove("tos-sans-but");
          tosPoser("joie");
          tosDessiner();
          await tosPause(2200);
        },
        // II — Ossian pose une île : un gardien y naît.
        async ile(vivant) {
          tosSuivre(1, 9);
          await tosPause(900);
          if (!vivant()) return;
          tutoAddIsland([[1, 10], [1, 9], [2, 9], [2, 8]], 1);
          try { playSfx("island"); } catch (_) { }
          tosDessiner();
          await tosPause(900);
          if (!vivant()) return;
          const g = tosGardien("tos-demo-2", 1, 1, 9);
          try { animateCellPulse(1, 9, "spawn-arrival"); playSfx("spawn"); } catch (_) { }
          tosDessiner();
          await tosPause(700);
          await tosPas(g, [[2, 9], [2, 8]], vivant);
          await tosPause(900);
        },
        // III — Ossian te pousse dans le vide.
        async poussee(vivant) {
          const toi = tosGardien("tos-demo-3a", 0, 6, 5);
          const os = tosGardien("tos-demo-3b", 1, 5, 5);
          Object.assign(state.artifact, { r: 5, c: 4 }); // la couronne s'écarte : Ossian se tient au centre
          tosDessiner();
          tosSuivre(6, 5, .6);
          await tosPause(1100);
          if (!vivant()) return;
          tosCarteOs(os, "PUSH");
          await tosPause(1000);
          tosPreparerTour("PUSH");
          state.phase = "ACTION";
          state.selectedActionType = "PUSH";
          state.selectedActionCount = 1;
          state.pushForceChoice = 1;
          state.selectedCharId = os.id;
          state.reachable = new Set(orthogonalNeighbors(5, 5).map(([r, c]) => key(r, c)));
          handlePushClick(toi.r, toi.c);
          await tosPause(2400);
        },
        // IV — Ossian vole la couronne que tu portais.
        async vol(vivant) {
          const toi = tosGardien("tos-demo-4a", 0, 6, 5);
          const os = tosGardien("tos-demo-4b", 1, 5, 4);
          tutoAddIsland([[6, 4]], 1);
          giveArtifactToCharacter(state.artifact, toi);
          Object.assign(state.artifact, { r: 6, c: 5 });
          tosDessiner();
          tosSuivre(6, 5, .6);
          await tosPause(1000);
          if (!vivant()) return;
          await tosPas(os, [[6, 4]], vivant);
          state.currentPlayer = 1;
          const couronne = artifactCarriedBy(toi.id);
          if (couronne && tosVolBase(os.id, couronne.id)) {
            try { animateCellPulse(os.r, os.c, "crown-burst"); playSfx("crownTake"); } catch (_) { }
          }
          tosPoser("joie");
          tosDessiner();
          await tosPause(1900);
        },
        // V — Ossian fait tourner l'île sous tes pieds.
        async magie(vivant) {
          const idIle = tutoAddIsland([[7, 6], [7, 7], [8, 6], [8, 7]], 1);
          tutoAddIsland([[6, 6]], 1);
          const toi = tosGardien("tos-demo-5a", 0, 7, 7);
          const os = tosGardien("tos-demo-5b", 1, 6, 6);
          tosDessiner();
          tosSuivre(7, 6, .5);
          await tosPause(1100);
          if (!vivant() || !toi) return;
          tosCarteOs(os, "MAGIC");
          await tosPause(1000);
          tosPreparerTour("MAGIC");
          state.phase = "ACTION";
          state.selectedActionType = "MAGIC";
          state.selectedActionCount = 1;
          state.selectedIslandId = idIle;
          state.selectedMagicPivot = [7, 6];
          state.magicPreviewSteps = 1;
          updateMagicPreview();
          confirmMagicRotation();
          await tosPause(2300);
        }
      };

      /* ---------- Le géant ------------------------------------------------ */
      // Place du géant, en cases : rangée derrière le plateau, taille, enfoncement.
      const TOS_GEANT = { r: -8, hauteur: 8.2, dy: -5.9, incline: 0 };
      /* Téléphone en portrait : la caméra plonge presque à la verticale. Le
         géant, plus proche et plus petit, se renverse en arrière pour lever
         son visage vers elle : sinon on ne voit que le dessus du chapeau. */
      const TOS_GEANT_TEL = { r: -2, hauteur: 5.6, dy: -4.4, incline: -.9 };
      const tosReglageGeant = () => (kaykitVueTelephone() ? TOS_GEANT_TEL : TOS_GEANT);
      const TOS_POSES = {
        repos: { clip: "Idle", t: 1.2 },
        geste: { clip: "Spellcast_Raise", t: .5 },
        joie: { clip: "Cheer", t: .5 },
        rire: { clip: "Taunt", t: .9 },
        vaincu: { clip: "Hit_B", t: .25 }
      };

      function tosAssurerGeant() {
        if (TOS.geant || !kaykit3D?.assets) return;
        const src = kaykit3D.assets.get("heroSkeletonMage");
        if (!src) { try { ensureKayKitAsset("heroSkeletonMage"); } catch (_) { } return; }
        const modele = THREE.SkeletonUtils?.clone ? THREE.SkeletonUtils.clone(src) : src.clone(true);
        const groupe = new THREE.Group();
        groupe.name = "tableOsGeant";
        groupe.add(modele);
        modele.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
        const clips = kaykit3D.assetAnimations.get("heroSkeletonMage") || [];
        TOS.geant = { groupe, modele, clips, melangeur: new THREE.AnimationMixer(modele), action: null };
        (kaykit3D.root || kaykit3D.scene).add(groupe);
        tosPoser(TOS.pose || "repos", true);
      }

      function tosRetirerGeant() {
        const g = TOS.geant;
        TOS.geant = null;
        if (!g) return;
        try { g.melangeur.stopAllAction(); } catch (_) { }
        g.groupe.parent?.remove(g.groupe);
      }

      /* Une pose = une image figée du clip : le squelette n'est mis à jour
         qu'ici, jamais à chaque image. */
      function tosPoser(nom, force = false) {
        if (!force && TOS.pose === nom && TOS.geant?.posee === nom) return;
        TOS.pose = nom;
        const g = TOS.geant;
        if (!g) return;
        const pose = TOS_POSES[nom] || TOS_POSES.repos;
        const clip = g.clips.find(c => c.name === pose.clip) || g.clips.find(c => c.name === "Idle");
        g.melangeur.stopAllAction();
        const R = tosReglageGeant();
        g.groupe.scale.setScalar(1);
        g.groupe.position.set(0, 0, 0);
        g.groupe.rotation.set(0, 0, 0);
        if (clip) {
          const action = g.melangeur.clipAction(clip);
          action.reset().play();
          g.melangeur.update(pose.t);
        }
        // Boîte mesurée dans le repère du groupe (échelle 1, à l'origine) :
        // la matrice monde du groupe et celle de la racine du plateau n'y entrent pas.
        g.groupe.updateMatrixWorld(true);
        const boite = new THREE.Box3().setFromObject(g.modele)
          .applyMatrix4(g.groupe.matrixWorld.clone().invert());
        const hauteur = Math.max(.01, boite.max.y - boite.min.y);
        const p0 = kaykitCellPosition(0, 0), p1 = kaykitCellPosition(0, 1);
        const pas = Math.abs(p1.x - p0.x) || 1;
        const echelle = R.hauteur * pas / hauteur;
        g.groupe.scale.setScalar(echelle);
        g.groupe.rotation.x = R.incline || 0;
        const ancre = kaykitCellPosition(R.r, (GRID - 1) / 2);
        g.groupe.position.set(ancre.x, (ancre.y || 0) - boite.min.y * echelle + R.dy * pas, ancre.z);
        g.posee = nom;
      }

      /* ---------- Carte d'os jouée par Ossian ---------------------------- */
      const TOS_IMAGES_CARTES = {
        MOVE: "assets/cartes/kaykit/deplacer-face.webp",
        PUSH: "assets/cartes/kaykit/pousser-gazon.webp",
        MAGIC: "assets/cartes/kaykit/magie-gazon.webp"
      };
      function tosEcran(r, c) {
        if (!kaykit3D?.camera || !kaykit3D.renderer) return null;
        const v0 = kaykitCellPosition(r, c, kaykitCellSurfaceY(r, c));
        const v = new THREE.Vector3(v0.x, v0.y, v0.z).project(kaykit3D.camera);
        const cadre = kaykit3D.renderer.domElement.getBoundingClientRect();
        return { x: cadre.left + (v.x + 1) / 2 * cadre.width, y: cadre.top + (1 - v.y) / 2 * cadre.height };
      }
      function tosCarteOs(g, type) {
        const pt = tosEcran(g.r, g.c);
        if (!pt) return;
        const carte = document.createElement("div");
        carte.className = "tos-carte";
        carte.innerHTML = `<img src="${TOS_IMAGES_CARTES[type]}" alt="">`;
        /* Au-dessus du gardien ; trop près du haut (sous le HUD), la carte
           se pose à côté de lui. */
        let gauche = pt.x - 128, haut = pt.y - 210;
        if (haut < 96) { haut = Math.max(96, pt.y - 90); gauche = pt.x + 34; }
        carte.style.left = `${Math.max(8, Math.min(innerWidth - 136, gauche))}px`;
        carte.style.top = `${haut}px`;
        document.body.appendChild(carte);
        try { playSfx("card"); } catch (_) { }
        setTimeout(() => carte.classList.add("tos-part"), 1700 * (TOS.lenteur || 1));
        setTimeout(() => carte.remove(), 2300 * (TOS.lenteur || 1));
      }

      /* ---------- Tablettes d'os (SVG) ------------------------------------ */
      const TOS_GLYPHES = {
        MOVE: `<g transform="translate(26 32)" fill="#3f3222"><g transform="rotate(-18 24 24)"><ellipse cx="17" cy="14" rx="5.1" ry="8.1"/><circle cx="13.2" cy="24.2" r="2.1"/><circle cx="17.1" cy="23.2" r="2.15"/><circle cx="20.7" cy="21.6" r="1.85"/><ellipse cx="31" cy="31.5" rx="5.1" ry="8.1"/><circle cx="27.1" cy="41.1" r="2.1"/><circle cx="31" cy="40.1" r="2.15"/><circle cx="34.6" cy="38.5" r="1.85"/></g></g>`,
        CROWN: `<g transform="translate(50 58)" fill="#3f3222"><path d="M-20 8 L-22 -12 L-10 -2 L0 -18 L10 -2 L22 -12 L20 8Z"/><rect x="-20" y="11" width="40" height="6" rx="2"/></g>`,
        ISLAND: `<g transform="translate(50 56)" fill="none" stroke="#3f3222" stroke-width="3.2" stroke-linejoin="round"><path d="M-20 -6 L0 -16 L20 -6 L0 4Z" fill="rgba(63,50,34,.25)"/><path d="M-20 -6 V4 L0 14 L20 4 V-6 M0 4 V14"/><path d="M-12 8 L-6 20 M8 10 L4 22 M14 6 L16 14" stroke-width="2.4"/></g>`,
        PUSH: `<g transform="translate(26 32)" fill="none" stroke="#3f3222" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 24h23M23 14l10 10-10 10"/><path d="M39 11l2.2 7 6.8 2.2-6.8 2.2-2.2 7-2.2-7-6.8-2.2 6.8-2.2 2.2-7Z" fill="#3f3222" stroke-width="1"/></g>`,
        STEAL: `<g transform="translate(50 56)" fill="#3f3222"><path d="M-17 -2 L-18 -16 L-9 -9 L-1 -20 L7 -9 L16 -16 L15 -2Z"/><rect x="-17" y="0" width="32" height="5" rx="2"/><path d="M-12 18 H14 M8 12 L15 18 L8 24" stroke="#3f3222" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`,
        MAGIC: `<g transform="translate(26 32)" fill="none" stroke="#3f3222" stroke-width="3.4" stroke-linejoin="round"><path d="M24 6 L42 24 L24 42 L6 24Z" fill="rgba(63,50,34,.18)"/><path d="M24 15 L33 24 L24 33 L15 24Z" fill="#3f3222"/><path d="M36 5 a16 16 0 0 1 7 9" stroke-linecap="round"/><path d="M44 9 l-1 6 -5 -2" stroke-linecap="round"/></g>`,
        CRANE: `<g transform="translate(50 56)" fill="none" stroke="#3f3222" stroke-width="3" stroke-linejoin="round"><path d="M-15 2 Q-16 -19 0 -20 Q16 -19 15 2 Q14 8 9 9 L9 15 L-9 15 L-9 9 Q-14 8 -15 2Z" fill="rgba(63,50,34,.12)"/><circle cx="-6.5" cy="-2" r="4.2" fill="#3f3222"/><circle cx="6.5" cy="-2" r="4.2" fill="#3f3222"/><path d="M0 4 L-2 8 L2 8Z" fill="#3f3222" stroke-width="1.5"/><path d="M-4 15 V11 M0 15 V11 M4 15 V11" stroke-width="2"/></g>`
      };

      function tosGlyphe(noms) {
        if (noms.length === 2) {
          return `<g transform="translate(0 10)">${TOS_GLYPHES[noms[0]]}</g><g transform="translate(20 -18) scale(.6)">${TOS_GLYPHES[noms[1]]}</g>`;
        }
        return TOS_GLYPHES[noms[0]] || TOS_GLYPHES.CRANE;
      }

      function tosTabletteSvg(glyphe, { scellee = false, fissures = true } = {}) {
        const id = `tos${Math.random().toString(36).slice(2, 7)}`;
        return `<svg viewBox="0 0 100 112" aria-hidden="true"><defs>
          <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${scellee
            ? '<stop offset="0" stop-color="#c8bda4"/><stop offset="1" stop-color="#776b54"/>'
            : '<stop offset="0" stop-color="#f3ead6"/><stop offset=".55" stop-color="#d6c7a3"/><stop offset="1" stop-color="#a8966f"/>'}</linearGradient></defs>
          <path d="M10 6 Q30 1 50 4 Q72 1 90 7 Q96 30 94 55 Q97 80 91 104 Q70 109 50 106 Q28 110 9 104 Q3 80 6 55 Q3 30 10 6Z" fill="url(#${id})" stroke="#5b4a32" stroke-width="2.2"/>
          <path d="M16 12 Q30 9 46 11" stroke="rgba(255,255,255,.55)" stroke-width="2" fill="none" stroke-linecap="round"/>
          ${fissures ? '<path d="M70 8 L64 24 L71 33 L63 47" stroke="#4a3b27" stroke-width="1.6" fill="none" opacity=".75"/><path d="M12 78 L24 82 L28 95" stroke="#4a3b27" stroke-width="1.4" fill="none" opacity=".6"/><path d="M88 70 L80 76" stroke="#4a3b27" stroke-width="1.3" fill="none" opacity=".6"/>' : ""}
          ${glyphe}</svg>`;
      }

      /* Les boutons du dock encore inconnus portent le sceau d'Ossian. Le sceau
         est un enfant du bouton : il suit le dock quelle que soit sa mise en
         page (PC, téléphone). */
      function tosSceaux() {
        const t = tosRegles();
        /* Pendant la démonstration, l'action montrée reste scellée : elle ne
           s'ouvre qu'à l'arrivée de la tablette gagnée. */
        const n = t ? t.manche - (TOS.phase === "demo" && !TOS.donne ? 1 : 0) : TOS_DUEL;
        const scelles = { ov2Island: n < 2, ov2Push: n < 3, ov2Magic: n < 5 };
        Object.entries(scelles).forEach(([id, scelle]) => {
          const b = document.getElementById(id);
          if (!b) return;
          b.classList.toggle("tos-scelle", !!scelle);
          let sceau = b.querySelector(":scope > .tos-sceau");
          if (scelle && !sceau) {
            sceau = document.createElement("span");
            sceau.className = "tos-sceau";
            sceau.innerHTML = tosTabletteSvg(TOS_GLYPHES.CRANE, { scellee: true });
            b.appendChild(sceau);
          } else if (!scelle && sceau) sceau.remove();
        });
      }

      function tosRefusScelle() {
        document.querySelectorAll(".tos-scelle").forEach(b => {
          b.classList.remove("tos-secoue");
          void b.offsetWidth;
          b.classList.add("tos-secoue");
        });
      }

      // La tablette gagnée se brise, puis file se poser sur l'action apprise.
      async function tosTablette(m) {
        tosStyle();
        const cible = document.getElementById(m.vers);
        const voile = document.createElement("div");
        voile.className = "tos-don";
        voile.innerHTML = `<div class="tos-don-tab">${tosTabletteSvg(tosGlyphe(m.glyphes))}</div>
          ${[0, 1, 2, 3, 4].map(i => `<span class="tos-eclat tos-eclat-${i}">${tosTabletteSvg(TOS_GLYPHES.CRANE, { scellee: true, fissures: false })}</span>`).join("")}`;
        document.body.appendChild(voile);
        try { playSfx("crown"); } catch (_) { }
        await tosPause(1500);
        const tab = voile.querySelector(".tos-don-tab");
        if (cible && tab) {
          const a = tab.getBoundingClientRect();
          const b = cible.getBoundingClientRect();
          const dx = b.left + b.width / 2 - (a.left + a.width / 2);
          const dy = b.top + b.height / 2 - (a.top + a.height / 2);
          tab.style.transform = `translate(${dx}px, ${dy}px) scale(.28) rotate(6deg)`;
          tab.style.opacity = ".2";
        }
        voile.classList.add("tos-don-part");
        await tosPause(700);
        voile.remove();
        TOS.donne = true;
        tosSceaux();
        if (m.vers === "ov2LeftScore") document.body.classList.remove("tos-sans-but");
        if (cible) {
          cible.classList.add("tos-halo");
          setTimeout(() => cible.classList.remove("tos-halo"), 2600);
        }
      }

      /* ---------- Frise des manches ---------------------------------------- */
      function tosFermer() {
        if (TOS.dom) { TOS.dom.remove(); TOS.dom = null; }
      }

      function tosFrise(prochaine, { gagne = false, perdu = false } = {}) {
        tosStyle();
        tosFermer();
        const p = tosCharger();
        const atteinte = Math.max(p.atteinte, prochaine);
        const voile = document.createElement("div");
        voile.className = "tos-frise-voile";
        const tablettes = TOS_MANCHES.map((m, i) => {
          const n = i + 1;
          const ouverte = n < atteinte;
          const eveil = n === Math.min(prochaine, TOS_MANCHES.length) && prochaine <= TOS_MANCHES.length;
          const classe = eveil ? "tos-eveil" : ouverte ? "tos-ouverte" : "tos-fermee";
          // Une manche déjà atteinte se rejoue : toucher sa tablette la choisit.
          const choix = n <= atteinte ? ` data-tos-manche="${n}" role="button" tabindex="0" aria-label="Manche ${TOS_ROMAINS[i]}"` : "";
          return `<div class="tos-case ${classe}"${choix}><div class="tos-tab">${tosTabletteSvg(ouverte || eveil ? tosGlyphe(m.glyphes) : TOS_GLYPHES.CRANE,
            { scellee: !(ouverte || eveil), fissures: !ouverte })}</div><b>${TOS_ROMAINS[i]}</b></div>`;
        }).join("");
        const finale = prochaine > TOS_MANCHES.length;
        voile.innerHTML = `<div class="tos-frise${finale ? " tos-finale" : ""}${perdu ? " tos-perdu" : ""}">${tablettes}</div>
          <div class="tos-actions">
            <button type="button" class="tos-bouton" data-tos="quitter" aria-label="Retour au menu" title="Menu">☰</button>
            <button type="button" class="tos-bouton tos-jouer" data-tos="jouer" aria-label="${finale ? "Duel" : perdu ? "Rejouer la manche" : "Jouer la manche"}" title="${finale ? "Duel" : TOS_ROMAINS[prochaine - 1] || ""}">${perdu ? "↻" : finale ? "♛" : "▶"}</button>
          </div>`;
        voile.addEventListener("click", ev => {
          const manche = Number(ev.target.closest("[data-tos-manche]")?.dataset.tosManche);
          if (manche && manche !== prochaine) { tosFrise(manche); return; }
          const action = ev.target.closest("[data-tos]")?.dataset.tos;
          if (action === "jouer") { TOS.jeton++; TOS.duelFini = false; tosLancer(Math.min(prochaine, TOS_DUEL)); }
          else if (action === "quitter") tosQuitter();
        });
        voile.addEventListener("keydown", ev => {
          if ((ev.key === "Enter" || ev.key === " ") && ev.target.dataset?.tosManche) { ev.preventDefault(); ev.target.click(); }
        });
        document.body.appendChild(voile);
        TOS.dom = voile;
        if (gagne) { try { playSfx("crown"); } catch (_) { } }
      }

      function tosOuvrir() {
        const p = tosCharger();
        tosFrise(p.vaincu ? TOS_DUEL : p.atteinte);
      }

      function tosQuitter() {
        tosFermer();
        TOS.jeton++;
        state = null;
        try { location.reload(); } catch (_) { }
      }

      /* ---------- Habillage --------------------------------------------- */
      function tosCorps() {
        tosStyle();
        const t = tosRegles();
        document.body.classList.toggle("table-os", !!t);
        document.body.classList.toggle("tos-sans-but", !!t && t.manche === 1 && TOS.phase === "demo");
        document.body.classList.toggle("tos-demo", !!t && TOS.phase === "demo");
        document.body.classList.toggle("tos-manche", !!t && t.manche < TOS_DUEL);
        tosSceaux();
      }

      // Le dock est redessiné par le HUD : les sceaux sont replacés à chaque fois.
      const tosRenderControlsBase = typeof renderControls === "function" ? renderControls : null;
      if (tosRenderControlsBase) {
        renderControls = function renderControlsTableOs(...args) {
          const r = tosRenderControlsBase(...args);
          if (!ilyosSimulationActive && document.body.classList.contains("table-os")) {
            if (!tosRegles()) { document.body.classList.remove("table-os", "tos-sans-but", "tos-demo", "tos-manche"); document.querySelectorAll(".tos-sceau").forEach(s => s.remove()); document.querySelectorAll(".tos-scelle").forEach(b => b.classList.remove("tos-scelle")); }
            else tosSceaux();
          }
          return r;
        };
      }

      function tosStyle() {
        if (document.getElementById("ilyos-table-os-style")) return;
        const st = document.createElement("style");
        st.id = "ilyos-table-os-style";
        st.textContent = `
          body.table-os #hudV2Instruction, body.table-os #ov2Instruction { visibility: hidden !important; }
          body.table-os #ov2Toast, body.table-os #hudV2Toast { visibility: hidden !important; }
          /* Le bandeau « Couronne validée · 1 / 3 » compte un duel en 3 couronnes : une manche se joue en une seule. */
          body.tos-manche .cv-bandeau { display: none !important; }
          body.tos-sans-but #ov2LeftScore, body.tos-sans-but #ov2RightScore { opacity: .12; }
          body.table-os[data-visual-mode="alternative"] #gameScreen #ilyosHudOrganicV2 .ov2-action.tos-scelle.tos-scelle.tos-scelle {
            display: flex !important; position: relative; pointer-events: auto; cursor: default;
            background: none !important; border-color: transparent !important; box-shadow: none !important; filter: none !important;
          }
          body.table-os #ilyosHudOrganicV2 .ov2-action.tos-scelle::before, body.table-os #ilyosHudOrganicV2 .ov2-action.tos-scelle::after { opacity: 0 !important; }
          body.table-os #ilyosHudOrganicV2 .ov2-action.tos-scelle > :not(.tos-sceau) { visibility: hidden !important; }
          .tos-sceau { position: absolute; left: 50%; top: 50%; height: 104%; aspect-ratio: 100 / 112; transform: translate(-50%, -50%);
            filter: drop-shadow(0 5px 8px rgba(0,0,0,.55)); pointer-events: none; z-index: 3; }
          .tos-sceau svg, .tos-tab svg, .tos-don-tab svg, .tos-eclat svg { width: 100%; height: 100%; display: block; overflow: visible; }
          /* Le dock du téléphone taille les icônes de ses boutons et les découpe en
             hexagone : la tablette scellée garde sa taille et sa forme. */
          html body.table-os[data-visual-mode] #gameScreen #ilyosHudOrganicV2 .ov2-action.tos-scelle .tos-sceau svg,
          html body.table-os[data-visual-mode] #gameScreen #ilyosHudOrganicV2 #ov2Island.tos-scelle .tos-sceau svg {
            width: 100% !important; height: 100% !important; flex: none !important; }
          html body.table-os[data-visual-mode] #gameScreen #ilyosHudOrganicV2 .ov2-action.tos-scelle.tos-scelle,
          html body.table-os[data-visual-mode] #gameScreen #ilyosHudOrganicV2 #ov2Island.tos-scelle.tos-scelle {
            clip-path: none !important; background: none !important; border-color: transparent !important; box-shadow: none !important; }
          .tos-secoue .tos-sceau { animation: tosSecoue .38s ease-out 1; }
          @keyframes tosSecoue { 0%,100% { transform: translate(-50%,-50%) } 25% { transform: translate(-56%,-50%) rotate(-4deg) } 60% { transform: translate(-45%,-50%) rotate(3deg) } }
          .tos-halo { box-shadow: 0 0 0 2px rgba(240,228,200,.95), 0 0 26px 8px rgba(236,222,190,.55) !important; border-radius: 18px; }
          .tos-carte { position: fixed; z-index: 70; width: 112px; aspect-ratio: 5 / 7; padding: 9px; border-radius: 10px; pointer-events: none;
            background: linear-gradient(160deg, #f1e8d2, #c9b994 55%, #9f8e6c); transform: rotate(-7deg) translateY(16px); opacity: 0;
            box-shadow: 0 10px 24px rgba(0,0,0,.6), 0 0 22px rgba(236,222,190,.45); animation: tosCarte .35s ease-out forwards;
            transition: opacity .5s ease, transform .5s ease; }
          .tos-carte::after { content: ""; position: absolute; inset: 9px; border-radius: 6px; box-shadow: inset 0 0 0 1.5px rgba(70,52,30,.55); }
          /* Cadre d'os : une articulation bombée à chaque coin. */
          .tos-carte::before { content: ""; position: absolute; inset: -7px; pointer-events: none;
            background:
              radial-gradient(circle at 9px 9px, #f6efdc 0 7px, #b9a77f 8px, transparent 9px),
              radial-gradient(circle at calc(100% - 9px) 9px, #f6efdc 0 7px, #b9a77f 8px, transparent 9px),
              radial-gradient(circle at 9px calc(100% - 9px), #f6efdc 0 7px, #b9a77f 8px, transparent 9px),
              radial-gradient(circle at calc(100% - 9px) calc(100% - 9px), #f6efdc 0 7px, #b9a77f 8px, transparent 9px); }
          .tos-carte img { width: 100%; height: 100%; object-fit: cover; border-radius: 7px; display: block; filter: sepia(.25) saturate(.85); }
          .tos-carte.tos-part { opacity: 0 !important; transform: rotate(-7deg) translateY(-30px) !important; }
          @keyframes tosCarte { to { opacity: 1; transform: rotate(-7deg) translateY(0); } }
          .tos-don { position: fixed; inset: 0; z-index: 72; pointer-events: none; }
          .tos-don-tab { position: absolute; left: 50%; top: 46%; width: 150px; height: 168px; margin: -84px 0 0 -75px;
            filter: drop-shadow(0 0 22px rgba(240,226,190,.8)) drop-shadow(0 10px 14px #000);
            animation: tosApparait .5s cubic-bezier(.2,1.4,.4,1) 1 both; transition: transform .7s cubic-bezier(.5,0,.3,1), opacity .7s ease; }
          @keyframes tosApparait { from { transform: scale(.4) rotate(-12deg); opacity: 0 } to { transform: none; opacity: 1 } }
          .tos-eclat { position: absolute; left: 50%; top: 46%; width: 30px; height: 34px; margin: -17px 0 0 -15px; opacity: 0;
            animation: tosEclat 1.1s ease-out .45s 1 forwards; }
          @keyframes tosEclat { 0% { opacity: .9; transform: translate(0,0) } 100% { opacity: 0; transform: translate(var(--dx), var(--dy)) rotate(var(--rot)) } }
          .tos-eclat-0 { --dx: -120px; --dy: -40px; --rot: -70deg } .tos-eclat-1 { --dx: 110px; --dy: -70px; --rot: 60deg }
          .tos-eclat-2 { --dx: 90px; --dy: 70px; --rot: 120deg } .tos-eclat-3 { --dx: -90px; --dy: 80px; --rot: -110deg }
          .tos-eclat-4 { --dx: 10px; --dy: -120px; --rot: 30deg }
          .tos-frise-voile { position: fixed; inset: 0; z-index: 2147483100; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 42px;
            background: radial-gradient(ellipse at 50% 55%, rgba(8,6,14,.35), rgba(8,6,14,.86)); }
          .tos-frise { display: flex; gap: clamp(6px, 2.2vw, 28px); max-width: 100vw; align-items: flex-end; }
          .tos-case { display: flex; flex-direction: column; align-items: center; gap: 12px; }
          .tos-case .tos-tab { width: min(clamp(72px, 10vw, 134px), 15.5vw); aspect-ratio: 100 / 112; filter: drop-shadow(0 8px 14px #000); }
          .tos-case.tos-eveil .tos-tab { width: min(clamp(92px, 13vw, 170px), 20vw); filter: drop-shadow(0 0 22px rgba(240,226,190,.85)) drop-shadow(0 8px 14px #000); }
          .tos-case b { font: 600 clamp(15px, 1.6vw, 22px)/1 'Cinzel', Georgia, serif; color: #e9dcc0; letter-spacing: .12em; text-shadow: 0 2px 6px #000; }
          .tos-case.tos-fermee b { color: rgba(233,220,192,.35); }
          .tos-case[data-tos-manche] { cursor: pointer; }
          .tos-case[data-tos-manche]:not(.tos-eveil):hover .tos-tab { filter: drop-shadow(0 0 12px rgba(240,226,190,.5)) drop-shadow(0 8px 14px #000); }
          .tos-case[data-tos-manche]:focus-visible { outline: 3px solid #f3d27f; outline-offset: 6px; border-radius: 10px; }
          .tos-actions { display: flex; gap: 18px; }
          .tos-bouton { width: 64px; height: 64px; border-radius: 50%; border: 2px solid #5b4a32; cursor: pointer; font: 600 26px/1 Georgia, serif; color: #3f3222;
            background: radial-gradient(circle at 35% 30%, #f3ead6, #cdbd98 60%, #9f8e6c); box-shadow: 0 8px 18px rgba(0,0,0,.6); }
          .tos-bouton.tos-jouer { width: 84px; height: 84px; font-size: 34px; box-shadow: 0 0 24px rgba(240,226,190,.55), 0 8px 18px rgba(0,0,0,.6); }
          .tos-bouton:hover { filter: brightness(1.08); }
          .tos-bouton:focus-visible { outline: 3px solid #f3d27f; outline-offset: 3px; }
          @media (prefers-reduced-motion: reduce) { .tos-don-tab, .tos-eclat, .tos-carte, .tos-secoue .tos-sceau { animation: none !important; } .tos-carte { opacity: 1; } }
        `;
        document.head.appendChild(st);
      }

      window.addEventListener("ilyos-table-os-requested", () => tosOuvrir());
      // Téléphone tourné : le géant reprend la place qui va avec le cadrage.
      window.addEventListener("resize", () => { if (TOS.geant) setTimeout(() => tosPoser(TOS.pose || "repos", true), 300); }, { passive: true });

      window.ILYOS_TABLE_OS = {
        ouvrir: tosOuvrir,
        // Accès direct à une manche (tests, captures) ; 6 = duel complet.
        lancer: n => { TOS.jeton++; TOS.duelFini = false; tosLancer(Math.max(1, Math.min(TOS_DUEL, n | 0))); },
        frise: (n = 1, options = {}) => tosFrise(n, options),
        poser: nom => tosPoser(nom, true),
        lenteur: (f = 1) => { TOS.lenteur = Math.max(1, Number(f) || 1); return TOS.lenteur; },
        // Réglage de la place du géant (captures) : { r, hauteur, dy } en cases.
        geant: (reglage = {}) => { const R = tosReglageGeant(); Object.assign(R, reglage); tosPoser(TOS.pose || "repos", true); return { ...R }; },
        etat: () => ({
          manche: tosRegles()?.manche || 0, phase: TOS.phase, geant: !!TOS.geant, pose: TOS.pose, progression: tosCharger(),
          // Ce que chacun peut jouer et ce qu'il a déjà posé (bancs).
          cartes: state ? state.players.map(p => [...(p.deck || []), ...(p.hand || []), ...(p.discard || [])].map(c => c.action)) : [],
          iles: state ? state.players.map(p => state.islands.filter(i => i.owner === p.id).length) : [],
          scores: state ? state.players.map(p => p.score || 0) : [],
          frise: !!document.querySelector(".tos-frise"),
          tour: state ? { n: state.turn, joueur: state.currentPlayer, cpu: !!state.aiThinking, verrou: !!state.inputLocked, gagnant: state.winner } : null
        }),
        /* Banc : le CPU joue aussi ta place, pour vérifier qu'il respecte les
           règles de la manche (pas d'île en I, pas de vol avant IV). */
        toutCPU: () => {
          if (!tosRegles() || TOS.phase !== "jeu") return false;
          state.players.forEach(p => { p.isAI = true; });
          const jeton = ++aiRunToken;
          setTimeout(() => runAITurn(jeton), 50);
          return true;
        }
      };
