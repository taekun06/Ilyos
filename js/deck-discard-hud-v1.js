/* ILYOS — HUD Pioche / Défausse V11
   Lit les compteurs réels déjà rendus par le moteur et les ancre aux
   contrôles organiques visibles. Aucune règle de jeu n'est recréée ici.
   V11 : piles nues, compteur sur les cartes, positionnement bord à bord symétrique. */
(function(){
  'use strict';
  if (window.__ILYOS_DECK_DISCARD_HUD_V11__) return;
  window.__ILYOS_DECK_DISCARD_HUD_V11__ = true;

  const byId = id => document.getElementById(id);
  /* Écritures sans effet si la valeur est déjà en place. Une écriture identique
     produit quand même une mutation : les observateurs du HUD (celui-ci et
     ceux des autres couches) se relançaient alors les uns les autres à chaque
     image, en boucle à la fréquence de l'écran (144 fois par seconde mesuré
     sur un portable 144 Hz, plateau immobile). */
  const poserTexte = (el, valeur) => { if (el && el.textContent !== valeur) el.textContent = valeur; };
  const poserAttr = (el, nom, valeur) => { if (el && el.getAttribute(nom) !== valeur) el.setAttribute(nom, valeur); };
  const poserStyle = (el, prop, valeur, priorite = '') => {
    if (el && (el.style.getPropertyValue(prop) !== valeur || el.style.getPropertyPriority(prop) !== priorite)) el.style.setProperty(prop, valeur, priorite);
  };
  const BASE_OPACITY = '.78';
  const ACTIVE_OPACITY = '.98';
  const PULSE_OPACITY = '1';
  let scheduled = false;
  let observer = null;
  let previousDeck = null;
  let previousDiscard = null;

  function parseCount(node){
    if (!node) return 0;
    const match = String(node.textContent || '').match(/\d+/);
    return match ? Math.max(0, Number(match[0]) || 0) : 0;
  }

  function sourceCount(kind){
    if (kind === 'deck') {
      return parseCount(byId('hudV2HandPopoverDeck') || byId('deckCount'));
    }
    return parseCount(byId('hudV2HandPopoverDiscard') || byId('discardCount'));
  }

  function pileMarkup(label, count){
    return `<span class="ov2-pile-visual" aria-hidden="true">
      <i class="ov2-pile-card"></i><i class="ov2-pile-card"></i><i class="ov2-pile-card"></i>
    </span>
    <b class="ov2-pile-count">${count}</b>
    <span class="ov2-pile-label">${label}</span>`;
  }

  function setOpacity(node, value){
    node?.style?.setProperty('opacity', String(value), 'important');
  }

  function openDiscard(){
    if (window.ILYOS_DISCARD_VIEWER?.toggle) {
      window.ILYOS_DISCARD_VIEWER.toggle();
      return;
    }
    if (window.ILYOS_DISCARD_VIEWER?.open) {
      window.ILYOS_DISCARD_VIEWER.open();
      return;
    }
    window.dispatchEvent(new CustomEvent('ilyos:toggle-discard-viewer'));
  }

  /* La pioche s'ouvre comme la défausse (js/deck-discard-viewer-v2.js) :
     le compte des cartes qui restent dans le paquet, par type. */
  function openDeck(){
    if (window.ILYOS_DECK_VIEWER?.toggle) { window.ILYOS_DECK_VIEWER.toggle(); return; }
    window.dispatchEvent(new CustomEvent('ilyos:toggle-deck-viewer'));
  }

  function makeDiscardInteractive(discard, options = {}){
    if (!discard) return;
    const ouvrir = options.ouvrir || openDiscard;
    if (!discard.classList.contains('ov2-interactive')) discard.classList.add('ov2-interactive');
    poserAttr(discard, 'role', 'button');
    poserAttr(discard, 'tabindex', '0');
    poserAttr(discard, 'aria-expanded', discard.getAttribute('aria-expanded') || 'false');
    poserAttr(discard, 'aria-controls', options.viewer || 'ov2DiscardViewer');
    poserAttr(discard, 'title', options.titre || 'Afficher ou masquer la défausse');
    poserStyle(discard, 'pointer-events', 'auto', 'important');
    poserStyle(discard, 'cursor', 'pointer', 'important');
    poserStyle(discard, 'z-index', options.zIndex || '100160', 'important');

    if (discard.dataset.v11Interactive === '1') return;
    discard.dataset.v11Interactive = '1';

    discard.addEventListener('mouseenter',()=>setOpacity(discard,ACTIVE_OPACITY));
    discard.addEventListener('mouseleave',()=>setOpacity(discard,BASE_OPACITY));
    discard.addEventListener('focus',()=>setOpacity(discard,ACTIVE_OPACITY));
    discard.addEventListener('blur',()=>setOpacity(discard,BASE_OPACITY));
    discard.addEventListener('click',event=>{
      event.preventDefault();
      event.stopPropagation();
      ouvrir();
    });
    discard.addEventListener('keydown',event=>{
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      ouvrir();
    });
  }

  function ensureHud(){
    const root = byId('ilyosHudOrganicV2') || byId('gameScreen');
    if (!root) return false;

    if (!byId('ov2DeckHud')) {
      const deck = document.createElement('div');
      deck.id = 'ov2DeckHud';
      deck.className = 'ov2-pile-hud ov2-deck-hud';
      deck.setAttribute('aria-label','Pioche');
      deck.innerHTML = pileMarkup('PIOCHE', 0);
      root.appendChild(deck);
    }

    if (!byId('ov2DiscardHud')) {
      const discard = document.createElement('div');
      discard.id = 'ov2DiscardHud';
      discard.className = 'ov2-pile-hud ov2-discard-hud ov2-interactive';
      discard.setAttribute('aria-label','Défausse');
      discard.innerHTML = pileMarkup('DÉFAUSSE', 0);
      root.appendChild(discard);
    }

    const deckHud = byId('ov2DeckHud');
    const discardHud = byId('ov2DiscardHud');
    setOpacity(deckHud, BASE_OPACITY);
    setOpacity(discardHud, BASE_OPACITY);
    deckHud?.style?.setProperty('z-index','100150','important');
    makeDiscardInteractive(discardHud);
    makeDiscardInteractive(deckHud, { ouvrir: openDeck, viewer: 'ov2DeckViewer', titre: 'Voir les cartes qui restent dans la pioche', zIndex: '100150' });
    return true;
  }

  function pulse(node){
    if (!node) return;
    node.classList.remove('ov2-pile-hit');
    void node.offsetWidth;
    node.classList.add('ov2-pile-hit');
    setOpacity(node,PULSE_OPACITY);
    setTimeout(()=>{
      node.classList.remove('ov2-pile-hit');
      if (!node.matches(':hover,:focus')) setOpacity(node,BASE_OPACITY);
    },430);
  }

  /* Boîte englobante du dock d'actions. C'est elle qui sert d'ancre aux deux
     piles : on veut les poser CONTRE le dock, pas dans les angles de la fenêtre.

     On retient la boîte la PLUS LARGE observée pour la taille de fenêtre
     courante, au lieu de mesurer les seuls boutons visibles à l'instant t. Le
     dock n'a pas une largeur fixe : ÎLE n'apparaît que lorsqu'une île est à
     poser, et le tutoriel « découverte » masque à dessein les boutons hors
     propos. Mesurer l'instant présent faisait donc glisser les deux piles de
     près de 250 px à chaque apparition ou disparition d'un bouton, puis revenir
     — un tremblement latéral permanent, alors que la pile est justement l'objet
     dont le joueur doit connaître la place par cœur.

     La mémoire est indexée sur les dimensions de la fenêtre : un vrai
     redimensionnement repart donc de zéro, et seule une variation de largeur du
     dock à fenêtre constante est ignorée. */
  let dockMemo = null;

  function dockBox(){
    // Deckbuilding : la main en cartes (#rtMain) remplace les trois socles et
    // change de largeur avec la main : on suit sa vraie largeur.
    const main = byId('rtMain')?.getBoundingClientRect();
    if (main && main.width) {
      const ile = byId('ov2Island')?.getBoundingClientRect();
      const avecIle = ile && ile.width ? [ile, main] : [main];
      dockMemo = {
        left: Math.min(...avecIle.map(r => r.left)),
        right: Math.max(...avecIle.map(r => r.right)),
        bottom: Math.max(...avecIle.map(r => r.bottom)),
        vw: window.innerWidth,
        vh: window.innerHeight
      };
      return dockMemo;
    }
    const rects = ['ov2Island','ov2Move','ov2Push','ov2Magic','ov2Invoke']
      .map(id => byId(id)?.getBoundingClientRect())
      .filter(rect => rect && (rect.width || rect.height));

    const memoValide = dockMemo
      && dockMemo.vw === window.innerWidth
      && dockMemo.vh === window.innerHeight;

    if (!rects.length) return memoValide ? dockMemo : null;

    const boite = {
      left: Math.min(...rects.map(r => r.left)),
      right: Math.max(...rects.map(r => r.right)),
      bottom: Math.max(...rects.map(r => r.bottom)),
      vw: window.innerWidth,
      vh: window.innerHeight
    };

    // Plus large que ce qu'on connaissait, ou fenêtre différente : on adopte.
    if (!memoValide || boite.right - boite.left > dockMemo.right - dockMemo.left) {
      dockMemo = boite;
    }
    return dockMemo;
  }

  /* PIOCHE à gauche du dock, DÉFAUSSE à sa droite, sur la même ligne de base.
     Les deux piles étaient auparavant plaquées dans les angles inférieurs de la
     fenêtre, à près de 1500 px l'une de l'autre : le HUD y était illisible
     (aucune plaque de fond, donc les chiffres se lisaient sur un toit de château
     3D), et surtout l'animation de pioche devait traverser tout l'écran deux
     fois par tour. Les rapprocher du dock corrige les deux d'un coup — le trajet
     des cartes devient court, donc montrable.

     Le repli sur les angles est conservé : sur une fenêtre étroite, il n'y a pas
     la place de flanquer le dock sans chevaucher Annuler ou Fin du tour. */
  function placeHudPair(deckHud, discardHud, gap = 12){
    if (!deckHud || !discardHud) return;
    const undoRect = byId('ov2Undo')?.getBoundingClientRect();
    const endRect = byId('ov2End')?.getBoundingClientRect();
    const tops = [undoRect?.top, endRect?.top].filter(Number.isFinite);
    const anchorTop = tops.length ? Math.min(...tops) : window.innerHeight - 70;
    const edge = Math.max(12, Math.min(20, Math.round(window.innerWidth * .0125)));

    const dock = dockBox();
    const pileWidth = deckHud.getBoundingClientRect().width || 68;
    const flank = 16;
    // Bords intérieurs des deux contrôles qu'il ne faut jamais recouvrir.
    const leftLimit = Number.isFinite(undoRect?.right) ? undoRect.right + 10 : edge;
    const rightLimit = Number.isFinite(endRect?.left) ? endRect.left - 10 : window.innerWidth - edge;

    if (dock) {
      /* Chaque côté est décidé séparément. Les deux contraintes ne tombent pas
         à la même largeur de fenêtre : à gauche c'est Annuler (44 px) qui borne,
         à droite c'est Fin du tour (190 px). Mesuré : la pioche a la place de
         flanquer le dock dès ~900 px de large, la défausse seulement vers
         ~1150 px. Tout-ou-rien renvoyait donc la PIOCHE dans son angle sur des
         fenêtres où elle tenait très bien — or c'est elle qui commande le trajet
         de l'animation de pioche, celui qu'on cherche à raccourcir.
         La ligne de base reste commune aux deux piles : même si l'une flanque le
         dock et l'autre reste au bord, elles ne se décalent jamais en hauteur. */
      // Le dock descend presque au ras de l'écran (2026-10-26) : la pile garde
      // une petite marge, sinon le mot PIOCHE / DÉFAUSSE sortait par le bas.
      const base = Math.max(86, Math.min(Math.round(dock.bottom), window.innerHeight - 8));
      const deckLeft = dock.left - flank - pileWidth;
      const discardLeft = dock.right + flank;

      // `transform: translateY(-100%)` (couche V11) fait de `top` le bord BAS
      // de la pile : l'aligner sur le bas du dock les met sur la même étagère.
      poserStyle(deckHud, 'right', 'auto');
      poserStyle(deckHud, 'top', `${base}px`);
      poserStyle(deckHud, 'left', `${Math.round(deckLeft >= leftLimit ? deckLeft : edge)}px`);

      poserStyle(discardHud, 'right', 'auto');
      poserStyle(discardHud, 'top', `${base}px`);
      poserStyle(discardHud, 'left', `${Math.round(
        discardLeft + pileWidth <= rightLimit
          ? discardLeft
          : window.innerWidth - edge - pileWidth
      )}px`);
      return;
    }

    const top = Math.max(86, anchorTop - gap);
    poserStyle(deckHud, 'left', `${edge}px`);
    poserStyle(deckHud, 'right', 'auto');
    poserStyle(deckHud, 'top', `${top}px`);

    poserStyle(discardHud, 'left', 'auto');
    poserStyle(discardHud, 'right', `${edge}px`);
    poserStyle(discardHud, 'top', `${top}px`);
  }

  function sync(){
    scheduled = false;
    if (!ensureHud()) return;

    const deckHud = byId('ov2DeckHud');
    const discardHud = byId('ov2DiscardHud');
    const deck = sourceCount('deck');
    const discard = sourceCount('discard');

    const deckCount = deckHud?.querySelector('.ov2-pile-count');
    const discardCount = discardHud?.querySelector('.ov2-pile-count');
    poserTexte(deckCount, String(deck));
    poserTexte(discardCount, String(discard));
    poserAttr(deckHud, 'aria-label', `Pioche : ${deck} carte${deck === 1 ? '' : 's'}`);
    poserAttr(discardHud, 'aria-label', `Défausse : ${discard} carte${discard === 1 ? '' : 's'} — cliquer pour consulter`);

    if (previousDeck !== null && deck !== previousDeck) pulse(deckHud);
    if (previousDiscard !== null && discard !== previousDiscard) pulse(discardHud);
    previousDeck = deck;
    previousDiscard = discard;

    placeHudPair(deckHud, discardHud, 10);
    makeDiscardInteractive(discardHud);
  }

  function schedule(){
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(sync);
  }

  function boot(){
    if (!ensureHud()) {
      setTimeout(boot, 120);
      return;
    }
    const game = byId('gameScreen');
    observer = new MutationObserver(schedule);
    if (game) observer.observe(game, {
      subtree:true,
      childList:true,
      characterData:true,
      attributes:true,
      attributeFilter:['class','style','hidden']
    });
    window.addEventListener('resize', schedule, {passive:true});
    window.addEventListener('orientationchange', schedule, {passive:true});
    sync();
    window.ILYOS_DECK_DISCARD_HUD = {
      sync,
      pulseDeck:()=>pulse(byId('ov2DeckHud')),
      pulseDiscard:()=>pulse(byId('ov2DiscardHud')),
      openDiscard
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',boot,{once:true});
  else boot();
})();