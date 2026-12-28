/* Cartes à pouvoir du marché (rotation-pouvoirs.js) jouées en ligne. Deux
   onglets reliés par le faux PeerJS ; à chaque carte, l'autre côté doit voir
   le même plateau, les mêmes mains et défausses. Deux tours se jouent avec un
   appareil coupé (le joueur au trait, puis l'autre) : après la reprise, les
   deux écrans doivent de nouveau être identiques. Les cartes sont données
   par ILYOS_ROTATION_PAQUET.donner, donc l'arbitre de l'hôte n'est pas jugé
   dans ce premier essai (il ne les a pas vues entrer en main). Le second
   prépare la même position des deux côtés et juge l'arbitre. */
const { test, expect } = require('@playwright/test');
const { fauxPeer } = require('./faux-peer');

async function ouvrirSalon(browser, testInfo, code) {
  const contexte = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
  await contexte.addInitScript(fauxPeer);
  // Accès aux fonctions internes, pour préparer une position (essai de l'arbitre).
  await contexte.route(/js\/game\.js/, async route => {
    const reponse = await route.fetch();
    const marque = '      window.ILYOS_TEST = {';
    const texte = await reponse.text();
    if (!texte.includes(marque)) throw new Error('marque absente de game.js');
    await route.fulfill({ response: reponse, body: texte.replace(marque, '      window.__interne = code => eval(code);\n' + marque) });
  });
  const pages = {};
  const erreurs = [];
  for (const role of ['host', 'guest']) {
    const page = await contexte.newPage();
    page.on('pageerror', e => erreurs.push(`${role} : ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') erreurs.push(`${role} console : ${m.text()}`); });
    await page.goto('/');
    await page.waitForFunction(() => !!window.ILYOS_TEST, null, { timeout: 45000 });
    await page.evaluate(({ r, code }) => {
      const choix = document.getElementById('playerCount');
      choix.value = 'online';
      choix.dispatchEvent(new Event('change', { bubbles: true }));
      document.getElementById('onlineRoleSelect').value = r;
      document.getElementById('onlineRoleSelect').dispatchEvent(new Event('change', { bubbles: true }));
      document.getElementById('onlineRoomInput').value = code;
      if (r === 'host') {
        const select = document.getElementById('startingBoardSelect');
        select.value = 'custom';
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      document.getElementById('startBtn').click();
    }, { r: role, code });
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

async function memeEtat(page, autre, message, essais = 20) {
  let ici, la;
  for (let i = 0; i < essais; i++) {
    ici = await empreinte(page);
    la = await empreinte(autre);
    if (JSON.stringify(ici) === JSON.stringify(la)) return i;
    await page.waitForTimeout(500);
  }
  console.log('DESACCORD', message, JSON.stringify({ ici, la }));
  expect(la, message).toEqual(ici);
}

const empreinte = page => page.evaluate(() => {
  let s = window.ILYOS_BENCH.etatComplet();
  if (typeof s === 'string') s = JSON.parse(s);
  return {
    trait: s.currentPlayer,
    gardiens: s.characters.map(g => [g.id, g.r, g.c, g.ancre ?? null]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    mains: s.players.map(p => (p.hand || []).map(c => c.action).sort()),
    defausses: s.players.map(p => (p.discard || []).map(c => c.action).sort()),
    exils: s.rotation?.marche?.exils || null
  };
});

/* Partie en Deckbuilding menée jusqu'au premier tour. */
async function demarrer(browser, testInfo, code) {
  const { contexte, host, guest, erreurs } = await ouvrirSalon(browser, testInfo, code);
  const pages = [host, guest];

  await host.waitForFunction(() => !document.getElementById('symmetricSetupOverlay').classList.contains('hidden'), null, { timeout: 10000 });
  await host.evaluate(() => {
    const regler = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); };
    document.querySelector('.perso-terrain-choix[data-terrain="setup"]')?.click();
    regler('customIslandCountSelect', '0');
    regler('customGuardianCountSelect', '1');
    regler('customGuardianPlacementSelect', 'libre');
    const deck = document.getElementById('customDeckbuildingCheckbox');
    deck.checked = true;
    deck.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await host.waitForTimeout(800);
  await host.evaluate(() => document.getElementById('confirmSymmetricSetupBtn').click());
  await host.waitForTimeout(800);
  await host.evaluate(() => document.getElementById('confirmSymmetricSetupBtn').click());
  await host.waitForTimeout(1500);

  // Mise en place : chacun pose ses gardiens sur son village, à son rang.
  for (let essai = 0; essai < 40; essai++) {
    const p = await host.evaluate(() => window.ILYOS_TEST.plateau());
    if (!p.miseEnPlace) break;
    const page = pages[p.trait];
    const v = await page.evaluate(() => {
      const p = window.ILYOS_TEST.plateau();
      let s = window.ILYOS_BENCH.etatComplet();
      if (typeof s === 'string') s = JSON.parse(s);
      const pris = new Set(s.characters.map(g => `${g.r},${g.c}`));
      const eux = s.characters.filter(g => g.player !== p.trait);
      const terre = s.islands.flatMap(is => is.cells).filter(([r, c]) => !pris.has(`${r},${c}`));
      const colle = terre.filter(([r, c]) => eux.some(e => Math.abs(e.r - r) + Math.abs(e.c - c) === 1));
      for (const [r, c] of [...colle, ...terre, ...p.villages[p.trait]]) {
        const cell = document.querySelector(`#board .cell[data-r="${r}"][data-c="${c}"]`);
        if (cell && (cell.classList.contains('reachable') || cell.classList.contains('valid-target') || cell.classList.contains('placement-target') || cell.className.match(/place|cible|valid/))) return [r, c];
      }
      return colle[0] || terre[0];
    });
    await cliquerCase(page, v);
    await host.waitForTimeout(700);
  }

  // Choix de départ du deckbuilding : chacun, à son rang, prend la première carte libre.
  for (let essai = 0; essai < 60; essai++) {
    const c = await host.evaluate(() => window.ILYOS_ROTATION_PAQUET.choix());
    if (!c || c.fini) break;
    const qui = c.ordre[c.pris.length];
    const page = pages[qui];
    await page.evaluate(() => {
      const c = window.ILYOS_ROTATION_PAQUET.choix();
      if (!c || c.fini) return;
      const pris = new Set(c.pris.map(p => p.index));
      const i = c.cartes.findIndex((_, k) => !pris.has(k));
      window.ILYOS_ROTATION_PAQUET.prendre(i);
    });
    await host.waitForTimeout(800);
  }
  for (const page of pages) {
    await page.waitForFunction(() => window.ILYOS_TEST.plateau().phase === 'ACTION_SELECT' && (!window.ILYOS_ROTATION_PAQUET.choix() || window.ILYOS_ROTATION_PAQUET.choix().fini), null, { timeout: 20000 });
  }

  return { contexte, host, guest, pages, erreurs };
}

