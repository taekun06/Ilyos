/* Reconnexion en ligne (js/game/core.js, « Pouls et reprise »).

   Deux onglets reliés par le faux PeerJS jouent une partie. L'onglet de
   l'invité subit une coupure MUETTE : aucune connexion n'est fermée, les
   messages se perdent simplement, comme quand un téléphone se met en veille.

   1. C'est le tour de l'hôte ; il le termine pendant la coupure. Les deux
      côtés s'aperçoivent du silence, la partie se fige des deux côtés sans
      perdre l'état. Au retour du réseau, l'invité se reconnecte seul et
      reçoit le tour que l'hôte avait joué.
   2. C'est le tour de l'invité ; il le termine pendant la coupure. Au retour
      (événement « online »), il renvoie son coup perdu et l'hôte l'adopte :
      la main revient bien à l'hôte des deux côtés.
   3. Un intrus reste refusé une fois l'invité revenu. */

const { test, expect } = require('@playwright/test');
const { fauxPeer } = require('./faux-peer');

const trait = page => page.evaluate(() => window.ILYOS_TEST.joueurCourant().id);
const relie = page => page.evaluate(() => {
  const badge = document.getElementById('onlineBadge');
  return !!badge && badge.classList.contains('connected');
});
const attendreLien = (page, voulu, timeout) => page.waitForFunction(v => {
  const badge = document.getElementById('onlineBadge');
  return !!badge && badge.classList.contains('connected') === v;
}, voulu, { timeout });

test('en ligne : la partie reprend après une coupure muette', async ({ browser }, testInfo) => {
  test.setTimeout(240000);
  const contexte = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
  await contexte.addInitScript(fauxPeer);
  const pages = {};
  const erreurs = [];
  for (const role of ['host', 'guest']) {
    const page = await contexte.newPage();
    page.on('pageerror', e => erreurs.push(`${role} : ${e.message}`));
    await page.goto('/');
    await page.waitForFunction(() => !!window.ILYOS_TEST, null, { timeout: 45000 });
    await page.evaluate(r => {
      const choix = document.getElementById('playerCount');
      choix.value = 'online';
      choix.dispatchEvent(new Event('change', { bubbles: true }));
      document.getElementById('onlineRoleSelect').value = r;
      document.getElementById('onlineRoomInput').value = 'RCX1';
      document.getElementById('startBtn').click();
    }, role);
    pages[role] = page;
  }
  const { host, guest } = pages;
  for (const page of [host, guest]) {
    await page.waitForFunction(() => window.ILYOS_TEST?.joueurs?.()?.length === 2, null, { timeout: 45000 });
  }
  await attendreLien(host, true, 10000);
  await attendreLien(guest, true, 10000);
  // L'hôte commence (setup du faux salon) ; sinon on lui rend la main.
  if (await trait(host) !== 0) {
    await guest.evaluate(() => window.ILYOS_TEST.terminerTourHumain());
    await host.waitForFunction(() => window.ILYOS_TEST.joueurCourant().id === 0, null, { timeout: 10000 });
  }
  // Les pouls ont le temps de s'échanger avant la coupure.
  await host.waitForTimeout(5000);

  // 1. Coupure pendant le tour de l'hôte.
  await guest.evaluate(() => { window.__fauxPeerCoupe = true; });
  await host.evaluate(() => window.ILYOS_TEST.terminerTourHumain());
  expect(await trait(host)).toBe(1);
  await attendreLien(host, false, 30000);
  await attendreLien(guest, false, 30000);
  expect(await trait(guest)).toBe(0);
  expect(await guest.evaluate(() => document.getElementById('onlineBadge').textContent)).toMatch(/RECONNEXION/);
  if (process.env.CAPTURE) await guest.screenshot({ path: process.env.CAPTURE + '/coupure-invite.png' });

  await guest.evaluate(() => { window.__fauxPeerCoupe = false; });
  await attendreLien(guest, true, 45000);
  await attendreLien(host, true, 10000);
  await guest.waitForFunction(() => window.ILYOS_TEST.joueurCourant().id === 1, null, { timeout: 10000 });
  expect(await trait(host)).toBe(1);

  // 2. Coupure pendant le tour de l'invité : son coup part dans le vide.
  await guest.waitForTimeout(5000);
  await guest.evaluate(() => { window.__fauxPeerCoupe = true; });
  await guest.evaluate(() => window.ILYOS_TEST.terminerTourHumain());
  expect(await trait(guest)).toBe(0);
  await attendreLien(host, false, 30000);
  await attendreLien(guest, false, 30000);
  expect(await trait(host)).toBe(1);

  await guest.evaluate(() => { window.__fauxPeerCoupe = false; window.dispatchEvent(new Event('online')); });
  await attendreLien(guest, true, 15000);
  await host.waitForFunction(() => window.ILYOS_TEST.joueurCourant().id === 0, null, { timeout: 10000 });
  expect(await trait(guest)).toBe(0);
  expect(await relie(host)).toBe(true);
  if (process.env.CAPTURE) await guest.screenshot({ path: process.env.CAPTURE + '/reprise-invite.png' });
  // L'arbitre de l'hôte (observation) n'a vu aucun désaccord.
  expect(await host.evaluate(() => window.ILYOS_REGLES.arbitre().desaccords)).toBe(0);

  // 3. L'invité revenu garde sa place face à un intrus.
  await host.evaluate(() => {
    window.__fauxPeerFermetures = [];
    new BroadcastChannel('ilyos-faux-peer').postMessage({ k: 'connect', to: 'ilyos-rcx1-host', from: 'intrus:c' });
  });
  await host.waitForTimeout(400);
  expect(await host.evaluate(() => window.__fauxPeerFermetures)).toEqual(['intrus:c']);
  await host.evaluate(() => window.ILYOS_TEST.terminerTourHumain());
  await guest.waitForFunction(() => window.ILYOS_TEST.joueurCourant().id === 1, null, { timeout: 10000 });

  expect(erreurs).toEqual([]);
  await contexte.close();
});
