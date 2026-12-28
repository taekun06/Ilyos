/* Banc en ligne : un appareil = un contexte Playwright (son propre
   localStorage), relié aux autres par le relais Node (relay.js). Le bundle
   reçoit, au chargement, un petit crochet (hook.js) qui expose l'état et
   fait jouer le CPU pour le joueur local : c'est le seul accès aux
   fonctions internes, et il ne sert qu'au banc. */
const { chromium } = require('@playwright/test');
const fs = require('fs');
const { Relay } = require('./relay');
const PORT = Number(process.env.ILYOS_BANC_PORT) || 8131, BASE = `http://127.0.0.1:${PORT}/`;
const HOOK = fs.readFileSync(__dirname + '/hook.js', 'utf8');
const CLIENT = fs.readFileSync(__dirname + '/client-peer.js', 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function appareil(browser, relay, nom, journal) {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 700 } });
  await ctx.exposeBinding('__relay', ({ page }, m) => relay.handle(page, m));
  await ctx.addInitScript(CLIENT);
  await ctx.route(/js\/game\.js/, async route => {
    const r = await route.fetch(); let t = await r.text();
    const marque = '      window.ILYOS_TEST = {';
    if (!t.includes(marque)) throw new Error('marque absente');
    t = t.replace(marque, HOOK + '\n' + marque);
    route.fulfill({ response: r, body: t, headers: { ...r.headers(), 'content-type': 'text/javascript' } });
  });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Debugger.enable');
  cdp.on('Debugger.paused', ev => {
    journal.push(`[${nom}] PILE GELÉE :\n` + ev.callFrames.slice(0, 25).map(f => `  ${f.functionName || '(anon)'} ${f.url.split('/').pop()}:${f.location.lineNumber + 1}`).join('\n'));
    cdp.send('Debugger.resume').catch(() => {});
  });
  page.__cdp = cdp;
  page.on('crash', () => journal.push('['+nom+'] CRASH de la page'));
  page.on('close', () => journal.push('['+nom+'] page fermée'));
  ctx.on('close', () => journal.push('['+nom+'] contexte fermé'));
  page.on('pageerror', e => journal.push(`[${nom}] pageerror ${e.message}`));
  page.on('console', m => { const t = m.text(); if (m.type() === 'error' || /loup|œuf|oeuf|creature/i.test(t) || /refusé|État en ligne|draft:|désaccord/i.test(t)) journal.push(`[${nom}] ${m.type()} ${t.slice(0, 300)}`); });
  page.on('framenavigated', f => { if (f === page.mainFrame()) relay.oublierPage(page, 800); });
  await page.goto(BASE);
  await page.waitForFunction(() => !!window.ILYOS_TEST && !!window.__IL, null, { timeout: 60000 });
  await page.evaluate(() => window.ILYOS_BENCH?.vitesse?.(0.05));
  return { ctx, page, nom };
}

async function lancer(page, role, code, opts = {}) {
  await page.evaluate(({ role, code, opts }) => {
    const choix = document.getElementById('playerCount');
    choix.value = 'online'; choix.dispatchEvent(new Event('change', { bubbles: true }));
    document.getElementById('onlineRoleSelect').value = role;
    document.getElementById('onlineRoleSelect').dispatchEvent(new Event('change', { bubbles: true }));
    document.getElementById('onlineRoomInput').value = code;
    const nom = document.querySelector('.player-name'); if (nom) nom.value = role === 'host' ? 'HOTE' : 'INVITE';
    if (role === 'host') {
      const set = (id, v) => { const e = document.getElementById(id); if (e) { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); } };
      if (opts.board) set('startingBoardSelect', opts.board);
      if (opts.size) set('boardSizeSelect', opts.size);
      if (opts.timer) set('turnTimerSelect', String(opts.timer));
      // But du mode Rotation (Pèlerin, Moisson…) demandé par l'hôte.
      if (opts.rotation) window.ILYOS_ROTATION.demander(opts.rotation);
    }
    document.getElementById('startBtn').click();
  }, { role, code, opts });
}

