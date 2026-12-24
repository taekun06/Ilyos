/* MODE ROTATION DANS LE WORKER — même plan que dans la page.

     npm start                      (serveur 8123, dans un autre terminal)
     node scripts/verif-moteur-rotation.js

   Le Worker reçoit l'état complet (marché, œufs, créatures, objectifs) : s'il
   lui manquait une partie du mode, il choisirait un autre plan. Positions
   relevées en deckbuilding + créatures, sans limite de temps et à graine fixe. */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const { etats } = JSON.parse(fs.readFileSync(
  path.join(__dirname, '../tests/positions-rotation/creatures-worker.json'), 'utf8'));

(async () => {
  const navigateur = await chromium.launch({ headless: true });
  try {
    const page = await navigateur.newPage();
    await page.goto(process.env.ILYOS_BENCH_URL || 'http://localhost:8123/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.ILYOS_MOTEUR && window.ILYOS_TEST && window.ILYOS_AUTOPSIE);
    // Une partie à deux humains : le moteur est chargé et aucun CPU ne réfléchit
    // en même temps que la comparaison.
    await page.evaluate(() => ILYOS_API.launchConfiguredGame({ opponent: '2', board: 'classic' }));
    await page.waitForFunction(() => !!ILYOS_TEST.joueurCourant());
    assert.equal(await page.evaluate(() => ILYOS_TEST.joueurs().some(j => j.ia)), false, 'aucun CPU attendu');
    await page.evaluate(() => ILYOS_AUTOPSIE.activer(false));
    for (const [i, etatJson] of etats.entries()) {
      const r = await page.evaluate(etatJson =>
        ILYOS_MOTEUR.comparer({ etatJson, poids: { securiteFacteur: 20, graine: 1 } }), etatJson);
      assert.ok(r.chiffresOuvrier, `position ${i + 1} : le Worker n'a pas répondu (${r.repli || 'indisponible'})`);
      assert.ok(r.identiques, `position ${i + 1} : plans différents entre la page et le Worker`);
      console.log(`Position ${i + 1} : plan identique (page ${r.msPage} ms, Worker ${r.msOuvrier} ms)`);
    }
  } finally { await navigateur.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
