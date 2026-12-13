/* ILYOS — ⚙ › DÉVELOPPEMENT

   Petite fenêtre ouverte depuis le menu d'accueil (⚙ › DÉVELOPPEMENT, relayé
   par js/version-bootstrap.js) : ce qui n'était joignable que par l'URL ou
   hors du jeu pendant le développement.
   - revoir l'écran d'ouverture (même chemin que ?ouverture=1, menu/frame.js) ;
   - les maquettes jouables Rouages et Boucles v2 (dossier maquettes/, pages
     autonomes : Three.js r128 depuis un CDN, sans le moteur du jeu).
   Les rendus d'essai vivent dans Réglages › Graphismes (js/menu-jeu.js).
   Mêmes habits que la fenêtre des retours (css/retours.css) ; aucune
   animation continue. */
(function () {
  if (window.ILYOS_DEVELOPPEMENT) return;

  const ENTREES = [
    { id: 'ouverture', icone: '☀', titre: 'Revoir l’écran d’ouverture', sous: 'Le profil, la saison et le chemin des paliers, comme au premier lancement du jour.' },
    { id: 'rouages', icone: '⚙', titre: 'Maquette « Rouages »', sous: 'Le prototype des rouages, avec ses variantes 2v2 et à quatre joueurs.', lien: './maquettes/rouages.html' },
    { id: 'boucles', icone: '↻', titre: 'Maquette « Boucles » v2', sous: 'Les sanctuaires Regard, Rafale et Ancien de la seconde maquette.', lien: './maquettes/boucles-v2.html' }
  ];
  let voile = null;

  function construire() {
    voile = document.createElement('div');
    voile.className = 'rt-voile dv-voile';
    voile.hidden = true;
    voile.innerHTML = `
      <div class="rt-carte dv-carte" role="dialog" aria-modal="true" aria-labelledby="dvTitre">
        <button type="button" class="rt-fermer" data-dv-fermer aria-label="Fermer">×</button>
        <h2 class="rt-titre" id="dvTitre">Développement</h2>
        <p class="rt-sous-titre">Essais et maquettes hors des modes de jeu.</p>
        <div class="dv-liste">${ENTREES.map(e => `
          <button type="button" class="dv-entree" data-dv="${e.id}">
            <span class="dv-icone" aria-hidden="true">${e.icone}</span>
            <span class="dv-texte"><b>${e.titre}</b><small>${e.sous}</small></span>
            ${e.lien ? '<span class="dv-ext" aria-hidden="true">↗</span>' : ''}
          </button>`).join('')}
        </div>
        <p class="dv-note">Les anciens rendus du plateau et des cartes se choisissent dans Réglages › Graphismes › Rendus d’essai.</p>
      </div>`;
    voile.addEventListener('click', e => {
      if (e.target === voile || e.target.closest('[data-dv-fermer]')) return fermer();
      const bouton = e.target.closest('[data-dv]');
      if (bouton) choisir(bouton.dataset.dv);
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && voile && !voile.hidden) fermer(); });
    document.body.appendChild(voile);
  }

  function choisir(id) {
    const entree = ENTREES.find(e => e.id === id);
    if (!entree) return;
    if (entree.lien) { window.open(entree.lien, '_blank', 'noopener'); return; }
    if (id === 'ouverture') {
      try { sessionStorage.removeItem('ilyos-ouverture-faite'); } catch (_) {}
      const url = new URL(location.href);
      url.searchParams.set('ouverture', '1');
      location.href = url.toString();
    }
  }

  function ouvrir() {
    if (!voile) construire();
    voile.hidden = false;
    voile.querySelector('.dv-entree')?.focus();
  }
  function fermer() { if (voile) voile.hidden = true; }

  window.ILYOS_DEVELOPPEMENT = { ouvrir, fermer };
})();
