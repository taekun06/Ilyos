      /* =====================================================================
         CAMPAGNE COOP — « L'Archipel qui s'éteint » (maquette, acte I)

         Tous les joueurs sont dans le même camp : gardiens communs, aucune
         couronne, aucun village à prendre. Chaque chapitre est un plateau
         dessiné à la main.

         Acte I · EXODE
         — La nuit monte depuis le bas du plateau : une rangée de plus à
           chaque nouvelle manche, après un répit propre au chapitre. Toute île
           qui touche la nuit tombe, avec ceux qui sont dessus.
         — Gagner : tous les gardiens sur le Refuge (île dorée, en haut), qui
           ne tourne pas et ne tombe jamais.
         — Perdre : un seul gardien tombe (nuit, ou poussée dans le vide).
         — Pas de pose d'île : on avance avec Déplacer, on se pousse l'un
           l'autre, et la Magie fait tourner les ponts.
         — En solo, le second joueur est un CPU coéquipier.

         Lancement : ?campagne dans l'adresse ouvre l'écran des chapitres
         (window.ILYOS_CAMPAGNE.ouvrir()). L'état du chapitre vit dans
         state.rules.campagne, que les clones du planner emportent : l'IA voit
         la nuit avancer dans ses calculs.
         ===================================================================== */
      const CAMPAGNE_ACTES = [{
        id: "exode", titre: "Acte I · L'Exode",
        recit: "La nuit monte sur l'archipel. Quittez le village avant qu'elle ne vous rattrape : tous ensemble jusqu'au Refuge, là-haut.",
        chapitres: [
          {
            id: "exode-1", titre: "Le dernier pont",
            texte: "La nuit avance d'une rangée à chaque manche. Montez jusqu'au Refuge doré, tous les deux, sans laisser personne derrière.",
            carte: [
              "....RRR....",
              "....RRR....",
              ".....A.....",
              ".....A.....",
              "...BBA.....",
              "...B.......",
              "...BCC.....",
              ".....C.....",
              ".....CDD...",
              "...SSSSD...",
              "....SSS...."
            ],
            gardiens: [[9, 4], [9, 6]],
            repit: 2
          },
          {
            id: "exode-2", titre: "Le pont tournant",
            texte: "Le chemin est coupé. Une seule île peut le refaire : faites-la tourner avec la Magie, puis passez tous les trois.",
            carte: [
              "....RRR....",
              "....RRR....",
              "......A....",
              "......A....",
              "...........",
              ".....PPP...",
              "...........",
              "....BBBB...",
              "....B......",
              "...SSSS....",
              "....SS....."
            ],
            gardiens: [[9, 3], [9, 4], [9, 5]],
            repit: 3
          },
          {
            id: "exode-3", titre: "Le col des vents", fin: true,
            texte: "Chapitre de fin. Trois ponts à tourner, un Refuge étroit, et la nuit qui n'attend pas. Gardez vos Magies, poussez-vous l'un l'autre.",
            carte: [
              "....RRR....",
              "...........",
              "...AAA.....",
              "...........",
              ".....TTT...",
              "......T....",
              "...........",
              "...BBB.....",
              "...B.......",
              "..SSSS.....",
              "...SS......"
            ],
            gardiens: [[9, 2], [9, 3], [9, 4]],
            repit: 3
          }
        ]
      }];

      const CAMPAGNE_STOCKAGE = "ilyos-campagne-v1";
      let campagneDemande = null;
      let campagneDerniere = null;

      function campagne(source = state) {
        return source?.rules?.campagne || null;
      }

      function campagneChapitre(id) {
        for (const acte of CAMPAGNE_ACTES) {
          const i = acte.chapitres.findIndex(ch => ch.id === id);
          if (i >= 0) return { acte, chapitre: acte.chapitres[i], index: i };
        }
        return null;
      }

      /* ---------- Un seul camp ------------------------------------------- */
      const campagneGardiensPartagesBase = gardiensPartages;
      gardiensPartages = function gardiensPartagesCampagne() {
        return campagne() ? true : campagneGardiensPartagesBase();
      };
      const campagneMemeEquipeBase = memeEquipe;
      memeEquipe = function memeEquipeCampagne(a, b) {
        return campagne() ? true : campagneMemeEquipeBase(a, b);
      };
      const campagneSansCouronnesBase = butSansCouronnes;
      butSansCouronnes = function butSansCouronnesCampagne(source = state) {
        return !!campagne(source) || campagneSansCouronnesBase(source);
      };
      const campagneIsSanctuaryBase = isSanctuary;
      isSanctuary = function isSanctuaryCampagne(r, c) {
        return campagne() ? false : campagneIsSanctuaryBase(r, c);
      };
      // Pas de pose d'île, et la partie ne s'arrête pas faute de place.
      const campagneLimiteBase = islandLimitReachedForPlayer;
      islandLimitReachedForPlayer = function islandLimitReachedForPlayerCampagne(playerId) {
        return campagne() ? true : campagneLimiteBase(playerId);
      };
      const campagneFinPoseBase = finParPoseImpossible;
      finParPoseImpossible = function finParPoseImpossibleCampagne(playerId) {
        return campagne() ? false : campagneFinPoseBase(playerId);
      };
      // Le Refuge ne tourne pas.
      const campagneRotationBase = calculateIslandRotationAroundPivot;
      calculateIslandRotationAroundPivot = function calculateIslandRotationCampagne(island, ...args) {
        if (campagne() && island?.refuge) return { valid: false, absCells: [], characterMoves: [], artifactMoves: [] };
        return campagneRotationBase(island, ...args);
      };

      /* ---------- La nuit ------------------------------------------------- */
      // Rangées noires : les `nuit` dernières.
      function campagneNoire(r, source = state) {
        const cp = campagne(source);
        return !!cp && r >= GRID - cp.nuit;
      }

      // Ce que la prochaine avancée de la nuit emportera.
      function campagneMenace(r, source = state) {
        const cp = campagne(source);
        // Pendant le répit, la prochaine manche n'apporte pas encore la nuit.
        return !!cp && (source.round || 1) + 1 > cp.repit && r >= GRID - cp.nuit - 1;
      }

      function campagneIleMenacee(ile, source = state) {
        return !ile.refuge && ile.cells.some(([r]) => campagneMenace(r, source));
      }

      function campagneAvancerNuit() {
        const cp = campagne();
        // Copie à l'écriture : un clone du planner peut partager l'objet.
        state.rules = { ...state.rules, campagne: { ...cp, nuit: cp.nuit + 1, manche: state.round } };
        const tombees = state.islands.filter(ile => !ile.refuge && ile.cells.some(([r]) => campagneNoire(r)));
        if (!ilyosSimulationActive) {
          tombees.forEach(ile => effondrementAnimerChute(ile));
          playSfx("fall", { c: CENTER.c, delay: .05 });
        }
        const sous = new Set();
        tombees.forEach(ile => ile.cells.forEach(([r, c]) => sous.add(`${r},${c}`)));
        state.islands = state.islands.filter(ile => !tombees.includes(ile));
        (state.characters || []).filter(g => sous.has(`${g.r},${g.c}`) || campagneNoire(g.r)).forEach(g => {
          removeCharacterFromGame(g, g.r, g.c, { dr: 0, dc: 0, toR: g.r, toC: g.c });
        });
      }

      const campagneDebutTourBase = scoreCrownsAtTurnStart;
      scoreCrownsAtTurnStart = function scoreCrownsAtTurnStartCampagne(player, options = {}) {
        const cp = campagne();
        if (!cp) return campagneDebutTourBase(player, options);
        if (options.immediat || state.winner !== null || cp.manche === state.round) return 0;
        if (state.round > cp.repit) campagneAvancerNuit();
        else state.rules = { ...state.rules, campagne: { ...cp, manche: state.round } };
        return 0;
      };

      /* ---------- Issue ---------------------------------------------------- */
      function campagneGardiens(source = state) {
        return (source.characters || []).filter(g => !g.creature && !estNeutre(g));
      }

      function campagneSurRefuge(g, source = state) {
        const ile = source.islands.find(is => is.refuge);
        return !!ile && ile.cells.some(([r, c]) => r === g.r && c === g.c);
      }

      function campagneGagnee(source = state) {
        const cp = campagne(source);
        const gardiens = campagneGardiens(source);
        return !!cp && gardiens.length === cp.total && gardiens.every(g => campagneSurRefuge(g, source));
      }

      const campagneRemoveBase = removeCharacterFromGame;
      removeCharacterFromGame = function removeCharacterFromGameCampagne(char, ...args) {
        const resultat = campagneRemoveBase(char, ...args);
        if (campagne() && char && !char.creature && !ilyosSimulationActive && state.winner === null) {
          campagneTerminer(false);
        }
        return resultat;
      };

      function campagneTerminer(victoire) {
        if (!state || state.winner !== null) return;
        state.winner = victoire ? 0 : MATCH_NUL;
        stopTurnTimer();
        aiRunToken++;
        state.inputLocked = true;
        els.gameScreen.classList.remove("ai-turn");
        const cp = campagne();
        if (victoire) {
          campagneNoterVictoire(cp.chapitre, state.round);
          playVictoryCelebration(0);
          playSfx("victory");
        } else {
          playSfx("defeat");
        }
        if (!state.onlineMode) clearLocalSession();
        setTimeout(() => campagneEcranFin(victoire, cp), victoire ? 1300 : 900);
      }

      /* ---------- IA coéquipière ------------------------------------------ */
      // Distance de marche jusqu'au Refuge (cases de terre, sans compter les
      // gardiens) ; sans chemin, une distance à vol d'oiseau alourdie.
      function campagneDistances(source = state) {
        const n = GRID;
        const dist = new Array(n * n).fill(Infinity);
        const file = [];
        const refuge = source.islands.find(is => is.refuge);
        if (!refuge) return dist;
        refuge.cells.forEach(([r, c]) => { dist[r * n + c] = 0; file.push([r, c]); });
        for (let i = 0; i < file.length; i++) {
          const [r, c] = file[i];
          for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nr = r + dr, nc = c + dc;
            if (nr < 0 || nc < 0 || nr >= n || nc >= n || dist[nr * n + nc] !== Infinity) continue;
            if (!isLand(nr, nc) || campagneNoire(nr, source)) continue;
            dist[nr * n + nc] = dist[r * n + c] + 1;
            file.push([nr, nc]);
          }
        }
        return dist;
      }

      function campagneEvaluer() {
        const cp = campagne();
        const gardiens = campagneGardiens(state);
        if (gardiens.length < cp.total) return -1e7;
        if (campagneGagnee()) return 1e7;
        const dist = campagneDistances();
        const refuge = state.islands.find(is => is.refuge);
        let valeur = 0;
        gardiens.forEach(g => {
          const d = dist[g.r * GRID + g.c];
          if (d === Infinity) {
            const vol = refuge ? Math.min(...refuge.cells.map(([r, c]) => Math.abs(r - g.r) + Math.abs(c - g.c))) : 0;
            valeur -= 900 + vol * 160;
          } else {
            // Au carré : le gardien resté en arrière pèse plus que celui qui
            // a déjà de l'avance, l'équipe avance ensemble.
            valeur -= d * 90 + d * d * 9;
          }
          if (campagneSurRefuge(g)) valeur += 400;
          // La prochaine nuit l'emporterait : gardien perdu.
          const ile = islandAt(g.r, g.c);
          if (campagneMenace(g.r) || (ile && campagneIleMenacee(ile))) { valeur -= 6000; return; }
          // Marge avant la nuit : rangées entre le bas de son île et la nuit.
          if (!campagneSurRefuge(g)) {
            const bas = ile ? Math.max(...ile.cells.map(([r]) => r)) : g.r;
            const marge = (GRID - cp.nuit - 1) - bas;
            if (marge < 4) valeur -= (4 - marge) * 700;
          }
        });
        if (plannerTraceEval) plannerTraceEval.push({ terme: "campagne", montant: valeur, note: null });
        return valeur;
      }

      const campagneEvaluerBase = evaluerEtatStrategique;
      evaluerEtatStrategique = function evaluerEtatStrategiqueCampagne(playerId) {
        return campagne() ? campagneEvaluer() : campagneEvaluerBase(playerId);
      };
      const campagneAiConfigBase = aiConfig;
      aiConfig = function aiConfigCampagne() {
        const cfg = campagneAiConfigBase();
        return campagne() && !cfg.globalPlanning ? { ...cfg, globalPlanning: true } : cfg;
      };

      /* ---------- Mise en place -------------------------------------------- */
      function campagneInstaller(id) {
        const trouve = campagneChapitre(id);
        if (!trouve || !state) return;
        const { chapitre } = trouve;
        state.rules = {
          ...(state.rules || {}), disableSecondCrown: true, gardiensPartages: true,
          campagne: { chapitre: chapitre.id, nuit: 0, manche: 0, repit: chapitre.repit || 1, total: chapitre.gardiens.length }
        };
        state.islands = [];
        state.characters = [];
        const parLettre = new Map();
        chapitre.carte.forEach((ligne, r) => [...ligne].forEach((lettre, c) => {
          if (lettre === ".") return;
          if (!parLettre.has(lettre)) parLettre.set(lettre, []);
          parLettre.get(lettre).push([r, c]);
        }));
        for (const [lettre, cases] of parLettre) {
          const idIle = tutoAddIsland(cases, 0);
          if (lettre === "R") state.islands.find(is => is.id === idIle).refuge = true;
        }
        chapitre.gardiens.forEach(([r, c], i) => {
          state.characters.push({ id: `cp-${i}`, player: 0, proprietaire: i % state.players.length, r, c });
        });
        state.nextCharId = 300;
        state.currentPlayer = 0;
        state.islandPlacedThisTurn = true;
        state.campagneIntro = true;
        rotationRangerCouronnes();
      }

      const campagneStartBase = startLocalGame;
      startLocalGame = function startLocalGameCampagne() {
        const demande = campagneDemande;
        campagneDemande = null;
        if (demande) campagneDerniere = demande;
        if (demande) campagneEnPreparation = demande;
        try {
          return campagneStartBase();
        } finally {
          campagneEnPreparation = null;
        }
      };
      let campagneEnPreparation = null;

      const campagneBeginTurnBase = beginTurn;
      beginTurn = function beginTurnCampagne(...args) {
        if (campagneEnPreparation && state && !campagne()) {
          campagneInstaller(campagneEnPreparation.chapitre);
          campagneEnPreparation = null;
        }
        const resultat = campagneBeginTurnBase(...args);
        if (campagne() && state.campagneIntro && !ilyosSimulationActive) {
          state.campagneIntro = false;
          campagneEcranIntro();
        }
        return resultat;
      };

      // Victoire : vérifiée après chaque geste, dès que l'écran se redessine.
      const campagneRenderAllBase = renderAll;
      renderAll = function renderAllCampagne(...args) {
        const r = campagneRenderAllBase(...args);
        if (campagne() && !ilyosSimulationActive && state.winner === null && campagneGagnee()) {
          campagneTerminer(true);
        }
        return r;
      };

      // Rejouer depuis l'écran de fin d'une partie classique : sans effet ici.
      const campagneScoreHudBase = rotationScoreHud;
      rotationScoreHud = function rotationScoreHudCampagne(joueur) {
        const cp = campagne();
        if (!cp) return campagneScoreHudBase(joueur);
        if (joueur.id === 0) {
          const arrives = campagneGardiens().filter(g => campagneSurRefuge(g)).length;
          return `<span class="hud-v2-balises-score cp-hud" title="Gardiens au Refuge">⌂ ${arrives}/${cp.total}</span>`;
        }
        const avant = Math.max(0, cp.repit - state.round + 1);
        return `<span class="hud-v2-balises-score cp-hud" title="La nuit">${avant > 0 ? `☾ dans ${avant}` : `☾ ${cp.nuit}`}</span>`;
      };

      /* ---------- Rendu 3D : la nuit, sa lisière, le Refuge ---------------- */
      const CAMPAGNE_OR = 0xffd879;

      function campagneLisere(ile, couleur) {
        const groupe = new THREE.Group();
        const matiere = new THREE.MeshBasicMaterial({ color: couleur, toneMapped: false });
        matiere.userData = { ilyosTransient: true };
        const L = KAYKIT_BLOCK_SIZE, e = .08, h = .05;
        const barreH = kaykitGeometry("campagne-barre-h", () => new THREE.BoxGeometry(L, h, e));
        const barreV = kaykitGeometry("campagne-barre-v", () => new THREE.BoxGeometry(e, h, L));
        const dedans = new Set(ile.cells.map(([r, c]) => `${r},${c}`));
        ile.cells.forEach(([r, c]) => {
          const p = kaykitCellPosition(r, c, kaykitCellSurfaceY(r, c));
          [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dr, dc]) => {
            if (dedans.has(`${r + dr},${c + dc}`)) return;
            const barre = new THREE.Mesh(dr !== 0 ? barreH : barreV, matiere);
            barre.position.set(p.x + dc * (L / 2 - e / 2), p.y + h / 2 + .004, p.z + dr * (L / 2 - e / 2));
            groupe.add(barre);
          });
        });
        return groupe;
      }

      function campagneSync3D() {
        if (!kaykit3D?.dynamicGroup) return;
        const cp = campagne();
        const menacees = cp && state.winner === null ? state.islands.filter(ile => campagneIleMenacee(ile)) : [];
        const cle = cp ? `${cp.nuit}|${state.winner}|${state.islands.map(is => `${is.id}:${is.cells.join(";")}`).join("/")}` : null;
        const actuel = kaykit3D.campagneCalque;
        if (actuel && actuel.parent && actuel.userData.cle === cle) return;
        if (actuel) { disposeKayKitObjects([actuel]); kaykit3D.campagneCalque = null; }
        if (!cp) return;
        const calque = new THREE.Group();
        calque.userData.cle = cle;
        const refuge = state.islands.find(is => is.refuge);
        if (refuge) calque.add(campagneLisere(refuge, CAMPAGNE_OR));
        menacees.forEach(ile => calque.add(campagneLisere(ile, EFFONDREMENT_BRAISE)));
        if (cp.nuit > 0) {
          // Voile de nuit : une plaque sombre posée sur les rangées perdues.
          const haut = kaykitCellPosition(GRID - cp.nuit, 0).z - KAYKIT_CELL_SPACING / 2;
          const bas = kaykitCellPosition(GRID - 1, 0).z + KAYKIT_CELL_SPACING / 2;
          const large = GRID * KAYKIT_CELL_SPACING + .6;
          const voile = new THREE.Mesh(
            new THREE.BoxGeometry(large, .06, bas - haut + .3),
            new THREE.MeshBasicMaterial({ color: 0x060914, transparent: true, opacity: .78, depthWrite: false, toneMapped: false })
          );
          voile.material.userData = { ilyosTransient: true };
          voile.position.set(0, KAYKIT_LEVELS.islandTop + .2, (haut + bas) / 2 + .15);
          calque.add(voile);
          const front = new THREE.Mesh(
            new THREE.BoxGeometry(large, .04, .05),
            new THREE.MeshBasicMaterial({ color: 0x6f86ff, toneMapped: false })
          );
          front.material.userData = { ilyosTransient: true };
          front.position.set(0, KAYKIT_LEVELS.islandTop + .23, haut);
          calque.add(front);
        }
        calque.traverse(o => { o.raycast = () => {}; });
        kaykit3D.dynamicGroup.add(calque);
        kaykit3D.campagneCalque = calque;
      }

      const campagneSyncSceneBase = syncKayKitScene;
      syncKayKitScene = function syncKayKitSceneCampagne() {
        campagneSyncSceneBase();
        try { campagneSync3D(); } catch (erreur) { console.warn("[ILYOS] campagne 3D", erreur); }
      };

      /* ---------- Progression --------------------------------------------- */
      function campagneProgres() {
        try { return JSON.parse(localStorage.getItem(CAMPAGNE_STOCKAGE)) || {}; } catch (_) { return {}; }
      }

      function campagneNoterVictoire(id, manches) {
        const p = campagneProgres();
        p[id] = Math.min(p[id] || 99, manches);
        try { localStorage.setItem(CAMPAGNE_STOCKAGE, JSON.stringify(p)); } catch (_) { }
      }

      /* ---------- Écrans ---------------------------------------------------- */
      function campagneStyle() {
        if (document.getElementById("campagneStyle")) return;
        const style = document.createElement("style");
        style.id = "campagneStyle";
        style.textContent = `
          .cp-voile{position:fixed;inset:0;z-index:2147483600;display:grid;place-items:center;padding:18px;
            background:radial-gradient(ellipse at 50% 30%,rgba(26,32,70,.86),rgba(5,7,16,.94));font-family:system-ui,sans-serif;color:#f6ecd4}
          .cp-carte{width:min(560px,100%);max-height:92vh;overflow:auto;padding:26px 26px 22px;border-radius:22px;
            background:linear-gradient(180deg,rgba(24,28,52,.96),rgba(12,14,30,.97));border:1px solid rgba(255,216,121,.42);
            box-shadow:0 24px 60px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.06)}
          .cp-kicker{font:700 11px/1 system-ui;letter-spacing:.22em;color:#ffd879;opacity:.9;text-transform:uppercase}
          .cp-titre{margin:8px 0 10px;font:700 30px/1.08 "Cinzel","Georgia",serif;letter-spacing:.02em;color:#fff6df}
          .cp-texte{margin:0 0 18px;font-size:15px;line-height:1.5;color:#e4dccb}
          .cp-liste{display:grid;gap:10px;margin:0 0 18px}
          .cp-chap{display:flex;align-items:center;gap:14px;width:100%;padding:12px 14px;border-radius:14px;cursor:pointer;
            background:rgba(255,255,255,.04);border:1px solid rgba(255,216,121,.18);color:inherit;font:inherit;text-align:left}
          .cp-chap:hover:not(:disabled){background:rgba(255,216,121,.1);border-color:rgba(255,216,121,.55)}
          .cp-chap:disabled{opacity:.42;cursor:default}
          .cp-num{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font:700 15px "Cinzel",Georgia,serif;
            background:rgba(255,216,121,.14);color:#ffd879;border:1px solid rgba(255,216,121,.5)}
          .cp-chap.is-fin .cp-num{background:#ffd879;color:#1b1530}
          .cp-chap b{display:block;font-size:15px;color:#fff6df}
          .cp-chap small{display:block;margin-top:3px;font-size:12.5px;color:#c9bfa9}
          .cp-etat{margin-left:auto;font-size:12px;color:#ffd879;white-space:nowrap}
          .cp-choix{display:flex;gap:8px;margin:0 0 18px;flex-wrap:wrap}
          .cp-choix button{flex:1;min-width:140px;padding:10px 12px;border-radius:12px;cursor:pointer;font:600 13px system-ui;
            background:rgba(255,255,255,.04);color:#e4dccb;border:1px solid rgba(255,216,121,.22)}
          .cp-choix button[aria-pressed="true"]{background:rgba(255,216,121,.16);color:#fff6df;border-color:#ffd879}
          .cp-actions{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}
          .cp-btn{padding:12px 20px;border-radius:999px;cursor:pointer;font:700 13px system-ui;letter-spacing:.08em;text-transform:uppercase;
            background:transparent;color:#e4dccb;border:1px solid rgba(255,216,121,.35)}
          .cp-btn.is-or{background:linear-gradient(180deg,#ffe29a,#e0b552);color:#1b1530;border-color:#ffe29a}
          .cp-regles{display:grid;grid-template-columns:auto 1fr;gap:8px 12px;margin:0 0 20px;font-size:13.5px;color:#d8cfbb}
          .cp-regles i{font-style:normal;color:#ffd879;text-align:center}
          .cp-hud{font:700 13px system-ui;letter-spacing:.04em;color:#ffe9b0;white-space:nowrap}
        `;
        document.head.appendChild(style);
      }

      function campagneFermer() {
        document.getElementById("campagneVoile")?.remove();
      }

      function campagneVoile(contenu) {
        campagneStyle();
        campagneFermer();
        const voile = document.createElement("div");
        voile.id = "campagneVoile";
        voile.className = "cp-voile";
        const carte = document.createElement("div");
        carte.className = "cp-carte";
        carte.innerHTML = contenu;
        voile.appendChild(carte);
        document.body.appendChild(voile);
        return carte;
      }

      let campagneModeJoueurs = "cpu";

      /** Écran des chapitres : l'acte I, dans l'ordre du récit. */
      function campagneOuvrir() {
        const acte = CAMPAGNE_ACTES[0];
        const progres = campagneProgres();
        const lignes = acte.chapitres.map((ch, i) => {
          const ouvert = i === 0 || progres[acte.chapitres[i - 1].id];
          const fait = progres[ch.id];
          return `<button type="button" class="cp-chap${ch.fin ? " is-fin" : ""}" data-chapitre="${ch.id}" ${ouvert ? "" : "disabled"}>
            <span class="cp-num">${ch.fin ? "★" : i + 1}</span>
            <span><b>${ch.titre}</b><small>${ch.gardiens.length} gardiens · répit de ${ch.repit} manche${ch.repit > 1 ? "s" : ""}</small></span>
            <span class="cp-etat">${fait ? `✓ en ${fait} manches` : ouvert ? "" : "🔒"}</span>
          </button>`;
        }).join("");
        const carte = campagneVoile(`
          <div class="cp-kicker">Campagne coop · L'Archipel qui s'éteint</div>
          <h2 class="cp-titre">${acte.titre}</h2>
          <p class="cp-texte">${acte.recit}</p>
          <div class="cp-choix" role="group" aria-label="Joueurs">
            <button type="button" data-mode="cpu" aria-pressed="${campagneModeJoueurs === "cpu"}">Seul · avec un CPU coéquipier</button>
            <button type="button" data-mode="duo" aria-pressed="${campagneModeJoueurs === "duo"}">À deux sur cet écran</button>
          </div>
          <div class="cp-liste">${lignes}</div>
          <div class="cp-actions"><button type="button" class="cp-btn" data-action="fermer">Retour</button></div>`);
        carte.addEventListener("click", ev => {
          const mode = ev.target.closest("[data-mode]");
          if (mode) {
            campagneModeJoueurs = mode.dataset.mode;
            carte.querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-pressed", String(b === mode)));
            return;
          }
          const chap = ev.target.closest("[data-chapitre]");
          if (chap && !chap.disabled) { campagneLancer(chap.dataset.chapitre); return; }
          if (ev.target.closest("[data-action='fermer']")) campagneFermer();
        });
      }

      function campagneLancer(id) {
        const champ = (cle, valeur) => {
          const el = document.getElementById(cle);
          if (!el) return;
          el.value = valeur;
        };
        els.playerCount.value = campagneModeJoueurs === "duo" ? "2" : "1";
        renderSetupFields();
        champ("boardSizeSelect", "11");
        champ("startingBoardSelect", "classic");
        champ("turnTimerSelect", "0");
        champ("aiDifficultySelect", "normal");
        campagneFermer();
        campagneDemande = { chapitre: id };
        (document.getElementById("altStartBtn") || els.startBtn).click();
      }

      function campagneEcranIntro() {
        const cp = campagne();
        const trouve = cp && campagneChapitre(cp.chapitre);
        if (!trouve) return;
        const { acte, chapitre, index } = trouve;
        state.inputLocked = true;
        const carte = campagneVoile(`
          <div class="cp-kicker">${acte.titre} · ${chapitre.fin ? "Chapitre de fin" : `Chapitre ${index + 1}`}</div>
          <h2 class="cp-titre">${chapitre.titre}</h2>
          <p class="cp-texte">${chapitre.texte}</p>
          <div class="cp-regles">
            <i>⌂</i><span>Gagné quand <b>tous</b> les gardiens sont sur le Refuge doré.</span>
            <i>☾</i><span>La nuit monte d'une rangée par manche${chapitre.repit > 1 ? `, après ${chapitre.repit} manches de répit` : ""}. Les îles bordées de braise tombent à la prochaine.</span>
            <i>✋</i><span>Un seul gardien perdu, et c'est fini. Vous jouez tous les gardiens, chacun avec ses cartes.</span>
          </div>
          <div class="cp-actions"><button type="button" class="cp-btn is-or" data-action="go">Commencer</button></div>`);
        carte.querySelector("[data-action='go']").addEventListener("click", () => {
          campagneFermer();
          if (state && !currentPlayer()?.isAI) state.inputLocked = false;
          renderAll();
        });
      }

      function campagneEcranFin(victoire, cp) {
        const trouve = campagneChapitre(cp.chapitre);
        if (!trouve) return;
        const { acte, chapitre, index } = trouve;
        const suivant = victoire ? acte.chapitres[index + 1] : null;
        const carte = campagneVoile(`
          <div class="cp-kicker">${acte.titre} · ${chapitre.titre}</div>
          <h2 class="cp-titre">${victoire ? (chapitre.fin ? "L'acte est gagné" : "Au Refuge !") : "La nuit vous a rattrapés"}</h2>
          <p class="cp-texte">${victoire
            ? `Tous les gardiens ont atteint le Refuge en ${state.round} manches.${chapitre.fin ? " La suite de la campagne arrive : Balises, Siège, puis la Nuit tout autour." : ""}`
            : "Un gardien est tombé. On recommence le chapitre : la nuit, elle, ne change pas."}</p>
          <div class="cp-actions">
            <button type="button" class="cp-btn" data-action="chapitres">Chapitres</button>
            <button type="button" class="cp-btn${suivant ? "" : " is-or"}" data-action="rejouer">${victoire ? "Rejouer" : "Recommencer"}</button>
            ${suivant ? `<button type="button" class="cp-btn is-or" data-action="suivant">Chapitre suivant</button>` : ""}
          </div>`);
        carte.addEventListener("click", ev => {
          const action = ev.target.closest("[data-action]")?.dataset.action;
          if (action === "rejouer") campagneLancer(chapitre.id);
          else if (action === "suivant") campagneLancer(suivant.id);
          else if (action === "chapitres") campagneOuvrir();
        });
      }

      window.ILYOS_CAMPAGNE = {
        ouvrir: () => campagneOuvrir(),
        lancer: (id, mode = "cpu") => { campagneModeJoueurs = mode; campagneLancer(id); },
        etat: () => {
          const cp = campagne();
          return cp ? { ...cp, gardiens: campagneGardiens().map(g => ({ r: g.r, c: g.c, refuge: campagneSurRefuge(g) })), winner: state.winner } : null;
        },
        chapitres: () => CAMPAGNE_ACTES.flatMap(a => a.chapitres.map(ch => ch.id)),
        /* Banc : tous les sièges au CPU, pour vérifier qu'un chapitre se
           gagne sans aide. */
        toutCPU: () => {
          if (!campagne()) return false;
          state.players.forEach(p => { p.isAI = true; p.aiDifficulty ||= "normal"; });
          campagneFermer();
          const token = ++aiRunToken;
          setTimeout(() => runAITurn(token), 50);
          return true;
        }
      };

      if (/[?&]campagne\b/.test(location.search)) {
        setTimeout(() => campagneOuvrir(), 900);
      }

