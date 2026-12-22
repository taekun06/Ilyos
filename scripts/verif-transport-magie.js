/* TRANSPORT DE COURONNE PAR MAGIE — une couronne posée sur une île peut rentrer
   au village en pivotant avec elle.

     node scripts/verif-transport-magie.js        (sans serveur)

   Partie du 22/10 (tour 26) : l'humain a ramené ainsi la couronne du match,
   l'Expert ne voyait pas le coup. Le banc juge le RÉSULTAT : à la fin du plan,
   une couronne est dans une case de validation du joueur, quel que soit le
   chemin choisi. */

/* RÉSERVE à bas prix (7) : ce banc vérifie que le planner CONNAÎT le coup, pas
   qu'il vaut ses cartes. Au prix normal (PLAN_POIDS.carteConservee), l'Expert
   préfère ici garder ses cartes, et le self-play lui donne raison. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { charger } = require('./moteur-sans-ecran');

// Pris AVANT le chargement : le moteur fait taire le `console` global du jeu.
const sortie = console;
const { etat } = JSON.parse(fs.readFileSync(
  path.join(__dirname, '../tests/positions-defaites/partie-2026-10-22-t26.json'), 'utf8'));

const { selfplay } = charger();

/** Les couronnes du plateau posées dans une case de validation du joueur. */
function couronnesAuVillage(json, joueur) {
  const vue = selfplay.voir(json);
  const cases = new Set(vue.joueurs[joueur].validation.map(([r, c]) => `${r},${c}`));
  return vue.couronnes.filter(a => cases.has(`${a.r},${a.c}`)).length;
}

const joueur = JSON.parse(etat).currentPlayer;
assert.equal(couronnesAuVillage(etat, joueur), 0, 'position de départ : aucune couronne au village');

const rapport = selfplay.analyser(etat, {
  graine: 7,
  budget: { largeurFaisceau: 96, etatsMax: 24000 },
  // carteConservee 7 : voir RÉSERVE en tête du banc.
  poids: { carteConservee: 7, suiteApresRiposte: 0.5, lancerElargi: 1, transportMagie: 1, securiteFacteur: 20 }
});
const apres = selfplay.jouer(etat, rapport.detail, { apercu: true });
assert.ok(!apres.erreur, apres.erreur);
sortie.log(rapport.plan.join('\n'));
assert.ok(couronnesAuVillage(apres.etat, joueur) > 0,
  "l'Expert doit ramener une couronne dans ses cases de validation");
sortie.log('Transport par magie : couronne au village OK');
process.exit(0);
