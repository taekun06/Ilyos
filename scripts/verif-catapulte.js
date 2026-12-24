/* Contrôle de la CATAPULTE (option du Personnalisé, rules.catapulte).

     node scripts/verif-catapulte.js        (aucun serveur, quelques secondes)

   Maquette du 24/12 : pousser son propre gardien le fait voler de force + 1
   cases, par-dessus tout. Le banc ne recopie pas la règle : il joue les coups
   par le moteur (ILYOS_REGLES.appliquer, sur un état fourni) et compare les
   arrivées à celles qu'exige la règle écrite dans le doc.

   Tout tient sur la rangée 2, lue de gauche à droite :
     A lanceur   B allié lancé   E rival   ~ vide   I île                  */

const { charger } = require('./moteur-sans-ecran');
const moteur = charger();
const ecrire = texte => process.stdout.write(texte + '\n');

const R = 2;
const base = JSON.parse(moteur.banc.etatComplet());

function etat({ terre, gardiens, push = 3, move = 0, regles = { catapulte: true }, couronnes = [] }) {
  const e = JSON.parse(JSON.stringify(base));
  e.islands = [{ id: 900, owner: 0, shapeKey: 'line3', cells: terre.map(c => [R, c]),
    relCells: terre.map(c => [0, c - terre[0]]), anchor: { r: R, c: terre[0] } }];
  e.characters = gardiens.map(([id, c, player = 0]) => ({ id, player, r: R, c }));
  e.artifact = { id: 'crown-1', r: 5, c: 5, carrierId: null, active: true };
  e.secondArtifact = { id: 'crown-2', r: 5, c: 5, carrierId: null, active: false };
  couronnes.forEach(({ id, c, porteur }) => {
    const cle = id === 'crown-1' ? 'artifact' : 'secondArtifact';
    e[cle] = { id, r: R, c, carrierId: porteur || null, active: true };
  });
  e.extraArtifacts = [];
  e.murs = [];
  e.rotation = null;
  e.currentPlayer = 0;
  e.phase = 'ACTION_SELECT';
  e.winner = null;
  e.islandPlacedThisTurn = true;
  e.catapulteCeTour = null;
  e.rules = { ...(e.rules || {}), ...regles };
  if (!regles.catapulte) delete e.rules.catapulte;
  e.players.forEach(p => { p.stash = { MOVE: 0, PUSH: 0, MAGIC: 0 }; p.reserveCards = []; });
  e.players[0].hand = [
    ...Array.from({ length: push }, (_, i) => ({ id: 'p' + i, action: 'PUSH', used: false })),
    ...Array.from({ length: move }, (_, i) => ({ id: 'm' + i, action: 'MOVE', used: false }))
  ];
  return e;
}

const pousser = (pousseur, c, force) => ({ type: 'PUSH', pusherId: pousseur, r: R, c, force });
const ou = (e, id) => {
  const g = (e.characters || []).find(x => x.id === id);
  return g ? [g.r, g.c] : null;
};
const porte = (e, id) => [e.artifact, e.secondArtifact].some(a => a && a.active && a.carrierId === id);
const ILYOS_REGLES = globalThis.ILYOS_REGLES;

