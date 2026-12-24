const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const repositoryRoot = path.resolve(__dirname, '..');
const fragmentsDirectory = path.join(repositoryRoot, 'js', 'game');
const outputPath = path.join(repositoryRoot, 'js', 'game.js');
const fragmentNames = [
  'bootstrap.js',
  'kaykit3d.js',
  'core.js',
  'ai.js',
  'turns.js',
  'audio.js',
  'ui.js',
  'card-rules-physical-reserve.js',
  // Noyaux de règles purs, partagés par le jeu réel et la simulation de l'IA.
  // Placé après card-rules-physical-reserve.js : consumeAvailableActions y est
  // réassigné, et les noyaux doivent appeler la version en vigueur.
  'rules-core.js',
  // Murs étoilés : règles (passage, poussée, magie) appelées par core.js,
  // rules-core.js, ui.js et le planner.
  'murs.js',
  // Portails à la majorité (option rules.portails) : invocation pour 2
  // cartes choisies. Lu par rules-core.js, regles.js, le planner et ui.js.
  'portails.js',
  // Cerveau Expert V2 : s'appuie sur les noyaux de rules-core.js et sur
  // withSimulatedState, donc placé juste après.
  'planner.js',
  // Styles de l'Expert : réglages de PLAN_POIDS prêtés par joueur.
  'styles-cpu.js',
  // Moteur de règles, porte d'entrée unique : légalité, application et
  // événements d'une action donnée en DONNÉE, fin de tour réduite à la règle.
  // Après planner.js, dont il réutilise les noyaux des actions gratuites.
  'regles.js',
  // Autopsie des décisions IA : doit fonctionner en PARTIE RÉELLE, elle ne
  // peut donc pas vivre dans diagnostics.js, qui a vocation à sortir du
  // bundle en fin de chantier. Placée après planner.js, dont elle lit les
  // rapports et l'évaluateur détaillé.
  'autopsie.js',
  // Défaites de l'IA Expert : journal automatique des parties humain contre
  // Expert, bibliothèque et export en un clic. Réutilise l'autopsie.
  'defaites.js',
  // Visionneuse des défaites et relevé des actions une par une : s'appuie sur
  // defaites.js, autopsie.js et planner.js, donc placée après eux.
  'defaites-vue.js',
  // Traces et frise du tour adverse : enveloppe les noyaux de règle et
  // beginTurn, comme defaites-vue.js, donc placée après lui.
  'tour-adverse.js',
  // Mode Rotation (but Balises) : enveloppe beginTurn, startLocalGame,
  // l'évaluation du planner et la sync 3D, donc placé après eux.
  'rotation.js',
  // Couche deckbuilding de la Rotation (marché) : enveloppe les comptes de
  // cartes (après card-rules-physical-reserve.js) et beginTurn/endTurn.
  'rotation-paquet.js',
  // Cartes à pouvoir du marché (Échange, Charge, Grappin…) : s'appuient sur
  // le marché ci-dessus, enveloppent la poussée (Ancre), les clics du
  // plateau, l'aperçu 3D et le tour du CPU.
  'rotation-pouvoirs.js',
  // Couche créatures et œufs : s'appuie sur le marché (butin) ci-dessus.
  'rotation-creatures.js',
  // But Effondrement : enveloppe le passage de tour, les chutes, le HUD,
  // l'évaluation et la sync 3D après les autres fragments de la Rotation.
  'rotation-effondrement.js',
  // But Territoire : enveloppe le passage de tour, la fin au décompte, le
  // HUD, l'évaluation et la sync 3D, comme Effondrement.
  'rotation-territoire.js',
  // But Traversée : enveloppe les noyaux de coups, le passage de tour, le HUD,
  // l'évaluation et la sync 3D.
  'rotation-traversee.js',
  // But Pèlerin (maquette) : enveloppe poussée, chute, passage de tour, HUD,
  // évaluation et sync 3D ; s'appuie sur la flèche et la teinte des créatures.
  'rotation-pelerin.js',
  // But Moisson (maquette) : cristaux nés des îles posées, enveloppe les
  // noyaux de coups, le HUD, l'évaluation et la sync 3D.
  'rotation-moisson.js',
  // But Contrats (maquette 4 joueurs) : enveloppe le passage de tour, les
  // noyaux de magie et de poussée, le score des couronnes, le HUD et
  // l'évaluation, après les autres buts de la Rotation.
  'contrats.js',
  // Le Trône (maquette 4 joueurs) : variante des Balises (rotation.js) ;
  // enveloppe les noyaux de coups, le HUD et les intentions du planner.
  'trone.js',
  // 2 contre 2, tour d'équipe simultané (essai) : enveloppe beginTurn,
  // endTurn, le passage de tour et renderControls après tous les modes.
  'equipe-simul.js',
  // Campagne coop « L'Archipel qui s'éteint » (maquette, acte I) : enveloppe
  // les modes ci-dessus (effondrement, rotation, tour d'équipe).
  'campagne.js',
  // Aventure solo (Grande Traversée) : enveloppe les mêmes points que la
  // campagne (pose, sanctuaire, début de tour, rendu, sync 3D), après elle.
  'aventure.js',
  // Moteur/scénario historique « La Première Ascension ».
  'tutorial.js',
  // Nouvelle première découverte. Réutilise le moteur ci-dessus et conserve
  // l'Ascension via ILYOS_TUTORIAL.startAscension().
  'tutorial-discovery.js',
  // Nouveau parcours « L'Éveil » (docs/TUTORIEL-EVEIL.md). Placé après la
  // découverte : il réassigne tutoStart à son tour et devient l'entrée du
  // bouton TUTORIEL, sans modifier les fragments précédents.
  'tutorial-eveil.js',
  // Cabinet d'énigmes : moteur puis collection. Placé après le tutoriel, dont
  // il réutilise les fabriques de terrain (tutoAddIsland, tutoRender) et les
  // verrous de caméra ; puzzle-levels.js ne contient que des données et doit
  // suivre le moteur qui déclare le tableau PUZZLES.
  'puzzle.js',
  'puzzle-levels.js',
  // Mode Boucles : sanctuaires solo où chaque boucle ajoute un écho qui
  // rejoue tes ordres. Réutilise les mêmes fabriques que les puzzles.
  'boucles.js',
  // Quick : apprendre toutes les règles en quelques scènes, à la souris.
  // Mêmes fabriques que les énigmes (tutoAddIsland, tutoRender).
  'quick.js',
  // La Table d'os : duel contre Ossian, le squelette, en cinq manches qui
  // ajoutent chacune une règle. Enveloppe startLocalGame, beginTurn et
  // renderAll après la campagne, et les limites (île, vol) du moteur.
  'table-os.js',
  // Profil du joueur : XP et niveau. N'appelle que des fonctions déjà
  // déclarées ; l'écran de fin, les puzzles et les tutoriels l'appellent.
  'progression.js',
  // Écran de fin en deux temps et célébration de la couronne validée.
  // Lit la progression, les énigmes et les Boucles : placé après eux.
  'fin-partie.js',
  // Couche manette : purement additive, elle n'appelle que des fonctions
  // deja definies (dispatchKayKitClick, handleCancelButton, zoomKayKitCamera).
  // Placee en dernier pour que son IIFE s'execute quand tout est declare.
  'gamepad.js',
  // Raccourcis clavier : meme principe que la manette, clique le dock.
  'clavier.js',
  // Menus de départ du Duel symétrique et du Personnalisé : appelés par
  // core.js (openSymmetricSetupOverlay) une fois la page chargée. Placé
  // avant diagnostics.js, dont le code de démarrage peut rouvrir l'écran.
  'menu-duels.js',
  'diagnostics.js',
];