test('en ligne : les cartes à pouvoir restent synchronisées, même après une coupure', async ({ browser }, testInfo) => {
  test.setTimeout(420000);
  const { contexte, host, guest, pages, erreurs } = await demarrer(browser, testInfo, 'POU7');
  const joues = { 0: [], 1: [] };
  const CARTES = ['INSPIRATION', 'ANCRE', 'SOUFFLE', 'FILEE', 'ECHANGE', 'CHARGE', 'GRAPPIN', 'RAPPEL', 'OFFRANDE'];
  /* Tours 0-1 : en direct. Tour 2 : le joueur au trait perd le lien et joue
     ses cartes hors ligne. Tour 3 : c'est l'autre appareil qui est coupé. */
  for (let tour = 0; tour < 4; tour++) {
    const trait = await host.evaluate(() => window.ILYOS_TEST.joueurCourant().id);
    const page = pages[trait];
    const autre = pages[1 - trait];
    await page.waitForFunction(t => window.ILYOS_TEST.joueurCourant().id === t && window.ILYOS_TEST.plateau().phase === 'ACTION_SELECT', trait, { timeout: 60000 });
    const coupe = tour === 2 ? page : tour === 3 ? autre : null;
    if (coupe) await coupe.evaluate(() => { window.__fauxPeerCoupe = true; });
    const memeEtatDirect = (a, b, m) => (coupe ? 'coupé' : memeEtat(a, b, m));
    // Approche : des Filées vers le gardien adverse le plus proche, pour que
    // les cartes de contact (Échange, Charge, Grappin, Souffle) aient une cible.
    for (let pas = 0; pas < 6; pas++) {
      const fait = await page.evaluate(() => {
        const P = window.ILYOS_ROTATION_POUVOIRS;
        let s = window.ILYOS_BENCH.etatComplet();
        if (typeof s === 'string') s = JSON.parse(s);
        const eux = s.characters.filter(g => g.player !== s.currentPlayer && !g.creature);
        const dist = (r, c) => Math.min(...eux.map(e => Math.abs(e.r - r) + Math.abs(e.c - c)));
        const miens = s.characters.filter(g => g.player === s.currentPlayer && !g.creature);
        if (miens.some(g => dist(g.r, g.c) === 1)) return 'contact';
        let best = null;
        for (const g of miens) for (const [r, c] of P.cibles('FILEE', g.id) || []) {
          const d = dist(r, c);
          if (d < dist(g.r, g.c) && (!best || d < best.d)) best = { d, g, r, c };
        }
        if (!best) return 'bloque';
        window.ILYOS_ROTATION_PAQUET.donner('FILEE');
        return P.jouer({ action: 'FILEE', charId: best.g.id, r: best.r, c: best.c }) ? 'filee' : 'refus';
      });
      if (fait !== 'filee') { console.log('APPROCHE', tour, pas, fait); break; }
      console.log('ATTENTE', await memeEtatDirect(page, autre, `Filée d'approche du joueur ${trait}`));
    }
    for (const carte of CARTES) {
      const ok = await page.evaluate(carte => {
        const P = window.ILYOS_ROTATION_POUVOIRS;
        let s = window.ILYOS_BENCH.etatComplet();
        if (typeof s === 'string') s = JSON.parse(s);
        const moi = s.players[s.currentPlayer];
        window.ILYOS_ROTATION_PAQUET.donner(carte);
        if (carte === 'INSPIRATION') return P.jouer({ action: carte });
        if (carte === 'RAPPEL') {
          for (const c of moi.discard || []) if (P.jouer({ action: carte, choix: c.action })) return true;
          return false;
        }
        if (carte === 'OFFRANDE') {
          for (const c of moi.hand || []) if (!c.used && c.action !== 'OFFRANDE' && P.jouer({ action: carte, choix: c.action })) return true;
          return false;
        }
        const miens = s.characters.filter(g => g.player === s.currentPlayer && !g.creature);
        for (const g of miens) {
          if (carte === 'ANCRE' || carte === 'SOUFFLE') { if (P.jouer({ action: carte, charId: g.id, r: g.r, c: g.c })) return true; continue; }
          for (const [r, c] of P.cibles(carte, g.id) || []) if (P.jouer({ action: carte, charId: g.id, r, c })) return true;
        }
        return false;
      }, carte);
      if (!ok && tour === 0) console.log('REFUS', carte, JSON.stringify(await page.evaluate(c => { let s = window.ILYOS_BENCH.etatComplet(); if (typeof s === 'string') s = JSON.parse(s); return s.characters.filter(g => g.player === s.currentPlayer).map(g => [g.id, g.r, g.c, window.ILYOS_ROTATION_POUVOIRS.cibles(c, g.id)]); }, carte)));
      if (!ok) continue;
      joues[trait].push(carte);
      console.log('ATTENTE', carte, await memeEtatDirect(page, autre, `${carte} jouée par le joueur ${trait}`));
    }
    await page.evaluate(() => window.ILYOS_TEST.terminerTourHumain());
    if (coupe) {
      await host.waitForTimeout(20000);
      await coupe.evaluate(() => { window.__fauxPeerCoupe = false; window.dispatchEvent(new Event('online')); });
    }
    await autre.waitForFunction(t => window.ILYOS_TEST.joueurCourant().id === 1 - t, trait, { timeout: 60000 });
    console.log('ATTENTE fin de tour', tour, await memeEtat(host, guest, `fin du tour ${tour}${coupe ? ' (après coupure)' : ''}`, 120));
  }
  console.log('cartes jouées', JSON.stringify(joues));
  expect(erreurs).toEqual([]);
  await contexte.close();
});

