// Mode Contrats (js/game/contrats.js, maquette à 4 joueurs) : ?contrats lance
// un humain contre 3 CPU. Chaque joueur tient 2 contrats, un Édit est au
// milieu, le panneau les montre ; une couronne vaut 2 points ; changer un
// contrat coûte la pose d'île ; un contrat rempli à la fin du tour est
// révélé, marqué et remplacé.
const { test, expect } = require('@playwright/test');

test('contrats · mise en place, couronne à 2 points, changer, contrat rempli', async ({ page }) => {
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

  // Une couronne ramenée vaut 2 points et ne fait pas gagner à 3.
  expect(await page.evaluate(() => { ILYOS_TEST.marquer(1); return ILYOS_TEST.marquer(1); })).toBe(4);

  // Au tour du joueur humain : changer un contrat lève la pose d'île.
  await page.waitForFunction(() => { const c = ILYOS_TEST.joueurCourant(); return c && !c.ia; }, null, { timeout: 120000, polling: 500 });
  await page.waitForSelector('#ctPanneau [data-ct-changer="0"]', { timeout: 15000 });
  const avant = await page.evaluate(() => ILYOS_CONTRATS.etat().mains[0][0]);
  await page.click('#ctPanneau [data-ct-changer="0"]');
  const apres = await page.evaluate(() => ILYOS_CONTRATS.etat());
  expect(apres.mains[0][0]).not.toBe(avant);
  expect(apres.change).toBe(true);
  await expect(page.locator('#ctPanneau [data-ct-changer]')).toHaveCount(0);

  // « L'Armée » (5 gardiens) n'est pas rempli ; « La Route » l'est si un
  // chemin d'îles relie déjà le village au sanctuaire. On donne un contrat
  // dont on connaît l'état : un Édit vide et « Armée » + « Route ».
  await page.evaluate(() => ILYOS_CONTRATS.donner(0, ['armee', 'route'], null));
  const remplis = await page.evaluate(() => ILYOS_CONTRATS.remplis(0).map(k => k.id));
  expect(remplis).not.toContain('armee');
  const scoreAvant = (await page.evaluate(() => ILYOS_TEST.joueurs()))[0].score;
  await page.evaluate(() => ILYOS_TEST.terminerTourHumain());
  const fin = await page.evaluate(() => ({ c: ILYOS_CONTRATS.etat(), score: ILYOS_TEST.joueurs()[0].score }));
  const gagne = remplis.includes('route') ? 2 : 0;
  expect(fin.score).toBe(scoreAvant + gagne);
  expect(fin.c.remplis[0]).toBe(remplis.length);
  expect(fin.c.mains[0]).toContain('armee');
  if (gagne) {
    expect(fin.c.mains[0]).not.toContain('route');
    await expect(page.locator('.ct-revele')).toHaveCount(1);
  }
  expect(erreurs).toEqual([]);
});
