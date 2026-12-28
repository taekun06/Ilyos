 function replay() {
        els.victoryModal.classList.add("hidden");
        els.victoryModal.classList.remove("victory-visible");
        if (state?.onlineMode) {
          clearOnlineSession();
          resetToSetup();
          els.playerCount.value = "online";
          renderSetupFields();
          return;
        }
        const precedente = state && !state.tutorial && !state.puzzle ? state : null;
        if (precedente) restaurerReglagesPartie(precedente);
        rotationRedemanderDerniere();
        startGame();
        if (precedente) reprendreMiseEnPlace(precedente);
      }

      /* Duel symétrique et Personnalisé : la partie s'ouvre sur le choix du
         terrain. « Rejouer » le passe et reprend le choix de la partie qui
         s'achève — même setup, mêmes options (les champs de l'écran de choix
         gardent leurs valeurs, et le terrain du Personnalisé vit dans
         MENU_DUEL). */
      function reprendreMiseEnPlace(partie) {
        if (!state || state.onlineMode || !state.setupSelectionPending) return;
        if (state.startingBoardMode === "symmetric") {
          const id = partie.startingBoardPreset;
          if (!id || !SYMMETRIC_DUEL_SETUPS[id] || !els.symmetricSetupSelect) return;
          if (![...els.symmetricSetupSelect.options].some(option => option.value === id)) return;
          els.symmetricSetupSelect.value = id;
        } else if (state.startingBoardMode !== "custom") {
          return;
        }
        confirmSymmetricSetup();
      }

      /* « Rejouer » relance la MÊME partie : mêmes joueurs, même difficulté,
         même plateau, même minuteur. startGame relit l'ancien écran de
         réglages, dont renderSetupFields recrée les listes à leurs valeurs
         par défaut ; lancée depuis le nouveau menu, la partie laissait donc
         ces listes à « Normal », 11×11, plateau classique. Mesuré : une
         partie Expert suivie de « Rejouer » repartait contre l'IA NORMALE —
         et, n'étant plus contre l'Expert, n'entrait pas au journal des
         défaites. On recopie donc les réglages de la partie qui s'achève. */
      function restaurerReglagesPartie(partie) {
        const humains = (partie.players || []).filter(j => !j.isAI);
        const joueurs = partie.players || [];
        const mode = partie.soloMode ? "1" : String(joueurs.length === 4 ? 4 : humains.length);
        if (String(els.playerCount.value) !== mode
          && [...els.playerCount.options].some(option => option.value === mode)) {
          els.playerCount.value = mode;
          renderSetupFields();
        }
        const fixer = (id, valeur) => {
          const liste = document.getElementById(id);
          if (!liste || valeur === null || valeur === undefined) return;
          const voulu = String(valeur);
          if ([...liste.options].some(option => option.value === voulu)) liste.value = voulu;
        };
        if (partie.soloMode || joueurs.some(j => j.isAI)) fixer("aiDifficultySelect", partie.aiDifficulty);
        if (joueurs.length === 4) {
          const ia = joueurs.map((j, i) => j.isAI ? i : null).filter(i => i !== null).join("");
          fixer("teamSeatsSelect", ({ "13": "ai24", "123": "ai234" })[ia] || "none");
          fixer("teamVillagesSelect", (joueurs[2]?.villages || []).length > 1 ? (partie.tourEquipe ? "teamSimul" : "team") : "solo");
        }
        fixer("boardSizeSelect", GRID);
        fixer("startingBoardSelect", partie.startingBoardMode);
        fixer("turnTimerSelect", partie.turnDurationSeconds || 0);
        [...els.playersForm.querySelectorAll(".player-name")].forEach((champ, i) => {
          const joueur = joueurs.length === 4 ? joueurs[i] : humains[i];
          if (joueur && joueur.name && !joueur.isAI) champ.value = joueur.name;
        });
      }

      applyVisualMode("alternative");

      els.playerCount.addEventListener("change", renderSetupFields);
      els.symmetricSetupSelect?.addEventListener("change", () => {
        renderSymmetricSetupPreview(els.symmetricSetupSelect.value);
      });
      els.randomSymmetricSetupBtn?.addEventListener("click", chooseRandomSymmetricSetup);
      els.confirmSymmetricSetupBtn?.addEventListener("click", confirmSymmetricSetup);
      [els.customDeckMoveSelect, els.customDeckPushSelect, els.customDeckMagicSelect, els.customDrawCountSelect]
        .forEach(champ => champ?.addEventListener("change", majResumePaquetPersonnalise));


      function collectIlyosDiagnosticReport() {
        const canvas = kaykit3D?.canvas;
        const board = els.boardWrap;
        const game = els.gameScreen;
        const rectOf = node => node?.getBoundingClientRect?.() || null;
        const canvasRect = rectOf(canvas);
        const boardRect = rectOf(board);
        const topbarRect = rectOf(game?.querySelector?.('.topbar'));
        const visible = node => {
          if (!node) return false;
          const r = node.getBoundingClientRect();
          const style = getComputedStyle(node);
          return style.display !== 'none' && style.visibility !== 'hidden' && r.width > 1 && r.height > 1;
        };
        const intersects = (a, b) => !!(a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top);
        const candidates = [...new Set(document.querySelectorAll('.topbar,.banner-panel,.kaykit-controls,.kaykit-status'))].filter(visible);
        const overlaps = [];
        for (let i = 0; i < candidates.length; i++) for (let j = i + 1; j < candidates.length; j++) {
          const a = candidates[i], b = candidates[j], ar = rectOf(a), br = rectOf(b);
          const overlapW = Math.max(0, Math.min(ar.right, br.right) - Math.max(ar.left, br.left));
          const overlapH = Math.max(0, Math.min(ar.bottom, br.bottom) - Math.max(ar.top, br.top));
          const meaningful = overlapW * overlapH > 180;
          if (meaningful && intersects(ar, br) && !a.contains(b) && !b.contains(a)) overlaps.push(`${a.className} ↔ ${b.className}`);
        }
        const outside = candidates.filter(node => {
          const r = rectOf(node); return r.left < -2 || r.top < -2 || r.right > innerWidth + 2 || r.bottom > innerHeight + 2;
        }).map(node => String(node.className));
        return {
          build: window.ILYOS_BUILD || 'inconnue',
          url: location.href,
          viewport: `${innerWidth} × ${innerHeight}`,
          preset: state?.startingBoardPreset || null,
          phase: state?.phase || null,
          islands: state?.islands?.length || 0,
          characters: state?.characters?.length || 0,
          canvas: canvasRect ? `${Math.round(canvasRect.width)} × ${Math.round(canvasRect.height)}` : 'absent',
          board: boardRect ? `${Math.round(boardRect.width)} × ${Math.round(boardRect.height)}` : 'absent',
          canvasInsideBoard: !!(canvasRect && boardRect && canvasRect.left >= boardRect.left - 2 && canvasRect.right <= boardRect.right + 2 && canvasRect.top >= boardRect.top - 2 && canvasRect.bottom <= boardRect.bottom + 2),
          topbarHeight: topbarRect ? Math.round(topbarRect.height) : 0,
          kaykitLoaded: kaykit3D?.loadedCount || 0,
          kaykitTotal: kaykit3D?.totalAssets || 0,
          failedAssets: [...(kaykit3D?.failedAssets || [])],
          overlaps,
          outside
        };
      }

      function showIlyosDiagnosticPanel() {
        document.querySelector('.ilyos-diagnostic-panel')?.remove();
        const report = collectIlyosDiagnosticReport();
        const panel = document.createElement('aside');
        panel.className = 'ilyos-diagnostic-panel';
        const line = (label, value, status = 'ok') => `<p class="${status}"><strong>${label} :</strong> ${value}</p>`;
        panel.innerHTML = `<h3>Diagnostic ILYOS ${report.build}</h3>` +
          line('Scénario', `${report.preset || '—'} · ${report.phase || '—'}`, report.preset === 'spiral' ? 'ok' : 'bad') +
          line('Plateau', `${report.board} · Canvas ${report.canvas}`, report.canvasInsideBoard ? 'ok' : 'bad') +
          line('KayKit', `${report.kaykitLoaded}/${report.kaykitTotal} modèles`, report.failedAssets.length ? 'warn' : 'ok') +
          line('Chevauchements', report.overlaps.length ? report.overlaps.join('<br>') : 'aucun détecté', report.overlaps.length ? 'warn' : 'ok') +
          line('Hors écran', report.outside.length ? report.outside.join('<br>') : 'aucun', report.outside.length ? 'bad' : 'ok') +
          `<button type="button" data-refresh-diagnostic>Actualiser</button> <button type="button" data-close-diagnostic>Fermer</button>`;
        document.body.appendChild(panel);
        panel.querySelector('[data-refresh-diagnostic]')?.addEventListener('click', showIlyosDiagnosticPanel);
        panel.querySelector('[data-close-diagnostic]')?.addEventListener('click', () => panel.remove());
        window.__ILYOS_DIAGNOSTIC_REPORT = report;
        console.info('[ILYOS DIAGNOSTIC]', report);
        return report;
      }

      function launchIlyosSpiralDiagnostic() {
        document.body.classList.add('ilyos-diagnostic-mode');
        pendingVisualMode = 'alternative';
        els.playerCount.value = '2';
        els.playerCount.dispatchEvent(new Event('change', { bubbles: true }));
        const boardSelect = document.getElementById('startingBoardSelect');
        if (boardSelect) boardSelect.value = 'symmetric';
        const names = [...els.playersForm.querySelectorAll('.player-name')];
        if (names[0]) names[0].value = 'TEST AZUR';
        if (names[1]) names[1].value = 'TEST CORAIL';
        startLocalGame();
        if (els.symmetricSetupSelect) els.symmetricSetupSelect.value = 'spiral';
        renderSymmetricSetupPreview('spiral');
        confirmSymmetricSetup();
        setTimeout(() => {
          resizeKayKit3D();
          scheduleKayKitSync();
          showIlyosDiagnosticPanel();
        }, 900);
        setTimeout(showIlyosDiagnosticPanel, 2600);
      }

      const ILYOS_AUTOPLAY = {
        active: false,
        maxTurns: 16,
        startedTurn: 0,
        logs: [],
        monitor: null
      };

      function ilyosAutoplayLog(message, type = "info") {
        const entry = { time: new Date().toLocaleTimeString(), turn: state?.turn || 0, player: state?.currentPlayer ?? null, message, type };
        ILYOS_AUTOPLAY.logs.push(entry);
        if (ILYOS_AUTOPLAY.logs.length > 120) ILYOS_AUTOPLAY.logs.shift();
        console.info('[ILYOS AUTOPLAY]', entry);
        renderIlyosAutoplayPanel();
      }

      function renderIlyosAutoplayPanel() {
        let panel = document.querySelector('.ilyos-autoplay-panel');
        if (!panel) {
          panel = document.createElement('aside');
          panel.className = 'ilyos-autoplay-panel';
          document.body.appendChild(panel);
        }
        const recent = ILYOS_AUTOPLAY.logs.slice(-8).reverse();
        const player = state?.players?.[state?.currentPlayer];
        panel.innerHTML = `<h3>PARTIE AUTOMATIQUE · ${window.ILYOS_BUILD || 'V64'}</h3>` +
          `<p><strong>État :</strong> ${ILYOS_AUTOPLAY.active ? 'EN COURS' : 'ARRÊTÉE'}</p>` +
          `<p><strong>Tour :</strong> ${state?.turn || '—'} / ${ILYOS_AUTOPLAY.startedTurn + ILYOS_AUTOPLAY.maxTurns} · ${player?.name || '—'}</p>` +
          `<p><strong>Phase :</strong> ${state?.phase || '—'} · Îles ${state?.islands?.length || 0}</p>` +
          `<p><strong>Scores :</strong> ${(state?.players || []).map(p => `${p.name} ${p.score || 0}/3`).join(' · ') || '—'}</p>` +
          `<div class="ilyos-autoplay-log">${recent.map(item => `<div class="${item.type}"><b>T${item.turn}</b> ${item.message}</div>`).join('') || '<div>En attente…</div>'}</div>` +
          `<div class="ilyos-autoplay-actions">` +
          `<button data-autoplay-stop>${ILYOS_AUTOPLAY.active ? 'ARRÊTER' : 'FERMER'}</button> ` +
          `<button data-autoplay-report>AFFICHAGE</button> ` +
          /* La revue s'ouvre d'un clic : l'exiger depuis la console revenait à
             la réserver à qui pense à la taper. */
          `<button data-autoplay-revue>${window.ILYOS_AUTOPSIE?.active?.() ? 'REVUE ✓' : 'REVUE IA'}</button>` +
          `</div>`;
        panel.querySelector('[data-autoplay-stop]')?.addEventListener('click', () => {
          if (ILYOS_AUTOPLAY.active) stopIlyosAutoplay('Arrêt manuel'); else panel.remove();
        });
        panel.querySelector('[data-autoplay-report]')?.addEventListener('click', showIlyosDiagnosticPanel);
        panel.querySelector('[data-autoplay-revue]')?.addEventListener('click', () => {
          const actif = !window.ILYOS_AUTOPSIE?.active?.();
          window.ILYOS_AUTOPSIE?.activer(actif);
          renderIlyosAutoplayPanel();
        });
      }

      function stopIlyosAutoplay(reason = 'Test terminé') {
        ILYOS_AUTOPLAY.active = false;
        clearInterval(ILYOS_AUTOPLAY.monitor);
        ILYOS_AUTOPLAY.monitor = null;
        if (state?.players) state.players.forEach(player => player.isAI = false);
        ilyosAutoplayLog(reason, 'warn');
        renderAll?.();
        renderIlyosAutoplayPanel();
      }

      /* Au-delà de ce délai sans changement de tour, la partie automatique
         est considérée comme figée. Les tours mesurés durent 5 à 9 s, p95
         16 s, maximum observé 26 s : 35 s laisse de la marge tout en
         restant bien sous le seuil de blocage du test de bout en bout. */
      const AUTOPLAY_TOUR_BLOQUE_MS = 35000;

      function startIlyosAutoplay({ maxTurns = 16, difficulty = 'normal' } = {}) {
        if (!state) return false;
        ILYOS_AUTOPLAY.active = true;
        ILYOS_AUTOPLAY.maxTurns = Math.max(2, Number(maxTurns) || 16);
        ILYOS_AUTOPLAY.startedTurn = state.turn || 1;
        ILYOS_AUTOPLAY.logs = [];
        state.aiDifficulty = difficulty;
        state.players.forEach((player, index) => {
          player.isAI = true;
          player.name = index === 0 ? 'BOT AZUR' : 'BOT CORAIL';
        });
        stopTurnTimer();
        startTurnTimer(true);
        ilyosAutoplayLog(`Duel Spirale lancé · difficulté ${difficulty}`, 'ok');
        /* Revue active dès le premier tour : l'activer en cours de partie
           laissait les premiers tours hors du journal, donc impossibles à
           revoir ou corriger. */
        try { window.ILYOS_AUTOPSIE?.activer(true); } catch (erreur) { /* jamais bloquant */ }
        renderAll();

        clearInterval(ILYOS_AUTOPLAY.monitor);
        let lastTurn = state.turn;
        let lastPhase = state.phase;
        let dernierChangement = Date.now();
        ILYOS_AUTOPLAY.forcages = 0;
        ILYOS_AUTOPLAY.monitor = setInterval(() => {
          if (!ILYOS_AUTOPLAY.active || !state) { clearInterval(ILYOS_AUTOPLAY.monitor); return; }
          if (state.winner !== null) {
            const winner = state.players[state.winner];
            stopIlyosAutoplay(`Victoire de ${winner?.name || 'un bot'} en ${state.turn} tours`);
            return;
          }
          if (state.turn !== lastTurn) {
            const previous = state.players[(state.currentPlayer - 1 + state.players.length) % state.players.length];
            ilyosAutoplayLog(`${previous?.name || 'Bot'} a terminé son tour`, 'ok');
            lastTurn = state.turn;
            dernierChangement = Date.now();
          } else if (Date.now() - dernierChangement > AUTOPLAY_TOUR_BLOQUE_MS
            && !(typeof autopsieCorrectionEnCours === "function" && autopsieCorrectionEnCours())) {
            /* Jamais pendant une correction : un humain qui réfléchit et
               clique lentement ressemble trait pour trait à un tour figé.
               Le forçage terminait donc son tour à sa place, effaçait la
               variante en cours de saisie et faisait avancer la partie
               toute seule — la correction enregistrée ne contenait plus
               rien. Le pansement ne doit couvrir que les tours d'IA. */
            /* FORÇAGE DE FIN DE TOUR — uniquement en partie automatique.

               Un tour d'IA peut se figer sans exception ni message : le
               tour ne se termine jamais et la partie s'arrête là. Le
               minuteur retiré aux tours d'IA a supprimé une cause, mais il
               en subsiste au moins une autre, non identifiée à ce jour.

               Ce forçage vit dans le harnais d'autoplay, PAS dans le
               moteur : il ne s'applique donc qu'aux parties IA contre IA,
               jamais à une partie réelle ni aux bancs de puzzles, qui
               n'empruntent pas ce chemin. Une tentative précédente placée
               dans runAITurn faussait le scénario adversarial A7.

               Il est délibérément BRUYANT : chaque déclenchement est
               journalisé et compté, pour qu'on n'oublie pas qu'un défaut
               reste à corriger sous ce pansement. */
            ILYOS_AUTOPLAY.forcages++;
            ilyosAutoplayLog(`Tour ${state.turn} figé depuis ${Math.round((Date.now() - dernierChangement) / 1000)} s — fin de tour forcée`, 'warn');
            console.warn('[ILYOS] tour figé, fin forcée par le harnais autoplay', { tour: state.turn, joueur: state.currentPlayer });
            aiRunToken++;
            state.turnTransitioning = false;
            state.timerExpiring = false;
            state.aiThinking = false;
            state.inputLocked = false;
            dernierChangement = Date.now();
            endTurn(true);
          }
          if (state.phase !== lastPhase) {
            ilyosAutoplayLog(`Phase ${lastPhase || '—'} → ${state.phase}`, 'info');
            lastPhase = state.phase;
          }
          if (state.turn >= ILYOS_AUTOPLAY.startedTurn + ILYOS_AUTOPLAY.maxTurns) {
            stopIlyosAutoplay(`Limite de ${ILYOS_AUTOPLAY.maxTurns} tours atteinte`);
            return;
          }
        }, 300);

        // Le premier tour d'un setup symétrique ne démarrait pas l'IA automatiquement.
        state.aiThinking = true;
        state.inputLocked = true;
        els.gameScreen.classList.add('ai-turn');
        const token = ++aiRunToken;
        setTimeout(() => runAITurn(token), 650);
        return true;
      }

      function launchIlyosSpiralAutoplay() {
        document.body.classList.add('ilyos-diagnostic-mode');
        pendingVisualMode = 'alternative';
        const ensureSetup = () => {
          els.playerCount.value = '2';
          els.playerCount.dispatchEvent(new Event('change', { bubbles: true }));
          const boardSelect = document.getElementById('startingBoardSelect');
          if (boardSelect) boardSelect.value = 'symmetric';
          const names = [...els.playersForm.querySelectorAll('.player-name')];
          if (names[0]) names[0].value = 'BOT AZUR';
          if (names[1]) names[1].value = 'BOT CORAIL';
          startLocalGame();
        };
        ensureSetup();
        let attempts = 0;
        const finishSetup = () => {
          attempts++;
          if (state?.setupSelectionPending && els.symmetricSetupSelect) {
            els.symmetricSetupSelect.value = 'spiral';
            renderSymmetricSetupPreview('spiral');
            confirmSymmetricSetup();
          }
          if (state && !state.setupSelectionPending && state.startingBoardPreset === 'spiral') {
            setTimeout(() => startIlyosAutoplay({ maxTurns: 18, difficulty: 'normal' }), 500);
            setTimeout(showIlyosDiagnosticPanel, 1200);
            return;
          }
          if (attempts < 30) setTimeout(finishSetup, 100);
          else {
            console.error('[ILYOS V74] Échec du lancement automatique', state);
            showToast('Le lancement automatique a échoué. Utilisez Outils de test → Relancer.');
          }
        };
        setTimeout(finishSetup, 80);
      }

      /*
       * IA contre IA : jusqu'ici accessible uniquement depuis la console
       * (window.ILYOS_API.launchConfiguredGame({..., autoplay:true}) ou
       * startIlyosAutoplay() sur une partie déjà lancée). Ce bouton fait la
       * même chose sans passer par la console : plateau classique à 2
       * joueurs (pas de préréglage symétrique à confirmer, donc plus direct
       * que Spirale des vents), les deux joueurs basculés en IA Expert.
       */
      function launchIlyosAIvsAI({ difficulty = 'expert', maxTurns = 40 } = {}) {
        document.body.classList.add('ilyos-diagnostic-mode');
        pendingVisualMode = 'alternative';
        els.playerCount.value = '2';
        els.playerCount.dispatchEvent(new Event('change', { bubbles: true }));
        const boardSelect = document.getElementById('startingBoardSelect');
        if (boardSelect) boardSelect.value = 'classic';
        const difficultySelect = document.getElementById('aiDifficultySelect');
        if (difficultySelect) difficultySelect.value = difficulty;
        const names = [...els.playersForm.querySelectorAll('.player-name')];
        if (names[0]) names[0].value = 'BOT AZUR';
        if (names[1]) names[1].value = 'BOT CORAIL';
        startLocalGame();

        let attempts = 0;
        const finishSetup = () => {
          attempts++;
          if (state && !state.setupSelectionPending) {
            setTimeout(() => startIlyosAutoplay({ maxTurns, difficulty }), 500);
            setTimeout(showIlyosDiagnosticPanel, 1200);
            return;
          }
          if (attempts < 30) setTimeout(finishSetup, 100);
          else {
            console.error('[ILYOS V74] Échec du lancement IA vs IA', state);
            showToast('Le lancement IA vs IA a échoué.');
          }
        };
        setTimeout(finishSetup, 80);
      }

      window.ILYOS_API = {
        launchConfiguredGame({ opponent = "1", board = "spiral", difficulty = "normal", turnTime = 0, boardSize = DEFAULT_BOARD_SIZE, autoplay = false } = {}) {
          try {
            pendingVisualMode = "alternative";
            els.playerCount.value = String(opponent);
            els.playerCount.dispatchEvent(new Event("change", { bubbles: true }));
            const boardSelect = document.getElementById("startingBoardSelect");
            if (boardSelect) boardSelect.value = board === "classic" ? "classic" : "symmetric";
            const boardSizeSelect = document.getElementById("boardSizeSelect");
            if (boardSizeSelect) boardSizeSelect.value = String(normalizeBoardSize(boardSize));
            const difficultySelect = document.getElementById("aiDifficultySelect");
            if (difficultySelect) difficultySelect.value = difficulty;
            // Comme les deux précédents : le changement de mode ci-dessus a
            // reconstruit els.modeOptions, donc le select vient d'être recréé
            // avec sa valeur par défaut — il faut la réappliquer ici.
            const turnTimerSelect = document.getElementById("turnTimerSelect");
            if (turnTimerSelect) turnTimerSelect.value = String(Number(turnTime) > 0 ? Number(turnTime) : 0);
            const names = [...els.playersForm.querySelectorAll(".player-name")];
            if (names[0] && !names[0].value.trim()) names[0].value = "JOUEUR 1";
            if (names[1] && !names[1].value.trim()) names[1].value = "JOUEUR 2";
            startLocalGame();
            if (board !== "classic") {
              let attempts = 0;
              const preset = SYMMETRIC_DUEL_SETUPS[board] ? board : "spiral";
              const finish = () => {
                attempts++;
                if (state?.setupSelectionPending && els.symmetricSetupSelect) {
                  els.symmetricSetupSelect.value = preset;
                  renderSymmetricSetupPreview(preset);
                  confirmSymmetricSetup();
                  if (autoplay) setTimeout(() => startIlyosAutoplay({ maxTurns: 18, difficulty }), 650);
                  return;
                }
                if (state && !state.setupSelectionPending) {
                  if (autoplay) setTimeout(() => startIlyosAutoplay({ maxTurns: 18, difficulty }), 650);
                  return;
                }
                if (attempts < 40) setTimeout(finish, 75);
                else showToast("Impossible de préparer le plateau symétrique.");
              };
              setTimeout(finish, 50);
            } else if (autoplay) {
              setTimeout(() => startIlyosAutoplay({ maxTurns: 18, difficulty }), 650);
            }
            return true;
          } catch (error) {
            console.error("[ILYOS V74] lancement impossible", error);
            showToast("Erreur pendant le lancement de la partie.");
            return false;
          }
        }
      };

      /* ==================================================================
         BANC D'ESSAI STRATÉGIQUE — window.ILYOS_BENCH

         Sert à mesurer la FORCE de l'IA, là où ILYOS_TEST mesure sa survie
         (le smoke test vérifie qu'une partie se termine, pas qu'elle soit
         bien jouée).

         Principe : une position de test est un instantané snapshotState(),
         rechargé par applyStateSnapshot() — exactement le chemin de
         l'annulation. Aucune seconde représentation du plateau n'est
         inventée ici, donc un puzzle ne peut pas diverger des règles.

         Le tour joué est le VRAI runAITurn(), avec ses vraies fonctions de
         décision et d'exécution : ce qui est mesuré est bien l'IA du jeu.
         ================================================================== */

      /* Construit un instantané complet à partir d'une description compacte.
         Les puzzles décrivent ce qui compte (îles, gardiens, couronnes, mains,
         réserve) ; tout le reste reçoit un défaut neutre de début de tour. */
      function benchBuildSnapshot(spec = {}) {
        const taille = spec.boardSize || 11;
        if (GRID !== taille) setBoardSize(taille);

        const attributions = getVillageAssignments(2);
        const joueurs = [0, 1].map(index => {
          const villages = attributions[index].map(v => ({ ...v }));
          const main = (spec.hands?.[index] || []).map((action, i) => ({
            id: `bench-P${index}-C${i}`,
            action,
            used: false
          }));
          const reserveDemandee = [];
          ["MOVE", "PUSH", "MAGIC"].forEach(type => {
            const voulu = Math.min(5, Math.max(0, Number(spec.stash?.[index]?.[type]) || 0));
            for (let i = 0; i < voulu; i++) {
              reserveDemandee.push({
                id: `bench-P${index}-R${type}${i}`,
                action: type, used: false, fromStash: false, fromReserve: true
              });
            }
          });
          /* PIOCHE : la composition publique RESTANTE (13 cartes moins la main
             et la réserve), dans un ordre fixe — jamais un tirage au hasard.
             Une pioche vide voulait dire « cartes inconnues » tant que l'IA
             prêtait une main fixe (3 MOVE, 2 PUSH) à l'adversaire ; avec le
             comptage des cartes (plannerPiocheProchaine), elle veut dire
             « aucune carte au prochain tour », et les menaces qu'un banc
             vérifie disparaissaient. `spec.pioches[index]` (liste d'actions,
             éventuellement vide) fixe la pioche explicitement. */
          const restantes = CARD_BLUEPRINTS.slice();
          [...main, ...reserveDemandee].forEach(carte => {
            const i = restantes.indexOf(carte.action);
            if (i >= 0) restantes.splice(i, 1);
          });
          const pioche = (Array.isArray(spec.pioches?.[index]) ? spec.pioches[index] : restantes)
            .map((action, i) => ({ id: `bench-P${index}-D${i}`, action, used: false }));
          return {
            id: index,
            name: index === 0 ? "BENCH IA" : "BENCH ADVERSAIRE",
            color: PLAYER_COLORS[index],
            icon: PLAYER_ICONS[index],
            // Seul le joueur testé est piloté par l'IA : l'adversaire reste
            // humain pour que la partie s'arrête à la fin du tour mesuré.
            isAI: index === (spec.aiPlayer ?? 0),
            aiDifficulty: index === (spec.aiPlayer ?? 0) ? (spec.difficulty || "expert") : null,
            village: { ...villages[0] },
            villages,
            score: spec.scores?.[index] || 0,
            deck: pioche,
            discard: [],
            hand: main,
            stash: Object.assign({ MOVE: 0, PUSH: 0, MAGIC: 0 }, spec.stash?.[index] || {}),
            /* La réserve du banc est POSÉE, pas migrée.

               `stash` n'est qu'un miroir : la réserve réelle est faite de
               cartes, et la migration qui les fabrique les puise dans la
               pioche — que le banc laisse justement vide pour ne dépendre
               d'aucun tirage. Une réserve demandée par un puzzle restait donc
               silencieusement à zéro, et les scénarios adverses mesuraient un
               adversaire sans moyens. */
            reserveCards: reserveDemandee
          };
        });

        let prochaineIle = 1;
        const iles = (spec.islands || []).map(ile => {
          const cellules = cloneCells(ile.cells);
          return {
            id: prochaineIle++,
            owner: ile.owner ?? 0,
            shapeKey: ile.shapeKey || "square",
            anchor: { r: cellules[0][0], c: cellules[0][1] },
            relCells: cloneCells(cellules.map(([r, c]) => [r - cellules[0][0], c - cellules[0][1]])),
            cells: cellules,
            // fromSetup marque les îles de décor : elles ne consomment pas le
            // stock de formes (voir shapeUsageCountForOwner). Un puzzle qui
            // teste le stock doit donc poser fromSetup: false explicitement.
            fromSetup: ile.fromSetup !== false,
            visualVariant: 0
          };
        });

        let prochainPerso = 1;
        const persos = (spec.characters || []).map(perso => ({
          id: perso.id || `bench-char-${prochainPerso++}`,
          player: perso.player ?? 0,
          r: perso.r,
          c: perso.c
        }));

        const couronne = (index, defaut) => {
          const spec1 = spec.crowns?.[index];
          if (spec1 === null) return { id: `crown-${index + 1}`, r: defaut.r, c: defaut.c, carrierId: null, active: false };
          const c = spec1 || {};
          return {
            id: `crown-${index + 1}`,
            r: c.r ?? defaut.r,
            c: c.c ?? defaut.c,
            carrierId: c.carrierId ?? null,
            active: c.active !== false
          };
        };

        return {
          players: joueurs,
          currentPlayer: spec.aiPlayer ?? 0,
          round: 1,
          turn: spec.turn ?? 3,
          islands: iles,
          characters: persos,
          artifact: couronne(0, CENTER),
          secondArtifact: spec.crowns?.[1] === undefined
            ? { id: "crown-2", r: CENTER.r, c: CENTER.c, carrierId: null, active: false }
            : couronne(1, CENTER),
          couronnesEnAttente: spec.couronnesEnAttente || [],
          phase: "ACTION_SELECT",
          islandPlacedThisTurn: !!spec.islandPlacedThisTurn,
          centerCrownTakenThisTurn: false,
          treasureDropFromId: null,
          crownPickupCell: null,
          selectedIslandShape: null,
          placementCells: null,
          placementOriginIndex: 0,
          hoverAnchor: null,
          pendingSpawnIslandId: null,
          selectedActionCardId: null,
          selectedActionType: null,
          selectedActionCount: 1,
          pushForceChoice: 1,
          crownStealTargetId: null,
          crownPickupArtifactId: null,
          treasureDropArtifactId: null,
          crownTransferTargetIds: [],
          selectedCharId: null,
          selectedIslandId: null,
          selectedMagicPivot: null,
          magicPreviewDirection: 0,
          magicPreviewSteps: 0,
          magicPreviewCells: null,
          magicPreviewValid: false,
          reachable: [],
          nextIslandId: prochaineIle,
          nextCharId: prochainPerso + 100,
          winner: null
        };
      }

      /* Photographie de l'état en termes de RÈGLES, pas de score interne.
         C'est sur cet objet que les puzzles écrivent leurs conditions de
         réussite : « le porteur est sur une case de validation », jamais
         « l'évaluation dépasse 120 ». */
      function benchObserveState(joueurIA) {
        const moi = state.players[joueurIA];
        const adverse = state.players.find(p => p.id !== joueurIA);
        const porteurs = (state.characters || []).map(char => ({
          id: char.id,
          player: char.player,
          r: char.r,
          c: char.c,
          porte: !!artifactCarriedBy(char.id),
          surCaseValidation: isCrownValidationCell(joueurDuGardien(char), char.r, char.c)
        }));

        return {
          tour: state.turn,
          vainqueur: state.winner,
          scores: state.players.map(p => p.score),
          gardiens: porteurs,
          gardiensIA: porteurs.filter(g => g.player === joueurIA),
          gardiensAdverses: porteurs.filter(g => g.player !== joueurIA),
          couronnes: [state.artifact, state.secondArtifact].filter(Boolean).map(a => {
            // Une couronne portée ne met pas à jour ses propres r/c : sa position
            // réelle est celle de son porteur. Sans cette résolution, un puzzle
            // qui teste « la couronne a-t-elle atteint le village » lirait la
            // case de ramassage, pas la case d'arrivée.
            const porteur = a.carrierId ? state.characters.find(ch => ch.id === a.carrierId) : null;
            return {
              id: a.id,
              r: porteur ? porteur.r : a.r,
              c: porteur ? porteur.c : a.c,
              active: a.active,
              carrierId: a.carrierId,
              porteePar: porteur ? porteur.player : null
            };
          }),
          couronnesEnAttente: [...(state.couronnesEnAttente || [])],
          reserve: { ...(moi?.stash || {}) },
          reserveAdverse: { ...(adverse?.stash || {}) },
          mainRestante: (moi?.hand || []).filter(c => !c.used).map(c => c.action),
          iles: (state.islands || []).map(i => ({
            id: i.id, owner: i.owner, shapeKey: i.shapeKey, fromSetup: !!i.fromSetup,
            cells: i.cells.map(([r, c]) => [r, c])
          })),
          ilePoseeCeTour: !!state.islandPlacedThisTurn,
          /* Terrain et cases de validation relevés tels que le moteur les voit
             (isLand fait autorité). Les conditions de réussite des puzzles se
             calculent ensuite dessus, hors du jeu : un puzzle juge donc l'état
             obtenu avec son propre oracle, sans jamais réutiliser une fonction
             de décision de l'IA — c'est ce qui l'empêche de se contenter de
             confirmer ce que l'IA croit déjà. */
          terrain: (() => {
            const cases = [];
            for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) {
              if (isLand(r, c)) cases.push([r, c]);
            }
            return cases;
          })(),
          casesValidation: state.players.map(p => crownValidationCellsForPlayer(p)),
          sanctuaire: [CENTER.r, CENTER.c],
          taillePlateau: GRID
        };
      }

      /* Journal des actions réellement exécutées pendant le tour mesuré.
         Rempli par les fonctions d'exécution de l'IA (voir benchJournaliser),
         il sert à expliquer POURQUOI un puzzle échoue, pas seulement qu'il
         échoue. */
      let benchJournal = null;
      function benchJournaliser(entree) {
        if (benchJournal) benchJournal.push(entree);
      }

      /** Joue exactement un tour d'IA sur une position donnée et rend le
       *  résultat observé. Ne touche à rien si aucune partie n'est en cours. */
      async function benchRunPuzzle(spec = {}) {
        const joueurIA = spec.aiPlayer ?? 0;
        const graine = spec.seed ?? 1;

        /* ISOLER la position de tout ce qui traîne encore.

           Sans cette précaution, la première position jouée après le lancement
           héritait du travail asynchrone de la partie de préchauffage : un
           gardien qui n'appartenait pas au puzzle (char-100 en (6,5), observé
           au diagnostic) surgissait en cours de tour et jouait une action.
           C'était du BRUIT D'INSTRUMENT, et non le non-déterminisme du moteur
           auquel on l'avait d'abord attribué.

           Incrémenter aiRunToken invalide immédiatement tout tour d'IA encore
           en vol : chaque étape de runAITurn et de ses exécuteurs teste
           `token !== aiRunToken` et abandonne. Vider les animations en attente
           empêche leurs callbacks de rejouer une conséquence sur la nouvelle
           position. */
        aiRunToken++;
        if (kaykit3D?.pendingActionAnimations) kaykit3D.pendingActionAnimations.clear();
        for (let attente = 0; attente < 40 && state?.turnTransitioning; attente++) {
          await sleep(50);
        }

        setTestRandomSeed(graine);
        benchJournal = [];

        const instantane = benchBuildSnapshot(spec);
        /* Double chargement encadrant une courte pause. Le premier pose la
           position ; la pause laisse s'exécuter tout ce qui restait en vol
           (callbacks d'animation, fin de tour différée) ; le second efface ce
           que cela aurait pu écrire. Sans cela, la première position jouée
           après le lancement héritait d'un gardien de la partie de
           préchauffage, qui surgissait en cours de tour et jouait une action —
           du bruit d'instrument, pas du non-déterminisme moteur. */
        applyStateSnapshot(JSON.parse(JSON.stringify(instantane)));
        await sleep(180);
        applyStateSnapshot(JSON.parse(JSON.stringify(instantane)));
        state.rules = Object.assign(
          { allowDissolve: false, islandLimitPerPlayer: 0 },
          spec.rules || {}
        );
        state.soloMode = true;
        state.onlineMode = false;
        state.undoHistory = [];
        state.aiThinking = false;
        state.inputLocked = false;
        renderAll();

        const depart = benchObserveState(joueurIA);
        const token = ++aiRunToken;
        await runAITurn(token);

        // runAITurn se termine par endTurn(true), qui est asynchrone et n'est
        // pas attendu : c'est lui qui range les cartes non jouées dans la
        // réserve physique. Sans cette pause, un puzzle sur la réserve lirait
        // l'état d'avant le rangement.
        await sleep(900);
        const arrivee = benchObserveState(joueurIA);
        const journal = benchJournal ? [...benchJournal] : [];
        benchJournal = null;
        setTestRandomSeed(null);

        return { depart, arrivee, journal, joueurIA, graine };
      }

      /** Tue immédiatement tout tour d'IA en vol et vide les animations en
       *  attente. À appeler dès l'arrêt de la partie de préchauffage : sans
       *  cela, la queue de ce tour continue de s'exécuter et vient jouer une
       *  action pendant la première position mesurée. */
      function benchReinitialiser() {
        /* Les bancs passent par playAIvsAI pour se préchauffer, ce qui lève
           l autopsie. Elle n a rien à y faire : son relevé ralentit chaque
           décision et fausserait les mesures de temps. */
        try { if (window.ILYOS_AUTOPSIE) window.ILYOS_AUTOPSIE.activer(false); }
        catch (erreur) { /* jamais bloquant */ }
        aiRunToken++;
        benchJournal = null;
        if (kaykit3D?.pendingActionAnimations) kaykit3D.pendingActionAnimations.clear();
        if (state) {
          state.aiThinking = false;
          state.inputLocked = false;
        }
        return true;
      }

      /* ------------------------------------------------------------------
         TESTS DE FIDÉLITÉ — la simulation dit-elle la vérité ?

         Pour une même position de départ et une même action, deux chemins sont
         comparés :

           SIMULÉ : le noyau de règle, sur un clone, présentation coupée.
           RÉEL   : le chemin complet du jeu, animations comprises, joué jusqu'à
                    son terme.

         Les deux doivent aboutir au MÊME état stratégique canonique. C'est la
         garantie qu'un plan calculé par l'IA correspondra à ce que le jeu
         appliquera réellement — et donc qu'aucune seconde implémentation des
         règles ne s'est glissée quelque part.

         Ce contrôle passe AVANT tout évaluateur et tout planner : une
         divergence ici invaliderait silencieusement tout ce qui serait
         construit au-dessus.
         ------------------------------------------------------------------ */
      /* Positions minimales, chacune isolant une conséquence de règle précise.
         Repères : sanctuaire (5,5) ; villages J0 (0,0) et (10,10) ; J1 (0,10)
         et (10,0). */
      const BENCH_BLOC = (r0, c0, h, l) => {
        const cellules = [];
        for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + l; c++) cellules.push([r, c]);
        return cellules;
      };

      const BENCH_CAS_FIDELITE = [
        {
          nom: "MOVE orthogonal",
          position: {
            seed: 201, islandPlacedThisTurn: true, hands: { 0: ["MOVE", "MOVE"], 1: [] },
            islands: [{ shapeKey: "square", owner: 0, cells: BENCH_BLOC(4, 4, 2, 3) }],
            characters: [{ id: "g1", player: 0, r: 4, c: 4 }],
            crowns: [{ r: 0, c: 0, active: true }]
          },
          action: { type: "MOVE", charId: "g1", r: 4, c: 5, cost: 1 }
        },
        {
          nom: "MOVE diagonal (coût 2)",
          position: {
            seed: 202, islandPlacedThisTurn: true, hands: { 0: ["MOVE", "MOVE"], 1: [] },
            islands: [{ shapeKey: "square", owner: 0, cells: BENCH_BLOC(4, 4, 2, 3) }],
            characters: [{ id: "g1", player: 0, r: 4, c: 4 }],
            crowns: [{ r: 0, c: 0, active: true }]
          },
          action: { type: "MOVE", charId: "g1", r: 5, c: 5, cost: 2 }
        },
        {
          nom: "MOVE en portant une couronne",
          position: {
            seed: 203, islandPlacedThisTurn: true, hands: { 0: ["MOVE", "MOVE"], 1: [] },
            islands: [{ shapeKey: "square", owner: 0, cells: BENCH_BLOC(1, 0, 2, 3) }],
            characters: [{ id: "g1", player: 0, r: 1, c: 1 }],
            crowns: [{ r: 1, c: 1, carrierId: "g1", active: true }]
          },
          action: { type: "MOVE", charId: "g1", r: 1, c: 0, cost: 1 }
        },
        {
          nom: "MOVE ramassant une couronne libre",
          position: {
            seed: 204, islandPlacedThisTurn: true, hands: { 0: ["MOVE", "MOVE"], 1: [] },
            islands: [{ shapeKey: "square", owner: 0, cells: BENCH_BLOC(4, 4, 2, 3) }],
            characters: [{ id: "g1", player: 0, r: 4, c: 4 }],
            crowns: [{ r: 4, c: 5, active: true }]
          },
          action: { type: "MOVE", charId: "g1", r: 4, c: 5, cost: 1 }
        },
        {
          nom: "PUSH simple",
          position: {
            seed: 205, islandPlacedThisTurn: true, hands: { 0: ["PUSH", "PUSH"], 1: [] },
            islands: [{ shapeKey: "line3", owner: 0, cells: [[6, 4], [6, 5], [6, 6], [6, 7]] }],
            characters: [
              { id: "g1", player: 0, r: 6, c: 4 },
              { id: "e1", player: 1, r: 6, c: 5 }
            ],
            crowns: [{ r: 0, c: 0, active: true }]
          },
          action: { type: "PUSH", pusherId: "g1", r: 6, c: 5, force: 1 }
        },
        {
          nom: "PUSH provoquant une chute",
          position: {
            seed: 206, islandPlacedThisTurn: true, hands: { 0: ["PUSH", "PUSH"], 1: [] },
            islands: [{ shapeKey: "line3", owner: 0, cells: [[6, 4], [6, 5], [6, 6]] }],
            characters: [
              { id: "g1", player: 0, r: 6, c: 5 },
              { id: "e1", player: 1, r: 6, c: 6 }
            ],
            crowns: [{ r: 0, c: 0, active: true }]
          },
          action: { type: "PUSH", pusherId: "g1", r: 6, c: 6, force: 1 }
        },
        {
          nom: "PUSH d'un porteur (chute + couronne lâchée)",
          position: {
            seed: 207, islandPlacedThisTurn: true, hands: { 0: ["PUSH", "PUSH"], 1: [] },
            islands: [{ shapeKey: "line3", owner: 0, cells: [[6, 4], [6, 5], [6, 6]] }],
            characters: [
              { id: "g1", player: 0, r: 6, c: 5 },
              { id: "e1", player: 1, r: 6, c: 6 }
            ],
            crowns: [{ r: 6, c: 6, carrierId: "e1", active: true }]
          },
          action: { type: "PUSH", pusherId: "g1", r: 6, c: 6, force: 1 }
        },
        {
          nom: "PUSH d'une couronne libre",
          position: {
            seed: 208, islandPlacedThisTurn: true, hands: { 0: ["PUSH", "PUSH"], 1: [] },
            islands: [{ shapeKey: "square", owner: 0, cells: BENCH_BLOC(2, 2, 2, 4) }],
            characters: [{ id: "g1", player: 0, r: 2, c: 2 }],
            crowns: [{ r: 2, c: 3, active: true }]
          },
          action: { type: "PUSH", pusherId: "g1", r: 2, c: 3, force: 1 }
        },
        {
          nom: "MAGIC — rotation d'île",
          position: {
            seed: 209, islandPlacedThisTurn: true, hands: { 0: ["MAGIC", "MAGIC"], 1: [] },
            islands: [{ shapeKey: "line3", owner: 0, cells: [[3, 3], [3, 4], [3, 5]] }],
            characters: [{ id: "g1", player: 0, r: 7, c: 7 }],
            crowns: [{ r: 0, c: 0, active: true }]
          },
          action: { type: "MAGIC", islandId: 1, pivot: [3, 4], direction: 1, turns: 1 }
        },
        {
          nom: "MAGIC — rotation portant un gardien",
          position: {
            seed: 210, islandPlacedThisTurn: true, hands: { 0: ["MAGIC", "MAGIC"], 1: [] },
            islands: [{ shapeKey: "line3", owner: 0, cells: [[3, 3], [3, 4], [3, 5]] }],
            characters: [{ id: "g1", player: 0, r: 3, c: 5 }],
            crowns: [{ r: 0, c: 0, active: true }]
          },
          action: { type: "MAGIC", islandId: 1, pivot: [3, 4], direction: 1, turns: 1 }
        },
        {
          nom: "POSE — terrain + spawn",
          position: {
            seed: 211, islandPlacedThisTurn: false, hands: { 0: ["MOVE"], 1: [] },
            islands: [{ shapeKey: "square", owner: 0, cells: BENCH_BLOC(4, 4, 2, 2) }],
            characters: [{ id: "g1", player: 0, r: 4, c: 4 }],
            crowns: [{ r: 0, c: 0, active: true }]
          },
          /* Le placement n'est pas imposé : les deux chemins doivent viser le
             MÊME emplacement, sinon on comparerait deux poses différentes. On
             interroge donc le moteur — findAutomaticIslandPlacement, celui-là
             même que le chemin réel utilisera. */
          action: () => {
            const choix = findAutomaticIslandPlacement(state.currentPlayer);
            return choix && {
              type: "POSE", shapeKey: choix.shapeKey, cells: choix.cells,
              owner: state.currentPlayer, relCells: choix.relCells, anchor: choix.anchor
            };
          }
        },
        {
          nom: "POSE — spawn ramassant une couronne",
          position: {
            seed: 212, islandPlacedThisTurn: false, hands: { 0: ["MOVE"], 1: [] },
            islands: [{ shapeKey: "square", owner: 0, cells: BENCH_BLOC(4, 4, 2, 2) }],
            characters: [{ id: "g1", player: 0, r: 4, c: 4 }],
            // La couronne repose sur le sanctuaire ; l'île posée le recouvre,
            // et le gardien qui y apparaît doit la ramasser.
            crowns: [{ r: 5, c: 5, active: true }]
          },
          action: () => {
            const choix = findAutomaticIslandPlacement(state.currentPlayer);
            return choix && {
              type: "POSE", shapeKey: choix.shapeKey, cells: choix.cells,
              owner: state.currentPlayer, relCells: choix.relCells, anchor: choix.anchor
            };
          }
        }
      ];

      /* Rejoue une action par le chemin ordinaire du jeu : mise en place de la
         sélection exactement comme le font les exécuteurs de l'IA, puis appel
         du gestionnaire réel. Aucune règle n'est réécrite ici. */
      function benchExecuterCheminReel(action) {
        switch (action.type) {
          case "MOVE": {
            const gardien = characterById(action.charId);
            if (!gardien) return null;
            state.phase = "ACTION";
            state.selectedActionType = "MOVE";
            state.selectedActionCount = action.cost;
            state.selectedCharId = gardien.id;
            state.selectedIslandId = null;
            state.reachable = movementRange(gardien, action.cost);
            return handleMoveClick(action.r, action.c);
          }
          case "PUSH": {
            const pousseur = characterById(action.pusherId);
            if (!pousseur) return null;
            state.phase = "ACTION";
            state.selectedActionType = "PUSH";
            state.selectedActionCount = action.force;
            state.selectedCharId = pousseur.id;
            state.selectedIslandId = null;
            state.reachable = new Set(
              orthogonalNeighbors(pousseur.r, pousseur.c).map(([r, c]) => key(r, c))
            );
            return handlePushClick(action.r, action.c);
          }
          case "MAGIC": {
            state.phase = "ACTION";
            state.selectedActionType = "MAGIC";
            state.selectedActionCount = 1;
            state.selectedIslandId = action.islandId;
            state.selectedMagicPivot = [...action.pivot];
            // confirmMagicRotation lit des crans : 3 vaut un quart de tour en
            // arrière, sinon le nombre de quarts de tour en avant.
            state.magicPreviewSteps = action.direction === -1 ? 3 : action.turns;
            return confirmMagicRotation();
          }
          case "POSE":
            return createAutomaticIslandAndSpawn(state.currentPlayer, false);
          default:
            return null;
        }
      }

      async function benchTesterFidelite(cas) {
        const instantane = benchBuildSnapshot(cas.position);
        const charger = () => {
          applyStateSnapshot(JSON.parse(JSON.stringify(instantane)));
          state.rules = Object.assign(
            { allowDissolve: false, islandLimitPerPlayer: 0 },
            cas.position.rules || {}
          );
          state.undoHistory = [];
          state.inputLocked = false;
        };

        // 1. Chemin simulé.
        setTestRandomSeed(cas.position.seed ?? 1);
        charger();
        const action = typeof cas.action === "function" ? cas.action() : cas.action;
        const empreinteSimulee = simulateActionFingerprint(action);

        // 2. Chemin réel : les VRAIES fonctions déclenchées par un clic de
        //    joueur ou par l'IA, pas le noyau. C'est tout l'intérêt du test —
        //    comparer le noyau au chemin complet, et non le noyau à lui-même.
        setTestRandomSeed(cas.position.seed ?? 1);
        charger();
        benchExecuterCheminReel(action);
        // Laisser retomber la présentation (animations, callbacks) : elle ne
        // doit RIEN changer à l'état logique. Si l'empreinte bouge pendant
        // cette attente, c'est précisément le défaut que l'on traque.
        await sleep(900);
        const empreinteReelle = strategicStateFingerprint();
        setTestRandomSeed(null);

        return {
          nom: cas.nom,
          ok: empreinteSimulee === empreinteReelle,
          simule: empreinteSimulee,
          reel: empreinteReelle
        };
      }

      async function benchFidelite() {
        const resultats = [];
        for (const cas of BENCH_CAS_FIDELITE) {
          try {
            resultats.push(await benchTesterFidelite(cas));
          } catch (erreur) {
            resultats.push({ nom: cas.nom, ok: false, erreur: String(erreur && erreur.message || erreur) });
          }
        }
        return resultats;
      }

      /* Inspection d'une décision SANS la jouer : charge la position et rend le
         rapport complet du planner — plan retenu, notes avant et après riposte,
         plans rejetés et la punition qui les a écartés. C'est l'outil demandé
         pour comprendre pourquoi Expert abandonne une ligne brillante. */
      function benchInspecterPlan(spec = {}, budget = {}) {
        const joueurIA = spec.aiPlayer ?? 0;
        setTestRandomSeed(spec.seed ?? 1);
        const instantane = benchBuildSnapshot(spec);
        applyStateSnapshot(JSON.parse(JSON.stringify(instantane)));
        state.rules = Object.assign(
          { allowDissolve: false, islandLimitPerPlayer: 0 }, spec.rules || {});
        state.undoHistory = [];
        const rapport = plannerChercherPlanRobuste(joueurIA, budget);
        setTestRandomSeed(null);
        return {
          plan: rapport.plan.map(a => a.type),
          detail: rapport.plan,
          noteDepart: Math.round(rapport.noteDepart),
          noteArrivee: Math.round(rapport.noteArrivee),
          etatsExplores: rapport.etatsExplores,
          dureeMs: rapport.dureeMs,
          dureeTotaleMs: rapport.dureeTotaleMs,
          anticipation: rapport.anticipation,
          finalistes: (rapport.finalistes || []).map(n => ({
            plan: n.plan.map(a => a.type), note: Math.round(n.note)
          }))
        };
      }

      /* Contrôle de la règle de poussée elle-même (V67), indépendant de toute
         décision d'IA. On pose une position, on demande au résolveur ce qu'il
         ferait, et on compare les arrivées à ce que la règle exige.

         resoudrePousseeBloc() ne modifie rien : la position n'a pas besoin
         d'être rejouée entre deux cas. */
      function benchPoussee(cas = {}) {
        const instantane = benchBuildSnapshot(cas.spec || {});
        applyStateSnapshot(JSON.parse(JSON.stringify(instantane)));
        state.rules = Object.assign({ allowDissolve: false, islandLimitPerPlayer: 0 }, cas.rules || {});

        const [dr, dc] = cas.direction;
        const [sr, sc] = cas.depart;
        const plan = resoudrePousseeBloc(sr, sc, dr, dc, cas.force);

        // Arrivées exprimées en termes de jeu : qui finit où, et qui tombe.
        const arrivees = (plan ? plan.mouvements : []).map(mv => ({
          genre: mv.kind,
          id: mv.id,
          de: mv.from,
          vers: mv.to,
          chute: !!mv.chute
        }));
        return { distance: plan ? plan.distance : 0, arrivees };
      }

      /* Contrôle des règles de VALIDATION (V67) : le porteur est obligatoire,
         et un gardien adverse posté dans les trois cases d'un village y
         interdit tout point. On pose une position, on déclenche le décompte de
         début de tour, et on lit combien de points ont réellement été marqués. */
      function benchValidation(cas = {}) {
        const instantane = benchBuildSnapshot(cas.spec || {});
        applyStateSnapshot(JSON.parse(JSON.stringify(instantane)));
        state.rules = Object.assign({ allowDissolve: false, islandLimitPerPlayer: 0 }, cas.rules || {});
        const joueur = state.players[cas.joueur ?? 0];
        const avant = joueur.score;
        /* `immediat` : la validation PENDANT le tour du porteur (option
           « Validation immédiate »), par le vrai chemin appelé au rendu. */
        if (cas.immediat) {
          state.currentPlayer = joueur.id;
          state.phase = "ACTION_SELECT";
          state.turnTransitioning = false;
          state.winner = null;
          validerCouronnesImmediates();
        }
        const marques = cas.immediat ? joueur.score - avant : scoreCrownsAtTurnStart(joueur);
        // Gardiens du joueur encore en jeu : le porteur qui valide reste, sauf
        // avec l'option « gardien sacrifié » du mode personnalisé.
        const gardiens = state.characters.filter(g => g.player === joueur.id).length;
        return { marques, gain: joueur.score - avant, gardiens };
      }

      /* =====================================================================
         RÉSERVE : LA PROJECTION ET LA VRAIE FIN DE TOUR DISENT-ELLES PAREIL ?

         La règle tient en une phrase — réserve + main inutilisée, jusqu'à 5
         par type, le surplus à la défausse — mais elle était écrite à trois
         endroits. Ce banc vérifie que la projection lue par l'IA et le
         rangement réellement appliqué donnent le même résultat, y compris
         quand la main déborde.
         ===================================================================== */

      function benchReserveJoueur(reserve = {}, main = []) {
        const joueur = {
          id: 0, hand: [], discard: [], deck: [],
          reserveCards: [], stash: { MOVE: 0, PUSH: 0, MAGIC: 0 }
        };
        ["MOVE", "PUSH", "MAGIC"].forEach(type => {
          for (let i = 0; i < (reserve[type] || 0); i++) {
            joueur.reserveCards.push({ id: `r-${type}-${i}`, action: type, used: false, fromReserve: true });
          }
        });
        main.forEach((type, i) => {
          joueur.hand.push({ id: `m-${type}-${i}`, action: type, used: false });
        });
        return joueur;
      }

      /* Un cas : projection annoncée, puis rangement réel sur le même joueur. */
      function benchReserve(cas = {}) {
        const joueur = benchReserveJoueur(cas.reserve, cas.main);
        const projete = projeterReserveFinDeTour(joueur);
        rangerEtDefausserFinDeTour(joueur);
        const reel = { MOVE: 0, PUSH: 0, MAGIC: 0 };
        (joueur.reserveCards || []).forEach(c => { if (c.action in reel) reel[c.action]++; });
        return {
          projete,
          reel,
          mainRestante: (joueur.hand || []).length,
          defausse: (joueur.discard || []).length,
          stash: { ...joueur.stash },
          jouablesApres: {
            MOVE: reel.MOVE, PUSH: reel.PUSH, MAGIC: reel.MAGIC
          }
        };
      }

      /* Position chargée, prête à être interrogée. Facteur commun des sondes
         qui suivent : elles ne jouent rien, elles regardent. */
      function benchPoserPosition(spec = {}) {
        setTestRandomSeed(spec.seed ?? 1);
        const instantane = benchBuildSnapshot(spec);
        applyStateSnapshot(JSON.parse(JSON.stringify(instantane)));
        state.rules = Object.assign({ allowDissolve: false, islandLimitPerPlayer: 0 }, spec.rules || {});
        state.undoHistory = [];
        return spec.aiPlayer ?? 0;
      }

      /* Les POSES que la recherche se voit RÉELLEMENT proposer.

         C'est le seul moyen de contrôler qu'une idée n'est pas morte avant
         l'évaluateur : un coup jamais généré ne peut pas être choisi, et
         aucune note ne le signalera. */
      function benchCandidatsPose(spec = {}) {
        const joueur = benchPoserPosition(spec);
        const candidats = plannerCandidatsPose(joueur);
        setTestRandomSeed(null);
        return candidats.map(c => ({
          shapeKey: c.shapeKey,
          cells: c.cells,
          spawn: c.spawn,
          but: c.but || null,
          // Distance de la pose au terrain existant : 1 = collée, ∞ = isolée.
          distanceTerrain: Math.min(...c.cells.map(([r, cc]) => {
            let d = 99;
            for (const ile of state.islands || []) {
              for (const [ir, ic] of ile.cells) {
                const m = Math.abs(r - ir) + Math.abs(cc - ic);
                if (m < d) d = m;
              }
            }
            return d;
          }))
        }));
      }

      /* Décomposition complète de l'évaluateur sur une position. */
      function benchEvaluation(spec = {}) {
        const joueur = benchPoserPosition(spec);
        const detail = evaluerAvecDetail(joueur);
        setTestRandomSeed(null);
        const parTerme = {};
        detail.termes.forEach(t => { parTerme[t.terme] = t.montant; });
        return {
          note: Math.round(detail.note),
          termes: parTerme,
          notes: detail.termes.map(t => `${t.terme}: ${t.montant} — ${(t.notes || []).join(" ")}`)
        };
      }

      /* Ce que l'évaluateur accorde à la RÉSERVE sur une position donnée.

         Le comportement ne suffit pas à contrôler ce point : le poids d'une
         carte conservée vaut 5, soit trois fois rien face à une couronne à
         plusieurs milliers. Une IA réglée sur des ressources fictives jouerait
         donc presque toujours pareil — et le défaut passerait inaperçu jusqu'à
         une position serrée. On mesure donc le terme lui-même. */
      function benchTermeReserve(spec = {}) {
        const joueurIA = spec.aiPlayer ?? 0;
        setTestRandomSeed(spec.seed ?? 1);
        const instantane = benchBuildSnapshot(spec);
        applyStateSnapshot(JSON.parse(JSON.stringify(instantane)));
        state.rules = Object.assign({ allowDissolve: false, islandLimitPerPlayer: 0 }, spec.rules || {});
        const joueur = state.players[joueurIA];
        const detail = evaluerAvecDetail(joueurIA);
        const terme = detail.termes.find(t => t.terme === "reserve");
        setTestRandomSeed(null);
        return {
          montant: terme ? terme.montant : 0,
          libelle: terme && terme.notes ? terme.notes.join(" ") : "",
          poidsUnitaire: PLAN_POIDS.carteConservee,
          jouables: plannerTotalRessources(joueurIA),
          conservables: plannerTotalConservable(joueurIA),
          detailConservable: plannerRessourcesConservables(joueurIA),
          disponibles: {
            MOVE: availableActionCount("MOVE", joueur),
            PUSH: availableActionCount("PUSH", joueur),
            MAGIC: availableActionCount("MAGIC", joueur)
          }
        };
      }

      /* Lecture normalisée de tout ce qui décrit les ressources d'un joueur.
         La réserve physique fait autorité ; `stash` n'est qu'un miroir, et
         c'est justement quand les deux se contredisent que l'IA se trompe. */
      function benchLireRessources(joueur) {
        const compter = liste => {
          const c = { MOVE: 0, PUSH: 0, MAGIC: 0 };
          (liste || []).forEach(x => { if (x && x.action in c) c[x.action]++; });
          return c;
        };
        return {
          reserve: compter(joueur.reserveCards),
          stash: {
            MOVE: joueur.stash?.MOVE || 0,
            PUSH: joueur.stash?.PUSH || 0,
            MAGIC: joueur.stash?.MAGIC || 0
          },
          main: (joueur.hand || []).length,
          defausse: (joueur.discard || []).length,
          disponibles: {
            MOVE: availableActionCount("MOVE", joueur),
            PUSH: availableActionCount("PUSH", joueur),
            MAGIC: availableActionCount("MAGIC", joueur)
          }
        };
      }

      /* La VRAIE fin de tour et la transition simulée du planner, sur la même
         position, comparées sur le joueur sortant. Les mains diffèrent par
         construction — l'anticipation distribue une main plausible au joueur
         entrant — mais tout ce qui décrit les ressources du sortant doit
         coïncider, sans quoi l'IA anticipe une réserve qui n'existera pas. */
      async function benchTransitionReserve(cas = {}) {
        const preparer = () => {
          setTestRandomSeed(cas.seed ?? 1);
          const instantane = benchBuildSnapshot(cas.spec || {});
          applyStateSnapshot(JSON.parse(JSON.stringify(instantane)));
          state.rules = Object.assign({ allowDissolve: false, islandLimitPerPlayer: 0 }, cas.rules || {});
          state.players.forEach(j => { j.isAI = false; });
          state.islandPlacedThisTurn = true;
          state.phase = "ACTION_SELECT";
          const joueur = state.players[state.currentPlayer];
          joueur.reserveCards = [];
          ["MOVE", "PUSH", "MAGIC"].forEach(type => {
            for (let i = 0; i < ((cas.reserve || {})[type] || 0); i++) {
              joueur.reserveCards.push({ id: `r-${type}-${i}`, action: type, used: false, fromReserve: true });
            }
          });
          joueur.hand = (cas.main || []).map((type, i) => ({ id: `m-${type}-${i}`, action: type, used: false }));
          joueur.discard = [];
          joueur.stash = { MOVE: 0, PUSH: 0, MAGIC: 0 };
          // Miroir aligné sur l'autorité, par la lecture publique.
          ["MOVE", "PUSH", "MAGIC"].forEach(type => {
            joueur.stash[type] = storedActionCount(type, joueur);
          });
          return state.currentPlayer;
        };

        // 1. Transition simulée, sur un clone, présentation coupée.
        const sortantId = preparer();
        const clone = cloneStateForSimulation();
        const simule = withSimulatedState(clone, () => {
          applyTurnTransitionCore();
          return benchLireRessources(state.players[sortantId]);
        });

        // 2. Chemin réel : la fin de tour que déclenche un joueur.
        preparer();
        await endTurn(true);
        await sleep(900);
        const reel = benchLireRessources(state.players[sortantId]);
        setTestRandomSeed(null);
        return { simule, reel };
      }

      /* =====================================================================
         SELF-PLAY SANS RENDU

         Une partie affichée dure trois à cinq minutes, presque entièrement
         passées en animations. Or les noyaux de règle sont purs et
         synchrones — c'est ce que prouve le banc de fidélité. On peut donc
         jouer des parties ENTIÈRES sans rien afficher, à une vitesse sans
         rapport avec le temps réel.

         C'est l'instrument qui manquait. Les douze poids de l'évaluateur ont
         été posés à la main et jamais vérifiés ; chaque correction faite « au
         jugé » en cassait une autre. Faire s'affronter deux jeux de poids sur
         des dizaines de parties remplace l'opinion par un résultat.

         Le harnais joue la MÊME position de départ pour tous, et alterne les
         camps : une différence de résultat vient alors des poids, pas du
         hasard des positions.
         ===================================================================== */

      /* Transition de tour d'une VRAIE partie : contrairement à
         applyTurnTransitionCore, qui distribue la main plausible utilisée par
         l'anticipation, celle-ci pioche réellement. */
      /* Une seule fin de tour pour toute la base : celle du moteur de règles
         (applyEndTurnCore, regles.js). Elle range les cartes avec la même
         fonction que la vraie fin de tour — une première version recopiée ici
         divergeait aussitôt (cartes jouées jamais défaussées, partie de 121
         tours sans un point). */
      /* Deckbuilding : l'achat de fin de tour du CPU, comme endTurnPaquet le
         fait dans la partie réelle (qui ne passe pas par la simulation). */
      function selfplayAchatMarche(playerId) {
        if (typeof paquetActif !== "function" || !paquetActif() || state.winner !== null) return;
        const achat = plannerChoisirAchat(playerId);
        if (achat) paquetAcheter(achat.index, achat.exiler);
      }

      /* Deckbuilding : marché et choix de départ (3 cartes parmi 9), joués
         avant la première pioche comme dans la partie réelle, chaque joueur
         avec ses propres réglages. */
      function selfplayChoixDepart(poids) {
        if (typeof paquetActif !== "function" || !paquetActif()) return;
        paquetInstaller();
        choixInstaller();
        let garde = 0;
        while (choixEnCours() && garde++ < 40) {
          const joueur = choixJoueurAuTrait();
          const memoire = selfplayAppliquerPoids(poids[joueur.id]);
          try {
            const choix = plannerChoisirDepart(joueur.id);
            if (!choix || !choixPrendre(choix.index)) break;
          } finally {
            selfplayAppliquerPoids(memoire);
          }
        }
      }

      function selfplayTransitionTour() {
        const fin = applyEndTurnCore();
        return !!(fin && fin.continuer);
      }

      /* Joue un tour complet pour le joueur au trait. Renvoie le nombre
         d'actions appliquées — zéro signifie que le cerveau n'a rien trouvé. */
      function selfplayJouerTour(playerId, budget) {
        let rapport = null;
        // Cartes à pouvoir (Rotation) : jouées en début de tour, comme runAITurn.
        const pouvoirs = typeof pouvoirsJouerSimule === "function" && paquetActif();
        if (pouvoirs) pouvoirsJouerSimule(playerId, "debut");
        if (state.winner !== null) return 0;
        try {
          rapport = plannerChercherPlanRobuste(playerId, budget);
        } catch (erreur) {
          console.warn("[ILYOS] self-play : planner en échec", erreur);
          return 0;
        }
        if (!rapport || !rapport.plan.length) return 0;
        let appliquees = 0;
        for (const action of rapport.plan) {
          if (!plannerAppliquerAction(action)) break;
          appliquees++;
        }
        /* La pose est obligatoire : si le plan ne l'a pas faite, on retombe sur
           la pose automatique, exactement comme le jeu réel le fait. (Îles
           payantes : la pose est facultative, rien à rattraper.) */
        if (!obligationIleRemplie()) {
          const pose = findAutomaticIslandPlacement(playerId);
          if (pose) {
            applyIslandPlacementCore(pose.shapeKey, pose.cells, playerId, pose.relCells, pose.anchor);
            appliquees++;
          }
        }
        // Ancre : en fin de tour, comme endTurn.
        if (pouvoirs && state.winner === null) pouvoirsJouerSimule(playerId, "fin");
        return appliquees;
      }

      /* Poids de l'évaluateur : PLAN_POIDS est partagé, on le prête puis on le
         rend. Sans restitution, un tournoi laisserait le jeu réel avec les
         poids du dernier candidat testé. */
      /* Clés pointées pour les bornes de recherche, à comparer sans toucher au
         jeu : « PLAN_RIPOSTE.decisionsMax », « PLAN_BUDGET.etatsMax »… */
      // Tables réglables en self-play par « TABLE.champ » (modes de la Rotation compris).
      const SELFPLAY_TABLES = { PLAN_BUDGET, PLAN_TRANSPORT,
        PLAN_RACINE: PLAN_CANDIDATS.racine, PLAN_PROFOND: PLAN_CANDIDATS.profond, PLAN_RIPOSTE, PLAN_RIPOSTE_CRITIQUE, PLAN_SECURITE,
        ROTATION_POIDS, ROTATION_DRAFT, TERRITOIRE_POIDS, TRAVERSEE_POIDS, EFFONDREMENT_POIDS, CREATURES_POIDS };
      function selfplayAppliquerPoids(poids) {
        if (!poids) return null;
        poids = cpuDeplierStyle(poids);
        const memoire = {};
        Object.keys(poids).forEach(cle => {
          const [table, champ] = cle.includes(".") ? cle.split(".") : [null, cle];
          const cible = table ? SELFPLAY_TABLES[table] : PLAN_POIDS;
          if (!cible) return;
          memoire[cle] = cible[champ];
          cible[champ] = poids[cle];
        });
        return memoire;
      }

      /** Une partie complète, sans rien afficher. */
      /* budget : plafonds de recherche du planner.

         Contre-intuitivement, ce n'est pas l'affichage qui coûte cher dans une
         partie, c'est la réflexion : 500 ms par décision, soit une quarantaine
         de secondes par partie. Un tournoi de mille parties y passerait la
         nuit.

         On réduit donc le temps de réflexion. La force ABSOLUE baisse, mais la
         comparaison entre deux jeux de poids reste valable puisque les deux
         camps réfléchissent autant — c'est un classement, pas une mesure. */
      function selfplayPartie({ depart, graine = 1, poids = [null, null], toursMax = 120,
                                budget = { tempsMaxMs: 150, etatsMax: 600 } } = {}) {
        const debut = performance.now();
        setTestRandomSeed(graine);
        const clone = structuredClone(depart);

        const resultat = withSimulatedState(clone, () => {
          let tours = 0;
          while (state.winner === null && tours < toursMax) {
            const joueur = state.currentPlayer;
            const memoire = selfplayAppliquerPoids(poids[joueur]);
            try {
              selfplayJouerTour(joueur, budget);
            } finally {
              selfplayAppliquerPoids(memoire);
            }
            tours++;
            if (!selfplayTransitionTour()) break;
          }
          return {
            vainqueur: state.winner,
            tours: state.turn,
            scores: state.players.map(p => p.score || 0),
            interrompue: tours >= toursMax,
            // Position finale : indispensable pour diagnostiquer une partie
            // simulée qui ne ressemble pas à une vraie.
            etatFinal: snapshotState()
          };
        });

        setTestRandomSeed(null);
        resultat.dureeMs = Math.round(performance.now() - debut);
        return resultat;
      }

      /* Tournoi entre deux jeux de poids, camps alternés. Chaque paire de
         parties joue la même graine des deux côtés : une différence ne peut
         alors pas venir du tirage. */
      function selfplayTournoi({ parties = 20, poidsA = null, poidsB = null, toursMax = 120,
                                budget = { tempsMaxMs: 150, etatsMax: 600 } } = {}) {
        if (!state) return { erreur: "lancez d'abord une partie pour disposer d'une position de départ" };
        const depart = structuredClone(canonicalDepart());
        const debut = performance.now();
        let gagneA = 0, gagneB = 0, nuls = 0, interrompues = 0;
        /* Couronnes cumulées : un verdict par partie discrimine mal — le
           tournoi témoin donnait 10 nuls sur 12. Le total des couronnes
           marquées de chaque côté reste informatif même quand personne ne
           gagne, et c'est lui qu'on regarde en premier. */
        let couronnesA = 0, couronnesB = 0;
        const durees = [];

        for (let i = 0; i < parties; i++) {
          const graine = 1000 + Math.floor(i / 2);
          // Camps alternés : A joue le joueur 0 une fois sur deux.
          const aEstJoueur0 = i % 2 === 0;
          const poids = aEstJoueur0 ? [poidsA, poidsB] : [poidsB, poidsA];
          const r = selfplayPartie({ depart, graine, poids, toursMax, budget });
          durees.push(r.dureeMs);
          if (r.interrompue) interrompues++;

          /* Une partie coupée au plafond de tours n'est pas un nul : on la
             départage aux couronnes, comme la règle du plateau saturé. Sans
             cela un tournoi court ne mesurait rien — huit parties, huit nuls. */
          let vainqueur = r.vainqueur;
          if (vainqueur === null || vainqueur === MATCH_NUL) {
            const [s0, s1] = r.scores;
            vainqueur = s0 === s1 ? null : (s0 > s1 ? 0 : 1);
          }

          couronnesA += aEstJoueur0 ? r.scores[0] : r.scores[1];
          couronnesB += aEstJoueur0 ? r.scores[1] : r.scores[0];

          if (vainqueur === null) nuls++;
          else if ((vainqueur === 0) === aEstJoueur0) gagneA++;
          else gagneB++;
        }

        durees.sort((x, y) => x - y);
        return {
          parties, gagneA, gagneB, nuls, interrompues,
          couronnesA, couronnesB,
          dureeTotaleMs: Math.round(performance.now() - debut),
          dureeMedianeMs: durees[Math.floor(durees.length / 2)],
          dureeMaxMs: durees[durees.length - 1]
        };
      }

      /* Position de départ : celle de la partie en cours, ramenée à son tour 1.
         On ne rejoue pas la création d'une partie — elle passe par l'interface
         — on repart de l'état actuel remis à zéro côté score et couronnes. */
      function canonicalDepart() {
        return JSON.parse(snapshotState());
      }

      /* =====================================================================
         FIDÉLITÉ D'UNE PARTIE ENTIÈRE

         Le banc de fidélité vérifie douze transitions ISOLÉES : une action,
         appliquée des deux façons, doit donner le même état. Il n'aurait pas vu
         le défaut qui a fait échouer le premier self-play — les cartes jouées
         n'allant plus à la défausse, c'est l'ACCUMULATION sur une partie qui
         révélait le problème, pas une transition prise seule.

         Ce contrôle-ci compare une partie complète. Il ne rejoue pas les
         DÉCISIONS — elles dépendent du temps de réflexion et du hasard, deux
         choses qu'on ne peut pas reproduire à l'identique. Il rejoue les
         ACTIONS que le jeu réel a effectivement jouées, et vérifie qu'elles
         produisent le même plateau. C'est exactement ce que veut dire fidélité.

         La matière vient du journal d'autopsie : position d'avant chaque
         décision, et plan joué. Il suffit de les enchaîner.
         ===================================================================== */

      /* Empreinte de PLATEAU : ce qui doit se reproduire à l'identique. La main
         et l'ordre de la pioche en sont exclus — ils dépendent d'un tirage
         aléatoire que la simulation ne peut pas rejouer, et ne décrivent aucune
         règle. */
      function empreintePlateau(etat) {
        const e = typeof etat === "string" ? JSON.parse(etat) : etat;
        const iles = (e.islands || [])
          .map(i => i.cells.map(c => c.join(",")).sort().join("|"))
          .sort().join(" / ");
        const gardiens = (e.characters || [])
          .map(c => `${c.player}:${c.r},${c.c}`).sort().join(" ");
        const couronnes = [e.artifact, e.secondArtifact]
          .map(a => a && a.active ? `${a.carrierId || "sol"}@${a.r},${a.c}` : "-")
          .join(" ");
        const scores = (e.players || []).map(j => j.score || 0).join("-");
        return `T${e.turn} J${e.currentPlayer} | ${scores} | ${couronnes} | ${gardiens} | ${iles}`;
      }

      /* Rejoue le journal d'autopsie en simulation et compare tour par tour. */
      function benchFidelitePartie() {
        const journal = (window.ILYOS_AUTOPSIE && window.ILYOS_AUTOPSIE.journal()) || [];
        if (journal.length < 2) {
          return { erreur: "journal trop court : jouez une partie avec la revue active" };
        }

        const etapes = [];
        for (let i = 0; i < journal.length - 1; i++) {
          const avant = journal[i];
          const apres = journal[i + 1];
          if (!avant.instantane || !apres.instantane) continue;

          const clone = JSON.parse(avant.instantane);
          const attendu = empreintePlateau(apres.instantane);

          const obtenu = withSimulatedState(clone, () => {
            for (const action of (avant.plan || [])) {
              if (!plannerAppliquerAction(action)) return "ACTION REFUSÉE : " + action.type;
            }
            /* Le jeu réel pose l'île automatiquement quand le plan ne l'a pas
               fait. Cette pose-là est choisie par une heuristique et n'est pas
               dans le journal : on ne peut donc pas la reproduire, et on le dit
               au lieu de compter une fausse divergence. */
            if (!obligationIleRemplie()) return "POSE AUTOMATIQUE";
            selfplayTransitionTour();
            return empreintePlateau(snapshotState());
          });

          etapes.push({
            tour: avant.tour,
            joueur: avant.nomJoueur,
            comparable: obtenu !== "POSE AUTOMATIQUE" && !String(obtenu).startsWith("ACTION REFUSÉE"),
            fidele: obtenu === attendu,
            obtenu,
            attendu
          });
        }

        const comparables = etapes.filter(e => e.comparable);
        const fideles = comparables.filter(e => e.fidele);
        return {
          tours: etapes.length,
          comparables: comparables.length,
          fideles: fideles.length,
          nonComparables: etapes.filter(e => !e.comparable).map(e => ({ tour: e.tour, raison: e.obtenu })),
          divergences: comparables.filter(e => !e.fidele).slice(0, 3)
        };
      }

      /* UN TOUR SANS RENDU, sur un instantané — self-play CROISÉ rapide.

         Le relais `ILYOS_BENCH.jouerUnTour` fait jouer le vrai tour animé : une
         partie y dure plusieurs minutes. Ici, le tour est joué en simulation
         avec le budget de réflexion RÉEL du jeu (aucun budget réduit par
         défaut) : c'est la force qu'affronte un joueur humain qu'on mesure.
         Chaque build joue ses tours ; `scripts/selfplay-rapide.js` transporte
         l'état de l'un à l'autre. */
      /* CONTRÔLE DU MOTEUR DE RÈGLES (scripts/verif-regles.js). Joue un tour
         du CPU comme selfplayTourIsole et, avant chaque action du plan :
         - demande au moteur si elle est permise (une action que l'IA joue et
           que le moteur refuse = règle mal décrite d'un côté ou de l'autre) ;
         - l'applique sur deux copies, par le moteur et par le planner, et
           compare les états complets obtenus.
         Le tour se termine par la fin de tour du moteur. */
      function selfplayTourControle(json, { graine = null, budget } = {}) {
        const clone = JSON.parse(json);
        if (graine !== null) setTestRandomSeed(graine);
        try {
          return withSimulatedState(clone, () => {
            const controle = { actions: 0, refusees: [], ecarts: [], evenements: {} };
            const compter = evenements => evenements.forEach(e => {
              controle.evenements[e.type] = (controle.evenements[e.type] || 0) + 1;
            });
            const rapport = plannerChercherPlanRobuste(state.currentPlayer, budget);
            for (const action of (rapport && rapport.plan) || []) {
              const verdict = reglesVerifier(action);
              if (!verdict.ok) controle.refusees.push({ type: action.type, raison: verdict.raison });
              // La garde de la partie réelle (sans essai) doit dire la même chose.
              const garde = reglesVerifier(action, { essai: false });
              if (!garde.ok) controle.refusees.push({ type: action.type, raison: "garde : " + garde.raison });
              const parMoteur = copieRapide(state);
              const parPlanner = copieRapide(state);
              const moteur = withSimulatedState(parMoteur, () => {
                const r = reglesAppliquer(action);
                return { ok: r.ok, evenements: r.evenements || [], etat: snapshotState() };
              });
              const planner = withSimulatedState(parPlanner, () => ({
                ok: !!plannerAppliquerAction(action), etat: snapshotState()
              }));
              if (moteur.ok !== planner.ok || (moteur.ok && moteur.etat !== planner.etat)) {
                controle.ecarts.push({ type: action.type, moteur: moteur.ok, planner: planner.ok });
              }
              compter(moteur.evenements);
              if (!plannerAppliquerAction(action)) break;
              controle.actions++;
            }
            const fin = reglesAppliquer({ type: "FIN_TOUR" });
            if (!fin.ok) controle.refusees.push({ type: "FIN_TOUR", raison: fin.raison });
            compter(fin.evenements || []);
            return {
              etat: snapshotState(), vainqueur: state.winner ?? null, tour: state.turn,
              fin: state.winner !== null && state.winner !== undefined, controle
            };
          });
        } finally {
          if (graine !== null) setTestRandomSeed(null);
        }
      }

      function selfplayTourIsole(json, { graine = null, budget, poids = null } = {}) {
        const clone = JSON.parse(json);
        if (graine !== null) setTestRandomSeed(graine);
        const memoire = selfplayAppliquerPoids(poids);
        try {
          return withSimulatedState(clone, () => {
            const debut = performance.now();
            plannerDernierRapport = null;
            const actions = selfplayJouerTour(state.currentPlayer, budget);
            selfplayAchatMarche(state.currentPlayer);
            const dureeMs = Math.round(performance.now() - debut);
            // Coupures par le temps : la décision dépend alors de la machine.
            const a = plannerDernierRapport && plannerDernierRapport.anticipation;
            const coupures = a ? { principale: !!a.principaleCoupee, ripostes: a.ripostesCoupees || 0,
              magie: a.magieCoupee || 0 } : null;
            const continuer = selfplayTransitionTour();
            return {
              etat: snapshotState(), vainqueur: state.winner ?? null,
              tour: state.turn, actions, dureeMs, fin: !continuer, coupures
            };
          });
        } finally {
          selfplayAppliquerPoids(memoire);
          if (graine !== null) setTestRandomSeed(null);
        }
      }

      /* Position de départ d'une partie de self-play : celle de la partie en
         cours, paquets remélangés par la graine. Sans ce tirage, toutes les
         parties partent des mêmes mains et le tournoi rejoue sans cesse la même
         ouverture. */
      /* Paquets d'un départ de self-play : reconstruits depuis la composition
         PUBLIQUE, avec des identifiants fixes, puis mélangés par la graine.

         Mélanger les cartes de la partie en cours ne suffisait pas : leur ordre
         d'entrée et leurs identifiants (suffixe aléatoire de createDeck)
         venaient du préchauffage de la page, différent à chaque page. Avec la
         même graine, deux séries ne jouaient donc PAS les mêmes parties —
         mains, paquets, réserve et même joueur au trait différaient. Mesuré :
         rejouer une série de 40 parties à l'identique changeait 25 parties sur
         31, alors que chaque décision prise isolément se reproduit. */
      function selfplayPaquetsCanoniques() {
        state.players.forEach((joueur, index) => {
          joueur.deck = shuffle(CARD_BLUEPRINTS.map((action, i) => ({ id: `P${index}-C${i}`, action, used: false })));
          joueur.hand = [];
          joueur.discard = [];
          joueur.reserveCards = [];
          joueur.stash = { MOVE: 0, PUSH: 0, MAGIC: 0 };
        });
      }

      function selfplayDepartMelange(graine, premier = 0, { regles = null, setup = null } = {}) {
        const depart = canonicalDepart();
        setTestRandomSeed(graine);
        try {
          return withSimulatedState(depart, () => {
            selfplayPaquetsCanoniques();
            state.players.forEach(joueur => { joueur.score = 0; });
            // Plateau classique vide au départ : rien ne doit rester du préchauffage.
            if (!state.islands.length && !state.characters.length) {
              state.nextIslandId = 1;
              state.nextCharId = 100;
              state.artifact = { id: "crown-1", r: CENTER.r, c: CENTER.c, carrierId: null, active: true };
              state.secondArtifact = { id: "crown-2", r: CENTER.r, c: CENTER.c, carrierId: null, active: false };
              state.couronnesEnAttente = [];
            }
            state.turn = 1;
            state.round = 1;
            state.winner = null;
            state.phase = "ACTION_SELECT";
            state.islandPlacedThisTurn = false;
            state.centerCrownTakenThisTurn = false;
            state.aiDifficulty = "expert";
            state.currentPlayer = premier;
            /* Bancs de règles : options de partie (ex. { armeeTerrain: true,
               cartesPiochees: 7 }) et disposition du duel symétrique. */
            if (regles) state.rules = { ...(state.rules || {}), ...regles };
            if (setup) applyStartingBoardMode("symmetric", setup);
            drawCards(state.players[premier], regles ? cartesPiocheesParTour() : 5);
            return snapshotState();
          });
        } finally {
          setTestRandomSeed(null);
        }
      }

      /* Ce que le cerveau voit sur un instantané, sans rien jouer : plan retenu,
         finalistes, riposte, et décomposition de la note de départ et d'arrivée.
         L'outil qui répond à « pourquoi n'a-t-il rien fait ici ? » sur une
         position tirée d'un self-play. */
      function selfplayAnalyser(json, { graine = 1, budget, chronos = false, poids = null, grille = null } = {}) {
        // Une position d'une autre taille de plateau (défaite archivée en 13×13).
        if (grille && GRID !== grille) setBoardSize(grille);
        const clone = JSON.parse(json);
        setTestRandomSeed(graine);
        const autopsieAvant = plannerAutopsieActive();
        const poidsAvant = selfplayAppliquerPoids(poids);
        try {
          return withSimulatedState(clone, () => {
            const joueur = state.currentPlayer;
            const depart = evaluerAvecDetail(joueur);
            if (chronos) plannerActiverAutopsie(true);
            const rapport = plannerChercherPlanRobuste(joueur, budget);
            plannerActiverAutopsie(autopsieAvant);
            const decrire = plan => plan.map(a => {
              const { type, ...reste } = a;
              return type + " " + JSON.stringify(reste).slice(0, 120);
            });
            const arrivee = withSimulatedState(structuredClone(clone), () => {
              for (const action of rapport.plan) plannerAppliquerAction(action);
              return evaluerAvecDetail(joueur);
            });
            return {
              joueur,
              plan: decrire(rapport.plan),
              // Plan complet, pour les outils qui en lisent les paramètres.
              detail: rapport.plan,
              noteDepart: depart,
              noteArrivee: arrivee,
              etatsExplores: rapport.etatsExplores,
              profondeur: rapport.profondeurAtteinte,
              dureeMs: rapport.dureeTotaleMs ?? rapport.dureeMs,
              anticipation: rapport.anticipation,
              // Coût de chaque générateur à la racine (sous `chronos` seulement).
              chronos: rapport.releveCandidats ? rapport.releveCandidats.chronos : null,
              candidats: rapport.releveCandidats ? rapport.releveCandidats.length : null,
              finalistes: (rapport.finalistes || []).slice(0, 8).map(n => ({
                note: Math.round(n.note), plan: decrire(n.plan), detail: n.plan
              }))
            };
          });
        } finally {
          selfplayAppliquerPoids(poidsAvant);
          plannerActiverAutopsie(autopsieAvant);
          setTestRandomSeed(null);
        }
      }

      /* Un plan DONNÉ face à la riposte adverse, comme le juge l'anticipation.
         Sert à l'autopsie d'un coup que l'IA n'a pas choisi : « et la ligne du
         joueur, combien la riposte la punit-elle ? ». Le plan est une liste
         d'actions au format du planner (champ `detail` d'`analyser`). */
      function selfplayRobustesse(json, plan, { graine = 1, grille = null, poids = null } = {}) {
        if (grille && GRID !== grille) setBoardSize(grille);
        const clone = JSON.parse(json);
        setTestRandomSeed(graine);
        const poidsAvant = selfplayAppliquerPoids(poids);
        try {
          return withSimulatedState(clone, () => {
            const joueur = state.currentPlayer;
            for (const action of plan) {
              if (!plannerAppliquerAction(action)) return { erreur: `action refusée : ${action.type}` };
            }
            const note = evaluateStrategicState(joueur);
            plannerCoupuresMagie = 0;
            const robustesse = plannerEvaluerRobustesse({ etat: structuredClone(state), note, plan }, joueur);
            return { noteFinTour: Math.round(note), noteRobuste: Math.round(robustesse.note),
              menace: robustesse.menace, riposte: robustesse.riposte, garantie: robustesse.garantie,
              coupee: !!robustesse.coupee, magieCoupee: plannerCoupuresMagie };
          });
        } finally {
          selfplayAppliquerPoids(poidsAvant);
          setTestRandomSeed(null);
        }
      }

      /* Départ en MODE PERSONNALISÉ : la mise en place entière (îles puis
         gardiens, en serpentin) est jouée par decisionDraft — la même décision
         que dans la partie réelle — chaque joueur avec ses propres poids.
         `expert` choisit la logique Expert ou historique, `poids` les réglages
         de PLAN_POIDS prêtés pendant ses choix (ex. { draftExpert: 0 }). */
      function selfplayDepartPerso(graine, { iles = 4, gardiens = 2, poids = [null, null],
                                            expert = [true, true], libre = false, rotation = null, regles = null } = {}) {
        const depart = canonicalDepart();
        setTestRandomSeed(graine);
        try {
          return withSimulatedState(depart, () => {
            state.rules = { allowDissolve: false, islandLimitPerPlayer: 0,
              shapeLimitPerOwner: SHAPE_LIMIT_PER_OWNER_DEFAULT,
              // Placement libre des gardiens (option du Personnalisé).
              ...(libre ? { placementGardiensLibre: true } : {}),
              // Options de partie à tester (ex. { armeeTerrain: true }).
              ...(regles || {}) };
            // But de la Rotation (ex. { but: "balises" }) : posé avant la mise
            // en place, comme dans le Personnalisé.
            if (rotation) {
              state.rotation = null;
              rotationInstaller(rotation);
            }
            state.startingBoardMode = "custom";
            state.players.forEach(joueur => {
              joueur.deck = shuffle([...joueur.deck, ...joueur.hand, ...(joueur.discard || [])]
                .map(carte => ({ ...carte, used: false, fromStash: false })));
              joueur.hand = [];
              joueur.discard = [];
            });
            state.characters = [];
            state.islands = [];
            state.nextIslandId = 1;
            state.nextCharId = 100;
            state.draft = {
              islandsPerPlayer: iles, guardiansPerPlayer: gardiens,
              order: buildDraftOrder(state.players.length, iles + gardiens), index: 0,
              placedIslands: new Array(state.players.length).fill(0),
              placedGuardians: new Array(state.players.length).fill(0)
            };
            let pick;
            while ((pick = draftCurrentPick())) {
              state.currentPlayer = pick.player;
              const memoire = selfplayAppliquerPoids(poids[pick.player]);
              try {
                appliquerDecisionDraft(decisionDraft(!!expert[pick.player]));
              } finally {
                selfplayAppliquerPoids(memoire);
              }
              state.draft.index++;
            }
            // Même ouverture que finishCustomDraft + beginTurn, sans rendu.
            state.draft = null;
            state.currentPlayer = 0;
            state.turn = 1;
            state.round = 1;
            selfplayChoixDepart(poids);
            const entrant = state.players[0];
            drawCards(entrant, cartesPiocheesParTour());
            state.islandPlacedThisTurn = islandLimitReachedForPlayer(0) || poseImpossiblePour(0);
            state.centerCrownTakenThisTurn = false;
            faireEntrerCouronnesEnAttente();
            if (rotation) rotationOuvertureSansIle();
            state.phase = "ACTION_SELECT";
            return snapshotState();
          });
        } finally {
          setTestRandomSeed(null);
        }
      }

      /* =====================================================================
         JOUER À LA MAIN CONTRE L'EXPERT, EN SIMULATION

         Trois aides pour un joueur qui pilote un camp depuis la console ou un
         script : voir le plateau, lister les coups légaux, jouer une séquence
         puis passer la main. L'Expert joue ses tours par `tour`, exactement
         comme en self-play. Mêmes noyaux de règle que la partie réelle
         (fidélité vérifiée par verif-fidelite-partie).
         ===================================================================== */
      /* Départ PROPRE d'une partie classique : plateau vide, couronnes au
         sanctuaire, scores et réserves à zéro, paquets remélangés par la
         graine, cinq cartes au premier joueur. */
      function selfplayDepartPropre(graine, premier = 0) {
        const depart = canonicalDepart();
        setTestRandomSeed(graine);
        try {
          return withSimulatedState(depart, () => {
            // Réserve physique comprise : aucune carte de la partie en cours.
            selfplayPaquetsCanoniques();
            state.players.forEach(joueur => { joueur.score = 0; });
            state.islands = [];
            state.characters = [];
            state.nextIslandId = 1;
            state.nextCharId = 100;
            state.artifact = { id: "crown-1", r: CENTER.r, c: CENTER.c, carrierId: null, active: true };
            state.secondArtifact = { id: "crown-2", r: CENTER.r, c: CENTER.c, carrierId: null, active: false };
            state.couronnesEnAttente = [];
            state.turn = 1;
            state.round = 1;
            state.winner = null;
            state.phase = "ACTION_SELECT";
            state.islandPlacedThisTurn = false;
            state.centerCrownTakenThisTurn = false;
            state.aiDifficulty = "expert";
            state.currentPlayer = premier;
            drawCards(state.players[premier], 5);
            return snapshotState();
          });
        } finally {
          setTestRandomSeed(null);
        }
      }

      function selfplayVoir(json) {
        return withSimulatedState(JSON.parse(json), () => {
          const lignes = [];
          const entete = "    " + Array.from({ length: GRID }, (_, c) => String(c).padStart(3)).join("");
          lignes.push(entete);
          const valid = state.players.map(p => new Set(crownValidationCellsForPlayer(p).map(([r, c]) => key(r, c))));
          for (let r = 0; r < GRID; r++) {
            let ligne = String(r).padStart(3) + " ";
            for (let c = 0; c < GRID; c++) {
              const g = characterAt(r, c);
              const couronne = looseArtifactAt(r, c);
              const ile = islandAt(r, c);
              let fond = !isLand(r, c) ? " . " : isSanctuary(r, c) ? " S " : villageAt(r, c) ? " V " : ile ? (ile.owner === 0 ? " o " : " x ") : " # ";
              if (valid[0].has(key(r, c)) && isLand(r, c)) fond = fond.replace(/ (.) /, "[$1]");
              else if (valid[1].has(key(r, c)) && isLand(r, c)) fond = fond.replace(/ (.) /, "{$1}");
              if (g) fond = (g.player === 0 ? " A" : " B") + (characterCarriesCrown(g.id) ? "*" : " ");
              else if (couronne) fond = " * ";
              ligne += fond;
            }
            lignes.push(ligne);
          }
          const joueurs = state.players.map(p => ({
            id: p.id, score: p.score || 0,
            main: (p.hand || []).filter(c => !c.used).map(c => c.action),
            reserve: { ...(p.stash || {}) },
            validation: crownValidationCellsForPlayer(p)
          }));
          return {
            tour: state.turn, trait: state.currentPlayer, vainqueur: state.winner ?? null,
            ilePosee: !!state.islandPlacedThisTurn,
            plateau: lignes.join("\n"),
            legende: "A = mes gardiens (J0), B = Expert (J1), * = couronne (A*/B* = porteur), o/x = îles J0/J1, S sanctuaire, V village, [..] validation J0, {..} validation J1, . vide",
            joueurs,
            gardiens: state.characters.map(g => ({ id: g.id, j: g.player, r: g.r, c: g.c, porte: !!characterCarriesCrown(g.id) })),
            couronnes: activeArtifacts().map(a => ({ id: a.id, r: a.r, c: a.c, porteur: a.carrierId })),
            enAttente: [...(state.couronnesEnAttente || [])],
            iles: state.islands.map(i => ({ id: i.id, j: i.owner, forme: i.shapeKey, cells: i.cells }))
          };
        });
      }

      function selfplayCoups(json, { poses = false, pres = null, rayon = 2 } = {}) {
        return withSimulatedState(JSON.parse(json), () => avecGrilleTerre(() => {
          const moi = state.currentPlayer;
          const joueur = state.players[moi];
          const budgetMove = availableActionCount("MOVE", joueur);
          const budgetPush = availableActionCount("PUSH", joueur);
          const deplacements = {};
          for (const g of plannerGardiensDe(moi)) {
            if (budgetMove < 1) break;
            const portee = movementRange(g, budgetMove);
            deplacements[g.id] = [...portee].map(k => [k, portee.costs.get(k)]).sort((a, b) => a[1] - b[1]);
          }
          const poussees = [];
          for (const g of plannerGardiensDe(moi)) {
            for (const [r, c] of orthogonalNeighbors(g.r, g.c)) {
              const cible = characterAt(r, c);
              const couronne = cible ? null : looseArtifactAt(r, c);
              if (!cible && !couronne) continue;
              if (cible && cible.player === moi) continue;
              const vus = new Set();
              for (let force = 1; force <= budgetPush; force++) {
                const plan = resoudrePousseeBloc(r, c, r - g.r, c - g.c, force);
                if (!plan) continue;
                const e = plan.mouvements.map(mv => `${mv.kind}:${mv.id}:${mv.to}:${mv.chute ? 1 : 0}`).join("|");
                if (vus.has(e)) continue;
                vus.add(e);
                poussees.push({ action: { type: "PUSH", pusherId: g.id, r, c, force },
                  effet: plan.mouvements.map(mv => `${mv.kind === "crown" ? "couronne" : mv.id} ${mv.from}→${mv.to}${mv.chute ? " CHUTE" : ""}`).join(", ") });
              }
            }
          }
          const gratuites = plannerTransitionsGratuites(moi);
          const magie = availableActionCount("MAGIC", joueur) > 0 ? plannerCandidatsMagic(moi) : [];
          let listePoses = [];
          if (poses && !state.islandPlacedThisTurn) {
            listePoses = (findAutomaticIslandPlacement(moi, PLAN_POSE_ENUM_MAX) || [])
              .filter(p => !pres || p.cells.some(([r, c]) => Math.abs(r - pres[0]) + Math.abs(c - pres[1]) <= rayon))
              .map(p => ({ type: "POSE", shapeKey: p.shapeKey, cells: p.cells, relCells: p.relCells, anchor: p.anchor, owner: moi }));
          }
          return { joueur: moi, main: { MOVE: budgetMove, PUSH: budgetPush, MAGIC: availableActionCount("MAGIC", joueur) },
            deplacements, poussees, gratuites, magie, poses: listePoses };
        }));
      }

      function selfplayJouerHumain(json, actions, { apercu = false } = {}) {
        return withSimulatedState(JSON.parse(json), () => {
          const moi = state.currentPlayer;
          const journal = [];
          for (const [i, action] of (actions || []).entries()) {
            const ok = plannerAppliquerAction(action);
            if (!ok) return { erreur: `action ${i} refusée : ${JSON.stringify(action)}`, journal };
            journal.push(action.type);
          }
          // Aperçu : la position après ces actions, sans finir le tour.
          if (apercu) return { etat: snapshotState(), journal };
          if (!obligationIleRemplie() && !poseImpossiblePour(moi)) {
            return { erreur: "la pose d'île est obligatoire ce tour", journal };
          }
          const continuer = selfplayTransitionTour();
          return { etat: snapshotState(), journal, fin: !continuer, vainqueur: state.winner ?? null, tour: state.turn };
        });
      }

      /* Gardiens de `joueur` que l'adversaire, au trait avec ses VRAIES
         cartes (main tirée + réserve), peut éjecter ce tour-ci d'un seul
         déplacement de gardien puis d'une poussée — et ce que le planner en
         pensait avec le budget qu'il prête à l'adversaire (gravité). Sert à
         mesurer les gardiens laissés exposés ; la MAGIE n'est pas comptée. */
      function selfplayExposes(json, joueur, poids = null) {
        const memoire = selfplayAppliquerPoids(poids);
        try {
          return withSimulatedState(JSON.parse(json), () => avecGrilleTerre(() => {
            const adverse = state.players[state.currentPlayer];
            const move = availableActionCount("MOVE", adverse);
            const push = availableActionCount("PUSH", adverse);
            const reel = { move, push, forceMax: Math.min(push, PLAN_POIDS.pousseeLongue || 1),
              portees: plannerPorteesAdverses(joueur, move) };
            const forces = plannerGardiensDe(joueur).map(g =>
              push > 0 ? plannerForceExpulsion(joueur, g.r, g.c, reel) : 0);
            /* La gravité se juge comme l'IA l'a vue : AVANT la pioche adverse.
               Remise de la main dans la pioche (composition seule compte). */
            const main = adverse.hand, pioche = adverse.deck;
            adverse.deck = [...(pioche || []), ...(main || []).filter(carte => !carte.used)];
            adverse.hand = [];
            try {
              return plannerGardiensDe(joueur).map((g, i) => ({
                id: g.id, r: g.r, c: g.c, porteur: characterCarriesCrown(g.id),
                forceReelle: forces[i],
                graviteVue: plannerGraviteExpulsion(joueur, g.r, g.c, !characterCarriesCrown(g.id)),
                mainReelle: { move, push }, reserve: { ...(adverse.stash || {}) }
              }));
            } finally {
              adverse.hand = main;
              adverse.deck = pioche;
            }
          }));
        } finally {
          selfplayAppliquerPoids(memoire);
        }
      }

      /* La note d'une position vue par `joueur`, terme par terme, sans rien
         jouer ni changer le trait : sert à comprendre l'écart entre ce que
         l'IA prévoyait et ce qui est arrivé. */
      function selfplayEvaluer(json, joueur, { poids = null } = {}) {
        const memoire = selfplayAppliquerPoids(poids);
        try {
          return withSimulatedState(JSON.parse(json), () => avecGrilleTerre(() => evaluerAvecDetail(joueur)));
        } finally {
          selfplayAppliquerPoids(memoire);
        }
      }

      /* Place d'intervention de `joueur` près de chaque village adverse
         (plannerPlaceIntervention), sans plafond : outil de mesure. */
      function selfplayPlace(json, joueur, plafond = 999) {
        return withSimulatedState(JSON.parse(json), () => avecGrilleTerre(() => {
          const adverse = plannerAdversaire(joueur);
          if (!adverse) return [];
          return villagesForPlayer(state.players[adverse.id]).map(v => {
            const cases = cornerCrownCellsForVillage(v);
            return { village: [v.r, v.c], poses: plannerPlaceIntervention(joueur, cases, plafond) };
          });
        }));
      }

      window.ILYOS_SELFPLAY = {
        place: selfplayPlace,
        exposes: selfplayExposes,
        evaluer: selfplayEvaluer,
        departPerso: selfplayDepartPerso,
        analyser: selfplayAnalyser,
        robustesse: selfplayRobustesse,
        fidelitePartie: benchFidelitePartie,
        empreintePlateau,
        partie: selfplayPartie,
        tournoi: selfplayTournoi,
        depart: canonicalDepart,
        departMelange: selfplayDepartMelange,
        tour: selfplayTourIsole,
        tourControle: selfplayTourControle,
        departPropre: selfplayDepartPropre,
        voir: selfplayVoir,
        coups: selfplayCoups,
        jouer: selfplayJouerHumain
      };

      window.ILYOS_BENCH = {
        /* Une action coûte-t-elle une carte ? La réponse du MOTEUR, pour que
           les bancs ne recopient plus leur propre liste — celle de
           verif-profondeur-gratuite avait oublié le dépôt, puis aurait oublié
           le vol. */
        actionGratuite: type => plannerActionGratuite({ type }),
        // Murs étoilés (murs.js) : poser, pousser, tourner sans interface.
        murs: benchMurs(),
        poussee: benchPoussee,
        validation: benchValidation,
        reserve: benchReserve,
        transitionReserve: benchTransitionReserve,
        termeReserve: benchTermeReserve,
        /* Rendre la main à un HUMAIN sur la position courante.

           Charger une position de banc laisse toujours le trait à l'IA :
           `canLocalPlayerAct()` refuse alors le moindre clic, et il devient
           impossible de vérifier à la souris ce qu'on vient de corriger. Ce
           n'est pas une règle du jeu, c'est l'interrupteur qui manquait pour
           pouvoir tester. */
        mainAuJoueur: (id = 0) => {
          if (!state) return null;
          state.players.forEach(j => { j.isAI = false; });
          state.currentPlayer = Math.max(0, Math.min(id, state.players.length - 1));
          state.inputLocked = false;
          state.aiThinking = false;
          state.winner = state.winner ?? null;
          aiRunToken++;
          renderAll();
          return { joueur: state.currentPlayer, phase: state.phase };
        },
        candidatsPose: benchCandidatsPose,
        evaluation: benchEvaluation,
        run: benchRunPuzzle,
        /* RELAIS ENTRE DEUX BUILDS — self-play croisé.

           Une partie fait jouer les deux IA dans la MÊME page : impossible d'y
           opposer deux versions du jeu. Le relais contourne cela en transportant
           l'état d'un build à l'autre entre chaque tour, chaque camp jouant
           toujours dans le build qui l'incarne.

           Réservé à la comparaison de versions. Ne sert jamais en jeu. */
        etatComplet: () => snapshotState(),
        /* LA VUE 2D est un vrai consommateur de ce point d'entrée, pas
           seulement un banc : elle lit l'état par etatComplet() et relaie ses
           clics en cliquant la case correspondante du plateau d'origine. Or une
           poussée qui ÉJECTE hors du plateau n'a pas de case d'arrivée — il n'y
           a rien à cliquer, et c'est le coup gagnant de six énigmes. Elle a
           donc besoin d'exécuter une option de poussée par son identifiant, ce
           qu'aucun geste sur la grille ne peut exprimer.

           EXÉCUTER, pas MESURER : ce point d'entrée s'appelait lui aussi
           `poussee` et écrasait donc en silence `benchPoussee` déclaré plus
           haut dans le même objet — la dernière clé gagne. scripts/verif-poussee.js
           recevait `false` au lieu d'un relevé d'arrivées et plantait : la règle
           de poussée n'avait plus de preuve automatique. Les deux noms disent
           maintenant ce que chacun fait. */
        executerPoussee: optionId => executeUnifiedPushOption(optionId),
        jouerUnTour: async (json) => {
          if (json) applyStateSnapshot(JSON.parse(json));
          state.undoHistory = [];
          state.inputLocked = false;
          state.aiThinking = false;
          state.turnTransitioning = false;
          // Seul le joueur au trait est piloté : sinon beginTurn() enchaînerait
          // aussitôt le tour suivant dans ce build-ci, alors qu'il appartient à
          // l'autre.
          state.players.forEach((p, i) => {
            p.isAI = i === state.currentPlayer;
            p.aiDifficulty = i === state.currentPlayer ? "expert" : null;
          });
          const token = ++aiRunToken;
          await runAITurn(token);
          await sleep(700);
          return { etat: snapshotState(), vainqueur: state.winner ?? null, tour: state.turn };
        },
        plan: benchInspecterPlan,
        /* Coupe l'anticipation adverse pour un camp : ce camp joue alors
           exactement comme Expert V2. Réservé au self-play comparatif. */
        anticipation: (joueur, actif) => {
          if (actif === false) plannerSansAnticipation.add(joueur);
          else plannerSansAnticipation.delete(joueur);
          return [...plannerSansAnticipation];
        },
        reinitialiser: benchReinitialiser,
        fidelite: benchFidelite,
        build: benchBuildSnapshot,
        observe: benchObserveState,
        seed: setTestRandomSeed,
        seeded: isTestRandomSeeded,
        /* Tirage brut, pour vérifier le générateur lui-même : c'est
           exactement la fonction que consomment shuffle(), createDeck() et les
           départages de l'IA. */
        tirage: () => gameRandom(),
        /* Contrôle du rythme : les temporisations de l'IA sont cosmétiques
           (lisibilité du tour pour un spectateur humain). Les réduire pendant
           le banc d'essai ne change aucune décision, seulement la durée. */
        vitesse: (facteur = 1) => { benchSpeedFactor = Math.max(0, Number(facteur) || 0); return benchSpeedFactor; }
      };

      /* Pour la couche d'animation de la pioche (js/card-cycle-animation-v10.js),
         qui vit hors de cette fermeture : le numéro du tour du joueur actif et
         le son d'une carte. `state.turn` compte les tours de tous, dans
         l'ordre : les n premiers sont le premier tour de chacun, quel que soit
         celui qui commence (`state.round` se lit de la même façon, voir
         mancheDuTour dans regles.js). */
      window.ILYOS_PIOCHE = {
        tourJoueur: () => (state && Number.isFinite(state.turn)
          ? Math.floor((state.turn - 1) / Math.max(1, state.players?.length || 1)) + 1
          : 0),
        son: type => playSfx(type)
      };

      window.ILYOS_TEST = {
        /* Banc : ramener le temps restant du tour (alerte des 30 s). */
        tempsRestant: secondes => {
          if (!state?.turnDeadline) return false;
          state.turnDeadline = Date.now() + secondes * 1000;
          return true;
        },
        launchSpiral: launchIlyosSpiralDiagnostic,
        playSpiral: launchIlyosSpiralAutoplay,
        playAIvsAI: launchIlyosAIvsAI,
        startAutoplay: startIlyosAutoplay,
        stopAutoplay: stopIlyosAutoplay,
        report: collectIlyosDiagnosticReport,
        refresh: showIlyosDiagnosticPanel,
        autoplay: ILYOS_AUTOPLAY,
        /* Pour les tests de bout en bout d'une partie humain contre IA (voir
           tests/defaites-expert.spec.js) : terminer le tour humain comme le
           ferait le minuteur (pose automatique), et faire marquer une couronne
           à un joueur par le vrai chemin de validation. */
        terminerTourHumain: () => {
          if (!state || state.winner !== null || currentPlayer().isAI) return false;
          endTurn(true);
          return true;
        },
        marquer: (joueurId) => {
          const joueur = state && state.players[joueurId];
          if (!joueur || state.winner !== null) return null;
          scoreCrownForPlayer(joueur, null);
          return joueur.score;
        },
        joueurCourant: () => state ? { id: state.currentPlayer, ia: !!currentPlayer().isAI, tour: state.turn } : null,
        /* Gardiens : joueur qui les commande (char.player) et camp d'origine,
           distincts en 2 contre 2 à gardiens communs (rules-core.js). */
        gardiens: () => state ? state.characters.map(ch => ({ id: ch.id, joueur: ch.player, camp: proprietaireGardien(ch) })) : null,
        gardiensPartages: () => gardiensPartages(),
        /* Plateau et mise en place (tests/creer-son-duel.spec.js). */
        plateau: () => state ? {
          taille: GRID, phase: state.phase, trait: state.currentPlayer,
          miseEnPlace: state.draft ? { miroir: !!state.draft.miroir, index: state.draft.index, total: state.draft.order.length } : null,
          iles: state.islands.map(i => ({ id: i.id, proprietaire: i.owner, cases: i.cells.map(([r, c]) => [r, c]) })),
          gardiens: state.characters.map(ch => ({ joueur: ch.player, r: ch.r, c: ch.c })),
          villages: state.players.map(j => villagesForPlayer(j).map(v => [v.r, v.c]))
        } : null,
        joueurs: () => state ? state.players.map(j => ({ id: j.id, nom: j.name, ia: !!j.isAI,
          difficulte: j.aiDifficulty, villages: villagesForPlayer(j).map(v => [v.r, v.c]), score: j.score,
          couleur: j.color, heros: j.heros || null })) : null,
        /* Audition des bruitages sans avoir à provoquer la situation de jeu
           correspondante — indispensable pour régler un son : une chute ou une
           victoire sont autrement pénibles à déclencher à volonté.
           ILYOS_TEST.sfx("island") joue le son ; sans argument, la liste des
           types disponibles est renvoyée. */
        // ILYOS_TEST.sfx("spawn", "lumiere") pour auditionner une variante.
        sfx: (type, variant) => {
          const types = ["card", "island", "spawn", "move", "push", "rotate", "magic",
            "crownTake", "crownDrop", "crown", "turn", "victory", "defeat", "draw", "fall", "error", "undo", "select"];
          if (!type) return types;
          playSfx(type, variant ? { variant } : undefined);
          return variant ? `${type} · ${variant}` : type;
        },
        /* Marche complète : ILYOS_TEST.walk(4) joue les quatre pas d'un trajet
           de quatre cases, à la cadence réelle de l'animation. Un pas isolé ne
           dit rien de la marche — c'est la répétition qu'il faut juger. */
        walk: (cells = 3) => {
          const count = Math.max(1, Math.min(12, Math.round(cells)));
          const startColumn = Math.max(0, Math.round((GRID - count) / 2));
          const path = Array.from({ length: count }, (unused, index) => [5, startColumn + index]);
          playMovePath(path, 140 + count * 340);
          return { cases: count, dureeMs: 140 + count * 340 };
        }
      };

      els.ilyosSpiralTestBtn?.addEventListener('click', launchIlyosSpiralDiagnostic);
      els.ilyosAIvsAITestBtn?.addEventListener('click', () => launchIlyosAIvsAI());

      els.startBtn.addEventListener("click", () => {
        pendingVisualMode = "alternative";
        startGame();
      });
      els.altStartBtn.addEventListener("click", () => {
        pendingVisualMode = "alternative";
        startGame();
      });
      els.rulesSetupBtn.addEventListener("click", () => els.rulesModal.classList.remove("hidden"));
      els.rulesBtn.addEventListener("click", () => els.rulesModal.classList.remove("hidden"));
      els.closeRulesBtn.addEventListener("click", () => els.rulesModal.classList.add("hidden"));
      els.rulesModal.addEventListener("click", e => { if (e.target === els.rulesModal) els.rulesModal.classList.add("hidden"); });

      els.board.addEventListener("wheel", handleBoardWheel, { passive: false });
      els.hand.addEventListener("wheel", handleActionWheel, { passive: false });
      els.boardWrap.addEventListener("click", cancelFromBackdrop);
      document.addEventListener("keydown", handleRotateKey);
      // Après handleRotateKey, qui garde la priorité sur les flèches quand une
      // île ou une rotation magique est en cours (voir handleCameraKey).
      document.addEventListener("keydown", handleCameraKey);
      // Échap : ferme d'abord une éventuelle fenêtre ouverte (règles, menu son) —
      // sans quoi Échap déclencherait une annulation de coup EN PLUS de fermer la
      // fenêtre au clic suivant, un comportement surprenant. Sinon, même geste que
      // le bouton "Annuler" (handleCancelButton gère déjà la bonne priorité entre
      // désélection en cours et annulation réelle d'action — voir turns.js).
      document.addEventListener("keydown", event => {
        if (event.key !== "Escape") return;
        if (els.rulesModal && !els.rulesModal.classList.contains("hidden")) {
          els.rulesModal.classList.add("hidden");
          return;
        }
        if (els.soundMenu && !els.soundMenu.classList.contains("hidden")) {
          closeSoundMenu();
          return;
        }
        // Menu de jeu (js/menu-jeu.js, bâti sur #hudV2GearPopover) : Échap le
        // referme. Il l'OUVRE aussi (demande de Taekun, 2026-10-16), mais en
        // dernier recours : d'abord abandonner une sélection, puis un geste de
        // manette en cours (choix de couronne) — un Échap qui ouvrait le menu
        // par-dessus ce geste bloquait la partie. L'annulation d'une action
        // jouée reste sur le bouton ↶.
        const menuJeu = document.getElementById("hudV2GearPopover");
        if (menuJeu && !menuJeu.classList.contains("hidden")) {
          closeHudV2Drawer();
          return;
        }
        const selectionEnCours = (state?.phase === "ACTION" && state?.selectedActionType)
          || ["PLACE_ISLAND", "DROP_TREASURE", "PICKUP_CROWN", "SMART_CHAR"].includes(state?.phase);
        if (!selectionEnCours) {
          if (manetteQuitterGeste()) return;
          const boutonMenu = document.getElementById("ov2Gear");
          if (state && boutonMenu && !boutonMenu.disabled && boutonMenu.getClientRects().length
            && !els.gameScreen.classList.contains("hidden") && !fenetreOuverte()) boutonMenu.click();
          return;
        }
        if (state?.inputLocked) return;
        handleCancelButton();
      });

      els.rotateLeftBtn.addEventListener("click", () => rotateSelectedIsland(-1));
      els.rotateRightBtn.addEventListener("click", () => rotateSelectedIsland(1));
      els.flipBtn?.addEventListener("click", () => flipSelectedIsland());
      els.cancelCardBtn.addEventListener("click", handleCancelButton);
      els.endTurnBtn.addEventListener("click", () => endTurn(false));

      // HUD V2 (Prompt 2/3) : wiring additif uniquement — chaque bouton
      // appelle exactement la meme fonction que l'ancien panneau (aucune
      // logique de jeu/camera/magie dupliquee ici, juste de nouveaux points
      // d'entree). Ecouteurs attaches une seule fois au boot, comme le reste
      // de ce fichier — pas de nouvelle boucle rAF/polling/MutationObserver.
      document.getElementById("hudV2IslandStatus")?.addEventListener("click", () => {
        // Pendant la pose, le bouton ÎLE rouvre le choix des formes : la forme
        // en cours est lâchée (comme « Changer d'île ») et le tiroir s'ouvre.
        if (state.phase === "PLACE_ISLAND" && !state.inputLocked && canLocalPlayerAct()) {
          clearUnifiedPushOptions();
          state.pendingDirectMoveTarget = null;
          quitterPlacementIle();
          const drawer = document.getElementById("hudV2IslandDrawer");
          drawer?.classList.remove("hidden");
          drawer?.setAttribute("aria-hidden", "false");
          document.getElementById("hudV2IslandStatus")?.setAttribute("aria-expanded", "true");
          return;
        }
        toggleHudV2Drawer("hudV2IslandDrawer", "hudV2IslandStatus");
      });
      // Délégation : #islandSelector est reconstruit à chaque renderIslandSelector().
      // Après le choix d'une forme, le drawer doit rester ouvert pendant
      // PLACE_ISLAND afin de rendre l'encadré de rotation immédiatement
      // accessible. On arrête aussi la propagation : renderAll() a déjà
      // remplacé le bouton cliqué et le listener document le prendrait sinon
      // pour un clic extérieur, puis refermerait le drawer dans la même frappe.
      document.getElementById("islandSelector")?.addEventListener("click", event => {
        if (!event.target.closest(".island-choice")) return;
        event.stopPropagation();
        const drawer = document.getElementById("hudV2IslandDrawer");
        drawer?.classList.remove("hidden");
        drawer?.setAttribute("aria-hidden", "false");
        document.getElementById("hudV2IslandStatus")?.setAttribute("aria-expanded", "true");
      });

      document.getElementById("hudV2InvokeBtn")?.addEventListener("click", () => commencerInvocationPortail());

      ["hudV2MoveCount", "hudV2PushCount", "hudV2MagicCount"].forEach((id, index) => {
        const type = ["MOVE", "PUSH", "MAGIC"][index];
        document.getElementById(id)?.addEventListener("click", () => {
          // Portails : pendant l'invocation, l'action désigne une carte payée.
          if (choisirPaiementPortail(type)) return;
          selectActionBatch(type, type === "PUSH" ? Math.max(1, state.pushForceChoice || 1) : 1);
        });
      });

      /* Survoler un bouton de rotation montre sa position ; le quitter rend
         celle qui était montrée avant ; le cliquer joue la rotation. */
      document.querySelectorAll("#hudV2MagicRow [data-magie-crans]").forEach(btn => {
        const crans = Number(btn.dataset.magieCrans);
        let avant = 0;
        btn.addEventListener("mouseenter", () => {
          avant = state?.magicPreviewSteps || 0;
          if (!btn.disabled) previsualiserRotationMagie(crans);
        });
        btn.addEventListener("mouseleave", () => previsualiserRotationMagie(avant));
        btn.addEventListener("click", () => { avant = crans; jouerRotationMagie(crans); });
      });
      document.getElementById("hudV2MagicDissolve")?.addEventListener("click", () => dissolveSelectedIsland());
      document.querySelectorAll("#hudV2MagicModes [data-magie-mode]").forEach(btn => {
        btn.addEventListener("click", () => choisirModeMagie(btn.dataset.magieMode));
      });
      document.getElementById("hudV2MagicConfirm")?.addEventListener("click", () => confirmMagicRotation());
      document.getElementById("hudV2MagicCancel")?.addEventListener("click", () => handleCancelButton());

      document.getElementById("hudV2PushForceMinus")?.addEventListener("click", () => hudV2PushForceStep(-1));
      document.getElementById("hudV2PushForcePlus")?.addEventListener("click", () => hudV2PushForceStep(1));

      // Menu secondaire unique (Prompt 3/3) : ⚙ remplace l'ancien bouton
      // caméra permanent. CAMÉRA garde le même délégué data-hud-camera que
      // la Passe 2 (setKayKitCameraMode()/snapKayKitView() inchangés). SON/
      // RÈGLES/NOUVELLE PARTIE sont les boutons réels #soundBtn/#rulesBtn/
      // #newGameBtn reparentés : leurs propres écouteurs (ci-dessous et plus
      // bas dans ce fichier) suffisent, celui-ci ferme juste le popover après.
      document.getElementById("hudV2GearBtn")?.addEventListener("click", () => {
        toggleHudV2Drawer("hudV2GearPopover", "hudV2GearBtn");
      });
      document.getElementById("hudV2GearPopover")?.addEventListener("click", event => {
        const renderTarget = event.target.closest("[data-hud-render]");
        if (renderTarget) {
          applyBoardRenderMode(renderTarget.dataset.hudRender);
          closeHudV2Drawer();
          return;
        }
        const cameraTarget = event.target.closest("[data-hud-camera]");
        if (cameraTarget) {
          const mode = cameraTarget.dataset.hudCamera;
          if (mode === "auto" || mode === "free") setKayKitCameraMode(mode);
          else if (mode === "front") snapKayKitView("front");
          else if (mode === "iso") snapKayKitView("isometric");
          closeHudV2Drawer();
          return;
        }
        // Infos techniques : replie/déplie SEULEMENT cette sous-section,
        // sans fermer tout le popover ⚙ (l'utilisateur peut vouloir la
        // consulter en gardant CAMÉRA/SON/RÈGLES accessibles juste au-dessus).
        const techToggle = event.target.closest("#hudV2TechToggle");
        if (techToggle) {
          const techInfo = document.getElementById("hudV2TechInfo");
          const willOpen = techInfo?.classList.contains("hidden");
          techInfo?.classList.toggle("hidden", !willOpen);
          techInfo?.setAttribute("aria-hidden", String(!willOpen));
          techToggle.setAttribute("aria-expanded", String(!!willOpen));
          return;
        }
        // Ciel : même repli/dépli que Infos techniques, indépendant. Peuple le
        // menu déroulant à la première ouverture seulement (KAYKIT_SKY_BAND_VARIANTS
        // ne change jamais en cours de partie, inutile de le refaire à chaque clic).
        const skyToggle = event.target.closest("#hudV2SkyToggle");
        if (skyToggle) {
          const skyPanel = document.getElementById("hudV2SkyPanel");
          const willOpen = skyPanel?.classList.contains("hidden");
          if (willOpen) renderHudV2SkyOptions();
          skyPanel?.classList.toggle("hidden", !willOpen);
          skyPanel?.setAttribute("aria-hidden", String(!willOpen));
          skyToggle.setAttribute("aria-expanded", String(!!willOpen));
          return;
        }
        // #soundBtn est volontairement exclu : openSoundMenu() positionne le
        // panneau son via getBoundingClientRect() du bouton dans un rAF
        // différé (audio.js) — fermer le popover ⚙ tout de suite le
        // masquerait avant cette lecture (rect à zéro). Le popover ⚙ se
        // referme de toute façon au clic suivant, en dehors (voir plus bas).
        if (event.target.closest("#rulesBtn, #newGameBtn")) closeHudV2Drawer();
      });

      document.getElementById("hudV2HandCount")?.addEventListener("click", () => {
        toggleHudV2Drawer("hudV2HandPopover", "hudV2HandCount");
      });

      // Sélecteur de ciel : liste construite depuis KAYKIT_SKY_BAND_VARIANTS
      // (kaykit3d.js, même IIFE) — une seule source, jamais dupliquée en dur ici.
      // Peuplé à la première ouverture du panneau (voir le toggle ci-dessus).
      function renderHudV2SkyOptions() {
        const select = document.getElementById("hudV2SkyVariant");
        if (!select || select.dataset.peuple === "1") {
          if (select) select.value = kaykitSkyBandActiveVariant;
          return;
        }
        select.dataset.peuple = "1";
        select.innerHTML = Object.entries(KAYKIT_SKY_BAND_VARIANTS)
          .map(([cle, spec]) => `<option value="${cle}">${spec.label}</option>`)
          .join("");
        select.value = kaykitSkyBandActiveVariant;
        // Le sélecteur d'horizon reflète le choix retenu (il survit au
        // rechargement) plutôt que le premier <option> écrit dans le HTML.
        const horizon = document.getElementById("hudV2Horizon");
        if (horizon) horizon.value = kaykitHorizonActif;
      }
      document.getElementById("hudV2SkyVariant")?.addEventListener("change", event => {
        window.ILYOS_SKY?.variante(event.target.value);
      });

      // Sélecteur d'horizon : les deux écoles coexistent tant que le choix
      // artistique n'est pas tranché (voir KAYKIT_HORIZON_DEFAUT, kaykit3d.js).
      // Les <option> sont écrites dans index.html — deux valeurs fixes, pas une
      // liste à générer.
      document.getElementById("hudV2Horizon")?.addEventListener("change", event => {
        window.ILYOS_SKY?.lointain(event.target.value);
      });

      document.addEventListener("click", event => {
        const island = document.getElementById("hudV2IslandDrawer");
        const gear = document.getElementById("hudV2GearPopover");
        const hand = document.getElementById("hudV2HandPopover");
        const islandBtn = document.getElementById("hudV2IslandStatus");
        const gearBtn = document.getElementById("hudV2GearBtn");
        const handBtn = document.getElementById("hudV2HandCount");
        const insideAny = [island, gear, hand].some(el => el && el.contains(event.target));
        // BUG CORRIGÉ : ces boutons contiennent des <span> enfants (icône +
        // mot, voir renderHudV2()) — un clic dessus donne event.target = le
        // span, jamais le bouton lui-même. Avec une égalité stricte
        // (=== event.target), "onTrigger" restait faux, et ce même listener
        // refermait le drawer/popover DANS LA MÊME frappe que celle qui
        // venait de l'ouvrir (l'ouverture, elle, passe par le listener direct
        // du bouton ligne ~357, qui tourne AVANT que cet événement ne
        // remonte jusqu'à document). .contains() couvre aussi les enfants.
        // Les déclencheurs du HUD organique comptent AUSSI. Ils ne font que relayer
        // le clic vers les boutons d'origine (voir hud-organique-v2.js), mais c'est bien
        // sur EUX que le clic réel atterrit : sans les lister ici, ce listener refermait
        // le popover dans la même frappe que celle qui venait de l'ouvrir — exactement le
        // bug décrit juste au-dessus, sous une autre forme.
        const islandBtnOv2 = document.getElementById("ov2Island");
        const gearBtnOv2 = document.getElementById("ov2Gear");
        const onTrigger = [islandBtn, gearBtn, handBtn, islandBtnOv2, gearBtnOv2]
          .some(el => el && el.contains(event.target));
        if (!insideAny && !onTrigger) closeHudV2Drawer();
      });

      els.soundBtn.addEventListener("click", toggleSoundMenu);
      els.closeSoundMenuBtn.addEventListener("click", closeSoundMenu);
      els.soundToggleBtn.addEventListener("click", event => {
        event.stopPropagation();
        toggleSoundEnabled();
      });
      els.masterVolumeSlider.addEventListener("input", event => setSoundSetting("master", Number(event.target.value)));
      els.musicVolumeSlider.addEventListener("input", event => setSoundSetting("music", Number(event.target.value)));
      els.effectsVolumeSlider.addEventListener("input", event => setSoundSetting("effects", Number(event.target.value)));
      els.effectsVolumeSlider.addEventListener("change", () => playSfx("magic"));
      els.musicTrackSelect.addEventListener("change", event => setMusicTrack(event.target.value));
      /* Banc d'écoute (#sfxLab dans index.html) : un clic joue le bruitage
         correspondant. Délégation plutôt qu'un écouteur par bouton, pour que
         l'ajout d'un son dans le HTML suffise.
         Le son est joué même si le joueur a coupé le son général — sinon le
         banc ne sert à rien précisément quand on veut vérifier un réglage. */
      document.getElementById("sfxLab")?.addEventListener("click", event => {
        const button = event.target.closest("[data-sfx], [data-walk]");
        if (!button) return;
        event.stopPropagation();

        // ambientEnabled ne suffit pas : c'est updateSoundLevels() qui remonte
        // réellement masterGain, mis à zéro quand le son est coupé.
        const restoreMuted = !ambientEnabled;
        if (restoreMuted) { ambientEnabled = true; updateSoundLevels(); }
        if (button.dataset.walk) window.ILYOS_TEST.walk(Number(button.dataset.walk));
        else playSfx(button.dataset.sfx, button.dataset.variant ? { variant: button.dataset.variant } : undefined);
        if (restoreMuted) setTimeout(() => { ambientEnabled = false; updateSoundLevels(); }, 2600);

        button.classList.add("ilyos-sfx-playing");
        setTimeout(() => button.classList.remove("ilyos-sfx-playing"), 320);
      });
      els.kaykitCacheBtn?.addEventListener("click", event => {
        event.stopPropagation();
        verifyAndCacheKayKit();
      });
      els.soundMenu.addEventListener("click", event => event.stopPropagation());
      document.addEventListener("click", event => {
        if (!els.soundMenu.classList.contains("hidden") && !els.soundMenu.contains(event.target) && event.target !== els.soundBtn) {
          closeSoundMenu();
        }
      });
      window.addEventListener("resize", positionSoundMenu);

      els.newGameBtn.addEventListener("click", () => {
        if (confirm("Revenir à la configuration ? La partie en cours restera disponible dans « Reprendre ».")) resetToSetup();
      });
      els.copyRoomCodeBtn.addEventListener("click", copyOnlineRoomCode);
      els.reconnectOnlineBtn.addEventListener("click", reconnectOnlineNow);

      els.replayBtn.addEventListener("click", replay);
      els.backSetupBtn.addEventListener("click", resetToSetup);


      document.body.dataset.islandStyle = "D";
      loadSoundSettings();
      updateSoundUI();

      window.addEventListener("beforeunload", event => {
        if (!state || state.winner !== null) return;
        if (state.onlineMode) saveOnlineSession();
        else saveLocalSessionNow();
        event.preventDefault();
        event.returnValue = "";
      });

      window.addEventListener("error", event => {
        console.error("ILYOS", event.error || event.message);
        if (state && !state.inputLocked) {
          showToast("Une erreur a été interceptée. La partie a été sauvegardée.");
          if (state.onlineMode) saveOnlineSession();
          else saveLocalSessionNow();
        }
      });

      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          if (state?.onlineMode) saveOnlineSession();
          else saveLocalSessionNow();
        }
      });

      renderSetupFields();

      window.addEventListener("error", event => {
        console.error("ILYOS runtime error", event.error || event.message);
        const status = document.querySelector(".kaykit-status");
        if (status) { status.textContent = "Erreur détectée · le plateau HTML de secours reste jouable"; status.classList.add("loaded"); }
      });
      window.addEventListener("unhandledrejection", event => {
        console.error("ILYOS promise error", event.reason);
      });
    })();
