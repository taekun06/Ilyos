// Aventure solo, région II « Les Brisants » : une île fissurée tombe derrière
// la troupe, la halte ramène en arrière, et l'arène gagnée se ressoude (le
// sanctuaire reste atteignable). Au sanctuaire du Levant, la troupe passe
// d'elle-même aux Brisants.
const { test, expect } = require('@playwright/test');

const etat = page => page.evaluate(() => ILYOS_AVENTURE.etat());
const clic = async (page, r, c) => {
  await page.evaluate(([r, c]) => ILYOS_AVENTURE.clic(r, c), [r, c]);
  await page.waitForTimeout(200);
  await page.waitForFunction(() => !ILYOS_AVENTURE.etat().occupe, null, { timeout: 20000 });
};
const poser = (page, r, c) => page.evaluate(([r, c]) => { ILYOS_AVENTURE.sac(0); ILYOS_AVENTURE.poser(r, c); }, [r, c]);

test('aventure solo · Les Brisants, îles fissurées et halte', async ({ page }) => {
  test.setTimeout(180000);
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  await page.goto('/?aventure=brisants');
  await page.click('#avVoile .av-heros button >> nth=0', { timeout: 60000 });
  await page.waitForFunction(() => window.ILYOS_AVENTURE?.etat()?.heros, null, { timeout: 60000 });
  await page.evaluate(() => ILYOS_BENCH.vitesse(.3));
  expect((await etat(page)).troupe).toHaveLength(3);

  // Route du nord : chaque île fendue tombe une fois toute la troupe passée.
  await clic(page, 7, 16);
  expect((await etat(page)).tombees).toEqual([]);
  await clic(page, 5, 13);
  expect((await etat(page)).tombees).toEqual(['NF1', 'NF2']);
  expect((await etat(page)).sac.map(p => p.id)).toEqual(['ile-nord']);
  // La halte rend le chemin tel qu'il était au départ, autant de fois qu'on veut.
  for (let i = 0; i < 2; i++) {
    await page.click('#avRegion [data-halte]');
    const retour = await etat(page);
    expect(retour.heros).toEqual([10, 19]);
    expect(retour.tombees).toEqual([]);
    expect(retour.sac).toEqual([]);
    await clic(page, 5, 13);
  }

  await poser(page, 5, 12);
  await clic(page, 6, 10);
  expect((await etat(page)).tombees).toEqual(['NF1', 'NF2', 'NF3']);
  await page.evaluate(() => ILYOS_AVENTURE.sac(0));
  await poser(page, 7, 9);
  await clic(page, 10, 5); // la voie de la Porte
  await page.evaluate(() => ILYOS_AVENTURE.clic(7, 8));
  await page.waitForFunction(() => ILYOS_AVENTURE.etat().duel, null, { timeout: 20000 });
  const fissures = await page.evaluate(() => JSON.parse(ILYOS_BENCH.etatComplet()).rules.aventure.fissures.length);
  expect(fissures).toBe(4);

  // Gagné : le chemin jusqu'au sanctuaire existe, et la troupe passe à la région suivante.
  // La couronne portée au sanctuaire décide du duel, même un rival à la Porte.
  expect(await page.evaluate(() => {
    const s = JSON.parse(ILYOS_BENCH.etatComplet());
    s.players.forEach(j => { j.hand = []; j.deck = []; j.discard = []; });
    const heros = s.characters.find(g => g.avHeros);
    [heros.r, heros.c] = [16, 3];
    Object.assign(s.artifact, { r: 16, c: 3, carrierId: heros.id, active: true });
    const garde = s.characters.find(g => g.player === 1);
    [garde.r, garde.c] = [12, 1];
    s.currentPlayer = 1;
    return ILYOS_SELFPLAY.tour(JSON.stringify(s), { graine: 1 }).vainqueur;
  })).toBe(0);
  await page.evaluate(() => ILYOS_AVENTURE.terminerDuel(true));
  expect((await etat(page)).troupe).toHaveLength(4);
  await clic(page, 12, 4);
  expect((await etat(page)).heros).toEqual([12, 4]);
  await page.evaluate(() => ILYOS_AVENTURE.clic(15, 3));
  await page.waitForFunction(() => ILYOS_AVENTURE.etat().region === 'moulins' && !ILYOS_AVENTURE.etat().occupe, null, { timeout: 15000 });
  expect((await etat(page)).troupe).toHaveLength(4);
  expect(erreurs).toEqual([]);
});

test('aventure solo · du Levant aux Brisants sans écran de partie', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/?aventure');
  await page.click('#avVoile .av-heros button >> nth=1', { timeout: 60000 });
  await page.waitForFunction(() => window.ILYOS_AVENTURE?.etat()?.heros, null, { timeout: 60000 });
  // Reprise d'une sauvegarde aux portes du sanctuaire, le Gué vaincu.
  await page.evaluate(() => {
    const cle = 'ilyos-aventure-v1';
    const monde = JSON.parse(localStorage.getItem(cle));
    Object.assign(monde, { pos: [2, 8], vaincus: ['gue'], rivaux: null, rencontre: 'hero3',
      compagnons: [{ modele: 'hero3', portrait: 'assets/collection/portrait-barbarian.webp', r: 2, c: 9 }] });
    localStorage.setItem(cle, JSON.stringify(monde));
  });
  await page.reload();
  await page.waitForFunction(() => window.ILYOS_AVENTURE?.etat()?.heros, null, { timeout: 60000 });
  for (let i = 0; i < 3 && (await etat(page)).region === 'levant'; i++) {
    await clic(page, 2, 6);
    await clic(page, 2, 3);
  }
  await page.waitForFunction(() => ILYOS_AVENTURE.etat().region === 'brisants' && !ILYOS_AVENTURE.etat().occupe, null, { timeout: 15000 });
  const suite = await etat(page);
  expect(suite.heros).toEqual([10, 19]);
  expect(suite.troupe.map(g => g[0])).toEqual(['hero1', 'hero3']);
  expect(suite.rivaux).toHaveLength(3);
  await page.waitForTimeout(1500);
  if (process.env.CAPTURE) await page.screenshot({ path: process.env.CAPTURE });
  await page.reload();
  await page.waitForFunction(() => window.ILYOS_AVENTURE?.etat()?.region === 'brisants', null, { timeout: 60000 });
});
