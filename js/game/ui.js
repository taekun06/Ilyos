      function drawCards(player, count) {
        while (player.hand.length < count) {
          if (player.deck.length === 0) {
            if (player.discard.length === 0) break;
            player.deck = shuffle(
              player.discard.splice(0).map(card => ({
                ...card,
                used: false,
                fromStash: false
              }))
            );
          }

          const card = player.deck.pop();
          if (!card) break;
          card.used = false;
          card.fromStash = false;
          player.hand.push(card);
        }
      }

      function phaseInfo() {
        const amount = state.selectedActionType ? selectedBatchSize() : 1;
        const magicDegrees = ((state.magicPreviewSteps || 0) % 4 + 4) % 4 * 90;
        const player = currentPlayer();

        if (player?.isAI || state.aiThinking) {
          return { label: "Tour de l’adversaire", instruction: "L’adversaire joue. Vos commandes sont temporairement verrouillées." };
        }

        if (state.pendingDirectMoveTarget) {
          return { label: "Choisir le gardien", instruction: "Cliquez l’un des gardiens éclairés pour rejoindre le sanctuaire." };
        }

        // Mise en place personnalisée : les phases réutilisées ci-dessous
        // (CHOOSE_ISLAND_SHAPE / PLACE_ISLAND / PLACE_SPAWN) parleraient
        // sinon d'« étape obligatoire » et d'invocation, hors sujet ici.
        if (state.draft) {
          const pick = draftCurrentPick();
          const reste = pick ? draftPicksRemainingFor(pick.player) : null;
          if (pick?.kind === "island") {
            return {
              label: `${state.draft.miroir ? "Votre duel" : "Formation"} · ${reste.islands} île${reste.islands > 1 ? "s" : ""}`,
              instruction: state.phase === "PLACE_ISLAND"
                ? (state.draft.miroir
                  ? "Prochain clic : une zone verte, son reflet ira chez l’adversaire."
                  : "Prochain clic : une zone verte du plateau.")
                : "Choisissez une forme d’île dans le panneau de gauche."
            };
          }
          if (pick?.kind === "guardian") {
            return {
              label: `${state.draft.miroir ? "Votre duel" : "Formation"} · ${reste.guardians} gardien${reste.guardians > 1 ? "s" : ""}`,
              instruction: "Prochain clic : une case libre de vos îles ou de votre village."
            };
          }
        }

        switch (state.phase) {
          case "SETUP_SELECT":
            return { label: "Choisir le setup", instruction: "Sélectionnez la configuration du Duel symétrique." };
          case "CHOOSE_ISLAND_SHAPE":
            return { label: "Île obligatoire", instruction: "Prochain clic : choisissez une forme dans le panneau de gauche." };
          case "PLACE_ISLAND":
            return { label: "Poser l’île", instruction: "Prochain clic : une zone verte du plateau." };
          case "PLACE_SPAWN":
            if (state.portailInvocation) return { label: "Invocation", instruction: `Prochain clic : une case allumée (${COUT_PORTAIL} cartes).` };
            return { label: "Invocation obligatoire", instruction: "Prochain clic : une case libre de la nouvelle île." };
          case "DROP_TREASURE":
            return { label: "Transmettre ou poser", instruction: "Prochain clic : un allié ou une case libre adjacente." };
          case "PICKUP_CROWN":
            return { label: "Récupérer la couronne", instruction: "Prochain clic : un de vos gardiens adjacents." };
          case "SMART_CHAR":
            return { label: "Gardien sélectionné", instruction: "Prochain clic : une destination éclairée ou une cible adjacente." };
          case "ACTION_SELECT":
            if (!state.islandPlacedThisTurn && ilesPayantes()) {
              return { label: "Choisir une action", instruction: `Choisissez une action, ou posez une île pour ${COUT_ILE_PAYANTE} cartes.` };
            }
            return state.islandPlacedThisTurn
              ? { label: "Choisir une action", instruction: "Choisissez une action ou cliquez directement une cible valide." }
              : { label: "Île obligatoire", instruction: "Commencez par choisir une forme d’île. Vous pourrez agir avant ou après sa pose." };
          case "ACTION":
            if (state.selectedActionType === "MOVE") {
              return state.selectedCharId
                ? { label: `Déplacement 1 à ${amount}`, instruction: "Prochain clic : une destination éclairée." }
                : { label: `Déplacement 1 à ${amount}`, instruction: "Prochain clic : un de vos gardiens." };
            }
            if (state.selectedActionType === "PUSH") {
              if (state.pushOptions?.length) {
                const hovered = state.pushOptions.find(option => option.id === state.pushHoverOptionId);
                return hovered
                  ? { label: `Poussée · Force ${hovered.force}`, instruction: hovered.fell ? "Prochain clic : ☠ pour confirmer la chute." : "Prochain clic : la destination orange choisie." }
                  : { label: "Choisir la poussée", instruction: "Prochain clic : une destination orange ou ☠." };
              }
              return state.selectedCharId
                ? { label: `Poussée ×${amount}`, instruction: "Prochain clic : une cible adjacente éclairée." }
                : { label: `Poussée ×${amount}`, instruction: "Prochain clic : votre gardien pousseur." };
            }
            return state.selectedIslandId
              ? { label: `Magie ${magicDegrees ? magicDegrees + "°" : ""}`.trim(), instruction: magicDegrees ? "Prochain clic : une case de l’aperçu pour valider." : "Tournez l’île avec ↺, ↻ ou la molette." }
              : { label: "Magie", instruction: "Prochain clic : une case pivot sur l’île à tourner." };
          default:
            return { label: "", instruction: "" };
        }
      }

      /* Consigne de pose : Q/S n'existe pas sur un écran tactile, où l'on
         tourne l'île avec les boutons ↺/↻ du panneau et où un toucher montre
         l'aperçu avant « Confirmer ». */
      function consignePoseIle() {
        const tactile = window.matchMedia?.("(hover: none) and (pointer: coarse)")?.matches;
        return tactile ? "Touchez une case, tournez avec ↺ ↻, puis Confirmer." : "Q/S pour tourner, clic pour poser.";
      }

      /* Les consignes sont écrites pour la souris (« Cliquez… », « la
         molette »). Sur un écran tactile, la phrase affichée dit « Touchez » :
         une seule traduction, au moment où la consigne est posée dans le HUD. */
      function consigneSelonPointeur(texte) {
        if (!texte || !window.matchMedia?.("(hover: none) and (pointer: coarse)")?.matches) return texte;
        return texte
          .replace(/\bCliquez\b/g, "Touchez")
          .replace(/\bcliquez\b/g, "touchez")
          .replace(/, ↻ ou la molette/g, " ou ↻");
      }

      function turnContextInfo() {
        const amount = state.selectedActionType ? selectedBatchSize() : 1;
        const action = state.selectedActionType ? ACTIONS[state.selectedActionType] : null;
        const player = currentPlayer();

        if (player?.isAI || state.aiThinking) {
          return { kind: "wait", kicker: "TOUR DE L’ADVERSAIRE", title: `${player?.icon || ""} ${player?.name || "CPU"}`.trim(), next: "L’adversaire prépare son action." };
        }

        if (state.pendingDirectMoveTarget) {
          return { kind: "move", kicker: "CHOISISSEZ LE GARDIEN", title: "Accès au sanctuaire", next: "Cliquez l’un des gardiens éclairés." };
        }

        if (state.draft) {
          const pick = draftCurrentPick();
          const reste = pick ? draftPicksRemainingFor(pick.player) : null;
          if (pick?.kind === "island") {
            const degrees = ((state.placementRotationSteps || 0) % 4) * 90;
            return {
              kind: "build",
              kicker: state.draft.miroir ? "CRÉER SON DUEL · EN MIROIR" : "MISE EN PLACE",
              title: `${reste.islands} île${reste.islands > 1 ? "s" : ""} à poser`,
              next: state.phase === "PLACE_ISLAND"
                ? `Rotation ${degrees}° — ${consignePoseIle()}`
                : "Choisissez une forme d’île."
            };
          }
          if (pick?.kind === "guardian") {
            return {
              kind: "build",
              kicker: state.draft.miroir ? "CRÉER SON DUEL · EN MIROIR" : "MISE EN PLACE",
              title: `${reste.guardians} gardien${reste.guardians > 1 ? "s" : ""} à placer`,
              next: "Cliquez une case libre de vos îles ou votre village."
            };
          }
        }

        if (!obligationIleRemplie() && state.phase === "ACTION_SELECT") {
          return { kind: "build", kicker: "ÉTAPE OBLIGATOIRE", title: "Poser une île", next: "Choisissez une forme d’île." };
        }
        if (state.phase === "CHOOSE_ISLAND_SHAPE") {
          return { kind: "build", kicker: ilesPayantes() ? `ÎLE · ${COUT_ILE_PAYANTE} CARTES` : "ÉTAPE OBLIGATOIRE",
            title: "Choisir une île", next: "Choisissez une forme d’île." };
        }
        if (state.phase === "PLACE_ISLAND") {
          const degrees = ((state.placementRotationSteps || 0) % 4) * 90;
          return { kind: "build", kicker: "ÎLE À POSER", title: `Rotation : ${degrees}°`, next: consignePoseIle() };
        }
        if (state.phase === "PLACE_SPAWN") {
          if (state.portailInvocation) return { kind: "build", kicker: `INVOCATION · ${COUT_PORTAIL} CARTES`, title: "Choisir une case", next: "Cliquez une case allumée. Changez les cartes payées avec Déplacer, Pousser ou Magie." };
          return { kind: "build", kicker: "INVOCATION", title: "Choisir une case", next: "Cliquez une case en surbrillance." };
        }
        if (state.phase === "DROP_TREASURE") {
          return { kind: "crown", kicker: "COURONNE", title: "Transmettre ou poser", next: "Cliquez un allié ou une case libre adjacente." };
        }
        if (state.phase === "PICKUP_CROWN") {
          return { kind: "crown", kicker: "COURONNE", title: "Choisir le porteur", next: "Cliquez un de vos gardiens adjacents." };
        }
        if (state.phase === "SMART_CHAR") {
          return { kind: "move", kicker: "GARDIEN SÉLECTIONNÉ", title: "Choisir son action", next: "Cliquez une destination ou une cible éclairée." };
        }
        if (state.phase === "ACTION" && action) {
          if (state.selectedActionType === "MOVE") {
            return { kind: "move", kicker: "ACTION ACTIVE", title: `${action.icon} ${action.name} · jusqu’à ${amount}`, next: state.selectedCharId ? "Cliquez une destination éclairée." : "Cliquez un de vos gardiens." };
          }
          if (state.selectedActionType === "PUSH") {
            if (state.pushOptions?.length) {
              const hovered = state.pushOptions.find(option => option.id === state.pushHoverOptionId);
              return hovered
                ? { kind: "push", kicker: hovered.fell ? "☠ CHUTE" : "POUSSÉE", title: `Force ${hovered.force}`, next: "Cliquez pour exécuter ce résultat." }
                : { kind: "push", kicker: "ACTION ACTIVE", title: "Choisir un résultat", next: "Cliquez une destination orange ou ☠." };
            }
            return { kind: "push", kicker: "ACTION ACTIVE", title: `${action.icon} ${action.name} · force ${amount}`, next: state.selectedCharId ? "Cliquez une cible adjacente éclairée." : "Cliquez votre gardien pousseur." };
          }
          const degrees = ((state.magicPreviewSteps || 0) % 4 + 4) % 4 * 90;
          return { kind: "magic", kicker: "ACTION ACTIVE", title: `${action.icon} ${action.name}${degrees ? ` · ${degrees}°` : ""}`, next: state.selectedIslandId ? (degrees ? "Cliquez l’aperçu pour valider." : "Tournez avec ↺, ↻ ou la molette.") : "Cliquez une case pivot sur une île." };
        }
        if (state.islandPlacedThisTurn) {
          return { kind: "end", kicker: "À VOUS DE JOUER", title: "Choisir une action ou terminer", next: "Choisissez une action ou terminez votre tour." };
        }
        if (ilesPayantes()) {
          return { kind: "end", kicker: "À VOUS DE JOUER", title: "Agir, bâtir ou terminer",
            next: `Jouez une action, posez une île (${COUT_ILE_PAYANTE} cartes) ou terminez votre tour.` };
        }
        return { kind: "build", kicker: "À FAIRE", title: "Poser une île", next: "Choisissez une forme d’île." };
      }

      function renderTurnContext() {
        const root = document.getElementById("turnContext");
        if (!root || !state) return;
        const info = turnContextInfo();
        root.className = `turn-context context-${info.kind}`;
        document.getElementById("turnContextKicker").textContent = info.kicker;
        document.getElementById("turnContextTitle").textContent = info.title;
        document.getElementById("turnContextNext").textContent = info.next;
      }


      function scheduleBoardRender() {
        if (isKayKitBoardActive()) return;
        if (boardRenderFrame || !state) return;
        boardRenderFrame = requestAnimationFrame(() => {
          boardRenderFrame = 0;
          if (state) renderBoard();
        });
      }

      function updateCrownStatus() {
        if (!els.crownStatus || !state) return;
        const crowns = activeArtifacts();
        const carried = crowns.filter(artifact => artifact.carrierId).length;
        const loose = crowns.length - carried;
        const readyOwnerFor = artifact => {
          const carrier = characterById(artifact.carrierId);
          if (carrier) {
            const owner = joueurDuGardien(carrier);
            return owner && isCrownValidationCell(owner, carrier.r, carrier.c)
              ? owner
              : null;
          }
          if (!Number.isFinite(artifact.r) || !Number.isFinite(artifact.c)) return null;
          return state.players.find(owner => isCrownValidationCell(owner, artifact.r, artifact.c)) || null;
        };
        const readyCrowns = crowns
          .map(artifact => ({ artifact, owner: readyOwnerFor(artifact) }))
          .filter(entry => entry.owner);
        const ready = readyCrowns.length;

        els.crownStatus.classList.toggle("crown-ready", ready > 0);
        els.crownStatus.textContent = ready > 0
          ? `${ready} à valider · ${readyCrowns[0].owner.name}`
          : `${loose} libre${loose > 1 ? "s" : ""} · ${carried} portée${carried > 1 ? "s" : ""}`;
        els.crownStatus.title = crowns
          .map((artifact, index) => {
            const carrier = characterById(artifact.carrierId);
            const readyOwner = readyOwnerFor(artifact);
            if (readyOwner) {
              return `Couronne ${index + 1} : village de ${readyOwner.name} — validation au début de son prochain tour`;
            }
            return carrier
              ? `Couronne ${index + 1} : ${joueurDuGardien(carrier).name}`
              : `Couronne ${index + 1} : libre`;
          })
          .join("\n");
      }

      /* Carte jouée : une petite carte part du bouton d'action (ou du portrait
         de l'adversaire) vers le plateau et s'efface. Un seul élément DOM animé
         par le compositeur (Web Animations), retiré à la fin. */
      /* Joueur au trait : son portrait brille à sa couleur (css/base.css),
         celui de l'autre camp s'efface. Remplace le liseré autour de l'écran
         (retiré à la demande de Taekun, 2026-10-20). */
      function lisereCouleur(hex, alpha) {
        const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
        if (!m) return `rgba(255,255,255,${alpha})`;
        const n = parseInt(m[1], 16);
        return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alpha})`;
      }
      /* MENU et 2D vivent dans la plaque du tour, un de chaque côté (Taekun,
         2026-10-20). Les deux boutons restent en position fixe (le téléphone
         et les énigmes les rangent ailleurs) : on publie seulement le cadre
         de la plaque, que css/menu-jeu.css lit sur écran large. */
      function placerBoutonsPlaque() {
        const plaque = document.querySelector("#ilyosHudOrganicV2 .ov2-turn");
        const zone = plaque?.getBoundingClientRect();
        if (!zone || !zone.width) return;
        const cadre = [Math.round(zone.left), Math.round(window.innerWidth - zone.right), Math.round(zone.top + zone.height / 2)];
        const cle = cadre.join(",");
        if (placerBoutonsPlaque.cle === cle) return;
        placerBoutonsPlaque.cle = cle;
        const racine = document.body.style;
        racine.setProperty("--plaque-g", `${cadre[0]}px`);
        racine.setProperty("--plaque-d", `${cadre[1]}px`);
        racine.setProperty("--plaque-cy", `${cadre[2]}px`);
      }
      if (typeof window !== "undefined") window.addEventListener("resize", () => requestAnimationFrame(placerBoutonsPlaque), { passive: true });

      function renderTourActif() {
        if (typeof document === "undefined") return;
        const p = currentPlayer?.();
        const enJeu = !!p && state?.winner === null && !document.getElementById("gameScreen")?.classList.contains("hidden");
        document.body.dataset.tourActif = enJeu && state.players.length === 2 ? String(state.currentPlayer) : "";
        if (!enJeu) return;
        placerBoutonsPlaque();
        const couleur = p.color || "#ffffff";
        if (renderTourActif.couleur === couleur) return;
        renderTourActif.couleur = couleur;
        const racine = document.body.style;
        racine.setProperty("--tour-plein", lisereCouleur(couleur, 1));
        racine.setProperty("--tour-halo", lisereCouleur(couleur, .85));
        racine.setProperty("--tour-lueur", lisereCouleur(couleur, .45));
      }

      const CARTE_ENVOL_BOUTONS = { MOVE: "ov2Move", PUSH: "ov2Push", MAGIC: "ov2Magic" };
      function carteJoueeEnvol(type, player) {
        if (ilyosSimulationActive || !player || typeof document === "undefined") return;
        if (kaykitReducedMotion?.()) return;
        const bouton = document.getElementById(CARTE_ENVOL_BOUTONS[type]);
        const local = !player.isAI && (player.id === 0 || !state?.soloMode);
        const origine = local && bouton?.offsetParent
          ? bouton
          : document.querySelector(player.id === 0 ? "#ilyosHudOrganicV2 .ov2-left .ov2-avatar" : "#ilyosHudOrganicV2 .ov2-right .ov2-avatar");
        const plateau = document.getElementById("kaykitCanvas");
        if (!origine || !plateau || !origine.animate) return;
        const de = origine.getBoundingClientRect();
        const vers = plateau.getBoundingClientRect();
        const carte = document.createElement("div");
        carte.className = `carte-envol carte-envol-${type.toLowerCase()}`;
        const icone = bouton?.querySelector("svg");
        if (icone) carte.appendChild(icone.cloneNode(true));
        carte.style.left = `${de.left + de.width / 2 - 17}px`;
        carte.style.top = `${de.top + de.height / 2 - 24}px`;
        document.body.appendChild(carte);
        const dx = vers.left + vers.width / 2 - (de.left + de.width / 2);
        const dy = vers.top + vers.height * .45 - (de.top + de.height / 2);
        carte.animate([
          { transform: "translate(0, 0) scale(.9) rotate(0deg)", opacity: .95 },
          { transform: `translate(${dx * .55}px, ${dy * .55}px) scale(1.05) rotate(-6deg)`, opacity: .9, offset: .55 },
          { transform: `translate(${dx}px, ${dy}px) scale(.55) rotate(-10deg)`, opacity: 0 }
        ], { duration: 520, easing: "cubic-bezier(.3,.6,.4,1)" }).onfinish = () => carte.remove();
      }

      /* Refus d'une action : le message, plus le son « porte fermée » (sourd,
         bref) qui existait dans audio.js sans jamais être joué. */
      function refuserAction(message) {
        showToast(message);
        if (!ilyosSimulationActive && !currentPlayer()?.isAI) playSfx("error");
      }

      function renderAll() {
        if (ilyosSimulationActive) return;
        // Formes d'îles à l'essai de la partie affichée (reprise, en ligne…).
        appliquerFormesEnPlus(state?.rules);
        ensureArtifactState();
        validerCouronnesImmediates();
        // Retour au clic : un petit son quand le joueur prend un gardien en main.
        const gardienChoisi = state?.selectedCharId || null;
        if (gardienChoisi && gardienChoisi !== renderAll.dernierChoisi
          && !currentPlayer()?.isAI && canLocalPlayerAct()) playSfx("select");
        renderAll.dernierChoisi = gardienChoisi;
        renderHeader();
        renderTurnContext();
        renderBoard();
        renderHand();
        renderScores();
        renderDeckDisplay();
        renderStats();
        renderIslandSelector();
        renderControls();
        renderUnitCard();
        updateCrownStatus();
        updateOnlineBadge();
        renderHudV2();
        renderTourActif();
        // V78 (passe fluidité) : remplace les MutationObserver globaux sur
        // #gameScreen de js/archipelago-behaviour.js et js/immersion-fluidity.js
        // (scripts séparés, hors de cette IIFE) — chacun garde sa propre garde
        // interne (contexte/joueur+phase inchangés ⇒ no-op), donc les appeler
        // à chaque renderAll() ne fait aucun travail DOM superflu.
        window.ILYOS_ARCHIPELAGO?.updateVisualState?.();
        window.ILYOS_IMMERSION?.monitorTurn?.();
        scheduleOnlineSync();
        scheduleLocalSave();
      }

      // HUD V2 (Prompt 2/3) : lecture seule du state existant, aucune boucle
      // propre — appele depuis renderAll() (deja declenche par chaque
      // changement d'etat, pas de rAF/polling/MutationObserver ajoute ici).
      // #turnLabel/#turnTimer/#cancelCardBtn/#endTurnBtn/#islandSelector sont
      // les memes elements que l'ancien HUD (juste reancres dans index.html) :
      // leur logique (renderHeader/updateTurnTimerDisplay/renderControls/
      // renderIslandSelector/selectIslandShape) reste inchangee. Les boutons
      // DÉPLACER/POUSSER/MAGIE appellent exactement selectActionBatch(), comme
      // les boutons de l'ancien panneau ACTIONS — aucun second systeme d'action.
      // Iconographie HUD V2 : traits SVG (stroke:currentColor), meme famille que
      // la silhouette de portrait (fillPortrait ci-dessus) — plus d'emojis
      // disparates (🏝👢💥✦🃏👑) dont le rendu/poids varie selon police/OS.
      const HUD_V2_ICONS = {
        DECK: "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"3\" y=\"7\" width=\"14\" height=\"17\" rx=\"2\"/><rect x=\"7\" y=\"3\" width=\"14\" height=\"17\" rx=\"2\"/></svg>",
        ISLAND: "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M2.5 15.5L12 11l9.5 4.5L12 20l-9.5-4.5z\"/><path d=\"M8.6 15.2L12 8l3.4 7.2\"/></svg>",
        MOVE: "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 3v18M3 12h18M12 3l-2.6 2.6M12 3l2.6 2.6M12 21l-2.6-2.6M12 21l2.6-2.6M3 12l2.6-2.6M3 12l2.6 2.6M21 12l-2.6-2.6M21 12l-2.6 2.6\"/></svg>",
        PUSH: "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"2.1\"/><path d=\"M12 7.2V2.4M12 7.2l-1.8 1.8M12 7.2l1.8 1.8\"/><path d=\"M12 16.8v4.8M12 16.8l-1.8-1.8M12 16.8l1.8-1.8\"/><path d=\"M16.8 12h4.8M16.8 12l-1.8-1.8M16.8 12l-1.8 1.8\"/><path d=\"M7.2 12H2.4M7.2 12l1.8-1.8M7.2 12l1.8 1.8\"/></svg>",
        MAGIC: "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M20.5 12A8.5 8.5 0 1 1 17 5.6\"/><path d=\"M20.5 5.6v4.2h-4.2\"/><path d=\"M11 2.8l1.35 4.05L16.4 8.2l-3.65 2.15L11 14.4l-1.75-4.05L5.6 8.2l3.65-1.35L11 2.8z\"/></svg>",
        PORTAL: "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><ellipse cx=\"12\" cy=\"17.5\" rx=\"8\" ry=\"3\"/><path d=\"M7.5 16.6V9.5a4.5 4.5 0 0 1 9 0v7.1\"/><path d=\"M12 8.2v5.2M9.4 10.8h5.2\"/></svg>",
        CROWN: "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M4 18.5h16l1.1-9.6-5.3 3.3L12 5.8 8.2 12.2 2.9 8.9 4 18.5z\"/></svg>"
      };

      // Sélecteur de Force manuel HUD V2 : mêmes deux chemins que renderHand()
      // (bouton +/-), même fonction de fond (setPushForceChoice()/
      // state.smartPushForce) — seule la source de rendu change.
      function hudV2PushForceStep(delta) {
        if (!state) return;
        const classicPushActive = state.phase === "ACTION" && state.selectedActionType === "PUSH" && !state.pushOptions?.length;
        const smartPushHovered = state.phase === "SMART_CHAR" && state.smartHoverType === "PUSH";
        if (!classicPushActive && !smartPushHovered) return;
        const maxForce = Math.max(1, availableActionCount("PUSH"));
        if (smartPushHovered) {
          const preview = getPushHoverPreview();
          const minForce = Math.max(1, preview?.requiredForce || 1);
          const current = Math.max(minForce, Math.min(maxForce, preview?.force || minForce));
          state.smartPushForce = Math.max(minForce, Math.min(maxForce, current + delta));
          refreshKayKitHoverPreviews();
          scheduleBoardRender();
        } else {
          const current = Math.max(1, Math.min(state.pushForceChoice || 1, maxForce));
          setPushForceChoice(current + delta, { notify: true });
        }
        renderHudV2();
        renderHand();
      }

      function renderHudV2() {
        if (!state || !els.gameScreen) return;
        const hudTop = document.getElementById("hudV2Top");
        if (!hudTop) return;

        const crownPips = score => {
          const filled = Math.max(0, Math.min(3, score || 0));
          let out = "";
          for (let i = 0; i < 3; i++) {
            out += `<span class="hud-v2-crown-icon${i < filled ? " is-filled" : ""}">${HUD_V2_ICONS.CROWN}</span>`;
          }
          return out;
        };

        const active = currentPlayer();

        // Portraits/noms fixes gauche=joueur[0] / droite=joueur[1] (jamais
        // permutés selon le tour, cf. "le halo passe d'un portrait à
        // l'autre" — sinon les noms sauteraient de côté à chaque tour).
        // 4 joueurs/2v2 : toujours aucun champ d'équipe fiable identifié
        // dans state (voir startLocalGame(), core.js) — seuls les deux
        // premiers joueurs sont représentés, gap déjà documenté.
        /* 2 contre 2 : à gauche l'équipe or (J1/J3), à droite la violette
           (J2/J4) — dans chaque camp, le joueur en cours ou celui qui vient de
           jouer (l'ordre alterne les équipes). */
        const tablee = state.players.length === 4;
        const courant = state.currentPlayer;
        const leftPlayer = tablee ? state.players[courant % 2 === 0 ? courant : (courant + 3) % 4]
          : state.players[0] || null;
        const rightPlayer = tablee ? state.players[courant % 2 === 1 ? courant : (courant + 3) % 4]
          : state.players.length > 1 ? state.players[1] : null;

        // Portrait : aucun asset 2D circulaire trouvé dans assets/kaykit
        // (uniquement des modèles .glb + leurs atlas de texture, inexploitables
        // tels quels) — silhouette neutre temporaire (pas un emoji) le temps
        // que de vrais portraits soient fournis. Un seul <svg> statique,
        // injecté une fois par portrait (idempotent : ne réinjecte pas si
        // déjà présent), teinté par la couleur du joueur via le fond du
        // cercle — aucune scène 3D, aucun coût de rendu supplémentaire.
        const silhouetteSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="4"/><path d="M4 20.5c0-4.7 3.6-8.5 8-8.5s8 3.8 8 8.5"/></svg>';
        const fillPortrait = (prefix, p, isActiveTurn) => {
          const portraitEl = document.getElementById(`hudV2${prefix}Portrait`);
          const nameEl = document.getElementById(`hudV2${prefix}Name`);
          const scoreEl = document.getElementById(`hudV2${prefix}Score`);
          if (portraitEl) {
            if (p) {
              portraitEl.classList.remove("hidden");
              portraitEl.style.setProperty("--hud-v2-portrait-color", p.color);
              const iconEl = portraitEl.querySelector(".hud-v2-portrait-icon");
              if (iconEl && !iconEl.dataset.filled) {
                iconEl.innerHTML = silhouetteSvg;
                iconEl.dataset.filled = "1";
              }
              portraitEl.classList.toggle("hud-v2-portrait-active", !!isActiveTurn);
              /* Gardien choisi dans la collection : le HUD organique lit ce
                 portrait (js/hud-organique-v2.js). */
              portraitEl.dataset.heros = progressionPortraitDuJoueur(p) || "";
            } else {
              portraitEl.classList.add("hidden");
            }
          }
          if (nameEl) {
            nameEl.textContent = p ? (p.isAI && !tablee && !p.nomPropre ? CPU_STYLES[p.aiStyle]?.nom || "CPU" : p.name) : "";
            nameEl.classList.toggle("hud-v2-player-name-active", !!isActiveTurn);
            nameEl.dataset.titre = p && p.titre ? p.titre : "";
          }
          if (scoreEl) scoreEl.innerHTML = p ? (rotationScoreHud(p) ?? crownPips(p.score)) : "";
        };
        fillPortrait("Active", leftPlayer, leftPlayer && state.currentPlayer === leftPlayer.id);
        fillPortrait("Opponent", rightPlayer, rightPlayer && state.currentPlayer === rightPlayer.id);

        // --- ÎLE : pill/bouton, disparaît une fois l'île posée ce tour ---
        const islandStatusEl = document.getElementById("hudV2IslandStatus");
        const islandDrawer = document.getElementById("hudV2IslandDrawer");
        if (islandStatusEl) {
          /* Énigme à formes comptées : le bouton dit combien d'îles il reste,
             et s'efface quand il n'y en a plus (puzzle.js). */
          const ilesEnigme = state.puzzle ? puzzleIlesRestantes() : null;
          islandStatusEl.classList.toggle("hidden", !!state.islandPlacedThisTurn || ilesEnigme === 0);
          islandStatusEl.innerHTML = `<span class="hud-v2-pill-icon" aria-hidden="true">${HUD_V2_ICONS.ISLAND}</span><span class="hud-v2-pill-word">ÎLE</span>`;
          /* Îles payantes : la pose est facultative et coûte 2 cartes. Le HUD
             organique lit ce sous-titre (js/hud-organique-v2.js). */
          const payante = ilesPayantes() && !state.draft;
          islandStatusEl.dataset.sousTitre = payante ? `${COUT_ILE_PAYANTE} CARTES`
            : (ilesEnigme != null ? `×${ilesEnigme}` : "OBLIGATOIRE");
          islandStatusEl.disabled = payante && !peutPayerIle(active);
          islandStatusEl.title = islandStatusEl.disabled
            ? `Il faut ${COUT_ILE_PAYANTE} cartes pour poser une île.`
            : (payante ? `Poser une île (facultatif) : ${COUT_ILE_PAYANTE} cartes.` : "Poser une île");
        }
        if (state.islandPlacedThisTurn && islandDrawer && !islandDrawer.classList.contains("hidden")) {
          closeHudV2Drawer();
        }

        // --- DÉPLACER / POUSSER / MAGIE : vrais boutons, meme etat que renderHand() ---
        // Libellés fixes (verbe, pas le nom de la carte : "Déplacement" donnerait
        // "DÉPLACEMENT ×N" au lieu de "DÉPLACER ×N" attendu par la maquette).
        // Icône dans son propre span, visuellement plus grande que le texte
        // (hiérarchie demandée) — le mot se masque sous 480px, le compte reste.
        const pillLabels = { MOVE: "DÉPLACER", PUSH: "POUSSER", MAGIC: "MAGIE" };
        const pillIcons = { MOVE: HUD_V2_ICONS.MOVE, PUSH: HUD_V2_ICONS.PUSH, MAGIC: HUD_V2_ICONS.MAGIC };
        const smartSelected = state.phase === "SMART_CHAR" && !!state.selectedCharId;
        /* Portails : pendant l'invocation, ces boutons choisissent les 2 cartes
           payées ; chacune porte le nombre de cartes qu'elle paie. */
        const invocationEnCours = invocationPortailEnCours();
        const payeParType = paiementPortailParType();
        [["MOVE", "hudV2MoveCount"], ["PUSH", "hudV2PushCount"], ["MAGIC", "hudV2MagicCount"]].forEach(([type, id]) => {
          const btn = document.getElementById(id);
          if (!btn) return;
          const action = ACTIONS[type];
          const remaining = availableActionCount(type, joueurDuDock() || active);
          const reason = actionUnavailableReason(type);
          const disabled = invocationEnCours ? remaining <= 0 : (remaining <= 0 || !!reason);
          const isActive = (state.phase === "ACTION" && state.selectedActionType === type)
            || (smartSelected && (type === "MOVE" || type === "PUSH"));
          const label = `${pillLabels[type]} ×${remaining}`;
          btn.innerHTML = `<span class="hud-v2-pill-icon" aria-hidden="true">${pillIcons[type]}</span>` +
            `<span class="hud-v2-pill-word">${pillLabels[type]}</span>` +
            `<span class="hud-v2-pill-count">×${remaining}</span>`;
          // complete-polish.js fige aria-label sur le premier textContent vu —
          // on le retient synchronisé nous-mêmes à chaque rendu.
          btn.setAttribute("aria-label", label);
          btn.disabled = disabled;
          btn.classList.toggle("hud-v2-pill-active", isActive);
          btn.title = invocationEnCours ? `Payer l’invocation avec ${action.name}` : (disabled ? reason : action.name);
          const paye = payeParType[type] || 0;
          btn.classList.toggle("hud-v2-pill-paye", paye > 0);
          if (paye > 0) btn.dataset.paye = String(paye); else delete btn.dataset.paye;
        });

        // --- INVOQUER (portails.js) : seulement avec l'option Portails ---
        const invokeBtn = document.getElementById("hudV2InvokeBtn");
        if (invokeBtn) {
          const actifs = portailsActifs() && !state.draft;
          invokeBtn.classList.toggle("hidden", !actifs);
          const refus = actifs ? refusInvocation(state.currentPlayer) : "pas de portails";
          const enCours = invocationPortailEnCours();
          invokeBtn.disabled = !actifs || (!!refus && !enCours) || !canLocalPlayerAct();
          invokeBtn.classList.toggle("hud-v2-pill-active", enCours);
          invokeBtn.dataset.sousTitre = `${COUT_PORTAIL} CARTES`;
          invokeBtn.innerHTML = `<span class="hud-v2-pill-icon" aria-hidden="true">${HUD_V2_ICONS.PORTAL}</span><span class="hud-v2-pill-word">INVOQUER</span>`;
          invokeBtn.title = refus && !enCours ? `Invocation impossible : ${refus}.` : `Invoquer un gardien : ${COUT_PORTAIL} cartes.`;
        }

        // --- Rangée contextuelle Magie (rotation en cours) ---
        const magicRow = document.getElementById("hudV2MagicRow");
        if (magicRow) {
          const rotating = state.phase === "ACTION" && state.selectedActionType === "MAGIC";
          magicRow.classList.toggle("hidden", !rotating);
          /* Les trois boutons nomment les positions dessinées au sol, dans leur
             couleur : une rotation impossible depuis ce pivot est grisée, celle
             qui est montrée est allumée. */
          const legales = rotating ? magicRotationOptions().map(option => option.steps) : [];
          const montree = ((state.magicPreviewSteps || 0) % 4 + 4) % 4;
          const pivotChoisi = rotating && !!state.selectedMagicPivot;
          magicRow.classList.toggle("ov2-magie-choix", pivotChoisi && !!montree);
          magicRow.querySelectorAll("[data-magie-crans]").forEach(btn => {
            const crans = Number(btn.dataset.magieCrans);
            btn.disabled = pivotChoisi && !legales.includes(crans);
            btn.classList.toggle("ov2-magie-actif", pivotChoisi && crans === montree);
          });
        }
        const magicModes = document.getElementById("hudV2MagicModes");
        if (magicModes) {
          const rotatingMurs = state.phase === "ACTION" && state.selectedActionType === "MAGIC";
          const ileChoisie = rotatingMurs ? state.islands.find(is => is.id === state.selectedIslandId) : null;
          const porte = !!ileChoisie && mursPortesParIle(ileChoisie).length > 0;
          magicModes.classList.toggle("hidden", !porte);
          const actif = porte ? modeMagie() : "ile";
          magicModes.querySelectorAll("[data-magie-mode]").forEach(btn => {
            btn.classList.toggle("ov2-magie-actif", btn.dataset.magieMode === actif);
            btn.setAttribute("aria-pressed", String(btn.dataset.magieMode === actif));
          });
        }
        const magicDissolveBtn = document.getElementById("hudV2MagicDissolve");
        if (magicDissolveBtn) {
          magicDissolveBtn.classList.toggle("hidden", !canDissolveSelectedIsland());
        }

        // --- Sélecteur de Force manuel (repli) — équivalent HUD V2 du bloc
        // v60-context-options de renderHand() (élément #hand invisible ici,
        // voir index.html). Même calcul min/max/force que renderHand(), même
        // source (getPushHoverPreview()/state.pushForceChoice), rien de neuf.
        // Masqué pendant le flux unifié cible→destination, qui choisit
        // automatiquement la Force via la destination cliquée.
        const pushForceRow = document.getElementById("hudV2PushForceRow");
        if (pushForceRow) {
          const classicPushActive = state.phase === "ACTION" && state.selectedActionType === "PUSH" && !state.pushOptions?.length;
          const smartPushHovered = state.phase === "SMART_CHAR" && state.smartHoverType === "PUSH";
          const maxForce = Math.max(1, availableActionCount("PUSH"));
          let force = null, minForce = 1, hint = "";
          if (smartPushHovered) {
            const preview = getPushHoverPreview();
            if (preview) {
              minForce = Math.max(1, preview.requiredForce || 1);
              force = Math.max(minForce, Math.min(maxForce, preview.force || minForce));
              hint = preview.fell ? "☠ Chute hors du plateau" : `Minimum ${minForce}`;
            }
          } else if (classicPushActive) {
            force = Math.max(1, Math.min(state.pushForceChoice || 1, maxForce));
            hint = "Puis cliquez la cible adjacente";
          }
          pushForceRow.classList.toggle("hidden", force === null);
          if (force !== null) {
            document.getElementById("hudV2PushForceValue").textContent = force;
            document.getElementById("hudV2PushForceHint").textContent = hint;
            const minusBtn = document.getElementById("hudV2PushForceMinus");
            const plusBtn = document.getElementById("hudV2PushForcePlus");
            if (minusBtn) minusBtn.disabled = force <= minForce;
            if (plusBtn) plusBtn.disabled = force >= maxForce;
          }
        }

        // --- Mini-fiche gardien : usage réduit — uniquement quand elle
        // apporte une info réellement utile (couronne portée). Le halo 3D
        // suffit déjà à indiquer une simple sélection ; pas de fiche
        // systématique pour ça (évite de recréer un panneau permanent).
        const unitSlot = document.getElementById("hudV2UnitCardSlot");
        if (unitSlot) {
          const ch = characterById(state.selectedCharId);
          const carriesCrown = ch && characterCarriesCrown(ch.id);
          if (ch && carriesCrown) {
            const p = joueurDuGardien(ch);
            unitSlot.classList.remove("hidden");
            unitSlot.innerHTML = `<span class="hud-v2-unit-icon">${p.icon}</span><span class="hud-v2-unit-crown hud-v2-crown-icon is-filled">${HUD_V2_ICONS.CROWN}</span>`;
          } else {
            unitSlot.classList.add("hidden");
            unitSlot.innerHTML = "";
          }
        }

        // --- Micro-instruction (une seule ligne, meme source que l'ancien panneau) ---
        const instructionEl = document.getElementById("hudV2Instruction");
        if (instructionEl) {
          // Flux direct POUSSER : indicateur de chute (☠ + coût) quand
          // l'option actuellement retenue (pusherId/force) est une chute —
          // même donnée que computePushOptionsForTarget(), rien de recalculé.
          const currentPushOption = state.pushOptions?.find(
            option => option.id === state.pushHoverOptionId
          );
          if (currentPushOption) {
            instructionEl.textContent = currentPushOption.fell
              ? `☠ Force ${state.selectedActionCount} — pousse hors du plateau.`
              : consigneSelonPointeur(`Cliquez une destination éclairée · Force ${state.selectedActionCount}.`);
          } else {
            const info = turnContextInfo();
            instructionEl.textContent = consigneSelonPointeur(info?.next || info?.title || "");
          }
        }

        // --- Deck (ex-"Main") : commande autonome, valeurs reelles ---
        const dock = joueurDuDock() || active;
        const handCountEl = document.getElementById("hudV2HandCount");
        if (handCountEl) {
          const handLabel = `DECK ×${(dock.hand || []).length}`;
          handCountEl.innerHTML = `<span class="hud-v2-pill-icon" aria-hidden="true">${HUD_V2_ICONS.DECK}</span><span class="hud-v2-pill-word">${handLabel}</span>`;
          handCountEl.setAttribute("aria-label", handLabel);
        }
        const popDeck = document.getElementById("hudV2HandPopoverDeck");
        const popHand = document.getElementById("hudV2HandPopoverHand");
        const popDiscard = document.getElementById("hudV2HandPopoverDiscard");
        if (popDeck) popDeck.textContent = (dock.deck || []).length;
        if (popHand) popHand.textContent = (dock.hand || []).length;
        if (popDiscard) popDiscard.textContent = (dock.discard || []).length;

        // --- Séparateur "·" du timer : invisible si le chrono de tour est
        // désactivé (isTurnTimerEnabled(), même lecture que updateTurnTimerDisplay()).
        const timerDot = document.getElementById("hudV2TimerDot");
        if (timerDot) timerDot.classList.toggle("hidden", !isTurnTimerEnabled());

        // --- Infos techniques (menu ⚙) : reparente une seule fois les vrais
        // éléments .kaykit-status (js/game/kaykit3d.js) et .v69-quality-pill
        // (js/complete-polish.js) — même noeuds, même logique de mise à
        // jour, simplement retirés de l'interface normale. Idempotent (no-op
        // une fois déjà déplacés) : pas de nouvelle boucle, juste profité du
        // passage habituel de renderAll().
        const techSlot = document.getElementById("hudV2TechInfo");
        if (techSlot) {
          const kaykitStatus = document.querySelector(".kaykit-status");
          if (kaykitStatus && kaykitStatus.parentElement !== techSlot) techSlot.appendChild(kaykitStatus);
          const qualityPill = document.querySelector(".v69-quality-pill");
          if (qualityPill && qualityPill.parentElement !== techSlot) techSlot.appendChild(qualityPill);
        }
      }

      // Ferme tout popover/drawer HUD V2 ouvert (île, menu ⚙, main).
      function closeHudV2Drawer() {
        ["hudV2IslandDrawer", "hudV2GearPopover", "hudV2HandPopover"].forEach(id => {
          const el = document.getElementById(id);
          if (!el) return;
          el.classList.add("hidden");
          el.setAttribute("aria-hidden", "true");
        });
        document.getElementById("hudV2IslandStatus")?.setAttribute("aria-expanded", "false");
        document.getElementById("hudV2GearBtn")?.setAttribute("aria-expanded", "false");
        document.getElementById("hudV2HandCount")?.setAttribute("aria-expanded", "false");
      }

      function toggleHudV2Drawer(id, triggerId) {
        const el = document.getElementById(id);
        if (!el) return;
        const willOpen = el.classList.contains("hidden");
        closeHudV2Drawer();
        if (willOpen) {
          el.classList.remove("hidden");
          el.setAttribute("aria-hidden", "false");
          document.getElementById(triggerId)?.setAttribute("aria-expanded", "true");
        }
      }

      function renderHeader() {
        const p = currentPlayer();
        const info = phaseInfo();
        const previousPlayer = els.gameScreen.dataset.player;

        // HUD V2 (Prompt 3/3) : #activePortrait/#activeName/#phaseLabel/
        // #instruction/#stepIsland/#stepActions/#stepEnd ont été supprimés du
        // DOM (remplacés par #hudV2Top/#hudV2Instruction) — gardés en lecture
        // optionnelle ici pour ne rien casser si jamais réintroduits.
        if (els.activePortrait) { els.activePortrait.textContent = p.icon; els.activePortrait.style.color = p.color; }
        if (els.activeName) els.activeName.textContent = p.name;
        if (els.phaseLabel) els.phaseLabel.textContent = info.label;
        els.turnLabel.textContent = `Tour ${quickNumeroTour() || state.turn}${p.isAI ? ` · CPU ${AI_LEVELS[state.aiDifficulty || "normal"].label}` : ""}`;
        updateTurnTimerDisplay();
        updateOnlineBadge();
        if (els.instruction) els.instruction.textContent = info.instruction;
        document.documentElement.style.setProperty("--player-color", p.color);

        const islandPickPhase = !state.islandPlacedThisTurn;
        if (els.leftPanel) els.leftPanel.classList.toggle("choice-focus", islandPickPhase);
        els.gameScreen.classList.toggle("island-required", !obligationIleRemplie());

        if (previousPlayer !== String(p.id)) {
          els.gameScreen.dataset.player = String(p.id);
          els.gameScreen.classList.remove("player-switch");
          void els.gameScreen.offsetWidth;
          els.gameScreen.classList.add("player-switch");
          setTimeout(() => els.gameScreen.classList.remove("player-switch"), 720);
        }

        if (els.stepIsland && els.stepActions && els.stepEnd) {
          [els.stepIsland, els.stepActions, els.stepEnd].forEach(el => el.className = "");
          const placingIsland = state.phase === "CHOOSE_ISLAND_SHAPE" || state.phase === "PLACE_ISLAND" || state.phase === "PLACE_SPAWN";
          if (!state.islandPlacedThisTurn || placingIsland) {
            els.stepIsland.classList.add("active");
            if (!placingIsland) els.stepActions.classList.add("active");
          } else {
            els.stepIsland.classList.add("done");
            els.stepActions.classList.add("active");
            if (allCardsUsed()) {
              els.stepActions.className = "done";
              els.stepEnd.classList.add("active");
            }
          }
        }
      }

      function shapeMiniHTML(cells) {
        const norm = normalizeShape(cells);
        const rows = Math.max(...norm.map(([r]) => r)) + 1;
        const cols = Math.max(...norm.map(([, c]) => c)) + 1;
        const positions = new Set(norm.map(([r, c]) => key(r, c)));
        let html = `<span class="island-mini" style="--mini-rows:${rows};--mini-cols:${cols}">`;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (positions.has(key(r, c))) {
              html += `<i style="grid-row:${r + 1};grid-column:${c + 1}"></i>`;
            }
          }
        }
        return html + "</span>";
      }

      // Test : nombre d'îles d'une forme donnée déjà posées par ce
      // propriétaire (owner d'île = state.currentPlayer côté joueur humain)
      // sur toute la partie. shapeLimitPerOwner() renvoie 0 pour « illimité ».
      function shapeUsageCountForOwner(ownerId, shapeKey) {
        // Les îles de formation (fromSetup) sont hors stock, comme pour
        // islandCountForOwner : elles n'ont pas été « posées pendant la
        // partie ». Sans cette exclusion, une mise en place personnalisée de
        // 4 îles épuiserait d'avance plusieurs formes du stock de jeu, alors
        // que le duel symétrique, lui, n'en consomme aucune.
        return state.islands.filter(island =>
          island.owner === ownerId && island.shapeKey === shapeKey && !island.fromSetup
        ).length;
      }

      function shapeLimitReached(shapeKey) {
        const limite = limiteDeForme(shapeKey);
        if (!limite) return false;
        return shapeUsageCountForOwner(state.currentPlayer, shapeKey) >= limite;
      }

      /* Phases où l'on peut prendre une île : un gardien choisi ou une action
         en cours de visée n'empêche pas de poser une île à la place (la
         sélection est abandonnée, comme en changeant d'action). */
      const PHASES_CHOIX_ILE = ["ACTION_SELECT", "CHOOSE_ISLAND_SHAPE", "PLACE_ISLAND", "SMART_CHAR", "ACTION"];
      function renderIslandSelector() {
        els.islandSelector.innerHTML = "";
        // Formes d'îles à l'essai : au-delà des 9 habituelles, deux rangées.
        els.islandSelector.classList.toggle("tiroir-deux-rangees", Object.keys(SHAPES).length > 9);
        const available = !state.islandPlacedThisTurn && PHASES_CHOIX_ILE.includes(state.phase)
          && (!!state.draft || peutPayerIle(currentPlayer()));
        const emphasize = !state.islandPlacedThisTurn;

        Object.entries(SHAPES).forEach(([shapeKey, shape]) => {
          const used = shapeUsageCountForOwner(state.currentPlayer, shapeKey);
          const maxedOut = shapeLimitReached(shapeKey);
          const button = document.createElement("button");
          button.type = "button";
          button.className = "island-choice" +
            (state.selectedIslandShape === shapeKey ? " active" : "") +
            (emphasize ? " choice-ready" : "") +
            (maxedOut ? " choice-maxed" : "");
          button.disabled = !available || maxedOut;
          const flipBadge = shape.flippable
            ? `<span class="island-choice-flip" aria-hidden="true" title="Peut être retournée (miroir)">⇄</span>`
            : "";
          const limite = limiteDeForme(shapeKey);
          const limitBadge = limite
            ? `<span class="island-choice-limit"${maxedOut ? ' data-maxed="true"' : ""} aria-label="${Math.max(0, limite - used)} restante(s)">${Math.max(0, limite - used)}</span>`
            : "";
          button.innerHTML = `<span class="island-choice-preview">${shapeMiniHTML(shape.cells)}${flipBadge}</span><span class="island-choice-name">${shape.name}</span>${limitBadge}`;
          const limitSuffix = limite ? ` (${used}/${limite} posées)` : "";
          button.title = (shape.flippable ? `${shape.name} (peut être retournée en miroir)` : shape.name)
            + (maxedOut ? " — limite atteinte" : limitSuffix);
          button.setAttribute("aria-label", (shape.flippable ? `Choisir l’île ${shape.name}, peut être retournée en miroir` : `Choisir l’île ${shape.name}`) + limitSuffix);
          button.addEventListener("click", () => selectIslandShape(shapeKey));
          els.islandSelector.appendChild(button);
        });
      }

      function selectIslandShape(shapeKey) {
        if (!canLocalPlayerAct()) return;
        if (state.islandPlacedThisTurn) return;
        if (!PHASES_CHOIX_ILE.includes(state.phase)) return;
        if (!state.draft && !peutPayerIle(currentPlayer())) {
          refuserAction(`Il faut ${COUT_ILE_PAYANTE} cartes pour poser une île.`);
          return;
        }
        if ((state.phase === "SMART_CHAR" || state.phase === "ACTION") && !prepareActionSwitch()) return;
        if (shapeLimitReached(shapeKey)) {
          showToast(`Limite atteinte : ${limiteDeForme(shapeKey)} île${limiteDeForme(shapeKey) > 1 ? "s" : ""} « ${SHAPES[shapeKey].name} » maximum.`);
          return;
        }
        state.selectedIslandShape = shapeKey;
        state.placementCells = cloneCells(SHAPES[shapeKey].cells);
        state.placementOriginIndex = 0;
        state.placementRotationSteps = 0;
        state.hoverAnchor = null;
        state.selectedActionType = null;
        state.selectedActionCount = 1;
        state.selectedCharId = null;
        state.selectedIslandId = null;
        state.treasureDropFromId = null;
        clearMagicPreview();
        state.reachable = new Set();
        state.phase = "PLACE_ISLAND";
        renderAll();
        // Le contexte de tour affiche déjà "Île à poser" et le ghost 3D suit la
        // souris : ce toast ne ferait que répéter la même information.
        playSfx("card");
      }

      function previewAbsoluteCells(anchorR, anchorC) {
        if (state.phase !== "PLACE_ISLAND" || !state.placementCells) return [];
        const origin = state.placementCells[state.placementOriginIndex] || state.placementCells[0] || [0, 0];
        return state.placementCells.map(([dr, dc]) => [anchorR + (dr - origin[0]), anchorC + (dc - origin[1])]);
      }

      function isValidPlacement(anchorR, anchorC) {
        const cells = previewAbsoluteCells(anchorR, anchorC);
        if (cells.length === 0) return false;

        // Une île peut être posée n'importe où :
        // elle doit seulement rester dans la grille et ne rien chevaucher.
        // En Créer son duel, son reflet aussi (refletIleValide, core.js).
        // Quick (quick.js) ne permet que la pose de son étape.
        return cells.every(([r, c]) => inside(r, c) && !isLand(r, c)) && refletIleValide(cells)
          && (!state.quick || quickPoseAutorisee(cells));
      }

      function previewClassForCell(r, c) {
        if (state.phase !== "PLACE_ISLAND" || !state.hoverAnchor) return "";
        const [ar, ac] = state.hoverAnchor;
        const cells = previewAbsoluteCells(ar, ac);
        if (!cells.some(([pr, pc]) => pr === r && pc === c)) return "";
        return isValidPlacement(ar, ac) ? "preview-valid" : "preview-invalid";
      }

      // V78 (passe fluidité) : plateau DOM persistant. Les 121 cellules sont
      // créées et leurs listeners attachés UNE SEULE FOIS ; ensureBoardCells()
      // ne reconstruit plus jamais rien au-delà de ce premier appel (garde
      // sur la taille de boardCellMap). renderBoard() devient une mise à jour
      // incrémentale : la logique de calcul par cellule est strictement
      // identique à avant (mêmes conditions, même ordre), mais accumulée dans
      // des variables locales (classes/html/styles) au lieu de muter le DOM
      // directement. Une signature texte par cellule (classes+styles+html)
      // est comparée à la précédente : si identique, aucune écriture DOM
      // n'a lieu pour cette cellule. La logique de clic (onCellEnter/
      // onCellLeave/onCellClick) reste strictement inchangée.
      let boardCellMap = null;
      let boardCellSignatures = null;

      function ensureBoardCells() {
        if (boardCellMap && boardCellMap.size === GRID * GRID) return;
        els.board.innerHTML = "";
        boardCellMap = new Map();
        boardCellSignatures = new Map();
        for (let r = 0; r < GRID; r++) {
          for (let c = 0; c < GRID; c++) {
            const cell = document.createElement("button");
            cell.type = "button";
            cell.className = "cell";
            cell.dataset.r = r;
            cell.dataset.c = c;
            cell.title = `Coordonnées IA : [${r}, ${c}] — ligne ${r}, colonne ${c}`;
            cell.addEventListener("mouseenter", onCellEnter);
            cell.addEventListener("mousemove", onCellEnter);
            cell.addEventListener("mouseleave", onCellLeave);
            cell.addEventListener("click", onCellClick);
            els.board.appendChild(cell);
            boardCellMap.set(key(r, c), cell);
          }
        }
        if (window.ILYOS_PERF) window.ILYOS_PERF.recordBoardRebuild();
      }

      function renderBoard() {
        const __perfStart = window.ILYOS_PERF ? performance.now() : 0;
        ensureBoardCells();
        const magicPreviewSet = new Set((state.magicPreviewCells || []).map(([r, c]) => key(r, c)));
        const fxMap = new Map((state.fxCells || []).map(fx => [key(fx.r, fx.c), fx.type]));
        const spawnIsland = state.pendingSpawnIslandId ? state.islands.find(is => is.id === state.pendingSpawnIslandId) : null;
        const showMagicRotation = state.phase === "ACTION" && state.selectedActionType === "MAGIC" && (state.magicPreviewSteps || 0) > 0;
        const actionHoverKey = state.actionHoverCell ? key(state.actionHoverCell[0], state.actionHoverCell[1]) : null;
        const smartPathSet = new Set((state.smartHoverPath || []).map(([r, c]) => key(r, c)));
        const pushHoverPreview = getPushHoverPreview();
        const pushDestinationKey = pushHoverPreview?.destination ? key(pushHoverPreview.destination[0], pushHoverPreview.destination[1]) : null;
        const pushImpactOrigins = new Map(
          (pushHoverPreview?.impacts || []).map(impact => [key(impact.from[0], impact.from[1]), impact])
        );
        const pushImpactDestinations = new Map(
          (pushHoverPreview?.impacts || [])
            .filter(impact => impact.to)
            .map(impact => [key(impact.to[0], impact.to[1]), impact])
        );

        let cellsTouched = 0;
        for (let r = 0; r < GRID; r++) {
          for (let c = 0; c < GRID; c++) {
            const classes = ["cell"];
            let html = "";
            let islandOwnerColor = null;
            let villageColor = null;
            let pushArrowAngle = null;

            const village = villageAt(r, c);
            const villageZone = villageZoneDataAt(r, c);
            const island = islandAt(r, c);
            const char = characterAt(r, c);
            if (island) {
              islandOwnerColor = state.players[island.owner].color;
              classes.push("placed-island-cell");
            }
            const northLand = inside(r - 1, c) && isLand(r - 1, c);
            const southLand = inside(r + 1, c) && isLand(r + 1, c);
            const westLand = inside(r, c - 1) && isLand(r, c - 1);
            const eastLand = inside(r, c + 1) && isLand(r, c + 1);

            if (isLand(r, c)) {
              classes.push("land");
              if (!northLand) classes.push("edge-top");
              if (!southLand) classes.push("edge-bottom");
              if (!westLand) classes.push("edge-left");
              if (!eastLand) classes.push("edge-right");

              if (island) {
                const northIsland = inside(r - 1, c) ? islandAt(r - 1, c) : null;
                const southIsland = inside(r + 1, c) ? islandAt(r + 1, c) : null;
                const westIsland = inside(r, c - 1) ? islandAt(r, c - 1) : null;
                const eastIsland = inside(r, c + 1) ? islandAt(r, c + 1) : null;
                if (!northIsland || northIsland.id !== island.id) classes.push("island-outline-top");
                if (!southIsland || southIsland.id !== island.id) classes.push("island-outline-bottom");
                if (!westIsland || westIsland.id !== island.id) classes.push("island-outline-left");
                if (!eastIsland || eastIsland.id !== island.id) classes.push("island-outline-right");
              }
            } else {
              classes.push("void", ((r + c) % 2 === 0 ? "cloud-a" : "cloud-b"));
            }

            if (villageZone) {
              villageColor = villageZone.player.color;

              if (village) {
                classes.push("village");
                html += `
                <span class="village-icon">🏰</span>
                <span class="village-owner-mark" style="--village-color:${village.color}">${playerShortName(village)}</span>
              `;
              } else if (!island) {
                /*
                 * Le repère coloré disparaît dès qu'une île est construite
                 * sur cette case afin de laisser apparaître le terrain normal.
                 */
                classes.push("village-zone-extension");
                html += `
                <span class="village-zone-fill" style="--village-color:${villageZone.player.color}"></span>
              `;
              }
            }
            if (isSanctuary(r, c)) {
              classes.push(
                "sanctuary",
                isSanctuaryCenter(r, c) ? "sanctuary-center" : "sanctuary-arm"
              );
              html += isSanctuaryCenter(r, c)
                ? `<span class="sanctuary-ring"></span>`
                : `<span class="sanctuary-arm-mark"></span>`;
            }
            if (island && state.selectedIslandId === island.id && !(state.phase === "ACTION" && state.selectedActionType === "MAGIC")) {
              classes.push("selected");
            }
            if (
              (state.phase === "ACTION_SELECT" || (state.phase === "ACTION" && state.selectedActionType === "MAGIC"))
              && island
              && state.magicHoverIslandId === island.id
            ) {
              classes.push("magic-hover-island");
            }
            if (
              (state.phase === "ACTION_SELECT" || (state.phase === "ACTION" && state.selectedActionType === "MAGIC"))
              && isSameCell(state.magicHoverPivot, [r, c])
            ) {
              classes.push("magic-hover-pivot");
            }
            if (state.phase === "ACTION" && state.selectedActionType === "MAGIC" && island && state.selectedIslandId === island.id) {
              classes.push("magic-selected-island");
            }
            if (state.phase === "PICKUP_CROWN" && char && char.player === state.currentPlayer && state.reachable.has(key(r, c))) {
              classes.push("crown-claimable", "ally-ready");
            }
            if (
              state.phase === "DROP_TREASURE"
              && char
              && (state.crownTransferTargetIds || []).includes(char.id)
              && state.reachable.has(key(r, c))
            ) {
              classes.push("crown-claimable", "ally-ready", "crown-transfer-choice");
            }
            const hideReachableAfterCharacterChoice = (
              (state.phase === "ACTION" && state.selectedCharId && ["MOVE", "PUSH"].includes(state.selectedActionType || ""))
              || state.phase === "SMART_CHAR"
            );
            if (state.reachable.has(key(r, c))) {
              /* Une fois le gardien choisi, la 3D dessine la zone d'un seul
                 contour au lieu de cases éclairées ; le plateau tactique 2D,
                 qui ne lit que ces classes, garde la zone par cette marque. */
              classes.push(hideReachableAfterCharacterChoice ? "reachable-zone" : "reachable");
            }
            // Carte à pouvoir en cours (rotation-pouvoirs.js) : gardiens et cibles.
            classes.push(...pouvoirClassesCase(r, c));
            if (state.selectedCharId && char?.id === state.selectedCharId) classes.push("selected-character");
            if (
              char
              && state.pendingDirectMoveTarget?.candidateIds?.includes(char.id)
            ) {
              classes.push("direct-move-candidate");
            }

            const placementClass = previewClassForCell(r, c);
            if (placementClass) classes.push(placementClass);

            if (showMagicRotation && magicPreviewSet.has(key(r, c))) {
              classes.push(state.magicPreviewValid ? "magic-valid" : "magic-invalid", "magic-rotation-preview");
            }
            if (state.selectedMagicPivot && state.selectedMagicPivot[0] === r && state.selectedMagicPivot[1] === c) classes.push("magic-pivot");

            // En mise en place personnalisée le gardien n'est pas lié à une île
            // fraîchement posée : toutes les cases libres du joueur sont ouvertes.
            const spawnAllowed = invocationPortailEnCours()
              ? caseDePortail(state.currentPlayer, r, c)
              : state.draft
              ? state.phase === "PLACE_SPAWN" && draftGuardianCellAllowed(state.currentPlayer, r, c)
              : spawnIsland && spawnIsland.cells.some(([ir, ic]) => ir === r && ic === c) && !char;
            if (spawnAllowed) classes.push("spawn-choice");

            const cellKey = key(r, c);
            if (
              ((state.phase === "ACTION" && state.selectedActionType === "MOVE") || (state.phase === "SMART_CHAR" && state.smartHoverType === "MOVE"))
              && state.selectedCharId
              && actionHoverKey === cellKey
            ) {
              classes.push("move-target-preview", "action-target-preview");
            }
            if (
              ((state.phase === "ACTION" && state.selectedActionType === "PUSH") || (state.phase === "SMART_CHAR" && state.smartHoverType === "PUSH"))
              && actionHoverKey === cellKey
            ) {
              classes.push("push-target-preview", "action-target-preview");

              const pusher = characterById(state.selectedCharId);
              if (pusher) {
                const dr = r - pusher.r;
                const dc = c - pusher.c;
                pushArrowAngle =
                  dc === 1 ? "0deg" :
                    dr === 1 ? "90deg" :
                      dc === -1 ? "180deg" :
                        "-90deg";
              }
            }
            if (state.phase === "SMART_CHAR" && state.smartHoverType === "CANCEL" && actionHoverKey === cellKey) {
              classes.push("smart-cancel-preview");
            }
            if (smartPathSet.has(cellKey)) {
              classes.push("move-path-preview");
              const pathIndex = (state.smartHoverPath || []).findIndex(
                ([pr, pc]) => pr === r && pc === c
              );
              const pathMeta = state.smartHoverPath?.steps?.[pathIndex];
              if (pathMeta?.diagonal) {
                classes.push("diagonal-step-preview");
              }
            }
            const pushOriginImpact = pushImpactOrigins.get(cellKey);
            const pushDestinationImpact = pushImpactDestinations.get(cellKey);
            if (pushOriginImpact) {
              classes.push("push-line-preview");
              if (pushOriginImpact.fell) classes.push("push-fall-preview");
            }
            if (pushDestinationImpact || pushDestinationKey === cellKey) {
              classes.push("push-destination-preview");
            }

            const fxType = fxMap.get(cellKey);
            if (fxType) classes.push(`fx-${fxType}`);

            const looseCrowns = activeArtifacts().filter(artifact =>
              artifact.carrierId === null && artifact.r === r && artifact.c === c
            );
            looseCrowns.forEach(artifact => {
              const crownClass = artifact.id === "crown-2" ? "crown-2" : "crown-1";
              html += `<span class="artifact ${crownClass}" data-artifact-id="${artifact.id}" title="Cliquer pour récupérer cette couronne">👑</span>`;
            });

            if (char) {
              const owner = joueurDuGardien(char);
              const carriedArtifact = artifactCarriedBy(char.id);
              const carrying = !!carriedArtifact;
              const crownPointReady = (
                state.phase === "ACTION_SELECT"
                && char.player === state.currentPlayer
                && canValidateCrownPoint(char)
              );
              if (crownPointReady) classes.push("crown-validation-ready");
              const selectingActionCharacter = state.phase === "ACTION"
                && ["MOVE", "PUSH"].includes(state.selectedActionType || "")
                && char.player === state.currentPlayer;
              const selectable = (
                (selectingActionCharacter && !state.selectedCharId)
                || (state.phase === "ACTION" && state.selectedActionType === "MAGIC" && char.player === state.currentPlayer)
                || (state.phase === "PICKUP_CROWN" && char.player === state.currentPlayer && state.reachable.has(key(r, c)))
              );
              const readyAction = selectingActionCharacter && !state.selectedCharId;
              if (readyAction) classes.push("ally-ready");
              html += `
              <span class="character ${carrying ? "carrying" : ""} ${selectable ? "selectable" : ""} ${readyAction ? "ready-action" : ""}" style="--pcolor:${owner.color};--token-color:${owner.color}">
                ${carrying ? `<span class="carrier-crown ${char.player === state.currentPlayer ? "own-crown" : "opponent-crown"}" data-artifact-id="${carriedArtifact.id}" title="${char.player === state.currentPlayer ? "Cliquer pour transmettre ou poser gratuitement la couronne" : "Cliquer pour récupérer la couronne"}">👑</span>` : ``}
                <span class="character-standee">${owner.icon}</span>
                <span class="alt-guardian-3d" aria-hidden="true">
                  <span class="alt-guardian-aura"></span>
                  <span class="alt-guardian-legs"><i></i><i></i></span>
                  <span class="alt-guardian-body"></span>
                  <span class="alt-guardian-core"></span>
                  <span class="alt-guardian-head"></span>
                  <span class="alt-guardian-visor"></span>
                  <span class="alt-guardian-crest"></span>
                </span>
                <span class="character-base"></span>
              </span>
              ${crownPointReady ? `
                <span
                  class="crown-score-option"
                  role="button"
                  tabindex="0"
                  title="Dépenser 1 déplacement pour valider le point"
                >
                  <strong>VALIDER +1</strong>
                  <small>−1 déplacement</small>
                </span>
              ` : ""}
            `;
            } else if (state.phase === "PLACE_SPAWN" && spawnAllowed && state.hoverAnchor && state.hoverAnchor[0] === r && state.hoverAnchor[1] === c) {
              const owner = currentPlayer();
              html += `
              <span class="character spawn-preview" style="--pcolor:${owner.color};--token-color:${owner.color}">
                <span class="character-standee">${owner.icon}</span>
                <span class="alt-guardian-3d" aria-hidden="true">
                  <span class="alt-guardian-aura"></span>
                  <span class="alt-guardian-legs"><i></i><i></i></span>
                  <span class="alt-guardian-body"></span>
                  <span class="alt-guardian-core"></span>
                  <span class="alt-guardian-head"></span>
                  <span class="alt-guardian-visor"></span>
                  <span class="alt-guardian-crest"></span>
                </span>
                <span class="character-base"></span>
              </span>
            `;
            }


            if (
              ((state.phase === "ACTION" && state.selectedActionType === "MOVE") || (state.phase === "SMART_CHAR" && state.smartHoverType === "MOVE"))
              && state.selectedCharId
              && actionHoverKey === key(r, c)
              && state.reachable.has(key(r, c))
              && !char
            ) {
              const selected = characterById(state.selectedCharId);
              const owner = selected ? joueurDuGardien(selected) : currentPlayer();
              html += `
              <span class="action-ghost move-ghost" style="--ghost-color:${owner.color}">
                <span>${owner.icon}</span>
              </span>
            `;
            }

            const destinationImpact = pushImpactDestinations.get(key(r, c));
            if (destinationImpact && !characterAt(r, c)) {
              html += `
              <span class="action-ghost push-ghost ${destinationImpact.carrying ? "carrying" : ""}" style="--ghost-color:${destinationImpact.color}">
                <span>${destinationImpact.icon}</span>
              </span>
            `;
            }

            const className = classes.join(" ");
            const signature = className + "|" + (islandOwnerColor || "") + "|" + (villageColor || "") + "|" + (pushArrowAngle || "") + "|" + html;
            if (boardCellSignatures.get(cellKey) === signature) continue;
            boardCellSignatures.set(cellKey, signature);
            cellsTouched++;
            const cellEl = boardCellMap.get(cellKey);
            cellEl.className = className;
            if (islandOwnerColor) cellEl.style.setProperty("--island-owner", islandOwnerColor);
            else cellEl.style.removeProperty("--island-owner");
            if (villageColor) cellEl.style.setProperty("--village-color", villageColor);
            else cellEl.style.removeProperty("--village-color");
            if (pushArrowAngle) cellEl.style.setProperty("--push-arrow-angle", pushArrowAngle);
            else cellEl.style.removeProperty("--push-arrow-angle");
            cellEl.innerHTML = html;
          }
        }
        renderExitGates();
        // V78 : le fallback HTML seul (hors mode 3D) reste seul consommateur
        // de cette couche décorative SVG — en mode "alternative", les îles
        // sont déjà représentées par la scène Three.js, cette génération est
        // une seconde représentation visuelle inutile.
        if (!isKayKitBoardActive()) renderIslandArtLayer();
        if (window.ILYOS_PERF) {
          window.ILYOS_PERF.recordBoardCellsTouched(cellsTouched);
          window.ILYOS_PERF.recordBoardRender(performance.now() - __perfStart);
        }
        scheduleKayKitSync();
      }

      function islandBoundaryPath(cells) {
        const set = new Set(cells.map(([r, c]) => key(r, c)));
        const edges = [];

        cells.forEach(([r, c]) => {
          if (!set.has(key(r - 1, c))) edges.push([[c, r], [c + 1, r]]);
          if (!set.has(key(r, c + 1))) edges.push([[c + 1, r], [c + 1, r + 1]]);
          if (!set.has(key(r + 1, c))) edges.push([[c + 1, r + 1], [c, r + 1]]);
          if (!set.has(key(r, c - 1))) edges.push([[c, r + 1], [c, r]]);
        });

        const unused = new Set(edges.map((_, index) => index));
        const paths = [];
        const pointKey = point => `${point[0]},${point[1]}`;

        while (unused.size) {
          const firstIndex = unused.values().next().value;
          unused.delete(firstIndex);
          const first = edges[firstIndex];
          const start = first[0];
          let current = first[1];
          const points = [start, current];
          let guard = 0;

          while (pointKey(current) !== pointKey(start) && guard++ < 500) {
            const nextIndex = [...unused].find(index => pointKey(edges[index][0]) === pointKey(current));
            if (nextIndex === undefined) break;
            unused.delete(nextIndex);
            current = edges[nextIndex][1];
            points.push(current);
          }

          if (points.length >= 4) {
            paths.push(`M ${points.map(([x, y]) => `${x} ${y}`).join(" L ")} Z`);
          }
        }

        return paths.join(" ");
      }

      function renderIslandArtLayer() {
        const oldLayer = els.board.querySelector(".island-art-layer");
        if (oldLayer) oldLayer.remove();
        if (!state.islands.length) return;

        const ns = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(ns, "svg");
        svg.classList.add("island-art-layer");
        svg.setAttribute("viewBox", `0 0 ${GRID} ${GRID}`);
        svg.setAttribute("preserveAspectRatio", "none");
        svg.innerHTML = `
        <defs>
          <linearGradient id="grassNatural" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#c7eb82"/>
            <stop offset="46%" stop-color="#8fbe58"/>
            <stop offset="100%" stop-color="#5f873f"/>
          </linearGradient>
          <linearGradient id="grassGolden" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#d2ed78"/>
            <stop offset="45%" stop-color="#96c64f"/>
            <stop offset="100%" stop-color="#587d34"/>
          </linearGradient>
          <linearGradient id="grassMagic" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#b9e47e"/>
            <stop offset="50%" stop-color="#79ae54"/>
            <stop offset="100%" stop-color="#466f42"/>
          </linearGradient>
          <linearGradient id="grassStone" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#c2e481"/>
            <stop offset="42%" stop-color="#87b557"/>
            <stop offset="100%" stop-color="#57763f"/>
          </linearGradient>
          <linearGradient id="cliffNatural" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#917252"/>
            <stop offset="100%" stop-color="#4f3c30"/>
          </linearGradient>
          <linearGradient id="cliffGolden" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#98703f"/>
            <stop offset="100%" stop-color="#4e321e"/>
          </linearGradient>
          <linearGradient id="cliffMagic" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#55716d"/>
            <stop offset="100%" stop-color="#263a42"/>
          </linearGradient>
          <linearGradient id="cliffStone" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#97836c"/>
            <stop offset="100%" stop-color="#493d34"/>
          </linearGradient>
          <pattern id="grassSpeckles" width=".42" height=".42" patternUnits="userSpaceOnUse">
            <circle cx=".10" cy=".12" r=".035" fill="#f4ffd4" opacity=".48"/>
            <circle cx=".31" cy=".28" r=".026" fill="#466b36" opacity=".34"/>
          </pattern>
          <filter id="softShadow" x="-30%" y="-30%" width="160%" height="180%">
            <feDropShadow dx="0" dy=".16" stdDeviation=".12" flood-color="#172517" flood-opacity=".48"/>
          </filter>
          <filter id="magicGlow" x="-40%" y="-40%" width="180%" height="190%">
            <feGaussianBlur stdDeviation=".055" result="blur"/>
            <feFlood flood-color="#62e8ff" flood-opacity=".90" result="color"/>
            <feComposite in="color" in2="blur" operator="in" result="glow"/>
            <feMerge><feMergeNode in="glow"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>

          <linearGradient id="altIslandTop" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#d7fff2"/>
            <stop offset="38%" stop-color="#71e0c4"/>
            <stop offset="72%" stop-color="#3d8fa9"/>
            <stop offset="100%" stop-color="#285272"/>
          </linearGradient>
          <linearGradient id="altIslandCliff" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#315b72"/>
            <stop offset="48%" stop-color="#182c49"/>
            <stop offset="100%" stop-color="#090f24"/>
          </linearGradient>
          <linearGradient id="altIslandCore" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#63f7ff" stop-opacity=".10"/>
            <stop offset="42%" stop-color="#7f6dff" stop-opacity=".92"/>
            <stop offset="100%" stop-color="#ff65d8" stop-opacity=".20"/>
          </linearGradient>
          <pattern id="altRunes" width=".52" height=".52" patternUnits="userSpaceOnUse">
            <path d="M .08 .26 L .22 .08 L .38 .26 L .22 .44 Z" fill="none" stroke="#c9ffff" stroke-width=".025" opacity=".56"/>
          </pattern>
          <filter id="altIslandGlow" x="-50%" y="-50%" width="200%" height="230%">
            <feDropShadow dx="0" dy=".20" stdDeviation=".12" flood-color="#040817" flood-opacity=".88"/>
            <feDropShadow dx="0" dy="0" stdDeviation=".06" flood-color="#75ecff" flood-opacity=".70"/>
          </filter>
        </defs>
      `;

        state.islands.forEach(island => {
          const pathData = islandBoundaryPath(island.cells);
          if (!pathData) return;
          const group = document.createElementNS(ns, "g");
          group.classList.add("island-art");
          group.style.setProperty("--owner-color", state.players[island.owner]?.color || "#ffffff");
          group.dataset.islandId = island.id;
          group.innerHTML = `
          <path class="island-deep-shadow" d="${pathData}" transform="translate(0 .24)"></path>
          <path class="island-alt-core" d="${pathData}" transform="translate(0 .31)"></path>
          <path class="island-cliff" d="${pathData}" transform="translate(0 .15)"></path>
          <path class="island-rim" d="${pathData}"></path>
          <path class="island-top" d="${pathData}"></path>
          <path class="island-texture" d="${pathData}"></path>
          <path class="island-alt-runes" d="${pathData}"></path>
          <path class="island-owner-line" d="${pathData}"></path>
        `;
          svg.appendChild(group);
        });

        els.board.insertBefore(svg, els.board.firstChild);
      }

      function onCellEnter(event) {
        const r = Number(event.currentTarget.dataset.r);
        const c = Number(event.currentTarget.dataset.c);

        if (state.phase === "PLACE_ISLAND") {
          state.hoverAnchor = [r, c];
          updatePlacementPreview(r, c);
          return;
        }

        if (state.phase === "PLACE_SPAWN") {
          state.hoverAnchor = [r, c];
          els.board.querySelectorAll(".spawn-preview").forEach(node => node.remove());
          const cell = els.board.querySelector(`[data-r="${r}"][data-c="${c}"]`);
          if (cell && cell.classList.contains("spawn-choice")) {
            const owner = currentPlayer();
            cell.insertAdjacentHTML("beforeend", `
            <span class="character spawn-preview" style="--pcolor:${owner.color};--token-color:${owner.color}">
              <span class="character-standee">${owner.icon}</span>
                <span class="alt-guardian-3d" aria-hidden="true">
                  <span class="alt-guardian-aura"></span>
                  <span class="alt-guardian-legs"><i></i><i></i></span>
                  <span class="alt-guardian-body"></span>
                  <span class="alt-guardian-core"></span>
                  <span class="alt-guardian-head"></span>
                  <span class="alt-guardian-visor"></span>
                  <span class="alt-guardian-crest"></span>
                </span>
                <span class="character-base"></span>
            </span>
          `);
          }
          return;
        }

        if (state.phase === "SMART_CHAR") {
          const preview = previewSmartCharacterTarget(r, c);
          const nextCell = preview.type ? [r, c] : null;
          if (
            !isSameCell(state.actionHoverCell, nextCell)
            || state.smartHoverType !== preview.type
            || JSON.stringify(state.smartHoverPath) !== JSON.stringify(preview.path)
          ) {
            state.actionHoverCell = nextCell;
            state.smartHoverType = preview.type;
            state.smartHoverPath = preview.path || [];
            // Nouvelle cible : tout choix de force explicite précédent portait
            // sur une cible différente, il ne veut plus rien dire ici.
            state.smartPushForce = null;
            scheduleBoardRender();
            // Le panneau ACTIONS doit apparaître/disparaître avec le contrôle de
            // force contextuel dès que la cible poussable survolée change.
            renderHand();
          }
          return;
        }

        // Plus d'aperçu magie au survol en ACTION_SELECT (avant tout choix
        // d'action) : cet aperçu n'a de sens que pendant un usage réel de la
        // magie (voir plus bas). Survoler une case libre d'île en dehors de
        // ce contexte ne doit plus rien annoncer côté magie.
        if (state.phase === "ACTION" && state.selectedActionType === "MAGIC") {
          /* Île et pivot choisis : survoler une position dessinée au sol la
             montre en entier (volume, gardiens, couronnes). Ailleurs, la
             dernière position montrée reste affichée, pour qu'on puisse aller
             cliquer le pivot sans la perdre en chemin. */
          if (state.selectedIslandId && state.selectedMagicPivot) {
            const crans = magicRotationStepsAtCell(r, c);
            if (crans) previsualiserRotationMagie(crans);
            // L'île de départ se survole aussi : on compare avant de choisir.
            // Pas le pivot (le geste « quitter »), sur lequel le pointeur se
            // trouve juste après l'avoir choisi : les positions doivent alors
            // rester toutes visibles. Hors de l'île, la comparaison s'arrête.
            else if (islandAt(r, c)?.id === state.selectedIslandId && !isSameCell(state.selectedMagicPivot, [r, c])) {
              previsualiserRotationMagie(0, { base: true });
            } else if (state.magicSurvolBase) previsualiserRotationMagie(0);
            return;
          }
          const island = islandAt(r, c);
          const nextIslandId = island?.id || null;
          const nextPivot = island ? [r, c] : null;
          const samePivot = nextPivot ? isSameCell(state.magicHoverPivot, nextPivot) : !state.magicHoverPivot;
          if (state.magicHoverIslandId !== nextIslandId || !samePivot) {
            state.magicHoverIslandId = nextIslandId;
            state.magicHoverPivot = nextPivot;
            // Ghost immédiat au survol (avant même le clic de pivot) : un aperçu
            // de la rotation à 90° s'affiche dès qu'on survole une case d'île,
            // pour ne plus avoir à cliquer puis tourner pour voir le résultat.
            updateMagicHoverPreview();
            scheduleBoardRender();
            if (kaykit3D) {
              kaykit3D.lastStateSignature = "";
              scheduleKayKitSync();
            }
          }
          return;
        }

        if (state.phase === "ACTION" && state.selectedCharId && ["MOVE", "PUSH"].includes(state.selectedActionType)) {
          let valid = false;
          let path = [];

          if (state.selectedActionType === "MOVE") {
            const actor = characterById(state.selectedCharId);
            path = actor
              ? (shortestMovementPath(actor, r, c, availableActionCount("MOVE")) || [])
              : [];
            valid = path.length > 0;
          } else {
            const pusher = characterById(state.selectedCharId);
            valid = !!pusher
              && Math.abs(pusher.r - r) + Math.abs(pusher.c - c) === 1
              && !!occupantPoussable(r, c);
          }

          const next = valid ? [r, c] : null;
          const pathChanged = JSON.stringify(state.smartHoverPath || []) !== JSON.stringify(path);
          if (!isSameCell(state.actionHoverCell, next) || pathChanged) {
            state.actionHoverCell = next;
            state.smartHoverPath = path;
            scheduleBoardRender();
            // Le panneau ACTIONS doit afficher le coût MOVE dès que la case
            // survolée change, comme pour le survol PUSH côté SMART_CHAR.
            renderHand();
          }
        }
      }

      function onCellLeave(event) {
        if (!state) return;
        const r = Number(event.currentTarget.dataset.r);
        const c = Number(event.currentTarget.dataset.c);

        if (state.phase === "SMART_CHAR" && isSameCell(state.actionHoverCell, [r, c])) {
          clearSmartHover();
          scheduleBoardRender();
          renderHand();
          return;
        }

        if (state.phase === "ACTION" && state.selectedActionType === "MAGIC" && isSameCell(state.magicHoverPivot, [r, c])) {
          state.magicHoverIslandId = null;
          state.magicHoverPivot = null;
          state.magicHoverPreviewCells = null;
          state.magicHoverPreviewValid = false;
          scheduleBoardRender();
          if (kaykit3D) {
            kaykit3D.lastStateSignature = "";
            scheduleKayKitSync();
          }
          return;
        }

        if (state.phase === "ACTION" && state.actionHoverCell && isSameCell(state.actionHoverCell, [r, c])) {
          state.actionHoverCell = null;
          if (state.selectedActionType === "MOVE") state.smartHoverPath = [];
          scheduleBoardRender();
          if (state.selectedActionType === "MOVE") renderHand();
        }
      }

      function clearPlacementPreview(clearAnchor = false) {
        els.board.querySelectorAll(".cell").forEach(cell => {
          cell.classList.remove("preview-valid", "preview-invalid");
        });
        if (clearAnchor) state.hoverAnchor = null;
        scheduleKayKitSync();
      }

      function updatePlacementPreview(anchorR, anchorC) {
        const valid = isValidPlacement(anchorR, anchorC);
        const preview = new Set(previewAbsoluteCells(anchorR, anchorC).map(([r, c]) => key(r, c)));

        els.board.querySelectorAll(".cell").forEach(cell => {
          cell.classList.remove("preview-valid", "preview-invalid");
          const r = Number(cell.dataset.r);
          const c = Number(cell.dataset.c);
          if (preview.has(key(r, c))) {
            cell.classList.add(valid ? "preview-valid" : "preview-invalid");
          }
        });
        scheduleKayKitSync();
      }


      function isCenterCrownCell(cell) {
        return Array.isArray(cell) && cell[0] === CENTER.r && cell[1] === CENTER.c;
      }

      function beginCrownRecovery(claimers, options = {}) {
        const validClaimers = (claimers || [])
          .filter(Boolean)
          .filter(claimer => !characterCarriesCrown(claimer.id));
        const {
          crownCell = null,
          stealTargetId = null,
          artifactId = null,
          emptyMessage = "Aucun de vos gardiens n’est adjacent à la couronne.",
          singleMessage = null,
          multipleMessage = "Choisissez le gardien adjacent qui récupère la couronne."
        } = options;

        if (isCenterCrownCell(crownCell) && state.centerCrownTakenThisTurn) {
          refuserAction("Une seule couronne peut être récupérée sur la case centrale pendant ce tour.");
          return false;
        }

        if (!validClaimers.length) {
          showToast(emptyMessage);
          return false;
        }

        if (validClaimers.length === 1) {
          const claimer = validClaimers[0];
          saveUndoSnapshot();
          const artifact = artifactById(artifactId)
            || (stealTargetId ? artifactCarriedBy(stealTargetId) : crownCell ? looseArtifactAt(crownCell[0], crownCell[1]) : null);
          if (!artifact || !giveArtifactToCharacter(artifact, claimer)) {
            discardLastUndoSnapshot();
            showToast("Ce gardien porte déjà une couronne.");
            return false;
          }
          reglesNoter({ type: stealTargetId ? "VOL" : "RAMASSAGE", charId: claimer.id, artifactId: artifact.id });
          if (isCenterCrownCell(crownCell)) state.centerCrownTakenThisTurn = true;
          state.crownPickupCell = null;
          state.crownStealTargetId = null;
          state.selectedCharId = claimer.id;
          state.selectedIslandId = null;
          state.reachable = new Set();
          state.phase = "ACTION_SELECT";
          renderAll();
          animateCellPulse(claimer.r, claimer.c, "crown-burst");
          playSfx("crownTake");   // Ramassage, pas un point marqué.
          showToast(singleMessage || `${currentPlayer().name} récupère la couronne !`);
          return true;
        }

        state.crownStealTargetId = stealTargetId;
        state.crownPickupArtifactId = artifactId;
        state.crownPickupCell = crownCell;
        state.selectedCharId = null;
        state.selectedIslandId = null;
        state.reachable = new Set(validClaimers.map(claimer => key(claimer.r, claimer.c)));
        state.phase = "PICKUP_CROWN";
        renderAll();
        showToast(multipleMessage);
        return true;
      }

      /* UNE COURONNE OFFRE-T-ELLE VRAIMENT QUELQUE CHOSE, ICI ET MAINTENANT ?

         onCellClick, juste en dessous, porte les regles : une couronne au sol
         se ramasse s'il existe un gardien allie orthogonalement adjacent ; une
         couronne portee par l'adversaire se reprend a la meme condition ; celle
         que porte un allie se transmet a un voisin libre ou se pose sur une case
         libre adjacente. Faute de quoi le clic ne produit qu'un message.

         Ce predicat lit les MEMES conditions, sans rien executer. Il existe
         parce qu'une manette doit savoir AVANT de proposer : la touche COURONNE
         ouvrait un choix entre deux couronnes meme quand l'une d'elles etait
         hors de portee de tout gardien, et demander de choisir entre une action
         et rien n'est pas un choix. Toute evolution des branches couronne de
         onCellClick doit se refleter ici. */
      function crownInteractionAvailable(r, c) {
        if (!state) return false;
        /* Pendant les phases qui PORTENT sur la couronne, le moteur publie
           lui-meme les cases offertes : on ne redecide rien. */
        if (state.phase === "PICKUP_CROWN" || state.phase === "DROP_TREASURE") {
          return !!els.board?.querySelector(`.cell[data-r="${r}"][data-c="${c}"].crown-claimable`);
        }
        if (state.phase !== "ACTION_SELECT") return false;

        const alliesAdjacents = () => orthogonalNeighbors(r, c)
          .map(([nr, nc]) => characterAt(nr, nc))
          .filter(voisin => voisin && voisin.player === state.currentPlayer);

        if (looseArtifactAt(r, c)) return alliesAdjacents().length > 0;

        const char = characterAt(r, c);
        if (!char || !artifactCarriedBy(char.id)) return false;

        // Porteur adverse : la reprise demande un allie au contact.
        if (char.player !== state.currentPlayer) return alliesAdjacents().length > 0;

        // Porteur allie : transmettre a un voisin libre, ou poser a cote.
        const receveurs = alliesAdjacents()
          .filter(allie => allie.id !== char.id && !characterCarriesCrown(allie.id));
        if (receveurs.length) return true;
        return orthogonalNeighbors(r, c).some(([nr, nc]) =>
          isLand(nr, nc) && !characterAt(nr, nc) && !looseArtifactAt(nr, nc));
      }

      function onCellClick(event) {
        if (!state || state.winner !== null || state.inputLocked || !canLocalPlayerAct()) return;
        const r = Number(event.currentTarget.dataset.r);
        const c = Number(event.currentTarget.dataset.c);
        const clickedScoreOption = !!event.target.closest?.(".crown-score-option");
        const clickedCrownNode = event.target.closest?.(".carrier-crown,.artifact");
        const clickedCrownBadge = !!event.target.closest?.(".carrier-crown");
        const clickedArtifactId = clickedCrownNode?.dataset?.artifactId || null;

        if (state.pendingDirectMoveTarget) {
          const target = state.pendingDirectMoveTarget;
          const clicked = characterAt(r, c);
          if (clicked && target.candidateIds.includes(clicked.id)) {
            const range = movementRange(clicked, availableActionCount("MOVE"));
            state.pendingDirectMoveTarget = null;
            state.phase = "ACTION";
            state.selectedActionType = "MOVE";
            state.selectedActionCount = target.cost;
            state.selectedCharId = clicked.id;
            state.selectedIslandId = null;
            state.reachable = range;
            performMoveToCell(clicked, target.r, target.c, range);
            return;
          }
          state.pendingDirectMoveTarget = null;
        }

        if (clickedScoreOption) {
          const scoringChar = characterAt(r, c);
          validateCrownPoint(scoringChar);
          return;
        }

        if (state.phase === "PLACE_ISLAND") {
          state.hoverAnchor = [r, c];
          if (!state.draft && !peutPayerIle(currentPlayer())) {
            refuserAction(`Il faut ${COUT_ILE_PAYANTE} cartes pour poser une île.`);
            return;
          }
          if (isValidPlacement(r, c)) {
            /* La pose d'île n'entrait pas dans l'historique : on pouvait annuler
               un déplacement ou une poussée, mais pas le geste qui ouvre le tour.
               L'annulation s'arrêtait donc au milieu du tour au lieu d'en
               atteindre le début. L'instantané est pris AVANT la pose, comme
               pour toute autre action. */
            saveUndoSnapshot();
            placeIsland(r, c);
          } else {
            updatePlacementPreview(r, c);
            refuserAction("Cette forme ne tient pas ici.");
          }
          return;
        }

        if (invocationPortailEnCours()) {
          invoquerSurCase(r, c);
          return;
        }

        if (state.phase === "PLACE_SPAWN") {
          /* Pendant la mise en place personnalisée, le gardien ne naît pas sur
             l'île qu'on vient de poser : le joueur le place librement sur
             n'importe laquelle de ses îles ou sur son village. */
          if (state.draft) {
            draftPlaceGuardian(r, c);
            return;
          }

          if (!canCreateGuardian(state.currentPlayer)) {
            state.phase = "ACTION_SELECT";
            state.pendingSpawnIslandId = null;
            renderAll();
            refuserAction(`Limite atteinte : ${MAX_GUARDIANS_PER_PLAYER} gardiens maximum.`);
            return;
          }

          const island = state.islands.find(is => is.id === state.pendingSpawnIslandId);
          if (island && island.cells.some(([ir, ic]) => ir === r && ic === c) && !characterAt(r, c)) {
            // Même raison que la pose ci-dessus : sans cet instantané,
            // l'invocation était un point de non-retour au milieu du tour.
            saveUndoSnapshot();
            const char = {
              id: `char-${state.nextCharId++}`,
              player: state.currentPlayer,
              r, c
            };
            state.characters.push(char);
            reglesNoterApparition(r, c);
            resolveArtifactForCharacter(char);
            state.phase = "ACTION_SELECT";
            state.selectedIslandShape = null;
            state.placementCells = null;
            state.placementOriginIndex = 0;
            state.hoverAnchor = null;
            state.pendingSpawnIslandId = null;
            state.selectedCharId = char.id;
            state.selectedIslandId = null;
            clearMagicPreview();
            resetKayKitPointerFeedback();
            renderAll();
            animateCellPulse(r, c, "spawn-arrival");
            playSfx("spawn");
            showToast("Gardien invoqué.");
          } else {
            showToast("Choisissez une case libre de l’île.");
          }
          return;
        }

        if (state.phase === "DROP_TREASURE") {
          const owner = characterById(state.treasureDropFromId);
          const clickedAlly = characterAt(r, c);
          const transferTargets = new Set(state.crownTransferTargetIds || []);

          if (owner && state.reachable.has(key(r, c))) {
            saveUndoSnapshot();
            const artifact = artifactById(state.treasureDropArtifactId) || artifactCarriedBy(owner.id);

            if (!artifact) {
              discardLastUndoSnapshot();
              showToast("Aucune couronne à transmettre ou à poser.");
              return;
            }

            if (
              clickedAlly
              && clickedAlly.player === state.currentPlayer
              && transferTargets.has(clickedAlly.id)
              && !characterCarriesCrown(clickedAlly.id)
            ) {
              if (!giveArtifactToCharacter(artifact, clickedAlly)) {
                discardLastUndoSnapshot();
                showToast("Ce gardien porte déjà une couronne.");
                return;
              }
              reglesNoter({ type: "TRANSMISSION", deId: owner.id, versId: clickedAlly.id });

              if (kaykit3D) {
                kaykit3D.characterFacing.set(String(owner.id), kaykitFacingRotation(owner.r, owner.c, clickedAlly.r, clickedAlly.c));
                kaykit3D.characterFacing.set(String(clickedAlly.id), kaykitFacingRotation(clickedAlly.r, clickedAlly.c, owner.r, owner.c));
              }
              state.treasureDropFromId = null;
              state.treasureDropArtifactId = null;
              state.crownTransferTargetIds = [];
              state.selectedCharId = clickedAlly.id;
              state.reachable = new Set();
              state.phase = "ACTION_SELECT";
              renderAll();
              animateCellPulse(clickedAlly.r, clickedAlly.c, "crown-burst");
              playSfx("crownTake");   // L'allié reçoit la couronne : c'est une prise.
              showToast(`${currentPlayer().name} transmet gratuitement la couronne.`);
              return;
            }

            if (clickedAlly) {
              discardLastUndoSnapshot();
              showToast("Choisissez l’allié indiqué ou une case libre adjacente.");
              return;
            }

            if (reglesRefuserAuJoueur({ type: "DEPOT", charId: owner.id, r, c })
              || !applyFreeDropCore(owner.id, r, c)) {
              discardLastUndoSnapshot();
              return;
            }
            reglesNoter({ type: "DEPOT", charId: owner.id, r, c });
            state.treasureDropFromId = null;
            state.treasureDropArtifactId = null;
            state.crownTransferTargetIds = [];
            state.selectedCharId = owner.id;
            state.reachable = new Set();
            state.phase = "ACTION_SELECT";
            renderAll();
            animateCellPulse(r, c, "crown-burst");
            playSfx("crownDrop");   // Pose au sol.
            showToast("Couronne posée gratuitement.");
          } else {
            showToast("Choisissez un allié adjacent ou une case libre adjacente.");
          }
          return;
        }

        if (state.phase === "PICKUP_CROWN") {
          const pickedChar = characterAt(r, c);
          if (pickedChar && pickedChar.player === state.currentPlayer && state.reachable.has(key(r, c))) {
            saveUndoSnapshot();
            const stolenFrom = characterById(state.crownStealTargetId);
            const artifact = artifactById(state.crownPickupArtifactId)
              || (stolenFrom ? artifactCarriedBy(stolenFrom.id) : state.crownPickupCell ? looseArtifactAt(state.crownPickupCell[0], state.crownPickupCell[1]) : null);
            if (!artifact || !giveArtifactToCharacter(artifact, pickedChar)) {
              discardLastUndoSnapshot();
              showToast("Ce gardien porte déjà une couronne.");
              return;
            }
            reglesNoter({ type: stolenFrom ? "VOL" : "RAMASSAGE", charId: pickedChar.id, artifactId: artifact.id });
            if (isCenterCrownCell(state.crownPickupCell)) state.centerCrownTakenThisTurn = true;
            state.crownPickupCell = null;
            state.crownStealTargetId = null;
            state.crownPickupArtifactId = null;
            state.selectedCharId = pickedChar.id;
            state.selectedIslandId = null;
            state.reachable = new Set();
            state.phase = "ACTION_SELECT";
            renderAll();
            animateCellPulse(pickedChar.r, pickedChar.c, "crown-burst");
            playSfx("crownTake");   // Ramassage, éventuellement volé à l'adversaire.
            /* La couronne change de mains : c'est l'information la plus lourde
               de la partie après une chute, elle mérite le cadre.

               Un VOL à l'adversaire est un retournement, pas un ramassage : il
               passe en gros plan et tient plus longtemps. Un ramassage ordinaire
               garde le cadrage lisible — on veut voir d'où vient la menace, pas
               seulement celui qui vient de se servir. Pas de bandes noires ici :
               contrairement à une chute, la partie continue pendant ce plan. */
            kaykitFollowCell(pickedChar.r, pickedChar.c, stolenFrom
              ? { duration: 760, zoomBoost: 1.1, cinematique: true, priorite: 2, maintien: 950 }
              : { duration: 640, priorite: 1, maintien: 600 });
            showToast(stolenFrom ? `${currentPlayer().name} récupère la couronne à l’adversaire !` : "Couronne récupérée.");
          } else {
            showToast("Choisissez un de vos gardiens adjacents.");
          }
          return;
        }

        if (state.phase === "SMART_CHAR") {
          handleSmartCharacterClick(r, c, { badgeCouronne: clickedCrownBadge });
          return;
        }

        if (state.phase === "ACTION") {
          const action = state.selectedActionType;
          if (action === "MOVE") handleMoveClick(r, c);
          else if (action === "PUSH" && state.pushOptions?.length) {
            /* CLIQUER LA DESTINATION EXÉCUTE LA POUSSÉE.

               Les destinations n'existaient que comme marqueurs 3D : hors de
               la scène — plateau DOM ou vue 2D — la poussée unifiée se
               choisissait sans jamais pouvoir se conclure. On réutilise le
               MÊME exécuteur que la 3D, sans recalculer quoi que ce soit ;
               seule la façon de désigner l'option change. À force égale, la
               moins chère, comme le fait déjà le HUD. */
            /* Une chute n'a PAS de case d'arrivée : `r`/`c` valent null, la
               victime quitte le plateau. La 3D pose son ☠ dans le vide ; sur
               une grille, la case qui suit la dernière terre dans le sens de
               la poussée est le seul repère cliquable. Sans elle, aucune
               poussée mortelle n'était sélectionnable hors 3D. */
            const caseOption = option => option.fell
              ? [option.lastLandR + option.dr, option.lastLandC + option.dc]
              : [option.r, option.c];
            const surDestination = state.pushOptions
              .filter(option => {
                const [orr, occ] = caseOption(option);
                return orr === r && occ === c;
              })
              .sort((a, b) => a.force - b.force)[0];
            if (surDestination) {
              executeUnifiedPushOption(surDestination.id);
              return;
            }

            const target = characterAt(r, c) || looseArtifactAt(r, c) || poussableDuModeAt(r, c);
            if (!target) return;
            const options = collectUnifiedPushOptions({
              pusherId: state.selectedCharId || null,
              targetId: target.id
            });
            if (!options.length) {
              showToast("Aucune poussée légale vers cette cible.");
              return;
            }
            state.pushOptions = options;
            state.pushTargetId = target.id;
            state.pushHoverOptionId = null;
            renderAll();
            scheduleKayKitSync();
          }
          else if (action === "PUSH") handlePushClick(r, c);
          else if (action === "MAGIC") handleMagicClick(r, c);
          return;
        }

        const char = characterAt(r, c);
        const island = islandAt(r, c);

        if (state.phase === "ACTION_SELECT" && looseArtifactAt(r, c)) {
          const clickedLooseArtifact = artifactById(clickedArtifactId) || looseArtifactAt(r, c);
          const claimers = orthogonalNeighbors(r, c)
            .map(([nr, nc]) => characterAt(nr, nc))
            .filter(adjacentChar => adjacentChar && adjacentChar.player === state.currentPlayer);

          beginCrownRecovery(claimers, {
            crownCell: [r, c],
            stealTargetId: null,
            artifactId: clickedLooseArtifact?.id || null,
            emptyMessage: "Aucun de vos gardiens n’est adjacent à la couronne.",
            singleMessage: `${currentPlayer().name} récupère automatiquement la couronne !`,
            multipleMessage: "Plusieurs gardiens sont adjacents : choisissez celui qui récupère la couronne."
          });
          return;
        }


        if (
          state.phase === "ACTION_SELECT"
          && char
          && char.player === state.currentPlayer
          && !clickedCrownBadge
          && canValidateCrownPoint(char)
        ) {
          validateCrownPoint(char);
          return;
        }

        if (
          state.phase === "ACTION_SELECT"
          && clickedCrownBadge
          && char
          && char.player !== state.currentPlayer
          && !!artifactCarriedBy(char.id)
        ) {
          const claimers = orthogonalNeighbors(r, c)
            .map(([nr, nc]) => characterAt(nr, nc))
            .filter(adjacentChar => adjacentChar && adjacentChar.player === state.currentPlayer);

          const opponentArtifact = artifactById(clickedArtifactId) || artifactCarriedBy(char.id);
          beginCrownRecovery(claimers, {
            crownCell: [r, c],
            stealTargetId: char.id,
            artifactId: opponentArtifact?.id || null,
            emptyMessage: "Placez un de vos gardiens à côté du porteur adverse pour récupérer la couronne.",
            singleMessage: `${currentPlayer().name} récupère automatiquement la couronne adverse !`,
            multipleMessage: "Plusieurs gardiens sont adjacents : choisissez celui qui récupère la couronne adverse."
          });
          return;
        }

        if (
          state.phase === "ACTION_SELECT"
          && clickedCrownBadge
          && char
          && char.player === state.currentPlayer
          && !!artifactCarriedBy(char.id)
        ) {
          const carriedArtifact = artifactById(clickedArtifactId) || artifactCarriedBy(char.id);

          const adjacentAllies = orthogonalNeighbors(r, c)
            .map(([nr, nc]) => characterAt(nr, nc))
            .filter(ally =>
              ally
              && ally.player === state.currentPlayer
              && ally.id !== char.id
              && !characterCarriesCrown(ally.id)
            );

          const dropCells = orthogonalNeighbors(r, c).filter(([nr, nc]) =>
            isLand(nr, nc)
            && !characterAt(nr, nc)
            && !looseArtifactAt(nr, nc)
          );

          const choiceCells = [
            ...dropCells,
            ...adjacentAllies.map(ally => [ally.r, ally.c])
          ];

          if (!choiceCells.length) {
            showToast("Aucune case libre et aucun allié adjacent ne peuvent recevoir la couronne.");
            return;
          }

          state.treasureDropArtifactId = carriedArtifact?.id || null;
          state.crownTransferTargetIds = adjacentAllies.map(ally => ally.id);
          state.selectedCharId = char.id;
          state.selectedIslandId = null;
          state.treasureDropFromId = char.id;
          state.reachable = new Set(choiceCells.map(([nr, nc]) => key(nr, nc)));
          state.phase = "DROP_TREASURE";
          renderAll();

          if (adjacentAllies.length && dropCells.length) {
            showToast("Choisissez : un allié adjacent ou une case libre pour poser la couronne.");
          } else if (adjacentAllies.length) {
            showToast("Choisissez l’allié adjacent qui reçoit la couronne.");
          } else {
            showToast("Choisissez une case adjacente libre pour poser la couronne.");
          }
          return;
        }

        if (
          state.phase === "ACTION_SELECT"
          && char
          && char.player !== state.currentPlayer
          && beginPushAgainstTarget(char)
        ) {
          return;
        }

        if (state.phase === "ACTION_SELECT" && char && char.player === state.currentPlayer) {
          beginSmartCharacterAction(char);
          return;
        }

        /* Le filtre était resté sur isSanctuary alors que le prédicat, lui,
           avait été élargi aux cases de validation d'un village et aux cases
           marquées d'une énigme : la fonction acceptait ces cases, mais on ne
           l'appelait jamais pour elles. Cliquer le château ne faisait donc
           rien — et la branche suivante n'aidait pas, car une case de village
           n'est PAS couverte par une île. */
        if (
          state.phase === "ACTION_SELECT"
          && accepteDeplacementDirect(r, c)
          && tryDirectSanctuaryMove(r, c)
        ) {
          return;
        }

        // Cliquer une case libre d'île déplace directement le gardien le plus
        // proche capable de l'atteindre — la magie ne se déclenche plus
        // implicitement ici, seulement via sa propre carte d'action (menant à
        // handleMagicClick plus haut).
        if (state.phase === "ACTION_SELECT" && island && !char) {
          const nearest = nearestMoverForCell(r, c);
          if (!nearest) {
            refuserAction("Aucun de vos gardiens ne peut atteindre cette case.");
            return;
          }
          state.phase = "ACTION";
          state.selectedActionType = "MOVE";
          state.selectedActionCount = availableActionCount("MOVE");
          state.selectedCharId = nearest.char.id;
          state.selectedIslandId = null;
          state.reachable = movementRange(nearest.char, availableActionCount("MOVE"));
          handleMoveClick(r, c);
          return;
        }

        if (char) {
          state.selectedCharId = char.id;
          state.selectedIslandId = null;
        } else if (island) {
          state.selectedIslandId = island.id;
          state.selectedCharId = null;
        } else {
          state.selectedCharId = null;
          state.selectedIslandId = null;
        }
        renderAll();
      }

      function placeIsland(anchorR, anchorC) {
        /* Îles payantes (mode personnalisé) : 2 cartes, prélevées avant la
           pose. La mise en place, elle, ne coûte rien. */
        const absCells = previewAbsoluteCells(anchorR, anchorC);
        // Hors mise en place, le moteur de règles a le dernier mot (regles.js).
        if (!state.draft && reglesRefuserAuJoueur({
          type: "POSE", shapeKey: state.selectedIslandShape, cells: absCells, owner: state.currentPlayer
        })) return;
        const paiement = state.draft ? [] : payerIle(currentPlayer());
        if (!paiement) return;
        const islandId = state.nextIslandId++;
        const island = {
          id: islandId,
          owner: state.currentPlayer,
          shapeKey: state.selectedIslandShape,
          anchor: { r: anchorR, c: anchorC },
          relCells: cloneCells(state.placementCells),
          cells: absCells,
          visualVariant: chooseIslandVisualVariant(absCells, islandId, state.islands)
        };
        /* Mise en place personnalisée : les îles de formation sont marquées
           fromSetup, comme celles du duel symétrique, pour ne pas être
           décomptées des stocks de pose de la partie (voir
           islandCountForOwner). Le tour du draft passe au joueur suivant au
           lieu d'enchaîner sur l'invocation obligatoire. */
        if (state.draft) island.fromSetup = true;

        state.islands.push(island);
        // L'île se matérialise : elle descend depuis quelques centimètres
        // au-dessus de sa position finale au lieu d'apparaître d'un coup.
        playIslandDrop(island.id);

        /* Une île qui apparaît change la carte : la caméra assistée y va, pour
           les deux joueurs. La zone morte empêche que ça bouge quand on pose au
           milieu de ce qu'on regarde déjà. Le centre de l'île, pas son ancre —
           l'ancre peut être un coin de la forme. */
        if (absCells.length) {
          const lignes = absCells.map(([cr]) => cr);
          const colonnes = absCells.map(([, cc]) => cc);
          kaykitFollowCell(
            (Math.min(...lignes) + Math.max(...lignes)) / 2,
            (Math.min(...colonnes) + Math.max(...colonnes)) / 2,
            { duration: 700, priorite: 1, maintien: 500 }
          );
        }

        if (state.draft) {
          state.draft.placedIslands[island.owner]++;
          refleterPoseDraft("island", island);
          state.selectedIslandShape = null;
          state.placementCells = null;
          state.placementOriginIndex = 0;
          state.hoverAnchor = null;
          resetKayKitPointerFeedback();
          animateIslandArrival(island);
          playSfx("island");
          advanceDraft();
          return;
        }

        state.islandPlacedThisTurn = !puzzlePoseEncoreOuverte();
        reglesNoter({
          type: "POSE", shapeKey: island.shapeKey, cells: island.cells, owner: island.owner,
          relCells: island.relCells, anchor: island.anchor
        });
        if (paiement.length) {
          showToast(`Île posée : ${paiement.map(type => ACTIONS[type].name).join(" et ")} payés.`);
        }

        // Armée du terrain (portails.js) : la pose ne fait naître personne.
        if (canCreateGuardian(state.currentPlayer) && poseFaitNaitreGardien(state.currentPlayer)) {
          state.phase = "PLACE_SPAWN";
          state.pendingSpawnIslandId = island.id;
        } else {
          state.phase = "ACTION_SELECT";
          state.pendingSpawnIslandId = null;
        }
        state.selectedIslandShape = null;
        state.placementCells = null;
        state.placementOriginIndex = 0;
        state.hoverAnchor = null;
        state.selectedCharId = null;
        clearMagicPreview();
        state.selectedIslandId = island.id;
        resetKayKitPointerFeedback();
        renderAll();
        animateIslandArrival(island);
        playSfx("island");

        // Le contexte de tour affiche déjà "Invocation obligatoire · Placer le
        // gardien" : un toast ici ne ferait que répéter la même instruction.
        if (!canCreateGuardian(state.currentPlayer) && !state.puzzle && poseFaitNaitreGardien(state.currentPlayer)) {
          showToast(`Île posée. Limite atteinte : ${MAX_GUARDIANS_PER_PLAYER} gardiens maximum.`);
        }
      }

      function actionUnavailableReason(type) {
        const available = availableActionCount(type);
        if (available <= 0) return `Aucune action ${ACTIONS[type].name.toLowerCase()} disponible.`;
        if (type === "MOVE") {
          const movable = state.characters.some(char => {
            if (char.player !== state.currentPlayer) return false;
            return orthogonalNeighbors(char.r, char.c).some(([r, c]) => isLand(r, c) && !characterAt(r, c));
          });
          if (!movable) return "Aucune destination libre autour de vos gardiens.";
        }
        if (type === "PUSH") {
          const target = state.characters.some(char => {
            if (char.player !== state.currentPlayer) return false;
            return orthogonalNeighbors(char.r, char.c).some(([r, c]) => {
              // occupantPoussable : gardiens, couronnes au sol et pièces du mode (œufs).
              const other = characterAt(r, c);
              return !!(other ? other.id !== char.id : occupantPoussable(r, c));
            });
          });
          // Murs étoilés (murs.js) : un mur que touche un de mes gardiens.
          const mur = !target && mursActifs() && state.characters.some(char =>
            char.player === state.currentPlayer && mursDe().some(m => sensPousseeMur(m, char.r, char.c)));
          if (!target && !mur) return "Aucun adversaire ou objet adjacent à pousser.";
        }
        if (type === "MAGIC" && !(state.islands || []).length) return "Aucune île compatible avec la magie.";
        return "";
      }

      function renderHand() {
        els.hand.innerHTML = "";
        // Le panneau doit changer d'allure dès qu'un gardien est sélectionné,
        // pas seulement quand une action classique est activée : bandeau de
        // contexte + boutons MOVE/PUSH mis en avant (même style que "active").
        const smartSelected = state.phase === "SMART_CHAR" && !!state.selectedCharId;
        if (smartSelected) {
          const badge = document.createElement("div");
          badge.className = "v60-context-options smart-char-badge";
          badge.innerHTML = "<span>🛡️ GARDIEN SÉLECTIONNÉ</span>";
          els.hand.appendChild(badge);
        }
        const bar = document.createElement("div");
        bar.className = "v60-action-bar";
        ["MOVE", "PUSH", "MAGIC"].forEach(type => {
          const action = ACTIONS[type];
          const remaining = availableActionCount(type);
          const active = state.phase === "ACTION" && state.selectedActionType === type;
          const smartReady = smartSelected && (type === "MOVE" || type === "PUSH");
          const reason = actionUnavailableReason(type);
          const disabled = remaining <= 0 || !!reason;
          const button = document.createElement("button");
          button.type = "button";
          button.className = `v60-action-btn action-${type.toLowerCase()}${(active || smartReady) ? " active" : ""}${disabled ? " disabled" : ""}`;
          button.dataset.type = type;
          button.setAttribute("aria-pressed", active ? "true" : "false");
          button.setAttribute("aria-disabled", disabled ? "true" : "false");
          button.title = disabled ? reason : `${action.name} ×${remaining}`;
          const status = disabled ? reason : (active ? "Sélectionnée" : (smartReady ? `${remaining} disponible${remaining > 1 ? "s" : ""}` : "Disponible"));
          button.innerHTML = `<span class="v60-action-icon">${action.icon}</span><strong>${action.name}</strong><b>×${remaining}</b><small>${status}</small>`;
          if (!disabled) button.addEventListener("click", () => type === "PUSH" ? beginUnifiedPushFromHud() : selectActionBatch(type, 1));
          else button.addEventListener("click", () => showToast(reason));
          bar.appendChild(button);
        });
        els.hand.appendChild(bar);

        // Coût lu au survol d'une destination MOVE (chemin déjà calculé par
        // shortestMovementPath, cost/steps déjà accrochés dessus) : que ce
        // survol vienne du bouton MOVE classique ou du clic direct SMART_CHAR,
        // le panneau doit dire ce que ce clic coûterait avant qu'il n'ait lieu.
        const classicMoveActive = state.phase === "ACTION" && state.selectedActionType === "MOVE";
        const smartMoveHovered = state.phase === "SMART_CHAR" && state.smartHoverType === "MOVE";
        if ((classicMoveActive || smartMoveHovered) && state.actionHoverCell) {
          const path = state.smartHoverPath || [];
          const cost = path.cost ?? path.length;
          if (cost > 0) {
            const remaining = Math.max(0, availableActionCount("MOVE") - cost);
            const contextual = document.createElement("div");
            contextual.className = "v60-context-options move-options";
            contextual.innerHTML = `<span>🥾 Déplacement</span><b>Coût : ${cost}</b><small>Restera : ${remaining}</small>`;
            els.hand.appendChild(contextual);
          }
        }

        const classicPushActive = state.phase === "ACTION" && state.selectedActionType === "PUSH";
        const smartPushHovered = state.phase === "SMART_CHAR" && state.smartHoverType === "PUSH";
        if ((classicPushActive || smartPushHovered) && !state.pushOptions?.length) {
          const max = Math.max(1, availableActionCount("PUSH"));
          // Même contrôle pour les deux chemins (bouton PUSH classique et clic
          // direct sur un gardien) : seule la source du minimum change. En
          // SMART_CHAR, getPushHoverPreview() reste l'unique simulation.
          let force = null, min = 1, extra = "";
          if (smartPushHovered) {
            const preview = getPushHoverPreview();
            if (preview) {
              min = Math.max(1, preview.requiredForce || 1);
              force = Math.max(min, Math.min(max, preview.force || min));
              const [targetR, targetC] = preview.target;
              const distance = (!preview.fell && preview.destination)
                ? Math.abs(preview.destination[0] - targetR) + Math.abs(preview.destination[1] - targetC)
                : null;
              extra = `<small>Minimum : ${min}</small>` + (
                preview.fell
                  ? `<small>Chute hors du plateau</small>`
                  : distance ? `<small>Destination : ${distance} case${distance > 1 ? "s" : ""}</small>` : ""
              );
            }
          } else {
            force = Math.max(1, Math.min(state.pushForceChoice || 1, max));
            extra = "<small>Sélectionnez ensuite la cible adjacente.</small>";
          }
          if (force !== null) {
            const contextual = document.createElement("div");
            contextual.className = "v60-context-options";
            contextual.innerHTML = `<span>💥 Poussée</span><button type="button" data-force-minus>−</button><b>${force}</b><button type="button" data-force-plus>+</button>${extra}`;
            contextual.querySelector('[data-force-minus]').disabled = force <= min;
            contextual.querySelector('[data-force-plus]').disabled = force >= max;
            contextual.querySelector('[data-force-minus]').onclick = () => {
              if (smartPushHovered) {
                state.smartPushForce = Math.max(min, force - 1);
                refreshKayKitHoverPreviews();
                scheduleBoardRender();
                renderHand();
              } else { setPushForceChoice(force - 1, { notify: true }); renderHand(); }
            };
            contextual.querySelector('[data-force-plus]').onclick = () => {
              if (smartPushHovered) {
                state.smartPushForce = Math.min(max, force + 1);
                refreshKayKitHoverPreviews();
                scheduleBoardRender();
                renderHand();
              } else { setPushForceChoice(force + 1, { notify: true }); renderHand(); }
            };
            els.hand.appendChild(contextual);
          }
        }
        if (state.phase === "ACTION" && state.selectedActionType === "MAGIC" && state.selectedIslandId) {
          const contextual = document.createElement("div");
          contextual.className = "v60-context-options magic-options";
          contextual.innerHTML = '<span>Rotation disponible</span><small>Choisissez le pivot sur l’île, puis utilisez ↺ ou ↻. Chaque clic ajoute 90°.</small>';
          els.hand.appendChild(contextual);
        }
      }

      function showActionConsumption(type, spent, remaining) {
        if (ilyosSimulationActive) return;
        const feedback = document.getElementById("actionFeedback");
        const action = ACTIONS[type];
        if (!feedback || !action || spent < 1) return;
        feedback.innerHTML = `<strong>${action.icon} ${action.name}</strong><span>−${spent} · ${remaining} restante${remaining === 1 ? "" : "s"}</span>`;
        feedback.className = `action-feedback show feedback-${type.toLowerCase()}`;
        clearTimeout(showActionConsumption.timer);
        showActionConsumption.timer = setTimeout(() => {
          feedback.classList.remove("show");
        }, 2400);
      }


      function prepareActionSwitch() {
        if (!state) return false;

        if (state.inputLocked) {
          showToast("L’animation en cours doit d’abord se terminer.");
          return false;
        }

        /*
         * L'apparition du gardien après la pose d'une île reste obligatoire.
         * Toutes les autres sélections temporaires peuvent être abandonnées
         * instantanément en cliquant sur une nouvelle action.
         */
        // Portails : le choix d'une case d'invocation s'abandonne librement.
        if (invocationPortailEnCours()) quitterInvocationPortail({ rendre: false });
        if (state.phase === "PLACE_SPAWN") {
          showToast("Placez d’abord le nouveau gardien sur son île.");
          return false;
        }

        state.treasureDropFromId = null;
        state.treasureDropArtifactId = null;
        state.crownTransferTargetIds = [];
        state.crownPickupCell = null;
        state.crownStealTargetId = null;
        state.crownPickupArtifactId = null;

        state.selectedIslandShape = null;
        state.placementCells = null;
        state.placementOriginIndex = 0;
        state.hoverAnchor = null;

        state.selectedActionCardId = null;
        state.selectedActionType = null;
        state.selectedActionCount = 1;
        state.selectedCharId = null;
        state.selectedIslandId = null;

        state.magicHoverIslandId = null;
        state.magicHoverPivot = null;
        state.magicHoverPreviewCells = null;
        state.magicHoverPreviewValid = false;
        state.actionHoverCell = null;
        state.smartHoverType = null;
        state.smartHoverPath = [];
        clearUnifiedPushOptions();
        state.pendingDirectMoveTarget = null;

        clearMagicPreview();
        state.reachable = new Set();
        state.phase = "ACTION_SELECT";
        return true;
      }

      function selectActionBatch(type, count) {
        if (!canLocalPlayerAct()) return;

        if (type === "PUSH") {
          beginUnifiedPushFromHud();
          return;
        }

        if (state.phase === "ACTION" && state.selectedActionType === type) {
          cancelSelectedCard();
          // Le plateau/panneau montrent déjà que l'action n'est plus active ;
          // seule la magie (pas de retour visuel équivalent) garde un toast.
          if (type === "MAGIC") showToast(`${ACTIONS[type].name} quitté.`);
          return;
        }

        const available = availableActionCount(type);
        if (available === 0) {
          showToast(`Aucune action ${ACTIONS[type].name.toLowerCase()} disponible.`);
          return;
        }

        /*
         * Cliquer sur une nouvelle action annule seulement la sélection
         * inachevée précédente. Aucune carte n'est consommée.
         */
        if (!prepareActionSwitch()) return;

        state.selectedActionType = type;
        state.selectedActionCount =
          type === "MOVE"
            ? available
            : type === "MAGIC"
              ? 1
              : Math.max(1, Math.min(count, available));
        if (type === "PUSH") state.pushForceChoice = state.selectedActionCount;
        state.selectedActionCardId = null;
        state.phase = "ACTION";

        resetKayKitPointerFeedback();
        renderAll();
        playSfx("card");

        // Déplacement/Poussée : le panneau ACTIONS et le plateau (marqueurs,
        // aperçu au survol) montrent déjà tout ce que ce toast répétait.
        // La magie n'a pas d'équivalent visuel pour l'instant, elle garde le sien.
        if (type === "MAGIC") {
          showToast("Magie activée : une seule magie permet 90°, 180°, 270° ou 360°.");
        }
      }

      function useSelectedCard(countOverride = null) {
        if (!state.selectedActionType) return;

        const type = state.selectedActionType;
        const spent = consumeAvailableActions(
          type,
          countOverride ?? selectedBatchSize()
        );

        state.selectedActionCardId = null;
        state.selectedActionType = null;
        state.selectedActionCount = 1;
        state.selectedCharId = null;
        state.selectedIslandId = null;
        state.magicHoverIslandId = null;
        state.magicHoverPivot = null;
        state.magicHoverPreviewCells = null;
        state.magicHoverPreviewValid = false;
        state.actionHoverCell = null;
        state.smartHoverType = null;
        state.smartHoverPath = [];
        clearUnifiedPushOptions();
        state.pendingDirectMoveTarget = null;
        clearMagicPreview();
        state.reachable = new Set();
        state.phase = "ACTION_SELECT";
        resetKayKitPointerFeedback();
        renderAll();
        showActionConsumption(type, spent, availableActionCount(type));

        if (allCardsUsed()) {
          showToast("Toutes les actions disponibles ont été utilisées.");
        }
      }

      function allCardsUsed() {
        const player = currentPlayer();
        return player.hand.every(card => card.used)
          && ["MOVE", "PUSH", "MAGIC"].every(type => storedActionCount(type, player) === 0);
      }

      function clearUnifiedPushOptions() {
        if (!state) return;
        state.pushOptions = [];
        state.pushHoverOptionId = null;
        state.pushTargetId = null;
      }

      function pushOptionKey(option) {
        return [
          option.pusherId,
          option.targetType || "character",
          option.targetId,
          option.dr,
          option.dc,
          option.force,
          option.fell ? "fall" : `${option.r},${option.c}`
        ].join(":");
      }

      function computePushOptionsForTarget(target, targetType = "character") {
        if (!state || !target || availableActionCount("PUSH") < 1) return [];
        // Couronne ou pièce d'un mode (œuf) : jamais de chute à montrer.
        const targetsCrown = targetType !== "character";

        const pushers = orthogonalNeighbors(target.r, target.c)
          .map(([r, c]) => characterAt(r, c))
          .filter(char =>
            char
            && char.player === state.currentPlayer
            && (targetsCrown || char.id !== target.id)
            && !gardienLanceCeTour(char)
          );
        const maxForce = availableActionCount("PUSH");
        const options = [];

        pushers.forEach(pusher => {
          const dr = target.r - pusher.r;
          const dc = target.c - pusher.c;
          for (let force = 1; force <= maxForce; force++) {
            const preview = getPushHoverPreview({ pusher, target, force });
            if (!preview) continue;
            const lead = preview.impacts?.[0];
            if (targetsCrown && !lead?.to) continue;
            options.push({
              pusherId: pusher.id,
              targetType,
              targetId: target.id,
              dr,
              dc,
              force,
              r: lead?.to?.[0] ?? null,
              c: lead?.to?.[1] ?? null,
              fell: !!lead?.fell,
              lastLandR: lead?.lastLand?.[0] ?? target.r,
              lastLandC: lead?.lastLand?.[1] ?? target.c,
              preview
            });
          }
        });

        return options;
      }

      function collectUnifiedPushOptions({
        pusherId = null,
        targetId = null
      } = {}) {
        if (!state || availableActionCount("PUSH") < 1) return [];

        const options = [];
        state.characters.forEach(target => {
          if (targetId != null && String(target.id) !== String(targetId)) return;
          computePushOptionsForTarget(target, "character").forEach(option => {
            if (pusherId != null && String(option.pusherId) !== String(pusherId)) return;
            const normalized = { ...option, id: pushOptionKey(option) };
            options.push(normalized);
          });
        });
        activeArtifacts()
          .filter(artifact => artifact.carrierId === null)
          .forEach(target => {
            if (targetId != null && String(target.id) !== String(targetId)) return;
            computePushOptionsForTarget(target, "crown").forEach(option => {
              if (pusherId != null && String(option.pusherId) !== String(pusherId)) return;
              const normalized = { ...option, id: pushOptionKey(option) };
              options.push(normalized);
            });
          });
        poussablesDuMode().forEach(target => {
          if (targetId != null && String(target.id) !== String(targetId)) return;
          computePushOptionsForTarget(target, target.kind).forEach(option => {
            if (pusherId != null && String(option.pusherId) !== String(pusherId)) return;
            options.push({ ...option, id: pushOptionKey(option) });
          });
        });

        // Murs étoilés (murs.js) : un mur que borde ou touche un de mes gardiens.
        optionsPousseeMurInterface({ pusherId, targetId }).forEach(option => options.push(option));

        const unique = new Map();
        options.forEach(option => {
          if (!unique.has(option.id)) unique.set(option.id, option);
        });
        // Quick (quick.js) ne propose que la poussée de son étape.
        return [...unique.values()].filter(option => !state.quick || quickPousseeAutorisee(option));
      }

      function beginUnifiedPushFromHud() {
        if (!state || !canLocalPlayerAct()) return;
        if (availableActionCount("PUSH") < 1) {
          showToast("Aucune poussée disponible.");
          return;
        }
        const options = collectUnifiedPushOptions();
        if (!options.length) {
          showToast("Aucune poussée possible actuellement.");
          return;
        }
        if (!prepareActionSwitch()) return;

        state.phase = "ACTION";
        state.selectedActionType = "PUSH";
        state.selectedActionCount = 1;
        state.selectedCharId = null;
        state.reachable = new Set();
        state.pushOptions = options;
        state.pushHoverOptionId = null;
        state.pushTargetId = null;
        renderAll();
        scheduleKayKitSync();
      }

      function beginPushAgainstTarget(target) {
        const options = collectUnifiedPushOptions({ targetId: target?.id });
        if (!options.length) return false;

        state.phase = "ACTION";
        state.selectedActionType = "PUSH";
        state.selectedActionCount = 1;
        state.selectedCharId = null;
        state.reachable = new Set();
        state.pushOptions = options;
        state.pushTargetId = target.id;
        state.pushHoverOptionId = null;
        renderAll();
        scheduleKayKitSync();
        return true;
      }

      function executeUnifiedPushOption(optionId) {
        const option = state?.pushOptions?.find(item => item.id === optionId);
        if (!option) return false;
        if (option.targetType === "mur") return executerPousseeMur(option);

        const pusher = characterById(option.pusherId);
        const target = option.targetType === "crown"
          ? artifactById(option.targetId)
          : option.targetType === "character" || !option.targetType
            ? characterById(option.targetId)
            : poussableDuModeParId(option.targetId);
        if (!pusher || !target) {
          clearUnifiedPushOptions();
          return false;
        }

        state.phase = "ACTION";
        state.selectedCharId = pusher.id;
        state.selectedActionType = "PUSH";
        state.selectedActionCount = option.force;
        state.actionHoverCell = [target.r, target.c];
        setPushForceChoice(option.force);
        handlePushClick(target.r, target.c);
        return true;
      }

      function directMoveCandidatesToCell(r, c) {
        const budget = availableActionCount("MOVE");
        if (budget < 1) return [];
        const destinationKey = key(r, c);

        return state.characters
          .filter(char => char.player === state.currentPlayer)
          .map(char => {
            const reachable = movementRange(char, budget);
            if (!reachable.has(destinationKey)) return null;
            const cost = reachable.costs?.get(destinationKey);
            if (!Number.isFinite(cost)) return null;
            return { char, cost, reachable };
          })
          .filter(Boolean)
          .sort((a, b) => a.cost - b.cost || String(a.char.id).localeCompare(String(b.char.id)));
      }

      /* Cases qui acceptent le raccourci « clic direct » : on désigne la
         destination, le jeu choisit le gardien le plus proche.

         Le sanctuaire en était le seul bénéficiaire, ce qui laissait le geste
         sans effet sur les trois cases d'un village — pourtant la destination
         la plus évidente du jeu, et celle où l'on clique d'instinct (signalé
         en jeu). Les cases marquées d'une énigme s'y ajoutent : ce sont, par
         construction, les seules destinations qui comptent. */
      function accepteDeplacementDirect(r, c) {
        if (isSanctuary(r, c)) return true;
        if ((state.players || []).some(joueur =>
          villagesForPlayer(joueur).length && isCrownValidationCell(joueur, r, c))) return true;
        return typeof puzzleIsMarkedCell === "function" && puzzleIsMarkedCell(r, c);
      }

      function tryDirectSanctuaryMove(r, c) {
        if (!state || state.phase !== "ACTION_SELECT" || !accepteDeplacementDirect(r, c)) return false;
        if (characterAt(r, c) || looseArtifactAt(r, c)) return false;

        const candidates = directMoveCandidatesToCell(r, c);
        if (!candidates.length) {
          refuserAction("Aucun gardien ne peut atteindre cette case.");
          return true;
        }

        const bestCost = candidates[0].cost;
        const best = candidates.filter(candidate => candidate.cost === bestCost);
        if (best.length === 1) {
          const candidate = best[0];
          state.phase = "ACTION";
          state.selectedActionType = "MOVE";
          state.selectedActionCount = candidate.cost;
          state.selectedCharId = candidate.char.id;
          state.selectedIslandId = null;
          state.reachable = candidate.reachable;
          performMoveToCell(candidate.char, r, c, candidate.reachable);
          return true;
        }

        state.pendingDirectMoveTarget = {
          r,
          c,
          cost: bestCost,
          candidateIds: best.map(candidate => candidate.char.id)
        };
        renderAll();
        scheduleKayKitSync();
        return true;
      }

      function nearestMoverForCell(r, c) {
        if (!isLand(r, c) || characterAt(r, c)) return null;
        const maxMoves = availableActionCount("MOVE");
        if (maxMoves < 1) return null;
        const options = state.characters
          .filter(char => char.player === state.currentPlayer)
          .map(char => ({ char, path: shortestMovementPath(char, r, c, maxMoves) }))
          .filter(option => option.path?.length)
          .map(option => ({
            ...option,
            cost: option.path.cost ?? option.path.length,
            distance: Math.abs(option.char.r - r) + Math.abs(option.char.c - c)
          }))
          .sort((a, b) => a.cost - b.cost || a.distance - b.distance || String(a.char.id).localeCompare(String(b.char.id)));
        return options[0] || null;
      }

      // Tous les gardiens du joueur adjacents à (r, c), triés (déterministe).
      // nearestPusherForTarget() reste un simple raccourci sur le premier —
      // utilisé là où l'ambiguïté n'a pas d'importance (ex: validité de survol).
      function pushersForTarget(r, c) {
        if (!occupantPoussable(r, c)) return [];
        return orthogonalNeighbors(r, c)
          .map(([nr, nc]) => characterAt(nr, nc))
          .filter(char => char && char.player === state.currentPlayer && !gardienLanceCeTour(char))
          .sort((a, b) => String(a.id).localeCompare(String(b.id)));
      }

      function nearestPusherForTarget(r, c) {
        return pushersForTarget(r, c)[0] || null;
      }

      // Depuis la règle V67, toute force est légale : le bloc avance du nombre
      // de cases de la force employée. La fonction reste pour ses appelants,
      // mais n'a plus de minimum à calculer.
      function requiredPushForce() {
        return 1;
      }

      function handleMoveClick(r, c) {
        const clickedChar = characterAt(r, c);
        if (state.selectedCharId && clickedChar?.id === state.selectedCharId) {
          cancelSelectedCard();
          return;
        }
        if (!state.selectedCharId) {
          if (clickedChar && clickedChar.player === state.currentPlayer) {
            selectCharacterForMove(clickedChar);
            return;
          }
          const nearest = nearestMoverForCell(r, c);
          if (!nearest) {
            refuserAction("Aucun de vos gardiens ne peut atteindre cette case.");
            return;
          }
          state.selectedCharId = nearest.char.id;
          state.selectedIslandId = null;
          state.reachable = movementRange(nearest.char, availableActionCount("MOVE"));
          handleMoveClick(r, c);
          return;
        }
        if (clickedChar && clickedChar.player === state.currentPlayer) {
          selectCharacterForMove(clickedChar);
          return;
        }
        if (!state.reachable.has(key(r, c))) {
          showToast("Cette case n’est pas accessible.");
          return;
        }

        performMoveToCell(characterById(state.selectedCharId), r, c, state.reachable);
      }

      function performMoveToCell(char, r, c, reachable = null) {
        if (!char || characterAt(r, c) || !isLand(r, c)) return false;
        if (porteurBloqueParCouronne(char, r, c)) {
          showToast("Ce gardien porte déjà une couronne.");
          return false;
        }
        const destinationKey = key(r, c);
        const activeRange = reachable || movementRange(char, availableActionCount("MOVE"));
        if (!activeRange.has(destinationKey)) {
          showToast("Cette case n’est pas accessible.");
          return false;
        }

        const maxMoves = availableActionCount("MOVE");
        const path = shortestMovementPath(char, r, c, maxMoves);
        if (!path?.length) {
          showToast("Cette case n’est pas accessible.");
          return false;
        }

        const cost = activeRange.costs?.get(destinationKey) ?? path.cost ?? path.length;
        if (!Number.isFinite(cost) || cost < 1 || cost > maxMoves) {
          showToast("Cette case n’est pas accessible.");
          return false;
        }

        if (reglesRefuserAuJoueur({ type: "MOVE", charId: char.id, r, c, cost })) return false;
        const owner = joueurDuGardien(char);
        const from = [char.r, char.c];
        saveUndoSnapshot();
        // ~340 ms par case, plus la rotation d'anticipation absorbée en tête de
        // séquence (voir playCharacterMove). L'ancienne cadence — 680 ms minimum
        // pour une seule case — transformait chaque pas en petite cinématique et
        // ralentissait nettement un joueur expérimenté.
        const walkDuration = Math.min(1600, 140 + path.length * 340);
        /* Les deux joueurs sont suivis, désormais. La règle « le joueur humain
           regarde déjà où il clique » était vraie du recadrage systématique
           d'avant, qui bougeait même quand la case était déjà au centre. La zone
           morte de kaykitFollowCell s'en charge : on joue au centre, rien ne
           bouge ; on envoie un gardien au bord du plateau, la caméra suit. */
        kaykitFollowCell(r, c, { duration: Math.min(900, walkDuration) });
        // V78 (passe fluidité) : en mode 3D, plus de animateToken() HTML
        // (getBoundingClientRect/.moving-token/element.animate invisible en
        // alt mode) — queueKayKitActionAnimation() devient l'autorité visuelle
        // unique, son onComplete exécute exactement le callback de gameplay
        // qu'animateToken() portait, à la fin de la MÊME durée déjà utilisée
        // pour la séquence 3D "move" (walkDuration, inchangée) : aucun
        // changement de durée perceptible. Le fallback HTML (hors 3D) garde
        // animateToken() tel quel.
        /* Un pas par case traversée, joué PENDANT la marche et non plus une
           seule fois à l'arrivée : le trajet dure walkDuration, et n'entendre
           qu'un bruit au bout donnait un gardien qui marche en silence. */
        playMovePath(path, walkDuration);

        /* La règle s'applique MAINTENANT, plus à la fin de l'animation.
           Auparavant `char.r = r` vivait dans le callback de fin de marche : le
           gardien restait logiquement sur sa case de départ pendant toute la
           durée du trajet, si bien que l'IA — qui enchaîne ses décisions au
           rythme de ses propres temporisations — pouvait relire une position
           périmée et rejouer le même coup. Sa séquence dépendait donc du temps
           réel (voir BASELINE-IA.md, limitation du puzzle 07).

           Le visuel n'en souffre pas : syncKayKitCharacters() ne recale un
           gardien que si aucune animation n'est en cours, et l'animation reçoit
           désormais sa case de départ explicitement, puisqu'elle ne peut plus
           la relire depuis un état déjà à jour. */
        const resultat = applyMoveCore(char.id, r, c, cost);
        if (resultat) reglesNoter({ type: "MOVE", charId: char.id, r, c, cost });
        if (resultat?.couronneRamassee) {
          const nom = joueurDuGardien(char).name;
          kaykitApresRamassage(char.id, () => showToast(`${nom} récupère une couronne !`));
        }

        const presentation = () => {
          triggerFx("move", [from, ...path]);
          resetKayKitPointerFeedback();
          renderAll();
          showActionConsumption("MOVE", resultat?.cout ?? cost, availableActionCount("MOVE"));
          if (allCardsUsed()) showToast("Toutes les actions disponibles ont été utilisées.");
        };

        if (isKayKitBoardActive()) {
          state.inputLocked = true;
          queueKayKitActionAnimation(char.id, "move", walkDuration, { r, c }, path, () => {
            state.inputLocked = false;
            presentation();
          }, from);
        } else {
          queueKayKitActionAnimation(char.id, "move", walkDuration, { r, c }, path, null, from);
          animateToken(from, [r, c], owner.icon, owner.color, "move", presentation, false, path);
        }
        return true;
      }

      function selectCharacterForMove(char) {
        state.actionHoverCell = null;
        state.smartHoverPath = [];
        state.selectedCharId = char.id;
        state.selectedIslandId = null;
        const maxMoves = availableActionCount("MOVE");
        state.selectedActionCount = maxMoves;
        state.reachable = movementRange(char, maxMoves);
        renderAll();
        // Une contrainte réelle mérite un toast ; le mode d'emploi normal, lui,
        // se lit déjà sur les cases éclairées et l'aperçu au survol.
        if (state.reachable.size === 0) {
          showToast("Aucun déplacement possible pour ce gardien.");
        }
      }

      function movementRange(char, maxCost) {
        // Catapulte : le gardien lancé ne bouge plus ce tour-ci.
        if (gardienLanceCeTour(char)) {
          const aucune = new Set();
          aucune.costs = new Map([[key(char.r, char.c), 0]]);
          return aucune;
        }
        const startKey = key(char.r, char.c);
        const distances = new Map([[startKey, 0]]);
        const result = new Set();
        /* Coûts entiers et petits (1 ou 2 par pas) : une file par coût, vidée
           dans l'ordre d'arrivée, rend exactement l'ordre de l'ancien tri
           stable, sans retrier la file à chaque case. L'IA appelle cette
           fonction des centaines de fois par décision. */
        const files = [[{ r: char.r, c: char.c, cost: 0 }]];
        const occupees = new Set((state.characters || []).map(ch => key(ch.r, ch.c)));
        // Porteur : les couronnes au sol restent traversables mais ne sont
        // jamais une case d'arrivée (voir porteurBloqueParCouronne).
        const couronnesInterdites = characterCarriesCrown(char.id)
          ? new Set(activeArtifacts().filter(a => a.carrierId === null).map(a => key(a.r, a.c)))
          : null;

        for (let niveau = 0; niveau < files.length; niveau++) {
          const file = files[niveau];
          if (!file) continue;
          for (let i = 0; i < file.length; i++) {
            const current = file[i];
            const currentKey = key(current.r, current.c);

            if (current.cost !== distances.get(currentKey)) continue;

            for (const edge of movementEdges(current.r, current.c)) {
              if (!isLand(edge.r, edge.c)) continue;
              if (occupees.has(key(edge.r, edge.c))) continue;

              const nextCost = current.cost + edge.cost;
              if (nextCost > maxCost) continue;

              const nextKey = key(edge.r, edge.c);
              if (nextCost >= (distances.get(nextKey) ?? Infinity)) continue;

              distances.set(nextKey, nextCost);
              if (!couronnesInterdites || !couronnesInterdites.has(nextKey)) result.add(nextKey);
              (files[nextCost] ||= []).push({ r: edge.r, c: edge.c, cost: nextCost });
            }
          }
        }

        // Même idiome que shortestMovementPath() (cost/steps accrochés au
        // tableau retourné) : le Set garde son comportement normal, avec le
        // coût par case disponible pour l'affichage au repos (voir kaykit3d.js).
        result.costs = distances;
        return result;
      }

      function removeCharacterFromGame(char, dropR = null, dropC = null, fallDirection = null) {
        if (!char) return;
        const carriedArtifact = artifactCarriedBy(char.id);
        if (carriedArtifact) {
          carriedArtifact.carrierId = null;
          if (Number.isInteger(dropR) && Number.isInteger(dropC)) {
            carriedArtifact.r = dropR;
            carriedArtifact.c = dropC;
          } else {
            resetArtifactObject(carriedArtifact);
          }
        }
        // Le gardien quitte immédiatement l'état logique — la règle est
        // appliquée sans attendre l'animation. Seul le VISUEL survit quelques
        // centaines de millisecondes, le temps de le montrer tomber vers les
        // nuages au lieu de disparaître d'un coup (voir playCharacterFall).
        queueKayKitCharacterFall(char.id, fallDirection);
        // fallDirection n'est renseigné que par une vraie chute hors du plateau
        // (voir l'appelant dans resolvePush) — jamais quand un gardien quitte le
        // jeu après avoir validé une couronne, qui a déjà son propre son.
        /* La chute est désormais le SEUL son d'une poussée qui éjecte (voir
           le garde !result.fell côté poussée). Le décalage de 230 ms ne servait
           qu'à laisser passer l'impact du coup : sans ce coup, il ne produisait
           plus qu'un blanc au moment précis de l'action. Réduit à 80 ms, la
           chute démarre pendant la réaction HIT du gardien et se déroule sur
           toute l'éjection puis la descente. */
        if (fallDirection) {
          // Au contact du coup de poussée (kaykitPreparerImpact), pas au clic.
          playSfx("fall", { c: char.c, delay: .08 + kaykitAvantContact() / 1000 });
          // fallDirection ne vaut que pour une vraie chute hors du plateau : un
          // gardien retiré après avoir validé une couronne n'en est pas une.
          compterStatistique(char.player, "chutes");
        }
        state.characters = state.characters.filter(ch => ch.id !== char.id);
        if (state.selectedCharId === char.id) state.selectedCharId = null;
      }

      function getPushHoverPreview(context = null) {
        const manualPush = state.phase === "ACTION" && state.selectedActionType === "PUSH";
        const smartPush = state.phase === "SMART_CHAR" && state.smartHoverType === "PUSH";
        if (!context && !((manualPush || smartPush) && state.selectedCharId && state.actionHoverCell)) {
          return null;
        }

        const pusher = context?.pusher || characterById(state.selectedCharId);
        if (!pusher) return null;

        const [targetR, targetC] = context?.target
          ? [context.target.r, context.target.c]
          : state.actionHoverCell;
        if (Math.abs(pusher.r - targetR) + Math.abs(pusher.c - targetC) !== 1) return null;

        const targetChar = characterAt(targetR, targetC);
        const targetCrown = looseArtifactAt(targetR, targetC);
        const targetPiece = targetChar || targetCrown ? null : poussableDuModeAt(targetR, targetC);
        if (!targetChar && !targetCrown && !targetPiece) return null;

        const dr = targetR - pusher.r;
        const dc = targetC - pusher.c;
        // Depuis la règle V67 toute force est légale : le plancher vaut 1, et
        // le sélecteur de force n'a plus de minimum à calculer.
        const requiredForce = 1;
        // Une option de poussée unifiée porte sa propre force (c'est elle
        // qu'on a choisie en cliquant sa destination) ; partout ailleurs, la
        // source unique tranche.
        const force = context
          ? Math.max(1, Math.min(availableActionCount("PUSH"), context.force || 1))
          : forcePousseeCourante();

        // L'aperçu lit exactement le même résolveur que l'exécution : la règle
        // de poussée n'est jamais dupliquée ici.
        const plan = resoudrePousseeDe(pusher, targetR, targetC, dr, dc, force);
        const impacts = [];
        // resoudrePousseeBloc() ordonne de la tête vers la queue ; l'aperçu
        // attend la pièce visée — la queue du bloc — en premier.
        [...(plan ? plan.mouvements : [])].reverse().forEach(mv => {
          if (mv.kind === "crown") {
            impacts.push({
              type: "crown",
              id: mv.id,
              from: mv.from,
              to: mv.to,
              fell: false,
              icon: "👑",
              color: "#ffd76a",
              carrying: false
            });
            return;
          }
          if (mv.kind !== "char") {
            impacts.push({ type: mv.kind, id: mv.id, from: mv.from, to: mv.to, fell: false, icon: "🥚", color: "#f3ead8", carrying: false });
            return;
          }
          const char = characterById(mv.id);
          const owner = char ? joueurDuGardien(char) : null;
          impacts.push({
            type: "character",
            id: mv.id,
            from: mv.from,
            to: mv.chute ? null : mv.to,
            fell: mv.chute,
            lastLand: mv.to,
            // Case de vide où il bascule : l'aperçu y dessine sa chute.
            vide: mv.chute ? (mv.vide || null) : null,
            icon: owner ? owner.icon : "👑",
            color: owner ? owner.color : "#ffd76a",
            carrying: characterCarriesCrown(mv.id)
          });
        });

        // Cas limite : une couronne bloquée en milieu de bloc peut immobiliser
        // la pièce visée sans l'inscrire au plan. On la montre alors immobile,
        // plutôt que de désigner une autre pièce comme tête de l'aperçu.
        if (!impacts.length || impacts[0].from[0] !== targetR || impacts[0].from[1] !== targetC) {
          const owner = targetChar ? joueurDuGardien(targetChar) : null;
          impacts.unshift({
            type: targetChar ? "character" : targetCrown ? "crown" : targetPiece.kind,
            id: targetChar ? targetChar.id : targetCrown ? targetCrown.id : targetPiece.id,
            from: [targetR, targetC],
            to: null,
            fell: false,
            lastLand: [targetR, targetC],
            icon: owner ? owner.icon : "👑",
            color: owner ? owner.color : "#ffd76a",
            carrying: targetChar ? characterCarriesCrown(targetChar.id) : false
          });
        }

        const lead = impacts[0];
        return {
          target: [targetR, targetC],
          destination: lead?.to || null,
          fell: !!lead?.fell,
          icon: lead?.icon || "👑",
          color: lead?.color || "#ffd76a",
          carrying: !!lead?.carrying,
          lineCount: impacts.length,
          impacts,
          direction: [dr, dc],
          force,
          requiredForce
        };
      }

      function handlePushClick(r, c) {
        const clickedChar = characterAt(r, c);
        if (state.selectedCharId && clickedChar?.id === state.selectedCharId) {
          cancelSelectedCard();
          return;
        }
        if (!state.selectedCharId) {
          if (clickedChar && clickedChar.player === state.currentPlayer) {
            state.actionHoverCell = null;
            state.selectedCharId = clickedChar.id;
            state.reachable = new Set(orthogonalNeighbors(r, c).map(([nr, nc]) => key(nr, nc)));
            renderAll();
            return;
          }
          const pushers = pushersForTarget(r, c);
          if (!pushers.length) {
            showToast("Aucun de vos gardiens n’est adjacent à cette cible.");
            return;
          }
          if (pushers.length > 1) {
            // Plusieurs gardiens à égalité : on n'en choisit pas un à la place
            // du joueur, on les met en évidence et on attend son clic.
            state.actionHoverCell = null;
            state.selectedCharId = null;
            state.reachable = new Set(pushers.map(p => key(p.r, p.c)));
            renderAll();
            showToast("Plusieurs gardiens peuvent pousser cette cible : cliquez celui qui doit agir.");
            return;
          }
          const nearest = pushers[0];
          state.selectedActionCount = Math.min(
            availableActionCount("PUSH"),
            Math.max(requiredPushForce(nearest.r, nearest.c, r, c), state.pushForceChoice || 1)
          );
          state.actionHoverCell = null;
          state.selectedCharId = nearest.id;
          state.reachable = new Set(orthogonalNeighbors(nearest.r, nearest.c).map(([nr, nc]) => key(nr, nc)));
          handlePushClick(r, c);
          return;
        }

        const pusher = characterById(state.selectedCharId);
        const distance = Math.abs(pusher.r - r) + Math.abs(pusher.c - c);
        const targetChar = characterAt(r, c);

        if (distance !== 1 || !occupantPoussable(r, c)) {
          if (clickedChar && clickedChar.player === state.currentPlayer) {
            state.actionHoverCell = null;
            state.selectedCharId = clickedChar.id;
            state.reachable = new Set(orthogonalNeighbors(r, c).map(([nr, nc]) => key(nr, nc)));
            renderAll();
          } else showToast("La cible doit être adjacente.");
          return;
        }

        const dr = r - pusher.r;
        const dc = c - pusher.c;
        // Exactement la force qui vient d'être montrée en aperçu : sans cette
        // égalité, le joueur jouait autre chose que ce qu'il avait sous les yeux.
        const force = forcePousseeCourante();
        if (reglesRefuserAuJoueur({ type: "PUSH", pusherId: pusher.id, r, c, force })) return;
        saveUndoSnapshot();
        /* Instant du contact, AVANT de lancer les gestes : la réaction du
           poussé, son glissement, sa chute, le son et la secousse l'attendent.
           Une chute ou une poussée de force 3 marquent un arrêt bref. */
        const planPrevu = resoudrePousseeDe(pusher, r, c, dr, dc, force);
        const chutePrevue = (planPrevu?.chutes || 0) > 0;
        const avantContact = kaykitPreparerImpact(pusher.id, force, { gros: chutePrevue || force >= 3 });
        queueKayKitActionAnimation(pusher.id, "attack", 900, { r, c, force });
        // Catapulte : le gardien lancé s'envole, il n'encaisse pas un coup.
        if (targetChar && !planPrevu?.catapulte) queueKayKitActionAnimation(targetChar.id, "hurt", 850, { r: pusher.r, c: pusher.c, force });
        /* Toute la conséquence de règle — ligne poussée, chutes, couronnes
           déplacées ET carte consommée — est appliquée ici, avant que quoi que
           ce soit ne soit raconté. La consommation traînait auparavant dans le
           callback d'animation : entre les deux, l'IA pouvait relire un compte
           d'actions encore intact et décider sur une base périmée. */
        const applique = applyPushCore(pusher.id, r, c, force);
        if (applique) reglesNoter({ type: "PUSH", pusherId: pusher.id, r, c, force });
        if (!applique) {
          discardLastUndoSnapshot();
          /* ÉCHEC SILENCIEUX auparavant : le noyau refusait, l'interface gardait
             ses options périmées et rien ne le disait. Le joueur n'avait d'autre
             issue que de refermer puis rouvrir la poussée — geste qui ne faisait
             rien d'autre que reconstruire ces options. On le fait pour lui, et
             on le dit. Signalé en jeu, surtout sur les poussées qui visent une
             chute, où la force annoncée et celle qui reste jouable divergent le
             plus facilement. */
          state.pushOptions = collectUnifiedPushOptions(
            state.pushTargetId ? { targetId: state.pushTargetId } : undefined);
          state.pushHoverOptionId = null;
          showToast("Cette poussée n’est plus possible : les options ont été recalculées.");
          renderAll();
          scheduleKayKitSync();
          return;
        }
        /* Les options de poussée décrivent un état qui vient de disparaître.
           consumeSelectedActionCore remet la sélection à zéro mais ne les
           touche pas : sans cette ligne, les marqueurs de destination et
           l'aperçu restaient affichés après le coup, sur des positions
           périmées — signalé en jeu comme une pollution visuelle. */
        clearUnifiedPushOptions();
        const result = applique.resultat;

        // Une poussée (surtout une chute) mérite d'être vue même par le joueur
        // qui vient de cliquer : impact souvent hors de son cadrage actuel.
        const impactCell = result.to || result.from;
        kaykitFollowCell(impactCell[0], impactCell[1], {
          duration: 680,
          zoomBoost: result.fell ? 1.6 : 0,
          /* Une chute est le moment le plus spectaculaire du jeu : elle tient le
             cadre le temps de l'animation, et aucun déplacement de routine ne
             peut le lui voler entre-temps. Elle est cadrée en gros plan, donc
             sans le cadrage de sûreté : ici on ne joue plus, on regarde.
             Une poussée sans chute garde le cadrage lisible — c'est un coup
             parmi d'autres, pas une scène. */
          cinematique: !!result.fell,
          priorite: result.fell ? 2 : 1,
          maintien: result.fell ? 1100 : 0
        });

        /* Bandes noires et secousse, uniquement sur la chute. Les bandes se
           referment seules après le plan : une séquence interrompue ne doit
           jamais laisser le joueur derrière un cache. */
        if (result.fell) kaykitBandesCinema(true, 1400);
        kaykitAuContact(() => kaykitChoc(result.fell ? 3 : force >= 2 ? 2 : 1));

        // V78 (passe fluidité) : plus de animateToken() HTML en mode 3D — la
        // résolution logique (fx/sfx/carte consommée) est signalée par une
        // entrée dédiée de queueKayKitActionAnimation (id synthétique, sans
        // aucun visuel propre : ne collisionne pas avec les entrées "attack"/
        // "hurt" ci-dessus, qui gardent leurs animations 3D inchangées),
        // après le MÊME délai qu'animateToken() utilisait pour push/chute
        // (360/520 ms) : aucun changement de durée perceptible. Le fallback
        // HTML (hors 3D) garde animateToken() tel quel.
        /* Le son du coup part MAINTENANT, pas à la fin de l'animation : il y
           était joué 360 à 520 ms après le son de chute, lequel est déclenché
           en amont pendant pushCharacter(). On entendait donc tomber avant
           d'entendre frapper.

           Et quand la poussée fait tomber quelqu'un, le coup n'est PAS joué :
           la chute raconte déjà l'action à elle seule, et les deux sons
           empilés donnaient exactement la superposition que ce correctif
           cherche à supprimer. */
        if (!result.fell) playSfx("push", { c: impactCell[1], delay: avantContact / 1000 });

        // Ne reste ici que la mise en scène : la règle est déjà entièrement
        // appliquée par applyPushCore ci-dessus.
        const presentationPoussee = () => {
          triggerFx("push", [result.from, result.to]);
          resetKayKitPointerFeedback();
          renderAll();
          showActionConsumption("PUSH", applique.force, availableActionCount("PUSH"));
          if (allCardsUsed()) showToast("Toutes les actions disponibles ont été utilisées.");
        };

        if (isKayKitBoardActive()) {
          state.inputLocked = true;
          queueKayKitActionAnimation(`__push-complete-${pusher.id}__`, "none", (result.fell ? 520 : 360) + avantContact, null, null, () => {
            state.inputLocked = false;
            presentationPoussee();
          });
        } else {
          animateToken(result.from, result.to, result.icon, result.color, "push", presentationPoussee, result.fell);
        }
      }

      function pushCharacter(target, dr, dc, force) {
        return appliquerPousseeDepuis(target.r, target.c, dr, dc, force);
      }

      function pushLooseArtifact(artifact, dr, dc, force) {
        return appliquerPousseeDepuis(artifact.r, artifact.c, dr, dc, force);
      }

      /* Exécute la poussée unifiée (V67) et renvoie la charge utile d'animation
         attendue par les appelants : la pièce de tête, sa destination, et si
         elle est tombée. Toute la règle vit dans resoudrePousseeBloc(). */
      function appliquerPousseeDepuis(startR, startC, dr, dc, force, planImpose = null) {
        // planImpose : le vol d'une Catapulte (resoudreCatapulte, rules-core.js).
        const plan = planImpose || resoudrePousseeBloc(startR, startC, dr, dc, force);
        if (!plan) {
          showToast("La poussée est bloquée.");
          return false;
        }

        // Tout est relevé AVANT l'application : les positions changent ensuite.
        const menee = plan.mouvements.find(mv => mv.from[0] === startR && mv.from[1] === startC);
        const meneeChar = menee && menee.kind === "char" ? characterById(menee.id) : null;
        const proprietaire = meneeChar ? joueurDuGardien(meneeChar) : null;
        const couronneVolante = plan.mouvements.some(mv => {
          if (mv.kind !== "crown") return false;
          const pas = Math.abs(mv.to[0] - mv.from[0]) + Math.abs(mv.to[1] - mv.from[1]);
          for (let i = 1; i < pas; i++) {
            if (!isLand(mv.from[0] + dr * i, mv.from[1] + dc * i)) return true;
          }
          return false;
        });

        // Le visuel du gardien lancé suivra un arc (kaykit3d.js), pas une glissade.
        if (plan.catapulte && typeof kaykitMarquerVolCatapulte === "function") kaykitMarquerVolCatapulte(plan.lanceId, plan.distance);
        appliquerPousseeBloc(plan, dr, dc);

        const chutes = plan.chutes;
        const deplaces = plan.deplaces;
        if (plan.catapulte) {
          showToast(menee?.chute
            ? "Catapulte : le gardien s’envole et tombe dans le vide."
            : plan.chasse
              ? `Catapulte : le gardien vole de ${plan.distance} cases et chasse ${chutes ? "dans le vide " : ""}la pièce où il atterrit.`
              : `Catapulte : le gardien vole de ${plan.distance} cases.`);
        } else if (chutes && deplaces) {
          showToast(`${deplaces + chutes} pièces déplacées, dont ${chutes} gardien${chutes > 1 ? "s" : ""} retiré${chutes > 1 ? "s" : ""} du jeu.`);
        } else if (chutes) {
          showToast(`${chutes} gardien${chutes > 1 ? "s" : ""} retiré${chutes > 1 ? "s" : ""} du jeu.`);
        } else if (couronneVolante) {
          showToast(`La couronne survole le vide et se pose ${plan.distance} case${plan.distance > 1 ? "s" : ""} plus loin.`);
        } else {
          showToast(`${deplaces} pièce${deplaces > 1 ? "s" : ""} repoussée${deplaces > 1 ? "s" : ""} de ${plan.distance} case${plan.distance > 1 ? "s" : ""}.`);
        }

        // Comptée ici et non à l'entrée : une poussée refusée n'est pas une poussée.
        compterStatistique(state.currentPlayer, "poussees");

        return {
          from: [startR, startC],
          to: menee ? menee.to : [startR, startC],
          icon: proprietaire ? proprietaire.icon : "👑",
          color: proprietaire ? proprietaire.color : "#ffd76a",
          fell: !!(menee && menee.chute)
        };
      }

      function respawnCharacter(char) {
        const village = joueurDuGardien(char).village;
        const spot = findNearestFreeLand(village.r, village.c);
        char.r = spot.r;
        char.c = spot.c;
      }

      function findNearestFreeLand(startR, startC) {
        const queue = [[startR, startC]];
        const visited = new Set([key(startR, startC)]);
        while (queue.length) {
          const [r, c] = queue.shift();
          if (isLand(r, c) && !characterAt(r, c)) return { r, c };
          for (const [nr, nc] of orthogonalNeighbors(r, c)) {
            const k = key(nr, nc);
            if (!visited.has(k)) {
              visited.add(k);
              queue.push([nr, nc]);
            }
          }
        }
        return { r: startR, c: startC };
      }


      function calculateIslandRotationAroundPivot(island, pivotR, pivotC, direction, turns = 1) {
        let currentAbs = island.cells.map(([r, c]) => [r, c]);
        let currentCharacters = state.characters
          .filter(ch => currentAbs.some(([ir, ic]) => ir === ch.r && ic === ch.c))
          .map(ch => ({ char: ch, r: ch.r, c: ch.c }));
        let currentArtifacts = activeArtifacts()
          .filter(artifact =>
            artifact.carrierId === null
            && currentAbs.some(([ir, ic]) => ir === artifact.r && ic === artifact.c)
          )
          .map(artifact => ({ artifact, r: artifact.r, c: artifact.c }));

        // L'île est soulevée pendant la rotation : seul l'emplacement final est contrôlé.
        for (let turn = 0; turn < turns; turn++) {
          const nextAbs = currentAbs.map(([r, c]) => {
            const dr = r - pivotR;
            const dc = c - pivotC;
            return direction === 1 ? [pivotR + dc, pivotC - dr] : [pivotR - dc, pivotC + dr];
          });

          currentCharacters = currentCharacters.map(item => {
            const idx = currentAbs.findIndex(([r, c]) => r === item.r && c === item.c);
            const [nr, nc] = nextAbs[idx];
            return { char: item.char, r: nr, c: nc };
          });
          currentArtifacts = currentArtifacts.map(item => {
            const idx = currentAbs.findIndex(([r, c]) => r === item.r && c === item.c);
            const [nr, nc] = nextAbs[idx];
            return { artifact: item.artifact, r: nr, c: nc };
          });
          currentAbs = nextAbs;
        }

        if (currentAbs.some(([r, c]) => !inside(r, c))) {
          return { valid: false, absCells: currentAbs, reason: "l’arrivée ferait sortir l’île du plateau." };
        }

        const otherCells = new Set();
        for (const other of state.islands) {
          if (other.id === island.id) continue;
          for (const [r, c] of other.cells) otherCells.add(key(r, c));
        }
        if (currentAbs.some(([r, c]) => otherCells.has(key(r, c)) || villageAt(r, c) || isSanctuary(r, c))) {
          return { valid: false, absCells: currentAbs, reason: "l’arrivée chevauche un autre terrain." };
        }

        const movingIds = new Set(currentCharacters.map(item => item.char.id));
        for (const move of currentCharacters) {
          const blocker = characterAt(move.r, move.c);
          if (blocker && !movingIds.has(blocker.id)) {
            return { valid: false, absCells: currentAbs, reason: "un gardien occupe la zone d’arrivée." };
          }
        }

        const minR = Math.min(...currentAbs.map(cell => cell[0]));
        const minC = Math.min(...currentAbs.map(cell => cell[1]));
        return {
          valid: true,
          absCells: currentAbs,
          relCells: currentAbs.map(([r, c]) => [r - minR, c - minC]),
          anchor: { r: minR, c: minC },
          characterMoves: currentCharacters,
          artifactMoves: currentArtifacts
        };
      }

      // Aperçu au simple survol, avant tout clic de pivot : pas de rotation,
      // juste la forme actuelle de l'île survolée. Sert d'identification
      // visuelle (remplace le surlignage de case classique, peu visible en
      // 3D) — pas un aperçu de résultat. Le vrai aperçu de rotation
      // (updateMagicPreview ci-dessous) prend le relais dès qu'une île est
      // confirmée par un clic et qu'on tourne réellement.
      function updateMagicHoverPreview() {
        state.magicHoverPreviewCells = null;
        state.magicHoverPreviewValid = false;

        if (!(state.phase === "ACTION" && state.selectedActionType === "MAGIC")) return;
        if (state.selectedIslandId) return;
        if (!state.magicHoverIslandId) return;

        const island = state.islands.find(is => is.id === state.magicHoverIslandId);
        if (!island) return;

        state.magicHoverPreviewCells = island.cells.map(([r, c]) => [r, c]);
        state.magicHoverPreviewValid = true;
      }

      function updateMagicPreview() {
        state.magicPreviewCells = null;
        state.magicPreviewValid = false;

        if (!(state.phase === "ACTION" && state.selectedActionType === "MAGIC")) return;
        if (!state.selectedIslandId || !state.selectedMagicPivot) return;

        const island = state.islands.find(is => is.id === state.selectedIslandId);
        if (!island) return;

        /* Cycle sur 4 états (0°/90°/180°/270°), pas 5. C'était le vrai bug
           derrière "au bout d'un tour complet, il faut recliquer deux fois" :
           avec un cycle de 5 valeurs, l'état 4 ET l'état 0 affichaient tous
           deux la forme non tournée (deux valeurs distinctes pour UN seul
           rendu visuel). Le clic qui faisait passer de 4 à 0 (un tour complet
           bouclé) ne changeait donc rien à l'écran — d'où l'impression qu'il
           ne se passait rien, alors que l'état interne avançait bel et bien.
           Avec 4 états, chaque incrément produit un rendu réellement distinct :
           plus de palier "mort". */
        const steps = ((state.magicPreviewSteps || 0) % 4 + 4) % 4;
        if (steps === 0) {
          state.magicPreviewCells = island.cells.map(([r, c]) => [r, c]);
          state.magicPreviewValid = true;
          return;
        }

        const direction = steps === 3 ? -1 : 1;
        const turns = steps === 3 ? 1 : steps;

        // Le mur seul tourne : l'île reste où elle est.
        if (modeMagie() === "mur") {
          const plan = planMagieMurs(island, state.selectedMagicPivot, steps, "mur");
          state.magicPreviewCells = island.cells.map(([r, c]) => [r, c]);
          state.magicPreviewValid = !!plan?.valid;
          return;
        }

        const rotation = calculateIslandRotationAroundPivot(
          island,
          state.selectedMagicPivot[0],
          state.selectedMagicPivot[1],
          direction,
          turns
        );
        if (rotation.valid && modeMagie() === "deux"
          && !planMagieMurs(island, state.selectedMagicPivot, steps, "deux")?.valid) rotation.valid = false;

        if (rotation.valid) {
          state.magicPreviewCells = rotation.absCells.map(([r, c]) => [r, c]);
          state.magicPreviewValid = true;
        } else {
          state.magicPreviewCells = rotation.absCells ? rotation.absCells.map(([r, c]) => [r, c]) : island.cells.map(([r, c]) => [r, c]);
          state.magicPreviewValid = false;
        }
      }

      function confirmMagicRotation() {
        if (!(state.phase === "ACTION" && state.selectedActionType === "MAGIC")) return;

        const island = state.islands.find(is => is.id === state.selectedIslandId);
        const steps = ((state.magicPreviewSteps % 4) + 4) % 4;

        if (!island || !state.selectedMagicPivot || !steps) {
          showToast("Choisissez une case pivot puis utilisez la roulette.");
          return;
        }

        if (steps === 4) {
          queueKayKitCurrentPlayerAnimation("magic", 1050);
          animateBoardMagic();
          playSfx("magic");
          showToast("Rotation complète de 360° pour 1 magie.");
          reglesNoter({ type: "MAGIC", islandId: island.id, pivot: [...state.selectedMagicPivot], direction: 1, turns: 4 });
          useSelectedCard(1);
          return;
        }

        const direction = steps === 3 ? -1 : 1;
        const turns = steps === 3 ? 1 : steps;

        const rotation = calculateIslandRotationAroundPivot(
          island,
          state.selectedMagicPivot[0],
          state.selectedMagicPivot[1],
          direction,
          turns
        );

        const mode = modeMagie();
        const planMurs = mode === "ile" ? null : planMagieMurs(island, state.selectedMagicPivot, steps, mode);
        if (planMurs && !planMurs.valid) {
          showToast("Rotation impossible : le mur sortirait du plateau, croiserait un autre mur ou ne toucherait plus d’île.");
          return;
        }
        if (mode === "mur") {
          const noteMur = { type: "MAGIC", islandId: island.id, pivot: [...state.selectedMagicPivot], direction, turns, mode };
          if (reglesRefuserAuJoueur(noteMur)) return;
          saveUndoSnapshot();
          playSfx("magic");
          const appliqueMur = applyMagicRotationCore(island.id, null, planMurs);
          if (!appliqueMur) { discardLastUndoSnapshot(); return; }
          reglesNoter(noteMur);
          animateBoardMagic();
          showToast(`Mur tourné de ${steps * 90}° pour 1 magie.`);
          resetKayKitPointerFeedback();
          renderAll();
          scheduleKayKitSync();
          showActionConsumption("MAGIC", appliqueMur.cout ?? 1, availableActionCount("MAGIC"));
          return;
        }

        if (!rotation.valid) {
          showToast(`Rotation impossible : ${rotation.reason}`);
          return;
        }

        if (reglesRefuserAuJoueur({
          type: "MAGIC", islandId: island.id, pivot: [...state.selectedMagicPivot], direction, turns,
          mode: planMurs ? mode : undefined
        })) return;
        saveUndoSnapshot();
        const [pivotR, pivotC] = state.selectedMagicPivot;
        // Rotation réellement effectuée, signée : un cran « 3 » est un quart de
        // tour en arrière (-90°), pas trois quarts de tour en avant. Le plateau
        // DOM continue d'afficher 270° ; la 3D, elle, doit montrer le mouvement
        // le plus court, sinon l'île part dans le sens opposé au résultat.
        const signedDegrees = direction * turns * 90;
        queueKayKitCurrentPlayerAnimation("magic", 1150, { r: pivotR, c: pivotC });
        const caster = state.selectedCharId ? characterById(state.selectedCharId) : null;
        const casterId = caster?.id
          ?? state.characters.find(character => character.player === state.currentPlayer)?.id;
        if (casterId != null) linkCasterToIsland(casterId, pivotR, pivotC);
        playIslandMagicRotation(island.id, signedDegrees, pivotR, pivotC, 500);
        state.inputLocked = true;
        showToast("L’île se soulève avant de tourner…");
        playSfx("magic");

        /* La rotation s'applique MAINTENANT. Elle vivait auparavant dans le
           callback de fin d'animation, ce qui laissait l'île, les gardiens
           qu'elle porte et les couronnes posées dessus à leur ancienne place
           pendant toute la durée du soulèvement.

           Conséquence visuelle à neutraliser : le calque d'îles se reconstruit
           dès que la signature de state.islands change, et il reconstruirait
           donc l'île à sa nouvelle orientation pendant que playIslandMagicRotation
           fait encore tourner les anciens blocs. On gèle ce calque le temps de
           l'animation — même principe que pour les gardiens, dont le visuel
           n'est pas recalé tant qu'un déplacement est en cours. */
        const applique = applyMagicRotationCore(island.id, rotation, planMurs);
        if (applique) reglesNoter({ type: "MAGIC", islandId: island.id, pivot: [pivotR, pivotC], direction, turns, mode: planMurs ? mode : undefined });
        kaykitGelerCalqueIles(true);

        animateIslandLiftRotation(island.id, steps * 90, () => {
          kaykitGelerCalqueIles(false);
          if (!state || state.winner !== null) return;
          state.inputLocked = false;
          animateBoardMagic();
          showToast(`Île tournée de ${steps * 90}° pour 1 magie : seule l’arrivée doit être libre.`);
          resetKayKitPointerFeedback();
          renderAll();
          showActionConsumption("MAGIC", applique?.cout ?? 1, availableActionCount("MAGIC"));
          if (allCardsUsed()) showToast("Toutes les actions disponibles ont été utilisées.");
        });
      }

      /*
       * Règle « dissoudre une île » : 1 magie retire du plateau une île
       * entièrement vide (aucun gardien, aucune couronne dessus). Simple et
       * équilibré — ça coûte la même ressource rare qu'une rotation, et
       * l'impossibilité de cibler une île occupée exclut tout usage pour
       * capturer ou piéger un gardien : on ne peut dissoudre que du terrain
       * inutilisé.
       */
      function islandIsEmpty(island) {
        if (!island) return false;
        return island.cells.every(([r, c]) => !characterAt(r, c) && !looseArtifactAt(r, c));
      }

      function canDissolveSelectedIsland() {
        if (!state.rules?.allowDissolve) return false;
        if (!(state.phase === "ACTION" && state.selectedActionType === "MAGIC")) return false;
        if (!state.selectedIslandId) return false;
        return islandIsEmpty(state.islands.find(is => is.id === state.selectedIslandId));
      }

      function dissolveSelectedIsland() {
        if (!state.rules?.allowDissolve) {
          showToast("La dissolution d’île n’est pas activée pour cette partie.");
          return;
        }
        if (!(state.phase === "ACTION" && state.selectedActionType === "MAGIC")) return;
        const island = state.islands.find(is => is.id === state.selectedIslandId);
        if (!island) {
          showToast("Choisissez d’abord une case pivot sur une île.");
          return;
        }
        if (!islandIsEmpty(island)) {
          refuserAction("Cette île n’est pas vide : impossible de la dissoudre.");
          return;
        }
        if (availableActionCount("MAGIC") < 1) {
          showToast("Aucune magie disponible.");
          return;
        }

        saveUndoSnapshot();
        reglesNoter({ type: "DISSOLUTION", islandId: island.id });
        const cells = island.cells.map(([ir, ic]) => [ir, ic]);
        state.islands = state.islands.filter(is => is.id !== island.id);
        cells.forEach(([ir, ic]) => animateCellPulse(ir, ic, "magic-vanish"));

        if (kaykit3D) {
          const avgR = cells.reduce((sum, [ir]) => sum + ir, 0) / cells.length;
          const avgC = cells.reduce((sum, [, ic]) => sum + ic, 0) / cells.length;
          const p = kaykitCellPosition(avgR, avgC, KAYKIT_LEVELS.islandTop + .1);
          spawnGroundBurst(p, new THREE.Color(0xa86df2), { radius: .55, duration: 620 });
          kaykit3D.lastStateSignature = "";
        }

        playSfx("magic");
        showToast("Île dissoute pour 1 magie : elle retourne au vide.");
        scheduleKayKitSync();
        useSelectedCard(1);
      }

      /* Les rotations LÉGALES de l'île choisie autour de son pivot, en crans
         de magicPreviewSteps : 1 = ↻ 90°, 2 = 180°, 3 = ↺ 90° (même convention
         que rotateSelectedIsland et confirmMagicRotation). Source unique de
         l'aperçu 3D, qui en dessine un fantôme par entrée, et du clic sur
         fantôme ci-dessous. */
      function magicRotationOptions() {
        if (!(state.phase === "ACTION" && state.selectedActionType === "MAGIC")) return [];
        if (!state.selectedIslandId || !state.selectedMagicPivot) return [];
        const island = state.islands.find(is => is.id === state.selectedIslandId);
        if (!island) return [];
        const [pr, pc] = state.selectedMagicPivot;
        const options = [];
        // Murs (murs.js) : le mur seul, ou l'île avec ses murs.
        const mode = modeMagie();
        if (mode !== "ile") {
          [1, 2, 3].forEach(steps => {
            const plan = planMagieMurs(island, state.selectedMagicPivot, steps, mode);
            if (!plan?.valid) return;
            const rotation = plan.rotation || { valid: true, absCells: [], characterMoves: [], artifactMoves: [] };
            options.push({ steps, rotation, planMurs: plan });
          });
          return options;
        }
        [1, 2, 3].forEach(steps => {
          const direction = steps === 3 ? -1 : 1;
          const turns = steps === 3 ? 1 : steps;
          const rotation = calculateIslandRotationAroundPivot(island, pr, pc, direction, turns);
          if (rotation.valid) options.push({ steps, rotation });
        });
        return options;
      }

      /* Cliquer un fantôme = jouer cette rotation. Le fantôme visé en premier
         (celui des boutons ↺ ↻) l'emporte sur les autres quand des cases se
         chevauchent ; le pivot, lui, reste le geste « quitter la magie ». */
      function magicRotationStepsAtCell(r, c) {
        if (state.selectedMagicPivot && isSameCell(state.selectedMagicPivot, [r, c])) return 0;
        const courant = ((state.magicPreviewSteps || 0) % 4 + 4) % 4;
        const options = magicRotationOptions()
          .sort((a, b) => (b.steps === courant) - (a.steps === courant));
        const option = options.find(item => cellInPreviewSet(item.rotation.absCells, r, c));
        return option ? option.steps : 0;
      }

      /* Montrer une rotation précise (1 = ↻ 90°, 2 = 180°, 3 = ↺ 90°, 0 = l'île
         en place) : survol d'une position au sol ou d'un bouton de la barre.
         Ne joue rien ; seul le dessin 3D change. */
      function previsualiserRotationMagie(steps, { base = false } = {}) {
        if (!(state?.phase === "ACTION" && state.selectedActionType === "MAGIC")) return;
        if (!state.selectedIslandId || !state.selectedMagicPivot) return;
        const voulu = ((steps || 0) % 4 + 4) % 4;
        const surBase = !voulu && base;
        if ((((state.magicPreviewSteps || 0) % 4 + 4) % 4) === voulu && !!state.magicSurvolBase === surBase) return;
        state.magicSurvolBase = surBase;
        state.magicPreviewSteps = voulu;
        updateMagicPreview();
        renderHudV2();
        if (kaykit3D) {
          kaykit3D.lastStateSignature = "";
          scheduleKayKitSync();
        }
      }

      // Bouton de la barre : la rotation nommée est jouée d'un clic.
      function jouerRotationMagie(steps) {
        if (!magicRotationOptions().some(option => option.steps === steps)) {
          refuserAction("Cette rotation est impossible depuis cette case pivot.");
          return;
        }
        state.magicPreviewSteps = steps;
        updateMagicPreview();
        confirmMagicRotation();
      }

      function handleMagicClick(r, c) {
        if (state.magicPreviewCells && state.magicPreviewSteps && cellInPreviewSet(state.magicPreviewCells, r, c)) {
          confirmMagicRotation();
          return;
        }

        const fantome = magicRotationStepsAtCell(r, c);
        if (fantome) {
          state.magicPreviewSteps = fantome;
          updateMagicPreview();
          confirmMagicRotation();
          return;
        }

        if (state.selectedMagicPivot && isSameCell(state.selectedMagicPivot, [r, c])) {
          cancelSelectedCard();
          showToast("Magie quittée.");
          return;
        }

        const island = islandAt(r, c);

        if (!island) {
          showToast("Choisissez une case appartenant à une île.");
          return;
        }

        if (state.selectedIslandId !== island.id || !isSameCell(state.selectedMagicPivot, [r, c])) {
          state.selectedIslandId = island.id;
          state.selectedMagicPivot = [r, c];
          state.magicHoverIslandId = null;
          state.magicHoverPivot = null;
          state.magicHoverPreviewCells = null;
          state.magicHoverPreviewValid = false;
          state.selectedCharId = null;
          state.reachable = new Set();
          state.magicPreviewDirection = 0;
          state.magicPreviewSteps = 0;
          state.magicSurvolBase = false;
          state.magicPreviewCells = island.cells.map(([ir, ic]) => [ir, ic]);
          state.magicPreviewValid = true;
          renderAll();
          const auDoigt = window.matchMedia?.("(hover: none) and (pointer: coarse)")?.matches;
          showToast(!auDoigt
            ? "Pivot choisi : survolez une position colorée ou un bouton de rotation, puis cliquez pour tourner."
            : window.ILYOS_APERCU_TACTILE?.actif?.() !== false
              ? "Pivot choisi : touchez une position colorée pour la voir, puis encore pour tourner."
              : "Pivot choisi : touchez une position colorée ou un bouton de rotation pour tourner.");
          return;
        }

        if (state.magicPreviewSteps) {
          confirmMagicRotation();
        } else {
          showToast("Tournez d’abord l’île pour prévisualiser sa nouvelle position.");
        }
      }

      function rotateSelectedIsland(direction) {
        if (state.phase === "PLACE_ISLAND" && state.placementCells) {
          const origin = state.placementCells[state.placementOriginIndex] || state.placementCells[0] || [0, 0];
          let rotated = state.placementCells.map(([r, c]) => {
            const dr = r - origin[0];
            const dc = c - origin[1];
            return direction === 1
              ? [origin[0] + dc, origin[1] - dr]
              : [origin[0] - dc, origin[1] + dr];
          });

          // recentre uniquement visuellement pour garder de petites coordonnées,
          // sans casser le fait que la souris reste sur une case de l'île.
          const minR = Math.min(...rotated.map(c => c[0]));
          const minC = Math.min(...rotated.map(c => c[1]));
          rotated = rotated.map(([r, c]) => [r - minR, c - minC]);
          const oldOrigin = rotated[state.placementOriginIndex];
          if (!oldOrigin) {
            state.placementOriginIndex = 0;
          } else {
            // conserver le même index d'origine après recentrage
            state.placementOriginIndex = Math.max(0, state.placementOriginIndex);
          }
          state.placementCells = rotated;
          // Purement informatif (panneau "Rotation : X°") : ne change rien à la
          // forme réellement posée, déjà entièrement portée par placementCells.
          state.placementRotationSteps = ((state.placementRotationSteps || 0) + direction + 4) % 4;
          renderTurnContext();

          if (state.hoverAnchor) {
            updatePlacementPreview(state.hoverAnchor[0], state.hoverAnchor[1]);
            if (kaykit3D) {
              kaykit3D.lastStateSignature = "";
              scheduleKayKitSync();
            }
            playSfx("rotate");
          } else {
            renderBoard();
            scheduleKayKitSync();
          }
          return;
        }

        if (!(state.phase === "ACTION" && state.selectedActionType === "MAGIC")) return;

        if (!state.selectedIslandId || !state.selectedMagicPivot) {
          showToast("Cliquez d’abord sur une case de l’île à faire tourner.");
          return;
        }

        let nextSteps = ((state.magicPreviewSteps || 0) + direction) % 4;
        if (nextSteps < 0) nextSteps = 3;

        state.magicPreviewSteps = nextSteps;
        updateMagicPreview();
        renderAll();
        /* renderAll() ne redessine que le HTML/HUD — jamais la scène 3D, qui
           n'est resynchronisée que par un appel explicite à ce planificateur.
           La branche île de cette même fonction l'appelle ; celle-ci ne le
           faisait pas, donc la rotation changeait bien l'état (magicPreviewCells)
           mais le fantôme 3D restait figé jusqu'à ce qu'un tout autre événement
           (un survol du plateau) déclenche un sync — d'où l'impression qu'il
           fallait cliquer deux fois pour voir tourner l'île. */
        if (kaykit3D) scheduleKayKitSync();
        playSfx("rotate");

        if (!nextSteps) {
          showToast("Rotation remise à 0°.");
        } else if (state.magicPreviewValid) {
          showToast(`Aperçu : ${nextSteps * 90}°. Cliquez sur une case de l’aperçu pour valider.`);
        } else {
          refuserAction("Cette rotation est impossible depuis cette case pivot.");
        }
      }

      // Miroir horizontal de l'île en cours de pose : la rotation seule ne
      // peut pas transformer une forme chirale (ex. le "Serpent" en S) en son
      // symétrique (en Z) — il faut un vrai flip. Uniquement disponible en
      // pose (pas de flip sur une île déjà posée via la magie).
      function flipSelectedIsland() {
        if (!(state.phase === "PLACE_ISLAND" && state.placementCells)) return;

        const origin = state.placementCells[state.placementOriginIndex] || state.placementCells[0] || [0, 0];
        let flipped = state.placementCells.map(([r, c]) => [r, origin[1] - (c - origin[1])]);

        // recentre pour garder de petites coordonnées, comme rotateSelectedIsland.
        const minR = Math.min(...flipped.map(c => c[0]));
        const minC = Math.min(...flipped.map(c => c[1]));
        flipped = flipped.map(([r, c]) => [r - minR, c - minC]);
        state.placementCells = flipped;

        if (state.hoverAnchor) {
          updatePlacementPreview(state.hoverAnchor[0], state.hoverAnchor[1]);
          if (kaykit3D) {
            kaykit3D.lastStateSignature = "";
            scheduleKayKitSync();
          }
          playSfx("rotate");
        } else {
          renderBoard();
          scheduleKayKitSync();
        }
      }

      function cancelSelectedCard() {
        if (state.phase !== "ACTION") return;
        clearUnifiedPushOptions();
        state.pendingDirectMoveTarget = null;
        state.selectedActionCardId = null;
        state.selectedActionType = null;
        state.selectedActionCount = 1;
        state.selectedCharId = null;
        state.selectedIslandId = null;
        state.magicHoverIslandId = null;
        state.magicHoverPivot = null;
        state.magicHoverPreviewCells = null;
        state.magicHoverPreviewValid = false;
        state.actionHoverCell = null;
        state.smartHoverType = null;
        state.smartHoverPath = [];
        clearMagicPreview();
        state.reachable = new Set();
        state.phase = "ACTION_SELECT";
        resetKayKitPointerFeedback();
        renderAll();
      }

      function renderScores() {
        // HUD V2 (Prompt 3/3) : #scoreList a été supprimé (remplacé par les
        // couronnes compactes de #hudV2Top) — cette fonction n'a plus de
        // cible et ne fait plus rien, sans casser availableActionCount() ni
        // les autres lectures qui en dépendent ailleurs.
        if (!els.scoreList) return;
        els.scoreList.innerHTML = "";
        state.players.forEach((p, i) => {
          const card = document.createElement("div");
          card.className = "score-card"
            + (i === state.currentPlayer ? " active" : "")
            + (state.scoreAnimationPlayerId === p.id ? " score-updated" : "");
          card.style.setProperty("--pcolor", p.color);
          card.innerHTML = `
          <strong>
            <span class="name-wrap" data-icon="${p.icon}"><span>${p.name}</span></span>
            <span class="score-value">${p.score}/3</span>
          </strong>
          <div class="score-actions" aria-label="Stock d’actions de ${p.name}">
            <span title="Déplacements disponibles"><em>D</em><b>${availableActionCount("MOVE", p)}</b></span>
            <span title="Poussées disponibles"><em>P</em><b>${availableActionCount("PUSH", p)}</b></span>
            <span title="Magies disponibles"><em>M</em><b>${availableActionCount("MAGIC", p)}</b></span>
          </div>
          <small>${state.characters.filter(ch => proprietaireGardien(ch) === p.id).length} gardien(s)</small>
        `;
          els.scoreList.appendChild(card);
        });
      }


      function renderDeckDisplay() {
        if (!els.deckDisplay) return;

        // Tour du CPU : on garde la main et les piles du joueur humain.
        const p = joueurDuDock() || currentPlayer();
        const deckLeft = p.deck.length;
        const discardCount = p.discard.length;
        const mode = state.deckAnimationMode || "";
        // Cartes avancées gardées du tour d'avant : pas « piochées » (rotation-paquet.js).
        const visibleCards = (p.hand || []).filter(card => !card.gardee).slice(0, 5);

        /* Une carte forte de la Rotation (Élan…) s'affiche comme son type de
           base : ACTIONS.ELAN.type === "MOVE" (rotation-paquet.js). */
        const cards = visibleCards.map((card, index) => `
        <span
          class="v64-mini-card action-${(ACTIONS[card.action]?.type || card.action).toLowerCase()}${ACTIONS[card.action]?.type ? " carte-forte" : ""} ${mode === "deal" ? "deal-card" : ""} ${mode === "discard" ? "discard-card" : ""}"
          style="--card-index:${index}"
          data-action="${card.action}"
          title="${ACTIONS[card.action]?.name || card.action}"
          aria-label="${ACTIONS[card.action]?.name || card.action}"
        ></span>
      `).join("");

        const lastDiscard = p.discard?.[p.discard.length - 1];
        const lastDiscardLabel = lastDiscard ? ACTIONS[lastDiscard.action]?.name : "Aucune";
        els.deckDisplay.innerHTML = `
        <div class="v64-deck-summary v66-deck-summary" aria-label="Pioche, main et défausse">
          <span class="v64-deck-count"><b>${deckLeft}</b><small>Pioche</small></span>
          <div class="v64-mini-hand" aria-label="${p.hand.length} cartes en main">
            <small class="v64-mini-hand-label">Main · ${p.hand.length}</small>
            ${cards || `<small class="v64-mini-hand-empty">Nouvelle main au prochain tour</small>`}
          </div>
          <span class="v64-deck-count" title="Dernière défausse : ${lastDiscardLabel}"><b>${discardCount}</b><small>Défausse</small></span>
        </div>
      `;
      }

      function renderStats() {
        const p = joueurDuDock() || currentPlayer();
        els.deckCount.textContent = p.deck.length;
        els.handCount.textContent = p.hand.length;
        els.discardCount.textContent = p.discard.length;
        els.islandCount.textContent = state.islands.filter(is => is.owner === p.id).length;
      }

      function renderControls() {
        const aiLocked = isCurrentPlayerAI()
          || state.aiThinking
          || (state.onlineMode && !canLocalPlayerAct());
        const canRotatePlacement = !aiLocked && state.phase === "PLACE_ISLAND";
        const canRotateMagic = !aiLocked && state.phase === "ACTION" && state.selectedActionType === "MAGIC" && !!state.selectedIslandId && !!state.selectedMagicPivot;
        const canCancel = !aiLocked && (state.phase === "PLACE_ISLAND" || state.phase === "SMART_CHAR" || (state.phase === "ACTION" && !!state.selectedActionType) || state.phase === "DROP_TREASURE" || state.phase === "PICKUP_CROWN" || !!state.undoHistory?.length);
        const canEndFromSelection = state.phase === "SMART_CHAR" || (state.phase === "ACTION" && !!state.selectedActionType);
        const canEnd = obligationIleRemplie() && (state.phase === "ACTION_SELECT" || canEndFromSelection);
        els.rotateLeftBtn.disabled = !(canRotatePlacement || canRotateMagic);
        els.rotateRightBtn.disabled = !(canRotatePlacement || canRotateMagic);
        // Le miroir n'a de sens que pour une forme chirale (ex. Serpent) : les
        // autres formes n'ont rien à retourner, le bouton reste donc masqué.
        const currentShapeFlippable = !!(state.selectedIslandShape && SHAPES[state.selectedIslandShape]?.flippable);
        const canFlipPlacement = canRotatePlacement && currentShapeFlippable;
        if (els.flipBtn) {
          els.flipBtn.disabled = !canFlipPlacement;
          els.flipBtn.classList.toggle("hidden", !currentShapeFlippable);
        }
        const islandRotate = document.getElementById("hudV2IslandRotate");
        if (islandRotate) {
          islandRotate.classList.toggle("hidden", !canRotatePlacement);
          islandRotate.setAttribute("aria-hidden", canRotatePlacement ? "false" : "true");
        }
        els.cancelCardBtn.disabled = !canCancel;
        // Désélectionner (rien n'est encore consommé) et annuler la dernière
        // action (undoHistory réellement non vide) sont deux idées différentes :
        // le libellé du bouton ne doit jamais les confondre.
        if (state.phase === "PLACE_ISLAND") {
          els.cancelCardBtn.textContent = "Changer d’île";
          els.cancelCardBtn.title = "Quitter le placement sans poser cette île";
        } else if (state.phase === "ACTION" && state.selectedActionType) {
          els.cancelCardBtn.textContent = "Quitter l’action";
          els.cancelCardBtn.title = `Quitter ${ACTIONS[state.selectedActionType].name.toLowerCase()} sans consommer d’action`;
        } else if (state.phase === "SMART_CHAR") {
          els.cancelCardBtn.textContent = "Désélectionner";
          els.cancelCardBtn.title = "Désélectionner ce gardien";
        } else if (["DROP_TREASURE", "PICKUP_CROWN"].includes(state.phase)) {
          els.cancelCardBtn.textContent = "Quitter le choix";
          els.cancelCardBtn.title = "Revenir au choix des actions";
        } else if (state.undoHistory?.length) {
          els.cancelCardBtn.textContent = state.undoHistory.length > 1
            ? `↶ Annuler dernière action (${state.undoHistory.length})`
            : "↶ Annuler dernière action";
          els.cancelCardBtn.title = "Revenir avant la dernière action exécutée";
        } else {
          els.cancelCardBtn.textContent = "Annuler";
          els.cancelCardBtn.title = "";
        }
        els.endTurnBtn.disabled = aiLocked || !canEnd;
        els.endTurnBtn.classList.toggle("selection-will-cancel", canEndFromSelection && canEnd);
        // Prêt à conclure : île posée, aucune sélection en cours à abandonner.
        // Légère mise en avant, jamais un second libellé — le bouton reste
        // toujours "Fin du tour" (voir title pour la raison d'un blocage).
        els.endTurnBtn.classList.toggle("end-turn-ready", canEnd && state.phase === "ACTION_SELECT");
        els.endTurnBtn.textContent = "Fin du tour";
        if (state.draft) {
          els.endTurnBtn.title = "La partie commence une fois la mise en place terminée.";
        } else if (!obligationIleRemplie()) {
          els.endTurnBtn.title = "Posez d’abord une île.";
        } else if (state.phase === "PLACE_SPAWN") {
          els.endTurnBtn.title = "Terminez d’abord l’invocation obligatoire.";
        } else if (["DROP_TREASURE", "PICKUP_CROWN"].includes(state.phase)) {
          els.endTurnBtn.title = "Terminez ou quittez d’abord ce choix.";
        } else {
          els.endTurnBtn.title = canEndFromSelection ? "La sélection en cours sera simplement abandonnée." : "Terminer le tour.";
        }
      }

      /* Fiche de l'unité : noms et couleurs viennent de l'état, qui peut
         arriver du réseau. Tout passe par textContent et style, jamais par
         innerHTML : un nom reste un nom, quoi qu'il contienne. */
      function ficheUnite(icone, lignes) {
        const icon = document.createElement("div");
        icon.className = "big-icon";
        icon.textContent = icone;
        const paragraphes = lignes.map(morceaux => {
          const ligne = document.createElement("p");
          morceaux.forEach(morceau => {
            if (typeof morceau === "string") {
              ligne.append(morceau);
              return;
            }
            const el = document.createElement(morceau.balise);
            el.textContent = morceau.texte;
            if (morceau.couleur) el.style.color = morceau.couleur;
            ligne.append(el);
          });
          return ligne;
        });
        els.unitCard.replaceChildren(icon, ...paragraphes);
      }

      function renderUnitCard() {
        const ch = characterById(state.selectedCharId);
        if (ch?.neutre) {
          els.unitCard.classList.remove("empty");
          ficheUnite("💀", [
            [{ balise: "b", texte: "Minion neutre", couleur: "#d8d2c4" }],
            ["N'appartient à personne : chaque joueur le joue pendant son tour"],
            ["Porte et passe les couronnes, mais ne marque jamais"]
          ]);
          return;
        }
        if (ch) {
          const p = state.players[proprietaireGardien(ch)];
          els.unitCard.classList.remove("empty");
          ficheUnite(p.icon, [
            [{ balise: "b", texte: `Gardien de ${p.name}`, couleur: p.color }],
            ["Déplacement : 1 case orthogonale par action"],
            ["Poussée : toutes les cibles alignées glissent du nombre de poussées jouées"],
            [characterCarriesCrown(ch.id) ? "Porte une couronne" : "Gardien standard"]
          ]);
          return;
        }

        const island = state.islands.find(is => is.id === state.selectedIslandId);
        if (island) {
          const owner = state.players[island.owner];
          els.unitCard.classList.remove("empty");
          ficheUnite("🏝️", [
            [{ balise: "b", texte: "Île" }],
            ["Propriétaire : ", { balise: "span", texte: owner.name, couleur: owner.color }],
            [`Taille : ${island.cells.length} case(s)`],
            ["Magie : choisissez une case pivot, tournez avec la molette / Q / S, puis cliquez sur l’aperçu."]
          ]);
          return;
        }

        els.unitCard.classList.add("empty");
        ficheUnite("☁️", [["Sélectionnez un gardien ou une île pour afficher ses informations."]]);
      }


      function cornerCrownCellsForVillage(village) {
        if (!village) return [];
        const cells = [[village.r, village.c]];

        cells.push(
          village.r === 0
            ? [1, village.c]
            : [GRID - 2, village.c]
        );

        cells.push(
          village.c === 0
            ? [village.r, 1]
            : [village.r, GRID - 2]
        );

        return cells;
      }

      function crownValidationCellsForPlayer(player) {
        if (!player) return [];
        const unique = new Map();

        villagesForPlayer(player).forEach(village => {
          cornerCrownCellsForVillage(village).forEach(([r, c]) => {
            unique.set(key(r, c), [r, c]);
          });
        });

        return [...unique.values()];
      }

      function isCrownValidationCell(player, r, c) {
        return crownValidationCellsForPlayer(player)
          .some(([vr, vc]) => vr === r && vc === c);
      }

      function canValidateCrownPoint(char) {
        return false;
      }

      /*
       * L'ancien système de traits et de sorties est volontairement supprimé.
       * Cette fonction reste vide afin de préserver les appels de rendu existants.
       */
      function renderExitGates() { }

      function validateCrownPoint(char, options = {}) {
        const { fromAI = false } = options;

        if (!state || !char || state.winner !== null) return false;
        if (!fromAI) showToast("La couronne sera validée si elle est encore dans votre village au début de votre prochain tour.");
        return false;

        /* Compatibilité conservée : ancien flux volontairement inaccessible. */

        const player = joueurDuGardien(char);
        const artifact = artifactCarriedBy(char.id);

        if (char.player !== state.currentPlayer) {
          if (!fromAI) showToast("Ce gardien n’appartient pas au joueur actif.");
          return false;
        }

        if (!artifact) {
          if (!fromAI) refuserAction("Ce gardien ne porte pas de couronne.");
          return false;
        }

        if (!isCrownValidationCell(player, char.r, char.c)) {
          if (!fromAI) showToast("Placez le porteur sur une des 3 cases de votre coin.");
          return false;
        }

        if (availableActionCount("MOVE") < 1) {
          if (!fromAI) showToast("Il faut encore 1 déplacement pour valider la couronne.");
          return false;
        }

        saveUndoSnapshot();

        if (consumeAvailableActions("MOVE", 1) < 1) {
          discardLastUndoSnapshot();
          if (!fromAI) showToast("Aucun déplacement disponible.");
          return false;
        }

        state.selectedActionCardId = null;
        state.selectedActionType = null;
        state.selectedActionCount = 1;
        state.selectedCharId = null;
        state.selectedIslandId = null;
        state.smartHoverType = null;
        state.smartHoverPath = [];
        state.actionHoverCell = null;
        state.reachable = new Set();
        state.phase = "ACTION_SELECT";

        queueKayKitActionAnimation(char.id, "victory", 1200);
        animateCellPulse(char.r, char.c, "crown-burst");
        playSfx("crown");
        scoreCrownForPlayer(player, char, false, artifact);
        renderAll();
        return true;
      }

      /* RÈGLE du point : le score, la victoire, la couronne et le gardien.
         Tout ce qui se voit ou s'entend est annoncé (reglesAnnoncer,
         regles.js) et présenté par presenterPoint / presenterVictoire, plus
         bas ; en simulation, rien n'est présenté. Les annonces partent aux
         mêmes moments que l'ancienne présentation : le gardien et la couronne
         sont encore à leur place quand le point se montre. */
      function scoreCrownForPlayer(player, char, throughExit = false, artifact = artifactCarriedBy(char?.id), { immediat = false, auVillage = false } = {}) {
        player.score++;
        /* Couronnes communes (2 contre 2, diagonale d'équipe) : le coéquipier
           marque avec lui, la victoire est celle de l'équipe. */
        const coequipier = gardiensPartages()
          ? state.players.find(j => j.id !== player.id && memeEquipe(j.id, player.id))
          : null;
        if (coequipier) coequipier.score = player.score;
        reglesAnnoncer({
          type: "point",
          joueur: player.id,
          coequipier: coequipier ? coequipier.id : null,
          gardienId: char ? char.id : null,
          score: player.score,
          sortie: !!(throughExit && char),
          immediat,
          auVillage
        });
        if (artifact) artifact.carrierId = null;
        if (throughExit && char) respawnCharacter(char);

        if (player.score >= 3) {
          state.winner = player.id;
          reglesAnnoncer({ type: "victoire", joueur: player.id, coequipier: coequipier ? coequipier.id : null, gardienId: char ? char.id : null });
        } else {
          // Le gardien qui valide une couronne reste sur son village. Seul le
          // mode personnalisé peut rétablir l'ancienne règle, où il quittait
          // le jeu (gardienRetireAuPoint, rules-core.js) ; jamais sur la
          // couronne gagnante, pour ne pas le faire disparaître pendant sa
          // propre célébration de victoire.
          if (char && !throughExit && gardienRetireAuPoint()) removeCharacterFromGame(char);
          resetArtifactObject(artifact);
        }
      }

      function presenterPoint(evenement) {
        const player = state.players.find(j => j.id === evenement.joueur);
        if (!player) return;
        const char = evenement.gardienId === null ? null
          : (state.characters || []).find(g => g.id === evenement.gardienId) || null;
        const coequipier = evenement.coequipier === null ? null : state.players.find(j => j.id === evenement.coequipier);
        if (char && evenement.auVillage) {
          queueKayKitActionAnimation(char.id, "victory", 1200);
          animateCellPulse(char.r, char.c, "crown-burst");
          playSfx("crown");
        }
        triggerScoreAnimation(player.id);
        if (coequipier) triggerScoreAnimation(coequipier.id);
        if (char) playCrownScore(char.id);
        // Poids du point : secousse moyenne, vibration, hameau qui s'illumine.
        kaykitChoc(2);
        kaykitHameauEclat(player.id);
        // La couronne rejoint sa place dans le HUD (fin-partie.js), avec un
        // bandeau « Couronne validée » qui remplace la notification.
        const celebree = couronneCelebrer(player, char);
        const nomCamp = coequipier ? `${player.name} et ${coequipier.name}` : player.name;
        if (evenement.sortie) {
          showToast(`${player.name} sort avec la couronne et marque un point ! (${player.score}/3)`);
        } else if (!celebree) {
          showToast(coequipier
            ? `${nomCamp} valident une couronne pour l’équipe ! (${player.score}/3)`
            : evenement.immediat ? `${player.name} valide une couronne en arrivant au village ! (${player.score}/3)`
              : `${player.name} valide une couronne au début de son tour ! (${player.score}/3)`);
        }
      }

      // Célébration sur le plateau AVANT l'écran de victoire : les gardiens
      // gagnants fêtent le résultat pendant que l'interface se prépare.
      function presenterVictoire(evenement) {
        const player = state.players.find(j => j.id === evenement.joueur);
        if (!player) return;
        const char = evenement.gardienId === null ? null
          : (state.characters || []).find(g => g.id === evenement.gardienId) || null;
        const coequipier = evenement.coequipier === null ? null : state.players.find(j => j.id === evenement.coequipier);
        playVictoryCelebration(player.id);
        // Le coup gagnant se voit avant l'écran de fin : rapproché + ralenti.
        if (char) kaykitMomentVictoire(char.r, char.c);
        setTimeout(() => showVictory(player, coequipier
          ? `${player.name} et ${coequipier.name} ont validé trois couronnes ensemble et prennent le contrôle d’ILYOS.`
          : null), char ? 1700 : 450);
      }

      reglesAbonner("point", presenterPoint);
      reglesAbonner("victoire", presenterVictoire);

      function resolveArtifactForCharacter(char) {
        if (!characterCarriesCrown(char.id)) {
          const looseArtifact = looseArtifactAt(char.r, char.c);
          if (looseArtifact && giveArtifactToCharacter(looseArtifact, char)) {
            const nom = joueurDuGardien(char).name;
            kaykitApresRamassage(char.id, () => showToast(`${nom} récupère une couronne !`));
          }
        }

        /* Le point sera vérifié et accordé au début du prochain tour du porteur. */
      }

      async function endTurn(force = false) {
        if (!state || state.winner !== null || state.turnTransitioning) return;
        if (!force && state.phase !== "ACTION_SELECT") {
          const cancellableSelection = obligationIleRemplie()
            && (state.phase === "SMART_CHAR" || (state.phase === "ACTION" && !!state.selectedActionType));
          if (!cancellableSelection || !prepareActionSwitch()) return;
        }

        if (!obligationIleRemplie()) {
          if (force) {
            createAutomaticIslandAndSpawn(state.currentPlayer, true);
          } else {
            showToast("Vous devez poser une île avant de terminer le tour.");
            return;
          }
        }

        clearUnifiedPushOptions();
        state.pendingDirectMoveTarget = null;

        state.turnTransitioning = true;
        stopTurnTimer();
        aiRunToken++;
        state.aiThinking = false;
        state.timerExpiring = false;
        state.inputLocked = true;
        els.gameScreen.classList.remove("ai-turn");
        resetKayKitPointerFeedback();

        const p = currentPlayer();

        /*
         * Les cartes restent visibles pendant leur trajet vers la défausse.
         */
        if ((p.hand || []).length) {
          state.deckAnimationMode = "discard";
          renderDeckDisplay();
          await sleep(620);
        }

        p.stash ||= { MOVE: 0, PUSH: 0, MAGIC: 0 };

        /*
         * Chaque carte fraîche non utilisée devient une action stockée,
         * dans la limite de cinq actions par type. La carte elle-même va
         * quand même dans la défausse.
         */
        ["MOVE", "PUSH", "MAGIC"].forEach(type => {
          const unusedFresh = unusedCardsOfType(type, p).length;
          p.stash[type] = Math.min(
            5,
            storedActionCount(type, p) + unusedFresh
          );
        });

        const cardsToDiscard = p.hand.map(card => ({
          ...card,
          used: false,
          fromStash: false
        }));

        p.discard.push(...cardsToDiscard);
        p.hand = [];
        state.deckAnimationMode = null;

        // Passage de la main : le même que le moteur (regles.js).
        applyPassageTourCore();

        playSfx("turn");
        beginTurn();
        forceOnlineSync();
      }
      /* Le bilan de fin de partie : une ligne par joueur, une colonne par
         grandeur. Rien n'est calculé ici qui ne soit déjà dans l'état — les
         poussées, chutes et couronnes ramassées viennent des compteurs tenus
         pendant la partie, les îles et le score se lisent directement.

         Construit par le DOM plutôt que par innerHTML : le nom d'un joueur est
         une saisie libre, et textContent règle la question de l'échappement une
         fois pour toutes au lieu d'ajouter un utilitaire qu'on oubliera
         d'appeler la prochaine fois. */
      const BILAN_COLONNES = [
        { titre: "Couronnes", valeur: (joueur) => joueur.score || 0 },
        { titre: "Ramassées", valeur: (joueur, i) => statistiquesDuJoueur(i).couronnes },
        { titre: "Îles posées", valeur: (joueur, i) => ilesPoseesPar(i) },
        { titre: "Poussées", valeur: (joueur, i) => statistiquesDuJoueur(i).poussees },
        { titre: "Chutes", valeur: (joueur, i) => statistiquesDuJoueur(i).chutes }
      ];

      function renderVictoryRecap(vainqueur) {
        if (!els.victoryRecap || !state) return;
        els.victoryRecap.textContent = "";

        const creer = (balise, classe, texte) => {
          const noeud = document.createElement(balise);
          if (classe) noeud.className = classe;
          if (texte !== undefined) noeud.textContent = texte;
          return noeud;
        };

        const table = creer("table");
        const enTete = creer("tr");
        enTete.appendChild(creer("th", null, "Joueur"));
        BILAN_COLONNES.forEach(colonne => enTete.appendChild(creer("th", null, colonne.titre)));
        const thead = creer("thead");
        thead.appendChild(enTete);
        table.appendChild(thead);

        const corps = creer("tbody");
        (state.players || []).forEach((joueur, index) => {
          const ligne = creer("tr");
          if (vainqueur && joueur === vainqueur) ligne.dataset.vainqueur = "";

          const cellNom = creer("td", "bilan-joueur", joueur.name || "Joueur");
          if (joueur.color) cellNom.style.setProperty("--bilan-couleur", joueur.color);
          ligne.appendChild(cellNom);

          BILAN_COLONNES.forEach(colonne => {
            const valeur = colonne.valeur(joueur, index);
            ligne.appendChild(creer("td", valeur ? null : "bilan-zero", String(valeur)));
          });
          corps.appendChild(ligne);
        });
        table.appendChild(corps);

        const defilement = creer("div", "victory-recap-defilement");
        defilement.appendChild(table);
        els.victoryRecap.appendChild(defilement);
        // Pas de ligne de durée ici : la pastille #victoryStats juste au-dessus
        // annonce déjà les tours et les manches.
      }

      /* Fin par plateau saturé : personne n'a atteint trois couronnes, on
         départage au décompte. L'écran de victoire est réutilisé tel quel, avec
         un texte qui dit d'où vient la fin — sans quoi le joueur croirait à un
         bug. */
      function terminerPartiePlateauPlein() {
        if (ilyosSimulationActive) return;
        stopTurnTimer();
        const nul = state.winner === MATCH_NUL;
        const gagnant = nul ? null : state.players[state.winner];
        const scores = state.players.map(p => `${p.name} ${p.score || 0}`).join(" · ");
        // Qui ne peut plus poser : le joueur qui prenait la main (finParPoseImpossible).
        const bloque = currentPlayer();
        const cause = plateauSansPlace() ? "Plus aucune île ne peut être posée"
          : `${bloque ? bloque.name : "Un joueur"} ne peut plus poser d'île`;
        // Départage (vainqueurAuxCouronnes) : couronnes à égalité, mais le
        // vainqueur portait une couronne plus près de son village.
        const departage = !nul && state.players.some(p =>
          !memeEquipe(p.id, gagnant.id) && (p.score || 0) === (gagnant.score || 0));
        const raison = departage
          ? `couronnes à égalité, mais une couronne était plus proche de son village`
          : `au décompte des couronnes`;
        showToast(nul
          ? `${cause} : match nul (${scores}).`
          : `${cause} : ${gagnant.name} l'emporte ${departage ? "au départage" : "au décompte"} (${scores}).`);
        setTimeout(() => {
          if (nul) showEgalite(scores);
          else showVictory(gagnant, `${cause}. ${gagnant.name} l'emporte : ${raison}.`);
        }, 450);
      }

      /* Pastille du bilan. Un but compté en manches se juge à l'OUVERTURE du
         tour qui suit la dernière : ce tour-là n'a pas été joué. */
      function bilanDuree() {
        const max = state.rotation?.manches;
        const depasse = max && state.round > max;
        return { tours: depasse ? max * state.players.length : state.turn, manches: depasse ? max : state.round };
      }
      const bilanDureeTexte = () => `${bilanDuree().tours} tours • ${bilanDuree().manches} manches`;

      /* Le score dans l'unité du but : les buts sans couronnes n'ont pas
         tous une cible, et « 87/3 » ne voulait rien dire. */
      function bilanScoreTexte(player) {
        const score = player.score || 0;
        if (butMoisson()) return ` • Cristaux ${score}/${state.rotation.cible || MOISSON_CIBLE}`;
        if (butTerritoire() || contrats()) return ` • ${score} point${score > 1 ? "s" : ""}`;
        if (butTraversee() || butPelerin()) return "";
        return ` • Score ${score}/${rotationCible()}`;
      }

      function showEgalite(scores, texte = "Plus aucune île ne peut être posée, et rien ne départage les couronnes.") {
        stopTurnTimer();
        aiRunToken++;
        els.gameScreen.classList.remove("ai-turn");

        /* PLAN FINAL — avant que la fenêtre ne s'ouvre.

           On recule sur tout l'archipel pour que le dernier état du plateau
           reste lisible derrière elle, et les bandes accompagnent la bascule
           « on ne joue plus ». Priorité 3 : rien ne peut voler ce cadre.

           Pas de travelling tournant, volontairement : la fenêtre de victoire
           couvre l'écran et l'aurait masqué. Un mouvement que personne ne voit
           n'est pas un mouvement. */
        kaykitFollowCell(CENTER.r, CENTER.c, {
          force: true, duration: 1200, priorite: 3, maintien: 4000
        });
        kaykitBandesCinema(true, 4000);

        els.victoryStats.textContent = `${bilanDureeTexte()} • ${scores}`;
        renderVictoryRecap(null);
        // Titre plein écran puis bandeau à onglets (fin-partie.js).
        finPartieOuvrir({
          ton: "egalite",
          titre: "MATCH NUL",
          kicker: "PERSONNE NE PREND ILYOS",
          texte
        });
        defaitesFinPartie(null);
        progressionFinPartie(null);
        if (!state.onlineMode) clearLocalSession();
        playSfx("draw");
      }

      function showVictory(player, texte = null) {
        stopTurnTimer();
        aiRunToken++;
        els.gameScreen.classList.remove("ai-turn");

        /* PLAN FINAL — avant que la fenêtre ne s'ouvre.

           On recule sur tout l'archipel pour que le dernier état du plateau
           reste lisible derrière elle, et les bandes accompagnent la bascule
           « on ne joue plus ». Priorité 3 : rien ne peut voler ce cadre.

           Pas de travelling tournant, volontairement : la fenêtre de victoire
           couvre l'écran et l'aurait masqué. Un mouvement que personne ne voit
           n'est pas un mouvement. */
        kaykitFollowCell(CENTER.r, CENTER.c, {
          force: true, duration: 1200, priorite: 3, maintien: 4000
        });
        kaykitBandesCinema(true, 4000);


        /* Le joueur de cet appareil a-t-il perdu ? Contre l'IA ou en ligne
           seulement : en duel local sur un même écran, la fenêtre salue le
           vainqueur, qui est assis là. Une défaite n'a pas la fanfare ni la
           lumière dorée de la victoire : même fenêtre, ton éteint. */
        const joueurAppareil = progressionJoueurDeLAppareil();
        const defaite = !!joueurAppareil
          && (state.onlineMode || player.isAI)
          && !memeEquipe(player.id, joueurAppareil.id);
        const nomCamp = gardiensPartages()
          ? (player.id % 2 === 0 ? "ÉQUIPE OR" : "ÉQUIPE VIOLETTE")
          : String(player.name || "").toLocaleUpperCase("fr-FR");
        els.victoryStats.textContent = bilanDureeTexte() + bilanScoreTexte(player);
        renderVictoryRecap(player);
        // Titre plein écran (2 s) puis bandeau à onglets (fin-partie.js).
        finPartieOuvrir({
          ton: defaite ? "defaite" : "victoire",
          vainqueur: player,
          titre: defaite ? "DÉFAITE" : "VICTOIRE",
          kicker: defaite ? `${nomCamp} PREND ILYOS` : `${nomCamp} · SOUVERAIN D’ILYOS`,
          texte: texte || (butBalises()
            ? `${defaite ? `${player.name} : ` : ""}${player.score} points de balises en ${state.turn} tours.`
            : butEffondrement()
            ? `${defaite ? `${player.name} : ` : ""}${player.score} gardiens adverses tombés en ${state.turn} tours.`
            : defaite ? `${player.name} a validé trois couronnes en ${state.turn} tours.`
              : `Trois couronnes validées en ${state.turn} tours.`)
        });
        // Humain vainqueur de l'Expert : la défaite est archivée et s'exporte d'un clic.
        defaitesFinPartie(player);
        // Profil de l'appareil : XP et niveau, dans l'onglet Progression.
        progressionFinPartie(player);

        if (!state.onlineMode) clearLocalSession();
        playSfx(defaite ? "defeat" : "victory");
      }

      function resetToSetup() {
        stopTurnTimer();
        aiRunToken++;
        if (state?.onlineMode) closeOnlineNetwork(false);
        els.gameScreen.classList.remove("ai-turn");
        state = null;
        pendingVisualMode = "alternative";
        applyVisualMode("alternative");
        els.victoryModal.classList.add("hidden");
        els.victoryModal.classList.remove("victory-visible");
        els.rulesModal.classList.add("hidden");
        els.gameScreen.classList.add("hidden");
        els.setupScreen.classList.remove("hidden");
        renderSetupFields();
        defaitesMajAcces();
      }

