// Aventure solo (js/game/aventure.js) : la région I se traverse d'un seul
// tenant. On ramasse l'île de la prairie, on tourne le pont du Levant, on
// pose l'île pour franchir le vide, et le Gué se lève à l'entrée de l'arène.
// Le duel est clos par le banc (gagné) : le rival rejoint la troupe. Enfin,
// un rechargement reprend exactement au même endroit (sauvegarde continue).
const { test, expect } = require('@playwright/test');

test('aventure solo · traversée du Levant, duel sur place et reprise', async ({ page }) => {
  test.setTimeout(240000);
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  await page.goto('/?aventure');
  await page.waitForSelector('#avVoile .av-heros button', { timeout: 60000 });
  await page.evaluate(() => localStorage.removeItem('ilyos-aventure-v1'));
  await page.click('#avVoile .av-heros button >> nth=0');
  await page.waitForFunction(() => window.ILYOS_AVENTURE?.etat()?.heros, null, { timeout: 60000 });

  const etat = () => page.evaluate(() => ILYOS_AVENTURE.etat());
  const libre = () => page.waitForFunction(() => !ILYOS_AVENTURE.etat().occupe, null, { timeout: 20000 });
  const clic = async (r, c) => { await page.evaluate(([r, c]) => ILYOS_AVENTURE.clic(r, c), [r, c]); await page.waitForTimeout(200); await libre(); };

  expect((await etat()).heros).toEqual([19, 19]);
  await clic(17, 15);
  expect((await etat()).sac).toHaveLength(1);

  // Sans le pont tourné, la berge nord est hors d'atteinte.
  await clic(14, 16);
  await clic(9, 16);
  expect((await etat()).heros).toEqual([14, 16]);
  await clic(12, 16);
  const pont = (await etat()).iles.find(i => i.cle === 'P1').cells;
  expect(pont).toEqual([[11, 16], [12, 16], [13, 16]]);
  await clic(8, 17);
  expect((await etat()).heros).toEqual([8, 17]);

  // Depuis la berge, on prépare : le rival est déjà là, et un pivot de
  // l'arène tourne à distance contre un des quarts de tour comptés.
  expect((await etat()).rivaux).toHaveLength(2);
  expect((await etat()).tours).toBe(2);
  const avantTour = (await etat()).iles.find(i => i.cle === 'R9').cells;
  await clic(4, 12);
  expect((await etat()).tours).toBe(1);
  expect((await etat()).iles.find(i => i.cle === 'R9').cells).not.toEqual(avantTour);

  // L'île du sac comble le vide jusqu'à l'arène.
  await page.evaluate(() => { ILYOS_AVENTURE.sac(0); ILYOS_AVENTURE.poser(6, 17); });
  expect((await etat()).iles.filter(i => i.sac)).toHaveLength(1);
  await page.evaluate(() => ILYOS_AVENTURE.clic(5, 17));
  await page.waitForFunction(() => ILYOS_AVENTURE.etat().duel, null, { timeout: 20000 });
  expect((await etat()).rivaux).toHaveLength(2);

  await page.evaluate(() => ILYOS_AVENTURE.terminerDuel(true));
  const apres = await etat();
  expect(apres.duel).toBe(false);
  expect(apres.vaincus).toEqual(['gue']);
  expect(apres.compagnons).toHaveLength(1);
  expect(apres.rivaux).toHaveLength(0);

  await page.reload();
  await page.waitForFunction(() => window.ILYOS_AVENTURE?.etat()?.heros, null, { timeout: 60000 });
  const reprise = await etat();
  expect(reprise.heros).toEqual(apres.heros);
  expect(reprise.compagnons).toHaveLength(1);
  expect(reprise.iles.find(i => i.cle === 'P1').cells).toEqual(pont);
  expect(erreurs).toEqual([]);
});
