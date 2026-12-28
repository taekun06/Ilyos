      /* =====================================================================
         MODE ROTATION — couche DECKBUILDING : le marché du sanctuaire.

         Règles (une ligne chacune, transposables telles quelles en jeu de
         plateau) :
         — À côté du plateau, 3 cartes du marché, face visible, communes.
         — Une fois par tour, tu en achètes une pour 2 cartes (même prix et
           même ordre de paiement qu'une île payante : Déplacer, puis
           Pousser, puis Magie). Elle va dans ta défausse ; la place se
           remplit aussitôt.
         — Affiner : en achetant, tu peux exiler un Déplacer de ta défausse.
           Le paquet ne descend jamais sous 8 cartes.
         — Élan : ajoute 2 Déplacer à ta réserve ; Bélier : ajoute 2 Pousser
           à ta réserve (Taekun, 2026-11-21). Jouée, la carte part aussitôt à
           la défausse ; les 2 cartes ajoutées suivent la règle de la réserve
           (5 par type au plus) et disparaissent une fois jouées.
         — Arcane vaut 2 Magie : elle se joue en premier, peut se jouer en
           deux fois dans le tour, et ne va jamais en réserve.

         Les cartes fortes portent leur propre nom d'action (ELAN, BELIER,
         ARCANE) : la réserve physique et l'ancien code les ignorent donc
         d'office. Seuls availableActionCount et consumeAvailableActions les
         comptent, enveloppés ici : l'IA, qui ne lit les cartes que par ces
         deux fonctions, en profite sans rien savoir de plus.
         ===================================================================== */
      const PAQUET_CARTES = {
        ELAN: { type: "MOVE", valeur: 2, reserve: true, nom: "Élan", effet: "+2 Déplacer en réserve", texte: "Ajoute 2 Déplacer à votre réserve." },
        BELIER: { type: "PUSH", valeur: 2, reserve: true, nom: "Bélier", effet: "+2 Pousser en réserve", texte: "Ajoute 2 Pousser à votre réserve." },
        ARCANE: { type: "MAGIC", valeur: 2, nom: "Arcane", effet: "Vaut 2 Magie", texte: "Compte comme deux Magie." },
        /* Bond (doc des nouvelles cartes, validé par Taekun) : vaut 1
           Déplacer, ou un SAUT par-dessus une case (gardien, œuf ou vide)
           vers la case juste derrière, sur une île libre. */
        BOND: { type: "MOVE", valeur: 1, saut: true, nom: "Bond", effet: "Saute par-dessus une case", texte: "Saute par-dessus une case." },
        /* Cartes à POUVOIR (doc des nouvelles cartes, cochées par Taekun le
           2026-11-02) : elles ne valent aucune action de base, seulement leur
           effet (rotation-pouvoirs.js). `pouvoir` dit comment elles se jouent :
           « cible » (un gardien puis une case), « gardien » (un gardien),
           « instant » (au clic) ou « choix » (une carte à désigner). */
        ECHANGE: { type: "MOVE", valeur: 1, pouvoir: "cible", marque: "⇄", nom: "Échange", effet: "Échange avec un adversaire collé", texte: "Échange ta place avec un gardien adverse collé au tien." },
        CHARGE: { type: "PUSH", valeur: 1, pouvoir: "cible", marque: "»", nom: "Charge", effet: "Avance puis pousse", texte: "Avance d’une case, puis pousse en force 1." },
        FILEE: { type: "MOVE", valeur: 1, pouvoir: "cible", marque: "⇥", nom: "Filée", effet: "File tout droit", texte: "Avance en ligne droite jusqu’à être bloqué." },
        GRAPPIN: { type: "PUSH", valeur: 1, pouvoir: "cible", marque: "↩", nom: "Grappin", effet: "Tire un gardien aligné", texte: "Tire d’une case vers toi un gardien aligné, jusqu’à 3 cases." },
        SOUFFLE: { type: "PUSH", valeur: 1, pouvoir: "gardien", marque: "✱", nom: "Souffle", effet: "Repousse tous les voisins", texte: "Pousse d’une case tous les gardiens collés au tien." },
        ANCRE: { type: "PUSH", valeur: 1, pouvoir: "gardien", marque: "⚓\uFE0E", nom: "Ancre", effet: "Résiste à la force 1", texte: "Jusqu’à ton prochain tour, ce gardien résiste aux poussées de force 1." },
        INSPIRATION: { type: "MAGIC", valeur: 1, pouvoir: "instant", marque: "✦", nom: "Inspiration", effet: "Pioche 2 cartes", texte: "Pioche 2 cartes." },
        RAPPEL: { type: "MAGIC", valeur: 1, pouvoir: "choix", marque: "↺", nom: "Rappel", effet: "Reprend une carte défaussée", texte: "Reprends en main une carte de ta défausse." },
        OFFRANDE: { type: "MAGIC", valeur: 1, pouvoir: "choix", marque: "⇅", nom: "Offrande", effet: "Exile une carte, pioche-en une", texte: "Exile une carte de ta main, puis pioche-en une." },
        MOVE: { type: "MOVE", valeur: 1, nom: "Déplacer", effet: "1 case" },
        PUSH: { type: "PUSH", valeur: 1, nom: "Pousser", effet: "Force 1" },
        MAGIC: { type: "MAGIC", valeur: 1, nom: "Magie", effet: "Tourne une île" }
      };
      /* Nom et type affichés des cartes fortes (pioche, défausse, infobulles). */
      /* Carte du marché à part (forte ou à pouvoir) : nom d'action propre. */
      function defSpeciale(def) {
        return !!def && (def.valeur > 1 || !!def.saut || !!def.pouvoir);
      }
      /** Petit signe du logo d'une carte du marché (+2, ×2, ↷, ⇄…). */
      function paquetMarque(def) {
        if (!def) return "";
        return def.reserve ? `+${def.valeur}` : def.marque ? def.marque : def.valeur > 1 ? `×${def.valeur}` : def.saut ? "↷" : "";
      }
      Object.entries(PAQUET_CARTES).forEach(([cle, def]) => {
        if (defSpeciale(def)) ACTIONS[cle] = { ...ACTIONS[def.type], name: def.nom, desc: def.effet, type: def.type };
      });
      ACTIONS.BOUE = { name: "Boue", icon: "🟫", desc: "Ne fait rien : affine ton paquet pour t’en débarrasser.", bg: "#5a4a32" };
      /* 40 cartes : 3 au marché et 9 révélées au choix de départ, dont 3
         reviennent sous la pile en duel. */
      const PAQUET_PILE_MARCHE = [
        "ELAN", "ELAN", "ELAN", "ELAN", "BELIER", "BELIER", "BELIER", "BELIER",
        "ARCANE", "ARCANE", "ARCANE", "BOND", "BOND", "BOND",
        "PUSH", "PUSH", "PUSH", "PUSH", "MAGIC", "MAGIC", "MAGIC", "MAGIC",
        // Cartes à pouvoir : deux de chaque.
        "ECHANGE", "ECHANGE", "CHARGE", "CHARGE", "FILEE", "FILEE",
        "GRAPPIN", "GRAPPIN", "SOUFFLE", "SOUFFLE", "ANCRE", "ANCRE",
        "INSPIRATION", "INSPIRATION", "RAPPEL", "RAPPEL", "OFFRANDE", "OFFRANDE"
      ];
      const PAQUET_PRIX = 2;
      const PAQUET_MINIMUM = 8;
      const PAQUET_PAIEMENT = ["MOVE", "PUSH", "MAGIC"];

      function paquetActif(source = state) {
        return !!source?.rotation?.couches?.deckbuilding;
      }

      function carteForte(carte) {
        return !!carte && carte.action in PAQUET_CARTES && defSpeciale(PAQUET_CARTES[carte.action]);
      }

      /** Cartes fortes de ce type encore chargées dans la main. Les cartes
       *  à pouvoir n'en sont pas : elles ne valent aucune action de base. */
      function paquetCartesFortes(type, player) {
        return (player?.hand || []).filter(c => carteForte(c) && !PAQUET_CARTES[c.action].pouvoir && PAQUET_CARTES[c.action].type === type
          && (c.restant ?? PAQUET_CARTES[c.action].valeur) > 0);
      }

      function paquetCharges(type, player) {
        return paquetCartesFortes(type, player).filter(c => !PAQUET_CARTES[c.action].reserve)
          .reduce((total, c) => total + (c.restant ?? PAQUET_CARTES[c.action].valeur), 0);
      }

      /* ---------- Élan et Bélier : +2 cartes en réserve ------------------
         Les cartes ajoutées sont des cartes de base marquées `temporaire` :
         elles vivent dans la réserve (limite de 5 par type) et ne passent
         jamais par la défausse, sinon chaque Élan grossirait le paquet. */
      const PAQUET_RESERVE_MAX = (window.ILYOS_REGLES_RESERVE && window.ILYOS_REGLES_RESERVE.parType) || 5;
      function paquetCartesReserve(type, player) {
        return (player?.hand || []).filter(c => carteForte(c) && PAQUET_CARTES[c.action].reserve
          && PAQUET_CARTES[c.action].type === type);
      }
      function paquetPlaceReserve(type, player) {
        return Math.max(0, PAQUET_RESERVE_MAX - storedActionCount(type, player));
      }
      /** Ce que les Élan / Bélier en main ajouteraient, joués maintenant. */
      function paquetGainReserve(type, player) {
        const total = paquetCartesReserve(type, player)
          .reduce((t, c) => t + PAQUET_CARTES[c.action].valeur, 0);
        return Math.min(total, paquetPlaceReserve(type, player));
      }
      /** Joue un Élan / Bélier : la carte part à la défausse, 2 cartes de
       *  son type entrent dans la réserve. Faux si la réserve est pleine. */
      function paquetJouerReserve(player, carte) {
        const def = PAQUET_CARTES[carte?.action];
        if (!player || !def?.reserve) return false;
        const place = paquetPlaceReserve(def.type, player);
        if (place <= 0) return false;
        paquetDefausserForte(player, carte);
        player.reserveCards = Array.isArray(player.reserveCards) ? player.reserveCards : [];
        for (let i = 0; i < Math.min(def.valeur, place); i++) {
          player.reserveCards.push({ id: `${carte.id}-R${i}-${gameRandom().toString(36).slice(2, 7)}`, action: def.type,
            used: false, fromStash: false, fromReserve: true, temporaire: true });
        }
        storedActionCount(def.type, player); // resynchronise le miroir player.stash
        return true;
      }
      /** Les cartes temporaires jouées disparaissent au lieu d'aller en défausse. */
      function paquetOterTemporaires(player) {
        if (Array.isArray(player?.discard) && player.discard.some(c => c?.temporaire)) {
          player.discard = player.discard.filter(c => !c?.temporaire);
        }
      }

      /** Toutes les cartes du joueur : pioche, main, défausse et réserve. */
      function paquetTaille(player) {
        return ["deck", "hand", "discard", "reserveCards", "mainGardee"]
          .reduce((total, zone) => total + (Array.isArray(player?.[zone]) ? player[zone].length : 0), 0);
      }

      function paquetCompte(player, action) {
        return ["deck", "hand", "discard", "reserveCards", "mainGardee"].reduce((total, zone) =>
          total + (player?.[zone] || []).filter(c => c?.action === action).length, 0);
      }

      /* ---------- Comptes et consommation -------------------------------
         Joueur humain (Taekun, 2026-11-05) : une carte avancée ne se joue
         QUE si on clique dessus. Elle est alors « armée » : l'action qui suit
         ne puise que dans elle, et elle quitte la main dès qu'elle sert (le
         reste de sa charge est perdu). Sans carte armée, les actions ne
         puisent que dans les cartes de base et la réserve.
         L'IA garde l'ancienne règle (cartes fortes puisées d'office) : elle
         ne lit les cartes que par ces deux fonctions. */
      let paquetArmeeId = null;
      /* Arbitre en ligne (regles.js) : la carte armée vit hors de l'état. Le
         journal du tour note donc la carte forte qui a payé chaque coup
         (`carte`), ou `auto` quand c'est le CPU qui a joué, et le rejeu la
         réarme. Sans cela l'arbitre refusait des coups permis. */
      let paquetRejeuAuto = false;
      let paquetCartePayee = null;
      const paquetNoterBase = reglesNoter;
      reglesNoter = function reglesNoterPaquet(action) {
        if (ilyosSimulationActive) return;
        const avant = state?.journalCoups?.length || 0;
        paquetNoterBase(action);
        const note = state?.journalCoups?.[avant];
        if (note && paquetActif()) {
          if (currentPlayer()?.isAI) note.auto = true;
          else if (paquetCartePayee) note.carte = paquetCartePayee;
        }
        paquetCartePayee = null;
      };
      reglesPreparerRejeu = function reglesPreparerRejeuPaquet(coup) {
        const armee = paquetArmeeId, auto = paquetRejeuAuto;
        const carte = coup.carte && (currentPlayer()?.hand || []).find(c => c.action === coup.carte && carteForte(c));
        paquetArmeeId = carte ? carte.id : null;
        paquetRejeuAuto = !!coup.auto;
        return () => { paquetArmeeId = armee; paquetRejeuAuto = auto; };
      };
      // Élan / Bélier joués au clic : un coup à part entière du journal.
      REGLES_CHAMPS.RESERVE = ["action"];
      const paquetCarteReserve = action => paquetActif() && PAQUET_CARTES[action]?.reserve
        ? (currentPlayer()?.hand || []).find(c => c.action === action && carteForte(c)) : null;
      const paquetControleBase = reglesControleAvant;
      reglesControleAvant = function reglesControleAvantPaquet(action) {
        if (action.type !== "RESERVE") return paquetControleBase(action);
        return paquetCarteReserve(action.action) ? null : "cette carte n'est pas en main";
      };
      const paquetNoyauBase = reglesExecuterNoyau;
      reglesExecuterNoyau = function reglesExecuterNoyauPaquet(action) {
        if (action.type !== "RESERVE") return paquetNoyauBase(action);
        return paquetJouerReserve(currentPlayer(), paquetCarteReserve(action.action)) ? { type: "RESERVE" } : null;
      };
      let paquetArmement = false;
      function paquetAuClic(player) {
        return paquetActif() && !!player && !player.isAI && !paquetRejeuAuto;
      }
      function paquetCarteArmee(player = state && currentPlayer()) {
        if (!paquetArmeeId || !player || player !== currentPlayer()) return null;
        return (player.hand || []).find(c => c.id === paquetArmeeId && carteForte(c)) || null;
      }
      function paquetChargeDe(carte) {
        return carte.restant ?? PAQUET_CARTES[carte.action].valeur;
      }

      const paquetAvailableBase = availableActionCount;
      availableActionCount = function availableActionCountPaquet(type, player = currentPlayer()) {
        const base = paquetAvailableBase(type, player);
        if (!paquetActif() || !player) return base;
        if (paquetAuClic(player)) {
          const armee = paquetCarteArmee(player);
          return armee && PAQUET_CARTES[armee.action].type === type ? paquetChargeDe(armee) : base;
        }
        return base + paquetCharges(type, player) + paquetGainReserve(type, player);
      };

      function paquetDefausserForte(player, carte) {
        player.hand = player.hand.filter(c => c !== carte);
        player.discard = Array.isArray(player.discard) ? player.discard : [];
        player.discard.push({ ...carte, restant: PAQUET_CARTES[carte.action].valeur, used: false });
      }

      const paquetConsumeBase = consumeAvailableActions;
      consumeAvailableActions = function consumeAvailableActionsPaquet(type, count = 1, player = currentPlayer()) {
        try {
          return paquetConsommer(type, count, player);
        } finally {
          paquetOterTemporaires(player);
        }
      };
      function paquetConsommer(type, count, player) {
        if (!paquetActif() || !player || count < 1) return paquetConsumeBase(type, count, player);
        /* L'IA joue ses Élan / Bélier quand l'action en demande plus que ses
           autres cartes n'en offrent (le joueur, lui, les joue au clic). */
        if (!paquetAuClic(player)) {
          const sans = () => paquetAvailableBase(type, player) + paquetCharges(type, player);
          for (const carte of paquetCartesReserve(type, player)) {
            if (Math.floor(count) <= sans()) break;
            paquetJouerReserve(player, carte);
          }
        }
        if (paquetAuClic(player)) {
          const armee = paquetCarteArmee(player);
          if (!ilyosSimulationActive) paquetCartePayee = armee && PAQUET_CARTES[armee.action].type === type ? armee.action : null;
          if (!armee || PAQUET_CARTES[armee.action].type !== type) return paquetConsumeBase(type, count, player);
          const pris = Math.min(Math.floor(count), paquetChargeDe(armee));
          if (PAQUET_CARTES[armee.action].saut) paquetBondJoue = true;
          paquetDefausserForte(player, armee);
          paquetArmeeId = null;
          carteJoueeEnvol(type, player);
          // La carte quitte la main à l'écran tout de suite, sans attendre
          // la fin de l'animation du geste.
          if (!ilyosSimulationActive) { try { paquetRendreMain(); } catch (_) { } }
          return pris;
        }
        let reste = Math.min(Math.floor(count), availableActionCount(type, player));
        const demande = reste;
        let forte = false;
        /* Les cartes fortes d'abord : elles ne peuvent pas aller en réserve,
           les cartes simples si. Un Bond passe en premier pour un saut, en
           dernier sinon (on le garde pour sauter). */
        const fortes = paquetCartesFortes(type, player).filter(c => !PAQUET_CARTES[c.action].reserve)
          .sort((a, b) => (PAQUET_CARTES[a.action].saut ? 1 : 0) - (PAQUET_CARTES[b.action].saut ? 1 : 0));
        if (paquetSautEnCours) fortes.reverse();
        for (const carte of fortes) {
          if (reste <= 0) break;
          const charge = paquetChargeDe(carte);
          const pris = Math.min(reste, charge);
          carte.restant = charge - pris;
          reste -= pris;
          forte = true;
          if (PAQUET_CARTES[carte.action].saut) paquetBondJoue = true;
          if (carte.restant <= 0) paquetDefausserForte(player, carte);
        }
        if (reste > 0) reste -= paquetConsumeBase(type, reste, player);
        if (forte) carteJoueeEnvol(type, player);
        return demande - reste;
      }

      /** Clic sur une carte de la main (dock) : une carte avancée s'arme et
       *  lance son action ; une carte de base désarme et lance la sienne.
       *  Recliquer la carte armée l'annule. */
      function paquetJouerCarte(action, type) {
        if (!canLocalPlayerAct()) return;
        /* Portails : pendant l'invocation, une carte de base désigne une des
           2 cartes payées ; une carte avancée ne paie pas d'invocation. */
        if (invocationPortailEnCours()) {
          if (carteForte({ action })) refuserAction("L’invocation se paie avec Déplacer, Pousser ou Magie.");
          else choisirPaiementPortail(type);
          return;
        }
        // Carte à pouvoir : elle a son propre geste (rotation-pouvoirs.js).
        if (PAQUET_CARTES[action]?.pouvoir) { pouvoirJouerCarte(action); return; }
        const joueur = currentPlayer();
        const carte = carteForte({ action }) ? (joueur.hand || []).find(c => c.action === action && carteForte(c)) : null;
        if (carte && PAQUET_CARTES[action].reserve) {
          const def = PAQUET_CARTES[action];
          if (state.phase !== "ACTION_SELECT" && state.phase !== "SMART_CHAR" && state.phase !== "ACTION") return;
          if (paquetPlaceReserve(def.type, joueur) <= 0) {
            showToast(`Réserve pleine : pas de place pour d’autres ${ACTIONS[def.type]?.name || def.type}.`);
            return;
          }
          // Une action en cours a compté ses cases avant l'ajout : on la relâche.
          if (state.phase !== "ACTION_SELECT") cancelSelectedCard();
          saveUndoSnapshot();
          paquetJouerReserve(joueur, carte);
          reglesNoter({ type: "RESERVE", action });
          carteJoueeEnvol(def.type, joueur);
          playSfx("crownTake");
          showToast(`${def.nom} : ${def.effet}.`);
          renderAll();
          return;
        }
        const armee = paquetCarteArmee(joueur);
        const enCours = (state.phase === "ACTION" || state.phase === "SMART_CHAR") && !!state.selectedActionType;
        if (carte && armee && armee.action === action && enCours) {
          paquetArmeeId = null;
          cancelSelectedCard();
          renderAll();
          return;
        }
        paquetArmement = true;
        try {
          if (enCours || state.phase === "SMART_CHAR") cancelSelectedCard();
          paquetArmeeId = carte ? carte.id : null;
          selectActionBatch(type, carte ? paquetChargeDe(carte) : 1);
        } finally {
          paquetArmement = false;
        }
        if (paquetArmeeId && state.selectedActionType !== type) paquetArmeeId = null;
        renderAll();
      }

      /* ---------- Bond : le saut ---------------------------------------- */
      let paquetSautEnCours = false;
      /* Un déplacement payé par un Bond se joue en SAUT, même d'une seule
         case (Taekun, 2026-11-21) : drapeau posé par la consommation,
         lu par applyMoveCore puis par l'animation qui suit. */
      let paquetBondJoue = false;
      let paquetSautAnime = null;

      /** Le joueur de ce gardien a-t-il un Bond chargé en main ? */
      function paquetBondDispo(char) {
        if (!paquetActif() || !char || char.creature) return false;
        const joueur = state.players?.[char.player];
        if (paquetAuClic(joueur)) return !!PAQUET_CARTES[paquetCarteArmee(joueur)?.action]?.saut;
        return (joueur?.hand || []).some(c => PAQUET_CARTES[c.action]?.saut && (c.restant ?? 1) > 0);
      }

      /** Cases d'arrivée d'un saut depuis la case du gardien : deux cases en
       *  ligne droite, par-dessus n'importe quelle case, sur une île libre. */
      function paquetCasesSaut(char) {
        if (!paquetBondDispo(char)) return [];
        return [[-1, 0], [1, 0], [0, -1], [0, 1]]
          .map(([dr, dc]) => [char.r + 2 * dr, char.c + 2 * dc])
          .filter(([r, c]) => inside(r, c) && isLand(r, c) && !characterAt(r, c) && !porteurBloqueParCouronne(char, r, c));
      }

      function paquetEstSaut(char, r, c, cout) {
        if (cout !== 1 || !char) return false;
        const dr = r - char.r, dc = c - char.c;
        if (!((Math.abs(dr) === 2 && dc === 0) || (Math.abs(dc) === 2 && dr === 0))) return false;
        return paquetCasesSaut(char).some(([sr, sc]) => sr === r && sc === c);
      }

      const paquetPorteeBase = movementRange;
      movementRange = function movementRangeBond(char, maxCost) {
        const portee = paquetPorteeBase(char, maxCost);
        if (maxCost < 1) return portee;
        paquetCasesSaut(char).forEach(([r, c]) => {
          const k = key(r, c);
          if (portee.has(k) && (portee.costs?.get(k) ?? Infinity) <= 1) return;
          portee.add(k);
          portee.costs?.set(k, 1);
        });
        return portee;
      };

      const paquetCheminBase = shortestMovementPath;
      shortestMovementPath = function shortestMovementPathBond(char, r, c, maxCost) {
        const chemin = paquetCheminBase(char, r, c, maxCost);
        const coutChemin = chemin ? (chemin.cost ?? chemin.length) : Infinity;
        if (maxCost >= 1 && coutChemin > 1 && paquetCasesSaut(char).some(([sr, sc]) => sr === r && sc === c)) {
          /* Un seul pas, la case sautée n'est pas traversée. Même forme que
             le chemin de base (liste de [r, c] avec cost et steps) : un objet
             {r, c} faisait planter la fin de l'animation, et la carte Bond
             restait affichée jusqu'à l'action suivante. */
          const saut = [[r, c]];
          saut.cost = 1;
          saut.hasDiagonal = false;
          saut.steps = [{ r, c, diagonal: false, stepCost: 1, saut: true }];
          saut.saut = true;
          return saut;
        }
        return chemin;
      };

      const paquetMoveCoreBase = applyMoveCore;
      applyMoveCore = function applyMoveCoreBond(charId, r, c, cost) {
        const saut = paquetEstSaut(characterById(charId), r, c, cost);
        paquetSautEnCours = saut;
        paquetBondJoue = false;
        if (!ilyosSimulationActive) paquetSautAnime = null;
        try {
          const resultat = paquetMoveCoreBase(charId, r, c, cost);
          if (resultat && saut) resultat.saut = true;
          if (resultat && paquetBondJoue) {
            resultat.bond = true;
            if (!ilyosSimulationActive) {
              paquetSautAnime = String(charId);
              // Rejeu du tour adverse : l'étape relevée se rejoue en saut.
              const etapes = tourAdverse.courant?.etapes;
              const etape = etapes?.[etapes.length - 1];
              if (etape?.type === "move" && String(etape.charId) === String(charId)) etape.bond = true;
            }
          }
          return resultat;
        } finally {
          paquetSautEnCours = false;
          paquetBondJoue = false;
        }
      };

      /* L'animation de marche qui suit un Bond devient le saut du Bond
         (disparition puis réapparition à l'arrivée, kaykit3d.js). */
      const paquetAnimationBase = queueKayKitActionAnimation;
      queueKayKitActionAnimation = function queueKayKitActionAnimationBond(characterId, intent, duration, ...reste) {
        if (intent === "move" && paquetSautAnime !== null && String(characterId) === paquetSautAnime) {
          paquetSautAnime = null;
          return paquetAnimationBase.call(this, characterId, "jump", duration, ...reste);
        }
        return paquetAnimationBase.call(this, characterId, intent, duration, ...reste);
      };

      /* Les cartes avancées non jouées RESTENT en main d'un tour à l'autre
         (Taekun, 2026-11-05) : mises de côté au rangement de fin de tour,
         elles reviennent en main avant la pioche du tour suivant. */
      const paquetRangerBase = rangerCartesFinDeTour;
      rangerCartesFinDeTour = function rangerCartesPaquet(player) {
        if (!paquetActif() || !player) return paquetRangerBase(player);
        const gardees = (player.hand || []).filter(c => carteForte(c) && paquetChargeDe(c) > 0);
        player.hand = (player.hand || []).filter(c => !gardees.includes(c));
        const range = paquetRangerBase(player);
        player.mainGardee = [...(player.mainGardee || []), ...gardees.map(c => ({ ...c, restant: PAQUET_CARTES[c.action].valeur, used: false, gardee: false }))];
        return range;
      };

      /* Une carte forte piochée repart pleine. */
      const paquetDrawCardsBase = drawCards;
      drawCards = function drawCardsPaquet(player, count) {
        const avant = new Set((player?.hand || []).map(c => c));
        paquetDrawCardsBase(player, count);
        (player?.hand || []).forEach(c => {
          if (!avant.has(c) && carteForte(c)) c.restant = PAQUET_CARTES[c.action].valeur;
        });
        /* Les cartes gardées rejoignent la main APRÈS la pioche : elles
           s'ajoutent aux N nouvelles, et l'animation de pioche (qui lit les
           cartes sans `gardee`) ne montre que les nouvelles. */
        if (player?.mainGardee?.length) {
          player.hand = [...(player.hand || []), ...player.mainGardee.map(c => ({ ...c, gardee: true }))];
          player.mainGardee = [];
        }
      };

      /* ---------- Marché ------------------------------------------------- */
      function paquetInstaller() {
        if (!paquetActif() || state.rotation.marche) return;
        const pile = shuffle(PAQUET_PILE_MARCHE.slice());
        state.rotation.marche = { visibles: pile.splice(0, 3), pile, achatTour: 0, exils: {}, affiner: {} };
      }

      /** Pourquoi ce joueur ne peut pas acheter maintenant ; null s'il peut. */
      function paquetRefusAchat(player = currentPlayer()) {
        const marche = state?.rotation?.marche;
        if (!paquetActif() || !marche || !player) return "Pas de marché dans cette partie.";
        if (state.winner !== null && state.winner !== undefined) return "La partie est finie.";
        if (marche.achatTour === state.turn) return "Un seul achat par tour.";
        if (state.phase !== "ACTION_SELECT") return "Termine d’abord l’action en cours.";
        if (cartesDisponibles(player) < PAQUET_PRIX) return "Il faut 2 cartes pour acheter.";
        return null;
      }

      /** Achète la carte `index` du marché pour le joueur au trait. */
      function paquetAcheter(index, exiler = null) {
        const player = currentPlayer();
        const marche = state?.rotation?.marche;
        const refus = paquetRefusAchat(player);
        const action = marche?.visibles?.[index];
        if (refus || !action) {
          if (refus && !ilyosSimulationActive) showToast(refus);
          return false;
        }
        if (!ilyosSimulationActive) saveUndoSnapshot();
        let paye = 0;
        for (const type of PAQUET_PAIEMENT) {
          while (paye < PAQUET_PRIX && availableActionCount(type, player) > 0) {
            const pris = consumeAvailableActions(type, Math.min(PAQUET_PRIX - paye, availableActionCount(type, player)), player);
            if (pris < 1) break;
            paye += pris;
          }
        }
        const carte = { id: `P${player.id}-M${state.turn}-${gameRandom().toString(36).slice(2, 7)}`, action, used: false };
        if (carteForte(carte)) carte.restant = PAQUET_CARTES[action].valeur;
        player.discard = Array.isArray(player.discard) ? player.discard : [];
        player.discard.push(carte);
        marche.visibles.splice(index, 1);
        if (marche.pile.length) marche.visibles.splice(index, 0, marche.pile.shift());
        marche.achatTour = state.turn;
        player.achats = (player.achats || 0) + 1;

        const veutExiler = exiler ?? (marche.affiner[player.id] !== false);
        let exile = false;
        if (veutExiler && paquetTaille(player) > PAQUET_MINIMUM) {
          const actions = player.discard.map(c => c.action);
          const boue = actions.lastIndexOf("BOUE");
          const i = boue >= 0 ? boue : actions.lastIndexOf("MOVE");
          if (i >= 0) {
            player.discard.splice(i, 1);
            marche.exils[player.id] = (marche.exils[player.id] || 0) + 1;
            exile = true;
          }
        }
        if (!ilyosSimulationActive) {
          playSfx("crownTake");
          showToast(`${player.name} achète ${PAQUET_CARTES[action].nom}${exile ? " et affine son paquet" : ""}.`);
          renderAll();
        }
        return true;
      }

      /* L'IA achète en fin de tour, avec les cartes de sa main que son plan
         n'a pas jouées. Choix simple et lisible : la carte la plus forte,
         en préférant le type dont son paquet manque le plus. */
      /* Mesuré en self-play (40 parties chaque fois, 2026-12-13) : l'achat
         payé avec n'importe quelles cartes faisait PERDRE le CPU (15-25 contre
         « jamais d'achat », couronnes 29-56) ; payé seulement avec les cartes
         qui seraient perdues (stratégie 3), il gagne 25-11-4 (couronnes 57-29). */
      PLAN_POIDS.marcheStrategie = 3;
      // Cartes favorites d'un style (styles-cpu.js), ajoutées à la priorité.
      PLAN_POIDS.paquetPreference = null;
      const PAQUET_PRIORITE = { BELIER: 6, ELAN: 5, ARCANE: 5, BOND: 4, MAGIC: 3, PUSH: 2, MOVE: 0,
        // Cartes à pouvoir : le CPU sait les jouer (rotation-pouvoirs.js).
        GRAPPIN: 4.5, CHARGE: 4.5, INSPIRATION: 4.5, ECHANGE: 4, SOUFFLE: 3.5, ANCRE: 3.5, FILEE: 3, RAPPEL: 3, OFFRANDE: 2.5 };
      function plannerChoisirAchat(playerId) {
        const player = state?.players?.[playerId];
        if (paquetRefusAchat(player)) return null;
        const reste = (player.hand || []).reduce((total, c) =>
          total + (c.used || !(c.action in PAQUET_CARTES) || PAQUET_CARTES[c.action].pouvoir ? 0 : carteForte(c) ? (c.restant ?? 0) : 1), 0);
        if (reste < PAQUET_PRIX) return null;
        const visibles = state.rotation.marche.visibles;
        /* Bancs : PLAN_POIDS.marcheStrategie 1 = ne jamais acheter, 2 = carte
           au hasard (mesurer ce que vaut le choix du CPU) ; choixStrategie 2 =
           choix de départ au hasard. */
        if (PLAN_POIDS.marcheStrategie === 1) return null;
        /* 3 = n'acheter qu'avec des cartes qui seraient perdues : les cartes
           de base non jouées qui ne tiendraient plus dans la réserve (5 par
           type) partent à la défausse en fin de tour ; payer avec elles ne
           coûte rien. Sinon l'achat vide la réserve de demain. */
        if (PLAN_POIDS.marcheStrategie === 3) {
          const surplus = PAQUET_PAIEMENT.reduce((total, type) => {
            const enMain = (player.hand || []).filter(c => !c.used && c.action === type).length;
            return total + Math.max(0, enMain + storedActionCount(type, player) - PAQUET_RESERVE_MAX);
          }, 0);
          if (surplus < PAQUET_PRIX) return null;
        }
        if (PLAN_POIDS.marcheStrategie === 2) {
          return { type: "ACHAT", index: Math.floor(gameRandom() * visibles.length), exiler: paquetCompte(player, "MOVE") > 4 };
        }
        let meilleur = -1, note = -Infinity;
        const valeurDuType = type => Object.keys(PAQUET_CARTES)
          .filter(k => PAQUET_CARTES[k].type === type)
          .reduce((total, k) => total + paquetCompte(player, k) * PAQUET_CARTES[k].valeur, 0);
        visibles.forEach((action, i) => {
          const manque = 6 - Math.min(6, valeurDuType(PAQUET_CARTES[action].type));
          const n = PAQUET_PRIORITE[action] + (PLAN_POIDS.paquetPreference?.[action] || 0) + manque * .4;
          if (n > note) { note = n; meilleur = i; }
        });
        if (meilleur < 0) return null;
        return { type: "ACHAT", index: meilleur, exiler: paquetCompte(player, "MOVE") > 4 };
      }

      /* ---------- Choix de départ (paquet construit) -------------------- */
      /* Avant le premier coup, on révèle 9 cartes de la pile. Le dernier
         joueur du tour choisit le premier, puis l'ordre remonte, et ainsi de
         suite jusqu'à 3 cartes chacun : choisir en premier compense le fait
         de jouer en dernier. Chaque carte prise remplace un Déplacer du
         paquet ; celles qui restent repartent sous la pile du marché.
         Personne ne joue tant que le choix n'est pas fini. */
      const PAQUET_CHOIX_PAR_JOUEUR = 3;
      const PAQUET_CHOIX_REVELEES = 9;

      function choixEnCours(source = state) {
        const choix = source?.rotation?.choix;
        return !!choix && !choix.fini;
      }

      function choixJoueurAuTrait() {
        const choix = state?.rotation?.choix;
        return choixEnCours() ? state.players[choix.ordre[choix.pris.length]] : null;
      }

      /* Le joueur de cet écran peut-il prendre la carte en cours ? Pas
         pendant le tour de choix d'un ordinateur ; en ligne, seulement le sien
         (sinon l'hôte choisissait aussi à la place de l'invité). */
      function choixAMoi() {
        const joueur = choixJoueurAuTrait();
        if (!joueur || joueur.isAI) return false;
        return !state.onlineMode || (onlineConnected && joueur.id === localPlayerIndex);
      }

      function choixInstaller() {
        if (!paquetActif() || state.rotation.choix || state.turn !== 1) return;
        const marche = state.rotation.marche;
        const n = state.players.length;
        const tour = Array.from({ length: n }, (_, i) => state.players[(state.currentPlayer + i) % n].id);
        const remontee = tour.slice().reverse();
        const ordre = [];
        for (let k = 0; k < PAQUET_CHOIX_PAR_JOUEUR; k++) ordre.push(...remontee);
        const revelees = Math.max(PAQUET_CHOIX_REVELEES, ordre.length);
        const cartes = marche.pile.splice(0, Math.min(revelees, marche.pile.length));
        state.rotation.choix = { cartes, ordre: ordre.slice(0, cartes.length), pris: [], fini: !cartes.length };
      }

      /** Le joueur au trait du choix de départ prend la carte `index`. */
      function choixPrendre(index) {
        const choix = state?.rotation?.choix;
        const player = choixJoueurAuTrait();
        const action = choix?.cartes?.[index];
        if (!player || !action || choix.pris.some(x => x.index === index)) return false;
        const carte = { id: `P${player.id}-C${choix.pris.length}-${gameRandom().toString(36).slice(2, 7)}`, action, used: false };
        if (carteForte(carte)) carte.restant = PAQUET_CARTES[action].valeur;
        // Remplace un Déplacer : d'abord dans la pioche, sinon dans la main.
        for (const zone of ["deck", "discard", "hand"]) {
          const i = (player[zone] || []).findIndex(c => c.action === "MOVE");
          if (i >= 0) { player[zone].splice(i, 1); break; }
        }
        player.deck = Array.isArray(player.deck) ? player.deck : [];
        player.deck.splice(Math.floor(gameRandom() * (player.deck.length + 1)), 0, carte);
        choix.pris.push({ joueur: player.id, action, index });
        if (choix.pris.length >= choix.ordre.length) {
          choix.fini = true;
          // Les cartes non prises repartent sous la pile du marché.
          const restes = choix.cartes.filter((_, i) => !choix.pris.some(x => x.index === i));
          state.rotation.marche.pile.push(...restes);
        }
        if (!ilyosSimulationActive) {
          playSfx("crownTake");
          showToast(`${player.name} prend ${PAQUET_CARTES[action].nom}.`);
          if (choix.fini && choix.ouvertureEnAttente) {
            // Dernière carte prise : la partie commence vraiment (pioche,
            // annonce du tour, ordinateur s'il ouvre).
            choix.ouvertureEnAttente = false;
            paquetRendreChoix();
            setTimeout(() => { if (state?.rotation?.choix === choix) beginTurn(); }, 450);
            return true;
          }
          renderAll();
          choixProgrammerIA();
          /* En ligne, la carte prise part tout de suite : le choix se joue
             hors du tour (currentPlayer ne suit pas l'ordre du choix), donc
             scheduleOnlineSync() ne l'enverrait pas. */
          if (state.onlineMode) forceOnlineSync();
        }
        return true;
      }

      /* L'IA prend la carte la plus forte, en préférant le type qui manque à
         son paquet : même lecture que pour l'achat au marché. */
      function plannerChoisirDepart(playerId) {
        const choix = state?.rotation?.choix;
        const player = state?.players?.[playerId];
        if (!choixEnCours() || !player || choixJoueurAuTrait()?.id !== playerId) return null;
        const valeurDuType = type => Object.keys(PAQUET_CARTES)
          .filter(k => PAQUET_CARTES[k].type === type)
          .reduce((total, k) => total + paquetCompte(player, k) * PAQUET_CARTES[k].valeur, 0);
        let meilleur = -1, note = -Infinity;
        if (PLAN_POIDS.choixStrategie === 2) {
          const libres = choix.cartes.map((_, i) => i).filter(i => !choix.pris.some(x => x.index === i));
          return libres.length ? { type: "CHOIX_DEPART", index: libres[Math.floor(gameRandom() * libres.length)] } : null;
        }
        choix.cartes.forEach((action, i) => {
          if (choix.pris.some(x => x.index === i)) return;
          const n = PAQUET_PRIORITE[action] + (PLAN_POIDS.paquetPreference?.[action] || 0) + (6 - Math.min(6, valeurDuType(PAQUET_CARTES[action].type))) * .4;
          if (n > note) { note = n; meilleur = i; }
        });
        return meilleur < 0 ? null : { type: "CHOIX_DEPART", index: meilleur };
      }

      /* Rappelée à chaque rendu : un joueur qui devient ordinateur en cours
         de route (partie automatique) choisit aussi. */
      let choixMinuteur = null;
      let choixMinuteurCle = null;
      function choixProgrammerIA() {
        const joueur = choixJoueurAuTrait();
        const cle = joueur?.isAI ? `${joueur.id}:${state.rotation.choix.pris.length}` : null;
        if (cle === choixMinuteurCle) return;
        clearTimeout(choixMinuteur);
        choixMinuteurCle = cle;
        if (!cle) return;
        choixMinuteur = setTimeout(() => {
          choixMinuteurCle = null;
          /* Pendant une réflexion simulée, `state` peut être une copie : on
             retente un peu plus tard au lieu de perdre le tour du CPU. Et si
             le choix n'a pas abouti, on reprogramme : sans nouveau rendu,
             rien d'autre ne relancerait le CPU (panneau « CPU choisit… »
             figé). */
          try {
            if (!ilyosSimulationActive) choixJouerIA(joueur.id);
          } catch (erreur) {
            console.warn("[ILYOS] choix de départ", erreur);
          } finally {
            if (state && choixEnCours() && choixJoueurAuTrait()?.isAI) setTimeout(choixProgrammerIA, 300);
          }
        }, 900);
      }

      /* Le CPU prend sa carte ; si la lecture du planner échoue, il prend la
         première carte libre plutôt que de bloquer le choix. */
      function choixJouerIA(playerId) {
        if (choixJoueurAuTrait()?.id !== playerId) return false;
        let index = null;
        try { index = cpuAvecStyle(playerId, () => plannerChoisirDepart(playerId))?.index ?? null; } catch (erreur) { console.warn("[ILYOS] choix CPU", erreur); }
        const choix = state.rotation.choix;
        if (index === null) index = choix.cartes.findIndex((_, i) => !choix.pris.some(x => x.index === i));
        return index >= 0 && choixPrendre(index);
      }

      /* Garde-fou du panneau, indépendant du rendu : tant qu'il est affiché,
         il se ferme dès qu'aucun choix n'est en cours dans la partie affichée
         (choix fini, autre mode, retour au menu) et relance le CPU s'il est
         au trait. Ainsi, une erreur ailleurs dans le rendu ne peut plus le
         laisser ouvert ni figer « CPU choisit… » (Taekun, 2026-11-03). */
      let choixVeille = null;
      function choixVeiller() {
        if (choixVeille || typeof window === "undefined") return;
        choixVeille = setInterval(() => {
          if (ilyosSimulationActive) return;
          const visible = !!choixPanneau && !choixPanneau.hidden;
          const enJeu = !!state && !!els?.gameScreen && !els.gameScreen.classList.contains("hidden");
          const attendu = enJeu && paquetActif() && choixEnCours();
          if (!attendu) {
            if (choixPanneau) choixPanneau.hidden = true;
            document.body.classList.remove("rt-choix-actif");
            choixEmpreinte = "";
            if (!visible) { clearInterval(choixVeille); choixVeille = null; }
            return;
          }
          try { paquetRendreChoix(); } catch (erreur) { console.warn("[ILYOS] choix de départ", erreur); }
          if (choixJoueurAuTrait()?.isAI) choixProgrammerIA();
        }, 600);
      }

      /* L'ordinateur ne commence son tour qu'une fois le choix terminé. */
      const paquetRunAIBase = runAITurn;
      runAITurn = async function runAITurnPaquet(token) {
        while (state && choixEnCours()) await sleep(250);
        return paquetRunAIBase(token);
      };

      /* ---------- Tours ------------------------------------------------- */
      const paquetBeginTurnBase = beginTurn;
      beginTurn = function beginTurnPaquet() {
        /* Le choix de départ se fait AVANT la partie : avant la première
           pioche, l'annonce du tour et le premier coup de l'ordinateur. Les
           cartes prises peuvent ainsi tomber dès la première main (Taekun,
           2026-11-03 : piochées avant le choix, elles ne pouvaient plus
           sortir au premier tour). La demande du menu est donc posée ici,
           puis l'ouverture du tour attend la dernière carte (choixPrendre). */
        if (rotationEnPreparation && state && !state.rotation) rotationInstaller(rotationEnPreparation);
        rotationEnPreparation = null;
        if (state && !ilyosSimulationActive && paquetActif()) {
          if (state.turn === 1) { paquetInstaller(); choixInstaller(); }
          /* Choix encore ouvert, quel que soit le tour : la partie attend. */
          if (choixEnCours()) {
            state.rotation.choix.ouvertureEnAttente = true;
            state.inputLocked = true;
            renderAll();
            paquetRendreChoix();
            choixProgrammerIA();
            return;
          }
        }
        paquetBeginTurnBase();
        if (!paquetActif()) return;
        paquetInstaller();
        choixInstaller();
        if (state.turn === 1 && !state.rotation.marche.annonce && !ilyosSimulationActive) {
          state.rotation.marche.annonce = true;
          setTimeout(() => showToast("Marché ouvert : une carte par tour pour 2 cartes de ta main."), 3400);
        }
        paquetRendreMarche();
        if (!ilyosSimulationActive) { paquetRendreChoix(); choixProgrammerIA(); }
      };

      const paquetEndTurnBase = endTurn;
      endTurn = async function endTurnPaquet(force = false) {
        const player = state && currentPlayer();
        /* Le tour ne se termine pas pendant le choix de départ (bouton Fin du
           tour, touche, minuteur) : sinon le choix restait ouvert au tour
           suivant, par-dessus la pioche du nouveau tour. */
        if (state && !ilyosSimulationActive && choixEnCours()) {
          if (!player?.isAI) showToast("Termine d’abord le choix de départ.");
          return false;
        }
        if (paquetActif() && player?.isAI && state.winner === null) {
          const achat = cpuAvecStyle(player.id, () => plannerChoisirAchat(player.id));
          if (achat) paquetAcheter(achat.index, achat.exiler);
        }
        return paquetEndTurnBase(force);
      };

      /* ---------- Interface ---------------------------------------------- */
      let paquetPanneau = null;
      let paquetEmpreinte = "";

      function paquetIcone(action) {
        const def = PAQUET_CARTES[action];
        return HUD_V2_ICONS[def.type] || "";
      }

      function paquetRendreMarche() {
        if (typeof document === "undefined" || ilyosSimulationActive) return;
        const ecran = els?.gameScreen;
        const actif = paquetActif() && !!state?.rotation?.marche && ecran;
        if (!actif) {
          if (paquetPanneau) paquetPanneau.hidden = true;
          return;
        }
        if (!paquetPanneau) {
          paquetPanneau = document.createElement("aside");
          paquetPanneau.className = "rt-marche";
          paquetPanneau.setAttribute("aria-label", "Marché du sanctuaire");
          paquetPanneau.addEventListener("click", evenement => {
            const bouton = evenement.target.closest("[data-marche]");
            const enButin = typeof creaturesButinEnAttente === "function" && creaturesButinEnAttente(currentPlayer()?.id) > 0;
            if (bouton) {
              evenement.stopPropagation();
              if (enButin) creaturesPrendreButin(Number(bouton.dataset.marche));
              else paquetAcheter(Number(bouton.dataset.marche));
              return;
            }
            if (evenement.target.closest("[data-butin-exil]")) { evenement.stopPropagation(); creaturesPrendreButin("exil"); return; }
            const bascule = evenement.target.closest("[data-affiner]");
            if (bascule) {
              evenement.stopPropagation();
              const joueur = currentPlayer();
              const marche = state.rotation.marche;
              marche.affiner[joueur.id] = marche.affiner[joueur.id] === false;
              paquetRendreMarche();
            }
          });
          ecran.appendChild(paquetPanneau);
        }
        const joueur = currentPlayer();
        const marche = state.rotation.marche;
        const butin = !joueur?.isAI && typeof creaturesButinEnAttente === "function" ? creaturesButinEnAttente(joueur?.id) : 0;
        const refus = joueur?.isAI ? "Tour de l’adversaire." : butin ? null : paquetRefusAchat(joueur);
        const affiner = marche.affiner[joueur?.id] !== false;
        const empreinte = JSON.stringify([marche.visibles, marche.pile.length, refus, affiner, joueur?.id, paquetTaille(joueur), butin]);
        paquetPanneau.hidden = false;
        if (empreinte === paquetEmpreinte) return;
        paquetEmpreinte = empreinte;
        const cartes = marche.visibles.map((action, i) => {
          const def = PAQUET_CARTES[action];
          const forte = def.valeur > 1;
          return `<button type="button" class="rt-mcarte rt-mcarte-${def.type.toLowerCase()}${forte ? " forte" : ""}" data-marche="${i}"
              ${refus ? "disabled" : ""} title="${refus || (butin ? `Prendre ${def.nom} gratuitement (butin)` : `Acheter ${def.nom} pour 2 cartes`)}">
            <span class="rt-mcarte-ico">${paquetIcone(action)}${paquetMarque(def) ? `<em>${paquetMarque(def)}</em>` : ""}</span>
            <b>${def.nom}</b><i>${def.effet}</i></button>`;
        }).join("");
        paquetPanneau.classList.toggle("butin", !!butin);
        paquetPanneau.innerHTML = `<div class="rt-marche-tete"><span>${butin ? "BUTIN" : "MARCHÉ"}</span><small>${butin ? "Une carte gratuite, ou exile 2 cartes" : "2 cartes · 1 achat par tour"}</small></div>
          <div class="rt-marche-cartes">${cartes || "<p class=\"rt-marche-vide\">Marché vide</p>"}</div>
          ${butin ? `<button type="button" class="rt-marche-exil" data-butin-exil>Exiler 2 cartes</button>` : `<button type="button" class="rt-marche-affiner${affiner ? " on" : ""}" data-affiner aria-pressed="${affiner}"
            title="En achetant, retirer une Boue ou un Déplacer de ta défausse (paquet jamais sous ${PAQUET_MINIMUM} cartes)">
            <span class="rt-bascule" aria-hidden="true"></span>Affiner</button>`}
          <div class="rt-marche-pied">Paquet ${paquetTaille(joueur)} · Pile ${marche.pile.length}</div>`;
      }

      /* Fenêtre du choix de départ : posée sur le plateau, elle bloque les
         clics tant que le choix n'est pas fini. */
      let choixPanneau = null;
      let choixEmpreinte = "";
      function paquetRendreChoix() {
        if (typeof document === "undefined" || ilyosSimulationActive) return;
        const ecran = els?.gameScreen;
        const ouvert = !!ecran && !ecran.classList.contains("hidden") && paquetActif() && choixEnCours();
        document.body.classList.toggle("rt-choix-actif", ouvert);
        if (!ouvert) {
          if (choixPanneau) choixPanneau.hidden = true;
          choixEmpreinte = "";
          return;
        }
        if (!choixPanneau) {
          choixPanneau = document.createElement("div");
          choixPanneau.className = "rt-choix";
          choixPanneau.setAttribute("role", "dialog");
          choixPanneau.setAttribute("aria-label", "Choix de départ");
          choixPanneau.addEventListener("click", evenement => {
            evenement.stopPropagation();
            const bouton = evenement.target.closest("[data-choix]");
            if (bouton && choixAMoi()) choixPrendre(Number(bouton.dataset.choix));
          });
          ["pointerdown", "mousedown", "touchstart", "wheel"].forEach(t => choixPanneau.addEventListener(t, e => e.stopPropagation(), { passive: true }));
          ecran.appendChild(choixPanneau);
        }
        const choix = state.rotation.choix;
        const joueur = choixJoueurAuTrait();
        const empreinte = JSON.stringify([choix.cartes, choix.pris, joueur?.id, choixAMoi()]);
        choixPanneau.hidden = false;
        choixVeiller();
        if (empreinte === choixEmpreinte) return;
        choixEmpreinte = empreinte;
        const ia = !!joueur?.isAI;
        const bloque = !choixAMoi();
        const cartes = choix.cartes.map((action, i) => {
          const def = PAQUET_CARTES[action];
          const forte = def.valeur > 1;
          const prise = choix.pris.find(x => x.index === i);
          const preneur = prise ? state.players[prise.joueur] : null;
          return `<button type="button" class="rt-mcarte rt-ccarte${forte ? " forte" : ""}${prise ? " prise" : ""}" data-choix="${i}"
              ${bloque || prise ? "disabled" : ""} ${preneur ? `style="--pc:${preneur.color}"` : ""}
              title="${preneur ? `Prise par ${defaitesEchapper(preneur.name)}` : `Prendre ${def.nom} (remplace un Déplacer)`}">
            <span class="rt-mcarte-ico">${paquetIcone(action)}${paquetMarque(def) ? `<em>${paquetMarque(def)}</em>` : ""}</span>
            <b>${def.nom}</b><i>${def.effet}</i>${preneur ? `<u>${defaitesEchapper(preneur.name)}</u>` : ""}</button>`;
        }).join("");
        const pris = state.players.map(p => {
          const siens = choix.pris.filter(x => x.joueur === p.id).map(x => PAQUET_CARTES[x.action].nom);
          const vides = Math.max(0, choix.ordre.filter(id => id === p.id).length - siens.length);
          return `<li style="--pc:${p.color}"><span>${defaitesEchapper(p.name)}</span>${siens.map(n => `<b>${n}</b>`).join("")}${"<i></i>".repeat(vides)}</li>`;
        }).join("");
        choixPanneau.innerHTML = `<div class="rt-choix-boite" style="--pc:${joueur?.color || "#f4d28e"}">
          <div class="rt-marche-tete"><span>CHOIX DE DÉPART</span><small>Chaque carte prise remplace un Déplacer de ton paquet</small></div>
          <p class="rt-choix-trait">${ia ? `${defaitesEchapper(joueur.name)} choisit…` : `À ${defaitesEchapper(joueur?.name || "toi")} de choisir`}</p>
          <div class="rt-choix-cartes">${cartes}</div>
          <ul class="rt-choix-pris">${pris}</ul></div>`;
      }

      /* Marque les boutons du dock quand une carte forte est en main. */
      function paquetMarquerDock() {
        if (typeof document === "undefined") return;
        const joueur = state && currentPlayer();
        [["MOVE", "hudV2MoveCount"], ["PUSH", "hudV2PushCount"], ["MAGIC", "hudV2MagicCount"]].forEach(([type, id]) => {
          const bouton = document.getElementById(id);
          if (!bouton) return;
          const fortes = paquetActif() && joueur ? paquetCartesFortes(type, joueur) : [];
          bouton.classList.toggle("hud-v2-pill-forte", fortes.length > 0);
          if (fortes.length) bouton.title = `${bouton.title} · ${fortes.map(c => PAQUET_CARTES[c.action].nom).join(", ")} en main`;
        });
      }

      /* ---------- La main en cartes (deckbuilding) ------------------------
         Taekun (2026-11-04) : en deckbuilding, le dock du bas montre
         directement les cartes en main au lieu des trois boutons d'action.
         Les cartes identiques sont regroupées en léger éventail avec leur
         quantité ; les cartes du marché (Élan, Bond…) ont leur propre groupe.
         Un groupe se joue comme le bouton de son type (même clic). */
      const PAQUET_ORDRE_TYPES = ["MOVE", "PUSH", "MAGIC"];
      const PAQUET_BOUTON_TYPE = { MOVE: "hudV2MoveCount", PUSH: "hudV2PushCount", MAGIC: "hudV2MagicCount" };
      function paquetGroupesMain(joueur) {
        const groupes = new Map();
        (joueur?.hand || []).forEach(carte => {
          if (!carte || carte.used) return;
          if (carteForte(carte) && (carte.restant ?? PAQUET_CARTES[carte.action].valeur) <= 0) return;
          const type = PAQUET_CARTES[carte.action]?.type || (carte.action === "BOUE" ? "BOUE" : carte.action);
          const g = groupes.get(carte.action) || { action: carte.action, type, n: 0, forte: carteForte(carte) };
          g.n++;
          groupes.set(carte.action, g);
        });
        const liste = [...groupes.values()];
        // Les types de base sans carte en main mais avec une réserve restent jouables.
        PAQUET_ORDRE_TYPES.forEach(type => {
          const reserve = storedActionCount(type, joueur);
          const base = liste.find(g => g.action === type);
          if (base) base.reserve = reserve;
          else if (reserve > 0) liste.push({ action: type, type, n: 0, forte: false, reserve });
        });
        // Déplacer, Pousser, Magie, puis les cartes avancées à droite (même ordre de types).
        const rang = g => (g.forte ? 100 : 0) + (PAQUET_ORDRE_TYPES.indexOf(g.type) + 1 || 9) * 10;
        return liste.sort((a, b) => rang(a) - rang(b));
      }
      /* Face d'une carte avancée (Taekun, 2026-11-05) : plus d'illustration,
         le logo d'achat du marché (icône du type + ×2 ou ↷) à sa place, et
         son nom et son effet écrits. Même balisage partout : main, pioche,
         défausse (window.ILYOS_CARTES_SPECIALES[action].face). */
      function paquetFaceSpeciale(action) {
        const def = PAQUET_CARTES[action];
        if (!def) return "";
        const marque = paquetMarque(def);
        return `<span class="cc-logo"><span class="cc-logo-rond">${paquetIcone(action)}${marque ? `<em>${marque}</em>` : ""}</span></span>`
          + `<span class="cc-texte"><b>${def.nom}</b><i>${def.texte || def.effet}</i></span>`;
      }
      function paquetRendreMain() {
        if (typeof document === "undefined") return;
        const actif = !!state && paquetActif() && !state.tutorial && !state.puzzle;
        document.body.classList.toggle("rt-main-cartes", actif);
        let main = document.getElementById("rtMain");
        if (!actif) { main?.remove(); return; }
        /* Téléphone à l'horizontale : les actions sont en colonne à droite ;
           la main se pose à part, en rangée en bas de l'écran. */
        const horizontal = typeof matchMedia === "function" && matchMedia("(orientation: landscape) and (max-height: 500px)").matches;
        /* Interface « une main » en portrait (css/portrait-mobile.css) : la
           rangée du pouce n'a de place que pour l'île et FIN ; la main se
           pose en rangée à part, au-dessus des piles (css/rotation.css). */
        const unemain = typeof matchMedia === "function" && document.documentElement.dataset.interfaceTel === "on"
          && matchMedia("(orientation: portrait) and (max-width: 820px)").matches;
        const dock = horizontal || unemain ? els.gameScreen : document.querySelector("#ilyosHudOrganicV2 .ov2-dock");
        if (!dock) return;
        if (!main || main.parentElement !== dock) {
          main?.remove();
          main = document.createElement("div");
          main.id = "rtMain";
          main.className = "rt-main";
          main.addEventListener("click", evenement => {
            const groupe = evenement.target.closest(".rt-main-groupe");
            if (!groupe || groupe.classList.contains("rt-main-off")) return;
            paquetJouerCarte(groupe.dataset.action, groupe.dataset.type);
          });
          dock.appendChild(main);
        }
        const joueur = joueurDuDock();
        const aMoi = joueur === currentPlayer() && canLocalPlayerAct();
        const armee = paquetCarteArmee();
        const html = paquetGroupesMain(joueur).map(g => {
          const bouton = document.getElementById(PAQUET_BOUTON_TYPE[g.type]);
          const def = PAQUET_CARTES[g.action];
          const nom = def?.nom || ACTIONS[g.action]?.name || g.action;
          const face = g.forte ? paquetFaceSpeciale(g.action) : "";
          // Plus d'éventail : une seule carte, le chiffre au-dessus suffit (Taekun, 2026-11-05).
          const visibles = 1;
          const cartes = Array.from({ length: visibles }, (_, i) =>
            `<span class="card-cycle-v7-card card-cycle-v10-card type-${String(g.type).toLowerCase()}${g.forte ? " is-speciale" : ""}" style="--i:${i - (visibles - 1) / 2}">${face}</span>`).join("");
          const classes = ["rt-main-groupe", `type-${String(g.type).toLowerCase()}`];
          if (g.forte) classes.push("rt-main-forte");
          if (!g.n) classes.push("rt-main-reserve-seule");
          /* Une carte avancée se joue au clic tant que c'est mon tour ; une
             carte de base suit son bouton d'action. */
          if (g.forte ? !aMoi : (!bouton || bouton.disabled)) classes.push("rt-main-off");
          const active = state.selectedActionType === g.type && (state.phase === "ACTION" || state.phase === "SMART_CHAR");
          if (active && (g.forte ? armee?.action === g.action : !armee)) classes.push("rt-main-actif");
          // Carte à pouvoir en cours de geste (rotation-pouvoirs.js).
          if (pouvoirActionEnCours() === g.action) classes.push("rt-main-actif");
          /* Portails : la carte de base qui paie l'invocation en cours. */
          const paye = g.forte ? 0 : (paiementPortailParType()[g.type] || 0);
          if (paye) classes.push("rt-main-paye");
          /* Un seul chiffre, en haut à droite : tout ce qui reste jouable de
             cette carte, main et réserve comprises (Taekun, 2026-11-05). */
          const total = g.n + (g.reserve || 0);
          const titre = `${nom} : ${total} disponible${total > 1 ? "s" : ""}${g.forte && def?.effet ? ` — ${def.effet} (clic pour la jouer)` : ""}`;
          return `<button type="button" class="${classes.join(" ")}" data-type="${g.type}" data-action="${g.action}"${paye ? ` data-paye="${paye}"` : ""} title="${titre}" aria-label="${titre}">`
            + `<span class="rt-main-eventail" data-n="${visibles}">${cartes}</span>`
            + `<b class="rt-main-qte">${total}</b></button>`;
        }).join("");
        if (main.dataset.html !== html) { main.innerHTML = html; main.dataset.html = html; }
        main.style.setProperty("--n", String(main.children.length || 1));
        document.body.style.setProperty("--rt-n", String(main.children.length || 1));
      }

      const paquetRenderAllBase = renderAll;
      renderAll = function renderAllPaquet(...args) {
        /* Carte avancée armée : elle ne vaut que pour l'action lancée par
           son clic ; annulée ou finie, elle redevient une simple carte en main. */
        if (paquetArmeeId && !paquetArmement && state) {
          const armee = paquetCarteArmee();
          if (!armee || state.selectedActionType !== PAQUET_CARTES[armee.action].type) paquetArmeeId = null;
        }
        const resultat = paquetRenderAllBase.apply(this, args);
        if (!ilyosSimulationActive) {
          /* Le choix d'abord et à part : une erreur du marché ne doit pas
             laisser le panneau du choix ouvert ou figé. */
          try {
            paquetRendreChoix();
            if (choixEnCours()) choixProgrammerIA();
          } catch (erreur) {
            console.warn("[ILYOS] choix de départ", erreur);
          }
          try {
            paquetRendreMarche();
            paquetMarquerDock();
            paquetRendreMain();
          } catch (erreur) {
            console.warn("[ILYOS] marché", erreur);
          }
        }
        return resultat;
      };

      /* Noms des cartes du marché pour les panneaux Pioche / Défausse
         (js/deck-discard-viewer-v2.js), qui ne lisent que l'état sauvegardé. */
      window.ILYOS_CARTES_SPECIALES = Object.fromEntries([
        ...Object.entries(PAQUET_CARTES).filter(([, def]) => defSpeciale(def))
          .map(([cle, def]) => [cle, { nom: def.nom, type: def.type, valeur: def.valeur, marque: paquetMarque(def), effet: def.effet, texte: def.texte || def.effet, get face() { return paquetFaceSpeciale(cle); } }]),
        ["BOUE", { nom: "Boue", type: null, valeur: 0, effet: "Ne fait rien" }]
      ]);

      window.ILYOS_ROTATION_PAQUET = {
        /* Banc : cliquer une carte de la main, puis dépenser des actions. */
        jouer: (action, type) => paquetJouerCarte(action, type || PAQUET_CARTES[action]?.type || action),
        armee: () => paquetCarteArmee()?.action || null,
        depenser: (type, n = 1) => {
          const pris = consumeAvailableActions(type, n);
          renderAll();
          return { pris, main: currentPlayer().hand.map(c => c.action), dispo: availableActionCount(type) };
        },
        sauts: charId => paquetCasesSaut(characterById(charId)),
        etat: () => (state?.rotation?.marche ? JSON.parse(JSON.stringify(state.rotation.marche)) : null),
        acheter: (index, exiler) => paquetAcheter(index, exiler),
        /* Pour js/card-cycle-animation-v10.js : main en cartes (pioche groupée). */
        mainEnCartes: () => !!state && paquetActif() && !state.tutorial && !state.puzzle,
        refus: () => paquetRefusAchat(),
        choix: () => (state?.rotation?.choix ? JSON.parse(JSON.stringify(state.rotation.choix)) : null),
        prendre: index => choixPrendre(index),
        /* Banc du Bond : cases de saut d'un gardien, puis le geste complet. */
        sauts: charId => paquetCasesSaut(characterById(charId)),
        deplacer: (charId, r, c) => performMoveToCell(characterById(charId), r, c),
        /* Banc : met une carte du marché dans la main du joueur au trait. */
        donner: action => {
          const joueur = state && currentPlayer();
          if (!joueur || !PAQUET_CARTES[action]) return false;
          const carte = { id: `P${joueur.id}-B-${gameRandom().toString(36).slice(2, 7)}`, action, used: false };
          if (carteForte(carte)) carte.restant = PAQUET_CARTES[action].valeur;
          joueur.hand.push(carte);
          renderAll();
          return true;
        },
        reserve: playerId => {
          const joueur = state?.players?.[playerId ?? state?.currentPlayer];
          return joueur ? { MOVE: storedActionCount("MOVE", joueur), PUSH: storedActionCount("PUSH", joueur), MAGIC: storedActionCount("MAGIC", joueur),
            defausse: (joueur.discard || []).map(c => c.action) } : null;
        },
        choixIA: playerId => plannerChoisirAchat(playerId ?? state?.currentPlayer),
        paquet: playerId => {
          const joueur = state?.players?.[playerId ?? state?.currentPlayer];
          return joueur ? { taille: paquetTaille(joueur), cartes: ["deck", "hand", "discard", "reserveCards", "mainGardee"].flatMap(z => (joueur[z] || []).map(c => c.action)) } : null;
        }
      };
