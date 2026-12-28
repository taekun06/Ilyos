/* ILYOS — version canonique.
   Toute version visible doit lire window.ILYOS_BUILD au lieu de recopier un numéro. */
window.ILYOS_BUILD = "V76";
document.title = "ILYOS — Les îles célestes";

/* L'ancien splash contient encore un fallback HTML historique (V64).
   Il n'est plus une source de vérité : avant qu'il puisse être affiché,
   son libellé est reconstruit depuis ILYOS_BUILD. */
(function syncVisibleBuildLabel(){
  function applyBuildLabel(){
    const label = document.querySelector('#altModeIntro .alt-intro-copy strong');
    if (label) label.textContent = "ILYOS · ARCHIPEL CÉLESTE";
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyBuildLabel, { once:true });
  } else {
    applyBuildLabel();
  }
})();

/* Passe visuelle 3D dédiée aux gardiens KayKit.
   Le module est isolé du moteur : il restaure les matériaux Knight/Mage depuis
   les GLB sources et interdit toute teinte globale sur une texture atlas. */
(function loadCharacterMaterialsV1(){
  if (window.__ILYOS_CHARACTER_MATERIALS_V1_LOADER__) return;
  window.__ILYOS_CHARACTER_MATERIALS_V1_LOADER__ = true;
  const script = document.createElement('script');
  script.src = './js/character-materials-v1.js?v=2';
  script.defer = true;
  document.head.appendChild(script);
})();

/* Caméra FRONT — preset non invasif.
   - appliqué UNE SEULE FOIS au vrai passage menu -> partie ;
   - réappliqué ensuite uniquement si le joueur clique explicitement VUE FACE ;
   - jamais sur un changement de tour / classe CSS / qualité / resize ;
   - la molette est désormais considérée comme une prise de contrôle manuelle :
     après un zoom, AUTO ne peut plus ramener la caméra en vue face. */
