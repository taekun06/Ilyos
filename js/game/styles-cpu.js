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
          fois: { carteConservee: 0.6, courseParCase: 2.5, accesCouronne: 2, couronnePortee: 4,
            validationPrete: 1.4, gardienExpose: 0.7, porteurExposeRiposte: 0.7,
            draftRoute: 2.5, draftAcces: 1.6, draftAccesGardien: 2, draftVulnerabilite: 0.6 },
          fixe: { paquetPreference: { ELAN: 4, BOND: 4 } }
        },
        // Garde ses cartes, se protège, puis joue un très gros tour.
        econome: {
          nom: "Économe",
          fois: { draftVulnerabilite: 1.5 },
          fixe: { paquetPreference: { ARCANE: 4, MAGIC: 2 } }
        },
        // Chasse les gardiens adverses.
        combat: {
          nom: "Combat",
          fois: { carteConservee: 0.6, gardienMarginal: 3, utiliteMenace: 2, utiliteMenaceMultiple: 2 },
          fixe: { cibleAdverse: 900, draftContact: 1500, paquetPreference: { BELIER: 4, PUSH: 3 } }
        }
      };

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
