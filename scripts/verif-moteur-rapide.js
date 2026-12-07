/* VÉRIFICATION DU MOTEUR RAPIDE — js/ia-v2/moteur-rapide.js contre le jeu.

     node scripts/verif-moteur-rapide.js [parties] [graine]

   Joue des parties au hasard dans les deux moteurs à la fois (le vrai, chargé
   sans écran par scripts/moteur-sans-ecran.js, et le rapide) et exige, après
   CHAQUE coup :
     - le même état (îles, gardiens, couronnes, cartes, scores, tour, vainqueur) ;
     - que chaque coup proposé par le moteur rapide soit permis par le jeu ;
     - que des coups tirés au hasard (souvent illégaux) soient acceptés ou
       refusés pareil par les deux moteurs.
   La pioche est tirée par le jeu ; le moteur rapide reprend la main obtenue.

   Sortie non nulle au premier désaccord, avec l'état et le coup en cause. */
const sortie = console;
const path = require('node:path');
const { charger } = require('./moteur-sans-ecran');
const R = require('../js/ia-v2/moteur-rapide');

const PARTIES = Number(process.argv[2]) || 6;
const GRAINE = Number(process.argv[3]) || 4200;
const moteur = charger({});
const REGLES = globalThis.ILYOS_REGLES;

// Hasard reproductible pour le choix des coups (le jeu tire sa pioche lui-même).
function hasard(graine) {
  let x = graine >>> 0 || 1;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}

const egal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function premiereDifference(a, b, chemin = '') {
  if (JSON.stringify(a) === JSON.stringify(b)) return null;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const d = premiereDifference(a[k], b[k], chemin + '.' + k);
      if (d) return d;
    }
  }
  return `${chemin} : rapide ${JSON.stringify(a)} / jeu ${JSON.stringify(b)}`;
}

let coupsJoues = 0, legalitesComparees = 0, essaisComparees = 0;

function echec(message, contexte) {
  sortie.log('ÉCHEC : ' + message);
  if (contexte) { require('node:fs').writeFileSync(require('node:os').tmpdir() + '/verif-moteur-rapide-echec.json', JSON.stringify(contexte)); sortie.log(JSON.stringify(contexte).slice(0, 600) + ' … (cas complet : ' + require('node:os').tmpdir() + '/verif-moteur-rapide-echec.json)'); }
  process.exit(1);
}

/* Coups au hasard, légaux ou non, pour comparer les refus. */
function coupAuHasard(rapide, alea) {
  const N = rapide.p.N;
  const j = rapide.courant;
  const ids = [];
  for (let s = 0; s < rapide.nG; s++) if (rapide.gVivant[s]) ids.push('char-' + rapide.gId[s]);
  const id = ids.length ? ids[Math.floor(alea() * ids.length)] : 'char-0';
  const r = Math.floor(alea() * N), c = Math.floor(alea() * N);
  const x = Math.floor(alea() * 8);
  if (x === 0) return { type: 'MOVE', charId: id, r, c, cost: 1 + Math.floor(alea() * 4) };
  if (x === 1) return { type: 'PUSH', pusherId: id, r, c, force: 1 + Math.floor(alea() * 3) };
  if (x === 2 && rapide.iles.length) {
    const ile = rapide.iles[Math.floor(alea() * rapide.iles.length)];
    const p = ile.cells[Math.floor(alea() * ile.cells.length)];
    return { type: 'MAGIC', islandId: ile.id, pivot: [Math.floor(p / N), p % N], direction: alea() < .5 ? 1 : -1, turns: 1 + Math.floor(alea() * 3) };
  }
  if (x === 3) return { type: 'DEPOT', charId: id, r, c };
  if (x === 4) return { type: 'RAMASSAGE', charId: id, artifactId: alea() < .5 ? 'crown-1' : 'crown-2' };
  if (x === 5) return { type: 'VOL', charId: id, artifactId: alea() < .5 ? 'crown-1' : 'crown-2' };
  if (x === 6) return { type: 'TRANSMISSION', deId: id, versId: ids[Math.floor(alea() * ids.length)] || id };
  const formes = R.FORMES;
  const f = Math.floor(alea() * formes.length);
  const o = R.ORIENTATIONS[f][Math.floor(alea() * R.ORIENTATIONS[f].length)];
  const cells = o.cells.map(([dr, dc]) => [r + dr, c + dc]);
  if (cells.some(([a, b]) => a >= N || b >= N)) return { type: 'MOVE', charId: id, r, c, cost: 1 };
  return { type: 'POSE', shapeKey: formes[f][0], cells, owner: j, spawn: cells[Math.floor(alea() * cells.length)] };
}

/* Note sommaire pour les parties « orientées » : porter une couronne et la
   rapprocher de ses cases de validation, afin d'exercer les points marqués,
   la remise en jeu des couronnes et la fin à 3 points. */
function note(e, j) {
  const N = e.p.N;
  let v = 100 * e.scores[j] - 100 * e.scores[1 - j];
  for (let k = 0; k < 2; k++) {
    if (!e.cActive[k]) continue;
    const p = e.cPorteur[k];
    const i = p >= 0 ? e.gCase[p] : e.cCase[k];
    const [r, c] = [Math.floor(i / N), i % N];
    const d = Math.min(...[...e.p.validation[j]].map(x => Math.abs(Math.floor(x / N) - r) + Math.abs(x % N - c)));
    v += p >= 0 && e.gJoueur[p] === j ? 30 - 2 * d : p >= 0 ? -20 : -d;
  }
  return v;
}

