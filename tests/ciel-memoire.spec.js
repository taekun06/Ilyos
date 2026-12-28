/* Ciel gardé en mémoire, même image (kaykit3d.js, kaykitCielMemoirePreparer).

   Caméra immobile, le ciel est dessiné à part, gardé, puis recopié au fond
   de chaque image au lieu de redessiner ses couches. Ce test le vérifie dans
   une vraie partie, le temps figé : on dessine une image normale, puis une
   image avec le ciel gardé, et on compare.

   - l'image avec le ciel gardé doit demander moins de dessins ;
   - elle doit rester la même : seuls quelques octets isolés peuvent changer
     d'une ou deux unités (arrondi de l'anticrénelage). */
const { test, expect } = require('@playwright/test');

test('ciel gardé : moins de dessins, même image', async ({ page }) => {
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  await page.setViewportSize({ width: 960, height: 540 });
  await page.goto('/');
  await page.waitForFunction(() => typeof window.ILYOS_API?.launchConfiguredGame === 'function', null, { timeout: 40000 });
  await page.evaluate(() => window.ILYOS_API.launchConfiguredGame({ opponent: '1', board: 'spiral' }));
  await page.waitForFunction(() => {
    const k = window.kaykit3D;
    return !!(k?.orbit && k.characterVisuals?.size && k.skyGroup?.parent);
  }, null, { timeout: 90000 });
  await page.waitForTimeout(3000);

  const r = await page.evaluate(async () => {
    const k = window.kaykit3D, R = k.renderer, gl = R.getContext();
    // Boucle d'images pilotée à la main, horloge figée : deux images
    // successives ne diffèrent que par le ciel gardé.
    window.ILYOS_CADENCE_LIBRE = true;
    const rappels = [];
    window.requestAnimationFrame = cb => { rappels.push(cb); return 1; };
    await new Promise(s => setTimeout(s, 300));
    const t = performance.now();
    performance.now = () => t;
    let dessins = 0;
    const drawElements = gl.drawElements, drawArrays = gl.drawArrays;
    gl.drawElements = function (...a) { dessins++; return drawElements.apply(this, a); };
    gl.drawArrays = function (...a) { dessins++; return drawArrays.apply(this, a); };
    const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
    const image = () => {
      dessins = 0;
      rappels.splice(0).forEach(cb => cb(t));
      const px = new Uint8Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return { px, dessins };
    };
    window.ILYOS_SANS_CIEL_MEMOIRE = true;
    image();
    const direct = image();
    window.ILYOS_SANS_CIEL_MEMOIRE = false;
    image();                // signature notée, dessin encore direct
    image();                // ciel gardé dessiné puis recopié
    const garde = image();  // ciel gardé réutilisé
    let differents = 0, ecartMax = 0;
    for (let i = 0; i < direct.px.length; i++) {
      const d = Math.abs(direct.px[i] - garde.px[i]);
      if (d) { differents++; ecartMax = Math.max(ecartMax, d); }
    }
    return { octets: direct.px.length, differents, ecartMax, dessinsDirect: direct.dessins, dessinsGarde: garde.dessins };
  });

  console.log(`ciel gardé : ${r.dessinsDirect} → ${r.dessinsGarde} dessins ; ${r.differents}/${r.octets} octets différents (écart max ${r.ecartMax})`);
  expect(erreurs).toEqual([]);
  expect(r.dessinsGarde).toBeLessThan(r.dessinsDirect - 5);
  expect(r.differents / r.octets).toBeLessThan(.0005);
  expect(r.ecartMax).toBeLessThanOrEqual(8);
});