(function installFrontCameraPreset(){
  if (window.__ILYOS_FRONT_CAMERA_PRESET__) return;
  window.__ILYOS_FRONT_CAMERA_PRESET__ = true;

  /* Recul de la vue FACE. À 13,8 le plateau remplissait le cadre et l'atmosphère
     construite autour (soleil, godrays, archipel, horizon) restait hors champ.
     À 17 la scène respire sans que les pièces deviennent illisibles.
     Ajustable à chaud par ILYOS_SKY.cadrage({ recul }).

     Cette valeur est calibrée sur le plateau 11×11 : un 13×13 cadré au même
     recul déborde de l'image, villages des coins compris. Le facteur suit donc
     la taille réelle, exposée par le moteur via kaykit3D.gridSize. */
  const FRONT_DISTANCE = 17;
  function reculPourPlateau(k) {
    // Téléphone en portrait : le moteur décide (vue rapprochée ou d'ensemble).
    if (enTelephone() && window.ILYOS_reculTelephone) return window.ILYOS_reculTelephone();
    const taille = Number(k?.gridSize) || 11;
    return FRONT_DISTANCE * (taille / 11) * (enPortrait(k) ? PORTRAIT_RECUL : 1);
  }
  /* INCLINAISON DE LA VUE FACE, en degrés sous l'horizontale.
     Elle décide seule de ce qui entre dans le cadre : le haut de l'image se situe à
     (inclinaison − 16,5°), la moitié du champ vertical de 33°. À 37,2° — la valeur
     historique, qui est exactement l'angle du couple .63/.83 d'origine — le cadre
     commence à 20,7° sous l'horizon, soit là où la mer de nuages se perd : la bande
     d'horizon reste à la limite supérieure. À 30° le haut du cadre remonte à 13,5° et
     la laisse entrer entièrement, au prix d'un plateau un peu plus plat.
     Sous 16,5° l'horizon géométrique lui-même entrerait dans l'image, mais la lecture
     en volume du plateau serait trop dégradée pour le jeu.
     Réglable à chaud : ILYOS_SKY.cadrage({ inclinaison }). */
  const FRONT_PITCH_DEG = 37.2;
  /* TÉLÉPHONE EN PORTRAIT. Le moteur y ouvre le champ vertical pour garder le
     plateau entier en largeur (voir kaykitFovPourFormat dans
     js/game/kaykit3d.js). L'image est alors haute et étroite : une vue plus
     plongeante et un peu plus de recul remplissent cette hauteur avec le
     plateau plutôt qu'avec du ciel, et la visée revient au plateau lui-même. */
  const PORTRAIT_PITCH_DEG = 55;
  /* TÉLÉPHONE (portrait, écran étroit) : vue rapprochée presque de dessus,
     66° sous l'horizontale, le plancher d'inclinaison du moteur (24° depuis le
     zénith). Les cases se lisent comme sur un plateau de société posé devant
     soi. Voir VUE TÉLÉPHONE dans js/game/kaykit3d.js. */
  const TELEPHONE_PITCH_DEG = 66;
  const enTelephone = () => !!window.ILYOS_vueTelephone?.();
  const PORTRAIT_RECUL = 1.12;
  const PORTRAIT_HAUTEUR_VISEE = 0;
  const enPortrait = k => (Number(k?.camera?.aspect) || 1) < .9;
  let initialPresetApplied = false;

  /* Le joueur vient de toucher la caméra : le preset initial ne doit plus rien
     recadrer par-dessus. On ne quitte PAS l'AUTO pour autant — c'est le rôle du
     seul pan, voir l'écouteur 'change' d'OrbitControls dans js/game/kaykit3d.js. */
  function markManualCameraControl(){
    const k = window.kaykit3D;
    if (!k) return;
    k.userRotated = true;
    k.cameraTween = null;
  }

  function applyFrontPreset({ explicit = false } = {}){
    const k = window.kaykit3D;
    if (!k?.camera || !k?.viewTarget) return false;

    /* Une cinématique prime sur TOUT, y compris sur un VUE FACE explicite :
       elle écrit la caméra elle-même à chaque image, et c'est elle qui rend la
       main au preset à la fin (voir kaykitCinematiqueRendreLaCamera). */
    if (window.ILYOS_CINEMATIQUE_ACTIVE) return false;

    /* Une action manuelle du joueur prime toujours sur le preset initial.
       Seul un clic explicite sur VUE FACE est autorisé à reprendre la main. */
    if (!explicit && (k.userRotated || k.userInteracting || k.cameraMode === 'free')) {
      return false;
    }

    const min = Number.isFinite(k.minZoom) ? k.minZoom : 6.4;
    const max = Number.isFinite(k.maxZoom) ? k.maxZoom : 25;
    const portrait = enPortrait(k);
    const reculVoulu = Number.isFinite(window.ILYOS_FRONT_DISTANCE)
      ? window.ILYOS_FRONT_DISTANCE : reculPourPlateau(k);
    const distance = Math.max(min, Math.min(reculVoulu, max));

    k.cameraTween = null;
    k.viewMode = 'front';
    k.autoFit = false;
    k.zoomDistance = distance;

    /* HAUTEUR VISÉE — le réglage de cadrage le plus rentable de la scène.
       Viser le plateau lui-même (y = .22) le plaçait au centre de l'image, et laissait
       la moitié haute quasi vide pendant que le soleil, ses rayons et l'archipel
       lointain se retrouvaient hors champ ou masqués derrière le plateau.
       Viser AU-DESSUS de lui le fait descendre dans le cadre. L'inclinaison et la
       distance ne changent pas : la lisibilité du plateau est donc strictement
       identique, on ne fait qu'ouvrir les deux tiers supérieurs sur le décor.
       Ajustable à chaud par ILYOS_SKY.cadrage({ hauteur }). */
    const hauteurVisee = Number.isFinite(window.ILYOS_FRONT_VIEW_HEIGHT)
      ? window.ILYOS_FRONT_VIEW_HEIGHT
      : (portrait ? PORTRAIT_HAUTEUR_VISEE : -0.5);
    if (typeof k.viewTarget.set === 'function') k.viewTarget.set(0, hauteurVisee, .18);
    const target = k.viewTarget;
    const pitch = (Number.isFinite(window.ILYOS_FRONT_PITCH_DEG)
      ? window.ILYOS_FRONT_PITCH_DEG
      : (enTelephone() ? TELEPHONE_PITCH_DEG : (portrait ? PORTRAIT_PITCH_DEG : FRONT_PITCH_DEG))) * Math.PI / 180;
    k.camera.position.set(
      target.x,
      target.y + distance * Math.sin(pitch),
      target.z + distance * Math.cos(pitch)
    );
    k.camera.lookAt(target);

    if (k.orbit) {
      k.orbit.target.copy(target);
      k.orbit.update();
    }
    return true;
  }

  function applyInitialWhenReady(){
    if (initialPresetApplied) return;
    let attempts = 0;
    const timer = setInterval(() => {
      attempts++;
      if (initialPresetApplied) {
        clearInterval(timer);
        return;
      }
      if (applyFrontPreset()) {
        initialPresetApplied = true;
        clearInterval(timer);
      } else if (attempts >= 20) {
        clearInterval(timer);
      }
    }, 40);
  }

  /* Au passage menu -> partie, attendre que la scène 3D soit réellement créée.
     Pas de boucle permanente et aucun coût par frame.

     IMPORTANT : #gameScreen change de classe pour bien d'autres raisons
     pendant une partie déjà en cours (ex. "ai-turn" togglée à chaque tour,
     voir js/game/turns.js). Observer *tout* changement de classe et réappliquer
     le preset à chaque fois ramenait la caméra en vue de face à chaque tour de
     l'IA, écrasant la vue iso/manuelle choisie par le joueur. On ne réapplique
     donc plus que sur la vraie transition menu -> partie (hidden -> visible). */
  function watchGameVisibility(){
    const game = document.getElementById('gameScreen');
    if (!game) return;

    let wasVisible = !game.classList.contains('hidden');
    if (wasVisible) applyInitialWhenReady();

    new MutationObserver(() => {
      const visible = !game.classList.contains('hidden');
      /* Important : seules les vraies transitions caché -> visible comptent.
         Les classes ai-turn et autres états du jeu ne doivent jamais rappeler
         applyFrontPreset(). */
      if (visible && !wasVisible && !initialPresetApplied) applyInitialWhenReady();
      wasVisible = visible;
    }).observe(game, {
      attributes:true,
      attributeFilter:['class']
    });
  }

  /* Zoomer, c'est choisir sa distance de confort — pas renoncer à la caméra
     assistée. Cette ligne faisait basculer en LIBRE au premier cran de molette,
     ce qui suffisait à perdre l'AUTO pour le reste de la partie sans que le
     joueur l'ait jamais demandé. Le moteur retient désormais la distance comme
     préférence et continue de cadrer à partir d'elle. */
  document.addEventListener('wheel', event => {
    if (!event.target?.closest?.('#kaykitCanvas')) return;
    markManualCameraControl();
  }, { capture:true, passive:true });

  /* VUE FACE reste disponible, mais uniquement sur demande explicite. */
  document.addEventListener('click', event => {
    const front = event.target?.closest?.('[data-kay-view-face], [data-hud-camera="front"]');
    if (!front) return;
    requestAnimationFrame(() => applyFrontPreset({ explicit:true }));
    setTimeout(() => applyFrontPreset({ explicit:true }), 120);
  }, true);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', watchGameVisibility, { once:true });
  } else {
    watchGameVisibility();
  }

  window.ILYOS_applyFrontCameraPreset = () => applyFrontPreset({ explicit:true });

  /* Recul canonique de la VUE FACE, publié pour le moteur 3D.

     kaykitFitDistance() calculait son propre recul de vue face — plus serré —
     et l'écrasait au premier resize forcé. Le moteur lit maintenant celui-ci
     (voir kaykitFitDistance dans js/game/kaykit3d.js) : le cadrage d'ouverture
     et celui d'ESPACE ne peuvent plus diverger. */
  window.ILYOS_frontCameraDistance = () => Number.isFinite(window.ILYOS_FRONT_DISTANCE)
    ? window.ILYOS_FRONT_DISTANCE
    : reculPourPlateau(window.kaykit3D);
})();

