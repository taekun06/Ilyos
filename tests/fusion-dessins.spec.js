/* Moins de dessins, même image (kaykit3d.js, kaykitFusionnerPieces et
   kaykitFusionnerCorps).

   Les pièces d'une couronne et les morceaux d'un gardien qui partagent le
   même matériau sont réunis en un seul maillage. Ce test le vérifie dans une
   vraie partie, en une seule image figée : on dessine la scène telle qu'elle
   est, puis la même scène avec les pièces d'origine remises à leur place, et
   on compare.

   - le nombre de dessins doit baisser nettement ;
   - l'image doit rester la même : seuls quelques pixels isolés peuvent
     changer, aux jonctions de deux pièces (arrondi de calcul du GPU). */
const { test, expect } = require('@playwright/test');

test('couronne et gardiens réunis : moins de dessins, même image', async ({ page }) => {
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  await page.setViewportSize({ width: 960, height: 540 });
  await page.goto('/');
  await page.waitForFunction(() => typeof window.ILYOS_API?.launchConfiguredGame === 'function', null, { timeout: 40000 });
  await page.evaluate(() => window.ILYOS_API.launchConfiguredGame({ opponent: '1', board: 'spiral' }));
  await page.waitForFunction(() => {
    const k = window.kaykit3D;
    if (!k?.orbit || !k.characterVisuals?.size) return false;
    let n = 0;
    k.scene.traverse(o => { if (o.userData?.ilyosFusion) n++; });
    return n >= 3;
  }, null, { timeout: 90000 });
  await page.waitForTimeout(3000);

  const r = await page.evaluate(() => {
    const k = window.kaykit3D, R = k.renderer, gl = R.getContext();
    const fusions = [];
    k.scene.traverse(o => { if (o.userData?.ilyosFusion) fusions.push(o); });
    const w = 480, h = 270;
    const cible = new THREE.WebGLRenderTarget(w, h);
    let dessins = 0;
    const drawElements = gl.drawElements;
    gl.drawElements = function (...a) { dessins++; return drawElements.apply(this, a); };
    const dessiner = () => {
      dessins = 0;
      R.shadowMap.needsUpdate = true;
      R.setRenderTarget(cible);
      R.render(k.scene, k.camera);
      const px = new Uint8Array(w * h * 4);
      R.readRenderTargetPixels(cible, 0, 0, w, h, px);
      R.setRenderTarget(null);
      return { px, dessins };
    };
    const avec = dessiner();
    // Pièces d'origine remises en place (une pièce portée retrouve son
    // matériau non animé le temps de l'image).
    const rebascules = [];
    fusions.forEach(f => {
      f.visible = false;
      window.ILYOS_FUSION.pieces(f).forEach(({ objet, parent }) => {
        parent.add(objet);
        if (!objet.isSkinnedMesh && objet.material.skinning) {
          objet.material.skinning = false; objet.material.needsUpdate = true; rebascules.push(objet.material);
        }
      });
    });
    const sans = dessiner();
    rebascules.forEach(m => { m.skinning = true; m.needsUpdate = true; });
    fusions.forEach(f => {
      f.visible = true;
      window.ILYOS_FUSION.pieces(f).forEach(({ objet, parent }) => parent.remove(objet));
    });
    gl.drawElements = drawElements;
    cible.dispose();
    let differents = 0;
    for (let i = 0; i < avec.px.length; i += 4) {
      if (avec.px[i] !== sans.px[i] || avec.px[i + 1] !== sans.px[i + 1] || avec.px[i + 2] !== sans.px[i + 2]) differents++;
    }
    return {
      couronnes: fusions.filter(f => !f.isSkinnedMesh).length,
      corps: fusions.filter(f => f.isSkinnedMesh).length,
      dessinsAvec: avec.dessins, dessinsSans: sans.dessins,
      differents, pixels: w * h
    };
  });

  expect(r.couronnes).toBeGreaterThan(0);
  expect(r.corps).toBeGreaterThan(0);
  // Au moins un dessin sur six de moins (mesuré : 339 → 263 au départ).
  expect(r.dessinsAvec).toBeLessThan(r.dessinsSans * 5 / 6);
  // Quelques pixels isolés au plus (mesuré : 13 sur 518 400 en 960×540).
  expect(r.differents).toBeLessThan(r.pixels / 2000);
  expect(erreurs).toEqual([]);
});
