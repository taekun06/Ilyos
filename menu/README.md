# Nouveau menu ILYOS

Ce dossier est volontairement autonome.

- `menu.css` : apparence, dimensions, HUD et animations.
- `menu.js` : affichage, parallaxe, particules et transition Menu → Duel.
- `menu-config.js` : textes des modes et correspondances avec le jeu.
- `menu-bridge.js` : seul point de contact avec l’ancien écran de configuration et `game.js`.
- `assets/` : images du menu. Vous pouvez remplacer une image en conservant le même nom.

Le cœur du jeu ne doit pas être modifié pour changer l’apparence du menu.

## Menu C (décembre 2026)

- `menu-c.css`, `menu-c.js` : accueil (JOUER au centre d'une bande), écran Jouer
  (4 portes obliques), écrans Campagne / Défis / Apprendre, barre profil · aide ·
  réglages. Couche posée sur `#home` : l'ancienne disposition `.home-layout` est
  masquée mais garde ses boutons (`data-mode`, `data-action`, `#profilBadge`…),
  que `menu-c.js` actionne. Rien de nouveau n'est envoyé au jeu.
- Téléphone : la disposition du menu mobile (4 modes en 2×2, entrées sur deux
  rangées) au style C.
- Maquette de référence : `maquettes/menus-c/` (PR brouillon #232).

Étape 2 (même PR) : la fiche de partie Solo / Duel local / 2 contre 2 est
construite par `frame.js` (`duelHeader`, `selectorField`, `playerNames`) en
boutons côte à côte ; les flèches `[data-step]` restent dans le DOM, masquées,
pour la manette et les tests. La progression, Rotation et En ligne gardent
leur contenu et passent au style C par `menu-c.css` seulement.
