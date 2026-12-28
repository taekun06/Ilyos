      /* =====================================================================
         MODE ROTATION — but CONTRATS (maquette du 22/12, doc « Ilyos : 5
         modes à 4 joueurs », sections « Les Contrats en détail » et « La pile
         des 19 contrats »). Pensé pour 4 joueurs, chacun pour soi.

         — Chaque joueur tient 2 contrats secrets, tirés d'une pile de 19.
         — Un contrat est retourné au milieu : l'ÉDIT, commun à tous. Le
           premier qui le remplit le prend et gagne sa valeur + 1 ; un
           nouvel Édit sort aussitôt. Non pris après un tour de table, il est
           remplacé.
         — Les contrats sont vérifiés À LA FIN DE TON TOUR, sur ce que tu as
           fait pendant le tour (journal) et sur la position du plateau. Un
           contrat rempli est révélé, rapporte ses points, puis tu en tires
           un autre. Pendant le tour, un contrat déjà rempli s'allume.
         — Changer de contrat : une fois par tour, au lieu de poser ton île.
         — Une couronne ramenée au village vaut 3 points (et ne fait plus
           gagner à 3).
         — Dès qu'un joueur atteint la cible (12 points), on finit le tour de table ; le plus
           de points gagne, puis le plus de contrats remplis, sinon nul.

         Tout vit dans `state.rotation.contrats`, qui voyage avec l'état
         (annulation, sauvegarde, clone du planner). Le journal du tour est
         réécrit par COPIE (jamais en place) : un clone de simulation peut
         partager l'objet avec la vraie partie.

         L'IA : à la fin d'un tour simulé, les points des contrats remplis
         sont ajoutés à son score (pointsMarques du planner) ; pendant son
         propre tour, un contrat déjà rempli vaut presque un point.
         ===================================================================== */
      /* Réglables par l'adresse (&cible=, &couronne=) pour les bancs. */
      const contratsParam = (nom, defaut, min, max) => {
        const brut = new URLSearchParams(location.search).get(nom);
        if (brut === null || brut === "") return defaut;
        const v = Number(brut);
        return Number.isInteger(v) && v >= min && v <= max ? v : defaut;
      };
      const CONTRATS_CIBLE = contratsParam("cible", 12, 3, 30);
      const CONTRATS_POINTS_COURONNE = contratsParam("couronne", 3, 1, 9);

      /* Familles : une par geste du jeu (icône et teinte de la carte). */
      const CONTRATS_FAMILLES = {
        ile: { nom: "Îles" },
        magie: { nom: "Magie" },
        poussee: { nom: "Poussée" },
        position: { nom: "Position" },
        couronne: { nom: "Couronne" }
      };

      const CONTRATS_LISTE = [
        { id: "carrefour", fam: "ile", nom: "Carrefour", pts: 1, ligne: "Pose une île qui touche 3 autres îles" },
        { id: "avantposte", fam: "ile", nom: "Avant-poste", pts: 2, ligne: "Pose une île contre un village adverse et finis avec 2 gardiens dessus" },
        { id: "route", fam: "ile", nom: "La Route", pts: 2, ligne: "Relie un de tes villages au sanctuaire par des îles" },
        { id: "manege", fam: "magie", nom: "Le Manège", pts: 1, ligne: "Tourne une île qui porte un de tes gardiens et un rival" },
        { id: "rapt", fam: "magie", nom: "Le Rapt", pts: 1, ligne: "Tourne une île qui porte une couronne et un gardien rival" },
        { id: "doublesort", fam: "magie", nom: "Sort et coup", pts: 1, ligne: "Tourne une île et pousse une file de 2 pièces" },
        { id: "belier", fam: "poussee", nom: "Le Bélier", pts: 1, ligne: "Pousse une file de 3 pièces d’un coup" },
        { id: "lancer", fam: "poussee", nom: "Le Lancer", pts: 1, ligne: "Envoie une couronne à 3 cases ou plus" },
        { id: "hecatombe", fam: "poussee", nom: "Hécatombe", pts: 1, ligne: "Fais tomber 2 gardiens adverses" },
        { id: "rivaux", fam: "poussee", nom: "Deux rivaux", pts: 2, ligne: "Fais tomber des gardiens de 2 rivaux différents" },
        { id: "regicide", fam: "poussee", nom: "Régicide", pts: 2, ligne: "Fais tomber un gardien qui porte une couronne" },
        { id: "phalange", fam: "position", nom: "Phalange", pts: 1, ligne: "Finis avec 2 gardiens côte à côte sur une île rivale" },
        { id: "ligne", fam: "position", nom: "La Ligne", pts: 1, ligne: "Finis avec 2 gardiens sur une même rangée, à 4 cases ou plus" },
        { id: "intrus", fam: "position", nom: "L’Intrus", pts: 1, ligne: "Finis sur un village adverse, sans gardien de ce rival collé à toi" },
        { id: "etau", fam: "position", nom: "L’Étau", pts: 1, ligne: "Finis avec un rival pris entre 2 de tes gardiens" },
        { id: "armee", fam: "position", nom: "L’Armée", pts: 2, ligne: "Finis avec 4 gardiens en jeu" },
        { id: "sanctuaire", fam: "position", nom: "Le Sanctuaire", pts: 1, ligne: "Finis au centre du sanctuaire, aucun rival à 2 cases ou moins" },
        { id: "voleur", fam: "couronne", nom: "Le Voleur", pts: 1, ligne: "Prends une couronne et finis collé à un gardien rival" },
        { id: "escorte", fam: "couronne", nom: "L’Escorte", pts: 2, ligne: "Finis en portant une couronne à 2 cases de ton village" }
      ];
      const CONTRATS_PAR_ID = Object.fromEntries(CONTRATS_LISTE.map(k => [k.id, k]));

      function butContrats(source = state) {
        return source?.rotation?.but === "contrats";
      }

      function contrats(source = state) {
        return butContrats(source) ? source.rotation.contrats : null;
      }

      /* Réécriture par copie (voir l'en-tête). */
      function contratsEcrire(modif) {
        const c = state.rotation.contrats;
        state.rotation = { ...state.rotation, contrats: { ...c, ...modif } };
        return state.rotation.contrats;
      }

      function contratsJournalVide() {
        return { rotations: [], poussees: [], chutes: [] };
      }

      /* Ce que le joueur avait devant lui en prenant la main : ses îles,
         et qui portait chaque couronne (pour « Le Voleur »). */
      function contratsInstantane() {
        const porteurs = {};
        activeArtifacts().forEach(a => {
          const g = a.carrierId ? characterById(a.carrierId) : null;
          porteurs[a.id] = g ? proprietaireGardien(g) : null;
        });
        return { iles: (state.islands || []).map(is => is.id), porteurs };
      }

      /* Appelé par rotationInstaller (rotation.js). */
      /* La couronne marque dès que son porteur atteint son village (règle
         « Validation immédiate » du Personnalisé). Banc du 24/12 : à 4, un
         porteur qui attendait son tour sur le village était jeté dans le vide
         5 fois sur 6 pendant les 3 tours adverses ; aucune couronne marquée. */
      const CONTRATS_VALIDATION_IMMEDIATE = contratsParam("immediat", 1, 0, 1) === 1;

      const contratsImmediateBase = validationImmediate;
      validationImmediate = function validationImmediateContrats(source = state) {
        if (CONTRATS_VALIDATION_IMMEDIATE && source?.rotation?.but === "contrats") return true;
        return contratsImmediateBase(source);
      };

      function contratsInstaller() {
        const pile = shuffle(CONTRATS_LISTE.map(k => k.id));
        const mains = {};
        state.players.forEach(p => { mains[p.id] = [pile.shift(), pile.shift()]; });
        const edit = pile.shift();
        state.rotation.contrats = {
          pile,
          defausse: [],
          mains,
          edit,
          remplis: Object.fromEntries(state.players.map(p => [p.id, 0])),
          change: false,
          annonce: false,
          /* Relevé de la partie (bilan, bancs) : tours où chaque contrat a
             été tenu à la fin d'un tour, fois où il a été rempli, points
             venus des couronnes. */
          stats: { tenus: {}, remplis: {}, couronnes: {} },
          derniereManche: false,
          journal: contratsJournalVide(),
          debut: contratsInstantane()
        };
        state.players.forEach(p => { p.score = 0; });
      }

      function contratsTirer(c) {
        let pile = [...c.pile];
        let defausse = [...c.defausse];
        if (!pile.length) {
          const tenus = new Set([...Object.values(c.mains).flat(), c.edit].filter(Boolean));
          pile = shuffle(defausse.filter(id => !tenus.has(id)));
          defausse = [];
        }
        const id = pile.shift() || null;
        return { id, pile, defausse };
      }

      /* ---------- Lecture du plateau ---------------------------------------- */
      function contratsGardiens() {
        return (state.characters || []).filter(g => !g.creature && !estNeutre(g) && state.players[proprietaireGardien(g)]);
      }

      function contratsCasesVillagesAdverses(playerId) {
        const cases = new Set();
        state.players.forEach(p => {
          if (memeEquipe(p.id, playerId)) return;
          crownValidationCellsForPlayer(p).forEach(([r, c]) => cases.add(key(r, c)));
        });
        return cases;
      }

      function contratsCouronneSurIle(ile) {
        const cases = new Set(ile.cells.map(([r, c]) => key(r, c)));
        return activeArtifacts().some(a => {
          if (a.carrierId) {
            const g = characterById(a.carrierId);
            return !!g && cases.has(key(g.r, g.c));
          }
          return Number.isInteger(a.r) && cases.has(key(a.r, a.c));
        });
      }

      function contratsRouteVersSanctuaire(joueur) {
        const depart = crownValidationCellsForPlayer(joueur).filter(([r, c]) => isLand(r, c));
        const vues = new Set(depart.map(([r, c]) => key(r, c)));
        const file = depart.map(([r, c]) => [r, c]);
        while (file.length) {
          const [r, c] = file.shift();
          if (isSanctuary(r, c)) return true;
          for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nr = r + dr, nc = c + dc;
            const k = key(nr, nc);
            if (vues.has(k) || !inside(nr, nc) || !isLand(nr, nc)) continue;
            vues.add(k);
            file.push([nr, nc]);
          }
        }
        return false;
      }

      /** Le contrat `id` est-il rempli par ce joueur, maintenant ? */
      function contratRempli(id, playerId) {
        const c = contrats();
        if (!c) return false;
        const joueur = state.players[playerId];
        if (!joueur) return false;
        const j = c.journal || contratsJournalVide();
        const gardiens = contratsGardiens();
        const miens = gardiens.filter(g => memeEquipe(proprietaireGardien(g), playerId));
        const occupant = (r, c2) => gardiens.find(g => g.r === r && g.c === c2) || null;
        const estMien = g => !!g && memeEquipe(proprietaireGardien(g), playerId);
        const estRival = g => !!g && !memeEquipe(proprietaireGardien(g), playerId);
        const nouvellesIles = () => {
          const avant = new Set(c.debut?.iles || []);
          return (state.islands || []).filter(is => !avant.has(is.id) && is.owner === playerId);
        };
        switch (id) {
          case "carrefour":
            return nouvellesIles().some(ile => {
              const voisines = new Set();
              ile.cells.forEach(([r, c2]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => {
                const autre = islandAt(r + dr, c2 + dc);
                if (autre && autre.id !== ile.id) voisines.add(autre.id);
              }));
              return voisines.size >= 3;
            });
          case "avantposte": {
            const villages = contratsCasesVillagesAdverses(playerId);
            return nouvellesIles().some(ile => ile.cells.some(([r, c2]) =>
              [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => villages.has(key(r + dr, c2 + dc))))
              && miens.filter(g => ile.cells.some(([r, c2]) => r === g.r && c2 === g.c)).length >= 2);
          }
          case "route":
            return contratsRouteVersSanctuaire(joueur);
          case "manege":
            return j.rotations.some(rt => rt.adverses >= 1 && rt.miens >= 1);
          case "rapt":
            return j.rotations.some(rt => rt.couronne && rt.adverses >= 1);
          case "doublesort":
            return j.rotations.length >= 1 && j.poussees.some(p => p.pieces >= 2);
          case "belier":
            return j.poussees.some(p => p.pieces >= 3);
          case "lancer":
            return j.poussees.some(p => p.couronne >= 3);
          case "hecatombe":
            return j.chutes.filter(ch => !memeEquipe(ch.joueur, playerId)).length >= 2;
          case "rivaux":
            return new Set(j.chutes.filter(ch => !memeEquipe(ch.joueur, playerId)).map(ch => ch.joueur)).size >= 2;
          case "regicide":
            return j.chutes.some(ch => ch.porteur && !memeEquipe(ch.joueur, playerId));
          case "phalange":
            // Deux de tes gardiens côte à côte sur une île posée par un rival.
            return miens.some(g => {
              const ile = islandAt(g.r, g.c);
              return !!ile && ile.owner !== undefined && ile.owner !== null && !memeEquipe(ile.owner, playerId)
                && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => {
                  const v = occupant(g.r + dr, g.c + dc);
                  return estMien(v) && islandAt(v.r, v.c) === ile;
                });
            });
          case "ligne":
            return miens.some(g => miens.some(h => h !== g
              && ((h.r === g.r && Math.abs(h.c - g.c) >= 4) || (h.c === g.c && Math.abs(h.r - g.r) >= 4))));
          case "intrus": {
            const villages = contratsCasesVillagesAdverses(playerId);
            return state.players.some(p => !memeEquipe(p.id, playerId)
              && miens.some(g => crownValidationCellsForPlayer(p).some(([r, c2]) => r === g.r && c2 === g.c)
                && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => {
                  const v = occupant(g.r + dr, g.c + dc);
                  return !!v && memeEquipe(proprietaireGardien(v), p.id);
                })));
          }
          case "etau":
            return gardiens.some(g => estRival(g) && (
              (estMien(occupant(g.r, g.c - 1)) && estMien(occupant(g.r, g.c + 1)))
              || (estMien(occupant(g.r - 1, g.c)) && estMien(occupant(g.r + 1, g.c)))));
          case "armee":
            return miens.length >= 4;
          case "sanctuaire": {
            const dessus = gardiens.filter(g => isSanctuary(g.r, g.c));
            return dessus.some(g => estMien(g) && isSanctuaryCenter(g.r, g.c))
              && !gardiens.some(g => estRival(g) && Math.abs(g.r - CENTER.r) + Math.abs(g.c - CENTER.c) <= 2);
          }
          case "voleur":
            return activeArtifacts().some(a => {
              const g = a.carrierId ? characterById(a.carrierId) : null;
              const avant = c.debut?.porteurs?.[a.id];
              return estMien(g) && (avant === null || avant === undefined || !memeEquipe(avant, playerId))
                && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => estRival(occupant(g.r + dr, g.c + dc)));
            });
          case "escorte": {
            const villages = crownValidationCellsForPlayer(joueur);
            return miens.some(g => artifactCarriedBy(g.id)
              && villages.some(([r, c2]) => Math.abs(r - g.r) + Math.abs(c2 - g.c) <= 2));
          }
          default:
            return false;
        }
      }

      /** Contrats remplis en ce moment par le joueur : [{ id, pts, edit }]. */
      function contratsRemplisPar(playerId) {
        const c = contrats();
        if (!c) return [];
        const liste = (c.mains[playerId] || []).filter(Boolean)
          .filter(id => contratRempli(id, playerId))
          .map(id => ({ id, pts: CONTRATS_PAR_ID[id].pts, edit: false }));
        if (c.edit && contratRempli(c.edit, playerId)) liste.push({ id: c.edit, pts: CONTRATS_PAR_ID[c.edit].pts + 1, edit: true });
        return liste;
      }

      /* ---------- Journal du tour ------------------------------------------- */
      const contratsMagieBase = applyMagicRotationCore;
      applyMagicRotationCore = function applyMagicRotationCoreContrats(islandId, rotation) {
        const c = contrats();
        const ile = c && rotation?.valid ? state.islands.find(is => is.id === islandId) : null;
        let releve = null;
        if (ile) {
          const cases = new Set(ile.cells.map(([r, c2]) => key(r, c2)));
          const joueur = state.currentPlayer;
          const adverses = contratsGardiens().filter(g => cases.has(key(g.r, g.c)) && !memeEquipe(proprietaireGardien(g), joueur)).length;
          const miens = contratsGardiens().filter(g => cases.has(key(g.r, g.c)) && memeEquipe(proprietaireGardien(g), joueur)).length;
          releve = { ile: islandId, adverses, miens, couronne: contratsCouronneSurIle(ile) };
        }
        const resultat = contratsMagieBase.apply(this, arguments);
        if (resultat && releve) {
          const j = state.rotation.contrats.journal;
          contratsEcrire({ journal: { ...j, rotations: [...j.rotations, releve] } });
        }
        return resultat;
      };

      const contratsPousseeBase = appliquerPousseeBloc;
      appliquerPousseeBloc = function appliquerPousseeBlocContrats(plan, dr, dc) {
        const c = plan ? contrats() : null;
        let pieces = 0, couronne = 0;
        const chutes = [];
        if (c) {
          pieces = plan.mouvements.length;
          plan.mouvements.forEach(mv => {
            if (mv.kind === "crown") {
              couronne = Math.max(couronne, Math.abs(mv.to[0] - mv.from[0]) + Math.abs(mv.to[1] - mv.from[1]));
            } else if (mv.kind === "char" && mv.chute) {
              const g = characterById(mv.id);
              if (g && !g.creature && !estNeutre(g)) chutes.push({ joueur: proprietaireGardien(g), porteur: !!artifactCarriedBy(g.id) });
            }
          });
        }
        const resultat = contratsPousseeBase.apply(this, arguments);
        if (resultat && c) {
          const j = state.rotation.contrats.journal;
          contratsEcrire({ journal: { ...j, poussees: [...j.poussees, { pieces, couronne }], chutes: [...j.chutes, ...chutes] } });
        }
        return resultat;
      };

      /* ---------- Fin du tour : révéler, marquer, tirer ---------------------- */
      const contratsPassageBase = applyPassageTourCore;
      applyPassageTourCore = function applyPassageTourCoreContrats() {
        const c = contrats();
        if (!c || (state.winner !== null && state.winner !== undefined)) return contratsPassageBase.apply(this, arguments);
        const sortant = state.players[state.currentPlayer];
        const remplis = sortant ? contratsRemplisPar(sortant.id) : [];
        if (sortant && !ilyosSimulationActive) contratsCompter(c, sortant.id, remplis);
        if (sortant && remplis.length) {
          const gain = remplis.reduce((s, k) => s + k.pts, 0);
          sortant.score = (sortant.score || 0) + gain;
          if (!ilyosSimulationActive) {
            let { pile, defausse } = c;
            const main = [...(c.mains[sortant.id] || [])];
            let edit = c.edit;
            remplis.forEach(k => {
              defausse = [...defausse, k.id];
              if (k.edit) { edit = null; return; }
              const i = main.indexOf(k.id);
              const tire = contratsTirer({ ...c, pile, defausse, mains: { ...c.mains, [sortant.id]: main }, edit });
              ({ pile, defausse } = tire);
              main[i] = tire.id;
            });
            contratsEcrire({
              pile, defausse, edit,
              mains: { ...c.mains, [sortant.id]: main },
              remplis: { ...c.remplis, [sortant.id]: (c.remplis[sortant.id] || 0) + remplis.length }
            });
            contratsReveler(sortant, remplis);
          }
        }
        const editPris = !!sortant && remplis.some(k => k.edit);
        const resultat = contratsPassageBase.apply(this, arguments);
        const modif = { journal: contratsJournalVide(), debut: contratsInstantane(), change: false };
        /* Nouvel Édit dès que le précédent est pris, ou quand il a fait un
           tour de table sans preneur. Avant, il changeait à chaque manche :
           le premier joueur le voyait toujours le premier (banc du 24/12 :
           le joueur 1 gagnait 8 parties sur 8). Dans la vraie partie
           seulement — l'IA ne devine pas la pioche. */
        if (!ilyosSimulationActive) {
          const cc = state.rotation.contrats;
          const depuis = Number.isFinite(cc.editTour) ? cc.editTour : 1;
          const use = !cc.edit || state.turn - depuis >= state.players.length;
          if (editPris || use) {
            const defausse = cc.edit ? [...cc.defausse, cc.edit] : cc.defausse;
            const tire = contratsTirer({ ...cc, defausse, edit: null });
            Object.assign(modif, { pile: tire.pile, defausse: tire.defausse, edit: tire.id, editTour: state.turn });
            if (tire.id) setTimeout(() => contratsAnnoncerEdit(tire.id), 2600);
          }
          if (editPris) {
            const stats = cc.stats || {};
            modif.stats = { ...stats, edits: { ...(stats.edits || {}), [sortant.id]: ((stats.edits || {})[sortant.id] || 0) + 1 } };
          }
        }
        contratsEcrire(modif);
        return resultat;
      };

      function contratsCompter(c, playerId, remplis) {
        const stats = c.stats || { tenus: {}, remplis: {}, couronnes: {} };
        const tenus = { ...stats.tenus };
        const faits = { ...stats.remplis };
        [...(c.mains[playerId] || []), c.edit].filter(Boolean).forEach(id => { tenus[id] = (tenus[id] || 0) + 1; });
        remplis.forEach(k => { faits[k.id] = (faits[k.id] || 0) + 1; });
        // Couronnes : fins de tour en portant une, et plus courte distance
        // d'un porteur à son village (diagnostic des bancs).
        let porte = stats.porte || 0;
        let plusPres = Number.isFinite(stats.plusPres) ? stats.plusPres : 99;
        contratsGardiens().forEach(g => {
          if (!artifactCarriedBy(g.id)) return;
          const proprio = state.players[proprietaireGardien(g)];
          if (!proprio) return;
          if (memeEquipe(proprio.id, playerId)) porte++;
          crownValidationCellsForPlayer(proprio).forEach(([r, c2]) => {
            plusPres = Math.min(plusPres, Math.abs(r - g.r) + Math.abs(c2 - g.c));
          });
        });
        // Porteurs du joueur sortant posés sur son village : on regardera au
        // début de son prochain tour ce qu'ils sont devenus.
        const sortant = state.players[playerId];
        const guet = contratsGardiens().filter(g => g.player === playerId && artifactCarriedBy(g.id)
          && sortant && isCrownValidationCell(sortant, g.r, g.c)).map(g => g.id);
        contratsEcrire({ stats: { ...stats, tenus, remplis: faits, porte, plusPres, guet: { ...(stats.guet || {}), [playerId]: guet } } });
      }

      /* Une couronne ramenée vaut 3 points et ne fait plus gagner à 3. */
      const contratsMarquerBase = scoreCrownForPlayer;
      scoreCrownForPlayer = function scoreCrownForPlayerContrats(player, char, throughExit = false, artifact = artifactCarriedBy(char?.id), options = {}) {
        if (!butContrats()) return contratsMarquerBase.apply(this, arguments);
        player.score = (player.score || 0) + CONTRATS_POINTS_COURONNE;
        if (!ilyosSimulationActive) {
          const stats = state.rotation.contrats.stats || { tenus: {}, remplis: {}, couronnes: {} };
          contratsEcrire({ stats: { ...stats, couronnes: { ...stats.couronnes, [player.id]: (stats.couronnes[player.id] || 0) + 1 } } });
        }
        reglesAnnoncer({ type: "point", joueur: player.id, coequipier: null, gardienId: char ? char.id : null,
          score: player.score, sortie: !!(throughExit && char), immediat: !!options.immediat, auVillage: !!options.auVillage });
        if (artifact) artifact.carrierId = null;
        if (throughExit && char) respawnCharacter(char);
        if (char && !throughExit && gardienRetireAuPoint()) removeCharacterFromGame(char);
        resetArtifactObject(artifact);
      };

      /* Fin au tour de table : dès la cible atteinte, chacun finit la manche. */
      function contratsDecompteFin() {
        if (!butContrats() || state.winner !== null) return false;
        const meilleur = Math.max(...state.players.map(p => p.score || 0));
        if (meilleur < CONTRATS_CIBLE) return false;
        const n = state.players.length;
        if ((state.turn - 1) % n !== 0) {
          if (!ilyosSimulationActive && !state.rotation.contrats.derniereManche) {
            contratsEcrire({ derniereManche: true });
            setTimeout(() => showToast(`${CONTRATS_CIBLE} points atteints : on finit le tour de table.`), 2400);
          }
          return false;
        }
        const v = contratsVainqueur();
        state.winner = v === null ? MATCH_NUL : v;
        contratsFin(`${CONTRATS_CIBLE} points atteints`);
        return true;
      }

      /** Index du vainqueur, ou null : points, puis contrats remplis. */
      function contratsVainqueur() {
        const c = contrats();
        const cles = state.players.map(p => [p.score || 0, c?.remplis?.[p.id] || 0]);
        let tete = [0];
        for (let i = 1; i < cles.length; i++) {
          const [s, n] = cles[i], [ts, tn] = cles[tete[0]];
          if (s > ts || (s === ts && n > tn)) tete = [i];
          else if (s === ts && n === tn) tete.push(i);
        }
        return tete.length === 1 ? state.players[tete[0]].id : null;
      }

      function contratsFin(cause) {
        if (ilyosSimulationActive) return;
        stopTurnTimer();
        const scores = state.players.map(p => `${p.name} ${p.score || 0}`).join(" · ");
        if (state.winner === MATCH_NUL) { setTimeout(() => showEgalite(scores, `${cause} : égalité de points et de contrats remplis.`), 2200); return; }
        const gagnant = state.players[state.winner];
        if (!gagnant) return;
        const n = contrats()?.remplis?.[gagnant.id] || 0;
        playVictoryCelebration(gagnant.id);
        setTimeout(() => showVictory(gagnant, `${cause} : ${gagnant.name} l’emporte avec ${gagnant.score || 0} points et ${n} contrat${n > 1 ? "s" : ""} rempli${n > 1 ? "s" : ""}.`), 2200);
      }

      const contratsScoreDebutBase = scoreCrownsAtTurnStart;
      scoreCrownsAtTurnStart = function scoreCrownsAtTurnStartContrats(player, options = {}) {
        if (butContrats() && !options.immediat && !ilyosSimulationActive && player && state.winner === null) {
          // Diagnostic des bancs : porteurs sur leur village au début de leur tour, et bloqués.
          const surVillage = (state.characters || []).filter(g => g.player === player.id && !estNeutre(g)
            && artifactCarriedBy(g.id) && isCrownValidationCell(player, g.r, g.c));
          if (surVillage.length) {
            const stats = state.rotation.contrats.stats || {};
            const bloques = surVillage.filter(g => validationBloqueeParAdversaire(player, g.r, g.c)).length;
            contratsEcrire({ stats: { ...stats, auVillage: (stats.auVillage || 0) + surVillage.length, bloques: (stats.bloques || 0) + bloques } });
          }
          const stats = state.rotation.contrats.stats || {};
          const guet = (stats.guet || {})[player.id] || [];
          if (guet.length) {
            const issues = { ...(stats.issues || {}) };
            guet.forEach(id => {
              const g = characterById(id);
              const issue = !g ? "tombe" : !artifactCarriedBy(id) ? "couronnePerdue"
                : !isCrownValidationCell(player, g.r, g.c) ? "chasse"
                : validationBloqueeParAdversaire(player, g.r, g.c) ? "bloque" : "marque";
              issues[issue] = (issues[issue] || 0) + 1;
            });
            contratsEcrire({ stats: { ...stats, issues, guet: { ...stats.guet, [player.id]: [] } } });
          }
        }
        const marques = contratsScoreDebutBase(player, options);
        if (butContrats() && !options.immediat) contratsDecompteFin();
        return marques;
      };

      const contratsVainqueurBase = vainqueurAuxCouronnes;
      vainqueurAuxCouronnes = function vainqueurAuxCouronnesContrats() {
        return butContrats() ? contratsVainqueur() : contratsVainqueurBase();
      };
      const contratsPleinBase = terminerPartiePlateauPlein;
      terminerPartiePlateauPlein = function terminerPartiePlateauPleinContrats() {
        if (!butContrats()) return contratsPleinBase();
        contratsFin(plateauSansPlace() ? "Plus aucune île ne peut être posée" : `${currentPlayer()?.name || "Un joueur"} ne peut plus poser d’île`);
      };

      const contratsIntituleBase = rotationIntituleBilan;
      rotationIntituleBilan = function rotationIntituleBilanContrats() {
        contratsIntituleBase();
        if (!butContrats()) return;
        const colonne = BILAN_COLONNES.find(col => col.titre === "Couronnes");
        if (colonne) colonne.titre = "Points";
      };

      /* ---------- Changer un contrat (au lieu de poser son île) -------------- */
      function contratsPeutChanger() {
        const c = contrats();
        const p = currentPlayer();
        return !!c && !!p && !p.isAI && !c.change && state.winner === null && !state.islandPlacedThisTurn
          && state.phase === "ACTION_SELECT" && !state.inputLocked && canLocalPlayerAct();
      }

      function contratsChanger(index) {
        if (!contratsPeutChanger()) return false;
        const c = contrats();
        const p = currentPlayer();
        const main = [...(c.mains[p.id] || [])];
        if (!main[index]) return false;
        const defausse = [...c.defausse, main[index]];
        const tire = contratsTirer({ ...c, defausse });
        main[index] = tire.id;
        contratsEcrire({ pile: tire.pile, defausse: tire.defausse, mains: { ...c.mains, [p.id]: main }, change: true });
        // Le prix : pas d'île ce tour, donc pas de gardien qui naît.
        state.islandPlacedThisTurn = true;
        // Un contrat tiré ne se défait pas.
        state.undoHistory = [];
        playSfx("draw");
        contratsPanneauCle = null;
        renderAll();
        return true;
      }

      /* ---------- IA ------------------------------------------------------- */
      /* Pendant le tour de l'IA, un contrat déjà rempli vaut presque un point :
         le passage du tour le lui donnera. Après le passage (riposte simulée),
         les points sont déjà dans son score. */
      const CONTRATS_POIDS_PRET = 0.85;
      const contratsEvaluerBase = evaluerEtatStrategique;
      evaluerEtatStrategique = function evaluerEtatStrategiqueContrats(playerId) {
        const base = contratsEvaluerBase(playerId);
        if (!butContrats() || state.winner !== null || state.currentPlayer !== playerId) return base;
        const pret = contratsRemplisPar(playerId).reduce((s, k) => s + k.pts, 0);
        const montant = pret * PLAN_POIDS.pointValide * CONTRATS_POIDS_PRET;
        if (montant && plannerTraceEval) plannerTraceEval.push({ terme: "contrats", montant, note: `${pret} pt` });
        return base + montant;
      };

      /* Tous les niveaux passent par le planner, seul à lire l'évaluation :
         sans lui, le CPU ne voyait aucun contrat (banc du 24/12 : 7 contrats
         sur 19 jamais remplis en Normal). */
      const contratsAiConfigBase = aiConfig;
      aiConfig = function aiConfigContrats() {
        const cfg = contratsAiConfigBase();
        return butContrats() && !cfg.globalPlanning ? { ...cfg, globalPlanning: true } : cfg;
      };

      /* ---------- Interface -------------------------------------------------- */
      const CONTRATS_ICONES = {
        ile: '<path d="M4 9.5 12 6l8 3.5-8 3.5z"/><path d="M4 9.5V12l8 3.5 8-3.5V9.5"/><path d="M8 14.6 10 20l2-3.2L14 20l2-5.4"/>',
        magie: '<path d="M18.5 8.5A7 7 0 0 0 6 7.2"/><path d="m5.2 3.8.8 3.6 3.6-.8"/><path d="M5.5 15.5A7 7 0 0 0 18 16.8"/><path d="m18.8 20.2-.8-3.6-3.6.8"/><circle cx="12" cy="12" r="1.6"/>',
        poussee: '<path d="M3 12h12"/><path d="m11 7 5 5-5 5"/><rect x="17" y="8" width="4" height="8" rx="1"/>',
        position: '<path d="M12 3 5 6v5c0 4.4 2.9 8.3 7 9.5 4.1-1.2 7-5.1 7-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
        couronne: '<path d="M4 17 3 8l5 4 4-7 4 7 5-4-1 9z"/><path d="M4 20h16"/>'
      };
      const contratsIcone = fam => `<svg viewBox="0 0 24 24" aria-hidden="true">${CONTRATS_ICONES[fam] || ""}</svg>`;
      const contratsPips = n => `<span class="ct-pips" aria-label="${n} point${n > 1 ? "s" : ""}">${"<i></i>".repeat(n)}</span>`;

      function contratsCarte(id, { pret = false, edit = false, changer = -1 } = {}) {
        const k = CONTRATS_PAR_ID[id];
        if (!k) return `<div class="ct-carte ct-vide"><span>Pile vide</span></div>`;
        const pts = k.pts + (edit ? 1 : 0);
        return `<div class="ct-carte fam-${k.fam}${pret ? " pret" : ""}${edit ? " ct-edit" : ""}">`
          + `<span class="ct-ico">${contratsIcone(k.fam)}</span>`
          + `<span class="ct-corps"><b>${k.nom}</b><small>${k.ligne}</small></span>`
          + `<span class="ct-droite">${contratsPips(pts)}`
          + (changer >= 0 ? `<button type="button" class="ct-changer" data-ct-changer="${changer}" title="Changer ce contrat : tu renonces à poser ton île ce tour">↻</button>` : "")
          + `</span></div>`;
      }

      let contratsPanneauCle = null;
      function contratsRendre() {
        let panneau = document.getElementById("ctPanneau");
        const c = contrats();
        if (!c || !els.gameScreen) {
          if (panneau) panneau.hidden = true;
          return;
        }
        if (!panneau) {
          panneau = document.createElement("aside");
          panneau.id = "ctPanneau";
          panneau.className = "ct-panneau";
          panneau.addEventListener("click", ev => {
            const b = ev.target.closest("[data-ct-changer]");
            if (b) contratsChanger(Number(b.dataset.ctChanger));
          });
          els.gameScreen.appendChild(panneau);
        }
        panneau.hidden = false;
        const actif = currentPlayer();
        /* Partie à un seul humain : ses contrats restent visibles pendant le
           tour des CPU. Plusieurs humains : ceux du joueur au trait. */
        const humains = state.players.filter(p => !p.isAI);
        const lecteur = actif && !actif.isAI ? actif
          : humains.length === 1 ? humains[0]
          // Partie de CPU seuls (banc, spectateur) : les contrats du joueur au trait.
          : humains.length === 0 ? actif : null;
        const prets = lecteur && lecteur.id === actif?.id ? new Set(contratsRemplisPar(lecteur.id).map(k => k.id)) : new Set();
        const peutChanger = contratsPeutChanger();
        const cle = JSON.stringify([c.mains, c.edit, c.remplis, state.players.map(p => p.score), actif?.id, lecteur?.id, [...prets], peutChanger, state.round]);
        if (cle === contratsPanneauCle) return;
        contratsPanneauCle = cle;

        const scores = state.players.map(p => `<li class="${p.id === actif?.id ? "actif" : ""}" style="--camp:${p.color || PLAYER_COLORS[p.id]}"`
          + ` title="${p.isAI ? "CPU " + (p.id + 1) : p.name} : ${p.score || 0} points, ${c.remplis[p.id] || 0} contrat(s) rempli(s)">`
          + `<i></i><b>${p.score || 0}</b><em>${c.remplis[p.id] || 0}</em></li>`).join("");
        const editHtml = c.edit
          ? contratsCarte(c.edit, { edit: true, pret: prets.has(c.edit) })
          : `<div class="ct-carte ct-vide"><span>Plus d’Édit : la pile est vide</span></div>`;
        const main = lecteur ? (c.mains[lecteur.id] || []) : [];
        const titreMain = lecteur ? (lecteur.id === actif?.id ? (actif.isAI ? `CONTRATS DE ${actif.name}` : "TES CONTRATS") : `TES CONTRATS · ${lecteur.name}`) : `CONTRATS DE ${actif?.name || ""}`;
        const mainHtml = lecteur
          ? main.map((id, i) => contratsCarte(id, { pret: prets.has(id), changer: peutChanger ? i : -1 })).join("")
          : `<div class="ct-dos-rang">${[0, 1].map(() => `<div class="ct-dos" style="--camp:${actif?.color || "#e8c98a"}"></div>`).join("")}</div>`;
        panneau.innerHTML = `<div class="ct-titre"><span>CONTRATS</span><small>${CONTRATS_CIBLE} points pour gagner</small></div>`
          + `<ol class="ct-scores">${scores}</ol>`
          + `<div class="ct-lbl">ÉDIT COMMUN <small>+1</small></div>${editHtml}`
          + `<div class="ct-lbl">${titreMain}</div><div class="ct-main">${mainHtml}</div>`
          + (peutChanger ? `<div class="ct-aide">↻ changer un contrat coûte ta pose d’île</div>` : "");
      }

      /* Révélation : chaque contrat rempli s'affiche une fois au centre, à la
         couleur du joueur. Une seule transition, rien qui boucle. */
      const contratsFile = [];
      let contratsFileActive = false;
      function contratsReveler(joueur, remplis) {
        remplis.forEach(k => contratsFile.push({ joueur, k }));
        playSfx("crownTake");
        triggerScoreAnimation(joueur.id);
        if (!contratsFileActive) contratsSuivant();
      }

      function contratsSuivant() {
        const suivant = contratsFile.shift();
        if (!suivant || !els.gameScreen) { contratsFileActive = false; return; }
        contratsFileActive = true;
        const { joueur, k } = suivant;
        const el = document.createElement("div");
        el.className = "ct-revele";
        el.style.setProperty("--camp", joueur.color || PLAYER_COLORS[joueur.id] || "#e8c98a");
        el.innerHTML = `<div class="ct-revele-qui">${joueur.isAI ? "CPU " + (joueur.id + 1) : joueur.name} · ${k.edit ? "ÉDIT REMPLI" : "CONTRAT REMPLI"}</div>`
          + contratsCarte(k.id, { edit: k.edit })
          + `<div class="ct-revele-gain">+${k.pts}</div>`;
        els.gameScreen.appendChild(el);
        requestAnimationFrame(() => el.classList.add("visible"));
        setTimeout(() => el.classList.remove("visible"), 1900);
        setTimeout(() => { el.remove(); contratsSuivant(); }, 2300);
      }

      function contratsAnnoncerEdit(id) {
        const k = CONTRATS_PAR_ID[id];
        if (!k || !butContrats() || state.winner !== null) return;
        showToast(`Nouvel Édit : ${k.nom} (${k.pts + 1} points au premier qui le remplit).`);
      }

      const contratsRenderAllBase = renderAll;
      renderAll = function renderAllContrats() {
        contratsRenderAllBase.apply(this, arguments);
        if (ilyosSimulationActive) return;
        try {
          contratsRendre();
        } catch (erreur) {
          console.warn("[ILYOS] contrats", erreur);
        }
      };

      /* HUD : points sur la cible à la place des trois couronnes. */
      const contratsScoreHudBase = rotationScoreHud;
      rotationScoreHud = function rotationScoreHudContrats(joueur) {
        if (!butContrats() || !joueur) return contratsScoreHudBase(joueur);
        return `<span class="hud-v2-balises-score ct-score" title="Points de contrats et de couronnes">`
          + `<span class="ct-score-icone" aria-hidden="true"></span>`
          + `<b>${joueur.score || 0}</b><small>/${CONTRATS_CIBLE}</small></span>`;
      };

      /* Premier tour : la règle en trois lignes. */
      const contratsBeginTurnBase = beginTurn;
      beginTurn = function beginTurnContrats() {
        const resultat = contratsBeginTurnBase.apply(this, arguments);
        const c = contrats();
        if (!c || ilyosSimulationActive || c.annonce || state.winner !== null) return resultat;
        contratsEcrire({ annonce: true });
        setTimeout(() => showToast(`Contrats : remplis tes contrats secrets et l’Édit commun. Une couronne ramenée vaut ${CONTRATS_POINTS_COURONNE} points. ${CONTRATS_CIBLE} points pour gagner.`), 1400);
        return resultat;
      };

      /* Maquette : ?contrats lance une partie à 4, un humain contre 3 CPU ;
         ?contrats=4 quatre humains ; ?contrats=2 deux humains contre 2 CPU.
         &cpu=expert règle le niveau. */
      function contratsLancerDepuisAdresse() {
        const params = new URLSearchParams(location.search);
        const humains = params.get("contrats");
        const sieges = humains === "4" ? "none" : humains === "2" ? "ai24" : "ai234";
        const regler = (id, valeur) => {
          const el = document.getElementById(id);
          if (!el) return;
          el.value = valeur;
          el.dispatchEvent(new Event("change", { bubbles: true }));
        };
        els.playerCount.value = "4";
        renderSetupFields();
        regler("boardSizeSelect", params.get("taille") === "13" ? "13" : "11");
        regler("startingBoardSelect", "classic");
        regler("teamSeatsSelect", sieges);
        regler("teamVillagesSelect", "solo");
        regler("aiDifficultySelect", ["easy", "normal", "hard", "expert"].includes(params.get("cpu")) ? params.get("cpu") : "normal");
        window.ILYOS_ROTATION.demander({ but: "contrats", couches: [] });
        (document.getElementById("altStartBtn") || els.startBtn).click();
      }

      window.ILYOS_CONTRATS = {
        etat: () => (contrats() ? JSON.parse(JSON.stringify(contrats())) : null),
        /* Banc : issue et durée de la partie. */
        bilan: () => (contrats() ? { immediat: validationImmediate(), vainqueur: state.winner, tour: state.turn, manche: state.round,
          scores: state.players.map(p => p.score || 0), remplis: { ...contrats().remplis }, stats: contrats().stats } : null),
        remplis: playerId => (butContrats() ? contratsRemplisPar(playerId ?? state.currentPlayer) : null),
        liste: () => CONTRATS_LISTE.map(k => ({ ...k })),
        lancer: () => contratsLancerDepuisAdresse(),
        /* Captures et bancs : donner une main précise à un joueur. */
        donner(playerId, ids, edit) {
          const c = contrats();
          if (!c) return null;
          contratsEcrire({ mains: { ...c.mains, [playerId]: ids.slice(0, 2) }, ...(edit !== undefined ? { edit } : {}) });
          contratsPanneauCle = null;
          renderAll();
          return contrats().mains[playerId];
        },
        changer: index => contratsChanger(index),
        /* Banc : tous les sièges au CPU. */
        toutCPU: () => {
          if (!contrats()) return false;
          state.players.forEach(p => { p.isAI = true; p.aiDifficulty ||= "normal"; });
          const token = ++aiRunToken;
          setTimeout(() => runAITurn(token), 50);
          return true;
        }
      };

      if (/[?&]contrats\b/.test(location.search)) {
        setTimeout(() => {
          try {
            contratsLancerDepuisAdresse();
          } catch (erreur) {
            console.warn("[ILYOS] lancement des contrats", erreur);
          }
        }, 900);
      }