function choisirOriente(rapide, coups, alea, actionsDuTour) {
  const fin = coups.find(c => c.type === 'FIN_TOUR');
  if (fin && alea() < 0.03 + 0.06 * actionsDuTour) return fin;
  const j = rapide.courant;
  let meilleur = null, meilleure = -Infinity;
  for (let n = 0; n < 120; n++) {
    const c = coups[Math.floor(alea() * coups.length)];
    if (c.type === 'FIN_TOUR') continue;
    const essai = rapide.copier();
    if (!R.jouer(essai, c)) continue;
    const v = note(essai, j) + alea();
    if (v > meilleure) { meilleure = v; meilleur = c; }
  }
  return meilleur || fin;
}

function choisir(coups, alea, actionsDuTour) {
  // Finir le tour de plus en plus souvent ; poser l'île dès qu'on le peut parfois.
  const fin = coups.find(c => c.type === 'FIN_TOUR');
  if (fin && alea() < 0.15 + 0.12 * actionsDuTour) return fin;
  const parType = new Map();
  for (const c of coups) if (c.type !== 'FIN_TOUR') (parType.get(c.type) || parType.set(c.type, []).get(c.type)).push(c);
  const types = [...parType.keys()];
  if (!types.length) return fin;
  const liste = parType.get(types[Math.floor(alea() * types.length)]);
  return liste[Math.floor(alea() * liste.length)];
}

function partie(graine) {
  const alea = hasard(graine);
  let jeu = moteur.selfplay.departMelange(graine);
  let rapide = R.depuisEtatJeu(jeu);
  if (!egal(R.comparable(rapide), R.comparableJeu(jeu))) {
    echec('état de départ différent', premiereDifference(R.comparable(rapide), R.comparableJeu(jeu)));
  }
  let actionsDuTour = 0;
  for (let pas = 0; pas < 1500; pas++) {
    if (rapide.vainqueur !== R.AUCUN) break;
    const coups = R.coupsPermis(rapide);
    // 1. Chaque coup proposé (échantillon) est permis par le jeu.
    for (let n = 0; n < 12; n++) {
      const coup = coups[Math.floor(alea() * coups.length)];
      if (coup.type === 'FIN_TOUR') continue;
      const verdict = REGLES.verifier(jeu, coup);
      legalitesComparees++;
      if (!verdict.ok) echec(`coup proposé refusé par le jeu (${verdict.raison})`, { coup, etat: JSON.parse(jeu) });
    }
    // 1 bis. Les coups des parties simulées (coupAuHasard) sont permis aussi.
    for (let n = 0; n < 4; n++) {
      const coup = R.coupAuHasard(rapide, alea, actionsDuTour);
      if (!coup || coup.type === 'FIN_TOUR') continue;
      const verdict = REGLES.verifier(jeu, coup);
      legalitesComparees++;
      if (!verdict.ok || !R.jouer(rapide.copier(), coup)) echec(`coup simulé refusé (${verdict.raison})`, { coup, etat: JSON.parse(jeu) });
    }
    // 2. Coups au hasard : même verdict.
    for (let n = 0; n < 12; n++) {
      const coup = coupAuHasard(rapide, alea);
      const accepteRapide = R.jouer(rapide.copier(), coup);
      const verdict = REGLES.verifier(jeu, coup);
      essaisComparees++;
      if (accepteRapide !== verdict.ok) echec(`verdict différent : rapide ${accepteRapide}, jeu ${verdict.ok} (${verdict.raison})`, { coup, etat: JSON.parse(jeu) });
    }
    // 3. On joue un coup dans les deux, et on compare.
    const coup = graine % 2 ? choisirOriente(rapide, coups, alea, actionsDuTour) : choisir(coups, alea, actionsDuTour);
    const avant = jeu;
    const r = REGLES.appliquer(jeu, coup);
    if (!r.ok) echec(`coup refusé par le jeu (${r.raison})`, { coup, etat: JSON.parse(avant) });
    jeu = JSON.stringify(r.etat);
    const attendu = R.comparableJeu(jeu);
    const ok = R.jouer(rapide, coup, (etat, j) => {
      const cible = attendu.joueurs[j];
      for (let t = 0; t < 3; t++) {
        etat.main[j * 3 + t] = cible.main[t];
        etat.pioche[j * 3 + t] = cible.pioche[t];
        etat.defausse[j * 3 + t] = cible.defausse[t];
      }
    });
    if (!ok) echec('coup refusé par le moteur rapide', { coup, etat: JSON.parse(avant) });
    coupsJoues++;
    actionsDuTour = coup.type === 'FIN_TOUR' ? 0 : actionsDuTour + 1;
    const obtenu = R.comparable(rapide);
    if (!egal(obtenu, attendu)) {
      echec(`état différent après ${coup.type} : ${premiereDifference(obtenu, attendu)}`, { coup, avant: JSON.parse(avant) });
    }
  }
  return { tour: rapide.tour, vainqueur: rapide.vainqueur, scores: [...rapide.scores] };
}

const debut = Date.now();
for (let n = 0; n < PARTIES; n++) {
  const r = partie(GRAINE + n);
  sortie.log(`partie ${GRAINE + n} : tour ${r.tour}, vainqueur ${r.vainqueur}, scores ${r.scores.join('-')}`);
}
sortie.log(`${coupsJoues} coups joués et comparés, ${legalitesComparees} coups proposés vérifiés, ${essaisComparees} coups au hasard comparés : tout concorde (${Math.round((Date.now() - debut) / 1000)} s).`);
process.exit(0);
