#!/usr/bin/env node
/* BANC EN LIGNE — parties entières entre appareils simulés.

   node scripts/banc-en-ligne/lancer.js [scénario…|tous|salons]

   Chaque scénario (scenarios.js) fait jouer deux appareils l'un contre
   l'autre (le CPU joue pour chaque joueur local), sur un faux réseau :
   latence, coupures muettes, coups joués hors ligne, rechargements, serveur
   de rendez-vous qui garde l'ancien salon. « salons » joue deux salons en
   parallèle et envoie un intrus dans l'un d'eux (4 navigateurs). Le banc
   juge un résultat : les deux écrans finissent sur le même plateau, sans
   blocage ni page en erreur.

   Le serveur de développement est lancé sur ILYOS_BANC_PORT (8131).
   ILYOS_CHROMIUM : chemin d'un Chromium à utiliser. CAPT=dossier : captures
   finales. Long (1 à 8 min par scénario) : à lancer sur demande, pas en CI. */
const { spawn } = require('child_process');
const path = require('path');
const H = require('./appareils');
const { partie } = require('./partie');
const SCENARIOS = require('./scenarios');

async function salons(browser) {
  const relay = new H.Relay();
  const journalIntrus = [];
  const intrus = { type: 'intrus', qui: 'hote', tour: 3, faire: async () => {
    const app = await H.appareil(browser, relay, 'intrus', journalIntrus);
    await H.lancer(app.page, 'guest', 'SALA', {});
    await H.sleep(20000);
    const statut = await app.page.evaluate(() => (document.getElementById('onlineSetupStatus') || {}).textContent);
    journalIntrus.push('intrus : ' + statut);
    await app.ctx.close();
  } };
  const res = await Promise.all([
    partie({ relayPartage: relay, nom: 'salonA', code: 'SALA', opts: { board: 'classic' }, maxTours: 10, diff: 'expert', browser, incidents: [intrus] }),
    partie({ relayPartage: relay, nom: 'salonB', code: 'SALB', opts: { board: 'symmetric' }, maxTours: 10, diff: 'expert', browser })
  ]);
  const complet = journalIntrus.some(l => /complet/.test(l));
  res.push({ nom: 'intrus', resultat: complet ? 'refus-ok' : 'REFUS-MUET', journal: journalIntrus, secondes: 0 });
  return res;
}

(async () => {
  const demandes = process.argv.slice(2);
  const noms = !demandes.length || demandes.includes('tous') ? [...Object.keys(SCENARIOS), 'salons'] : demandes;
  const serveur = spawn(process.execPath, [path.join(__dirname, '..', 'dev-server.js'), String(H.PORT)], { stdio: 'ignore' });
  await H.sleep(800);
  const browser = await H.chromium.launch({ executablePath: process.env.ILYOS_CHROMIUM || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const bilan = [];
  try {
    for (const nom of noms) {
      const res = nom === 'salons' ? await salons(browser) : [await partie({ nom, browser, ...SCENARIOS[nom] })];
      for (const r of res) {
        const ok = /ok$/.test(r.resultat);
        bilan.push({ nom: r.nom, ok });
        const arb = (r.fin?.arbitre ? `, arbitre ${r.fin.arbitre.accords}/${r.fin.arbitre.verifications} accords` : '') + (r.fin?.regles?.rot ? `, but ${r.fin.regles.rot}` : '');
        console.log(`${ok ? '✓' : '✗'} ${r.nom} : ${r.resultat} (${r.tours ?? '-'} tours, ${r.secondes} s${arb})`);
        if (!ok) console.log(r.journal.filter(l => !/fermé/.test(l)).slice(-12).map(l => '    ' + l.slice(0, 400)).join('\n'));
      }
    }
  } finally {
    await browser.close();
    serveur.kill();
  }
  const echecs = bilan.filter(b => !b.ok);
  console.log(`\n${bilan.length - echecs.length}/${bilan.length} scénarios réussis.`);
  process.exit(echecs.length ? 1 : 0);
})();
