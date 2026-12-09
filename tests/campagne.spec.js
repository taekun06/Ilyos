// Campagne coop (js/game/campagne.js) : le chapitre 1 de l'Exode se met en
// place (plateau dessiné, gardiens communs, aucune couronne), puis l'équipe
// CPU joue jusqu'à l'issue : victoire (tous au Refuge, chapitre suivant
// proposé) ou défaite (un gardien tombé). Les mains sont tirées au hasard :
// on juge la cohérence de l'issue, pas qui gagne.
const { test, expect } = require('@playwright/test');

test('campagne coop · Exode chapitre 1', async ({ page }) => {
  test.setTimeout(240000);
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  await page.goto('/?campagne');
  await page.waitForSelector('#campagneVoile [data-onglet="recit"]', { timeout: 60000 });
  await page.click('[data-onglet="recit"]');
  await page.waitForSelector('#campagneVoile [data-chapitre="exode-1"]', { timeout: 10000 });
  await page.click('[data-chapitre="exode-1"]');
  await page.waitForSelector('#campagneVoile [data-action="go"]', { timeout: 30000 });
  const depart = await page.evaluate(() => ({ cp: ILYOS_CAMPAGNE.etat(), partages: ILYOS_TEST.gardiensPartages() }));
  expect(depart.cp.chapitre).toBe('exode-1');
  expect(depart.cp.nuit).toBe(0);
  expect(depart.cp.gardiens).toHaveLength(2);
  expect(depart.partages).toBe(true);
  await page.click('[data-action="go"]');
  expect(await page.evaluate(() => ILYOS_CAMPAGNE.toutCPU())).toBe(true);
  await page.waitForFunction(() => ILYOS_CAMPAGNE.etat().winner !== null, null, { timeout: 200000, polling: 1000 });
  const fin = await page.evaluate(() => ILYOS_CAMPAGNE.etat());
  if (fin.winner === 0) {
    expect(fin.gardiens).toHaveLength(2);
    expect(fin.gardiens.every(g => g.refuge)).toBe(true);
    await page.waitForSelector('#campagneVoile [data-action="suivant"]', { timeout: 10000 });
  } else {
    expect(fin.gardiens.length).toBeLessThan(2);
    await page.waitForSelector('#campagneVoile [data-action="rejouer"]', { timeout: 10000 });
  }
  expect(erreurs).toEqual([]);
});

// Acte II (Les Feux) : nuit venue de l'ouest, but « balises ».
test('campagne coop · Feux, mise en place', async ({ page }) => {
  test.setTimeout(120000);
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  await page.goto('/?campagne');
  await page.waitForSelector('#campagneVoile [data-acte="feux"]', { timeout: 60000 });
  await page.click('[data-acte="feux"]');
  await page.click('[data-onglet="recit"]');
  await page.click('[data-chapitre="feux-1"]');
  await page.waitForSelector('#campagneVoile [data-action="go"]', { timeout: 30000 });
  const cp = await page.evaluate(() => ILYOS_CAMPAGNE.etat());
  expect(cp.but).toBe('balises');
  expect(cp.sens).toBe('gauche');
  expect(cp.balises).toHaveLength(2);
  expect(cp.gardiens).toHaveLength(2);
  expect(erreurs).toEqual([]);
});

