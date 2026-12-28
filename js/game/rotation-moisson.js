      /* =====================================================================
         MODE ROTATION — but MOISSON (maquette du 24/12, règles du doc
         « Deckbuilding dans Ilyos — propositions », section Moisson).

         — Chaque île posée fait apparaître un CRISTAL sur sa case libre la
           plus éloignée des villages de celui qui la pose (jamais sous un
           gardien) : construire nourrit aussi l'adversaire. Un premier cristal attend au sanctuaire.
         — Un gardien qui s'arrête sur un cristal le ramasse (un seul à la
           fois ; un porteur ne s'arrête pas sur un autre cristal).
         — Il le rapporte sur une des 3 cases d'un de ses villages : +1,
           aussitôt. 5 cristaux pour gagner.
         — Un porteur poussé LÂCHE son cristal sur la case où il a été
           frappé (même s'il tombe) : le premier gardien qui s'y tient le
           reprend.
         — Pose classique, pas de couronnes. Fin de secours : plus de place
           pour poser, ou 14 manches. Le plus de cristaux gagne ; égalité :
           match nul.

         `state.rotation.cristaux` : [{ id, r, c, porteur }] (porteur = id
         du gardien, ou null au sol). Toujours REMPLACÉ, jamais modifié en
         place : un clone de simulation partage state.rotation, et le
         planner rejoue ramassages, poussées et poses comme la partie.
         Le score est `player.score` (copié dans chaque clone).
         ===================================================================== */
      const MOISSON_CIBLE = 5;
      const MOISSON_MANCHES = 14;

      function butMoisson(source = state) {
        return source?.rotation?.but === "moisson";
      }

      function moissonCristaux(source = state) {
        return source?.rotation?.cristaux || [];
      }

      function moissonEcrire(cristaux, extra = {}) {
        state.rotation = { ...state.rotation, cristaux, ...extra };
      }

      /* Appelé par rotationInstaller (rotation.js). */
      function moissonInstaller() {
        Object.assign(state.rotation, { cible: MOISSON_CIBLE, manches: MOISSON_MANCHES, cristaux: [], prochainCristal: 1 });
        state.rules = { ...(state.rules || {}), disableSecondCrown: true };
        rotationRangerCouronnes();
        if (isLand(CENTER.r, CENTER.c)) {
          state.rotation.cristaux = [{ id: 1, r: CENTER.r, c: CENTER.c, porteur: null }];
          state.rotation.prochainCristal = 2;
        }
      }

      function moissonGardiens(source = state) {
        return (source.characters || []).filter(g => !g.creature && !estNeutre(g) && source.players[g.player]);
      }

      function moissonJoueurDe(g) {
        return state.players[proprietaireGardien(g)] || state.players[g.player];
      }

      function moissonCasesVillages(joueur) {
        return villagesForPlayer(joueur).flatMap(v => cornerCrownCellsForVillage(v));
      }

      function moissonDistance(joueur, r, c) {
        const cases = moissonCasesVillages(joueur);
        if (!cases.length) return 40;
        let best = Infinity;
        cases.forEach(([vr, vc]) => { best = Math.min(best, Math.abs(vr - r) + Math.abs(vc - c)); });
        return best;
      }

      function moissonPorte(charId, source = state) {
        return moissonCristaux(source).find(x => x.porteur === charId) || null;
      }

      function moissonAuSol(r, c) {
        return moissonCristaux().find(x => x.porteur === null && x.r === r && x.c === c) || null;
      }

      function moissonVictoire(gagnant) {
        state.winner = gagnant.id;
        if (ilyosSimulationActive) return;
        stopTurnTimer();
        playVictoryCelebration(gagnant.id);
        setTimeout(() => showVictory(gagnant, `${gagnant.name} a rapporté ${gagnant.score || 0} cristaux à ses villages.`), 1500);
      }

      /* Après chaque coup : porteurs disparus, livraisons, ramassages. */
      function moissonResoudre() {
        if (!butMoisson() || (state.winner !== null && state.winner !== undefined)) return;
        const avant = moissonCristaux();
        const gardiens = moissonGardiens();
        const parId = new Map(gardiens.map(g => [g.id, g]));
        const parCase = new Map(gardiens.map(g => [`${g.r},${g.c}`, g]));
        let change = false;
        const livres = [];
        let liste = avant.map(x => {
          if (x.porteur === null) return x;
          const g = parId.get(x.porteur);
          // Porteur sorti du jeu sans poussée (rare) : le cristal reste où il était.
          if (!g) { change = true; return { ...x, porteur: null }; }
          const joueur = moissonJoueurDe(g);
          if (joueur && moissonCasesVillages(joueur).some(([vr, vc]) => vr === g.r && vc === g.c)) {
            change = true;
            livres.push({ joueur, g });
            return null;
          }
          return x.r === g.r && x.c === g.c ? x : (change = true, { ...x, r: g.r, c: g.c });
        }).filter(Boolean);
        const porteurs = new Set(liste.filter(x => x.porteur !== null).map(x => x.porteur));
        liste = liste.map(x => {
          if (x.porteur !== null) return x;
          const g = parCase.get(`${x.r},${x.c}`);
          if (!g || porteurs.has(g.id)) return x;
          porteurs.add(g.id);
          change = true;
          if (!ilyosSimulationActive) playSfx("crownTake", { c: x.c });
          return { ...x, porteur: g.id };
        });
        if (change) moissonEcrire(liste);
        livres.forEach(({ joueur, g }) => {
          state.players.forEach(p => { if (memeEquipe(p.id, joueur.id)) p.score = (p.score || 0) + 1; });
          if (!ilyosSimulationActive) {
            triggerScoreAnimation(joueur.id);
            animateCellPulse?.(g.r, g.c, "crown-burst");
            showToast(`${joueur.name} rapporte un cristal : ${joueur.score}/${state.rotation.cible || MOISSON_CIBLE}.`);
          }
        });
        const cible = state.rotation.cible || MOISSON_CIBLE;
        const gagnant = livres.map(l => l.joueur).find(j => (j.score || 0) >= cible);
        if (gagnant && state.winner === null) moissonVictoire(gagnant);
      }

      /* Noyaux : déplacement, pose, magie (avec les cristaux portés par
         l'île), poussée (avec le cristal lâché). */
      const moissonMoveBase = applyMoveCore;
      applyMoveCore = function applyMoveCoreMoisson() {
        const resultat = moissonMoveBase.apply(this, arguments);
        if (resultat && butMoisson()) moissonResoudre();
        return resultat;
      };

      const moissonPushBase = applyPushCore;
      applyPushCore = function applyPushCoreMoisson() {
        if (!butMoisson()) return moissonPushBase.apply(this, arguments);
        const portes = moissonCristaux().filter(x => x.porteur !== null).map(x => {
          const g = characterById(x.porteur);
          return g ? { id: x.id, porteur: x.porteur, r: g.r, c: g.c } : null;
        }).filter(Boolean);
        const resultat = moissonPushBase.apply(this, arguments);
        if (resultat) {
          // Un porteur frappé lâche son cristal là où il se tenait.
          const lache = new Map();
          portes.forEach(p => {
            const g = characterById(p.porteur);
            if (!g || g.r !== p.r || g.c !== p.c) lache.set(p.id, p);
          });
          if (lache.size) {
            moissonEcrire(moissonCristaux().map(x => {
              const p = lache.get(x.id);
              return p ? { ...x, porteur: null, r: p.r, c: p.c } : x;
            }));
            if (!ilyosSimulationActive) setTimeout(() => showToast(lache.size > 1 ? "Les porteurs lâchent leurs cristaux !" : "Le porteur lâche son cristal !"), 500);
          }
          moissonResoudre();
        }
        return resultat;
      };

      const moissonMagieBase = applyMagicRotationCore;
      applyMagicRotationCore = function applyMagicRotationCoreMoisson(islandId, rotation) {
        const actif = butMoisson() && rotation?.valid;
        const ile = actif ? state.islands.find(is => is.id === islandId) : null;
        const suivants = ile ? moissonCristaux().map(x => {
          if (x.porteur !== null) return null;
          const i = ile.cells.findIndex(([r, c]) => r === x.r && c === x.c);
          return i >= 0 && rotation.absCells[i] ? { id: x.id, vers: rotation.absCells[i] } : null;
        }).filter(Boolean) : [];
        const resultat = moissonMagieBase.apply(this, arguments);
        if (resultat && actif) {
          if (suivants.length) {
            const parId = new Map(suivants.map(s => [s.id, s.vers]));
            moissonEcrire(moissonCristaux().map(x => (parId.has(x.id) ? { ...x, r: parId.get(x.id)[0], c: parId.get(x.id)[1] } : x)));
          }
          moissonResoudre();
        }
        return resultat;
      };

      const moissonPoseBase = applyIslandPlacementCore;
      applyIslandPlacementCore = function applyIslandPlacementCoreMoisson(shapeKey, cells, ownerId) {
        const resultat = moissonPoseBase.apply(this, arguments);
        if (!resultat || !butMoisson()) return resultat;
        const ile = state.islands.find(is => is.id === resultat.ileId);
        const poseur = state.players[ownerId];
        if (ile && poseur) {
          const prises = new Set(moissonCristaux().map(x => `${x.r},${x.c}`));
          /* Jamais sous un gardien : sans quoi le gardien né de la pose
             l'empochait aussitôt et l'île ne nourrissait plus personne. */
          const libres = ile.cells.filter(([r, c]) => !prises.has(`${r},${c}`) && !characterAt(r, c));
          libres.sort((a, b) => moissonDistance(poseur, b[0], b[1]) - moissonDistance(poseur, a[0], a[1]));
          const choisie = libres[0];
          if (choisie) {
            const id = state.rotation.prochainCristal || 1;
            moissonEcrire([...moissonCristaux(), { id, r: choisie[0], c: choisie[1], porteur: null }], { prochainCristal: id + 1 });
            resultat.cristal = [choisie[0], choisie[1]];
          }
        }
        moissonResoudre();
        return resultat;
      };

      /* Un porteur ne s'arrête pas sur un autre cristal (il le traverse). */
      const moissonBloqueBase = porteurBloqueParCouronne;
      porteurBloqueParCouronne = function porteurBloqueParCouronneMoisson(char, r, c) {
        return moissonBloqueBase(char, r, c)
          || (butMoisson() && !!char && !char.creature && !!moissonPorte(char.id) && !!moissonAuSol(r, c));
      };
      const moissonPorteeBase = movementRange;
      movementRange = function movementRangeMoisson(char, maxCost) {
        const portee = moissonPorteeBase(char, maxCost);
        if (butMoisson() && char && moissonPorte(char.id)) {
          moissonCristaux().forEach(x => { if (x.porteur === null) portee.delete(key(x.r, x.c)); });
        }
        return portee;
      };

      /* ---------- Fin de secours ------------------------------------------ */
      function moissonVainqueurSecours() {
        const joueurs = gardiensPartages() ? state.players.slice(0, 2) : state.players;
        const best = Math.max(...joueurs.map(j => j.score || 0));
        const tete = joueurs.filter(j => (j.score || 0) === best);
        return tete.length === 1 ? tete[0].id : null;
      }

      function moissonFinSecours(cause) {
        if (ilyosSimulationActive) return;
        stopTurnTimer();
        const scores = state.players.map(p => `${p.name} ${p.score || 0}`).join(" · ");
        if (state.winner === MATCH_NUL) { setTimeout(() => showEgalite(scores, `${cause} : autant de cristaux rapportés des deux côtés.`), 900); return; }
        const gagnant = state.players[state.winner];
        if (!gagnant) return;
        playVictoryCelebration(gagnant.id);
        setTimeout(() => showVictory(gagnant, `${cause} : ${gagnant.name} a rapporté le plus de cristaux (${scores}).`), 1500);
      }

      const moissonScoreDebutBase = scoreCrownsAtTurnStart;
      scoreCrownsAtTurnStart = function scoreCrownsAtTurnStartMoisson(player, options = {}) {
        if (!butMoisson()) return moissonScoreDebutBase(player, options);
        if (options.immediat || state.winner !== null) return 0;
        if ((state.round || 1) > (state.rotation.manches || MOISSON_MANCHES)) {
          const v = moissonVainqueurSecours();
          state.winner = v === null ? MATCH_NUL : v;
          moissonFinSecours(`${state.rotation.manches || MOISSON_MANCHES} manches jouées`);
        }
        return 0;
      };

      const moissonVainqueurBase = vainqueurAuxCouronnes;
      vainqueurAuxCouronnes = function vainqueurAuxCouronnesMoisson() {
        return butMoisson() ? moissonVainqueurSecours() : moissonVainqueurBase();
      };
      const moissonPleinBase = terminerPartiePlateauPlein;
      terminerPartiePlateauPlein = function terminerPartiePlateauPleinMoisson() {
        if (!butMoisson()) return moissonPleinBase();
        moissonFinSecours(plateauSansPlace() ? "Plus aucune île ne peut être posée" : `${currentPlayer()?.name || "Un joueur"} ne peut plus poser d’île`);
      };

      /* HUD : un cristal à la couleur du camp, puis le compte sur 5. */
      const moissonScoreHudBase = rotationScoreHud;
      rotationScoreHud = function rotationScoreHudMoisson(joueur) {
        if (!butMoisson() || !joueur) return moissonScoreHudBase(joueur);
        const couleur = joueur.color || PLAYER_COLORS[joueur.id] || "#e8c98a";
        const porte = moissonGardiens().some(g => memeEquipe(g.player, joueur.id) && moissonPorte(g.id));
        return `<span class="hud-v2-balises-score hud-v2-moisson-score" title="Cristaux rapportés${porte ? " · un cristal en route" : ""}">`
          + `<span class="hud-v2-moisson-icone${porte ? " porte" : ""}" aria-hidden="true" style="--camp:${couleur}"></span>`
          + `<b>${joueur.score || 0}</b><small>/${state.rotation.cible || MOISSON_CIBLE}</small></span>`;
      };

      const moissonBeginTurnBase = beginTurn;
      beginTurn = function beginTurnMoisson() {
        const resultat = moissonBeginTurnBase();
        if (!butMoisson() || ilyosSimulationActive || state.winner !== null) return resultat;
        const manches = state.rotation.manches || MOISSON_MANCHES;
        if (state.turn === 1 && !state.rotation.annonce) {
          state.rotation.annonce = true;
          syncKayKitScene?.();
          setTimeout(() => showToast(`Rotation · Moisson : chaque île posée fait naître un cristal, le plus loin possible de tes villages. Rapporte ${state.rotation.cible || MOISSON_CIBLE} cristaux chez toi.`), 1400);
        } else if (state.round === manches && debutDeManche() && !state.rotation.derniereManche) {
          state.rotation.derniereManche = true;
          setTimeout(() => showToast("Dernière manche : le plus de cristaux l’emporte."), 1200);
        }
        return resultat;
      };

      /* ---------- IA ------------------------------------------------------- */
      /* Évaluation provisoire de la maquette : cristaux rapportés, porteurs
         et leur chemin du retour, course aux cristaux au sol, gardiens en
         jeu et exposés. À régler au banc si le mode est retenu. */
      const MOISSON_POIDS = { point: 4000, porteur: 1500, retour: 140, course: 110, gardien: 220, expose: 380, cible: 220, carte: 130 };

      function moissonEvaluer(playerId) {
        const moi = state.players[playerId];
        if (!moi) return 0;
        if (state.winner !== null && state.winner !== undefined) {
          if (state.winner === MATCH_NUL) return 0;
          return memeEquipe(state.winner, playerId) ? 1e7 : -1e7;
        }
        const adverse = state.players.find(j => !memeEquipe(j.id, playerId));
        let valeur = ((moi.score || 0) - (adverse?.score || 0)) * MOISSON_POIDS.point;
        const gardiens = moissonGardiens();
        const miens = gardiens.filter(g => memeEquipe(g.player, playerId));
        const siens = gardiens.filter(g => !memeEquipe(g.player, playerId));
        const cristaux = moissonCristaux();
        const porteurs = new Set(cristaux.filter(x => x.porteur !== null).map(x => x.porteur));
        cristaux.forEach(x => {
          if (x.porteur !== null) {
            const g = characterById(x.porteur);
            if (!g) return;
            const mien = memeEquipe(g.player, playerId);
            const camp = mien ? moi : adverse;
            const v = MOISSON_POIDS.porteur - MOISSON_POIDS.retour * moissonDistance(camp, g.r, g.c);
            valeur += mien ? v : -v;
            return;
          }
          // Course : qui a le gardien libre le plus proche de ce cristal.
          const plusPres = liste => Math.min(12, ...liste.filter(g => !porteurs.has(g.id)).map(g => Math.abs(g.r - x.r) + Math.abs(g.c - x.c)));
          valeur += (plusPres(siens) - plusPres(miens)) * MOISSON_POIDS.course;
        });
        valeur += (miens.length - siens.length) * MOISSON_POIDS.gardien;
        avecGrilleTerre(() => {
          miens.forEach(g => { valeur -= plannerGraviteExpulsion(playerId, g.r, g.c, true) * MOISSON_POIDS.expose * (porteurs.has(g.id) ? 2 : 1); });
          if (adverse) siens.forEach(g => { valeur += plannerGraviteExpulsion(adverse.id, g.r, g.c, true) * MOISSON_POIDS.cible * (porteurs.has(g.id) ? 2 : 1); });
        });
        valeur += plannerTotalConservable(playerId) * MOISSON_POIDS.carte;
        if (plannerTraceEval) plannerTraceEval.push({ terme: "moisson", montant: valeur, note: null });
        return valeur;
      }

      /* Coups proposés : aller ramasser, rapporter, et se poster à côté
         d'un porteur adverse pour lui faire lâcher son cristal. */
      const moissonIntentionsBase = plannerIntentionsGardien;
      plannerIntentionsGardien = function plannerIntentionsGardienMoisson(playerId, gardien) {
        const intentions = moissonIntentionsBase(playerId, gardien);
        if (!butMoisson()) return intentions;
        const cristaux = moissonCristaux();
        if (moissonPorte(gardien.id)) {
          const joueur = moissonJoueurDe(gardien) || state.players[playerId];
          const cases = moissonCasesVillages(joueur).filter(([r, c]) => isLand(r, c));
          if (cases.length) intentions.push({ but: "livraison", cibles: cases });
        } else {
          const libres = cristaux.filter(x => x.porteur === null).map(x => [x.r, x.c]);
          if (libres.length) intentions.push({ but: "cristal", cibles: libres });
        }
        const abordages = [];
        cristaux.forEach(x => {
          const g = x.porteur !== null ? characterById(x.porteur) : null;
          if (!g || memeEquipe(g.player, playerId)) return;
          orthogonalNeighbors(g.r, g.c).filter(([r, c]) => isLand(r, c)).forEach(cell => abordages.push(cell));
        });
        if (abordages.length) intentions.push({ but: "abordage", cibles: abordages });
        return intentions;
      };

      /* Poussées d'un porteur adverse : toujours proposées au planner. */
      const moissonCandidatsPushBase = plannerCandidatsPush;
      plannerCandidatsPush = function plannerCandidatsPushMoisson(playerId) {
        const options = moissonCandidatsPushBase(playerId);
        if (!butMoisson()) return options;
        const budget = availableActionCount("PUSH", state.players[playerId]);
        const vues = new Set(options.map(o => `${o.pusherId}:${o.r},${o.c}:${o.force}`));
        const ajouts = [];
        moissonCristaux().forEach(x => {
          const cible = x.porteur !== null ? characterById(x.porteur) : null;
          if (!cible || memeEquipe(cible.player, playerId)) return;
          plannerGardiensDe(playerId).forEach(g => {
            if (Math.abs(g.r - cible.r) + Math.abs(g.c - cible.c) !== 1) return;
            const dr = cible.r - g.r, dc = cible.c - g.c;
            for (let force = 1; force <= budget; force++) {
              const cle = `${g.id}:${cible.r},${cible.c}:${force}`;
              if (vues.has(cle)) continue;
              const plan = resoudrePousseeBloc(cible.r, cible.c, dr, dc, force);
              if (!plan) continue;
              ajouts.push({ type: "PUSH", pusherId: g.id, r: cible.r, c: cible.c, force, indice: 80 - force + (plan.chutes ? 90 : 0), ejection: !!plan.chutes });
            }
          });
        });
        return ajouts.length ? [...ajouts, ...options] : options;
      };

      const moissonEvaluerEtatBase = evaluerEtatStrategique;
      evaluerEtatStrategique = function evaluerEtatStrategiqueMoisson(playerId) {
        return butMoisson() ? moissonEvaluer(playerId) : moissonEvaluerEtatBase(playerId);
      };

      const moissonAiConfigBase = aiConfig;
      aiConfig = function aiConfigMoisson() {
        const cfg = moissonAiConfigBase();
        return butMoisson() && !cfg.globalPlanning ? { ...cfg, globalPlanning: true } : cfg;
      };

      /* ---------- Rendu 3D ------------------------------------------------- */
      /* Un cristal : deux pointes violettes (octaèdre étiré) sur un petit
         socle sombre, posé au sol ; porté, il flotte au-dessus de la tête du
         gardien, comme une couronne. Matériaux de base, rien qui tourne. */
      const MOISSON_TEINTE = 0x9a63ff;
      function moissonConstruireCristal(porte) {
        const groupe = new THREE.Group();
        groupe.name = porte ? "moisson-cristal-porte" : "moisson-cristal";
        const vive = new THREE.MeshStandardMaterial({ color: MOISSON_TEINTE, emissive: 0x3a1680, emissiveIntensity: .45, roughness: .3, metalness: .1, flatShading: true });
        const pale = new THREE.MeshBasicMaterial({ color: 0xf2e8ff, toneMapped: false });
        vive.userData = pale.userData = { ilyosTransient: true };
        const pointe = new THREE.Mesh(kaykitGeometry("moisson-pointe", () => new THREE.OctahedronGeometry(.13, 0)), vive);
        pointe.scale.set(1, 1.9, 1);
        pointe.position.y = .25;
        const eclat = new THREE.Mesh(kaykitGeometry("moisson-eclat", () => new THREE.OctahedronGeometry(.07, 0)), vive);
        eclat.scale.set(1, 1.7, 1);
        eclat.position.set(.13, .14, .06);
        eclat.rotation.z = -.5;
        const coeur = new THREE.Mesh(kaykitGeometry("moisson-coeur", () => new THREE.OctahedronGeometry(.045, 0)), pale);
        coeur.scale.set(1, 2.2, 1);
        coeur.position.y = .25;
        groupe.add(pointe, eclat, coeur);
        if (!porte) {
          const socle = new THREE.Mesh(kaykitGeometry("moisson-socle", () => new THREE.CylinderGeometry(.17, .2, .05, 10)),
            new THREE.MeshStandardMaterial({ color: 0x2a2140, roughness: .9, metalness: 0 }));
          socle.material.userData = { ilyosTransient: true };
          socle.position.y = .025;
          groupe.add(socle);
        } else {
          groupe.position.y = 1.0;
          groupe.scale.setScalar(1.15);
        }
        groupe.traverse(o => { o.raycast = () => {}; });
        return groupe;
      }

      function moissonSync3D() {
        if (!kaykit3D?.dynamicGroup || !kaykit3D.characterVisuals) return;
        const actif = butMoisson() && !state.draft;
        const cristaux = actif ? moissonCristaux() : [];
        const portes = new Set(cristaux.filter(x => x.porteur !== null).map(x => String(x.porteur)));
        // Cristaux portés : un enfant du visuel du gardien.
        kaykit3D.characterVisuals.forEach((visual, id) => {
          const voulu = portes.has(String(id));
          const actuel = visual.moissonCristal;
          if (voulu && (!actuel || actuel.parent !== visual.wrapper)) {
            const nouveau = moissonConstruireCristal(true);
            visual.wrapper.add(nouveau);
            visual.moissonCristal = nouveau;
          } else if (!voulu && actuel) {
            disposeKayKitObjects([actuel]);
            visual.moissonCristal = null;
          }
        });
        // Cristaux au sol : un groupe refait seulement quand ils changent.
        const sol = cristaux.filter(x => x.porteur === null);
        const cle = sol.map(x => `${x.id}@${x.r},${x.c}:${isLand(x.r, x.c) ? kaykitCellSurfaceY(x.r, x.c).toFixed(2) : "v"}`).join(";");
        const groupeActuel = kaykit3D.moissonSol;
        if (groupeActuel && groupeActuel.parent && groupeActuel.userData.cle === cle) return;
        if (groupeActuel) { disposeKayKitObjects([groupeActuel]); kaykit3D.moissonSol = null; }
        if (!sol.length) return;
        const groupe = new THREE.Group();
        groupe.name = "moisson-sol";
        groupe.userData.cle = cle;
        sol.forEach(x => {
          const y = isLand(x.r, x.c) ? kaykitCellSurfaceY(x.r, x.c) : KAYKIT_LEVELS.islandTop;
          const p = kaykitCellPosition(x.r, x.c, y);
          const cristal = moissonConstruireCristal(false);
          cristal.position.set(p.x, p.y, p.z);
          groupe.add(cristal);
        });
        kaykit3D.dynamicGroup.add(groupe);
        kaykit3D.moissonSol = groupe;
      }

      const moissonSyncSceneBase = syncKayKitScene;
      syncKayKitScene = function syncKayKitSceneMoisson() {
        moissonSyncSceneBase();
        try {
          moissonSync3D();
        } catch (erreur) {
          console.warn("[ILYOS] moisson 3D", erreur);
        }
      };

      window.ILYOS_MOISSON = {
        cristaux: () => (butMoisson() ? moissonCristaux().map(x => ({ ...x })) : null),
        scores: () => (butMoisson() ? state.players.map(p => p.score || 0) : null),
        /* Banc : poser un cristal au sol. */
        poser(r, c) {
          if (!butMoisson()) return null;
          const id = state.rotation.prochainCristal || 1;
          moissonEcrire([...moissonCristaux(), { id, r, c, porteur: null }], { prochainCristal: id + 1 });
          moissonResoudre();
          renderAll(); syncKayKitScene?.();
          return id;
        },
        manches(n) {
          if (!butMoisson()) return null;
          state.rotation.manches = Math.max(1, Number(n) || MOISSON_MANCHES);
          return state.rotation.manches;
        },
        evaluer: playerId => (butMoisson() ? Math.round(moissonEvaluer(playerId)) : null)
      };