const CAS = [
  {
    nom: '1. Le pont : force 1 fait sauter un trou d\'une case',
    bande: 'A B ~ I',
    jouer: () => ILYOS_REGLES.appliquer(etat({ terre: [0, 1, 3], gardiens: [['A', 0], ['B', 1]] }), pousser('A', 1, 1)),
    attendu: r => r.ok && String(ou(r.etat, 'B')) === String([R, 3]) && String(ou(r.etat, 'A')) === String([R, 0])
  },
  {
    nom: '2. Témoin sans l\'option : la même poussée fait tomber B',
    bande: 'A B ~ I',
    jouer: () => ILYOS_REGLES.appliquer(etat({ terre: [0, 1, 3], gardiens: [['A', 0], ['B', 1]], regles: {} }), pousser('A', 1, 1)),
    attendu: r => r.ok && ou(r.etat, 'B') === null
  },
  {
    nom: '3. Force 2 = 3 cases ; arrivée dans le vide : B tombe',
    bande: 'A B ~ I ~',
    jouer: () => ILYOS_REGLES.appliquer(etat({ terre: [0, 1, 3], gardiens: [['A', 0], ['B', 1]] }), pousser('A', 1, 2)),
    attendu: r => r.ok && ou(r.etat, 'B') === null
  },
  {
    nom: '4. Arrivée sur un rival : il est chassé d\'une case',
    bande: 'A B I E I I',
    jouer: () => ILYOS_REGLES.appliquer(etat({ terre: [0, 1, 2, 3, 4, 5], gardiens: [['A', 0], ['B', 1], ['E', 3, 1]] }), pousser('A', 1, 1)),
    attendu: r => r.ok && String(ou(r.etat, 'B')) === String([R, 3]) && String(ou(r.etat, 'E')) === String([R, 4])
  },
  {
    nom: '5. Atterrissage d\'assaut : le rival au bord est chassé dans le vide',
    bande: 'A B ~ E ~',
    jouer: () => ILYOS_REGLES.appliquer(etat({ terre: [0, 1, 3], gardiens: [['A', 0], ['B', 1], ['E', 3, 1]] }), pousser('A', 1, 1)),
    attendu: r => r.ok && String(ou(r.etat, 'B')) === String([R, 3]) && ou(r.etat, 'E') === null
  },
  {
    nom: '6. B libre atterrit sur une couronne au sol : il la ramasse',
    bande: 'A B ~ C',
    jouer: () => ILYOS_REGLES.appliquer(etat({ terre: [0, 1, 3], gardiens: [['A', 0], ['B', 1]],
      couronnes: [{ id: 'crown-1', c: 3 }] }), pousser('A', 1, 1)),
    attendu: r => r.ok && String(ou(r.etat, 'B')) === String([R, 3]) && porte(r.etat, 'B')
  },
  {
    nom: '7. Un porteur ne se pose pas sur une couronne au sol (refusé)',
    bande: 'A B* ~ C',
    jouer: () => ILYOS_REGLES.appliquer(etat({ terre: [0, 1, 3], gardiens: [['A', 0], ['B', 1]],
      couronnes: [{ id: 'crown-1', c: 1, porteur: 'B' }, { id: 'crown-2', c: 3 }] }), pousser('A', 1, 1)),
    attendu: r => !r.ok
  },
  {
    nom: '8. Le porteur vole avec sa couronne',
    bande: 'A B* ~ I',
    jouer: () => ILYOS_REGLES.appliquer(etat({ terre: [0, 1, 3], gardiens: [['A', 0], ['B', 1]],
      couronnes: [{ id: 'crown-1', c: 1, porteur: 'B' }] }), pousser('A', 1, 1)),
    attendu: r => r.ok && String(ou(r.etat, 'B')) === String([R, 3]) && porte(r.etat, 'B')
  },
  {
    nom: '9. Une seule Catapulte par tour : la poussée suivante d\'un allié est ordinaire',
    bande: 'A B I I D C I',
    jouer: () => {
      const r1 = ILYOS_REGLES.appliquer(etat({ terre: [0, 1, 2, 3, 4, 5, 6], gardiens: [['A', 0], ['B', 1], ['D', 5], ['C', 6]] }), pousser('A', 1, 1));
      if (!r1.ok) return r1;
      // C pousse D vers la gauche : en Catapulte, D atterrirait sur B (3) ; ordinaire, D va en 4.
      return ILYOS_REGLES.appliquer(r1.etat, pousser('C', 5, 1));
    },
    attendu: r => r.ok && String(ou(r.etat, 'D')) === String([R, 4]) && String(ou(r.etat, 'B')) === String([R, 3])
  },
  {
    nom: '10. Le gardien lancé ne bouge plus ce tour-ci',
    bande: 'A B ~ I I',
    jouer: () => {
      const r1 = ILYOS_REGLES.appliquer(etat({ terre: [0, 1, 3, 4], gardiens: [['A', 0], ['B', 1]], move: 2 }), pousser('A', 1, 1));
      if (!r1.ok) return { ok: false, raison: 'catapulte refusée : ' + r1.raison };
      const bouge = ILYOS_REGLES.verifier(r1.etat, { type: 'MOVE', charId: 'B', r: R, c: 4, cost: 1 });
      return { ok: !bouge.ok, raison: bouge.raison };
    },
    attendu: r => r.ok
  },
  {
    nom: '11. Au tour suivant, la Catapulte redevient possible',
    bande: 'A B ~ I',
    jouer: () => {
      const r1 = ILYOS_REGLES.appliquer(etat({ terre: [0, 1, 3], gardiens: [['A', 0], ['B', 1]] }), pousser('A', 1, 1));
      if (!r1.ok) return r1;
      const fin = ILYOS_REGLES.finDeTour(r1.etat);
      return { ok: fin.ok && !fin.etat.catapulteCeTour, raison: fin.raison };
    },
    attendu: r => r.ok
  }
];

let echecs = 0;
for (const cas of CAS) {
  let r;
  try { r = cas.jouer(); } catch (erreur) { r = { ok: false, raison: String(erreur && erreur.message || erreur) }; }
  const reussi = !!cas.attendu(r);
  if (!reussi) echecs++;
  ecrire(`${reussi ? 'OK   ' : 'ÉCHEC'} ${cas.nom}  [${cas.bande}]${reussi ? '' : '  → ' + (r && r.raison || JSON.stringify(r && r.etat && r.etat.characters))}`);
}
ecrire(echecs ? `${echecs} cas en échec sur ${CAS.length}.` : `Catapulte : ${CAS.length} cas conformes.`);
process.exit(echecs ? 1 : 0);
