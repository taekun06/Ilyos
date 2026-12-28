/* Mesure de fluidité et de chauffe sur un TÉLÉPHONE SIMULÉ.

     node scripts/mesure-telephone.js [url] [secondes par phase] [phases]

   url : par défaut http://localhost:8123/ (npm start). Ce serveur ne
   compresse pas : pour un chargement réaliste, mesurer https://taekun.fr/ ou
   un serveur qui envoie le gzip comme GitHub Pages. phases : liste séparée par des
   virgules parmi chargement,menu,partie,cpu,vue2d,puzzle,aventure,tableos
   (toutes par défaut).

   Simulation : Pixel 5 (393×851, densité 2,75, tactile), processeur ralenti
   ×4 (CDP Emulation.setCPUThrottlingRate), carte graphique logicielle
   SwiftShader (le dessin 3D coûte donc du PROCESSEUR, comme sur une puce
   faible). Variables : RALENTI=4, RESEAU=9,150 (Mbit/s, latence ms) pour la
   phase de chargement, CHROMIUM=/chemin/vers/chrome.

   Les chiffres d'une machine simulée se comparent entre eux (avant/après),
   pas avec un vrai téléphone. Ne modifie rien ; écrit un résumé JSON sur la
   sortie standard (dernière ligne). */

function chargerPlaywright() {
  for (const nom of ['playwright', 'playwright-core', '@playwright/test']) {
    try { const m = require(nom); return { chromium: m.chromium, devices: m.devices }; } catch (_) { /* suivant */ }
  }
  throw new Error('Playwright introuvable : lancer « npm install » dans le dépôt.');
}

const URL_JEU = process.argv[2] || 'http://localhost:8123/';
const PHASE_MS = (Number(process.argv[3]) || 20) * 1000;
const PHASES = (process.argv[4] || 'chargement,menu,partie,cpu,vue2d,puzzle,aventure,tableos').split(',');
const RALENTI = Number(process.env.RALENTI || 4);
const [RESEAU_MBPS, RESEAU_RTT] = (process.env.RESEAU || '9,150').split(',').map(Number);
const PAS_MS = 5000;

function sondePage() {
  const M = window.__MESURE = { dessinsTotal: 0, images: 0, pire: 0, derniere: 0, longues: 0, longuesMs: 0, liens: 0 };
  try {
    new PerformanceObserver(l => { for (const e of l.getEntries()) { M.longues++; M.longuesMs += e.duration; } })
      .observe({ type: 'longtask', buffered: true });
  } catch (_) { /* non supporté */ }
  const boucle = t => {
    if (M.derniere) M.pire = Math.max(M.pire, t - M.derniere);
    M.derniere = t; M.images++;
    requestAnimationFrame(boucle);
  };
  requestAnimationFrame(boucle);
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!C) continue;
    const lien = C.prototype.linkProgram;
    C.prototype.linkProgram = function (p) { M.liens++; return lien.call(this, p); };
    for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const o = C.prototype[f];
      if (o) C.prototype[f] = function (...a) { M.dessinsTotal++; return o.apply(this, a); };
    }
  }
}

function lireEtLever() {
  const M = window.__MESURE;
  const perf = window.ILYOS_PERF;
  if (perf && !perf.__mesure) {
    const original = perf.recordFrame.bind(perf);
    perf.recordFrame = (...a) => { M.rendus = (M.rendus || 0) + 1; return original(...a); };
    perf.__mesure = true;
  }
  const r = window.kaykit3D && window.kaykit3D.renderer;
  const docs = [document, ...[...document.querySelectorAll('iframe')].map(f => { try { return f.contentDocument; } catch (_) { return null; } })];
  const s = {
    images: M.images, rendus: M.rendus || 0, pire: Math.round(M.pire), longuesMs: Math.round(M.longuesMs), liens: M.liens,
    dessins: M.rendus ? Math.round(M.dessinsTotal / M.rendus) : 0,
    animationsCss: docs.reduce((n, d) => n + (d && d.getAnimations ? d.getAnimations().filter(a => a.playState === 'running').length : 0), 0),
    pixels: r ? r.domElement.width * r.domElement.height : null,
    tasMo: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null
  };
  M.images = 0; M.rendus = 0; M.dessinsTotal = 0; M.pire = 0; M.longues = 0; M.longuesMs = 0; M.liens = 0;
  return s;
}

