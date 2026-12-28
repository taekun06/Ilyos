// Aventure solo, région IV « La Côte des Vents » : un couloir emporte qui s'y
// arrête ; la girouette le retourne ; en duel, le vent souffle au début de mon
// tour sur les deux camps, et le vide sous un gardien arrêté le fait tomber.
const { test, expect } = require('@playwright/test');

test('aventure solo · La Côte des Vents, couloirs et girouettes', async ({ page }) => {
  test.setTimeout(180000);
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  await page.goto('/?aventure=vents');
  await page.click('#avVoile .av-heros button >> nth=0', { timeout: 60000 });
  await page.waitForFunction(() => window.ILYOS_AVENTURE?.etat()?.heros, null, { timeout: 60000 });
  await page.evaluate(() => ILYOS_BENCH.vitesse(.3));
  const etat = () => page.evaluate(() => ILYOS_AVENTURE.etat());
  const libre = () => page.waitForFunction(() => !ILYOS_AVENTURE.etat().occupe, null, { timeout: 20000 });
  const clic = async (r, c) => {
    await page.evaluate(([r, c]) => ILYOS_AVENTURE.clic(r, c), [r, c]);
    // La marche, puis le vent : deux temps occupés de suite.
    await page.waitForTimeout(200); await libre(); await page.waitForTimeout(60); await libre();
  };

  // Le vent porte de l'autre côté ; l'île suspendue est prise en vol.
  await clic(18, 16);
  let e = await etat();
  expect(e.heros).toEqual([18, 12]);
  expect(e.sac.map(p => p.id)).toEqual(['ile-vol']);
  // La troupe a suivi, chacun sur sa case.
  expect(new Set(e.troupe.map(g => g.slice(1).join())).size).toBe(e.troupe.length);
  // Vent contraire : vers l'îlot du sud, puis retourné, jusqu'à la berge.
  await clic(17, 11);
  await clic(16, 9);
  expect((await etat()).heros).toEqual([20, 9]);
  await clic(19, 10);
  await clic(16, 10);
  // Le sens choisi survit à une reprise.
  await page.reload();
  await page.waitForFunction(() => window.ILYOS_AVENTURE?.etat()?.heros, null, { timeout: 60000 });
  await page.evaluate(() => ILYOS_BENCH.vitesse(.3));
  await clic(19, 9);
  expect((await etat()).heros).toEqual([12, 9]);

  // Depuis la berge : l'île posée, et un vent de l'arène retourné (un tour).
  await clic(11, 11);
  const tours = (await etat()).tours;
  await clic(5, 6);
  expect((await etat()).tours).toBe(tours - 1);
  await page.evaluate(() => {
    for (let k = 0; k < 4 && !ILYOS_AVENTURE.etat().sac[0].pose; k++) { ILYOS_AVENTURE.sac(0); ILYOS_AVENTURE.poser(10, 11); }
  });
  await page.evaluate(() => ILYOS_AVENTURE.clic(9, 11));
  await page.waitForFunction(() => ILYOS_AVENTURE.etat().duel, null, { timeout: 20000 });
  expect((await etat()).rivaux).toHaveLength(4);

  // Trois gardiens placés dans les vents, puis un tour du rival et l'ouverture du mien.
  const vu = await page.evaluate(() => {
    const s = JSON.parse(ILYOS_BENCH.etatComplet());
    s.players.forEach(j => { j.hand = []; j.deck = []; j.discard = []; });
    const [moi, bloque] = s.characters.filter(g => g.player === 0 && !g.avHeros);
    const rivaux = s.characters.filter(g => g.player === 1);
    // V1 souffle vers l'est : 6,12 occupée, le premier s'arrête au-dessus du vide.
    [moi.r, moi.c] = [6, 10]; [bloque.r, bloque.c] = [6, 12];
    // V2 souffle vers l'est : le rival est déposé en 3,8.
    [rivaux[0].r, rivaux[0].c] = [3, 3];
    [[1, 1], [1, 0], [0, 1]].forEach(([r, c], i) => { rivaux[i + 1].r = r; rivaux[i + 1].c = c; });
    const place = (json, id) => { const g = JSON.parse(json).characters.find(x => x.id === id); return g ? [g.r, g.c] : null; };
    const rival = ILYOS_SELFPLAY.tour(JSON.stringify(s), { graine: 1 }).etat;
    const suite = JSON.parse(rival).currentPlayer === 1 ? ILYOS_SELFPLAY.tour(rival, { graine: 1 }).etat : rival;
    return { moi: place(suite, moi.id), tombes: JSON.parse(suite).rules.aventure.tombes, moiId: moi.id, bloque: place(suite, bloque.id), rival: place(suite, rivaux[0].id) };
  });
  expect(vu.tombes).toContain(vu.moiId);
  expect(vu.bloque).toEqual([6, 12]);
  expect(vu.rival).toEqual([3, 8]);

  // Gagné : l'arène est calme, le dernier vent dépose au sanctuaire.
  await page.evaluate(() => ILYOS_AVENTURE.terminerDuel(true));
  await clic(3, 12);
  expect((await etat()).heros).toEqual([3, 12]);
  await clic(3, 16);
  expect((await etat()).heros).toEqual([3, 18]);
  await page.waitForSelector('#avVoile [data-av="rester"]', { timeout: 10000 });
  expect(erreurs).toEqual([]);
});