async function reprendre(page) {
  await page.evaluate(() => {
    const choix = document.getElementById('playerCount');
    choix.value = 'online'; choix.dispatchEvent(new Event('change', { bubbles: true }));
    document.getElementById('resumeOnlineBtn').click();
  });
}

// Réglages de l'écran de mise en place (hôte) avant confirmation.
async function configurerSetup(page, setup = {}) {
  await page.evaluate(setup => {
    for (const [id, v] of Object.entries(setup)) {
      // Toutes les formes d'îles à l'essai (#customFormesEnPlus).
      if (id === 'formesEnPlus') {
        document.querySelectorAll('#customFormesEnPlus input[data-forme]').forEach(c => { c.checked = !!v; c.dispatchEvent(new Event('change', { bubbles: true })); });
        continue;
      }
      const e = document.getElementById(id); if (!e) { console.error('champ absent ' + id); continue; }
      if (e.type === 'checkbox') e.checked = !!v; else e.value = String(v);
      e.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }, setup);
}

// Un pas du robot sur une page : joue si c'est à lui.
async function pas(app, o) {
  const garde = setTimeout(() => app.page.__cdp.send('Debugger.pause').catch(() => {}), 20000);
  return app.page.evaluate(async ({ o }) => {
    const IL = window.__IL; if (!IL) return { etat: 'chargement' }; const s = IL.state;
    if (!s || !s.onlineMode) return { etat: 'menu' };
    if (s.winner !== null && s.winner !== undefined) return { etat: 'fin', w: s.winner };
    if (o.stop) return { etat: window.__occupe ? 'occupe' : 'stop' };
    if (window.__occupe) return { etat: 'occupe', depuis: Math.round((Date.now() - window.__occupeDepuis) / 1000) };
    if (!IL.connecte() && !o.jouerHorsLigne && !window.__horsLigne) return { etat: 'deconnecte' };
    if (s.setupSelectionPending) {
      if (IL.role() === 'host' && o.confirmer) { IL.confirmer(); return { etat: 'setup-confirme' }; }
      return { etat: 'setup' };
    }
    if (s.draft) {
      const pick = IL.draftPick();
      if (pick && pick.player === IL.local()) { IL.jouerDraft(); return { etat: 'draft-pose' }; }
      return { etat: 'draft-attente' };
    }
    const trait = IL.choix();
    if (trait !== null && trait !== undefined) {
      if (trait === IL.local()) { const r = IL.prendreChoix(); return { etat: 'choix-pris', r }; }
      return { etat: 'choix-attente' };
    }
    if (s.currentPlayer !== IL.local()) return { etat: 'attente' };
    if (s.turnTransitioning) return { etat: 'transition' };
    const cle = s.turn + ':' + s.currentPlayer + ':' + (s.round||0);
    if (window.__dernier === cle && Date.now() - window.__dernierT < 30000) return { etat: 'fin-tour-attendue' };
    window.__dernier = cle; window.__dernierT = Date.now();
    window.__occupe = true;
    const avant = s.turn;
    window.__occupeDepuis = Date.now();
    IL.jouer(o.diff || 'normal').catch(e => console.error('jouer ' + e.message)).finally(() => { window.__occupe = false; });
    return { etat: 'joue', tour: avant };
  }, { o }).catch(e => ({ etat: 'erreur', e: e.message.slice(0, 200) })).finally(() => clearTimeout(garde));
}

const sig = app => app.page.evaluate(() => window.__IL?.signature()).catch(() => null);
const info = app => app.page.evaluate(() => { const s = window.__IL && window.__IL.state; return s ? { cp: s.currentPlayer, turn: s.turn, w: s.winner, sc: s.players.map(p => p.score), co: window.__IL.connecte(), rev: window.__IL.revision(), phase: s.phase, draft: s.draft && s.draft.index, sp: s.setupSelectionPending } : null; }).catch(e => ({ err: e.message.slice(0, 100) }));

module.exports = { appareil, lancer, reprendre, configurerSetup, pas, sig, info, sleep, Relay, chromium, BASE, PORT };
