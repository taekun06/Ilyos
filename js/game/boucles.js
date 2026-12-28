      /* =====================================================================
         BOUCLES — « Le monde garde »

         Un sanctuaire se joue en quelques BOUCLES. Chaque boucle donne une
         main de cartes écrite d'avance (et visible dès le départ, pour toutes
         les boucles). Quand le joueur finit sa boucle, le temps revient en
         arrière : chaque Gardien et la couronne retournent à LEUR POINT DE
         DÉPART. Les îles, elles, restent comme on les a laissées :

         - un point de départ est une case d'île. Si l'île a tourné, il a
           tourné avec elle : faire tourner l'île de la couronne, c'est choisir
           où elle reparaîtra à la boucle suivante ;
         - une île posée reste, et le Gardien qu'elle a fait naître renaît sur
           elle à chaque boucle.

         La première boucle prépare la deuxième, qui prépare la troisième. Les
         règles sont celles d'Ilyos (déplacement, poussée de toute la file,
         magie à 90/180/270, pose d'île, passe, ramassage) : le mode est monté
         sur le moteur des énigmes (puzzle.js) avec une définition qui ne vit
         pas dans la campagne des Voies. Ce fragment n'ajoute que la boucle :
         la remise aux points de départ, la main suivante, la frise des mains,
         les points de départ dessinés au sol, et les feuilles du mode.

         Les points de départ sont rangés SUR LES ÎLES (`ile.bcDeparts`, une
         liste d'indices dans `ile.cells`) : ils voyagent avec elles, et
         l'annulation (snapshotState, en JSON) les ramène sans rien de plus.

         Les sanctuaires ont été conçus et prouvés avec un chercheur hors
         moteur (modèle fidèle aux règles des énigmes, sur plusieurs boucles) :
         `or` est le nombre MINIMAL de boucles, aucune solution n'existe en
         moins. `solution` est rejouée par ILYOS_BOUCLES.verifier() sur le
         vrai moteur (tests/boucles.spec.js). Voir docs/BOUCLES.md.

         Point d'entrée : l'événement `ilyos-boucles-requested` (bouton BOUCLES
         du menu) ou `ILYOS_BOUCLES.ouvrir()`.
         ===================================================================== */

      /* ---------- Sanctuaires ---------------------------------------------
         Coordonnées (r, c) du plateau, comme les énigmes. Le village est le
         coin bas-gauche ; ses deux cases de validation sont des îlots d'une
         case, immobiles. `boucles[k]` : la main de la boucle k (MOVE, PUSH,
         MAGIC, et `formes` : les îles posables). */
      const BOUCLES_SANCTUAIRES = [
        /* Le Seuil : une seule magie à la première boucle. Tourner l'île de la couronne,
           c'est choisir où elle reparaîtra. Couronne d'or en 2 boucles (13 mondes
           possibles après la boucle 1, un seul gagne). */
        {
          id: "b4-seuil", nom: "Le Seuil",
          ligne: "La couronne reparaît là où son île l'emporte.",
          board: 11, villages: { "0": [[10, 0]] },
          islands: [
            [[9, 0]],
            [[10, 1]],
            { key: "A", cells: [[10, 2], [10, 3]] },
            { key: "C", cells: [[6, 4], [7, 4], [8, 4]] }
          ],
          guardians: [{ key: "G1", p: 0, r: 10, c: 3 }],
          crowns: [{ r: 6, c: 4 }],
          boucles: [{ MAGIC: 1 }, { MOVE: 2 }, { MOVE: 3 }],
          or: 2,
          solution: [
            [{ a: "MAGIC", island: "C", pivot: [8, 4], turns: 2, direction: 1 }],
            [{ a: "PICKUP", who: "G1", on: [10, 4] }, { a: "MOVE", who: "G1", to: [10, 2] }, { a: "MOVE", who: "G1", to: [10, 1] }]
          ]
        },
        /* La Marcheuse : trois magies sur deux boucles font « marcher » l'île qui porte
           la couronne ET le Gardien jusqu'au village. Minimum prouvé : 3 boucles ;
           un seul des 6 439 mondes possibles avant la dernière boucle gagne. */
        {
          id: "b4-marcheuse", nom: "La Marcheuse",
          ligne: "Une île qui tourne sur elle-même finit par marcher.",
          board: 11, villages: { "0": [[10, 0]] },
          islands: [
            [[9, 0]],
            [[10, 1]],
            { key: "A", cells: [[5, 6], [5, 5]] },
            { key: "B", cells: [[8, 2], [9, 2], [9, 3]] },
            { key: "C", cells: [[6, 4], [7, 4], [6, 3]] },
            { key: "D", cells: [[5, 1], [6, 1]] },
            { key: "E", cells: [[7, 6], [8, 6], [6, 6]] }
          ],
          guardians: [{ key: "G1", p: 0, r: 8, c: 6 }],
          crowns: [{ r: 6, c: 6 }],
          boucles: [{ MAGIC: 1, MOVE: 1 }, { MAGIC: 2, MOVE: 1 }, { MOVE: 3, PUSH: 1 }],
          or: 3,
          solution: [
            [{ a: "MAGIC", island: "E", pivot: [8, 6], turns: 1, direction: -1 }],
            [{ a: "MAGIC", island: "E", pivot: [8, 4], turns: 1, direction: 1 }, { a: "MAGIC", island: "E", pivot: [10, 4], turns: 1, direction: -1 }],
            [{ a: "MOVE", who: "G1", to: [10, 3] }, { a: "PUSH", who: "G1", on: [10, 2], force: 1 }, { a: "MOVE", who: "G1", to: [10, 2] }, { a: "MOVE", who: "G1", to: [10, 1] }]
          ]
        },
        /* L'Héritier : la Passerelle posée à la boucle 2 fait naître un Gardien qui
           renaît sur elle à la boucle 3, à côté de la couronne. Minimum prouvé :
           3 boucles ; un seul monde gagnant sur 13 302. */
        {
          id: "b4-heritier", nom: "L'Héritier",
          ligne: "Ce que tu fais naître revient à chaque boucle.",
          board: 11, villages: { "0": [[10, 0]] },
          islands: [
            [[9, 0]],
            [[10, 1]],
            { key: "A", cells: [[5, 0], [4, 0]] },
            { key: "B", cells: [[9, 3], [9, 4], [8, 3]] },
            { key: "C", cells: [[9, 5], [9, 6]] },
            { key: "D", cells: [[4, 5], [5, 5]] },
            { key: "E", cells: [[7, 1], [6, 1], [7, 0], [8, 0]] }
          ],
          guardians: [{ key: "G1", p: 0, r: 5, c: 0 }],
          crowns: [{ r: 4, c: 5 }],
          boucles: [{ MAGIC: 1, PUSH: 1 }, { PUSH: 1, formes: { line3: 1 } }, { MOVE: 3, PUSH: 1, MAGIC: 1 }],
          or: 3,
          solution: [
            [{ a: "MAGIC", island: "A", pivot: [5, 0], turns: 2, direction: 1 }],
            [{ a: "POSE", forme: "line3", cells: [[4, 2], [4, 3], [4, 4]], spawn: [4, 4], key: "N1", ile: "P8" }],
            [{ a: "MOVE", who: "G1", to: [6, 0] }, { a: "PICKUP", who: "n1", on: [4, 5] }, { a: "MAGIC", island: "P8", pivot: [4, 2], turns: 2, direction: 1 }, { a: "DROP", who: "n1", on: [5, 0] }, { a: "PUSH", who: "n1", on: [5, 0], force: 1 }, { a: "PICKUP", who: "G1", on: [6, 0] }, { a: "MOVE", who: "G1", to: [8, 0] }, { a: "MOVE", who: "G1", to: [9, 0] }]
          ]
        },
        /* Le Relais : la boucle 1 pose un pont ET tourne l'île de la couronne, la
           boucle 2 tourne celle du Gardien. Minimum prouvé : 3 boucles ; 2 mondes
           gagnants sur 124 189. */
        {
          id: "b4-relais", nom: "Le Relais",
          ligne: "Deux départs à préparer, une seule passe.",
          board: 11, villages: { "0": [[10, 0]] },
          islands: [
            [[9, 0]],
            [[10, 1]],
            { key: "A", cells: [[8, 1], [8, 2], [7, 2]] },
            { key: "B", cells: [[4, 6], [5, 6], [6, 6]] },
            { key: "C", cells: [[5, 3], [4, 3]] }
          ],
          guardians: [{ key: "G1", p: 0, r: 7, c: 2 }],
          crowns: [{ r: 4, c: 6 }],
          boucles: [{ MAGIC: 1, formes: { line3: 1 } }, { MAGIC: 1, MOVE: 1 }, { MOVE: 3, PUSH: 1 }],
          or: 3,
          solution: [
            [{ a: "POSE", forme: "line3", cells: [[8, 3], [8, 4], [8, 5]], spawn: [8, 5], key: "N1", ile: "P6" }, { a: "MAGIC", island: "B", pivot: [6, 6], turns: 2, direction: 1 }],
            [{ a: "MAGIC", island: "A", pivot: [8, 2], turns: 1, direction: -1 }],
            [{ a: "PICKUP", who: "n1", on: [8, 6] }, { a: "MOVE", who: "n1", to: [8, 4] }, { a: "DROP", who: "n1", on: [8, 3] }, { a: "PUSH", who: "n1", on: [8, 3], force: 1 }, { a: "PICKUP", who: "G1", on: [8, 2] }, { a: "MOVE", who: "G1", to: [9, 0] }]
          ]
        },
        /* Le Virage : l'île coudée posée à la boucle 1 fait naître le troisième Gardien,
           qui attend la couronne poussée depuis l'autre rive. Minimum prouvé :
           3 boucles ; un seul monde gagnant sur 20 962. */
        {
          id: "b4-virage", nom: "Le Virage",
          ligne: "Un pont qui tourne, trois Gardiens, une couronne.",
          board: 11, villages: { "0": [[10, 0]] },
          islands: [
            [[9, 0]],
            [[10, 1]],
            { key: "A", cells: [[8, 4], [8, 5], [7, 5]] },
            { key: "B", cells: [[4, 0], [4, 1]] },
            { key: "C", cells: [[5, 5], [5, 4], [6, 5]] }
          ],
          guardians: [{ key: "G1", p: 0, r: 8, c: 5 }, { key: "G2", p: 0, r: 4, c: 1 }],
          crowns: [{ r: 5, c: 4 }],
          boucles: [{ MOVE: 2, formes: { l3: 1 } }, { PUSH: 1, MAGIC: 1 }, { MOVE: 3, PUSH: 1 }],
          or: 3,
          solution: [
            [{ a: "POSE", forme: "l3", cells: [[8, 2], [8, 3], [9, 2]], spawn: [9, 2], key: "N1", ile: "P6" }],
            [{ a: "MAGIC", island: "C", pivot: [6, 5], turns: 1, direction: -1 }],
            [{ a: "MOVE", who: "G1", to: [8, 4] }, { a: "PICKUP", who: "G1", on: [7, 4] }, { a: "DROP", who: "G1", on: [8, 3] }, { a: "PUSH", who: "G1", on: [8, 3], force: 1 }, { a: "PICKUP", who: "n2", on: [8, 2] }, { a: "MOVE", who: "n2", to: [10, 1] }]
          ]
        },
        /* L'Épaule : la barre de la couronne marche sur deux boucles, puis la file des
           deux Gardiens tourne. À la fin, un allié POUSSE le porteur, faute de cartes.
           Minimum prouvé : 4 boucles ; 2 mondes gagnants sur 2 181. */
        {
          id: "b4-epaule", nom: "L'Épaule",
          ligne: "Quatre boucles, et un coup d'épaule d'ami.",
          board: 11, villages: { "0": [[10, 0]] },
          islands: [
            [[9, 0]],
            [[10, 1]],
            { key: "A", cells: [[5, 0], [5, 1], [5, 2], [5, 3]] },
            { key: "B", cells: [[8, 1], [8, 0]] },
            { key: "C", cells: [[8, 2], [8, 3], [7, 2]] },
            { key: "D", cells: [[8, 4], [7, 4], [6, 4]] }
          ],
          guardians: [{ key: "G1", p: 0, r: 5, c: 2 }, { key: "G2", p: 0, r: 5, c: 1 }],
          crowns: [{ r: 6, c: 4 }],
          boucles: [{ MAGIC: 1 }, { MAGIC: 1 }, { MOVE: 1, MAGIC: 1 }, { MOVE: 3, PUSH: 1 }],
          or: 4,
          solution: [
            [{ a: "MAGIC", island: "D", pivot: [6, 4], turns: 1, direction: 1 }],
            [{ a: "MAGIC", island: "D", pivot: [6, 3], turns: 2, direction: 1 }],
            [{ a: "MAGIC", island: "A", pivot: [5, 1], turns: 1, direction: 1 }],
            [{ a: "PICKUP", who: "G1", on: [6, 2] }, { a: "PUSH", who: "G2", on: [6, 1], force: 1 }, { a: "MOVE", who: "G1", to: [8, 0] }, { a: "MOVE", who: "G1", to: [9, 0] }]
          ]
        },
        /* L'Horloge : l'île de la couronne tourne une fois, celle du premier Gardien
           marche sur deux boucles, et la couronne passe de main en main. Minimum prouvé :
           4 boucles ; un seul monde gagnant sur 2 960 (les poussées sont un leurre). */
        {
          id: "b4-horloge", nom: "L'Horloge",
          ligne: "Deux tours pour une île, un seul pour l'autre.",
          board: 11, villages: { "0": [[10, 0]] },
          islands: [
            [[9, 0]],
            [[10, 1]],
            { key: "A", cells: [[9, 5], [9, 4], [8, 4], [10, 5]] },
            { key: "B", cells: [[7, 3], [7, 2]] },
            { key: "C", cells: [[8, 0], [8, 1], [9, 1]] },
            { key: "D", cells: [[5, 5], [5, 4], [6, 5]] }
          ],
          guardians: [{ key: "G1", p: 0, r: 8, c: 4 }, { key: "G2", p: 0, r: 6, c: 5 }],
          crowns: [{ r: 5, c: 5 }],
          boucles: [{ MAGIC: 1 }, { PUSH: 2, MAGIC: 1 }, { MAGIC: 1 }, { MOVE: 4 }],
          or: 4,
          solution: [
            [{ a: "MAGIC", island: "D", pivot: [5, 4], turns: 1, direction: 1 }],
            [{ a: "MAGIC", island: "A", pivot: [8, 4], turns: 1, direction: 1 }],
            [{ a: "MAGIC", island: "A", pivot: [9, 3], turns: 1, direction: -1 }],
            [{ a: "PICKUP", who: "G2", on: [6, 4] }, { a: "MOVE", who: "G2", to: [7, 3] }, { a: "DROP", who: "G2", on: [7, 2] }, { a: "PICKUP", who: "G1", on: [7, 2] }, { a: "MOVE", who: "G1", to: [9, 1] }, { a: "MOVE", who: "G1", to: [9, 0] }]
          ]
        }
      ];

      const BOUCLES_STOCKAGE = "ilyos.boucles.v4";

      const BOUCLES = {
        active: false, index: 0, def: null, pdef: null, boucle: 0, serie: 0,
        instantanes: [], occupe: false, fini: false, dom: null, groupe: null,
        marques: [], cleMarques: "", aJoue: false
      };

      function bouclesLireProgres() {
        try { return JSON.parse(localStorage.getItem(BOUCLES_STOCKAGE) || "{}") || {}; } catch (_) { return {}; }
      }
      function bouclesNoterReussite(id, boucles) {
        const p = bouclesLireProgres();
        p[id] = Math.min(p[id] || 99, boucles);
        try { localStorage.setItem(BOUCLES_STOCKAGE, JSON.stringify(p)); } catch (_) { }
      }

      const bouclesEnCours = () => !!(BOUCLES.active && state?.boucles && typeof PUZZLE !== "undefined" && PUZZLE.active);

      /* ---------- Définition pour le moteur des énigmes ------------------- */
      function bouclesMain(k, def = BOUCLES.def) {
        const h = def.boucles[k] || {};
        const liste = [];
        ["MOVE", "PUSH", "MAGIC"].forEach(t => { for (let i = 0; i < (h[t] || 0); i++) liste.push(t); });
        return liste;
      }
      function bouclesDefMoteur(def) {
        return {
          id: def.id, title: def.nom, boucles: true,
          brief: "Ramène la couronne au village.",
          board: def.board, sanctuary: false, villages: def.villages,
          islands: def.islands, guardians: def.guardians, crowns: def.crowns || [],
          hand: bouclesMain(0, def),
          /* La pose reste ouverte : son stock, boucle par boucle, est réglé
             par bouclesOuvrirPoses. */
          placement: { formes: {}, plusieursParTour: true },
          goal: { type: "crownDelivered", player: 0 },
          zoom: def.zoom || 0
        };
      }

      /* Formes posables : le cumul de toutes les boucles jouées jusqu'ici.
         shapeLimitReached (puzzle.js) compte les îles déjà posées, donc ce qui
         n'a pas servi dans une boucle passée ne se reporte pas. */
      function bouclesOuvrirPoses() {
        const formes = {};
        Object.keys(SHAPES).forEach(k => { formes[k] = shapeUsageCountForOwner(0, k); });
        Object.entries(BOUCLES.def.boucles[BOUCLES.boucle]?.formes || {}).forEach(([k, n]) => { formes[k] = (formes[k] || 0) + n; });
        BOUCLES.pdef.placement.formes = formes;
        const ouvert = (puzzleIlesRestantes() || 0) > 0;
        state.islandPlacedThisTurn = !ouvert;
        els.gameScreen?.classList.toggle("puzzle-no-place", !ouvert);
      }

      /* ---------- Points de départ, rangés sur les îles ------------------- */
      function bouclesIleDe(r, c) {
        return state.islands.find(il => il.cells.some(([ir, ic]) => ir === r && ic === c)) || null;
      }
      function bouclesAjouterDepart(ile, r, c, depart) {
        const ci = ile.cells.findIndex(([ir, ic]) => ir === r && ic === c);
        if (ci < 0) return;
        (ile.bcDeparts ||= []).push({ ci, ...depart });
      }
      /* Au montage : chaque Gardien, chaque couronne au sol, reçoit son point
         de départ là où la définition le pose. Le nom (`cle`) sert à la
         solution de référence. */
      function bouclesPoserDeparts(def) {
        const porteurs = {};
        (def.guardians || []).forEach(g => { if (g.crown) porteurs[g.key] = g.crown; });
        state.characters.forEach(ch => {
          const cle = Object.keys(PUZZLE.charsByKey).find(k => PUZZLE.charsByKey[k] === ch.id) || null;
          const ile = bouclesIleDe(ch.r, ch.c);
          if (ile) bouclesAjouterDepart(ile, ch.r, ch.c, { quoi: "g", p: ch.player, cle, couronne: (cle && porteurs[cle]) || 0 });
        });
        (def.crowns || []).forEach((cr, k) => {
          const ile = bouclesIleDe(cr.r, cr.c);
          if (ile) bouclesAjouterDepart(ile, cr.r, cr.c, { quoi: "c", couronne: cr.slot || 1 });
        });
      }
      function bouclesDeparts() {
        const liste = [];
        state.islands.forEach(ile => (ile.bcDeparts || []).forEach(d => {
          const cell = ile.cells[d.ci];
          if (cell) liste.push({ ...d, r: cell[0], c: cell[1] });
        }));
        return liste;
      }
      function bouclesNombreGardiensDeparts() {
        return bouclesDeparts().filter(d => d.quoi === "g").length;
      }

      /* Une île posée garde le Gardien qu'elle a fait naître : son point de
         départ est noté sur elle dès la naissance. Deux chemins y mènent : la
         pose du noyau (vérificateur, solution rejouée), où il naît avec l'île,
         et la pose à la main, où le joueur choisit sa case ensuite
         (PLACE_SPAWN, ui.js). Son nom suit l'ordre de naissance, comme dans le
         chercheur (« n » + rang parmi les départs). */
      function bouclesNoterNaissance(r, c) {
        const ile = bouclesIleDe(r, c);
        if (!ile) return;
        const cle = `n${bouclesNombreGardiensDeparts()}`;
        bouclesAjouterDepart(ile, r, c, { quoi: "g", p: 0, cle, couronne: 0 });
        const ne = characterAt(r, c);
        if (ne) PUZZLE.charsByKey[cle] = ne.id;
      }
      const bouclesPoseAvant = applyIslandPlacementCore;
      applyIslandPlacementCore = function applyIslandPlacementBoucles(...args) {
        const res = bouclesPoseAvant(...args);
        if (res && bouclesEnCours() && res.gardienCase) bouclesNoterNaissance(...res.gardienCase);
        return res;
      };
      const bouclesApparitionAvant = reglesNoterApparition;
      reglesNoterApparition = function reglesNoterApparitionBoucles(r, c) {
        const res = bouclesApparitionAvant(r, c);
        if (bouclesEnCours()) bouclesNoterNaissance(r, c);
        return res;
      };

      /* Noms des îles pour la solution de référence : la clé de la définition,
         sinon « I » + rang (îles de départ) ou « P » + rang (îles posées). */
      function bouclesNommerIles() {
        const def = BOUCLES.def;
        PUZZLE.islandsByKey = {};
        state.islands.forEach((ile, i) => {
          const e = def.islands[i];
          const cle = e && !Array.isArray(e) && e.key ? e.key : (ile.shapeKey === "tuto" ? `I${i}` : `P${i}`);
          PUZZLE.islandsByKey[cle] = ile.id;
        });
      }

      /* ---------- Le temps revient en arrière ----------------------------
         Pur, sans animation : utilisé par le jeu ET par le vérificateur. */
      function bouclesRemonter(k) {
        BOUCLES.serie++;
        const departs = bouclesDeparts();
        /* Un Gardien garde son identité d'une boucle à l'autre : on le VOIT
           regagner son anneau, au lieu de disparaître et de renaître. */
        const avant = PUZZLE.charsByKey, vivants = new Set(state.characters.map(ch => ch.id));
        PUZZLE.charsByKey = {};
        state.characters = [];
        activeArtifacts().forEach(a => { a.carrierId = null; });
        departs.filter(d => d.quoi === "g").forEach((d, i) => {
          const ch = { id: vivants.has(avant[d.cle]) ? avant[d.cle] : `bc${BOUCLES.serie}-${i}`, player: d.p, r: d.r, c: d.c };
          state.characters.push(ch);
          if (d.cle) PUZZLE.charsByKey[d.cle] = ch.id;
          if (d.couronne) {
            const cr = puzzleCrownSlot(d.couronne);
            Object.assign(cr, { active: true, carrierId: ch.id, r: d.r, c: d.c });
          }
        });
        departs.filter(d => d.quoi === "c").forEach(d => {
          const cr = puzzleCrownSlot(d.couronne);
          Object.assign(cr, { active: true, carrierId: null, r: d.r, c: d.c });
        });
        bouclesNommerIles();
        BOUCLES.boucle = k;
        const joueur = state.players[0];
        joueur.hand = bouclesMain(k).map((action, i) => ({ id: `BC${BOUCLES.serie}-H${i}`, action, used: false }));
        joueur.stash = { MOVE: 0, PUSH: 0, MAGIC: 0 };
        joueur.deck = []; joueur.discard = [];
        Object.assign(state, {
          phase: "ACTION_SELECT", selectedCharId: null, selectedActionCardId: null, selectedActionType: null,
          selectedActionCount: 1, pushForceChoice: 1, reachable: new Set(), pushOptions: [], smartPushTargets: new Set(),
          selectedIslandId: null, selectedMagicPivot: null, magicPreviewCells: null, magicPreviewValid: false,
          placementCells: null, selectedIslandShape: null, pendingSpawnIslandId: null, crownTransferTargetIds: [],
          treasureDropFromId: null, crownPickupCell: null, crownStealTargetId: null, undoHistory: [],
          inputLocked: false, winner: null
        });
        PUZZLE.budget = joueur.hand.length;
        PUZZLE.spent = 0;
        bouclesOuvrirPoses();
      }

      /* ---------- Crochets sur le moteur des énigmes ---------------------- */
      // Une boucle n'est jamais « perdue » faute de cartes : c'est le joueur
      // qui la finit. Seule la dernière boucle achevée sans couronne échoue.
      const bouclesEchecAvant = puzzleFailed;
      puzzleFailed = function puzzleFailedBoucles() {
        if (bouclesEnCours()) return false;
        return bouclesEchecAvant();
      };
      const bouclesFinAvant = puzzleShowEnd;
      puzzleShowEnd = function puzzleShowEndBoucles(opts) {
        if (!bouclesEnCours()) return bouclesFinAvant(opts);
        if (opts?.won) bouclesVictoire();
      };
      const bouclesRetourAvant = puzzleBackToMenu;
      puzzleBackToMenu = function puzzleBackToMenuBoucles() {
        if (!bouclesEnCours()) return bouclesRetourAvant();
        bouclesFeuille("carte");
      };
      // « Fin du tour » (bouton, ↵, manette) finit la boucle.
      const bouclesFinTourAvant = endTurn;
      endTurn = async function endTurnBoucles(force = false) {
        if (bouclesEnCours()) { if (!force) bouclesFinirBoucle(); return; }
        return bouclesFinTourAvant(force);
      };
      const bouclesRenduAvant = renderControls;
      renderControls = function renderControlsBoucles(...args) {
        const r = bouclesRenduAvant(...args);
        if (bouclesEnCours()) {
          const libelle = document.querySelector("#ov2End b");
          const voulu = BOUCLES.boucle + 1 >= BOUCLES.def.boucles.length ? "DERNIÈRE BOUCLE" : "FINIR LA BOUCLE";
          if (libelle && libelle.textContent !== voulu) libelle.textContent = voulu;
          if (els.endTurnBtn) { els.endTurnBtn.disabled = BOUCLES.occupe || BOUCLES.fini; els.endTurnBtn.textContent = voulu; }
          // Main vide : le bouton s'allume, c'est le seul geste qui reste.
          const vide = !puzzleCardsLeft() || !(state.players[0].hand || []).some(c => !c.used);
          document.getElementById("ov2End")?.classList.toggle("bc-a-finir", vide && !BOUCLES.fini);
        }
        return r;
      };
      // Le sondage des énigmes : on en profite pour suivre les points de départ.
      const bouclesTickAvant = puzzleTick;
      puzzleTick = function puzzleTickBoucles() {
        bouclesTickAvant();
        if (bouclesEnCours()) { bouclesSync(); bouclesMarques(); }
      };

      /* En portrait, le cadrage des énigmes coupe le sanctuaire : on cadre ses
         îles, villages compris, au plus près où tout tient en largeur. Le
         joueur qui a déplacé la vue la garde. */
      function bouclesCadrer(force = false) {
        if (!bouclesEnCours() || !kaykit3D?.camera || kaykit3D.camera.aspect >= 1) return;
        if (PUZZLE.cameraTouchee && !force) return;
        PUZZLE.lastFrame = null; // désarme les rappels de puzzleFrame
        const cases = state.islands.flatMap(i => i.cells);
        const rs = cases.map(([r]) => r), cs = cases.map(([, c]) => c);
        const c0 = Math.min(...cs) - 1, c1 = Math.max(...cs); // les maisons débordent à gauche du village
        const centre = kaykitCellPosition((Math.min(...rs) + Math.max(...rs)) / 2, (c0 + c1) / 2, 0);
        const cible = new THREE.Vector3(centre.x, kaykit3D.viewTarget?.y ?? 0, centre.z);
        const demiChamp = Math.atan(Math.tan(THREE.MathUtils.degToRad(kaykit3D.camera.fov) / 2) * kaykit3D.camera.aspect);
        const distance = Math.max(kaykit3D.minZoom, (Math.max(c1 - c0, 6) + 2) * KAYKIT_CELL_SPACING / 2 / Math.tan(demiChamp));
        kaykit3D.autoFit = false;
        kaykit3D.viewTarget = cible.clone();
        kaykit3D.zoomDistance = distance;
        kaykit3D.cameraTween = {
          started: performance.now(), duration: kaykitReducedMotion() ? 200 : 620,
          startPosition: kaykit3D.camera.position.clone(), endPosition: kaykitPositionAutour(distance, cible),
          startTarget: (kaykit3D.orbit ? kaykit3D.orbit.target : kaykit3D.viewTarget).clone(), endTarget: cible.clone()
        };
      }

      /* ---------- Déroulement --------------------------------------------- */
      const bouclesAttendre = ms => new Promise(res => setTimeout(res, kaykitReducedMotion() ? Math.min(ms, 60) : ms));

      async function bouclesFinirBoucle() {
        if (!bouclesEnCours() || BOUCLES.occupe || BOUCLES.fini) return;
        if (puzzleGoalReached()) return;
        if (state.inputLocked || PUZZLE.sequenceEnCours) return;
        // Un Gardien à naître : sans lui, l'île posée ne garderait personne.
        if (state.phase === "PLACE_SPAWN") { refuserAction("Place d'abord le nouveau Gardien sur son île."); return; }
        const suivante = BOUCLES.boucle + 1;
        if (suivante >= BOUCLES.def.boucles.length) {
          BOUCLES.fini = true; bouclesSync();
          bouclesFeuille("perdu");
          return;
        }
        BOUCLES.occupe = true; state.inputLocked = true; bouclesSync();
        BOUCLES.instantanes[BOUCLES.boucle] = BOUCLES.instantanes[BOUCLES.boucle] || null;
        const voile = BOUCLES.dom?.voile;
        voile?.classList.add("on");
        try { playSfx("magic"); } catch (_) { }
        await bouclesAttendre(420);
        const quittees = new Map(state.characters.map(ch => [ch.id, [ch.r, ch.c]]));
        bouclesRemonter(suivante);
        // Le trajet se fait en ligne droite, par-dessus le vide : c'est le temps qui les ramène.
        state.characters.forEach(ch => {
          const de = quittees.get(ch.id);
          if (de && (de[0] !== ch.r || de[1] !== ch.c)) queueKayKitActionAnimation(ch.id, "move", 800, { r: ch.r, c: ch.c }, [[ch.r, ch.c]], null, de);
        });
        bouclesMemoriser();
        state.inputLocked = true;
        tutoRender();
        bouclesMarques(true);
        await bouclesAttendre(900);
        voile?.classList.remove("on");
        BOUCLES.occupe = false; state.inputLocked = false;
        bouclesSync(); tutoRender();
        bouclesCadrer();
        bouclesPulse();
      }

      /* Un instantané au début de chaque boucle : « rejouer la boucle » et
         « revenir à la boucle d'avant » y retournent. */
      function bouclesMemoriser() {
        BOUCLES.instantanes[BOUCLES.boucle] = {
          etat: snapshotState(), serie: BOUCLES.serie,
          chars: { ...PUZZLE.charsByKey }, iles: { ...PUZZLE.islandsByKey },
          formes: { ...BOUCLES.pdef.placement.formes }
        };
        BOUCLES.instantanes.length = BOUCLES.boucle + 1;
      }
      function bouclesRevenir(k) {
        const inst = BOUCLES.instantanes[k];
        if (!inst || BOUCLES.occupe) return;
        bouclesFeuille(null);
        applyStateSnapshot(JSON.parse(inst.etat));
        state.undoHistory = [];
        state.inputLocked = false;
        PUZZLE.charsByKey = { ...inst.chars }; PUZZLE.islandsByKey = { ...inst.iles };
        BOUCLES.pdef.placement.formes = { ...inst.formes };
        BOUCLES.boucle = k; BOUCLES.fini = false; BOUCLES.instantanes.length = k + 1;
        PUZZLE.budget = state.players[0].hand.length; PUZZLE.spent = 0;
        PUZZLE.ended = false;
        if (!PUZZLE.pollTimer) PUZZLE.pollTimer = setInterval(puzzleTick, 300);
        bouclesOuvrirPoses();
        tutoRender(); bouclesSync(); bouclesMarques(true);
      }

      function bouclesVictoire() {
        if (BOUCLES.fini) return;
        BOUCLES.fini = true;
        PUZZLE.ended = true;
        clearInterval(PUZZLE.pollTimer); PUZZLE.pollTimer = null;
        if (state) state.inputLocked = true;
        const n = BOUCLES.boucle + 1;
        bouclesNoterReussite(BOUCLES.def.id, n);
        bouclesSync();
        const def = { ...BOUCLES.pdef, verite: BOUCLES.def.ligne, winLine: n <= BOUCLES.def.or ? "La couronne d'or : pas une boucle de trop." : "" };
        Promise.resolve(puzzleReveil(def)).then(() => { if (BOUCLES.active) bouclesFeuille("gagne"); });
      }

      /* ---------- Repères 3D : les points de départ ----------------------
         Un anneau fin au sol, à la couleur de ce qui reviendra là : or pour
         la couronne, bleu pâle pour un Gardien. Reconstruits seulement quand
         un départ change de case (une île a tourné, une île a été posée). */
      function bouclesMarques(forcer = false) {
        if (!kaykit3D?.fxGroup || typeof THREE === "undefined") return;
        const departs = bouclesEnCours() ? bouclesDeparts() : [];
        const cle = departs.map(d => `${d.quoi}${d.r},${d.c}`).join(";") + "|" + (state?.islands || []).map(i => i.cells.join(",")).join("/");
        if (!forcer && cle === BOUCLES.cleMarques && BOUCLES.groupe?.parent) return;
        BOUCLES.cleMarques = cle;
        if (!BOUCLES.groupe || !BOUCLES.groupe.parent) {
          BOUCLES.groupe = new THREE.Group(); BOUCLES.groupe.name = "ilyos-boucles-departs";
          kaykit3D.fxGroup.add(BOUCLES.groupe);
        }
        const g = BOUCLES.groupe;
        while (g.children.length) {
          const o = g.children.pop();
          o.traverse(m => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } });
        }
        const parCase = new Map();
        departs.forEach(d => { const k = `${d.r},${d.c}`; if (!parCase.has(k)) parCase.set(k, []); parCase.get(k).push(d); });
        parCase.forEach(liste => {
          const { r, c } = liste[0];
          const p = kaykitCellPosition(r, c, KAYKIT_LEVELS.islandTop + .016);
          const couronne = liste.some(d => d.quoi === "c" || d.couronne);
          const gardien = liste.some(d => d.quoi === "g");
          const groupe = new THREE.Group(); groupe.position.set(p.x, p.y, p.z);
          /* Comme les marques des énigmes : dessinées par-dessus le sol (sans
             test de profondeur), sinon le gazon des îles les mange. */
          const mat = (couleur, opacite) => new THREE.MeshBasicMaterial({ color: couleur, transparent: true, opacity: opacite, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
          if (gardien) {
            const a = new THREE.Mesh(new THREE.RingGeometry(.33, .37, 40), mat(0xbfe3ff, .78));
            a.rotation.x = -Math.PI / 2; groupe.add(a);
            for (let k = 0; k < 4; k++) {
              const t = new THREE.Mesh(new THREE.PlaneGeometry(.035, .1), mat(0xbfe3ff, .78));
              t.rotation.x = -Math.PI / 2; const ang = k * Math.PI / 2 + Math.PI / 4;
              t.position.set(Math.cos(ang) * .43, .001, Math.sin(ang) * .43); t.rotation.z = -ang + Math.PI / 2; groupe.add(t);
            }
          }
          if (couronne) {
            const a = new THREE.Mesh(new THREE.RingGeometry(gardien ? .22 : .3, gardien ? .26 : .35, 40), mat(0xffcf52, .9));
            a.rotation.x = -Math.PI / 2; a.position.y = .002; groupe.add(a);
            const f = new THREE.Mesh(new THREE.CircleGeometry(gardien ? .2 : .29, 32), mat(0xffe2a0, .22));
            f.rotation.x = -Math.PI / 2; f.position.y = .001; groupe.add(f);
          }
          groupe.traverse(m => { if (m.isMesh) { m.renderOrder = 4; m.userData.ilyosTransient = true; } });
          g.add(groupe);
        });
        try { kaykitSignalerAgitation(); } catch (_) { }
      }
      function bouclesRetirerMarques() {
        if (!BOUCLES.groupe) return;
        BOUCLES.groupe.traverse(m => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } });
        BOUCLES.groupe.parent?.remove(BOUCLES.groupe);
        BOUCLES.groupe = null; BOUCLES.cleMarques = "";
      }

      /* ---------- Interface : la frise des mains et les feuilles ---------- */
      const BOUCLES_ICONES = {
        boucle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M18.5 3.5v4h-4"/></svg>',
        retour: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4.5L7.5 12l7.5 7.5"/></svg>',
        rejouer: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M5.6 2.9v3.9h3.9"/></svg>',
        avant: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 6l-6 6 6 6"/><path d="M19 6l-6 6 6 6"/></svg>',
        aide: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 9.2a3 3 0 1 1 4.2 2.8c-.8.4-1.2 1-1.2 1.9v.6"/><circle cx="12" cy="18" r=".6"/></svg>'
      };
      function bouclesIcone(type) {
        try { return HUD_V2_ICONS[type] || ""; } catch (_) { return ""; }
      }
      function bouclesFormeSVG(forme) {
        const cells = SHAPES[forme]?.cells || [];
        const h = Math.max(...cells.map(c => c[0])) + 1, w = Math.max(...cells.map(c => c[1])) + 1;
        const t = 6, e = 1;
        return `<svg class="bc-forme" viewBox="0 0 ${w * t + e} ${h * t + e}" aria-hidden="true">${cells.map(([r, c]) => `<rect x="${c * t + e}" y="${r * t + e}" width="${t - e}" height="${t - e}" rx="1"/>`).join("")}</svg>`;
      }
      function bouclesMainHTML(h) {
        const bouts = [];
        [["MOVE", "MOVE"], ["PUSH", "PUSH"], ["MAGIC", "MAGIC"]].forEach(([t, ic]) => {
          if (h[t]) bouts.push(`<span class="bc-c bc-${t.toLowerCase()}">${bouclesIcone(ic)}<b>${h[t]}</b></span>`);
        });
        Object.entries(h.formes || {}).forEach(([f, n]) => {
          for (let i = 0; i < n; i++) bouts.push(`<span class="bc-c bc-ile">${bouclesFormeSVG(f)}</span>`);
        });
        return bouts.join("") || `<span class="bc-c bc-vide">·</span>`;
      }

      function bouclesStyle() {
        if (document.getElementById("ilyos-boucles-style")) return;
        const s = document.createElement("style");
        s.id = "ilyos-boucles-style";
        s.textContent = `
          /* Le chrome des Voies qui n'a pas de sens ici : le rond de retour
             vers les Voies (remplacé), le compte de cartes de l'objectif, le
             plan du rival, la pioche et la défausse. */
          body.boucles-mode #puzzleLayer .pz-retour,
          body.boucles-mode #puzzleLayer .pz-score,
          body.boucles-mode #puzzleLayer .pz-plan,
          body.boucles-mode #puzzleLayer .pz-tools [data-pz="restart"],
          body.boucles-mode #gameScreen #ov2DeckHud,
          body.boucles-mode #gameScreen #ov2DiscardHud { display: none !important; }
          /* Le tiroir des îles ne montre que ce que la boucle permet de poser. */
          body.boucles-mode #gameScreen .island-choice.choice-maxed { display: none !important; }
          #bouclesCalque { position: fixed; inset: 0; z-index: 61; pointer-events: none;
            font-family: 'Nunito Sans','Inter',system-ui,sans-serif; color: #eef3ff;
            --bc-verre: rgba(9,16,34,.86); --bc-trait: rgba(255,214,140,.26); --bc-or: #ffd27a; --bc-doux: #aebbd8; }
          /* Feuille ouverte : au-dessus des poussières et du bandeau d'objectif. */
          #bouclesCalque.bc-ouvert { z-index: 2147483000; }
          #bouclesCalque button { pointer-events: auto; font: inherit; }
          #bouclesCalque .bc-rond { position: absolute; top: calc(env(safe-area-inset-top,0px) + 18px); left: 18px;
            width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; cursor: pointer; padding: 0;
            background: var(--bc-verre); border: 1px solid var(--bc-trait); color: #f3e3bf; box-shadow: 0 8px 22px rgba(0,0,0,.35); }
          #bouclesCalque svg { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
          #bouclesCalque .bc-rond svg { width: 18px; height: 18px; }
          #bouclesCalque .bc-rond.bc-aide { left: 66px; }
          #bouclesCalque .bc-frise { position: absolute; left: 50%; transform: translateX(-50%);
            bottom: calc(env(safe-area-inset-bottom,0px) + 118px); display: flex; align-items: stretch; gap: 6px;
            padding: 6px; border-radius: 16px; background: var(--bc-verre); border: 1px solid var(--bc-trait);
            box-shadow: 0 10px 28px rgba(0,0,0,.38); pointer-events: auto; max-width: calc(100vw - 24px); overflow-x: auto; }
          #bouclesCalque button.bc-b { background: none; cursor: pointer; }
          #bouclesCalque button.bc-b:hover { opacity: .8; border-color: rgba(255,255,255,.18); }
          #bouclesCalque .bc-b { position: relative; display: flex; align-items: center; gap: 7px; padding: 6px 10px 6px 6px;
            border-radius: 11px; border: 1px solid transparent; color: var(--bc-doux); white-space: nowrap; transition: opacity .2s; }
          #bouclesCalque .bc-b .bc-n { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center;
            font-weight: 800; font-size: 12px; background: rgba(255,255,255,.08); color: #dfe7fb; flex: none; }
          #bouclesCalque .bc-b.passee { opacity: .42; }
          #bouclesCalque .bc-b.passee .bc-n { background: transparent; border: 1px solid rgba(255,255,255,.25); }
          #bouclesCalque .bc-b.maintenant { border-color: rgba(255,210,122,.75); background: rgba(255,210,122,.1); color: #fff4dc; }
          #bouclesCalque .bc-b.maintenant .bc-n { background: var(--bc-or); color: #1d2233; }
          #bouclesCalque .bc-b.or::after { content: ""; position: absolute; top: -7px; right: -4px; width: 15px; height: 15px;
            background: no-repeat center/contain url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M3 18h18l1.5-11-5.5 4.5L12 4l-5 7.5L1.5 7z' fill='%23ffd27a' stroke='%23715014' stroke-width='1.2' stroke-linejoin='round'/%3E%3C/svg%3E"); }
          #bouclesCalque .bc-c { display: inline-flex; align-items: center; gap: 2px; font-weight: 800; font-size: 12px; font-variant-numeric: tabular-nums; }
          #bouclesCalque .bc-c svg { width: 15px; height: 15px; }
          #bouclesCalque .bc-c .bc-forme { width: auto; height: 13px; stroke: none; fill: #9fd39b; }
          #bouclesCalque .bc-b.maintenant .bc-c .bc-forme { fill: #b9f0b3; }
          #bouclesCalque .bc-move { color: #9ec6ff; } #bouclesCalque .bc-push { color: #ffb08a; } #bouclesCalque .bc-magic { color: #d3a8ff; }
          #bouclesCalque .bc-b.passee .bc-c { color: inherit; }
          #bouclesCalque .bc-voile { position: absolute; inset: 0; opacity: 0; transition: opacity .4s ease;
            background: radial-gradient(circle at 50% 55%, rgba(140,190,255,0) 25%, rgba(110,160,240,.34) 70%, rgba(40,70,140,.55)); }
          #bouclesCalque .bc-voile.on { opacity: 1; }
          #bouclesCalque .bc-fond { position: absolute; inset: 0; display: grid; place-items: center; padding: 16px; pointer-events: auto;
            background: rgba(4,8,20,.5); backdrop-filter: blur(2px); -webkit-backdrop-filter: blur(2px); }
          #bouclesCalque .bc-fond[hidden] { display: none; }
          #bouclesCalque .bc-feuille { width: min(500px, 100%); max-height: calc(100% - 24px); overflow: auto; border-radius: 22px;
            padding: 24px 24px 20px; background: linear-gradient(180deg, rgba(20,30,58,.97), rgba(10,16,34,.97));
            border: 1px solid var(--bc-trait); box-shadow: 0 30px 70px rgba(0,0,0,.55); display: grid; gap: 14px; }
          #bouclesCalque .bc-feuille h2 { margin: 0; font-family: 'Cinzel','Cinzel Decorative','Almendra',serif; font-size: 1.4rem;
            letter-spacing: .06em; color: #ffe3a6; text-wrap: balance; }
          #bouclesCalque .bc-feuille p { margin: 0; line-height: 1.5; color: var(--bc-doux); }
          #bouclesCalque .bc-regles { display: grid; grid-template-columns: 34px 1fr; gap: 12px 12px; align-items: center; }
          #bouclesCalque .bc-regles i { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center;
            background: rgba(255,210,122,.12); color: var(--bc-or); font-style: normal; }
          #bouclesCalque .bc-regles i svg { width: 18px; height: 18px; }
          #bouclesCalque .bc-regles div { line-height: 1.45; font-size: .93rem; color: #d7def0; }
          #bouclesCalque .bc-regles b { color: #fff; }
          #bouclesCalque .bc-niveaux { display: grid; gap: 8px; }
          #bouclesCalque .bc-niveau { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 4px 12px; text-align: left;
            border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.04); color: #eef3ff; border-radius: 14px; padding: 11px 14px; cursor: pointer; }
          #bouclesCalque .bc-niveau:hover { border-color: rgba(255,210,122,.5); background: rgba(255,210,122,.07); }
          #bouclesCalque .bc-niveau b { font-family: 'Cinzel','Almendra',serif; font-size: 1.02rem; letter-spacing: .04em; }
          #bouclesCalque .bc-niveau small { grid-column: 1; color: var(--bc-doux); font-size: .82rem; }
          #bouclesCalque .bc-niveau .bc-etat { grid-row: 1 / span 2; grid-column: 2; font-size: .8rem; color: var(--bc-doux); font-variant-numeric: tabular-nums; text-align: right; }
          #bouclesCalque .bc-niveau .bc-etat.or { color: var(--bc-or); font-weight: 800; }
          #bouclesCalque .bc-actions { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
          #bouclesCalque .bc-btn { font-weight: 700; border-radius: 999px; padding: 10px 18px; cursor: pointer;
            border: 1px solid rgba(255,255,255,.18); background: rgba(255,255,255,.06); color: #eef3ff; }
          #bouclesCalque .bc-btn.principal { background: linear-gradient(180deg,#ffdc8a,#e9b04a); color: #1d2233; border-color: #ffdc8a; }
          #bouclesCalque button:focus-visible { outline: 3px solid #9ec6ff; outline-offset: 2px; }
          body.boucles-mode #ov2End#ov2End#ov2End.bc-a-finir { border-color: #ffdc8a !important;
            box-shadow: 0 0 0 2px rgba(255,210,122,.9), 0 0 24px rgba(255,210,122,.6) !important; }
          #bouclesCalque .bc-pouls { animation: bcPouls .9s ease-out 1; }
          @keyframes bcPouls { 0% { box-shadow: 0 0 0 0 rgba(255,210,122,.55); } 100% { box-shadow: 0 0 0 14px rgba(255,210,122,0); } }
          @media (max-width: 700px) {
            /* À droite des ronds « plateau entier » et « plein écran ». */
            #bouclesCalque .bc-frise { bottom: auto; top: calc(env(safe-area-inset-top,0px) + 66px); left: 48px; transform: none;
              gap: 2px; padding: 5px; max-width: calc(100vw - 56px); }
            #bouclesCalque .bc-b { padding: 4px 6px 4px 4px; gap: 4px; }
          }
          /* Téléphone à l'horizontale : la frise passe en haut, hors du plateau ;
             l'objectif, déjà dit par la feuille, lui laisse la place. */
          @media (max-height: 500px) and (orientation: landscape) {
            #bouclesCalque .bc-frise { bottom: auto; top: calc(env(safe-area-inset-top,0px) + 34px); padding: 4px; }
            #bouclesCalque .bc-b { padding: 3px 7px 3px 3px; }
            body.boucles-mode #puzzleLayer .pz-brief { display: none !important; }
          }
          @media (prefers-reduced-motion: reduce) { #bouclesCalque .bc-voile { transition: none; } #bouclesCalque .bc-pouls { animation: none; } }
        `;
        document.head.appendChild(s);
      }

      function bouclesCalque() {
        if (BOUCLES.dom) return BOUCLES.dom;
        bouclesStyle();
        const racine = document.createElement("div");
        racine.id = "bouclesCalque";
        racine.innerHTML = `
          <div class="bc-voile"></div>
          <button type="button" class="bc-rond" data-bc="carte" title="Les sanctuaires" aria-label="Les sanctuaires">${BOUCLES_ICONES.retour}</button>
          <button type="button" class="bc-rond bc-aide" data-bc="aide" title="Règles des Boucles" aria-label="Règles des Boucles">${BOUCLES_ICONES.aide}</button>
          <div class="bc-frise" data-bc="frise" role="list" aria-label="Les mains de chaque boucle"></div>
          <div class="bc-fond" data-bc="fond" hidden><div class="bc-feuille" role="dialog" aria-modal="true" data-bc="feuille"></div></div>`;
        document.body.appendChild(racine);
        const q = k => racine.querySelector(`[data-bc="${k}"]`);
        BOUCLES.dom = { racine, voile: racine.querySelector(".bc-voile"), frise: q("frise"), fond: q("fond"), feuille: q("feuille") };
        q("carte").onclick = () => bouclesFeuille("carte");
        q("aide").onclick = () => bouclesFeuille("regles");
        BOUCLES.dom.frise.addEventListener("click", e => {
          const b = e.target.closest("[data-boucle]");
          if (!b) return;
          const k = Number(b.dataset.boucle);
          if (k < BOUCLES.boucle) bouclesFeuille("revenir", k);
        });
        return BOUCLES.dom;
      }

      function bouclesSync() {
        const dom = BOUCLES.dom, def = BOUCLES.def;
        if (!dom || !def) return;
        const cle = `${def.id}|${BOUCLES.boucle}|${BOUCLES.fini}`;
        if (dom.frise.dataset.cle === cle) return;
        dom.frise.dataset.cle = cle;
        dom.frise.innerHTML = def.boucles.map((h, k) => {
          const etat = k < BOUCLES.boucle ? " passee" : k === BOUCLES.boucle ? " maintenant" : "";
          const titre = k < BOUCLES.boucle ? ` title="Revenir au début de la boucle ${k + 1}"` : "";
          return `<${k < BOUCLES.boucle ? "button type=\"button\"" : "div"} class="bc-b${etat}${k + 1 === def.or ? " or" : ""}" role="listitem" data-boucle="${k}"${titre}>`
            + `<span class="bc-n">${k + 1}</span>${bouclesMainHTML(h)}</${k < BOUCLES.boucle ? "button" : "div"}>`;
        }).join("");
      }
      function bouclesPulse() {
        const b = BOUCLES.dom?.frise.querySelector(".bc-b.maintenant");
        if (!b) return;
        b.classList.remove("bc-pouls"); void b.offsetWidth; b.classList.add("bc-pouls");
      }

      /* Feuilles : carte des sanctuaires (avec les règles), victoire, échec. */
      function bouclesFeuille(type, arg) {
        const dom = bouclesCalque();
        dom.racine.classList.toggle("bc-ouvert", !!type);
        if (!type) { dom.fond.hidden = true; return; }
        const I = BOUCLES_ICONES;
        const regles = `
            <div class="bc-regles">
              <i>${I.boucle}</i><div><b>Chaque boucle a sa main.</b> Joue-la, puis finis la boucle.</div>
              <i>${I.rejouer}</i><div><b>Le temps revient.</b> Gardiens et couronne retournent sur leur anneau.</div>
              <i>${bouclesIcone("MAGIC")}</i><div><b>Les îles restent.</b> Un anneau tourne avec son île.</div>
              <i>${bouclesIcone("ISLAND")}</i><div><b>Une île posée reste</b>, et son Gardien aussi.</div>
              <i>${bouclesIcone("CROWN")}</i><div><b>Ramène la couronne au village.</b></div>
            </div>`;
        let h = "";
        if (type === "carte" || type === "regles") {
          const progres = bouclesLireProgres();
          // Les règles s'affichent seules sur « ? », et avant la liste tant que rien n'est gagné.
          const seules = type === "regles" && BOUCLES.aJoue;
          h = `<h2>Les Boucles d'Ilyos</h2>${seules || !Object.keys(progres).length ? regles : ""}
            ${seules ? "" : `<div class="bc-niveaux">${BOUCLES_SANCTUAIRES.map((n, i) => {
              const fait = progres[n.id];
              const etat = fait ? (fait <= n.or ? "couronne d'or" : `en ${fait} boucles`) : `${n.boucles.length} boucles`;
              return `<button type="button" class="bc-niveau" data-niveau="${i}"><b>${n.nom}</b><span class="bc-etat${fait && fait <= n.or ? " or" : ""}">${etat}</span><small>${n.ligne}</small></button>`;
            }).join("")}</div>`}
            <div class="bc-actions"><button type="button" class="bc-btn" data-act="quitter">Quitter</button>${BOUCLES.aJoue ? `<button type="button" class="bc-btn principal" data-act="fermer">Continuer</button>` : ""}</div>`;
        } else if (type === "gagne") {
          const n = BOUCLES.boucle + 1, or = n <= BOUCLES.def.or;
          const suivant = BOUCLES.index + 1 < BOUCLES_SANCTUAIRES.length;
          h = `<h2>${or ? "Couronne d'or" : "La couronne est rentrée"}</h2>
            <p>${or ? `En ${n} boucles, le minimum possible.` : `En ${n} boucles. La couronne d'or se gagne en ${BOUCLES.def.or}.`}</p>
            <div class="bc-actions"><button type="button" class="bc-btn" data-act="rejouer">Rejouer</button><button type="button" class="bc-btn" data-act="carte">Les sanctuaires</button>${suivant ? `<button type="button" class="bc-btn principal" data-act="suivant">Sanctuaire suivant</button>` : ""}</div>`;
        } else if (type === "perdu") {
          h = `<h2>La dernière boucle s'achève</h2>
            <p>La couronne n'est pas rentrée. Reviens au début d'une boucle pour changer ce que le monde garde.</p>
            <div class="bc-actions">${BOUCLES.instantanes.map((x, k) => x ? `<button type="button" class="bc-btn${k === BOUCLES.instantanes.length - 1 ? " principal" : ""}" data-revenir="${k}">Boucle ${k + 1}</button>` : "").join("")}</div>`;
        } else if (type === "revenir") {
          h = `<h2>Revenir à la boucle ${arg + 1} ?</h2>
            <p>Le monde reprend l'état qu'il avait au début de cette boucle. Ce que tu as fait depuis est oublié.</p>
            <div class="bc-actions"><button type="button" class="bc-btn" data-act="fermer">Rester</button><button type="button" class="bc-btn principal" data-revenir="${arg}">Revenir</button></div>`;
        }
        dom.feuille.innerHTML = h;
        dom.fond.hidden = false;
        dom.feuille.querySelectorAll("[data-niveau]").forEach(b => b.onclick = () => bouclesLancer(Number(b.dataset.niveau)));
        dom.feuille.querySelectorAll("[data-revenir]").forEach(b => b.onclick = () => bouclesRevenir(Number(b.dataset.revenir)));
        const act = {
          fermer: () => bouclesFeuille(null), quitter: bouclesQuitter, carte: () => bouclesFeuille("carte"),
          rejouer: () => bouclesLancer(BOUCLES.index), suivant: () => bouclesLancer(BOUCLES.index + 1)
        };
        dom.feuille.querySelectorAll("[data-act]").forEach(b => b.onclick = () => act[b.dataset.act]());
        (dom.feuille.querySelector(".principal") || dom.feuille.querySelector("button"))?.focus?.({ preventScroll: true });
        dom.feuille.scrollTop = 0; // s'ouvre sur son titre, même quand elle défile
      }
      function bouclesEchap(e) {
        if (!BOUCLES.active || e.key !== "Escape" || !BOUCLES.dom || BOUCLES.dom.fond.hidden) return;
        if (!BOUCLES.aJoue || BOUCLES.fini) return;
        e.preventDefault(); e.stopImmediatePropagation();
        bouclesFeuille(null);
      }

      /* ---------- Ouverture, lancement, sortie --------------------------- */
      function bouclesOuvrir() {
        if (!BOUCLES.active) {
          BOUCLES.active = true;
          document.body.classList.add("boucles-mode");
          window.addEventListener("keydown", bouclesEchap, true);
        }
        bouclesCalque();
        const progres = bouclesLireProgres();
        const premier = BOUCLES_SANCTUAIRES.findIndex(n => !progres[n.id]);
        bouclesLancer(premier < 0 ? 0 : premier, { muet: true });
        bouclesFeuille("carte");
      }

      function bouclesLancer(index, { muet = false } = {}) {
        const def = BOUCLES_SANCTUAIRES[index];
        if (!def) return;
        bouclesFeuille(null);
        BOUCLES.index = index; BOUCLES.def = def; BOUCLES.aJoue = BOUCLES.aJoue || !muet;
        BOUCLES.boucle = 0; BOUCLES.fini = false; BOUCLES.occupe = false; BOUCLES.instantanes = [];
        BOUCLES.pdef = bouclesDefMoteur(def);
        puzzleStart(-1, { def: BOUCLES.pdef, force: true, muet: true, replay: true });
        state.boucles = true;
        bouclesPoserDeparts(def);
        bouclesNommerIles();
        bouclesOuvrirPoses();
        // La fin du tour devient « finir la boucle » : le bouton reste là.
        els.gameScreen?.classList.remove("puzzle-one-turn");
        // Classe des énigmes à plusieurs tours : elle écarte la bascule 2D du bouton de fin.
        document.body.classList.add("puzzle-multi");
        bouclesMemoriser();
        if (BOUCLES.dom) BOUCLES.dom.frise.dataset.cle = "";
        bouclesSync();
        tutoRender();
        bouclesMarques(true);
        bouclesCadrer(true);
        // L'écran de jeu peut n'apparaître qu'ensuite : le cadrage est repris une fois.
        clearTimeout(BOUCLES.cadrage);
        BOUCLES.cadrage = setTimeout(() => bouclesCadrer(), 900);
      }

      function bouclesQuitter() {
        BOUCLES.active = false;
        window.removeEventListener("keydown", bouclesEchap, true);
        bouclesRetirerMarques();
        BOUCLES.dom?.racine.remove(); BOUCLES.dom = null;
        document.body.classList.remove("boucles-mode");
        try { puzzleQuitToHome(); } catch (_) { }
      }

      window.addEventListener("ilyos-boucles-requested", () => bouclesOuvrir());

      /* ---------- Vérificateur -------------------------------------------
         Rejoue la solution de référence de chaque sanctuaire, boucle par
         boucle, sur le vrai moteur (puzzleResolveAction, appliquerActionNoyau)
         avec la même remise aux points de départ que le jeu. Sans écran : il
         tourne aussi sous Node (scripts/moteur-sans-ecran.js). */
      function bouclesVerifierUn(def, { trace = null } = {}) {
        const etatReel = state, actif = PUZZLE.active, defAvant = PUZZLE.def, bActif = BOUCLES.active;
        const sauve = { def: BOUCLES.def, pdef: BOUCLES.pdef, boucle: BOUCLES.boucle, serie: BOUCLES.serie };
        try {
          BOUCLES.def = def; BOUCLES.pdef = bouclesDefMoteur(def); BOUCLES.active = true;
          PUZZLE.active = true; PUZZLE.def = BOUCLES.pdef;
          puzzleBuildState(BOUCLES.pdef);
          state.boucles = true;
          bouclesPoserDeparts(def); bouclesNommerIles();
          BOUCLES.boucle = 0; bouclesOuvrirPoses();
          for (let k = 0; k < def.solution.length; k++) {
            if (k > 0) bouclesRemonter(k);
            const coups = def.solution[k];
            for (let i = 0; i < coups.length; i++) {
              const res = puzzleResolveAction(coups[i]);
              if (res.error) return { id: def.id, gagne: false, raison: `boucle ${k + 1} coup ${i + 1} : ${res.error}` };
              if (res.action) {
                const r = appliquerActionNoyau(res.action);
                if (!r) return { id: def.id, gagne: false, raison: `boucle ${k + 1} coup ${i + 1} refusé (${res.action.type})` };
                if (res.nouveau && r.gardienId) PUZZLE.charsByKey[res.nouveau] = r.gardienId;
                if (res.nouvelleIle && r.ileId != null) PUZZLE.islandsByKey[res.nouvelleIle] = r.ileId;
              }
              if (trace) trace.push(`B${k + 1} ${JSON.stringify(coups[i])} -> ${state.characters.map(ch => `${ch.id}@${ch.r},${ch.c}`).join(" ")} | ${activeArtifacts().map(a => `${a.id}@${a.r},${a.c}${a.carrierId ? "*" + a.carrierId : ""}`).join(" ")}`);
              if (puzzleGoalReached()) {
                const fin = k === def.solution.length - 1 && i === coups.length - 1;
                return { id: def.id, gagne: true, boucles: k + 1, or: def.or, complet: fin };
              }
            }
          }
          return { id: def.id, gagne: false, raison: "couronne pas rentrée" };
        } catch (err) {
          return { id: def.id, gagne: false, raison: `exception : ${err && err.message}` };
        } finally {
          state = etatReel; PUZZLE.active = actif; PUZZLE.def = defAvant; BOUCLES.active = bActif;
          Object.assign(BOUCLES, sauve);
        }
      }

      window.ILYOS_BOUCLES = {
        ouvrir: bouclesOuvrir,
        lancer: i => { if (!BOUCLES.active) bouclesOuvrir(); bouclesLancer(i); },
        finirBoucle: () => bouclesFinirBoucle(),
        revenir: k => bouclesRevenir(k),
        quitter: bouclesQuitter,
        niveaux: () => BOUCLES_SANCTUAIRES.map(n => ({ id: n.id, nom: n.nom, boucles: n.boucles.length, or: n.or })),
        etat: () => ({
          actif: BOUCLES.active, niveau: BOUCLES.def?.id || null, boucle: BOUCLES.boucle, fini: BOUCLES.fini, occupe: BOUCLES.occupe,
          gagne: bouclesEnCours() ? puzzleGoalReached() : false,
          departs: bouclesEnCours() ? bouclesDeparts().map(d => ({ quoi: d.quoi, r: d.r, c: d.c, cle: d.cle || null })) : [],
          main: state?.players?.[0]?.hand?.map(c => c.action) || [],
          // Pour les tests joués par l'interface : qui est où, et si le plateau attend un geste.
          phase: state?.phase || null, verrou: !!state?.inputLocked,
          gardiens: (state?.characters || []).map(ch => ({
            cle: Object.keys(PUZZLE.charsByKey || {}).find(k => PUZZLE.charsByKey[k] === ch.id) || null, r: ch.r, c: ch.c, porte: characterCarriesCrown(ch.id)
          })),
          couronnes: state ? activeArtifacts().map(a => ({ r: a.r, c: a.c, portee: !!a.carrierId })) : [],
          solution: BOUCLES.def?.solution || []
        }),
        /* Rejoue une boucle de la solution sur la partie EN COURS (tests). */
        jouerBoucle(k) {
          const coups = BOUCLES.def.solution[k] || [];
          for (const coup of coups) {
            const res = puzzleResolveAction(coup);
            if (res.error) return res.error;
            if (res.action) {
              const r = appliquerActionNoyau(res.action);
              if (!r) return "refusé";
              if (res.nouveau && r.gardienId) PUZZLE.charsByKey[res.nouveau] = r.gardienId;
              if (res.nouvelleIle && r.ileId != null) PUZZLE.islandsByKey[res.nouvelleIle] = r.ileId;
            }
            tutoRender();
          }
          return "ok";
        },
        verifier: () => BOUCLES_SANCTUAIRES.map(bouclesVerifierUn),
        verifierDef: (def, opts) => bouclesVerifierUn(def, opts)
      };
