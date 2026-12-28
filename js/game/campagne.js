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
            texte: "Le chemin est coupé. Une seule île peut le refaire : faites-la tourner avec la Magie (chacun en reçoit une au premier tour), puis passez tous les trois.",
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
            repit: 3,
            // Le chapitre se résout par la Magie : chacun en reçoit une au premier tour.
            depart: ["MAGIC"]
          },
          /* Chapitres de réserve : seulement tirés sur la carte de
             l'Expédition (mode hybride), jamais dans le Récit. */
          {
            id: "exode-a", titre: "Les marches", reserve: true,
            texte: "Un long escalier d'îles qui serpente jusqu'au Refuge. Le chemin est entier : tout est une question de vitesse.",
            carte: [
              "....RRR....",
              "....RRR....",
              "......A....",
              "......A....",
              "....BBA....",
              "....B......",
              "..CCB......",
              "..C........",
              "..CDDD.....",
              "...SSSD....",
              "...SSS....."
            ],
            gardiens: [[9, 4], [9, 5]],
            repit: 3
          },
          {
            id: "exode-b", titre: "Les trois exilés", reserve: true,
            texte: "Trois gardiens, un seul sentier. Celui qui traîne retarde tout le monde : poussez-vous en avant.",
            carte: [
              "....RRR....",
              "....RRR....",
              ".....A.....",
              ".....A.....",
              ".....ABB...",
              ".......B...",
              ".....CCB...",
              ".....C.....",
              "...DDC.....",
              "...DSSSS...",
              "....SSS...."
            ],
            gardiens: [[9, 5], [9, 6], [10, 5]],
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
            repit: 4
          }
        ]
      }, {
        /* Acte II · LES FEUX — la nuit arrive de l'ouest (colonne par
           colonne). Gagner : chaque balise ✦ tenue par un gardien, toutes en
           même temps. L'équipe doit donc se séparer. */
        id: "feux", titre: "Acte II · Les Feux", but: "balises", sens: "gauche",
        recit: "Au-delà du Refuge, les vieilles balises sont éteintes. Rallumez-les toutes à la fois : un gardien sur chaque feu, avant que la nuit venue de l'ouest ne vous rattrape.",
        chapitres: [
          {
            id: "feux-1", titre: "Deux feux",
            texte: "Deux balises, deux gardiens : il va falloir se séparer. La nuit arrive de l'ouest, une colonne par manche.",
            carte: [
              "...........",
              ".......BBB.",
              ".......B...",
              ".....AAB...",
              ".....A.....",
              ".SSSAA.....",
              ".SS..C.....",
              ".....C.....",
              ".....CCD...",
              ".......DDD.",
              "..........."
            ],
            balises: [[1, 9], [9, 9]],
            gardiens: [[5, 1], [6, 1]],
            repit: 3
          },
          {
            id: "feux-2", titre: "Trois feux",
            texte: "Trois balises éparpillées, trois gardiens. Un seul sentier au départ : celui qui traîne bloque les autres.",
            carte: [
              "...........",
              "......AAA..",
              "......A....",
              "....BBA....",
              "....B......",
              ".SSSBBCCCC.",
              ".SS..D.....",
              ".....D.....",
              ".....DEEE..",
              "...........",
              "..........."
            ],
            balises: [[1, 8], [5, 9], [8, 8]],
            gardiens: [[5, 1], [5, 2], [6, 1]],
            repit: 3
          },
          {
            id: "feux-3", titre: "Le carrefour", fin: true,
            texte: "Chapitre de fin. Trois feux, trois sentiers, et un seul carrefour pour s'y engager. Ne vous gênez pas : la nuit, elle, passe partout.",
            carte: [
              "...........",
              "......GGG..",
              "......G....",
              "....FFG....",
              "....F......",
              ".SSSSKHHHH.",
              "....I......",
              "....I......",
              "....IIJJ...",
              ".......JJ..",
              "..........."
            ],
            balises: [[1, 8], [5, 9], [9, 8]],
            gardiens: [[5, 1], [5, 2], [5, 3]],
            repit: 3
          }
        ]
      }, {
        /* Acte III · LE SIÈGE — plus de nuit qui avance : des assaillants
           sortent des nids (œufs chiffrés = manches avant la sortie) et
           marchent vers le village commun (V), une case par manche, par le
           plus court chemin d'îles. Un assaillant au village : perdu.
           Gagner : tenir jusqu'à l'aube, ou faire tomber tous les
           assaillants. On les pousse dans le vide ; la Magie peut aussi
           tourner un pont pour leur couper la route. */
        id: "siege", titre: "Acte III · Le Siège", but: "siege",
        recit: "Les feux ont attiré ce qui rôde dans la nuit. Les assaillants sortent de leurs nids et marchent sur le village : tenez les ponts jusqu'à l'aube.",
        chapitres: [
          {
            id: "siege-1", titre: "Les deux portes",
            texte: "Deux ponts mènent au village, un nid au bout de chacun. Postez-vous aux coudes des ponts : de là, une poussée suffit à jeter un assaillant dans le vide.",
            carte: [
              "...........",
              ".NN........",
              "..B........",
              "..B........",
              "..BBVVV....",
              "....VVV....",
              "....VVVCC..",
              "........C..",
              "........C..",
              ".......MM..",
              "..........."
            ],
            nids: [[1, 1], [9, 8]],
            vagues: [[2, 0], [3, 1], [5, 0], [6, 1]],
            gardiens: [[5, 4], [5, 6]],
            aube: 10
          },
          {
            id: "siege-2", titre: "Les trois sentiers",
            texte: "Trois nids, trois sentiers tordus, trois gardiens. Chacun tient le sien, mais un assaillant ne s'arrête que devant un gardien.",
            carte: [
              "...........",
              "...........",
              "...........",
              ".........EE",
              "....VVV.DD.",
              "W.BBVVVDD..",
              "WBB.VVV....",
              "....F......",
              "....FF.....",
              ".....F.....",
              ".....SS...."
            ],
            nids: [[5, 0], [3, 10], [10, 6]],
            vagues: [[2, 0], [3, 1], [4, 2], [6, 0], [7, 1], [8, 2]],
            gardiens: [[5, 4], [5, 6], [6, 5]],
            aube: 11
          },
          {
            id: "siege-3", titre: "La nuit des brutes", fin: true, forcent: true,
            texte: "Chapitre de fin. Quatre nids, et des Colosses qui ne s'arrêtent plus devant vous : ils poussent le gardien qui leur barre la route. Ne restez jamais dos au vide.",
            carte: [
              "...NN......",
              "....A......",
              "....AA.....",
              ".....A...EE",
              "....VVV.DD.",
              "W.BBVVVDD..",
              "WBB.VVV....",
              "....F......",
              "....FF.....",
              ".....F.....",
              ".....SS...."
            ],
            nids: [[5, 0], [3, 10], [10, 6], [0, 3]],
            vagues: [[2, 0], [2, 1], [3, 2], [3, 3], [5, 0], [5, 1], [6, 2], [6, 3]],
            gardiens: [[5, 4], [5, 6], [5, 5]],
            aube: 11
          }
        ]
      }, {
        /* Acte IV · LA NUIT TOUT AUTOUR — la finale. La nuit se referme
           depuis les quatre bords à la fois, un anneau par manche. Trois
           couronnes gisent au bout des îles : un gardien qui s'arrête dessus
           la ramasse (il peut en porter plusieurs), et la dépose en entrant
           au Sanctuaire doré, au centre. Gagner : les trois couronnes au
           Sanctuaire. Une couronne laissée sur une île qui tombe s'éteint :
           perdu. */
        id: "nuit", titre: "Acte IV · La Nuit tout autour", but: "couronnes", sens: "anneau",
        recit: "Il ne reste qu'un seul feu : le Sanctuaire, au cœur de l'archipel. La nuit se referme de tous côtés. Ramenez-y les trois couronnes avant qu'elle ne les éteigne.",
        chapitres: [
          {
            id: "nuit-1", titre: "Les trois couronnes",
            texte: "Trois couronnes, trois chemins, trois gardiens. La nuit se referme depuis les quatre bords : allez les chercher, et rentrez au Sanctuaire.",
            carte: [
              "...........",
              ".....a.....",
              ".....b.....",
              ".....c.....",
              "....RRR....",
              ".defRRRghi.",
              "....RRR....",
              "...........",
              "...........",
              "...........",
              "..........."
            ],
            couronnes: [[1, 5], [5, 1], [5, 9]],
            gardiens: [[4, 5], [5, 4], [5, 6]],
            repit: 2
          },
          {
            id: "nuit-2", titre: "Deux pour trois",
            texte: "Deux gardiens seulement pour trois couronnes : l'un d'eux devra en rapporter deux. Choisissez bien qui va où.",
            carte: [
              "...........",
              ".....a.....",
              ".....b.....",
              ".....c.....",
              "....RRR....",
              ".defRRR....",
              "....RRR....",
              ".....g.....",
              ".....h.....",
              ".....i.....",
              "..........."
            ],
            couronnes: [[1, 5], [5, 1], [9, 5]],
            gardiens: [[4, 5], [6, 5]],
            repit: 2
          },
          {
            id: "nuit-3", titre: "Minuit", fin: true,
            texte: "Chapitre de fin. Des sentiers tordus, un pont à tourner pour la couronne du sud (chacun reçoit une Magie au premier tour), et la nuit qui se referme. Le dernier feu de l'archipel vous attend.",
            carte: [
              "...........",
              "..a........",
              "..bbb....d.",
              "....c..fee.",
              "....RRRf...",
              "....RRR....",
              "....RRR....",
              "......PP...",
              "...........",
              "......q....",
              "..........."
            ],
            couronnes: [[1, 2], [2, 9], [9, 6]],
            gardiens: [[4, 4], [4, 6], [6, 5]],
            repit: 3,
            // Le pont du sud se tourne à la Magie : chacun en reçoit une au premier tour.
            depart: ["MAGIC"]
          }
        ]
      }];
      // Actes annoncés, pas encore jouables.
      const CAMPAGNE_ACTES_A_VENIR = [];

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
        // Un seul camp… sauf les assaillants du Siège (camp -1), jamais confiés.
        return campagne() ? a === b || (a !== -1 && b !== -1) : campagneMemeEquipeBase(a, b);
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
      /* Profondeur d'une case depuis le bord d'où vient la nuit (0 = la
         première rangée ou colonne emportée). */
      function campagneProfondeur(r, c, source = state) {
        const sens = campagne(source)?.sens || "bas";
        if (sens === "anneau") return Math.min(r, c, GRID - 1 - r, GRID - 1 - c);
        return sens === "gauche" ? c : sens === "droite" ? GRID - 1 - c : sens === "haut" ? r : GRID - 1 - r;
      }

      // Cases noires : les `nuit` premières rangées (ou colonnes) depuis le bord.
      function campagneNoire(r, c, source = state) {
        const cp = campagne(source);
        return !!cp && campagneProfondeur(r, c, source) < cp.nuit;
      }

      // Ce que la prochaine avancée de la nuit emportera.
      function campagneMenace(r, c, source = state) {
        const cp = campagne(source);
        // Pendant le répit, la prochaine manche n'apporte pas encore la nuit.
        return !!cp && (source.round || 1) + 1 > cp.repit && campagneProfondeur(r, c, source) < cp.nuit + 1;
      }

      function campagneIleMenacee(ile, source = state) {
        return !ile.refuge && ile.cells.some(([r, c]) => campagneMenace(r, c, source));
      }

      function campagneAvancerNuit() {
        let cp = campagne();
        // Pierre de lune : une avancée de la nuit annulée (jamais dans les calculs du CPU).
        if (cp.pierre > 0 && !ilyosSimulationActive) {
          state.rules = { ...state.rules, campagne: { ...cp, pierre: cp.pierre - 1, manche: state.round } };
          if (cp.roguelite) campagneRogueMaj(co => { co.reliques.pierre = Math.max(0, (co.reliques.pierre || 0) - 1); });
          else if (cp.expedition) campagneExpeditionMaj(campagneChapitre(cp.chapitre)?.acte.id, ex => { ex.reliques.pierre = Math.max(0, (ex.reliques.pierre || 0) - 1); });
          showToast("La Pierre de lune retient la nuit une manche.");
          return;
        }
        // Nuit vorace : sa première avancée emporte deux rangées.
        if (cp.vorace && cp.nuit === 0) {
          state.rules = { ...state.rules, campagne: { ...cp, nuit: 1 } };
          cp = campagne();
        }
        // Copie à l'écriture : un clone du planner peut partager l'objet.
        state.rules = { ...state.rules, campagne: { ...cp, nuit: cp.nuit + 1, manche: state.round } };
        const tombees = state.islands.filter(ile => !ile.refuge && ile.cells.some(([r, c]) => campagneNoire(r, c)));
        if (!ilyosSimulationActive) {
          tombees.forEach(ile => effondrementAnimerChute(ile));
          playSfx("fall", { c: CENTER.c, delay: .05 });
        }
        const sous = new Set();
        tombees.forEach(ile => ile.cells.forEach(([r, c]) => sous.add(`${r},${c}`)));
        state.islands = state.islands.filter(ile => !tombees.includes(ile));
        (state.characters || []).filter(g => sous.has(`${g.r},${g.c}`) || campagneNoire(g.r, g.c)).forEach(g => {
          removeCharacterFromGame(g, g.r, g.c, { dr: 0, dc: 0, toR: g.r, toC: g.c });
        });
        campagneCouronnesEteindre();
      }

      const campagneDebutTourBase = scoreCrownsAtTurnStart;
      scoreCrownsAtTurnStart = function scoreCrownsAtTurnStartCampagne(player, options = {}) {
        const cp = campagne();
        if (!cp) return campagneDebutTourBase(player, options);
        if (options.immediat || state.winner !== null || cp.manche === state.round) return 0;
        if (state.round > cp.repit) campagneAvancerNuit();
        else state.rules = { ...state.rules, campagne: { ...cp, manche: state.round } };
        if (cp.but === "siege") campagneSiegeManche();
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

      // Balises tenues : une île dessous et un gardien dessus.
      function campagneBalisesTenues(source = state) {
        const cp = campagne(source);
        return (cp?.balises || []).filter(([r, c]) => islandAtIn(source, r, c)
          && campagneGardiens(source).some(g => g.r === r && g.c === c)).length;
      }
      function islandAtIn(source, r, c) {
        return (source.islands || []).some(is => is.cells.some(([ir, ic]) => ir === r && ic === c));
      }

      function campagneGagnee(source = state) {
        const cp = campagne(source);
        const gardiens = campagneGardiens(source);
        if (!cp || gardiens.length !== cp.total) return false;
        if (cp.but === "balises") return campagneBalisesTenues(source) === cp.balises.length;
        if (cp.but === "couronnes") return cp.couronnes.every(k => k.deposee);
        if (cp.but === "siege") return !cp.envahi && ((source.round || 1) >= cp.aube
          || (!cp.attente.length && !campagneAssaillants(source).length));
        return gardiens.every(g => campagneSurRefuge(g, source));
      }

      const campagneRemoveBase = removeCharacterFromGame;
      // Plume (relique) : la chute est rattrapée, le gardien est reposé sur
      // la case libre et sûre la plus proche (jamais le Refuge).
      function campagneCaseDeSecours(char) {
        let meilleure = null, dMin = Infinity;
        state.islands.forEach(ile => {
          if (ile.refuge || campagneIleMenacee(ile)) return;
          ile.cells.forEach(([r, c]) => {
            if (campagneNoire(r, c) || state.characters.some(g => g !== char && g.r === r && g.c === c)) return;
            const d = Math.abs(r - char.r) + Math.abs(c - char.c);
            if (d < dMin) { dMin = d; meilleure = [r, c]; }
          });
        });
        return meilleure;
      }

      removeCharacterFromGame = function removeCharacterFromGameCampagne(char, ...args) {
        const cpP = campagne();
        if (cpP?.plume > 0 && char && !char.creature && !ilyosSimulationActive && state.winner === null) {
          const secours = campagneCaseDeSecours(char);
          if (secours) {
            state.rules = { ...state.rules, campagne: { ...cpP, plume: cpP.plume - 1 } };
            if (cpP.roguelite) campagneRogueMaj(co => { co.reliques.plume = Math.max(0, (co.reliques.plume || 0) - 1); });
            else campagneExpeditionMaj(campagneChapitre(cpP.chapitre)?.acte.id, ex => { ex.reliques.plume = Math.max(0, (ex.reliques.plume || 0) - 1); });
            [char.r, char.c] = secours;
            playSfx("victory");
            showToast("La Plume rattrape le gardien.");
            renderAll();
            return;
          }
        }
        const cpA = campagne();
        if (cpA?.but === "siege" && char?.creature) {
          state.rules = { ...state.rules, campagne: { ...cpA, tombes: (cpA.tombes || 0) + 1 } };
        }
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
        if (cp.expedition) campagneExpeditionFinChapitre(cp.chapitre, victoire);
        if (cp.roguelite) campagneRogueFinChapitre(cp.chapitre, victoire);
        if (victoire) {
          campagneNoterVictoire(cp.chapitre, state.round);
          playVictoryCelebration(0);
          playSfx("victory");
        } else {
          playSfx("defeat");
        }
        if (!state.onlineMode) clearLocalSession();
        setTimeout(() => cp.roguelite ? campagneRogueOuvrir() : cp.expedition ? campagneEcranFinExpedition(victoire, cp) : campagneEcranFin(victoire, cp), victoire ? 1300 : 900);
      }

      /* ---------- Le Siège (acte III) --------------------------------------
         Au début de chaque manche : 1) chaque assaillant avance d'une case
         vers le village, par le plus court chemin d'îles (le plus proche du
         village d'abord) ; un gardien sur sa route l'arrête, sauf les Colosses
         (chapitre « forcent ») qui le poussent d'une case et prennent sa
         place ; 2) les vagues dues sortent de leur nid (une case de nid
         occupée retarde la sortie). Un assaillant qui entre au village : le
         chapitre est perdu. Même code dans les simulations du CPU : il voit
         les assaillants avancer. */
      CREATURES.rodeur = { nom: "Rôdeur", modele: "heroSkeletonMinion" };
      CREATURES.colosse = { nom: "Colosse", modele: "heroSkeletonWarrior" };

      function campagneAssaillants(source = state) {
        return (source.characters || []).filter(g => g.creature);
      }

      function campagneVillage(source = state) {
        return (source.islands || []).find(is => is.refuge) || null;
      }

      /* Distances de marche jusqu'au village ; `murs` : clés "r,c" des cases
         que l'on ne traverse pas. */
      function campagneSiegeDistances(murs = null, source = state) {
        const village = campagneVillage(source);
        const dist = new Array(GRID * GRID).fill(Infinity);
        if (!village) return dist;
        const file = [];
        village.cells.forEach(([r, c]) => { dist[r * GRID + c] = 0; file.push([r, c]); });
        for (let i = 0; i < file.length; i++) {
          const [r, c] = file[i];
          for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const nr = r + dr, nc = c + dc;
            if (nr < 0 || nc < 0 || nr >= GRID || nc >= GRID || dist[nr * GRID + nc] !== Infinity) continue;
            if (!isLand(nr, nc) || murs?.has(`${nr},${nc}`)) continue;
            dist[nr * GRID + nc] = dist[r * GRID + c] + 1;
            file.push([nr, nc]);
          }
        }
        return dist;
      }

      /* Le pas d'un assaillant : d'abord un chemin libre (gardiens et autres
         assaillants contournés) ; sinon le chemin le plus court, quitte à
         buter sur un gardien. Rend { r, c, dr, dc } ou null. */
      function campagneSiegePas(a) {
        const occupees = new Set((state.characters || []).filter(g => g !== a).map(g => `${g.r},${g.c}`));
        const choisir = dist => {
          const d = dist[a.r * GRID + a.c];
          if (d === Infinity || d === 0) return null;
          for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const r = a.r + dr, c = a.c + dc;
            if (r >= 0 && c >= 0 && r < GRID && c < GRID && dist[r * GRID + c] === d - 1) return { r, c, dr, dc };
          }
          return null;
        };
        return choisir(campagneSiegeDistances(occupees)) || choisir(campagneSiegeDistances());
      }

      function campagneSiegeManche() {
        let cp = campagne();
        if (!cp || cp.envahi || state.round >= cp.aube) return;
        const village = campagneVillage();
        if (!village) return;
        const auVillage = (r, c) => village.cells.some(([vr, vc]) => vr === r && vc === c);
        const anime = !ilyosSimulationActive && isKayKitBoardActive() && !kaykitReducedMotion();
        let envahi = false;
        // 1) Les assaillants avancent, le plus proche du village d'abord.
        const dist = campagneSiegeDistances();
        const ordre = campagneAssaillants().slice().sort((x, y) => dist[x.r * GRID + x.c] - dist[y.r * GRID + y.c]);
        for (const a of ordre) {
          if (!characterById(a.id)) continue;
          if (auVillage(a.r, a.c)) { envahi = true; break; }
          const pas = campagneSiegePas(a);
          if (!pas) continue;
          let bloqueur = characterAt(pas.r, pas.c);
          if (bloqueur && !bloqueur.creature && a.creature === "colosse") {
            const plan = resoudrePousseeBloc(pas.r, pas.c, pas.dr, pas.dc, 1);
            if (plan) {
              if (anime) {
                queueKayKitActionAnimation(a.id, "attack", 900, { r: pas.r, c: pas.c });
                plan.mouvements.filter(mv => mv.kind !== "crown" && mv.id != null && !mv.chute)
                  .forEach(mv => queueKayKitActionAnimation(mv.id, "hurt", 850, { r: a.r, c: a.c }));
                plan.mouvements.filter(mv => mv.chute && mv.kind !== "crown" && mv.id != null)
                  .forEach(mv => queueKayKitCharacterFall(mv.id, [mv.to[0] - mv.from[0], mv.to[1] - mv.from[1]]));
                playSfx("push", { c: a.c });
              }
              appliquerPousseeBloc(plan, pas.dr, pas.dc);
              if (!state || state.winner !== null || !campagne()) return;
            }
            bloqueur = characterAt(pas.r, pas.c);
          }
          if (bloqueur) continue;
          const de = [a.r, a.c];
          a.r = pas.r; a.c = pas.c;
          if (anime) queueKayKitActionAnimation(a.id, "move", 700, { r: a.r, c: a.c }, [[a.r, a.c]], null, de);
          if (auVillage(a.r, a.c)) { envahi = true; break; }
        }
        // 2) Les vagues dues sortent de leur nid.
        cp = campagne();
        let prochain = cp.prochain || 0;
        const attente = [];
        cp.attente.forEach(v => {
          const [r, c] = cp.nids[v.nid];
          if (envahi || v.manche > state.round || !isLand(r, c) || characterAt(r, c)) { attente.push(v); return; }
          const espece = cp.forcent ? "colosse" : "rodeur";
          state.characters.push({ id: `cp-as-${prochain++}`, player: -1, creature: espece, r, c });
          if (!ilyosSimulationActive) playSfx("fall", { c, delay: .02 });
        });
        state.rules = { ...state.rules, campagne: { ...cp, attente, prochain, envahi } };
        if (envahi && !ilyosSimulationActive) {
          showToast("Un assaillant est entré au village !");
          campagneTerminer(false);
        }
      }

      /* Ce que le CPU cherche au Siège : faire tomber les assaillants,
         surtout les plus avancés ; aller au-devant d'eux ; barrer les
         chemins (un gardien sur la route arrête un Rôdeur) ; et ne jamais se
         tenir là où un Colosse le pousserait dans le vide. */
      function campagneSiegeEvaluer(cp, gardiens) {
        let valeur = (cp.tombes || 0) * 2600;
        const assaillants = campagneAssaillants();
        const murs = cp.forcent ? null : new Set(gardiens.map(g => `${g.r},${g.c}`));
        const dist = campagneSiegeDistances(murs);
        assaillants.forEach(a => {
          const d = dist[a.r * GRID + a.c];
          if (d === 0) { valeur -= 1e6; return; }
          if (d === Infinity) { valeur -= 60; return; }
          valeur -= (14 - Math.min(d, 13)) ** 2 * 26 + (d <= 1 ? 5000 : d <= 2 ? 1200 : 0);
        });
        // Les cibles : les assaillants, sinon les nids d'où sortira la suite.
        const cibles = assaillants.length
          ? assaillants.map(a => [a.r, a.c])
          : cp.attente.map(v => cp.nids[v.nid]);
        gardiens.forEach(g => {
          if (cibles.length) {
            const m = Math.min(...cibles.map(([r, c]) => Math.abs(r - g.r) + Math.abs(c - g.c)));
            valeur -= Math.max(0, m - 1) * 45;
          }
        });
        if (cp.forcent) {
          assaillants.forEach(a => {
            const pas = campagneSiegePas(a);
            const g = pas && characterAt(pas.r, pas.c);
            if (!g || g.creature) return;
            const plan = resoudrePousseeBloc(pas.r, pas.c, pas.dr, pas.dc, 1);
            if (plan?.mouvements?.some(mv => mv.chute && mv.kind !== "crown" && !characterById(mv.id)?.creature)) valeur -= 9000;
          });
        }
        if (plannerTraceEval) plannerTraceEval.push({ terme: "campagne-siege", montant: valeur, note: null });
        return valeur;
      }

      /* ---------- Les couronnes (acte IV) ----------------------------------
         Trois couronnes propres à la campagne (le moteur n'en porte que
         deux) : { r, c, porteur, deposee, perdue } dans state.rules.campagne,
         donc copiées avec les clones du planner. Mises à jour après chaque
         geste (déplacement, poussée, magie) : un gardien sur la case d'une
         couronne au sol la ramasse ; un porteur sur le Sanctuaire la dépose. */
      function campagneCouronnesMaj() {
        const cp = campagne();
        if (!cp?.couronnes) return;
        let change = false;
        const couronnes = cp.couronnes.map(k => {
          if (k.deposee || k.perdue) return k;
          const n = { ...k };
          if (n.porteur) {
            const g = characterById(n.porteur);
            if (!g) return k;
            if (n.r !== g.r || n.c !== g.c) { n.r = g.r; n.c = g.c; change = true; }
          } else {
            const g = characterAt(n.r, n.c);
            if (!g || g.creature) return k;
            n.porteur = g.id;
            change = true;
            if (!ilyosSimulationActive) { playSfx("crownTake", { c: n.c }); showToast("Une couronne est ramassée."); }
          }
          const g = characterById(n.porteur);
          if (g && campagneSurRefuge(g)) {
            n.deposee = true;
            n.porteur = null;
            change = true;
            if (!ilyosSimulationActive) { playSfx("victory"); showToast("Une couronne rejoint le Sanctuaire."); }
          }
          return n;
        });
        if (change) state.rules = { ...state.rules, campagne: { ...cp, couronnes } };
      }

      // La nuit a avancé : une couronne au sol sans île dessous s'éteint.
      function campagneCouronnesEteindre() {
        const cp = campagne();
        if (!cp?.couronnes) return;
        let eteinte = false;
        const couronnes = cp.couronnes.map(k => {
          if (k.deposee || k.perdue || k.porteur || (isLand(k.r, k.c) && !campagneNoire(k.r, k.c))) return k;
          eteinte = true;
          return { ...k, perdue: true };
        });
        if (!eteinte) return;
        state.rules = { ...state.rules, campagne: { ...cp, couronnes } };
        if (!ilyosSimulationActive) {
          showToast("Une couronne s'est éteinte dans la nuit.");
          campagneTerminer(false);
        }
      }

      const campagneMoveCoreBase = applyMoveCore;
      applyMoveCore = function applyMoveCoreCampagne(...args) {
        const res = campagneMoveCoreBase(...args);
        if (res && campagne()?.couronnes) campagneCouronnesMaj();
        return res;
      };
      const campagnePushCoreBase = applyPushCore;
      applyPushCore = function applyPushCoreCampagne(...args) {
        const res = campagnePushCoreBase(...args);
        if (res && campagne()?.couronnes) campagneCouronnesMaj();
        return res;
      };
      // Une couronne au sol tourne avec son île (les cases gardent leur ordre).
      const campagneMagieCoreBase = applyMagicRotationCore;
      applyMagicRotationCore = function applyMagicRotationCoreCampagne(islandId, ...args) {
        const cp = campagne();
        const ile = cp?.couronnes ? state.islands.find(is => is.id === islandId) : null;
        const suivies = ile ? cp.couronnes.map((k, i) => (!k.porteur && !k.deposee && !k.perdue)
          ? { i, j: ile.cells.findIndex(([r, c]) => r === k.r && c === k.c) } : null).filter(x => x && x.j >= 0) : [];
        const res = campagneMagieCoreBase(islandId, ...args);
        if (res && suivies.length) {
          const apres = state.islands.find(is => is.id === islandId);
          const cpA = campagne();
          const couronnes = cpA.couronnes.map((k, i) => {
            const s = suivies.find(x => x.i === i);
            return s && apres?.cells[s.j] ? { ...k, r: apres.cells[s.j][0], c: apres.cells[s.j][1] } : k;
          });
          state.rules = { ...state.rules, campagne: { ...cpA, couronnes } };
        }
        if (res && campagne()?.couronnes) campagneCouronnesMaj();
        return res;
      };

      /* Ce que le CPU cherche : déposer les couronnes, rapprocher les
         porteurs du Sanctuaire, envoyer quelqu'un vers chaque couronne au
         sol, et ne laisser aucune couronne sur une île que la prochaine
         nuit emportera. */
      function campagneCouronnesEvaluer(cp, gardiens, cout) {
        let valeur = 0;
        const versRefuge = campagneDistances();
        const refuge = state.islands.find(is => is.refuge);
        const porteurs = new Set();
        cp.couronnes.forEach(k => {
          if (k.deposee) { valeur += 8000; return; }
          if (k.porteur) {
            const g = characterById(k.porteur);
            if (!g) return;
            porteurs.add(g.id);
            valeur += 4000 - cout(versRefuge, g, refuge ? refuge.cells : []) * 4;
            return;
          }
          const dist = campagneDistances(state, [[k.r, k.c]]);
          const libres = gardiens.filter(g => !porteurs.has(g.id));
          const proches = (libres.length ? libres : gardiens).map(g => cout(dist, g, [[k.r, k.c]]));
          valeur -= Math.min(...proches) * 5;
          const ile = islandAt(k.r, k.c);
          if (!ile || campagneMenace(k.r, k.c) || campagneIleMenacee(ile)) valeur -= 6000;
        });
        // Un gardien sans couronne à aller chercher rentre au Sanctuaire.
        if (cp.couronnes.every(k => k.deposee || k.porteur)) {
          gardiens.filter(g => !porteurs.has(g.id)).forEach(g => { valeur -= cout(versRefuge, g, refuge ? refuge.cells : []) * .3; });
        }
        return valeur;
      }

      /* ---------- IA coéquipière ------------------------------------------ */
      // Distance de marche jusqu'au Refuge (cases de terre, sans compter les
      // gardiens) ; sans chemin, une distance à vol d'oiseau alourdie.
      function campagneDistances(source = state, depart = null) {
        const n = GRID;
        const dist = new Array(n * n).fill(Infinity);
        const file = [];
        const cases = depart || source.islands.find(is => is.refuge)?.cells;
        if (!cases) return dist;
        cases.forEach(([r, c]) => { if (!isLand(r, c)) return; dist[r * n + c] = 0; file.push([r, c]); });
        for (let i = 0; i < file.length; i++) {
          const [r, c] = file[i];
          for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nr = r + dr, nc = c + dc;
            if (nr < 0 || nc < 0 || nr >= n || nc >= n || dist[nr * n + nc] !== Infinity) continue;
            if (!isLand(nr, nc) || campagneNoire(nr, nc, source)) continue;
            dist[nr * n + nc] = dist[r * n + c] + 1;
            file.push([nr, nc]);
          }
        }
        return dist;
      }

      function campagneEvaluer() {
        const cp = campagne();
        const gardiens = campagneGardiens(state);
        if (gardiens.length < cp.total || cp.envahi) return -1e7;
        if (campagneGagnee()) return 1e7;
        if (cp.but === "siege") return campagneSiegeEvaluer(cp, gardiens);
        if (cp.couronnes?.some(k => k.perdue)) return -1e7;
        const refuge = state.islands.find(is => is.refuge);
        // Coût de marche d'un gardien vers une cible (case ou cases).
        const cout = (dist, g, cibles) => {
          const d = dist[g.r * GRID + g.c];
          if (d !== Infinity) return d * 90 + d * d * 9;   // au carré : l'équipe avance ensemble
          const vol = cibles.length ? Math.min(...cibles.map(([r, c]) => Math.abs(r - g.r) + Math.abs(c - g.c))) : 0;
          return 900 + vol * 160;
        };
        let valeur = 0;
        if (cp.but === "balises") {
          // Meilleure répartition des gardiens sur les balises (≤ 3 : toutes
          // les permutations).
          const dists = cp.balises.map(b => campagneDistances(state, [b]));
          const couts = gardiens.map(g => cp.balises.map((b, j) => cout(dists[j], g, [b])));
          let meilleur = Infinity;
          const essayer = (i, pris, somme) => {
            if (somme >= meilleur) return;
            if (i === gardiens.length || pris.size === cp.balises.length) { meilleur = Math.min(meilleur, somme); return; }
            let place = false;
            cp.balises.forEach((_, j) => { if (!pris.has(j)) { place = true; pris.add(j); essayer(i + 1, pris, somme + couts[i][j]); pris.delete(j); } });
            if (!place) essayer(i + 1, pris, somme);
          };
          essayer(0, new Set(), 0);
          valeur -= meilleur;
          valeur += campagneBalisesTenues() * 400;
        } else if (cp.but === "couronnes") {
          valeur += campagneCouronnesEvaluer(cp, gardiens, cout);
        } else {
          const dist = campagneDistances();
          gardiens.forEach(g => {
            valeur -= cout(dist, g, refuge ? refuge.cells : []);
            if (campagneSurRefuge(g)) valeur += 400;
          });
        }
        gardiens.forEach(g => {
          // La prochaine nuit l'emporterait : gardien perdu.
          const ile = islandAt(g.r, g.c);
          if (campagneMenace(g.r, g.c) || (ile && campagneIleMenacee(ile))) { valeur -= 6000; return; }
          // Marge avant la nuit : rangées (ou colonnes) entre son île et la nuit.
          if (!campagneSurRefuge(g)) {
            const prof = ile ? Math.min(...ile.cells.map(([r, c]) => campagneProfondeur(r, c))) : campagneProfondeur(g.r, g.c);
            const marge = prof - cp.nuit;
            // Couronnes : il faut sortir les chercher, la marge ne pèse qu'au bord de la nuit.
            const seuil = cp.but === "couronnes" ? 2 : 4;
            if (marge < seuil) valeur -= (seuil - marge) * 700;
          }
        });
        if (plannerTraceEval) plannerTraceEval.push({ terme: "campagne", montant: valeur, note: null });
        return valeur;
      }

      /* Les intentions du planner (ses coups candidats) ne connaissent que
         couronnes et villages du jeu classique : en campagne, on lui donne
         aussi le but du chapitre, sans quoi un coup utile peut ne jamais
         être proposé (constaté sur l'acte IV : deux gardiens sur trois ne
         sortaient jamais chercher leur couronne). */
      const campagneIntentionsBase = plannerIntentionsGardien;
      plannerIntentionsGardien = function plannerIntentionsGardienCampagne(playerId, gardien) {
        const intentions = campagneIntentionsBase(playerId, gardien);
        const cp = campagne();
        if (!cp) return intentions;
        const refuge = state.islands.find(is => is.refuge)?.cells || [];
        let cibles = [];
        if (cp.but === "couronnes") {
          const porte = cp.couronnes.some(k => k.porteur === gardien.id);
          const sol = cp.couronnes.filter(k => !k.porteur && !k.deposee && !k.perdue).map(k => [k.r, k.c]);
          cibles = porte || !sol.length ? refuge : sol;
          if (porte && sol.length) intentions.push({ but: "campagne-couronne", cibles: sol });
        } else if (cp.but === "balises") cibles = cp.balises;
        else if (cp.but === "siege") {
          cibles = [];
          campagneAssaillants().forEach(a => orthogonalNeighbors(a.r, a.c).forEach(([r, c]) => { if (isLand(r, c)) cibles.push([r, c]); }));
          if (!cibles.length) cibles = cp.attente.map(v => cp.nids[v.nid]);
        } else cibles = refuge;
        if (cibles.length) intentions.push({ but: "campagne", cibles: cibles.map(([r, c]) => [r, c]) });
        return intentions;
      };

      const campagneEvaluerBase = evaluerEtatStrategique;
      evaluerEtatStrategique = function evaluerEtatStrategiqueCampagne(playerId) {
        return campagne() ? campagneEvaluer() : campagneEvaluerBase(playerId);
      };
      const campagneAiConfigBase = aiConfig;
      aiConfig = function aiConfigCampagne() {
        const cfg = campagneAiConfigBase();
        return campagne() && !cfg.globalPlanning ? { ...cfg, globalPlanning: true } : cfg;
      };

      /* Pioche par tour : avec 3 ou 4 joueurs, chacun pioche moins, pour
         que l'équipe garde à peu près autant de cartes par manche (5 à
         deux, 4 à trois, 3 à quatre). L'Ombre « Main légère » en retire une. */
      const campagnePiocheBase = cartesPiocheesParTour;
      cartesPiocheesParTour = function cartesPiocheesParTourCampagne(source = state) {
        const cp = campagne(source);
        if (!cp) return campagnePiocheBase(source);
        const n = source?.players?.length || 2;
        const base = n >= 4 ? 3 : n === 3 ? 4 : 5;
        return Math.max(2, base - (cp.mainLegere || 0));
      };

      /* ---------- Variantes de plateau (roguelite) ----------------------------
         « miroir » : plateau retourné de gauche à droite ; « quart » : tourné
         d'un quart de tour. Tout suit : îles, gardiens, balises, nids,
         couronnes, et le côté d'où vient la nuit. */
      function campagneVariante(chapitre, variante) {
        if (!variante) return chapitre;
        const n = chapitre.carte.length - 1;
        const f = variante === "miroir" ? ([r, c]) => [r, n - c] : ([r, c]) => [c, n - r];
        const cases = (liste) => liste ? liste.map(p => f(p)) : liste;
        const carte = chapitre.carte.map(l => [...l]);
        const neuve = carte.map(l => l.map(() => "."));
        carte.forEach((l, r) => l.forEach((x, c) => { const [nr, nc] = f([r, c]); neuve[nr][nc] = x; }));
        const sens = { miroir: { gauche: "droite", droite: "gauche" }, quart: { bas: "gauche", gauche: "haut", haut: "droite", droite: "bas" } }[variante];
        return {
          ...chapitre, carte: neuve.map(l => l.join("")),
          gardiens: cases(chapitre.gardiens), balises: cases(chapitre.balises), nids: cases(chapitre.nids), couronnes: cases(chapitre.couronnes),
          sensVariante: sens
        };
      }

      /* ---------- Mise en place -------------------------------------------- */
      function campagneInstaller(demande) {
        const trouve = campagneChapitre(demande.chapitre);
        if (!trouve || !state) return;
        const acte = trouve.acte;
        const chapitre = campagneVariante(trouve.chapitre, demande.variante);
        // Expédition : les reliques gagnées s'appliquent au chapitre.
        const course = demande.roguelite ? campagneRogue() : null;
        const rel = demande.expedition ? campagneExpedition(acte.id)?.reliques || {} : course?.reliques || {};
        // Roguelite : tous les trois chapitres gagnés, la nuit presse d'une manche.
        const ombres = course?.ombres || {};
        // Roguelite : Ombres choisies + chapitre d'élite (une manche de moins).
        const dur = (ombres.pressee || 0) + (demande.elite ? 1 : 0);
        state.rules = {
          ...(state.rules || {}), disableSecondCrown: true, gardiensPartages: true,
          campagne: {
            chapitre: chapitre.id, nuit: 0, manche: 0, total: chapitre.gardiens.length,
            // Le Siège n'a pas de nuit qui avance : la Lanterne y avance l'aube.
            repit: chapitre.aube ? 999 : Math.max(1, (chapitre.repit || 1) - dur) + (rel.lanterne || 0),
            expedition: !!demande.expedition, roguelite: !!demande.roguelite, dur,
            elite: !!demande.elite, variante: demande.variante || null,
            bottes: !!rel.bottes, cristal: !!rel.cristal, pierre: rel.pierre || 0,
            mainLegere: ombres.main || 0, vorace: !!ombres.vorace, plume: rel.plume || 0, talisman: !!rel.talisman,
            depart: (chapitre.depart || []).slice(),
            but: chapitre.but || acte.but || "refuge",
            sens: (s => chapitre.sensVariante?.[s] || s)(chapitre.sens || acte.sens || "bas"),
            balises: (chapitre.balises || []).map(b => [b[0], b[1]]),
            ...(chapitre.couronnes ? {
              couronnes: chapitre.couronnes.map(([r, c]) => ({ r, c, porteur: null, deposee: false, perdue: false }))
            } : {}),
            ...(chapitre.aube ? {
              aube: chapitre.aube + dur - (rel.lanterne || 0), forcent: !!chapitre.forcent || !!ombres.colosses,
              nids: chapitre.nids.map(n => [n[0], n[1]]),
              // Corne de garde : la dernière vague ne vient pas.
              attente: chapitre.vagues.slice(0, rel.corne ? -1 : undefined).map(([manche, nid]) => ({ manche, nid })),
              tombes: 0, envahi: false, prochain: 0
            } : {})
          }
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
          // R : le Refuge ; V : le village du Siège. Ni l'un ni l'autre ne tourne.
          if (lettre === "R" || lettre === "V") state.islands.find(is => is.id === idIle).refuge = true;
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
          campagneInstaller(campagneEnPreparation);
          campagneEnPreparation = null;
        }
        const resultat = campagneBeginTurnBase(...args);
        // Talisman du vent : une Magie de plus au premier tour de chacun.
        const cpT = campagne();
        if (cpT && !ilyosSimulationActive && state.winner === null) {
          const joueur = currentPlayer();
          const recus = state.campagneTalisman ||= {};
          const donner = action => joueur.hand.push({ id: `CP-${action}-${joueur.id}-${Math.random().toString(36).slice(2, 8)}`, action, used: false });
          let donne = false;
          if (joueur && !recus[joueur.id]) {
            recus[joueur.id] = true;
            // Talisman du vent : une Magie ; Cristal : un Pousser — au premier tour de chacun.
            if (cpT.talisman) { donner("MAGIC"); donne = true; }
            if (cpT.cristal) { donner("PUSH"); donne = true; }
            // Cartes que le chapitre donne d'office (ex. la Magie du « Pont tournant »).
            (cpT.depart || []).forEach(action => { donner(action); donne = true; });
          }
          // Bottes de sept lieues : un Déplacer de plus à chaque tour des trois premières manches.
          const cleBottes = `${joueur?.id}@${state.round}`;
          if (joueur && cpT.bottes && state.round <= 3 && !recus[cleBottes]) {
            recus[cleBottes] = true;
            donner("MOVE");
            donne = true;
          }
          if (donne) renderAll();
        }
        if (campagne() && state.campagneIntro && !ilyosSimulationActive) {
          state.campagneIntro = false;
          campagneEcranIntro();
        }
        return resultat;
      };

      // Victoire : vérifiée après chaque geste, dès que l'écran se redessine.
      const campagneRenderAllBase = renderAll;
      renderAll = function renderAllCampagne(...args) {
        if (campagne()?.couronnes && !ilyosSimulationActive) campagneCouronnesMaj();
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
          if (cp.but === "balises") return `<span class="hud-v2-balises-score cp-hud" title="Balises tenues">✦ ${campagneBalisesTenues()}/${cp.balises.length}</span>`;
          if (cp.but === "couronnes") return `<span class="hud-v2-balises-score cp-hud" title="Couronnes au Sanctuaire">♛ ${cp.couronnes.filter(k => k.deposee).length}/${cp.couronnes.length}</span>`;
          if (cp.but === "siege") return `<span class="hud-v2-balises-score cp-hud" title="Assaillants encore debout ou à venir">☠ ${campagneAssaillants().length + cp.attente.length}</span>`;
          const arrives = campagneGardiens().filter(g => campagneSurRefuge(g)).length;
          return `<span class="hud-v2-balises-score cp-hud" title="Gardiens au Refuge">⌂ ${arrives}/${cp.total}</span>`;
        }
        if (cp.but === "siege") return `<span class="hud-v2-balises-score cp-hud" title="L'aube">☀ dans ${Math.max(0, cp.aube - state.round)}</span>`;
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
        const cle = cp ? `${cp.nuit}|${state.winner}|${state.islands.map(is => `${is.id}:${is.cells.join(";")}`).join("/")}|${cp.but === "balises" ? campagneGardiens().map(g => `${g.r},${g.c}`).join(";") : ""}|${cp.couronnes ? JSON.stringify(cp.couronnes) : ""}|${cp.but === "siege" ? `${state.round}|${(state.characters || []).map(g => `${g.id}@${g.r},${g.c}`).join(";")}|${cp.attente.length}` : ""}` : null;
        const actuel = kaykit3D.campagneCalque;
        if (actuel && actuel.parent && actuel.userData.cle === cle) return;
        if (actuel) { disposeKayKitObjects([actuel]); kaykit3D.campagneCalque = null; }
        if (!cp) return;
        const calque = new THREE.Group();
        calque.userData.cle = cle;
        const refuge = state.islands.find(is => is.refuge);
        if (refuge) calque.add(campagneLisere(refuge, CAMPAGNE_OR));
        menacees.forEach(ile => calque.add(campagneLisere(ile, EFFONDREMENT_BRAISE)));
        // Balises : cadre clair éteint, or quand un gardien la tient.
        (cp.balises || []).forEach(([r, c]) => {
          const terre = !!islandAt(r, c);
          const tenue = terre && campagneGardiens().some(g => g.r === r && g.c === c);
          const piece = rotationConstruireBalise(false);
          const couleur = tenue ? CAMPAGNE_OR : terre ? ROTATION_BALISE_CLAIRE : 0x5d7a8c;
          const { cadreMat, bornes } = piece.userData.rotationParties;
          cadreMat.color.setHex(couleur);
          cadreMat.emissive.setHex(couleur);
          cadreMat.emissiveIntensity = tenue ? .55 : terre ? .35 : .1;
          if (bornes) { bornes.visible = terre; bornes.scale.y = tenue ? 1.35 : 1; }
          const pos = kaykitCellPosition(r, c, kaykitCellSurfaceY(r, c));
          piece.position.set(pos.x, terre ? pos.y + .005 : KAYKIT_LEVELS.islandTop + .01, pos.z);
          calque.add(piece);
        });
        if (cp.but === "siege" && state.winner === null) campagneSiege3D(calque, cp);
        (cp.couronnes || []).forEach(k => {
          if (k.porteur || k.perdue || k.deposee || !isLand(k.r, k.c)) return;
          const couronne = makeCrown();
          couronne.scale.setScalar(.8);
          const p = kaykitCellPosition(k.r, k.c, kaykitCellSurfaceY(k.r, k.c));
          couronne.position.set(p.x, p.y + .12, p.z);
          calque.add(couronne);
        });
        // Couronnes déposées : en cercle au cœur du Sanctuaire.
        const deposees = (cp.couronnes || []).filter(k => k.deposee).length;
        if (deposees && refuge) {
          const rs = refuge.cells.map(([r, c]) => kaykitCellPosition(r, c, kaykitCellSurfaceY(r, c)));
          const cx = rs.reduce((t, p) => t + p.x, 0) / rs.length, cz = rs.reduce((t, p) => t + p.z, 0) / rs.length;
          for (let i = 0; i < deposees; i++) {
            const couronne = makeCrown();
            couronne.scale.setScalar(.7);
            const a = i * Math.PI * 2 / 3 - Math.PI / 2;
            couronne.position.set(cx + Math.cos(a) * .42, rs[0].y + .12, cz + Math.sin(a) * .42);
            calque.add(couronne);
          }
        }
        if (cp.nuit > 0) {
          // Voile de nuit : une plaque sombre posée sur les rangées (ou
          // colonnes) perdues, et une ligne bleue sur son front.
          const S = KAYKIT_CELL_SPACING;
          const noires = [];
          for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) if (campagneNoire(r, c)) noires.push(kaykitCellPosition(r, c));
          const minX = Math.min(...noires.map(p => p.x)) - S / 2, maxX = Math.max(...noires.map(p => p.x)) + S / 2;
          const minZ = Math.min(...noires.map(p => p.z)) - S / 2, maxZ = Math.max(...noires.map(p => p.z)) + S / 2;
          if ((cp.sens || "bas") === "anneau") { campagneVoileAnneau(calque, cp.nuit); noires.length = 0; }
          if (noires.length) {
          const voile = new THREE.Mesh(
            new THREE.BoxGeometry(maxX - minX + .3, .06, maxZ - minZ + .3),
            new THREE.MeshBasicMaterial({ color: 0x060914, transparent: true, opacity: .78, depthWrite: false, toneMapped: false })
          );
          voile.material.userData = { ilyosTransient: true };
          voile.position.set((minX + maxX) / 2, KAYKIT_LEVELS.islandTop + .2, (minZ + maxZ) / 2);
          calque.add(voile);
          const sens = cp.sens || "bas";
          const vertical = sens === "gauche" || sens === "droite";
          const front = new THREE.Mesh(
            vertical ? new THREE.BoxGeometry(.05, .04, maxZ - minZ + .3) : new THREE.BoxGeometry(maxX - minX + .3, .04, .05),
            new THREE.MeshBasicMaterial({ color: 0x6f86ff, toneMapped: false })
          );
          front.material.userData = { ilyosTransient: true };
          const bord = { bas: [(minX + maxX) / 2, minZ], haut: [(minX + maxX) / 2, maxZ], gauche: [maxX, (minZ + maxZ) / 2], droite: [minX, (minZ + maxZ) / 2] }[sens];
          front.position.set(bord[0], KAYKIT_LEVELS.islandTop + .23, bord[1]);
          calque.add(front);
          }
        }
        calque.traverse(o => { o.raycast = () => {}; });
        kaykit3D.dynamicGroup.add(calque);
        kaykit3D.campagneCalque = calque;
      }

      /* Siège : un œuf sur chaque nid qui attend encore une vague, avec le
         nombre de manches avant la sortie ; un fin cadre braise sur la case
         où chaque assaillant posera le pied à la prochaine manche. */
      const campagneChiffres = new Map();
      function campagneChiffre(n) {
        if (!campagneChiffres.has(n)) {
          const toile = document.createElement("canvas");
          toile.width = toile.height = 64;
          const ctx = toile.getContext("2d");
          ctx.font = "bold 46px Georgia, serif";
          ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
          ctx.strokeStyle = "rgba(255,240,230,.92)"; ctx.lineWidth = 6;
          ctx.strokeText(String(n), 32, 35);
          ctx.fillStyle = "#3a0d12";
          ctx.fillText(String(n), 32, 35);
          campagneChiffres.set(n, new THREE.CanvasTexture(toile));
        }
        return campagneChiffres.get(n);
      }
      function campagneSiege3D(calque, cp) {
        cp.nids.forEach(([r, c], i) => {
          const vagues = cp.attente.filter(v => v.nid === i);
          if (!vagues.length || !isLand(r, c) || characterAt(r, c)) return;
          const n = Math.max(1, Math.min(...vagues.map(v => v.manche)) - state.round);
          const oeuf = creaturesConstruireOeuf();
          oeuf.traverse(o => {
            if (!o.material) return;
            o.material = o.material.clone();
            o.material.userData = { ilyosTransient: true };
          });
          // Coquille sombre veinée de braise : ce n'est pas l'œuf de la Rotation.
          const coquille = oeuf.children[0].material;
          coquille.color.setHex(n <= 1 ? 0x8a1d24 : 0x3b2a4a);
          coquille.emissive.setHex(n <= 1 ? 0xff3a10 : 0x5a1030);
          coquille.emissiveIntensity = n <= 1 ? .8 : .45;
          oeuf.children[1].material.color.setHex(0xff6a3a);
          const chiffre = oeuf.userData.chiffre;
          chiffre.material.map = campagneChiffre(n);
          const p = kaykitCellPosition(r, c, kaykitCellSurfaceY(r, c));
          oeuf.position.set(p.x, p.y, p.z);
          calque.add(oeuf);
        });
        if (state.round + 1 >= cp.aube) return;
        campagneAssaillants().forEach(a => {
          const pas = campagneSiegePas(a);
          if (!pas) return;
          const bloque = characterAt(pas.r, pas.c) && a.creature !== "colosse";
          if (bloque) return;
          calque.add(campagneLisere({ cells: [[pas.r, pas.c]] }, EFFONDREMENT_BRAISE));
        });
      }

      /* Nuit en anneau : quatre bandes sombres sur les bords perdus, et un
         cadre bleu sur leur front intérieur. */
      function campagneVoileAnneau(calque, n) {
        const S = KAYKIT_CELL_SPACING;
        const bande = (r0, c0, r1, c1) => {
          const a = kaykitCellPosition(r0, c0), b = kaykitCellPosition(r1, c1);
          const minX = Math.min(a.x, b.x) - S / 2, maxX = Math.max(a.x, b.x) + S / 2;
          const minZ = Math.min(a.z, b.z) - S / 2, maxZ = Math.max(a.z, b.z) + S / 2;
          return { minX, maxX, minZ, maxZ };
        };
        const g = GRID - 1;
        const bandes = [bande(0, 0, n - 1, g), bande(g - n + 1, 0, g, g), bande(n, 0, g - n, n - 1), bande(n, g - n + 1, g - n, g)]
          .filter(b => b.maxX > b.minX && b.maxZ > b.minZ && n <= g - n + 1);
        const matiere = new THREE.MeshBasicMaterial({ color: 0x060914, transparent: true, opacity: .78, depthWrite: false, toneMapped: false });
        matiere.userData = { ilyosTransient: true };
        bandes.forEach(b => {
          const geo = new THREE.BoxGeometry(b.maxX - b.minX, .06, b.maxZ - b.minZ);
          geo.userData = { ilyosTransient: true };
          const m = new THREE.Mesh(geo, matiere);
          m.position.set((b.minX + b.maxX) / 2, KAYKIT_LEVELS.islandTop + .2, (b.minZ + b.maxZ) / 2);
          calque.add(m);
        });
        if (n > g / 2) return;
        const dedans = bande(n, n, g - n, g - n);
        const ligne = new THREE.MeshBasicMaterial({ color: 0x6f86ff, toneMapped: false });
        ligne.userData = { ilyosTransient: true };
        const L = dedans.maxX - dedans.minX, P = dedans.maxZ - dedans.minZ, y = KAYKIT_LEVELS.islandTop + .23;
        [[L, .05, (dedans.minX + dedans.maxX) / 2, dedans.minZ], [L, .05, (dedans.minX + dedans.maxX) / 2, dedans.maxZ],
          [.05, P, dedans.minX, (dedans.minZ + dedans.maxZ) / 2], [.05, P, dedans.maxX, (dedans.minZ + dedans.maxZ) / 2]].forEach(([lx, lz, x, z]) => {
          const geo = new THREE.BoxGeometry(lx, .04, lz);
          geo.userData = { ilyosTransient: true };
          const m = new THREE.Mesh(geo, ligne);
          m.position.set(x, y, z);
          calque.add(m);
        });
      }

      // Couronnes portées : sur la tête du porteur, comme une vraie couronne.
      const campagneSyncPersosBase = syncKayKitCharacters;
      syncKayKitCharacters = function syncKayKitCharactersCampagne(parPorteur, ...args) {
        (campagne()?.couronnes || []).forEach(k => {
          if (k.porteur && !k.deposee && parPorteur && !parPorteur.has(k.porteur)) parPorteur.set(k.porteur, { campagne: true });
        });
        return campagneSyncPersosBase(parPorteur, ...args);
      };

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
          .cp-choix button{flex:1;min-width:96px;padding:10px 12px;border-radius:12px;cursor:pointer;font:600 13px system-ui;
            background:rgba(255,255,255,.04);color:#e4dccb;border:1px solid rgba(255,216,121,.22)}
          .cp-choix button small{display:block;margin-top:2px;font:500 11px system-ui;opacity:.75}
          .cp-choix button[aria-pressed="true"]{background:rgba(255,216,121,.16);color:#fff6df;border-color:#ffd879}
          .cp-actions{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}
          .cp-btn{padding:12px 20px;border-radius:999px;cursor:pointer;font:700 13px system-ui;letter-spacing:.08em;text-transform:uppercase;
            background:transparent;color:#e4dccb;border:1px solid rgba(255,216,121,.35)}
          .cp-btn.is-or{background:linear-gradient(180deg,#ffe29a,#e0b552);color:#1b1530;border-color:#ffe29a}
          .cp-regles{display:grid;grid-template-columns:auto 1fr;gap:8px 12px;margin:0 0 20px;font-size:13.5px;color:#d8cfbb}
          .cp-regles i{font-style:normal;color:#ffd879;text-align:center}
          .cp-hud{font:700 13px system-ui;letter-spacing:.04em;color:#ffe9b0;white-space:nowrap}
        `;
        // La DA du jeu passe après les styles des écrans (carte, roguelite).
        style.dataset.da = "1";
        document.head.appendChild(style);
      }

      function campagneStyleDA() {
        let style = document.getElementById("campagneStyleDA");
        if (!style) {
          style = document.createElement("style");
          style.id = "campagneStyleDA";
          style.textContent = `
          /* ---- DA du jeu : écrans de campagne en scène (peinture de l'acte, plein écran) ---- */
          .cp-voile{--cp-or:#e7bf73;--cp-or2:#ffe2a6;--cp-encre:#f3ead6;--cp-mute:rgba(243,234,214,.62);--cp-filet:rgba(243,234,214,.12);
            font-family:var(--font-ilyos-info,'Nunito Sans',system-ui,sans-serif)}
          .cp-voile .cp-titre{font-family:var(--font-ilyos-display,'Cinzel Decorative',Georgia,serif);font-weight:700}
          .cp-voile .cp-kicker{font:800 11px/1 var(--font-ilyos-info,'Nunito Sans',sans-serif);letter-spacing:.24em;color:var(--cp-or)}
          /* Carte posée sur le jeu (intro, fin) : cartouche du HUD, double filet or. */
          .cp-voile:not(.is-scene) .cp-carte{background:linear-gradient(180deg,rgba(16,24,44,.97),rgba(8,12,26,.98));border:1px solid rgba(231,191,115,.75);
            box-shadow:0 0 0 4px rgba(8,12,26,.9),0 0 0 5px rgba(231,191,115,.35),0 28px 70px rgba(0,0,0,.6);border-radius:16px}
          .cp-voile .cp-btn{border-radius:0;clip-path:polygon(12px 0,100% 0,calc(100% - 12px) 100%,0 100%);padding:13px 26px;
            font:400 15px var(--font-ilyos-action,Almendra,Georgia,serif);letter-spacing:.06em;text-transform:none;
            background:rgba(243,234,214,.06);color:var(--cp-encre);border:0;box-shadow:inset 0 0 0 1px rgba(231,191,115,.45)}
          .cp-voile .cp-btn:hover{background:rgba(231,191,115,.14)}
          .cp-voile .cp-btn.is-or{background:linear-gradient(180deg,#f4d48f,#d9a656);color:#1d1306;box-shadow:0 12px 34px rgba(231,191,115,.25),inset 0 1px 0 rgba(255,255,255,.6);font-size:17px}
          .cp-voile .cp-regles i,.cp-voile .cp-etat{color:var(--cp-or)}
          /* Scène : la peinture de l'acte à gauche, la feuille à droite. */
          .cp-voile.is-scene{display:block;padding:0;overflow:hidden;background:#070b14}
          .cp-voile.is-scene::before{content:"";position:absolute;inset:0 auto 0 0;width:62%;background:var(--cp-fond-large,var(--cp-fond)) 50% 45%/cover no-repeat;filter:saturate(.85) brightness(.8)}
          .cp-voile.is-scene::after{content:"";position:absolute;inset:0;pointer-events:none;
            background:linear-gradient(90deg,rgba(7,11,20,.1) 0%,rgba(7,11,20,.45) 30%,rgba(7,11,20,.94) 52%,#070b14 62%),
              linear-gradient(0deg,rgba(7,11,20,.7),transparent 30%)}
          .cp-voile.is-scene .cp-carte{position:relative;z-index:1;margin:0 0 0 auto;width:min(680px,58vw);height:100%;max-height:none;border-radius:0;
            padding:clamp(22px,4.5vh,52px) clamp(22px,3.6vw,60px) 28px clamp(18px,2vw,30px);background:none;border:0;box-shadow:none;overflow:auto;scrollbar-width:thin}
          .cp-voile.is-scene .cp-carte.is-large{width:min(720px,60vw)}
          .cp-voile.is-scene .cp-carte[data-chiffre]::before{content:attr(data-chiffre);position:absolute;right:clamp(16px,3vw,48px);top:6px;
            font:700 clamp(110px,14vw,210px)/1 var(--font-ilyos-display,'Cinzel Decorative',serif);color:transparent;-webkit-text-stroke:1px rgba(255,226,166,.2);pointer-events:none;z-index:-1}
          .cp-voile.is-scene .cp-titre{font-size:clamp(30px,3.4vw,50px);line-height:1.02;margin:10px 0 18px}
          .cp-voile.is-scene .cp-titre::after{content:"";display:block;width:96px;height:1px;margin-top:14px;background:linear-gradient(90deg,var(--cp-or2),transparent)}
          .cp-voile.is-scene .cp-texte{color:var(--cp-mute);font-size:15px}
          .cp-voile.is-scene .cp-legende{position:absolute;z-index:1;left:clamp(20px,3vw,48px);bottom:clamp(18px,4vh,40px);max-width:34vw;pointer-events:none}
          .cp-voile.is-scene .cp-legende b{display:block;font:700 clamp(54px,7vw,104px)/.9 var(--font-ilyos-display,'Cinzel Decorative',serif);color:var(--cp-or2);text-shadow:0 6px 30px rgba(0,0,0,.6)}
          .cp-voile.is-scene .cp-legende span{display:block;margin-top:8px;font:400 clamp(18px,1.8vw,26px)/1.1 var(--font-ilyos-action,Almendra,serif);color:var(--cp-encre);text-shadow:0 2px 14px rgba(0,0,0,.8)}
          /* Actes : quatre vignettes peintes. */
          .cp-voile .cp-actes{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:0 0 16px}
          .cp-voile .cp-actes button{position:relative;display:flex;flex-direction:column;justify-content:flex-end;align-items:flex-start;gap:2px;height:84px;padding:8px 10px;
            border-radius:10px;overflow:hidden;isolation:isolate;border:0;box-shadow:inset 0 0 0 1px rgba(243,234,214,.16);
            font:700 18px/1 var(--font-ilyos-display,'Cinzel Decorative',serif);color:var(--cp-or2);background:#10162a}
          .cp-voile .cp-actes button::before{content:"";position:absolute;inset:0;z-index:-2;background:var(--img) center 40%/cover no-repeat;filter:saturate(.7) brightness(.55);transition:filter .3s,transform .6s}
          .cp-voile .cp-actes button::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(0deg,rgba(6,9,18,.92) 10%,rgba(6,9,18,.1) 75%)}
          .cp-voile .cp-actes button small{font:400 13px/1.1 var(--font-ilyos-action,Almendra,serif);color:var(--cp-encre);text-align:left}
          .cp-voile .cp-actes button:hover::before{filter:saturate(.9) brightness(.75);transform:scale(1.04)}
          .cp-voile .cp-actes button[aria-pressed="true"]{box-shadow:inset 0 0 0 1px var(--cp-or),0 0 0 1px rgba(231,191,115,.4),0 10px 26px rgba(231,191,115,.16);background:#10162a}
          .cp-voile .cp-actes button[aria-pressed="true"]::before{filter:saturate(1) brightness(.85)}
          /* Modes et joueurs : sélecteur segmenté du menu. */
          .cp-voile .cp-onglets{border-radius:12px;padding:4px;background:rgba(243,234,214,.05);border:0;box-shadow:inset 0 0 0 1px rgba(243,234,214,.1);margin-bottom:16px}
          .cp-voile .cp-onglets button{border-radius:9px;color:var(--cp-mute);font:800 12px var(--font-ilyos-info,'Nunito Sans',sans-serif);letter-spacing:.14em}
          .cp-voile .cp-onglets button[aria-selected="true"]{position:relative;background:linear-gradient(180deg,rgba(255,226,166,.18),rgba(231,191,115,.06));color:var(--cp-encre);box-shadow:inset 0 0 0 1px rgba(231,191,115,.7)}
          .cp-voile .cp-onglets button[aria-selected="true"]::after{content:"";position:absolute;left:30%;right:30%;bottom:-1px;height:2px;border-radius:2px;background:var(--cp-or2);box-shadow:0 0 10px var(--cp-or2)}
          .cp-voile .cp-choix button{border-radius:9px;border:0;box-shadow:inset 0 0 0 1px rgba(243,234,214,.12);background:rgba(243,234,214,.04);color:var(--cp-mute);font:800 13px var(--font-ilyos-info,'Nunito Sans',sans-serif)}
          .cp-voile .cp-choix button[aria-pressed="true"]{background:linear-gradient(180deg,rgba(255,226,166,.18),rgba(231,191,115,.06));color:var(--cp-encre);box-shadow:inset 0 0 0 1px rgba(231,191,115,.7)}
          /* Chapitres : lignes à filets, chiffre romain doré. */
          .cp-voile .cp-liste{gap:0;border-bottom:1px solid var(--cp-filet)}
          .cp-voile .cp-chap{border-radius:0;border:0;border-top:1px solid var(--cp-filet);background:none;padding:14px 6px}
          .cp-voile .cp-chap:hover:not(:disabled){background:linear-gradient(90deg,rgba(231,191,115,.12),transparent)}
          .cp-voile .cp-chap b{font:400 19px/1.1 var(--font-ilyos-action,Almendra,serif);color:var(--cp-encre)}
          .cp-voile .cp-chap small{color:var(--cp-mute)}
          .cp-voile .cp-num{border-radius:0;transform:rotate(45deg);width:30px;height:30px;background:none;border:1px solid rgba(231,191,115,.7);font-family:var(--font-ilyos-display,'Cinzel Decorative',serif)}
          .cp-voile .cp-num>i{font-style:normal;transform:rotate(-45deg)}
          .cp-voile .cp-chap.is-fin .cp-num{background:linear-gradient(180deg,#f4d48f,#d9a656);border-color:#f4d48f}
          .cp-voile .cp-map{border:0;border-radius:12px;box-shadow:inset 0 0 0 1px rgba(243,234,214,.1),0 18px 44px rgba(0,0,0,.45)}
          .cp-voile .cp-relique,.cp-voile .cp-offre button,.cp-voile .cp-evt button{font-family:var(--font-ilyos-info,'Nunito Sans',sans-serif)}
          .cp-voile .cp-offre b,.cp-voile .cp-evt b{font:400 17px var(--font-ilyos-action,Almendra,serif)}
          .cp-voile .cp-actions{position:sticky;bottom:-28px;margin:18px -4px 0;padding:14px 4px 0;background:linear-gradient(0deg,#070b14 60%,transparent)}
          .cp-voile:not(.is-scene) .cp-actions{position:static;background:none;padding:0;margin:0}
          /* Téléphone debout : la peinture en bandeau, la feuille dessous. */
          @media (max-width:760px),(max-aspect-ratio:4/5){
            .cp-voile.is-scene::before{inset:0 0 auto 0;width:auto;height:42vh;background-position:50% 40%}
            .cp-voile.is-scene::after{background:linear-gradient(180deg,rgba(7,11,20,.15) 0%,rgba(7,11,20,.55) 22vh,#070b14 40vh)}
            .cp-voile.is-scene .cp-carte,.cp-voile.is-scene .cp-carte.is-large{width:100%;padding:calc(env(safe-area-inset-top,0px) + 18vh) 16px 18px}
            .cp-voile.is-scene .cp-legende{display:none}
            .cp-voile.is-scene .cp-carte[data-chiffre]::before{top:calc(18vh - 70px);font-size:120px}
            .cp-voile.is-scene .cp-titre{font-size:28px;margin:8px 0 14px}
            .cp-voile .cp-actes{gap:6px}
            .cp-voile .cp-actes button{height:64px;padding:6px 7px;font-size:15px}
            .cp-voile .cp-actes button small{font-size:11px}
            .cp-voile .cp-onglets button{padding:8px 4px;letter-spacing:.08em;font-size:11px}
            .cp-voile .cp-onglets small{display:none}
            .cp-voile .cp-choix{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
            .cp-voile .cp-choix button{min-width:0;padding:9px 4px;font-size:12px}
            .cp-voile .cp-choix button small{display:none}
            .cp-voile .cp-actions{bottom:-18px}
          }
        `;
        }
        document.head.appendChild(style);
      }
      const CAMPAGNE_CHIFFRES = ["I", "II", "III", "IV"];
      const campagneImageActe = id => `assets/campagne/acte-${id}.webp`;
      /** Écran de menu en scène : la peinture de l'acte, son chiffre et son nom. */
      function campagneEnScene(carte, acteId, legende = null) {
        const voile = carte.parentElement;
        const i = CAMPAGNE_ACTES.findIndex(a => a.id === acteId);
        voile.classList.add("is-scene");
        voile.style.setProperty("--cp-fond", `url(${campagneImageActe(acteId)})`);
        voile.style.setProperty("--cp-fond-large", `url(assets/campagne/large-${acteId}.webp)`);
        if (i >= 0 && !legende) carte.dataset.chiffre = CAMPAGNE_CHIFFRES[i];
        const titre = legende || (i >= 0 ? [CAMPAGNE_CHIFFRES[i], CAMPAGNE_ACTES[i].titre.split("· ")[1]] : null);
        if (titre) voile.insertAdjacentHTML("afterbegin", `<div class="cp-legende" aria-hidden="true"><b>${titre[0]}</b><span>${titre[1]}</span></div>`);
        return carte;
      }

      function campagneFermer() {
        document.getElementById("campagneVoile")?.remove();
      }

      function campagneVoile(contenu) {
        campagneStyle();
        campagneFermer();
        campagneStyleDA();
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

      /* ---------- Expédition (mode hybride) ----------------------------------
         Une carte de l'archipel par acte : à chaque étape, deux îles au choix
         tirées de la réserve de chapitres, puis le chapitre de fin, fixe.
         Après chaque chapitre gagné, une relique au choix pour toute
         l'expédition. Un gardien perdu : l'expédition est perdue, on repart
         du village avec un nouveau tirage. Tout est sauvegardé sur
         l'appareil (localStorage) : on reprend où on s'était arrêté. */
      const CAMPAGNE_EXPEDITION = "ilyos-campagne-expedition-v2";
      const CAMPAGNE_RELIQUES = {
        lanterne: { nom: "Lanterne", icone: "✺", texte: "Une manche de répit de plus avant la nuit (au Siège : l’aube vient une manche plus tôt), à chaque chapitre. Se cumule." },
        plume: { nom: "Plume", icone: "➶", texte: "La prochaine chute est rattrapée : le gardien est reposé sur la case sûre la plus proche." },
        talisman: { nom: "Talisman du vent", icone: "✧", texte: "Au premier tour de chaque chapitre, chaque joueur reçoit une Magie de plus." },
        // Reliques du Roguelite seulement.
        bottes: { nom: "Bottes de sept lieues", icone: "»", texte: "Un Déplacer de plus à chaque tour des trois premières manches.", rare: true },
        cristal: { nom: "Cristal de force", icone: "◆", texte: "Au premier tour de chaque chapitre, chaque joueur reçoit un Pousser de plus." },
        corne: { nom: "Corne de garde", icone: "♪", texte: "Au Siège, la dernière vague d'assaillants ne vient pas." },
        pierre: { nom: "Pierre de lune", icone: "☽", texte: "Une fois, la nuit n'avance pas d'une manche. Se cumule.", rare: true, verrou: "pierre" },
        etoile: { nom: "Étoile du berger", icone: "★", texte: "Chaque chapitre d'élite gagné rapporte un point de plus.", rare: true, verrou: "etoile" }
      };

      // Acte affiché dans l'écran de la campagne.
      let campagneActeId = CAMPAGNE_ACTES[0].id;
      const campagneActe = (id = campagneActeId) => CAMPAGNE_ACTES.find(a => a.id === id) || CAMPAGNE_ACTES[0];
      // Une expédition par acte (l'acte I garde la clé d'origine).
      const campagneCleExpedition = acteId => acteId === CAMPAGNE_ACTES[0].id ? CAMPAGNE_EXPEDITION : `${CAMPAGNE_EXPEDITION}-${acteId}`;

      function campagneExpedition(acteId = campagneActeId) {
        try {
          const ex = JSON.parse(localStorage.getItem(campagneCleExpedition(acteId))) || null;
          return ex && ex.acte === acteId && ex.version === 2 ? ex : null;
        } catch (_) { return null; }
      }
      function campagneExpeditionEcrire(ex) {
        try { localStorage.setItem(campagneCleExpedition(ex.acte), JSON.stringify(ex)); } catch (_) { }
      }
      function campagneExpeditionMaj(acteId, fn) {
        const ex = campagneExpedition(acteId);
        if (!ex) return null;
        fn(ex);
        campagneExpeditionEcrire(ex);
        return ex;
      }
      // Une île de l'expédition : { type: chapitre | elite | evenement, id, variante }.
      const campagneExNoeud = (id, variante = null, type = "chapitre") => ({ type, id, variante });
      const campagneExVariante = () => Math.random() < .35 ? (Math.random() < .5 ? "miroir" : "quart") : null;
      function campagneExpeditionNouvelle(acte = campagneActe()) {
        const reserve = campagneMelanger(acte.chapitres.filter(ch => !ch.fin).map(ch => ch.id));
        const fin = acte.chapitres.find(ch => ch.fin).id;
        const etapes = [reserve.splice(0, 2).map(id => campagneExNoeud(id, campagneExVariante()))];
        // Étape 2 : une île de plus ou une halte (Feu de camp ou Marchand).
        // Sans île en réserve, c'est l'île laissée à l'étape 1 (remplie plus tard).
        const halte = campagneExNoeud(campagneMelanger(["feu", "marchand"])[0], null, "evenement");
        const ile = reserve.length ? campagneExNoeud(reserve.shift(), campagneExVariante()) : { ...campagneExNoeud(null), reste: true };
        etapes.push(campagneMelanger([ile, halte]));
        if (reserve.length >= 2) etapes.push(reserve.splice(0, 2).map(id => campagneExNoeud(id, campagneExVariante())));
        // Le chapitre de fin : la voie sûre, ou la voie ★ (une manche de moins, plus d'éclats).
        etapes.push([campagneExNoeud(fin), campagneExNoeud(fin, campagneMelanger(["miroir", "quart"])[0], "elite")]);
        const ex = {
          version: 2, acte: acte.id, etapes, chemin: [], etat: "carte", reliques: {}, ombres: {},
          offre: null, evenement: null, enCours: null, depart: Date.now()
        };
        campagneExpeditionEcrire(ex);
        return ex;
      }
      // Gain d'éclats de lune d'une expédition gagnée.
      const campagneExpeditionEclats = (ex, elite) => 2 + (elite ? 2 + (ex.reliques.etoile ? 1 : 0) : 0);
      function campagneExpeditionFinChapitre(id, victoire) {
        campagneExpeditionMaj(campagneChapitre(id)?.acte.id, ex => {
          if (ex.etat !== "carte") return;
          const k = ex.chemin.length;
          const i = ex.enCours ?? ex.etapes[k]?.findIndex(n => n.id === id);
          ex.enCours = null;
          if (!victoire) { ex.etat = "perdue"; ex.perdu = id; return; }
          ex.chemin.push(i);
          // L'île laissée à l'étape 1 revient plus loin sur la route.
          if (k === 0) ex.etapes.forEach(et => et.forEach(n => {
            if (n.reste && !n.id) { n.id = ex.etapes[0][1 - i]?.id || null; n.variante = campagneExVariante(); }
          }));
          if (ex.chemin.length >= ex.etapes.length) {
            const elite = ex.etapes[k][i]?.type === "elite";
            const meta = campagneMeta();
            ex.eclats = campagneExpeditionEclats(ex, elite);
            meta.eclats = (meta.eclats || 0) + ex.eclats;
            meta.expeditions = { ...(meta.expeditions || {}), [ex.acte]: ((meta.expeditions || {})[ex.acte] || 0) + 1 };
            campagneMetaEcrire(meta);
            ex.etat = "gagnee";
            return;
          }
          ex.offre = campagneOffreReliques(ex, false);
          ex.etat = ex.offre.length ? "recompense" : "carte";
        });
      }

      function campagneStyleCarte() {
        if (document.getElementById("campagneStyleCarte")) return;
        const style = document.createElement("style");
        style.id = "campagneStyleCarte";
        style.textContent = `
          .cp-carte.is-large{width:min(720px,100%);padding:22px 24px 18px}
          .cp-actes{display:flex;gap:6px;margin:0 0 10px;flex-wrap:wrap}
          .cp-actes button{display:flex;align-items:baseline;gap:6px;padding:6px 12px;border-radius:10px;cursor:pointer;font:700 13px "Cinzel Decorative",Cinzel,Georgia,serif;
            color:#e4dccb;background:rgba(255,255,255,.03);border:1px solid rgba(255,216,121,.2)}
          .cp-actes button small{font:600 11.5px system-ui;color:#c9bfa9}
          .cp-actes button[aria-pressed="true"]{border-color:#ffd879;background:rgba(255,216,121,.14);color:#fff6df}
          .cp-actes button:disabled{opacity:.4;cursor:default}
          .cp-carte.is-large .cp-titre{margin:6px 0 12px}
          .cp-carte.is-large .cp-texte{margin:0 0 12px;font-size:14px}
          .cp-carte.is-large .cp-choix,.cp-carte.is-large .cp-reliques{margin-bottom:12px}
          .cp-onglets{display:flex;gap:6px;margin:0 0 16px;padding:4px;border-radius:999px;background:rgba(0,0,0,.25);border:1px solid rgba(255,216,121,.16)}
          .cp-onglets button{flex:1;padding:9px 10px;border-radius:999px;border:0;cursor:pointer;background:transparent;color:#c9bfa9;font:700 12px system-ui;letter-spacing:.1em;text-transform:uppercase}
          .cp-onglets button[aria-selected="true"]{background:linear-gradient(180deg,#ffe29a,#e0b552);color:#1b1530}
          .cp-onglets button:disabled{opacity:.45;cursor:default}
          .cp-onglets small{display:block;margin-top:2px;font:600 9.5px system-ui;letter-spacing:.06em;opacity:.8;text-transform:none}
          .cp-map{display:block;width:100%;height:auto;margin:0 0 14px;border-radius:16px;border:1px solid rgba(255,216,121,.2);background:#0a0d1e}
          .cp-map .cp-noeud{cursor:pointer;outline:none}
          .cp-map .cp-noeud.is-ferme{cursor:default}
          .cp-map .cp-noeud.is-ouvert:hover .cp-anneau,.cp-map .cp-noeud.is-ouvert:focus-visible .cp-anneau{stroke-width:3.4;stroke:#fff1c4}
          .cp-reliques{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px;min-height:34px;align-items:center}
          .cp-relique{display:inline-flex;align-items:center;gap:7px;padding:6px 11px 6px 7px;border-radius:999px;font:600 12.5px system-ui;color:#fff1c4;
            background:rgba(255,216,121,.1);border:1px solid rgba(255,216,121,.38)}
          .cp-relique i{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-style:normal;background:#ffd879;color:#1b1530;font-size:13px}
          .cp-reliques .cp-vide{font-size:12.5px;color:#9c937f}
          .cp-bilan{margin:-8px 0 14px;font-size:12px;color:#b9b0e0;letter-spacing:.02em}
          .cp-offre{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:0 0 18px}
          .cp-offre button{display:grid;justify-items:center;gap:8px;padding:18px 12px 16px;border-radius:16px;cursor:pointer;text-align:center;font:inherit;color:inherit;
            background:linear-gradient(180deg,rgba(255,216,121,.1),rgba(255,255,255,.02));border:1px solid rgba(255,216,121,.3)}
          .cp-offre button:hover,.cp-offre button:focus-visible{border-color:#ffd879;background:linear-gradient(180deg,rgba(255,216,121,.2),rgba(255,216,121,.04));outline:none}
          .cp-offre i{width:52px;height:52px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:26px;color:#1b1530;
            background:radial-gradient(circle at 35% 30%,#fff3c8,#e0b552);box-shadow:0 0 0 4px rgba(255,216,121,.14)}
          .cp-offre b{font-size:15px;color:#fff6df}
          .cp-offre small{font-size:12.5px;line-height:1.4;color:#d0c6b0}
        `;
        document.head.appendChild(style);
      }

      // Une île flottante dessinée (herbe, flanc, pointes rocheuses).
      function campagneIleSvg(x, y, taille, teinte) {
        const l = taille, h = taille * .34;
        return `<g transform="translate(${x},${y})">
          <path d="M${-l} 0 Q${-l * .7} ${h * 2.1} 0 ${h * 3.4} Q${l * .7} ${h * 2.1} ${l} 0 Z" fill="url(#cpRoche)"/>
          <path d="M${-l * .35} ${h * 2.2} L${-l * .2} ${h * 4.3} L${-l * .02} ${h * 2.6} Z" fill="#2a2440"/>
          <ellipse cx="0" cy="0" rx="${l}" ry="${h}" fill="${teinte}"/>
          <ellipse cx="${-l * .2}" cy="${-h * .25}" rx="${l * .55}" ry="${h * .45}" fill="#fff" opacity=".1"/>
        </g>`;
      }

      // Titre et ligne d'une île de l'expédition sur la carte.
      function campagneExNoeudTextes(n, ex) {
        if (n.type === "evenement") return [CAMPAGNE_EVENEMENTS[n.id].nom, n.id === "feu" ? "Halte · Plume ou Lanterne" : "Halte · échange de reliques"];
        if (!n.id) return ["L'île laissée", "celle que vous n'aurez pas prise"];
        const ch = campagneChapitre(n.id).chapitre;
        const variante = n.variante === "miroir" ? " · miroir" : n.variante === "quart" ? " · tourné" : "";
        const repit = (ch.repit || 1) - (n.type === "elite" ? 1 : 0) + (ex.reliques.lanterne || 0);
        if (n.type === "elite") return [ch.titre, `★ Voie d'élite · une manche de moins${variante}`];
        if (ch.fin) return [ch.titre, `Voie sûre · ${ch.aube ? `${ch.vagues.length} assaillants` : `répit ${Math.max(1, repit)}`}${variante}`];
        return [ch.titre, `${ch.gardiens.length} gardiens${ch.balises ? ` · ${ch.balises.length} feux` : ""}${ch.couronnes ? ` · ${ch.couronnes.length} couronnes` : ""}${ch.aube ? ` · ${ch.vagues.length} assaillants` : ` · répit ${Math.max(1, repit)}`}${variante}`];
      }

      function campagneCarteSvg(ex) {
        const n = ex.etapes.length;
        const W = 640, H = n > 3 ? 400 : 340;
        const X = ex.etapes.map(et => et.length === 1 ? [300] : [150, 400]);
        const haut = 48, bas = H - 122;
        const Y = ex.etapes.map((_, k) => n === 1 ? haut : Math.round(bas - k * ((bas - haut) / (n - 1))));
        const depart = [300, H - 34];
        const etapeCourante = ex.chemin.length;
        const pos = (k, i) => [X[k][i] ?? X[k][0], Y[k]];
        const choisi = k => ex.chemin[k] ?? -1;
        // Chemins : or plein pour la route prise, pointillés pâles sinon.
        let routes = "";
        const relier = (a, b, pris) => {
          const my = (a[1] + b[1]) / 2 + 12;
          routes += `<path d="M${a[0]} ${a[1] + 12} C ${a[0]} ${my}, ${b[0]} ${my}, ${b[0]} ${b[1] + 12}" fill="none" stroke="${pris ? "#ffd879" : "rgba(255,230,170,.28)"}" stroke-width="${pris ? 3.2 : 2}" ${pris ? "" : 'stroke-dasharray="3 8"'} stroke-linecap="round"/>`;
        };
        ex.etapes[0].forEach((_, i) => relier(depart, pos(0, i), choisi(0) === i));
        for (let k = 1; k < n; k++) {
          ex.etapes[k - 1].forEach((_, i) => ex.etapes[k].forEach((__, j) => {
            const visible = choisi(k - 1) < 0 || choisi(k - 1) === i;
            if (visible) relier(pos(k - 1, i), pos(k, j), choisi(k - 1) === i && choisi(k) === j);
          }));
        }
        let noeuds = "";
        ex.etapes.forEach((et, k) => et.forEach((nd, i) => {
          const [x, y] = pos(k, i);
          const fait = choisi(k) === i;
          const ouvert = k === etapeCourante && ex.etat === "carte" && !!nd.id;
          const ecarte = k < etapeCourante && !fait;
          const ch = nd.type !== "evenement" && nd.id ? campagneChapitre(nd.id).chapitre : null;
          const fin = !!ch?.fin;
          const [titre, sous] = campagneExNoeudTextes(nd, ex);
          const teinte = ecarte ? "#3a4a3e" : nd.type === "evenement" ? "#6a5a8a" : nd.type === "elite" ? "url(#cpOr)" : fin ? "url(#cpOr)" : nd.id ? "url(#cpHerbe)" : "#4a5a52";
          let marque = "";
          if (nd.type === "evenement") marque = `<circle cx="${x}" cy="${y - 18}" r="15" fill="#ffd879" stroke="#fff1c4" stroke-width="1.5"/><text x="${x}" y="${y - 12.5}" text-anchor="middle" font-size="16" fill="#1b1530" font-family="system-ui">${CAMPAGNE_EVENEMENTS[nd.id].icone}</text>`;
          else if (nd.type === "elite") marque = `<path d="M${x} ${y - 44} l5.6 11.4 12.6 1.8 -9.1 8.9 2.2 12.5 -11.3 -5.9 -11.3 5.9 2.2 -12.5 -9.1 -8.9 12.6 -1.8 Z" fill="#ffd879" stroke="#fff1c4" stroke-width="1.2"/>`;
          else if (fin) marque = `<path d="M${x - 9} ${y - 8} v-20 l9 -9 l9 9 v20 Z" fill="#fff1c4" stroke="#b98a2e" stroke-width="1.5"/><path d="M${x} ${y - 46} l4 7 h-8 Z" fill="#ffd879"/>`;
          else if (!nd.id) marque = `<text x="${x}" y="${y + 6}" text-anchor="middle" font-size="18" fill="#c9bfa9" font-family="system-ui">?</text>`;
          noeuds += `<g class="cp-noeud ${ouvert ? "is-ouvert" : "is-ferme"}" ${ouvert ? `data-noeud="${nd.id}" data-etape="${k}" data-index="${i}" role="button" tabindex="0" aria-label="${titre}"` : ""} opacity="${ecarte ? .35 : k > etapeCourante ? .62 : 1}">
            ${ouvert ? `<circle cx="${x}" cy="${y + 6}" r="38" fill="url(#cpHalo)"/>` : ""}
            ${campagneIleSvg(x, y, fin || nd.type === "elite" ? 32 : 26, teinte)}
            ${marque}
            ${fait ? `<circle cx="${x + 28}" cy="${y - 14}" r="11" fill="#ffd879"/><path d="M${x + 23} ${y - 14} l4 4 l7 -8" fill="none" stroke="#1b1530" stroke-width="2.4" stroke-linecap="round"/>` : ""}
            <circle class="cp-anneau" cx="${x}" cy="${y + 6}" r="34" fill="none" stroke="${ouvert ? "#ffd879" : "transparent"}" stroke-width="2.2"/>
            <text x="${x + 44}" y="${y + 2}" text-anchor="start" stroke="#10142e" stroke-width="5" stroke-linejoin="round" paint-order="stroke" fill="${ouvert || fait ? "#fff6df" : "#c9bfa9"}" font-family="'Cinzel Decorative',Cinzel,Georgia,serif" font-weight="700" font-size="14.5">${titre}</text>
            <text x="${x + 44}" y="${y + 19}" text-anchor="start" stroke="#10142e" stroke-width="4" stroke-linejoin="round" paint-order="stroke" fill="${nd.type === "elite" ? "#ffd879" : "#bfb49c"}" font-family="system-ui,sans-serif" font-size="11">${sous}</text>
          </g>`;
        }));
        // La nuit monte derrière l'expédition.
        const nuitY = etapeCourante === 0 ? H - 8 : Y[etapeCourante - 1] + 56;
        return `<svg class="cp-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="Carte de l'expédition">
          <defs>
            <radialGradient id="cpCiel" cx="50%" cy="10%" r="90%"><stop offset="0" stop-color="#2a3170"/><stop offset=".55" stop-color="#141a3c"/><stop offset="1" stop-color="#090b1a"/></radialGradient>
            <linearGradient id="cpNuit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05060f" stop-opacity="0"/><stop offset=".35" stop-color="#05060f" stop-opacity=".78"/><stop offset="1" stop-color="#03040a" stop-opacity=".95"/></linearGradient>
            <linearGradient id="cpHerbe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fcf6a"/><stop offset="1" stop-color="#4c8f45"/></linearGradient>
            <linearGradient id="cpOr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffeaa8"/><stop offset="1" stop-color="#d9a640"/></linearGradient>
            <linearGradient id="cpRoche" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b4f74"/><stop offset="1" stop-color="#1c1830"/></linearGradient>
            <radialGradient id="cpHalo"><stop offset="0" stop-color="#ffd879" stop-opacity=".32"/><stop offset="1" stop-color="#ffd879" stop-opacity="0"/></radialGradient>
          </defs>
          <rect width="${W}" height="${H}" fill="url(#cpCiel)"/>
          ${Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 197) % W}" cy="${(i * 113) % (H - 120)}" r="${i % 5 === 0 ? 1.4 : .8}" fill="#fff" opacity="${.25 + (i % 4) * .12}"/>`).join("")}
          ${routes}
          ${campagneIleSvg(depart[0], depart[1], 22, "#5e7a52")}
          <text x="${depart[0] + 34}" y="${depart[1] + 4}" text-anchor="start" fill="#e4dccb" font-family="system-ui,sans-serif" font-size="11" letter-spacing="2">LE VILLAGE</text>
          ${noeuds}
          <rect x="0" y="${nuitY - 60}" width="${W}" height="${H - nuitY + 60}" fill="url(#cpNuit)" pointer-events="none"/>
          <line x1="0" x2="${W}" y1="${nuitY}" y2="${nuitY}" stroke="#6f86ff" stroke-opacity=".55" stroke-width="1.5" pointer-events="none"/>
          <text x="${W - 14}" y="${nuitY - 8}" text-anchor="end" fill="#9fb0ff" font-family="system-ui,sans-serif" font-size="11" letter-spacing="1.5" pointer-events="none">☾ LA NUIT</text>
        </svg>`;
      }

      function campagneReliquesHtml(ex) {
        const meta = campagneMeta();
        const gagnees = (meta.expeditions || {})[ex.acte] || 0;
        return `${campagneRogueReliquesHtml(ex)}
          <div class="cp-bilan">☽ ${meta.eclats || 0} éclat${(meta.eclats || 0) > 1 ? "s" : ""} de lune pour la Veillée${gagnees ? ` · ${gagnees} expédition${gagnees > 1 ? "s" : ""} gagnée${gagnees > 1 ? "s" : ""} dans cet acte` : ""}</div>`;
      }

      const campagneChoixJoueursHtml = () => `
          <div class="cp-choix" role="group" aria-label="Joueurs">
            <button type="button" data-mode="cpu" aria-pressed="${campagneModeJoueurs === "cpu"}">Seul<small>avec un CPU coéquipier</small></button>
            ${["2", "3", "4"].map(n => `<button type="button" data-mode="${n}" aria-pressed="${campagneModeJoueurs === n || (n === "2" && campagneModeJoueurs === "duo")}">${n} joueurs<small>sur cet écran</small></button>`).join("")}
          </div>`;
      const campagneOngletsHtml = onglet => `
          <div class="cp-onglets" role="tablist">
            <button type="button" role="tab" data-onglet="recit" aria-selected="${onglet === "recit"}">Récit<small>Chapitres dans l'ordre</small></button>
            <button type="button" role="tab" data-onglet="expedition" aria-selected="${onglet === "expedition"}">Expédition<small>Carte, choix, reliques</small></button>
            <button type="button" role="tab" data-onglet="roguelite" aria-selected="${onglet === "roguelite"}">Roguelite<small>Course sans fin, score</small></button>
          </div>`;

      let campagneOnglet = "expedition";

      /** Écran de la campagne : Récit (chapitres dans l'ordre) ou Expédition (carte). */
      function campagneOuvrir(onglet = campagneOnglet) {
        campagneOnglet = onglet;
        campagneStyleCarte();
        if (onglet === "roguelite") return campagneRogueOuvrir();
        const acte = campagneActe();
        let corps = "", large = false;
        if (onglet === "recit") {
          const progres = campagneProgres();
          const recit = acte.chapitres.filter(ch => !ch.reserve);
          corps = `<p class="cp-texte">${acte.recit}</p>${campagneChoixJoueursHtml()}<div class="cp-liste">${recit.map((ch, i) => {
            const ouvert = i === 0 || progres[recit[i - 1].id];
            const fait = progres[ch.id];
            return `<button type="button" class="cp-chap${ch.fin ? " is-fin" : ""}" data-chapitre="${ch.id}" ${ouvert ? "" : "disabled"}>
              <span class="cp-num"><i>${ch.fin ? "★" : i + 1}</i></span>
              <span><b>${ch.titre}</b><small>${ch.gardiens.length} gardiens${ch.balises ? ` · ${ch.balises.length} feux` : ""}${ch.couronnes ? ` · ${ch.couronnes.length} couronnes` : ""}${ch.aube ? ` · ${ch.vagues.length} assaillants · l'aube à la manche ${ch.aube}` : ` · répit de ${ch.repit} manche${ch.repit > 1 ? "s" : ""}`}</small></span>
              <span class="cp-etat">${fait ? `✓ en ${fait} manches` : ouvert ? "" : "🔒"}</span>
            </button>`;
          }).join("")}</div>`;
        } else {
          large = true;
          let ex = campagneExpedition();
          if (!ex || ex.acte !== acte.id) ex = campagneExpeditionNouvelle(acte);
          if (ex.etat === "recompense") return campagneEcranRecompense();
          if (ex.etat === "evenement") return campagneEcranHalte();
          const finale = ex.chemin.length === ex.etapes.length - 1;
          const message = ex.etat === "perdue"
            ? "La nuit a rattrapé l'expédition. On repart du village, avec un nouveau tirage des îles."
            : ex.etat === "gagnee"
              ? `L'expédition a franchi l'acte${ex.eclats ? ` et rapporté ☽ ${ex.eclats} éclats de lune` : ""}. Une nouvelle expédition tire d'autres îles.`
              : ex.chemin.length === 0
                ? "Chaque île gagnée offre une relique gardée jusqu'au bout ; une halte (Feu de camp, Marchand) remplace une île. Un gardien perdu, et l'expédition repart du village."
                : finale
                  ? "Le chapitre de fin. La voie ★ est plus dure (une manche de moins, plateau changé), mais rapporte deux éclats de lune de plus."
                  : "Choisissez la prochaine île.";
          corps = `<p class="cp-texte">${message}</p>${campagneCarteSvg(ex)}${campagneReliquesHtml(ex)}${campagneChoixJoueursHtml()}`;
        }
        const ex = campagneExpedition();
        const termine = onglet === "expedition" && ex && (ex.etat === "perdue" || ex.etat === "gagnee");
        const carte = campagneVoile(`
          <div class="cp-kicker">Campagne coop · L'Archipel qui s'éteint</div>
          <h2 class="cp-titre">${acte.titre}</h2>
          <div class="cp-actes" role="group" aria-label="Actes">${CAMPAGNE_ACTES.map((a, i) => `<button type="button" data-acte="${a.id}" aria-pressed="${a.id === acte.id}" style="--img:url(${campagneImageActe(a.id)})">${CAMPAGNE_CHIFFRES[i]}<small>${a.titre.split("· ")[1]}</small></button>`).join("")}${CAMPAGNE_ACTES_A_VENIR.map((t, i) => `<button type="button" disabled>${["I", "II", "III", "IV"][CAMPAGNE_ACTES.length + i]}<small>${t.split("· ")[1]}</small></button>`).join("")}</div>
          ${campagneOngletsHtml(onglet)}
          ${corps}
          <div class="cp-actions">
            ${onglet === "expedition" && ex && ex.chemin.length && !termine ? `<button type="button" class="cp-btn" data-action="abandon">Abandonner</button>` : ""}
            <button type="button" class="cp-btn" data-action="fermer">Retour</button>
            ${termine ? `<button type="button" class="cp-btn is-or" data-action="nouvelle">Nouvelle expédition</button>` : ""}
          </div>`);
        carte.classList.toggle("is-large", large);
        campagneEnScene(carte, acte.id);
        const lancerNoeud = el => {
          const e = campagneExpedition();
          const k = Number(el.dataset.etape), i = Number(el.dataset.index);
          const nd = e?.etapes?.[k]?.[i];
          if (!nd || k !== e.chemin.length) return;
          if (nd.type === "evenement") {
            campagneExpeditionMaj(e.acte, x => { x.enCours = i; campagneRogueOuvrirEvenement(x, nd.id); });
            campagneEcranHalte();
            return;
          }
          campagneExpeditionMaj(e.acte, x => { x.enCours = i; });
          campagneLancer(nd.id, { expedition: true, elite: nd.type === "elite", variante: nd.variante });
        };
        carte.addEventListener("keydown", ev => {
          const noeud = ev.target.closest?.("[data-noeud]");
          if (noeud && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); lancerNoeud(noeud); }
        });
        carte.addEventListener("click", ev => {
          const tab = ev.target.closest("[data-onglet]");
          if (tab) { campagneOuvrir(tab.dataset.onglet); return; }
          const choixActe = ev.target.closest("[data-acte]");
          if (choixActe) { campagneActeId = choixActe.dataset.acte; campagneOuvrir(onglet); return; }
          const mode = ev.target.closest("[data-mode]");
          if (mode) {
            campagneModeJoueurs = mode.dataset.mode;
            carte.querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-pressed", String(b === mode)));
            return;
          }
          const noeud = ev.target.closest("[data-noeud]");
          if (noeud) { lancerNoeud(noeud); return; }
          const chap = ev.target.closest("[data-chapitre]");
          if (chap && !chap.disabled) { campagneLancer(chap.dataset.chapitre); return; }
          const action = ev.target.closest("[data-action]")?.dataset.action;
          if (action === "nouvelle" || action === "abandon") { campagneExpeditionNouvelle(acte); campagneOuvrir("expedition"); }
          else if (action === "fermer") campagneFermer();
        });
      }

      /** Relique au choix après un chapitre gagné de l'expédition. */
      function campagneEcranRecompense() {
        campagneStyleCarte();
        campagneRogueStyle();
        const ex = campagneExpedition();
        if (!ex || ex.etat !== "recompense") return campagneOuvrir("expedition");
        const k = ex.chemin.length - 1;
        const dernier = ex.etapes[k]?.[ex.chemin[k]];
        const titre = dernier?.id ? campagneChapitre(dernier.id)?.chapitre.titre : "";
        const carte = campagneVoile(`
          <div class="cp-kicker">Expédition · ${titre} gagné</div>
          <h2 class="cp-titre">Une relique pour la route</h2>
          <p class="cp-texte">Elle reste avec l'équipe jusqu'au bout de l'expédition.</p>
          <div class="cp-offre">${ex.offre.map(cle => {
            const r = CAMPAGNE_RELIQUES[cle];
            return `<button type="button" data-relique="${cle}"><i>${r.icone}</i>${r.rare ? `<small class="cp-rare">Rare</small>` : ""}<b>${r.nom}</b><small>${r.texte}</small></button>`;
          }).join("")}</div>
          ${campagneReliquesHtml(ex)}`);
        carte.classList.add("is-large");
        campagneEnScene(carte, ex.acte);
        carte.addEventListener("click", ev => {
          const choix = ev.target.closest("[data-relique]")?.dataset.relique;
          if (!choix) return;
          campagneExpeditionMaj(ex.acte, e => {
            campagneDonnerRelique(e, choix);
            e.offre = null;
            e.etat = "carte";
          });
          playSfx("crownTake");
          campagneOuvrir("expedition");
        });
      }

      /** Halte de l'expédition : Feu de camp ou Marchand. */
      function campagneEcranHalte() {
        campagneStyleCarte();
        campagneRogueStyle();
        const ex = campagneExpedition();
        if (!ex || ex.etat !== "evenement" || !ex.evenement) return campagneOuvrir("expedition");
        const e = CAMPAGNE_EVENEMENTS[ex.evenement.type];
        const carte = campagneVoile(`
          <div class="cp-kicker">Expédition · halte</div>
          <h2 class="cp-titre">${e.icone} ${e.nom}</h2>
          <p class="cp-texte">${e.texte}</p>
          <div class="cp-evt">${campagneEvenementChoix(ex).map((ch, i) => `<button type="button" data-choix="${i}" ${ch.desactive ? "disabled" : ""}><i>${ch.icone}</i><span><b>${ch.libelle}</b><small>${ch.detail}</small></span></button>`).join("")}</div>
          ${campagneReliquesHtml(ex)}`);
        carte.classList.add("is-large");
        campagneEnScene(carte, ex.acte);
        carte.addEventListener("click", ev => {
          const choix = ev.target.closest("[data-choix]");
          if (!choix || choix.disabled) return;
          campagneExpeditionMaj(ex.acte, x => {
            campagneEvenementChoix(x)[Number(choix.dataset.choix)]?.faire(x);
            x.chemin.push(x.enCours ?? 0);
            x.enCours = null;
            x.evenement = null;
            x.etat = "carte";
          });
          campagneOuvrir("expedition");
        });
      }

      function campagneEcranFinExpedition(victoire, cp) {
        const ex = campagneExpedition();
        if (victoire && ex?.etat === "recompense") return campagneEcranRecompense();
        const { acte, chapitre } = campagneChapitre(cp.chapitre);
        const carte = campagneVoile(`
          <div class="cp-kicker">${acte.titre} · Expédition</div>
          <h2 class="cp-titre">${victoire ? "L'acte est gagné" : cp.but === "siege" ? "Le village est tombé" : "La nuit vous a rattrapés"}</h2>
          <p class="cp-texte">${victoire
            ? `${chapitre.titre} est franchi${cp.elite ? " par la voie ★" : ""} en ${state.round} manche${state.round > 1 ? "s" : ""} : l'expédition a gagné ${acte.titre}.${ex?.eclats ? ` ☽ ${ex.eclats} éclats de lune pour la Veillée du Roguelite.` : ""} ${campagneSuiteTexte(acte)}`
            : campagneDefaiteTexte(cp, "L'expédition repart du village, avec un nouveau tirage des îles.")}</p>
          <div class="cp-actions">
            <button type="button" class="cp-btn" data-action="carte">Voir la carte</button>
            <button type="button" class="cp-btn is-or" data-action="nouvelle">Nouvelle expédition</button>
          </div>`);
        carte.addEventListener("click", ev => {
          const action = ev.target.closest("[data-action]")?.dataset.action;
          if (action === "nouvelle") { campagneExpeditionNouvelle(acte); campagneOuvrir("expedition"); }
          else if (action === "carte") campagneOuvrir("expedition");
        });
      }

      function campagneDefaiteTexte(cp, suite) {
        const etat = campagne();
        const raison = etat?.envahi ? "Un assaillant est entré au village."
          : etat?.couronnes?.some(k => k.perdue) ? "Une couronne s'est éteinte dans la nuit." : "Un gardien est tombé.";
        return `${raison} ${suite}`;
      }

      function campagneSuiteTexte(acte) {
        const i = CAMPAGNE_ACTES.indexOf(acte);
        const suivant = CAMPAGNE_ACTES[i + 1];
        if (suivant) return `${suivant.titre} vous attend.`;
        return CAMPAGNE_ACTES_A_VENIR.length ? `La suite arrive : ${CAMPAGNE_ACTES_A_VENIR.join(", puis ")}.` : "Le dernier feu brûle : l'archipel est sauvé. La campagne est terminée.";
      }


      /* ---------- Roguelite : « La longue nuit » ------------------------------
         Une course sans fin à travers les quatre actes.
         — Carte à embranchements : à chaque étape, trois chemins : chapitre
           (tiré dans toute la campagne), chapitre d'élite ★ (un chapitre de
           fin, une manche de moins, meilleure relique, 2 points) ou événement
           (Feu de camp, Marchand, Autel).
         — Chapitre gagné : points et relique au choix (la Lanterne : 2 au plus).
         — Tous les trois chapitres gagnés : une Ombre au choix parmi deux.
         — Variantes : plateau en miroir ou tourné d'un quart (après déblocage).
         — Un chapitre perdu termine la course. Les points deviennent des
           éclats de lune, gardés sur l'appareil : ils débloquent reliques de
           départ, reliques rares et variantes (méta-progression).
         Tout est sauvegardé (localStorage) : on reprend où on s'était arrêté. */
      const CAMPAGNE_ROGUE = "ilyos-campagne-roguelite-v2";
      const CAMPAGNE_META = "ilyos-campagne-meta-v1";
      const CAMPAGNE_OMBRES = {
        pressee: { nom: "Nuit pressée", icone: "☾", texte: "Une manche de répit de moins à chaque chapitre (au Siège, l'aube une manche plus tard). Se cumule." },
        main: { nom: "Main légère", icone: "✋", texte: "Chaque joueur pioche une carte de moins par tour.", max: 2 },
        colosses: { nom: "Colosses", icone: "⚔", texte: "Au Siège, tous les assaillants forcent le passage et poussent les gardiens.", max: 1 },
        vorace: { nom: "Nuit vorace", icone: "◐", texte: "La première avancée de la nuit emporte deux rangées d'un coup.", max: 1 }
      };
      const CAMPAGNE_EVENEMENTS = {
        feu: { nom: "Feu de camp", icone: "♨", texte: "Un abri pour la nuit : on souffle un peu." },
        marchand: { nom: "Marchand", icone: "⚖", texte: "Un colporteur échange ses reliques contre les vôtres." },
        autel: { nom: "Autel ancien", icone: "✶", texte: "Une relique rare, mais l'autel réclame une Ombre en retour." }
      };
      // Méta-progression : ce que les éclats de lune débloquent.
      const CAMPAGNE_DEBLOCAGES = [
        { id: "depart-lanterne", nom: "Départ avec une Lanterne", cout: 6, icone: "✺" },
        { id: "depart-plume", nom: "Départ avec une Plume", cout: 6, icone: "➶" },
        { id: "pierre", nom: "Pierre de lune au tirage", cout: 8, icone: "☽" },
        { id: "variantes", nom: "Plateaux en miroir et tournés", cout: 10, icone: "⇋" },
        { id: "depart-talisman", nom: "Départ avec un Talisman", cout: 10, icone: "✧" },
        { id: "etoile", nom: "Étoile du berger au tirage", cout: 12, icone: "★" }
      ];

      function campagneMeta() {
        try { return { eclats: 0, debloque: {}, record: 0, ...(JSON.parse(localStorage.getItem(CAMPAGNE_META)) || {}) }; } catch (_) { return { eclats: 0, debloque: {}, record: 0 }; }
      }
      function campagneMetaEcrire(m) { try { localStorage.setItem(CAMPAGNE_META, JSON.stringify(m)); } catch (_) { } }
      const campagneRogueMeilleur = () => campagneMeta().record || 0;

      function campagneRogue() {
        try { return JSON.parse(localStorage.getItem(CAMPAGNE_ROGUE)) || null; } catch (_) { return null; }
      }
      function campagneRogueEcrire(co) {
        try { localStorage.setItem(CAMPAGNE_ROGUE, JSON.stringify(co)); } catch (_) { }
      }
      function campagneRogueMaj(fn) {
        const co = campagneRogue();
        if (!co) return null;
        fn(co);
        campagneRogueEcrire(co);
        return co;
      }
      const campagneMelanger = liste => {
        const l = liste.slice();
        for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
        return l;
      };

      // Trois chemins : un chapitre toujours, puis élite ou chapitre, événement ou chapitre.
      function campagneRogueTirer(co) {
        const meta = campagneMeta();
        const recents = new Set(co.chemin.slice(-4).map(n => n.id));
        const normaux = campagneMelanger(CAMPAGNE_ACTES.flatMap(a => a.chapitres.filter(ch => !ch.fin).map(ch => ch.id)).filter(id => !recents.has(id)));
        const fins = campagneMelanger(CAMPAGNE_ACTES.map(a => a.chapitres.find(ch => ch.fin).id).filter(id => !recents.has(id)));
        const variante = () => meta.debloque.variantes && Math.random() < .45 ? (Math.random() < .5 ? "miroir" : "quart") : null;
        const dernierEvt = co.chemin.length && co.chemin[co.chemin.length - 1].type === "evenement";
        const noeuds = [{ type: "chapitre", id: normaux.shift(), variante: variante() }];
        noeuds.push(Math.random() < .6 && fins.length ? { type: "elite", id: fins.shift(), variante: variante() } : { type: "chapitre", id: normaux.shift(), variante: variante() });
        noeuds.push(!dernierEvt && Math.random() < .7
          ? { type: "evenement", id: campagneMelanger(Object.keys(CAMPAGNE_EVENEMENTS))[0] }
          : { type: "chapitre", id: normaux.shift(), variante: variante() });
        co.noeuds = campagneMelanger(noeuds.filter(n => n.id));
      }

      function campagneReliquesDispo(co, rares = false) {
        const meta = campagneMeta();
        return Object.keys(CAMPAGNE_RELIQUES).filter(cle => {
          const r = CAMPAGNE_RELIQUES[cle];
          if (r.verrou && !meta.debloque[r.verrou]) return false;
          if (cle === "lanterne") return (co.reliques.lanterne || 0) < 2;
          if (["talisman", "bottes", "cristal", "corne", "etoile"].includes(cle)) return !co.reliques[cle];
          return !rares || r.rare;
        }).filter(cle => !rares || CAMPAGNE_RELIQUES[cle].rare);
      }
      function campagneOffreReliques(co, elite) {
        const toutes = campagneMelanger(campagneReliquesDispo(co));
        if (!elite) return toutes.slice(0, 3);
        const rare = campagneMelanger(campagneReliquesDispo(co, true))[0];
        return rare ? [rare, ...toutes.filter(c => c !== rare).slice(0, 2)] : toutes.slice(0, 3);
      }
      function campagneOffreOmbres(co) {
        return campagneMelanger(Object.keys(CAMPAGNE_OMBRES).filter(cle => !CAMPAGNE_OMBRES[cle].max || (co.ombres[cle] || 0) < CAMPAGNE_OMBRES[cle].max)).slice(0, 2);
      }
      function campagneDonnerRelique(co, cle) {
        if (["talisman", "bottes", "cristal", "corne", "etoile"].includes(cle)) co.reliques[cle] = true;
        else co.reliques[cle] = (co.reliques[cle] || 0) + 1;
      }

      function campagneRogueNouvelle(depart = null) {
        const co = {
          version: 2, chemin: [], score: 0, victoires: 0, reliques: {}, ombres: {},
          etat: "carte", noeuds: [], enCours: null, offre: null, evenement: null, depart: Date.now()
        };
        if (depart) campagneDonnerRelique(co, depart);
        campagneRogueTirer(co);
        campagneRogueEcrire(co);
        return co;
      }
      // Fin de course : les points deviennent des éclats de lune.
      function campagneRogueCloturer(co) {
        if (co.cloturee) return;
        co.cloturee = true;
        const meta = campagneMeta();
        meta.eclats = (meta.eclats || 0) + (co.score || 0);
        meta.record = Math.max(meta.record || 0, co.score || 0);
        campagneMetaEcrire(meta);
      }
      function campagneRogueFinChapitre(id, victoire) {
        campagneRogueMaj(co => {
          const noeud = co.enCours || { type: "chapitre", id };
          co.enCours = null;
          if (!victoire) { co.etat = "perdue"; co.perdu = noeud; campagneRogueCloturer(co); return; }
          co.chemin.push(noeud);
          co.victoires = (co.victoires || 0) + 1;
          co.score = (co.score || 0) + (noeud.type === "elite" ? 2 + (co.reliques.etoile ? 1 : 0) : 1);
          co.offre = campagneOffreReliques(co, noeud.type === "elite");
          co.etat = co.offre.length ? "recompense" : "carte";
          if (!co.offre.length) campagneRogueApresRelique(co);
        });
      }
      function campagneRogueApresRelique(co) {
        co.offre = null;
        if (co.victoires % 3 === 0 && co.ombreVue !== co.victoires) {
          co.ombreVue = co.victoires;
          co.offre = campagneOffreOmbres(co);
          if (co.offre.length) { co.etat = "ombre"; return; }
        }
        co.etat = "carte";
        campagneRogueTirer(co);
      }

      function campagneRogueStyle() {
        if (document.getElementById("campagneStyleRogue")) return;
        const style = document.createElement("style");
        style.id = "campagneStyleRogue";
        style.textContent = `
          .cp-score{display:flex;align-items:center;gap:16px;margin:0 0 12px;padding:12px 16px;border-radius:16px;
            background:linear-gradient(90deg,rgba(255,216,121,.12),rgba(255,216,121,.02));border:1px solid rgba(255,216,121,.28)}
          .cp-score b{font:700 34px/1 "Cinzel",Georgia,serif;color:#ffe29a}
          .cp-score span{font-size:12.5px;line-height:1.35;color:#d8cfbb}
          .cp-score em{font-style:normal;font-size:12px;color:#c9bfa9;text-align:right}
          .cp-score em:first-of-type{margin-left:auto}
          .cp-score em strong{display:block;font:700 17px "Cinzel",Georgia,serif;color:#fff1c4}
          .cp-score em.lune strong{color:#b9c7ff}
          .cp-ombres{display:flex;gap:8px;flex-wrap:wrap;margin:-4px 0 12px}
          .cp-ombre{display:inline-flex;align-items:center;gap:7px;padding:5px 11px 5px 6px;border-radius:999px;font:600 12px system-ui;color:#d9d6ff;
            background:rgba(111,134,255,.12);border:1px solid rgba(111,134,255,.4)}
          .cp-ombre i{width:20px;height:20px;border-radius:50%;display:grid;place-items:center;font-style:normal;background:#2b3266;color:#c9d2ff;font-size:12px}
          .cp-offre.is-ombre button{border-color:rgba(111,134,255,.45);background:linear-gradient(180deg,rgba(111,134,255,.14),rgba(255,255,255,.02))}
          .cp-offre.is-ombre button:hover,.cp-offre.is-ombre button:focus-visible{border-color:#9fb0ff}
          .cp-offre.is-ombre i{background:radial-gradient(circle at 35% 30%,#7d8cff,#262d63);color:#e8ebff}
          .cp-offre small.cp-rare{color:#ffd879;font:700 10px system-ui;letter-spacing:.14em;text-transform:uppercase}
          .cp-evt{display:grid;gap:10px;margin:0 0 14px}
          .cp-evt button{display:flex;align-items:center;gap:14px;padding:13px 16px;border-radius:14px;cursor:pointer;text-align:left;font:inherit;color:inherit;
            background:rgba(255,255,255,.04);border:1px solid rgba(255,216,121,.24)}
          .cp-evt button:hover,.cp-evt button:focus-visible{border-color:#ffd879;background:rgba(255,216,121,.1);outline:none}
          .cp-evt button:disabled{opacity:.4;cursor:default}
          .cp-evt b{display:block;font-size:14.5px;color:#fff6df}
          .cp-evt small{display:block;margin-top:2px;font-size:12.5px;color:#c9bfa9}
          .cp-evt i{flex:none;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:17px;background:#ffd879;color:#1b1530}
          .cp-boutique{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin:0 0 14px}
          .cp-boutique button{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;cursor:pointer;text-align:left;font:600 12.5px system-ui;color:#e4dccb;
            background:rgba(255,255,255,.03);border:1px solid rgba(159,176,255,.3)}
          .cp-boutique button:disabled{cursor:default;opacity:.45}
          .cp-boutique button.is-acquis,.cp-boutique button.is-acquis:disabled{opacity:1;border-color:rgba(255,216,121,.45);color:#fff1c4}
          .cp-boutique i{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-style:normal;background:#2b3266;color:#c9d2ff}
          .cp-boutique em{margin-left:auto;font-style:normal;color:#b9c7ff;white-space:nowrap}
          .cp-soustitre{margin:2px 0 8px;font:700 11px system-ui;letter-spacing:.18em;text-transform:uppercase;color:#ffd879;opacity:.85}
        `;
        document.head.appendChild(style);
      }

      // Carte de course : les dernières étapes franchies, puis les trois chemins.
      function campagneRogueCarteSvg(co) {
        const W = 640, H = 300;
        const passes = co.chemin.slice(-4);
        const ouvert = co.etat === "carte";
        const xs = [130, 320, 510];
        const yHaut = 66, yBas = 258;
        const depart = [320, yBas];
        let traits = "", noeuds = "";
        // Chemin parcouru : petites îles sur une ligne, de gauche à droite, sous la carte.
        const pas = passes.map((n, i) => [320 - (passes.length - i) * 68, yBas]);
        pas.forEach((p, i) => {
          const suivant = pas[i + 1] || depart;
          traits += `<line x1="${p[0]}" y1="${p[1]}" x2="${suivant[0]}" y2="${suivant[1]}" stroke="#ffd879" stroke-width="3" stroke-linecap="round"/>`;
          const n = passes[i];
          noeuds += `<g opacity=".8">${campagneIleSvg(p[0], p[1], 15, n.type === "elite" ? "url(#cpOr)" : n.type === "evenement" ? "#6a5a8a" : "url(#cpHerbe)")}
            <circle cx="${p[0] + 15}" cy="${p[1] - 9}" r="7" fill="#ffd879"/><path d="M${p[0] + 11.5} ${p[1] - 9} l2.5 2.5 l4.5 -5" fill="none" stroke="#1b1530" stroke-width="1.8" stroke-linecap="round"/></g>`;
        });
        (ouvert ? co.noeuds : []).forEach((n, i) => {
          const x = xs[i], y = yHaut + (i === 1 ? -14 : 10);
          traits += `<path d="M${depart[0]} ${depart[1] - 18} C ${depart[0]} ${(depart[1] + y) / 2}, ${x} ${(depart[1] + y) / 2 + 40}, ${x} ${y + (n.type === "elite" ? 106 : 92)}" fill="none" stroke="rgba(255,230,170,.5)" stroke-width="2.2" stroke-dasharray="3 8" stroke-linecap="round"/>`;
          let titre = "", sous = "", teinte = "url(#cpHerbe)", marque = "";
          if (n.type === "evenement") {
            const e = CAMPAGNE_EVENEMENTS[n.id];
            titre = e.nom; sous = "Événement"; teinte = "#6a5a8a";
            marque = `<circle cx="${x}" cy="${y - 20}" r="17" fill="#ffd879" stroke="#fff1c4" stroke-width="1.5"/><text x="${x}" y="${y - 14}" text-anchor="middle" font-size="18" fill="#1b1530" font-family="system-ui">${e.icone}</text>`;
          } else {
            const { acte, chapitre: ch } = campagneChapitre(n.id);
            titre = ch.titre;
            sous = `${acte.titre.split(" · ")[0]} · ${({ refuge: "Refuge", balises: "Feux", siege: "Siège", couronnes: "Couronnes" })[ch.but || acte.but || "refuge"]}${n.variante ? (n.variante === "miroir" ? " · miroir" : " · tourné") : ""}`;
            if (n.type === "elite") {
              teinte = "url(#cpOr)";
              marque = `<path d="M${x} ${y - 40} l5.6 11.4 12.6 1.8 -9.1 8.9 2.2 12.5 -11.3 -5.9 -11.3 5.9 2.2 -12.5 -9.1 -8.9 12.6 -1.8 Z" fill="#ffd879" stroke="#fff1c4" stroke-width="1.2"/>`;
            }
          }
          noeuds += `<g class="cp-noeud is-ouvert" data-rogue-noeud="${i}" role="button" tabindex="0" aria-label="${titre}">
            <circle cx="${x}" cy="${y + 6}" r="46" fill="url(#cpHalo)"/>
            ${campagneIleSvg(x, y, n.type === "elite" ? 32 : 28, teinte)}
            ${marque}
            <circle class="cp-anneau" cx="${x}" cy="${y + 6}" r="38" fill="none" stroke="#ffd879" stroke-width="2"/>
            <text x="${x}" y="${y + 64}" text-anchor="middle" fill="#fff6df" font-family="'Cinzel Decorative',Cinzel,Georgia,serif" font-weight="700" font-size="14.5">${titre}</text>
            <text x="${x}" y="${y + 81}" text-anchor="middle" fill="${n.type === "elite" ? "#ffd879" : "#bfb49c"}" font-family="system-ui,sans-serif" font-size="11">${n.type === "elite" ? "★ Élite · 2 points" : sous}</text>
            ${n.type === "elite" ? `<text x="${x}" y="${y + 96}" text-anchor="middle" fill="#bfb49c" font-family="system-ui,sans-serif" font-size="11">${sous}</text>` : ""}
          </g>`;
        });
        return `<svg class="cp-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="Carte de la course">
          <defs>
            <radialGradient id="cpCiel" cx="50%" cy="10%" r="90%"><stop offset="0" stop-color="#2a3170"/><stop offset=".55" stop-color="#141a3c"/><stop offset="1" stop-color="#090b1a"/></radialGradient>
            <linearGradient id="cpNuit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05060f" stop-opacity="0"/><stop offset="1" stop-color="#03040b" stop-opacity=".92"/></linearGradient>
            <linearGradient id="cpHerbe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fcf6a"/><stop offset="1" stop-color="#4c8f45"/></linearGradient>
            <linearGradient id="cpOr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffeaa8"/><stop offset="1" stop-color="#d9a640"/></linearGradient>
            <linearGradient id="cpRoche" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b4f74"/><stop offset="1" stop-color="#1c1830"/></linearGradient>
            <radialGradient id="cpHalo"><stop offset="0" stop-color="#ffd879" stop-opacity=".3"/><stop offset="1" stop-color="#ffd879" stop-opacity="0"/></radialGradient>
          </defs>
          <rect width="${W}" height="${H}" fill="url(#cpCiel)"/>
          ${Array.from({ length: 30 }, (_, i) => `<circle cx="${(i * 197) % W}" cy="${(i * 113) % (H - 60)}" r="${i % 5 === 0 ? 1.4 : .8}" fill="#fff" opacity="${.25 + (i % 4) * .12}"/>`).join("")}
          <rect x="0" y="${H - 90}" width="${W}" height="90" fill="url(#cpNuit)"/>
          ${traits}
          ${campagneIleSvg(depart[0], depart[1], 20, "#5e7a52")}
          <text x="${depart[0] + 30}" y="${depart[1] + 4}" fill="#e4dccb" font-family="system-ui,sans-serif" font-size="10.5" letter-spacing="2">${co.chemin.length ? `ÉTAPE ${co.chemin.length + 1}` : "DÉPART"}</text>
          ${noeuds}
        </svg>`;
      }

      function campagneRogueReliquesHtml(co) {
        const liste = Object.entries(co.reliques || {}).filter(([, v]) => v);
        const ombres = Object.entries(co.ombres || {}).filter(([, v]) => v);
        return `<div class="cp-reliques">${liste.length
          ? liste.map(([cle, n]) => `<span class="cp-relique" title="${CAMPAGNE_RELIQUES[cle].texte}"><i>${CAMPAGNE_RELIQUES[cle].icone}</i>${CAMPAGNE_RELIQUES[cle].nom}${n > 1 ? ` ×${n}` : ""}</span>`).join("")
          : `<span class="cp-vide">Aucune relique : chaque chapitre gagné en offre une.</span>`}</div>
          ${ombres.length ? `<div class="cp-ombres">${ombres.map(([cle, n]) => `<span class="cp-ombre" title="${CAMPAGNE_OMBRES[cle].texte}"><i>${CAMPAGNE_OMBRES[cle].icone}</i>${CAMPAGNE_OMBRES[cle].nom}${n > 1 ? ` ×${n}` : ""}</span>`).join("")}</div>` : ""}`;
      }

      // Un événement : ses choix, chacun { libelle, detail, icone, faire(co), desactive }.
      function campagneEvenementChoix(co) {
        const e = co.evenement;
        const choix = [];
        if (e.type === "feu") {
          const ombres = Object.keys(co.ombres).filter(k => co.ombres[k]);
          ombres.forEach(k => choix.push({
            icone: CAMPAGNE_OMBRES[k].icone, libelle: `Chasser l'Ombre « ${CAMPAGNE_OMBRES[k].nom} »`, detail: "Elle quitte la course.",
            faire: c => { c.ombres[k] = Math.max(0, (c.ombres[k] || 0) - 1); }
          }));
          choix.push({ icone: "➶", libelle: "Tailler une Plume", detail: CAMPAGNE_RELIQUES.plume.texte, faire: c => campagneDonnerRelique(c, "plume") });
          // Expédition : le feu peut aussi raviver une Lanterne.
          if (co.acte && (co.reliques.lanterne || 0) < 2) choix.push({ icone: "✺", libelle: "Raviver une Lanterne", detail: CAMPAGNE_RELIQUES.lanterne.texte, faire: c => campagneDonnerRelique(c, "lanterne") });
        } else if (e.type === "marchand") {
          (e.trocs || []).forEach(([donne, recoit]) => choix.push({
            icone: CAMPAGNE_RELIQUES[recoit].icone,
            libelle: `${CAMPAGNE_RELIQUES[donne].nom} contre ${CAMPAGNE_RELIQUES[recoit].nom}`,
            detail: CAMPAGNE_RELIQUES[recoit].texte,
            desactive: !co.reliques[donne],
            faire: c => {
              if (typeof c.reliques[donne] === "number" && c.reliques[donne] > 1) c.reliques[donne]--;
              else delete c.reliques[donne];
              campagneDonnerRelique(c, recoit);
            }
          }));
        } else if (e.type === "autel") {
          (e.rares || []).forEach(cle => choix.push({
            icone: CAMPAGNE_RELIQUES[cle].icone, libelle: `Prendre ${CAMPAGNE_RELIQUES[cle].nom}`,
            detail: `${CAMPAGNE_RELIQUES[cle].texte} En échange : une Ombre au choix.`,
            faire: c => { campagneDonnerRelique(c, cle); c.autelOmbre = true; }
          }));
        }
        choix.push({ icone: "→", libelle: "Passer son chemin", detail: "On reprend la route.", faire: () => {} });
        return choix;
      }
      function campagneRogueOuvrirEvenement(co, type) {
        const e = { type };
        if (type === "marchand") {
          const miennes = Object.keys(co.reliques).filter(k => co.reliques[k]);
          const dispo = campagneMelanger(campagneReliquesDispo(co).filter(k => !miennes.includes(k)));
          e.trocs = campagneMelanger(miennes).slice(0, 2).map((m, i) => [m, dispo[i]]).filter(([, r]) => r);
        } else if (type === "autel") {
          e.rares = campagneMelanger(campagneReliquesDispo(co, true)).slice(0, 2);
        }
        co.evenement = e;
        co.etat = "evenement";
      }

      function campagneRogueOuvrir() {
        campagneStyleCarte();
        campagneRogueStyle();
        campagneOnglet = "roguelite";
        const co = campagneRogue();
        const meta = campagneMeta();
        let corps = "", actions = "";
        if (!co || co.etat === "perdue") {
          // La Veillée : éclats de lune, déblocages, relique de départ.
          const perdu = co?.perdu && co.perdu.id && campagneChapitre(co.perdu.id)?.chapitre;
          const departs = [["lanterne", "depart-lanterne"], ["plume", "depart-plume"], ["talisman", "depart-talisman"]].filter(([, d]) => meta.debloque[d]);
          corps = `${co && co.etat === "perdue" ? `<p class="cp-texte">La nuit a gagné sur « ${perdu ? perdu.titre : "?"} ». ${co.score} point${co.score > 1 ? "s" : ""} : autant d'éclats de lune pour la Veillée.${co.score && co.score >= meta.record ? " C'est votre record !" : ""}</p>` : `<p class="cp-texte">Une course sans fin à travers l'archipel : trois chemins à chaque étape, des reliques, des Ombres. Chaque point gagné devient un éclat de lune, à dépenser ici entre deux courses.</p>`}
            <div class="cp-soustitre">La Veillée · déblocages</div>
            <div class="cp-boutique">${CAMPAGNE_DEBLOCAGES.map(d => {
              const acquis = !!meta.debloque[d.id];
              return `<button type="button" data-debloque="${d.id}" class="${acquis ? "is-acquis" : ""}" ${acquis || meta.eclats < d.cout ? "disabled" : ""}><i>${d.icone}</i>${d.nom}<em>${acquis ? "✓" : `☽ ${d.cout}`}</em></button>`;
            }).join("")}</div>
            ${departs.length ? `<div class="cp-soustitre">Relique de départ</div><div class="cp-choix" role="group" aria-label="Relique de départ">
              <button type="button" data-depart="" aria-pressed="${!campagneRogueDepart}">Aucune</button>
              ${departs.map(([cle]) => `<button type="button" data-depart="${cle}" aria-pressed="${campagneRogueDepart === cle}">${CAMPAGNE_RELIQUES[cle].icone} ${CAMPAGNE_RELIQUES[cle].nom}</button>`).join("")}
            </div>` : ""}
            ${campagneChoixJoueursHtml()}`;
          actions = `<button type="button" class="cp-btn" data-action="fermer">Retour</button><button type="button" class="cp-btn is-or" data-action="nouvelle">Partir</button>`;
        } else if (co.etat === "recompense") {
          const dernier = co.chemin[co.chemin.length - 1];
          const titre = dernier && campagneChapitre(dernier.id)?.chapitre.titre;
          corps = `<p class="cp-texte">« ${titre || ""} » est franchi${dernier?.type === "elite" ? " : chapitre d'élite, une relique rare est offerte" : ""}. Une relique pour la suite de la course :</p>
            <div class="cp-offre">${co.offre.map(cle => {
              const r = CAMPAGNE_RELIQUES[cle];
              return `<button type="button" data-relique="${cle}"><i>${r.icone}</i>${r.rare ? `<small class="cp-rare">Rare</small>` : ""}<b>${r.nom}</b><small>${r.texte}</small></button>`;
            }).join("")}</div>${campagneRogueReliquesHtml(co)}`;
          actions = `<button type="button" class="cp-btn" data-action="fermer">Retour</button>`;
        } else if (co.etat === "ombre") {
          corps = `<p class="cp-texte">${co.autelOmbreEnCours ? "L'autel réclame son dû." : `${co.victoires} chapitres franchis : la nuit s'épaissit.`} Choisissez l'Ombre qui pèsera sur la suite de la course :</p>
            <div class="cp-offre is-ombre">${co.offre.map(cle => {
              const o = CAMPAGNE_OMBRES[cle];
              return `<button type="button" data-ombre="${cle}"><i>${o.icone}</i><b>${o.nom}</b><small>${o.texte}</small></button>`;
            }).join("")}</div>${campagneRogueReliquesHtml(co)}`;
          actions = `<button type="button" class="cp-btn" data-action="fermer">Retour</button>`;
        } else if (co.etat === "evenement") {
          const e = CAMPAGNE_EVENEMENTS[co.evenement.type];
          corps = `<p class="cp-texte"><b style="color:#ffd879">${e.icone} ${e.nom}.</b> ${e.texte}</p>
            <div class="cp-evt">${campagneEvenementChoix(co).map((ch, i) => `<button type="button" data-choix="${i}" ${ch.desactive ? "disabled" : ""}><i>${ch.icone}</i><span><b>${ch.libelle}</b><small>${ch.detail}</small></span></button>`).join("")}</div>
            ${campagneRogueReliquesHtml(co)}`;
          actions = `<button type="button" class="cp-btn" data-action="fermer">Retour</button>`;
        } else {
          corps = `<p class="cp-texte">Choisissez votre chemin. Un chapitre perdu, et la course s'arrête.</p>
            ${campagneRogueCarteSvg(co)}${campagneRogueReliquesHtml(co)}${campagneChoixJoueursHtml()}`;
          actions = `<button type="button" class="cp-btn" data-action="abandon">Abandonner</button><button type="button" class="cp-btn" data-action="fermer">Retour</button>`;
        }
        const enCourse = co && co.etat !== "perdue";
        const carte = campagneVoile(`
          <div class="cp-kicker">Campagne coop · Roguelite</div>
          <h2 class="cp-titre">La longue nuit</h2>
          ${campagneOngletsHtml("roguelite")}
          <div class="cp-score">
            ${enCourse ? `<b>${co.score || 0}</b><span>point${(co.score || 0) > 1 ? "s" : ""} dans cette course<br>${co.victoires || 0} chapitre${(co.victoires || 0) > 1 ? "s" : ""} franchi${(co.victoires || 0) > 1 ? "s" : ""}</span>` : `<b>☽</b><span>La Veillée<br>entre deux courses</span>`}
            <em>Record<strong>${Math.max(meta.record || 0, co?.score || 0)}</strong></em>
            <em class="lune">Éclats de lune<strong>☽ ${meta.eclats || 0}</strong></em>
          </div>
          ${corps}
          <div class="cp-actions">${actions}</div>`);
        carte.classList.add("is-large");
        campagneEnScene(carte, "nuit", ["☾", "La longue nuit"]);
        const choisirNoeud = i => {
          const c = campagneRogue();
          const n = c?.noeuds?.[i];
          if (!n) return;
          if (n.type === "evenement") {
            campagneRogueMaj(x => campagneRogueOuvrirEvenement(x, n.id));
            campagneRogueOuvrir();
            return;
          }
          campagneRogueMaj(x => { x.enCours = n; });
          campagneLancer(n.id, { roguelite: true, elite: n.type === "elite", variante: n.variante });
        };
        carte.addEventListener("keydown", ev => {
          const noeud = ev.target.closest?.("[data-rogue-noeud]");
          if (noeud && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); choisirNoeud(Number(noeud.dataset.rogueNoeud)); }
        });
        carte.addEventListener("click", ev => {
          const tab = ev.target.closest("[data-onglet]");
          if (tab) { campagneOuvrir(tab.dataset.onglet); return; }
          const mode = ev.target.closest("[data-mode]");
          if (mode) {
            campagneModeJoueurs = mode.dataset.mode;
            carte.querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-pressed", String(b === mode)));
            return;
          }
          const dep = ev.target.closest("[data-depart]");
          if (dep) {
            campagneRogueDepart = dep.dataset.depart || null;
            carte.querySelectorAll("[data-depart]").forEach(b => b.setAttribute("aria-pressed", String(b === dep)));
            return;
          }
          const deb = ev.target.closest("[data-debloque]");
          if (deb && !deb.disabled) {
            const d = CAMPAGNE_DEBLOCAGES.find(x => x.id === deb.dataset.debloque);
            const m = campagneMeta();
            if (d && !m.debloque[d.id] && m.eclats >= d.cout) {
              m.eclats -= d.cout; m.debloque[d.id] = true; campagneMetaEcrire(m);
              playSfx("crownTake");
            }
            campagneRogueOuvrir();
            return;
          }
          const noeud = ev.target.closest("[data-rogue-noeud]");
          if (noeud) { choisirNoeud(Number(noeud.dataset.rogueNoeud)); return; }
          const relique = ev.target.closest("[data-relique]")?.dataset.relique;
          if (relique) {
            campagneRogueMaj(c => { campagneDonnerRelique(c, relique); campagneRogueApresRelique(c); });
            campagneRogueOuvrir();
            return;
          }
          const ombre = ev.target.closest("[data-ombre]")?.dataset.ombre;
          if (ombre) {
            campagneRogueMaj(c => {
              c.ombres[ombre] = (c.ombres[ombre] || 0) + 1;
              c.offre = null; c.autelOmbreEnCours = false;
              c.etat = "carte";
              campagneRogueTirer(c);
            });
            campagneRogueOuvrir();
            return;
          }
          const choix = ev.target.closest("[data-choix]");
          if (choix && !choix.disabled) {
            campagneRogueMaj(c => {
              const options = campagneEvenementChoix(c);
              options[Number(choix.dataset.choix)]?.faire(c);
              c.chemin.push({ type: "evenement", id: c.evenement.type });
              c.evenement = null;
              if (c.autelOmbre) {
                c.autelOmbre = false; c.autelOmbreEnCours = true;
                c.offre = campagneOffreOmbres(c);
                if (c.offre.length) { c.etat = "ombre"; return; }
              }
              c.etat = "carte";
              campagneRogueTirer(c);
            });
            campagneRogueOuvrir();
            return;
          }
          const action = ev.target.closest("[data-action]")?.dataset.action;
          if (action === "nouvelle") { campagneRogueNouvelle(campagneRogueDepart); campagneRogueOuvrir(); }
          else if (action === "abandon") {
            campagneRogueMaj(c => { c.etat = "perdue"; c.perdu = { id: c.chemin[c.chemin.length - 1]?.id }; campagneRogueCloturer(c); });
            campagneRogueOuvrir();
          } else if (action === "fermer") campagneFermer();
        });
      }
      let campagneRogueDepart = null;

      function campagneLancer(id, options = {}) {
        campagneActeId = campagneChapitre(id)?.acte.id || campagneActeId;
        const champ = (cle, valeur) => {
          const el = document.getElementById(cle);
          if (!el) return;
          el.value = valeur;
        };
        els.playerCount.value = campagneModeJoueurs === "cpu" ? "1" : campagneModeJoueurs === "duo" ? "2" : String(campagneModeJoueurs);
        renderSetupFields();
        champ("boardSizeSelect", "11");
        champ("startingBoardSelect", "classic");
        champ("turnTimerSelect", "0");
        champ("aiDifficultySelect", "normal");
        campagneFermer();
        campagneDemande = { chapitre: id, expedition: !!options.expedition, roguelite: !!options.roguelite, elite: !!options.elite, variante: options.variante || null };
        (document.getElementById("altStartBtn") || els.startBtn).click();
      }

      function campagneEcranIntro() {
        const cp = campagne();
        const trouve = cp && campagneChapitre(cp.chapitre);
        if (!trouve) return;
        const { acte, chapitre, index } = trouve;
        state.inputLocked = true;
        const carte = campagneVoile(`
          <div class="cp-kicker">${acte.titre} · ${chapitre.fin ? "Chapitre de fin" : `Chapitre ${index + 1}`}${cp.elite ? " · ★ élite" : ""}${cp.variante ? (cp.variante === "miroir" ? " · en miroir" : " · tourné") : ""}</div>
          <h2 class="cp-titre">${chapitre.titre}</h2>
          <p class="cp-texte">${chapitre.texte}</p>
          <div class="cp-regles">
            ${cp.but === "couronnes"
              ? `<i>♛</i><span>Un gardien qui s'arrête sur une couronne la ramasse (il peut en porter plusieurs) ; il la dépose en entrant au Sanctuaire doré. Gagné quand les <b>trois</b> y sont.</span>
                 <i>☾</i><span>La nuit se referme depuis les quatre bords, un anneau par manche, après ${cp.repit} manches de répit. Une couronne laissée sur une île qui tombe s'éteint : c'est perdu.</span>
                 <i>✋</i><span>Un seul gardien perdu, et c'est fini. Le Sanctuaire ne tombe jamais.</span>`
              : cp.but === "siege"
              ? `<i>⌂</i><span>Un seul assaillant au village doré, et c'est perdu. Ils sortent des nids (le chiffre de l'œuf : dans combien de manches) et avancent d'une case à chaque manche ; le cadre rouge montre leur prochain pas.</span>
                 <i>☀</i><span>Gagné à l'aube (manche ${cp.aube}), ou dès que tous les assaillants sont tombés. Poussez-les dans le vide : chaque assaillant abattu donne une carte.</span>
                 <i>${cp.forcent ? "⚔" : "✋"}</i><span>${cp.forcent ? "Les Colosses poussent d'une case le gardien qui leur barre la route." : "Un gardien posté sur leur route les arrête."} Un seul gardien perdu, et c'est fini.</span>`
              : cp.but === "balises"
              ? `<i>✦</i><span>Gagné quand <b>chaque</b> balise porte un gardien, toutes en même temps. Une balise sans île dessous est éteinte.</span>`
              : `<i>⌂</i><span>Gagné quand <b>tous</b> les gardiens sont sur le Refuge doré.</span>`}
            ${cp.but === "siege" || cp.but === "couronnes" ? "" : `<i>☾</i><span>La nuit ${{ gauche: "arrive de l'ouest, une colonne", droite: "arrive de l'est, une colonne", haut: "descend du nord, une rangée" }[cp.sens] || "monte d'une rangée"} par manche${cp.repit > 1 ? `, après ${cp.repit} manches de répit` : ""}. Les îles bordées de braise tombent à la prochaine.</span>
            <i>✋</i><span>Un seul gardien perdu, et c'est fini. Vous jouez tous les gardiens, chacun avec ses cartes.</span>`}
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
          <h2 class="cp-titre">${victoire ? (chapitre.fin ? "L'acte est gagné" : cp.but === "balises" ? "Les feux brûlent !" : cp.but === "siege" ? "Le village tient !" : cp.but === "couronnes" ? "Le dernier feu brûle" : "Au Refuge !") : cp.but === "siege" ? "Le village est tombé" : "La nuit vous a rattrapés"}</h2>
          <p class="cp-texte">${victoire
            ? `${cp.but === "balises" ? `Toutes les balises brûlent en ${state.round} manches.` : cp.but === "couronnes" ? `Les trois couronnes sont au Sanctuaire, en ${state.round} manches.` : cp.but === "siege" ? `${campagne()?.tombes || 0} assaillant${(campagne()?.tombes || 0) > 1 ? "s" : ""} abattu${(campagne()?.tombes || 0) > 1 ? "s" : ""}, et pas un seul au village.` : `Tous les gardiens ont atteint le Refuge en ${state.round} manches.`}${chapitre.fin ? ` ${campagneSuiteTexte(acte)}` : ""}`
            : campagneDefaiteTexte(cp, "On recommence le chapitre.")}</p>
          <div class="cp-actions">
            <button type="button" class="cp-btn" data-action="chapitres">Chapitres</button>
            <button type="button" class="cp-btn${suivant ? "" : " is-or"}" data-action="rejouer">${victoire ? "Rejouer" : "Recommencer"}</button>
            ${suivant ? `<button type="button" class="cp-btn is-or" data-action="suivant">Chapitre suivant</button>` : ""}
          </div>`);
        carte.addEventListener("click", ev => {
          const action = ev.target.closest("[data-action]")?.dataset.action;
          if (action === "rejouer") campagneLancer(chapitre.id);
          else if (action === "suivant") campagneLancer(suivant.id);
          else if (action === "chapitres") campagneOuvrir("recit");
        });
      }

      window.ILYOS_CAMPAGNE = {
        ouvrir: (onglet) => campagneOuvrir(onglet),
        expedition: () => campagneExpedition(),
        /* Banc : clôt le chapitre en cours comme gagné ou perdu. */
        terminer: victoire => { if (campagne()) campagneTerminer(!!victoire); },
        nouvelleExpedition: () => campagneExpeditionNouvelle(),
        roguelite: () => campagneRogue(),
        joueurs: () => state?.players?.length || 0,
        lancer: (id, mode = "cpu", options = {}) => { campagneModeJoueurs = mode; campagneLancer(id, options); },
        etat: () => {
          const cp = campagne();
          return cp ? { ...cp, gardiens: campagneGardiens().map(g => ({ r: g.r, c: g.c, refuge: campagneSurRefuge(g) })), winner: state.winner } : null;
        },
        chapitres: () => CAMPAGNE_ACTES.flatMap(a => a.chapitres.map(ch => ch.id)),
        /* Banc : note du CPU sur la position, gardien `id` posé en (r, c). */
        evaluer: (id = null, r = null, c = null) => {
          if (!campagne()) return null;
          const g = id ? characterById(id) : null;
          const avant = g ? [g.r, g.c] : null;
          if (g) { g.r = r; g.c = c; }
          try { return Math.round(campagneEvaluer()); } finally { if (g) [g.r, g.c] = avant; }
        },
        repitChapitre: id => campagneChapitre(id)?.chapitre.repit ?? null,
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