async function tempsProcessus(cdpNav) {
  const { processInfo } = await cdpNav.send('SystemInfo.getProcessInfo');
  const parType = {};
  for (const p of processInfo) parType[p.type] = (parType[p.type] || 0) + p.cpuTime;
  return parType;
}

async function mesurer(nom, page, cdpNav) {
  await page.evaluate(lireEtLever);
  let avant = await tempsProcessus(cdpNav);
  const ech = [];
  for (let t = 0; t < PHASE_MS; t += PAS_MS) {
    await page.waitForTimeout(PAS_MS);
    const e = await page.evaluate(lireEtLever);
    const apres = await tempsProcessus(cdpNav);
    e.cpuPage = Math.round(100 * ((apres.renderer || 0) - (avant.renderer || 0)) / (PAS_MS / 1000));
    e.cpuGraphique = Math.round(100 * ((apres.GPU || 0) - (avant.GPU || 0)) / (PAS_MS / 1000));
    avant = apres;
    ech.push(e);
  }
  const moy = k => Math.round(ech.reduce((a, e) => a + (e[k] || 0), 0) / ech.length);
  const r = {
    phase: nom, ips: Math.round(moy('images') / (PAS_MS / 1000)), dessineesParS: Math.round(moy('rendus') / (PAS_MS / 1000)),
    pire: Math.max(...ech.map(e => e.pire)), cpuPage: moy('cpuPage'), cpuGraphique: moy('cpuGraphique'),
    longuesMsParS: Math.round(moy('longuesMs') / (PAS_MS / 1000)), dessins: moy('dessins'), animationsCss: moy('animationsCss'),
    pixels: ech[ech.length - 1].pixels, tasMo: ech[ech.length - 1].tasMo
  };
  console.log(`${nom.padEnd(10)} ${String(r.ips).padStart(3)} i/s (dessinées ${r.dessineesParS}) · CPU page ${r.cpuPage} % · graphique ${r.cpuGraphique} % · pire ${r.pire} ms · longues ${r.longuesMsParS} ms/s · dessins ${r.dessins} · anim CSS ${r.animationsCss} · ${r.pixels} px`);
  return r;
}

async function nouvellePage(navigateur, devices, reseau) {
  const contexte = await navigateur.newContext({ ...devices['Pixel 5'] });
  const page = await contexte.newPage();
  await page.addInitScript(sondePage);
  const cdp = await contexte.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: RALENTI });
  if (reseau) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: RESEAU_RTT, downloadThroughput: RESEAU_MBPS * 125000, uploadThroughput: 750000 });
  }
  return { contexte, page, cdp };
}

async function pret(page) {
  await page.goto(URL_JEU, { timeout: 180000 });
  await page.waitForFunction(() => typeof window.ILYOS_TEST?.playAIvsAI === 'function' && !!window.kaykit3D, null, { timeout: 180000 });
  await page.waitForTimeout(3000);
}

