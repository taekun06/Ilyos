// Fait jouer une partie entre deux appareils, avec incidents éventuels.
const H = require('./appareils');
async function partie({ relayPartage, nom, code, opts = {}, setup = null, incidents = [], maxTours = 60, maxMs = 8 * 60000, diff = 'easy', browser, relayOpts }) {
  const journal = [];
  const relay = relayPartage || new H.Relay(relayOpts);
  const hote = await H.appareil(browser, relay, 'hote', journal);
  const invite = await H.appareil(browser, relay, 'invite', journal);
  await H.lancer(hote.page, 'host', code, opts);
  await H.sleep(600);
  await H.lancer(invite.page, 'guest', code, opts);
  const t0 = Date.now(); let dernierProgres = Date.now(), derniereSig = '', tours = 0;
  let setupFait = false; const faits = new Set(); let resultat = 'timeout';
  const o = { diff, confirmer: false };
  while (Date.now() - t0 < maxMs) {
    const ih = await H.info(hote), ii = await H.info(invite);
    if (ih && ih.sp && !setupFait) { await H.sleep(800); if (setup) await H.configurerSetup(hote.page, setup); o.confirmer = true; setupFait = true; }
    // incidents planifiés au tour n
    for (const inc of incidents) {
      if (faits.has(inc)) continue;
      if (ih && ih.turn >= inc.tour && !ih.sp && ih.draft === null) {
        faits.add(inc); journal.push(`>> incident ${inc.type} ${inc.qui} au tour ${ih.turn}`);
        const app = inc.qui === 'hote' ? hote : invite;
        inc.faire({ app, relay, hote, invite, H, journal, o }).catch(e => journal.push('incident en échec ' + e.message));
      }
    }
    const [rh, ri] = await Promise.all([H.pas(hote, o), H.pas(invite, o)]);
    if (rh.etat === 'joue' || ri.etat === 'joue') tours++;
    if ((rh.etat === 'erreur' && /closed/.test(rh.e)) || (ri.etat === 'erreur' && /closed/.test(ri.e))) { journal.push(`erreur pas ${JSON.stringify(rh)} ${JSON.stringify(ri)}`, 'avant: ' + JSON.stringify(globalThis.__dernierInfo)); resultat = 'ERREUR'; break; }
    globalThis.__dernierInfo = { ih, ii, rh, ri, t: Math.round((Date.now() - t0) / 1000) };
    const sh = await H.sig(hote), si = await H.sig(invite);
    const s = (sh || '') + (si || '');
    if (s !== derniereSig) { derniereSig = s; dernierProgres = Date.now(); }
    if (rh.etat === 'fin' && ri.etat === 'fin') {
      await H.sleep(1500);
      const a = await H.sig(hote), b = await H.sig(invite);
      resultat = a === b ? 'fin-ok' : 'fin-DESYNC'; if (a !== b) journal.push('SIG hote ' + a, 'SIG invite ' + b);
      break;
    }
    if (tours >= maxTours) {
      o.stop = true;
      for (let k = 0; k < 120; k++) { const [a, b] = await Promise.all([H.pas(hote, o), H.pas(invite, o)]); if (a.etat !== 'occupe' && b.etat !== 'occupe') break; await H.sleep(500); }
      await H.sleep(3000);
      const a = await H.sig(hote), b = await H.sig(invite);
      resultat = a === b ? 'tours-ok' : 'tours-DESYNC'; if (a !== b) journal.push('SIG hote ' + a, 'SIG invite ' + b);
      break;
    }
    if (Date.now() - dernierProgres > 45000 || journal.some(l => l.includes('PILE GELÉE'))) {
      resultat = 'BLOQUE'; journal.push('info hote ' + JSON.stringify(await H.info(hote)), 'info invite ' + JSON.stringify(await H.info(invite)), `pas ${JSON.stringify(rh)} ${JSON.stringify(ri)}`);
      journal.push('SIG hote ' + sh, 'SIG invite ' + si);
      break;
    }
    await H.sleep(250);
  }
  const regles = await hote.page.evaluate(() => { const s = window.__IL.state; return s && { rules: s.rules, rot: s.rotation && s.rotation.but, murs: (s.murs||[]).length }; }).catch(()=>null);
  const arbitre = await hote.page.evaluate(() => window.ILYOS_REGLES?.arbitre?.()).catch(() => null);
  const fin = { regles, arbitre, hote: await H.info(hote), invite: await H.info(invite) };
  if (process.env.CAPT) { await hote.page.screenshot({ path: `${process.env.CAPT}/${nom}-hote.png` }).catch(() => {}); await invite.page.screenshot({ path: `${process.env.CAPT}/${nom}-invite.png` }).catch(() => {}); }
  await hote.ctx.close().catch(() => {}); await invite.ctx.close().catch(() => {});
  return { nom, resultat, tours, secondes: Math.round((Date.now() - t0) / 1000), fin, journal };
}
module.exports = { partie };
