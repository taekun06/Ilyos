// Campagne coop, Expédition (js/game/campagne.js) : la carte propose deux
// îles, un chapitre gagné offre une relique qui s'applique au suivant, la
// progression survit au rechargement, une défaite renvoie au village.
const { test, expect } = require('@playwright/test');

test('campagne coop · expédition, relique et sauvegarde', async ({ page }) => {
  test.setTimeout(120000);
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  await page.goto('/?campagne');
  await page.waitForSelector('#campagneVoile .cp-map', { timeout: 60000 });
  await page.evaluate(() => { localStorage.removeItem('ilyos-campagne-expedition-v1'); ILYOS_CAMPAGNE.ouvrir('expedition'); });
  const ouverts = await page.$$eval('#campagneVoile [data-noeud]', ns => ns.map(n => n.dataset.noeud));
  expect(ouverts).toHaveLength(2);
  const ex0 = await page.evaluate(() => ILYOS_CAMPAGNE.expedition());
  expect(ex0.etapes[0]).toEqual(ouverts);

  // Premier chapitre : gagné → relique.
  await page.click(`[data-noeud="${ouverts[0]}"]`);
  await page.waitForSelector('#campagneVoile [data-action="go"]', { timeout: 30000 });
  await page.click('[data-action="go"]');
  await page.evaluate(() => ILYOS_CAMPAGNE.terminer(true));
  await page.waitForSelector('#campagneVoile [data-relique="lanterne"]', { timeout: 30000 });
  expect((await page.evaluate(() => ILYOS_CAMPAGNE.expedition())).etat).toBe('recompense');
  await page.click('[data-relique="lanterne"]');

  // Sauvegarde : la carte reprend à l'étape 2 après rechargement.
  await page.reload();
  await page.waitForSelector('#campagneVoile .cp-map', { timeout: 60000 });
  const ex1 = await page.evaluate(() => ILYOS_CAMPAGNE.expedition());
  expect(ex1.chemin).toEqual([ouverts[0]]);
  expect(ex1.reliques.lanterne).toBe(1);
  const etape2 = await page.$$eval('#campagneVoile [data-noeud]', ns => ns.map(n => n.dataset.noeud));
  expect(etape2).toEqual(ex1.etapes[1]);

  // La Lanterne allonge le répit du chapitre suivant ; une défaite clôt l'expédition.
  await page.click(`[data-noeud="${etape2[0]}"]`);
  await page.waitForSelector('#campagneVoile [data-action="go"]', { timeout: 30000 });
  const cp = await page.evaluate(() => ILYOS_CAMPAGNE.etat());
  const repitChapitre = await page.evaluate(id => ILYOS_CAMPAGNE.repitChapitre(id), etape2[0]);
  expect(cp.repit).toBe(repitChapitre + 1);
  expect(cp.expedition).toBe(true);
  await page.click('[data-action="go"]');
  await page.evaluate(() => ILYOS_CAMPAGNE.terminer(false));
  await page.waitForSelector('#campagneVoile [data-action="nouvelle"]', { timeout: 30000 });
  expect((await page.evaluate(() => ILYOS_CAMPAGNE.expedition())).etat).toBe('perdue');
  await page.click('[data-action="nouvelle"]');
  const ex2 = await page.evaluate(() => ILYOS_CAMPAGNE.expedition());
  expect(ex2.chemin).toEqual([]);
  expect(ex2.reliques.lanterne).toBe(0);
  expect(erreurs).toEqual([]);
});
