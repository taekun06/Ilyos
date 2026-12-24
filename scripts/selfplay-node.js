/* SELF-PLAY SANS NAVIGATEUR — Expert contre Expert sous Node.

     node scripts/selfplay-node.js [parties] [graineDeDépart] [parallèle]

   Même protocole que scripts/selfplay-rapide.js (chaque graine jouée deux
   fois, camps inversés, mêmes tirages), mais sans Chromium ni serveur : le
   jeu tourne par scripts/moteur-sans-ecran.js. Les deux camps sont deux
   BUNDLES, donc deux fichiers :

     ILYOS_BUNDLE_A   build candidat   (défaut : js/game.js du dépôt)
     ILYOS_BUNDLE_B   build de référence (défaut : le même)
       ex. git show origin/main:js/game.js > /tmp/reference.js

   Réglages par camp, comme le banc navigateur :
     ILYOS_POIDS_A / _B    JSON de PLAN_POIDS
     ILYOS_BUDGET_A / _B   JSON de budget de recherche

   Un moteur par processus : chaque partie en cours emploie deux processus
   enfants (un par bundle), dont un seul réfléchit à la fois. `parallèle`
   compte donc les parties simultanées = les cœurs occupés. L'IA a des
   filets de temps : au-delà du nombre de cœurs libres, des tours sont coupés
   et la mesure ne vaut plus rien — sauf avec ILYOS_SANS_COUPURE=1.

   Mode de jeu, pour les deux camps :
     ILYOS_DEPART   JSON, vide = partie classique
       { "perso": { "iles": 4, "gardiens": 2, "libre": false,
                    "rotation": { "but": "balises", "couches": ["deckbuilding"] },
                    "regles": { "armeeTerrain": true } } }
         → mise en place personnalisée (draft des îles et gardiens, puis choix
           de départ du deckbuilding), chaque camp avec SES réglages : un
           camp à { "draftExpert": 0 } fait le draft historique ;
       { "melange": { "regles": { ... }, "setup": "<duel symétrique>" } }
         → partie classique avec options ou duel symétrique.
     Avec un départ perso, le draft est joué par le build A : comparer deux
     réglages, pas deux builds. */

const path = require('node:path');
const { fork } = require('node:child_process');

/* ------------------------------------------------------------- ouvrier */
if (process.argv[2] === '--ouvrier') {
  const { charger } = require('./moteur-sans-ecran');
  const { selfplay } = charger({ bundle: process.argv[3] });
  process.on('message', ({ id, methode, args }) => {
    try {
      process.send({ id, resultat: selfplay[methode](...args) });
    } catch (erreur) {
      process.send({ id, erreur: String(erreur && erreur.stack || erreur) });
    }
  });
  process.send({ pret: true });
  return;
}

/* -------------------------------------------------------------- parent */
const depot = path.resolve(__dirname, '..');
const BUNDLES = {
  A: path.resolve(process.env.ILYOS_BUNDLE_A || path.join(depot, 'js', 'game.js')),
  B: path.resolve(process.env.ILYOS_BUNDLE_B || path.join(depot, 'js', 'game.js'))
};
const PAIRES = Math.max(1, Math.ceil((Number(process.argv[2]) || 20) / 2));
const GRAINE = Number(process.argv[3]) || 5000;
const PARALLELE = Math.max(1, Number(process.argv[4]) || 2);
const TOURS_MAX = Number(process.env.ILYOS_TOURS_MAX) || 120;
const lireJson = nom => (process.env[nom] ? JSON.parse(process.env[nom]) : undefined);
const POIDS = { A: lireJson('ILYOS_POIDS_A') || null, B: lireJson('ILYOS_POIDS_B') || null };
const BUDGETS = { A: lireJson('ILYOS_BUDGET_A'), B: lireJson('ILYOS_BUDGET_B') };
const DEPART = lireJson('ILYOS_DEPART') || {};
/* ILYOS_SANS_COUPURE=1 : écarte les filets de temps de l'IA (securiteFacteur).
   Les décisions ne dépendent plus de la charge de la machine : on peut alors
   occuper tous les cœurs, et rejouer une série donne les mêmes parties. À
   employer pour comparer deux RÉGLAGES ; pas pour mesurer un gain de vitesse,
   qui se voit justement aux tours coupés. */
