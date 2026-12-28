// Menu C à la manette : chaque entrée, porte et écran s'atteint au stick ou à
// la croix ; B revient d'un pas (fenêtre, Rotation, portes, accueil).
const { test, expect } = require('@playwright/test');

test('menu · la manette atteint Défis et Rotation', async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    const haut = window.top;
    haut.__pad = haut.__pad || { connected: true, index: 0, id: 'test', mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
    navigator.getGamepads = () => [haut.__pad];
    Element.prototype.requestFullscreen = () => Promise.resolve();
    sessionStorage.setItem('ilyos-ouverture-faite', '1');
  });
  await page.goto('/');
  const menu = page.frameLocator('iframe[src*="menu/frame"]');
  const vise = menu.locator('.ilyos-pad-vise');
  await expect(menu.locator('#cJouer.ilyos-pad-vise')).toBeVisible({ timeout: 60000 });
  // Appuie jusqu'à ce que l'attendu arrive : une image peut être longue sans GPU.
  const appuyer = async (bouton, attendu) => {
    await page.evaluate(i => { window.__pad.buttons[i].pressed = true; }, bouton);
    try { await expect(attendu).toBeVisible({ timeout: 15000 }); }
    finally { await page.evaluate(i => { window.__pad.buttons[i].pressed = false; }, bouton); }
    await page.waitForTimeout(250);
  };
  const [A, B, HAUT, GAUCHE, DROITE] = [0, 1, 12, 14, 15];

  await appuyer(GAUCHE, menu.locator('[data-entree="defis"].ilyos-pad-vise'));
  await appuyer(A, menu.locator('#cEcran.on [data-action-c="puzzle"]'));
  await expect(vise).toHaveAttribute('data-action-c', /.+/);
  await appuyer(B, menu.locator('#cAccueil.on'));
  await appuyer(DROITE, menu.locator('#cJouer.ilyos-pad-vise'));
  await appuyer(DROITE, menu.locator('[data-entree="rotation"].ilyos-pad-vise'));
  await appuyer(A, menu.locator('#rotation.active [data-rt="lancer"].ilyos-pad-vise'));
  await appuyer(HAUT, menu.locator('#rotation.active .ilyos-pad-vise:not([data-rt="lancer"])'));
  await appuyer(B, menu.locator('#home.active #cAccueil.on'));
});
