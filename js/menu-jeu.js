/* ILYOS — MENU DE JEU (en partie)

   Remplace le petit popover ⚙ par un vrai menu plein écran : colonne de
   navigation (Reprendre, onglets de réglages, Règles, Revue IA, Quitter) et
   panneau d'onglets (Partie, Caméra, Audio, Graphismes).

   Rien n'est recréé : le menu EST #hudV2GearPopover, restructuré une fois au
   démarrage. Les contrôles réels (boutons data-hud-render / data-hud-camera,
   #rulesBtn, #newGameBtn, #revueIaBtn, #soundMenu et ses curseurs, sélecteurs
   de ciel, réglages de pioche) sont DÉPLACÉS dans la nouvelle mise en page avec
   leurs identifiants et leurs écouteurs. Conséquences voulues :
   - la délégation de clics posée sur #hudV2GearPopover (js/game/diagnostics.js)
     continue de piloter rendu, caméra, ciel et infos techniques ;
   - les règles de masquage du tutoriel et des énigmes (#gameScreen.puzzle-on
     #newGameBtn, [data-hud-render]…) s'appliquent toujours, le menu restant
     dans #gameScreen ;
   - ouvrir/fermer passe toujours par #hudV2GearBtn (toggleHudV2Drawer), relayé
     par le bouton MENU du HUD organique (#ov2Gear).
   Aucune règle de jeu ici. Styles : css/menu-jeu.css. */
