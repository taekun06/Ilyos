/* Banc de l'Aventure : de VRAIS duels (tours, annonces et CPU de la partie),
   le voyageur tenu par le CPU Expert (ou le niveau donné), le rival à son niveau réel.
   Serveur `npm start` requis.

     node scripts/banc-aventure-reel.js <départ> [héros 0-3] [duels] [secondes] [rival] [voyageur]

   Départs : levant | levant-raccourci (région I, seul), levant-troupe |
   levant-troupe-raccourci (avec le premier voyageur) ; nord | centre | sud
   (région II, troupe de trois ou quatre) ; moulins |
   moulins-est (région III, troupe de cinq) ; vents | vents-nord (région IV, troupe
   de six ; `+` au bout du nom : le vent de l'arène retourné vers la Porte). Les dessins 3D sont coupés. Un duel
   interrompu par la limite de temps n'est pas compté ; « nul » = 40 tours.
   Sert à comparer héros et routes, pas à prédire un humain. */
const { chromium } = require('playwright');
const [, , depart = 'levant', heros = '0', duels = '10', secondes = '100', niveau, voyageur = 'expert'] = process.argv;
const levant = depart.startsWith('levant');
const rival = niveau || (levant ? 'normal' : 'hard');

(async () => {
  const fin = Date.now() + secondes * 1000;
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 320, height: 200 } })).newPage();
  p.on('pageerror', e => console.log('ERREUR', e.message));
  await p.addInitScript(() => {
    for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
      if (!C) continue;
      for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) if (C.prototype[f]) C.prototype[f] = () => {};
    }
  });
  await p.goto('http://127.0.0.1:8123/?aventure' + (levant ? '' : depart.startsWith('moulins') ? '=moulins' : depart.startsWith('vents') ? '=vents' : '=brisants'));
  await p.click(`#avVoile .av-heros button >> nth=${heros}`, { timeout: 60000 });
  await p.waitForFunction(() => window.ILYOS_AVENTURE?.etat()?.heros, null, { timeout: 60000 });
  const A = (f, ...a) => p.evaluate(([f, a]) => ILYOS_AVENTURE[f](...a), [f, a]);
  const etat = () => p.evaluate(() => ILYOS_AVENTURE.etat());
  const libre = async () => { await p.waitForTimeout(150); await p.waitForFunction(() => !ILYOS_AVENTURE.etat().occupe, null, { timeout: 40000 }); await p.waitForTimeout(40); await p.waitForFunction(() => !ILYOS_AVENTURE.etat().occupe, null, { timeout: 40000 }); };
  const clic = async (r, c) => { await A('clic', r, c); await libre(); };
  const poser = async (i, cases) => {
    const cle = x => x.map(String).sort().join('|');
    const r0 = Math.min(...cases.map(x => x[0])), c0 = Math.min(...cases.map(x => x[1]));
    for (let k = 0; k < 4; k++) {
      await A('sac', i);
      const f = (await etat()).sac[i].forme;
      if (cle(f.map(([r, c]) => [r + r0, c + c0])) !== cle(cases)) continue;
      await A('poser', r0 + f[0][0], c0 + f[0][1]);
      await libre();
      if ((await etat()).sac[i].pose) return;
      break;
    }
    throw new Error(`pose refusée : île ${i}`);
  };
  await p.evaluate(() => ILYOS_BENCH.vitesse(.1));

  let entree;
  if (levant) {
    await clic(17, 15);
    if (depart.includes('troupe')) {
      await poser(0, [[17, 14], [16, 14], [16, 13]]); await clic(16, 12); await A('recruter', 0);
      await clic(17, 15); await clic(18, 16); await A('sac', 0);
    }
    if (depart.endsWith('raccourci')) {
      await clic(14, 17); await poser(0, [[13, 17], [13, 18], [12, 18]]); await clic(12, 20);
      await clic(14, 17); await clic(15, 17); await A('sac', 0);
    }
    await clic(14, 16); await clic(12, 16);
    if (depart.endsWith('raccourci')) {
      await clic(10, 15); await poser(0, [[9, 14], [9, 15], [10, 14]]); await poser(1, [[8, 14], [7, 14], [6, 14]]);
      entree = [5, 14];
    } else {
      await clic(8, 17); await poser(0, [[7, 17], [6, 17], [6, 18]]);
      entree = [5, 17];
    }
  } else if (depart.startsWith('vents')) {
    if (depart.startsWith('vents-nord')) { await clic(16, 18); await clic(12, 17); await clic(11, 15); await clic(12, 16); }
    else { await clic(18, 16); await clic(17, 11); await clic(16, 10); await clic(16, 9); }
    await clic(11, 11);
    await poser(0, depart.startsWith('vents-nord') ? [[10, 11], [10, 12], [9, 12]] : [[10, 10], [10, 11]]);
    if (depart.endsWith('+')) await clic(5, 6);
    entree = [9, 11];
  } else if (depart.startsWith('moulins')) {
    // Chaque clic est un pas : les moulins tournent entre deux.
    if (depart === 'moulins-est') { await clic(16, 2); await clic(15, 4); await clic(15, 9); }
    else { await clic(18, 2); await clic(18, 2); await clic(12, 4); await clic(12, 8); }
    for (let i = 0; i < 8 && (await etat()).heros[1] < 12; i++) { await clic(13, 9); await clic(12, 13); }
    await clic(11, 14);
    await poser(0, depart === 'moulins-est' ? [[10, 14], [10, 15], [9, 15]] : [[10, 13], [10, 14]]);
    entree = [9, 14];
  } else {
    if (depart === 'nord') {
      await clic(7, 16); await clic(5, 13); await poser(0, [[5, 12], [6, 12]]); await clic(6, 10);
      await A('sac', 0); await poser(0, [[7, 9], [8, 9]]);
      entree = [7, 8];
    } else if (depart === 'centre') {
      await clic(10, 16); await clic(10, 15); await clic(9, 13); await clic(10, 10);
      await poser(0, [[7, 9], [8, 9], [9, 9], [9, 8]]);
      entree = [9, 7];
    } else {
      await clic(13, 16); await clic(15, 16); await clic(18, 15); await A('recruter', 0);
      await clic(16, 11); await clic(14, 11); await clic(12, 10); await clic(10, 10);
      await poser(0, [[7, 9], [8, 9], [8, 8]]);
      entree = [8, 7];
    }
    await clic(10, 5); // la voie de la Porte
  }

  await p.evaluate(() => ILYOS_BENCH.vitesse(.02));
  const res = [];
  while (res.length < duels && Date.now() < fin) {
    await A('clic', ...entree);
    await p.waitForFunction(() => ILYOS_AVENTURE.etat().duel, null, { timeout: 30000 });
    await A('toutCPU', voyageur, rival);
    let r;
    do {
      await p.waitForTimeout(100);
      r = await p.evaluate(() => { const s = JSON.parse(ILYOS_BENCH.etatComplet()); return { t: s.turn, g: s.winner }; });
    } while (r.g === null && r.t <= 40 && Date.now() < fin);
    if (r.g !== null) res.push(`${r.g === 0 ? 'G' : 'P'}${r.t}`);
    else if (r.t > 40) res.push('nul');
    await A('terminerDuel', false);
    await A('reprendre');
    await libre();
  }
  console.log(depart, `héros ${heros}`, `${voyageur} contre ${rival}`, `gagnés ${res.filter(x => x[0] === 'G').length}/${res.length}`, res.join(' '));
  await b.close();
})().catch(e => { console.log(depart, heros, 'ÉCHEC', String(e).slice(0, 300)); process.exit(1); });
