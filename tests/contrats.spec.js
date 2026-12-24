// Mode Contrats (js/game/contrats.js, maquette à 4 joueurs) : ?contrats lance
// un humain contre 3 CPU. Chaque joueur tient 2 contrats, un Édit est au
// milieu, le panneau les montre ; une couronne vaut 3 points ; changer un
// contrat coûte la pose d'île ; un contrat rempli à la fin du tour est
// révélé, marqué et remplacé.
const { test, expect } = require('@playwright/test');

test('contrats · mise en place, couronne à 3 points, changer, contrat rempli', async ({ page }) => {
  test.setTimeout(180000);
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  await page.goto('/?contrats');
  await page.waitForSelector('#gameScreen:not(.hidden)', { timeout: 60000 });
  await page.waitForFunction(() => !!window.ILYOS_CONTRATS.etat(), null, { timeout: 30000 });

  const depart = await page.evaluate(() => ({ c: ILYOS_CONTRATS.etat(), joueurs: ILYOS_TEST.joueurs() }));
  expect(depart.joueurs.map(j => j.ia)).toEqual([false, true, true, true]);
  const tenus = [...Object.values(depart.c.mains).flat(), depart.c.edit];
  expect(tenus).toHaveLength(9);
  expect(new Set(tenus).size).toBe(9);
  await expect(page.locator('#ctPanneau')).toBeVisible();

  // Une couronne ramenée vaut 3 points et ne fait pas gagner à 3 couronnes.
  // Le CPU a pu remplir un contrat entre-temps : on compare à son score.
  const couronnes = await page.evaluate(() => {
    const avant = ILYOS_TEST.joueurs()[1].score || 0;
    ILYOS_TEST.marquer(1);
    return { avant, apres: ILYOS_TEST.marquer(1) };
  });
  expect(couronnes.apres).toBe(couronnes.avant + 6);

  // Au tour du joueur humain : changer un contrat lève la pose d'île.
  await page.waitForFunction(() => { const c = ILYOS_TEST.joueurCourant(); return c && !c.ia; }, null, { timeout: 120000, polling: 500 });
  await page.waitForSelector('#ctPanneau [data-ct-changer="0"]', { timeout: 15000 });
  const avant = await page.evaluate(() => ILYOS_CONTRATS.etat().mains[0][0]);
  await page.click('#ctPanneau [data-ct-changer="0"]');
  const apres = await page.evaluate(() => ILYOS_CONTRATS.etat());
  expect(apres.mains[0][0]).not.toBe(avant);
  expect(apres.change).toBe(true);
  await expect(page.locator('#ctPanneau [data-ct-changer]')).toHaveCount(0);

  // « Hécatombe » (2 chutes ce tour) n'est pas rempli sans poussée ; « La
  // Route » l'est si un chemin d'îles relie déjà le village au sanctuaire.
  // On donne des contrats dont on connaît l'état : un Édit vide et
  // « Hécatombe » + « Route ».
  await page.evaluate(() => ILYOS_CONTRATS.donner(0, ['hecatombe', 'route'], null));
  const remplis = await page.evaluate(() => ILYOS_CONTRATS.remplis(0).map(k => k.id));
  expect(remplis).not.toContain('hecatombe');
  const scoreAvant = (await page.evaluate(() => ILYOS_TEST.joueurs()))[0].score;
  await page.evaluate(() => ILYOS_TEST.terminerTourHumain());
  const fin = await page.evaluate(() => ({ c: ILYOS_CONTRATS.etat(), score: ILYOS_TEST.joueurs()[0].score }));
  const gagne = remplis.includes('route') ? 2 : 0; // « La Route » vaut 2 points
  expect(fin.score).toBe(scoreAvant + gagne);
  expect(fin.c.remplis[0]).toBe(remplis.length);
  expect(fin.c.mains[0]).toContain('hecatombe');
  if (gagne) {
    expect(fin.c.mains[0]).not.toContain('route');
    await expect(page.locator('.ct-revele')).toHaveCount(1);
  }
  expect(erreurs).toEqual([]);
});