(function () {
  if (window.__ILYOS_MENU_JEU__) return;
  window.__ILYOS_MENU_JEU__ = true;

  const $ = id => document.getElementById(id);
  const ONGLET_CLE = 'ilyosMenuJeuOnglet';
  const ONGLETS = [
    { id: 'partie', titre: 'Partie', icone: '<path d="M5 19V9l7-5 7 5v10H5Z"/><path d="M10 19v-5h4v5"/>' },
    { id: 'camera', titre: 'Caméra', icone: '<rect x="3" y="7" width="13" height="11" rx="2"/><path d="m16 11 5-3v9l-5-3"/>' },
    { id: 'audio', titre: 'Audio', icone: '<path d="M4 10v4h4l5 4V6L8 10H4Z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>' },
    { id: 'graphismes', titre: 'Graphismes', icone: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>' }
  ];
  const svg = contenu => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${contenu}</svg>`;

  let menu = null;
  let construit = false;
  let dernierFocus = null;

  function lireOnglet() {
    try { return localStorage.getItem(ONGLET_CLE) || 'partie'; } catch (_) { return 'partie'; }
  }
  function retenirOnglet(id) {
    try { localStorage.setItem(ONGLET_CLE, id); } catch (_) { /* choix de session seulement */ }
  }

  function section(titre, aide) {
    const bloc = document.createElement('section');
    bloc.className = 'mj-section';
    bloc.innerHTML = `<h3 class="mj-section-titre">${titre}</h3>${aide ? `<p class="mj-aide">${aide}</p>` : ''}`;
    return bloc;
  }

  function deplacer(noeud, cible) {
    if (noeud && cible && noeud.parentElement !== cible) cible.appendChild(noeud);
    return noeud;
  }

  /* Réglages de la pioche détaillée (PR « pioche », js/card-cycle-animation-v10.js).
     Ils sont écrits dans #soundMenu ; on les range dans l'onglet Partie dès
     qu'ils existent. Sans eux, la section reste masquée. */
  function rangerPioche() {
    const page = menu?.querySelector('[data-mj-page="partie"] .mj-section-pioche');
    if (!page) return;
    ['piocheModeSelect', 'piocheStyleSelect'].forEach(id => {
      const label = $(id)?.closest('label');
      if (label) deplacer(label, page).classList.add('mj-champ');
    });
    page.hidden = !page.querySelector('select');
  }

  function construire() {
    menu = $('hudV2GearPopover');
    if (!menu || construit) return !!menu;
    construit = true;

    const renduGrille = menu.querySelector('.hud-v2-popover-render-grid');
    const renduAide = menu.querySelector('.hud-v2-coordinate-help');
    const cameraGrille = menu.querySelector('.hud-v2-popover-camera-grid');
    const techToggle = $('hudV2TechToggle');
    const techInfo = $('hudV2TechInfo');
    const cielToggle = $('hudV2SkyToggle');
    const cielPanneau = $('hudV2SkyPanel');
    const soundMenu = $('soundMenu');
    const actions = ['rulesBtn', 'revueIaBtn', 'newGameBtn'].map($).filter(Boolean);

    menu.classList.add('mj-menu');
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-modal', 'true');
    menu.setAttribute('aria-label', 'Menu de la partie');

    const fond = document.createElement('div');
    fond.className = 'mj-fond';
    fond.dataset.mjFermer = '';

    const coque = document.createElement('div');
    coque.className = 'mj-coque';
    coque.innerHTML = `
      <aside class="mj-nav">
        <header class="mj-entete">
          <span class="mj-marque">ILYOS</span>
          <strong class="mj-titre">Menu</strong>
          <span class="mj-contexte" id="mjContexte"></span>
        </header>
        <button type="button" class="mj-reprendre" data-mj-fermer>
          ${svg('<path d="M8 5v14l11-7L8 5Z" fill="currentColor"/>')}
          <span class="mj-reprendre-jeu">Reprendre</span><span class="mj-reprendre-accueil">Retour à l’accueil</span><kbd>Échap</kbd>
        </button>
        <div class="mj-nav-label">Réglages</div>
        <div class="mj-onglets" role="tablist" aria-label="Réglages">
          ${ONGLETS.map(o => `<button type="button" role="tab" class="mj-onglet" id="mjOnglet-${o.id}" data-mj-onglet="${o.id}" aria-controls="mjPage-${o.id}">${svg(o.icone)}<span>${o.titre}</span></button>`).join('')}
        </div>
        <div class="mj-nav-actions"></div>
      </aside>
      <div class="mj-panneau">
        ${ONGLETS.map(o => `<div class="mj-page" role="tabpanel" id="mjPage-${o.id}" data-mj-page="${o.id}" aria-labelledby="mjOnglet-${o.id}" hidden><h2 class="mj-page-titre">${o.titre}</h2></div>`).join('')}
      </div>
      <button type="button" class="mj-fermer" data-mj-fermer aria-label="Fermer le menu">×</button>`;

    const page = id => coque.querySelector(`[data-mj-page="${id}"]`);

    // PARTIE : rendu du plateau, pioche, commandes.
    const rendu = section('Rendu du plateau', 'La 3D montre l’archipel ; la 2D tactique offre une lecture à plat, case par case.');
    rendu.classList.add('mj-section-rendu');
    deplacer(renduGrille, rendu);
    deplacer(renduAide, rendu);
    page('partie').appendChild(rendu);
    const pioche = section('Cartes', 'Présentation de la pioche en début de tour.');
    pioche.classList.add('mj-section-pioche');
    pioche.hidden = true;
    page('partie').appendChild(pioche);
    const commandes = section('Commandes');
    /* Sur un écran tactile, ni clavier ni molette : on décrit les gestes. */
    const tactile = window.matchMedia?.('(hover: none) and (pointer: coarse)')?.matches;
    if (tactile) commandes.insertAdjacentHTML('beforeend', `
      <dl class="mj-commandes">
        <div><dt><kbd>Toucher</kbd></dt><dd>Jouer une case, une action</dd></div>
        <div><dt><kbd>Glisser</kbd></dt><dd>Tourner autour du plateau</dd></div>
        <div><dt><kbd>Pincer</kbd></dt><dd>Zoomer</dd></div>
        <div><dt><kbd>Deux doigts</kbd></dt><dd>Déplacer la vue</dd></div>
        <div><dt><kbd>↺</kbd> <kbd>↻</kbd></dt><dd>Tourner l’île à poser</dd></div>
        <div><dt><kbd>Caméra</kbd></dt><dd>Onglet ci-dessus : revenir à la vue de face</dd></div>
      </dl>`);
    else commandes.insertAdjacentHTML('beforeend', `
      <dl class="mj-commandes">
        <div><dt><kbd>Clic</kbd></dt><dd>Jouer une case, une action</dd></div>
        <div><dt><kbd>A</kbd> <kbd>Z</kbd> <kbd>E</kbd> <kbd>R</kbd></dt><dd>Île, Déplacer, Pousser, Magie</dd></div>
        <div><dt><kbd>Tab</kbd></dt><dd>Gardien suivant</dd></div>
        <div><dt><kbd>Entrée</kbd></dt><dd>Fin du tour</dd></div>
        <div><dt><kbd>Retour</kbd></dt><dd>Annuler le dernier coup (aussi <kbd>Ctrl</kbd> <kbd>Z</kbd>)</dd></div>
        <div><dt><kbd>Q</kbd> <kbd>S</kbd> <kbd>F</kbd></dt><dd>Tourner, retourner l’île à poser</dd></div>
        <div><dt><kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd></dt><dd>Tourner, incliner la caméra</dd></div>
        <div><dt><kbd>Espace</kbd></dt><dd>Revenir à la vue de face</dd></div>
        <div><dt><kbd>Molette</kbd></dt><dd>Zoomer</dd></div>
        <div><dt><kbd>V</kbd></dt><dd>Vue 2D, plateau à plat</dd></div>
        <div><dt><kbd>M</kbd> <kbd>D</kbd></dt><dd>Menu, défausse</dd></div>
        <div><dt><kbd>Échap</kbd></dt><dd>Annuler la sélection en cours, ouvrir ou fermer ce menu</dd></div>
      </dl>`);
    page('partie').appendChild(commandes);
    /* Au doigt : voir le résultat d'une poussée ou d'une magie avant de la
       jouer (js/mobile-input-v1.js, ILYOS_APERCU_TACTILE). */
    if (tactile) {
      const toucher = section('Toucher', 'Poussée et magie : le 1er toucher montre le résultat, le 2e sur la même case le joue.');
      toucher.insertAdjacentHTML('beforeend', `
        <div class="mj-grille-chocs">
          <button type="button" class="mj-choix" data-mj-apercu><b>Aperçu avant de jouer</b><small>Désactivé : un toucher joue tout de suite</small></button>
          <button type="button" class="mj-choix" data-mj-interface-tel><b>Interface une main</b><small>Désactivée : l'interface d'avant, avec les noms et la consigne</small></button>
          <button type="button" class="mj-choix" data-mj-glisser><b>Glisser les gardiens</b><small>Désactivé : toucher le gardien, puis toucher la case</small></button>
        </div>`);
      /* Interface téléphone « une main » (css/portrait-mobile.css, fin du
         fichier) : même clé que js/version-bootstrap.js, qui la pose au
         chargement. */
      const boutonTel = toucher.querySelector('[data-mj-interface-tel]');
      const majTel = () => boutonTel.setAttribute('aria-pressed', String(window.ILYOS_INTERFACE_TEL ? window.ILYOS_INTERFACE_TEL.active() : true));
      boutonTel.addEventListener('click', () => {
        window.ILYOS_INTERFACE_TEL?.regler(!window.ILYOS_INTERFACE_TEL.active());
        majTel();
      /* Glisser les gardiens (js/mobile-input-v1.js, ILYOS_GESTES). */
      const boutonGlisser = toucher.querySelector('[data-mj-glisser]');
      const glisserActif = () => window.ILYOS_GESTES ? window.ILYOS_GESTES.glisser()
        : (() => { try { return localStorage.getItem('ilyosGestes') !== 'toucher'; } catch (_) { return true; } })();
      const majGlisser = () => boutonGlisser.setAttribute('aria-pressed', String(glisserActif()));
      boutonGlisser.addEventListener('click', () => {
        const voulu = !glisserActif();
        if (window.ILYOS_GESTES) window.ILYOS_GESTES.regler(voulu);
        else { try { localStorage.setItem('ilyosGestes', voulu ? 'glisser' : 'toucher'); } catch (_) {} }
        majGlisser();
      });
      majGlisser();
      });
      majTel();
      const bouton = toucher.querySelector('[data-mj-apercu]');
      /* Même clé que mobile-input-v1.js, qui peut se charger après ce menu. */
      const actif = () => { try { return localStorage.getItem('ilyosApercuTactile') !== 'off'; } catch (_) { return true; } };
      const maj = () => bouton.setAttribute('aria-pressed', String(actif()));
      bouton.addEventListener('click', () => {
        const voulu = !actif();
        if (window.ILYOS_APERCU_TACTILE) window.ILYOS_APERCU_TACTILE.regler(voulu);
        else { try { localStorage.setItem('ilyosApercuTactile', voulu ? 'on' : 'off'); } catch (_) {} }
        maj();
      });
      maj();
      page('partie').appendChild(toucher);
    }

    /* AIDER ILYOS : signalements et victoires contre l'Expert (js/retours.js). */
    {
      const aider = section('Aider ILYOS', 'Ton message ou ta partie arrive directement chez Taekun.');
      aider.insertAdjacentHTML('beforeend', `
        <div class="mj-grille-chocs">
          <button type="button" class="mj-choix" data-mj-signaler><b>Signaler un bug ou donner un avis</b><small>Ouvre un petit formulaire</small></button>
          <button type="button" class="mj-choix" data-mj-victoires><b>Envoyer mes victoires contre l'Expert</b><small>Pour rendre le CPU plus fort</small></button>
        </div>`);
      aider.querySelector('[data-mj-signaler]').addEventListener('click', () => window.ILYOS_RETOURS?.ouvrir());
      const victoires = aider.querySelector('[data-mj-victoires]');
      const majVictoires = () => victoires.setAttribute('aria-pressed', String(window.ILYOS_RETOURS ? window.ILYOS_RETOURS.victoiresAutorisees() : true));
      victoires.addEventListener('click', () => {
        window.ILYOS_RETOURS?.reglerVictoires(!window.ILYOS_RETOURS.victoiresAutorisees());
        majVictoires();
      });
      majVictoires();
      page('partie').appendChild(aider);
    }

    // CAMÉRA : AUTO/LIBRE sont des modes, FACE/ISO des recadrages ponctuels.
    const camera = section('Caméra', 'Le choix s’applique aussitôt et referme le menu.');
    deplacer(cameraGrille, camera);
    const descriptions = {
      auto: 'Suit l’action',
      free: 'Vous gardez la main',
      front: 'Recadrer de face',
      iso: 'Recadrer en 3/4'
    };
    cameraGrille?.querySelectorAll('[data-hud-camera]').forEach(bouton => {
      const cle = bouton.dataset.hudCamera;
      const nom = bouton.textContent.trim();
      bouton.innerHTML = `<b>${nom}</b><small>${descriptions[cle] || ''}</small>`;
      bouton.classList.add('mj-choix');
    });
    renduGrille?.querySelectorAll('[data-hud-render]').forEach(bouton => {
      const nom = bouton.textContent.trim();
      const detail = bouton.dataset.hudRender === '2d' ? 'Vue à plat, coordonnées' : 'Archipel en relief';
      bouton.innerHTML = `<b>${nom}</b><small>${detail}</small>`;
      bouton.classList.add('mj-choix');
    });
    page('camera').appendChild(camera);

    // AUDIO : le panneau son existant, avec ses curseurs et son banc d'écoute.
    if (soundMenu) {
      soundMenu.classList.add('mj-son');
      page('audio').appendChild(soundMenu);
    }

    // GRAPHISMES : ciel et horizon, puis infos techniques.
    const ciel = section('Ciel et horizon');
    deplacer(cielToggle, ciel);
    deplacer(cielPanneau, ciel);
    [['hudV2SkyVariant', 'Ciel'], ['hudV2Horizon', 'Horizon lointain']].forEach(([id, nom]) => {
      const champ = ciel.querySelector(`#${id}`);  // pas encore dans le document
      if (!champ || champ.closest('label')) return;
      const label = document.createElement('label');
      label.className = 'mj-champ';
      label.innerHTML = `<span>${nom}</span>`;
      champ.replaceWith(label);
      label.appendChild(champ);
    });
    page('graphismes').appendChild(ciel);

    // PLATEAU : voile sur le ciel visible derrière les cases
    // (js/game/kaykit3d.js, ILYOS_VOILE_PLATEAU). « Léger » par défaut.
    const plateau = section('Plateau', 'Assombrir le ciel derrière les cases pour les faire ressortir.');
    const plateauGrille = document.createElement('div');
    plateauGrille.className = 'mj-grille-voile';
    plateauGrille.innerHTML = [['sans', 'Sans', 'Ciel intact'], ['leger', 'Léger', 'Par défaut'], ['moyen', 'Moyen', 'Plus marqué']]
      .map(([n, titre, sous]) => `<button type="button" class="mj-choix" data-mj-voile="${n}"><b>${titre}</b><small>${sous}</small></button>`).join('');
    const majVoile = () => {
      const niveau = window.ILYOS_VOILE_PLATEAU?.niveau?.();
      plateauGrille.querySelectorAll('[data-mj-voile]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mjVoile === niveau)));
    };
    plateauGrille.addEventListener('click', e => {
      const bouton = e.target.closest('[data-mj-voile]');
      if (!bouton || !window.ILYOS_VOILE_PLATEAU) return;
      window.ILYOS_VOILE_PLATEAU.regler(bouton.dataset.mjVoile);
      majVoile();
    });
    majVoile();
    plateau.appendChild(plateauGrille);
    page('graphismes').appendChild(plateau);

    // COULEURS DES ÎLES : une teinte d'herbe par île
    // (js/game/kaykit3d.js, ILYOS_COULEURS_ILES). Désactivé par défaut.
    const couleursIles = section('Couleurs des îles', 'Donner à chaque île sa propre teinte pour les distinguer d’un coup d’œil.');
    const couleursGrille = document.createElement('div');
    couleursGrille.className = 'mj-grille-chocs';
    couleursGrille.innerHTML = [['0', 'Herbe unie', 'Par défaut'], ['1', 'Une teinte par île', 'Îles plus faciles à repérer']]
      .map(([n, titre, sous]) => `<button type="button" class="mj-choix" data-mj-couleurs-iles="${n}"><b>${titre}</b><small>${sous}</small></button>`).join('');
    const majCouleursIles = () => {
      const actif = window.ILYOS_COULEURS_ILES?.actif?.() ? '1' : '0';
      couleursGrille.querySelectorAll('[data-mj-couleurs-iles]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mjCouleursIles === actif)));
    };
    couleursGrille.addEventListener('click', e => {
      const bouton = e.target.closest('[data-mj-couleurs-iles]');
      if (!bouton || !window.ILYOS_COULEURS_ILES) return;
      window.ILYOS_COULEURS_ILES.regler(bouton.dataset.mjCouleursIles === '1');
      majCouleursIles();
    });
    majCouleursIles();
    couleursIles.appendChild(couleursGrille);
    page('graphismes').appendChild(couleursIles);

    // DALTONIENS : teintes adaptées + symboles des couleurs
    // (js/game/bootstrap.js, ILYOS_DALTONIEN). Désactivé par défaut.
    const daltonien = section('Couleurs pour daltoniens', 'Des teintes qui ne se confondent pas, et une forme par couleur dans les énigmes. Prend effet à la partie suivante.');
    const daltonienGrille = document.createElement('div');
    daltonienGrille.className = 'mj-grille-chocs';
    daltonienGrille.innerHTML = [['0', 'Couleurs d’origine', 'Par défaut'], ['1', 'Teintes + symboles', 'Pour les daltoniens']]
      .map(([n, titre, sous]) => `<button type="button" class="mj-choix" data-mj-daltonien="${n}"><b>${titre}</b><small>${sous}</small></button>`).join('');
    const majDaltonien = () => {
      const actif = window.ILYOS_DALTONIEN?.actif?.() ? '1' : '0';
      daltonienGrille.querySelectorAll('[data-mj-daltonien]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mjDaltonien === actif)));
    };
    daltonienGrille.addEventListener('click', e => {
      const bouton = e.target.closest('[data-mj-daltonien]');
      if (!bouton || !window.ILYOS_DALTONIEN) return;
      window.ILYOS_DALTONIEN.regler(bouton.dataset.mjDaltonien === '1');
      majDaltonien();
    });
    majDaltonien();
    daltonien.appendChild(daltonienGrille);
    page('graphismes').appendChild(daltonien);

    // MODE BALISES : trônes (par défaut) ou balises carrées d'origine
    // (js/game/rotation.js, ILYOS_BALISES_STYLE).
    const balises = section('Mode Balises', 'L’apparence des balises à tenir.');
    const balisesGrille = document.createElement('div');
    balisesGrille.className = 'mj-grille-chocs';
    balisesGrille.innerHTML = [['trone', 'Trônes', 'Par défaut, le gardien s’y assoit'], ['balise', 'Balises', 'Cadres carrés d’origine']]
      .map(([n, titre, sous]) => `<button type="button" class="mj-choix" data-mj-balises="${n}"><b>${titre}</b><small>${sous}</small></button>`).join('');
    const majBalises = () => {
      const style = window.ILYOS_BALISES_STYLE?.style?.() || 'trone';
      balisesGrille.querySelectorAll('[data-mj-balises]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mjBalises === style)));
    };
    balisesGrille.addEventListener('click', e => {
      const bouton = e.target.closest('[data-mj-balises]');
      if (!bouton || !window.ILYOS_BALISES_STYLE) return;
      window.ILYOS_BALISES_STYLE.regler(bouton.dataset.mjBalises);
      majBalises();
    });
    majBalises();
    balises.appendChild(balisesGrille);
    page('graphismes').appendChild(balises);

    // CHOCS : secousse de caméra et vibration au moment des coups forts
    // (js/game/kaykit3d.js, KAYKIT_CHOCS). Sans coût de rendu.
    const chocs = section('Chocs', 'Le poids des coups : poussées, chutes, couronnes volées.');
    const chocsGrille = document.createElement('div');
    chocsGrille.className = 'mj-grille-chocs';
    chocsGrille.innerHTML = `
      <button type="button" class="mj-choix" data-mj-choc="secousses"><b>Secousses</b><small>La caméra tremble à l’impact</small></button>
      <button type="button" class="mj-choix" data-mj-choc="vibrations"><b>Vibrations</b><small>Sur téléphone compatible</small></button>`;
    const majChocs = () => {
      const reglages = window.ILYOS_CHOCS?.reglages?.() || {};
      chocsGrille.querySelectorAll('[data-mj-choc]').forEach(bouton => {
        bouton.setAttribute('aria-pressed', String(reglages[bouton.dataset.mjChoc] !== false));
      });
    };
    chocsGrille.addEventListener('click', event => {
      const bouton = event.target.closest('[data-mj-choc]');
      if (!bouton || !window.ILYOS_CHOCS) return;
      const cle = bouton.dataset.mjChoc;
      const actif = bouton.getAttribute('aria-pressed') !== 'true';
      window.ILYOS_CHOCS.regler(cle, actif);
      majChocs();
      if (actif) window.ILYOS_CHOCS.jouer(2);   // aperçu immédiat
    });
    majChocs();
    chocs.appendChild(chocsGrille);
    page('graphismes').appendChild(chocs);

    // PERFORMANCE : mode Économie pour les machines modestes
    // (js/game/kaykit3d.js, ILYOS_ECONOMIE). Désactivé par défaut.
    const perf = section('Performance', 'Pour un ordinateur ou un téléphone qui peine à suivre.');
    const perfGrille = document.createElement('div');
    perfGrille.className = 'mj-grille-chocs';
    perfGrille.innerHTML = `
      <button type="button" class="mj-choix" data-mj-economie><b>Économie</b><small>Moins d’effets de lumière, plus fluide</small></button>`;
    const boutonEconomie = perfGrille.querySelector('[data-mj-economie]');
    const majEconomie = () => boutonEconomie.setAttribute('aria-pressed', String(!!window.ILYOS_ECONOMIE?.actif?.()));
    boutonEconomie.addEventListener('click', () => {
      if (!window.ILYOS_ECONOMIE) return;
      window.ILYOS_ECONOMIE.regler(!window.ILYOS_ECONOMIE.actif());
      majEconomie();
    });
    majEconomie();
    perf.appendChild(perfGrille);
    page('graphismes').appendChild(perf);
    // RENDUS D'ESSAI : les variantes autrefois réservées à l'URL (?rendu=,
    // ?iles=, ?fondu=0, ?cartes=planche). Rangées dans localStorage
    // "ilyos-rendus-essai", lues au chargement par js/game/kaykit3d.js et
    // js/card-cycle-animation-v10.js : APPLIQUER recharge la page.
    const ESSAI_CLE = 'ilyos-rendus-essai';
    const lireEssai = () => { try { return new URLSearchParams(localStorage.getItem(ESSAI_CLE) || ''); } catch (_) { return new URLSearchParams(); } };
    const essaiCharge = lireEssai().toString();
    const essai = section('Rendus d’essai', 'Les anciens rendus et les variantes comparées pendant le développement. Appliquer recharge le jeu.');
    const ESSAI_GROUPES = [
      ['rendu', 'Plateau', [['', 'Par défaut', 'Îles flottantes'], ['ancien', 'Ancien', 'Cubes KayKit'], ['archipel', 'Archipel', 'Îles de pierre']]],
      ['iles', 'Style des îles', [['', 'Par défaut', 'Herbe sur roche'], ['prairie', 'Prairie', 'Verts unis, terre brune'], ['roc', 'Roc', 'Roche des villages'], ['pierre', 'Pierre', 'Dalles de donjon'], ['dalle', 'Dalle', 'Dalle fine sur pointes']]],
      ['fondu', 'Pointes rocheuses', [['', 'Fondues', 'Se perdent dans le ciel'], ['0', 'Entières', 'Sans fondu']]],
      ['cartes', 'Illustrations des cartes', [['', 'KayKit', 'Par défaut'], ['planche', 'Planche', 'Dessins d’origine']]]
    ];
    const essaiBloc = document.createElement('div');
    essaiBloc.className = 'mj-essai';
    essaiBloc.innerHTML = ESSAI_GROUPES.map(([cle, titre, choix]) => `
      <div class="mj-essai-ligne"><span class="mj-essai-titre">${titre}</span>
        <div class="mj-grille-essai">${choix.map(([v, t, sous]) => `<button type="button" class="mj-choix" data-mj-essai="${cle}" data-valeur="${v}"><b>${t}</b><small>${sous}</small></button>`).join('')}</div>
      </div>`).join('') + `
      <div class="mj-essai-actions"><button type="button" class="mj-essai-appliquer" data-mj-essai-appliquer disabled>Appliquer et recharger</button></div>`;
    const appliquer = essaiBloc.querySelector('[data-mj-essai-appliquer]');
    const majEssai = () => {
      const p = lireEssai();
      essaiBloc.querySelectorAll('[data-mj-essai]').forEach(b => b.setAttribute('aria-pressed', String((p.get(b.dataset.mjEssai) || '') === b.dataset.valeur)));
      appliquer.disabled = p.toString() === essaiCharge;
    };
    essaiBloc.addEventListener('click', e => {
      const bouton = e.target.closest('[data-mj-essai]');
      if (!bouton) return;
      const p = lireEssai();
      if (bouton.dataset.valeur) p.set(bouton.dataset.mjEssai, bouton.dataset.valeur); else p.delete(bouton.dataset.mjEssai);
      try { localStorage.setItem(ESSAI_CLE, p.toString()); } catch (_) {}
      majEssai();
    });
    appliquer.addEventListener('click', () => location.reload());
    majEssai();
    essai.appendChild(essaiBloc);
    page('graphismes').appendChild(essai);
    const tech = section('Infos techniques', 'État du moteur 3D et qualité de rendu.');
    deplacer(techToggle, tech);
    deplacer(techInfo, tech);
    page('graphismes').appendChild(tech);

    // Actions de la colonne : mêmes boutons, même logique.
    const colonne = coque.querySelector('.mj-nav-actions');
    const libelles = { rulesBtn: 'Règles du jeu', revueIaBtn: 'Revue IA', newGameBtn: 'Quitter la partie' };
    actions.forEach(bouton => {
      bouton.classList.add('mj-action');
      if (libelles[bouton.id]) bouton.textContent = libelles[bouton.id];
      colonne.appendChild(bouton);
    });

    // Ce qui reste de l'ancien popover (bouton Son, séparateurs, intitulés) disparaît.
    Array.from(menu.children).forEach(enfant => enfant.remove());
    menu.append(fond, coque);

    coque.querySelectorAll('[data-mj-onglet]').forEach(bouton => {
      bouton.addEventListener('click', () => choisirOnglet(bouton.dataset.mjOnglet, true));
    });
    menu.addEventListener('click', event => {
      if (event.target.closest('[data-mj-fermer]')) fermer();
    });
    menu.addEventListener('keydown', gererClavier);

    rangerPioche();
    choisirOnglet(lireOnglet(), false);
    new MutationObserver(surChangement).observe(menu, { attributes: true, attributeFilter: ['class'] });
    return true;
  }

  function choisirOnglet(id, focus) {
    if (!ONGLETS.some(o => o.id === id)) id = 'partie';
    menu.querySelectorAll('[data-mj-onglet]').forEach(bouton => {
      const actif = bouton.dataset.mjOnglet === id;
      bouton.setAttribute('aria-selected', String(actif));
      bouton.tabIndex = actif ? 0 : -1;
      if (actif && focus) bouton.focus();
    });
    menu.querySelectorAll('[data-mj-page]').forEach(page => { page.hidden = page.dataset.mjPage !== id; });
    retenirOnglet(id);
    if (id === 'graphismes') deplierGraphismes();
  }

  /* Les panneaux Ciel et Infos techniques s'ouvrent par leur bouton d'origine :
     c'est lui qui peuple la liste des ciels à la première ouverture. Le clic
     est relayé une fois, puis les boutons de repli sont masqués en CSS. */
  function deplierGraphismes() {
    [['hudV2SkyToggle', 'hudV2SkyPanel'], ['hudV2TechToggle', 'hudV2TechInfo']].forEach(([bouton, panneau]) => {
      if ($(panneau)?.classList.contains('hidden')) $(bouton)?.click();
    });
  }

  function estOuvert() {
    return !!menu && !menu.classList.contains('hidden');
  }

  function fermer() {
    if (!estOuvert()) return;
    $('hudV2GearBtn')?.click();
    // Hors partie, le bouton du HUD peut ne pas répondre : on ferme à la main.
    if (estOuvert()) { menu.classList.add('hidden'); menu.setAttribute('aria-hidden', 'true'); }
  }

  function actualiser() {
    const rendu = document.body.dataset.boardRender === '2d' ? '2d' : '3d';
    menu.querySelectorAll('[data-hud-render]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.hudRender === rendu)));
    const mode = window.kaykit3D?.cameraMode === 'free' ? 'free' : 'auto';
    menu.querySelectorAll('[data-hud-camera="auto"], [data-hud-camera="free"]').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.hudCamera === mode));
    });
    const tour = ($('turnLabel')?.textContent || '').match(/tour\s*(\d+)/i);
    const contexte = $('mjContexte');
    if (contexte) contexte.textContent = tour ? `Tour ${tour[1]}` : '';
    rangerPioche();
    if (!menu.querySelector('[data-mj-page]:not([hidden])')) choisirOnglet(lireOnglet(), false);
    if (menu.querySelector('[data-mj-page="graphismes"]:not([hidden])')) deplierGraphismes();
  }

  function surChangement() {
    const ouvert = estOuvert();
    document.body.classList.toggle('mj-menu-ouvert', ouvert);
    $('ov2Gear')?.setAttribute('aria-expanded', String(ouvert));
    if (ouvert && !menu.dataset.mjOuvert) {
      menu.dataset.mjOuvert = '1';
      dernierFocus = document.activeElement;
      actualiser();
      requestAnimationFrame(() => menu.querySelector('.mj-reprendre')?.focus({ preventScroll: true }));
    } else if (!ouvert && menu.dataset.mjOuvert) {
      delete menu.dataset.mjOuvert;
      quitterAccueil();
      const retour = dernierFocus && document.contains(dernierFocus) ? dernierFocus : $('ov2Gear');
      if (retour && menu.contains(document.activeElement)) retour.focus?.({ preventScroll: true });
    }
  }

  function gererClavier(event) {
    /* Tant que le menu est ouvert, le clavier est à lui : sans ce filtre, V, Q/S
       ou Espace agiraient sur la partie derrière. Échap continue jusqu'au jeu,
       qui referme le menu (js/game/diagnostics.js). */
    if (event.key !== 'Escape') event.stopPropagation();
    const onglet = event.target.closest?.('[data-mj-onglet]');
    if (onglet && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      const ids = ONGLETS.map(o => o.id);
      const i = ids.indexOf(onglet.dataset.mjOnglet);
      choisirOnglet(ids[(i + (event.key === 'ArrowDown' ? 1 : ids.length - 1)) % ids.length], true);
      return;
    }
    if (event.key !== 'Tab') return;
    // Le focus reste dans le menu tant qu'il est ouvert.
    const focusables = Array.from(menu.querySelectorAll('button, select, input, summary, [tabindex="0"]'))
      .filter(el => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length);
    if (!focusables.length) return;
    const premier = focusables[0], dernier = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === premier) { event.preventDefault(); dernier.focus(); }
    else if (!event.shiftKey && document.activeElement === dernier) { event.preventDefault(); premier.focus(); }
  }

  function installerStyle() {
    if (document.querySelector('link[data-menu-jeu]')) return;
    const lien = document.createElement('link');
    lien.rel = 'stylesheet';
    lien.href = './css/menu-jeu.css?v=12-essai';
    lien.dataset.menuJeu = '';
    document.head.appendChild(lien);
  }

  function demarrer() {
    installerStyle();
    if (construire()) return;
    // Le jeu pose le popover au chargement ; on patiente sans boucler indéfiniment.
    let essais = 0;
    const attendre = () => { if (!construire() && ++essais < 60) setTimeout(attendre, 250); };
    attendre();
  }

  /* RÉGLAGES depuis l'écran d'accueil (bouton ⚙ › RÉGLAGES du menu, qui ne
     menait à rien : il cliquait le bouton Son d'un HUD invisible hors partie).
     Le même menu s'ouvre par-dessus l'accueil, réduit aux réglages qui ont un
     sens hors partie : Partie (cartes, commandes), Audio, Graphismes. La
     classe body.mj-accueil rend #gameScreen présent mais invisible
     (css/menu-jeu.css) pour que seul le menu apparaisse, au-dessus du cadre
     de l'accueil. */
  function ouvrirDepuisAccueil(onglet) {
    if (!construire() || estOuvert()) return;
    document.body.classList.add('mj-accueil');
    const id = onglet || lireOnglet();
    choisirOnglet(id === 'camera' ? 'audio' : id, false);
    $('hudV2GearBtn')?.click();
    if (!estOuvert()) { menu.classList.remove('hidden'); menu.setAttribute('aria-hidden', 'false'); }
  }

  function quitterAccueil() {
    if (!estOuvert()) document.body.classList.remove('mj-accueil');
  }

  /* Interface téléphone « une main » : le bouton MENU est masqué, la plaque
     du tour l'ouvre à sa place (css/portrait-mobile.css). */
  document.addEventListener('click', event => {
    if (document.documentElement.dataset.interfaceTel !== 'on') return;
    if (!event.target.closest?.('#ilyosHudOrganicV2 .ov2-turn')) return;
    /* Après ce clic : ouvert pendant qu'il remonte, le menu se refermerait
       aussitôt comme sur un clic à l'extérieur. */
    event.stopPropagation();
    if (!estOuvert()) setTimeout(() => { if (!estOuvert()) $('ov2Gear')?.click(); }, 0);
  }, true);

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && document.body.classList.contains('mj-accueil') && estOuvert()) {
      event.preventDefault();
      menu.classList.add('hidden');
      menu.setAttribute('aria-hidden', 'true');
    }
  });

  window.ILYOS_MENU_JEU = {
    ouvrir: () => { if (!estOuvert()) $('ov2Gear')?.click(); },
    ouvrirDepuisAccueil,
    fermer,
    onglet: id => menu && choisirOnglet(id, false),
    estOuvert
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer, { once: true });
  else demarrer();
})();
