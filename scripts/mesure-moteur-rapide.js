/* MESURE DE VITESSE — moteur rapide (js/ia-v2/moteur-rapide.js) contre le jeu.

     node scripts/mesure-moteur-rapide.js [secondes=10]

   1. Parties jouées au hasard jusqu'au bout dans le moteur rapide seul :
      parties par seconde, coups par seconde, copies d'état par seconde.
   2. Les mêmes suites de coups rejouées dans le vrai moteur (ILYOS_REGLES,
      état JSON) : coups par seconde, pour comparer à coup égal.
   Politique au hasard : un type de coup puis un coup de ce type ; la pose est
   tirée parmi un petit échantillon (énumérer toutes les poses coûte cher). */
const sortie = console;
const { charger } = require('./moteur-sans-ecran');
const R = require('../js/ia-v2/moteur-rapide');

const SECONDES = Number(process.argv[2]) || 10;
const moteur = charger({});
const REGLES = globalThis.ILYOS_REGLES;

function hasard(graine) {
  let x = graine >>> 0 || 1;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}

function coupAuHasard(e, alea, actions) {
  const coups = R.coupsPermis(e, { poses: false });
  const fin = coups.find(c => c.type === 'FIN_TOUR');
  if (!e.ilePosee && alea() < 0.35) {
    const poses = R.posesPermises(e);
    if (poses.length) return poses[Math.floor(alea() * poses.length)];
  }
  if (fin && alea() < 0.15 + 0.12 * actions) return fin;
  const autres = coups.filter(c => c.type !== 'FIN_TOUR');
  if (!autres.length) {
    const poses = e.ilePosee ? [] : R.posesPermises(e);
    return poses.length ? poses[Math.floor(alea() * poses.length)] : fin;
  }
  return autres[Math.floor(alea() * autres.length)];
}

const departs = [];
for (let g = 0; g < 8; g++) departs.push(moteur.selfplay.departMelange(8800 + g));

// 1. Moteur rapide seul.
const alea = hasard(17);
const suites = [];
let parties = 0, coups = 0;
let t0 = process.hrtime.bigint();
const fin1 = Date.now() + SECONDES * 1000;
while (Date.now() < fin1) {
  const jeu = departs[parties % departs.length];
  const e = R.depuisEtatJeu(jeu);
  const suite = [];
  let actions = 0;
  for (let pas = 0; pas < 3000 && e.vainqueur === R.AUCUN; pas++) {
    const c = R.coupAuHasard(e, alea, actions);
    if (!c) break;
    if (!R.jouer(e, c, (etat, j) => R.piocherAuHasard(etat, j, alea))) throw new Error('coup refusé : ' + JSON.stringify(c));
    actions = c.type === 'FIN_TOUR' ? 0 : actions + 1;
    if (suites.length < 30) suite.push(c);
    coups++;
  }
  if (suites.length < 30) suites.push({ jeu, suite });
  parties++;
}
const duree1 = Number(process.hrtime.bigint() - t0) / 1e9;

// Copies d'état.
const e0 = R.depuisEtatJeu(departs[0]);
let copies = 0;
t0 = process.hrtime.bigint();
const fin2 = Date.now() + 2000;
while (Date.now() < fin2) { for (let n = 0; n < 1000; n++) e0.copier(); copies += 1000; }
const duree2 = Number(process.hrtime.bigint() - t0) / 1e9;

// 2. Vrai moteur : les mêmes coups (la pioche y est tirée par le jeu, donc on
//    rejoue tant que les coups restent permis, et on compte ceux appliqués).
let coupsJeu = 0;
t0 = process.hrtime.bigint();
const fin3 = Date.now() + SECONDES * 1000;
let n = 0;
while (Date.now() < fin3) {
  const { jeu, suite } = suites[n++ % suites.length];
  let etat = jeu;
  for (const c of suite) {
    const r = REGLES.appliquer(etat, c);
    if (!r.ok) break;
    etat = JSON.stringify(r.etat);
    coupsJeu++;
  }
}
const duree3 = Number(process.hrtime.bigint() - t0) / 1e9;

// 3. Moteur rapide, mêmes suites, application seule (sans générer les coups).
let coupsSeuls = 0;
t0 = process.hrtime.bigint();
const fin4 = Date.now() + SECONDES * 1000;
n = 0;
const piocheFixe = (etat, j) => R.piocherAuHasard(etat, j, alea);
while (Date.now() < fin4) {
  const { jeu, suite } = suites[n++ % suites.length];
  const e = R.depuisEtatJeu(jeu);
  for (const c of suite) { if (!R.jouer(e, c, piocheFixe)) break; coupsSeuls++; }
}
const duree4 = Number(process.hrtime.bigint() - t0) / 1e9;

const arrondi = x => Math.round(x).toLocaleString('fr-FR');
const vRapide = coups / duree1, vJeu = coupsJeu / duree3;
sortie.log(`Moteur rapide : ${arrondi(parties / duree1)} parties entières/s, ${arrondi(vRapide)} coups/s (${(coups / parties).toFixed(0)} coups par partie)`);
sortie.log(`Copies d'état : ${arrondi(copies / duree2)} /s`);
sortie.log(`Vrai moteur (ILYOS_REGLES) : ${arrondi(vJeu)} coups/s`);
const vSeuls = coupsSeuls / duree4;
sortie.log(`Moteur rapide, application seule : ${arrondi(vSeuls)} coups/s`);
sortie.log(`Rapport à travail égal (appliquer seulement) : ×${(vSeuls / vJeu).toFixed(0)}`);
process.exit(0);
