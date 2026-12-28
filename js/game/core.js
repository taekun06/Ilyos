      let toastTimer = null;
      let lastWheelAt = 0;
      let lastKeyRotateAt = 0;
      const STATE_SCHEMA_VERSION = 22;
      const LOCAL_STORAGE_KEY = "ilyos-local-session-v22";
      const ONLINE_STORAGE_KEY = "ilyos-online-session-v1";
      const AI_LEVELS = {
        easy: {
          label: "Facile",
          actionLimit: 1,
          thinkDelay: 900,
          actionDelay: 520,
          maxMoveCost: 1,
          pushProbability: .22,
          magicProbability: .16,
          pushMax: 1,
          placementShortlist: 22,
          randomness: 2.2,
          crownTactics: 0
        },
        normal: {
          label: "Normal",
          actionLimit: 5,
          thinkDelay: 620,
          actionDelay: 280,
          maxMoveCost: 4,
          pushProbability: .66,
          magicProbability: .70,
          pushMax: 2,
          placementShortlist: 6,
          randomness: .28,
          crownTactics: 1
        },
        hard: {
          label: "Difficile",
          actionLimit: 7,
          thinkDelay: 430,
          actionDelay: 210,
          maxMoveCost: 5,
          pushProbability: .84,
          magicProbability: .88,
          pushMax: 4,
          placementShortlist: 3,
          randomness: .08,
          crownTactics: 2
        },
        expert: {
          label: "Expert stratège",
          actionLimit: 13,
          thinkDelay: 340,
          actionDelay: 120,
          maxMoveCost: 13,
          pushProbability: 1,
          magicProbability: 1,
          pushMax: 13,
          placementShortlist: 1,
          randomness: 0,
          crownTactics: 12,
          globalPlanning: true,
          defensePriority: 6.5,
          crownPriority: 8.5,
          denyScorePriority: 11,
          avoidWaste: true
        }
      };

      let turnTimerInterval = null;
      let aiRunToken = 0;

      let onlinePeer = null;
      let onlineConnection = null;
      let onlineRole = null;
      let onlineRoomCode = "";
      let onlineLocalName = "";
      let pendingOnlineStartingBoard = "classic";
      let pendingOnlineStartingPreset = "open";
      let pendingOnlineBoardSize = DEFAULT_BOARD_SIZE;
      // 0 = aucune limite de temps (défaut). L'hôte seul décide de la valeur.
      let pendingOnlineTurnDuration = 0;
      let localPlayerIndex = null;
      let onlineConnected = false;
      let onlineReconnectTimer = null;
      let onlineConnectTimeoutTimer = null;
      let onlineSyncTimer = null;
      /* Reconnexion (voir « Pouls et reprise » plus bas). */
      let onlineDernierSigne = 0;
      let onlinePoulsTimer = null;
      let onlinePeerTimer = null;
      let onlineReprises = 0;
      let onlineRevisionConfirmee = 0;
      // Invité : son jeton de place. Hôte : celui de son invité.
      let onlineJetonInvite = "";
      let networkApplyingState = false;
      let networkRevision = 0;
      let localSaveTimer = null;
      let boardRenderFrame = 0;
      let lastSavedSignature = "";
      let audioCtx = null;
      let ambientEnabled = true;
      let ambienceAudio = null;
      let effectsGain = null;
      let effectsLimiter = null;
      /* Bus audio unique (voir js/game/audio.js) : musique et bruitages ont
         désormais leur propre gain sous un master commun, ce qui rend le
         ducking et les fondus possibles. */
      let masterGain = null;
      let musicGain = null;
      let musicDuck = null;
      let musicElementSource = null;
      /* Thème de lancement (audio.js) et « une partie a demandé sa musique » :
         déclarés ici pour exister avant tout appel à updateSoundLevels. */
      let launchTheme = null;
      let launchThemeState = "attente";
      let ambientRequested = false;
      let reverbNode = null;
      let reverbDamp = null;
      let reverbReturn = null;
      /* Départ de réverbe réservé à la musique. Voir connectReverbSend :
         le retour de réverb est branché sur masterGain et court-circuite donc
         musicGain — sans ce bus, la queue de réverb des accords et des cloches
         continuait de jouer alors que le volume Musique était à zéro. */
      let musicReverbSend = null;
      // 11 : passage au moteur génératif. 12 : musique à 15 % (le bump force la
      // nouvelle valeur chez les joueurs qui avaient déjà un réglage enregistré).
      const SOUND_SETTINGS_VERSION = 12;
      const soundSettings = {
        master: 0.50,
        music: 0.15,
        effects: 1.40,
        track: "auto"
      };
      let currentMusicKey = "ciel";

      const key = (r, c) => `${r},${c}`;
      const cloneCells = cells => cells.map(([r, c]) => [r, c]);
      const ISLAND_VISUAL_VARIANTS = [0, 1, 2, 3, 4, 5];
      const ISLAND_VARIANT_CONTRAST = [
        [0, 9, 5, 10, 7, 4],
        [9, 0, 8, 4, 6, 7],
        [5, 8, 0, 9, 5, 6],
        [10, 4, 9, 0, 7, 6],
        [7, 6, 5, 7, 0, 6],
        [4, 7, 6, 6, 6, 0]
      ];

      function shuffle(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
          const j = Math.floor(gameRandom() * (i + 1));
          [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
      }
      function inside(r, c) { return r >= 0 && c >= 0 && r < GRID && c < GRID; }
      function orthogonalNeighbors(r, c) {
        return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([nr, nc]) => inside(nr, nc));
      }
      function adjacentIslandIdsForCells(cells, islands = state?.islands || []) {
        const ownCells = new Set((cells || []).map(([r, c]) => key(r, c)));
        const cellToIsland = new Map();
        islands.forEach(island => {
          (island.cells || []).forEach(([r, c]) => cellToIsland.set(key(r, c), island.id));
        });
        const adjacentIds = new Set();
        (cells || []).forEach(([r, c]) => {
          orthogonalNeighbors(r, c).forEach(([nr, nc]) => {
            const neighborKey = key(nr, nc);
            if (ownCells.has(neighborKey)) return;
            const islandId = cellToIsland.get(neighborKey);
            if (islandId !== undefined && islandId !== null) adjacentIds.add(islandId);
          });
        });
        return [...adjacentIds];
      }
      function chooseIslandVisualVariant(cells, islandId, islands = state?.islands || []) {
        const adjacentIds = adjacentIslandIdsForCells(cells, islands);
        const adjacentVariants = adjacentIds
          .map(id => islands.find(island => String(island.id) === String(id)))
          .filter(Boolean)
          .map(island => Number.isInteger(island.visualVariant)
            ? island.visualVariant
            : Math.abs(Number(island.id) || 0) % ISLAND_VISUAL_VARIANTS.length);

        if (!adjacentVariants.length) {
          return Math.abs(Number(islandId) || 0) % ISLAND_VISUAL_VARIANTS.length;
        }

        let bestScore = -Infinity;
        let candidates = [];
        ISLAND_VISUAL_VARIANTS.forEach(variant => {
          const minimumContrast = Math.min(...adjacentVariants.map(
            adjacentVariant => ISLAND_VARIANT_CONTRAST[variant]?.[adjacentVariant] ?? 0
          ));
          if (minimumContrast > bestScore) {
            bestScore = minimumContrast;
            candidates = [variant];
          } else if (minimumContrast === bestScore) {
            candidates.push(variant);
          }
        });
        return candidates[Math.abs(Number(islandId) || 0) % candidates.length];
      }
      function normalizeShape(cells) {
        const minR = Math.min(...cells.map(c => c[0]));
        const minC = Math.min(...cells.map(c => c[1]));
        return cells.map(([r, c]) => [r - minR, c - minC]);
      }
      function rotateCells(cells, direction = 1, normalize = true) {
        const rotated = cells.map(([r, c]) => direction === 1 ? [c, -r] : [-c, r]);
        return normalize ? normalizeShape(rotated) : rotated;
      }
      function setPushForceChoice(value, { notify = false } = {}) {
        if (!state) return 1;
        const available = Math.max(1, availableActionCount("PUSH"));
        const next = Math.max(1, Math.min(available, Number(value) || 1));
        state.pushForceChoice = next;
        if (state.phase === "ACTION" && state.selectedActionType === "PUSH") state.selectedActionCount = next;
        if (notify) showToast(`Force de poussée : ${next}`);
        return next;
      }

      /* LA force de poussée courante — source unique.

         Il en existait quatre concurrentes, et elles se contredisaient :
         `state.smartPushForce` quand on cliquait le gardien (défaut 1),
         `selectedBatchSize()` quand on passait par la carte POUSSER,
         `state.pushForceChoice` dans certains affichages du HUD, et la valeur
         portée par une option de poussée unifiée. Résultat : survoler la MÊME
         cible montrait deux aperçus différents selon le chemin emprunté, et
         l'étiquette 3D annonçait parfois une force que l'aperçu ne simulait
         pas.

         Tout part maintenant d'ici : l'aperçu, l'étiquette 3D et l'exécution
         lisent la même valeur, donc ce qui est montré est exactement ce qui
         sera joué. */
      function forcePousseeCourante() {
        if (!state) return 1;
        const disponible = Math.max(1, availableActionCount("PUSH"));
        const choisie = state.phase === "SMART_CHAR"
          // Molette sur un gardien sélectionné : smartPushForce porte le choix,
          // et retombe sur le réglage général tant qu'on n'a rien touché.
          ? (state.smartPushForce || state.pushForceChoice || 1)
          // Carte POUSSER : le nombre de cartes engagées EST la force.
          : (state.selectedActionCount || state.pushForceChoice || 1);
        return Math.max(1, Math.min(disponible, choisie));
      }

      function handleActionWheel(event) {
        const pushBanner = event.target.closest?.(".action-push");
        if (!pushBanner || !state || !canLocalPlayerAct()) return;
        const available = availableActionCount("PUSH");
        if (available < 1) return;

        event.preventDefault();
        const direction = event.deltaY > 0 ? -1 : 1;
        setPushForceChoice((state.pushForceChoice || 1) + direction, { notify: true });
        renderHand();
        playSfx("rotate");
      }

      function handleBoardWheel(event) {
        if (!state || !canLocalPlayerAct()) return;

        const canRotatePlacement = state.phase === "PLACE_ISLAND" && !!state.placementCells;
        const canRotateMagic =
          state.phase === "ACTION" &&
          state.selectedActionType === "MAGIC" &&
          !!state.selectedIslandId &&
          !!state.selectedMagicPivot;

        if (!canRotatePlacement && !canRotateMagic) return;

        event.preventDefault();

        const now = performance.now();
        if (now - lastWheelAt < 90) return;
        lastWheelAt = now;

        const direction = event.deltaY > 0 ? 1 : -1;
        rotateSelectedIsland(direction);
      }

      function handleRotateKey(event) {
        if (!state || !canLocalPlayerAct()) return;
        const key = event.key.toLowerCase();

        if (key === "f") {
          const canFlipPlacement = state.phase === "PLACE_ISLAND" && !!state.placementCells;
          if (!canFlipPlacement) return;
          event.preventDefault();
          const now = performance.now();
          if (now - lastKeyRotateAt < 90) return;
          lastKeyRotateAt = now;
          flipSelectedIsland();
          return;
        }

        if (!["q", "s", "arrowleft", "arrowright"].includes(key)) return;

        const canRotatePlacement = state.phase === "PLACE_ISLAND" && !!state.placementCells;
        const canRotateMagic =
          state.phase === "ACTION" &&
          state.selectedActionType === "MAGIC" &&
          !!state.selectedIslandId &&
          !!state.selectedMagicPivot;

        if (!canRotatePlacement && !canRotateMagic) return;

        event.preventDefault();
        const now = performance.now();
        if (now - lastKeyRotateAt < 90) return;
        lastKeyRotateAt = now;

        const direction = (key === "q" || key === "arrowleft") ? -1 : 1;
        rotateSelectedIsland(direction);
      }

      /* RACCOURCIS DE CAMÉRA.

         Séparés de handleRotateKey, qui sort d'emblée quand ce n'est pas au
         joueur d'agir : regarder le plateau pendant le tour de l'adversaire est
         précisément un moment où l'on veut tourner la vue.

         Trois précautions, chacune pour une raison précise :

         • handleRotateKey garde la priorité sur les flèches pendant la pose
           d'une île ou une rotation magique. Il appelle preventDefault quand il
           les consomme, donc `defaultPrevented` suffit à s'effacer devant lui,
           sans dupliquer ses conditions.

         • ESPACE actionne l'élément qui a le focus. Les cases du plateau sont
           de vrais <button> : détourner ESPACE sans regarder le focus casserait
           le jeu au clavier, qui est aujourd'hui le seul chemin accessible. Les
           flèches, elles, n'actionnent rien — elles restent disponibles même
           quand un bouton a le focus.

         • Une fenêtre ouverte (règles, son, victoire) prend le dessus : on ne
           fait pas pivoter un plateau que le joueur ne regarde pas. */
      function fenetreOuverte() {
        const visible = element => !!element && !element.classList.contains("hidden");
        return visible(els.rulesModal) || visible(els.soundMenu) || visible(els.victoryModal);
      }

      function handleCameraKey(event) {
        if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
        if (!kaykit3D || fenetreOuverte()) return;

        const cible = event.target;
        const balise = cible && cible.tagName ? cible.tagName.toUpperCase() : "";
        const saisie = ["INPUT", "TEXTAREA", "SELECT"].includes(balise) || (cible && cible.isContentEditable);
        if (saisie) return;

        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          if (tournerKayKitCamera(event.key === "ArrowLeft" ? -1 : 1)) event.preventDefault();
          return;
        }

        /* ↑ / ↓ : le pendant vertical de ← / →. Comme les flèches horizontales,
           elles n'actionnent aucun bouton, donc pas de garde sur le focus.
           handleRotateKey garde la priorité : s'il a consommé la touche pour une
           pose ou une rotation d'île, defaultPrevented nous a déjà fait sortir. */
        if (event.key === "ArrowUp") {
          if (inclinerKayKitCamera(0, { dessus: true })) event.preventDefault();
          return;
        }

        if (event.key === "ArrowDown") {
          if (inclinerKayKitCamera(polaireVueDeFace())) event.preventDefault();
          return;
        }

        if (event.key === " " || event.key === "Spacebar") {
          if (balise === "BUTTON" || balise === "A") return;
          if (reprendreKayKitVueDeFace()) event.preventDefault();
        }
      }

      function triggerFx(type, cells) {
        if (ilyosSimulationActive) return;
        if (type === "move" && isCurrentPlayerAI()) {
          state.fxCells = [];
          return;
        }

        state.fxCells = cells.map(([r, c]) => ({ type, r, c }));
        // V78 (passe fluidité) : en mode 3D, ces classes fx-* sur les cellules
        // DOM n'ont jamais eu d'équivalent visuel dans la scène Three.js (le
        // plateau HTML n'est qu'une couche d'interaction/accessibilité dans ce
        // mode) — redessiner les 121 cellules pour ça était une dépense pure,
        // sans rien à montrer. On se contente de faire suivre l'état à la
        // synchronisation 3D existante ; le fallback HTML (hors mode 3D)
        // garde son comportement d'origine, seul endroit où fx-* est visible.
        if (isKayKitBoardActive()) {
          scheduleKayKitSync();
          setTimeout(() => {
            state.fxCells = [];
            scheduleKayKitSync();
          }, 420);
          return;
        }
        renderBoard();
        setTimeout(() => {
          state.fxCells = [];
          renderBoard();
        }, 420);
      }

      function animateToken(from, to, icon, color, kind, done, fall = false, path = null) {
        if (ilyosSimulationActive) return;
        const fromCell = els.board.querySelector(`[data-r="${from[0]}"][data-c="${from[1]}"]`);
        const toCell = els.board.querySelector(`[data-r="${to[0]}"][data-c="${to[1]}"]`);
        if (!fromCell || !toCell) { done(); return; }

        state.inputLocked = true;
        const a = fromCell.getBoundingClientRect();
        const b = toCell.getBoundingClientRect();
        const ghost = document.createElement("div");
        const alternative = isKayKitBoardActive();
        ghost.className = `moving-token moving-${kind}${alternative ? " alt-moving-token" : ""}`;

        if (alternative) {
          ghost.innerHTML = `
          <span class="alt-moving-guardian" style="--token-color:${color || "#fff"}">
            <span class="alt-guardian-aura"></span>
            <span class="alt-guardian-legs"><i></i><i></i></span>
            <span class="alt-guardian-body"></span>
            <span class="alt-guardian-core"></span>
            <span class="alt-guardian-head"></span>
            <span class="alt-guardian-visor"></span>
            <span class="alt-guardian-crest"></span>
          </span>
        `;
        } else {
          ghost.textContent = icon;
        }

        ghost.style.setProperty("--ghost-color", color || "#fff");
        if (alternative && kaykit3D) ghost.style.opacity = "0";
        ghost.style.left = `${a.left}px`;
        ghost.style.top = `${a.top}px`;
        ghost.style.width = `${a.width}px`;
        ghost.style.height = `${a.height}px`;
        document.body.appendChild(ghost);

        const dx = b.left - a.left;
        const dy = b.top - a.top;

        let frames;
        let duration;

        if (alternative && kind === "move" && Array.isArray(path) && path.length) {
          const route = [from, ...path];
          const routeRects = route.map(([rr, cc]) => {
            const routeCell = els.board.querySelector(`[data-r="${rr}"][data-c="${cc}"]`);
            return routeCell?.getBoundingClientRect() || a;
          });

          frames = [{ transform: "translate(0,0) scale(1)", opacity: 1, offset: 0 }];
          const segmentCount = Math.max(1, routeRects.length - 1);

          for (let index = 1; index < routeRects.length; index++) {
            const rect = routeRects[index];
            const stepDx = rect.left - a.left;
            const stepDy = rect.top - a.top;
            const startOffset = (index - 1) / segmentCount;
            const endOffset = index / segmentCount;
            const midOffset = startOffset + (endOffset - startOffset) * .54;

            const previousRect = routeRects[index - 1];
            const previousDx = previousRect.left - a.left;
            const previousDy = previousRect.top - a.top;
            const midDx = previousDx + (stepDx - previousDx) * .56;
            const midDy = previousDy + (stepDy - previousDy) * .56;

            frames.push({
              transform: `translate(${midDx}px,${midDy - 16}px) scale(1.05) rotateY(${index % 2 ? 8 : -8}deg)`,
              opacity: 1,
              offset: midOffset
            });
            frames.push({
              transform: `translate(${stepDx}px,${stepDy}px) scale(1) rotateY(0deg)`,
              opacity: 1,
              offset: endOffset
            });
          }

          duration = Math.min(1900, Math.max(520, segmentCount * 245));
        } else {
          frames = fall
            ? [
              { transform: "translate(0,0) scale(1)", opacity: 1 },
              { transform: `translate(${dx * .22}px,${dy * .22 - 7}px) scale(1.08)`, opacity: 1, offset: .24 },
              { transform: `translate(${dx * .56}px,${dy * .56 + 18}px) rotate(16deg) scale(.62)`, opacity: .62, offset: .64 },
              { transform: `translate(${dx * .72}px,${dy * .72 + 48}px) rotate(32deg) scale(.22)`, opacity: 0 }
            ]
            : kind === "push"
              ? [
                { transform: "translate(0,0) scale(1)", opacity: 1 },
                { transform: `translate(${-dx * .08}px,${-dy * .08}px) scale(1.10)`, opacity: 1, offset: .18 },
                { transform: `translate(${dx * .78}px,${dy * .78}px) scale(1.14)`, opacity: 1, offset: .74 },
                { transform: `translate(${dx}px,${dy}px) scale(1)`, opacity: 1 }
              ]
              : [
                { transform: "translate(0,0) scale(1)", opacity: 1 },
                { transform: `translate(${dx * .45}px,${dy * .45 - 12}px) scale(1.12)`, opacity: 1, offset: .48 },
                { transform: `translate(${dx}px,${dy}px) scale(1)`, opacity: 1 }
              ];
          duration = fall ? 520 : (kind === "push" ? 360 : 430);
        }

        const sourceCharacter = alternative
          ? fromCell.querySelector(".character")
          : null;
        sourceCharacter?.classList.add("character-in-motion");

        const animation = ghost.animate(frames, {
          duration,
          easing: kind === "push" ? "cubic-bezier(.18,.88,.30,1.18)" : "cubic-bezier(.18,.72,.18,1)",
          fill: "forwards"
        });
        animation.onfinish = () => {
          sourceCharacter?.classList.remove("character-in-motion");
          ghost.remove();
          state.inputLocked = false;
          done();
        };
      }


      function animateCellPulse(r, c, className) {
        if (ilyosSimulationActive) return;
        if (isCurrentPlayerAI() && ["crown-burst", "spawn-arrival"].includes(className)) return;
        // V78 (passe fluidité) : en mode 3D, cette pulsation CSS sur la
        // cellule DOM (couche interaction/accessibilité, jamais affichée) n'a
        // aucun équivalent visible — la réponse visuelle réelle passe déjà
        // par queueKayKitActionAnimation()/Three.js (voir les appels "victory"
        // /"magic" à proximité de chaque appel de cette fonction). Aucun
        // intérêt à forcer un reflow (void cell.offsetWidth) pour un effet
        // invisible.
        if (isKayKitBoardActive()) return;
        requestAnimationFrame(() => {
          const cell = els.board.querySelector(`[data-r="${r}"][data-c="${c}"]`);
          if (!cell) return;
          cell.classList.remove(className);
          void cell.offsetWidth;
          cell.classList.add(className);
          setTimeout(() => cell.classList.remove(className), 760);
        });
      }

      function animateIslandArrival(island) {
        // V78 : la pose d'île a déjà son propre fondu d'apparition en 3D
        // (voir registerKayKitFadeIn/syncKayKitScene, déclenché par le
        // changement de state.islands) — ce pulse DOM (couche interaction/
        // accessibilité, invisible en mode 3D) serait une seconde
        // représentation visuelle pour rien.
        if (isKayKitBoardActive()) return;
        requestAnimationFrame(() => {
          island.cells.forEach(([r, c], index) => {
            const cell = els.board.querySelector(`[data-r="${r}"][data-c="${c}"]`);
            if (!cell) return;
            cell.style.setProperty("--arrival-delay", `${index * 45}ms`);
            cell.classList.add("island-arrival");
            setTimeout(() => {
              cell.classList.remove("island-arrival");
              cell.style.removeProperty("--arrival-delay");
            }, 850 + index * 45);
          });
        });
      }

      function animateIslandLiftRotation(islandId, degrees, callback) {
        if (ilyosSimulationActive) return;
        const group = els.board.querySelector(`.island-art[data-island-id="${islandId}"]`);
        const island = state.islands.find(item => item.id === islandId);
        const cells = island
          ? island.cells.map(([r, c]) => els.board.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`)).filter(Boolean)
          : [];
        group?.style.setProperty("--island-turn", `${degrees}deg`);
        group?.classList.add("island-lift-rotate");
        cells.forEach(cell => cell.classList.add("island-lift-cell"));
        setTimeout(() => callback?.(), 500);
      }

      function animateBoardMagic() {
        if (ilyosSimulationActive) return;
        // V78 : le pulse magique 3D (playIslandMagicRotation, kaykit3d.js)
        // porte déjà l'effet visuel réel en mode alternative — ce pulse CSS
        // sur #board (couche interaction, invisible dans ce mode) n'apportait
        // rien et forçait un reflow (void offsetWidth) pour rien.
        if (isKayKitBoardActive()) return;
        els.board.classList.remove("magic-board-pulse");
        void els.board.offsetWidth;
        els.board.classList.add("magic-board-pulse");
        setTimeout(() => els.board.classList.remove("magic-board-pulse"), 620);
      }

      function cancelFromBackdrop(event) {
        if (!state || event.target !== els.boardWrap) return;
        if (state.phase === "SMART_CHAR") {
          cancelSmartCharacterAction();
        } else if (state.phase === "ACTION" && state.selectedActionType) {
          cancelSelectedCard();
        } else if (state.phase === "PICKUP_CROWN") {
          state.phase = "ACTION_SELECT";
          state.crownPickupCell = null;
          state.crownStealTargetId = null;
          state.crownPickupArtifactId = null;
          state.selectedCharId = null;
          state.reachable = new Set();
          renderAll();
        } else if (state.phase === "DROP_TREASURE") {
          state.phase = "ACTION_SELECT";
          state.treasureDropFromId = null;
          state.treasureDropArtifactId = null;
          state.crownTransferTargetIds = [];
          state.selectedCharId = null;
          state.reachable = new Set();
          renderAll();
        } else if (state.phase === "PLACE_ISLAND") {
          state.phase = "ACTION_SELECT";
          state.selectedIslandShape = null;
          state.placementCells = null;
          state.hoverAnchor = null;
          renderAll();
        }
      }

      function showToast(message) {
        if (ilyosSimulationActive) return;
        els.toast.textContent = message;
        els.toast.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => els.toast.classList.remove("show"), 1900);

        // HUD V2 (Prompt 2/3) : miroir dans le slot toast du nouveau dock.
        // showToast() est deja le point d'entree unique pour les evenements
        // notables (couronne, erreur...) — jamais pour les instructions de
        // tour normales, qui passent par turnContextInfo()/renderHudV2().
        const hudToast = document.getElementById("hudV2Toast");
        if (hudToast) {
          hudToast.textContent = message;
          clearTimeout(showToast.hudTimer);
          showToast.hudTimer = setTimeout(() => { hudToast.textContent = ""; }, 2400);
        }
      }


      function symmetricSetupOptionsHTML() {
        return symmetricSetupIds()
          .map(id => {
            const setup = symmetricSetup(id);
            const guardiansPerTeam = setup.characters.filter(
              character => character.player === 0
            ).length;
            return `<option value="${id}">${setup.name} — ${setup.islands.length} îles • ${guardiansPerTeam} gardien${guardiansPerTeam > 1 ? "s" : ""}/équipe</option>`;
          })
          .join("");
      }

      function boardSizeControlHTML() {
        return `
        <label class="mode-option-row board-size-row" for="boardSizeSelect">
          <span>
            <b>Taille du plateau</b>
            <small>Le 13×13 élargit le centre : les villages restent à leurs coins, les trajets vers la couronne s’allongent.</small>
          </span>
          <select id="boardSizeSelect">
            <option value="11" selected>11 × 11 — standard</option>
            <option value="13">13 × 13 — élargi</option>
          </select>
        </label>
      `;
      }

      function startingBoardControlsHTML({ online = false } = {}) {
        return `
        <label class="mode-option-row starting-board-row" for="startingBoardSelect">
          <span>
            <b>Plateau de départ</b>
            <small>Le setup précis du Duel symétrique et du Personnalisé sera choisi sur l’écran du plateau.</small>
          </span>
          <select id="startingBoardSelect">
            <option value="classic" selected>Classique — plateau vide</option>
            <option value="symmetric">Duel symétrique — plateau préparé</option>
            <option value="custom">Personnalisé — formation posée par les joueurs</option>
          </select>
        </label>
        ${boardSizeControlHTML()}
        ${turnTimerControlsHTML()}
      `;
      }

      // Deux minutes par tour par défaut (Taekun, 2026-11-05). La valeur est
      // une durée en secondes ; "0" signifie "aucune limite" (voir
      // isTurnTimerEnabled). L'IA n'est jamais chronométrée.
      function turnTimerControlsHTML() {
        return `
        <label class="mode-option-row turn-timer-row" for="turnTimerSelect">
          <span>
            <b>Temps par tour</b>
            <small>2 minutes par défaut. Alerte à 30 secondes ; à 0:00, une île est posée automatiquement puis le tour passe.</small>
          </span>
          <select id="turnTimerSelect">
            <option value="0">Aucune limite</option>
            <option value="60">1 minute</option>
            <option value="120" selected>2 minutes</option>
            <option value="180">3 minutes</option>
            <option value="300">5 minutes</option>
          </select>
        </label>
      `;
      }

      function selectedTurnDurationSeconds() {
        const raw = Number(document.getElementById("turnTimerSelect")?.value);
        return Number.isFinite(raw) && raw > 0 ? raw : 0;
      }

      function renderSymmetricSetupPreview(setupId) {
        const setup = symmetricSetup(setupId);
        majMenuDuel(setup);
        const preview = document.getElementById("symmetricSetupPreview");
        const name = document.getElementById("symmetricSetupName");
        const description = document.getElementById("symmetricSetupText");
        const islandCount = document.getElementById("symmetricSetupIslandCount");
        const characterCount = document.getElementById("symmetricSetupCharacterCount");
        const style = document.getElementById("symmetricSetupStyle");
        const guardiansPerTeam = setup.characters.filter(
          character => character.player === 0
        ).length;

        if (name) name.textContent = setup.name;
        if (description) description.textContent = setup.description;
        if (islandCount) islandCount.textContent = `${setup.islands.length} îles`;
        if (characterCount) {
          characterCount.textContent = `${guardiansPerTeam} gardien${guardiansPerTeam > 1 ? "s" : ""} / équipe`;
        }
        if (style) style.textContent = setup.posture;
        if (!preview) return;

        const islandMap = new Map();
        setup.islands.forEach(island => {
          island.cells.forEach(([r, c]) => {
            islandMap.set(key(r, c), island.owner);
          });
        });

        const characterMap = new Map(
          setup.characters.map(character => [
            key(character.r, character.c),
            character.player
          ])
        );

        const villageMap = new Map();
        const assignments = getVillageAssignments(2);
        assignments.forEach((villages, playerId) => {
          villages.forEach(village => {
            villageMap.set(key(village.r, village.c), playerId);
          });
        });

        let html = "";
        for (let r = 0; r < GRID; r++) {
          for (let c = 0; c < GRID; c++) {
            const cellKey = key(r, c);
            const owner = islandMap.get(cellKey);
            const villageOwner = villageMap.get(cellKey);
            const characterOwner = characterMap.get(cellKey);
            const classes = ["setup-preview-cell"];

            if (owner !== undefined) classes.push(`setup-island-p${owner}`);
            if (villageOwner !== undefined) classes.push(`setup-village-p${villageOwner}`);
            if (isSanctuary(r, c)) classes.push("setup-preview-sanctuary");
            if (r === CENTER.r && c === CENTER.c) classes.push("setup-preview-crown");

            html += `<span class="${classes.join(" ")}">`;
            if (r === CENTER.r && c === CENTER.c) html += `<i>👑</i>`;
            if (villageOwner !== undefined) html += `<i class="setup-preview-village">⌂</i>`;
            if (characterOwner !== undefined) {
              html += `<b class="setup-preview-character setup-character-p${characterOwner}">●</b>`;
            }
            html += `</span>`;
          }
        }

        preview.innerHTML = html;
        preview.classList.remove("preview-refresh");
        void preview.offsetWidth;
        preview.classList.add("preview-refresh");
      }

      function refreshSymmetricSetupControls() {
        const boardSelect = document.getElementById("startingBoardSelect");
        if (!boardSelect) return;
        boardSelect.dataset.mode = boardSelect.value;
      }

      function wireStartingBoardControls() {
        const boardSelect = document.getElementById("startingBoardSelect");
        boardSelect?.addEventListener("change", refreshSymmetricSetupControls);
        refreshSymmetricSetupControls();
      }

      function renderSetupFields() {
        const selectedMode = String(els.playerCount.value);
        const soloMode = selectedMode === "1";
        const onlineMode = selectedMode === "online";
        const humanCount = (soloMode || onlineMode) ? 1 : Number(selectedMode);

        els.playersForm.innerHTML = "";
        els.modeOptions.innerHTML = "";
        renderLocalResumePanel(selectedMode);

        for (let i = 0; i < humanCount; i++) {
          const row = document.createElement("label");
          row.className = "player-field";
          row.innerHTML = `
          <span class="player-dot" style="background:${PLAYER_COLORS[i]};color:${PLAYER_COLORS[i]}"></span>
          <input class="player-name" maxlength="18" value="JOUEUR ${i + 1}" aria-label="Nom du joueur ${i + 1}">
        `;
          els.playersForm.appendChild(row);
        }

        if (soloMode) {
          const cpu = document.createElement("div");
          cpu.className = "player-field ai-player-field";
          cpu.innerHTML = `
          <span class="player-dot ai-dot" style="background:${PLAYER_COLORS[1]};color:${PLAYER_COLORS[1]}"></span>
          <span class="ai-player-name"><b>CPU</b><small>Adversaire automatique</small></span>
          <span class="ai-chip">CPU</span>
        `;
          els.playersForm.appendChild(cpu);

          els.modeOptions.innerHTML = `
          <label class="mode-option-row" for="aiDifficultySelect">
            <span><b>Difficulté de l’ordinateur</b><small>Le niveau change sa stratégie et le nombre d’actions qu’il joue.</small></span>
            <select id="aiDifficultySelect">
              <option value="easy">Facile</option>
              <option value="normal" selected>Normal</option>
              <option value="hard">Difficile</option>
              <option value="expert">Expert</option>
            </select>
          </label>
          ${startingBoardControlsHTML()}
        `;
          wireStartingBoardControls();
          els.startBtn.textContent = "Lancer ILYOS — KayKit Edition";
          return;
        }

        if (onlineMode) {
          const saved = loadSavedOnlineSession();
          els.modeOptions.innerHTML = `
          <div class="online-setup-panel">
            <div class="online-choice-row">
              <label>
                <span>Connexion</span>
                <select id="onlineRoleSelect">
                  <option value="host">Créer une partie</option>
                  <option value="guest">Rejoindre une partie</option>
                </select>
              </label>
              <label>
                <span>Code de partie</span>
                <input id="onlineRoomInput" class="online-room-input" maxlength="8" placeholder="Ex. ILYOS7">
              </label>
            </div>
            ${startingBoardControlsHTML({ online: true })}
            <p id="onlineSetupStatus" class="online-setup-status">Créez un salon puis partagez son code avec l’autre joueur.</p>
            ${saved ? `<button id="resumeOnlineBtn" type="button" class="resume-online-btn">↻ Reprendre ${saved.roomCode}</button>` : ""}
          </div>
        `;

          wireStartingBoardControls();

          const roleSelect = document.getElementById("onlineRoleSelect");
          const roomInput = document.getElementById("onlineRoomInput");
          const startingBoardSelect = document.getElementById("startingBoardSelect");
          const refreshOnlineLabels = () => {
            const host = roleSelect.value === "host";
            roomInput.placeholder = host ? "Généré automatiquement" : "Code reçu";
            if (startingBoardSelect) {
              startingBoardSelect.disabled = !host;
              if (!host) startingBoardSelect.value = "classic";
            }
            refreshSymmetricSetupControls();
            els.startBtn.textContent = host ? "Créer le salon" : "Rejoindre";
            const status = document.getElementById("onlineSetupStatus");
            if (status) {
              status.textContent = host
                ? "Créez un salon puis partagez son code avec l’autre joueur."
                : "Saisissez le code transmis par le créateur de la partie.";
            }
          };
          roleSelect.addEventListener("change", refreshOnlineLabels);
          refreshOnlineLabels();

          document.getElementById("resumeOnlineBtn")?.addEventListener("click", event => {
            event.preventDefault();
            resumeOnlineSession(saved);
          });
          return;
        }

        if (selectedMode === "2") {
          els.modeOptions.innerHTML = `
          ${startingBoardControlsHTML()}
        `;
          wireStartingBoardControls();
        }

        // Équipes : le plateau de départ reste classique (setupSelectionPending
        // suppose 2 camps, pas 2 équipes de 2), mais la taille reste un choix
        // valide — getVillageAssignments et le reste de la construction ne
        // dépendent pas du preset.
        if (selectedMode === "3" || selectedMode === "4") {
          els.modeOptions.innerHTML = boardSizeControlHTML();
        }
        if (selectedMode === "4") {
          els.modeOptions.innerHTML += `
          <label class="mode-option-row" for="teamSeatsSelect">
            <span><b>Ordinateurs</b><small>Places tenues par l’IA.</small></span>
            <select id="teamSeatsSelect">
              <option value="none" selected>Aucun — 4 humains</option>
              <option value="ai24">J2 et J4 — 2 humains contre l’IA</option>
              <option value="ai234">J2, J3 et J4 — 1 humain contre 3 IA</option>
            </select>
          </label>
          <label class="mode-option-row" for="aiDifficultySelect">
            <span><b>Difficulté de l’ordinateur</b></span>
            <select id="aiDifficultySelect">
              <option value="easy">Facile</option>
              <option value="normal" selected>Normal</option>
              <option value="hard">Difficile</option>
              <option value="expert">Expert</option>
            </select>
          </label>
          <label class="mode-option-row" for="teamVillagesSelect">
            <span><b>Villages</b><small>En diagonale d’équipe, J1 et J3 partagent les deux villages d’une diagonale, leurs gardiens et leurs couronnes ; J2 et J4 de même.</small></span>
            <select id="teamVillagesSelect">
              <option value="solo" selected>Un village par joueur</option>
              <option value="team">Diagonale partagée par l’équipe</option>
              <option value="teamSimul">Diagonale partagée · tour d’équipe simultané (essai)</option>
            </select>
          </label>
        `;
        }

        els.startBtn.textContent = "Lancer ILYOS — KayKit Edition";
      }


      function aiConfig() {
        return AI_LEVELS[state?.aiDifficulty || "normal"] || AI_LEVELS.normal;
      }

      function canLocalPlayerAct() {
        if (!state) return false;
        if (!state.onlineMode) return !isCurrentPlayerAI();
        return onlineConnected && state.currentPlayer === localPlayerIndex;
      }

      /** Joueur dont le dock du bas montre les infos (main, compteurs, pioche,
       *  défausse). Pendant le tour du CPU, le dock garde celles du joueur
       *  humain : sa pioche à lui ne s'affiche pas (Taekun, 2026-11-04). */
      function joueurDuDock() {
        if (!state) return null;
        const p = currentPlayer();
        if (state.onlineMode) return (Number.isInteger(localPlayerIndex) && state.players[localPlayerIndex]) || p;
        if (!p?.isAI) return p;
        const n = state.players.length;
        for (let k = 1; k < n; k++) {
          const q = state.players[(state.currentPlayer - k + n) % n];
          if (q && !q.isAI) return q;
        }
        return p; // CPU contre CPU
      }

      /* Réserves du HUD du haut (js/hud-consolidation-v12.js) lues sur la
         partie EN COURS, et non dans la sauvegarde : celle-ci n'est pas
         écrite pendant le tour du CPU ni pendant le rejeu de son tour, et la
         réserve adverse affichée restait périmée (Taekun, 2026-11-21).
         Lecture seule, sans copie. */
      window.ILYOS_HUD_JOUEURS = () => (state?.players?.length
        ? { currentPlayer: state.currentPlayer, players: state.players }
        : null);

      function sanitizeRoomCode(value) {
        return String(value || "")
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, "")
          .slice(0, 8);
      }

      function generateRoomCode() {
        const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        let code = "";
        for (let i = 0; i < 6; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
        return code;
      }


      function serializeGameStateForSave() {
        if (!state) return null;
        const clean = JSON.parse(JSON.stringify({
          ...state,
          schemaVersion: STATE_SCHEMA_VERSION,
          reachable: [...(state.reachable || [])],
          fxCells: [],
          inputLocked: false,
          aiThinking: false,
          timerExpiring: false,
          undoHistory: [],
          magicHoverIslandId: null,
          magicHoverPivot: null,
          actionHoverCell: null,
          smartHoverType: null,
          smartHoverPath: [],
          smartPushForce: null,
          smartPushTargets: [],
          pushOptions: [],
          pushHoverOptionId: null,
          pushTargetId: null,
          pendingDirectMoveTarget: null,
          savedAt: Date.now()
        }));
        return clean;
      }

      function normalizeRestoredState(raw) {
        if (!raw || !Array.isArray(raw.players) || !raw.players.length) return null;
        const restored = JSON.parse(JSON.stringify(raw));

        restored.schemaVersion = STATE_SCHEMA_VERSION;
        restored.visualMode = "alternative";
        restored.players = restored.players.map((player, index) => ({
          id: index,
          name: String(player.name || `JOUEUR ${index + 1}`).toLocaleUpperCase("fr-FR"),
          color: player.color || PLAYER_COLORS[index],
          icon: player.icon || PLAYER_ICONS[index],
          isAI: !!player.isAI,
          aiDifficulty: player.aiDifficulty || null,
          aiStyle: player.aiStyle || null,
          village: player.village || CORNERS[index] || CORNERS[0],
          villages: Array.isArray(player.villages) && player.villages.length
            ? player.villages
            : [player.village || CORNERS[index] || CORNERS[0]],
          score: Number(player.score || 0),
          deck: (Array.isArray(player.deck) ? player.deck : createDeck(index, compositionPaquet(raw.rules)))
            .filter(card => !card.fromStash)
            .map(card => ({ ...card, used: false, fromStash: false })),
          discard: (Array.isArray(player.discard) ? player.discard : [])
            .filter(card => !card.fromStash)
            .map(card => ({ ...card, used: false, fromStash: false })),
          hand: (Array.isArray(player.hand) ? player.hand : [])
            .filter(card => !card.fromStash)
            .slice(0, cartesPiocheesParTour(raw))
            .map(card => ({ ...card, fromStash: false })),
          stash: {
            MOVE: Math.max(0, Math.min(5, Number(player.stash?.MOVE || 0))),
            PUSH: Math.max(0, Math.min(5, Number(player.stash?.PUSH || 0))),
            MAGIC: Math.max(0, Math.min(5, Number(player.stash?.MAGIC || 0)))
          }
        }));

        /*
         * Migration V64 : chaque joueur doit posséder exactement son paquet —
         * 13 cartes (8 déplacements, 4 poussées et 1 magie) en partie
         * classique, ou la composition choisie en mode personnalisé
         * (compositionPaquet), toutes zones confondues. Une ancienne
         * composition est reconstruite proprement au prochain tour.
         */
        const paquetAttendu = compositionPaquet(raw.rules);
        const attendu = paquetAttendu.reduce((acc, type) => { acc[type]++; return acc; }, { MOVE: 0, PUSH: 0, MAGIC: 0 });
        restored.players.forEach((player, index) => {
          const allCards = [...(player.deck || []), ...(player.hand || []), ...(player.discard || [])];
          const counts = allCards.reduce((acc, card) => {
            if (card?.action in acc) acc[card.action]++;
            return acc;
          }, { MOVE: 0, PUSH: 0, MAGIC: 0 });
          const valid = allCards.length === paquetAttendu.length
            && counts.MOVE === attendu.MOVE && counts.PUSH === attendu.PUSH && counts.MAGIC === attendu.MAGIC;
          if (!valid) {
            player.deck = createDeck(index, paquetAttendu);
            player.hand = [];
            player.discard = [];
          }
        });

        restored.currentPlayer = Math.max(0, Math.min(
          Number(restored.currentPlayer || 0),
          restored.players.length - 1
        ));
        restored.round = Math.max(1, Number(restored.round || 1));
        restored.turn = Math.max(1, Number(restored.turn || 1));
        restored.islands = Array.isArray(restored.islands) ? restored.islands : [];
        restored.islands.forEach(island => {
          if (!Number.isInteger(island.visualVariant)) {
            island.visualVariant = Math.abs(Number(island.id) || 0) % ISLAND_VISUAL_VARIANTS.length;
          }
          island.visualVariant = ((island.visualVariant % ISLAND_VISUAL_VARIANTS.length) + ISLAND_VISUAL_VARIANTS.length)
            % ISLAND_VISUAL_VARIANTS.length;
        });
        restored.characters = Array.isArray(restored.characters) ? restored.characters : [];
        restored.reachable = new Set(restored.reachable || []);
        restored.fxCells = [];
        restored.inputLocked = false;
        restored.aiThinking = false;
        restored.timerExpiring = false;
        restored.undoHistory = [];
        restored.magicHoverIslandId = null;
        restored.magicHoverPivot = null;
        restored.actionHoverCell = null;
        restored.smartHoverType = null;
        restored.smartHoverPath = [];
        restored.smartPushForce = null;
        restored.smartPushTargets = new Set();
        restored.pushOptions = [];
        restored.pushHoverOptionId = null;
        restored.pushTargetId = null;
        restored.pendingDirectMoveTarget = null;
        restored.pushForceChoice = Math.max(1, Number(restored.pushForceChoice || 1));
        restored.crownPickupArtifactId ||= null;
        restored.treasureDropArtifactId ||= null;
        restored.crownStealTargetId ||= null;
        restored.crownTransferTargetIds = Array.isArray(restored.crownTransferTargetIds)
          ? restored.crownTransferTargetIds
          : [];
        restored.aiCrownMemory = {};
        restored.nextIslandId = Math.max(
          Number(restored.nextIslandId || 1),
          ...restored.islands.map(island => Number(island.id || 0) + 1),
          1
        );
        restored.nextCharId = Math.max(
          Number(restored.nextCharId || 100),
          restored.characters.length + 100
        );
        restored.winner = restored.winner ?? null;
        restored.startingBoardMode = ["symmetric", "custom"].includes(restored.startingBoardMode)
          ? restored.startingBoardMode
          : "classic";
        restored.startingBoardPreset = restored.startingBoardMode === "symmetric"
          ? resolveSymmetricSetupId(restored.startingBoardPreset)
          : null;
        restored.setupSelectionPending = !!restored.setupSelectionPending;
        /* Mise en place personnalisée interrompue : on ne restaure le draft que
           s'il est cohérent, sinon la partie repartirait sur un compteur de
           pioches faussé (index hors bornes = plus aucun joueur au trait). */
        restored.draft = normalizeRestoredDraft(restored.draft, restored.players.length);

        if (!restored.artifact) {
          restored.artifact = { id: "crown-1", r: CENTER.r, c: CENTER.c, carrierId: null, active: true };
        }
        restored.artifact.id ||= "crown-1";
        restored.artifact.active = restored.artifact.active !== false;
        if (!restored.secondArtifact) {
          restored.secondArtifact = { id: "crown-2", r: CENTER.r, c: CENTER.c, carrierId: null, active: false };
        }
        restored.secondArtifact.id ||= "crown-2";
        restored.secondArtifact.active = !!restored.secondArtifact.active;

        const validCharacterIds = new Set(restored.characters.map(char => char.id));
        for (const artifact of [restored.artifact, restored.secondArtifact]) {
          if (artifact.carrierId && !validCharacterIds.has(artifact.carrierId)) {
            artifact.carrierId = null;
            artifact.r = CENTER.r;
            artifact.c = CENTER.c;
          }
        }

        // Partie sans limite de temps (défaut, et cas de toutes les sauvegardes
        // antérieures à cette option) : aucun deadline à reconstituer.
        const duration = Number(restored.turnDurationSeconds);
        if (!Number.isFinite(duration) || duration <= 0) {
          restored.turnDurationSeconds = 0;
          restored.turnTimeLeft = null;
          restored.turnDeadline = null;
          return restored;
        }
        restored.turnDurationSeconds = duration;
        const remaining = Number(restored.turnTimeLeft);
        restored.turnTimeLeft = Number.isFinite(remaining)
          ? Math.max(1, Math.min(duration, remaining))
          : duration;
        restored.turnDeadline = Date.now() + restored.turnTimeLeft * 1000;

        return restored;
      }

      function loadSavedLocalSession() {
        try {
          const saved = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || "null");
          if (!saved?.state || saved.state.onlineMode) return null;
          return saved;
        } catch (error) {
          return null;
        }
      }

      function clearLocalSession() {
        try { localStorage.removeItem(LOCAL_STORAGE_KEY); } catch (error) { }
        lastSavedSignature = "";
      }

      function saveLocalSessionNow() {
        // Une scène de Quick n'est pas une partie : elle écraserait la vraie.
        if (!state || state.onlineMode || state.quick || networkApplyingState) return;
        try {
          state.turnTimeLeft = state.turnDeadline
            ? Math.max(0, (state.turnDeadline - Date.now()) / 1000)
            : state.turnTimeLeft;
          const snapshot = serializeGameStateForSave();
          const signature = JSON.stringify({
            turn: snapshot.turn,
            phase: snapshot.phase,
            currentPlayer: snapshot.currentPlayer,
            islands: snapshot.islands,
            characters: snapshot.characters,
            artifacts: [snapshot.artifact, snapshot.secondArtifact],
            players: snapshot.players,
            time: Math.floor(snapshot.turnTimeLeft)
          });
          if (signature === lastSavedSignature) return;
          lastSavedSignature = signature;
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({
            version: STATE_SCHEMA_VERSION,
            savedAt: Date.now(),
            mode: snapshot.soloMode ? "solo" : "local",
            state: snapshot
          }));
          // La réserve du HUD (js/hud-consolidation-v12.js) se lit dans cette
          // sauvegarde : elle se met à jour dès qu'elle est écrite.
          window.dispatchEvent(new Event("ilyos-sauvegarde"));
        } catch (error) {
          console.warn("Sauvegarde locale impossible.", error);
        }
      }

      function scheduleLocalSave() {
        if (!state || state.onlineMode || networkApplyingState) return;
        clearTimeout(localSaveTimer);
        localSaveTimer = setTimeout(saveLocalSessionNow, 280);
      }

      function renderLocalResumePanel(selectedMode = String(els.playerCount.value)) {
        if (!els.resumeLocalPanel) return;
        const saved = loadSavedLocalSession();
        const onlineMode = String(selectedMode) === "online";

        if (!saved || onlineMode) {
          els.resumeLocalPanel.innerHTML = "";
          els.resumeLocalPanel.classList.add("hidden");
          return;
        }

        const date = new Date(saved.savedAt || Date.now());
        const modeLabel = saved.mode === "solo" ? "contre l’ordinateur" : "en local";
        els.resumeLocalPanel.classList.remove("hidden");
        els.resumeLocalPanel.innerHTML = `
        <div class="resume-local-copy">
          <strong>Partie sauvegardée ${modeLabel}</strong>
          <small>Tour ${saved.state?.turn || 1} · ${date.toLocaleDateString("fr-FR")} à ${date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</small>
        </div>
        <button type="button" id="resumeLocalBtn">Reprendre</button>
        <button type="button" id="deleteLocalSaveBtn" aria-label="Supprimer la sauvegarde">×</button>
      `;

        document.getElementById("resumeLocalBtn")?.addEventListener("click", resumeLocalSession);
        document.getElementById("deleteLocalSaveBtn")?.addEventListener("click", () => {
          clearLocalSession();
          renderLocalResumePanel(selectedMode);
        });
      }

      function resumeLocalSession() {
        const saved = loadSavedLocalSession();
        const restored = normalizeRestoredState(saved?.state);
        if (!restored) {
          clearLocalSession();
          renderLocalResumePanel();
          showToast("La sauvegarde n’est plus compatible.");
          return;
        }

        stopTurnTimer();
        aiRunToken++;
        closeOnlineNetwork(false);
        state = restored;
        state.onlineMode = false;
        applyVisualMode(state.visualMode);

        els.setupScreen.classList.add("hidden");
        els.gameScreen.classList.remove("hidden");
        els.gameScreen.classList.toggle("ai-turn", isCurrentPlayerAI());
        renderAll();
        startAmbient();

        if (state.setupSelectionPending) {
          state.inputLocked = true;
          stopTurnTimer();
          openSymmetricSetupOverlay({
            selectedId: state.startingBoardPreset || "open"
          });
          showToast(setupOverlayIsCustom()
            ? "Choisissez les quantités de votre formation."
            : "Choisissez le setup du Duel symétrique.");
          return;
        }

        /* Mise en place personnalisée interrompue : la phase et le joueur au
           trait sont sauvegardés, mais rien ne relancerait l'IA si c'était à
           elle de poser. enterDraftPick() rétablit les deux. */
        if (state.draft) {
          stopTurnTimer();
          state.inputLocked = false;
          enterDraftPick();
          showToast("Mise en place reprise.");
          return;
        }

        startTurnTimer(false);
        showToast("Partie reprise.");
        if (isCurrentPlayerAI()) {
          const token = ++aiRunToken;
          setTimeout(() => runAITurn(token), 500);
        }
      }

      function loadSavedOnlineSession() {
        try {
          const saved = JSON.parse(localStorage.getItem(ONLINE_STORAGE_KEY) || "null");
          return saved?.roomCode && saved?.role ? saved : null;
        } catch (error) {
          return null;
        }
      }

      function createDeck(playerIndex, composition = CARD_BLUEPRINTS) {
        return shuffle(composition.map((action, i) => ({
          id: `P${playerIndex}-C${i}-${gameRandom().toString(36).slice(2, 7)}`,
          action,
          used: false
        })));
      }

      function getVillageAssignments(count) {
        if (count === 2) {
          return [
            [CORNERS[0], CORNERS[2]],
            [CORNERS[1], CORNERS[3]]
          ];
        }
        if (count === 3) {
          return [
            [CORNERS[0]],
            [CORNERS[1]],
            [CORNERS[2]]
          ];
        }
        return CORNERS.slice(0, count).map(corner => [corner]);
      }

      function villagesForPlayer(player) {
        if (!player) return [];
        return Array.isArray(player.villages) && player.villages.length
          ? player.villages
          : player.village ? [player.village] : [];
      }

      function currentPlayer() { return state.players[state.currentPlayer]; }
      /* Nom du camp de l'IA dans les messages : le même que dans le bandeau
         (« CPU », ou son nom en 2 contre 2), au lieu d'« ORDINATEUR » écrit en dur. */
      function nomJoueurIA() { return state?.players?.[state.currentPlayer]?.name || "CPU"; }
      function villageAt(r, c) {
        return state.players.find(player =>
          villagesForPlayer(player).some(village => village.r === r && village.c === c)
        );
      }
      function villageZoneDataAt(r, c) {
        for (const player of state.players) {
          for (const village of villagesForPlayer(player)) {
            if (cornerCrownCellsForVillage(village).some(([vr, vc]) => vr === r && vc === c)) {
              return { player, village, isVillage: village.r === r && village.c === c };
            }
          }
        }
        return null;
      }
      function isSanctuary(r, c) {
        return Math.abs(r - CENTER.r) + Math.abs(c - CENTER.c) <= 1;
      }

      function isSanctuaryCenter(r, c) {
        return r === CENTER.r && c === CENTER.c;
      }
      function islandAt(r, c) { return state.islands.find(is => is.cells.some(([ir, ic]) => ir === r && ic === c)); }

      // Règle personnalisable (duel symétrique uniquement, voir
      // confirmSymmetricSetup) : nombre total d'îles qu'un joueur peut poser
      // sur toute la partie. 0/absent = illimité, comportement inchangé.
      function islandCountForOwner(playerId) {
        // On ne compte QUE les îles posées pendant la partie. Celles du plateau préparé
        // (Duel symétrique) portent déjà un propriétaire sans avoir été jouées : les
        // inclure revenait à décompter d'avance des poses que le joueur n'a pas faites.
        // La limite choisie au menu est donc bien un stock de pièces à poser, et non un
        // plafond du nombre d'îles possédées sur le plateau.
        return state.islands.filter(island => island.owner === playerId && !island.fromSetup).length;
      }

      function islandLimitReachedForPlayer(playerId) {
        const limit = state.rules?.islandLimitPerPlayer;
        if (!limit) return false;
        return islandCountForOwner(playerId) >= limit;
      }

      /*
       * La zone attenuée indique seulement une future zone de validation.
       * Seule la case Château est déjà praticable. Les deux autres cases
       * restent constructibles et deviennent du terrain après la pose d'une île.
       */
      function isLand(r, c) {
        const grille = grilleTerreActive;
        if (grille !== null && grille.etat === state) {
          return r >= 0 && c >= 0 && r < grille.taille && c < grille.taille
            && grille.cases[r * grille.taille + c] === 1;
        }
        return !!villageAt(r, c) || isSanctuary(r, c) || !!islandAt(r, c);
      }

      /* GRILLE DE TERRE, le temps d'un calcul qui ne touche pas au terrain.

         isLand() parcourt toutes les îles et toutes leurs cases. C'est sans
         importance pour un clic, mais l'évaluateur de l'IA l'appelle des
         milliers de fois par position (plus courts chemins, portées adverses).
         Mesuré en fin de partie : une évaluation coûtait 25 ms, dont 80 % dans
         islandAt, et le planner Expert n'examinait plus qu'une vingtaine
         d'états en 500 ms — il rendait un plan vide et jouait au hasard de la
         logique de repli.

         La grille ne vaut que pour l'état qui l'a construite (withSimulatedState
         change `state`, la grille est alors ignorée) et que pendant `fn` :
         n'y appeler que des calculs PURS, jamais une action qui modifie les
         îles. Hors de ce cadre, isLand() reste le calcul d'origine. */
      let grilleTerreActive = null;

      function construireGrilleTerre() {
        const taille = GRID;
        const cases = new Uint8Array(taille * taille);
        const marquer = (r, c) => {
          if (r >= 0 && c >= 0 && r < taille && c < taille) cases[r * taille + c] = 1;
        };
        for (const ile of state.islands || []) {
          for (const [r, c] of ile.cells) marquer(r, c);
        }
        for (const joueur of state.players || []) {
          for (const village of villagesForPlayer(joueur)) marquer(village.r, village.c);
        }
        // isSanctuary peut être enveloppée (énigmes sans sanctuaire) : on
        // l'interroge plutôt que de recopier sa forme.
        for (let r = 0; r < taille; r++) {
          for (let c = 0; c < taille; c++) {
            if (isSanctuary(r, c)) marquer(r, c);
          }
        }
        return { etat: state, taille, cases };
      }

      function avecGrilleTerre(fn) {
        const precedente = grilleTerreActive;
        if (precedente === null || precedente.etat !== state) grilleTerreActive = construireGrilleTerre();
        try {
          return fn();
        } finally {
          grilleTerreActive = precedente;
        }
      }
      function characterAt(r, c) { return state.characters.find(ch => ch.r === r && ch.c === c); }

      function guardianCount(playerId) {
        return state.characters.filter(char => !char.neutre && proprietaireGardien(char) === playerId).length;
      }

      function canCreateGuardian(playerId) {
        return guardianCount(playerId) < MAX_GUARDIANS_PER_PLAYER;
      }
      function characterById(id) { return state.characters.find(ch => ch.id === id); }
      /* Le joueur qui commande ce gardien. Les créatures neutres de la
         Rotation (char.creature, player -1) n'appartiennent à personne : elles
         reçoivent un camp fictif, sans village ni main, pour que l'affichage
         et les règles qui lisent « le propriétaire » restent valables. */
      const CAMP_CREATURE = Object.freeze({ id: -1, name: "Créature", color: "#8fcf9a", icon: "🐾",
        isAI: false, villages: [], village: null, hand: [], deck: [], discard: [], score: 0, creature: true });
      function joueurDuGardien(char) {
        if (!char) return undefined;
        return char.creature ? CAMP_CREATURE : state.players[char.player];
      }
      function unusedCardsOfType(type, player = currentPlayer()) {
        return (player?.hand || []).filter(card => !card.used && card.action === type);
      }

      function storedActionCount(type, player = currentPlayer()) {
        return Math.max(0, Math.min(5, Number(player?.stash?.[type] || 0)));
      }

      function availableActionCount(type, player = currentPlayer()) {
        if (!state || !player) return 0;
        return unusedCardsOfType(type, player).length + storedActionCount(type, player);
      }

      function consumeAvailableActions(type, count = 1, player = currentPlayer()) {
        if (!player || count < 1) return 0;

        let remaining = Math.min(
          Math.floor(count),
          availableActionCount(type, player)
        );

        const consumed = remaining;
        const freshCards = unusedCardsOfType(type, player);
        const freshUsed = Math.min(remaining, freshCards.length);

        freshCards.slice(0, freshUsed).forEach(card => {
          card.used = true;
        });
        remaining -= freshUsed;

        if (remaining > 0) {
          player.stash[type] = Math.max(
            0,
            storedActionCount(type, player) - remaining
          );
        }

        return consumed;
      }

      function selectedBatchSize() {
        return Math.max(
          1,
          Math.min(
            state.selectedActionCount || 1,
            availableActionCount(state.selectedActionType)
          )
        );
      }

      function ensureArtifactState() {
        if (!state) return;
        if (!state.artifact) {
          state.artifact = { id: "crown-1", r: CENTER.r, c: CENTER.c, carrierId: null, active: true };
        }
        state.artifact.id ||= "crown-1";
        /* Remise active par précaution — sauf si elle attend son entrée en jeu
           au prochain tour, auquel cas elle doit rester hors du terrain. */
        state.artifact.active = !(state.couronnesEnAttente || []).includes(state.artifact.id);

        if (!state.secondArtifact) {
          state.secondArtifact = { id: "crown-2", r: CENTER.r, c: CENTER.c, carrierId: null, active: false };
        }
        state.secondArtifact.id ||= "crown-2";
        if (state.secondArtifact.active === undefined) state.secondArtifact.active = false;

        /* Couronnes qui doivent entrer en jeu à l'ouverture du prochain tour.
           Une partie enregistrée avant cette règle n'a pas le champ. */
        if (!Array.isArray(state.couronnesEnAttente)) state.couronnesEnAttente = [];
      }

      /* STATISTIQUES DE PARTIE, pour le bilan de fin.

         Trois grandeurs seulement sont comptées ici — poussées, gardiens
         tombés, couronnes ramassées — parce qu'elles sont historiques et ne se
         lisent nulle part dans l'état final. Les îles posées, elles, se
         déduisent de state.islands : inutile de les instrumenter, et le compte
         reste juste à travers les annulations sans effort particulier.

         Créées à la demande : une partie enregistrée avant cette version n'a
         pas le champ, et les deux chemins de création de partie n'ont pas à
         s'en soucier. L'instantané d'annulation passe par JSON.stringify, donc
         les compteurs y sont copiés en profondeur et reviennent correctement. */
      function statistiquesDuJoueur(indexJoueur) {
        const joueur = state && state.players && state.players[indexJoueur];
        if (!joueur) return null;
        if (!joueur.stats) joueur.stats = { poussees: 0, chutes: 0, couronnes: 0 };
        return joueur.stats;
      }

      function compterStatistique(indexJoueur, cle) {
        if (ilyosSimulationActive) return;
        const stats = statistiquesDuJoueur(indexJoueur);
        if (stats) stats[cle] = (stats[cle] || 0) + 1;
        progressionSuiviEnJeu(indexJoueur, cle);
      }

      /* Îles réellement posées pendant la partie : celles de la mise en place
         (duel symétrique, formation personnalisée) portent fromSetup et ne
         comptent pas — elles n'ont été jouées par personne. */
      function ilesPoseesPar(indexJoueur) {
        return (state.islands || []).filter(ile => ile.owner === indexJoueur && !ile.fromSetup).length;
      }

      function artifactSlots() {
        ensureArtifactState();
        /* Couronnes SUPPLÉMENTAIRES (énigmes des six couleurs) : au-delà des
           deux emplacements historiques, une énigme peut en déclarer d'autres
           dans state.extraArtifacts. Toutes les règles passent par ici. */
        const extra = Array.isArray(state.extraArtifacts) ? state.extraArtifacts : [];
        return extra.length ? [state.artifact, state.secondArtifact, ...extra] : [state.artifact, state.secondArtifact];
      }

      function activeArtifacts() {
        return artifactSlots().filter(artifact => artifact.active !== false);
      }

      function artifactById(id) {
        return artifactSlots().find(artifact => artifact.id === id) || null;
      }

      /* Ces deux lectures sont appelées des centaines de milliers de fois par
         tour de l'IA : même parcours qu'activeArtifacts(), dans le même
         ordre, mais sans fabriquer de tableau à chaque appel. */
      function premiereCouronneActive(test) {
        ensureArtifactState();
        const a = state.artifact, b = state.secondArtifact;
        if (a.active !== false && test(a)) return a;
        if (b.active !== false && test(b)) return b;
        const extra = state.extraArtifacts;
        if (Array.isArray(extra)) {
          for (let i = 0; i < extra.length; i++) {
            if (extra[i].active !== false && test(extra[i])) return extra[i];
          }
        }
        return null;
      }

      function looseArtifactAt(r, c) {
        return premiereCouronneActive(artifact =>
          artifact.carrierId === null && artifact.r === r && artifact.c === c);
      }

      function artifactCarriedBy(characterId) {
        if (!characterId) return null;
        return premiereCouronneActive(artifact => artifact.carrierId === characterId);
      }

      function characterCarriesCrown(characterId) {
        return !!artifactCarriedBy(characterId);
      }

      function findCrownSpawnCell(excludedArtifactId = null) {
        const occupiedLoose = new Set(
          activeArtifacts()
            .filter(artifact => artifact.id !== excludedArtifactId && artifact.carrierId === null)
            .map(artifact => key(artifact.r, artifact.c))
        );

        const cells = [];
        for (let r = 0; r < GRID; r++) {
          for (let c = 0; c < GRID; c++) {
            if (!isLand(r, c) || occupiedLoose.has(key(r, c))) continue;
            cells.push({
              r, c,
              occupied: !!characterAt(r, c),
              village: !!villageAt(r, c),
              distance: Math.abs(r - CENTER.r) + Math.abs(c - CENTER.c)
            });
          }
        }

        cells.sort((a, b) =>
          Number(a.occupied) - Number(b.occupied)
          || Number(a.village) - Number(b.village)
          || a.distance - b.distance
        );
        return cells[0] || { r: CENTER.r, c: CENTER.c };
      }

      /* LE VERROU DES COURONNES.

         Règle du jeu : il ne peut y avoir que deux couronnes sur le terrain, et
         une couronne n'entre en jeu que si aucune n'a quitté la case de base du
         sanctuaire pendant ce tour. Sinon elle attend l'ouverture du tour
         suivant — c'est ce qui empêche d'enchaîner deux prises au sanctuaire
         dans le même tour.

         `centerCrownTakenThisTurn` porte cette information et se remet à zéro à
         chaque début de tour (js/game/turns.js). Il est posé dans
         giveArtifactToCharacter, donc sur TOUS les chemins de ramassage —
         adjacent, en marchant sur la case, ou joué par l'IA. */
      function couronnePeutEntrerMaintenant() {
        return !state.centerCrownTakenThisTurn;
      }

      function differerEntreeCouronne(artifact) {
        if (!artifact) return;
        ensureArtifactState();
        artifact.active = false;
        artifact.carrierId = null;
        if (!state.couronnesEnAttente.includes(artifact.id)) state.couronnesEnAttente.push(artifact.id);
      }

      /* Appelée à l'ouverture de chaque tour, une fois le verrou relâché. */
      function faireEntrerCouronnesEnAttente() {
        ensureArtifactState();
        const enAttente = state.couronnesEnAttente;
        if (!enAttente.length) return;
        state.couronnesEnAttente = [];
        for (const id of enAttente) {
          const artifact = artifactSlots().find(slot => slot.id === id);
          if (!artifact) continue;
          // La seconde couronne garde son annonce propre ; les autres se
          // reposent simplement sur le terrain.
          if (artifact === state.secondArtifact && !artifact.active) activateSecondCrownIfNeeded(true);
          else resetArtifactObject(artifact);
        }
      }

      /* ENTRÉE DE LA SECONDE COURONNE. Quand la première couronne est prise,
         la seconde n'apparaît qu'au DÉBUT DU TOUR SUIVANT (règle confirmée par
         l'auteur du jeu) : la prise la met en attente, l'ouverture du tour la
         fait entrer (faireEntrerCouronnesEnAttente). Elle entrait auparavant
         aussitôt, sauf prise sur la case centrale du sanctuaire — si bien que
         déposer puis reprendre une couronne pouvait la faire surgir dans le
         même tour. */
      function activateSecondCrownIfNeeded(ouvertureDeTour = false) {
        ensureArtifactState();
        if (state.rules?.disableSecondCrown) return false;
        if (state.secondArtifact.active) return false;
        if (!ouvertureDeTour) {
          if (state.artifact.carrierId) differerEntreeCouronne(state.secondArtifact);
          return false;
        }
        const spawn = findCrownSpawnCell(state.secondArtifact.id);
        state.secondArtifact.active = true;
        state.secondArtifact.carrierId = null;
        state.secondArtifact.r = spawn.r;
        state.secondArtifact.c = spawn.c;
        // Une entrée simulée par l'IA ne s'annonce pas dans la vraie partie.
        if (ilyosSimulationActive) return true;
        setTimeout(() => {
          if (!state) return;
          animateCellPulse(spawn.r, spawn.c, "crown-burst");
          showToast("Une seconde couronne apparaît sur le terrain !");
          playSfx("crownTake");   // Une couronne entre en jeu : surtout pas le son du point marqué.
        }, 220);
        return true;
      }

      function giveArtifactToCharacter(artifact, char) {
        if (!artifact || !char) return false;
        const alreadyCarried = artifactCarriedBy(char.id);
        if (alreadyCarried && alreadyCarried.id !== artifact.id) return false;
        // Provenance retenue AVANT de changer de porteur : elle sert à animer le
        // trajet de la couronne (sol -> gardien, ou gardien -> gardien).
        const previousCarrierId = artifact.carrierId;
        const fromR = artifact.r;
        const fromC = artifact.c;
        /* Une couronne libre posée sur la case de base du sanctuaire : la
           prendre ferme le verrou pour le reste du tour. Le test est ici et non
           sur chaque appelant, parce que tous passent par cette fonction —
           ramassage adjacent, arrivée sur la case en marchant, coups de l'IA. */
        const priseAuSanctuaire = previousCarrierId === null
          && artifact.r === CENTER.r
          && artifact.c === CENTER.c;
        artifact.active = true;
        artifact.carrierId = char.id;
        if (priseAuSanctuaire) state.centerCrownTakenThisTurn = true;
        // Ramassage au sol : une passe d'un gardien à un autre n'est pas une
        // prise, et ne doit donc pas gonfler le compte du receveur.
        if (previousCarrierId === null) compterStatistique(char.player, "couronnes");
        activateSecondCrownIfNeeded();
        if (previousCarrierId != null && previousCarrierId !== char.id) {
          const previous = characterById(previousCarrierId);
          if (previous) {
            // Passe entre alliés : le passeur fait vraiment le geste de lancer.
            if (memeEquipe(previous.player, char.player) && typeof playCharacterThrow === "function") playCharacterThrow(previous.id, char.r, char.c);
            playCrownFlight(previous.r, previous.c, char.r, char.c, { arc: .55, duration: 340 });
          }
          // Une passe entre alliés reste douce ; une couronne arrachée à l'adversaire frappe.
          if (previous && previous.player !== char.player && typeof kaykitChoc === "function") {
            kaykitChoc(2);
            kaykitArretBref();
          }
        }
        const deR = Number.isFinite(fromR) ? fromR : char.r;
        const deC = Number.isFinite(fromC) ? fromC : char.c;
        /* Couronne au sol : ramassée à l'écran quand le gardien arrive dessus
           (kaykitDiffererRamassage), pas au moment du clic. */
        if (!(previousCarrierId === null && kaykitDiffererRamassage(char.id, artifact, deR, deC))) {
          playCrownPickup(char.id, deR, deC);
        }
        return true;
      }

      function resetArtifactObject(artifact) {
        if (!artifact) return;
        /* Une couronne validée, ou lâchée par un gardien qui quitte le jeu,
           revient au sanctuaire — immédiatement si aucune couronne n'en est
           partie ce tour-ci, sinon à l'ouverture du tour suivant. */
        if (!couronnePeutEntrerMaintenant()) {
          differerEntreeCouronne(artifact);
          oublierMemoireCouronne(artifact);
          return;
        }
        artifact.active = true;
        artifact.carrierId = null;
        const spawn = findCrownSpawnCell(artifact.id);
        artifact.r = spawn.r;
        artifact.c = spawn.c;
        const occupant = characterAt(spawn.r, spawn.c);
        if (occupant && !characterCarriesCrown(occupant.id)) {
          artifact.carrierId = occupant.id;
          activateSecondCrownIfNeeded();
        }
        oublierMemoireCouronne(artifact);
      }

      // aiCrownMemory (voir aiCrownActionUsed/markAICrownAction, js/game/ai.js)
      // marque "passe gratuite déjà faite" / "pose+poussée déjà faite" par
      // identifiant de couronne, sans jamais s'effacer — un jeton ne pouvait
      // donc bénéficier de ces tactiques gratuites qu'une seule fois sur TOUTE
      // la partie. Une couronne qui repart de zéro après avoir été validée
      // mérite un nouveau trajet, donc un nouveau droit à ces tactiques.
      function oublierMemoireCouronne(artifact) {
        if (!artifact || !state.aiCrownMemory) return;
        delete state.aiCrownMemory[`${artifact.id}:handoff`];
        delete state.aiCrownMemory[`${artifact.id}:drop-push`];
      }

      function playerShortName(player) {
        return player.name && player.name.trim() ? player.name.trim().charAt(0).toUpperCase() : "J";
      }
      function clearMagicPreview() {
        state.selectedMagicPivot = null;
        state.magicPreviewDirection = 0;
        state.magicPreviewSteps = 0;
        state.magicPreviewCells = null;
        state.magicPreviewValid = false;
        state.magicMode = "ile";
      }
      function isSameCell(a, b) {
        return !!a && !!b && a[0] === b[0] && a[1] === b[1];
      }
      function cellInPreviewSet(cells, r, c) {
        return Array.isArray(cells) && cells.some(([pr, pc]) => pr === r && pc === c);
      }


      /* Arêtes de déplacement d'une case : ne dépendent que de la taille du
         plateau. La recherche de l'IA les demande des centaines de milliers de
         fois par tour ; elles sont donc construites une fois par case et
         partagées (lecture seule : aucun appelant ne les modifie). */
      let aretesCache = null;
      let aretesCacheTaille = 0;
      function movementEdges(r, c) {
        let edges;
        if (inside(r, c)) {
          if (aretesCacheTaille !== GRID) { aretesCache = new Array(GRID * GRID); aretesCacheTaille = GRID; }
          const i = r * GRID + c;
          edges = aretesCache[i] || (aretesCache[i] = construireAretes(r, c));
        } else {
          edges = construireAretes(r, c);
        }
        // Murs étoilés (murs.js) : un mur coupe le passage. Filtré ici pour
        // que tous les parcours (jeu, IA, aperçus) le respectent.
        if (mursActifs()) return edges.filter(e => !passageBloque(r, c, e.r, e.c));
        return edges;
      }
      function construireAretes(r, c) {
        const edges = orthogonalNeighbors(r, c).map(([nr, nc]) => ({
          r: nr,
          c: nc,
          cost: 1,
          diagonal: false
        }));

        for (const dr of [-1, 1]) {
          for (const dc of [-1, 1]) {
            const nr = r + dr;
            const nc = c + dc;
            if (!inside(nr, nc)) continue;

            edges.push({
              r: nr,
              c: nc,
              cost: 2,
              diagonal: true
            });
          }
        }
        return edges;
      }

      /** Règle du 23/10 : un gardien qui porte déjà une couronne ne peut pas
       *  s'arrêter sur une case où une couronne est posée au sol (il ne
       *  pourrait pas la ramasser). La traverser reste permis, comme pour
       *  tout gardien : seule la case d'arrivée est interdite. */
      function porteurBloqueParCouronne(char, r, c) {
        return !!char && characterCarriesCrown(char.id) && !!looseArtifactAt(r, c);
      }

      function shortestMovementPath(char, targetR, targetC, maxCost) {
        if (
          !char
          || !inside(targetR, targetC)
          || !isLand(targetR, targetC)
          || characterAt(targetR, targetC)
          || porteurBloqueParCouronne(char, targetR, targetC)
        ) return null;

        const startKey = key(char.r, char.c);
        const targetKey = key(targetR, targetC);
        const distances = new Map([[startKey, 0]]);
        const previous = new Map([[startKey, null]]);
        const open = [{ r: char.r, c: char.c, cost: 0 }];

        while (open.length) {
          open.sort((a, b) => a.cost - b.cost);
          const current = open.shift();
          const currentKey = key(current.r, current.c);

          if (current.cost !== distances.get(currentKey)) continue;
          if (currentKey === targetKey) break;

          for (const edge of movementEdges(current.r, current.c)) {
            const nextKey = key(edge.r, edge.c);
            if (!isLand(edge.r, edge.c)) continue;

            const occupant = characterAt(edge.r, edge.c);
            if (occupant) continue;

            const nextCost = current.cost + edge.cost;
            if (nextCost > maxCost) continue;
            if (nextCost >= (distances.get(nextKey) ?? Infinity)) continue;

            distances.set(nextKey, nextCost);
            previous.set(nextKey, {
              from: [current.r, current.c],
              diagonal: edge.diagonal,
              stepCost: edge.cost
            });
            open.push({ r: edge.r, c: edge.c, cost: nextCost });
          }
        }

        if (!distances.has(targetKey)) return null;

        const path = [];
        let cursor = [targetR, targetC];

        while (key(cursor[0], cursor[1]) !== startKey) {
          const entry = previous.get(key(cursor[0], cursor[1]));
          if (!entry) return null;

          path.unshift({
            r: cursor[0],
            c: cursor[1],
            diagonal: entry.diagonal,
            stepCost: entry.stepCost
          });
          cursor = entry.from;
        }

        const cells = path.map(step => [step.r, step.c]);
        cells.cost = distances.get(targetKey);
        cells.hasDiagonal = path.some(step => step.diagonal);
        cells.steps = path;
        return cells;
      }

      function clearSmartHover() {
        state.actionHoverCell = null;
        state.smartHoverType = null;
        state.smartHoverPath = [];
        // Force explicitement choisie par le joueur pour LA cible actuellement
        // survolée (voir getPushHoverPreview) : n'a plus de sens dès que le
        // survol change de case, donc réinitialisée avec le reste du hover.
        state.smartPushForce = null;
      }

      function beginSmartCharacterAction(char) {
        if (!char || char.player !== state.currentPlayer) return;
        state.phase = "SMART_CHAR";
        state.selectedCharId = char.id;
        state.selectedIslandId = null;
        state.selectedActionType = null;
        state.selectedActionCount = 1;
        state.magicHoverIslandId = null;
        state.magicHoverPivot = null;
        clearMagicPreview();
        clearSmartHover();
        // Le plateau doit montrer, dès la sélection et sans survol, ce que CE
        // gardien peut faire : déplacements accessibles (calcul déjà existant,
        // inchangé) et cibles poussables adjacentes.
        state.reachable = movementRange(char, availableActionCount("MOVE"));
        state.pushOptions = collectUnifiedPushOptions({ pusherId: char.id });
        state.pushHoverOptionId = null;
        state.pushTargetId = null;
        state.smartPushTargets = new Set();
        renderAll();
      }

      function cancelSmartCharacterAction(showMessage = true) {
        if (state.phase !== "SMART_CHAR") return;
        state.phase = "ACTION_SELECT";
        state.selectedCharId = null;
        state.selectedIslandId = null;
        state.selectedActionType = null;
        state.selectedActionCount = 1;
        clearSmartHover();
        clearUnifiedPushOptions();
        state.pendingDirectMoveTarget = null;
        state.reachable = new Set();
        state.smartPushTargets = new Set();
        renderAll();
      }

      function previewSmartCharacterTarget(r, c) {
        const actor = characterById(state.selectedCharId);
        if (!actor) return { type: null, path: [] };

        if (actor.r === r && actor.c === c) {
          return { type: "CANCEL", path: [] };
        }

        const targetChar = characterAt(r, c);
        const targetCrown = looseArtifactAt(r, c);
        const adjacent = Math.abs(actor.r - r) + Math.abs(actor.c - c) === 1;

        /* Couronne au sol adjacente : le clic la RAMASSE (gratuit), comme un
           clic direct sur la couronne. Elle n'était proposée qu'à la poussée,
           et rien du tout sans carte POUSSER. Un porteur ne peut pas en
           prendre une seconde : la poussée reste alors le geste offert. */
        if (adjacent && targetCrown && !characterCarriesCrown(actor.id)) {
          return { type: "PICKUP", path: [] };
        }

        if (adjacent && (targetChar || targetCrown || poussableDuModeAt(r, c)) && availableActionCount("PUSH") > 0) {
          return { type: "PUSH", path: [] };
        }

        if (!targetChar && isLand(r, c)) {
          const availableMoves = availableActionCount("MOVE");
          const path = shortestMovementPath(actor, r, c, availableMoves);
          if (path?.length) {
            return { type: "MOVE", path };
          }
        }

        if (targetChar && targetChar.player === state.currentPlayer) {
          return { type: "SWITCH", path: [] };
        }

        return { type: null, path: [] };
      }

      function handleSmartCharacterClick(r, c, { badgeCouronne = false } = {}) {
        const actor = characterById(state.selectedCharId);
        if (!actor) {
          cancelSmartCharacterAction(false);
          return;
        }

        if (actor.r === r && actor.c === c) {
          cancelSmartCharacterAction();
          return;
        }

        const preview = previewSmartCharacterTarget(r, c);
        const clickedChar = characterAt(r, c);
        const clickedCrown = looseArtifactAt(r, c);
        const adjacent = Math.abs(actor.r - r) + Math.abs(actor.c - c) === 1;

        /* Ramasser une couronne au sol, ou reprendre celle d'un porteur
           adverse en cliquant sa couronne : avec CE gardien, gratuitement. */
        const volPossible = badgeCouronne && adjacent && clickedChar
          && clickedChar.player !== state.currentPlayer && !!artifactCarriedBy(clickedChar.id)
          && !characterCarriesCrown(actor.id);
        if (preview.type === "PICKUP" || volPossible) {
          clearSmartHover();
          clearUnifiedPushOptions();
          state.smartPushTargets = new Set();
          beginCrownRecovery([actor], volPossible ? {
            crownCell: [r, c],
            stealTargetId: clickedChar.id,
            artifactId: artifactCarriedBy(clickedChar.id)?.id || null,
            singleMessage: `${currentPlayer().name} récupère la couronne adverse !`
          } : {
            crownCell: [r, c],
            artifactId: clickedCrown?.id || null,
            singleMessage: "Couronne récupérée."
          });
          return;
        }

        if (preview.type === "PUSH") {
          const options = collectUnifiedPushOptions({
            pusherId: actor.id,
            targetId: clickedChar?.id || clickedCrown?.id || null
          });
          if (!options.length) {
            showToast("Aucune poussée légale vers cette cible.");
            return;
          }
          state.phase = "ACTION";
          state.selectedActionType = "PUSH";
          state.selectedActionCount = 1;
          state.pushOptions = options;
          state.pushTargetId = clickedChar?.id || clickedCrown?.id || null;
          state.pushHoverOptionId = null;
          state.smartHoverType = null;
          state.smartHoverPath = [];
          state.smartPushForce = null;
          state.smartPushTargets = new Set();
          state.reachable = new Set();
          renderAll();
          scheduleKayKitSync();
          return;
        }

        if (preview.type === "MOVE") {
          const cost = preview.path.cost ?? preview.path.length;
          state.phase = "ACTION";
          state.selectedActionType = "MOVE";
          state.selectedActionCount = cost;
          state.actionHoverCell = [r, c];
          state.smartHoverType = null;
          state.smartHoverPath = [];
          state.smartPushTargets = new Set();
          clearUnifiedPushOptions();
          state.reachable = movementRange(actor, cost);
          handleMoveClick(r, c);
          return;
        }

        if (preview.type === "SWITCH" && clickedChar) {
          beginSmartCharacterAction(clickedChar);
          return;
        }

        if (clickedChar) {
          showToast("La poussée nécessite une cible adjacente et une action de poussée disponible.");
        } else if (isLand(r, c)) {
          showToast("Pas assez d’actions de déplacement pour atteindre cette case.");
        } else {
          showToast("Choisissez une case d’île accessible ou une cible adjacente.");
        }
      }

      function setOnlineSetupStatus(message, type = "") {
        // La salle d'attente du menu (écran EN LIGNE « Face-à-face ») suit
        // l'état du salon par cet événement, relayé par version-bootstrap.js.
        window.dispatchEvent(new CustomEvent("ilyos-online-status", {
          detail: { message, type, role: onlineRole, code: onlineRoomCode }
        }));
        const node = document.getElementById("onlineSetupStatus");
        if (!node) return;
        node.textContent = message;
        node.className = `online-setup-status ${type}`.trim();
      }


      async function copyOnlineRoomCode() {
        if (!onlineRoomCode) return;
        try {
          await navigator.clipboard.writeText(onlineRoomCode);
          showToast(`Code ${onlineRoomCode} copié.`);
        } catch (error) {
          const input = document.createElement("textarea");
          input.value = onlineRoomCode;
          document.body.appendChild(input);
          input.select();
          document.execCommand("copy");
          input.remove();
          showToast(`Code ${onlineRoomCode} copié.`);
        }
      }

      function reconnectOnlineNow() {
        if (!state?.onlineMode || onlineConnected) return;
        showToast("Tentative de reconnexion…");
        verifierEnLigneAuRetour();
      }

      function updateOnlineBadge() {
        if (!els.onlineBadge) return;
        if (!state?.onlineMode) {
          els.onlineBadge.classList.add("hidden");
          els.onlineTools?.classList.add("hidden");
          return;
        }
        els.onlineTools?.classList.remove("hidden");
        if (els.onlineRoomCodeLabel) els.onlineRoomCodeLabel.textContent = onlineRoomCode || "—";
        if (els.reconnectOnlineBtn) els.reconnectOnlineBtn.disabled = onlineConnected;
        // L'autre joueur, pour le HUD (js/hud-organique-v2.js) : son portrait
        // s'éteint pendant une coupure.
        els.onlineBadge.dataset.adversaire = String(localPlayerIndex === 1 ? 0 : 1);
        els.onlineBadge.classList.remove("hidden");
        els.onlineBadge.classList.toggle("connected", onlineConnected);
        els.onlineBadge.classList.toggle("waiting", !onlineConnected);
        els.onlineBadge.textContent = onlineConnected
          ? `EN LIGNE · ${onlineRoomCode}`
          : `RECONNEXION · ${onlineRoomCode}`;
      }

      function serializeOnlineState() {
        if (!state) return null;
        return JSON.parse(JSON.stringify({
          ...state,
          reachable: [...(state.reachable || [])],
          fxCells: [],
          inputLocked: false,
          aiThinking: false,
          timerExpiring: false,
          undoHistory: [],
          magicHoverIslandId: null,
          magicHoverPivot: null,
          actionHoverCell: null,
          smartHoverType: null,
          smartHoverPath: [],
          smartPushForce: null,
          smartPushTargets: []
        }));
      }

      function saveOnlineSession() {
        if (!state?.onlineMode || !onlineRole || !onlineRoomCode) return;
        try {
          localStorage.setItem(ONLINE_STORAGE_KEY, JSON.stringify({
            version: 1,
            role: onlineRole,
            roomCode: onlineRoomCode,
            localName: onlineLocalName,
            localPlayerIndex,
            jeton: onlineJetonInvite,
            revision: networkRevision,
            savedAt: Date.now(),
            state: serializeOnlineState()
          }));
        } catch (error) {
          console.warn("Sauvegarde de reprise indisponible.", error);
        }
      }

      function clearOnlineSession() {
        try { localStorage.removeItem(ONLINE_STORAGE_KEY); } catch (error) { }
      }

      // ANNULER de la salle d'attente du menu : ferme le salon ouvert, sans
      // effacer une partie en ligne sauvegardée.
      window.ILYOS_EN_LIGNE = { annuler: () => closeOnlineNetwork(false) };

      function closeOnlineNetwork(clearSaved = false) {
        if (onlineReconnectTimer) {
          clearTimeout(onlineReconnectTimer);
          onlineReconnectTimer = null;
        }
        if (onlineConnectTimeoutTimer) {
          clearTimeout(onlineConnectTimeoutTimer);
          onlineConnectTimeoutTimer = null;
        }
        if (onlineSyncTimer) {
          clearTimeout(onlineSyncTimer);
          onlineSyncTimer = null;
        }
        clearTimeout(onlinePeerTimer);
        onlinePeerTimer = null;
        arreterPouls();
        onlineReprises = 0;
        try { onlineConnection?.close(); } catch (error) { }
        try { onlinePeer?.destroy(); } catch (error) { }
        onlineConnection = null;
        onlinePeer = null;
        onlineConnected = false;
        onlineRole = null;
        onlineRoomCode = "";
        localPlayerIndex = null;
        networkApplyingState = false;
        if (clearSaved) clearOnlineSession();
        updateOnlineBadge();
      }

      function sendOnlineMessage(message) {
        if (!onlineConnection?.open) return false;
        try {
          onlineConnection.send(message);
          return true;
        } catch (error) {
          return false;
        }
      }

      function scheduleOnlineSync() {
        if (
          !state?.onlineMode
          || networkApplyingState
          || !onlineConnected
          || state.currentPlayer !== localPlayerIndex
        ) return;

        clearTimeout(onlineSyncTimer);
        onlineSyncTimer = setTimeout(() => {
          if (!state?.onlineMode || !onlineConnected || state.currentPlayer !== localPlayerIndex) return;
          networkRevision = Math.max(networkRevision, state.networkRevision || 0) + 1;
          state.networkRevision = networkRevision;
          const payload = serializeOnlineState();
          sendOnlineMessage({ type: "state", revision: networkRevision, state: payload });
          if (onlineRole === "host") reglesArbitreReference(payload, localPlayerIndex);
          saveOnlineSession();
        }, 100);
      }


      function forceOnlineSync() {
        if (!state?.onlineMode || networkApplyingState || !onlineConnected) return;
        clearTimeout(onlineSyncTimer);
        networkRevision = Math.max(networkRevision, state.networkRevision || 0) + 1;
        state.networkRevision = networkRevision;
        const payload = serializeOnlineState();
        sendOnlineMessage({ type: "state", revision: networkRevision, state: payload });
        if (onlineRole === "host") reglesArbitreReference(payload, localPlayerIndex);
        saveOnlineSession();
      }

      /* Un état reçu du pair n'est jamais adopté tel quel. Plusieurs écrans
         l'affichent par innerHTML (fiche, HUD, cases) : un nom, une couleur
         ou une icône forgés deviendraient du HTML exécuté chez l'adversaire.
         On refuse donc ce qui n'a pas la forme d'une partie, on ramène les
         textes affichés à du texte simple et on écarte toute chaîne qui
         contient du balisage. Ce n'est pas un arbitre des règles : un pair
         malhonnête peut encore jouer un coup illégal, mais plus exécuter de
         code ni casser l'écran de l'autre. */
      const ONLINE_COULEUR_VALIDE = /^#[0-9a-f]{3,8}$/i;

      function nettoyerNomEnLigne(valeur, defaut) {
        const nom = String(valeur ?? "")
          .replace(/[\u0000-\u001f\u007f<>&"'`]/g, "")
          .trim()
          .slice(0, 24);
        return nom || defaut;
      }

      function valeursCollection(cle, champ) {
        try {
          const categorie = PROGRESSION_COLLECTION.find(c => c.cle === cle);
          return categorie ? categorie.objets.map(objet => objet[champ]) : [];
        } catch (_) {
          return [];
        }
      }

      function contientBalisage(valeur, profondeur = 0) {
        if (typeof valeur === "string") return /[<>]/.test(valeur);
        if (!valeur || typeof valeur !== "object" || profondeur > 12) return false;
        return Object.values(valeur).some(v => contientBalisage(v, profondeur + 1));
      }

      const GRID_MAX_ONLINE = 32;
      function validerEtatEnLigne(incoming) {
        if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) return false;
        if (!Array.isArray(incoming.players) || incoming.players.length !== 2) return false;
        if (!Array.isArray(incoming.islands) || !Array.isArray(incoming.characters)) return false;
        if (incoming.currentPlayer !== 0 && incoming.currentPlayer !== 1) return false;
        if (!BOARD_SIZES.includes(Number(incoming.boardSize))) return false;

        /* Plafond du score : 3 couronnes, mais les buts de Rotation
           (Balises, Effondrement…) comptent jusqu'à leur propre cible, et un
           tour peut la dépasser de quelques points (plusieurs balises tenues
           d'un coup). Refuser au-delà de 3 figeait ces parties en ligne dès
           le 4e point. */
        let plafondScore = 3;
        try {
          const cible = Math.min(99, Number(rotationCible(incoming)) || 3);
          if (cible > 3) plafondScore = cible + 4;
        } catch (_) { }
        const heros = valeursCollection("heros", "valeur");
        const titres = valeursCollection("titre", "nom");
        for (let i = 0; i < incoming.players.length; i++) {
          const joueur = incoming.players[i];
          if (!joueur || typeof joueur !== "object" || joueur.id !== i) return false;
          if (typeof joueur.color !== "string" || !ONLINE_COULEUR_VALIDE.test(joueur.color)) return false;
          if (!Number.isInteger(joueur.score) || joueur.score < 0 || joueur.score > plafondScore) return false;
          joueur.name = nettoyerNomEnLigne(joueur.name, `JOUEUR ${i + 1}`);
          if (!PLAYER_ICONS.includes(joueur.icon)) joueur.icon = PLAYER_ICONS[i];
          if (joueur.heros != null && !heros.includes(joueur.heros)) delete joueur.heros;
          if (joueur.titre != null && !titres.includes(joueur.titre)) delete joueur.titre;
        }
        if (incoming.murs != null) {
          if (!Array.isArray(incoming.murs) || incoming.murs.length > 12) return false;
          const coin = v => Number.isInteger(v) && v >= 0 && v <= GRID_MAX_ONLINE;
          if (!incoming.murs.every(m => m && (m.o === "h" || m.o === "v") && coin(m.i) && coin(m.j)
            && Number.isInteger(m.n) && m.n >= 1 && m.n <= 3)) return false;
        }
        return !contientBalisage(incoming);
      }

      /* Réception d'un état par le réseau : en plus de la forme, l'ordre.
         L'invité suit l'hôte (révision égale admise : c'est le renvoi de
         l'hôte à la reconnexion ou l'accusé de réception). L'hôte n'accepte
         de l'invité qu'un état strictement plus récent, et seulement pendant
         le tour de l'invité. */
      function recevoirEtatEnLigne(message) {
        const revision = message.revision;
        if (!Number.isInteger(revision) || revision < 0) return false;
        if (onlineRole === "host") {
          if (revision <= (networkRevision || 0)) return false;
          if (!state?.onlineMode) return false;
          /* Choix de départ du deckbuilding (rotation-paquet.js) : il se joue
             avant le premier tour, chacun à son rang, pendant que
             currentPlayer désigne celui qui ouvrira. La carte de l'invité est
             acceptée à son rang à lui. */
          const choixInvite = choixEnCours() && choixJoueurAuTrait()?.id !== localPlayerIndex;
          if (state.currentPlayer === localPlayerIndex && !choixInvite) return false;
          if (choixInvite) return applyOnlineState(message.state, revision);
          /* Arbitre (regles.js) : l'hôte rejoue les coups de l'invité et
             compare. En observation pour l'instant : rien n'est refusé. */
          if (validerEtatEnLigne(message.state)) reglesArbitreObserver(message.state, localPlayerIndex);
        } else if (revision < (networkRevision || 0)) {
          return false;
        } else if (revision === (networkRevision || 0) && revision > 0
          && state?.onlineMode && state.currentPlayer === localPlayerIndex
          && message.state?.currentPlayer === localPlayerIndex) {
          /* Accusé de réception de l'hôte pendant le tour de l'invité : c'est
             l'état que l'invité vient d'envoyer. L'adopter remplaçait la
             partie en cours de tour par une copie déjà dépassée (le geste fait
             entre l'envoi et l'accusé disparaissait), vidait l'historique
             d'annulation à chaque geste et coupait un tour en cours (CPU,
             minuteur). Il confirme seulement la révision. */
          return true;
        }
        return applyOnlineState(message.state, revision);
      }

      function applyOnlineState(incoming, revision = 0) {
        if (!validerEtatEnLigne(incoming)) {
          console.warn("État en ligne refusé : forme invalide.");
          return false;
        }

        const etatPrecedent = state;
        const taillePrecedente = GRID;
        networkApplyingState = true;
        try {
          stopTurnTimer();
          aiRunToken++;

          // L'invité ne choisit pas la taille du plateau : sans ce recalage,
          // son GRID/CENTER/CORNERS locaux restent sur le défaut (ou une
          // partie précédente) alors que les positions reçues sont celles de
          // l'hôte — décalage silencieux du rendu et des cases cliquables.
          setBoardSize(incoming.boardSize);

          state = incoming;
          state.onlineMode = true;
          state.soloMode = false;
          state.visualMode = "alternative";
          applyVisualMode(state.visualMode);
          state.players.forEach(player => {
            player.isAI = false;
            player.aiDifficulty = null;
          });
          state.reachable = new Set(incoming.reachable || []);
          state.inputLocked = false;
          state.aiThinking = false;
          state.timerExpiring = false;
          state.fxCells = [];
          state.undoHistory = [];
          state.networkRevision = revision || incoming.networkRevision || 0;
          networkRevision = state.networkRevision;
          // turnDurationSeconds() lit l'état reçu de l'hôte : sans limite, il n'y
          // a ni deadline ni temps restant à recalculer.
          state.turnTimeLeft = state.turnDeadline
            ? Math.max(0, (state.turnDeadline - Date.now()) / 1000)
            : (turnDurationSeconds() || null);

          els.setupScreen.classList.add("hidden");
          els.gameScreen.classList.remove("hidden");
          els.gameScreen.classList.remove("ai-turn");
          renderAll();

          if (state.setupSelectionPending) {
            state.inputLocked = true;
            stopTurnTimer();
            openSymmetricSetupOverlay({
              waiting: onlineRole === "guest",
              selectedId: state.startingBoardPreset || "open"
            });
          } else {
            closeSymmetricSetupOverlay();
            startTurnTimer(false);
          }
        } catch (error) {
          // Un état passé la validation mais illisible plus loin : on garde
          // la partie d'avant plutôt qu'un écran à moitié reconstruit.
          console.warn("État en ligne refusé : application impossible.", error);
          state = etatPrecedent;
          setBoardSize(taillePrecedente);
          try { if (state) renderAll(); } catch (_) { }
          return false;
        } finally {
          networkApplyingState = false;
        }

        updateOnlineBadge();
        saveOnlineSession();
        return true;
      }

      /* POULS ET REPRISE.
         Une connexion WebRTC peut mourir sans prévenir : téléphone mis en
         veille, Wi-Fi qui bascule en 4G, onglet gelé. Le canal se croit
         encore ouvert et les coups envoyés se perdent. Chaque côté envoie
         donc un « pouls » toutes les quelques secondes et répond tout de
         suite à celui de l'autre (un onglet en arrière-plan, dont les
         minuteries sont ralenties, répond quand même) ; après un long
         silence, la connexion est tenue pour perdue et l'invité se
         reconnecte, de plus en plus espacé, jusqu'à ce que l'hôte réponde.
         Un pair qui ne connaît pas le pouls (ancienne version du jeu) n'est
         jamais coupé pour silence.
         À la reprise, celui qui a joué des coups que l'autre n'a peut-être
         pas reçus les renvoie : l'hôte renvoie toujours son état, l'invité
         renvoie le sien s'il est plus récent que le dernier confirmé. Les
         règles de révision de recevoirEtatEnLigne départagent le reste. */
      const ONLINE_POULS_MS = 4000;
      const ONLINE_SILENCE_MS = 15000;
      let onlinePairPouls = false;

      function nouveauJetonInvite() {
        try {
          const octets = crypto.getRandomValues(new Uint8Array(12));
          return [...octets].map(o => o.toString(16).padStart(2, "0")).join("");
        } catch (_) {
          return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
        }
      }

      function arreterPouls() {
        clearInterval(onlinePoulsTimer);
        onlinePoulsTimer = null;
      }

      function demarrerPouls() {
        arreterPouls();
        onlinePoulsTimer = setInterval(() => {
          if (!onlineConnected) return;
          if (onlinePairPouls && Date.now() - onlineDernierSigne > ONLINE_SILENCE_MS) {
            const connexion = onlineConnection;
            perteConnexion(connexion);
            try { connexion?.close(); } catch (error) { }
            return;
          }
          sendOnlineMessage({ type: "pouls", revision: networkRevision });
        }, ONLINE_POULS_MS);
      }

      /* La connexion courante est perdue (fermée ou silencieuse). Une
         ancienne connexion, déjà remplacée, ne compte plus. */
      function perteConnexion(connection) {
        if (connection && connection !== onlineConnection) return;
        arreterPouls();
        const etaitConnecte = onlineConnected;
        onlineConnected = false;
        updateOnlineBadge();
        if (state?.onlineMode && etaitConnecte) {
          renderAll();
          showToast("Connexion interrompue : la partie est conservée, reconnexion automatique…");
          saveOnlineSession();
        }
        if (onlineRole === "guest") scheduleGuestReconnect();
      }

      /* Retour sur l'onglet, réseau revenu ou bouton Reconnecter : on
         vérifie tout de suite au lieu d'attendre la prochaine tentative. */
      function verifierEnLigneAuRetour() {
        if (!onlineRole || !onlineRoomCode) return;
        if (onlineConnected) {
          // Laisse au pair le temps de répondre avant de juger le silence.
          onlineDernierSigne = Math.max(onlineDernierSigne, Date.now() - ONLINE_SILENCE_MS + 5000);
          sendOnlineMessage({ type: "pouls", revision: networkRevision });
          if (onlinePeer?.disconnected && !onlinePeer.destroyed) planifierRetablissementPeer(0);
          return;
        }
        onlineReprises = 0;
        if (onlineRole === "guest") {
          clearTimeout(onlineReconnectTimer);
          onlineReconnectTimer = null;
          repriseEnLigne();
        } else if (!onlinePeer || onlinePeer.destroyed || onlinePeer.disconnected) {
          planifierRetablissementPeer(0);
        }
      }

      try {
        window.addEventListener("online", () => { if (state?.onlineMode) verifierEnLigneAuRetour(); });
        document.addEventListener("visibilitychange", () => {
          if (!document.hidden && state?.onlineMode) verifierEnLigneAuRetour();
        });
      } catch (_) { }

      /* Le pouls porte la révision de chacun. Une coupure plus courte que
         le silence toléré ne ferme rien, mais les coups envoyés pendant ce
         temps ont pu se perdre : sans rattrapage, l'un attendait un tour que
         l'autre croyait parti, et la partie restait figée. Celui qui a de
         l'avance renvoie son état ; les règles de recevoirEtatEnLigne
         départagent comme d'habitude. Un pair d'une ancienne version
         n'envoie pas de révision : rien ne change pour lui. */
      let onlineDernierRattrapage = 0;
      function rattraperPair(revisionPair) {
        if (!Number.isInteger(revisionPair) || !state?.onlineMode || !onlineConnected) return;
        if (revisionPair >= networkRevision || Date.now() - onlineDernierRattrapage < ONLINE_POULS_MS) return;
        // L'invité ne renvoie que ce que l'hôte n'a pas confirmé.
        if (onlineRole === "guest" && networkRevision <= onlineRevisionConfirmee) return;
        onlineDernierRattrapage = Date.now();
        sendOnlineMessage({ type: "state", revision: networkRevision, state: serializeOnlineState() });
      }

      function attachOnlineConnection(connection) {
        if (onlineConnection && onlineConnection !== connection) {
          const ancienne = onlineConnection;
          onlineConnection = connection;
          try { ancienne.close(); } catch (error) { }
        }
        onlineConnection = connection;

        connection.on("open", () => {
          if (connection !== onlineConnection) return;
          clearTimeout(onlineConnectTimeoutTimer);
          onlineConnectTimeoutTimer = null;
          clearTimeout(onlineReconnectTimer);
          onlineReconnectTimer = null;
          const reprise = !!state?.onlineMode;
          onlineConnected = true;
          onlineReprises = 0;
          onlinePairPouls = false;
          onlineDernierSigne = Date.now();
          demarrerPouls();
          updateOnlineBadge();

          if (onlineRole === "guest") {
            sendOnlineMessage({
              type: "hello",
              name: onlineLocalName,
              jeton: onlineJetonInvite,
              revision: networkRevision,
              apparence: progressionApparenceLocale()
            });
            // Des coups partis pendant la coupure ont pu se perdre : l'état
            // local plus récent que le dernier confirmé est renvoyé tel quel
            // (même révision). Sinon, on demande celui de l'hôte.
            if (state?.onlineMode && networkRevision > onlineRevisionConfirmee) {
              sendOnlineMessage({ type: "state", revision: networkRevision, state: serializeOnlineState() });
            } else {
              sendOnlineMessage({ type: "request-state" });
            }
          } else if (state?.onlineMode) {
            sendOnlineMessage({
              type: "state",
              revision: state.networkRevision || networkRevision,
              state: serializeOnlineState()
            });
          }
          saveOnlineSession();
          // L'invité n'a pas encore d'état : il arrive avec la réponse de l'hôte.
          if (state) renderAll();
          showToast(reprise ? "Reconnecté : la partie continue." : "Connexion en ligne établie.");
        });

        connection.on("data", message => {
          // Une connexion remplacée ne parle plus au nom du pair.
          if (connection !== onlineConnection) return;
          if (!message || typeof message !== "object") return;
          onlineDernierSigne = Date.now();

          if (message.type === "pouls") {
            onlinePairPouls = true;
            sendOnlineMessage({ type: "pouls-retour", revision: networkRevision });
            rattraperPair(message.revision);
            return;
          }
          if (message.type === "pouls-retour") {
            onlinePairPouls = true;
            rattraperPair(message.revision);
            return;
          }

          if (message.type === "salon-complet" && onlineRole === "guest") {
            if (state?.onlineMode) {
              showToast("Le salon est déjà occupé par un autre appareil : nouvelle tentative…");
              return;
            }
            // Pas encore de partie : inutile d'insister, le salon est pris.
            setOnlineSetupStatus(`Le salon ${onlineRoomCode} est complet : une partie s’y joue déjà à deux.`, "error");
            closeOnlineNetwork(false);
            return;
          }

          if (message.type === "hello" && onlineRole === "host") {
            // Le jeton de l'invité lui garde sa place : à son retour après
            // une coupure, il reprend la connexion même si l'ancienne paraît
            // encore ouverte. Seul le premier invité de la partie le fixe.
            const jeton = typeof message.jeton === "string" && /^[0-9a-z]{8,40}$/.test(message.jeton) ? message.jeton : "";
            if (jeton && (!state?.onlineMode || !onlineJetonInvite)) onlineJetonInvite = jeton;
            if (!state?.onlineMode) {
              createOnlineGame(
                onlineLocalName || "JOUEUR 1",
                nettoyerNomEnLigne(message.name, "JOUEUR 2").toLocaleUpperCase("fr-FR"),
                message.apparence
              );
            } else {
              sendOnlineMessage({
                type: "state",
                revision: state.networkRevision || networkRevision,
                state: serializeOnlineState()
              });
              saveOnlineSession();
            }
            return;
          }

          if (message.type === "request-state" && onlineRole === "host" && state?.onlineMode) {
            sendOnlineMessage({
              type: "state",
              revision: state.networkRevision || networkRevision,
              state: serializeOnlineState()
            });
            return;
          }

          if (message.type === "state") {
            const adopte = recevoirEtatEnLigne(message);
            if (adopte) onlineRevisionConfirmee = Math.max(onlineRevisionConfirmee, message.revision);
            // Accusé de réception de l'hôte : l'état adopté, à la même
            // révision. La relever ici ferait refuser à l'hôte l'envoi
            // suivant de l'invité, parti avant d'avoir reçu cet accusé.
            if (adopte && onlineRole === "host") {
              setTimeout(() => {
                if (!state?.onlineMode || !onlineConnected) return;
                sendOnlineMessage({
                  type: "state",
                  revision: state.networkRevision || networkRevision,
                  state: serializeOnlineState()
                });
                saveOnlineSession();
              }, 40);
            }
          }
        });

        connection.on("close", () => perteConnexion(connection));

        connection.on("error", error => {
          console.warn("Connexion PeerJS", error);
        });
      }

      function scheduleGuestReconnect() {
        if (onlineReconnectTimer || onlineRole !== "guest") return;
        // 1 s, 2 s, 4 s, 8 s puis toutes les 10 s.
        const delai = Math.min(10000, 1000 * 2 ** Math.min(onlineReprises, 4));
        onlineReprises++;
        onlineReconnectTimer = setTimeout(() => {
          onlineReconnectTimer = null;
          repriseEnLigne();
        }, delai);
      }

      /* Invité : rétablit d'abord le lien au serveur de rendez-vous si besoin
         (son « open » relance alors la connexion), sinon rappelle l'hôte. */
      function repriseEnLigne() {
        if (onlineRole !== "guest" || !onlineRoomCode) return;
        if (onlineConnected && onlineConnection?.open) return;
        if (!onlinePeer || onlinePeer.destroyed) {
          creerPeerEnLigne(onlineRole, onlineRoomCode);
          scheduleGuestReconnect();
          return;
        }
        if (onlinePeer.disconnected) {
          try { onlinePeer.reconnect(); } catch (error) { }
          scheduleGuestReconnect();
          return;
        }
        connectGuestToHost();
      }

      /* Hôte (et invité) : le lien au serveur de rendez-vous est perdu. Sans
         lui, l'invité ne peut pas revenir : on le rétablit, avec le même
         code de salon, en espaçant les essais. */
      function planifierRetablissementPeer(delaiImpose = null) {
        if (!onlineRole || !onlineRoomCode) return;
        clearTimeout(onlinePeerTimer);
        const delai = delaiImpose ?? Math.min(15000, 1500 * 2 ** Math.min(onlineReprises, 4));
        onlineReprises++;
        onlinePeerTimer = setTimeout(() => {
          onlinePeerTimer = null;
          if (!onlineRole || !onlineRoomCode) return;
          if (!onlinePeer || onlinePeer.destroyed) {
            creerPeerEnLigne(onlineRole, onlineRoomCode);
          } else if (onlinePeer.disconnected) {
            try { onlinePeer.reconnect(); } catch (error) { creerPeerEnLigne(onlineRole, onlineRoomCode); }
          }
        }, delai);
      }

      function connectGuestToHost() {
        if (!onlinePeer || onlineRole !== "guest" || !onlineRoomCode) return;
        if (onlineConnection?.open && onlineConnected) return;

        const hostId = `ilyos-${onlineRoomCode.toLowerCase()}-host`;
        const connection = onlinePeer.connect(hostId, {
          reliable: true,
          serialization: "json",
          metadata: { roomCode: onlineRoomCode, role: "guest", name: onlineLocalName, jeton: onlineJetonInvite }
        });
        if (!connection) {
          scheduleGuestReconnect();
          return;
        }
        attachOnlineConnection(connection);

        // Le SDK ne signale ni erreur ni "close" quand l'offre WebRTC ne reçoit
        // jamais de réponse (hôte injoignable en pair-à-pair malgré la
        // signalisation OK) : ça reste bloqué sur "Connexion…" indéfiniment.
        // Ce filet transforme ce silence en échec explicite, avec reprise
        // automatique comme les autres cas d'erreur.
        clearTimeout(onlineConnectTimeoutTimer);
        onlineConnectTimeoutTimer = setTimeout(() => {
          onlineConnectTimeoutTimer = null;
          if (onlineConnection !== connection || connection.open) return;
          try { connection.close(); } catch (error) { }
          if (!state?.onlineMode) setOnlineSetupStatus("Connexion impossible : l’hôte est injoignable. Nouvelle tentative…", "error");
          scheduleGuestReconnect();
        }, 12000);
      }

      function initializeOnlinePeer(role, roomCode) {
        if (typeof Peer === "undefined") {
          setOnlineSetupStatus("Le module de connexion n’a pas pu être chargé. Vérifiez votre accès Internet.", "error");
          return;
        }

        closeOnlineNetwork(false);
        onlineRole = role;
        onlineRoomCode = roomCode;
        localPlayerIndex = role === "host" ? 0 : 1;
        if (role === "guest" && !onlineJetonInvite) onlineJetonInvite = nouveauJetonInvite();
        creerPeerEnLigne(role, roomCode);
      }

      /* Crée le lien au serveur de rendez-vous, sans toucher à la partie :
         sert au premier lancement comme à chaque rétablissement. */
      function creerPeerEnLigne(role, roomCode) {
        if (typeof Peer === "undefined") return;
        const ancien = onlinePeer;
        onlinePeer = null;
        try { ancien?.destroy(); } catch (error) { }
        const peerId = role === "host" ? `ilyos-${roomCode.toLowerCase()}-host` : undefined;

        // PeerJS ne fournit qu'un unique serveur STUN par défaut. Sur certains
        // réseaux (isolation Wi-Fi, NAT restrictif, 4G), la négociation directe
        // échoue silencieusement et la connexion reste bloquée sans jamais
        // déclencher d'erreur. Plusieurs STUN redondants + un relais TURN
        // public (OpenRelay, gratuit et sans clé) donnent une vraie chance de
        // réussir même quand le pair-à-pair direct est impossible.
        const peer = new Peer(peerId, {
          debug: 1,
          config: {
            iceServers: [
              { urls: "stun:stun.l.google.com:19302" },
              { urls: "stun:stun1.l.google.com:19302" },
              { urls: "stun:global.stun.twilio.com:3478" },
              { urls: "turn:openrelay.metered.ca:80", username: "openrelayproject", credential: "openrelayproject" },
              { urls: "turn:openrelay.metered.ca:443", username: "openrelayproject", credential: "openrelayproject" },
              { urls: "turn:openrelay.metered.ca:443?transport=tcp", username: "openrelayproject", credential: "openrelayproject" }
            ]
          }
        });
        onlinePeer = peer;
        // Un lien remplacé ne parle plus au nom du salon.
        const courant = () => peer === onlinePeer;

        peer.on("open", () => {
          if (!courant()) return;
          if (role === "host") {
            onlineReprises = 0;
            if (state?.onlineMode) return;
            setOnlineSetupStatus(`Salon ${roomCode} créé. Envoyez ce code au deuxième joueur.`, "success");
            showToast(`Salon ${roomCode} prêt : en attente du deuxième joueur.`);
          } else {
            if (!state?.onlineMode) setOnlineSetupStatus(`Connexion au salon ${roomCode}…`);
            connectGuestToHost();
          }
        });

        peer.on("connection", connection => {
          if (!courant() || role !== "host") return;
          // Un salon, deux joueurs : tant que l'invité est connecté, une
          // autre connexion (code de salon deviné ou partagé) est refusée au
          // lieu de lui prendre sa place. L'invité qui revient après une
          // coupure la reprend : par son jeton, ou parce que l'ancienne
          // connexion est fermée ou restée muette (pouls).
          const jeton = connection?.metadata?.jeton;
          const memeInvite = !!onlineJetonInvite && jeton === onlineJetonInvite;
          if (onlineConnected && onlineConnection?.open && onlineConnection !== connection && !memeInvite) {
            /* Le refusé est prévenu que le salon est complet : sans ce mot,
               il lisait « l'hôte est injoignable » et réessayait sans fin. */
            const fermer = () => { try { connection.close(); } catch (error) { } };
            try {
              connection.on("open", () => {
                try { connection.send({ type: "salon-complet" }); } catch (error) { }
                setTimeout(fermer, 120);
              });
            } catch (error) { }
            setTimeout(fermer, 2000);
            return;
          }
          attachOnlineConnection(connection);
        });

        peer.on("disconnected", () => {
          if (!courant()) return;
          // Seul le lien au serveur de rendez-vous est coupé : la connexion
          // avec l'autre joueur, elle, peut continuer. On le rétablit sans
          // bloquer la partie ; le pouls juge la connexion elle-même.
          planifierRetablissementPeer();
        });

        peer.on("error", error => {
          if (!courant()) return;
          console.warn("PeerJS", error);
          const type = error?.type;
          if (role === "host") {
            if (state?.onlineMode) {
              // En partie (ou à la reprise après un rechargement), le serveur
              // garde parfois quelques secondes l'ancien lien de ce salon
              // (« unavailable-id ») : c'est le nôtre, on réessaie.
              planifierRetablissementPeer();
            } else if (type === "unavailable-id") {
              setOnlineSetupStatus("Ce code est déjà utilisé. Choisissez un autre code ou rejoignez la partie.", "error");
            } else {
              setOnlineSetupStatus("Connexion impossible pour le moment. Réessayez.", "error");
            }
            return;
          }
          if (!state?.onlineMode) setOnlineSetupStatus("Salon momentanément indisponible. Nouvelle tentative automatique…", "error");
          scheduleGuestReconnect();
        });
      }

      /* Les dispositions symétriques sont écrites en coordonnées absolues pour
         un plateau 11×11. Sur une grille plus large, une cellule comme [10, 9]
         — collée au coin opposé — se retrouverait au milieu de nulle part.

         La conversion préserve donc la DISTANCE AU BORD le plus proche, axe par
         axe : ce qui touchait un bord y reste collé, et l'anneau supplémentaire
         s'ajoute au centre. C'est le choix retenu pour le 13×13 — les ouvertures
         restent celles qu'on connaît, le milieu devient plus ouvert.

         Une cellule strictement au centre du 11×11 (indice 5) reste au centre.
         Entre les deux, l'écart est réparti vers le centre, donc deux pièces
         voisines peuvent se séparer d'une case : c'est voulu, c'est ce qui
         élargit le plateau plutôt que de l'étirer. */
      const SYMMETRIC_PRESET_SOURCE_GRID = 11;
      function scalePresetIndex(index) {
        if (GRID === SYMMETRIC_PRESET_SOURCE_GRID) return index;
        const milieu = (SYMMETRIC_PRESET_SOURCE_GRID - 1) / 2;
        if (index === milieu) return (GRID - 1) / 2;
        if (index < milieu) return index;                          // ancré au bord haut/gauche
        return GRID - 1 - (SYMMETRIC_PRESET_SOURCE_GRID - 1 - index); // ancré au bord bas/droit
      }
      function scalePresetCell([r, c]) {
        return [scalePresetIndex(r), scalePresetIndex(c)];
      }
      /* Une disposition dessinée pour une taille précise (champ `grille`)
         garde ses coordonnées telles quelles : elle n'est proposée que sur un
         plateau de cette taille (symmetricSetupDisponible). */
      function symmetricSetupDisponible(definition) {
        return !!definition && (!definition.grille || definition.grille === GRID);
      }
      /* Un setup dont le camp 1 est déjà son propre miroir n'a pas de version
         Défense distincte : échanger les équipes ne changerait rien. */
      function symmetricSetupInvariantParEchange(definition) {
        const bord = (definition.grille || SYMMETRIC_PRESET_SOURCE_GRID) - 1;
        const signature = (iles, gardiens) => JSON.stringify([
          iles.map(cells => cells.map(([r, c]) => `${r},${c}`).sort().join(" ")).sort(),
          gardiens.map(([r, c]) => `${r},${c}`).sort()
        ]);
        return signature(definition.baseIslands, definition.characters) === signature(
          definition.baseIslands.map(cells => cells.map(([r, c]) => [r, bord - c])),
          definition.characters.map(([r, c]) => [r, bord - c]));
      }
      function symmetricSetupIds() {
        return Object.keys(SYMMETRIC_DUEL_SETUPS)
          .filter(id => symmetricSetupDisponible(SYMMETRIC_DUEL_SETUPS[id]) && !SYMMETRIC_DUEL_SETUPS[id].but);
      }

      function makeSymmetricPresetIsland(id, owner, cells) {
        const minR = Math.min(...cells.map(([r]) => r));
        const minC = Math.min(...cells.map(([, c]) => c));
        return {
          id,
          owner,
          anchor: { r: minR, c: minC },
          relCells: cells.map(([r, c]) => [r - minR, c - minC]),
          cells: cells.map(([r, c]) => [r, c])
        };
      }

      function mirrorPresetCells(cells) {
        return cells.map(([r, c]) => [r, GRID - 1 - c]);
      }

      function buildSymmetricPreset(baseIslands, characters, grille = null, inverse = false) {
        const islands = [];
        let id = 1;

        // Conversion à la taille réelle du plateau avant tout le reste : le
        // miroir doit opérer sur les coordonnées finales, pas sur celles du 11×11.
        const echelle = grille === GRID ? (cell => [cell[0], cell[1]]) : scalePresetCell;
        const ajustees = baseIslands.map(cells => cells.map(echelle));

        // `inverse` (version Défense) : les deux équipes échangent leurs places.
        const a = inverse ? 1 : 0;
        const b = 1 - a;
        ajustees.forEach(cells => {
          islands.push(makeSymmetricPresetIsland(id++, a, cells));
        });
        ajustees.forEach(cells => {
          islands.push(makeSymmetricPresetIsland(id++, b, mirrorPresetCells(cells)));
        });

        const gardiens = (joueur, miroir) => characters.map((position, index) => {
          const [r, c] = echelle(position);
          return { id: `char-${joueur}-symmetric-${index}`, player: joueur, r, c: miroir ? GRID - 1 - c : c };
        });
        return {
          islands,
          characters: inverse
            ? [...gardiens(0, true), ...gardiens(1, false)]
            : [...gardiens(0, false), ...gardiens(1, true)]
        };
      }

      const SYMMETRIC_DUEL_SETUPS = (() => {
        const definitions = {
          /* Départ dessiné pour la Traversée (rotation-traversee.js) : les
             coureurs des deux camps se croisent autour du centre, chacun
             à deux îles de son arrivée. */
          relais: {
            name: "Le Relais",
            but: "traversee",
            posture: "Offensif",
            description: "Quatre coureurs par équipe, déjà partis de leurs villages, se croisent au centre. Il manque deux îles à chaque route.",
            style: "12 îles • Traversée",
            baseIslands: [
              [[1, 1], [1, 2], [2, 1]],
              [[9, 9], [9, 8], [8, 9]],
              [[2, 3], [3, 3], [3, 4]],
              [[8, 7], [7, 7], [7, 6]],
              [[4, 4], [4, 3]],
              [[6, 6], [6, 7]]
            ],
            characters: [[4, 4], [6, 6], [3, 3], [7, 7]]
          },
          /* Le même départ pour la longue course, vers son autre village : sur
             chaque bord, deux coureurs adverses se croisent, déjà passés de
             l'autre côté ; deux autres partent du centre. */
          relaisCroise: {
            name: "Le Relais croisé",
            but: "traversee",
            posture: "Offensif",
            description: "Quatre coureurs par équipe, déjà partis. Sur chaque bord, deux adversaires se croisent à quelques cases de leur arrivée.",
            style: "12 îles • Traversée",
            baseIslands: [
              [[1, 1], [1, 2], [2, 1]],
              [[9, 9], [9, 8], [8, 9]],
              [[4, 8], [4, 7], [3, 7]],
              [[6, 2], [6, 3], [7, 3]],
              [[4, 4], [3, 4]],
              [[6, 6], [7, 6]]
            ],
            characters: [[4, 8], [6, 2], [4, 4], [6, 6]],
            // Rangs des coureurs partis du village le plus LOIN d'eux.
            passes: [0, 1]
          },

          scouts: {
            name: "Duel des éclaireurs",
            posture: "Ouvert",
            description: "Seulement quatre îles et deux gardiens par équipe, un sur chaque village. Le plateau reste presque entièrement libre : chaque construction et chaque rotation modifient profondément la partie.",
            style: "4 îles • Construction",
            baseIslands: [
              [[0, 1], [1, 1], [1, 2]],
              [[10, 9], [9, 9], [9, 8]]
            ],
            characters: [[0, 0], [10, 10]]
          },

          open: {
            name: "Archipels ouverts",
            posture: "Offensif",
            description: "Huit îles et deux gardiens par équipe. Les routes de départ sont courtes, le centre demeure ouvert et chaque île possède plusieurs rotations possibles.",
            style: "8 îles • Très mobile",
            baseIslands: [
              [[0, 1], [1, 1], [1, 2]],
              [[10, 9], [9, 9], [9, 8]],
              [[3, 2], [3, 3], [4, 3]],
              [[7, 8], [7, 7], [6, 7]]
            ],
            characters: [[1, 1], [9, 9]]
          },

          lanes: {
            name: "Grandes passerelles",
            posture: "Équilibré",
            description: "Huit îles forment des axes larges sans fermer les espaces de magie. Deux gardiens permettent de défendre un village tout en progressant vers la couronne.",
            style: "8 îles • Déplacements",
            baseIslands: [
              [[1, 1], [1, 2], [2, 1], [2, 2]],
              [[8, 8], [8, 9], [9, 8], [9, 9]],
              [[3, 3], [3, 4], [4, 3]],
              [[7, 7], [7, 6], [6, 7]]
            ],
            characters: [[1, 1], [9, 9]]
          },

          spiral: {
            name: "Spirale des vents",
            posture: "Équilibré",
            description: "Douze petites îles tournent autour du centre tout en laissant la couronne isolée. Les détours, les sauts de couronne et la magie prennent une place importante.",
            style: "12 îles • Magie",
            baseIslands: [
              [[1, 1], [1, 2], [1, 3]],
              [[9, 9], [9, 8], [9, 7]],
              [[2, 4], [3, 3], [3, 4]],
              [[8, 6], [7, 7], [7, 6]],
              [[4, 2], [4, 3]],
              [[6, 8], [6, 7]]
            ],
            characters: [[1, 1], [9, 9]]
          },

          crossroads: {
            name: "Carrefours célestes",
            posture: "Équilibré",
            description: "Douze îles et quatre gardiens par équipe. Plusieurs routes se croisent, entre carrés, V et virages, avec des intervalles assez larges pour les faire pivoter.",
            style: "12 îles • Tactique",
            baseIslands: [
              [[0, 1], [1, 1], [1, 2]],
              [[10, 9], [9, 9], [9, 8]],
              [[2, 3], [2, 4], [3, 3], [3, 4]],
              [[8, 7], [8, 6], [7, 7], [7, 6]],
              [[4, 0], [3, 1], [4, 2]],
              [[6, 10], [7, 9], [6, 8]]
            ],
            characters: [[1, 1], [9, 9], [3, 3], [7, 7]]
          },

          orbit: {
            name: "Orbite royale",
            posture: "Offensif",
            description: "Quatre gardiens par équipe, dont deux proches du centre. La couronne est contestée rapidement, tandis que les îles de chaque camp conservent des pivots tactiques.",
            style: "12 îles • Offensif",
            baseIslands: [
              [[0, 1], [1, 1], [1, 2]],
              [[10, 9], [9, 9], [9, 8]],
              [[3, 4], [4, 4], [4, 3]],
              [[7, 6], [6, 6], [6, 7]],
              [[2, 1], [3, 1]],
              [[8, 9], [7, 9]]
            ],
            characters: [[1, 1], [9, 9], [4, 4], [6, 6]]
          },

          citadels: {
            name: "Citadelles en mouvement",
            posture: "Offensif",
            description: "Douze îles serrées autour des villages et quatre gardiens par équipe créent une bataille immédiate. Malgré la densité, chaque citadelle garde des rotations valides et le centre reste libre.",
            style: "12 îles • Grande bataille",
            baseIslands: [
              [[0, 1], [1, 1], [1, 2]],
              [[10, 9], [9, 9], [9, 8]],
              [[2, 2], [2, 3], [3, 2]],
              [[8, 8], [8, 7], [7, 8]],
              [[4, 1], [4, 2], [3, 1]],
              [[6, 9], [6, 8], [7, 9]]
            ],
            characters: [[0, 0], [10, 10], [4, 2], [6, 8]]
          },

          /* Postures défensives et équilibrées. Un gardien « sentinelle »
             attend près d'un village ADVERSE, à deux ou trois pas de ses
             cases de validation : il ne peut pas les fermer dès le départ,
             mais il menace tout porteur qui rentre.
             Ces dispositions sont aussi invariantes par rotation d'un demi-tour :
             les deux villages d'un même joueur ont exactement le même
             entourage, aucun coin n'est le « bon » côté. */
          sentinelles: {
            name: "Sentinelles",
            posture: "Défensif",
            description: "Défensif. Chaque gardien attend près d’un village adverse, à quelques pas de ses cases de validation. La couronne est libre au centre : qui ose la chercher laisse un village sans garde.",
            style: "8 îles • Défensif",
            baseIslands: [
              [[0, 1], [1, 1], [1, 2]],
              [[10, 9], [9, 9], [9, 8]],
              [[7, 0], [7, 1], [6, 1]],
              [[3, 10], [3, 9], [4, 9]]
            ],
            characters: [[7, 1], [3, 9]]
          },

          avantPostes: {
            name: "Avant-postes",
            posture: "Équilibré",
            description: "Équilibré. Près de chacun de tes villages, un éclaireur au contact du centre ; près de chaque village adverse, une sentinelle. Les quatre coins se valent.",
            style: "12 îles • Équilibré",
            baseIslands: [
              [[0, 1], [1, 1], [1, 2]],
              [[10, 9], [9, 9], [9, 8]],
              [[3, 3], [3, 4], [4, 3]],
              [[7, 7], [7, 6], [6, 7]],
              [[7, 0], [7, 1], [6, 1]],
              [[3, 10], [3, 9], [4, 9]]
            ],
            characters: [[3, 3], [7, 7], [7, 0], [3, 10]]
          },

          forteresse: {
            name: "Forteresse",
            posture: "Défensif",
            description: "Défensif, grande bataille. Quatre gardiens par équipe : deux à la maison, deux en sentinelle chez l’adversaire. Personne n’est près de la couronne ; chaque porteur devra forcer un passage.",
            style: "8 îles • Défensif",
            baseIslands: [
              [[0, 1], [1, 1], [1, 2]],
              [[10, 9], [9, 9], [9, 8]],
              [[7, 0], [7, 1], [6, 1]],
              [[3, 10], [3, 9], [4, 9]]
            ],
            characters: [[1, 1], [9, 9], [7, 1], [3, 9]]
          },

          /* Dessinées pour le 13×13 (coordonnées natives). */
          grandArchipel: {
            name: "Grand archipel",
            posture: "Équilibré",
            grille: 13,
            description: "Équilibré, 13×13. Près de chacun de tes villages, un éclaireur sur une île en T tournée vers le centre ; près de chaque village adverse, une sentinelle. Les quatre coins se valent.",
            style: "12 îles • Équilibré • 13×13",
            baseIslands: [
              [[0, 1], [1, 1], [1, 2]],
              [[12, 11], [11, 11], [11, 10]],
              [[3, 4], [4, 4], [4, 3], [5, 4]],
              [[9, 8], [8, 8], [8, 9], [7, 8]],
              [[9, 0], [9, 1], [8, 1]],
              [[3, 12], [3, 11], [4, 11]]
            ],
            characters: [[4, 4], [8, 8], [9, 1], [3, 11]]
          },

          frontieres: {
            name: "Frontières",
            posture: "Défensif",
            grille: 13,
            description: "Défensif, 13×13. Deux gardiens à la maison, deux sentinelles chez l’adversaire. Le centre est loin de tout le monde : le premier à s’y risquer ouvre une brèche.",
            style: "12 îles • Défensif • 13×13",
            baseIslands: [
              [[0, 1], [1, 1], [1, 2]],
              [[12, 11], [11, 11], [11, 10]],
              [[9, 0], [9, 1], [8, 1]],
              [[3, 12], [3, 11], [4, 11]],
              [[4, 2], [5, 2], [5, 3]],
              [[8, 10], [7, 10], [7, 9]]
            ],
            characters: [[9, 1], [3, 11], [1, 1], [11, 11]]
          },

          ilots: {
            name: "Semis d’îlots",
            posture: "Équilibré",
            description: "Équilibré. Vingt-quatre îlots d’une ou deux cases, dont des diagonales. Peu de rotations utiles, mais chaque poussée peut jeter un gardien dans le vide : les ponts se construisent pendant la partie.",
            style: "24 îles • Îlots",
            baseIslands: [
              [[0, 1], [1, 1]],
              [[10, 9], [9, 9]],
              [[2, 3]],
              [[8, 7]],
              [[3, 1]],
              [[7, 9]],
              [[4, 3], [3, 4]],
              [[6, 7], [7, 6]],
              [[1, 4]],
              [[9, 6]],
              [[7, 0], [8, 1]],
              [[3, 10], [2, 9]]
            ],
            characters: [[1, 1], [9, 9], [3, 1], [7, 9]]
          },

          croix: {
            name: "Croix des vents",
            posture: "Défensif",
            description: "Défensif. Une grande Croix devant chaque village et, près de chaque village adverse, une Croix creuse où guette une sentinelle. Faire pivoter sa Croix ouvre ou ferme la route du centre.",
            style: "12 îles • Défensif",
            baseIslands: [
              [[1, 3], [2, 2], [2, 3], [2, 4], [3, 3]],
              [[9, 7], [8, 8], [8, 7], [8, 6], [7, 7]],
              [[6, 1], [7, 0], [7, 2], [8, 1]],
              [[4, 9], [3, 10], [3, 8], [2, 9]],
              [[0, 1]],
              [[10, 9]]
            ],
            characters: [[2, 3], [8, 7], [7, 0], [3, 10]]
          },

          serpents: {
            name: "Serpents",
            posture: "Équilibré",
            grille: 13,
            description: "Équilibré, 13×13. Deux Serpents par village glissent en diagonale vers le centre ; un V sert de poste à la sentinelle chez l’adversaire. Les gardiens adverses démarrent à quatre pas au moins les uns des autres.",
            style: "16 îles • Équilibré • 13×13",
            baseIslands: [
              [[1, 2], [1, 3], [2, 1], [2, 2]],
              [[11, 10], [11, 9], [10, 11], [10, 10]],
              [[3, 4], [3, 5], [4, 3], [4, 4]],
              [[9, 8], [9, 7], [8, 9], [8, 8]],
              [[8, 0], [9, 1], [8, 2]],
              [[4, 12], [3, 11], [4, 10]],
              [[0, 1]],
              [[12, 11]]
            ],
            characters: [[1, 3], [11, 9], [8, 2], [4, 10]]
          },

          diagonales: {
            name: "Pas de côté",
            posture: "Équilibré",
            grille: 13,
            description: "13×13. Des îles en diagonale (Domino, V) : chaque pas en biais coûte deux déplacements, et une rotation bien placée raccourcit tout. Un Carré de sentinelle garde chaque village adverse.",
            style: "16 îles • Diagonales • 13×13",
            baseIslands: [
              [[0, 1], [1, 2]],
              [[12, 11], [11, 10]],
              [[3, 3], [4, 4], [3, 5]],
              [[9, 9], [8, 8], [9, 7]],
              [[8, 0], [8, 1], [9, 0], [9, 1]],
              [[4, 12], [4, 11], [3, 12], [3, 11]],
              [[5, 1], [4, 2]],
              [[7, 11], [8, 10]]
            ],
            characters: [[1, 2], [11, 10], [8, 1], [4, 11]]
          },

          grandLarge: {
            name: "Grand large",
            posture: "Ouvert",
            grille: 13,
            description: "13×13, six gardiens par équipe : l’équipe est complète dès le départ, et aucun renfort n’arrive tant qu’on n’a pas perdu de gardien. Peu d’îles et beaucoup de vide pour bâtir et faire pivoter.",
            style: "12 îles • 6 gardiens • 13×13",
            baseIslands: [
              [[0, 1], [1, 1]],
              [[12, 11], [11, 11]],
              [[2, 4], [3, 3], [3, 5], [4, 4]],
              [[10, 8], [9, 9], [9, 7], [8, 8]],
              [[8, 1]],
              [[4, 11]]
            ],
            characters: [[1, 1], [11, 11], [3, 3], [9, 9], [8, 1], [4, 11]]
          },

          /* Le même Grand large, redessiné pour le 11×11 (coordonnées
             natives) : mêmes îles et mêmes six gardiens, le plateau en moins. */
          grandLarge11: {
            name: "Grand large",
            posture: "Ouvert",
            grille: 11,
            description: "Six gardiens par équipe : l’équipe est complète dès le départ, et aucun renfort n’arrive tant qu’on n’a pas perdu de gardien. Peu d’îles et beaucoup de vide pour bâtir et faire pivoter.",
            style: "12 îles • 6 gardiens",
            baseIslands: [
              [[0, 1], [1, 1]],
              [[10, 9], [9, 9]],
              [[2, 3], [3, 2], [3, 4], [4, 3]],
              [[8, 7], [7, 8], [7, 6], [6, 7]],
              [[6, 1]],
              [[4, 9]]
            ],
            characters: [[0, 1], [10, 9], [2, 3], [8, 7], [6, 1], [4, 9]]
          }
        };

        /* Les îles ne sont PLUS construites ici. Cette IIFE s'exécute au
            chargement du module, quand GRID vaut encore sa valeur par défaut :
            un plateau 13×13 choisi plus tard héritait alors de positions
            calculées pour le 11×11. Seules les définitions brutes sont
            conservées ; symmetricSetup() les convertit à la taille réelle au
            moment de construire la partie. */
        const setups = {};
        Object.entries(definitions).forEach(([id, definition]) => {
          const commun = {
            name: definition.name,
            description: definition.description,
            style: definition.style,
            // Famille affichée et filtrée dans le menu du duel (menu-duels.js).
            posture: definition.posture || "Équilibré",
            grille: definition.grille || null,
            // Dessiné pour un but de Rotation : jamais proposé dans les menus du duel.
            but: definition.but || null,
            passes: definition.passes || [],
            baseIslands: definition.baseIslands,
            characters: definition.characters
          };
          setups[id] = { id, ...commun, camp: "attaque", base: id };
          /* Version INVERSÉE : les deux équipes échangent leurs places. Chacun
             retrouve, autour de ses villages, ce que l'adversaire avait
             (buildSymmetricPreset avec `inverse`). Les filtres de famille du
             menu (Offensif / Défensif) choisissent entre les deux. */
          if (!symmetricSetupInvariantParEchange(definition)) {
            // Équipes échangées : un setup offensif devient défensif et
            // inversement ; équilibré et ouvert restent ce qu'ils sont.
            const inverse = { Offensif: "Défensif", "Défensif": "Offensif" };
            setups[`${id}Defense`] = {
              id: `${id}Defense`, ...commun, name: `${commun.name} (inversé)`,
              posture: inverse[commun.posture] || commun.posture,
              camp: "defense", base: id
            };
          }
        });
        return setups;
      })();
      /* Construit une disposition à la taille COURANTE du plateau.
         Mémoïsé par (identifiant, taille) : l'aperçu du menu la demande à
         chaque survol, et rien ne justifie de la recalculer.
         Passer systématiquement par cette fonction — SYMMETRIC_DUEL_SETUPS ne
         contient plus que les définitions brutes en 11×11. */
      const symmetricSetupCache = new Map();
      function symmetricSetup(setupId) {
        const id = resolveSymmetricSetupId(setupId);
        const cle = `${id}@${GRID}`;
        if (symmetricSetupCache.has(cle)) return symmetricSetupCache.get(cle);
        const definition = SYMMETRIC_DUEL_SETUPS[id];
        const construit = buildSymmetricPreset(definition.baseIslands, definition.characters, definition.grille,
          definition.camp === "defense");
        const setup = { ...definition, islands: construit.islands, characters: construit.characters };
        symmetricSetupCache.set(cle, setup);
        return setup;
      }

      function resolveSymmetricSetupId(setupId) {
        return symmetricSetupDisponible(SYMMETRIC_DUEL_SETUPS[setupId]) ? setupId : "open";
      }

      function populateSymmetricSetupOverlay(selectedId = "open") {
        if (!els.symmetricSetupSelect) return;

        els.symmetricSetupSelect.innerHTML = symmetricSetupOptionsHTML();
        els.symmetricSetupSelect.value = resolveSymmetricSetupId(selectedId);
        renderSymmetricSetupPreview(els.symmetricSetupSelect.value);
      }

      /* Le même overlay sert aux deux plateaux préparés : le Duel symétrique
         (choix d'un préréglage figé) et le Personnalisé (choix des quantités,
         le placement se faisant ensuite sur le plateau). Réutiliser cet écran
         plutôt qu'en créer un second fait hériter gratuitement de toute la
         plomberie déjà en place autour de setupSelectionPending : attente de
         l'invité en ligne, resynchronisation et reprise de sauvegarde. */
      function setupOverlayIsCustom() {
        return state?.startingBoardMode === "custom";
      }

      function openSymmetricSetupOverlay({ waiting = false, selectedId = "open" } = {}) {
        if (!els.symmetricSetupOverlay) return;

        const custom = setupOverlayIsCustom();
        if (custom) {
          [els.customIslandCountSelect, els.customGuardianCountSelect, els.customGuardianPlacementSelect,
            document.getElementById("customMirrorSelect"),
            els.customDeckMoveSelect, els.customDeckPushSelect, els.customDeckMagicSelect,
            els.customDrawCountSelect, els.customPaidIslandsCheckbox, els.customScorerLeavesCheckbox,
            document.getElementById("customImmediateScoreCheckbox"), document.getElementById("customWallsCheckbox")]
            .forEach(champ => { if (champ) champ.disabled = waiting; });
          majResumePaquetPersonnalise();
        } else {
          populateSymmetricSetupOverlay(menuDuelReprise(selectedId));
          if (els.symmetricSetupSelect) els.symmetricSetupSelect.disabled = waiting;
          if (els.randomSymmetricSetupBtn) els.randomSymmetricSetupBtn.disabled = waiting;
        }
        [els.symmetricIslandLimitSelect, els.symmetricAllowDissolveCheckbox]
          .forEach(champ => { if (champ) champ.disabled = waiting; });

        // Titres, sections visibles, vignettes et libellé du bouton :
        // menu-duels.js, qui connaît les trois menus de cet écran.
        afficherMenuDuel(custom ? "perso" : "duel", { waiting });
        els.symmetricSetupWaiting.classList.toggle("hidden", !waiting);

        els.symmetricSetupOverlay.classList.remove("hidden");
        void els.symmetricSetupOverlay.offsetWidth;
        els.symmetricSetupOverlay.classList.add("visible");
      }

      function closeSymmetricSetupOverlay() {
        if (!els.symmetricSetupOverlay) return;
        els.symmetricSetupOverlay.classList.remove("visible");
        setTimeout(() => {
          if (!state?.setupSelectionPending) {
            els.symmetricSetupOverlay.classList.add("hidden");
          }
        }, 220);
      }

      function chooseRandomSymmetricSetup() {
        const ids = symmetricSetupIds();
        if (!ids.length || !els.symmetricSetupSelect) return;

        const current = els.symmetricSetupSelect.value;
        const pool = ids.filter(id => id !== current);
        const selected = (pool.length ? pool : ids)[
          Math.floor(Math.random() * (pool.length ? pool.length : ids.length))
        ];

        els.symmetricSetupSelect.value = selected;
        renderSymmetricSetupPreview(selected);
        els.randomSymmetricSetupBtn.classList.remove("random-picked");
        void els.randomSymmetricSetupBtn.offsetWidth;
        els.randomSymmetricSetupBtn.classList.add("random-picked");
      }

      /* Règles de la partie du mode personnalisé (index.html,
         #customRulesControls). Une clé n'est écrite que si elle s'écarte du
         classique : une partie réglée comme d'habitude reste indiscernable
         d'une partie classique, sauvegardes et parties en ligne comprises. */
      function lireReglesPersonnalisees() {
        const regles = {};
        const paquet = {
          MOVE: Number(els.customDeckMoveSelect?.value ?? 8),
          PUSH: Number(els.customDeckPushSelect?.value ?? 4),
          MAGIC: Number(els.customDeckMagicSelect?.value ?? 1)
        };
        if (paquet.MOVE !== 8 || paquet.PUSH !== 4 || paquet.MAGIC !== 1) regles.paquet = paquet;
        const pioche = Number(els.customDrawCountSelect?.value ?? PIOCHE_CLASSIQUE);
        if (pioche !== PIOCHE_CLASSIQUE) regles.cartesPiochees = pioche;
        if (els.customPaidIslandsCheckbox?.checked) regles.ilesPayantes = true;
        if (document.getElementById("customPortalsCheckbox")?.checked) regles.portails = true;
        if (document.getElementById("customArmyCheckbox")?.checked) regles.armeeTerrain = true;
        if (els.customScorerLeavesCheckbox?.checked) regles.gardienRetireAuPoint = true;
        if (document.getElementById("customImmediateScoreCheckbox")?.checked) regles.validationImmediate = true;
        if (document.getElementById("customWallsCheckbox")?.checked) regles.murs = true;
        if (document.getElementById("customCatapultCheckbox")?.checked) regles.catapulte = true;
        if (els.customGuardianPlacementSelect?.value === "libre") regles.placementGardiensLibre = true;
        // Formes d'îles à l'essai cochées (bootstrap.js, FORMES_EN_PLUS).
        const formes = [...document.querySelectorAll("#customFormesEnPlus input[data-forme]:checked")].map(c => c.dataset.forme);
        if (formes.length) regles.formesEnPlus = formes;
        return regles;
      }

      /* Éléments du mode Rotation choisis dans le Personnalisé : une
         demande comme celle de l'écran Rotation, ou null. */
      function lireRotationPersonnalisee() {
        const choisi = document.getElementById("customRotationButSelect")?.value;
        const but = ["balises", "effondrement"].includes(choisi) ? choisi : "couronnes";
        const couches = [];
        if (document.getElementById("customDeckbuildingCheckbox")?.checked) couches.push("deckbuilding");
        const especes = document.getElementById("customOeufsLoupCheckbox")?.checked ? ["loup"] : [];
        const neutres = document.getElementById("customNeutreMinionCheckbox")?.checked ? ["minion"] : [];
        if (especes.length || neutres.length) couches.push("creatures");
        if (but === "couronnes" && !couches.length) return null;
        return couches.includes("creatures") ? { but, couches, creatures: { especes, neutres } } : { but, couches };
      }

      function majResumePaquetPersonnalise() {
        if (!els.customDeckSummary) return;
        const paquet = compositionPaquet(lireReglesPersonnalisees());
        const pioche = cartesPiocheesParTour({ rules: lireReglesPersonnalisees() });
        els.customDeckSummary.textContent = paquet.length < pioche
          ? `Paquet de ${paquet.length} cartes : moins qu’une main de ${pioche}, la défausse sera remélangée à chaque tour.`
          : `Paquet de ${paquet.length} cartes · main de ${pioche}`;
      }

      /** Paquets refaits selon les règles de la partie, avant la première pioche. */
      function appliquerPaquetDesRegles() {
        if (!state?.players) return;
        const paquet = compositionPaquet(state.rules);
        state.players.forEach((joueur, index) => {
          joueur.deck = createDeck(index, paquet);
          joueur.hand = [];
          joueur.discard = [];
          joueur.reserveCards = [];
          joueur.stash = { MOVE: 0, PUSH: 0, MAGIC: 0 };
        });
      }

      function confirmSymmetricSetup() {
        if (!state || !state.setupSelectionPending) return;
        if (state.onlineMode && onlineRole === "guest") return;
        // Choix du terrain du Personnalisé : on revient à ses réglages.
        if (menuDuelChoixTerrain()) return;

        if (setupOverlayIsCustom()) {
          state.rules = {
            allowDissolve: !!els.symmetricAllowDissolveCheckbox?.checked,
            premierSansInvocation: !!document.getElementById("symmetricFirstNoSummonCheckbox")?.checked,
            islandLimitPerPlayer: 0,
            shapeLimitPerOwner: Number(els.symmetricIslandLimitSelect?.value ?? SHAPE_LIMIT_PER_OWNER_DEFAULT) || 0,
            gardiensPartages: !!state.rules?.gardiensPartages,
            ...lireReglesPersonnalisees()
          };
          appliquerPaquetDesRegles();
          // Éléments de Rotation : posés avant la mise en place, comme une
          // partie lancée depuis l'écran Rotation.
          const rotationPerso = rotationEnPreparation || lireRotationPersonnalisee();
          if (rotationPerso && !state.rotation) rotationInstaller(rotationPerso);
          /* Terrain de départ : un setup du duel symétrique déjà posé, que la
             mise en place complète (voir customTerrainChoisi). */
          const terrain = customTerrainChoisi();
          if (terrain) {
            applyStartingBoardMode("symmetric", terrain);
            state.startingBoardMode = "custom";
          }
          state.setupSelectionPending = false;
          state.inputLocked = false;
          closeSymmetricSetupOverlay();
          // « Créer son duel » : la mise en place en miroir du Personnalisé.
          startCustomDraft(
            Number(els.customIslandCountSelect?.value),
            Number(els.customGuardianCountSelect?.value),
            { miroir: document.getElementById("customMirrorSelect")?.value === "miroir", garderTerrain: !!terrain }
          );
          startAmbient();
          if (state.onlineMode) forceOnlineSync();
          return;
        }

        const setupId = resolveSymmetricSetupId(
          els.symmetricSetupSelect?.value || "open"
        );

        applyStartingBoardMode("symmetric", setupId);
        state.startingBoardPreset = setupId;
        // Options personnalisées : seul le duel symétrique les propose — le
        // classique reste figé sans dissolution et sans limite (voir la
        // valeur par défaut posée à la création de state).
        state.rules = {
          allowDissolve: !!els.symmetricAllowDissolveCheckbox?.checked,
          premierSansInvocation: !!document.getElementById("symmetricFirstNoSummonCheckbox")?.checked,
          /* Le sélecteur du duel symétrique pilote désormais le stock de
              CHAQUE forme, et non plus un total d'îles. islandLimitPerPlayer
              reste à 0 : la règle du plafond total existe toujours dans le
              moteur (islandLimitReachedForPlayer) mais plus aucun écran ne la
              règle — la retirer serait un chantier séparé. */
          islandLimitPerPlayer: 0,
          shapeLimitPerOwner: Number(els.symmetricIslandLimitSelect?.value ?? SHAPE_LIMIT_PER_OWNER_DEFAULT) || 0
        };
        state.setupSelectionPending = false;
        state.inputLocked = false;
        closeSymmetricSetupOverlay();

        beginTurn();
        startAmbient();
        playSfx("turn");

        if (state.onlineMode) {
          forceOnlineSync();
        }
      }

      /* ---------------------------------------------------------------------
         MODE PERSONNALISÉ — mise en place jouée par les joueurs

         Avant le premier tour, chacun pose sa propre formation : d'abord ses
         îles, puis ses gardiens. L'ordre est un SERPENTIN (0,1,1,0,0,1,…) :
         inverser l'ordre à chaque manche compense l'avantage de celui qui pose
         en premier, sans qu'aucune règle de compensation n'ait à être
         expliquée au joueur.

         Le draft réutilise volontairement les phases existantes
         (CHOOSE_ISLAND_SHAPE / PLACE_ISLAND / PLACE_SPAWN) plutôt que d'en
         introduire de nouvelles : tout le rendu, les aperçus 3D, la rotation à
         la molette et la validation de placement fonctionnent alors sans y
         toucher. C'est `state.draft` qui distingue le contexte, pas la phase.
         --------------------------------------------------------------------- */
      function normalizeRestoredDraft(draft, playerCount) {
        if (!draft || !Array.isArray(draft.order) || !draft.order.length) return null;
        // 6 : plafond des anciennes sauvegardes, avant le menu à 5 îles.
        const iles = quantiteDraft(draft.islandsPerPlayer, 4, 6);
        const gardiens = quantiteDraft(draft.guardiansPerPlayer, 2, MAX_GUARDIANS_PER_PLAYER);
        const order = draft.order.filter(id => Number.isInteger(id) && id >= 0 && id < playerCount);
        if (order.length !== draft.order.length) return null;

        const compteur = source => Array.from(
          { length: playerCount },
          (unused, index) => Math.max(0, Number(source?.[index]) || 0)
        );
        const index = Math.max(0, Math.min(Number(draft.index) || 0, order.length));
        return {
          islandsPerPlayer: iles,
          guardiansPerPlayer: gardiens,
          order,
          index,
          placedIslands: compteur(draft.placedIslands),
          placedGuardians: compteur(draft.placedGuardians),
          miroir: !!draft.miroir && playerCount === 2,
          premier: Number.isInteger(draft.premier) && draft.premier < playerCount ? draft.premier : 0
        };
      }

      /* Îles et gardiens à poser par joueur : 0 est une vraie valeur (un
         terrain de setup peut suffire), seule une valeur illisible reprend
         la valeur par défaut. */
      const CUSTOM_ISLANDS_MAX = 5;
      function quantiteDraft(valeur, parDefaut, maximum) {
        const n = Math.round(Number(valeur));
        return Number.isFinite(n) ? Math.max(0, Math.min(maximum, n)) : parDefaut;
      }

      function buildDraftOrder(playerCount, picksPerPlayer) {
        const order = [];
        for (let manche = 0; manche < picksPerPlayer; manche++) {
          const tour = [...Array(playerCount).keys()];
          if (manche % 2 === 1) tour.reverse();
          order.push(...tour);
        }
        return order;
      }

      /* Créer son duel (options.miroir) : seul le joueur 1 pose, et chaque île
         ou gardien posé est aussitôt reflété pour le joueur 2 par rapport à
         l'axe vertical du plateau — le même miroir que les préréglages du
         duel symétrique (mirrorPresetCells). */
      function startCustomDraft(islandsPerPlayer, guardiansPerPlayer, options = {}) {
        if (!state) return;
        const playerCount = state.players.length;
        const miroir = !!options.miroir && playerCount === 2;
        const iles = quantiteDraft(islandsPerPlayer, 4, CUSTOM_ISLANDS_MAX);
        /* Sur un terrain de setup, les gardiens posés s'ajoutent à ceux du
           terrain sans dépasser le plafond par joueur. */
        const dejaPlaces = options.garderTerrain
          ? Math.max(0, ...state.players.map(joueur => state.characters.filter(g => g.player === joueur.id).length))
          : 0;
        const gardiens = Math.min(
          quantiteDraft(guardiansPerPlayer, 2, MAX_GUARDIANS_PER_PLAYER),
          Math.max(0, MAX_GUARDIANS_PER_PLAYER - dejaPlaces)
        );

        state.draft = {
          islandsPerPlayer: iles,
          guardiansPerPlayer: gardiens,
          order: miroir ? new Array(iles + gardiens).fill(0) : buildDraftOrder(playerCount, iles + gardiens),
          index: 0,
          placedIslands: new Array(playerCount).fill(0),
          placedGuardians: new Array(playerCount).fill(0),
          miroir,
          // Qui ouvre la partie une fois le plateau composé : le tirage au
          // sort fait à la création, comme pour les préréglages.
          premier: state.currentPlayer || 0
        };

        /* Le plateau personnalisé démarre nu. startLocalGame place d'office un
           gardien par village pour tout mode non classique : ici ces gardiens
           font justement partie de ce que le joueur va poser lui-même. Sur un
           terrain de setup (options.garderTerrain), les îles et gardiens du
           setup restent en place et la pose s'y ajoute. */
        if (!options.garderTerrain) {
          state.characters = [];
          state.islands = [];
          state.nextIslandId = 1;
          state.nextCharId = 100;
        }
        state.inputLocked = false;
        enterDraftPick();
      }

      function draftCurrentPick() {
        const draft = state?.draft;
        if (!draft || draft.index >= draft.order.length) return null;
        const player = draft.order[draft.index];
        const kind = draft.placedIslands[player] < draft.islandsPerPlayer ? "island" : "guardian";
        return { player, kind };
      }

      function draftPicksRemainingFor(playerId) {
        const draft = state?.draft;
        if (!draft) return { islands: 0, guardians: 0 };
        return {
          islands: Math.max(0, draft.islandsPerPlayer - draft.placedIslands[playerId]),
          guardians: Math.max(0, draft.guardiansPerPlayer - draft.placedGuardians[playerId])
        };
      }

      function enterDraftPick() {
        const pick = draftCurrentPick();
        if (!pick) {
          finishCustomDraft();
          return;
        }

        /* currentPlayer est piloté par le draft : c'est la condition pour que
           scheduleOnlineSync() émette (sa garde est
           state.currentPlayer === localPlayerIndex). */
        state.currentPlayer = pick.player;
        state.phase = pick.kind === "island" ? "CHOOSE_ISLAND_SHAPE" : "PLACE_SPAWN";
        state.islandPlacedThisTurn = false;
        state.pendingSpawnIslandId = null;
        state.selectedIslandShape = null;
        state.placementCells = null;
        state.placementOriginIndex = 0;
        state.placementRotationSteps = 0;
        state.hoverAnchor = null;
        state.selectedCharId = null;
        state.selectedIslandId = null;
        state.reachable = new Set();
        renderAll();

        if (joueurDuGardien(pick)?.isAI) {
          setTimeout(() => runDraftAI(), 460);
        }
      }

      function advanceDraft() {
        if (!state?.draft) return;
        state.draft.index++;
        enterDraftPick();
        /* En ligne, la pose qui passe la main à l'autre joueur doit partir
           tout de suite : scheduleOnlineSync() n'émet que pendant le tour du
           joueur local, et currentPlayer vient de passer à l'autre. Sans cet
           envoi, la mise en place du Personnalisé se figeait après la
           première pose. */
        if (state?.onlineMode && state.draft) forceOnlineSync();
      }

      function finishCustomDraft() {
        if (!state) return;
        const draft = state.draft;
        state.draft = null;
        state.phase = "ACTION_SELECT";
        // Celui qui a posé en premier ouvre la partie : le serpentin lui a
        // déjà fait payer le fait de poser à l'aveugle. En miroir, ou sans
        // rien à poser, aucun désavantage à compenser : on garde le tirage
        // au sort.
        state.currentPlayer = draft && (draft.miroir || !draft.order.length) ? draft.premier : 0;
        state.turn = 1;
        state.round = 1;
        beginTurn();
        playSfx("turn");
        if (state.onlineMode) forceOnlineSync();
      }

      /* Placement d'un gardien pendant le draft : n'importe quelle case libre
         d'une île appartenant au joueur, ou sa case de village. Avec la règle
         « placement libre » du Personnalisé, toute île convient, même
         adverse — jamais le sanctuaire ni le village adverse. */
      function draftGuardianCellAllowed(playerId, r, c) {
        if (!draftCaseGardienLibre(playerId, r, c)) return false;
        if (!state.draft?.miroir) return true;
        // En miroir, le reflet doit lui aussi être libre, et distinct : une
        // case de la colonne centrale serait son propre reflet.
        const reflet = GRID - 1 - c;
        return reflet !== c && draftCaseGardienLibre(1 - playerId, r, reflet);
      }

      function draftCaseGardienLibre(playerId, r, c) {
        if (!inside(r, c) || characterAt(r, c)) return false;
        // villageAt renvoie le JOUEUR propriétaire (objet), pas son id : la
        // comparaison à playerId échouait toujours, et le village restait
        // interdit au gardien du draft, pour l'humain comme pour l'IA.
        const village = villageAt(r, c);
        if (village && village.id === playerId) return true;
        const island = islandAt(r, c);
        if (!island) return false;
        if (island.owner === playerId) return true;
        return !!state.rules?.placementGardiensLibre && !village && !isSanctuary(r, c);
      }

      function draftPlaceGuardian(r, c) {
        const pick = draftCurrentPick();
        if (!pick || pick.kind !== "guardian") return false;
        if (!draftGuardianCellAllowed(pick.player, r, c)) {
          showToast(state.rules?.placementGardiensLibre
            ? "Placez le gardien sur une île libre ou sur votre village, hors sanctuaire."
            : "Placez le gardien sur une de vos îles ou sur votre village.");
          return false;
        }

        const char = { id: `char-${state.nextCharId++}`, player: pick.player, r, c };
        state.characters.push(char);
        state.draft.placedGuardians[pick.player]++;
        refleterPoseDraft("guardian", char);
        playSfx("spawn");
        animateCellPulse(r, c, "spawn-arrival");
        advanceDraft();
        return true;
      }

      /* Créer son duel : reflète pour l'adversaire l'île ou le gardien que le
         joueur 1 vient de poser. Rend la pièce créée, ou null hors miroir. */
      function refleterPoseDraft(kind, piece) {
        if (!state?.draft?.miroir || !piece) return null;
        const adverse = 1 - (kind === "island" ? piece.owner : piece.player);
        let reflet;
        if (kind === "island") {
          reflet = {
            ...makeSymmetricPresetIsland(state.nextIslandId++, adverse, mirrorPresetCells(piece.cells)),
            fromSetup: true
          };
          reflet.visualVariant = chooseIslandVisualVariant(reflet.cells, reflet.id, state.islands);
          state.islands.push(reflet);
          state.draft.placedIslands[adverse]++;
          animateIslandArrival(reflet);
        } else {
          reflet = { id: `char-${state.nextCharId++}`, player: adverse, r: piece.r, c: GRID - 1 - piece.c };
          state.characters.push(reflet);
          state.draft.placedGuardians[adverse]++;
          animateCellPulse(reflet.r, reflet.c, "spawn-arrival");
        }
        return reflet;
      }

      /* Créer son duel : le reflet d'une île doit tenir sur le plateau, sur
         des cases libres, sans recouvrir l'île elle-même. */
      function refletIleValide(cells) {
        if (!state?.draft?.miroir) return true;
        const propres = new Set(cells.map(([r, c]) => key(r, c)));
        return mirrorPresetCells(cells).every(([r, c]) =>
          inside(r, c) && !isLand(r, c) && !propres.has(key(r, c)));
      }

      /* IA DE MISE EN PLACE — décision et application séparées.

         `decisionDraft` est PURE : elle rend le choix sans rien modifier, si
         bien que la partie réelle et le self-play (diagnostics.js) jouent
         exactement la même décision. `appliquerDecisionDraft` ne fait que la
         règle ; runDraftAI y ajoute sons et animations.

         L'Expert (globalPlanning) confie la décision au planner
         (plannerDraftIle / plannerDraftGardien) ; les autres niveaux gardent
         la logique historique : pose automatique d'île, et gardien sur la case
         la plus proche du sanctuaire — le plus souvent un bord d'île face au
         vide, éjectable au premier tour. */
      function decisionDraft(expert = !!aiConfig().globalPlanning) {
        const pick = draftCurrentPick();
        if (!pick) return null;

        if (pick.kind === "island") {
          const placement = expert && PLAN_POIDS.draftExpert && PLAN_POIDS.draftIles
            ? plannerDraftIle(pick.player)
            : findAutomaticIslandPlacement(pick.player);
          return { kind: "island", player: pick.player, placement: placement || null };
        }

        const candidates = [];
        state.islands
          .filter(island => island.owner === pick.player || state.rules?.placementGardiensLibre)
          .forEach(island => island.cells.forEach(([r, c]) => {
            if (draftGuardianCellAllowed(pick.player, r, c)) candidates.push([r, c]);
          }));
        joueurDuGardien(pick).villages?.forEach(village => {
          if (draftGuardianCellAllowed(pick.player, village.r, village.c)) {
            candidates.push([village.r, village.c]);
          }
        });
        if (!candidates.length) return { kind: "guardian", player: pick.player, cell: null };
        if (expert && PLAN_POIDS.draftExpert && PLAN_POIDS.draftGardiens) {
          return { kind: "guardian", player: pick.player, cell: plannerDraftGardien(pick.player, candidates) };
        }
        candidates.sort((a, b) =>
          (Math.abs(a[0] - CENTER.r) + Math.abs(a[1] - CENTER.c))
          - (Math.abs(b[0] - CENTER.r) + Math.abs(b[1] - CENTER.c))
        );
        return { kind: "guardian", player: pick.player, cell: candidates[0] };
      }

      /** Applique une décision de draft — la règle seule, sans rien annoncer
       *  ni passer au choix suivant (c'est à l'appelant d'avancer le draft).
       *  Rend l'île ou le gardien créé, ou null. */
      function appliquerDecisionDraft(decision) {
        if (!decision || !state?.draft) return null;
        let cree = null;
        if (decision.kind === "island" && decision.placement) {
          const placement = decision.placement;
          cree = {
            id: state.nextIslandId++,
            owner: decision.player,
            shapeKey: placement.shapeKey,
            anchor: { ...placement.anchor },
            relCells: cloneCells(placement.relCells),
            cells: cloneCells(placement.cells),
            visualVariant: chooseIslandVisualVariant(placement.cells, state.nextIslandId, state.islands),
            fromSetup: true
          };
          state.islands.push(cree);
          state.draft.placedIslands[decision.player]++;
          if (refletIleValide(cree.cells)) refleterPoseDraft("island", cree);
        } else if (decision.kind === "guardian" && decision.cell
          && draftGuardianCellAllowed(decision.player, decision.cell[0], decision.cell[1])) {
          cree = { id: `char-${state.nextCharId++}`, player: decision.player, r: decision.cell[0], c: decision.cell[1] };
          state.characters.push(cree);
          state.draft.placedGuardians[decision.player]++;
          refleterPoseDraft("guardian", cree);
        }
        return cree;
      }

      function runDraftAI() {
        const pick = draftCurrentPick();
        if (!pick || !state?.players[pick.player]?.isAI) return;

        const decision = cpuAvecStyle(pick.player, () => decisionDraft());
        const cree = appliquerDecisionDraft(decision);
        if (cree && decision.kind === "island") {
          playSfx("island");
          animateIslandArrival(cree);
        } else if (cree) {
          playSfx("spawn");
          animateCellPulse(cree.r, cree.c, "spawn-arrival");
        }
        advanceDraft();
      }

      function applyStartingBoardMode(mode, setupId = "open") {
        if (!state || mode !== "symmetric" || state.players.length !== 2) {
          if (state) {
            state.startingBoardMode = "classic";
            state.startingBoardPreset = null;
          }
          return;
        }

        const resolvedId = resolveSymmetricSetupId(setupId);
        const setup = symmetricSetup(resolvedId);

        state.startingBoardMode = "symmetric";
        state.startingBoardPreset = resolvedId;
        state.islands = setup.islands.map((island, index) => ({
          ...island,
          // Marqueur indispensable pour islandCountForOwner : ces îles appartiennent
          // déjà à un joueur alors qu'il ne les a pas posées. Sans lui, la limite
          // d'îles par joueur les comptait et le Duel symétrique démarrait DÉJÀ à la
          // limite — plus aucune pose n'était possible de toute la partie.
          fromSetup: true,
          anchor: { ...island.anchor },
          relCells: island.relCells.map(([r, c]) => [r, c]),
          cells: island.cells.map(([r, c]) => [r, c]),
          visualVariant: Number.isInteger(island.visualVariant)
            ? island.visualVariant
            : index % ISLAND_VISUAL_VARIANTS.length
        }));
        state.characters = setup.characters.map(character => ({ ...character }));
        state.nextIslandId = Math.max(...state.islands.map(island => island.id)) + 1;
        state.nextCharId = 200;
      }

      function createOnlineGame(hostName, guestName, apparenceInvite = null) {
        stopTurnTimer();
        aiRunToken++;

        /* Même règle que startLocalGame() : la taille du plateau doit être
           fixée AVANT getVillageAssignments et le reste de la construction.
           C'est l'hôte qui décide (pendingOnlineBoardSize) ; l'invité recevra
           la vraie taille via l'état synchronisé, voir applyOnlineState(). */
        setBoardSize(pendingOnlineBoardSize);

        const names = [
          String(hostName || "JOUEUR 1").toLocaleUpperCase("fr-FR"),
          String(guestName || "JOUEUR 2").toLocaleUpperCase("fr-FR")
        ];
        const villageAssignments = getVillageAssignments(2);

        const players = names.map((name, i) => {
          const villages = villageAssignments[i].map(village => ({ ...village }));
          return {
            id: i,
            name,
            color: PLAYER_COLORS[i],
            icon: PLAYER_ICONS[i],
            isAI: false,
            aiDifficulty: null,
            village: { ...villages[0] },
            villages,
            score: 0,
            deck: createDeck(i),
            discard: [],
            hand: [],
            stash: { MOVE: 0, PUSH: 0, MAGIC: 0 }
          };
        });

        /* Cosmétiques : l'hôte s'habille lui-même, l'invité avec l'apparence
           reçue dans son « hello ». La synchronisation d'état les transmet. */
        try {
          progressionAppliquerApparence(players[0], progressionApparenceLocale(), players);
          progressionAppliquerApparence(players[1], apparenceInvite, players);
        } catch (_) { }

        state = {
          players,
          soloMode: false,
          onlineMode: true,
          debutPartie: Date.now(),
          visualMode: pendingVisualMode,
          startingBoardMode: pendingOnlineStartingBoard,
          startingBoardPreset: null,
          boardSize: GRID,
          turnDurationSeconds: pendingOnlineTurnDuration,
          setupSelectionPending: pendingOnlineStartingBoard === "symmetric"
            || pendingOnlineStartingBoard === "custom",
          draft: null,
          aiDifficulty: null,
          networkRevision: 0,
          currentPlayer: 0,
          round: 1,
          turn: 1,
          islands: [],
          // Même règle qu'en local (voir startGame) : plateau classique = aucun
          // gardien de départ, le premier est invoqué avec la première île.
          // Personnalisé : les gardiens sont posés par les joueurs au draft.
          characters: (pendingOnlineStartingBoard === "classic" || pendingOnlineStartingBoard === "custom")
            ? []
            : players.map((player, index) => ({
              id: `char-${index}-start`,
              player: index,
              r: player.village.r,
              c: player.village.c
            })),
          artifact: { id: "crown-1", r: CENTER.r, c: CENTER.c, carrierId: null, active: true },
          secondArtifact: { id: "crown-2", r: CENTER.r, c: CENTER.c, carrierId: null, active: false },
          phase: "ACTION_SELECT",
          rules: { allowDissolve: false, islandLimitPerPlayer: 0 },
          islandPlacedThisTurn: false,
          centerCrownTakenThisTurn: false,
          couronnesEnAttente: [],
          treasureDropFromId: null,
          crownPickupCell: null,
          crownStealTargetId: null,
          aiCrownMemory: {},
          crownPickupArtifactId: null,
          treasureDropArtifactId: null,
          crownTransferTargetIds: [],
          selectedIslandShape: null,
          placementCells: null,
          placementOriginIndex: 0,
          placementRotationSteps: 0,
          hoverAnchor: null,
          pendingSpawnIslandId: null,
          fxCells: [],
          inputLocked: false,
          aiThinking: false,
          timerExpiring: false,
          turnTimeLeft: null,
          turnDeadline: null,
          selectedActionCardId: null,
          selectedActionType: null,
          selectedActionCount: 1,
          pushForceChoice: 1,
          selectedCharId: null,
          selectedIslandId: null,
          selectedMagicPivot: null,
          magicPreviewDirection: 0,
          magicPreviewSteps: 0,
          magicPreviewCells: null,
          magicPreviewValid: false,
          magicHoverIslandId: null,
          magicHoverPivot: null,
          actionHoverCell: null,
          smartHoverType: null,
          smartHoverPath: [],
          smartPushForce: null,
          smartPushTargets: new Set(),
          pushOptions: [],
          pushHoverOptionId: null,
          pushTargetId: null,
          pendingDirectMoveTarget: null,
          reachable: new Set(),
          nextIslandId: 1,
          nextCharId: 100,
          undoHistory: [],
          winner: null
        };

        applyVisualMode(state.visualMode);
        els.setupScreen.classList.add("hidden");
        els.gameScreen.classList.remove("hidden");
        startAmbient();
        showAlternativeIntro();
        if (pendingOnlineStartingBoard !== "symmetric" && pendingOnlineStartingBoard !== "custom") kaykitPlongeeOuverture();

        if (pendingOnlineStartingBoard === "symmetric" || pendingOnlineStartingBoard === "custom") {
          state.phase = "SETUP_SELECT";
          state.inputLocked = true;
          renderAll();
          openSymmetricSetupOverlay({
            waiting: onlineRole === "guest",
            selectedId: "open"
          });
          forceOnlineSync();
        } else {
          beginTurn();
          playSfx("turn");
        }

        saveOnlineSession();
      }

      function startOnlineFromSetup() {
        const name = ([...els.playersForm.querySelectorAll(".player-name")][0]?.value.trim() || "JOUEUR 1")
          .toLocaleUpperCase("fr-FR");
        const role = document.getElementById("onlineRoleSelect")?.value || "host";
        const input = document.getElementById("onlineRoomInput");
        let roomCode = sanitizeRoomCode(input?.value);

        if (role === "host" && !roomCode) {
          roomCode = generateRoomCode();
          if (input) input.value = roomCode;
        }
        if (role === "host" && roomCode.length < 4) {
          roomCode = generateRoomCode();
          if (input) input.value = roomCode;
        }
        if (role === "guest" && roomCode.length < 4) {
          setOnlineSetupStatus("Saisissez un code de partie valide.", "error");
          return;
        }

        onlineLocalName = nettoyerNomEnLigne(name, role === "host" ? "JOUEUR 1" : "JOUEUR 2");
        pendingOnlineStartingBoard = role === "host"
          ? (document.getElementById("startingBoardSelect")?.value || "classic")
          : "classic";
        // Comme pour startingBoardMode : seul l'hôte décide, l'invité reçoit
        // la vraie taille via l'état synchronisé (voir applyOnlineState).
        pendingOnlineBoardSize = role === "host"
          ? (document.getElementById("boardSizeSelect")?.value || DEFAULT_BOARD_SIZE)
          : DEFAULT_BOARD_SIZE;
        // L'invité reçoit l'état complet de l'hôte : il n'impose pas sa propre
        // durée de tour, sinon les deux camps décompteraient différemment.
        pendingOnlineTurnDuration = role === "host" ? selectedTurnDurationSeconds() : 0;
        pendingOnlineStartingPreset = "open";
        // Nouvelle partie : nouveau jeton de place (invité) et rien de confirmé.
        onlineJetonInvite = "";
        onlineRevisionConfirmee = 0;
        initializeOnlinePeer(role, roomCode);
        els.startBtn.disabled = true;
        els.altStartBtn.disabled = true;
        setTimeout(() => {
          els.startBtn.disabled = false;
          els.altStartBtn.disabled = false;
        }, 1200);
      }

      function resumeOnlineSession(saved) {
        if (!saved) return;
        onlineLocalName = saved.localName || "JOUEUR";
        onlineRole = saved.role;
        onlineRoomCode = saved.roomCode;
        localPlayerIndex = Number.isInteger(saved.localPlayerIndex)
          ? saved.localPlayerIndex
          : saved.role === "host" ? 0 : 1;
        networkRevision = saved.revision || saved.state?.networkRevision || 0;
        // Le jeton garde la place de l'invité chez l'hôte. Rien n'est tenu
        // pour confirmé : l'invité renverra son état, l'hôte départagera.
        onlineJetonInvite = typeof saved.jeton === "string" ? saved.jeton : "";
        onlineRevisionConfirmee = 0;

        if (saved.state) {
          applyOnlineState(saved.state, networkRevision);
        }
        initializeOnlinePeer(saved.role, saved.roomCode);
        showToast(`Reprise de la partie ${saved.roomCode}…`);
      }

      function startLocalGame() {
        clearLocalSession();
        stopTurnTimer();
        aiRunToken++;

        /* La taille du plateau est fixée AVANT tout le reste : getVillageAssignments,
           les coins, le sanctuaire et la scène 3D lisent tous GRID/CENTER/CORNERS
           pendant la construction qui suit. La déplacer plus bas produirait une
           partie mi-11×11 mi-13×13, sans erreur visible. */
        setBoardSize(document.getElementById("boardSizeSelect")?.value);

        const selectedMode = Number(els.playerCount.value);
        const soloMode = selectedMode === 1;
        const aiDifficulty = document.getElementById("aiDifficultySelect")?.value || "normal";
        const startingBoardMode = document.getElementById("startingBoardSelect")?.value || "classic";
        const startingBoardPreset = null;
        const turnDurationChoice = selectedTurnDurationSeconds();
        const humanNames = [...els.playersForm.querySelectorAll(".player-name")]
          .map((input, i) => (input.value.trim() || `Joueur ${i + 1}`).toLocaleUpperCase("fr-FR"));
        const names = soloMode ? [...humanNames, "CPU"] : humanNames;
        const count = names.length;
        /* 2 contre 2 : des places peuvent être tenues par l'IA. Par défaut
           chacun marque pour soi ; avec la diagonale d'équipe (J1+J3, J2+J4),
           l'équipe partage villages, gardiens et couronnes (rules-core.js,
           confierGardiensEquipe). */
        const teamMode = count === 4;
        const siegesIA = !teamMode ? []
          : ({ ai24: [1, 3], ai234: [1, 2, 3] })[document.getElementById("teamSeatsSelect")?.value] || [];
        const estIA = i => (soloMode && i === 1) || siegesIA.includes(i);
        siegesIA.forEach(i => { if (names[i] === `JOUEUR ${i + 1}`) names[i] = `CPU ${i + 1}`; });
        const choixVillages = document.getElementById("teamVillagesSelect")?.value || "solo";
        const villagesEquipe = teamMode && (choixVillages === "team" || choixVillages === "teamSimul");
        // Essai : les deux coéquipiers jouent leur tour ensemble (equipe-simul.js).
        const tourEquipe = villagesEquipe && choixVillages === "teamSimul";
        const villageAssignments = villagesEquipe
          ? [0, 1, 2, 3].map(i => i < 2 ? getVillageAssignments(2)[i] : [...getVillageAssignments(2)[i - 2]].reverse())
          : getVillageAssignments(count);
        const startingPlayerIndex = Math.floor(gameRandom() * count);

        const players = names.map((name, i) => {
          const villages = villageAssignments[i].map(village => ({ ...village }));
          return {
            id: i,
            name,
            color: PLAYER_COLORS[i],
            icon: PLAYER_ICONS[i],
            isAI: estIA(i),
            aiDifficulty: estIA(i) ? aiDifficulty : null,
            aiStyle: estIA(i) ? cpuTirerStyle(aiDifficulty) : null,
            village: { ...villages[0] },
            villages,
            score: 0,
            deck: createDeck(i),
            discard: [],
            hand: [],
            stash: { MOVE: 0, PUSH: 0, MAGIC: 0 }
          };
        });
        // Couleur et gardiens choisis dans la collection (progression.js).
        progressionHabillerJoueurs(players);

        // Plateau classique : on démarre sans aucun gardien. Le premier tour
        // impose déjà de poser une île, ce qui déclenche l'invocation — chaque
        // équipe obtient donc son premier gardien dès son premier tour, à
        // l'endroit qu'elle choisit plutôt que d'office sur son village.
        // Le mode symétrique, lui, remplace entièrement state.characters via
        // confirmSymmetricSetup() ; le mode personnalisé les fait poser par les
        // joueurs eux-mêmes (startCustomDraft) : ni l'un ni l'autre n'est
        // concerné par cette invocation d'office.
        const characters = (startingBoardMode === "classic" || startingBoardMode === "custom")
          ? []
          : players.map((p, i) => ({
            id: `char-${i}-start`,
            player: i,
            r: p.village.r,
            c: p.village.c
          }));

        state = {
          players,
          soloMode,
          onlineMode: false,
          // Heure de début, pour la durée notée au journal (progression.js).
          debutPartie: Date.now(),
          visualMode: pendingVisualMode,
          startingBoardMode,
          startingBoardPreset,
          turnDurationSeconds: turnDurationChoice,
          setupSelectionPending: startingBoardMode === "symmetric" || startingBoardMode === "custom",
          draft: null,
          aiDifficulty,
          currentPlayer: startingPlayerIndex,
          round: 1,
          turn: 1,
          islands: [],
          characters,
          artifact: { id: "crown-1", r: CENTER.r, c: CENTER.c, carrierId: null, active: true },
          secondArtifact: { id: "crown-2", r: CENTER.r, c: CENTER.c, carrierId: null, active: false },
          phase: "ACTION_SELECT",
          // Règles optionnelles : jamais activées en classique. Le duel
          // symétrique peut les personnaliser via confirmSymmetricSetup().
          rules: { allowDissolve: false, islandLimitPerPlayer: 0, gardiensPartages: villagesEquipe },
          tourEquipe,
          islandPlacedThisTurn: false,
          centerCrownTakenThisTurn: false,
          couronnesEnAttente: [],
          treasureDropFromId: null,
          crownPickupCell: null,
          selectedIslandShape: null,
          placementCells: null,
          placementOriginIndex: 0,
          placementRotationSteps: 0,
          hoverAnchor: null,
          pendingSpawnIslandId: null,
          fxCells: [],
          inputLocked: false,
          aiThinking: false,
          timerExpiring: false,
          turnTimeLeft: null,
          turnDeadline: null,
          selectedActionCardId: null,
          selectedActionType: null,
          selectedActionCount: 1,
          pushForceChoice: 1,
          crownStealTargetId: null,
          aiCrownMemory: {},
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
          magicHoverIslandId: null,
          magicHoverPivot: null,
          actionHoverCell: null,
          smartHoverType: null,
          smartHoverPath: [],
          smartPushForce: null,
          smartPushTargets: new Set(),
          pushOptions: [],
          pushHoverOptionId: null,
          pushTargetId: null,
          pendingDirectMoveTarget: null,
          reachable: new Set(),
          nextIslandId: 1,
          nextCharId: 100,
          undoHistory: [],
          winner: null
        };

        applyVisualMode(state.visualMode);
        els.setupScreen.classList.add("hidden");
        els.gameScreen.classList.remove("hidden");
        startAmbient();
        showAlternativeIntro();
        cpuAnnoncerStyle();
        // Plongée dans les nuages (kaykit3d.js) ; pas sous l'écran de mise en place.
        if (startingBoardMode !== "symmetric" && startingBoardMode !== "custom") kaykitPlongeeOuverture();

        if (startingBoardMode === "symmetric" || startingBoardMode === "custom") {
          state.phase = "SETUP_SELECT";
          state.inputLocked = true;
          renderAll();
          openSymmetricSetupOverlay({ selectedId: "open" });
        } else {
          beginTurn();
          playSfx("turn");
        }
      }


      function startGame() {
        if (String(els.playerCount.value) === "online") {
          startOnlineFromSetup();
          return;
        }
        closeOnlineNetwork(false);
        startLocalGame();
      }


      function applyVisualMode(mode = "alternative") {
        const resolved = "alternative";
        document.body.dataset.visualMode = resolved;
        els.gameScreen.dataset.visualMode = resolved;
        if (state) state.visualMode = resolved;
        applyBoardRenderMode(boardRenderMode, { persist: false });
      }

      function updateBoardRenderModeUI() {
        document.querySelectorAll("[data-hud-render]").forEach(button => {
          const active = button.dataset.hudRender === boardRenderMode;
          button.classList.toggle("is-active", active);
          button.setAttribute("aria-pressed", String(active));
        });

        document.querySelectorAll("[data-hud-camera]").forEach(button => {
          button.disabled = !isKayKitBoardActive();
          button.setAttribute(
            "title",
            isKayKitBoardActive() ? "" : "Disponible uniquement en rendu 3D"
          );
        });
      }

      function applyBoardRenderMode(mode = "3d", { persist = true } = {}) {
        boardRenderMode = mode === "2d" ? "2d" : "3d";
        document.body.dataset.boardRender = boardRenderMode;
        els.gameScreen.dataset.boardRender = boardRenderMode;

        if (persist) {
          try {
            localStorage.setItem(BOARD_RENDER_MODE_STORAGE_KEY, boardRenderMode);
          } catch (_) {
            // Le rendu reste actif pour la session si le stockage est bloqué.
          }
        }

        updateBoardRenderModeUI();
        if (!isKayKitBoardActive()) {
          hideKayKit3D();
          requestAnimationFrame(() => {
            if (state) renderBoard();
          });
          return;
        }

        requestAnimationFrame(() => kaykitApresMenu(() => {
          initKayKit3D();
          resizeKayKit3D(true);
          scheduleKayKitSync();
        }));
      }

      /* CHARGEMENT SUR TÉLÉPHONE (2026-12-24). Au démarrage, la scène 3D
         lançait tout de suite ses téléchargements (personnages, ciel, hameaux :
         près de 6 Mo) pendant que le menu chargeait les siens : sur un réseau de
         téléphone, le menu n'apparaissait qu'après une dizaine de secondes. Tant
         qu'aucune partie n'existe, la scène attend donc que le cadre du menu ait
         fini de charger (au plus 8 s). Toute partie lancée avant (renderBoard ->
         scheduleKayKitSync) crée la scène sur-le-champ, comme avant. */
      function kaykitApresMenu(fn) {
        let fait = false;
        const lancer = () => { if (!fait) { fait = true; fn(); } };
        if (kaykit3D || state) return lancer();
        const attendreCadre = () => {
          const cadre = document.getElementById("ilyos-menu-v11-frame");
          let pret = !cadre;
          try { pret = pret || cadre.contentDocument?.readyState === "complete" && !/^about:/.test(cadre.contentDocument.URL); } catch (_) { pret = true; }
          if (pret) return lancer();
          cadre.addEventListener("load", () => setTimeout(lancer, 0), { once: true });
          setTimeout(lancer, 8000);
        };
        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(attendreCadre, 0), { once: true });
        else attendreCadre();
      }

      function showAlternativeIntro() {
        if (!els.altModeIntro || state?.visualMode !== "alternative") return;

        els.altModeIntro.classList.remove("hidden", "visible");
        void els.altModeIntro.offsetWidth;
        els.altModeIntro.classList.add("visible");

        clearTimeout(showAlternativeIntro.timer);
        showAlternativeIntro.timer = setTimeout(() => {
          els.altModeIntro.classList.remove("visible");
          setTimeout(() => els.altModeIntro.classList.add("hidden"), 420);
        }, 1450);
      }

      /* MENU = PAUSE. Tant que le menu de jeu est ouvert (js/menu-jeu.js pose
         `mj-menu-ouvert`), la partie attend : le minuteur du tour est gelé et
         l'IA ne fait pas son geste suivant. Jamais en ligne : l'autre joueur,
         lui, n'a pas ouvert de menu. */
      function jeuEnPause() {
        return !!state && !state.onlineMode && state.winner === null
          && document.body.classList.contains("mj-menu-ouvert");
      }

      async function sleep(ms) {
        // benchSpeedFactor vaut 1 en jeu normal : aucun changement de rythme
        // hors banc d'essai (voir sa déclaration dans bootstrap.js).
        const duree = benchSpeedFactor === 1 ? ms : Math.round(ms * benchSpeedFactor);
        await new Promise(resolve => setTimeout(resolve, duree));
        // Les tours d'IA et les animations avancent par sleep() : le menu ouvert
        // les retient ici, au prochain pas, sans rien interrompre en plein geste.
        while (jeuEnPause()) await new Promise(resolve => setTimeout(resolve, 150));
      }

      function showTurnRibbon(player) {
        if (!els.turnRibbon || !player) return;

        els.turnRibbonPortrait.textContent = player.icon || "🧙";
        els.turnRibbonPortrait.style.setProperty("--pcolor", player.color || "#fff");
        els.turnRibbonName.textContent = player.name || "Joueur";
        els.turnRibbonMeta.textContent = `Tour ${state.turn} • Manche ${state.round}`;

        clearTimeout(showTurnRibbon.hideTimer);
        clearTimeout(showTurnRibbon.removeTimer);

        els.turnRibbon.classList.remove("hidden", "visible");
        void els.turnRibbon.offsetWidth;
        els.turnRibbon.classList.add("visible");

        showTurnRibbon.hideTimer = setTimeout(() => {
          els.turnRibbon.classList.remove("visible");
          showTurnRibbon.removeTimer = setTimeout(() => {
            els.turnRibbon.classList.add("hidden");
          }, 260);
        }, 960);
      }

      function triggerScoreAnimation(playerId) {
        if (!state) return;
        state.scoreAnimationPlayerId = playerId;
        renderScores();

        clearTimeout(triggerScoreAnimation.timer);
        triggerScoreAnimation.timer = setTimeout(() => {
          if (!state) return;
          state.scoreAnimationPlayerId = null;
          renderScores();
        }, 1000);
      }

      function isCurrentPlayerAI() {
        return !!state?.players?.[state.currentPlayer]?.isAI;
      }

      function stopTurnTimer() {
        if (turnTimerInterval) {
          clearInterval(turnTimerInterval);
          turnTimerInterval = null;
        }
      }

      // 0 (ou absent) = partie sans limite de temps, le cas par défaut.
      // Les sauvegardes/parties d'avant cette option n'ont pas le champ : elles
      // retombent donc naturellement sur "pas de chrono".
      function turnDurationSeconds() {
        const value = Number(state?.turnDurationSeconds);
        return Number.isFinite(value) && value > 0 ? value : 0;
      }

      /* Le minuteur ne s'applique JAMAIS à un tour d'IA.

         Il existe pour empêcher un joueur humain de bloquer la partie en ne
         jouant pas. Une IA qui réfléchit n'est pas dans ce cas : elle finira
         son tour, et l'interrompre ne fait qu'abîmer la partie.

         Mesuré : quand le minuteur expirait pendant une réflexion, il appelait
         handleTurnTimeout(), qui fait aiRunToken++ pour invalider le tour en
         cours. Le tour d'IA devenait alors orphelin — toutes ses étapes se
         contentent de rendre la main sur jeton périmé — et plus personne
         n'appelait endTurn(). state.turnTransitioning restait à vrai, donc tout
         endTurn ultérieur sortait immédiatement : la partie se figeait sans
         exception ni message. Observé sur une partie complète, 25 tours
         réguliers à 5 s puis arrêt total, jeton passé de 36 à 40 pendant la
         réflexion.

         Couper le minuteur pour l'IA supprime la cause plutôt que le symptôme,
         et ne retire rien au joueur humain, pour qui la limite reste entière. */
      function isTurnTimerEnabled() {
        if (state && isCurrentPlayerAI()) return false;
        return turnDurationSeconds() > 0;
      }

      function updateTurnTimerDisplay() {
        if (!els.turnTimer || !state) return;
        // Sans limite de temps, la pastille n'a rien à afficher : on la retire
        // du bandeau plutôt que d'y laisser un compteur figé.
        els.turnTimer.classList.toggle("hidden", !isTurnTimerEnabled());
        if (!isTurnTimerEnabled()) {
          els.turnTimer.classList.remove("warning", "danger");
          return;
        }
        const seconds = Math.max(0, Math.ceil(state.turnTimeLeft ?? turnDurationSeconds()));
        const minutes = Math.floor(seconds / 60);
        const rest = seconds % 60;
        els.turnTimer.textContent = `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
        els.turnTimer.classList.toggle("warning", seconds <= 30 && seconds > 10);
        els.turnTimer.classList.toggle("danger", seconds <= 10);
        // Les 30 dernières secondes ressortent nettement (Taekun, 2026-11-05).
        els.turnTimer.classList.toggle("timer-fin", seconds <= 30);
      }

      function startTurnTimer(resetDeadline = true) {
        stopTurnTimer();
        if (!state || state.winner !== null) return;

        if (!isTurnTimerEnabled()) {
          state.turnDeadline = null;
          state.turnTimeLeft = null;
          state.timerExpiring = false;
          updateTurnTimerDisplay();
          return;
        }

        const duration = turnDurationSeconds();
        if (resetDeadline || !state.turnDeadline) {
          state.turnTimeLeft = duration;
          state.turnDeadline = Date.now() + duration * 1000;
        } else {
          state.turnTimeLeft = Math.max(0, (state.turnDeadline - Date.now()) / 1000);
        }
        state.timerExpiring = false;
        updateTurnTimerDisplay();

        turnTimerInterval = setInterval(() => {
          if (!state || state.winner !== null) {
            stopTurnTimer();
            return;
          }

          if (jeuEnPause()) {
            // Temps gelé : l'échéance recule d'autant que dure la pause.
            state.turnDeadline = Date.now() + (state.turnTimeLeft ?? 0) * 1000;
            return;
          }
          state.turnTimeLeft = Math.max(0, (state.turnDeadline - Date.now()) / 1000);
          updateTurnTimerDisplay();
          alerterTrenteSecondes();

          if (state.turnTimeLeft <= 0) {
            if (state.onlineMode && !canLocalPlayerAct()) {
              updateTurnTimerDisplay();
              return;
            }
            stopTurnTimer();
            handleTurnTimeout();
          }
        }, 250);
      }

      /* Une seule alerte par tour, quand il reste 30 secondes : notification
         et son, pour le joueur qui a la main (Taekun, 2026-11-05). */
      let alerte30Tour = null;
      function alerterTrenteSecondes() {
        if (!state || state.turnTimeLeft > 30 || state.turnTimeLeft <= 0 || turnDurationSeconds() <= 30) return;
        const tour = `${state.debutPartie}:${state.turn}:${state.currentPlayer}`;
        if (alerte30Tour === tour) return;
        alerte30Tour = tour;
        if (state.onlineMode && !canLocalPlayerAct()) return;
        showToast("Plus que 30 secondes !");
        playSfx("turn");
        els.turnTimer?.classList.remove("timer-alerte");
        void els.turnTimer?.offsetWidth;
        els.turnTimer?.classList.add("timer-alerte");
      }

      async function handleTurnTimeout() {
        if (!state || state.winner !== null || state.timerExpiring) return;
        state.timerExpiring = true;
        aiRunToken++;
        state.aiThinking = false;
        state.inputLocked = true;
        els.gameScreen.classList.remove("ai-turn");
        showToast("Temps écoulé : le tour va se terminer automatiquement.");

        // Îles payantes : la pose est facultative, le temps écoulé n'en impose aucune.
        if (!obligationIleRemplie()) {
          createAutomaticIslandAndSpawn(state.currentPlayer, true);
          await sleep(520);
        }

        state.phase = "ACTION_SELECT";
        state.selectedActionType = null;
        state.selectedActionCount = 1;
        state.pushForceChoice = 1;
        state.crownStealTargetId = null;
        state.aiCrownMemory = {};
        state.crownPickupArtifactId = null;
        state.treasureDropArtifactId = null;
        state.selectedCharId = null;
        state.selectedIslandId = null;
        state.pendingSpawnIslandId = null;
        state.treasureDropFromId = null;
        state.treasureDropArtifactId = null;
        state.crownTransferTargetIds = [];
        state.crownPickupCell = null;
        state.smartHoverType = null;
        state.smartHoverPath = [];
        state.actionHoverCell = null;
        clearMagicPreview();
        state.reachable = new Set();
        state.inputLocked = false;
        renderAll();

        await sleep(480);
        if (state && state.winner === null) endTurn(true);
      }

      function automaticPlacementTarget(playerId) {
        const player = state.players[playerId];
        const ownCharacters = state.characters.filter(char => char.player === playerId);
        const ownCarrier = ownCharacters.find(char => characterCarriesCrown(char.id));

        // Défense prioritaire : un porteur adverse tout proche de SA PROPRE
        // zone de validation marquera au début de son prochain tour. Sans ce
        // garde-fou, la pose d'île obligatoire suivait toujours d'abord la
        // progression de notre propre porteur ou une couronne libre — l'IA
        // "oubliait" donc de placer une île (et le nouveau gardien qui va
        // avec) pour aller contester ce point pendant qu'elle poursuivait son
        // propre objectif. Ignoré si un de nos gardiens est déjà assez près
        // pour intervenir ce tour-ci sans aide d'une nouvelle île.
        if (aiConfig().crownTactics >= 2) {
          const urgentCarrier = state.characters.find(char => {
            if (char.player === playerId || !characterCarriesCrown(char.id)) return false;
            const owner = joueurDuGardien(char);
            return aiValidationDistanceForPlayer(owner, char.r, char.c) <= 2;
          });
          if (urgentCarrier) {
            const alreadyClose = ownCharacters.some(char =>
              Math.abs(char.r - urgentCarrier.r) + Math.abs(char.c - urgentCarrier.c) <= 3
            );
            if (!alreadyClose) return [urgentCarrier.r, urgentCarrier.c];
          }
        }

        if (ownCarrier) {
          const validationCells = crownValidationCellsForPlayer(player);
          return [...validationCells].sort((a, b) =>
            (Math.abs(ownCarrier.r - a[0]) + Math.abs(ownCarrier.c - a[1])) -
            (Math.abs(ownCarrier.r - b[0]) + Math.abs(ownCarrier.c - b[1]))
          )[0];
        }

        const looseCrowns = activeArtifacts().filter(artifact => artifact.carrierId === null);
        if (looseCrowns.length) {
          looseCrowns.sort((a, b) => {
            const distanceA = ownCharacters.length
              ? Math.min(...ownCharacters.map(char => Math.abs(char.r - a.r) + Math.abs(char.c - a.c)))
              : Math.abs(a.r - CENTER.r) + Math.abs(a.c - CENTER.c);
            const distanceB = ownCharacters.length
              ? Math.min(...ownCharacters.map(char => Math.abs(char.r - b.r) + Math.abs(char.c - b.c)))
              : Math.abs(b.r - CENTER.r) + Math.abs(b.c - CENTER.c);
            return distanceA - distanceB;
          });
          return [looseCrowns[0].r, looseCrowns[0].c];
        }

        const opponentCarrier = activeArtifacts()
          .map(artifact => characterById(artifact.carrierId))
          .find(carrier => carrier && carrier.player !== playerId);
        if (opponentCarrier) return [opponentCarrier.r, opponentCarrier.c];

        const village = villagesForPlayer(player)[0] || CENTER;
        return [village.r, village.c];
      }

      /* zoneAdverseAttractive inverse le biais historique sur les cases de
         validation adverses. Depuis le blocage de zone (V67), s'y poser est le
         coup défensif le plus fort du jeu : le cerveau Expert doit donc voir
         ces poses parmi ses candidates. Les IA Easy / Normal / Hard appellent
         sans l'option et conservent exactement leur comportement. */
      function findAutomaticIslandPlacement(playerId, combien = 0, zoneAdverseAttractive = false) {
        const player = state.players[playerId];
        const target = automaticPlacementTarget(playerId);
        const ownCharacters = state.characters.filter(char => char.player === playerId);
        const ownCarrier = ownCharacters.find(char => characterCarriesCrown(char.id));
        const ownValidationCells = crownValidationCellsForPlayer(player);
        const opponents = state.players.filter(other => other.id !== playerId);
        const enemyValidationKeys = new Set(
          opponents.flatMap(other =>
            crownValidationCellsForPlayer(other).map(([r, c]) => key(r, c))
          )
        );
        const candidates = [];

        Object.entries(SHAPES).forEach(([shapeKey, shape]) => {
          // Stock par forme (voir shapeLimitPerOwner, js/game/bootstrap.js) : l'IA
          // respecte la même limite que le joueur humain, sinon elle
          // continuerait à spammer sa forme préférée sans restriction.
          const limiteForme = limiteDeForme(shapeKey);
          if (limiteForme && shapeUsageCountForOwner(playerId, shapeKey) >= limiteForme) return;
          /* Mêmes orientations que la pose humaine : rotations, et miroir
             d'une forme retournable (voir formeTientSurPlateau). Sans le
             miroir, une pose légale pouvait rester la seule possible sans que
             l'IA la voie jamais. */
          const depart = normalizeShape(shape.cells);
          const orientations = shape.flippable
            ? [depart, normalizeShape(depart.map(([r, c]) => [r, -c]))]
            : [depart];
          const seen = new Set();
          let rotated = depart;

          for (let orientation = 0; orientation < orientations.length * 4; orientation++) {
            if (orientation % 4 === 0) rotated = orientations[orientation / 4];
            const signature = rotated.map(([r, c]) => `${r},${c}`).sort().join("|");

            if (!seen.has(signature)) {
              seen.add(signature);
              const height = Math.max(...rotated.map(([r]) => r)) + 1;
              const width = Math.max(...rotated.map(([, c]) => c)) + 1;

              for (let r = 0; r <= GRID - height; r++) {
                for (let c = 0; c <= GRID - width; c++) {
                  const cells = rotated.map(([dr, dc]) => [r + dr, c + dc]);
                  if (cells.some(([cr, cc]) => isLand(cr, cc))) continue;

                  const targetDistance = Math.min(
                    ...cells.map(([cr, cc]) => Math.abs(cr - target[0]) + Math.abs(cc - target[1]))
                  );
                  const characterDistance = ownCharacters.length
                    ? Math.min(
                      ...cells.flatMap(([cr, cc]) =>
                        ownCharacters.map(char => Math.abs(cr - char.r) + Math.abs(cc - char.c))
                      )
                    )
                    : 5;
                  const centerDistance = Math.min(
                    ...cells.map(([cr, cc]) => Math.abs(cr - CENTER.r) + Math.abs(cc - CENTER.c))
                  );
                  // (la connectivité n'entre plus dans le score : voir plus bas)
                  const ownZoneCells = cells.filter(([cr, cc]) =>
                    ownValidationCells.some(([vr, vc]) => vr === cr && vc === cc)
                  ).length;
                  const enemyZoneCells = cells.filter(([cr, cc]) =>
                    enemyValidationKeys.has(key(cr, cc))
                  ).length;

                  let carrierBridge = 0;
                  if (ownCarrier) {
                    const nearCarrier = Math.min(
                      ...cells.map(([cr, cc]) => Math.abs(cr - ownCarrier.r) + Math.abs(cc - ownCarrier.c))
                    );
                    const nearValidation = Math.min(
                      ...cells.flatMap(([cr, cc]) =>
                        ownValidationCells.map(([vr, vc]) => Math.abs(cr - vr) + Math.abs(cc - vc))
                      )
                    );
                    carrierBridge = nearCarrier + nearValidation;
                  }

                  /* AUCUNE préférence pour le contact avec le terrain existant.
                     La règle est explicite : une île se pose n'importe où sur
                     le plateau tant qu'elle y tient, sans aucune restriction
                     d'adjacence. Le bonus de connectivité qui figurait ici
                     n'avait donc pas de fondement, et il suffisait à écarter
                     les poses isolées — pourtant décisives, notamment pour
                     aller bloquer un village adverse hors d'atteinte. */
                  let score =
                    targetDistance * 1.55
                    + characterDistance * .38
                    + centerDistance * .10
                    + (ownCarrier ? carrierBridge * .52 : 0)
                    - ownZoneCells * (ownCarrier ? 7.5 : 3.2)
                    + enemyZoneCells * (zoneAdverseAttractive ? -5.0 : 4.4)
                    + gameRandom() * aiConfig().randomness;

                  candidates.push({
                    shapeKey,
                    relCells: cloneCells(rotated),
                    cells,
                    anchor: { r, c },
                    score
                  });
                }
              }
            }

            rotated = rotateCells(rotated, 1, true);
          }
        });

        candidates.sort((a, b) => a.score - b.score);

        /* `combien` > 0 : rendre les N meilleurs placements au lieu d'en tirer
           un. Le planner a besoin de COMPARER plusieurs poses par l'état
           qu'elles produisent, et non d'en recevoir une choisie d'avance selon
           une heuristique locale. Une seule implémentation du score de
           placement continue de servir les deux usages. */
        if (combien > 0) return candidates.slice(0, Math.min(combien, candidates.length));

        const cfg = aiConfig();
        const shortlist = candidates.slice(
          0,
          Math.min(cfg.placementShortlist, candidates.length)
        );

        return shortlist.length
          ? shortlist[Math.floor(gameRandom() * shortlist.length)]
          : null;
      }

      function createAutomaticIslandAndSpawn(playerId, fromTimeout = false) {
        if (!state || state.islandPlacedThisTurn) return null;
        const placement = findAutomaticIslandPlacement(playerId);

        if (!placement) {
          state.islandPlacedThisTurn = true;
          state.phase = "ACTION_SELECT";
          return null;
        }

        /* Toute la conséquence de règle — terrain, apparition du gardien,
           choix de sa case, ramassage éventuel d'une couronne — passe par le
           noyau partagé avec la simulation du planner. C'est ce qui garantit
           qu'une pose envisagée par l'IA produit exactement l'état qu'une pose
           réellement jouée produirait, spawn compris. */
        const applique = applyIslandPlacementCore(
          placement.shapeKey,
          placement.cells,
          playerId,
          placement.relCells,
          placement.anchor
        );
        if (!applique) return null;
        /* Journal des coups : la pose choisie (en partie au hasard) est notée
           telle quelle, sinon l'arbitre en ligne referait sa propre pose
           automatique ailleurs et croirait à un plateau truqué. */
        reglesNoter({
          type: "POSE", shapeKey: placement.shapeKey, cells: placement.cells, owner: playerId,
          relCells: placement.relCells, anchor: placement.anchor, spawn: applique.gardienCase || null
        });
        const island = state.islands.find(is => is.id === applique.ileId);
        const spawn = applique.gardienCase;
        // Même matérialisation pour les poses de l'IA que pour celles du joueur.
        playIslandDrop(island.id);
        if (applique.couronneRamassee) {
          showToast(`${state.players[playerId].name} récupère une couronne !`);
        }

        state.phase = "ACTION_SELECT";
        state.pendingSpawnIslandId = null;
        state.selectedIslandShape = null;
        state.placementCells = null;
        state.placementOriginIndex = 0;
        state.hoverAnchor = null;
        state.selectedCharId = null;
        state.selectedIslandId = null;
        clearMagicPreview();
        state.reachable = new Set();
        renderAll();
        animateIslandArrival(island);
        if (spawn) {
          animateCellPulse(spawn[0], spawn[1], "spawn-arrival");
        }
        playSfx("island");

        if (fromTimeout) {
          showToast(
