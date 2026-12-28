# Assets ILYOS — catalogue de travail

Relevé initial du 7 septembre 2026 : **801 fichiers / 81,00 Mo dans `assets/`** ;
**810 fichiers / 83,19 Mo** en incluant `menu/assets/` et `vendor/`.
Mo = 1 000 000 octets. C'est le stockage local, pas le téléchargement initial.

Actualiser : `npm run assets:audit`. Sortie exploitable par un outil :
`node scripts/audit-assets.js --json`. L'inventaire ne modifie aucun asset.

## Ressources gratuites à privilégier

| Source | Usage dans ILYOS | Condition |
|---|---|---|
| [KayKit Adventurers](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0) | Gardiens, accessoires, animations ; cohérence avec l'existant | Pack public CC0 ; distinguer les éditions EXTRA payantes |
| [KayKit Skeletons](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0) | Variantes déjà présentes | Pack public CC0 |
| [KayKit Medieval Hexagon](https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0) | Bâtiments et accessoires du plateau | Pack public CC0 |
| [Kenney Interface Sounds](https://kenney.nl/assets/interface-sounds) | Sélection, boutons et retours d'action | CC0 indiqué sur la fiche |
| [Cloudy Skyboxes](https://screamingbrainstudios.itch.io/cloudy-skyboxes-pack) | Ciels déjà intégrés ; variantes locales disponibles | CC0, historique dans `assets/sky/LICENSE.txt` |
| [Poly Haven](https://polyhaven.com/license) | HDRI/textures si besoin précis | Assets CC0 ; sélectionner de petites résolutions adaptées au web |

Pour commencer, réutiliser KayKit et les ciels locaux. Télécharger seulement les
éléments retenus ; un gros catalogue importé ne rend pas automatiquement le jeu meilleur.

## Provenance des fichiers déjà présents

Les liens de packs ci-dessus correspondent aux origines déclarées par le code.
Ils ne constituent pas une vérification fichier par fichier de toutes les variantes.

| Chemin | Provenance / état du relevé |
|---|---|
| `assets/kaykit/characters`, `adventurerAssets`, `adventurerTextures` | Pack Adventurers référencé dans `kaykit3d.js`. Retrouver l'archive/version exacte des variantes locales avant redistribution isolée |
| `assets/kaykit/skeletonCharacters` | Pack Skeletons référencé dans `kaykit3d.js` |
| `assets/kaykit/medieval`, `medievalTextures` | Pack Medieval Hexagon référencé dans `kaykit3d.js` |
| `assets/kaykit/forestNature`, `blockBits` | Origine exacte et preuve locale à compléter ; ne pas attribuer une licence par le seul nom du dossier |
| `assets/sky/sky-band-*` | Source et transformations consignées dans `assets/sky/LICENSE.txt` |
| `assets/sky/ilyos-horizon-*` | Images générées pour ILYOS d'après le même fichier de provenance |
| `assets/sky/source/*`, atlas et manifeste | Pipeline local `scripts/build-horizon-islands.js` ; historique de génération à compléter |
| `assets/collection/heros-*.webp`, `portrait-*.webp` | Portraits rendus le 2026-10-01 depuis les modèles locaux des packs Adventurers et Skeletons (CC0) avec `three.min.js` ; accessoires réduits à une arme et un bouclier par héros. Servent aux cartes de la Collection du menu et au HUD (`portrait-*`) quand le joueur change de gardien |
| `assets/collection/iles-herbe.webp`, `iles-archipel.webp` | Captures du plateau du jeu (2026-10-09), recadrées en 480×300 : îles d'herbe KayKit (CC0) et Archipel de pierre (textures Poly Haven CC0 ci-dessous). Vignettes de la catégorie « Îles » de la Collection et de la piste de saison |
| `assets/cartes/deplacer-2.webp`, `pousser-2.webp`, `magie.webp`, `dos.webp` | Planche de cartes fournie par Taekun (propriétaire du jeu) le 2026-11-02 dans le fil de projet « pioche » ; original 1774×887 conservé hors dépôt (`/mnt/project-files/cartes/reference-taekun.png`). Chaque carte détourée (masque du cadre or, fond transparent) et enregistrée en WebP qualité 84, taille d'origine (~416×680). Faces et dos des cartes d'action (`css/card-art-v12.css`, piles du dock, panneaux pioche/défausse). Texte de l'effet dessiné dans l'image : le changer impose une nouvelle image. Icônes du médaillon de Déplacer et Pousser repeintes le 2026-11-02 avec celles du jeu (empreintes, flèche + étoile), d’où le suffixe `-2` (cache des assets dans `sw.js`) |
| `assets/cartes/kaykit/*.webp` (`deplacer-face`, `pousser-gazon`, `magie-gazon`) | Faces par défaut des cartes d’action depuis le 2026-11-02 (`?cartes=planche` remet celles de la planche) : cadres des cartes de Taekun dont la fenêtre d'illustration est évidée, avec derrière des rendus KayKit (modèles du dépôt, three r128) sur les îles façon `?iles=gazon` de la PR #173 (plaque `tileLow_forest` + pointes `mountain_*` renversées). Sources : `/mnt/project-files/cartes/sources/` (`trou.py`, `render2.html`, `render2.js`, `cartes.html`, `rendre.js`) |
| `assets/progression/ilot-*.webp` | Îlots rendus le 2026-11-02 avec `three.min.js` : bâtiments et arbres du pack Medieval Hexagon local (CC0, variantes jaunes) posés sur un socle hexagonal et une coque de roche dessinés en code, vue orthographique, fond transparent, 256×256. Offrande du jour (le hameau de la semaine) et piste de saison du panneau Progression (`menu/frame.js`) |
| `menu/assets/c/*.webp` | Emblèmes gravés d'or sur fond de nuit, dessinés en SVG dans le code (aucune image source, aucune IA) puis rendus en 800×1290 avec Chromium le 2026-12-19/28 (fil « Améliorer complètement les menus », style A choisi par Taekun). Portes des écrans Campagne, Défis et Apprendre du menu C (`menu/menu-c.js`). Générateur : `/mnt/project-files/menus-refonte/peintures/outil/` (gen.js, emb.js) |
| `assets/duels/<setup>-<taille>.webp`, `vide-<taille>.webp` | Captures du plateau du jeu (2026-10-26, KayKit CC0), HUD masqué, recadrées 1410×720 à partir de (95, 85) sur une fenêtre 1600×900 puis réduites à 1128×576 : une photo par setup du Duel symétrique et par taille (11, 13), plus le plateau vide. Depuis le 2026-11-04, aussi `<setup>Defense-<taille>.webp` (version Défense, équipes échangées) et `grandLarge11-11.webp`, prises de la même façon. Photos du menu du duel et du terrain de départ du Personnalisé (`js/game/menu-duels.js`). À reprendre quand un setup change : le nom ne change pas, donc incrémenter `ILYOS_ASSET_CACHE` dans `sw.js` |
| `assets/pierre/dalle-*.jpg` | Poly Haven « Marble Rock 01 » (Amal Kumar), https://polyhaven.com/a/marble_rock_01, CC0, téléchargé le 2026-10-06 : couleur et normale 1k réduites à 512 px. Grain des dalles des îles (« Archipel de pierre ») ; la teinte et la mousse sont ajoutées dans `kaykit3d.js` |
| `assets/pierre/falaise-*.jpg` | Poly Haven « Marble Cliff 04 » (Amal Kumar), https://polyhaven.com/a/marble_cliff_04, CC0, téléchargé le 2026-10-06 : normale 1k réduite à 512 px ; couleur passée en niveaux de gris (+15 % de contraste) pour être teintée en jeu. Flancs des dalles et roche des coques d'îles |
| `assets/pierre/herbe-*.jpg` | Poly Haven « Leafy Grass » (Charlotte Baglioni), https://polyhaven.com/a/leafy_grass, CC0, téléchargé le 2026-10-07 : couleur et normale 1k réduites à 512 px. Brins de l'herbe qui gagne les dalles ; le vert est imposé par la variante dans `kaykit3d.js` |
| `assets/kaykit/dungeon/*` | KayKit Dungeon Pack 1.1 FREE (Kay Lousberg), https://kaylousberg.itch.io/kaykit-dungeon-pack, CC0 (`License.txt` copié), téléchargé le 2026-11-01 : `floor_foundation_allsides`, `floor_tile_small*` et `dungeon_texture.png` sans modification. Maquette d'îles `?iles=pierre` (socle + dalle par case), non active par défaut |
| `assets/kaykit/legacy/tileLow_forest.glb` | (Legacy) KayKit Mini-Game Variety Pack 1.2 (Kay Lousberg), https://kaylousberg.itch.io/kay-kit-mini-game-variety-pack, CC0 (`License-MiniGameVariety.txt` copié), téléchargé le 2026-11-01, fichier `tileLow_forest.gltf.glb` renommé. Maquette d'îles `?iles=gazon` (plaque d'herbe recolorée en jeu), non active par défaut |
| `assets/kaykit/skeletonCharacters/Skeleton_Rogue.glb`, `Skeleton_Mage.glb` | KayKit Skeletons (CC0), déjà présents. Depuis le 2026-11-01, aussi modèles des créatures de la Rotation (Loup, Vase), teintés vert lichen en jeu par `js/game/rotation-creatures.js` ; fichiers inchangés |
| `assets/audio/lancement.ogg`, `lancement.m4a` | Morceau « Lancement Ilyos » fourni par Taekun (propriétaire du jeu) le 2026-11-04 dans le fil « Ajouter le son de lancement » (vidéo MP4 à image noire, 56 s). Piste audio extraite avec ffmpeg, sans autre retouche : Opus 64 kb/s en Ogg (Chrome, Firefox, Edge) et AAC 96 kb/s en M4A (Safari). Joué une fois sur le menu au premier geste du joueur (`js/game/audio.js`, « Thème de lancement ») ; licence des droits du morceau à confirmer par Taekun avant redistribution isolée |
| `assets/icone-192.png`, `icone-512.png`, `icone-apple-180.png`, `/favicon.ico` | Image « Emblème céleste Ilyos-Taekun.fr » fournie par Taekun le 2026-11-08 (fil « Ajouter un logo et refaire l'icône »), 1254 px ; coins arrondis rendus transparents (rayon 200 px) puis réductions LANCZOS 512/192/180 et ICO 48/32/16. Original : `/mnt/project-files/icone-logo/embleme-celeste-source.png`. L'ancienne couronne reste dans `assets/icone.svg` (plus référencée) |
| `assets/hud`, `assets/image-*`, icônes et `menu/assets/*` | Provenance détaillée à compléter ; ne pas les déclarer CC0 par défaut |
| `vendor/*` | Bibliothèques embarquées ; conserver leurs notices, distinctes des licences des images/modèles |

Pour chaque ajout, noter : chemin final, auteur, URL précise, version/date,
licence/preuve, transformation et rôle dans le jeu. Aucune licence globale des
assets n'est déduite du statut du code du dépôt.

## Circuit d'intégration

1. Choisir une fonction visible : gardien, décor, bouton ou son. Garder la palette,
   les silhouettes lisibles et l'échelle des ressources existantes.
2. Prévisualiser le modèle dans VS Code avec glTF Tools, puis vérifier textures,
   squelette, clips d'animation, origine et orientation.
3. Conserver les sources ; exporter une copie destinée au jeu avec un nom clair.
   Éviter les variantes inutilisées dans le chargement initial.
4. Intégrer dans le système de chargement existant, puis comparer en jeu : pose,
   marche, rotation, chute, ombres, contours et point de vue caméra.
5. Mesurer le poids chargé, le temps d'ouverture et la fluidité dans le navigateur.
   Les personnages sont actuellement les fichiers individuels les plus lourds
   (environ 3,6 à 4,9 Mo). Leur taille seule ne révèle pas leur coût GPU.
6. Si l'URL d'un asset change de contenu, gérer son nom/version et le cache `sw.js`
   avant publication. Le serveur local envoie déjà des en-têtes sans cache.

## Optimisation : compatibilité d'abord

Le jeu utilise Three.js r128 et des chargeurs embarqués. Une compression glTF
moderne peut demander un décodeur ou une extension absente du jeu. Tester chaque
transformation sur une copie ; ne pas lancer une optimisation destructive globale.
[glTF Transform](https://gltf-transform.dev/) propose notamment déduplication,
redimensionnement de textures et compression ; le choix doit suivre les capacités
du chargeur réellement utilisé. Aucun changement de format n'a été appliqué ici.

## Campagne coop : images des actes

`assets/campagne/acte-*.webp` (portrait, téléphone) et `assets/campagne/large-*.webp`
(paysage, PC) sont des captures du jeu lui-même (premier chapitre de chaque acte,
interface masquée), faites en décembre 2026 pour les écrans de la campagne. Aucune
source extérieure : même licence que le reste du jeu (modèles KayKit CC0, décor du jeu).
