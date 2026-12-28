/* Traversée : les deux arrivées et le départ « Relais ».

     node scripts/verif-traversee.js        (aucun serveur, quelques secondes)

   Le setup Relais doit être équitable (même distance pour les deux camps) et
   donner la flamme à tous ses gardiens ; l'arrivée choisie avant la partie doit
   être la seule qui fait gagner. */

const sortie = console;
const { selfplay } = require('./moteur-sans-ecran').charger();
const T = window.ILYOS_TRAVERSEE;
const echecs = [];
const verifier = (nom, vrai) => {
  sortie.log(`${vrai ? 'OK  ' : 'ÉCHEC'} ${nom}`);
  if (!vrai) echecs.push(nom);
};

const base = selfplay.departMelange(7200, 1);
const COINS = { siens: [[0, 0], [10, 10]], adverses: [[0, 10], [10, 0]] };
const coureur = etat => etat.characters.find(g => g.player === 0);

for (const arrivee of ['village', 'adverse']) {
  const json = T.depart(base, { arrivee, depart: 'relais' });
  const etat = JSON.parse(json);
  const camps = [0, 1].map(j => etat.characters.filter(g => g.player === j));
  verifier(`${arrivee} : quatre coureurs par camp, tous en route`,
    camps.every(c => c.length === 4 && c.every(g => etat.rotation.enRoute[g.id] !== undefined)));
  verifier(`${arrivee} : l'ouvreur ne pose pas d'île à son premier tour`, etat.islandPlacedThisTurn === true);

  const g = coureur(etat);
  const depart = etat.rotation.enRoute[g.id];
  const juger = ([r, c]) => T.poser(json, g.id, r, c).winner;
  const sien = juger(COINS.siens[1 - depart]);
  const adverse = juger(COINS.adverses[0]);
  verifier(`${arrivee} : son autre village ${arrivee === 'village' ? 'fait gagner' : 'ne fait pas gagner'}`,
    arrivee === 'village' ? sien === 0 : sien !== 0);
  verifier(`${arrivee} : un village adverse ${arrivee === 'adverse' ? 'fait gagner' : 'ne fait pas gagner'}`,
    arrivee === 'adverse' ? adverse === 0 : adverse !== 0);
  verifier(`${arrivee} : revenir à son village de départ ne fait pas gagner`, juger(COINS.siens[depart]) !== 0);
}

process.exit(echecs.length ? 1 : 0);
