// Aventure solo, région III « Les Moulins du Ciel » : les îles à moulin tournent
// d'un quart à chaque pas et emportent la troupe ; en duel, une fois par
// manche ; l'arène gagnée s'arrête et laisse le sanctuaire atteignable.
const { test, expect } = require('@playwright/test');

test('aventure solo · Les Moulins du Ciel, îles qui tournent', async ({ page }) => {
  test.setTimeout(180000);
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  await page.goto('/?aventure=moulins');
  await page.click('#avVoile .av-heros button >> nth=0', { timeout: 60000 });
  await page.waitForFunction(() => window.ILYOS_AVENTURE?.etat()?.heros, null, { timeout: 60000 });
  await page.evaluate(() => ILYOS_BENCH.vitesse(.3));
  const etat = () => page.evaluate(() => ILYOS_AVENTURE.etat());
  const libre = () => page.waitForFunction(() => !ILYOS_AVENTURE.etat().occupe, null, { timeout: 20000 });
  const clic = async (r, c) => {
    await page.evaluate(([r, c]) => ILYOS_AVENTURE.clic(r, c), [r, c]);
    // La marche, puis les moulins : deux temps occupés de suite.
    await page.waitForTimeout(200); await libre(); await page.waitForTimeout(60); await libre();
  };
  const ile = async cle => page.evaluate(cle => JSON.parse(ILYOS_BENCH.etatComplet()).islands.find(i => i.avCle === cle).cells.map(String).sort(), cle);

  // Attendre (clic sur soi) fait tourner les moulins, sans bouger le héros.
  expect(await ile('m1')).toEqual(['14,2', '15,2', '16,2']);
  await clic(18, 2);
  expect((await etat()).heros).toEqual([18, 2]);
  expect(await ile('m1')).toEqual(['15,1', '15,2', '15,3']);
  await clic(18, 2);
  // Le héros arrêté au bout du premier moulin est emporté avec lui.
  await clic(16, 2);
  expect((await etat()).heros).toEqual([15, 1]);
  await clic(15, 4);
  await clic(15, 9);
  expect((await etat()).sac.map(p => p.id)).toEqual(['ile-est']);
  // Le voyage se reprend au même endroit, moulins compris.
  const avant = await ile('m4');
  await page.reload();
  await page.waitForFunction(() => window.ILYOS_AVENTURE?.etat()?.heros, null, { timeout: 60000 });
  await page.evaluate(() => ILYOS_BENCH.vitesse(.3));
  expect((await etat()).heros).toEqual([15, 9]);
  expect(await ile('m4')).toEqual(avant);

  for (let i = 0; i < 8 && (await etat()).heros[1] < 12; i++) { await clic(13, 9); await clic(12, 13); }
  await clic(11, 14);
  expect((await etat()).heros).toEqual([11, 14]);
  await page.evaluate(() => {
    for (let k = 0; k < 4 && !ILYOS_AVENTURE.etat().sac[0].pose; k++) { ILYOS_AVENTURE.sac(0); ILYOS_AVENTURE.poser(10, 14); }
  });
  await page.evaluate(() => ILYOS_AVENTURE.clic(9, 14));
  await page.waitForFunction(() => ILYOS_AVENTURE.etat().duel, null, { timeout: 20000 });
  expect((await etat()).rivaux).toHaveLength(4);

  // En duel : immobiles pendant le tour du rival, un quart au début du mien.
  const suite = await page.evaluate(() => {
    const vue = json => { const s = JSON.parse(json); return s.islands.find(i => i.avCle === 'a2').cells.map(String).sort().join(' '); };
    const etat0 = JSON.parse(ILYOS_BENCH.etatComplet());
    etat0.players.forEach(j => { j.hand = []; j.deck = []; j.discard = []; });
    const depart = JSON.stringify(etat0);
    const rival = ILYOS_SELFPLAY.tour(depart, { graine: 1 }).etat;
    return [vue(depart), vue(rival), vue(ILYOS_SELFPLAY.tour(rival, { graine: 1 }).etat)];
  });
  expect(suite[1]).toBe(suite[0]);
  expect(suite[2]).not.toBe(suite[0]);

  // Perdu : on reprend devant l'arène, chacun sur sa case, et le duel se rejoue.
  await page.evaluate(() => ILYOS_AVENTURE.terminerDuel(false));
  await page.click('#avVoile [data-av="reprendre"]');
  const places = await page.evaluate(() => JSON.parse(ILYOS_BENCH.etatComplet()).characters.map(g => `${g.r},${g.c}`));
  expect(new Set(places).size).toBe(places.length);
  await page.evaluate(() => ILYOS_AVENTURE.clic(9, 14));
  await page.waitForFunction(() => ILYOS_AVENTURE.etat().duel, null, { timeout: 20000 });

  await page.evaluate(() => ILYOS_AVENTURE.terminerDuel(true));
  await clic(2, 9);
  expect((await etat()).heros).toEqual([2, 9]);
  await clic(3, 5);
  await page.waitForSelector('#avVoile [data-av="rester"]', { timeout: 10000 });
  expect(erreurs).toEqual([]);
});
