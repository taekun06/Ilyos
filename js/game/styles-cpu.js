      /* =====================================================================
         STYLES DU CPU EXPERT (demande de Taekun, 22/12)

         Même moteur de recherche, autres priorités : un style est un jeu de
         réglages de PLAN_POIDS (et des tables des modes) prêté pendant les
         décisions de ce joueur — draft, choix de cartes et tours.

         `fois` multiplie le réglage courant : un style suit donc les
         réajustements du barème. `fixe` le remplace.
         ===================================================================== */
      const CPU_STYLES = {
        // Court après la couronne et marque vite, quitte à s'exposer.
        rush: {
          nom: "Rush",
          phrase: "CPU Rush : il fonce sur la couronne.",
          fois: { courseParCase: 2.5, accesCouronne: 1.7, couronnePortee: 4,
            validationPrete: 1.5, draftRoute: 2.5, draftAcces: 1.6, draftAccesGardien: 1.6, draftVulnerabilite: 0.8 },
          fixe: { paquetPreference: { ELAN: 4, BOND: 4 } }
        },
        // Garde ses cartes, se protège, puis joue un très gros tour.
        econome: {
          nom: "Avare",
          phrase: "CPU Avare : il garde ses cartes pour un gros tour.",
          fois: { draftVulnerabilite: 1.5 },
          fixe: { paquetPreference: { ARCANE: 4, MAGIC: 2 } }
        },
        // Chasse les gardiens adverses.
        combat: {
          nom: "Combat",
          phrase: "CPU Combat : il chasse tes gardiens.",
          fois: { carteConservee: 0.9 },
          /* Draft : celui de l'Expert, sans prime au contact. Placer ses
             gardiens au plus près des adverses (draftContact 500) lui coûtait
             des parties : 16-22-2 contre Avare, 20-18-2 sans. */
          // cibleAdverse reste bas : trop haut, il préfère menacer que tuer.
          fixe: { gardienAdverse: 3, cibleAdverse: 300, paquetPreference: { BELIER: 4, PUSH: 3 } }
        }
      };

      /** Style d'un nouveau CPU, au hasard. Seul l'Expert réfléchit avec le
       *  planner, donc seul l'Expert a un style. `?style=rush` l'impose. */
      function cpuTirerStyle(difficulte) {
        if (difficulte !== "expert") return null;
        try {
          const impose = new URLSearchParams(location.search).get("style");
          if (CPU_STYLES[impose]) return impose;
        } catch (_) {}
        const noms = Object.keys(CPU_STYLES);
        return noms[Math.floor(gameRandom() * noms.length)];
      }

      /** Annonce le style au début de la partie (au téléphone, le bandeau ne
       *  montre pas le nom du joueur). */
      function cpuAnnoncerStyle() {
        const partie = state;
        const styles = [...new Set((state?.players || []).map(j => j.aiStyle).filter(s => CPU_STYLES[s]))];
        if (styles.length !== 1) return;
        setTimeout(() => {
          if (state === partie) showToast(CPU_STYLES[styles[0]].phrase);
        }, 1500);
      }

      /** Les réglages d'un style, en clés de PLAN_POIDS. `null` si inconnu. */
      function cpuStylePoids(nom) {
        const style = CPU_STYLES[nom];
        if (!style) return null;
        const poids = { ...style.fixe };
        for (const [cle, facteur] of Object.entries(style.fois)) {
          const base = PLAN_POIDS[cle];
          poids[cle] = Array.isArray(base) ? base.map(v => v * facteur) : base * facteur;
        }
        return poids;
      }

      /** Déplie `{ style: "rush", … }` en réglages ; les autres clés priment. */
      function cpuDeplierStyle(poids) {
        if (!poids || !poids.style) return poids;
        const { style, ...reste } = poids;
        return { ...cpuStylePoids(style), ...reste };
      }

      /** Le style d'un joueur CPU, à joindre aux réglages prêtés. */
      function cpuReglagesJoueur(playerId) {
        const style = state?.players?.[playerId]?.aiStyle;
        return style && CPU_STYLES[style] ? { style } : {};
      }

      /** Joue `fn` avec le style de ce joueur. */
      function cpuAvecStyle(playerId, fn) {
        const memoire = selfplayAppliquerPoids(cpuReglagesJoueur(playerId));
        try { return fn(); } finally { selfplayAppliquerPoids(memoire); }
      }
