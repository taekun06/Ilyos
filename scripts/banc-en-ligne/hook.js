      window.__IL = {
        get state() { return state; },
        local: () => localPlayerIndex, connecte: () => onlineConnected, role: () => onlineRole,
        revision: () => networkRevision,
        draftPick: () => draftCurrentPick(),
        jouerDraft: () => { const d = decisionDraft(false); const cree = appliquerDecisionDraft(d); if (!cree) console.warn('draft: rien posé', JSON.stringify(d)); advanceDraft(); return !!cree; },
        choix: () => { if (typeof choixEnCours !== 'function' || !choixEnCours()) return null; const j = choixJoueurAuTrait(); return j ? j.id : null; },
        prendreChoix: () => { const c = state.rotation.choix; const i = c.cartes.findIndex((_, k) => !c.pris.some(x => x.index === k)); return choixAMoi() ? choixPrendre(i) : 'pas-a-moi'; },
        confirmer: () => confirmSymmetricSetup(),
        jouer: async (diff = "normal") => {
          if (!state) return;
          state.undoHistory = []; state.inputLocked = false; state.aiThinking = false; state.turnTransitioning = false;
          const moi = state.currentPlayer;
          state.players.forEach((p, i) => { p.isAI = i === moi; p.aiDifficulty = i === moi ? diff : null; });
          const token = ++aiRunToken;
          try { await runAITurn(token); } finally { if (state) state.players.forEach(p => { p.isAI = false; p.aiDifficulty = null; }); }
        },
        signature: () => state ? JSON.stringify({
          cp: state.currentPlayer, turn: state.turn, phase: state.phase, w: state.winner,
          sc: state.players.map(p => p.score), hands: state.players.map(p => (p.hand||[]).length + '/' + (p.deck||[]).length + '/' + (p.discard||[]).length),
          is: state.islands.map(i => i.id + ':' + i.cells.map(c => c.join(',')).join(' ')).sort(),
          ch: state.characters.map(c => c.id + '@' + c.r + ',' + c.c).sort(),
          a: [state.artifact, state.secondArtifact].map(a => a && [a.r, a.c, a.carrierId, a.active].join(',')),
          d: state.draft ? state.draft.index : null, m: state.murs ? state.murs.length : null,
          rot: state.rotation ? JSON.stringify(state.rotation).length : null
        }) : null,
      };
