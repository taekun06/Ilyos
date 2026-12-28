      /* =====================================================================
         CERVEAU EXPERT V2 — évaluateur, candidats, recherche de plan de tour.

         Ce que change ce fragment. L'Expert Legacy calculait séparément son
         meilleur MOVE, son meilleur PUSH et sa meilleure MAGIE, puis comparait
         trois utilités produites par trois fonctions d'échelles différentes
         sous un seuil unique. Il répondait donc à « quelle action semble la
         meilleure maintenant ? ».

         Expert V2 répond à « quel état je veux obtenir à la fin de mon tour, et
         quelle séquence m'y conduit ? ». Une seule échelle : l'état résultant,
         noté par evaluateStrategicState. Les actions ne sont plus comparées
         entre elles, ce sont les POSITIONS qui le sont.

         Trois principes de construction, à tenir dans la durée :

         1. PEU DE CONCEPTS, RÉUTILISABLES. Score, proximité, sécurité,
            ressources, connectivité, contrôle. Pas de catalogue de situations
            particulières : un moteur de décision, pas une liste de réponses.

         2. AUCUNE HEURISTIQUE TAILLÉE POUR UN PUZZLE. Les échecs du banc
            d'essai désignent des capacités générales manquantes — comparer
            agir et s'arrêter, comprendre la magie comme une transformation du
            graphe, choisir le moment de poser, tenir compte d'une couronne à
            venir. Ce sont ces capacités qui sont implémentées ici.

         3. LES POIDS VIVENT AU MÊME ENDROIT (PLAN_POIDS). Le défaut structurel
            de l'Expert Legacy était d'avoir des coefficients dispersés dans
            chaque sous-système, donc incomparables entre eux.
         ===================================================================== */

      /* BARÈME. Hiérarchie voulue : gagner ou empêcher de perdre, puis la
         POSITION des couronnes, puis ce que les gardiens permettent vraiment,
         et le terrain en dernier comme support et non comme objectif.

         Les bonus forfaitaires ont disparu : porter une couronne, exister en
         tant que gardien, conserver une carte ne valent plus rien en soi. */
      /* BARÈME V1.

         Hiérarchie voulue : position des deux couronnes, double pression,
         relais, gardiens réellement utiles, défense ou attaque décisive,
         terrain en dernier, réserve contextuelle.

         Le principe qui change tout : une couronne est un OBJET COMMUN jugé par
         sa position, pas par qui la porte ; et un gardien vaut ce qu'il fait,
         pas d'exister. Les bonus forfaitaires ont donc quasiment disparu. */
      const PLAN_POIDS = {
        /* AJUSTÉ PAR RÉGRESSION (12/2026). 2 178 parties entre Experts aux
           barèmes tirés au hasard (scripts/collecte-evaluation.js) : quels
           termes, en fin de tour, annoncent le vainqueur ? Un point et une
           validation prête étaient très sous-cotés (×2,5 et ×4 à 5,5), la
           présence des gardiens, leur utilité et la mobilité très sur-cotées.
           On a fait la MOITIÉ du chemin (racine du multiplicateur) : 53
           victoires, 22 défaites, 5 nuls contre l'ancien barème sur 80
           parties, couronnes 121 contre 53 ; le chemin entier gagne moins
           (48-30-2). Les mesures plus anciennes citées ci-dessous comparent
           des valeurs d'avant cet ajustement. */
        victoire: 1e6,
        pointValide: 6300,

        /* Position physique d'une couronne, par distance au village. Non
           linéaire à dessein : deux cases valent bien plus que le double de
           quatre. C'est ce que la proximité linéaire d'avant ne savait pas
           dire. */
        couronneParDistance: [2600, 2100, 1700, 1150, 700, 400, 200],
        /* Au-delà de six cases, la table tombait à ZÉRO : une couronne au
           milieu du plateau ne valait rien pour personne, et la rapprocher
           de mon village — donc l'éloigner du sien — ne rapportait rien. Or
           c'est doublement productif, même sans gardien pour la porter : un
           gardien à venir la ramassera. Un dégradé faible prolonge donc la
           table jusqu'au bord du plateau. */
        couronneLointaine: [130, 80, 50, 30, 15],
        /* Une couronne qu'aucune route terrestre ne relie au village n'est pas
           perdue : une pose ou une rotation peut l'y rattacher, un gardien
           invoqué sur place peut la reprendre. Elle vaut la moitié d'une
           couronne à la même distance à vol d'oiseau, plus deux cases. */
        couronneIsoleeFacteur: 0.5,
        /* Départage de fin de partie (voir l'évaluateur) : valeur d'une avance
           de `departageEcartMax` cases au départage, selon les poses restantes
           avant la fin, des deux camps (0, 1, 2…). 0 = ignoré.
           Self-play 12/2026 (réglages du Worker des deux côtés, 160 parties) :
           81 victoires, 70 défaites, 9 nuls (53 %) ; 4000 fait moins bien
           (18-21-1 sur 40), 1000 ne se voit pas (20-18-2). Gain faible, gardé
           parce que le CPU doit connaître la règle de départage. */
        departageFin: 2500,
        departageProximite: [1, 1, 0.85, 0.7, 0.55, 0.4, 0.28, 0.18, 0.1],
        departageEcartMax: 3,
        // Voir « QUI JOUE ENSUITE » dans l'évaluateur (0 = ancien calcul).
        traitPerspective: 1,
        /* Force de poussée maximale prise en compte pour juger un gardien
           éjectable (plannerVideAPortee). 1 = seul le vide juste derrière.
           Quatre PUSH poussent de quatre cases : le plafond à 2 datait d'avant
           la règle « force prêtée seulement si les cartes sont en réserve ».
           Sur 4 défaites humaines (51 décisions rejouées), 2 → 4 fait passer
           les porteurs laissés éjectables de 10 à 5, au même coût de calcul. */
        pousseeLongue: 4,
        // Gravité d'une expulsion selon la force requise (1, 2, 3+).
        graviteParForce: [1, 0.75, 0.6],
        /* COÛT DU TRAJET (Taekun, 25/11) : tuer un gardien coûte aussi les
           déplacements pour venir pousser, pas seulement la force. Facteur de
           gravité selon les déplacements nécessaires (0, 1, 2, 3, 4+) ; un
           pousseur déjà en place ou apparu sur une île garde 1. [] = ancien
           calcul. */
        graviteParTrajet: [1, 1, 0.9, 0.8, 0.7],
        /* VALEUR CONTRE COÛT : un gardien éjectable coûte gardienExpose,
           multiplié par (1 + exposeRole × rôle). Rôle : 1 s'il tient une case
           d'un village adverse, 0,5 s'il garde une couronne au sol ou relaie
           un porteur. Un gardien précieux et facile à tuer se protège en
           priorité ; un gardien inutile compte peu. 0 = ancien calcul. */
        exposeRole: 1,
        /* PLACE D'INTERVENTION (Taekun, 25/11) : pouvoir encore poser une île
           à 2 cases ou moins d'un village adverse, pour y faire apparaître un
           gardien quand un porteur vient valider. Valeur par village, selon
           le nombre de poses légales (0, 1, 2, 3+), pondérée par la menace
           sur ce village ; le miroir compte contre moi. 0 = ignorée. */
        placeIntervention: 580,
        placeInterventionTable: [0, 0.6, 0.85, 1],
        /* Poussée longue prêtée à l'adversaire selon sa PIOCHE probable
           (plannerGraviteExpulsion). 0 = réserve seule, 1 = gardiens non
           porteurs, 2 = porteurs compris. Mesure REPRODUCTIBLE (départs
           canoniques), 80 parties contre 0 : mode 1 28-44-8, soit 40 % —
           nuisible en IA contre IA. Les séries bruitées d'avant (24-13 puis
           18-19) l'avaient masqué. Cette mesure précédait le comptage des
           cartes (probabilité alors tirée d'un paquet neuf) et la correction du
           pousseur collé ; l'IA adverse n'exploite presque jamais ces poussées,
           un humain si. Contre des humains (4 défaites du 29/09), c'est la
           cause des 4 dernières pertes invisibles : activé, porteurs compris. */
        piochePush: 2,
        /* Pousseur apparu par une pose adverse (plannerGraviteExpulsion) :
           0 = ignoré, 1 = gardiens non porteurs, 2 = porteurs compris.
           Mesure reproductible, 80 parties contre 0 : mode 2 42-33-5
           (55,6 % ± 5,6), gardiens perdus avant le tour 20 : 405 contre 461,
           couronnes 160 contre 141. Nom distinct d'`apparitionPoussee` (bonus
           de case d'apparition, plus bas) : sous ce nom, la clé était écrasée
           par la seconde et les premières mesures réglaient l'autre poids. */
        menacePoseAdverse: 2,
        /* …et le pousseur apparu qui MARCHE jusqu'à un poste en terre libre :
           l'île est posée contre le bord, le gardien y apparaît, se déplace,
           pousse. 4 défaites humaines du 29/09 : 8 porteurs sur 32 gardiens
           perdus ainsi, l'humain n'ayant parfois aucun gardien en jeu.
           0 = ignoré (ancien calcul), 1 = compté. */
        apparitionMarche: 1,
        /* Un de mes gardiens collé derrière un autre forme un bloc poussable,
           pas un rempart (plannerPosteDerriereBloc). 0 = ancien calcul.
           Juste selon la règle, mais mesuré contre 0 (80 parties
           reproductibles) : 33-39-8 (46 %), pertes 418 contre 424 — mesure
           faite quand le mode 0 perdait aussi le pousseur COLLÉ (corrigé). Une
           défaite humaine du 29/09 : trois gardiens alignés éjectés d'une seule
           poussée, invisible au mode 0. Activé. */
        posteDerriereBloc: 1,

        /* Mise en place du mode personnalisé (plannerDraftIle / Gardien).
           draftExpert : 0 = logique historique, pour la comparer. */
        draftExpert: 1,
        draftIles: 1,
        draftGardiens: 1,
        draftAcces: 600,
        draftVulnerabilite: 900,
        draftRoute: 300,
        // Surcoût d'une case de vide sur la route estimée (une pose à faire).
        draftCoutVide: 3,
        // Menace d'une pose adverse qui fait apparaître un pousseur sur le vide.
        draftMenacePose: 0.8,

        /* Case d'apparition d'une pose (plannerNoteApparition).
           apparitionTactique : 0 = ancien départage, pour comparer. */
        apparitionTactique: 1,

        /* Dépôt libre de couronne (0 = ancien générateur, pour comparer) et
           péril d'une couronne au sol (plannerPerilCouronneSol). */
        // Budgets en nombre d'états, le temps n'étant qu'une sécurité (PLAN_SECURITE).
        rechercheDeterministe: 1,
        // Rotations de MAGIE examinées par génération (voir plannerCandidatsMagic).
        magieRotationsMax: 36,
        depotLibre: 1,
        // Place réservée à la pose au contact qui ramène la couronne vers mon village.
        poseRetourVillage: 1,
        // Pose qui reçoit une couronne poussée au-dessus du vide (plannerIntentionsPose).
        poseReception: 1,
        // Combinaison dépôt + poussée + pose + ramassage en un coup (plannerCandidatsLancer).
        lancerCouronne: 1,
        // Vol de la couronne d'un porteur adverse adjacent (gratuit), et son danger.
        volCouronne: 1,
        // Faisceau trié avec le meilleur ramassage/vol gratuit immédiat de chaque nœud.
        fermetureGratuite: 1,
        /* Même tri avec la meilleure ÉJECTION d'un gardien adverse jouable
           aussitôt (carte POUSSER). Partie du 30/09, tour 10 : « aller en
           (1,1) » était élagué avant « pousser le porteur dans le vide »
           (−4 941 joué, +530 trouvé avec un faisceau de 80). */
        fermeturePoussee: 1,
        // Postes de poussée longue (bloc éjecté plus loin) parmi les intentions.
        pousseeLongueCandidate: 1,
        // Riposte rejouée avec une MAGIE adverse, pondérée par sa probabilité.
        magieAdverseProbable: 1,
        /* …et avec un POUSSER de plus que la main plausible, quand cette main
           a au moins `pousseeAdverseSeuil` de chances (plannerEvaluerRobustesse). */
        pousseeAdverseProbable: 1,
        pousseeAdverseSeuil: 0.25,
        /* Faisceau trié aussi sur le potentiel (sans menaces de fin de tour),
           plannerNotePotentiel. Mesuré sur la position jaune du 29/09 : 1 016
           après réplique au lieu de 4 222 — le faisceau se remplit de passages
           imprudents. Coupé ; gardé pour mesurer. */
        triPotentiel: 0,
        // Places de riposte réservées aux meilleurs plans d'autres idées.
        riposteAutresIdees: 2,
        // La riposte jouée remplace l'estimation du péril d'une couronne au sol.
        riposteRemplacePeril: 1,
        riposteRemplaceExpose: 0,
        // Part de la suite jugée après une seconde réplique adverse (0 = jamais jouée).
        suiteRiposte: 0,
        // Part de la réplique préférée par l'adversaire, face à la pire pour moi.
        riposteRationnelle: 0,
        /* Caches du planner, en masque (voir plannerCacheActif). 0 les
           contourne tous : calcul lent mais sans mémoire, qui sert de
           référence pour vérifier qu'un cache ne change aucun résultat. */
        cachesPlanner: 15,
        // Multiplie les plafonds de temps de sécurité (analyse hors partie).
        securiteFacteur: 1,
        /* Course des couronnes : points par case d'écart (lui − moi), bornée.
           Self-play 20 parties (04/10) : 60 contre 0, 57,5 % ± 11, couronnes
           12 contre 10 ; avec la poussée adverse probable et le blocage subi,
           contre la version du 03/10 : 40 parties, 60 % ± 7,7 (15-7-18),
           couronnes 26 contre 13, pertes de gardiens égales. */
        courseParCase: 66,
        courseHorizon: 16,
        perilCouronneSol: 0.8,
        perilParPose: 0.5,
        apparitionObjectif: 200,
        apparitionAcces: 400,
        apparitionVulnerabilite: 900,
        apparitionPousseeCouronne: 150,
        apparitionPoussee: 250,
        apparitionMobilite: 60,
        // Proximité de la couronne pour le choix d'une case de gardien.
        draftAccesGardien: 1200,
        // Draft au contact des gardiens et îles adverses (style Combat). 0 = ignoré.
        draftContact: 0,
        // Intention et pré-classement des poussées de couronne vers mon village.
        pousseeCouronne: 1,
        couronnePortee: 75,
        /* Porteur sur une case de validation libre : le point tombera au
           début de son prochain tour. Voir l'évaluateur. */
        validationPrete: 2000,
        // Le même porteur chez l'adversaire : son point tombe avant que je rejoue.
        validationPreteAdverse: 2350,
        /* Une couronne encore en attente entrera au sanctuaire au prochain
           tour : elle vaut déjà sa position future, à moitié prix. */
        couronneEnAttenteFacteur: 0.5,

        /* Double pression : on prend le MEILLEUR bonus applicable, jamais la
           somme. Deux couronnes à deux cases (1700+1700+1200) passent devant
           une seule dans la zone (2600) et devant un point non terminal
           (4000) — c'est voulu. */
        doubleDeuxCases: 1200,
        doubleZoneEtDeux: 1000,
        doubleTroisCases: 650,

        // Relais : environ 300 par action réellement économisée.
        relaisParAction: 180,
        relaisMaxParCouronne: 590,
        // Passe par une case commune : part du gain comptée (voir le relais).
        relaisADistance: 0.5,

        /* Exposition du porteur, jugée par la position où la couronne
           RESTERAIT. Les règles la font tomber sur la dernière case valide. */
        exposeCouronneSure: 320,
        exposeCouronneContestee: 725,
        exposeCouronneFavorableAdverse: 1290,
        exposeCatastrophe: 1935,
        /* Porteur éjectable : c'est l'ADVERSAIRE qui joue, et son pousseur finit
           collé à la couronne tombée — il la ramasse dans la foulée. Le cas
           « sûr » (couronne à une case de mon village, ou sur ma case de
           validation) ne vaut donc plus : 900 si elle tombe à une case de mon
           village, 2 400 sinon, plus le gardien porteur perdu. Sur 4 défaites humaines, 17 décisions
           rejouées sur 51 laissaient un porteur éjectable, vu mais sous-coté
           (400 points). 0 = ancien calcul. */
        porteurExposeRiposte: 1,

        // Gardien : présence faible, utilité positionnelle décisive.
        gardien: 125,
        // Valeur du 1er, 2e… gardien ; au-delà de la table, `gardien`.
        gardienMarginal: [570, 380, 250, 190, 160],
        // Poids d'un gardien adverse en jeu, relatif à l'un des miens (style Combat : plus).
        gardienAdverse: 2,
        gardienExpose: 425,
        /* Gardien adverse que JE peux éjecter (style Combat, styles-cpu.js).
           0 = ignoré. */
        cibleAdverse: 0,
        utiliteGardienMax: 1800,
        utiliteRamassage: 170,
        utiliteRelais: 230,
        utiliteDefense: 800,
        utiliteInterception: 345,
        utiliteMenace: 260,
        utiliteMenaceMultiple: 520,
        blocageValidation: 530,
        // Gardien adverse sur une case de mes villages : miroir du blocage (0 = ignoré).
        blocageSubi: 1,
        /* Validation prête escomptée des parades blocage et pivot
           (plannerRisquesValidation). MESURÉ NUISIBLE : self-play 20 parties,
           avec blocageSubi, 30 % ± 10 (1-9-10, couronnes 3 contre 14) ;
           blocageSubi seul 45 % ± 11. La riposte JOUE déjà le blocage et le
           pivot adverses : l'escompte comptait deux fois le même danger (même
           leçon que riposteRemplacePeril). Coupé ; gardé pour mesurer. */
        validationRisques: 0,
        // Un second gardien dans le même village : réserve contre l'expulsion.
        blocageRedondance: 0.25,

        /* Urgence à deux points. Grands nombres, mais jamais terminaux : une
           menace n'est pas une défaite. */
        urgenceDefaitePresqueForcee: 14000,
        urgenceDefaiteForte: 8500,
        urgenceVictoirePresquePrete: 10600,
        urgenceVictoireForte: 5650,

        /* TERRAIN FONCTIONNEL. Les anciens critères — route abstraite,
             contrôle de surface, bordure de vide — sont abandonnés : ils ne
             décrivaient pas la stratégie réelle du jeu. Une bordure de vide
             n'est ni bonne ni mauvaise en soi, tout dépend de qui peut y être
             poussé.

             Ce terme ne mesure que des conséquences concrètes : mes gardiens
             atteignent-ils mieux les couronnes, et bougent-ils plus librement
             que les siens. Il reste secondaire quand la pose fait apparaître un
             gardien — l'utilité de ce gardien domine — mais devient le critère
             principal quand le plafond de gardiens est atteint, et c'est lui
             qui empêche alors le retour des égalités massives entre poses. */
        terrainFonctionnel: 270,
        accesCouronne: 750,

        /* RÉSERVE : ce que vaut une carte gardée pour les tours suivants,
           UNIQUEMENT si elle survit au plafond de 5 par type (voir
           plannerRessourcesConservables). Longtemps fixée à 7, donc nulle :
           l'Expert dépensait tout à chaque tour. Dix parties jouées contre lui
           (22/12) l'ont perdu 10-0 : il finissait ses tours avec 0,2 MOVE en
           réserve contre 4,5 en face, et ne pouvait plus répondre à un gros
           tour. Self-play classique : 300 contre 7 67-11-2, 450 contre 300
           50-22-8, 700 contre 450 55-21-4, 700 contre 7 72-6-2 (couronnes
           129-13) ; 1000 contre 450 23-16-1, plus d'écart. Faire décroître la
           valeur en fin de partie n'apporte rien (25-28-7). */
        carteConservee: 700,
        /* Valeur relative de la 1re, 2e… 5e carte gardée d'un même type : la
           première sert presque à coup sûr, la cinquième rarement.
           Vide = toutes pareilles. */
        carteConserveeRang: [1.3, 1.15, 1, 0.85, 0.7],
        /* RIPOSTE PAYANTE. Part de carteConservee créditée pour chaque carte
           que l'adversaire dépense dans sa riposte : une menace qui lui vide la
           main n'est pas gratuite. 0 = la riposte ne coûte rien, comme avant.
           Avec carteConserveeRang et gardienAdverse 2, contre les trois
           réglages d'avant (0, vide, 1) : 47-29-4 en classique. */
        riposteCout: 0.5,
        potentielReserveMax: 400,
        formeConsommee: 90,

        // Passer son tour n'est presque plus pénalisé : ce peut être un bon
        // choix. On garde un départage négligeable contre la passivité pure.
        tempoPerdu: 20,
        /* Part de « ma suite après la riposte » ajoutée à la note d'un
           finaliste (plannerSuiteApresRiposte). 0 = horizon d'avant. */
        suiteApresRiposte: 0,
        /* Lancer de couronne élargi (plannerCandidatsLancer) : couronne déjà
           au sol, receveur déjà sur place, île posée au vide sans gardien à
           créer. 0 = seulement le lancer du porteur vers un gardien apparu. */
        lancerElargi: 0,
        /* Amener une couronne sur une île puis la pivoter vers mon village,
           en un seul coup proposé (plannerCandidatsTransport). 0 = ignoré. */
        transportMagie: 0
      };

      /** Proximité décroissante et bornée, tirée d'une distance de déplacement
       *  réelle. Une distance inatteignable (repli 30+ de
       *  aiLandDistanceToTargets) vaut zéro : aucune valeur ne doit venir d'un
       *  objectif qu'aucune route ne relie. */
      function plannerProximite(distance) {
        if (!Number.isFinite(distance) || distance >= 30) return 0;
        return 1 / (1 + distance * 0.5);
      }

      /* En 4 joueurs (2 contre 2), le planner reste à un adversaire : celui
         qui joue juste après — c'est lui qui répond au tour, et avec l'ordre
         J1, J2, J3, J4 il appartient toujours à l'autre équipe. */
      function plannerAdversaire(playerId) {
        const n = state.players.length;
        if (n > 2) return state.players[(playerId + 1) % n] || null;
        return state.players.find(p => p.id !== playerId) || null;
      }

      function plannerGardiensDe(playerId) {
        return state.characters.filter(ch => ch.player === playerId);
      }

      /** Distance de déplacement du gardien le plus proche d'un jeu de cases.
       *
       *  Même résultat qu'un aiLandDistanceToTargets par gardien, mais lu dans
       *  un CHAMP propagé une seule fois depuis les cibles (graphe non orienté,
       *  coûts symétriques). Ce champ ne dépend que du terrain : il est gardé
       *  en cache d'un nœud de recherche à l'autre, et seule une pose ou une
       *  rotation l'invalide. Mesuré en fin de partie : ces Dijkstra par
       *  gardien faisaient les deux tiers du coût de l'évaluateur. */
      /* PLAN_POIDS.cachesPlanner : masque des caches actifs — 1 champs de
         distance, 2 portées adverses, 4 analyse du terrain, 8 pose impossible.
         0 les coupe tous (référence sans mémoire pour vérifier un cache). */
      function plannerCacheActif(bit) {
        const masque = PLAN_POIDS.cachesPlanner;
        return masque === undefined || masque === true || (Number(masque) & bit) !== 0;
      }
      const PLAN_CACHE_CHAMPS_MAX = 256;
      const plannerCacheChamps = new Map();

      function plannerDistanceEquipe(playerId, cibles) {
        const gardiens = plannerGardiensDe(playerId);
        if (!gardiens.length || !cibles.length) return Infinity;
        const valides = cibles.filter(([r, c]) => inside(r, c) && isLand(r, c));
        if (!valides.length) return 99;
        const cle = plannerEmpreinteTerrain() + ':'
          + valides.map(([r, c]) => r * GRID + c).sort((a, b) => a - b).join(',');
        let champ = plannerCacheActif(1) ? plannerCacheChamps.get(cle) : null;
        if (!champ) {
          champ = plannerChampDistance(valides);
          if (plannerCacheChamps.size >= PLAN_CACHE_CHAMPS_MAX) {
            plannerCacheChamps.delete(plannerCacheChamps.keys().next().value);
          }
          plannerCacheChamps.set(cle, champ);
        }
        let meilleure = Infinity;
        for (const g of gardiens) {
          let d = champ.get(key(g.r, g.c));
          if (d === undefined) {
            // Mêmes replis qu'aiLandDistanceToTargets : hors terre, ou injoignable.
            d = !inside(g.r, g.c) || !isLand(g.r, g.c) ? 99
              : 30 + Math.min(...valides.map(([r, c]) => Math.abs(g.r - r) + Math.abs(g.c - c)));
          }
          if (d < meilleure) meilleure = d;
        }
        return meilleure;
      }

      /** Ce que le joueur peut JOUER maintenant : main et réserve confondues.
       *  Sert à savoir ce qui est faisable ce tour-ci — jamais à estimer ce
       *  qu'il aura ensuite. */
      function plannerRessources(playerId) {
        const joueur = state.players[playerId];
        return {
          MOVE: availableActionCount("MOVE", joueur),
          PUSH: availableActionCount("PUSH", joueur),
          MAGIC: availableActionCount("MAGIC", joueur)
        };
      }

      function plannerTotalRessources(playerId) {
        const r = plannerRessources(playerId);
        return r.MOVE + r.PUSH + r.MAGIC;
      }

      /** Ce que le joueur CONSERVERA après la fin du tour : plafonné à 5 par
       *  type, projeté par le noyau de règle lui-même. Seules ces cartes-là
       *  ont une valeur pour la suite. */
      function plannerRessourcesConservables(playerId) {
        return projeterReserveFinDeTour(state.players[playerId]);
      }

      function plannerTotalConservable(playerId) {
        const r = plannerRessourcesConservables(playerId);
        return r.MOVE + r.PUSH + r.MAGIC;
      }

      /** Coût d'opportunité des formes déjà consommées. Nul quand le stock est
       *  illimité — shapeLimitPerOwner() fait autorité, 0 signifiant illimité. */
      function plannerCoutFormes(playerId) {
        if (!shapeLimitPerOwner()) return 0;
        let cout = 0;
        Object.keys(SHAPES).forEach(forme => {
          const utilisees = state.islands.filter(i =>
            i.owner === playerId && i.shapeKey === forme && !i.fromSetup).length;
          if (utilisees > 0) cout += PLAN_POIDS.formeConsommee * (utilisees / limiteDeForme(forme));
        });
        return cout;
      }


      /* ---------------------------------------------------------------------
         MENACE D'EXPULSION À COURTE PORTÉE

         aiPushOffRisk ne voit qu'un adversaire DÉJÀ adjacent. Or une poussée se
         prépare : l'adversaire se déplace, puis pousse. Une case peut donc être
         parfaitement sûre à l'instant t et parfaitement perdante au tour
         suivant, ce qu'aucune évaluation purement locale ne peut distinguer.

         Cette fonction généralise la notion : existe-t-il un gardien adverse
         capable, dans le budget qu'on lui suppose, d'atteindre une case d'où il
         expulserait la victime hors du plateau ?

         Un seul concept, deux usages — l'évaluateur s'en sert pour noter la
         sécurité d'un porteur, le générateur de déplacements pour proposer des
         replis. Sans cela, une retraite salvatrice ne serait même pas produite
         comme candidate, et l'anticipation adverse n'aurait rien à départager.

         Le budget prêté à l'adversaire mélange sa RÉSERVE (connue avec
         certitude) et la main plausible tirée de la composition publique du
         paquet — jamais ses vraies cartes futures. */
      /** Budget de déplacement et de poussée prêté à l'adversaire : sa réserve,
       *  connue avec certitude, plus la main plausible. */
      function plannerBudgetAdverse(playerId) {
        const adverse = plannerAdversaire(playerId);
        const reserve = (adverse && state.players[adverse.id] && state.players[adverse.id].stash) || {};
        return {
          move: (reserve.MOVE || 0) + plannerMainAdverse(playerId).MOVE,
          push: (reserve.PUSH || 0) + plannerMainAdverse(playerId).PUSH
        };
      }

      /** Cases atteignables par CHAQUE gardien adverse, calculées une fois.
       *
       *  C'est le remède à une explosion de coût mesurée en intégration
       *  continue : plannerMenaceExpulsion interrogeait shortestMovementPath
       *  pour chaque direction, chaque ennemi et CHAQUE case candidate, soit
       *  des milliers de recherches de chemin par génération de candidats. Une
       *  partie complète se figeait sur une machine plus lente que le poste de
       *  développement.
       *
       *  movementRange rend l'ensemble des cases joignables en une seule
       *  recherche par gardien. La menace se réduit alors à une consultation
       *  d'ensemble, et le coût passe de « milliers » à « un par adversaire ». */
      /* Portées adverses : où l'adversaire pourrait aller. Un Dijkstra par
         gardien adverse — et l'adversaire NE BOUGE PAS pendant mon tour.

         Ce calcul était refait à chaque nœud de la recherche : avec six
         gardiens adverses et une centaine de nœuds, plusieurs centaines de
         recherches pour le même résultat. L'anticipation de la riposte y
         passait 46 SECONDES.

         Il ne dépend que du terrain, de la position des gardiens adverses et
         du budget supposé : la clé est faite de ces trois éléments, si bien
         qu'une pose ou une rotation l'invalide, mais rien d'autre. */
      const PLAN_CACHE_PORTEES_MAX = 64;
      const plannerCachePortees = new Map();

      function plannerPorteesAdverses(playerId, budgetMove) {
        const memo = plannerMemoActif();
        if (memo) {
          const cleMemo = "portees:" + playerId + ":" + budgetMove;
          let v = memo.get(cleMemo);
          if (v === undefined) { v = plannerPorteesAdversesCalcul(playerId, budgetMove); memo.set(cleMemo, v); }
          return v;
        }
        return plannerPorteesAdversesCalcul(playerId, budgetMove);
      }
      function plannerPorteesAdversesCalcul(playerId, budgetMove) {
        const adverse = plannerAdversaire(playerId);
        if (!adverse) return [];
        const ennemis = plannerGardiensDe(adverse.id);
        /* La clé retient TOUTE l'occupation, pas seulement les gardiens
           adverses : mes propres gardiens bloquent aussi leurs déplacements.
           Sans cela, une case que je viens de libérer restait « occupée » dans
           le cache, et la menace qui en venait devenait invisible — A8, où le
           porteur fuit vers une case tout aussi expulsable, échouait pour
           cette seule raison. */
        /* …et le CAMP dont on mesure les portées, ainsi que le propriétaire de
           chaque gardien. Sans eux, « jusqu'où vont ses gardiens » (vu de moi)
           et « jusqu'où vont les miens » (vu de lui, pendant la riposte)
           partageaient la même clé sur une même position : le premier calculé
           servait les deux. Le résultat dépendait donc de l'ordre des calculs
           et de ce qui restait en cache — une même position, rejouée dans une
           autre page, ne donnait plus la même riposte (2 785 contre 788). */
        const cle = plannerEmpreinteTerrain() + ':' + adverse.id + ':' + budgetMove + ':'
          + (state.characters || []).map(c => c.player + '@' + c.r + ',' + c.c).sort().join('|');
        let portees = plannerCacheActif(2) ? plannerCachePortees.get(cle) : null;
        if (!portees) {
          portees = [plannerPorteeReunie(ennemis, budgetMove)];
          if (plannerCachePortees.size >= PLAN_CACHE_PORTEES_MAX) {
            plannerCachePortees.delete(plannerCachePortees.keys().next().value);
          }
          plannerCachePortees.set(cle, portees);
        }
        return portees;
      }

      /* Les portées ne servent qu'à savoir si UN gardien adverse peut
         rejoindre une case. La réunion des portées individuelles se calcule en
         une seule propagation partie de tous les gardiens à la fois : les
         obstacles (tous les gardiens) sont les mêmes pour chacun, un chemin
         valable pour l'un l'est donc dans la propagation commune. Six
         recherches par nœud deviennent une. */
      function plannerPorteeReunie(ennemis, budgetMove) {
        const resultat = new Set();
        const distances = new Map();
        // Coût de marche de chaque case atteinte (plannerTrajetExpulsion).
        resultat.couts = distances;
        if (!ennemis.length) return resultat;
        const occupees = new Set(state.characters.map(ch => key(ch.r, ch.c)));
        const files = [[]];
        for (const e of ennemis) {
          distances.set(key(e.r, e.c), 0);
          files[0].push({ r: e.r, c: e.c, cout: 0 });
        }
        for (let niveau = 0; niveau < files.length; niveau++) {
          const file = files[niveau];
          if (!file) continue;
          for (let i = 0; i < file.length; i++) {
            const actuel = file[i];
            if (actuel.cout !== distances.get(key(actuel.r, actuel.c))) continue;
            for (const arete of movementEdges(actuel.r, actuel.c)) {
              if (!isLand(arete.r, arete.c)) continue;
              const k = key(arete.r, arete.c);
              if (occupees.has(k)) continue;
              const cout = actuel.cout + arete.cost;
              if (cout > budgetMove) continue;
              if (cout >= (distances.get(k) ?? Infinity)) continue;
              distances.set(k, cout);
              resultat.add(k);
              (files[cout] ||= []).push({ r: arete.r, c: arete.c, cout });
            }
          }
        }
        return resultat;
      }

      /* Une poussée de force N déplace TOUTE la ligne contiguë de N cases
         (règle V67) : un gardien tombe dès que le vide est à portée de la
         force disponible, pas seulement quand il est juste derrière lui.
         L'ancien test — « la case derrière la victime est-elle du vide ? » —
         ignorait donc tout gardien posté à deux ou trois cases du bord, qu'un
         adversaire muni de deux ou trois poussées éjecte pourtant d'un coup.
         C'est ce qui laissait l'IA garer ses gardiens là où on les éjecte.

         On suit la ligne derrière la victime : des pièces collées à elle
         forment un bloc qui avance avec elle ; une pièce séparée par une case
         libre arrête le bloc (voir resoudrePousseeBloc). Une couronne au sol
         dans la ligne est traitée comme un arrêt — elle survole le vide au
         lieu d'y tomber, cas trop rare pour être modélisé ici. */
      /** Force de poussée qui fait tomber la victime dans cette direction, ou
       *  0 si aucune force disponible n'y suffit. */
      function plannerVideAPortee(r, c, dr, dc, force) {
        const portee = Math.min(force, Math.max(1, PLAN_POIDS.pousseeLongue || 1));
        let contigu = true;
        for (let pas = 1; pas <= portee; pas++) {
          const vr = r + dr * pas, vc = c + dc * pas;
          if (!inside(vr, vc) || !isLand(vr, vc)) return pas;
          const occupe = characterAt(vr, vc) || looseArtifactAt(vr, vc);
          if (occupe) {
            if (!contigu || !characterAt(vr, vc)) return 0;
          } else {
            contigu = false;
          }
        }
        return 0;
      }

      function plannerMenaceExpulsion(playerId, r, c, budget) {
        return plannerForceExpulsion(playerId, r, c, budget) > 0;
      }

      /* GRAVITÉ d'une menace d'expulsion : 1 pour une simple poussée, moins
         quand il faut en dépenser plusieurs. Une case qui exige deux ou trois
         cartes PUSH coûte bien plus cher à l'adversaire qu'une case au bord
         du vide — sans cette gradation, dès que la réserve adverse permettait
         une poussée longue, toutes les cases d'une petite île se valaient et
         l'IA ne cherchait plus le refuge le moins exposé.

         Gradation DOUCE, mesurée : [1 ; 0,5 ; 0,35] rendait l'IA imprudente
         (4 victoires, 15 défaites contre aucune gradation), [1 ; 0,75 ; 0,6]
         la renforce (16 victoires, 7 défaites). */
      function plannerGraviteExpulsion(playerId, r, c, pourGardien = false) {
        const table = PLAN_POIDS.graviteParForce || [1];
        const force = plannerForceExpulsion(playerId, r, c);
        if (force) {
          const trajets = PLAN_POIDS.graviteParTrajet || [];
          const facteur = trajets.length
            ? trajets[Math.min(plannerDernierTrajetExpulsion, trajets.length - 1)] : 1;
          return table[Math.min(force, table.length) - 1] * facteur;
        }
        const adverse = plannerAdversaire(playerId);
        if (!adverse) return 0;
        const enReserve = (state.players[adverse.id] && state.players[adverse.id].stash || {}).PUSH || 0;
        const certaine = Math.max(1, enReserve);
        const longue = Math.max(1, PLAN_POIDS.pousseeLongue || 1);
        /* Gravité d'une poussée de force f, pondérée par la chance d'en avoir
           les cartes : certaine jusqu'à la réserve, puis la pioche (comptage).
           La force 1 passait pour certaine même sans aucune PUSH possible —
           vestige de la main fixe, qui en contenait toujours deux. */
        const gravitePour = f => table[Math.min(f, table.length) - 1]
          * (f <= enReserve ? 1 : plannerProbaPiocherPush(playerId, f - enReserve));
        const actif = mode => mode === 2 || (mode === 1 && pourGardien);
        let pire = 0;
        /* Poussée longue grâce à la PIOCHE. plannerForceExpulsion ne prête une
           force 2 que si l'adversaire tient déjà deux PUSH en réserve. Or avec
           une seule en réserve, sa main de cinq cartes en apporte une autre
           neuf fois sur dix. Mesuré sur une partie perdue par l'Expert : 11
           décisions sur 14 laissaient un gardien éjectable par une force 2,
           vu à gravité 0, et l'humain en a tué un presque à chaque tour. La
           menace entre donc, pondérée par la probabilité de la piocher.
           piochePush : 0 = ancien calcul, 1 = gardiens non porteurs seuls,
           2 = porteurs compris. */
        if (actif(PLAN_POIDS.piochePush || 0) && certaine < longue) {
          // push : sinon la main moyenne (souvent 1 PUSH) replafonnait la force.
          const forcePiochee = plannerForceExpulsion(playerId, r, c, { forceMax: longue, push: longue });
          if (forcePiochee > certaine) pire = gravitePour(forcePiochee);
        }
        /* Pousseur APPARU. Le poste de poussée est du vide : l'adversaire peut
           y poser une île, y faire apparaître un gardien et pousser dans le
           même tour. plannerForceExpulsion ne regarde que les gardiens déjà
           sur le plateau ; en self-play, 13 % des gardiens perdus l'étaient
           ainsi (scripts/analyser-pertes.js). La mise en place connaissait
           déjà cette menace (plannerVulnerabilitePotentielle), pas la partie.
           menacePoseAdverse : 0 = ignorée, 1 = gardiens non porteurs,
           2 = porteurs compris. */
        if (actif(PLAN_POIDS.menacePoseAdverse || 0) && poseCreeGardien(adverse.id)
          && !plannerPoseImpossibleEnCache(adverse.id)) {
          const marche = PLAN_POIDS.apparitionMarche ? plannerChampApparition() : null;
          const budgetMove = marche ? plannerBudgetAdverse(playerId).move : 0;
          for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const [pr, pc] = plannerPosteDerriereBloc(playerId, r, c, dr, dc);
            if (!inside(pr, pc)) continue;
            // Poste en terre : il faut qu'il soit libre et à portée de marche.
            if (isLand(pr, pc) && (!marche || characterAt(pr, pc)
              || !((marche.get(key(pr, pc)) || Infinity) <= budgetMove))) continue;
            const f = plannerVideAPortee(r, c, dr, dc, longue);
            if (f) pire = Math.max(pire, gravitePour(f) * PLAN_POIDS.draftMenacePose);
          }
        }
        return pire;
      }

      /* COMPTAGE DES CARTES. Chaque joueur a 8 MOVE, 4 PUSH, 1 MAGIC ; les
         cartes jouées vont à la défausse, remélangée quand la pioche est vide.
         La COMPOSITION de la pioche est donc publique (13 moins défausse,
         réserve et main) ; seul son ORDRE est caché, et on ne le lit jamais.
         Au début de son tour, le joueur pioche cinq cartes :
           - pioche ≥ 5 : cinq cartes tirées de la pioche ;
           - pioche < 5 : toutes ses cartes, SÛRES, puis le reste tiré de la
             défausse remélangée.
         D'où une main plausible (cartes sûres + espérance arrondie au plus
         fort reste) et la chance de piocher n PUSH (loi hypergéométrique).
         Paquet neuf : 3,1 / 1,5 / 0,4 donnent 3 MOVE, 2 PUSH, 0 MAGIC — l'ancienne
         main fixe. Un simple décompte, mis en cache par composition. */
      const PLAN_TYPES_CARTES = ["MOVE", "PUSH", "MAGIC"];
      const plannerPiocheCache = new Map();
      function plannerPiocheProchaine(joueurId) {
        const memo = plannerMemoActif();
        if (memo) {
          const cleMemo = "pioche:" + joueurId;
          let v = memo.get(cleMemo);
          if (v === undefined) { v = plannerPiocheProchaineCalcul(joueurId); memo.set(cleMemo, v); }
          return v;
        }
        return plannerPiocheProchaineCalcul(joueurId);
      }
      function plannerPiocheProchaineCalcul(joueurId) {
        const joueur = state.players[joueurId] || {};
        /* Cartes du marché (mode Rotation, rotation-paquet.js) : Élan,
           Bélier, Arcane valent 2 actions de leur type, Bond 1 Déplacer.
           Les ignorer faisait croire l'adversaire bien plus faible qu'il
           n'était (parties du 21/11 : ripostes prévues -5 400, constatées
           -11 400). `n` porte la VALEUR par type, `cartes` le nombre de
           cartes tirables, `nb` le nombre de cartes par type (pour les
           probabilités de tirage). */
        const compter = cartes => {
          const n = { MOVE: 0, PUSH: 0, MAGIC: 0, cartes: 0, nb: { MOVE: 0, PUSH: 0, MAGIC: 0 } };
          (cartes || []).forEach(c => {
            const def = PLAN_TYPES_CARTES.includes(c.action) ? null : PAQUET_CARTES[c.action];
            const type = def ? def.type : c.action;
            if (n[type] === undefined) return;
            // Une carte à pouvoir (Échange, Grappin…) ne vaut aucune action de base.
            if (def?.pouvoir) { n.cartes++; return; }
            n[type] += def ? def.valeur || 1 : 1;
            n.nb[type]++;
            n.cartes++;
          });
          return n;
        };
        const pioche = compter(joueur.deck), defausse = compter(joueur.discard);
        const taille = pioche.cartes;
        // Taille de la main : 5 en classique, de 5 à 8 en mode personnalisé.
        const MAIN = cartesPiocheesParTour();
        const cle = MAIN + ":" + PLAN_TYPES_CARTES.map(t => pioche[t] + "," + defausse[t] + "," + pioche.nb[t] + "," + defausse.nb[t]).join("|");
        const connu = plannerPiocheCache.get(cle);
        if (connu) return connu;

        const vide = { MOVE: 0, PUSH: 0, MAGIC: 0, cartes: 0, nb: { MOVE: 0, PUSH: 0, MAGIC: 0 } };
        const sures = taille >= MAIN ? vide : pioche;
        const tas = taille >= MAIN ? pioche : defausse;
        const tasTotal = tas.cartes;
        const tirees = Math.min(taille >= MAIN ? MAIN : MAIN - taille, tasTotal);

        // Main plausible : sûres + espérance du tirage (en valeur), arrondie au plus fort reste.
        const main = { MOVE: sures.MOVE, PUSH: sures.PUSH, MAGIC: sures.MAGIC };
        const esperance = PLAN_TYPES_CARTES.map(t => [t, tasTotal ? tirees * tas[t] / tasTotal : 0]);
        esperance.forEach(([t, e]) => { main[t] += Math.floor(e); });
        let reste = Math.round(esperance.reduce((s, [, e]) => s + e, 0))
          - esperance.reduce((s, [, e]) => s + Math.floor(e), 0);
        esperance.sort((a, b) => (b[1] % 1) - (a[1] % 1))
          .forEach(([t]) => { if (reste > 0) { main[t]++; reste--; } });

        // P(au moins n PUSH) = sûres + tirage hypergéométrique.
        const comb = (a, b) => {
          if (b < 0 || b > a) return 0;
          let v = 1;
          for (let i = 1; i <= b; i++) v = v * (a - b + i) / i;
          return v;
        };
        const auMoinsPush = [];
        for (let n = 0; n <= MAIN; n++) {
          let p = 0;
          for (let k = Math.max(0, n - sures.nb.PUSH); k <= Math.min(tas.nb.PUSH, tirees); k++) {
            p += comb(tas.nb.PUSH, k) * comb(tasTotal - tas.nb.PUSH, tirees - k) / comb(tasTotal, tirees);
          }
          auMoinsPush.push(n <= sures.nb.PUSH ? 1 : tasTotal ? p : 0);
        }
        // P(au moins une MAGIE) : sûre, ou au moins une tirée.
        const auMoinsMagie = sures.nb.MAGIC > 0 ? 1
          : tasTotal && tas.nb.MAGIC > 0 ? 1 - comb(tasTotal - tas.nb.MAGIC, tirees) / comb(tasTotal, tirees) : 0;
        const resultat = { main, auMoinsPush, auMoinsMagie };
        if (plannerPiocheCache.size > 256) plannerPiocheCache.clear();
        plannerPiocheCache.set(cle, resultat);
        return resultat;
      }

      /** Main plausible de l'adversaire de `playerId` : { MOVE, PUSH, MAGIC }. */
      function plannerMainAdverse(playerId) {
        const adverse = plannerAdversaire(playerId);
        return adverse ? plannerPiocheProchaine(adverse.id).main : { MOVE: 0, PUSH: 0, MAGIC: 0 };
      }

      /* Probabilité que l'adversaire de `playerId` pioche au moins `n` PUSH. */
      function plannerProbaPiocherPush(playerId, n) {
        if (n <= 0) return 1;
        const adverse = plannerAdversaire(playerId);
        if (!adverse) return 0;
        const auMoins = plannerPiocheProchaine(adverse.id).auMoinsPush;
        return auMoins[Math.min(n, auMoins.length - 1)] ?? 0;
      }

      /* Déplacements qu'il faut à un gardien APPARU pour atteindre chaque case
         de terre : il surgit sur une île posée contre un bord (1 déplacement
         pour monter sur la terre), puis marche. Ne dépend que du terrain, donc
         calculé une fois par forme de terrain. Occupation ignorée : c'est une
         portée, pas un chemin. */
      const plannerCacheApparition = new Map();
      function plannerChampApparition() {
        const cle = plannerEmpreinteTerrain();
        let champ = plannerCacheApparition.get(cle);
        if (champ) return champ;
        champ = new Map();
        let front = [];
        for (let r = 0; r < GRID; r++) {
          for (let c = 0; c < GRID; c++) {
            if (isLand(r, c) && orthogonalNeighbors(r, c).some(([vr, vc]) => !isLand(vr, vc))) {
              champ.set(key(r, c), 1);
              front.push([r, c]);
            }
          }
        }
        for (let d = 2; front.length && d <= 8; d++) {
          const suivant = [];
          for (const [r, c] of front) {
            for (const [vr, vc] of orthogonalNeighbors(r, c)) {
              if (!isLand(vr, vc) || champ.has(key(vr, vc))) continue;
              champ.set(key(vr, vc), d);
              suivant.push([vr, vc]);
            }
          }
          front = suivant;
        }
        if (plannerCacheApparition.size >= 64) plannerCacheApparition.clear();
        plannerCacheApparition.set(cle, champ);
        return champ;
      }

      /* Poste de poussée derrière la victime (r, c), pour une poussée vers
         (dr, dc). Un de MES gardiens collé derrière elle ne la protège pas :
         il forme un bloc avec elle, et l'adversaire pousse le bloc entier
         depuis la case qui le suit (règle V67). L'ancien calcul voyait ce
         gardien comme un rempart. Mesuré sur une défaite humaine : deux
         gardiens IA alignés vers le bord, poussés d'un coup depuis une case
         vide où l'humain venait de faire apparaître un pousseur.
         Renvoie [r, c, pousseurEnPlace] : pousseurEnPlace si un gardien
         adverse se tient déjà au bout du bloc. */
      function plannerPosteDerriereBloc(playerId, r, c, dr, dc) {
        let pr = r - dr, pc = c - dc;
        while (inside(pr, pc) && isLand(pr, pc)) {
          const occupant = characterAt(pr, pc);
          if (!occupant) break;
          // Pousseur adverse en place, collé ou au bout du bloc.
          if (occupant.player !== playerId) return [pr, pc, true];
          // Option coupée : mon gardien derrière reste un rempart (ancien calcul).
          if (!PLAN_POIDS.posteDerriereBloc) break;
          pr -= dr; pc -= dc;
        }
        return [pr, pc, false];
      }

      /** Plus petite force de poussée avec laquelle un gardien adverse peut
       *  expulser ce qui se tient sur (r, c) à son prochain tour ; 0 si aucune. */
      // Déplacements du pousseur pour la dernière expulsion trouvée.
      let plannerDernierTrajetExpulsion = 0;
      function plannerForceExpulsion(playerId, r, c, budget) {
        const memo = plannerMemoActif();
        // Budget fourni avec des portées : objet propre à l'appelant, pas de mémoire.
        if (memo && !(budget && budget.portees)) {
          const cleMemo = "force:" + playerId + ":" + r + ":" + c
            + (budget ? ":" + budget.move + ":" + budget.push + ":" + budget.forceMax : "");
          const v = memo.get(cleMemo);
          if (v !== undefined) { plannerDernierTrajetExpulsion = v[1]; return v[0]; }
          const force = plannerForceExpulsionCalcul(playerId, r, c, budget);
          memo.set(cleMemo, [force, plannerDernierTrajetExpulsion]);
          return force;
        }
        return plannerForceExpulsionCalcul(playerId, r, c, budget);
      }
      function plannerForceExpulsionCalcul(playerId, r, c, budget) {
        const adverse = plannerAdversaire(playerId);
        if (!adverse) return 0;

        const reserve = state.players[adverse.id] && state.players[adverse.id].stash || {};
        const plausible = plannerMainAdverse(playerId);
        const plausibleMove = plausible.MOVE;
        const plausiblePush = plausible.PUSH;
        const budgetMove = budget && budget.move !== undefined
          ? budget.move : (reserve.MOVE || 0) + plausibleMove;
        const budgetPush = budget && budget.push !== undefined
          ? budget.push : (reserve.PUSH || 0) + plausiblePush;
        if (budgetPush < 1) return 0;
        /* Une poussée longue exige plusieurs cartes PUSH. On ne la prête à
           l'adversaire que s'il les a en RÉSERVE — information visible. La
           main plausible ne lui en garantit aucune : lui supposer deux
           poussées rendait éjectable toute case d'une île de trois de large,
           et l'IA ne distinguait plus un refuge d'une case exposée à une
           simple poussée. */
        const forceCertaine = budget && budget.forceMax !== undefined
          ? Math.min(budgetPush, budget.forceMax)
          : Math.min(budgetPush, Math.max(1, reserve.PUSH || 0));
        // Fournies par l'appelant quand il enchaîne beaucoup de cases,
        // calculées ici sinon. Dans les deux cas, une seule fois.
        const portees = (budget && budget.portees) || plannerPorteesAdverses(playerId, budgetMove);

        let meilleure = 0;
        let trajet = 0;
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const force = plannerVideAPortee(r, c, dr, dc, forceCertaine);
          if (!force || (meilleure && force > meilleure)) continue;
          // Case d'où pousser, du côté opposé au vide.
          const [posteR, posteC, pousseurEnPlace] = plannerPosteDerriereBloc(playerId, r, c, dr, dc);
          if (pousseurEnPlace) {
            if (!meilleure || force < meilleure || trajet > 0) { meilleure = force; trajet = 0; }
            continue;
          }
          if (!inside(posteR, posteC) || !isLand(posteR, posteC)) continue;
          if (characterAt(posteR, posteC)) continue;
          // Sinon, un gardien adverse peut-il rejoindre ce poste à temps ?
          const postePorte = key(posteR, posteC);
          for (const portee of portees) {
            if (!portee.has(postePorte)) continue;
            const pas = portee.couts ? portee.couts.get(postePorte) ?? 1 : 1;
            if (!meilleure || force < meilleure || pas < trajet) { meilleure = force; trajet = pas; }
          }
        }
        plannerDernierTrajetExpulsion = trajet;
        return meilleure;
      }

      /* ---------------------------------------------------------------------
         ÉVALUATEUR STRATÉGIQUE UNIQUE

         Note un ÉTAT du point de vue d'un joueur. Toutes les actions du planner
         sont comparées à travers lui, jamais entre elles : c'est ce qui rend
         un déplacement, une poussée, une rotation et une pose commensurables.
         ------------------------------------------------------------------- */
      /* Interrupteur de l'autopsie. Le cerveau ne connaît que ce drapeau :
         la console d'analyse vit dans autopsie.js et se contente de le lever.
         Retirer l'outillage ne peut donc pas casser la décision. */
      let plannerAutopsie = false;
      function plannerAutopsieActive() { return plannerAutopsie; }
      function plannerActiverAutopsie(actif) {
        plannerAutopsie = actif !== false;
        return plannerAutopsie;
      }

      /* =====================================================================
         VALEUR DU TERRAIN, ET SON CACHE

         Deux champs de distance suffisent à tout : la distance de chaque case
         à MES cases de validation, et la même vers celles de l'adversaire. On
         en tire l'accès aux objectifs, le contrôle spatial et la fragilité des
         routes, sans heuristique particulière à telle ou telle position.

         Ces champs ne dépendent QUE du terrain. Ils sont donc calculés une fois
         par forme de plateau et réutilisés pour tous les nœuds de la recherche
         — sans quoi le coût serait rédhibitoire, l'évaluateur tournant à chaque
         nœud. L'empreinte ne change qu'à la POSE et à la MAGIE, exactement les
         deux actions qui modifient le terrain.
         ===================================================================== */
      /* Le cache retient PLUSIEURS formes de plateau, pas une seule.

         Avec une seule entrée, la recherche alternait entre nœuds avec et sans
         île posée, et vidait le cache à chaque alternance : l'analyse complète
         repartait à chaque nœud. Mesuré, l'anticipation adverse passait de
         360 ms à 40 SECONDES. */
      const PLAN_CACHE_TERRAIN_MAX = 48;
      const plannerCacheTerrain = new Map();

      /* L'empreinte parcourt toutes les cases de toutes les îles. Pendant un
         calcul pur, le terrain ne change pas : on la garde sur la grille de
         terre active plutôt que de la recalculer à chaque consultation. */
      function plannerEmpreinteTerrain() {
        const grille = grilleTerreActive;
        if (grille !== null && grille.etat === state) {
          if (grille.empreinte === undefined) grille.empreinte = plannerCalculerEmpreinteTerrain();
          return grille.empreinte;
        }
        return plannerCalculerEmpreinteTerrain();
      }


      /* Le terrain au sens d'isLand, ce sont les îles MAIS AUSSI les villages
         et le sanctuaire, et leurs coordonnées n'ont de sens qu'avec la taille
         du plateau. Sans eux, un plateau vide valait 0 en 11×11 comme en
         13×13, quels que soient les villages : au premier tour d'une nouvelle
         partie dans la même page, les distances d'une partie précédente
         pouvaient ressortir du cache. */
      /* EXACTE, et non un hachage : l'ancienne somme polynomiale (base 31)
         confondait des terrains différents — une case décalée d'un côté,
         une autre de 31 indices de l'autre, ce que produisent justement les
         rotations d'îles. Un terrain déjà en cache (partie précédente, autre
         branche de la recherche) répondait alors pour un autre : la même
         position ne donnait pas la même décision selon l'historique de la
         page (défaite archivée, une fois sur six). Calculée une fois par
         grille de terre, la chaîne complète ne coûte presque rien. */
      function plannerCalculerEmpreinteTerrain() {
        let empreinte = GRID + "/";
        for (const joueur of state.players || []) {
          for (const v of villagesForPlayer(joueur)) empreinte += (v.r * GRID + v.c) + ",";
        }
        for (const ile of state.islands || []) {
          empreinte += "/";
          for (const [r, c] of ile.cells) empreinte += (r * GRID + c) + ",";
        }
        return empreinte;
      }

      function plannerAnalyseTerrain(playerId) {
        const moi = state.players[playerId];
        const adverse = plannerAdversaire(playerId);
        const surTerre = cells => (cells || []).filter(([r, c]) => isLand(r, c));

        const champMoi = plannerChampDistance(surTerre(crownValidationCellsForPlayer(moi)));
        const champAdverse = adverse
          ? plannerChampDistance(surTerre(crownValidationCellsForPlayer(adverse)))
          : new Map();

        let terrainTotal = 0;
        let controle = 0;
        let fragiles = 0;

        for (let r = 0; r < GRID; r++) {
          for (let c = 0; c < GRID; c++) {
            if (!isLand(r, c)) continue;
            const dMoi = champMoi.get(key(r, c));
            const dAdv = champAdverse.get(key(r, c));
            /* Une case qu'AUCUN camp ne peut rejoindre est neutre : elle ne
               compte ni pour moi ni pour lui. La compter dans le total revenait
               à la créditer à l'adversaire — et donc à faire BAISSER ma note
               chaque fois que je posais une île isolée. L'IA s'interdisait
               ainsi la pose dans le vide, pourtant parfaitement légale et
               souvent décisive près du village adverse. */
            const joignableMoi = Number.isFinite(dMoi);
            const joignableAdverse = Number.isFinite(dAdv);
            if (!joignableMoi && !joignableAdverse) continue;
            terrainTotal++;
            const mienne = joignableMoi && (!joignableAdverse || dMoi < dAdv);
            if (!mienne) continue;
            controle++;
            /* Une case bordée de vide est une case d'où l'on tombe : contrôler
               un couloir d'une case de large ne vaut pas contrôler une place. */
            let vide = 0;
            for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
              if (!isLand(r + dr, c + dc)) vide++;
            }
            if (vide >= 2) fragiles++;
          }
        }

        /* Longueur de la route depuis le sanctuaire — l'origine des couronnes
           — vers les cases de validation de chacun. Ne dépend que du terrain,
           donc calculée ici et mise en cache avec le reste. */
        const routeMoi = champMoi.get(key(CENTER.r, CENTER.c)) ?? 99;
        const routeAdverse = champAdverse.get(key(CENTER.r, CENTER.c)) ?? 99;

        return { champMoi, champAdverse, controle, fragiles, terrainTotal, routeMoi, routeAdverse };
      }

      function plannerTerrain(playerId) {
        const cle = plannerEmpreinteTerrain() + ':' + playerId;
        let analyse = plannerCacheActif(4) ? plannerCacheTerrain.get(cle) : null;
        if (!analyse) {
          analyse = plannerAnalyseTerrain(playerId);
          // Rotation simple : la forme la plus anciennement vue sort.
          if (plannerCacheTerrain.size >= PLAN_CACHE_TERRAIN_MAX) {
            plannerCacheTerrain.delete(plannerCacheTerrain.keys().next().value);
          }
          plannerCacheTerrain.set(cle, analyse);
        }
        return analyse;
      }

      /* AUTOPSIE — trace des termes d'évaluation.

         Renseignée, chaque terme y dépose sa contribution : c'est ce qui permet
         de répondre « pourquoi l'IA n'a-t-elle pas vu ce que j'ai vu ? » en
         lisant la décomposition plutôt qu'en la devinant.

         Hors autopsie, le surcoût se réduit à un test de nullité par terme. */
      let plannerTraceEval = null;

      /** Évalue une position en conservant le détail des termes. */
      function evaluerAvecDetail(playerId) {
        const trace = [];
        const memoire = plannerTraceEval;
        plannerTraceEval = trace;
        let note;
        try {
          note = evaluateStrategicState(playerId);
        } finally {
          plannerTraceEval = memoire;
        }
        // Regroupé par terme : un même terme peut être crédité plusieurs fois
        // (deux couronnes en jeu, plusieurs gardiens).
        const parTerme = new Map();
        for (const e of trace) {
          const cumul = parTerme.get(e.terme) || { terme: e.terme, montant: 0, fois: 0, notes: [] };
          cumul.montant += e.montant;
          cumul.fois++;
          if (e.note) cumul.notes.push(e.note);
          parTerme.set(e.terme, cumul);
        }
        const termes = [...parTerme.values()]
          .map(t => ({ terme: t.terme, montant: Math.round(t.montant), fois: t.fois, notes: t.notes }))
          .filter(t => t.montant !== 0)
          .sort((a, b) => Math.abs(b.montant) - Math.abs(a.montant));
        return { note: Math.round(note), termes };
      }

      /* =====================================================================
         ÉVALUATEUR — ce qui fait une bonne position dans ILYOS

         Réécrit autour de trois idées qui manquaient, et que l'ancien barème
         contredisait :

         1. UNE COURONNE EST UN OBJET COMMUN. Il n'y a pas « ma couronne » et
            « la sienne » : il y a une couronne quelque part, plus ou moins
            proche de chaque village, plus ou moins accessible à chaque camp.
            La porter n'est qu'un moyen. Une couronne libre posée dans ma zone
            de validation vaut souvent mieux qu'une couronne portée au milieu
            du plateau — l'adversaire devra dépenser pour l'atteindre, puis
            encore pour l'éloigner.

         2. LES DEUX COURONNES SE JUGENT ENSEMBLE. Deux menaces à deux cases
            valent plus que leur somme : l'adversaire ne peut pas défendre les
            deux, et défendre l'une laisse avancer l'autre.

         3. UN GARDIEN VAUT CE QU'IL FAIT, pas d'être là. Bloquer un village,
            pouvoir ramasser une couronne, servir de relais, menacer une
            expulsion — c'est cela qui compte. Un gardien isolé et inutile ne
            vaut presque rien, et le perdre n'est pas un drame.

         Corollaire sur le danger : une expulsion se juge par sa CONSÉQUENCE.
         Les règles font tomber la couronne sur la dernière case valide du
         porteur : si cette case est dans ma zone, je perds un gardien mais la
         couronne reste excellente. Le malus forfaitaire d'avant ignorait cela.
         ===================================================================== */

      /** Valeur d'une couronne selon sa distance au village. */
      function valeurCouronneADistance(d) {
        const table = PLAN_POIDS.couronneParDistance;
        if (!Number.isFinite(d) || d < 0 || d >= 99) return 0;
        // Repli de plannerLireChamp : 30 + distance à vol d'oiseau, pour une
        // case qu'aucune route terrestre ne relie aux cibles.
        if (d >= 30) return PLAN_POIDS.couronneIsoleeFacteur * valeurCouronneADistance(d - 30 + 2);
        const rang = Math.round(d);
        if (rang < table.length) return table[rang];
        const loin = PLAN_POIDS.couronneLointaine || [];
        return rang - table.length < loin.length ? loin[rang - table.length] : 0;
      }

      /* Urgence de fin de partie. Une menace n'est pas une défaite : ces
         valeurs sont grandes mais restent très loin de victoire. */
      function plannerUrgenceScore(playerId, moi, adverse, positions) {
        let bonus = 0;
        const noteMoi = (moi && moi.score) || 0;
        const noteLui = (adverse && adverse.score) || 0;

        if (noteLui >= 2) {
          if (positions.dansSaZone) bonus -= PLAN_POIDS.urgenceDefaitePresqueForcee;
          else if (positions.prochesDeLui) bonus -= PLAN_POIDS.urgenceDefaiteForte;
        }
        if (noteMoi >= 2) {
          if (positions.dansMaZone) bonus += PLAN_POIDS.urgenceVictoirePresquePrete;
          else if (positions.prochesDeMoi) bonus += PLAN_POIDS.urgenceVictoireForte;
        }
        return bonus;
      }

      /* Un gardien peut-il agir sur cette case sans dépenser de carte ?
         L'adjacence orthogonale suffit : ramassage, dépôt et poussée y sont
         gratuits, et c'est le coeur du jeu de relais. */
      function plannerGardienAdjacent(playerId, r, c, filtre) {
        return plannerGardiensDe(playerId).find(g =>
          Math.abs(g.r - r) + Math.abs(g.c - c) === 1 && (!filtre || filtre(g))) || null;
      }

      /* L'évaluation ne modifie rien : elle profite de la grille de terre. */
      /* MÉMOIRE D'UNE ÉVALUATION. Pendant qu'une position est notée, elle ne
         change pas : la main plausible adverse, ses portées et la force qu'il
         faut pour éjecter chaque case sont redemandées des dizaines de fois
         par les termes de l'évaluateur, et recalculées à chaque fois (clés de
         cache refaites, paquets recomptés). Elles sont ici retenues le temps
         d'UNE évaluation, pour l'état évalué seulement : la décision est
         identique au coup près, seule la vitesse change. */
      let plannerMemoEval = null;
      function plannerMemoActif() {
        const m = plannerMemoEval;
        return m !== null && m.etat === state && PLAN_POIDS.memoEvaluation !== 0 ? m.valeurs : null;
      }
      function plannerAvecMemoEvaluation(fn) {
        const precedente = plannerMemoEval;
        plannerMemoEval = { etat: state, valeurs: new Map() };
        try {
          return fn();
        } finally {
          plannerMemoEval = precedente;
        }
      }
      function evaluateStrategicState(playerId) {
        return plannerAvecMemoEvaluation(() => evaluateStrategicStateSansMemo(playerId));
      }
      function evaluateStrategicStateSansMemo(playerId) {
        /* Minion neutre (rules-core.js) : la position s'évalue en fin de
           tour, et au tour suivant c'est l'adversaire qui le jouera. Il est
           donc compté comme un gardien ADVERSE : l'IA s'en sert pendant son
           tour, mais évite de le laisser près de son village ou de ses
           porteurs, et de lui laisser une couronne qui serait livrée chez
           l'adversaire. */
        const neutres = (state.characters || []).filter(ch => ch.neutre);
        if (!neutres.length) return avecGrilleTerre(() => evaluerEtatStrategique(playerId));
        const suivant = (playerId + 1) % state.players.length;
        const avant = neutres.map(ch => ch.player);
        neutres.forEach(ch => { ch.player = suivant; });
        try {
          return avecGrilleTerre(() => evaluerEtatStrategique(playerId));
        } finally {
          neutres.forEach((ch, i) => { ch.player = avant[i]; });
        }
      }

      /** Coût d'une couronne dont le porteur est expulsable, selon l'endroit
       *  où elle retomberait (sa case actuelle). */
      function plannerCoutExpositionPorteur(surValidation, dm, dl) {
        if (surValidation || dm <= 1) return PLAN_POIDS.exposeCouronneSure;
        if (dm <= dl) return PLAN_POIDS.exposeCouronneContestee;
        if (dl <= 2) return PLAN_POIDS.exposeCatastrophe;
        return PLAN_POIDS.exposeCouronneFavorableAdverse;
      }

      /** Une couronne au sol en (r, c) peut-elle être ramassée par l'adversaire
       *  à son prochain tour ? 1 si un de ses gardiens l'atteint, une fraction
       *  si seule une pose (apparition à côté d'elle) le permet, 0 sinon. */
      function plannerPerilCouronneSol(playerId, r, c) {
        const adverse = plannerAdversaire(playerId);
        if (!adverse) return 0;
        const reserve = state.players[adverse.id]?.stash || {};
        const budgetMove = (reserve.MOVE || 0) + plannerMainAdverse(playerId).MOVE;
        const portees = plannerPorteesAdverses(playerId, budgetMove);
        let poseSeule = false;
        for (const [vr, vc] of orthogonalNeighbors(r, c)) {
          const occupant = characterAt(vr, vc);
          if (occupant) {
            if (occupant.player === adverse.id) return 1;
            continue;
          }
          if (isLand(vr, vc)) {
            if (portees.some(p => p.has(key(vr, vc)))) return 1;
          } else {
            // Une île posée sur ce vide peut y faire apparaître un gardien.
            poseSeule = true;
          }
        }
        if (!poseSeule || !poseCreeGardien(adverse.id) || plannerPoseImpossibleEnCache(adverse.id)) return 0;
        return PLAN_POIDS.perilParPose;
      }

      /* poseImpossiblePour parcourt tout le plateau quand aucune forme ne
         tient : l'évaluateur l'interroge à chaque nœud, on garde donc la
         réponse par forme de terrain et par stock. */
      const plannerCachePoseImpossible = new Map();
      function plannerPoseImpossibleEnCache(joueurId) {
        /* La réponse dépend du STOCK restant, donc des formes déjà posées —
           pas seulement de leur nombre : sur un même terrain, deux îles
           échangées entre les camps laissaient autrement la même clé. */
        const cle = plannerEmpreinteTerrain() + ":" + joueurId + ":" + shapeLimitPerOwner() + ":"
          + state.islands.filter(i => i.owner === joueurId)
            .map(i => i.shapeKey + (i.fromSetup ? "*" : "")).sort().join(",");
        let reponse = plannerCacheActif(8) ? plannerCachePoseImpossible.get(cle) : undefined;
        if (reponse === undefined) {
          reponse = poseImpossiblePour(joueurId);
          if (plannerCachePoseImpossible.size >= 128) {
            plannerCachePoseImpossible.delete(plannerCachePoseImpossible.keys().next().value);
          }
          plannerCachePoseImpossible.set(cle, reponse);
        }
        return reponse;
      }

      /* PLACE D'INTERVENTION. Nombre de poses d'île légales (plafonné à
         `plafond`) dont une case tombe à 2 cases ou moins d'une case du
         village : c'est la place qui permet de faire apparaître un gardien
         pour bloquer ou éjecter un porteur venu valider. Partie du 21/11
         (n°2) : l'IA n'avait plus AUCUNE pose possible près du village humain
         dès le tour 15, l'humain en gardait 5 à 10 près des siens ; ses deux
         points tombent à ces moments-là. Ne dépend que du terrain et du
         stock de formes : mis en cache. */
      const plannerCachePlaceIntervention = new Map();
      function plannerPlaceIntervention(joueurId, casesVillage, plafond = 3) {
        /* Pas de condition sur canCreateGuardian : au plafond de gardiens,
           l'île posée sert encore de passage aux gardiens présents, et
           l'exiger aurait payé l'IA pour perdre des gardiens. */
        if (islandLimitReachedForPlayer(joueurId)) return 0;
        const limite = shapeLimitPerOwner();
        const cle = plannerEmpreinteTerrain() + ":" + joueurId + ":" + limite + ":" + formesEnPlusAppliquees + ":"
          + state.islands.filter(i => i.owner === joueurId).map(i => i.shapeKey).sort().join(",")
          + ":" + casesVillage.map(([r, c]) => r + "," + c).join("|") + ":" + plafond;
        const connu = plannerCacheActif(8) ? plannerCachePlaceIntervention.get(cle) : undefined;
        if (connu !== undefined) return connu;
        const proche = (r, c) => casesVillage.some(([vr, vc]) => Math.abs(vr - r) + Math.abs(vc - c) <= 2);
        const rMin = Math.min(...casesVillage.map(([r]) => r)), rMax = Math.max(...casesVillage.map(([r]) => r));
        const cMin = Math.min(...casesVillage.map(([, c]) => c)), cMax = Math.max(...casesVillage.map(([, c]) => c));
        const vues = new Set();
        let n = 0;
        for (const [shapeKey, shape] of Object.entries(SHAPES)) {
          if (n >= plafond) break;
          if (limite && shapeUsageCountForOwner(joueurId, shapeKey) >= limiteDeForme(shapeKey)) continue;
          const depart = normalizeShape(shape.cells);
          const orientations = shape.flippable ? [depart, normalizeShape(depart.map(([r, c]) => [r, -c]))] : [depart];
          for (const base of orientations) {
            let tournee = base;
            for (let rot = 0; rot < 4 && n < plafond; rot++, tournee = normalizeShape(tournee.map(([r, c]) => [c, -r]))) {
              const h = Math.max(...tournee.map(([r]) => r)), w = Math.max(...tournee.map(([, c]) => c));
              for (let r = Math.max(0, rMin - 2 - h); r <= Math.min(GRID - 1 - h, rMax + 2) && n < plafond; r++) {
                for (let c = Math.max(0, cMin - 2 - w); c <= Math.min(GRID - 1 - w, cMax + 2) && n < plafond; c++) {
                  const cases = tournee.map(([dr, dc]) => [r + dr, c + dc]);
                  if (!cases.some(([cr, cc]) => proche(cr, cc))) continue;
                  if (cases.some(([cr, cc]) => isLand(cr, cc))) continue;
                  const signature = cases.map(([cr, cc]) => cr + "," + cc).sort().join("|");
                  if (vues.has(signature)) continue;
                  vues.add(signature);
                  n++;
                }
              }
            }
          }
        }
        if (plannerCachePlaceIntervention.size >= 256) plannerCachePlaceIntervention.clear();
        plannerCachePlaceIntervention.set(cle, n);
        return n;
      }

      /** Poses d'île (des deux camps confondus) qui restent, à peu près,
       *  avant la fin de la partie. Elle s'arrête quand le joueur qui prend la
       *  main ne trouve plus de place pour une forme de son stock : en
       *  self-play classique, quand il reste environ 28 cases vides sur 121
       *  (morcelées), chaque pose en prenant 3,5 en moyenne. Le stock épuisé
       *  (deux îles par forme) borne aussi l'estimation. */
      function plannerPosesRestantes(joueurA, joueurB) {
        let vides = 0;
        for (let r = 0; r < GRID; r++) {
          for (let c = 0; c < GRID; c++) if (!isLand(r, c)) vides++;
        }
        const finVides = (PLAN_POIDS.departageVidesFin || 0.23) * GRID * GRID;
        let n = Math.max(0, Math.floor((vides - finVides) / 3.5));
        const limite = shapeLimitPerOwner();
        if (limite) {
          const reste = joueurId => Object.keys(SHAPES).reduce((somme, forme) =>
            somme + Math.max(0, limiteDeForme(forme) - shapeUsageCountForOwner(joueurId, forme)), 0);
          n = Math.min(n, 2 * Math.min(reste(joueurA), reste(joueurB)));
        }
        return n;
      }

      /** Ce camp pourra-t-il encore porter une couronne un jour ? */
      function plannerPeutEncoreMarquer(playerId) {
        if (plannerGardiensDe(playerId).length) return true;
        return canCreateGuardian(playerId) && !islandLimitReachedForPlayer(playerId)
          && !poseImpossiblePour(playerId);
      }

      /* NOTE DE POTENTIEL d'une position INTERMÉDIAIRE du tour.

         Une position au milieu du tour n'est pas une fin de tour : les cartes
         qui restent peuvent encore abriter le porteur, reprendre la couronne,
         poser l'île. La juger avec les menaces adverses, comme si l'adversaire
         jouait maintenant, creusait la note de tout plan qui passe par un
         moment exposé (voler puis s'éloigner : −2 752 au vol, 4 622 à la fin)
         et le faisceau l'abandonnait au creux. Les plans sont désormais
         classés en cours de route sur ce potentiel ; seule la position FINALE
         est jugée avec les menaces, puis confrontée à la riposte. */
      let plannerEvalPotentiel = false;
      function plannerNotePotentiel(playerId) {
        plannerEvalPotentiel = true;
        try { return evaluateStrategicState(playerId); }
        finally { plannerEvalPotentiel = false; }
      }

      /* VALIDATION GARANTIE. Un porteur prêt à valider ne marque qu'au début
         de mon prochain tour : l'adversaire joue entre-temps. L'éjection et le
         vol ont leurs termes ; restaient deux parades invisibles, qui faisaient
         payer le même prix à un point acquis et à un point qu'une simple
         marche annule :
         - BLOCAGE : un de ses gardiens rejoint une case libre de ce village
           (marche, ou apparition sur une île posée contre une de ces cases puis
           un pas) — la validation est interdite ;
         - PIVOT : le porteur se tient sur une île, qu'une MAGIE adverse peut
           faire tourner et l'emporter. La case du village n'est pas une île.
         Chaque risque vaut 1 (certain), une fraction (possible), 0 (exclu).
         Partie du 03/10, tour 13 : mon porteur au coin (10,10), ni éjectable,
         ni volable, ni blocable, ni pivotable — un point acquis. */
      function plannerRisquesValidation(playerId, r, c) {
        const adverse = plannerAdversaire(playerId);
        const resultat = { blocage: 0, pivot: 0 };
        if (!adverse) return resultat;
        const cases = villageCellsContaining(state.players[playerId], r, c) || [];
        const reserve = state.players[adverse.id]?.stash || {};
        const budgetMove = (reserve.MOVE || 0) + plannerMainAdverse(playerId).MOVE;
        if (budgetMove > 0) {
          const portees = plannerPorteesAdverses(playerId, budgetMove);
          let parPose = false;
          for (const [vr, vc] of cases) {
            if ((vr === r && vc === c) || characterAt(vr, vc) || !isLand(vr, vc)) continue;
            if (portees.some(p => p.has(key(vr, vc)))) { resultat.blocage = 1; break; }
            if (orthogonalNeighbors(vr, vc).some(([nr, nc]) => !isLand(nr, nc))) parPose = true;
          }
          if (!resultat.blocage && parPose && poseCreeGardien(adverse.id)
            && !plannerPoseImpossibleEnCache(adverse.id)) resultat.blocage = PLAN_POIDS.perilParPose;
        }
        const ile = islandAt(r, c);
        if (ile && ile.cells.length > 1) {
          resultat.pivot = (reserve.MAGIC || 0) > 0 ? 1 : plannerPiocheProchaine(adverse.id).auMoinsMagie || 0;
        }
        return resultat;
      }

      function evaluerEtatStrategique(playerId) {
        const moi = state.players[playerId];
        if (!moi) return 0;
        const adverse = plannerAdversaire(playerId);

        let valeur = 0;
        const trace = plannerTraceEval;
        const ajouter = (terme, montant, note) => {
          if (!montant) return;
          valeur += montant;
          if (trace) trace.push({ terme, montant, note: note || null });
        };

        if (state.winner !== null && state.winner !== undefined) {
          if (state.winner === MATCH_NUL) {
            if (trace) trace.push({ terme: "matchNul", montant: 0, note: null });
            return 0;
          }
          const terminal = memeEquipe(state.winner, playerId) ? PLAN_POIDS.victoire : -PLAN_POIDS.victoire;
          if (trace) trace.push({ terme: "victoire", montant: terminal, note: null });
          return terminal;
        }

        ajouter("pointsMarques", (moi.score || 0) * PLAN_POIDS.pointValide, `score ${moi.score || 0}`);
        if (adverse) ajouter("pointsAdverses", -(adverse.score || 0) * PLAN_POIDS.pointValide, `score ${adverse.score || 0}`);

        /* DÉPARTAGE DE FIN DE PARTIE (règle des 18-19/10). La partie s'arrête
           quand le joueur qui prend la main ne peut plus poser d'île ; avec
           deux îles par forme, c'est vers le 29e tour, et on le voit venir au
           stock restant. À égalité de points, gagne celui dont une couronne
           est au plus près de son village. L'horizon de la recherche (mon
           tour, la riposte, mon tour suivant) ne voyait ce départage qu'au
           tout dernier moment, trop tard pour y amener une couronne : près
           d'une partie d'Expert sur deux se joue pourtant là. Le terme monte à
           l'approche de la fin, selon l'écart de distance (plafonné). */
        if (adverse && PLAN_POIDS.departageFin && state.players.length === 2
          && (moi.score || 0) === (adverse.score || 0)) {
          const restants = plannerPosesRestantes(playerId, adverse.id);
          const table = PLAN_POIDS.departageProximite || [];
          const proximite = restants < table.length ? table[restants] : 0;
          if (proximite > 0) {
            const dMoi = distanceCouronneAuVillage(playerId);
            const dLui = distanceCouronneAuVillage(adverse.id);
            const ecart = Number.isFinite(dMoi) && Number.isFinite(dLui) ? dLui - dMoi : 0;
            const plafond = PLAN_POIDS.departageEcartMax || 3;
            ajouter("departageFin",
              PLAN_POIDS.departageFin * proximite * Math.max(-plafond, Math.min(plafond, ecart)) / plafond,
              `poses restantes ${restants}, moi ${dMoi}, lui ${dLui}`);
          }
        }

        const terrain = plannerTerrain(playerId);
        /* Une case non reliée aux villages n'a pas d'entrée dans le champ. Lui
           donner une valeur plate supprimerait tout DÉGRADÉ : deux cases
           également injoignables se vaudraient, et l'IA n'aurait plus de raison
           d'avancer vers l'une plutôt que l'autre. */
        const casesMoi = crownValidationCellsForPlayer(moi).filter(([r, c]) => isLand(r, c));
        const casesLui = adverse
          ? crownValidationCellsForPlayer(adverse).filter(([r, c]) => isLand(r, c)) : [];
        /* Un camp qui ne peut plus jamais marquer — plus aucun gardien, et plus
           aucune pose pour en faire apparaître un — ne menace plus rien : une
           couronne « à côté de son village » n'y vaut rien pour lui. Sans cette
           condition, observé en self-play à 2-2 : l'adversaire n'avait plus de
           gardien, une couronne gisait dans sa zone, et l'urgence de défense
           (−20 000) clouait mon dernier gardien sur son village au lieu de
           l'envoyer marquer le point gagnant. Partie nulle au tour 121. */
        /* QUI JOUE ENSUITE. Les menaces d'expulsion sur mes gardiens ne
           pèsent que si l'adversaire a le trait. En fin de MON tour, c'est
           lui : un porteur expulsable est en danger. Mais après sa riposte
           simulée (state.currentPlayer = lui), c'est MOI qui rejoue : je peux
           mettre ce porteur à l'abri, et il valide avant d'avoir à bouger.
           Compter cette menace-là, c'était faire payer à un plan une poussée
           que l'adversaire n'a PAS jouée. Observé sur le puzzle 07 : une
           transmission gratuite, meilleur plan de fin de tour, était rejetée
           parce qu'une simple POSE adverse faisait apparaître un gardien à
           côté du nouveau porteur — 1 543 points de « menace » sans aucune
           poussée. */
        /* En POTENTIEL (plannerNotePotentiel), la position est lue comme un
           point de passage du tour : l'adversaire ne joue pas encore, ses
           menaces n'y comptent pas. */
        const lAdversaireJoue = !plannerEvalPotentiel
          && (!PLAN_POIDS.traitPerspective || state.currentPlayer === playerId);
        const marqueMoi = plannerPeutEncoreMarquer(playerId);
        const marqueLui = !!adverse && plannerPeutEncoreMarquer(adverse.id);
        const distMoi = (r, c) => marqueMoi ? plannerLireChamp(terrain.champMoi, casesMoi, r, c) : Infinity;
        const distLui = (r, c) => marqueLui ? plannerLireChamp(terrain.champAdverse, casesLui, r, c) : Infinity;

        const dMoiParCouronne = [];
        const dLuiParCouronne = [];
        const lieuxCouronnes = [];
        let exploitablesMoi = 0, exploitablesLui = 0;

        for (const couronne of activeArtifacts()) {
          const porteur = couronne.carrierId ? characterById(couronne.carrierId) : null;
          const r = porteur ? porteur.r : couronne.r;
          const c = porteur ? porteur.c : couronne.c;
          if (!Number.isFinite(r) || !Number.isFinite(c)) continue;

          const dm = distMoi(r, c);
          const dl = distLui(r, c);
          dMoiParCouronne.push(dm);
          dLuiParCouronne.push(dl);
          lieuxCouronnes.push({ r, c, dm, dl });

          /* POSITION : ce qui compte d'abord. Qui la porte n'entre pas ici —
             une couronne est un objet commun. */
          ajouter("positionCouronne",
            valeurCouronneADistance(dm) - valeurCouronneADistance(dl),
            `(${r},${c}) — moi ${dm}, lui ${dl}`);

          /* COURSE : chaque case compte, partout. La table ci-dessus est raide
             près des villages et presque plate au-delà de six cases : au
             milieu du plateau, faire avancer une couronne d'une case vers mon
             village rapportait 35 à 70 points, 10 sans chemin de terre — rien
             face à un seul terme de prudence. Or chaque case parcourue agit
             trois fois : je me rapproche, je l'éloigne de lui, et il devra
             dépenser pose, gardiens ou cartes pour revenir la chercher. Un
             montant fixe par case d'écart, avec ou sans chemin (un gardien à
             venir, une île posée la reprendront). */
          if (PLAN_POIDS.courseParCase) {
            const effective = d => !Number.isFinite(d) || d >= 99
              ? PLAN_POIDS.courseHorizon
              : Math.min(PLAN_POIDS.courseHorizon, d >= 30 ? d - 30 + 2 : d);
            ajouter("courseCouronne",
              PLAN_POIDS.courseParCase * (effective(dl) - effective(dm)),
              `(${r},${c}) — écart ${effective(dl) - effective(dm)}`);
          }

          // Porter n'est plus qu'un petit avantage pratique.
          if (porteur) {
            ajouter("couronnePortee",
              porteur.player === playerId ? PLAN_POIDS.couronnePortee : -PLAN_POIDS.couronnePortee,
              porteur.id);
          }

          /* RELAIS : ce qu'on économise réellement pour améliorer la position.
             Un gardien adjacent agit GRATUITEMENT ; s'il est mieux placé que le
             porteur actuel, la couronne progresse sans dépenser de carte. */
          /* On retient le MEILLEUR relais, pas le premier trouvé. Et la passe
             par une case commune compte aussi : le porteur dépose sur une case
             voisine des deux, l'allié ramasse — la couronne avance de deux
             cases sans qu'aucun gardien ne bouge ni ne dépense de carte, et
             chacun reste là où il sert. Seule l'adjacence était récompensée :
             préparer une telle passe ne rapportait rien. */
          const aidants = plannerGardiensDe(playerId).filter(g =>
            (!porteur || g.id !== porteur.id) && !characterCarriesCrown(g.id)
            && (Math.abs(g.r - r) + Math.abs(g.c - c) === 1
              || (PLAN_POIDS.relaisADistance && porteur && porteur.player === playerId
                && plannerCaseRelaisGratuit(porteur, g))));
          if (aidants.length) {
            exploitablesMoi++;
            let aidant = aidants[0], gain = -Infinity;
            for (const g of aidants) {
              // Une passe par case commune reste un potentiel : escomptée.
              const facteur = Math.abs(g.r - r) + Math.abs(g.c - c) === 1 ? 1 : PLAN_POIDS.relaisADistance;
              const gg = (dm - distMoi(g.r, g.c)) * facteur;
              if (gg > gain) { gain = gg; aidant = g; }
            }
            if (gain > 0) {
              ajouter("relaisUtile",
                Math.min(gain * PLAN_POIDS.relaisParAction, PLAN_POIDS.relaisMaxParCouronne),
                `gardien en (${aidant.r},${aidant.c}) gagne ${gain}`);
            }
          }
          if (adverse && plannerGardienAdjacent(adverse.id, r, c)) exploitablesLui++;

          /* ACCÈS : à quel prix chaque camp peut agir sur cette couronne.
             Sans ce dégradé, seule l'adjacence comptait — un gardien n'avait
             donc aucune raison de MARCHER vers une couronne encore hors de
             portée, et l'IA restait sur place. */
          const accesMoi = plannerDistanceEquipe(playerId, [[r, c]]);
          const accesLui = adverse ? plannerDistanceEquipe(adverse.id, [[r, c]]) : Infinity;
          ajouter("accesCouronne",
            PLAN_POIDS.accesCouronne * (plannerProximite(accesMoi) - plannerProximite(accesLui)),
            `accès moi ${accesMoi}, lui ${accesLui}`);

          /* VALIDATION PRÊTE. Une couronne ne marque qu'au début du tour de
             son PORTEUR, posté sur une case de validation que nul adversaire
             ne bloque. Posée au sol dans la zone, elle ne marque jamais — et
             positionCouronne, qui juge l'objet commun par sa position, ne
             faisait presque aucune différence entre les deux (75 points).
             Observé en self-play : un camp dont l'adversaire ne pouvait plus
             rien passait soixante tours à poser et reprendre ses deux
             couronnes dans sa propre zone sans jamais les valider.

             Pour moi, le point doit encore survivre au tour adverse : même
             escompte que l'utilité d'un gardien expulsable. Pour lui, il
             tombera au début de son tour, sauf ce que je fais maintenant. */
          if (porteur && isCrownValidationCell(joueurDuGardien(porteur), r, c)
            && !validationBloqueeParAdversaire(joueurDuGardien(porteur), r, c)) {
            if (porteur.player === playerId) {
              const risques = lAdversaireJoue && PLAN_POIDS.validationRisques
                ? plannerRisquesValidation(playerId, r, c) : { blocage: 0, pivot: 0 };
              ajouter("validationPrete", PLAN_POIDS.validationPrete
                * (lAdversaireJoue ? 1 - 0.65 * plannerGraviteExpulsion(playerId, r, c) : 1)
                * (1 - 0.65 * risques.blocage) * (1 - 0.65 * risques.pivot),
                risques.blocage || risques.pivot
                  ? `${porteur.id} — blocage ${risques.blocage}, pivot ${Math.round(risques.pivot * 100) / 100}`
                  : `${porteur.id} — garantie`);
            } else {
              ajouter("validationPreteAdverse",
                -(PLAN_POIDS.validationPreteAdverse ?? PLAN_POIDS.validationPrete), porteur.id);
            }
          }

          /* PÉRIL D'UNE COURONNE AU SOL. Si l'adversaire peut venir à côté
             d'elle à son tour — un gardien qui l'atteint, ou une pose qui en
             fait apparaître un — il la ramasse gratuitement et repart avec :
             c'est PIRE qu'un porteur expulsé, dont la couronne retombe sur
             place. Même échelle que l'exposition du porteur, décalée d'un cran.
             C'est ce terme qui empêche de « cacher » un porteur exposé en
             lâchant sa couronne à côté de lui. */
          if (!porteur && PLAN_POIDS.depotLibre && lAdversaireJoue && marqueLui) {
            const peril = plannerPerilCouronneSol(playerId, r, c);
            if (peril > 0) {
              /* Un cran au-dessus de l'exposition d'un porteur sur la même case,
                 sur toute l'échelle : la couronne ramassée repart avec
                 l'adversaire, celle d'un porteur expulsé retombe sur place. */
              const echelle = [PLAN_POIDS.exposeCouronneSure, PLAN_POIDS.exposeCouronneContestee,
                PLAN_POIDS.exposeCouronneFavorableAdverse, PLAN_POIDS.exposeCatastrophe];
              const rang = echelle.indexOf(plannerCoutExpositionPorteur(isCrownValidationCell(moi, r, c), dm, dl));
              const cout = echelle[Math.min(rang + 1, echelle.length - 1)];
              ajouter("perilCouronneSol", -cout * peril * PLAN_POIDS.perilCouronneSol,
                `(${r},${c}) — atteinte ${peril === 1 ? "certaine" : "par une pose"}`);
            }
          }

          /* EXPOSITION DU PORTEUR, jugée par la position où la couronne
             RESTERAIT : les règles la font tomber sur sa case actuelle. */
          const graviteCouronne = porteur && porteur.player === playerId && lAdversaireJoue
            ? plannerGraviteExpulsion(playerId, r, c) : 0;
          if (graviteCouronne > 0) {
            /* Pas de cas « sûr » sur ma case de validation : une couronne au sol
               n'y valide pas (règle V66 abandonnée), et son pousseur la ramasse. */
            const cout = !PLAN_POIDS.porteurExposeRiposte
              ? plannerCoutExpositionPorteur(isCrownValidationCell(moi, r, c), dm, dl)
              : (dm <= 1 ? PLAN_POIDS.exposeCouronneContestee : PLAN_POIDS.exposeCatastrophe)
                + PLAN_POIDS.gardienExpose;
            ajouter("porteurExpose", -cout * graviteCouronne,
              `(${r},${c}) — resterait à ${dm} de moi, ${dl} de lui`);
          }

          /* PORTEUR VOLABLE : un gardien adverse qui arrive à côté de mon
             porteur — en marchant, ou apparu d'une pose — lui prend sa
             couronne gratuitement et repart avec. Même atteinte que pour une
             couronne au sol (plannerPerilCouronneSol) ; on ne compte que
             l'excédent sur l'éjection, les deux pertes ne s'additionnant pas. */
          if (PLAN_POIDS.volCouronne && porteur && porteur.player === playerId && lAdversaireJoue && marqueLui) {
            const volable = plannerPerilCouronneSol(playerId, r, c);
            if (volable > 0) {
              const coutVol = (dm <= 1 ? PLAN_POIDS.exposeCouronneContestee : PLAN_POIDS.exposeCatastrophe)
                * volable * PLAN_POIDS.perilCouronneSol * (PLAN_POIDS.porteurVolable ?? 1);
              const dejaCompte = graviteCouronne > 0
                ? ((dm <= 1 ? PLAN_POIDS.exposeCouronneContestee : PLAN_POIDS.exposeCatastrophe) * graviteCouronne) : 0;
              if (coutVol > dejaCompte) {
                ajouter("porteurVolable", -(coutVol - dejaCompte),
                  `(${r},${c}) — ${volable === 1 ? "un gardien adverse peut venir à côté" : "une pose peut y faire apparaître un gardien"}`);
              }
            }
          }
        }

        /* COURONNES EN ATTENTE : elles entreront au sanctuaire au prochain
           tour. Être déjà placé pour les prendre a une valeur réelle — sans ce
           terme, l'IA ne peut au mieux que dériver vers le centre par hasard. */
        for (const _ of (state.couronnesEnAttente || [])) {
          const dm = distMoi(CENTER.r, CENTER.c);
          const dl = distLui(CENTER.r, CENTER.c);
          const acces = plannerDistanceEquipe(playerId, [[CENTER.r, CENTER.c]]);
          const accesLui = adverse ? plannerDistanceEquipe(adverse.id, [[CENTER.r, CENTER.c]]) : Infinity;
          ajouter("couronneEnAttente",
            PLAN_POIDS.couronneEnAttenteFacteur
              * ((valeurCouronneADistance(dm) - valeurCouronneADistance(dl))
                 + PLAN_POIDS.accesCouronne * (plannerProximite(acces) - plannerProximite(accesLui))),
            `sanctuaire — accès moi ${acces}, lui ${accesLui}`);
        }

        /* DOUBLE PRESSION : le MEILLEUR bonus applicable, jamais la somme.
           Réduit de moitié si la proximité est purement géométrique et
           qu'aucun gardien ne peut exploiter les couronnes. */
        const pression = (distances, exploitables, signe, terme) => {
          if (distances.length < 2) return;
          const tri = [...distances].sort((a, b) => a - b);
          /* ORDRE IMPORTANT. « Une couronne en zone de validation + une seconde
             à deux cases » est un SOUS-CAS de « deux couronnes à deux cases » :
             placée en second, sa branche ne pouvait jamais être atteinte. Elle
             passe donc d'abord, et vaut moins — la couronne déjà en zone est
             largement comptée par positionCouronne, la re-payer ici serait un
             double comptage. */
          let bonus = 0;
          if (tri[0] === 0 && tri[1] <= 2) bonus = PLAN_POIDS.doubleZoneEtDeux;
          else if (tri[1] <= 2) bonus = PLAN_POIDS.doubleDeuxCases;
          else if (tri[1] <= 3) bonus = PLAN_POIDS.doubleTroisCases;
          if (!bonus) return;
          if (exploitables === 0) bonus *= 0.5;
          ajouter(terme, signe * bonus, `couronnes à ${tri[0]} et ${tri[1]}`);
        };
        pression(dMoiParCouronne, exploitablesMoi, 1, "doublePression");
        if (adverse) pression(dLuiParCouronne, exploitablesLui, -1, "doublePressionAdverse");

        /* URGENCE quand un camp est à deux points. */
        const minMoi = dMoiParCouronne.length ? Math.min(...dMoiParCouronne) : 99;
        const minLui = dLuiParCouronne.length ? Math.min(...dLuiParCouronne) : 99;
        const urgence = plannerUrgenceScore(playerId, moi, adverse, {
          dansMaZone: minMoi === 0, prochesDeMoi: minMoi <= 2,
          dansSaZone: minLui === 0, prochesDeLui: minLui <= 2
        });
        ajouter("urgenceScore", urgence, `${moi.score || 0}-${adverse ? adverse.score || 0 : 0}`);

        /* GARDIENS : présence faible, utilité positionnelle décisive, le tout
           pondéré par la capacité à SURVIVRE là où ils sont. */
        const miens = plannerGardiensDe(playerId);
        const siens = adverse ? plannerGardiensDe(adverse.id) : [];
        /* VALEUR MARGINALE. Un premier ou un deuxième gardien vaut bien plus
           qu'un sixième : c'est lui qui porte, relaie, bloque — seul, il fait
           tout. À valeur fixe (200), perdre son unique gardien ne coûtait
           presque rien, et l'ouverture tournait à l'échange : chaque camp
           faisait apparaître un gardien sur la croix du sanctuaire, entourée
           de vide, et l'autre l'éjectait au tour suivant — observé à chaque
           tour de T2 à T5. */
        const valeurEquipe = n => {
          const table = PLAN_POIDS.gardienMarginal || [];
          let total = 0;
          for (let i = 0; i < n; i++) total += i < table.length ? table[i] : PLAN_POIDS.gardien;
          return total;
        };
        ajouter("gardiensPresents",
          valeurEquipe(miens.length) - valeurEquipe(siens.length) * PLAN_POIDS.gardienAdverse,
          `${miens.length} contre ${siens.length}`);

        const couronnesLibres = activeArtifacts().filter(a => !a.carrierId && Number.isFinite(a.r));
        const porteursAmis = miens.filter(g => characterCarriesCrown(g.id));
        const niveauMenace = d => d <= 2 ? (d === 0 ? 1.5 : 1) : (d <= 4 ? 0.6 : 0.3);
        /* MENACE PAR VILLAGE. Chaque camp a deux villages, aux coins opposés.
           Mesurée sur la couronne la plus proche de N'IMPORTE QUEL village, la
           menace payait le blocage du village tranquille au prix de celui
           qu'un porteur allait valider. Défaite du 09/10 : deux gardiens
           garés en (0,1) et (1,0) du tour 16 à la fin (+1 688), pendant que
           l'humain marquait deux fois à (10,10). Chaque couronne menace le
           village dont elle est le plus près ; un village sans couronne de
           son côté garde la menace de fond. */
        const menacesParVillage = (joueur, peutMarquer, distance) => {
          const villages = villagesForPlayer(joueur);
          const cases = villages.map(v => cornerCrownCellsForVillage(v));
          const plusProche = villages.map(() => 99);
          for (const lieu of lieuxCouronnes) {
            let iMin = 0, dMin = Infinity;
            cases.forEach((liste, i) => {
              const d = Math.min(...liste.map(([vr, vc]) => Math.abs(lieu.r - vr) + Math.abs(lieu.c - vc)));
              if (d < dMin) { dMin = d; iMin = i; }
            });
            plusProche[iMin] = Math.min(plusProche[iMin], distance(lieu));
          }
          return villages.map((village, i) => ({
            village, cases: cases[i], distance: plusProche[i],
            menace: peutMarquer ? niveauMenace(plusProche[i]) : 0
          }));
        };
        const villagesAdverses = adverse ? menacesParVillage(adverse, marqueLui, lieu => lieu.dl) : [];

        let utiliteTotale = 0;
        let blocageTotal = 0;
        let gardiensExposes = 0;
        for (const g of miens) {
          let u = 0;
          /* Un porteur a la couronne « en main » autant qu'un gardien qui se
             tient à côté d'elle : sans cette parité, poser la couronne à ses
             pieds rapportait 300 points sans rien changer. */
          if (couronnesLibres.some(a => Math.abs(a.r - g.r) + Math.abs(a.c - g.c) <= 1)
            || (PLAN_POIDS.depotLibre && characterCarriesCrown(g.id))) {
            u += PLAN_POIDS.utiliteRamassage;
          }
          if (!characterCarriesCrown(g.id)
            && porteursAmis.some(pg => Math.abs(pg.r - g.r) + Math.abs(pg.c - g.c) === 1)) {
            u += PLAN_POIDS.utiliteRelais;
          }
          let menaces = 0;
          for (const e of siens) {
            if (Math.abs(e.r - g.r) + Math.abs(e.c - g.c) !== 1) continue;
            const derriere = [e.r + (e.r - g.r), e.c + (e.c - g.c)];
            if (!isLand(derriere[0], derriere[1])) menaces++;
            if (characterCarriesCrown(e.id)) u += PLAN_POIDS.utiliteInterception;
          }
          if (menaces === 1) u += PLAN_POIDS.utiliteMenace;
          else if (menaces > 1) u += PLAN_POIDS.utiliteMenaceMultiple;

          u = Math.min(u, PLAN_POIDS.utiliteGardienMax);
          /* SURVIVABILITÉ : elle ne pondère que l'utilité, jamais la présence.
             Un infiltré qui tient vraiment vaut bien plus qu'un infiltré qu'une
             poussée renvoie aussitôt. */
          const gravite = lAdversaireJoue
            ? plannerGraviteExpulsion(playerId, g.r, g.c, !characterCarriesCrown(g.id)) : 0;
          u *= 1 - 0.65 * gravite;
          utiliteTotale += u;
          /* Un gardien éjectable coûte en soi, pas seulement son utilité — qui
             est souvent nulle : un gardien sans rôle garé au bord du vide ne
             coûtait RIEN. Or le perdre coûte une pose et un tempo pour le
             remplacer, et l'adversaire l'éjecte pour une seule carte. Le
             porteur a déjà son propre terme (porteurExpose). */
          if (!characterCarriesCrown(g.id)) {
            let role = 0;
            if (PLAN_POIDS.exposeRole) {
              if (villagesAdverses.some(({ cases }) => cases.some(([vr, vc]) => vr === g.r && vc === g.c))) role = 1;
              else if (couronnesLibres.some(a => Math.abs(a.r - g.r) + Math.abs(a.c - g.c) <= 1)
                || porteursAmis.some(pg => Math.abs(pg.r - g.r) + Math.abs(pg.c - g.c) === 1)) role = 0.5;
            }
            gardiensExposes += gravite * (1 + (PLAN_POIDS.exposeRole || 0) * role);
          }
        }
        if (adverse && PLAN_POIDS.cibleAdverse) {
          const cibles = siens.reduce((somme, g) => somme + plannerGraviteExpulsion(adverse.id, g.r, g.c, true), 0);
          ajouter("cibleAdverse", cibles * PLAN_POIDS.cibleAdverse, `${cibles.toFixed(2)} gardien(s) adverse(s) éjectable(s)`);
        }
        ajouter("gardiensExposes", -gardiensExposes * PLAN_POIDS.gardienExpose,
          `${gardiensExposes.toFixed(2)} gardien(s) éjectable(s), pondérés par la force requise`);
        /* Le blocage est tenu HORS de la pondération par survivabilité.
           Occuper une case de validation interdit le point dès maintenant,
           même si l adversaire éjecte ensuite le gardien — et l en chasser lui
           coûte une action. Pondérer ce terme par la fragilité revenait à
           renoncer au blocage précisément là où il est le plus utile : seul,
           en zone adverse.

           Il se compte PAR VILLAGE, pas par gardien. Un seul gardien
           adverse dans les trois cases d'un village y interdit la validation :
           un deuxième n'ajoute qu'une réserve contre l'expulsion, un troisième
           rien. Compté par gardien, le terme payait chaque occupant plein
           tarif — observé en self-play : cinq gardiens sur six campaient dans
           les villages adverses, les deux camps se neutralisaient et la partie
           s'arrêtait sur 0-0. */
        const menacesBloquees = [];
        for (const { cases, menace } of villagesAdverses) {
          const occupants = miens.filter(g => cases.some(([r, c]) => r === g.r && c === g.c)).length;
          if (!occupants) continue;
          menacesBloquees.push(menace);
          blocageTotal += PLAN_POIDS.blocageValidation * menace
            * (occupants > 1 ? 1 + PLAN_POIDS.blocageRedondance : 1);
        }
        ajouter("utiliteGardiens", utiliteTotale, `${miens.length} gardien(s)`);
        ajouter("blocageValidation", blocageTotal, `menace ${menacesBloquees.join(" / ") || 0}`);

        /* BLOCAGE SUBI : le miroir exact du terme précédent. Il manquait : un
           gardien adverse posté sur une case de MON village ne me coûtait
           rien, alors que le mien sur le sien rapportait jusqu'à 1 350. La
           note n'était plus à somme nulle, et chasser un bloqueur ne
           rapportait que ce qu'en dit l'utilité de mon pousseur. Partie du
           03/10 : mes gardiens ont tenu ses deux villages ((10,1) du tour 9
           au tour 22, (1,10) dès le 19) sans qu'il cherche à les en chasser,
           et il n'a jamais validé. Même pondération par la proximité de
           MES couronnes que la sienne par celle des siennes. */
        if (adverse && PLAN_POIDS.blocageSubi) {
          let subi = 0;
          const menacesSubies = [];
          for (const { cases, menace } of menacesParVillage(moi, marqueMoi, lieu => lieu.dm)) {
            const occupants = siens.filter(g => cases.some(([r, c]) => r === g.r && c === g.c)).length;
            if (!occupants) continue;
            menacesSubies.push(menace);
            subi += PLAN_POIDS.blocageValidation * menace
              * (occupants > 1 ? 1 + PLAN_POIDS.blocageRedondance : 1);
          }
          ajouter("blocageSubi", -subi * PLAN_POIDS.blocageSubi, `menace ${menacesSubies.join(" / ") || 0}`);
        }

        /* Défense de repli : être à portée du village menacé quand on ne le
           tient pas encore. */
        /* Village par village : tenir le village tranquille ne dispensait pas
           de défendre celui qu'un porteur approche (même défaite du 09/10). */
        if (adverse && minLui <= 4) {
          const menaces = villagesAdverses.filter(({ cases, distance }) => distance <= 4
            && !miens.some(g => cases.some(([r, c]) => r === g.r && c === g.c)));
          const aTenir = menaces.flatMap(({ cases }) => cases).filter(([r, c]) => isLand(r, c));
          if (aTenir.length) {
            const d = plannerDistanceEquipe(playerId, aTenir);
            const menace = Math.max(...menaces.map(v => v.menace));
            ajouter("presenceDefensive",
              menace * PLAN_POIDS.utiliteDefense * plannerProximite(d), `distance ${d}`);
          }
        }

        /* PLACE D'INTERVENTION (voir plannerPlaceIntervention) : pouvoir
           encore poser une île près de chaque village adverse, et en priver
           l'adversaire près des miens. Pondéré par la menace sur ce village,
           avec un fond de 0,3 : la place se perd bien avant qu'un porteur
           approche, et ne se reprend plus. */
        if (adverse && PLAN_POIDS.placeIntervention) {
          const table = PLAN_POIDS.placeInterventionTable || [0, 1];
          const valeurPlace = n => table[Math.min(n, table.length - 1)];
          let place = 0;
          const notes = [];
          for (const { cases, menace } of villagesAdverses) {
            const n = plannerPlaceIntervention(playerId, cases);
            place += PLAN_POIDS.placeIntervention * Math.max(0.3, menace) * valeurPlace(n);
            notes.push("moi " + n);
          }
          for (const { cases, menace } of menacesParVillage(moi, marqueMoi, lieu => lieu.dm)) {
            const n = plannerPlaceIntervention(adverse.id, cases);
            place -= PLAN_POIDS.placeIntervention * Math.max(0.3, menace) * valeurPlace(n);
            notes.push("lui " + n);
          }
          ajouter("placeIntervention", place, notes.join(" / "));
        }

        /* RESSOURCES : une carte doit être dépensée dès qu'elle crée plus de
           valeur que ce qu'elle vaut gardée (PLAN_POIDS.carteConservee).

           On ne compte QUE les cartes réellement conservables après le
           plafond de 5 par type. Une sixième MOVE ne verra jamais le tour
           suivant : lui donner une valeur de conservation revenait à payer
           l'IA pour garder une carte qui allait être défaussée de toute
           façon, et la dissuadait donc de s'en servir alors qu'elle ne
           coûtait rien. Cela ne l'oblige pas à la dépenser : si le seul
           usage possible abîme la position, la recherche préférera toujours
           terminer le tour et la perdre. */
        const cartes = plannerTotalConservable(playerId);
        const jouables = plannerTotalRessources(playerId);
        const rangs = PLAN_POIDS.carteConserveeRang;
        let valeurCartes = cartes;
        if (rangs) {
          const gardees = plannerRessourcesConservables(playerId);
          valeurCartes = ["MOVE", "PUSH", "MAGIC"].reduce((total, type) =>
            total + rangs.slice(0, gardees[type] || 0).reduce((a, b) => a + b, 0), 0);
        }
        ajouter("reserve", valeurCartes * PLAN_POIDS.carteConservee,
          cartes === jouables
            ? `${cartes} carte(s) conservable(s)`
            : `${cartes} conservable(s) sur ${jouables} jouable(s)`);
        /* Pas de bonus de potentiel proportionnel au NOMBRE de cartes : ce
           serait le bonus forfaitaire que le barème dénonce, et il récompense
           la thésaurisation. Le potentiel d une réserve, c est le plan qu elle
           permet — la recherche le trouve d elle-même en simulant les tours où
           ces cartes sont dépensées. Mesuré : avec ce bonus, l IA refusait de
           dépenser une grosse réserve pour aller valider. */
        ajouter("formesConsommees", -plannerCoutFormes(playerId));

        /* TERRAIN FONCTIONNEL : uniquement l'impact tactique de la géométrie,
           jamais la quantité de terrain. Deux conséquences concrètes suffisent
           — mes gardiens bougent-ils plus librement que les siens, et le
           plateau les rapproche-t-il des couronnes. */
        const mobilite = equipe => equipe.reduce((total, g) => {
          let libres = 0;
          for (const e of movementEdges(g.r, g.c)) {
            if (isLand(e.r, e.c) && !characterAt(e.r, e.c)) libres++;
          }
          return total + Math.min(libres, 4);
        }, 0);
        const mienne = miens.length ? mobilite(miens) / (miens.length * 4) : 0;
        const sienne = siens.length ? mobilite(siens) / (siens.length * 4) : 0;
        const fonctionnel = Math.max(-1, Math.min(1, mienne - sienne));
        ajouter("terrainFonctionnel", PLAN_POIDS.terrainFonctionnel * fonctionnel,
          `mobilité ${mienne.toFixed(2)} contre ${sienne.toFixed(2)}`);

        return valeur;
      }

      /* AUTOPSIE — candidats écartés par les plafonds de génération.

         Ce sont les coups que la recherche n a JAMAIS vus : ils meurent dans
         le pré-filtre, avant tout évaluateur. C est là que se joue une part des
         mauvaises décisions, pas dans la profondeur du faisceau. Renseigné
         uniquement sous autopsie. */
      let plannerCandidatsEcartes = null;

      /** Applique le plafond d un générateur en relevant ce quil sacrifie. */
      function plannerRetenir(options, plafond, categorie) {
        if (plannerCandidatsEcartes && options.length > plafond) {
          for (const rejete of options.slice(plafond)) {
            plannerCandidatsEcartes.push({ categorie, action: rejete });
          }
        }
        return options.slice(0, plafond);
      }

      const PLAN_CANDIDATS = {
        /* Larges À LA RACINE, serrés ensuite.

           La racine est la décision réelle : c'est là qu'une idée différente
           doit pouvoir entrer, et c'est à l'évaluateur de la départager, pas
           au pré-filtre. En profondeur, l'essentiel est déjà tranché et
           l'ouverture ne sert plus qu'à brûler du temps.

           move est le plafond TOTAL, moveParIntention celui de CHAQUE
           intention : c'est le second qui empêche dix variantes du même coup
           d'évincer une idée d'une autre nature. */
        racine: { move: 16, moveParIntention: 3, push: 8, magic: 8, pose: 10, poseSpawns: 3,
          poseTotal: 20, poseParIntention: 2 },
        /* En profondeur on resserre, mais jamais en dessous de ce que le
           planner avait avant l'ouverture de la racine : les enchaînements
           utiles — se placer puis transmettre, préparer puis pousser — se
           construisent au deuxième et au troisième niveau. Trop serrer ici
           coûte plus que ce que l'ouverture de la racine rapporte. */
        profond: { move: 10, moveParIntention: 2, push: 5, magic: 4, pose: 4, poseSpawns: 1,
          poseTotal: 8, poseParIntention: 1 },
        // Plafonds de la génération de candidats MAGIC, la seule qui simule
        // réellement chaque option pour la pré-classer (voir plus bas).
        magicRotationsMax: 36,
        magicMsMax: 25
      };

      /* Niveau courant de la recherche : 0 à la racine. Les générateurs y
         lisent quel jeu de plafonds appliquer. */
      let plannerNiveau = 0;
      function plafonds() {
        return plannerNiveau === 0 ? PLAN_CANDIDATS.racine : PLAN_CANDIDATS.profond;
      }

      /** Îles triées par intérêt tactique : celles qui portent un gardien ou
       *  une couronne, puis les plus proches du centre de l'action. Une
       *  rotation loin de tout ne change aucune distance utile. */
      function plannerIlesParInteret(playerId) {
        const points = [];
        state.characters.forEach(ch => points.push([ch.r, ch.c]));
        activeArtifacts().forEach(a => points.push([a.r, a.c]));
        if (!points.length) points.push([CENTER.r, CENTER.c]);
        return [...state.islands].sort((a, b) => plannerDistanceIle(a, points) - plannerDistanceIle(b, points));
      }

      function plannerDistanceIle(ile, points) {
        let meilleure = Infinity;
        for (const [cr, cc] of ile.cells) {
          for (const [pr, pc] of points) {
            const d = Math.abs(cr - pr) + Math.abs(cc - pc);
            if (d < meilleure) meilleure = d;
          }
        }
        return meilleure;
      }

      /* CHAMP DE DISTANCE depuis un jeu de cibles.

         aiLandDistanceToTargets relance un Dijkstra COMPLET à chaque
         interrogation. L'interroger pour chaque case atteignable et chaque
         intention revenait à plusieurs centaines de recherches par tour :
         mesuré sur une partie réelle, la médiane de décision était passée de
         814 à 2345 ms, et 14 tours sur 40 partaient en repli.

         Une seule propagation, depuis toutes les cibles à la fois, donne la
         distance de TOUTES les cases. Le graphe étant non orienté et de coûts
         symétriques, la distance case → cibles est celle que l'on propage
         cibles → case. Cinq propagations par tour remplacent donc les
         centaines de recherches — c'est moins cher que le code d'origine, qui
         en faisait déjà une par case. */
      function plannerChampDistance(cibles) {
        const champ = new Map();
        const file = [];
        for (const [r, c] of cibles || []) {
          if (!inside(r, c) || !isLand(r, c)) continue;
          const k = key(r, c);
          if (champ.has(k)) continue;
          champ.set(k, 0);
          file.push({ r, c, cout: 0 });
        }

        /* Coûts entiers (1 ou 2) : une file par coût remplace la recherche du
           minimum dans une file unique (quadratique). Mêmes distances. */
        const files = [file];
        for (let niveau = 0; niveau < files.length; niveau++) {
          const courante = files[niveau];
          if (!courante) continue;
          for (let i = 0; i < courante.length; i++) {
            const actuel = courante[i];
            if (actuel.cout > (champ.get(key(actuel.r, actuel.c)) ?? Infinity)) continue;
            for (const arete of movementEdges(actuel.r, actuel.c)) {
              if (!isLand(arete.r, arete.c)) continue;
              const k = key(arete.r, arete.c);
              const cout = actuel.cout + arete.cost;
              if (cout >= (champ.get(k) ?? Infinity)) continue;
              champ.set(k, cout);
              (files[cout] ||= []).push({ r: arete.r, c: arete.c, cout });
            }
          }
        }
        return champ;
      }

      /** Lecture d'un champ, avec le même repli qu'aiLandDistanceToTargets pour
       *  une case injoignable — sans quoi les indices ne seraient plus
       *  comparables entre intentions. */
      function plannerLireChamp(champ, cibles, r, c) {
        const valeur = champ.get(key(r, c));
        if (valeur !== undefined) return valeur;
        if (!cibles.length) return 99;
        return 30 + Math.min(...cibles.map(([tr, tc]) => Math.abs(r - tr) + Math.abs(c - tc)));
      }

      function plannerCandidatsMove(playerId) {
        const budget = availableActionCount("MOVE", state.players[playerId]);
        if (budget < 1) return [];
        const options = [];
        // Une seule fois pour toute la passe, et non par case examinée.
        const budgetAdverse = plannerBudgetAdverse(playerId);
        const porteesAdverses = plannerPorteesAdverses(playerId, budgetAdverse.move);
        const menaceCache = new Map();
        const menaceEn = (mr, mc) => {
          const k = key(mr, mc);
          if (!menaceCache.has(k)) {
            menaceCache.set(k, plannerMenaceExpulsion(playerId, mr, mc,
              { move: budgetAdverse.move, push: budgetAdverse.push, portees: porteesAdverses }));
          }
          return menaceCache.get(k);
        };
        // Deux gardiens partagent souvent une intention : le champ est calculé
        // une fois par jeu de cibles, pas une fois par gardien.
        const champs = new Map();
        const champPour = intention => {
          const signature = intention.cibles.map(([r, c]) => key(r, c)).sort().join("|");
          if (!champs.has(signature)) champs.set(signature, plannerChampDistance(intention.cibles));
          return champs.get(signature);
        };

        for (const gardien of plannerGardiensDe(playerId)) {
          const porte = characterCarriesCrown(gardien.id);
          const intentions = plannerIntentionsGardien(playerId, gardien);

          /* Les chemins ne dépendent pas de l'intention : ils sont calculés une
             seule fois, puis notés autant de fois qu'il y a d'intentions. */
          /* movementRange fait DÉJÀ un Dijkstra et accroche le coût de chaque
             case à son résultat. Rappeler shortestMovementPath case par case
             relançait donc un Dijkstra COMPLET — avec un tri dans sa boucle —
             pour un coût déjà connu : plusieurs centaines de recherches par
             génération, mesurées à 360 ms quand le budget entier vaut 350.

             Le planner n'a besoin que du coût, jamais du tracé : le chemin est
             recalculé à l'exécution, une seule fois, par aiPerformMove. */
          const portee = movementRange(gardien, budget);
          const couts = portee.costs || new Map();
          const atteignables = [];
          for (const cle of portee) {
            const cout = couts.get(cle);
            if (!Number.isFinite(cout) || cout <= 0) continue;
            const [r, c] = cle.split(',').map(Number);
            atteignables.push({ r, c, cout });
          }
          if (!atteignables.length) continue;

          /* Un seul tri global gardait les huit meilleurs coups toutes
             intentions confondues : ils partaient donc tous au même endroit, et
             92 % des déplacements mouraient là — mesuré sur une partie réelle.

             Chaque intention garde désormais ses propres places. La recherche
             se voit ainsi toujours proposer au moins un coup pour chaque
             capacité que la position offre, et c'est l'évaluateur qui tranche
             — ce qu'il ne pouvait pas faire sur un coup jamais généré. */
          for (const intention of intentions) {
            const champ = champPour(intention);
            const depart = plannerLireChamp(champ, intention.cibles, gardien.r, gardien.c);
            const parIntention = [];

            for (const { r, c, cout } of atteignables) {
              /* Indice de pré-tri seulement : progression vers l'intention,
                 capture immédiate, mise en sécurité. Volontairement grossier —
                 il ne fait que décider quels coups méritent d'être simulés. */
              const arrivee = plannerLireChamp(champ, intention.cibles, r, c);
              let indice = (depart - arrivee) * 10 - cout;
              if (looseArtifactAt(r, c) && !porte) indice += 60;
              if (porte && isCrownValidationCell(state.players[playerId], r, c)) indice += 120;
              // Atteindre la case visée, et pas seulement s'en rapprocher.
              if (arrivee === 0) indice += 80;
              /* Un repli doit pouvoir être PROPOSÉ, sinon l'anticipation
                 adverse n'aura rien à départager : on ne peut pas choisir un
                 coup qui n'a jamais été généré. La menace est ici la version
                 élargie, qui voit venir une poussée préparée. */
              if (porte) {
                const menaceDepart = menaceEn(gardien.r, gardien.c);
                const menaceArrivee = menaceEn(r, c);
                if (menaceDepart && !menaceArrivee) indice += 140;
                else if (!menaceDepart && menaceArrivee) indice -= 140;
              }

              parIntention.push({ type: "MOVE", charId: gardien.id, r, c, cost: cout, indice, but: intention.but });
            }

            parIntention.sort((a, b) => b.indice - a.indice);
            options.push(...plannerRetenir(parIntention, plafonds().moveParIntention, "MOVE"));
          }
        }

        /* Un même coup peut servir deux intentions : on ne le simule qu'une
           fois, en lui laissant sa meilleure justification. */
        const parCase = new Map();
        for (const o of options) {
          const k = `${o.charId}:${o.r},${o.c}`;
          const connu = parCase.get(k);
          if (!connu || o.indice > connu.indice) parCase.set(k, o);
        }
        const uniques = [...parCase.values()];
        uniques.sort((a, b) => b.indice - a.indice);
        return plannerRetenir(uniques, plafonds().move, "MOVE");
      }


      /* INTENTIONS D'UN GARDIEN.

         Cette fonction décidait auparavant d'un objectif UNIQUE par cascade de
         retours : dès qu'une couronne libre traînait quelque part, elle était
         la seule destination de tous les gardiens. Les cases de validation
         adverses n'y figuraient dans aucune branche, et se poster à côté de son
         propre porteur non plus.

         Conséquence mesurée sur une partie réelle : le blocage d'un village
         adverse n'a jamais été proposé une seule fois, et une seule passe a été
         jouée en vingt-deux tours. Ce n'était pas l'évaluateur qui refusait ces
         coups — il ne les voyait jamais, faute d'être générés.

         On renvoie donc l'UNION des intentions que la position rend
         pertinentes. Chacune recevra ses propres candidats, si bien qu'aucune
         ne peut plus étouffer les autres. */
      function plannerIntentionsGardien(playerId, gardien) {
        const intentions = [];
        const moi = state.players[playerId];
        const adverse = plannerAdversaire(playerId);
        const porte = characterCarriesCrown(gardien.id);
        const ajouter = (but, cibles) => {
          const utiles = (cibles || []).filter(([r, c]) => Number.isFinite(r) && Number.isFinite(c));
          if (utiles.length) intentions.push({ but, cibles: utiles });
        };

        if (porte) {
          // Porter, c'est aller marquer.
          ajouter("validation", aiValidationTargetsForPlayer(moi));
        } else {
          const libres = activeArtifacts().filter(a => a.carrierId === null).map(a => [a.r, a.c]);
          ajouter("couronne", libres);
          if ((state.couronnesEnAttente || []).length) ajouter("sanctuaire", [[CENTER.r, CENTER.c]]);
        }

        const porteurAdverse = adverse && activeArtifacts()
          .map(a => a.carrierId ? characterById(a.carrierId) : null)
          .find(pt => pt && pt.player !== playerId);

        if (porteurAdverse) {
          // Intercepter : se mettre en position de pousser le porteur adverse.
          ajouter("interception", orthogonalNeighbors(porteurAdverse.r, porteurAdverse.c)
            .filter(([r, c]) => isLand(r, c)));
          /* BLOQUER : occuper une des trois cases du village adverse y interdit
             toute validation (règle V67). C'est le coup défensif le plus fort
             du jeu, et il n'était jamais généré. */
          ajouter("blocage", crownValidationCellsForPlayer(adverse).filter(([r, c]) => isLand(r, c)));
        }

        /* RELAIS : se porter à côté d'un allié pour que la couronne passe de
           main en main — gratuitement. Sans cette intention, la configuration
           ne se formait que par accident. */
        const allies = plannerGardiensDe(playerId).filter(g => g.id !== gardien.id);
        const partenaires = porte
          ? allies.filter(g => !characterCarriesCrown(g.id))
          : allies.filter(g => characterCarriesCrown(g.id));
        const casesRelais = [];
        partenaires.forEach(g => orthogonalNeighbors(g.r, g.c)
          .filter(([r, c]) => isLand(r, c))
          .forEach(cell => casesRelais.push(cell)));
        ajouter("relais", casesRelais);

        /* PRÉPARER UNE POUSSÉE : se poster face à un gardien adverse adossé
           au vide. Sans cette intention, l'IA ne se met en position d'éjecter
           que par hasard, en poursuivant un autre but. */
        if (adverse) {
          const postes = [];
          /* Poussée LONGUE : le vide peut être plusieurs cases plus loin, au
             bout d'un bloc de gardiens. Partie du 30/09, tour 5 : deux
             gardiens alignés éjectés d'une poussée de force 4 depuis (5,2) —
             case jamais proposée, ni à l'IA ni à sa lecture de la riposte. */
          const forceMax = PLAN_POIDS.pousseeLongueCandidate
            ? Math.min(5, availableActionCount("PUSH", moi)) : 1;
          for (const ennemi of plannerGardiensDe(adverse.id)) {
            for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
              // Se placer du côté opposé au vide : c'est de là qu'on pousse.
              const poste = [ennemi.r - dr, ennemi.c - dc];
              if (!isLand(poste[0], poste[1])) continue;
              if (!isLand(ennemi.r + dr, ennemi.c + dc)) { postes.push(poste); continue; }
              for (let force = 2; force <= forceMax; force++) {
                const plan = resoudrePousseeBloc(ennemi.r, ennemi.c, dr, dc, force);
                if (plan && plan.mouvements.some(mv => mv.chute && mv.id === ennemi.id)) {
                  postes.push(poste);
                  break;
                }
              }
            }
          }
          ajouter("poussee", postes);
        }

        /* POUSSER UNE COURONNE vers mon village : se poster derrière elle, du
           côté opposé. Une couronne poussée ne tombe jamais — elle survole le
           vide — et le pousseur n'a pas à la porter : elle progresse sans
           exposer de porteur, et le gardien reste placé où il sert. Sans cette
           intention, une couronne n'était poussée que si un gardien se
           trouvait déjà à côté, par hasard. */
        if (PLAN_POIDS.pousseeCouronne && availableActionCount("PUSH", moi) > 0) {
          const villages = crownValidationCellsForPlayer(moi);
          const versVillage = (r, c) => Math.min(...villages.map(([vr, vc]) => Math.abs(vr - r) + Math.abs(vc - c)));
          const postes = [];
          for (const a of activeArtifacts()) {
            if (a.carrierId !== null || !Number.isFinite(a.r)) continue;
            for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
              if (versVillage(a.r + dr, a.c + dc) >= versVillage(a.r, a.c)) continue;
              const poste = [a.r - dr, a.c - dc];
              if (isLand(poste[0], poste[1])) postes.push(poste);
            }
          }
          ajouter("pousseeCouronne", postes);
        }

        /* SÉCURISER LE PORTEUR : s'éloigner de toute portée adverse. Le bonus
           de repli existant ne joue qu'à l'intérieur d'une autre intention, et
           pouvait donc ne jamais entrer dans ses places. */
        if (porte && adverse) {
          const ennemis = plannerGardiensDe(adverse.id);
          const sures = [];
          for (let r = 0; r < GRID; r++) {
            for (let c = 0; c < GRID; c++) {
              if (!isLand(r, c) || characterAt(r, c)) continue;
              if (ennemis.some(e => Math.abs(e.r - r) + Math.abs(e.c - c) <= 2)) continue;
              sures.push([r, c]);
            }
          }
          ajouter("securite", sures);
        }

        // Filet : un gardien sans intention dérive vers le centre.
        if (!intentions.length) ajouter("centre", [[CENTER.r, CENTER.c]]);
        return intentions;
      }

      /* Repère de DISTANCE pour classer les rotations de magie — pas une
         décision. Volontairement bon marché et en cascade : mesurer() est
         rappelé à chaque rotation simulée, et il ne s'agit ici que de savoir si
         une rotation rapproche l'équipe de ce qui compte, non de choisir un
         coup. Les intentions, elles, servent à générer des coups.  */
      function plannerCiblesReference(playerId) {
        const libres = activeArtifacts().filter(a => a.carrierId === null).map(a => [a.r, a.c]);
        if (libres.length) return libres;
        if ((state.couronnesEnAttente || []).length) return [[CENTER.r, CENTER.c]];
        const adverse = plannerAdversaire(playerId);
        const porteurAdverse = adverse && activeArtifacts()
          .map(a => a.carrierId ? characterById(a.carrierId) : null)
          .find(pt => pt && pt.player !== playerId);
        if (porteurAdverse) {
          const autour = orthogonalNeighbors(porteurAdverse.r, porteurAdverse.c).filter(([r, c]) => isLand(r, c));
          if (autour.length) return autour;
        }
        return [[CENTER.r, CENTER.c]];
      }

      /* Catapulte (option, rules-core.js) : lancer un allié collé. Une option
         par force qui fait atterrir debout ; jamais un vol dans le vide. Le
         pré-classement ne fait que trier : le résultat est jugé par la
         recherche, qui applique le même noyau (applyPushCore). */
      function plannerCandidatsCatapulte(playerId, pousseur, cible, budget, options) {
        if (!catapulteActive() || state.catapulteCeTour) return;
        const dr = cible.r - pousseur.r;
        const dc = cible.c - pousseur.c;
        const porteur = characterCarriesCrown(cible.id);
        const villages = crownValidationCellsForPlayer(state.players[playerId]);
        const versVillage = (vr, vc) => Math.min(...villages.map(([a, b]) => Math.abs(a - vr) + Math.abs(b - vc)));
        for (let force = 1; force <= budget; force++) {
          const plan = resoudreCatapulte(pousseur, cible.r, cible.c, dr, dc, force);
          if (!plan || plan.mouvements.some(mv => mv.chute && String(mv.id) === String(cible.id))) continue;
          let indice = 6 - force;
          const [ar, ac] = plan.arrivee;
          const gain = versVillage(cible.r, cible.c) - versVillage(ar, ac);
          if (porteur) indice += 20 * gain;
          if (!porteur && looseArtifactAt(ar, ac)) indice += 50;
          plan.mouvements.forEach(mv => {
            const g = mv.kind === "char" && mv.chute ? characterById(mv.id) : null;
            if (g) indice += memeEquipe(g.player, playerId) ? -120 : 90;
          });
          options.push({ type: "PUSH", pusherId: pousseur.id, r: cible.r, c: cible.c, force, indice,
            catapulte: true, ejection: plan.chutes > 0 });
        }
      }

      function plannerCandidatsPush(playerId) {
        const budget = availableActionCount("PUSH", state.players[playerId]);
        if (budget < 1) return [];
        const options = [];

        for (const pousseur of plannerGardiensDe(playerId)) {
          if (gardienLanceCeTour(pousseur)) continue;
          for (const [r, c] of orthogonalNeighbors(pousseur.r, pousseur.c)) {
            const cible = characterAt(r, c);
            const couronne = cible ? null : looseArtifactAt(r, c);
            if (!cible && !couronne) continue;
            if (cible && cible.player === playerId) {
              plannerCandidatsCatapulte(playerId, pousseur, cible, budget, options);
              continue;
            }

            /* Règle V67 : aucune force n'est refusée, elle règle seulement la
               distance parcourue par le bloc. Toutes les forces ne produisent
               pas pour autant des positions différentes — une fois la cible
               jetée hors du plateau, pousser plus fort ne change rien qu'une
               carte dépensée en trop.

               On ne retient donc que la plus PETITE force menant à chaque
               résultat distinct. La recherche y gagne deux fois : moins de
               branches à explorer, et jamais de gaspillage de cartes. */
            const dr = r - pousseur.r;
            const dc = c - pousseur.c;
            const dejaVus = new Set();
            for (let force = 1; force <= budget; force++) {
              const plan = resoudrePousseeBloc(r, c, dr, dc, force);
              if (!plan) continue;
              const empreinte = plan.mouvements
                .map(mv => `${mv.kind}:${mv.id}:${mv.to}:${mv.chute ? 1 : 0}`)
                .join('|');
              if (dejaVus.has(empreinte)) continue;
              dejaVus.add(empreinte);

              // Indice grossier : viser un porteur, ou une couronne, compte plus.
              let indice = 10 - force;
              if (cible && characterCarriesCrown(cible.id)) indice += 70;
              if (couronne) indice += 40;
              /* Le sens compte : une couronne poussée vers mon village vaut
                 un coup, poussée vers le sien un cadeau. Distance à vol
                 d'oiseau, la couronne survolant le vide. */
              if (PLAN_POIDS.pousseeCouronne) {
                const villages = crownValidationCellsForPlayer(state.players[playerId]);
                const versVillage = (vr, vc) => Math.min(...villages.map(([a, b]) => Math.abs(a - vr) + Math.abs(b - vc)));
                for (const mv of plan.mouvements) {
                  if (mv.kind !== "crown") continue;
                  indice += 15 * (versVillage(mv.from[0], mv.from[1]) - versVillage(mv.to[0], mv.to[1]));
                }
              }
              // Une poussée qui retire réellement un gardien vaut mieux qu'un
              // simple décalage : c'est le résultat qui le dit, pas la position.
              if (plan.chutes) indice += 90;
              options.push({ type: "PUSH", pusherId: pousseur.id, r, c, force, indice,
                ejection: !!(cible && plan.chutes) });
            }
          }
        }

        /* Murs étoilés (murs.js) : pousser un mur, de face (il balaie la file
           devant lui) ou dans sa longueur. Une option par force qui le fait
           réellement avancer d'autant. */
        if (mursActifs()) {
          for (const pousseur of plannerGardiensDe(playerId)) {
            for (const option of optionsPousseeMur(pousseur, budget)) {
              const chutes = (option.apercu.gardiens || []).length < state.characters.length
                ? state.characters.filter(g => !option.apercu.gardiens.some(x => x.id === g.id)) : [];
              let indice = 4 - option.force;
              chutes.forEach(g => { indice += g.player === playerId ? -120 : 90; });
              options.push({ type: "POUSSER_MUR", murId: option.murId, pusherId: pousseur.id, force: option.force, indice });
            }
          }
        }

        options.sort((a, b) => b.indice - a.indice);
        return plannerRetenir(options, plafonds().push, "PUSH");
      }

      /* La magie est une TRANSFORMATION DU GRAPHE, pas un bonus local de
         contacts de terrain. Chaque rotation est donc pré-classée par son effet
         réel sur les distances qui comptent : celle de mon porteur vers sa
         validation, et celle du porteur adverse vers la sienne. Une rotation
         qui ne change aucune de ces deux quantités ne mérite pas d'être
         simulée, quelle que soit sa géométrie. */
      /* Générations MAGIE arrêtées par leur plafond de temps depuis le début
         du tour en cours (voir plannerChercherPlanRobuste). */
      let plannerCoupuresMagie = 0;

      function plannerCandidatsMagic(playerId) {
        const budget = availableActionCount("MAGIC", state.players[playerId]);
        if (budget < 1) return [];
        const adverse = plannerAdversaire(playerId);
        const options = [];

        const mesurer = () => {
          const monPorteur = plannerGardiensDe(playerId).find(g => characterCarriesCrown(g.id));
          const porteurAdverse = adverse
            ? plannerGardiensDe(adverse.id).find(g => characterCarriesCrown(g.id))
            : null;
          const objectifs = plannerCiblesReference(playerId);
          return {
            moi: monPorteur
              ? aiLandDistanceToTargets(monPorteur.r, monPorteur.c, aiValidationTargetsForPlayer(state.players[playerId]))
              : plannerDistanceEquipe(playerId, objectifs),
            adverse: porteurAdverse && adverse
              ? aiLandDistanceToTargets(porteurAdverse.r, porteurAdverse.c, aiValidationTargetsForPlayer(adverse))
              : Infinity
          };
        };

        const avant = mesurer();
        const libres = activeArtifacts().filter(a => a.carrierId === null);
        const distance = (r, c, cibles) => cibles.length
          ? Math.min(...cibles.map(([tr, tc]) => Math.abs(r - tr) + Math.abs(c - tc))) : 0;
        const villages = aiValidationTargetsForPlayer(state.players[playerId]);
        const allies = plannerGardiensDe(playerId).filter(g => !characterCarriesCrown(g.id));
        const ennemis = adverse ? plannerGardiensDe(adverse.id) : [];
        const gainTransport = rotation => {
          let gain = -Infinity;
          for (const m of rotation.artifactMoves || []) {
            const a = m.artifact;
            if (a.r === m.r && a.c === m.c) continue;
            const positions = gardiens => gardiens.map(g => {
              const mouvement = rotation.characterMoves.find(x => x.char.id === g.id);
              return mouvement ? [mouvement.r, mouvement.c] : [g.r, g.c];
            });
            gain = Math.max(gain,
              distance(a.r, a.c, villages) - distance(m.r, m.c, villages),
              distance(a.r, a.c, allies.map(g => [g.r, g.c])) - distance(m.r, m.c, positions(allies)),
              distance(m.r, m.c, positions(ennemis)) - distance(a.r, a.c, ennemis.map(g => [g.r, g.c])));
          }
          return gain;
        };
        /* Borne DURE. Chaque rotation candidate est évaluée en clonant l'état
           et en la simulant : sans plafond, le coût est île × case × 3, et il
           explose dès que le plateau se remplit. Mesuré : une partie complète
           se figeait au tour 28, la génération de candidats dépassant à elle
           seule le budget de toute la recherche — le plafond de temps n'était
           vérifié qu'ENTRE les nœuds, jamais à l'intérieur.

           On limite donc le nombre de rotations examinées et on relit l'heure
           en cours de route. Les îles proches de l'action sont examinées
           d'abord : une rotation lointaine ne change presque jamais une
           distance utile. */
        const echeance = plannerHorloge()
          + (plannerDeterministe() ? PLAN_SECURITE.magieMs * plannerSecurite() : PLAN_CANDIDATS.magicMsMax);
        let examinees = 0;
        const ilesTriees = plannerIlesParInteret(playerId);
        const porteCouronneLibre = ile => libres.some(a => ile.cells.some(([r, c]) => r === a.r && c === a.c));
        ilesTriees.sort((a, b) => Number(porteCouronneLibre(b)) - Number(porteCouronneLibre(a)));

        for (const ile of ilesTriees) {
          if (examinees >= (PLAN_POIDS.magieRotationsMax || PLAN_CANDIDATS.magicRotationsMax)) break;
          if (plannerHorloge() > echeance) { plannerCoupuresMagie++; break; }
          for (const [pr, pc] of ile.cells) {
            if (examinees >= (PLAN_POIDS.magieRotationsMax || PLAN_CANDIDATS.magicRotationsMax)) break;
            if (plannerHorloge() > echeance) { plannerCoupuresMagie++; break; }
            for (const pas of [1, 2, 3]) {
              if (examinees >= (PLAN_POIDS.magieRotationsMax || PLAN_CANDIDATS.magicRotationsMax)) break;
              if (plannerHorloge() > echeance) { plannerCoupuresMagie++; break; }
              examinees++;
              const direction = pas === 3 ? -1 : 1;
              const tours = pas === 3 ? 1 : pas;
              const rotation = calculateIslandRotationAroundPivot(ile, pr, pc, direction, tours);
              if (!rotation?.valid) continue;
              const transport = gainTransport(rotation);

              // Impact mesuré sur le graphe, en simulant réellement la rotation.
              const clone = cloneStateForSimulation();
              const impact = withSimulatedState(clone, () => {
                const ileClone = state.islands.find(i => i.id === ile.id);
                const rot = calculateIslandRotationAroundPivot(ileClone, pr, pc, direction, tours);
                if (!rot?.valid) return null;
                applyMagicRotationCore(ile.id, rot);
                return avecGrilleTerre(mesurer);
              });
              if (!impact) continue;

              const gainMoi = plannerProximite(impact.moi) - plannerProximite(avant.moi);
              const gainContre = plannerProximite(avant.adverse) - plannerProximite(impact.adverse);
              const indice = (gainMoi + gainContre) * 100;
              const candidat = {
                type: "MAGIC", islandId: ile.id, pivot: [pr, pc],
                direction, turns: tours, indice, transport
              };
              if (Math.abs(indice) < 1 && !Number.isFinite(transport)) {
                if (plannerCandidatsEcartes) plannerCandidatsEcartes.push({ categorie: "MAGIC", action: candidat });
                continue;
              }
              options.push(candidat);
            }
          }
        }

        /* Murs étoilés (murs.js) : sur une île qui porte un mur, tourner le
           mur seul ou l'île avec lui. Mêmes mesures que pour une île ; un
           résultat déjà vu (même mur, même île) n'est pas recompté. */
        if (mursActifs()) {
          const vus = new Set();
          for (const ile of state.islands) {
            if (!mursPortesParIle(ile).length) continue;
            for (const [pr, pc] of ile.cells) {
              for (const mode of ["mur", "deux"]) {
                for (const pas of [1, 2, 3]) {
                  if (plannerHorloge() > echeance) break;
                  const plan = planMagieMurs(ile, [pr, pc], pas, mode);
                  if (!plan?.valid) continue;
                  const cle = mode + plan.murs.map(m => `${m.apres.o}${m.apres.i},${m.apres.j},${m.apres.n}`).join("|")
                    + (plan.rotation ? JSON.stringify(plan.rotation.absCells) : "");
                  if (vus.has(cle)) continue;
                  vus.add(cle);
                  const direction = pas === 3 ? -1 : 1;
                  const tours = pas === 3 ? 1 : pas;
                  const candidat = { type: "MAGIC", islandId: ile.id, pivot: [pr, pc], direction, turns: tours, mode };
                  const impact = withSimulatedState(cloneStateForSimulation(), () =>
                    appliquerActionNoyau(candidat) ? avecGrilleTerre(mesurer) : null);
                  if (!impact) continue;
                  const gainMoi = plannerProximite(impact.moi) - plannerProximite(avant.moi);
                  const gainContre = plannerProximite(avant.adverse) - plannerProximite(impact.adverse);
                  candidat.indice = (gainMoi + gainContre) * 100;
                  if (Math.abs(candidat.indice) < 1) continue;
                  options.push(candidat);
                }
              }
            }
          }
        }

        options.sort((a, b) => b.indice - a.indice);
        // Quelques places dans le plafond existant, sans bonus à l'évaluateur.
        // Même un transport neutre peut préparer un ramassage ou un relais.
        const transports = options.filter(a => Number.isFinite(a.transport))
          .sort((a, b) => b.transport - a.transport || b.indice - a.indice)
          .slice(0, plannerNiveau === 0 ? 2 : 1);
        return plannerRetenir([...transports, ...options.filter(a => !transports.includes(a))], plafonds().magic, "MAGIC");
      }

      /* L'adversaire est-il assez près de marquer pour que se poser sur son
         village vaille mieux que suivre l'action ? Même signal que celui qui
         pondère la défense dans l'évaluateur : sans porteur adverse proche de
         SES cases de validation, il n'y a rien à contester. */
      function plannerMenaceValidationAdverse(playerId) {
        const adverse = plannerAdversaire(playerId);
        if (!adverse) return false;
        return (state.characters || []).some(char =>
          char.player === adverse.id
          && characterCarriesCrown(char.id)
          && aiValidationDistanceForPlayer(adverse, char.r, char.c) <= 3
        );
      }

      /* INTENTIONS D'UNE POSE.

         Une pose n'est pas l'extension du territoire déjà construit : la
         règle autorise une forme n'importe où sur le plateau, entièrement
         isolée au milieu du vide. Tant qu'on est sous le plafond de gardiens,
         la vraie question n'est donc pas « où agrandir » mais « quel gardien
         puis-je créer, où, et que pourra-t-il faire ? ».

         Le pré-classement historique répond à une question unique — la
         distance à UNE cible automatique, plus la distance à mes propres
         gardiens. Ses dix meilleures poses se regroupent donc autour du même
         point, tout près de là où je suis déjà. Une pose isolée à l'autre
         bout du plateau, fût-elle décisive, mourait avant d'atteindre
         l'évaluateur.

         On garde ce classement — il reste une famille parmi d'autres — et on
         lui adjoint une famille par capacité que la position rend
         pertinente, chacune avec ses propres places. */
      function plannerIntentionsPose(playerId) {
        const intentions = [];
        if (!poseCreeGardien(playerId)) return intentions;
        const moi = state.players[playerId];
        const adverse = plannerAdversaire(playerId);
        const ajouter = (but, cibles, contact) => {
          const utiles = (cibles || []).filter(([r, c]) => Number.isFinite(r) && Number.isFinite(c));
          if (utiles.length) intentions.push({ but, cibles: utiles, contact: contact || 0 });
        };

        /* `contact` = distance IDÉALE entre la case d'apparition et la cible.
           Ramasser une couronne veut un gardien À CÔTÉ d'elle (1) ; bloquer
           un village veut un gardien DESSUS (0). */
        const libres = activeArtifacts().filter(a => a.carrierId === null).map(a => [a.r, a.c]);
        ajouter("couronne", libres, 1);

        /* RÉCEPTION : une couronne poussée survole le vide et se pose sur sa
           case d'arrivée si c'est de la terre. Poser l'île LÀ, avant la
           poussée, l'envoie loin d'un coup — puis une rotation magique ou un
           gardien lointain la reprend. Aucune intention ne visait ces cases :
           la combinaison n'était jamais examinée, quel que soit le budget. */
        /* La couronne n'a pas besoin d'être déjà au sol : mon porteur la dépose
           gratuitement sur une case voisine, puis la pousse depuis sa case.
           Sur la terre, elle glisse : l'île sert alors à faire apparaître un
           gardien À CÔTÉ de sa case d'arrivée, qui la ramasse gratuitement. */
        if (PLAN_POIDS.poseReception) {
          const force = availableActionCount("PUSH", moi);
          const auVide = [], surTerre = [];
          const lancer = (cr, cc, dr, dc) => {
            for (let f = 1; f <= force; f++) {
              const r = cr + dr * f, c = cc + dc * f;
              if (!inside(r, c)) break;
              if (!isLand(r, c)) auVide.push([r, c]);
              else if (characterAt(r, c) || looseArtifactAt(r, c)) break;
              else surTerre.push([r, c]);
            }
          };
          for (const a of activeArtifacts()) {
            const porteur = a.carrierId !== null ? characterById(a.carrierId) : null;
            if (porteur && porteur.player === playerId) {
              // Dépôt gratuit sur une case voisine libre, poussée depuis le porteur.
              for (const [xr, xc] of orthogonalNeighbors(porteur.r, porteur.c)) {
                if (!isLand(xr, xc) || characterAt(xr, xc) || looseArtifactAt(xr, xc)) continue;
                lancer(xr, xc, xr - porteur.r, xc - porteur.c);
              }
              continue;
            }
            if (a.carrierId !== null) continue;
            for (const pousseur of plannerGardiensDe(playerId)) {
              const dr = a.r - pousseur.r, dc = a.c - pousseur.c;
              if (Math.abs(dr) + Math.abs(dc) !== 1) continue;
              lancer(a.r, a.c, dr, dc);
            }
          }
          ajouter("reception", auVide, 1);
          // Au vide, l'île doit COUVRIR la case d'arrivée, pas seulement la jouxter.
          const reception = intentions.find(i => i.but === "reception");
          if (reception) reception.couvrir = true;
          ajouter("receptionTerre", surTerre, 1);
        }
        if ((state.couronnesEnAttente || []).length) ajouter("sanctuaire", [[CENTER.r, CENTER.c]], 1);

        if (adverse) {
          ajouter("blocage", crownValidationCellsForPlayer(adverse), 0);
          const porteurAdverse = activeArtifacts()
            .map(a => a.carrierId ? characterById(a.carrierId) : null)
            .find(pt => pt && pt.player !== playerId);
          if (porteurAdverse) ajouter("interception", [[porteurAdverse.r, porteurAdverse.c]], 1);

          // Une poussée immédiate peut déplacer un bloc sans chute. Sans
          // carte PUSH, conserver seulement la préparation historique au bord.
          const postes = [];
          const peutPousser = availableActionCount("PUSH", moi) > 0;
          for (const ennemi of plannerGardiensDe(adverse.id)) {
            for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
              if (!peutPousser && isLand(ennemi.r + dr, ennemi.c + dc)) continue;
              const r = ennemi.r - dr, c = ennemi.c - dc;
              if (inside(r, c) && !isLand(r, c) && !characterAt(r, c)) postes.push([r, c]);
            }
          }
          ajouter("poussee", postes, 0);
        }

        /* RELAIS et DÉFENSE de mon propre porteur : un gardien qui surgit à
           côté de lui reprend la couronne gratuitement, ou la relaie. */
        const porteursAmis = plannerGardiensDe(playerId).filter(g => characterCarriesCrown(g.id));
        if (porteursAmis.length) {
          ajouter("relais", porteursAmis.map(g => [g.r, g.c]), 1);
          ajouter("defense", crownValidationCellsForPlayer(moi), 0);
        }

        return intentions;
      }

      /* Toutes les poses légales, sans coupe. findAutomaticIslandPlacement les
         énumère et les trie DÉJÀ intégralement à chaque appel : demander la
         liste entière ne coûte donc rien de plus que d'en demander dix. */
      const PLAN_POSE_ENUM_MAX = 100000;

      // Départager les apparitions équivalentes seulement sur les poses
      // présélectionnées, avec le terrain réellement créé et les règles actives.
      function plannerSpawnMoinsExpose(playerId, pose, intention, initial) {
        if (!poseCreeGardien(playerId) || !plannerAdversaire(playerId)) return initial;
        const ecart = cellule => Math.abs(Math.min(...intention.cibles.map(([r, c]) =>
          Math.abs(cellule[0] - r) + Math.abs(cellule[1] - c))) - intention.contact);
        const reference = ecart(initial);
        const equivalentes = pose.cells.filter(cellule =>
          (cellule[0] !== initial[0] || cellule[1] !== initial[1])
          && !characterAt(cellule[0], cellule[1]) && ecart(cellule) === reference);
        if (!equivalentes.length) return initial;
        for (const spawn of [initial, ...equivalentes]) {
          const clone = cloneStateForSimulation();
          const expose = withSimulatedState(clone, () => {
            const resultat = applyIslandPlacementCore(pose.shapeKey, pose.cells, playerId,
              pose.relCells, pose.anchor, spawn);
            if (!resultat || !resultat.gardienId) return true;
            return avecGrilleTerre(() => plannerMenaceExpulsion(playerId, spawn[0], spawn[1]));
          });
          if (!expose) return spawn;
        }
        return initial;
      }

      /* CASE D'APPARITION TACTIQUE.

         La pose fait apparaître un gardien sur l'une de ses cases. Le choix
         ne départageait que des cases ÉQUIVALENTES pour l'objectif, et ne
         jugeait leur sécurité que par la menace d'un gardien adverse DÉJÀ sur
         le plateau. Une case un peu moins proche de l'objectif mais nettement
         meilleure n'était jamais proposée, et « pose adverse + apparition +
         poussée » était ignorée — c'est l'échange de gardiens observé autour
         du sanctuaire en ouverture.

         Chaque case libre de la pose reçoit donc une note qui ARBITRE :
         objectif de l'intention, accès aux couronnes, sécurité (vulnérabilité
         potentielle, la même que pour la mise en place), relais, poussée d'un
         adversaire ou d'une couronne, mobilité, blocage d'un village adverse.
         Ce n'est qu'un pré-choix : l'état produit par la pose est ensuite noté
         par l'évaluateur, comme tout candidat.

         Coût tenu bas : les champs de distance sont calculés une fois par
         génération (terrain courant), et l'île essayée est ajoutée à la grille
         de terre le temps de noter ses cases, sans cloner l'état. */
      function plannerContexteApparition(playerId) {
        const adverse = plannerAdversaire(playerId);
        const cibles = activeArtifacts()
          .filter(a => a.carrierId === null && Number.isFinite(a.r))
          .map(a => [a.r, a.c]);
        if ((state.couronnesEnAttente || []).length) cibles.push([CENTER.r, CENTER.c]);
        return avecGrilleTerre(() => ({
          adverse,
          champCouronne: plannerChampDistance(cibles.length ? cibles : [[CENTER.r, CENTER.c]]),
          champAdverse: plannerDraftChampAdverse(playerId),
          poseAdverse: !!adverse && canCreateGuardian(adverse.id) && !poseImpossiblePour(adverse.id),
          pousses: availableActionCount("PUSH", state.players[playerId]),
          villages: crownValidationCellsForPlayer(state.players[playerId]),
          marqueLui: !!adverse && plannerPeutEncoreMarquer(adverse.id)
        }));
      }

      function plannerNoteApparition(playerId, r, c, pose, intention, ctx) {
        const P = PLAN_POIDS;
        let note = 0;
        if (intention) {
          let d = Infinity;
          for (const [tr, tc] of intention.cibles) d = Math.min(d, Math.abs(r - tr) + Math.abs(c - tc));
          note -= P.apparitionObjectif * Math.abs(d - intention.contact);
        }
        // Accès à une couronne : par la terre existante, ou par la pose elle-même.
        let dCouronne = ctx.champCouronne.get(key(r, c));
        if (dCouronne === undefined) {
          for (const [pr, pc] of pose.cells) {
            const intra = Math.abs(pr - r) + Math.abs(pc - c);
            for (const e of movementEdges(pr, pc)) {
              const v = ctx.champCouronne.get(key(e.r, e.c));
              if (v !== undefined) dCouronne = Math.min(dCouronne ?? Infinity, v + e.cost + intra);
            }
          }
        }
        note += P.apparitionAcces * plannerProximite(dCouronne === undefined ? Infinity : dCouronne);
        note -= P.apparitionVulnerabilite
          * plannerVulnerabilitePotentielle(playerId, r, c, ctx.champAdverse, ctx.poseAdverse);
        // Relais, ramassage, poussées : ce que ce gardien pourra faire aussitôt.
        let libres = 0;
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const vr = r + dr, vc = c + dc;
          if (!inside(vr, vc)) continue;
          const voisin = characterAt(vr, vc);
          if (voisin) {
            if (voisin.player === playerId && characterCarriesCrown(voisin.id)) note += P.utiliteRelais;
            if (voisin.player !== playerId && ctx.pousses > 0) {
              /* Poussée possible DÈS CE TOUR (la pose précède les actions) :
                 éjecter vaut une menace pleine ; simplement déplacer un
                 adversaire — le chasser d'un village, l'écarter d'une couronne —
                 vaut déjà quelque chose. */
              if (plannerVideAPortee(vr, vc, dr, dc, Math.min(ctx.pousses, 2))) {
                note += characterCarriesCrown(voisin.id) ? P.utiliteInterception : P.utiliteMenace;
              } else {
                note += P.apparitionPoussee;
              }
            }
            continue;
          }
          const couronne = looseArtifactAt(vr, vc);
          if (couronne) {
            note += P.utiliteRamassage;
            const vers = (a, b) => Math.min(...ctx.villages.map(([x, y]) => Math.abs(x - a) + Math.abs(y - b)));
            if (ctx.pousses > 0 && vers(vr + dr, vc + dc) < vers(vr, vc)) note += P.apparitionPousseeCouronne;
            continue;
          }
          if (isLand(vr, vc)) libres++;
        }
        note += P.apparitionMobilite * libres;
        if (ctx.marqueLui && ctx.adverse && isCrownValidationCell(ctx.adverse, r, c)) {
          note += P.blocageValidation * 0.6;
        }
        return note;
      }

      /** Meilleure case d'apparition d'une pose pour une intention. */
      function plannerMeilleureApparition(playerId, pose, intention, ctx) {
        const libres = pose.cells.filter(([r, c]) => !characterAt(r, c));
        if (libres.length <= 1) return libres[0] || null;
        return avecGrilleTerre(() => {
          const grille = grilleTerreActive;
          const ajoutees = [];
          for (const [r, c] of pose.cells) {
            const i = r * grille.taille + c;
            if (grille.cases[i] === 0) { grille.cases[i] = 1; ajoutees.push(i); }
          }
          /* Terrain PROVISOIRE : l'empreinte doit le dire, sans quoi tout ce
             qu'un cache retiendrait pendant l'essai serait rangé sous la clé du
             terrain sans cette île, alors que calculé avec elle. */
          const empreinteReelle = grille.empreinte;
          grille.empreinte = "essai:" + plannerEmpreinteTerrain() + ":" + ajoutees.join(",");
          try {
            let meilleure = libres[0], meilleureNote = -Infinity;
            for (const [r, c] of libres) {
              const note = plannerNoteApparition(playerId, r, c, pose, intention, ctx);
              if (note > meilleureNote) { meilleureNote = note; meilleure = [r, c]; }
            }
            return meilleure;
          } finally {
            for (const i of ajoutees) grille.cases[i] = 0;
            grille.empreinte = empreinteReelle;
          }
        });
      }

      // Quelques essais de connexion, après un filtre de portée bon marché.
      // Seule une nouvelle destination réellement joignable sur l'ancien
      // terrain qualifie la pose ; le simple contact ne rapporte rien.
      function plannerPosesMobilite(playerId, poses) {
        const budget = availableActionCount("MOVE", state.players[playerId]);
        const gardiens = plannerGardiensDe(playerId);
        if (budget < 2 || !gardiens.length) return [];
        const portees = gardiens.map(g => movementRange(g, budget));
        const frontier = new Set();
        gardiens.forEach((g, i) => {
          for (const [k, cout] of [[key(g.r, g.c), 0], ...portees[i].costs]) {
            const [r, c] = k.split(',').map(Number);
            for (const e of movementEdges(r, c))
              if (inside(e.r, e.c) && !isLand(e.r, e.c) && cout + e.cost < budget)
                frontier.add(key(e.r, e.c));
          }
        });
        const resultats = [];
        let essais = 0;
        const sortiesVues = new Set();
        for (const pose of poses) {
          if (!pose.cells.some(([r, c]) => frontier.has(key(r, c)))) continue;
          const sorties = new Set(pose.cells.flatMap(([r, c]) => movementEdges(r, c))
            .filter(e => isLand(e.r, e.c) && !characterAt(e.r, e.c))
            .map(e => key(e.r, e.c)).filter(k => portees.some(p => !p.has(k))));
          if (!sorties.size) continue;
          /* Quatre essais par place : le miroir des formes retournables a
             allongé la liste des poses, et deux essais par place s'épuisaient
             sur des variantes avant d'atteindre une pose qui relie. */
          if (essais++ >= plafonds().poseParIntention * 4) break;
          const spawn = [...pose.cells].sort((a, b) => Number(frontier.has(key(...a))) - Number(frontier.has(key(...b))))[0];
          const nouvelles = withSimulatedState(cloneStateForSimulation(), () => {
            applyIslandPlacementCore(pose.shapeKey, pose.cells, playerId, pose.relCells, pose.anchor, spawn);
            return avecGrilleTerre(() => gardiens.flatMap((g, i) => [...movementRange(characterById(g.id), budget)]
              .filter(k => sorties.has(k) && !portees[i].has(k)).map(k => `${g.id}:${k}`)));
          });
          if (!nouvelles.some(k => !sortiesVues.has(k))) continue;
          nouvelles.forEach(k => sortiesVues.add(k));
          resultats.push({ pose, spawn });
          if (resultats.length >= plafonds().poseParIntention) break;
        }
        return resultats;
      }

      function plannerCandidatsPose(playerId) {
        // Îles payantes : sans 2 cartes jouables, aucune pose n'est possible.
        if (state.islandPlacedThisTurn || !peutPayerIle(state.players[playerId])) return [];
        /* Le biais vers la zone adverse ne s'active que sous menace réelle.
           Permanent, il détournait la pose de l'action : l'IA allait camper au
           village adverse pendant qu'une couronne libre attendait ailleurs. */
        const biais = plannerMenaceValidationAdverse(playerId);
        const toutes = findAutomaticIslandPlacement(playerId, PLAN_POSE_ENUM_MAX, biais);
        if (!Array.isArray(toutes) || !toutes.length) return [];

        const options = [];
        const vues = new Set();
        // Calculé à la première case d'apparition à choisir, une fois par appel.
        let ctxApparition = null;
        const contexteApparition = () => ctxApparition || (ctxApparition = plannerContexteApparition(playerId));
        const empreinte = (pose, spawn) =>
          `${pose.shapeKey}|${pose.cells.map(([r, c]) => key(r, c)).sort().join(';')}|${spawn[0]},${spawn[1]}`;
        const proposer = (pose, spawn, but, indice) => {
          const k = empreinte(pose, spawn);
          if (vues.has(k)) return false;
          vues.add(k);
          options.push({
            type: "POSE",
            shapeKey: pose.shapeKey,
            cells: pose.cells,
            relCells: pose.relCells,
            anchor: pose.anchor,
            owner: playerId,
            spawn,
            but,
            indice
          });
          return true;
        };

        /* UNE FAMILLE PAR INTENTION, chacune avec ses propres places.

           La case d'apparition fait partie de la décision : on retient, pour
           chaque pose, celle qui sert le mieux l'intention examinée. Une même
           pose peut servir deux familles — elle n'est alors proposée qu'une
           fois, avec la première justification trouvée. */
        for (const intention of plannerIntentionsPose(playerId)) {
          const notees = [];
          for (const pose of toutes) {
            if (intention.couvrir && !pose.cells.some(([r, c]) =>
              intention.cibles.some(([tr, tc]) => tr === r && tc === c))) continue;
            let meilleurSpawn = null;
            let meilleurEcart = Infinity;
            for (const cellule of pose.cells) {
              if (characterAt(cellule[0], cellule[1])) continue;
              let d = Infinity;
              for (const [tr, tc] of intention.cibles) {
                const m = Math.abs(cellule[0] - tr) + Math.abs(cellule[1] - tc);
                if (m < d) d = m;
              }
              const ecart = Math.abs(d - intention.contact);
              if (ecart < meilleurEcart) { meilleurEcart = ecart; meilleurSpawn = cellule; }
            }
            if (!meilleurSpawn || meilleurEcart > 3) continue;
            notees.push({ pose, spawn: meilleurSpawn, indice: 100 - meilleurEcart * 25 });
          }
          notees.sort((a, b) => b.indice - a.indice);
          let places = 0;
          const spawnsVus = new Set();
          const distinctes = [], variantes = [];
          for (const n of notees) {
            const k = key(...n.spawn);
            if (spawnsVus.has(k)) variantes.push(n);
            else { spawnsVus.add(k); distinctes.push(n); }
          }
          const retenir = n => {
            const spawn = PLAN_POIDS.apparitionTactique
              ? plannerMeilleureApparition(playerId, n.pose, intention, contexteApparition())
              : plannerSpawnMoinsExpose(playerId, n.pose, intention, n.spawn);
            return proposer(n.pose, spawn, intention.but, n.indice);
          };
          for (const n of [...distinctes, ...variantes].sort((a, b) => b.indice - a.indice)) {
            if (places >= plafonds().poseParIntention) break;
            if (retenir(n)) places++;
          }
          /* UNE PLACE POUR LE RETOUR AU VILLAGE. Le seul contact avec la
             couronne classe à égalité toutes les poses qui la touchent : les
             places allaient à celles orientées vers le centre, et l'île qui
             ramène la couronne vers mon village — l'éloignant du sien du même
             coup — n'était jamais examinée (P17). Le gardien qui apparaît à
             côté d'elle la ramasse puis marche sur l'île : on retient donc la
             pose au contact qui s'avance le plus vers mes cases de validation.
             L'évaluateur et la riposte jugent ensuite. */
          if (intention.but === "couronne" && PLAN_POIDS.poseRetourVillage) {
            const validation = crownValidationCellsForPlayer(state.players[playerId]);
            const versMoi = (r, c) => Math.min(...validation.map(([vr, vc]) =>
              Math.abs(r - vr) + Math.abs(c - vc)));
            let meilleure = null, meilleureAvance = 0;
            for (const n of notees) {
              if (n.indice < 100) continue;
              const [cr, cc] = intention.cibles.reduce((best, cible) =>
                Math.abs(cible[0] - n.spawn[0]) + Math.abs(cible[1] - n.spawn[1])
                  < Math.abs(best[0] - n.spawn[0]) + Math.abs(best[1] - n.spawn[1]) ? cible : best);
              const avance = versMoi(cr, cc) - Math.min(...n.pose.cells.map(([r, c]) => versMoi(r, c)));
              if (avance > meilleureAvance) { meilleureAvance = avance; meilleure = n; }
            }
            if (meilleure) retenir(meilleure);
          }
        }

        for (const n of plannerPosesMobilite(playerId, toutes)) proposer(n.pose, n.spawn, "mobilite", 100);

        /* FAMILLE « TERRAIN » : le classement historique, conservé tel quel.
           C'est lui qui répond quand le plafond de gardiens est atteint ou
           qu'aucune intention ne s'applique, et il garantit que le coup que le
           jeu choisirait seul reste toujours candidat. */
        const cible = automaticPlacementTarget(playerId);
        for (const pose of toutes.slice(0, plafonds().pose)) {
          const libres = pose.cells.filter(([r, c]) => !characterAt(r, c));
          libres.sort((a, b) =>
            (Math.abs(a[0] - cible[0]) + Math.abs(a[1] - cible[1])) -
            (Math.abs(b[0] - cible[0]) + Math.abs(b[1] - cible[1])));
          /* La meilleure case tactique d'abord, puis les plus proches de la
             cible historique pour garder de la diversité. */
          const spawns = PLAN_POIDS.apparitionTactique && poseCreeGardien(playerId)
            ? [plannerMeilleureApparition(playerId, pose, { cibles: [cible], contact: 1 }, contexteApparition()),
              ...libres].filter(Boolean)
            : libres;
          let places = 0;
          for (const spawn of spawns) {
            if (places >= plafonds().poseSpawns) break;
            if (proposer(pose, spawn, "terrain", 10)) places++;
          }
        }

        // Un premier représentant de chaque capacité avant les variantes :
        // les dernières familles ne disparaissent plus au plafond de profondeur.
        const familles = new Map();
        for (const option of options) {
          if (!familles.has(option.but)) familles.set(option.but, []);
          familles.get(option.but).push(option);
        }
        const diversifiees = [];
        for (let rang = 0; diversifiees.length < options.length; rang++)
          for (const famille of familles.values()) if (famille[rang]) diversifiees.push(famille[rang]);
        return plannerRetenir(diversifiees, plafonds().poseTotal, "POSE");
      }

      /* LANCER DE COURONNE — une combinaison, proposée comme UN coup.

         Mon porteur dépose sa couronne sur une case voisine (gratuit) et la
         pousse depuis sa case : elle glisse sur la terre, ou survole le vide
         jusqu'à une île posée pour la recevoir. Une pose fait apparaître un
         gardien à côté de sa case d'arrivée, qui la ramasse (gratuit).

         Étape par étape, la recherche ne la trouvait jamais : déposer puis
         pousser fait CHUTER la note (couronne au sol, exposée) avant que la
         pose et le ramassage ne la relèvent, et le faisceau élaguait la
         branche au milieu. Mesuré sur une position humaine : 1 970 → 1 023 →
         758 → 4 130 → 4 457, puis 5 953 une fois sur la case de validation,
         contre 4 514 pour le meilleur plan trouvé. Notée complète, la
         combinaison est jugée sur ce qu'elle donne. */
      const PLAN_LANCER_MAX = 8;
      function plannerCandidatsLancer(playerId) {
        if (!PLAN_POIDS.lancerCouronne) return [];
        const moi = state.players[playerId];
        const elargi = !!PLAN_POIDS.lancerElargi;
        const peutPoser = !state.islandPlacedThisTurn && peutPayerIle(moi);
        const peutCreer = poseCreeGardien(playerId);
        if (!elargi && !(peutPoser && peutCreer)) return [];
        const forceMax = Math.min(availableActionCount("PUSH", moi), Math.max(1, PLAN_POIDS.pousseeLongue || 1));
        if (forceMax < 1) return [];
        const validation = crownValidationCellsForPlayer(moi);
        const versMoi = (r, c) => Math.min(...validation.map(([vr, vc]) => Math.abs(r - vr) + Math.abs(c - vc)));
        /* Élargi : éloigner la couronne du village adverse vaut aussi un lancer
           (la sauver d'une validation proche), même sans la rapprocher du mien. */
        const adverse = elargi ? plannerAdversaire(playerId) : null;
        const validationLui = adverse ? crownValidationCellsForPlayer(adverse) : [];
        const versLui = validationLui.length
          ? (r, c) => Math.min(...validationLui.map(([vr, vc]) => Math.abs(r - vr) + Math.abs(c - vc)))
          : null;
        const miens = plannerGardiensDe(playerId);

        /* D'où part la couronne. Historique : mon porteur la dépose à côté de
           lui puis la pousse. Élargi (lancerElargi) : une couronne DÉJÀ au sol,
           poussée par n'importe lequel de mes gardiens voisins. */
        const sources = [];
        for (const porteur of miens.filter(g => characterCarriesCrown(g.id))) {
          const couronne = artifactCarriedBy(porteur.id);
          for (const [xr, xc] of orthogonalNeighbors(porteur.r, porteur.c)) {
            if (!isLand(xr, xc) || characterAt(xr, xc) || looseArtifactAt(xr, xc)) continue;
            sources.push({ pousseur: porteur, couronne, r: xr, c: xc, dr: xr - porteur.r, dc: xc - porteur.c,
              depart: versMoi(porteur.r, porteur.c), departLui: versLui ? versLui(porteur.r, porteur.c) : 0,
              prelude: [{ type: "DEPOT", charId: porteur.id, artifactId: couronne.id, r: xr, c: xc }] });
          }
        }
        if (elargi) {
          for (const couronne of activeArtifacts()) {
            if (couronne.carrierId !== null) continue;
            for (const pousseur of miens) {
              const dr = couronne.r - pousseur.r, dc = couronne.c - pousseur.c;
              if (Math.abs(dr) + Math.abs(dc) !== 1) continue;
              sources.push({ pousseur, couronne, r: couronne.r, c: couronne.c, dr, dc,
                depart: versMoi(couronne.r, couronne.c), departLui: versLui ? versLui(couronne.r, couronne.c) : 0,
                prelude: [] });
            }
          }
        }
        if (!sources.length) return [];
        const poses = peutPoser ? (findAutomaticIslandPlacement(playerId, PLAN_POSE_ENUM_MAX, false) || []) : [];

        const options = [];
        /* La combinaison est jouée en simulation : elle n'est proposée que si
           la couronne finit bien dans les mains du receveur. */
        const valider = (ordre, couronne, receveurId, lr, lc) => {
          let nouveau = null;
          const ok = withSimulatedState(cloneStateForSimulation(), () => {
            for (const action of ordre) {
              const r = plannerAppliquerAction(action);
              if (!r) return false;
              if (action.type === "POSE") nouveau = r.gardienId;
            }
            const posee = [state.artifact, state.secondArtifact].find(a => a && a.id === couronne.id);
            if (!(posee && posee.carrierId === null && posee.r === lr && posee.c === lc)) return false;
            return !!plannerAppliquerAction({ type: "RAMASSAGE", charId: receveurId || nouveau, artifactId: couronne.id });
          });
          const receveur = receveurId || nouveau;
          return ok && receveur ? [...ordre, { type: "RAMASSAGE", charId: receveur, artifactId: couronne.id }] : null;
        };
        const poserSur = (pose, spawn) => ({ type: "POSE", shapeKey: pose.shapeKey, cells: pose.cells,
          relCells: pose.relCells, anchor: pose.anchor, owner: playerId, spawn, but: "lancer" });

        for (const source of sources) {
          // Ce que gagne la couronne arrivée en (r, c) : vers mon village, ou loin du sien.
          const gainEn = (r, c) => Math.max(source.depart - versMoi(r, c),
            versLui ? versLui(r, c) - source.departLui : 0);
          for (let force = 1; force <= forceMax; force++) {
            const [lr, lc] = [source.r + source.dr * force, source.c + source.dc * force];
            if (!inside(lr, lc) || gainEn(lr, lc) <= 0) continue;
            const pousse = { type: "PUSH", pusherId: source.pousseur.id, r: source.r, c: source.c, force };
            const auVide = !isLand(lr, lc);
            const couvrantes = auVide ? poses.filter(pose => pose.cells.some(([r, c]) => r === lr && c === lc)) : poses;

            // Receveur APPARU : une pose fait naître un gardien à côté de l'arrivée
            // (et la couvre si c'est du vide), au plus près de mon village.
            if (peutPoser && peutCreer) {
              const retenues = [];
              for (const pose of couvrantes) {
                const spawns = pose.cells.filter(([r, c]) => Math.abs(r - lr) + Math.abs(c - lc) === 1
                  && !characterAt(r, c));
                for (const spawn of spawns) retenues.push({ pose, spawn, rang: versMoi(spawn[0], spawn[1]) });
              }
              retenues.sort((a, b) => a.rang - b.rang);
              for (const { pose, spawn } of retenues.slice(0, 2)) {
                const poser = poserSur(pose, spawn);
                const ordre = auVide ? [poser, ...source.prelude, pousse] : [...source.prelude, pousse, poser];
                const actions = valider(ordre, source.couronne, null, lr, lc);
                if (actions) options.push({ type: "SEQUENCE", actions, gain: gainEn(spawn[0], spawn[1]) });
              }
            }

            /* Receveur DÉJÀ LÀ (élargi) : un de mes gardiens voisin de l'arrivée
               ramasse. Sur la terre, aucune île à poser. Au vide, une île couvre
               l'arrivée — c'est le seul lancer possible quand j'ai déjà tous mes
               gardiens, et la pose ne sert alors qu'à cela. */
            if (!elargi) continue;
            const receveurs = miens.filter(g => g.id !== source.pousseur.id && !characterCarriesCrown(g.id)
              && Math.abs(g.r - lr) + Math.abs(g.c - lc) === 1);
            for (const receveur of receveurs.slice(0, 2)) {
              const gain = gainEn(receveur.r, receveur.c);
              if (gain <= 0) continue;
              if (!auVide) {
                const actions = valider([...source.prelude, pousse], source.couronne, receveur.id, lr, lc);
                if (actions) options.push({ type: "SEQUENCE", actions, gain });
                continue;
              }
              for (const pose of couvrantes.slice(0, 2)) {
                const actions = valider([poserSur(pose, null), ...source.prelude, pousse], source.couronne, receveur.id, lr, lc);
                if (actions) { options.push({ type: "SEQUENCE", actions, gain }); break; }
              }
            }
          }
        }
        options.sort((a, b) => b.gain - a.gain);
        return options.slice(0, PLAN_LANCER_MAX);
      }

      /* TRANSPORT PAR MAGIE — « amener la couronne sur une île, puis la faire
         pivoter vers mon village », proposé comme UN coup.

         Cinq victoires de Taekun contre l'Expert, ses tours rejoués par le
         planner (12/2026) : aux tours qui décident, il amène un porteur ou une
         couronne sur la bonne case d'une île et la pivote de quatre à six cases
         d'un coup. L'Expert ne le voyait pas, même avec un faisceau trois fois
         plus large : l'étape « marcher vers cette case-là » ne sert aucune
         intention (elle s'éloigne parfois du village), donc elle n'était jamais
         générée ; et la riposte simulée, qui emploie les mêmes générateurs, ne
         craignait pas ce coup-là non plus.

         On part donc de la FIN : quelles rotations légales amènent une case X
         sur une case Y bien plus proche de mon village, et la couronne peut-elle
         être en X ce tour-ci — portée par un gardien qui y va, ou déposée depuis
         une case voisine ? Les meilleures sont jouées en simulation ; la
         recherche continue ensuite depuis l'état obtenu. */
      const PLAN_TRANSPORT = { max: 4, essais: 14, gainMin: 2, rotationsEnCache: 24 };
      const plannerCacheRotations = new Map();

      /* Rotations dont l'arrivée est libre de tout autre terrain. Ne dépend que
         du terrain, donc partagé par tous les nœuds de même forme ; les gardiens
         sont contrôlés à la simulation. Chaque entrée : trajets [de, vers]. */
      function plannerRotationsDuTerrain() {
        const cle = plannerEmpreinteTerrain();
        const connu = plannerCacheActif(4) ? plannerCacheRotations.get(cle) : null;
        if (connu) return connu;
        const rotations = [];
        const occupe = new Map();
        state.islands.forEach((ile, i) => ile.cells.forEach(([r, c]) => occupe.set(r * GRID + c, i)));
        state.islands.forEach((ile, i) => {
          const vues = new Set();
          for (const [pr, pc] of ile.cells) {
            for (const pas of [1, 2, 3]) {
              const arrivee = ile.cells.map(([r, c]) => {
                const dr = r - pr, dc = c - pc;
                return pas === 1 ? [pr + dc, pc - dr] : pas === 2 ? [pr - dr, pc - dc] : [pr - dc, pc + dr];
              });
              if (arrivee.some(([r, c]) => !inside(r, c) || villageAt(r, c) || isSanctuary(r, c)
                || (occupe.get(r * GRID + c) ?? i) !== i)) continue;
              const signature = arrivee.join("|");
              if (vues.has(signature)) continue;
              vues.add(signature);
              rotations.push({ rang: i, pivot: [pr, pc], direction: pas === 3 ? -1 : 1, turns: pas === 3 ? 1 : pas,
                trajets: ile.cells.map((de, k) => [de, arrivee[k]]) });
            }
          }
        });
        if (plannerCacheRotations.size >= PLAN_TRANSPORT.rotationsEnCache) {
          plannerCacheRotations.delete(plannerCacheRotations.keys().next().value);
        }
        plannerCacheRotations.set(cle, rotations);
        return rotations;
      }

      function plannerCandidatsTransport(playerId) {
        if (!PLAN_POIDS.transportMagie || mursActifs()) return [];
        const moi = state.players[playerId];
        if (availableActionCount("MAGIC", moi) < 1) return [];
        const rotations = plannerRotationsDuTerrain();
        if (!rotations.length) return [];
        const budgetMove = availableActionCount("MOVE", moi);
        const validation = crownValidationCellsForPlayer(moi);
        const versMoi = (r, c) => Math.min(...validation.map(([vr, vc]) => Math.abs(r - vr) + Math.abs(c - vc)));
        const miens = plannerGardiensDe(playerId);

        /* Où la couronne peut-elle aller, et à quel prix ? `portee` : cases que
           son porteur atteint (coût en Déplacer), la sienne comprise. */
        const portees = (gardien, budget) => {
          const cases = new Map([[key(gardien.r, gardien.c), 0]]);
          if (budget > 0) {
            const portee = movementRange(gardien, budget);
            for (const k of portee) {
              const cout = portee.costs.get(k);
              if (Number.isFinite(cout) && cout > 0) cases.set(k, cout);
            }
          }
          return cases;
        };
        const sources = [];
        for (const couronne of activeArtifacts()) {
          const porteur = couronne.carrierId ? characterById(couronne.carrierId) : null;
          if (porteur && porteur.player === playerId) {
            sources.push({ gardien: porteur, prelude: [], cases: portees(porteur, budgetMove),
              depart: versMoi(porteur.r, porteur.c) });
            continue;
          }
          const [cr, cc] = porteur ? [porteur.r, porteur.c] : [couronne.r, couronne.c];
          if (!Number.isFinite(cr)) continue;
          // Prise d'abord : le gardien libre qui arrive à côté au moindre coût.
          let prise = null;
          for (const g of miens) {
            if (characterCarriesCrown(g.id)) continue;
            for (const [k, cout] of portees(g, budgetMove)) {
              const [r, c] = k.split(",").map(Number);
              if (Math.abs(r - cr) + Math.abs(c - cc) !== 1) continue;
              if (!prise || cout < prise.cout) prise = { g, r, c, cout };
            }
          }
          if (!prise) continue;
          const prelude = [];
          if (prise.cout) prelude.push({ type: "MOVE", charId: prise.g.id, r: prise.r, c: prise.c, cost: prise.cout });
          prelude.push(porteur ? { type: "VOL", charId: prise.g.id, artifactId: couronne.id, deId: porteur.id }
            : { type: "RAMASSAGE", charId: prise.g.id, artifactId: couronne.id });
          const cases = withSimulatedState(copieRapide(state), () => {
            for (const a of prelude) if (!plannerAppliquerAction(a)) return null;
            return portees(characterById(prise.g.id), budgetMove - prise.cout);
          });
          if (cases) sources.push({ gardien: prise.g, prelude, cases, depart: versMoi(cr, cc), pris: prise.cout });
        }
        if (!sources.length) return [];

        const essais = [];
        for (const source of sources) {
          const ids = new Set([source.gardien.id]);
          for (const rotation of rotations) {
            for (const [[xr, xc], [yr, yc]] of rotation.trajets) {
              if (xr === yr && xc === yc) continue;
              const gain = source.depart - versMoi(yr, yc);
              if (gain < PLAN_TRANSPORT.gainMin) continue;
              const occupant = characterAt(xr, xc);
              if (occupant && !ids.has(occupant.id)) continue;
              const cout = source.cases.get(key(xr, xc));
              if (cout !== undefined) {
                // Le porteur monte sur l'île et voyage avec la couronne.
                essais.push({ source, rotation, de: [xr, xc], cout, depot: null, rang: gain * 10 - cout * 3 });
                continue;
              }
              if (!isLand(xr, xc)) continue;
              // Sinon il la dépose dessus depuis une case voisine.
              let mieux = null;
              for (const [r, c] of orthogonalNeighbors(xr, xc)) {
                const prix = source.cases.get(key(r, c));
                if (prix !== undefined && (!mieux || prix < mieux.cout)) mieux = { r, c, cout: prix };
              }
              if (mieux) {
                essais.push({ source, rotation, de: [mieux.r, mieux.c], cout: mieux.cout, depot: [xr, xc],
                  rang: gain * 10 - mieux.cout * 3 - 8 });
              }
            }
          }
        }
        essais.sort((a, b) => b.rang - a.rang);

        const options = [];
        for (const essai of essais.slice(0, PLAN_TRANSPORT.essais)) {
          const { source, rotation, de, cout, depot } = essai;
          const actions = [...source.prelude];
          if (cout) actions.push({ type: "MOVE", charId: source.gardien.id, r: de[0], c: de[1], cost: cout });
          if (depot) actions.push({ type: "DEPOT", charId: source.gardien.id, r: depot[0], c: depot[1] });
          actions.push({ type: "MAGIC", islandId: state.islands[rotation.rang].id, pivot: rotation.pivot,
            direction: rotation.direction, turns: rotation.turns });
          // Une rotation seule est déjà proposée par plannerCandidatsMagic.
          const note = withSimulatedState(copieRapide(state), () => {
            for (const action of actions) if (!plannerAppliquerAction(action)) return null;
            return evaluateStrategicState(playerId);
          });
          if (note !== null) options.push({ type: "SEQUENCE", actions, gain: note });
        }
        options.sort((a, b) => b.gain - a.gain);
        return options.slice(0, PLAN_TRANSPORT.max);
      }

      /* Transitions GRATUITES : elles ne consomment aucune carte et ne comptent
         pas comme une décision coûteuse. Elles ne sont plus des scripts joués
         avant le cerveau mais de vraies arêtes du graphe de recherche, ce qui
         permet à la recherche de découvrir d'elle-même des enchaînements du
         type MOVE → ramassage → transmission → MOVE. Les cycles sont évités par
         l'empreinte d'état, pas par un plafond arbitraire. */
      function plannerTransitionsGratuites(playerId) {
        const transitions = [];

        for (const gardien of plannerGardiensDe(playerId)) {
          if (characterCarriesCrown(gardien.id)) continue;
          for (const couronne of activeArtifacts()) {
            if (couronne.carrierId !== null) continue;
            if (Math.abs(gardien.r - couronne.r) + Math.abs(gardien.c - couronne.c) !== 1) continue;
            transitions.push({ type: "RAMASSAGE", charId: gardien.id, artifactId: couronne.id });
          }
        }

        /* VOL : un gardien à côté d'un porteur ADVERSE lui prend sa couronne,
           gratuitement (règle de l'interface, ui.js : clic sur la couronne du
           porteur adverse). L'IA ne le savait pas : elle ne volait jamais, et
           sa riposte simulée ne volait pas non plus ses porteurs. */
        if (PLAN_POIDS.volCouronne) {
          for (const gardien of plannerGardiensDe(playerId)) {
            if (characterCarriesCrown(gardien.id)) continue;
            for (const couronne of activeArtifacts()) {
              const porteur = couronne.carrierId ? characterById(couronne.carrierId) : null;
              if (!porteur || porteur.player === playerId) continue;
              if (Math.abs(gardien.r - porteur.r) + Math.abs(gardien.c - porteur.c) !== 1) continue;
              if (porteur.r === CENTER.r && porteur.c === CENTER.c && state.centerCrownTakenThisTurn) continue;
              transitions.push({ type: "VOL", charId: gardien.id, artifactId: couronne.id, deId: porteur.id });
            }
          }
        }

        const porteurs = plannerGardiensDe(playerId).filter(g => characterCarriesCrown(g.id));
        const peutTourner = availableActionCount("MAGIC", state.players[playerId]) > 0;
        const receveurs = plannerGardiensDe(playerId).filter(g => !characterCarriesCrown(g.id));
        for (const porteur of porteurs) {
          for (const [r, c] of orthogonalNeighbors(porteur.r, porteur.c)) {
            /* DÉPÔT LIBRE. Réservé jadis aux cas « MAGIE en main » ou
               « receveur immédiat » : l'évaluateur jugeait le porteur et non la
               couronne, si bien que lâcher la couronne effaçait la pénalité
               d'exposition sans rien changer à la situation (BASELINE-IA.md).
               L'évaluateur juge désormais aussi le PÉRIL d'une couronne au sol
               (perilCouronneSol) : le dépôt devient une décision comme une
               autre — libérer le porteur, poser la couronne hors d'atteinte ou
               dans ma zone, préparer une poussée. */
            if (!PLAN_POIDS.depotLibre && !peutTourner
              && !receveurs.some(g => Math.abs(g.r - r) + Math.abs(g.c - c) === 1)) continue;
            if (isLand(r, c) && !characterAt(r, c) && !looseArtifactAt(r, c))
              transitions.push({ type: "DEPOT", charId: porteur.id, r, c });
          }
          for (const allie of plannerGardiensDe(playerId)) {
            if (allie.id === porteur.id || characterCarriesCrown(allie.id)) continue;
            if (Math.abs(porteur.r - allie.r) + Math.abs(porteur.c - allie.c) !== 1
              && !plannerCaseRelaisGratuit(porteur, allie)) continue;
            transitions.push({ type: "TRANSMISSION", deId: porteur.id, versId: allie.id });
          }
        }

        return transitions;
      }

      function applyFreePickupCore(charId, artifactId) {
        const gardien = characterById(charId);
        const couronne = [state.artifact, state.secondArtifact]
          .find(a => a && a.id === artifactId);
        if (!gardien || !couronne || couronne.carrierId !== null || !couronne.active) return null;
        if (characterCarriesCrown(gardien.id)) return null;
        if (Math.abs(gardien.r - couronne.r) + Math.abs(gardien.c - couronne.c) !== 1) return null;
        return giveArtifactToCharacter(couronne, gardien)
          ? { type: "RAMASSAGE", charId, artifactId }
          : null;
      }

      /* DISSOLUTION (option de partie allowDissolve) : 1 magie retire une île
         VIDE — ni gardien ni couronne au sol (règle de dissolveSelectedIsland,
         ui.js). L'IA l'ignorait : couper le pont d'un adversaire, isoler son
         porteur, ou priver son gardien d'un poste de poussée lui échappaient. */
      function applyDissolutionCore(islandId) {
        if (!state.rules || !state.rules.allowDissolve) return null;
        const ile = state.islands.find(i => i.id === islandId);
        if (!ile || !islandIsEmpty(ile)) return null;
        if (availableActionCount("MAGIC", state.players[state.currentPlayer]) < 1) return null;
        state.islands = state.islands.filter(i => i.id !== islandId);
        const depense = consumeSelectedActionCore("MAGIC", 1);
        return { type: "DISSOLUTION", islandId, cellules: ile.cells.map(([r, c]) => [r, c]), cout: depense };
      }

      /* Candidats de dissolution : les îles vides les plus proches de l'action
         (gardiens et couronnes), six au plus ; l'évaluateur tranche. */
      function plannerCandidatsDissolution(playerId) {
        if (!state.rules || !state.rules.allowDissolve) return [];
        if (availableActionCount("MAGIC", state.players[playerId]) < 1) return [];
        const reperes = [
          ...(state.characters || []).map(g => [g.r, g.c]),
          ...activeArtifacts().map(a => {
            const p = a.carrierId ? characterById(a.carrierId) : null;
            return p ? [p.r, p.c] : [a.r, a.c];
          })
        ].filter(([r, c]) => Number.isFinite(r) && Number.isFinite(c));
        return state.islands.filter(islandIsEmpty)
          .map(ile => ({
            ile,
            proximite: Math.min(...ile.cells.flatMap(([r, c]) => reperes.map(([pr, pc]) =>
              Math.abs(r - pr) + Math.abs(c - pc))))
          }))
          .sort((a, b) => a.proximite - b.proximite)
          .slice(0, 6)
          .map(({ ile }) => ({ type: "DISSOLUTION", islandId: ile.id }));
      }

      /* Vol de la couronne d'un porteur adverse adjacent (même règle que
         beginCrownRecovery, ui.js) : une seule prise au sanctuaire par tour. */
      function applyFreeStealCore(charId, artifactId) {
        const gardien = characterById(charId);
        const couronne = [state.artifact, state.secondArtifact].find(a => a && a.id === artifactId);
        const porteur = couronne && couronne.carrierId ? characterById(couronne.carrierId) : null;
        if (!gardien || !porteur || porteur.player === gardien.player || !couronne.active) return null;
        if (characterCarriesCrown(gardien.id)) return null;
        if (Math.abs(gardien.r - porteur.r) + Math.abs(gardien.c - porteur.c) !== 1) return null;
        const auSanctuaire = porteur.r === CENTER.r && porteur.c === CENTER.c;
        if (auSanctuaire && state.centerCrownTakenThisTurn) return null;
        if (!giveArtifactToCharacter(couronne, gardien)) return null;
        if (auSanctuaire) state.centerCrownTakenThisTurn = true;
        return { type: "VOL", charId, artifactId, deId: porteur.id };
      }

      function plannerCaseRelaisGratuit(porteur, allie) {
        if (Math.abs(porteur.r - allie.r) + Math.abs(porteur.c - allie.c) !== 2) return null;
        return orthogonalNeighbors(porteur.r, porteur.c).find(([r, c]) =>
          isLand(r, c) && !characterAt(r, c) && !looseArtifactAt(r, c)
          && Math.abs(allie.r - r) + Math.abs(allie.c - c) === 1) || null;
      }

      function applyFreeHandoffCore(deId, versId) {
        const porteur = characterById(deId);
        const allie = characterById(versId);
        if (!porteur || !allie || porteur.player !== allie.player || characterCarriesCrown(allie.id)) return null;
        const couronne = artifactCarriedBy(porteur.id);
        if (!couronne) return null;
        const directe = Math.abs(porteur.r - allie.r) + Math.abs(porteur.c - allie.c) === 1;
        const depot = directe ? null : plannerCaseRelaisGratuit(porteur, allie);
        if (!directe && !depot) return null;
        // Dépôt et récupération gratuits forment un seul candidat : le relais
        // n'est pas éliminé sur l'état intermédiaire où la couronne est au sol.
        couronne.carrierId = null;
        couronne.r = depot ? depot[0] : allie.r;
        couronne.c = depot ? depot[1] : allie.c;
        return giveArtifactToCharacter(couronne, allie)
          ? { type: "TRANSMISSION", deId, versId, directe, depot }
          : null;
      }

      /** Applique n'importe quelle action du planner, gratuite ou non. */
      /* Faisceau DIVERSIFIÉ : le meilleur de chaque nature d'abord.

         Trier par note et couper au plafond laissait une seule idée occuper
         toutes les places — dix poses d'île presque identiques évinçaient la
         parade qui répondait à deux menaces (A8 échouait ainsi). On sert donc
         chaque type d'action à tour de rôle avant de compléter par les
         meilleurs restants : aucune nature de coup ne peut plus disparaître du
         faisceau tant qu'il y reste de la place. */
      function plannerFaisceauDiversifie(candidats, largeur) {
        if (candidats.length <= largeur) return candidats;
        const parNature = new Map();
        for (const noeud of candidats) {
          const derniere = noeud.plan[noeud.plan.length - 1];
          const nature = derniere ? derniere.type : "RIEN";
          if (!parNature.has(nature)) parNature.set(nature, []);
          parNature.get(nature).push(noeud);
        }
        const retenus = [];
        const vus = new Set();
        const files = [...parNature.values()];
        let rang = 0;
        // Tour de rôle : une place à chaque nature, puis on recommence.
        while (retenus.length < largeur && files.some(f => rang < f.length)) {
          for (const file of files) {
            if (retenus.length >= largeur) break;
            const noeud = file[rang];
            if (noeud && !vus.has(noeud)) { vus.add(noeud); retenus.push(noeud); }
          }
          rang++;
        }
        return retenus;
      }

      function plannerAppliquerAction(action) {
        if (action.type === "SEQUENCE") {
          for (const etape of action.actions) if (!plannerAppliquerAction(etape)) return null;
          return action;
        }
        return plannerValidationImmediate(action, plannerAppliquerFeuille(action));
      }

      function plannerAppliquerFeuille(action) {
        if (action.type === "DEPOT") return applyFreeDropCore(action.charId, action.r, action.c);
        if (action.type === "VOL") return applyFreeStealCore(action.charId, action.artifactId);
        if (action.type === "DISSOLUTION") return applyDissolutionCore(action.islandId);
        if (action.type === "RAMASSAGE") return applyFreePickupCore(action.charId, action.artifactId);
        if (action.type === "TRANSMISSION") return applyFreeHandoffCore(action.deId, action.versId);
        return appliquerActionNoyau(action);
      }

      /* Option « Validation immédiate » (rules-core.js) : la partie réelle
         valide après chaque action (validerCouronnesImmediates, turns.js) et le
         moteur de règles aussi (reglesAppliquer, regles.js). Le planner et le
         self-play passent par ici : sans ce décompte, le CPU croyait le point
         remis au tour suivant, et un banc avec l'option jouait la règle
         classique. */
      function plannerValidationImmediate(action, resultat) {
        if (resultat && action.type !== "FIN_TOUR" && validationImmediate() && state.winner === null) {
          scoreCrownsAtTurnStart(state.players[state.currentPlayer], { immediat: true });
        }
        return resultat;
      }

      function plannerActionGratuite(action) {
        return action.type === "DEPOT" || action.type === "RAMASSAGE" || action.type === "TRANSMISSION"
          || action.type === "VOL";
      }

      /* ---------------------------------------------------------------------
         RECHERCHE DE PLAN DE TOUR — beam search borné.

         Un nœud est un état simulé, la séquence qui y mène, et sa note. À
         chaque niveau on développe les meilleurs nœuds, on déduplique par
         empreinte stratégique, et on retient les meilleurs.

         Trois points de conception méritent d'être explicités.

         S'ARRÊTER EST UN COUP. Tout nœud dont la pose obligatoire est faite est
         candidat au résultat final. La recherche compare donc en permanence
         « continuer » et « s'arrêter ici », ce qui est exactement ce qui
         manquait à l'Expert Legacy : il ne comparait que des actions entre
         elles, si bien qu'un porteur menacé dont toutes les fuites semblaient
         mauvaises restait immobile faute d'avoir jamais évalué l'immobilité.

         LA PROFONDEUR NE SE COMPTE PAS EN CLICS. Les transitions gratuites
         (ramassage, transmission) n'entament pas le budget de décisions : un
         plan légitime peut enchaîner beaucoup de transitions pour peu de
         cartes dépensées. La recherche est bornée par les ressources
         réellement consommées, le nombre d'états et le temps.

         DÉDUPLICATION PAR EMPREINTE. Deux chemins qui aboutissent au même état
         stratégique sont le même plan ; on garde celui qui a le mieux noté.
         ------------------------------------------------------------------- */

      /* RECHERCHE REPRODUCTIBLE. Les budgets en TEMPS faisaient dépendre la
         décision de la machine : deux plans de valeur proche étaient départagés
         différemment selon la vitesse du processeur (P07 réussissait ou non
         d'une exécution à l'autre), et un appareil lent jouait plus faible.
         En mode déterministe, seuls les budgets en NOMBRE (états, rotations)
         limitent la recherche ; les temps ne sont plus que des sécurités contre
         un blocage — environ 7 s au total sur une machine lente. */
      const PLAN_SECURITE = {
        // Relevé avec le budget de recherche (PLAN_BUDGET) : un filet, pas une borne.
        principaleMs: 7000,
        /* 700 ms tombait sur le coût NORMAL d'une riposte (250 états) dès que
           la machine était un peu lente ou « froide » : la riposte était
           coupée, la menace mesurée changeait, et la même position ne donnait
           plus la même décision (2 785 contre 788, défaite archivée). Le
           plafond redevient un filet ; l'échéance du tour borne la somme. */
        riposteMs: 2000,
        critiqueMs: 1200,
        magieMs: 150,
        /* Échéance de tout le tour (recherche + ripostes). 6 s jusqu'au 29/09 ;
           relevée avec le budget, les tours de l'IA restant rapides en pratique
           (3,8 s au plus sur 55 décisions humaines). */
        tourMs: 12000
      };
      /* Multiplicateur des plafonds de sécurité (PLAN_POIDS.securiteFacteur),
         pour les outils d'analyse : un plafond de temps atteint rend la
         recherche dépendante de la vitesse de la machine. */
      function plannerSecurite() {
        return Math.max(1, Number(PLAN_POIDS.securiteFacteur) || 1);
      }
      function plannerDeterministe() {
        return !!PLAN_POIDS.rechercheDeterministe;
      }

      /* RÉFLEXION DÉCOUPÉE. La recherche de l'Expert prend plusieurs secondes
         de calcul sur une machine modeste. D'un seul bloc, elle figeait tout
         l'écran pendant ce temps : plus d'image, plus de survol. Les
         recherches sont donc des générateurs qui rendent la main au
         navigateur toutes les PLANNER_TRANCHE_MS, le temps d'une image.

         Les DÉCISIONS NE CHANGENT PAS. Le temps rendu au navigateur est retiré
         de plannerHorloge(), seule horloge des budgets de la recherche : elle
         ne compte que le calcul, comme quand la recherche était d'un bloc.
         Et la main n'est rendue qu'entre deux pas, quand l'état réel est en
         place (plannerSimuler) : rien d'autre ne voit jamais une position
         simulée.

         plannerChercherPlan / plannerChercherPlanRobuste / plannerEvaluerRobustesse
         restent synchrones pour les bancs et les outils (plannerExecuter) ;
         seule l'IA en partie passe par plannerExecuterDecoupe. */
      /* La tranche s'allonge avec le coût d'une image : sur une machine où
         dessiner prend 60 ms, des tranches de 12 ms laisseraient l'IA
         réfléchir cinq fois plus longtemps. Au triple de la dernière pause,
         la réflexion garde au moins les trois quarts du temps ; le plafond
         assure encore une image par seconde sur les machines les plus lentes. */
      const PLANNER_TRANCHE_MS = 12;
      const PLANNER_TRANCHE_MAX_MS = 1000;
      let plannerTranche = PLANNER_TRANCHE_MS;
      let plannerGeneration = 0;
      let plannerTempsCede = 0;
      let plannerDecoupe = false;
      let plannerDebutTranche = 0;

      function plannerHorloge() {
        return performance.now() - plannerTempsCede;
      }

      function plannerDoitCeder() {
        return plannerDecoupe && performance.now() - plannerDebutTranche > plannerTranche;
      }

      /* Un pas dans l'état simulé, la pause dans l'état réel. */
      function* plannerSimuler(clone, etapes) {
        for (;;) {
          const pas = withSimulatedState(clone, () => etapes.next());
          if (pas.done) return pas.value;
          yield pas.value;
        }
      }

      function plannerExecuter(etapes) {
        const precedent = plannerDecoupe;
        plannerDecoupe = false;
        try {
          let pas = etapes.next();
          while (!pas.done) pas = etapes.next();
          return pas.value;
        } finally {
          plannerDecoupe = precedent;
        }
      }

      /* MessageChannel plutôt que setTimeout : pas de plancher de 4 ms entre
         deux tranches, et le navigateur dessine bien ses images entre deux
         messages. Onglet masqué : rien à afficher, la recherche file d'un bloc. */
      const plannerCanalPause = typeof MessageChannel === "function" ? new MessageChannel() : null;
      const plannerReveils = [];
      if (plannerCanalPause) plannerCanalPause.port1.onmessage = () => { const r = plannerReveils.shift(); if (r) r(); };
      function plannerRendreLaMain() {
        if (!plannerCanalPause) return new Promise(r => setTimeout(r, 0));
        return new Promise(r => { plannerReveils.push(r); plannerCanalPause.port2.postMessage(0); });
      }

      /* Une seule réflexion découpée à la fois : en lancer une nouvelle (tour
         forcé, partie relancée) abandonne la précédente à sa prochaine pause,
         qui rend alors null. Deux réflexions entrelacées compteraient deux
         fois leurs pauses et fausseraient l'horloge des budgets. `continuer`
         permet aussi à l'appelant d'abandonner (partie quittée). */
      async function plannerExecuterDecoupe(etapes, continuer = null) {
        const generation = ++plannerGeneration;
        plannerDecoupe = true;
        plannerTranche = PLANNER_TRANCHE_MS;
        plannerDebutTranche = performance.now();
        try {
          let pas = etapes.next();
          while (!pas.done) {
            const pause = performance.now();
            if (!document.hidden) await plannerRendreLaMain();
            if (generation !== plannerGeneration || (continuer && !continuer())) {
              etapes.return?.();
              return null;
            }
            const cede = performance.now() - pause;
            plannerTempsCede += cede;
            plannerTranche = Math.min(PLANNER_TRANCHE_MAX_MS, Math.max(PLANNER_TRANCHE_MS, 3 * cede));
            plannerDecoupe = true;
            plannerDebutTranche = performance.now();
            pas = etapes.next();
          }
          return pas.value;
        } finally {
          if (generation === plannerGeneration) plannerDecoupe = false;
        }
      }

      const PLAN_BUDGET = {
        /* Le faisceau suit l'ouverture de la racine. Élargir les candidats sans
           élargir le faisceau est contre-productif : les variantes d'une même
           idée — dix poses d'île presque identiques — remplissent les places et
           évincent les lignes d'une autre nature. Mesuré : A8, qui demande une
           parade précise, échouait pour cette seule raison. */
        /* 14 / 6 / 1 200 jusqu'au 29/09. Avec le vol et la fermeture gratuite,
           une position humaine (capture du 29/09, côté jaune) montrait l'écart :
           vol + lancer vers le village + second vol, 4 222 après la réplique
           adverse, trouvé à 24 / 8 / 5 000 seulement (936 au budget d'avant).
           Coût mesuré sur 55 décisions humaines : 1,5 → 1,9 s en moyenne,
           3,8 s au plus, aucune coupure par le temps. */
        /* 24 / 5 000 jusqu'au 02/10. Mesuré sur 63 décisions réelles de
           l'Expert jugées par une riposte forte et fixe
           (scripts/mesure-recherche.js) : la recherche s'arrêtait par
           faisceau épuisé en ~1 s sur les 7 s disponibles. 48 / 12 000 :
           +322 en moyenne, 23 décisions meilleures pour 7 pires ; 64 fait
           moins bien (+270). */
        largeurFaisceau: 48,
        decisionsMax: 8,
        etatsMax: 12000,
        tempsMaxMs: 500
      };

      // Dernier plan calculé — lu par l'outillage de diagnostic et par
      // l'exécution du tour. Jamais utilisé comme mémoire entre deux tours.
      let plannerDernierRapport = null;

      /* AUTOPSIE — relevé exhaustif des candidats depuis la position de départ.

         Chaque candidat est évalué à un coup de profondeur : c'est la réponse
         directe à « pourquoi l'IA n'a-t-elle pas vu ce que j'ai vu ? ». Si le
         bon coup figure ici avec une note faible, le défaut est dans
         l'évaluateur ; s'il figure parmi les écartés, il est dans le
         pré-filtre ; s'il n'y figure pas du tout, il est dans les générateurs.

         Exécuté hors de la boucle de recherche : coût nul hors autopsie. */
      function plannerReleverCandidats(playerId) {
        const ecartesMemoire = plannerCandidatsEcartes;
        const ecartes = [];
        plannerCandidatsEcartes = ecartes;
        const chronos = {};
        const chronometrer = (nom, fn) => {
          const t0 = plannerHorloge();
          const r = fn();
          chronos[nom] = Math.round(plannerHorloge() - t0);
          return r;
        };
        let retenus;
        try {
          retenus = [
            ...chronometrer("gratuites", () => plannerTransitionsGratuites(playerId)),
            ...chronometrer("move", () => plannerCandidatsMove(playerId)),
            ...chronometrer("push", () => plannerCandidatsPush(playerId)),
            ...chronometrer("magic", () => plannerCandidatsMagic(playerId)),
            ...chronometrer("pose", () => plannerCandidatsPose(playerId)),
            ...plannerCandidatsInvocation(playerId)
          ];
        } finally {
          plannerCandidatsEcartes = ecartesMemoire;
        }

        const noter = action => {
          const clone = cloneStateForSimulation();
          return withSimulatedState(clone, () => {
            if (!plannerAppliquerAction(action)) return null;
            return evaluateStrategicState(playerId);
          });
        };

        const decrire = (action, retenu) => {
          const note = noter(action);
          return {
            retenu,
            type: action.type,
            note: note === null ? null : Math.round(note),
            legal: note !== null,
            action
          };
        };

        const tous = [
          ...retenus.map(a => decrire(a, true)),
          ...ecartes.map(e => decrire(e.action, false))
        ];
        tous.sort((a, b) => (b.note ?? -Infinity) - (a.note ?? -Infinity));
        // Le coût de génération est porté par le relevé : sans lui, une
        // recherche qui n'explore rien reste inexplicable.
        tous.chronos = chronos;
        return tous;
      }

      // Réserver d'abord les places à des positions de gardiens/couronnes
      // distinctes : des variantes de pose d'une même manœuvre ne doivent pas
      // monopoliser les quatre ripostes. Ce n'est pas une déduplication d'états :
      // les variantes de terrain complètent la liste s'il reste des places.
      /* Gardiens, couronnes et scores d'un nœud — sans le terrain. */
      function plannerSignaturePosition(noeud) {
        const etat = noeud.etat;
        const gardiens = etat.characters.map(g => [g.player, g.r, g.c]).sort();
        const couronnes = [etat.artifact, etat.secondArtifact]
          .filter(a => a && a.active).map(a => {
            const porteur = etat.characters.find(g => g.id === a.carrierId);
            return [a.id, porteur ? porteur.player : null,
              porteur ? porteur.r : a.r, porteur ? porteur.c : a.c];
          });
        return JSON.stringify([gardiens, couronnes,
          etat.players.map(p => p.score || 0)]);
      }

      function plannerFinalistesDiversifies(terminaux, plafond) {
        const tries = terminaux.sort((a, b) => b.note - a.note);
        const retenus = [], variantes = [], vus = new Set();
        const position = plannerSignaturePosition;
        const premiers = tries.slice(0, PLAN_RIPOSTE.finalistes);
        if (!premiers.length || premiers.some(n => position(n) !== position(premiers[0]))) {
          return plannerReserverAutresIdees(tries, plafond);
        }
        for (const noeud of tries) {
          const signature = position(noeud);
          if (vus.has(signature)) { variantes.push(noeud); continue; }
          vus.add(signature);
          retenus.push(noeud);
          if (retenus.length === plafond) break;
        }
        return plannerReserverAutresIdees(retenus.concat(variantes), plafond);
      }

      /* DES PLACES DE RIPOSTE POUR D'AUTRES IDÉES.

         Les quatre meilleurs plans avant riposte sont souvent quatre variantes
         d'une même manœuvre : même pose, même couronne, même case d'arrivée.
         Si la riposte la punit, il ne reste rien à lui opposer — l'IA garde le
         coup puni faute d'alternative examinée. Dans P17, les huit finalistes
         posaient tous la même île et amenaient la couronne au centre, à côté
         de la seconde qui allait y entrer ; l'île qui ramène la couronne vers
         mon village, explorée mais notée plus bas, n'était jamais confrontée
         à la réplique réelle.

         Une IDÉE est la pose du plan ; sans pose, la disposition des couronnes
         (position, porteur). Les dernières places vont aux meilleurs plans
         d'idées encore absentes. C'est la riposte, et non une règle a priori,
         qui tranche entre elles. */
      function plannerReserverAutresIdees(liste, plafond) {
        const places = PLAN_RIPOSTE.finalistes;
        const reservees = Math.min(PLAN_POIDS.riposteAutresIdees || 0, places - 1);
        if (reservees <= 0 || liste.length <= places) return liste.slice(0, plafond);
        const idee = noeud => {
          const pose = noeud.plan.find(a => a.type === "POSE");
          if (pose) return "pose " + pose.cells.map(([r, c]) => key(r, c)).sort().join(";");
          const etat = noeud.etat;
          return JSON.stringify([etat.artifact, etat.secondArtifact]
            .filter(a => a && a.active).map(a => {
              const porteur = etat.characters.find(g => g.id === a.carrierId);
              return [a.id, porteur ? porteur.player : null,
                porteur ? porteur.r : a.r, porteur ? porteur.c : a.c];
            }));
        };
        const tete = liste.slice(0, places - reservees);
        const vues = new Set(tete.map(idee));
        /* Deux variantes par idée : la meilleure avant riposte n'est pas
           forcément celle qui y résiste. Dans P17, « porter la couronne sur
           place » notait le mieux et se faisait éjecter ; « marcher d'une case
           vers le village » tenait. Deux positions distinctes, donc. */
        const choisis = [];
        const couronnes = noeud => JSON.stringify(JSON.parse(plannerSignaturePosition(noeud))[1]);
        let idees = 0;
        for (let i = tete.length; i < liste.length && idees < reservees; i++) {
          const k = idee(liste[i]);
          if (vues.has(k)) continue;
          vues.add(k);
          idees++;
          choisis.push(i);
          // La seconde variante doit changer le sort d'une couronne (porteur,
          // case), pas seulement la place d'un gardien étranger à l'idée.
          const signature = couronnes(liste[i]);
          const seconde = liste.findIndex((n, j) => j > i && idee(n) === k && couronnes(n) !== signature);
          if (seconde >= 0) choisis.push(seconde);
        }
        if (!choisis.length) return liste.slice(0, plafond);
        const reste = liste.filter((_, i) => i >= tete.length && !choisis.includes(i));
        const resultat = [...tete, ...choisis.map(i => liste[i]), ...reste].slice(0, plafond);
        // Toutes les idées retenues passent la riposte, variantes comprises.
        resultat.aExaminer = Math.min(plafond, tete.length + choisis.length);
        return resultat;
      }

      function plannerMenacesDefense(playerId) {
        return activeArtifacts().flatMap(couronne => {
          const porteur = couronne.carrierId && characterById(couronne.carrierId);
          if (!porteur || porteur.player === playerId) return [];
          const adverse = joueurDuGardien(porteur);
          if (aiValidationDistanceForPlayer(adverse, porteur.r, porteur.c) > 3) return [];
          const villages = villagesForPlayer(adverse).map(v => cornerCrownCellsForVillage(v));
          const distance = cells => Math.min(...cells.map(([r, c]) =>
            Math.abs(r - porteur.r) + Math.abs(c - porteur.c)));
          villages.sort((a, b) => distance(a) - distance(b));
          return [{ couronneId: couronne.id, porteurId: porteur.id, village: villages[0] || [],
            imminente: isCrownValidationCell(adverse, porteur.r, porteur.c) }];
        });
      }

      function plannerPrioriteDefense(playerId, menaces) {
        if (!menaces.length) return 0;
        if (state.winner != null) return state.winner === playerId ? 4 : -1;
        const couronnes = activeArtifacts();
        // Ne pas sacrifier un autre point pour éliminer un seul porteur.
        if (couronnes.some(a => {
          const g = a.carrierId && characterById(a.carrierId);
          return g && g.player !== playerId
            && isCrownValidationCell(joueurDuGardien(g), g.r, g.c)
            && !validationBloqueeParAdversaire(joueurDuGardien(g), g.r, g.c);
        })) return 0;
        return Math.min(...menaces.map(menace => {
          if (!characterById(menace.porteurId)) return 3;
          const couronne = couronnes.find(a => a.id === menace.couronneId);
          const porteur = couronne && couronne.carrierId && characterById(couronne.carrierId);
          if (porteur && porteur.player === playerId) return 2;
          const bloque = menace.village.some(([r, c]) => {
            const gardien = characterAt(r, c);
            return gardien && gardien.player === playerId;
          });
          const ecarte = menace.imminente && (!porteur
            || !isCrownValidationCell(joueurDuGardien(porteur), porteur.r, porteur.c));
          return bloque || ecarte ? 1 : 0;
        }));
      }

      function plannerChercherPlan(playerId, options = {}) {
        return plannerExecuter(plannerChercherPlanEtapes(playerId, options));
      }

      function* plannerChercherPlanEtapes(playerId, options = {}) {
        const budget = Object.assign({}, PLAN_BUDGET, options);
        if (plannerDeterministe()) budget.tempsMaxMs = options.tempsSecuriteMs ?? PLAN_SECURITE.principaleMs * plannerSecurite();
        const menacesDefense = options.prioriteDefense ? plannerMenacesDefense(playerId) : [];
        const comparerDefense = (a, b) => (b.prioriteDefense || 0) - (a.prioriteDefense || 0);
        let debut = plannerHorloge();
        let etatsExplores = 0;
        // Vrai si le plafond de temps a arrêté la recherche avant son budget d'états.
        let coupeParTemps = false;
        let candidatsGeneres = 0;

        const racine = {
          etat: cloneStateForSimulation(),
          plan: [],
          decisions: 0
        };
        // Pose levée faute de place : s'arrêter est alors permis d'emblée.
        if (!racine.etat.islandPlacedThisTurn
          && withSimulatedState(racine.etat, () => poseImpossiblePour(playerId))) {
          racine.etat.islandPlacedThisTurn = true;
        }
        racine.note = withSimulatedState(racine.etat, () => evaluateStrategicState(playerId));
        // Îles payantes : la pose est facultative, s'arrêter est permis d'emblée.
        racine.terminal = obligationIleRemplie(racine.etat);
        racine.prioriteDefense = plannerPrioriteDefense(playerId, menacesDefense);

        /* Sous autopsie, on relève AVANT la recherche : la position de départ
           est alors intacte, et le relevé décrit exactement ce que la
           recherche s'apprêtait à explorer.

           SON COÛT EST RENDU AU BUDGET. Le relevé clone et évalue chaque
           candidat : il dépasse à lui seul les 350 ms de la recherche sur un
           plateau développé. Sans cette restitution, lever l'autopsie suffisait
           à faire échouer la décision qu'elle observait — la recherche partait
           hors budget avant sa première itération, ne générait aucun candidat,
           et rendait la main à la logique historique. Observé sur une vraie
           partie : 7 tours sur 23 en repli, dont 5 sans un seul état exploré.

           Un instrument qui change ce qu'il mesure ne mesure rien. */
        let releveCandidats = null;
        let coutObservation = 0;
        if (plannerAutopsieActive()) {
          plannerNiveau = 0;
          const debutReleve = plannerHorloge();
          releveCandidats = withSimulatedState(racine.etat, () => plannerReleverCandidats(playerId));
          coutObservation = plannerHorloge() - debutReleve;
          debut += coutObservation;
        }

        let meilleur = racine.terminal ? racine : null;
        /* Tous les états terminaux rencontrés, pas seulement le meilleur :
           l'anticipation adverse a besoin de plusieurs finalistes à
           départager selon leur robustesse, et le meilleur avant riposte
           n'est pas forcément le meilleur après. */
        const terminaux = racine.terminal ? [racine] : [];
        let faisceau = [racine];
        const vus = new Set([strategicStateFingerprint(racine.etat)]);
        let profondeurAtteinte = 0;

        // Le plafond porte sur noeud.decisions, pas sur le nombre de clics :
        // ramassages et transmissions doivent laisser chercher la suite.
        // Les budgets temps/états et les empreintes bornent aussi les relais.
        for (let niveau = 0; faisceau.length; niveau++) {
          // Les générateurs s'ouvrent à la racine et se resserrent ensuite.
          plannerNiveau = niveau;
          const suivants = [];

          for (const noeud of faisceau) {
            if (plannerHorloge() - debut > budget.tempsMaxMs) { coupeParTemps = true; break; }
            if (etatsExplores > budget.etatsMax) break;

            // Les générateurs ne modifient pas l'état du nœud : ils simulent
            // sur des clones. Ils profitent donc de la grille de terre.
            const actions = withSimulatedState(noeud.etat, () => avecGrilleTerre(() => {
              const gratuites = plannerTransitionsGratuites(playerId);
              const payantes = noeud.decisions >= budget.decisionsMax ? [] : [
                ...plannerCandidatsMove(playerId),
                ...plannerCandidatsPush(playerId),
                ...plannerCandidatsMagic(playerId),
                ...plannerCandidatsPose(playerId),
                ...plannerCandidatsLancer(playerId),
                ...plannerCandidatsTransport(playerId),
                ...plannerCandidatsDissolution(playerId),
                ...plannerCandidatsInvocation(playerId)
              ];
              return [...gratuites, ...payantes];
            }));
            candidatsGeneres += actions.length;

            for (const action of actions) {
              // Entre deux actions, l'état réel est en place : rendre la main ici
              // ne montre jamais une position simulée.
              if (plannerDoitCeder()) yield;
              if (plannerHorloge() - debut > budget.tempsMaxMs) { coupeParTemps = true; break; }
              if (etatsExplores > budget.etatsMax) break;

              const clone = copieRapide(noeud.etat);
              const resultat = withSimulatedState(clone, () => {
                const applique = plannerAppliquerAction(action);
                if (!applique) return null;
                const note = evaluateStrategicState(playerId);
                /* FERMETURE GRATUITE. Un nœud se classe au faisceau avec le
                   meilleur ramassage ou vol GRATUIT qu'il permet aussitôt : ce
                   gain ne coûte rien et suivra au niveau suivant. Sans cela,
                   « pousser le porteur, aller à côté de sa couronne » était
                   élagué au creux (−652) avant le ramassage qui le relevait. */
                let noteTri = PLAN_POIDS.triPotentiel ? Math.max(note, plannerNotePotentiel(playerId)) : note;
                if (PLAN_POIDS.fermetureGratuite) {
                  for (const t of plannerTransitionsGratuites(playerId)) {
                    if (t.type !== "RAMASSAGE" && t.type !== "VOL") continue;
                    const essai = copieRapide(state);
                    const n = withSimulatedState(essai, () => !plannerAppliquerAction(t) ? -Infinity
                      : PLAN_POIDS.triPotentiel ? plannerNotePotentiel(playerId) : evaluateStrategicState(playerId));
                    if (n > noteTri) noteTri = n;
                  }
                }
                if (PLAN_POIDS.fermeturePoussee) {
                  for (const t of plannerCandidatsPush(playerId)) {
                    if (!t.ejection) continue;
                    const essai = copieRapide(state);
                    const n = withSimulatedState(essai, () => !plannerAppliquerAction(t) ? -Infinity
                      : evaluateStrategicState(playerId));
                    if (n > noteTri) noteTri = n;
                  }
                }
                return {
                  note, noteTri,
                  prioriteDefense: obligationIleRemplie(clone)
                    ? plannerPrioriteDefense(playerId, menacesDefense) : 0,
                  empreinte: strategicStateFingerprint(clone)
                };
              });
              if (!resultat) continue;
              etatsExplores++;

              if (vus.has(resultat.empreinte)) continue;
              vus.add(resultat.empreinte);

              const enfant = {
                etat: clone,
                // Une séquence s'inscrit au plan action par action.
                plan: [...noeud.plan, ...(action.type === "SEQUENCE" ? action.actions : [action])],
                // Une transition gratuite ne consomme pas de profondeur.
                decisions: noeud.decisions + (action.type === "SEQUENCE"
                  ? action.actions.filter(a => !plannerActionGratuite(a)).length
                  : plannerActionGratuite(action) ? 0 : 1),
                note: resultat.note,
                noteTri: resultat.noteTri,
                prioriteDefense: resultat.prioriteDefense,
                terminal: obligationIleRemplie(clone)
              };
              suivants.push(enfant);

              // « S'arrêter ici » entre en concurrence avec toute continuation.
              if (enfant.terminal) {
                terminaux.push(enfant);
                if (!meilleur || comparerDefense(enfant, meilleur) < 0
                  || (comparerDefense(enfant, meilleur) === 0 && enfant.note > meilleur.note)) meilleur = enfant;
              }
            }
          }

          if (!suivants.length) break;
          /* Deux classements, deux moitiés du faisceau : la note complète
             (menaces comprises) garde les plans sûrs, le potentiel garde ceux
             qui passent par un moment exposé avant de se relever. L'un seul
             perdait l'autre famille. */
          const parNote = [...suivants].sort((a, b) => b.note - a.note);
          const parPotentiel = [...suivants].sort((a, b) => (b.noteTri ?? b.note) - (a.noteTri ?? a.note));
          const moitie = Math.ceil(budget.largeurFaisceau / 2);
          const retenus = new Set(plannerFaisceauDiversifie(parNote, moitie));
          for (const n of plannerFaisceauDiversifie(parPotentiel, budget.largeurFaisceau)) {
            if (retenus.size >= budget.largeurFaisceau) break;
            retenus.add(n);
          }
          faisceau = [...retenus];
          profondeurAtteinte = niveau + 1;
          if (plannerHorloge() - debut > budget.tempsMaxMs) { coupeParTemps = true; break; }
          if (etatsExplores > budget.etatsMax) break;
        }

        const duree = plannerHorloge() - debut;
        const finalistes = menacesDefense.length
          ? terminaux.sort((a, b) => comparerDefense(a, b) || b.note - a.note).slice(0, 8)
          : !racine.terminal && !plannerMenaceValidationAdverse(playerId)
          ? plannerFinalistesDiversifies(terminaux, 8)
          : terminaux.sort((a, b) => b.note - a.note).slice(0, 8);
        plannerDernierRapport = {
          joueur: playerId,
          plan: meilleur ? meilleur.plan : [],
          noteDepart: racine.note,
          noteArrivee: meilleur ? meilleur.note : racine.note,
          etatsExplores,
          coupeParTemps,
          candidatsGeneres,
          profondeurAtteinte,
          largeurFaisceau: budget.largeurFaisceau,
          dureeMs: Math.round(duree),
          // Temps passé à observer, exclu du budget de décision ci-dessus.
          coutObservationMs: Math.round(coutObservation),
          // Empreinte attendue après exécution : sert au contrôle de fidélité
          // entre l'état prévu et l'état réellement obtenu.
          empreinteAttendue: meilleur ? strategicStateFingerprint(meilleur.etat) : null,
          // Finalistes triés, prêts pour l'anticipation adverse (V3).
          finalistes,
          finalistesARiposter: finalistes.aExaminer || PLAN_RIPOSTE.finalistes,
          releveCandidats,
          /* Conservés pour la décomposition de score de l'autopsie. Hors
             autopsie ils restent nuls : garder des clones d'état complets à
             chaque décision coûterait de la mémoire pour rien. */
          etatDepart: releveCandidats ? racine.etat : null,
          etatRetenu: releveCandidats && meilleur ? meilleur.etat : null
        };
        return plannerDernierRapport;
      }

      /* =====================================================================
         EXPERT V3 — ANTICIPATION ADVERSE TACTIQUE

         V2 répond « quel est mon meilleur plan ? ». V3 ajoute « et comment
         l'adversaire peut-il le punir ? ».

         Pas de minimax : la recherche principale reste celle de V2. Seuls les
         quelques MEILLEURS plans terminaux sont soumis à une réplique adverse
         courte, puis reclassés selon ce qu'ils valent APRÈS cette réplique. Le
         coût reste donc proportionnel au nombre de finalistes, pas à la taille
         de l'arbre.

         Aucune récursion : la réplique adverse utilise le planner V2 tel quel,
         lequel ne déclenche jamais d'anticipation de son côté.
         ===================================================================== */

      const PLAN_RIPOSTE = {
        finalistes: 4,
        /* 5 / 3 / 250 / 90 ms jusqu'au 02/10 : la riposte s'arrêtait à 3
           décisions quand les vraies ripostes humaines en font 6 (partie du
           30/09, tour 6 : −1 617 prévu, −7 647 réel). Avec le faisceau 48,
           6 décisions portent le gain mesuré de +322 à +427 (30 décisions
           meilleures pour 9 pires). Plus de finalistes (8) n'aidait pas (−29). */
        largeurFaisceau: 8,
        decisionsMax: 6,
        etatsMax: 800,
        tempsMaxMs: 300,
        /* Une menace exécutable avec la seule RÉSERVE adverse est certaine.
           Une menace qui a besoin de cartes encore à piocher n'est que
           plausible : elle se joue avec la main PLAUSIBLE (espérance de la
           pioche), déjà une moyenne. 0,65 jusqu'au 09/11 la rabotait une
           seconde fois : sur les 3 défaites archivées (24 tours signalés), la
           riposte prévue restait au-dessus du résultat réel lu avec l'humain au
           trait (22/10, tour 3 : −880 prévu, −2 010 réel ; à 1 : −2 682).
           Self-play 80 parties contre 0,65 (graines 9500 et 9600) : 44-34-2,
           56 % ± 5,5, couronnes 63 contre 53, même temps de réflexion. */
        poidsMenacePlausible: 1
      };

      const PLAN_RIPOSTE_CRITIQUE = {
        finalistes: 2,
        decisionsMax: 4,
        etatsMax: 350,
        tempsSupplementairesMaxMs: 180
      };

      function plannerPositionCritique() {
        return activeArtifacts().some(couronne => {
          const porteur = couronne.carrierId && characterById(couronne.carrierId);
          if (!porteur) return false;
          const joueur = joueurDuGardien(porteur);
          const distance = aiValidationDistanceForPlayer(joueur, porteur.r, porteur.c);
          return distance <= 2
            || ((joueur.score || 0) >= 2 && distance <= 4)
            || plannerMenaceExpulsion(porteur.player, porteur.r, porteur.c);
        });
      }

      /* Main plausible prêtée au joueur qui entre en jeu : plannerPiocheProchaine
         (comptage des cartes). Jamais sa vraie main : `player.deck` est ordonné,
         seule sa composition est lue. La MAGIE n'y entre que si le décompte la
         rend probable (pioche presque vide) : la prêter à chaque main rendait
         l'IA paranoïaque — aucune case de validation ne paraissait tenable. */

      /** Transition de fin de tour réduite à ses effets de RÈGLE.
       *  Reproduit l'ordre réel du moteur — mise en réserve des cartes non
       *  jouées, passage au joueur suivant, validation des couronnes au DÉBUT
       *  du tour, entrée des couronnes en attente. C'est ce timing qui crée la
       *  fenêtre de punition : les couronnes d'un joueur ne se valident qu'au
       *  début de SON tour suivant, donc après un tour adverse complet. */
      function applyTurnTransitionCore() {
        const sortant = state.players[state.currentPlayer];
        if (!sortant) return null;

        /* MÊME rangement que la vraie fin de tour et que le self-play.

           Ces six lignes recopiaient la règle sur le seul `stash`, qui n'est
           qu'un miroir : la réserve physique restait inchangée. Or c'est elle
           que lit availableActionCount. L'anticipation voyait donc, au tour
           suivant, une réserve différente de celle que la partie aurait
           réellement eue — et le surplus ne partait jamais à la défausse. */
        rangerEtDefausserFinDeTour(sortant);
        applyPassageTourCore();

        /* Ouverture du tour : la MÊME que la partie réelle (regles.js), à la
           main près — l'anticipation ne lit pas la pioche cachée, elle donne
           à l'entrant sa main plausible. */
        const ouverture = applyTurnStartCore({
          distribuer: entrant => {
            const plausible = plannerPiocheProchaine(entrant.id).main;
            entrant.hand = PLAN_TYPES_CARTES.flatMap(action => Array(plausible[action]).fill(action))
              .map((action, i) => ({ id: "plausible-" + state.turn + "-" + i, action, used: false }));
          }
        });
        return { vainqueur: ouverture && !ouverture.continuer ? state.winner : null };
      }

      /** Ce que vaut un plan APRÈS la meilleure réplique adverse courte. */
      /* Part de la note due au PÉRIL ESTIMÉ des couronnes au sol (négative ou
         nulle), sur l'état courant. */
      function plannerPerilSolDansNote(playerId) {
        const poids = PLAN_POIDS.perilCouronneSol;
        if (!poids) return 0;
        const avec = evaluateStrategicState(playerId);
        PLAN_POIDS.perilCouronneSol = 0;
        try { return avec - evaluateStrategicState(playerId); }
        finally { PLAN_POIDS.perilCouronneSol = poids; }
      }

      /* MAGIE ADVERSE PROBABLE. La main plausible arrondit l'espérance : une
         seule MAGIE sur treize cartes n'y entre presque jamais (5/13 ≈ 0,38
         → 0), et la riposte ignorait donc tout pivot adverse. La lui prêter
         à chaque fois rendait l'IA paranoïaque. On joue donc la riposte une
         seconde fois avec une MAGIE en main et l'on pondère par la chance
         réelle de la piocher (comptage des cartes, plannerPiocheProchaine).
         Partie du 30/09, tour 6 : pivot jaune amenant deux couronnes à son
         village, non anticipé (+397 prévu, −7 647 réel). */
      function plannerEvaluerRobustesse(noeudFinal, playerId, budget = {}) {
        return plannerExecuter(plannerEvaluerRobustesseEtapes(noeudFinal, playerId, budget));
      }

      function* plannerEvaluerRobustesseEtapes(noeudFinal, playerId, budget = {}) {
        const sans = yield* plannerEvaluerRobustesseMain(noeudFinal, playerId, budget, null);
        const adverse = plannerAdversaire(playerId);
        if (!adverse || sans.riposte[0] === "FIN DE PARTIE") return sans;
        const pioche = withSimulatedState(copieRapide(noeudFinal.etat),
          () => plannerPiocheProchaine(adverse.id));
        /* POUSSÉE ADVERSE DE PLUS. Même arrondi, même angle mort que la
           MAGIE : la main plausible ne prête qu'un nombre fixe de POUSSER.
           Partie du 03/10, tour 12 : main prêtée 4 MOVE + 1 PUSH, main réelle
           3 + 2 (une chance sur deux) ; la poussée de force 2 qui amenait la
           couronne à mon porteur du coin (10,10) n'existait pas pour l'IA
           (−3 045 prévu, −6 870 réel). Une riposte plus LARGE (16 ou 32
           pistes) ne la trouvait pas non plus : c'est la main, pas la
           recherche. On rejoue donc la riposte avec un POUSSER de plus quand
           cette main a une chance réelle (au moins un quart). */
        const variantes = [];
        if (PLAN_POIDS.magieAdverseProbable && !sans.magieCertaine && pioche.auMoinsMagie > 0) {
          variantes.push({ type: "MAGIC", proba: pioche.auMoinsMagie });
        }
        if (PLAN_POIDS.pousseeAdverseProbable) {
          const p = pioche.auMoinsPush[Math.min(5, (pioche.main.PUSH || 0) + 1)] || 0;
          if (p >= PLAN_POIDS.pousseeAdverseSeuil) variantes.push({ type: "PUSH", proba: p });
        }
        if (!variantes.length) return sans;
        /* Les mains alternatives sont traitées comme exclusives : perte
           espérée = somme des probabilités × pertes, probabilités ramenées à 1
           au plus si leur somme le dépasse. */
        const total = variantes.reduce((s, v) => s + v.proba, 0);
        const echelle = total > 1 ? 1 / total : 1;
        let note = sans.note;
        const resultat = { ...sans };
        for (const v of variantes) {
          const avec = yield* plannerEvaluerRobustesseMain(noeudFinal, playerId, budget, v.type);
          if (avec.note >= sans.note) continue;
          note -= v.proba * echelle * (sans.note - avec.note);
          resultat[v.type === "MAGIC" ? "magie" : "poussee"] = {
            proba: Math.round(v.proba * 100) / 100, note: avec.note, riposte: avec.riposte };
        }
        if (note === sans.note) return sans;
        return { ...resultat, note, menace: Math.round(sans.menace + (sans.note - note)) };
      }

      function* plannerEvaluerRobustesseMain(noeudFinal, playerId, budget = {}, variante = null) {
        const apres = copieRapide(noeudFinal.etat);
        return yield* plannerSimuler(apres, (function* () {
          const adverse = plannerAdversaire(playerId);
          if (!adverse) return { note: noeudFinal.note, riposte: [], menace: 0, garantie: true };

          /* LA RIPOSTE REMPLACE L'ESTIMATION. perilCouronneSol devine, sans
             jouer, si l'adversaire ramassera une couronne laissée au sol. Ici
             on JOUE sa réplique : s'il la prend, la menace mesurée le dit ; s'il
             préfère autre chose (la seconde couronne qui entre, une poussée),
             la couronne n'a rien risqué. Garder aussi l'estimation compterait
             deux fois le même danger — dans P17, 800 points retenus contre un
             dépôt près de mon village que l'adversaire ne visait pas. */
          let noteSansEstimation = PLAN_POIDS.riposteRemplacePeril
            ? noeudFinal.note - plannerPerilSolDansNote(playerId) : noeudFinal.note;
          /* Même double compte pour les gardiens et porteurs « exposés » : la
             part `riposteRemplaceExpose` de ces menaces estimées est retirée. */
          if (PLAN_POIDS.riposteRemplaceExpose) {
            noteSansEstimation += PLAN_POIDS.riposteRemplaceExpose
              * (plannerNotePotentiel(playerId) - noteSansEstimation);
          }

          const reserveGarantie = Object.assign({ MOVE: 0, PUSH: 0, MAGIC: 0 },
            state.players[adverse.id] && state.players[adverse.id].stash);

          const transition = applyTurnTransitionCore();
          if (transition && transition.vainqueur !== null && transition.vainqueur !== undefined) {
            return {
              note: evaluateStrategicState(playerId),
              riposte: ["FIN DE PARTIE"], menace: 0, garantie: true, magieCertaine: true
            };
          }

          // La MAGIE est-elle déjà acquise (réserve ou main plausible) ?
          const entrant = state.players[adverse.id];
          const magieCertaine = (reserveGarantie.MAGIC || 0) > 0
            || (entrant.hand || []).some(carte => carte.action === "MAGIC");
          if (variante === "PUSH") {
            // Un MOVE de la main plausible devient un POUSSER (taille gardée).
            const carte = entrant.hand.find(x => x.action === "MOVE");
            if (carte) carte.action = "PUSH";
            else entrant.hand.push({ id: "plausible-poussee-" + state.turn, action: "PUSH", used: false });
          }
          if (variante === "MAGIC" && !magieCertaine) {
            // Une carte de la main plausible devient la MAGIE : le type le
            // plus fourni, pour que la main garde sa taille.
            const parType = t => entrant.hand.filter(carte => carte.action === t).length;
            const cede = parType("MOVE") >= parType("PUSH") ? "MOVE" : "PUSH";
            const carte = entrant.hand.find(x => x.action === cede);
            if (carte) carte.action = "MAGIC";
            else entrant.hand.push({ id: "plausible-magie-" + state.turn, action: "MAGIC", used: false });
          }

          const avantRiposte = evaluateStrategicState(playerId);
          const ressourcesAvant = plannerRessources(adverse.id);
          // Les buts sans couronne ont leur propre barème : non mesuré, donc nul.
          const prixCarte = butSansCouronnes() ? 0 : PLAN_POIDS.riposteCout * PLAN_POIDS.carteConservee;
          const gardeesAvant = prixCarte ? plannerTotalConservable(adverse.id) : 0;

          const reponse = yield* plannerChercherPlanEtapes(adverse.id, {
            largeurFaisceau: PLAN_RIPOSTE.largeurFaisceau,
            decisionsMax: PLAN_RIPOSTE.decisionsMax,
            etatsMax: PLAN_RIPOSTE.etatsMax,
            tempsMaxMs: PLAN_RIPOSTE.tempsMaxMs,
            tempsSecuriteMs: PLAN_SECURITE.riposteMs * plannerSecurite(),
            ...budget
          });
          // Les réponses existent déjà : les comparer de notre point de vue
          // ne développe aucun arbre supplémentaire. La plus dommageable
          // n'est pas forcément celle que l'adversaire note le mieux pour lui.
          const mesurer = plan => {
            const degat = Math.max(0, avantRiposte - evaluateStrategicState(playerId));
            const ressourcesApres = plannerRessources(adverse.id);
            const garantie = ["MOVE", "PUSH", "MAGIC"].every(type =>
              (ressourcesAvant[type] - ressourcesApres[type]) <= reserveGarantie[type]);
            const menace = degat * (garantie ? 1 : PLAN_RIPOSTE.poidsMenacePlausible);
            const depense = prixCarte
              ? prixCarte * (gardeesAvant - plannerTotalConservable(adverse.id)) : 0;
            return {
              note: noteSansEstimation - menace + depense,
              riposte: plan.map(a => a.type),
              menace: Math.round(menace),
              garantie
            };
          };
          const coupee = !!reponse.coupeParTemps;
          const candidates = reponse.finalistes || [];
          let pire = null;
          let etatPire = null;
          let premiere = null;
          if (!candidates.length) {
            for (const action of reponse.plan) plannerAppliquerAction(action);
            pire = mesurer(reponse.plan);
          } else {
            for (const candidate of candidates) {
              const resultat = withSimulatedState(candidate.etat, () => mesurer(candidate.plan));
              if (!premiere) premiere = resultat;
              if (!pire || resultat.note < pire.note) { pire = resultat; etatPire = candidate.etat; }
            }
            /* La réplique que l'adversaire préfère POUR LUI compte aussi : la
               pire pour moi n'est pas toujours celle qu'il jouera. */
            const part = PLAN_POIDS.riposteRationnelle;
            if (part > 0) pire = { ...pire, note: (1 - part) * pire.note + part * premiere.note };
          }
          const rendu = { ...pire, ripostesComparees: candidates.length || 1, coupee, magieCertaine };
          // La suite ne se cherche qu'une fois, sur la main adverse plausible.
          if (!(PLAN_POIDS.suiteApresRiposte > 0) || variante || state.players.length !== 2) return rendu;
          const suite = yield* plannerSuiteApresRiposte(etatPire, playerId, budget);
          if (suite === null) return rendu;
          return { ...rendu, note: rendu.note + PLAN_POIDS.suiteApresRiposte * suite, suite: Math.round(suite) };
        })());
      }

      /* MA SUITE APRÈS LA RIPOSTE. L'horizon s'arrêtait à la réplique adverse :
         un plan valait ce qu'il en restait, jamais ce qu'il PRÉPARAIT. Deux
         plans également sûrs se départageaient donc à l'estimation, et près
         d'une partie d'Expert sur deux finissait 0-0. Ici on rejoue aussi mon
         tour suivant (courte recherche, main plausible, couronnes validées au
         début du tour comme dans la règle) depuis l'état laissé par la pire
         riposte : ce qu'il rapporte s'ajoute à la note du plan.
         `etat` nul = l'état de simulation courant (riposte déjà appliquée). */
      function* plannerSuiteApresRiposte(etat, playerId, budget = {}) {
        const depart = etat ? copieRapide(etat) : cloneStateForSimulation();
        return yield* plannerSimuler(depart, (function* () {
          const avant = evaluateStrategicState(playerId);
          const transition = applyTurnTransitionCore();
          if (transition && transition.vainqueur !== null && transition.vainqueur !== undefined) {
            return evaluateStrategicState(playerId) - avant;
          }
          if (state.currentPlayer !== playerId) return null;
          const debutTour = evaluateStrategicState(playerId);
          const reponse = yield* plannerChercherPlanEtapes(playerId, {
            largeurFaisceau: PLAN_RIPOSTE.largeurFaisceau,
            decisionsMax: PLAN_RIPOSTE.decisionsMax,
            etatsMax: PLAN_RIPOSTE.etatsMax,
            tempsMaxMs: PLAN_RIPOSTE.tempsMaxMs,
            tempsSecuriteMs: PLAN_SECURITE.riposteMs * plannerSecurite(),
            ...budget
          });
          // Passer reste permis : la suite ne vaut jamais moins que le début du tour.
          const passer = !(reponse.noteArrivee > debutTour);
          const suite = Math.max(debutTour, reponse.noteArrivee) - avant;
          const part = PLAN_POIDS.suiteRiposte;
          if (!(part > 0) || state.winner !== null) return suite;
          /* SA RÉPONSE À MA SUITE. La suite s'arrêtait à la fin de mon tour :
             une couronne ramassée au contact de l'adversaire y valait autant
             qu'une couronne à l'abri. */
          if (!passer) for (const action of reponse.plan) plannerAppliquerAction(action);
          if (state.winner !== null) return suite;
          const suivante = applyTurnTransitionCore();
          if (suivante && suivante.vainqueur !== null && suivante.vainqueur !== undefined) {
            return evaluateStrategicState(playerId) - avant;
          }
          const adverse = state.currentPlayer;
          if (adverse === playerId) return suite;
          const replique = yield* plannerChercherPlanEtapes(adverse, {
            largeurFaisceau: PLAN_RIPOSTE.largeurFaisceau,
            decisionsMax: PLAN_RIPOSTE.decisionsMax,
            etatsMax: PLAN_RIPOSTE.etatsMax,
            tempsMaxMs: PLAN_RIPOSTE.tempsMaxMs,
            tempsSecuriteMs: PLAN_SECURITE.riposteMs * plannerSecurite(),
            ...budget
          });
          for (const action of replique.plan) plannerAppliquerAction(action);
          return (1 - part) * suite + part * (evaluateStrategicState(playerId) - avant);
        })());
      }

      /** Point d'entrée d'Expert V3 : plan de tour V2, puis reclassement des
       *  meilleurs candidats selon leur résistance à la riposte adverse. */
      /* Joueurs pour lesquels l'anticipation est désactivée. Sert au self-play
         V3 contre V2 : V3 étant exactement V2 plus cette couche, il suffit de
         la couper pour un camp pour obtenir le comportement V2 — inutile de
         dupliquer l'ancien planner dans le bundle livré. Vide en jeu normal. */
      const plannerSansAnticipation = new Set();

      function plannerChercherPlanRobuste(playerId, options) {
        return plannerExecuter(plannerChercherPlanRobusteEtapes(playerId, options));
      }

      function* plannerChercherPlanRobusteEtapes(playerId, options) {
        if (plannerSansAnticipation.has(playerId)) return yield* plannerChercherPlanEtapes(playerId, options || {});
        const debutTotal = plannerHorloge();
        plannerCoupuresMagie = 0;
        const principal = yield* plannerChercherPlanEtapes(playerId, { ...options, prioriteDefense: true });
        const finalistes = (principal.finalistes || [])
          .slice(0, principal.finalistesARiposter || PLAN_RIPOSTE.finalistes);

        if (finalistes.length < 2) {
          principal.anticipation = { examines: finalistes.length, dureeMs: 0, rejets: [] };
          principal.dureeTotaleMs = Math.round(plannerHorloge() - debutTotal);
          return principal;
        }

        const debutRiposte = plannerHorloge();
        /* NE RIEN FAIRE COÛTE UN TOUR.

           Le classement par robustesse récompense ce qui ne risque rien — et
           rien ne risque moins que l'immobilité. L'IA renonçait ainsi à
           ramasser une couronne à sa portée parce que la porter l'exposait
           (P08 échouait : « aucune action »).

           Passer son tour n'est pourtant pas gratuit : c'est cinq cartes
           perdues et un tempo offert. Le plan vide se voit donc appliquer ce
           coût, comme n'importe quel autre coup a le sien. */
        const echeanceTour = debutTotal + PLAN_SECURITE.tourMs * plannerSecurite();
        const tempsRiposte = () => plannerDeterministe()
          ? { tempsSecuriteMs: Math.max(50, Math.min(PLAN_SECURITE.riposteMs * plannerSecurite(),
            echeanceTour - plannerHorloge())) }
          : {};
        const examines = [];
        for (const noeud of finalistes) {
          examines.push({
            noeud: noeud,
            robustesse: yield* plannerEvaluerRobustesseEtapes(noeud, playerId, tempsRiposte())
          });
        }
        // Un supplément borné pour les seuls finalistes en situation critique.
        // Une réponse déjà trouvée reste une menace même si la seconde
        // recherche, bornée elle aussi, ne la retrouve pas.
        const debutSupplement = plannerHorloge();
        const echeance = Math.min(echeanceTour, debutSupplement + (plannerDeterministe()
          ? PLAN_SECURITE.critiqueMs * plannerSecurite() : PLAN_RIPOSTE_CRITIQUE.tempsSupplementairesMaxMs));
        const aApprofondir = examines.filter(e =>
          withSimulatedState(e.noeud.etat, () => plannerPositionCritique()))
          .sort((a, b) => b.robustesse.note - a.robustesse.note)
          .slice(0, PLAN_RIPOSTE_CRITIQUE.finalistes);
        let approfondis = 0;
        for (const e of aApprofondir) {
          const restant = echeance - plannerHorloge();
          if (restant <= 0) break;
          const approfondie = yield* plannerEvaluerRobustesseEtapes(e.noeud, playerId, {
            decisionsMax: PLAN_RIPOSTE_CRITIQUE.decisionsMax,
            etatsMax: PLAN_RIPOSTE_CRITIQUE.etatsMax,
            tempsMaxMs: Math.min(PLAN_RIPOSTE.tempsMaxMs, restant),
            tempsSecuriteMs: Math.min(PLAN_SECURITE.riposteMs * plannerSecurite(), restant)
          });
          approfondis++;
          if (approfondie.note < e.robustesse.note) e.robustesse = approfondie;
        }
        examines.forEach(e => {
          if (!e.noeud.plan.length) e.robustesse.note -= PLAN_POIDS.tempoPerdu;
        });
        examines.sort((a, b) => (b.noeud.prioriteDefense || 0) - (a.noeud.prioriteDefense || 0)
          || b.robustesse.note - a.robustesse.note);
        const dureeRiposte = plannerHorloge() - debutRiposte;
        const retenu = examines[0];

        /* Sont consignés comme « rejetés » les plans qui notaient MIEUX que le
           retenu avant riposte : c'est précisément la décision qu'on veut
           pouvoir inspecter — un plan brillant abandonné parce qu'il se fait
           punir. */
        const rejets = examines.slice(1)
          .filter(e => e.noeud.note > retenu.noeud.note)
          .map(e => ({
            plan: e.noeud.plan.map(a => a.type),
            noteFinTour: Math.round(e.noeud.note),
            riposte: e.robustesse.riposte,
            menace: e.robustesse.menace,
            garantie: e.robustesse.garantie,
            noteRobuste: Math.round(e.robustesse.note)
          }));

        principal.plan = retenu.noeud.plan;
        principal.noteArrivee = retenu.noeud.note;
        // La riposte peut changer le plan retenu : la décomposition doit
        // décrire l'état RÉELLEMENT choisi, pas le meilleur avant riposte.
        if (principal.etatDepart) principal.etatRetenu = retenu.noeud.etat;
        principal.empreinteAttendue = strategicStateFingerprint(retenu.noeud.etat);
        principal.anticipation = {
          examines: examines.length,
          dureeMs: Math.round(dureeRiposte),
          noteFinTour: Math.round(retenu.noeud.note),
          noteRobuste: Math.round(retenu.robustesse.note),
          riposte: retenu.robustesse.riposte,
          menace: retenu.robustesse.menace,
          garantie: retenu.robustesse.garantie,
          ripostesComparees: retenu.robustesse.ripostesComparees || 0,
          // Notes après riposte, dans l'ordre du classement final : une
          // décision serrée se lit ici sans rien recalculer (defaites.js).
          classement: examines.slice(0, 6).map(e => Math.round(e.robustesse.note)),
          /* Les plans eux-mêmes, dans le même ordre : la visionneuse les
             décrit et les trace sur le plateau (« ce qu'elle a envisagé »).
             Une poignée d'actions par plan : rien à côté de l'instantané. */
          plansExamines: examines.slice(0, 4).map(e => ({
            plan: e.noeud.plan.map(a => ({ ...a })),
            noteFinTour: Math.round(e.noeud.note),
            noteRobuste: Math.round(e.robustesse.note),
            riposte: e.robustesse.riposte || []
          })),
          // Recherches coupées par un plafond de temps : la décision dépend
          // alors de la vitesse de la machine, et ne se rejoue plus à l'identique.
          principaleCoupee: !!principal.coupeParTemps,
          ripostesCoupees: examines.filter(e => e.robustesse.coupee).length,
          magieCoupee: plannerCoupuresMagie,
          approfondissement: {
            finalistes: approfondis,
            dureeMs: Math.round(plannerHorloge() - debutSupplement)
          },
          rejets: rejets
        };
        principal.dureeTotaleMs = Math.round(plannerHorloge() - debutTotal);
        plannerDernierRapport = principal;
        return principal;
      }

      /* =====================================================================
         RÉFLEXION EN ARRIÈRE-PLAN — le planner dans un Web Worker.

         Le même bundle est chargé une seconde fois dans un Worker, derrière un
         écran factice (js/moteur/worker.js). La page lui envoie l'état de
         simulation — exactement celui que la recherche copie de toute façon à
         sa racine (cloneStateForSimulation) — et reçoit le plan. La recherche
         ne partage alors plus son cœur de processeur avec le rendu 3D.

         LA DÉCISION EST CELLE QUE LA PAGE AURAIT PU PRENDRE : même code, même
         état. Elle n'est pas forcément identique au coup près, car la
         recherche tire au hasard par endroits ; à graine égale elle l'est, et
         `ILYOS_MOTEUR.comparer()` le vérifie.

         RIEN NE DÉPEND DU WORKER. Absent, en panne, trop lent, ou hors des
         cas prévus : moteurReflechir() rend `undefined` et l'appelant garde la
         réflexion découpée dans la page, comme avant. Deux garde-fous :
         - l'empreinte de l'état vue par le Worker doit être celle de la page,
           sinon le plan est refusé (un réglage de partie que le Worker
           ignorerait se verrait ici) ;
         - après exécution, runExpertPlannedTurn compare déjà l'état obtenu à
           l'état prévu.

         Cas laissés à la page : autopsie active (elle a besoin des états
         examinés, trop lourds à transférer), simulation en cours. Le mode
         Rotation (marché, créatures) y restait aussi : l'Expert y jouait donc
         avec la petite recherche de la page. Tout son état voyage dans
         `state.rotation` ; vérifié plan pour plan sur deux parties réelles de
         deckbuilding (scripts/verif-moteur-rotation.js).
         ===================================================================== */
      const MOTEUR_ATTENTE_MAX_MS = 30000;
      /* En arrière-plan, la recherche ne coûte plus d'images : l'Expert y
         cherche deux fois plus large. Mesuré en self-play Node (11 parties,
         filets de temps écartés) contre le budget de la page : 8 victoires,
         2 défaites, 1 nul, pour environ 35 % de temps de réflexion en plus.
         Le repli dans la page garde PLAN_BUDGET, donc les bancs aussi. */
      const MOTEUR_BUDGET_ARRIERE_PLAN = { largeurFaisceau: 96, etatsMax: 24000 };
      /* En arrière-plan aussi : l'Expert rejoue son propre tour suivant après
         la riposte (plannerSuiteApresRiposte). Self-play Node, 160 parties,
         budget ci-dessus des deux côtés, filets de temps écartés : 88
         victoires, 64 défaites, 8 nuls (57,5 % ± 3,9), environ 30 % de
         réflexion en plus. À 1 la suite pèse trop (12-26-2 sur 40) ; à 0,25
         elle ne se voit plus (19-17-4).
         lancerElargi : le CPU connaît tous les lancers de couronne permis par
         les règles (couronne déjà au sol, receveur déjà sur place, île au vide
         quand il a tous ses gardiens, couronne éloignée du village adverse).
         Neutre entre deux CPU (19-19-2 sur 40, situations rares en self-play),
         gardé parce qu'il ne doit pas ignorer un coup légal utile. */
      const MOTEUR_POIDS_ARRIERE_PLAN = { suiteApresRiposte: 0.5, lancerElargi: 1, transportMagie: 1 };
      const MOTEUR_DANS_WORKER = typeof WorkerGlobalScope !== "undefined"
        && typeof self !== "undefined" && self instanceof WorkerGlobalScope;
      const moteur = {
        ouvrier: null, pret: false, enPanne: false, numero: 0, attente: null,
        // Compteurs lus par les tests et le diagnostic.
        reponses: 0, replis: 0, dernierRepli: null, dernierMs: null
      };

      /* Côté Worker : une demande, un rapport. */
      function moteurPlanifier(demande) {
        setBoardSize(demande.grille);
        const debut = performance.now();
        return moteurAvecPoids(demande.poids, () => withSimulatedState(demande.etat, () => {
          const empreinteDepart = strategicStateFingerprint();
          const rapport = plannerChercherPlanRobuste(state.currentPlayer, demande.budget || undefined);
          return { empreinteDepart, rapport: moteurRapportLeger(rapport), ms: Math.round(performance.now() - debut) };
        }));
      }

      /* Réglages prêtés le temps d'un calcul (diagnostic seulement : en partie,
         page et Worker gardent tous deux les réglages du bundle). */
      function moteurAvecPoids(reglages, fn) {
        if (!reglages) return fn();
        /* `graine` : la recherche tire au hasard par endroits (pioches
           simulées, départages) ; sans graine commune, deux calculs de la même
           position peuvent différer sans qu'aucun ne soit faux. */
        const { graine = null, ...poids } = reglages;
        const memoire = selfplayAppliquerPoids(poids);
        if (graine !== null) setTestRandomSeed(graine);
        try { return fn(); }
        finally {
          if (graine !== null) setTestRandomSeed(null);
          selfplayAppliquerPoids(memoire);
        }
      }

      /* Le rapport sans ses états complets (finalistes, relevés d'autopsie) :
         seuls le plan et ses chiffres traversent. */
      function moteurRapportLeger(rapport) {
        if (!rapport) return null;
        const { finalistes, releveCandidats, etatDepart, etatRetenu, ...leger } = rapport;
        return leger;
      }

      function moteurAutorise() {
        if (MOTEUR_DANS_WORKER || moteur.enPanne || ilyosSimulationActive) return false;
        if (typeof Worker !== "function" || !state) return false;
        if (plannerAutopsieActive()) return false;
        try {
          if (/(?:^|[?&])moteur=page(?:&|$)/.test(location.search)) return false;
        } catch (_) { return false; }
        return true;
      }

      function moteurArreter(raison) {
        if (moteur.ouvrier) { try { moteur.ouvrier.terminate(); } catch (_) {} }
        moteur.ouvrier = null;
        moteur.pret = false;
        const attente = moteur.attente;
        moteur.attente = null;
        if (attente) attente.finir(undefined, raison);
      }

      /* Lance le Worker (une fois). Appelé dès qu'un tour d'Expert commence :
         le premier tour se joue dans la page pendant qu'il charge. */
      function moteurDemarrer() {
        if (moteur.ouvrier || !moteurAutorise()) return;
        try {
          const script = document.querySelector('script[src*="js/game.js"]');
          if (!script || !script.src) { moteur.enPanne = true; return; }
          const adresse = new URL("moteur/worker.js", script.src);
          adresse.searchParams.set("jeu", script.src);
          const ouvrier = new Worker(adresse.href);
          moteur.ouvrier = ouvrier;
          ouvrier.onmessage = evenement => {
            if (ouvrier !== moteur.ouvrier) return;
            const message = evenement.data || {};
            if (message.pret) { moteur.pret = true; return; }
            const attente = moteur.attente;
            if (!attente || message.id !== attente.id) return;
            moteur.attente = null;
            if (message.erreur) attente.finir(undefined, "erreur du Worker : " + message.erreur);
            else attente.finir(message.resultat, null);
          };
          ouvrier.onerror = evenement => {
            if (ouvrier !== moteur.ouvrier) return;
            // Un Worker qui ne charge pas ne chargera pas mieux au tour suivant.
            moteur.enPanne = true;
            moteurArreter("Worker en erreur : " + (evenement && evenement.message || "chargement"));
          };
        } catch (erreur) {
          moteur.enPanne = true;
          moteur.ouvrier = null;
        }
      }

      /** Demande le plan du joueur courant au Worker. Rend le rapport, `null`
       *  si la réflexion a été abandonnée (partie quittée), ou `undefined` si
       *  l'appelant doit réfléchir lui-même. */
      function moteurReflechir(joueur, continuer = null, etatFourni = null, poids = null, budget = null) {
        moteurDemarrer();
        if (!moteurAutorise() || !moteur.ouvrier || !moteur.pret) return Promise.resolve(undefined);
        // Une demande encore en cours : son Worker calcule pour une position
        // périmée. On le remplace plutôt que d'attendre derrière lui.
        if (moteur.attente) { moteurArreter("demande remplacée"); return Promise.resolve(undefined); }

        const etat = etatFourni || cloneStateForSimulation();
        const empreintePage = withSimulatedState(etat, () => strategicStateFingerprint());
        const id = ++moteur.numero;
        const debut = performance.now();
        return new Promise(resoudre => {
          const delai = setTimeout(() => {
            if (moteur.attente && moteur.attente.id === id) moteurArreter("sans réponse après " + MOTEUR_ATTENTE_MAX_MS + " ms");
          }, MOTEUR_ATTENTE_MAX_MS);
          moteur.attente = {
            id,
            finir(resultat, raison) {
              clearTimeout(delai);
              if (continuer && !continuer()) { resoudre(null); return; }
              if (resultat && resultat.empreinteDepart !== empreintePage) {
                raison = "le Worker ne voit pas la même position que la page";
                resultat = undefined;
              }
              if (!resultat || !resultat.rapport) {
                moteur.replis++;
                moteur.dernierRepli = raison || "rapport vide";
                console.warn("[ILYOS] réflexion en arrière-plan abandonnée, reprise dans la page :", moteur.dernierRepli);
                resoudre(undefined);
                return;
              }
              moteur.reponses++;
              moteur.dernierMs = Math.round(performance.now() - debut);
              plannerDernierRapport = resultat.rapport;
              resoudre(resultat.rapport);
            }
          };
          try {
            moteur.ouvrier.postMessage({ id, type: "planifier", demande: { etat, grille: GRID, joueur, poids, budget } });
          } catch (erreur) {
            moteur.enPanne = true;
            moteurArreter("envoi impossible : " + erreur.message);
          }
        });
      }

      /* Diagnostic : le plan de la position en cours, calculé dans la page puis
         dans le Worker. Les deux doivent être identiques — à condition
         d'écarter les filets de temps et de fixer le hasard
         (`{ poids: { securiteFacteur: 20, graine: 1 } }`) : un filet atteint
         d'un seul côté, ou un tirage différent, suffit à changer le plan. */
      async function moteurComparer({ poids = null, etatJson = null } = {}) {
        if (!state) return null;
        moteurDemarrer();
        for (let i = 0; i < 400 && moteur.ouvrier && !moteur.pret; i++) await new Promise(r => setTimeout(r, 50));
        /* UNE photo pour les deux. À lancer sur une position FIGÉE : pendant
           un tour d'IA en cours, sa réflexion découpée et celle-ci se
           partageraient les variables de la recherche. `etatJson` : une
           position de self-play (ILYOS_SELFPLAY), sans partie en cours. */
        const etat = etatJson ? JSON.parse(etatJson) : cloneStateForSimulation();
        const joueur = etat.currentPlayer;
        const t0 = performance.now();
        const page = moteurAvecPoids(poids, () => withSimulatedState(copieRapide(etat), () => plannerChercherPlanRobuste(joueur)));
        const msPage = Math.round(performance.now() - t0);
        const ouvrier = await moteurReflechir(joueur, null, etat, poids);
        const planPage = JSON.stringify(page ? page.plan : null);
        const planOuvrier = JSON.stringify(ouvrier ? ouvrier.plan : null);
        return {
          identiques: !!ouvrier && planPage === planOuvrier,
          planPage, planOuvrier, msPage, msOuvrier: moteur.dernierMs,
          // Premiers chiffres à diverger = où chercher la cause d'un écart.
          chiffresPage: page ? [page.noteDepart, page.noteArrivee, page.etatsExplores, page.candidatsGeneres] : null,
          chiffresOuvrier: ouvrier ? [ouvrier.noteDepart, ouvrier.noteArrivee, ouvrier.etatsExplores, ouvrier.candidatsGeneres] : null,
          coupePage: page && page.anticipation ? { principale: page.anticipation.principaleCoupee, ripostes: page.anticipation.ripostesCoupees } : null,
          coupeOuvrier: ouvrier && ouvrier.anticipation ? { principale: ouvrier.anticipation.principaleCoupee, ripostes: ouvrier.anticipation.ripostesCoupees } : null,
          repli: ouvrier ? null : moteur.dernierRepli
        };
      }

      window.ILYOS_MOTEUR = {
        planifier: moteurPlanifier,
        comparer: moteurComparer,
        etat: () => ({
          dansWorker: MOTEUR_DANS_WORKER, lance: !!moteur.ouvrier, pret: moteur.pret, enPanne: moteur.enPanne,
          reponses: moteur.reponses, replis: moteur.replis, dernierRepli: moteur.dernierRepli, dernierMs: moteur.dernierMs
        })
      };

      /* =====================================================================
         MISE EN PLACE DU MODE PERSONNALISÉ — îles puis gardiens, en serpentin.

         L'IA historique posait ses îles comme en cours de partie (vers la
         couronne) puis chaque gardien sur la case de ses îles la plus proche
         du sanctuaire : presque toujours un bord d'île face au vide, que
         l'adversaire éjecte au premier tour. Une mise en place se juge au
         contraire sur trois questions :

         1. Mes gardiens tiendront-ils ? Un gardien est vulnérable si une case
            d'où le pousser dans le vide est du terrain que l'adversaire
            atteindra — ses îles et ses gardiens le disent, même avant qu'il
            n'ait posé ses propres gardiens.
         2. Atteindront-ils la couronne avant les siens ?
         3. Où la couronne ira-t-elle ensuite : une route du sanctuaire à mon
            village, et si possible pas au sien ; voire une île posée sur une
            case de validation adverse, où un gardien bloque d'emblée.
         ===================================================================== */

      /* Terrain « tenu » par l'adversaire : ses gardiens, ses îles, ses
         villages. Ses futurs gardiens partiront de là. */
      function plannerDraftChampAdverse(playerId) {
        const adverse = plannerAdversaire(playerId);
        if (!adverse) return new Map();
        const sources = [];
        for (const g of plannerGardiensDe(adverse.id)) sources.push([g.r, g.c]);
        for (const ile of state.islands) if (ile.owner === adverse.id) sources.push(...ile.cells);
        for (const v of villagesForPlayer(adverse)) sources.push([v.r, v.c]);
        return plannerChampDistance(sources);
      }

      /** Vulnérabilité potentielle d'un gardien posé en (r, c), de 0 à 1. */
      function plannerDraftVulnerabilite(playerId, r, c, champAdverse) {
        // L'adversaire qui joue le premier tour frappe avant que je bouge.
        return plannerVulnerabilitePotentielle(playerId, r, c, champAdverse, true)
          * (plannerDraftJoueEnPremier(playerId) ? 0.6 : 1);
      }

      /* VULNÉRABILITÉ POTENTIELLE, partagée par la mise en place et la case
         d'apparition d'une pose : ce que l'adversaire pourra faire à SON tour,
         y compris avec des gardiens qu'il n'a pas encore. `poseAdverse` dit s'il
         peut encore faire apparaître un pousseur par une pose (sous le plafond
         de gardiens, avec une forme qui tient) : sans cela, un poste de poussée
         vide est bel et bien un abri. */
      function plannerVulnerabilitePotentielle(playerId, r, c, champAdverse, poseAdverse) {
        let pire = 0;
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const force = plannerVideAPortee(r, c, dr, dc, 2);
          if (!force) continue;
          const pr = r - dr, pc = c - dc;
          // Poussée depuis le bord du plateau : impossible.
          if (!inside(pr, pc)) continue;
          let acces;
          if (!isLand(pr, pc)) {
            /* Poste de poussée VIDE : ce n'est pas un abri. L'adversaire peut
               y poser une île, y faire apparaître un gardien et pousser dans
               le même tour. Un gardien posé dans un « couloir » entre deux
               vides était ainsi la cible idéale — mesuré : le premier draft
               Expert perdait autant de gardiens de mise en place en quatre
               tours que l'historique (37 sur 120 contre 34). */
            if (!poseAdverse) continue;
            acces = PLAN_POIDS.draftMenacePose;
          } else {
            const occupant = characterAt(pr, pc);
            if (occupant && occupant.player === playerId) continue;
            const d = occupant ? 0 : champAdverse.get(key(pr, pc));
            // Hors de toute route adverse, une pose peut encore la relier.
            acces = d === undefined ? 0.15 : d <= 3 ? 1 : d <= 6 ? 0.6 : 0.3;
          }
          const table = PLAN_POIDS.graviteParForce || [1];
          pire = Math.max(pire, table[Math.min(force, table.length) - 1] * acces);
        }
        return pire;
      }

      // Le draft terminé, le joueur 0 ouvre la partie (finishCustomDraft).
      function plannerDraftJoueEnPremier(playerId) {
        return playerId === 0;
      }

      /** Note rapide d'une case comme futur poste de gardien. */
      function plannerDraftNoteCase(playerId, r, c, champs) {
        const adverse = plannerAdversaire(playerId);
        const dCouronne = champs.couronne.get(key(r, c));
        let note = PLAN_POIDS.draftAcces * plannerProximite(dCouronne === undefined ? Infinity : dCouronne);
        note -= PLAN_POIDS.draftVulnerabilite * plannerDraftVulnerabilite(playerId, r, c, champs.adverse);
        if (adverse && isCrownValidationCell(adverse, r, c)) note += PLAN_POIDS.blocageValidation * 0.6;
        return note + plannerDraftNoteContact(playerId, r, c);
      }

      /** Proximité à vol d'oiseau d'un gardien adverse, à défaut d'une de ses
       *  îles (PLAN_POIDS.draftContact, style Combat). */
      function plannerDraftNoteContact(playerId, r, c) {
        const adverse = PLAN_POIDS.draftContact ? plannerAdversaire(playerId) : null;
        if (!adverse) return 0;
        const gardiens = plannerGardiensDe(adverse.id).map(g => [g.r, g.c]);
        const cibles = gardiens.length ? gardiens
          : state.islands.filter(i => i.owner === adverse.id).flatMap(i => i.cells);
        if (!cibles.length) return 0;
        return PLAN_POIDS.draftContact
          * plannerProximite(Math.min(...cibles.map(([tr, tc]) => Math.abs(tr - r) + Math.abs(tc - c))));
      }

      function plannerDraftCouronnes() {
        const cibles = activeArtifacts()
          .map(a => { const p = a.carrierId ? characterById(a.carrierId) : null; return p ? [p.r, p.c] : [a.r, a.c]; })
          .filter(([r, c]) => Number.isFinite(r) && Number.isFinite(c));
        return cibles.length ? cibles : [[CENTER.r, CENTER.c]];
      }

      /* ROUTE ESTIMÉE de la couronne jusqu'aux cases de validation d'un joueur.
         Pendant la mise en place, une route n'est presque jamais complète :
         mesurée sur le terrain seul, elle restait « infinie » jusqu'à la
         dernière île, et une île qui avançait vers le village ne rapportait
         rien. Ici chaque case de vide traversée coûte un surcoût — il faudra
         une pose pour la combler — si bien que chaque île qui rapproche est
         récompensée. Diagonales à 2 comme les déplacements. */
      function plannerDraftRouteEstimee(joueur, depuis) {
        const cibles = crownValidationCellsForPlayer(joueur);
        const vide = PLAN_POIDS.draftCoutVide;
        const cout = new Map();
        const files = [[]];
        for (const [r, c] of cibles) {
          if (!inside(r, c)) continue;
          const d = isLand(r, c) ? 0 : vide;
          const k = key(r, c);
          if ((cout.get(k) ?? Infinity) <= d) continue;
          cout.set(k, d);
          (files[d] ||= []).push([r, c, d]);
        }
        for (let niveau = 0; niveau < files.length; niveau++) {
          const file = files[niveau];
          if (!file) continue;
          for (let i = 0; i < file.length; i++) {
            const [r, c, d] = file[i];
            if (d !== cout.get(key(r, c))) continue;
            for (const arete of movementEdges(r, c)) {
              const nd = d + arete.cost + (isLand(arete.r, arete.c) ? 0 : vide);
              const k = key(arete.r, arete.c);
              if (nd >= (cout.get(k) ?? Infinity)) continue;
              cout.set(k, nd);
              (files[nd] ||= []).push([arete.r, arete.c, nd]);
            }
          }
        }
        return Math.min(...depuis.map(([r, c]) => cout.get(key(r, c)) ?? 60));
      }

      /** Choix d'île du draft : l'emplacement qui offre les meilleurs postes
       *  de gardien et la meilleure route pour la couronne. */
      function plannerDraftIle(playerId) {
        const toutes = findAutomaticIslandPlacement(playerId, PLAN_POSE_ENUM_MAX);
        if (!Array.isArray(toutes) || !toutes.length) return null;
        const adverse = plannerAdversaire(playerId);
        const draft = state.draft;
        const gardiensAPoser = Math.max(1, draft
          ? draft.guardiansPerPlayer - draft.placedGuardians[playerId] : 1);

        /* Présélection par familles, pour que chaque idée soit examinée :
           classement historique, contact du sanctuaire, cases de validation
           adverses, abords de mes propres villages. */
        const pres = (cells, cibles) => Math.min(...cells.flatMap(([r, c]) =>
          cibles.map(([tr, tc]) => Math.abs(r - tr) + Math.abs(c - tc))));
        const miennes = crownValidationCellsForPlayer(state.players[playerId]);
        const siennes = adverse ? crownValidationCellsForPlayer(adverse) : [];
        const couronnes = plannerDraftCouronnes();
        const choisies = new Set();
        const retenir = (liste, n) => liste.slice(0, n).forEach(p => choisies.add(p));
        retenir(toutes, 30);
        retenir([...toutes].sort((a, b) => pres(a.cells, couronnes) - pres(b.cells, couronnes)), 30);
        retenir(toutes.filter(p => siennes.length && pres(p.cells, siennes) === 0), 12);
        retenir([...toutes].sort((a, b) => pres(a.cells, miennes) - pres(b.cells, miennes)), 10);

        let meilleure = null;
        let meilleureNote = -Infinity;
        for (const pose of choisies) {
          const clone = cloneStateForSimulation();
          const note = withSimulatedState(clone, () => {
            state.islands.push({ id: -1, owner: playerId, shapeKey: pose.shapeKey,
              cells: pose.cells.map(([r, c]) => [r, c]), fromSetup: true });
            return avecGrilleTerre(() => {
              const champs = { couronne: plannerChampDistance(couronnes), adverse: plannerDraftChampAdverse(playerId) };
              const cases = [];
              for (const ile of state.islands) {
                if (ile.owner !== playerId) continue;
                for (const [r, c] of ile.cells) if (!characterAt(r, c)) cases.push([r, c]);
              }
              const notes = cases.map(([r, c]) => plannerDraftNoteCase(playerId, r, c, champs))
                .sort((a, b) => b - a);
              let total = notes.slice(0, gardiensAPoser).reduce((s, n) => s + n, 0);
              /* Route de la couronne : du sanctuaire à mon village, et à
                 celui de l'adversaire. Bornée : une route coupée n'est qu'un
                 retard, une pose pourra la rétablir. */
              const adverseR = plannerAdversaire(playerId);
              const routeMoi = plannerDraftRouteEstimee(state.players[playerId], couronnes);
              const routeLui = adverseR ? plannerDraftRouteEstimee(adverseR, couronnes) : routeMoi;
              total += PLAN_POIDS.draftRoute * (routeLui - routeMoi);
              return total;
            });
          });
          if (note > meilleureNote) { meilleureNote = note; meilleure = pose; }
        }
        return meilleure;
      }

      /** Choix de case du draft pour un gardien : l'évaluateur de partie, plus
       *  la vulnérabilité potentielle face aux gardiens que l'adversaire n'a
       *  pas encore posés. */
      function plannerDraftGardien(playerId, candidates) {
        let meilleure = candidates[0];
        let meilleureNote = -Infinity;
        /* Course à la couronne : en mode personnalisé, le plateau se remplit
           vite et le premier qui marque gagne souvent. Sans ce terme, la
           sécurité l'emportait et l'IA logeait ses gardiens dans le coin de son
           propre village, à l'abri mais à dix cases de la couronne — mesuré :
           3 victoires, 13 défaites contre le draft historique. */
        const champCouronne = avecGrilleTerre(() => plannerChampDistance(plannerDraftCouronnes()));
        for (const [r, c] of candidates) {
          const clone = cloneStateForSimulation();
          const note = withSimulatedState(clone, () => {
            state.characters.push({ id: "draft-essai", player: playerId, r, c });
            state.currentPlayer = playerId;
            const evaluation = evaluateStrategicState(playerId);
            const d = champCouronne.get(key(r, c));
            const course = PLAN_POIDS.draftAccesGardien
              * plannerProximite(d === undefined ? Infinity : d);
            return evaluation + course + plannerDraftNoteContact(playerId, r, c) - avecGrilleTerre(() => PLAN_POIDS.draftVulnerabilite
              * plannerDraftVulnerabilite(playerId, r, c, plannerDraftChampAdverse(playerId)));
          });
          if (note > meilleureNote) { meilleureNote = note; meilleure = [r, c]; }
        }
        return meilleure;
      }