/* Interface téléphone « une main » (2026-11-29) : trois bandes, voir la fin de
   css/portrait-mobile.css. Active par défaut sur écran tactile ; Menu › Partie
   › Toucher › « Interface une main » rend l'interface d'avant (clé
   ilyosInterfaceTel = "actuelle"). Posée sur <html> dès le chargement pour
   éviter un premier affichage de l'autre interface. */
(function(){
  const CLE = 'ilyosInterfaceTel';
  const tactile = () => !!window.matchMedia?.('(hover: none) and (pointer: coarse)')?.matches;
  const voulue = () => { try { return localStorage.getItem(CLE) !== 'actuelle'; } catch (_) { return true; } };
  const appliquer = () => {
    document.documentElement.dataset.interfaceTel = (tactile() && voulue()) ? 'on' : 'off';
    window.dispatchEvent(new Event('resize'));
  };
  window.ILYOS_INTERFACE_TEL = {
    active: () => document.documentElement.dataset.interfaceTel === 'on',
    regler(on) {
      try { localStorage.setItem(CLE, on ? 'une-main' : 'actuelle'); } catch (_) {}
      appliquer();
    }
  };
  document.documentElement.dataset.interfaceTel = (tactile() && voulue()) ? 'on' : 'off';
})();

/* HUD Organique V2 DIRECT — overlay autonome issu du prototype validé. */
(function(){
  if (window.__ILYOS_HUD_ORGANIC_LOADER__) return;
  window.__ILYOS_HUD_ORGANIC_LOADER__ = true;

  const styles = [
    // Les huit anciennes feuilles du HUD, bout à bout dans leur ordre d'origine.
    './css/hud-organique.css?v=4-portails',
    // Chargée en dernier : voir l'en-tête du fichier pour la raison.
    './css/sound-lab.css?v=1',
    // Téléphone en portrait uniquement (media query interne) : après tout le HUD.
    './css/portrait-mobile.css?v=13-ouverture-dock'
  ];
  styles.forEach(href=>{
    const link=document.createElement('link');
    link.rel='stylesheet';
    link.href=href;
    document.head.appendChild(link);
  });

  const scripts = [
    './js/hud-organique-v2.js?v=16-tour-tutoriel',
    './js/hud-organique-v2-final-v8.js?v=12.7',
    /* Les scripts depth-v9 et depth-v10 ont été retirés : ils ne réglaient que
       les lumières de scène, jamais le HUD malgré leur nom, et ces réglages
       vivent depuis dans js/game/kaykit3d.js. Ils ne contenaient plus qu'un
       commentaire mais partaient quand même sur le réseau. Leurs feuilles CSS
       homonymes, elles, sont bien vivantes et restent chargées plus haut. */
    './js/hud-consolidation-v12.js?v=12.10-reserve-vivante',
    './js/ai-move-tail-guard-v12.js?v=12.7',
    './js/hud-organique-v2-layout-v10.js?v=1',
    // Menu de jeu plein écran, bâti sur #hudV2GearPopover (charge sa propre feuille).
    './js/menu-jeu.js?v=17-daltonien'
  ];
  scripts.forEach(src=>{
    const script=document.createElement('script');
    script.src=src;
    /* `async = false` est ce qui ordonne réellement l'exécution. Un script créé
       par script est asynchrone par défaut : `defer` n'a aucun effet sur lui, et
       la liste ci-dessus s'exécutait donc dans l'ordre d'arrivée du réseau. Les
       passes V10 et V12 construisent toutes deux le bandeau d'instruction du
       HUD — la dernière arrivée gagnait, d'un chargement à l'autre, et le
       bandeau changeait de typographie tout seul (Almendra ou Georgia). */
    script.async=false;
    document.head.appendChild(script);
  });
})();

