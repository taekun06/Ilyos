/* RECUEIL DE POSITIONS — de quoi vérifier le barème du CPU Expert.

     node scripts/collecte-evaluation.js <sortie.jsonl> [graine] [minutes] [parallèle]

   Deux Experts identiques jouent toujours la même partie : leurs duels ne
   disent presque rien du barème. Ici, chaque camp de chaque partie reçoit un
   barème TIRÉ AU HASARD autour du vrai (chaque poids multiplié par un facteur
   log-normal), donc un style à lui : prudent, fonceur, bloqueur… À la fin de
   chaque tour, on relève la note du VRAI barème, terme par terme, puis le
   résultat de la partie. Une régression du résultat sur les termes
   (scripts/ajuster-evaluation.py) dit lesquels mènent à la victoire et
   lesquels sont sur-cotés.

   Une ligne JSON par partie :
     { graine, vainqueur, scores, tours,
       positions: [{ t, j, termes, couronnes: [[distance à moi, à lui]], gardiens: [[gravité, force réelle, porteur, perdu]] }] }
   Recherche réduite (BUDGET) : on veut beaucoup de parties variées, pas les
   meilleures. Filets de temps écartés : le recueil est reproductible. */

const fs = require('node:fs');
const { fork } = require('node:child_process');

const BUDGET = { largeurFaisceau: 14, etatsMax: 1200 };
const COMMUNS = { securiteFacteur: 20, transportMagie: 1, lancerElargi: 1,
  'PLAN_RIPOSTE.finalistes': 3, 'PLAN_RIPOSTE.etatsMax': 250, 'PLAN_RIPOSTE.decisionsMax': 5 };
const POIDS = { validationPrete: 2000, validationPreteAdverse: 2350, pointValide: 6300, exposeCouronneContestee: 725, exposeCatastrophe: 1935,
  gardienExpose: 425, utiliteInterception: 345, utiliteMenace: 260, utiliteDefense: 800,
  blocageValidation: 530, blocageSubi: 1, doubleDeuxCases: 1200, doubleTroisCases: 650,
  relaisParAction: 180, terrainFonctionnel: 270, accesCouronne: 750, placeIntervention: 580,
  courseParCase: 66, perilCouronneSol: 0.8, departageFin: 2500, formeConsommee: 90,
  carteConservee: 700, gardienAdverse: 1, couronnePortee: 75, gardien: 125 };
const TABLES = { couronneParDistance: [2600, 2100, 1700, 1150, 700, 400, 200],
  gardienMarginal: [570, 380, 250, 190, 160] };

if (process.argv[2] === '--ouvrier') {
  const [sortie, graine, minutes, rang] = [process.argv[3], ...process.argv.slice(4).map(Number)];
  const { selfplay } = require('./moteur-sans-ecran').charger();
  let s = (graine * 7919 + rang * 104729 + 1) & 0x7fffffff;
  const hasard = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const gauss = () => { let t = 0; for (let i = 0; i < 12; i++) t += hasard(); return t - 6; };
  const style = () => {
    const o = { ...COMMUNS };
    for (const cle in POIDS) o[cle] = POIDS[cle] * Math.exp(0.5 * gauss());
    for (const cle in TABLES) { const f = Math.exp(0.4 * gauss()); o[cle] = TABLES[cle].map(v => v * f); }
    return o;
  };
  const fin = Date.now() + minutes * 60000;
  for (let i = 0; Date.now() < fin; i++) {
    const g = graine + i * 64 + rang;
    const styles = [style(), style()];
    let etat = selfplay.departMelange(g, i % 2);
    const positions = [];
    let vainqueur = null, t = 0;
    for (; t < 80; t++) {
      const j = JSON.parse(etat).currentPlayer;
      const reglages = { graine: g * 100 + t, budget: BUDGET, poids: styles[j] };
      const plan = selfplay.analyser(etat, reglages).detail;
      const apercu = selfplay.jouer(etat, plan, { apercu: true });
      let suite = selfplay.jouer(etat, plan);
      if (apercu.erreur || suite.erreur) suite = selfplay.tour(etat, reglages);
      const vivants = new Set(JSON.parse(suite.etat).characters.map(x => x.id));
      const precedente = positions[positions.length - 1];
      if (precedente) precedente.gardiens.forEach(x => { x[3] = vivants.has(x[4]) ? 0 : 1; x.length = 4; });
      if (!apercu.erreur && !suite.erreur) {
        const termes = {};
        let couronnes = [];
        selfplay.evaluer(apercu.etat, j).termes.forEach(x => {
          termes[x.terme] = x.montant;
          if (x.terme !== 'positionCouronne') return;
          couronnes = x.notes.map(n => (n.match(/moi (\S+), lui (\S+)/) || []).slice(1)
            .map(v => (v === 'Infinity' ? 99 : Number(v))));
        });
        positions.push({ t, j, termes, couronnes, gardiens: suite.fin ? [] : selfplay.exposes(suite.etat, j)
          .map(x => [Math.round(x.graviteVue * 100) / 100, x.forceReelle, x.porteur ? 1 : 0, 0, x.id]) });
      } else positions.push({ t, j, termes: null, gardiens: [] });
      etat = suite.etat;
      vainqueur = suite.vainqueur;
      if (suite.fin || (vainqueur !== null && vainqueur !== undefined)) break;
    }
    positions.forEach(p => p.gardiens.forEach(x => { x.length = 4; }));
    fs.appendFileSync(sortie, JSON.stringify({ graine: g, vainqueur, tours: t,
      scores: JSON.parse(etat).players.map(p => p.score || 0),
      positions: positions.filter(p => p.termes) }) + '\n');
  }
  process.exit(0);
}

const [sortie, graine = 1, minutes = 10, parallele = 4] = process.argv.slice(2);
if (!sortie) { console.error('usage : node scripts/collecte-evaluation.js <sortie.jsonl> [graine] [minutes] [parallèle]'); process.exit(1); }
let restants = Number(parallele);
for (let i = 0; i < Number(parallele); i++) {
  fork(__filename, ['--ouvrier', sortie, String(graine), String(minutes), String(i)]).on('exit', code => {
    if (code) process.exitCode = 1;
    if (--restants === 0) {
      const n = fs.existsSync(sortie) ? fs.readFileSync(sortie, 'utf8').trim().split('\n').length : 0;
      console.log(`${n} parties recueillies dans ${sortie}`);
    }
  });
}