if (process.env.ILYOS_SANS_COUPURE === '1') {
  for (const camp of ['A', 'B']) POIDS[camp] = { ...(POIDS[camp] || {}), securiteFacteur: 20 };
}

/* Mêmes build, poids et budget des deux côtés, sans filet de temps : la
   partie camps inversés rejouerait coup pour coup la même partie. Une seule
   partie par graine (banc de RÈGLES, pas de force). */
const CAMPS_IDENTIQUES = process.env.ILYOS_SANS_COUPURE === '1' && BUNDLES.A === BUNDLES.B
  && JSON.stringify(POIDS.A) === JSON.stringify(POIDS.B)
  && JSON.stringify(BUDGETS.A ?? null) === JSON.stringify(BUDGETS.B ?? null);

function ouvrir(bundle) {
  return new Promise((resolve, reject) => {
    const enfant = fork(__filename, ['--ouvrier', bundle]);
    const attentes = new Map();
    let suivant = 0;
    enfant.on('message', message => {
      if (message.pret) {
        resolve({
          appeler: (methode, ...args) => new Promise((ok, ko) => {
            const id = ++suivant;
            attentes.set(id, { ok, ko });
            enfant.send({ id, methode, args });
          }),
          fermer: () => enfant.kill()
        });
        return;
      }
      const attente = attentes.get(message.id);
      if (!attente) return;
      attentes.delete(message.id);
      if (message.erreur) attente.ko(new Error(message.erreur));
      else attente.ok(message.resultat);
    });
    enfant.on('error', reject);
    enfant.on('exit', code => {
      const erreur = new Error(`Ouvrier ${bundle} arrêté (code ${code}).`);
      reject(erreur);
      attentes.forEach(a => a.ko(erreur));
    });
  });
}

/* Profil de jeu d'un camp : dit si deux styles se comportent différemment,
   ce que le score seul ne montre pas. */
const profilVide = () => ({ tours: 0, ejections: 0, reserve: 0, gardiens: 0, porte: 0, premierPoint: null });
function noterTour(profil, avant, apres) {
  const moi = avant.currentPlayer;
  const gardiens = (etat, j) => etat.characters.filter(c => !c.creature && c.player === j);
  profil.tours++;
  profil.ejections += Math.max(0, gardiens(avant, 1 - moi).length - gardiens(apres, 1 - moi).length);
  profil.reserve += Object.values(apres.players[moi].stash || {}).reduce((a, b) => a + b, 0);
  const miens = gardiens(apres, moi);
  profil.gardiens += miens.length;
  const porteurs = new Set([apres.artifact, apres.secondArtifact, ...(apres.extraArtifacts || [])]
    .map(a => a && a.carrierId).filter(Boolean));
  if (miens.some(g => porteurs.has(g.id))) profil.porte++;
  if (profil.premierPoint === null && (avant.players[moi].score || 0) > 0) profil.premierPoint = avant.turn;
}

