/* Modes de l'écran EN LIGNE (js/game/core.js, rotation-paquet.js).

   Deux onglets reliés par le faux PeerJS (faux-peer.js) jouent à la souris,
   en cliquant les cases du plateau.

   1. Personnalisé + Balises : la mise en place passe de l'hôte à l'invité
      puis la partie commence des deux côtés (elle se figeait après la
      première pose : la pose qui passe la main n'était pas envoyée). Un
      score de Balises au-delà de 3 passe le réseau ; un score absurde reste
      refusé.
   2. Duel symétrique : l'accusé de réception de l'hôte ne remplace plus la
      partie de l'invité pendant son tour (son geste suivant disparaissait,
      et son historique d'annulation était vidé à chaque geste).
   3. Coupure plus courte que le silence toléré : le tour perdu est rattrapé
      au pouls suivant (le pouls porte la révision de chacun). */

const { test, expect } = require('@playwright/test');
const { fauxPeer } = require('./faux-peer');

function espion() {
  const canal = new BroadcastChannel('ilyos-faux-peer');
  canal.addEventListener('message', ({ data: m }) => {
    if (m.k !== 'data') return;
    const message = JSON.parse(m.d);
    if (message.type === 'state') (window.__etatsRecus = window.__etatsRecus || {})[m.to] = message;
  });
}