test("en ligne : l'arbitre accepte les cartes du marché jouées au clic", async ({ browser }, testInfo) => {
  test.setTimeout(180000);
  const { contexte, host, guest, erreurs } = await demarrer(browser, testInfo, 'ARB7');
  await host.evaluate(() => window.ILYOS_TEST.terminerTourHumain());
  await guest.waitForFunction(() => window.ILYOS_TEST.joueurCourant().id === 1 && window.ILYOS_TEST.plateau().phase === 'ACTION_SELECT', null, { timeout: 20000 });
  await memeEtat(host, guest, "début du tour de l'invité");

  // Une bande d'île vide au milieu : gardien de l'invité en 2, de l'hôte en 7.
  const POSITION = `(() => {
    const cells = [2, 3, 4, 5, 6, 7, 8, 9].map(c => [5, c]);
    state.islands.push({ ...JSON.parse(JSON.stringify(state.islands[0])), id: 'essai-bande', cells });
    const g = state.characters.find(x => x.player === 1), e = state.characters.find(x => x.player === 0);
    g.r = 5; g.c = 2; e.r = 5; e.c = 7;
    state.characters = [g, e];
    [state.artifact, state.secondArtifact].filter(Boolean).forEach(a => { a.active = false; a.carrierId = null; });
    const j = state.players[1];
    j.reserveCards = [];
    j.hand = ['MOVE', 'BOND', 'CHARGE', 'GRAPPIN', 'ECHANGE', 'BELIER'].map((action, i) => ({ id: 'essai-' + i, action, used: false, ...(PAQUET_CARTES[action]?.valeur ? { restant: PAQUET_CARTES[action].valeur } : {}) }));
    state.islandPlacedThisTurn = true;
    state.journalCoups = [];
    renderAll();
    if (onlineRole === 'host') reglesArbitreReference(serializeOnlineState(), localPlayerIndex);
    return g.id;
  })()`;
  const id = await host.evaluate(code => window.__interne(code), POSITION);
  await guest.evaluate(code => window.__interne(code), POSITION);
  const avant = await host.evaluate(() => window.ILYOS_REGLES.arbitre());

  const ou = () => guest.evaluate(id => window.__interne(`(() => { const g = characterById(${JSON.stringify(id)}); return g.c; })()`), id);
  const jouerAuClic = async (carte, type, ...cases) => {
    await guest.evaluate(([carte, type]) => window.__interne(`paquetJouerCarte('${carte}', '${type}')`), [carte, type]);
    for (const c of cases) { await cliquerCase(guest, [5, c]); await guest.waitForTimeout(300); }
    await guest.waitForTimeout(1500);
    await memeEtat(guest, host, `${carte} jouée au clic`);
  };
  // Le pas simple garde le Bond en main ; le Bond saute ensuite une case.
  await jouerAuClic('MOVE', 'MOVE', 2, 3);
  expect(await ou()).toBe(3);
  await jouerAuClic('BOND', 'MOVE', 3, 5);
  expect(await ou()).toBe(5);
  for (const [action, c, arrivee] of [['CHARGE', 7, 6], ['GRAPPIN', 8, 6], ['ECHANGE', 7, 7]]) {
    expect(await guest.evaluate(a => window.ILYOS_ROTATION_POUVOIRS.jouer(a), { action, charId: id, r: 5, c }), action).toBe(true);
    expect(await ou(), action).toBe(arrivee);
    await memeEtat(guest, host, action);
  }
  await jouerAuClic('BELIER', 'PUSH');
  // Poussée depuis le dock : on clique la case où la cible arrive.
  await jouerAuClic('PUSH', 'PUSH', 5);
  const journal = await guest.evaluate(() => window.ILYOS_REGLES.journal().map(c => c.type));
  expect(journal).toEqual(['MOVE', 'MOVE', 'POUVOIR', 'POUVOIR', 'POUVOIR', 'RESERVE', 'PUSH']);

  await guest.evaluate(() => window.ILYOS_TEST.terminerTourHumain());
  await host.waitForFunction(() => window.ILYOS_TEST.joueurCourant().id === 0, null, { timeout: 20000 });
  const apres = await host.evaluate(() => window.ILYOS_REGLES.arbitre());
  expect(apres.verifications).toBeGreaterThan(avant.verifications);
  expect(apres.desaccords - avant.desaccords, JSON.stringify(apres.dernier)).toBe(0);
  expect(erreurs).toEqual([]);
  await contexte.close();
});
