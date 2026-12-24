// Mode Le Trône (js/game/trone.js, maquette à 4 joueurs, variante des
// Balises dans rotation.js) : ?trone lance un humain contre 3 CPU, 13×13,
// un seul Trône au centre, 4 points pour gagner. Le roi ne se pousse que
// vers une case libre ; le chasser fait piocher 1 carte ; il marque quand
// un rival finit son tour sans l'avoir chassé.
const { test, expect } = require('@playwright/test');

test('trône · mise en place, poussée vers une case libre, chasse, point du roi', async ({ page }) => {
  test.setTimeout(240000);
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  await page.goto('/?trone');
  await page.waitForSelector('#gameScreen:not(.hidden)', { timeout: 60000 });
  await page.waitForFunction(() => window.ILYOS_TRONE?.actif(), null, { timeout: 30000 });

  const depart = await page.evaluate(() => ({ r: ILYOS_ROTATION.etat(), joueurs: ILYOS_TEST.joueurs(), trone: ILYOS_TRONE.trone() }));
  expect(depart.joueurs.map(j => j.ia)).toEqual([false, true, true, true]);
  expect(depart.r).toMatchObject({ but: 'balises', variante: 'trone', regle: 'survie', cible: 4, coule: true });
  expect(depart.trone).toEqual([6, 6]);

  // Premier tour humain : l'île posée d'office fait naître un gardien. Les
  // CPU jouent, puis la main revient au joueur avec un gardien par camp.
  // Le premier joueur est tiré au hasard : on attend le tour humain.
  const humain = () => { const c = ILYOS_TEST.joueurCourant(); return c && !c.ia; };
  await page.waitForFunction(humain, null, { timeout: 180000, polling: 500 });
  await page.evaluate(() => ILYOS_TEST.terminerTourHumain());
  await page.waitForFunction(() => {
    const c = ILYOS_TEST.joueurCourant();
    return c && !c.ia && new Set(ILYOS_TEST.gardiens().map(g => g.camp)).size === 4;
  }, null, { timeout: 180000, polling: 500 });

  // Tout le décor du test en un seul passage (aucun rendu différé entre
  // deux étapes) : CPU 2 sur le Trône, CPU 3 juste au sud.
  const [tr, tc] = depart.trone;
  const r = await page.evaluate(([tr, tc]) => {
    const out = { avant: ILYOS_TEST.plateau().gardiens, roiAvant: ILYOS_TRONE.roi(), assis: ILYOS_TRONE.asseoir(1), roi: ILYOS_TRONE.roi() };
    out.libresAvant = ILYOS_TRONE.sortiesLibres().length;
    out.sud = ILYOS_TRONE.placer(2, tr + 1, tc);
    out.libresApres = ILYOS_TRONE.sortiesLibres().length;
    // Le résolveur de poussée (partie, aperçu et planner) refuse la poussée vers le sud.
    out.poussables = ILYOS_TRONE.poussable(1).filter(Boolean).length;
    out.tour = ILYOS_TEST.joueurCourant().tour;
    // Chasser le roi par le vrai noyau de poussée.
    out.chasse = ILYOS_TRONE.pousserRoi(0);
    out.chasseTour = ILYOS_TRONE.chasse();
    return out;
  }, [tr, tc]);
  expect(r.assis, JSON.stringify(r)).not.toBeNull();
  expect(r.roi.joueur).toBe(1);
  expect(r.libresAvant).toBe(4);
  expect(r.sud).not.toBeNull();
  expect(r.libresApres).toBe(3);
  expect(r.poussables).toBe(3);
  expect(r.chasse).toBe(true);
  expect(r.chasseTour).toBe(r.tour);

  // CPU 2 se rassoit ; le joueur finit son tour sans le chasser : +1 au roi.
  expect(await page.evaluate(() => ILYOS_TRONE.roi() || ILYOS_TRONE.asseoir(1))).toBeTruthy();
  const avant = (await page.evaluate(() => ILYOS_TEST.joueurs()))[1].score;
  await page.evaluate(() => ILYOS_TEST.terminerTourHumain());
  await page.waitForFunction(() => ILYOS_TEST.joueurCourant().id === 1, null, { timeout: 30000 });
  const apres = (await page.evaluate(() => ILYOS_TEST.joueurs()))[1].score;
  expect(apres).toBe(avant + 1);
  expect(erreurs).toEqual([]);
});
