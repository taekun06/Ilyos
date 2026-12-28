/* Mode Boucles « Le monde garde » — la solution de référence de chaque
   sanctuaire est l'oracle.

   `ILYOS_BOUCLES.verifier()` rejoue chaque solution, boucle par boucle, sur le
   vrai moteur des énigmes, avec la même remise aux points de départ que le
   jeu : elle doit gagner exactement à la boucle `or` (le minimum prouvé par le
   chercheur, docs/BOUCLES.md). Ce fichier l'exécute dans un vrai navigateur,
   puis vérifie que le bouton du menu ouvre le mode et que le Seuil se gagne
   en jeu, en passant par le vrai bouton « Finir la boucle ». */

const { test, expect } = require('@playwright/test');

async function ouvrirJeu(page) {
  const erreurs = [];
  page.on('pageerror', error => erreurs.push(error.message));
  await page.goto('/');
  await page.waitForFunction(() => typeof window.ILYOS_BOUCLES?.verifier === 'function');
  return erreurs;
}

test('chaque sanctuaire se gagne par sa solution, au minimum de boucles annoncé', async ({ page }) => {
  const erreurs = await ouvrirJeu(page);
  const resultats = await page.evaluate(() => window.ILYOS_BOUCLES.verifier());
  expect(resultats.length).toBeGreaterThanOrEqual(7);
  for (const r of resultats) {
    expect(r, r.id + ' ' + (r.raison || '')).toMatchObject({ gagne: true, complet: true });
    expect(r.boucles, r.id).toBe(r.or);
  }
  expect(erreurs).toEqual([]);
});

test('le bouton BOUCLES ouvre le mode, et le Seuil se gagne en jeu', async ({ page }) => {
  const erreurs = await ouvrirJeu(page);
  const menu = page.frameLocator('iframe[src*="menu/frame.html"]');
  await menu.locator('[data-groupe="defis"]').dispatchEvent('click');
  await menu.locator('[data-action="boucles"]').first().dispatchEvent('click');
  await page.waitForFunction(() => window.ILYOS_BOUCLES.etat().actif === true, null, { timeout: 10000 });
  await expect(page.locator('#bouclesCalque .bc-feuille')).toBeVisible();

  await page.locator('#bouclesCalque [data-niveau="0"]').click();
  await page.waitForTimeout(800);
  const depart = await page.evaluate(() => window.ILYOS_BOUCLES.etat());
  expect(depart).toMatchObject({ niveau: 'b4-seuil', boucle: 0 });
  const couronneAvant = depart.departs.find(d => d.quoi === 'c');

  // Boucle 1 : la magie tourne l'île de la couronne ; son point de départ suit.
  expect(await page.evaluate(() => window.ILYOS_BOUCLES.jouerBoucle(0))).toBe('ok');
  const apres = await page.evaluate(() => window.ILYOS_BOUCLES.etat());
  expect(apres.departs.find(d => d.quoi === 'c')).not.toEqual(couronneAvant);

  await page.locator('#ov2End').click();
  await page.waitForFunction(() => window.ILYOS_BOUCLES.etat().boucle === 1 && !window.ILYOS_BOUCLES.etat().occupe, null, { timeout: 15000 });
  await expect(page.locator('#bouclesCalque .bc-b.maintenant .bc-n')).toHaveText('2');

  expect(await page.evaluate(() => window.ILYOS_BOUCLES.jouerBoucle(1))).toBe('ok');
  await page.waitForFunction(() => window.ILYOS_BOUCLES.etat().fini === true, null, { timeout: 15000 });
  await expect(page.locator('#bouclesCalque .bc-feuille h2')).toHaveText("Couronne d'or", { timeout: 20000 });
  expect(erreurs).toEqual([]);
});

/* Régression : la pose à la main ne passe pas par le noyau
   (applyIslandPlacementCore) ; le Gardien né sur l'île ne renaissait pas à la
   boucle suivante, et le Relais devenait impossible à gagner à la souris. */
test('le Gardien né d\'une île posée à la main renaît sur elle à la boucle suivante', async ({ page }) => {
  const erreurs = await ouvrirJeu(page);
  await page.waitForFunction(() => !!window.kaykit3D?.hitMeshes?.length);
  await page.evaluate(() => window.ILYOS_BOUCLES.lancer(3));
  const depart = await page.evaluate(() => window.ILYOS_BOUCLES.etat());
  expect(depart).toMatchObject({ niveau: 'b4-relais', boucle: 0 });
  const cliquer = (r, c) => page.locator(`.cell[data-r="${r}"][data-c="${c}"]`).dispatchEvent('click');

  await page.locator('#ov2Island').click();
  await expect(page.locator('.island-choice:visible')).toHaveCount(1);
  await page.locator('.island-choice:visible').click();
  await cliquer(8, 4);

  // Tant que le Gardien n'a pas sa case, la boucle ne se finit pas.
  await page.evaluate(() => window.ILYOS_BOUCLES.finirBoucle());
  expect(await page.evaluate(() => window.ILYOS_BOUCLES.etat())).toMatchObject({ boucle: 0, occupe: false });

  await cliquer(8, 5);
  await page.evaluate(() => window.ILYOS_BOUCLES.finirBoucle());
  const apres = await page.evaluate(() => window.ILYOS_BOUCLES.etat());
  expect(apres.boucle).toBe(1);
  expect(apres.departs).toContainEqual({ quoi: 'g', r: 8, c: 5, cle: 'n1' });

  // Revenir à la première boucle rend l'île à la main et oublie son Gardien.
  await page.evaluate(() => window.ILYOS_BOUCLES.revenir(0));
  expect((await page.evaluate(() => window.ILYOS_BOUCLES.etat())).departs).toEqual(depart.departs);
  expect(erreurs).toEqual([]);
});