async function jouerPartie(camps, depart, campA, graine) {
  let etat = depart;
  let vainqueur = null;
  let tour = 0;
  const temps = { A: [], B: [] };
  const coupes = { A: 0, B: 0 };
  const premier = JSON.parse(depart).currentPlayer;
  // Îles apparues (posées) et disparues (dissolution) d'un tour à l'autre.
  let dissolutions = 0;
  let dernierePose = null;
  // Formes des îles posées pendant la partie (bancs de formes d'îles).
  const formes = {};
  const profil = { A: profilVide(), B: profilVide() };
  for (let i = 0; i < TOURS_MAX; i++) {
    const avant = JSON.parse(etat);
    const joueur = avant.currentPlayer;
    const qui = joueur === campA ? 'A' : 'B';
    const r = await camps[qui].appeler('tour', etat, { graine: graine * 1000 + i, budget: BUDGETS[qui], poids: POIDS[qui] });
    const ilesAvant = new Set(avant.islands.map(ile => ile.id));
    const ilesApres = new Set(JSON.parse(r.etat).islands.map(ile => ile.id));
    dissolutions += [...ilesAvant].filter(id => !ilesApres.has(id)).length;
    if ([...ilesApres].some(id => !ilesAvant.has(id))) dernierePose = joueur;
    JSON.parse(r.etat).islands.filter(ile => !ilesAvant.has(ile.id) && !ile.fromSetup)
      .forEach(ile => { formes[ile.shapeKey] = (formes[ile.shapeKey] || 0) + 1; });
    temps[qui].push(r.dureeMs);
    noterTour(profil[qui], JSON.parse(etat), JSON.parse(r.etat));
    if (r.coupures && (r.coupures.principale || r.coupures.ripostes || r.coupures.magie)) coupes[qui]++;
    etat = r.etat;
    tour = r.tour;
    vainqueur = r.vainqueur;
    if (r.fin || (vainqueur !== null && vainqueur !== undefined)) break;
  }
  const scores = JSON.parse(etat).players.map(p => p.score || 0);
  // Partie coupée ou plateau saturé : départage aux couronnes, comme le banc navigateur.
  if (vainqueur === null || vainqueur === undefined || vainqueur === -1 || typeof vainqueur !== 'number') {
    vainqueur = scores[0] === scores[1] ? null : (scores[0] > scores[1] ? 0 : 1);
  }
  const catapultes = JSON.parse(etat).players.reduce((n, p) => n + (p.catapultes || 0), 0);
  return { vainqueur, tour, scores, temps, coupes, premier, dissolutions, dernierePose, profil, catapultes, formes };
}

async function travailleur(file, bilan) {
  const camps = { A: await ouvrir(BUNDLES.A), B: await ouvrir(BUNDLES.B) };
  try {
    while (file.length) {
      const graine = file.shift();
      // Toujours le camp A pour le départ : toutes les paires partent du même plateau.
      const departCommun = DEPART.perso ? null
        : await camps.A.appeler('departMelange', graine, 0, DEPART.melange || {});
      for (const campA of (CAMPS_IDENTIQUES ? [0] : [0, 1])) {
        /* Départ perso : le draft fait partie de la partie, chaque joueur le
           joue avec les réglages de son camp. */
        const depart = departCommun || await camps.A.appeler('departPerso', graine, {
          ...DEPART.perso, poids: campA === 0 ? [POIDS.A, POIDS.B] : [POIDS.B, POIDS.A] });
        const r = await jouerPartie(camps, depart, campA, graine);
        const couronnesA = r.scores[campA];
        const couronnesB = r.scores[1 - campA];
        bilan.couronnesA += couronnesA;
        bilan.couronnesB += couronnesB;
        let issue = 'nul';
        if (r.vainqueur === campA) { bilan.A++; issue = 'A'; }
        else if (r.vainqueur !== null) { bilan.B++; issue = 'B'; }
        else bilan.nul++;
        bilan.tours.push(r.tour);
        const max = Math.max(...r.scores);
        if (r.vainqueur === r.premier) bilan.premierGagne++;
        if (max >= 3) bilan.troisCouronnes++;
        else if (r.vainqueur !== null) bilan.departages++;
        if (r.vainqueur !== null && r.vainqueur === r.dernierePose && max < 3) bilan.departageDernierePose++;
        bilan.dissolutions.push(r.dissolutions);
        bilan.catapultes.push(r.catapultes);
        Object.entries(r.formes).forEach(([forme, n]) => { bilan.formes[forme] = (bilan.formes[forme] || 0) + n; });
        for (const camp of ['A', 'B']) bilan.profils[camp].push(r.profil[camp]);
        bilan.coupesA += r.coupes.A;
        bilan.coupesB += r.coupes.B;
        bilan.msA.push(...r.temps.A);
        bilan.msB.push(...r.temps.B);
        const moy = t => (t.length ? Math.round(t.reduce((a, b) => a + b, 0) / t.length) : 0);
        console.log(`graine ${graine} A=J${campA} : ${issue} ${couronnesA}-${couronnesB} `
          + `(tour ${r.tour}, premier J${r.premier}, dissolutions ${r.dissolutions}, catapultes ${r.catapultes}, dernière île J${r.dernierePose}, ms/tour A ${moy(r.temps.A)} B ${moy(r.temps.B)}, coupés A ${r.coupes.A} B ${r.coupes.B})`);
      }
    }
  } finally {
    camps.A.fermer();
    camps.B.fermer();
  }
}

