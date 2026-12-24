// Campagne coop, Expédition (js/game/campagne.js) : la carte propose deux
// îles, un chapitre gagné offre une relique qui s'applique au suivant, une
// halte (Feu de camp ou Marchand) remplace une île, la progression survit
// au rechargement, une défaite renvoie au village.
const { test, expect } = require('@playwright/test');

test('campagne coop · expédition, relique, halte et sauvegarde', async ({ page }) => {
  test.setTimeout(120000);
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  await page.goto('/?campagne');
  await page.waitForSelector('#campagneVoile .cp-map', { timeout: 60000 });
  await page.evaluate(() => { localStorage.removeItem('ilyos-campagne-expedition-v2'); ILYOS_CAMPAGNE.ouvrir('expedition'); });
  const ouverts = await page.$$eval('#campagneVoile [data-noeud]', ns => ns.map(n => n.dataset.noeud));
  expect(ouverts).toHaveLength(2);
  const ex0 = await page.evaluate(() => ILYOS_CAMPAGNE.expedition());
  expect(ex0.etapes[0].map(n => n.id)).toEqual(ouverts);
  // Dernière étape : la voie sûre et la voie ★ du chapitre de fin.
  expect(ex0.etapes[ex0.etapes.length - 1].map(n => n.type)).toEqual(['chapitre', 'elite']);
  // Étape 2 : une halte et une île.
  expect(ex0.etapes[1].map(n => n.type).sort()).toEqual(['chapitre', 'evenement']);

  // Premier chapitre : gagné → relique (une relique du tirage, la première proposée).
  await page.click('#campagneVoile [data-etape="0"][data-index="0"]');
  await page.waitForSelector('#campagneVoile [data-action="go"]', { timeout: 30000 });
  await page.click('[data-action="go"]');
  await page.evaluate(() => ILYOS_CAMPAGNE.terminer(true));
  await page.waitForSelector('#campagneVoile [data-relique]', { timeout: 30000 });
  expect((await page.evaluate(() => ILYOS_CAMPAGNE.expedition())).etat).toBe('recompense');
  const offre = await page.$$eval('#campagneVoile [data-relique]', bs => bs.map(b => b.dataset.relique));
  expect(offre.length).toBeGreaterThan(0);
  const prise = offre.includes('lanterne') ? 'lanterne' : offre[0];
  await page.click(`[data-relique="${prise}"]`);

  // Sauvegarde : la carte reprend à l'étape 2 après rechargement.
  await page.reload();
  await page.waitForSelector('#campagneVoile .cp-map', { timeout: 60000 });
  const ex1 = await page.evaluate(() => ILYOS_CAMPAGNE.expedition());
  expect(ex1.chemin).toEqual([0]);
  expect(ex1.reliques[prise]).toBeTruthy();
  // L'île laissée à l'étape 1 est connue une fois l'étape 1 jouée.
  expect(ex1.etapes[1].every(n => n.id)).toBe(true);

  // Halte : on passe son chemin, l'expédition avance d'une étape.
  const halte = ex1.etapes[1].findIndex(n => n.type === 'evenement');
  await page.click(`#campagneVoile [data-etape="1"][data-index="${halte}"]`);
  await page.waitForSelector('#campagneVoile .cp-evt [data-choix]', { timeout: 30000 });
  await page.click('#campagneVoile .cp-evt [data-choix]:last-child');
  await page.waitForSelector('#campagneVoile .cp-map', { timeout: 30000 });
  const ex2 = await page.evaluate(() => ILYOS_CAMPAGNE.expedition());
  expect(ex2.chemin).toEqual([0, halte]);

  // Les reliques s'appliquent au chapitre suivant ; une défaite clôt l'expédition.
  const noeud = ex2.etapes[2][0];
  await page.click('#campagneVoile [data-etape="2"][data-index="0"]');
  await page.waitForSelector('#campagneVoile [data-action="go"]', { timeout: 30000 });
  const cp = await page.evaluate(() => ILYOS_CAMPAGNE.etat());
  const repitChapitre = await page.evaluate(id => ILYOS_CAMPAGNE.repitChapitre(id), noeud.id);
  expect(cp.expedition).toBe(true);
  if (cp.aube == null) expect(cp.repit).toBe(Math.max(1, repitChapitre - (noeud.type === 'elite' ? 1 : 0)) + (prise === 'lanterne' ? 1 : 0));
  await page.click('[data-action="go"]');
  await page.evaluate(() => ILYOS_CAMPAGNE.terminer(false));
  await page.waitForSelector('#campagneVoile [data-action="nouvelle"]', { timeout: 30000 });
  expect((await page.evaluate(() => ILYOS_CAMPAGNE.expedition())).etat).toBe('perdue');
  await page.click('[data-action="nouvelle"]');
  const ex3 = await page.evaluate(() => ILYOS_CAMPAGNE.expedition());
  expect(ex3.chemin).toEqual([]);
  expect(ex3.reliques).toEqual({});
  expect(erreurs).toEqual([]);
});