async function chargement(navigateur, devices) {
  const { contexte, page, cdp } = await nouvellePage(navigateur, devices, true);
  const fin = [];
  const debut = new Map();
  cdp.on('Network.requestWillBeSent', e => debut.set(e.requestId, e.request.url));
  cdp.on('Network.loadingFinished', e => fin.push({ url: debut.get(e.requestId), octets: e.encodedDataLength, t: Date.now() }));
  const t0 = Date.now();
  await page.goto(URL_JEU, { timeout: 180000, waitUntil: 'commit' });
  const menu = page.frameLocator('iframe[src*="menu/frame.html"]');
  await menu.locator('[data-mode="solo"]').first().waitFor({ state: 'attached', timeout: 180000 });
  // Le menu est « montré » quand le logo et les boutons sont peints : on
  // attend que la police et l'image de fond de l'accueil soient prêtes.
  await page.waitForFunction(() => {
    const f = document.querySelector('iframe[src*="menu/frame.html"]');
    const d = f && f.contentDocument;
    return d && d.readyState === 'complete';
  }, null, { timeout: 180000, polling: 100 });
  const tMenu = Date.now() - t0;
  await page.waitForFunction(() => document.readyState === 'complete', null, { timeout: 180000, polling: 100 });
  const tPage = Date.now() - t0;
  await page.waitForFunction(() => typeof window.ILYOS_TEST?.playAIvsAI === 'function', null, { timeout: 180000 });
  await page.waitForTimeout(15000);
  const total = fin.reduce((a, r) => a + r.octets, 0);
  const avantMenu = fin.filter(r => r.t - t0 <= tMenu).reduce((a, r) => a + r.octets, 0);
  const lt = await page.evaluate(() => Math.round(window.__MESURE.longuesMs));
  const r = { phase: 'chargement', menuPretMs: tMenu, pageChargeeMs: tPage, requetes: fin.length, moTotal: +(total / 1048576).toFixed(2), moAvantMenu: +(avantMenu / 1048576).toFixed(2), longuesMs: lt };
  console.log(`chargement menu prêt ${tMenu} ms · page chargée ${tPage} ms · ${r.requetes} requêtes · ${r.moTotal} Mo (dont ${r.moAvantMenu} avant le menu) · tâches longues ${lt} ms`);
  await contexte.close();
  return r;
}

(async () => {
  const { chromium, devices } = chargerPlaywright();
  const navigateur = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const cdpNav = await navigateur.newBrowserCDPSession();
  const resultats = [];
  const phase = async (nom, preparer) => {
    if (!PHASES.includes(nom)) return;
    const { contexte, page } = await nouvellePage(navigateur, devices, false);
    try {
      await pret(page);
      if (preparer) await preparer(page);
      resultats.push(await mesurer(nom, page, cdpNav));
    } catch (e) { console.log(`${nom} : échec ${e.message.split('\n')[0]}`); }
    await contexte.close();
  };
  if (PHASES.includes('chargement')) resultats.push(await chargement(navigateur, devices));
  await phase('menu', null);
  const solo = async page => {
    const menu = page.frameLocator('iframe[src*="menu/frame.html"]');
    await menu.locator('[data-mode="solo"]').first().dispatchEvent('click');
    await page.waitForTimeout(1500);
    await menu.locator('text=AFFRONTER LE CPU').first().click();
    await page.waitForSelector('#gameScreen:not(.hidden)', { timeout: 60000 });
    await page.waitForTimeout(12000);
  };
  await phase('partie', solo);
  await phase('cpu', async page => {
    await page.evaluate(() => window.ILYOS_TEST.playAIvsAI({ difficulty: 'easy', maxTurns: 80 }));
    await page.waitForTimeout(8000);
  });
  await phase('vue2d', async page => { await solo(page); await page.evaluate(() => window.ILYOS_PLATEAU_2D.activer(true)); await page.waitForTimeout(3000); });
  await phase('puzzle', async page => { await page.evaluate(() => window.ILYOS_PUZZLE.start(0)); await page.waitForTimeout(10000); });
  await phase('aventure', async page => { await page.evaluate(() => window.ILYOS_AVENTURE.lancer('hero0')); await page.waitForTimeout(15000); });
  await phase('tableos', async page => { await page.evaluate(() => window.ILYOS_TABLE_OS.lancer(1)); await page.waitForTimeout(15000); });
  await navigateur.close();
  console.log(JSON.stringify({ url: URL_JEU, ralenti: RALENTI, phaseS: PHASE_MS / 1000, resultats }));
})().catch(e => { console.error(e); process.exit(1); });