async function main() {
  const debut = Date.now();
  const file = Array.from({ length: PAIRES }, (_, i) => GRAINE + i);
  const bilan = { A: 0, B: 0, nul: 0, couronnesA: 0, couronnesB: 0, coupesA: 0, coupesB: 0, tours: [], msA: [], msB: [],
    premierGagne: 0, troisCouronnes: 0, departages: 0, departageDernierePose: 0, dissolutions: [], catapultes: [], formes: {}, profils: { A: [], B: [] } };
  await Promise.all(Array.from({ length: Math.min(PARALLELE, PAIRES) }, () => travailleur(file, bilan)));

  const n = bilan.A + bilan.B + bilan.nul;
  const p = n ? (bilan.A + bilan.nul / 2) / n : 0;
  const ecart = n ? Math.sqrt(p * (1 - p) / n) : 0;
  const moy = t => (t.length ? Math.round(t.reduce((a, b) => a + b, 0) / t.length) : 0);
  const p95 = t => { const s = [...t].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length * 0.95)] : 0; };
  console.log('');
  console.log(`SELF-PLAY NODE — A ${path.relative(depot, BUNDLES.A)} contre B ${path.relative(depot, BUNDLES.B)}`);
  if (process.env.ILYOS_DEPART) console.log(`départ ${process.env.ILYOS_DEPART}`);
  console.log(`parties ${n} : A ${bilan.A}, B ${bilan.B}, nuls ${bilan.nul}`);
  console.log(`score A ${(100 * p).toFixed(1)} % ± ${(100 * ecart).toFixed(1)} (1σ)`);
  console.log(`couronnes A ${bilan.couronnesA}, B ${bilan.couronnesB}`);
  console.log(`tours coupés par le temps : A ${bilan.coupesA}/${bilan.msA.length}, B ${bilan.coupesB}/${bilan.msB.length}`);
  console.log(`tours moyens ${moy(bilan.tours)} ; ms/tour A ${moy(bilan.msA)} (p95 ${p95(bilan.msA)}), B ${moy(bilan.msB)} (p95 ${p95(bilan.msB)})`);
  const pc = k => `${k} (${n ? Math.round(100 * k / n) : 0} %)`;
  console.log(`premier joueur gagne ${pc(bilan.premierGagne)} ; 3 couronnes ${pc(bilan.troisCouronnes)} ; `
    + `départage ${pc(bilan.departages)}, dont ${bilan.departageDernierePose} gagnés par la dernière pose ; nuls ${pc(bilan.nul)}`);
  console.log(`formes posées (total) ${Object.entries(bilan.formes).sort((a, b) => b[1] - a[1]).map(([f, k]) => f + ' ' + k).join(', ')}`);
  console.log(`dissolutions par partie ${(bilan.dissolutions.reduce((a, b) => a + b, 0) / Math.max(1, n)).toFixed(1)}`);
  console.log(`catapultes par partie ${(bilan.catapultes.reduce((a, b) => a + b, 0) / Math.max(1, n)).toFixed(1)}`);
  if (CAMPS_IDENTIQUES) console.log('camps identiques : une seule partie par graine (la partie inversée serait la même)');
  for (const camp of ['A', 'B']) {
    const liste = bilan.profils[camp];
    const tours = liste.reduce((a, x) => a + x.tours, 0) || 1;
    const parTour = cle => (liste.reduce((a, x) => a + x[cle], 0) / tours).toFixed(2);
    const points = liste.map(x => x.premierPoint).filter(t => t !== null);
    console.log(`profil ${camp} : éjections/partie ${(liste.reduce((a, x) => a + x.ejections, 0) / (n || 1)).toFixed(1)}, `
      + `réserve ${parTour('reserve')}, gardiens ${parTour('gardiens')}, porte ${parTour('porte')}, `
      + `premier point tour ${points.length ? moy(points) : '-'} (${points.length}/${liste.length} parties)`);
  }
  console.log(`durée totale ${Math.round((Date.now() - debut) / 1000)} s`);
}

main().then(() => process.exit(0), erreur => { console.error(erreur); process.exit(1); });