async function ouvrirSalon(browser, testInfo, code, plateau) {
  const contexte = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
  await contexte.addInitScript(fauxPeer);
  await contexte.addInitScript(espion);
  const pages = {};
  const erreurs = [];
  for (const role of ['host', 'guest']) {
    const page = await contexte.newPage();
    page.on('pageerror', e => erreurs.push(`${role} : ${e.message}`));
    await page.goto('/');
    await page.waitForFunction(() => !!window.ILYOS_TEST, null, { timeout: 45000 });
    await page.evaluate(({ r, code, plateau }) => {
      const choix = document.getElementById('playerCount');
      choix.value = 'online';
      choix.dispatchEvent(new Event('change', { bubbles: true }));
      document.getElementById('onlineRoleSelect').value = r;
      document.getElementById('onlineRoleSelect').dispatchEvent(new Event('change', { bubbles: true }));
      document.getElementById('onlineRoomInput').value = code;
      if (r === 'host') {
        const select = document.getElementById('startingBoardSelect');
        select.value = plateau;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      document.getElementById('startBtn').click();
    }, { r: role, code, plateau });
    pages[role] = page;
  }
  for (const page of Object.values(pages)) {
    await page.waitForFunction(() => window.ILYOS_TEST?.joueurs?.()?.length === 2, null, { timeout: 45000 });
  }
  return { contexte, ...pages, erreurs };
}

const cliquerCase = (page, [r, c]) => page.evaluate(([r, c]) => {
  document.querySelector(`#board .cell[data-r="${r}"][data-c="${c}"]`).click();
}, [r, c]);

test('en ligne : Personnalisé (mise en place, Balises) synchronisé', async ({ browser }, testInfo) => {
  test.setTimeout(240000);
  const { contexte, host, guest, erreurs } = await ouvrirSalon(browser, testInfo, 'PER7', 'custom');

  // L'hôte règle le Personnalisé : Balises, aucune île, un gardien chacun.
  await host.waitForFunction(() => !document.getElementById('symmetricSetupOverlay').classList.contains('hidden'), null, { timeout: 10000 });
  await host.evaluate(() => {
    const regler = (id, v) => {
      const e = document.getElementById(id);
      e.value = v;
      e.dispatchEvent(new Event('change', { bubbles: true }));
    };
    regler('customRotationButSelect', 'balises');
    regler('customIslandCountSelect', '0');
    regler('customGuardianCountSelect', '1');
    document.getElementById('confirmSymmetricSetupBtn').click();
  });
  const miseEnPlace = page => page.evaluate(() => window.ILYOS_TEST.plateau().miseEnPlace);
  await guest.waitForFunction(() => window.ILYOS_TEST.plateau().miseEnPlace?.index === 0, null, { timeout: 10000 });

  // Chacun pose son gardien sur son village, à son rang.
  for (const [page, autre, id] of [[host, guest, 0], [guest, host, 1]]) {
    await page.waitForFunction(i => window.ILYOS_TEST.plateau().trait === i, id, { timeout: 10000 });
    const village = (await page.evaluate(() => window.ILYOS_TEST.plateau().villages))[id][0];
    await cliquerCase(page, village);
    await autre.waitForFunction(n => window.ILYOS_TEST.plateau().gardiens.length === n, id + 1, { timeout: 10000 });
  }
  for (const page of [host, guest]) {
    await page.waitForFunction(() => {
      const p = window.ILYOS_TEST.plateau();
      return p.miseEnPlace === null && p.phase === 'ACTION_SELECT';
    }, null, { timeout: 10000 });
  }
  expect(await miseEnPlace(guest)).toBeNull();
  expect(await host.evaluate(() => window.ILYOS_TEST.plateau().gardiens))
    .toEqual(await guest.evaluate(() => window.ILYOS_TEST.plateau().gardiens));

  // Balises : un score au-delà de 3 passe, un score absurde non.
  const recu = await guest.evaluate(() => window.__etatsRecus['invite:c']);
  for (const [score, attendu] of [[5, 5], [999, 5]]) {
    const m = JSON.parse(JSON.stringify(recu));
    m.revision += score;
    m.state.players[0].score = score;
    await host.evaluate(m => new BroadcastChannel('ilyos-faux-peer').postMessage({ to: 'invite:c', k: 'data', d: JSON.stringify(m) }), m);
    await guest.waitForTimeout(400);
    expect(await guest.evaluate(() => window.ILYOS_TEST.joueurs()[0].score)).toBe(attendu);
  }

  expect(erreurs).toEqual([]);
  await contexte.close();
});

test("en ligne : l'accusé de l'hôte ne défait pas le tour de l'invité", async ({ browser }, testInfo) => {
  test.setTimeout(240000);
  const { contexte, host, guest, erreurs } = await ouvrirSalon(browser, testInfo, 'ACK7', 'symmetric');
  await host.waitForFunction(() => !document.getElementById('symmetricSetupOverlay').classList.contains('hidden'), null, { timeout: 10000 });
  await host.evaluate(() => document.getElementById('confirmSymmetricSetupBtn').click());
  await guest.waitForFunction(() => window.ILYOS_TEST.plateau().gardiens.length >= 2 && window.ILYOS_TEST.plateau().phase === 'ACTION_SELECT', null, { timeout: 10000 });

  // La main à l'invité.
  if (await host.evaluate(() => window.ILYOS_TEST.joueurCourant().id) === 0) {
    await host.evaluate(() => window.ILYOS_TEST.terminerTourHumain());
  }
  await guest.waitForFunction(() => window.ILYOS_TEST.joueurCourant().id === 1 && window.ILYOS_TEST.plateau().phase === 'ACTION_SELECT', null, { timeout: 10000 });
  await guest.waitForTimeout(800);

  // L'invité déplace un de ses gardiens : clic sur le gardien, puis sur une
  // case atteignable.
  const gardien = await guest.evaluate(() => window.ILYOS_TEST.plateau().gardiens.find(g => g.joueur === 1));
  await cliquerCase(guest, [gardien.r, gardien.c]);
  await guest.waitForFunction(() => !!document.querySelector('#board .cell.reachable-zone, #board .cell.reachable'), null, { timeout: 5000 });
  await guest.evaluate(() => {
    const occupees = new Set(window.ILYOS_TEST.plateau().gardiens.map(g => `${g.r},${g.c}`));
    const libre = [...document.querySelectorAll('#board .cell.reachable-zone, #board .cell.reachable')]
      .find(cell => !occupees.has(`${cell.dataset.r},${cell.dataset.c}`));
    libre.click();
  });
  await guest.waitForFunction(g => !window.ILYOS_TEST.plateau().gardiens.some(x => x.joueur === 1 && x.r === g.r && x.c === g.c),
    gardien, { timeout: 8000 });

  // L'état part, l'hôte l'adopte et accuse réception : l'annulation reste
  // possible chez l'invité.
  await host.waitForFunction(g => !window.ILYOS_TEST.plateau().gardiens.some(x => x.joueur === 1 && x.r === g.r && x.c === g.c),
    gardien, { timeout: 8000 });
  await guest.waitForTimeout(1500);
  expect(await guest.evaluate(() => document.getElementById('cancelCardBtn').textContent)).toMatch(/Annuler dernière action/);

  // Et l'annulation, renvoyée, ramène le gardien des deux côtés.
  await guest.evaluate(() => document.getElementById('cancelCardBtn').click());
  for (const page of [guest, host]) {
    await page.waitForFunction(g => window.ILYOS_TEST.plateau().gardiens.some(x => x.joueur === 1 && x.r === g.r && x.c === g.c),
      gardien, { timeout: 8000 });
  }

  expect(erreurs).toEqual([]);
  await contexte.close();
});

test("en ligne : un tour perdu pendant une coupure courte est rattrapé", async ({ browser }, testInfo) => {
  test.setTimeout(240000);
  const { contexte, host, guest, erreurs } = await ouvrirSalon(browser, testInfo, 'CRT7', 'classic');
  if (await host.evaluate(() => window.ILYOS_TEST.joueurCourant().id) !== 0) {
    await guest.evaluate(() => window.ILYOS_TEST.terminerTourHumain());
    await host.waitForFunction(() => window.ILYOS_TEST.joueurCourant().id === 0, null, { timeout: 10000 });
  }
  await host.waitForTimeout(5000);

  // Coupure de 3 s, plus courte que le silence toléré (15 s) : personne ne
  // se croit déconnecté, mais la fin du tour de l'hôte part dans le vide.
  await guest.evaluate(() => { window.__fauxPeerCoupe = true; });
  await host.evaluate(() => window.ILYOS_TEST.terminerTourHumain());
  await host.waitForTimeout(3000);
  await guest.evaluate(() => { window.__fauxPeerCoupe = false; });

  // Le pouls suivant révèle le retard : l'invité reçoit la main.
  await guest.waitForFunction(() => window.ILYOS_TEST.joueurCourant().id === 1, null, { timeout: 15000 });
  expect(await host.evaluate(() => window.ILYOS_TEST.joueurCourant().id)).toBe(1);

  expect(erreurs).toEqual([]);
  await contexte.close();
});