// Acte III (Le Siège) : village commun, nids, assaillants qui sortent à
// leur manche ; l'équipe CPU joue jusqu'à l'issue, cohérente avec la règle.
test('campagne coop · Siège chapitre 1', async ({ page }) => {
  test.setTimeout(300000);
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  await page.goto('/?campagne');
  await page.waitForSelector('#campagneVoile [data-acte="siege"]', { timeout: 60000 });
  await page.click('[data-acte="siege"]');
  await page.click('[data-onglet="recit"]');
  await page.click('[data-chapitre="siege-1"]');
  await page.waitForSelector('#campagneVoile [data-action="go"]', { timeout: 30000 });
  const cp = await page.evaluate(() => ILYOS_CAMPAGNE.etat());
  expect(cp.but).toBe('siege');
  expect(cp.nids).toHaveLength(2);
  expect(cp.attente).toHaveLength(4);
  expect(cp.gardiens).toHaveLength(2);
  await page.click('[data-action="go"]');
  expect(await page.evaluate(() => ILYOS_CAMPAGNE.toutCPU())).toBe(true);
  await page.waitForFunction(() => ILYOS_CAMPAGNE.etat().winner !== null, null, { timeout: 280000, polling: 1000 });
  const fin = await page.evaluate(() => ILYOS_CAMPAGNE.etat());
  if (fin.winner === 0) {
    expect(fin.envahi).toBe(false);
    expect(fin.gardiens).toHaveLength(2);
  } else {
    expect(fin.envahi || fin.gardiens.length < 2).toBe(true);
  }
  expect(erreurs).toEqual([]);
});

// Acte IV (La Nuit tout autour) : nuit en anneau, trois couronnes à
// ramener au Sanctuaire ; l'équipe CPU joue jusqu'à l'issue.
test('campagne coop · Nuit tout autour chapitre 1', async ({ page }) => {
  test.setTimeout(240000);
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  await page.goto('/?campagne');
  await page.waitForSelector('#campagneVoile [data-acte="nuit"]', { timeout: 60000 });
  await page.click('[data-acte="nuit"]');
  await page.click('[data-onglet="recit"]');
  await page.click('[data-chapitre="nuit-1"]');
  await page.waitForSelector('#campagneVoile [data-action="go"]', { timeout: 30000 });
  const cp = await page.evaluate(() => ILYOS_CAMPAGNE.etat());
  expect(cp.but).toBe('couronnes');
  expect(cp.sens).toBe('anneau');
  expect(cp.couronnes).toHaveLength(3);
  expect(cp.gardiens).toHaveLength(3);
  await page.click('[data-action="go"]');
  expect(await page.evaluate(() => ILYOS_CAMPAGNE.toutCPU())).toBe(true);
  await page.waitForFunction(() => ILYOS_CAMPAGNE.etat().winner !== null, null, { timeout: 220000, polling: 1000 });
  const fin = await page.evaluate(() => ILYOS_CAMPAGNE.etat());
  if (fin.winner === 0) {
    expect(fin.couronnes.every(k => k.deposee)).toBe(true);
    expect(fin.gardiens).toHaveLength(3);
  } else {
    expect(fin.couronnes.some(k => k.perdue) || fin.gardiens.length < 3).toBe(true);
  }
  expect(erreurs).toEqual([]);
});

// Roguelite : une course démarre avec deux chapitres tirés ; un chapitre
// perdu termine la course, et l'écran propose d'en recommencer une.
test('campagne coop · Roguelite, tirage et fin de course', async ({ page }) => {
  test.setTimeout(120000);
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  await page.goto('/?campagne');
  await page.waitForSelector('#campagneVoile [data-onglet="roguelite"]', { timeout: 60000 });
  await page.click('[data-onglet="roguelite"]');
  await page.waitForSelector('#campagneVoile [data-rogue]', { timeout: 10000 });
  const ids = await page.$$eval('[data-rogue]', bs => bs.map(b => b.dataset.rogue));
  expect(ids).toHaveLength(2);
  expect(ids[0]).not.toBe(ids[1]);
  await page.click(`[data-rogue="${ids[0]}"]`);
  await page.waitForSelector('#campagneVoile [data-action="go"]', { timeout: 30000 });
  const cp = await page.evaluate(() => ILYOS_CAMPAGNE.etat());
  expect(cp.chapitre).toBe(ids[0]);
  expect(cp.roguelite).toBe(true);
  await page.click('[data-action="go"]');
  await page.evaluate(() => ILYOS_CAMPAGNE.terminer(false));
  await page.waitForSelector('#campagneVoile [data-action="nouvelle"]', { timeout: 10000 });
  const co = await page.evaluate(() => ILYOS_CAMPAGNE.roguelite());
  expect(co.etat).toBe('perdue');
  expect(co.score).toBe(0);
  expect(erreurs).toEqual([]);
});