/* ILYOS V11 MENU — isolated iframe integration.
   The visual menu lives entirely in /menu. This file only bridges it to the existing game. */
(function () {
  if (window.__ILYOS_MENU_IFRAME_BOOT__) return;
  window.__ILYOS_MENU_IFRAME_BOOT__ = true;

  /* L'ancien #setupScreen est en tête du <body> : sans garde immédiate, il
     s'affiche pendant tout le chargement des scripts synchrones (three.js,
     game.js…), jusqu'à DOMContentLoaded où boot() pose la classe du body.
     <html> existe déjà ici : on le masque tout de suite, puis boot() rend la
     main à la classe du body. */
  document.documentElement.classList.add('ilyos-menu-v11-boot');

  const guardStyle = document.createElement('style');
  guardStyle.id = 'ilyos-menu-v11-guard';
  guardStyle.textContent = `
    html.ilyos-menu-v11-boot > body > #setupScreen,
    body.ilyos-menu-v11-active > #setupScreen{visibility:hidden!important;pointer-events:none!important}
    #ilyos-menu-v11-frame{position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;border:0;z-index:2147483000;background:#040a11;display:block}
    #ilyos-menu-v11-frame[hidden]{display:none!important}
  `;
  document.head.appendChild(guardStyle);

  const MODE_MAP = { solo:'1', duel:'2', team:'4', online:'online' };

  function fireChange(node){ if (node) node.dispatchEvent(new Event('change', { bubbles:true })); }
  function setLegacyMode(mode) {
    const select = document.getElementById('playerCount');
    if (!select || !(mode in MODE_MAP)) return false;
    select.value = MODE_MAP[mode]; fireChange(select); return true;
  }
  function setSelect(id, value) {
    const node = document.getElementById(id);
    if (!node || value == null) return false;
    const wanted = String(value);
    if (![...node.options].some(opt => opt.value === wanted)) return false;
    node.value = wanted; fireChange(node); return true;
  }
  function setInputNode(node, value) {
    if (!node) return false;
    node.value = value == null || value === 'AUTO' ? '' : String(value);
    node.dispatchEvent(new Event('input', { bubbles:true }));
    node.dispatchEvent(new Event('change', { bubbles:true }));
    return true;
  }
  function setInput(id, value) { return setInputNode(document.getElementById(id), value); }
  function setPlayerNames(values = {}) {
    const inputs = [...document.querySelectorAll('#playersForm .player-name')];
    inputs.forEach((input, index) => {
      const value = values[`name${index + 1}`];
      if (value) setInputNode(input, value);
    });
  }

  function applySettings(mode, values = {}) {
    setLegacyMode(mode);
    setPlayerNames(values);

    if (mode === 'solo') {
      setSelect('startingBoardSelect', values.board || 'classic');
      setSelect('boardSizeSelect', values.size || '11');
      setSelect('turnTimerSelect', values.timer || '0');
      setSelect('aiDifficultySelect', values.difficulty || 'normal');
    } else if (mode === 'duel') {
      setSelect('startingBoardSelect', values.board || 'classic');
      setSelect('boardSizeSelect', values.size || '11');
      setSelect('turnTimerSelect', values.timer || '0');
      setPlayerNames(values);
    } else if (mode === 'team') {
      setSelect('boardSizeSelect', values.size || '11');
      setSelect('teamSeatsSelect', values.seats || 'none');
      setSelect('aiDifficultySelect', values.difficulty || 'normal');
      setSelect('teamVillagesSelect', values.villages || 'solo');
      setPlayerNames(values);
    } else if (mode === 'online') {
      setSelect('onlineRoleSelect', values.role || 'host');
      setInput('onlineRoomInput', values.roomCode || 'AUTO');
      setSelect('startingBoardSelect', values.board || 'classic');
      setSelect('boardSizeSelect', values.size || '11');
      setSelect('turnTimerSelect', values.timer || '0');
      setPlayerNames(values);
    }
    return true;
  }

  function launchGame(mode, values) {
    applySettings(mode, values || {});
    requestAnimationFrame(() => {
      applySettings(mode, values || {});
      // Mode Rotation : la demande vaut pour cette seule partie (null sinon).
      window.ILYOS_ROTATION?.demander?.(values?.rotation || null);
      const launch = document.getElementById('altStartBtn') || document.getElementById('startBtn');
      launch?.click();
    });
  }

  /* Mode EN LIGNE : JOUER ne fait pas apparaître #gameScreen tout de suite —
     l'hôte attend son ami, l'invité se connecte. Cette salle d'attente vit
     dans le menu (menu/frame.js, écran « Face-à-face ») : le cadre reste
     affiché et reçoit ici l'état du salon (code, erreurs) que le jeu publie
     par l'événement « ilyos-online-status » (core.js, setOnlineSetupStatus).
     Il se masque de lui-même quand la partie démarre (syncFrame). */
  function relayOnlineStatus(frame) {
    window.addEventListener('ilyos-online-status', (event) => {
      try {
        frame.contentWindow?.postMessage({ source:'ilyos-jeu', type:'online-status', detail:event.detail || {} }, location.origin);
      } catch (error) { }
    });
  }

  function syncFrame(frame) {
    const setup = document.getElementById('setupScreen');
    const game = document.getElementById('gameScreen');
    const gameVisible = !!game && !game.classList.contains('hidden');
    const setupVisible = !!setup && !setup.classList.contains('hidden');
    if (gameVisible) {
      frame.hidden = true;
      document.body.classList.remove('ilyos-menu-v11-active');
    } else if (setupVisible || !gameVisible) {
      frame.hidden = false;
      document.body.classList.add('ilyos-menu-v11-active');
    }
  }

  function boot() {
    if (document.getElementById('ilyos-menu-v11-frame')) return;
    document.body.classList.add('ilyos-menu-v11-active');
    document.documentElement.classList.remove('ilyos-menu-v11-boot');
    const frame = document.createElement('iframe');
    frame.id = 'ilyos-menu-v11-frame';
    frame.title = 'Menu ILYOS';
    frame.src = `./menu/frame.html?v=${encodeURIComponent(window.ILYOS_BUILD)}`;
    frame.setAttribute('allow', 'autoplay; fullscreen; clipboard-write; web-share');
    frame.allowFullscreen = true;
    document.body.appendChild(frame);
    relayOnlineStatus(frame);

    window.addEventListener('message', (event) => {
      if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
      const msg = event.data || {};
      if (msg.source !== 'ilyos-menu') return;
      if (msg.type === 'mode') setLegacyMode(msg.detail?.mode);
      if (msg.type === 'settings') applySettings(msg.detail?.mode, msg.detail?.values || {});
      if (msg.type === 'play') {
        launchGame(msg.detail?.mode, msg.detail?.values || {});
        if (msg.detail?.mode !== 'online') {
          setTimeout(() => syncFrame(frame), 100);
          setTimeout(() => syncFrame(frame), 700);
        }
      }
      if (msg.type === 'action') {
        const action = msg.detail?.action;
        // RÉGLAGES de l'accueil : le menu de jeu, ouvert hors partie (js/menu-jeu.js).
        if (action === 'settings') window.ILYOS_MENU_JEU?.ouvrirDepuisAccueil?.();
        // ⚙ › SIGNALER UN BUG : fenêtre « Aider ILYOS » (js/retours.js).
        if (action === 'retours') window.ILYOS_RETOURS?.ouvrir();
        if (action === 'tutorial') {
          window.dispatchEvent(new CustomEvent('ilyos-menu-tutorial-requested'));
          setTimeout(() => syncFrame(frame), 120);
          setTimeout(() => syncFrame(frame), 800);
          setTimeout(() => syncFrame(frame), 1600);
        }
        if (action === 'puzzle') {
          window.dispatchEvent(new CustomEvent('ilyos-puzzle-requested'));
          setTimeout(() => syncFrame(frame), 120);
          setTimeout(() => syncFrame(frame), 800);
        }
        if (action === 'quick') {
          window.dispatchEvent(new CustomEvent('ilyos-quick-requested'));
          setTimeout(() => syncFrame(frame), 120);
          setTimeout(() => syncFrame(frame), 800);
        }
        // DÉCOUVERTE › anciens tutoriels, gardés tels quels
        // (js/game/tutorial-discovery.js : ILYOS_TUTORIAL.startAscension / startDiscovery).
        if (action === 'ascension' || action === 'decouverte-libre') {
          const tuto = window.ILYOS_TUTORIAL;
          if (action === 'ascension') tuto?.startAscension?.(); else tuto?.startDiscovery?.();
          setTimeout(() => syncFrame(frame), 120);
          setTimeout(() => syncFrame(frame), 800);
          setTimeout(() => syncFrame(frame), 1600);
        }
        // ⚙ › DÉVELOPPEMENT : écran d'ouverture et maquettes (js/developpement.js).
        if (action === 'developpement') window.ILYOS_DEVELOPPEMENT?.ouvrir();
        // CAMPAGNE : l'écran des chapitres de la campagne coop (js/game/campagne.js).
        if (action === 'campagne') window.ILYOS_CAMPAGNE?.ouvrir();
        if (action === 'aventure') window.ILYOS_AVENTURE?.ouvrir();
        // DÉFIS › TABLE D'OS : duel contre Ossian, règles découvertes en jouant (js/game/table-os.js).
        if (action === 'table-os') window.dispatchEvent(new CustomEvent('ilyos-table-os-requested'));
        if (action === 'boucles') {
          window.dispatchEvent(new CustomEvent('ilyos-boucles-requested'));
          setTimeout(() => syncFrame(frame), 120);
          setTimeout(() => syncFrame(frame), 800);
        }
        // Salle d'attente EN LIGNE : ANNULER ferme le salon ; REPRENDRE
        // relance la partie en ligne sauvegardée (bouton de l'ancien panneau).
        if (action === 'online-cancel') window.ILYOS_EN_LIGNE?.annuler?.();
        if (action === 'online-resume') {
          setLegacyMode('online');
          requestAnimationFrame(() => {
            document.getElementById('resumeOnlineBtn')?.click();
            setTimeout(() => syncFrame(frame), 100);
            setTimeout(() => syncFrame(frame), 700);
          });
        }
        if (action === 'resume') {
          document.getElementById('resumeLocalBtn')?.click();
          setTimeout(() => syncFrame(frame), 100);
          setTimeout(() => syncFrame(frame), 700);
        }
        if (action === 'aivsai') {
          window.ILYOS_TEST?.playAIvsAI?.();
          setTimeout(() => syncFrame(frame), 700);
          setTimeout(() => syncFrame(frame), 1400);
        }
      }
    });

    const observer = new MutationObserver(() => syncFrame(frame));
    const setup = document.getElementById('setupScreen');
    const game = document.getElementById('gameScreen');
    if (setup) observer.observe(setup, {attributes:true,attributeFilter:['class']});
    if (game) observer.observe(game, {attributes:true,attributeFilter:['class']});
    syncFrame(frame);
    console.info('[ILYOS menu] isolated iframe active');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, {once:true});
  else boot();
})();
