/* Sauvegarde en ligne depuis le site principal (taekun.fr, GitHub Pages).

   Le jeu y appelle la fonction Netlify ailleurs : la production d'abord,
   puis une préversion (js/game/progression.js, PROGRESSION_COMPTE_URLS).
   Le test sert le jeu local SOUS l'adresse https://taekun.fr et simule :

   1. une production Netlify en pause (crédits épuisés : page HTML en 503) :
      le compte passe par la préversion au lieu d'échouer ;
   2. un serveur injoignable au moment d'envoyer : le profil reste « à
      envoyer » et repart tout seul au retour du réseau. */

const { test, expect } = require('@playwright/test');

const PROD = 'https://batbat.netlify.app/api/compte';
const PREVERSION = /deploy-preview-\d+--batbat\.netlify\.app\/api\/compte/;
const CORS = { 'Access-Control-Allow-Origin': 'https://taekun.fr', 'Content-Type': 'application/json' };

test('compte : taekun.fr passe outre une production en pause et rattrape un envoi raté', async ({ page }, testInfo) => {
  test.setTimeout(120000);
  const base = testInfo.project.use.baseURL;
  const appels = { prod: 0, preversion: [] };
  let horsLigne = false;

  await page.route(/^https:\/\/(fonts\.googleapis|fonts\.gstatic)\.com\//, r => r.abort());
  await page.route('https://taekun.fr/**', async route => {
    const url = new URL(route.request().url());
    const reponse = await route.fetch({ url: base + url.pathname + url.search });
    await route.fulfill({ response: reponse });
  });
  await page.route(PROD, route => {
    appels.prod++;
    return route.fulfill({ status: 503, contentType: 'text/html', body: '<!DOCTYPE html><title>Site not available</title>' });
  });
  await page.route(PREVERSION, route => {
    if (horsLigne) return route.abort('internetdisconnected');
    const corps = JSON.parse(route.request().postData() || '{}');
    appels.preversion.push(corps.action);
    const reponse = corps.action === 'entrer'
      ? { ok: true, pseudo: corps.pseudo, jeton: 'jeton-test', nouveau: true, protege: false }
      : { ok: true, maj: Date.now() };
    return route.fulfill({ status: 200, headers: CORS, body: JSON.stringify(reponse) });
  });

  await page.goto('https://taekun.fr/');
  await page.waitForFunction(() => !!window.ILYOS_PROGRESSION, null, { timeout: 45000 });

  // 1. Production en pause : la préversion prend le relais.
  const entree = await page.evaluate(() => window.ILYOS_PROGRESSION.entrer('TESTEUR'));
  expect(entree.ok).toBe(true);
  expect(appels.prod).toBeGreaterThan(0);
  expect(appels.preversion).toContain('entrer');
  expect(await page.evaluate(() => window.ILYOS_PROGRESSION.compte())).toMatchObject({ pseudo: 'TESTEUR', aJour: true });

  // 2. Hors ligne au moment d'envoyer : l'envoi échoue, puis repart seul.
  horsLigne = true;
  await page.evaluate(() => {
    const cle = window.ILYOS_PROGRESSION.cle;
    const profil = JSON.parse(localStorage.getItem(cle));
    profil.xp = (profil.xp || 0) + 40;
    localStorage.setItem(cle, JSON.stringify(profil));
    window.ILYOS_PROGRESSION.definirPseudo('TESTEUR');
  });
  await page.waitForTimeout(4500);
  expect(await page.evaluate(() => window.ILYOS_PROGRESSION.compte().aJour)).toBe(false);
  expect(appels.preversion).not.toContain('sauver');

  horsLigne = false;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.waitForFunction(() => window.ILYOS_PROGRESSION.compte()?.aJour === true, null, { timeout: 15000 });
  expect(appels.preversion).toContain('sauver');
});
