// La Table d'os (js/game/table-os.js) : duel contre Ossian le squelette, où
// chaque manche ajoute une règle qu'Ossian montre d'abord contre toi.
// On juge la mise en place de chaque manche (cartes, sceaux, îles) et
// l'enchaînement manche -> frise, pas qui gagne : les mains sont tirées au hasard.
const { test, expect } = require('@playwright/test');

async function ouvrirPage(page) {
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  await page.goto('/');
  await page.waitForFunction(() => window.ILYOS_TABLE_OS, null, { timeout: 60000 });
  await page.evaluate(() => localStorage.removeItem('ilyos-table-os-v1'));
  return erreurs;
}

const scelles = page => page.evaluate(() => ['ov2Island', 'ov2Push', 'ov2Magic']
  .filter(id => document.getElementById(id)?.classList.contains('tos-scelle')));

test('table d\'os · frise, démonstration et manche I', async ({ page }) => {
  test.setTimeout(420000);
  const erreurs = await ouvrirPage(page);

  // Le bouton du menu ouvre la frise des cinq manches.
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('ilyos-table-os-requested')));
  await page.waitForSelector('.tos-frise-voile [data-tos="jouer"]', { timeout: 10000 });
  await page.click('.tos-frise-voile [data-tos="jouer"]');

  // Ossian montre d'abord comment on marque ; ensuite seulement, la partie.
  await page.waitForFunction(() => ILYOS_TABLE_OS.etat().phase === 'demo', null, { timeout: 60000 });
  await page.waitForFunction(() => ILYOS_TABLE_OS.etat().phase === 'jeu', null, { timeout: 60000, polling: 250 });
  const depart = await page.evaluate(() => ILYOS_TABLE_OS.etat());
  expect(depart.manche).toBe(1);
  expect(depart.geant).toBe(true);
  expect(depart.scores).toEqual([0, 0]);
  expect(depart.cartes.flat().every(a => a === 'MOVE')).toBe(true);
  expect(await scelles(page)).toEqual(['ov2Island', 'ov2Push', 'ov2Magic']);

  // Les deux camps au CPU : personne ne pose d'île, la manche finit à la
  // première couronne et la frise propose la suite.
  expect(await page.evaluate(() => ILYOS_TABLE_OS.toutCPU())).toBe(true);
  await page.waitForFunction(() => ILYOS_TABLE_OS.etat().frise, null, { timeout: 360000, polling: 1000 });
  const fin = await page.evaluate(() => ILYOS_TABLE_OS.etat());
  expect(fin.iles).toEqual(depart.iles);
  expect(Math.max(...fin.scores)).toBe(1);
  expect(fin.progression.atteinte).toBe(fin.scores[0] === 1 ? 2 : 1);
  expect(erreurs).toEqual([]);
});

test('table d\'os · manche III, la poussée', async ({ page }) => {
  test.setTimeout(180000);
  const erreurs = await ouvrirPage(page);
  await page.evaluate(() => ILYOS_TABLE_OS.lancer(3));
  await page.waitForFunction(() => ILYOS_TABLE_OS.etat().phase === 'demo', null, { timeout: 60000 });
  // Pendant la démonstration, POUSSER reste scellé : la tablette l'ouvre.
  expect(await scelles(page)).toContain('ov2Push');
  await page.waitForFunction(() => ILYOS_TABLE_OS.etat().phase === 'jeu', null, { timeout: 90000, polling: 250 });
  const e = await page.evaluate(() => ILYOS_TABLE_OS.etat());
  expect(e.manche).toBe(3);
  const types = new Set(e.cartes.flat());
  expect(types.has('PUSH')).toBe(true);
  expect(types.has('MAGIC')).toBe(false);
  expect(await scelles(page)).toEqual(['ov2Magic']);
  expect(erreurs).toEqual([]);
});

test('table d\'os · duel final', async ({ page }) => {
  test.setTimeout(120000);
  const erreurs = await ouvrirPage(page);
  await page.evaluate(() => ILYOS_TABLE_OS.lancer(6));
  await page.waitForFunction(() => ILYOS_TABLE_OS.etat().phase === 'jeu', null, { timeout: 60000, polling: 250 });
  const e = await page.evaluate(() => ILYOS_TABLE_OS.etat());
  expect(e.manche).toBe(6);
  expect(await scelles(page)).toEqual([]);
  const types = new Set(e.cartes.flat());
  for (const a of ['MOVE', 'PUSH', 'MAGIC']) expect(types.has(a)).toBe(true);
  // « Rejouer » de l'écran de fin relance le duel contre Ossian.
  await page.evaluate(() => document.getElementById('replayBtn').click());
  await page.waitForFunction(() => ILYOS_TABLE_OS.etat().phase === 'jeu' && ILYOS_TABLE_OS.etat().tour.n === 1, null, { timeout: 60000, polling: 250 });
  expect((await page.evaluate(() => ILYOS_TABLE_OS.etat())).manche).toBe(6);
  expect(erreurs).toEqual([]);
});

test('table d\'os · frise, rejouer une manche atteinte', async ({ page }) => {
  const erreurs = await ouvrirPage(page);
  await page.evaluate(() => {
    localStorage.setItem('ilyos-table-os-v1', JSON.stringify({ atteinte: 4, vaincu: false }));
    ILYOS_TABLE_OS.frise(4);
  });
  // Trois manches gagnées, la quatrième offerte : cinq tablettes, dont quatre à choisir.
  expect(await page.locator('[data-tos-manche]').count()).toBe(4);
  await page.click('[data-tos-manche="2"]');
  expect(await page.locator('.tos-eveil b').textContent()).toBe('II');
  await page.click('.tos-frise-voile [data-tos="jouer"]');
  await page.waitForFunction(() => ILYOS_TABLE_OS.etat().manche === 2, null, { timeout: 60000 });
  expect(erreurs).toEqual([]);
});
