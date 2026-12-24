/* STYLES DU CPU EXPERT (js/game/styles-cpu.js)

     node scripts/verif-styles-cpu.js        (sans serveur)

   Chaque style joue des tours et un draft valides, change réellement les
   décisions, et ne laisse aucune trace : le CPU suivant doit retrouver les
   réglages d'origine, sinon un style déteindrait sur toutes les parties. */

const assert = require('node:assert/strict');
const { charger } = require('./moteur-sans-ecran');

// Pris AVANT le chargement : le moteur fait taire le `console` global du jeu.
const sortie = console;
const { selfplay } = charger();
const STYLES = ['rush', 'econome', 'combat'];
const budget = { largeurFaisceau: 24, etatsMax: 2000 };
const tour = (etat, i, style) => selfplay.tour(etat, {
  graine: 700 + i, budget, poids: { securiteFacteur: 20, ...(style ? { style } : {}) }
});

const depart = selfplay.departMelange(7);
const temoin = tour(depart, 0).etat;
const parties = STYLES.map(style => {
  let etat = depart;
  for (let i = 0; i < 6; i++) {
    const r = tour(etat, i, style);
    assert.equal(r.tour, JSON.parse(etat).turn + 1, `${style} : le tour ${i + 1} doit passer`);
    etat = r.etat;
  }
  assert.equal(tour(depart, 0).etat, temoin, `${style} : les réglages d'origine doivent revenir`);
  return JSON.stringify(JSON.parse(etat).islands);
});
assert.equal(new Set(parties).size, STYLES.length, 'trois styles, trois parties différentes');
sortie.log('ok  tours : valides, différents, sans trace');

const drafts = STYLES.map(style => {
  const etat = JSON.parse(selfplay.departPerso(7, { iles: 3, gardiens: 2, poids: [{ style }, { style }] }));
  assert.equal(etat.characters.length, 4, `${style} : deux gardiens par joueur`);
  return JSON.stringify([etat.islands.map(i => i.cells), etat.characters]);
});
assert.equal(new Set(drafts).size, STYLES.length, 'trois styles, trois drafts différents');
assert.equal(tour(depart, 0).etat, temoin, "après les drafts, les réglages d'origine doivent revenir");
sortie.log('ok  drafts : valides, différents, sans trace');
process.exit(0);
