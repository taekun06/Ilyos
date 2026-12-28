/* Scénarios du banc en ligne (lancer.js). opts : réglages de l'hôte ;
   setup : champs de l'écran de mise en place (Personnalisé) ; incidents :
   ce qui arrive en cours de partie, au tour indiqué. */
module.exports = {
  classique: { code: 'CLA1', opts: { board: 'classic' }, maxTours: 8, diff: 'expert' },
  symetrique: { code: 'SYM1', opts: { board: 'symmetric' }, maxTours: 8, diff: 'expert' },
  perso: { code: 'PER1', opts: { board: 'custom' }, maxTours: 8, diff: 'expert' },
  grand: { code: 'GRD1', opts: { board: 'classic', size: '13' }, maxTours: 8, diff: 'expert' },
};
Object.assign(module.exports, {
  options: { code: 'OPT1', opts: { board: 'custom' }, maxTours: 10, diff: 'expert', setup: { customWallsCheckbox: true, customPortalsCheckbox: true, customPaidIslandsCheckbox: true, customArmyCheckbox: true } },
  balises: { code: 'BAL1', opts: { board: 'custom' }, maxTours: 40, diff: 'expert', setup: { customRotationButSelect: 'balises' } },
  effondrement: { code: 'EFF1', opts: { board: 'custom' }, maxTours: 40, diff: 'expert', setup: { customRotationButSelect: 'effondrement' } },
  oeufs: { code: 'OEU1', opts: { board: 'custom' }, maxTours: 12, diff: 'expert', setup: { customOeufsLoupCheckbox: true, customNeutreMinionCheckbox: true, customDeckbuildingCheckbox: true } },
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
const coupure = (qui, tour, ms, { online = false } = {}) => ({ type: 'coupure ' + ms + 'ms', qui, tour, faire: async ({ app, relay, journal }) => {
  relay.coupe.add(app.page); await sleep(ms); relay.coupe.delete(app.page);
  journal.push('<< fin coupure ' + qui);
  if (online) await app.page.evaluate(() => window.dispatchEvent(new Event('online'))).catch(() => {});
} });
const recharge = (qui, tour, attente = 1500) => ({ type: 'rechargement', qui, tour, faire: async ({ app, H, journal }) => {
  await app.page.reload(); await app.page.waitForFunction(() => !!window.ILYOS_TEST && !!window.__IL, null, { timeout: 60000 });
  await sleep(attente);
  await H.reprendre(app.page); journal.push('<< reprise ' + qui);
} });
Object.assign(module.exports, {
  coupureInvite: { code: 'CPI1', opts: { board: 'classic' }, maxTours: 14, diff: 'expert', incidents: [coupure('invite', 3, 25000), coupure('invite', 7, 8000, { online: true })] },
  coupureHote: { code: 'CPH1', opts: { board: 'classic' }, maxTours: 14, diff: 'expert', incidents: [coupure('hote', 3, 25000), coupure('hote', 7, 8000)] },
  rechargeInvite: { code: 'RLI1', opts: { board: 'symmetric' }, maxTours: 12, diff: 'expert', incidents: [recharge('invite', 3), recharge('invite', 6, 0)] },
  rechargeHote: { code: 'RLH1', opts: { board: 'classic', timer: 120 }, maxTours: 12, diff: 'expert', incidents: [recharge('hote', 3), recharge('hote', 6, 0)] },
});
const horsLigne = (qui, tour, ms) => ({ type: 'joue hors ligne ' + ms + 'ms', qui, tour, faire: async ({ app, relay, journal }) => {
  // attend que ce soit son tour, coupe, joue, puis rétablit
  for (let k = 0; k < 120; k++) { const ok = await app.page.evaluate(() => window.__IL.state.currentPlayer === window.__IL.local() && !window.__occupe).catch(() => false); if (ok) break; await sleep(250); }
  await app.page.evaluate(() => { window.__horsLigne = true; });
  relay.coupe.add(app.page); await sleep(ms); relay.coupe.delete(app.page);
  await app.page.evaluate(() => { window.__horsLigne = false; }); journal.push('<< fin hors ligne ' + qui);
} });
const finPendantCoupure = (tour) => ({ type: 'victoire pendant coupure', qui: 'invite', tour, faire: async ({ hote, invite, relay, journal }) => {
  for (let k = 0; k < 160; k++) { const ok = await hote.page.evaluate(() => window.__IL.state.currentPlayer === 0 && !window.__occupe).catch(() => false); if (ok) break; await sleep(250); }
  relay.coupe.add(invite.page);
  await sleep(500);
  const r = await hote.page.evaluate(() => { const t = window.ILYOS_TEST; let s; for (let i = 0; i < 3; i++) s = t.marquer(0); return { s, w: window.__IL.state.winner }; });
  journal.push('victoire hôte forcée ' + JSON.stringify(r));
  await sleep(20000); relay.coupe.delete(invite.page); journal.push('<< fin coupure invite');
} });
Object.assign(module.exports, {
  horsLigneInvite: { code: 'HLI1', opts: { board: 'classic' }, maxTours: 10, diff: 'expert', incidents: [horsLigne('invite', 2, 20000), horsLigne('hote', 6, 20000)] },
  hoteIdGarde: { code: 'HIG1', opts: { board: 'classic' }, maxTours: 10, diff: 'expert', relayOpts: { garderIdMs: 8000 }, incidents: [recharge('hote', 3, 500)] },
  victoireCoupure: { code: 'VIC1', opts: { board: 'classic' }, maxTours: 30, diff: 'expert', incidents: [finPendantCoupure(3)] },
  coupuresDouble: { code: 'DBL1', opts: { board: 'custom' }, maxTours: 10, diff: 'expert', setup: { customWallsCheckbox: true }, incidents: [coupure('hote', 3, 18000), coupure('invite', 3, 22000), recharge('invite', 6, 0)] },
});
// Modes récents (décembre 2026) : Catapulte, formes d'îles à l'essai,
// Portails, avec et sans coupure.
Object.assign(module.exports, {
  catapulte: { code: 'CAT1', opts: { board: 'custom' }, maxTours: 14, diff: 'expert', setup: { customCatapultCheckbox: true } },
  formes: { code: 'FOR1', opts: { board: 'custom' }, maxTours: 14, diff: 'expert', setup: { formesEnPlus: true } },
  portails: { code: 'POR1', opts: { board: 'custom' }, maxTours: 14, diff: 'expert', setup: { customPortalsCheckbox: true } },
  recentsCoupure: { code: 'REC1', opts: { board: 'custom' }, maxTours: 16, diff: 'expert', setup: { customCatapultCheckbox: true, customPortalsCheckbox: true, formesEnPlus: true, customDeckbuildingCheckbox: true }, incidents: [coupure('invite', 3, 20000), recharge('hote', 7, 0), coupure('hote', 11, 8000)] },
  marcheRecharge: { code: 'MAR1', opts: { board: 'custom' }, maxTours: 14, diff: 'expert', setup: { customDeckbuildingCheckbox: true, customRotationButSelect: 'balises' }, incidents: [recharge('invite', 3), coupure('hote', 8, 20000)] },
});
// Buts de Rotation demandés par l'hôte (l'écran Rotation n'a pas d'option
// en ligne aujourd'hui : ces scénarios disent si l'état voyage bien).
Object.assign(module.exports, {
  pelerin: { code: 'PEL1', opts: { board: 'classic', rotation: { but: 'pelerin', couches: [] } }, maxTours: 14, diff: 'expert', incidents: [coupure('invite', 4, 18000)] },
  moisson: { code: 'MOI1', opts: { board: 'classic', rotation: { but: 'moisson', couches: [] } }, maxTours: 14, diff: 'expert', incidents: [recharge('invite', 4)] },
  territoire: { code: 'TER1', opts: { board: 'classic', rotation: { but: 'territoire', couches: [] } }, maxTours: 14, diff: 'expert', incidents: [coupure('hote', 4, 18000)] },
  traversee: { code: 'TRA1', opts: { board: 'classic', rotation: { but: 'traversee', couches: [] } }, maxTours: 14, diff: 'expert', incidents: [recharge('hote', 4)] },
});