const rebuilt = Buffer.concat(
  fragmentNames.map(fragmentName => fs.readFileSync(path.join(fragmentsDirectory, fragmentName)))
);

// Parsing the assembled source catches broken fragment boundaries before comparison or writing.
new Function(rebuilt.toString('utf8'));

const digest = buffer => crypto.createHash('sha256').update(buffer).digest('hex');
const writeRequested = process.argv.includes('--write');

if (writeRequested) {
  const current = fs.existsSync(outputPath) ? fs.readFileSync(outputPath) : null;
  if (!current || !current.equals(rebuilt)) fs.writeFileSync(outputPath, rebuilt);
  console.log(`Built js/game.js (${rebuilt.length} bytes, sha256 ${digest(rebuilt)}).`);
  process.exit(0);
}

if (!fs.existsSync(outputPath)) {
  console.error('js/game.js is missing. Run: node scripts/build-game.js --write');
  process.exit(1);
}

const current = fs.readFileSync(outputPath);
if (!current.equals(rebuilt)) {
  console.error('js/game.js differs from its source fragments. Run: node scripts/build-game.js --write');
  console.error(`expected sha256 ${digest(rebuilt)}`);
  console.error(`actual   sha256 ${digest(current)}`);
  process.exit(1);
}

console.log(`js/game.js matches all ${fragmentNames.length} fragments byte-for-byte (sha256 ${digest(current)}).`);
