/* ILYOS — MAQUETTE de l'onglet SUCCÈS du panneau Progression (menu/frame.js).
   Données INVENTÉES pour juger le rendu : aucune règle, aucun compteur ni
   déblocage réel. Rien ici n'est encore relié à js/game/progression.js.
   Tout est statique : médailles en SVG, aucune animation. */
(function(){
  /* Pictogrammes gravés au centre des médailles (grille 24 × 24).
     « f » = plein, « s » = trait. */
  const G={
    chute:'<path class="s" d="M12 2.5v9M8 8l4 4 4-4"/><path class="f" d="M3 15.5h18l-3.6 5.5H6.6z"/>',
    double:'<path class="s" d="M7.5 2.5v8M4.8 8l2.7 2.7L10.2 8M16.5 2.5v8M13.8 8l2.7 2.7L19.2 8"/><path class="f" d="M3 15.5h18l-3.6 5.5H6.6z"/>',
    file:'<circle class="f" cx="4.5" cy="12" r="2.6"/><circle class="f" cx="10.5" cy="12" r="2.6"/><circle class="f" cx="16.5" cy="12" r="2.6"/><path class="s" d="M19.5 7.5 23 12l-3.5 4.5"/>',
    vol:'<path class="f" d="M5 18 6.6 9.5l4 3.6L13 7l2.4 6.1 4-3.6L21 18z"/><path class="s" d="M5 21h16M2.5 9.5C2.5 5 6 2.5 10 3.2"/><path class="s" d="M8 1.6 10.4 3.3 8.7 5.7"/>',
    ile:'<path class="f" d="M3 9.5 12 6l9 3.5-9 3.5z"/><path class="f o" d="M5 11.2l7 2.8 7-2.8-7 9z"/><path class="s" d="M12 1.5v3"/>',
    magie:'<path class="s" d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4"/><path class="s" d="M17.6 2.4v4.5h-4.5"/><circle class="f" cx="12" cy="12" r="2.4"/>',
    passe:'<path class="s" d="M3 19C4.5 9.5 13 5 20.5 8"/><path class="s" d="M16.5 4.4 20.6 8l-4 3.2"/><circle class="f" cx="4" cy="19.5" r="2.2"/>',
    lancer:'<path class="f" d="M8 13 9.2 7.2l2.7 2.4L13.6 5l1.6 4.6 2.7-2.4L19 13z"/><path class="s" d="M8 15.5h11M2.5 21c2-3 4.4-4.6 7-5.2"/><path class="s" d="M3 12.5h2.5M2 9h3"/>',
    eclair:'<path class="f" d="M13.5 1.5 4.5 13.5h6.2L9.5 22.5l9-12.5h-6.4z"/>',
    pierre:'<path class="f" d="M3 12.5 12 9l9 3.5-9 3.5z"/><path class="f o" d="M5 14.2l7 2.8 7-2.8-7 7.3z"/><path class="f" d="M12 1.2l1.4 2.9 3.2.4-2.3 2.2.6 3.1L12 8.3 9.1 9.8l.6-3.1L7.4 4.5l3.2-.4z"/>',
    deuxcour:'<path class="f" d="M1.5 15 2.8 8.4l3 2.7L7.7 6.5l1.9 4.6 3-2.7L13.9 15z"/><path class="f o" d="M10.1 18 11.4 11.4l3 2.7 1.9-4.6 1.9 4.6 3-2.7L22.5 18z"/><path class="s" d="M10 21h12.5"/>',
    flamme:'<path class="f" d="M12 1.5c1 4.2 6.5 6.4 6.5 12.5a6.5 6.5 0 0 1-13 0c0-3.2 1.9-5.4 3.2-6.5 0 2.2 1 3.4 2.2 3.4C10.9 7.6 10 4.8 12 1.5z"/><path class="f o" d="M12 12.5c.6 2 3 3 3 5.4a3 3 0 0 1-6 0c0-1.4.8-2.4 1.5-3 .1 1 .6 1.5 1 1.5-.3-1.4-.2-2.6.5-3.9z"/>',
    bouclier:'<path class="f" d="M12 1.8 3.8 5v6.2c0 5.1 3.5 9.1 8.2 11 4.7-1.9 8.2-5.9 8.2-11V5z"/><path class="s d" d="m8 12 3 3 5.5-6"/>',
    retour:'<path class="s" d="M9.5 13.5 4 8l5.5-5.5"/><path class="s" d="M4 8h10.5a6.5 6.5 0 0 1 0 13H10"/>',
    rempart:'<path class="f" d="M3 21.5V8h3.2v3H9V8h3.2v3H15V8h3.2v3H21v10.5h-6.3v-5a2.7 2.7 0 0 0-5.4 0v5z"/>',
    etoile:'<path class="f" d="M12 1.8l3.1 6.3 6.9 1-5 4.9 1.2 6.9L12 17.6l-6.2 3.3L7 14l-5-4.9 6.9-1z"/>',
    escalier:'<path class="f" d="M2 21.5h20V3h-4.6v4.6h-4.6v4.6H8.2v4.6H3.6v4.7z"/><path class="f o" d="M19.7 1.2l.7 1.4 1.6.2-1.2 1.1.3 1.6-1.4-.8-1.4.8.3-1.6-1.2-1.1 1.6-.2z"/>',
    humeurs:'<path class="f" d="M4.5 6.5 7 9l-2.5 2.5L2 9z"/><path class="f" d="M12 2.5 15 5.5 12 8.5 9 5.5z"/><path class="f" d="M19.5 6.5 22 9l-2.5 2.5L17 9z"/><path class="f o" d="M5 21 6.5 13.5l3.2 2.8L12 11l2.3 5.3 3.2-2.8L19 21z"/>',
    piece:'<path class="f" d="M4 7.5h4.3a2.6 2.6 0 1 1 5.2 0H18v4.4a2.6 2.6 0 1 1 0 5.2V21.5h-4.5a2.6 2.6 0 1 0-5.2 0H4v-4.4a2.6 2.6 0 1 0 0-5.2z"/>',
    archives:'<path class="f" d="M3 6.5h4a2.3 2.3 0 1 1 4.6 0H15.5v3.9a2.3 2.3 0 1 1 0 4.6V19H11.6a2.3 2.3 0 1 0-4.6 0H3v-4a2.3 2.3 0 1 0 0-4.6z"/><path class="f o" d="M19.3 1.5l1 2 2.2.3-1.6 1.6.4 2.2-2-1-2 1 .4-2.2-1.6-1.6 2.2-.3z"/>',
    boussole:'<circle class="s" cx="12" cy="12" r="9.5"/><path class="f" d="M12 4.5 14.6 12 12 19.5 9.4 12z"/><circle class="f d" cx="12" cy="12" r="1.3"/>',
    phare:'<path class="f" d="M9.4 22l1.2-12.5h2.8L14.6 22z"/><path class="f" d="M8.5 8.5h7L14.4 5H9.6z"/><path class="s" d="M12 2v1.4M4 4.5l2.6 1.8M20 4.5l-2.6 1.8M2.8 10h3M18.2 10h3"/>',
    roue:'<circle class="s" cx="12" cy="12" r="9"/><circle class="f" cx="12" cy="12" r="2.6"/><path class="s" d="M12 3v6.4M12 14.6V21M3 12h6.4M14.6 12H21M5.6 5.6l4.5 4.5M13.9 13.9l4.5 4.5M18.4 5.6l-4.5 4.5M10.1 13.9l-4.5 4.5"/>',
    patte:'<ellipse class="f" cx="12" cy="16.2" rx="5" ry="4.4"/><ellipse class="f" cx="5" cy="10.2" rx="2.1" ry="2.7"/><ellipse class="f" cx="9.3" cy="6" rx="2.1" ry="2.8"/><ellipse class="f" cx="14.7" cy="6" rx="2.1" ry="2.8"/><ellipse class="f" cx="19" cy="10.2" rx="2.1" ry="2.7"/>',
    boucle:'<path class="s" d="M12 12c-2.2-3.4-8-3.4-8 0s5.8 3.4 8 0 8-3.4 8 0-5.8 3.4-8 0z"/><path class="s" d="M12 4v2.4M12 17.6V20"/>',
    damier:'<path class="f" d="M3 3h9v9H3zM12 12h9v9h-9z"/><path class="s" d="M3 3h18v18H3z"/>',
    grand:'<path class="s" d="M2.5 2.5h19v19h-19zM8.8 2.5v19M15.2 2.5v19M2.5 8.8h19M2.5 15.2h19"/><path class="f" d="M8.8 8.8h6.4v6.4H8.8z"/>',
    duo:'<circle class="f" cx="8" cy="7" r="3.3"/><circle class="f o" cx="16.5" cy="7.6" r="3"/><path class="f" d="M1.5 21c0-4.5 2.8-8 6.5-8s6.5 3.5 6.5 8z"/><path class="f o" d="M13.4 13.8c.9-.5 2-.8 3.1-.8 3.4 0 6 3.2 6 7.6V21h-6.6c0-2.9-.9-5.3-2.5-7.2z"/>',
    globe:'<circle class="s" cx="12" cy="12" r="9.5"/><path class="s" d="M2.5 12h19M12 2.5c-3.2 3-3.2 16 0 19M12 2.5c3.2 3 3.2 16 0 19M4.4 6.5h15.2M4.4 17.5h15.2"/>',
    ilot:'<path class="f" d="M3 13 12 9.5 21 13l-9 3.5z"/><path class="f o" d="M5 14.7l7 2.8 7-2.8-7 7z"/><path class="f" d="M8.5 11.4V7.5L12 4.5l3.5 3v3.9L12 12.8z"/>',
    chateau:'<path class="f" d="M2.5 21.5v-12h2.8v2.2h2V9.5h2.8V4h1.6V2h.6v2h1.6v5.5h2.8v2.2h2V9.5h2.8v12h-7.2v-4a2.6 2.6 0 0 0-5.2 0v4z"/>',
    sablier:'<path class="s" d="M5.5 2.5h13M5.5 21.5h13M7 2.5c0 6 10 6 10 9.5s-10 3.5-10 9.5M17 2.5c0 6-10 6-10 9.5s10 3.5 10 9.5"/><path class="f" d="M8.6 19.6c.8-2.6 6-2.6 6.8 0z"/>',
    coffre:'<path class="f" d="M2.5 10a4 4 0 0 1 4-4h11a4 4 0 0 1 4 4v1h-19z"/><path class="f o" d="M2.5 12h19v8.5h-19z"/><path class="f d" d="M10 10h4v5h-4z"/>',
    montagne:'<path class="f" d="M1.5 21 9 7.5l4.2 6.6 2.8-3.8L22.5 21z"/><path class="f o" d="M9 7.5l2 3.3-1.2-.6-.8 1.3-.9-1.3-1.1.6z"/><path class="s" d="M9 2.5v5"/><path class="f" d="M9 2.5h4.6L12.5 4l1.1 1.5H9z"/>',
    ruban:'<path class="f" d="M5.5 2h13v19.5L12 17.3l-6.5 4.2z"/><path class="s d" d="M9 7.5h6M9 11h6"/>',
    secret:'<path class="s" d="M8.6 8.4a3.6 3.6 0 1 1 5.2 3.2c-1.1.6-1.8 1.3-1.8 2.6v1"/><circle class="f" cx="12" cy="19.2" r="1.4"/>'
  };

  /* Récompenses : uniquement des cosmétiques, faits d'assets déjà présents
     (bandes de ciel CC0 non utilisées, couleurs, titres) ou dessinés en SVG
     (cadres du blason de niveau, effets de victoire). Aucune monétisation. */
  const R={
    titre:n=>({type:'titre',nom:n}),
    couleur:(n,c)=>({type:'couleur',nom:n,valeur:c}),
    ciel:(n,num)=>({type:'ciel',nom:n,image:`../assets/sky/sky-band-${num}.webp`}),
    cadre:(n,forme)=>({type:'cadre',nom:n,forme}),
    effet:(n,forme)=>({type:'effet',nom:n,forme})
  };

  /* palier : bronze, argent ou or. etat : obtenu (avec la date), encours
     (fait / cible) ou verrou. cache : nom et but tus jusqu'au déblocage. */
  const SUCCES=[
    /* BEAUX COUPS : un geste précis pendant une partie (hors énigmes). */
    {cat:'coups',id:'plongeon',nom:'Plongeon',palier:'bronze',g:'chute',texte:'Faire tomber un gardien adverse dans le vide.',r:R.titre('Vent du large'),etat:'obtenu',quand:'2 oct.'},
    {cat:'coups',id:'larcin',nom:'Larcin',palier:'bronze',g:'vol',texte:'Voler la couronne d’un porteur adverse.',r:R.titre('Chapardeur des cimes'),etat:'obtenu',quand:'5 oct.'},
    {cat:'coups',id:'pont',nom:'Pont jeté',palier:'bronze',g:'ile',texte:'Poser une île puis marquer avec, dans le même tour.',r:R.couleur('Jade','#3fae7a'),etat:'obtenu',quand:'19 oct.'},
    {cat:'coups',id:'main-ciel',nom:'Main du ciel',palier:'argent',g:'magie',texte:'Faire tomber un gardien adverse en tournant son île avec la Magie.',r:R.ciel('Ciel d’orage','01'),etat:'obtenu',quand:'3 nov.'},
    {cat:'coups',id:'eclair',nom:'Éclair',palier:'argent',g:'eclair',texte:'Gagner une partie en 8 manches ou moins.',r:R.ciel('Grand beau','16'),etat:'obtenu',quand:'21 nov.'},
    {cat:'coups',id:'derniere',nom:'Dernière pierre',palier:'argent',g:'pierre',texte:'Gagner au départage en posant toi-même la dernière île.',r:R.titre('Maître du dernier mot'),etat:'obtenu',quand:'14 déc.'},
    {cat:'coups',id:'vague',nom:'La Vague',palier:'argent',g:'file',texte:'Pousser une file de trois gardiens d’une seule carte.',r:R.couleur('Écume','#a8ece6'),etat:'verrou'},
    {cat:'coups',id:'passe',nom:'Passe d’or',palier:'argent',g:'passe',texte:'Marquer avec une couronne reçue d’une passe dans le même tour.',r:R.titre('Passeur d’aube'),etat:'verrou'},
    {cat:'coups',id:'lancer',nom:'Couronne au vent',palier:'argent',g:'lancer',texte:'Faire voler une couronne en poussant son porteur, puis la rattraper au même tour.',r:R.cadre('Ailes d’argent','ailes'),etat:'verrou'},
    {cat:'coups',id:'carambolage',nom:'Carambolage',palier:'or',g:'double',texte:'Faire tomber deux gardiens adverses d’une seule poussée.',r:R.cadre('Laurier d’or','laurier'),etat:'verrou'},
    {cat:'coups',id:'double',nom:'Coup double',palier:'or',g:'deuxcour',texte:'Marquer deux couronnes dans le même tour.',r:R.ciel('Ciel de braise','19'),etat:'verrou'},
    {cat:'coups',id:'flamme',nom:'Retour de flamme',palier:'or',g:'flamme',texte:'Gagner une partie après avoir été mené 0 à 2.',r:R.effet('Pluie d’étoiles','etoiles'),etat:'verrou'},
    {cat:'coups',id:'intouchable',nom:'Intouchable',palier:'or',g:'bouclier',texte:'Gagner 3 à 0 sans perdre un seul gardien.',r:R.titre('L’Intouchable'),etat:'verrou'},
    {cat:'coups',id:'envoyeur',nom:'Retour à l’envoyeur',palier:'or',g:'retour',cache:true,indice:'Œil pour œil, poussée pour poussée…',texte:'Au tour suivant, faire tomber le gardien qui vient de pousser l’un des tiens dans le vide.',r:R.couleur('Obsidienne','#463c66'),etat:'verrou'},
    {cat:'coups',id:'rempart',nom:'Rempart',palier:'argent',g:'rempart',cache:true,indice:'Ils ne passeront pas.',texte:'Chasser trois porteurs adverses des cases de ton village dans une même partie.',r:R.titre('Rempart vivant'),etat:'verrou'},

    /* MODES : finir, battre ou explorer chaque façon de jouer. */
    {cat:'modes',id:'tuto',nom:'Premiers pas',palier:'bronze',g:'etoile',texte:'Terminer le Tutoriel.',r:R.titre('Apprenti des îles'),etat:'obtenu',quand:'1 oct.'},
    {cat:'modes',id:'grand',nom:'Grand large',palier:'bronze',g:'grand',texte:'Gagner une partie sur le plateau 13 × 13.',r:R.titre('Navigateur'),etat:'obtenu',quand:'27 oct.'},
    {cat:'modes',id:'acte',nom:'Déchiffreur',palier:'bronze',g:'piece',texte:'Résoudre toutes les énigmes d’un acte.',r:R.titre('Déchiffreur'),etat:'obtenu',quand:'10 nov.'},
    {cat:'modes',id:'loup',nom:'Dompteur',palier:'bronze',g:'patte',texte:'Faire tomber un loup en mode Rotation.',r:R.titre('Dompteur de loups'),etat:'verrou'},
    {cat:'modes',id:'duo',nom:'Frères d’armes',palier:'bronze',g:'duo',texte:'Gagner une partie en 2 contre 2.',r:R.couleur('Lagon profond','#1f8fa6'),etat:'verrou'},
    {cat:'modes',id:'echelle',nom:'L’échelle des CPU',palier:'argent',g:'escalier',texte:'Battre le CPU Facile, Normal, Difficile puis Expert.',r:R.couleur('Améthyste','#9a6bff'),etat:'encours',fait:3,cible:4},
    {cat:'modes',id:'traversee',nom:'Grande Traversée',palier:'argent',g:'boussole',texte:'Terminer la région I de l’Aventure.',r:R.ciel('Ciel lilas','07'),etat:'encours',fait:4,cible:6},
    {cat:'modes',id:'rotation',nom:'Tour de Rotation',palier:'argent',g:'roue',texte:'Gagner dans quatre buts différents de Rotation.',r:R.couleur('Nacre','#efe3d0'),etat:'encours',fait:2,cible:4},
    {cat:'modes',id:'boucles',nom:'Maître des boucles',palier:'argent',g:'boucle',texte:'Terminer les trois sanctuaires des Boucles.',r:R.ciel('Nuit sans lune','12'),etat:'encours',fait:1,cible:3},
    {cat:'modes',id:'stratege',nom:'Stratège',palier:'argent',g:'damier',texte:'Gagner sur cinq duels symétriques différents.',r:R.titre('Stratège des quatre coins'),etat:'encours',fait:2,cible:5},
    {cat:'modes',id:'en-ligne',nom:'Par-delà les nuées',palier:'argent',g:'globe',texte:'Gagner une partie en ligne.',r:R.cadre('Nuées','nuees'),etat:'verrou'},
    {cat:'modes',id:'humeurs',nom:'Trois humeurs',palier:'or',g:'humeurs',texte:'Battre le CPU Expert dans ses trois styles : Rush, Avare et Combat.',r:R.ciel('Ciel d’ambre','21'),etat:'encours',fait:1,cible:3},
    {cat:'modes',id:'phare',nom:'L’Archipel rallumé',palier:'or',g:'phare',texte:'Terminer les quatre actes de la campagne en coopération.',r:R.titre('Porteur de flamme'),etat:'encours',fait:1,cible:4},
    {cat:'modes',id:'archives',nom:'Archiviste du ciel',palier:'or',g:'archives',texte:'Résoudre toutes les énigmes du jeu.',r:R.cadre('Constellation','constellation'),etat:'encours',fait:23,cible:51},

    /* FIDÉLITÉ : revenir, jouer, collectionner. */
    {cat:'fidelite',id:'pelerin',nom:'Pèlerin',palier:'bronze',g:'ilot',texte:'Recevoir 30 offrandes du jour.',r:R.titre('Pèlerin des îlots'),etat:'encours',fait:9,cible:30},
    {cat:'fidelite',id:'batisseur',nom:'Bâtisseur',palier:'argent',g:'chateau',texte:'Bâtir quatre hameaux d’offrande complets (le château du 7e jour).',r:R.ciel('Brume d’argent','20'),etat:'encours',fait:1,cible:4},
    {cat:'fidelite',id:'centenaire',nom:'Centenaire',palier:'argent',g:'sablier',texte:'Terminer 100 parties.',r:R.couleur('Or blanc','#f7f1d8'),etat:'encours',fait:40,cible:100},
    {cat:'fidelite',id:'saison',nom:'Saison accomplie',palier:'or',g:'ruban',texte:'Atteindre le palier 30 d’une saison.',r:R.cadre('Couronne de saison','saison'),etat:'encours',fait:11,cible:30},
    {cat:'fidelite',id:'collection',nom:'Collectionneur',palier:'or',g:'coffre',texte:'Débloquer 40 objets de la collection.',r:R.effet('Couronnes d’or','couronnes'),etat:'encours',fait:18,cible:40},
    {cat:'fidelite',id:'sommet',nom:'Sommet',palier:'or',g:'montagne',texte:'Atteindre le niveau 30.',r:R.titre('Légende d’Ilyos'),etat:'encours',fait:12,cible:30}
  ];

  const CATS=[
    {cle:'coups',nom:'BEAUX COUPS',note:'Les gestes qui font une partie.'},
    {cle:'modes',nom:'MODES',note:'Chaque façon de jouer a ses épreuves.'},
    {cle:'fidelite',nom:'FIDÉLITÉ',note:'Revenir, jouer, collectionner.'}
  ];
  const PALIERS={bronze:'BRONZE',argent:'ARGENT',or:'OR'};
  const TYPES={titre:'Titre',couleur:'Couleur',ciel:'Ciel',cadre:'Cadre du blason',effet:'Effet de victoire'};
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

  /* Médaille : listel cranté en métal du palier, champ de nuit, pictogramme
     gravé. Verrouillée = bronze terni, pictogramme en creux ; en cours = arc
     d'or sur le listel ; cachée = point d'interrogation. Les dégradés sont
     déclarés une seule fois (defs()) et partagés par toutes les médailles. */
  const CRANS=(()=>{let d='';for(let i=0;i<32;i++){const a=i*Math.PI/16,r=i%2?45.5:48.5;d+=(i?'L':'M')+(50+r*Math.sin(a)).toFixed(2)+' '+(50-r*Math.cos(a)).toFixed(2)}return d+'Z'})();
  function defs(){
    const m=(id,a,b,c)=>`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
    return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
      ${m('sc-or','#fff0bf','#e2b65a','#8c5f1c')}${m('sc-argent','#ffffff','#c3cdda','#6d7a8c')}${m('sc-bronze','#ffd9b0','#c98450','#6e3b17')}
      ${m('sc-gr-or','#fff6d6','#f2cd77','#b98632')}${m('sc-gr-argent','#ffffff','#dfe6ef','#9aa8ba')}${m('sc-gr-bronze','#ffe8cf','#e7a877','#a5612f')}
      <radialGradient id="sc-champ" cx=".5" cy=".32" r=".75"><stop offset="0" stop-color="#2d5878"/><stop offset=".7" stop-color="#0d2233"/><stop offset="1" stop-color="#07131e"/></radialGradient>
      <radialGradient id="sc-champ-eteint" cx=".5" cy=".32" r=".75"><stop offset="0" stop-color="#1a2735"/><stop offset="1" stop-color="#0a121b"/></radialGradient>
    </defs></svg>`;
  }
  function medaille(s,taille){
    const obtenu=s.etat==='obtenu', secret=s.cache&&!obtenu;
    const p=s.palier, glyphe=G[secret?'secret':s.g]||G.etoile;
    const arc=s.etat==='encours'?Math.max(.04,Math.min(1,s.fait/s.cible)):0;
    const C=2*Math.PI*41;
    return `<svg class="sc-med ${obtenu?'on':'off'} sc-${p}" viewBox="0 0 100 100" width="${taille}" height="${taille}" aria-hidden="true">
      <path d="${CRANS}" class="sc-listel" fill="${obtenu?`url(#sc-${p})`:'#1d2834'}"/>
      <circle cx="50" cy="50" r="41" class="sc-anneau"/>
      ${arc?`<circle cx="50" cy="50" r="41" class="sc-arc" stroke-dasharray="${(C*arc).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/>`:''}
      <circle cx="50" cy="50" r="35.5" fill="url(#sc-champ${obtenu?'':'-eteint'})" class="sc-champ"/>
      <g class="sc-glyphe" transform="translate(26 26) scale(2)" style="--gf:url(#sc-gr-${p})">${glyphe}</g>
    </svg>`;
  }
  /* Aperçu de la récompense, sur le modèle de la piste de saison. */
  function apercu(r){
    if(r.type==='couleur') return `<i class="sc-prix sc-prix-gemme" style="--c:${esc(r.valeur)}"></i>`;
    if(r.type==='ciel') return `<i class="sc-prix sc-prix-ciel" style="background-image:url('${esc(r.image)}')"></i>`;
    if(r.type==='titre') return `<i class="sc-prix sc-prix-plaque"><svg viewBox="0 0 24 24"><path d="M3 9h18l-2 3 2 3H3l2-3-2-3Z" fill="#2b1a05" opacity=".85"/></svg></i>`;
    if(r.type==='cadre') return `<i class="sc-prix sc-prix-cadre">${cadre(r.forme)}</i>`;
    return `<i class="sc-prix sc-prix-effet sc-effet-${esc(r.forme)}"></i>`;
  }
  /* Cadres du blason de niveau (nouvelle catégorie de la collection). */
  function cadre(forme){
    const anneau='<circle cx="20" cy="20" r="12.5" fill="#0d2233" stroke="#f4d28e" stroke-width="1.6"/><text x="20" y="24.2" text-anchor="middle" font-family="Cinzel Decorative,Georgia,serif" font-weight="900" font-size="11" fill="#f4d28e">12</text>';
    const formes={
      laurier:'<g fill="#e2b65a">'+[...Array(7)].map((_,i)=>{const a=(200+i*20)*Math.PI/180;const x=20+16.5*Math.cos(a),y=20-16.5*Math.sin(a);return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="1.6" ry="3.4" transform="rotate(${(-(200+i*20)+90).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/><ellipse cx="${(40-x).toFixed(1)}" cy="${y.toFixed(1)}" rx="1.6" ry="3.4" transform="rotate(${((200+i*20)-90).toFixed(0)} ${(40-x).toFixed(1)} ${y.toFixed(1)})"/>`}).join('')+'</g>',
      ailes:'<g fill="#dfe6ef"><path d="M7.5 15C3 13 1.5 9 1 6c2.5 2 4.6 2.6 7.6 3.2-1.8.6-2.6 1.4-3 2.4 1.4-.5 2.6-.5 3.6 0z"/><path d="M32.5 15c4.5-2 6-6 6.5-9-2.5 2-4.6 2.6-7.6 3.2 1.8.6 2.6 1.4 3 2.4-1.4-.5-2.6-.5-3.6 0z"/></g>',
      nuees:'<g fill="#cfe3f2"><path d="M4 30a4 4 0 0 1 3.4-5.5A5 5 0 0 1 16 26a3.5 3.5 0 0 1 2 6H6a2.5 2.5 0 0 1-2-2z"/><path d="M36 30a4 4 0 0 0-3.4-5.5A5 5 0 0 0 24 26a3.5 3.5 0 0 0-2 6h12a2.5 2.5 0 0 0 2-2z"/></g>',
      constellation:'<g fill="#fff3c9">'+[[20,3],[33,9],[37.5,22],[31,34],[9,34],[2.5,22],[7,9]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.5"/>`).join('')+'</g><path d="M20 3 33 9 37.5 22 31 34M9 34 2.5 22 7 9 20 3" fill="none" stroke="#f4d28e" stroke-width=".5" opacity=".7"/>',
      saison:'<path d="M9 9.5 11 3l4.5 4L20 1l4.5 6L29 3l2 6.5" fill="#e2b65a" stroke="#8c5f1c" stroke-width=".6"/><path d="M11 33l-4 5.5 4.5-1 1.5 2.5 2-5.5M29 33l4 5.5-4.5-1-1.5 2.5-2-5.5" fill="#c64a4a"/>'
    };
    return `<svg viewBox="0 0 40 40" aria-hidden="true">${formes[forme]||''}${anneau}</svg>`;
  }
  function carte(s){
    const obtenu=s.etat==='obtenu', secret=s.cache&&!obtenu;
    const nom=secret?'Succès caché':s.nom, texte=secret?`<i>${esc(s.indice)}</i>`:esc(s.texte);
    const bas=obtenu?`<span class="sc-quand">Obtenu le ${esc(s.quand)}</span>`
      :s.etat==='encours'?`<span class="sc-barre"><i style="width:${Math.round(100*s.fait/s.cible)}%"></i></span><span class="sc-compte">${s.fait} / ${s.cible}</span>`
      :`<span class="sc-quand verrou">À accomplir</span>`;
    return `<li class="sc-carte ${s.etat}${secret?' secret':''} sc-${s.palier}" data-cat="${s.cat}">
      <span class="sc-medaille">${medaille(s,78)}${s.palier==='or'?'<i class="sc-ruban" aria-hidden="true"></i>':''}</span>
      <span class="sc-texte">
        <small class="sc-palier">${PALIERS[s.palier]}</small>
        <b>${esc(nom)}</b>
        <span class="sc-but">${texte}</span>
        <span class="sc-bas">${bas}</span>
      </span>
      <span class="sc-recompense${secret?' voile':''}" title="${secret?'Récompense cachée':esc(TYPES[s.r.type]+' : '+s.r.nom)}">${apercu(s.r)}<span><small>${TYPES[s.r.type]}</small>${secret?'???':esc(s.r.nom)}</span></span>
    </li>`;
  }
  function bilan(){
    const total=SUCCES.length, faits=SUCCES.filter(s=>s.etat==='obtenu');
    const parPalier=p=>[faits.filter(s=>s.palier===p).length,SUCCES.filter(s=>s.palier===p).length];
    const C=2*Math.PI*44, part=faits.length/total;
    const proches=SUCCES.filter(s=>s.etat==='encours').sort((a,b)=>b.fait/b.cible-a.fait/a.cible).slice(0,2);
    const dernier=faits[faits.length-1];
    return `<div class="sc-bilan">
      <div class="sc-total">
        <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" class="pp-anneau-fond" stroke-width="6"/><circle cx="50" cy="50" r="44" class="pp-anneau-plein" stroke-width="6" stroke-dasharray="${(C*part).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/></svg>
        <b>${faits.length}<small>/ ${total}</small></b>
      </div>
      <div class="sc-paliers">
        <small class="sc-etiquette">TABLEAU D’HONNEUR</small>
        <ul>${['or','argent','bronze'].map(p=>{const [a,b]=parPalier(p);return `<li class="sc-${p}">${medaille({palier:p,g:'etoile',etat:a?'obtenu':'verrou'},34)}<span><b>${a}</b> / ${b}</span><small>${PALIERS[p]}</small></li>`}).join('')}</ul>
        ${dernier?`<p class="sc-dernier">Dernier obtenu : <b>${esc(dernier.nom)}</b>, le ${esc(dernier.quand)}</p>`:''}
      </div>
      <div class="sc-proches">
        <small class="sc-etiquette">À PORTÉE DE MAIN</small>
        ${proches.map(s=>`<div class="sc-proche">${medaille(s,46)}<span><b>${esc(s.nom)}</b><span class="sc-barre"><i style="width:${Math.round(100*s.fait/s.cible)}%"></i></span><small>${s.fait} / ${s.cible} · ${esc(s.r.nom)}</small></span></div>`).join('')}
      </div>
    </div>`;
  }
  function html(filtre){
    const f=CATS.some(c=>c.cle===filtre)?filtre:'tous';
    const puces=[['tous','TOUS',SUCCES.length],...CATS.map(c=>[c.cle,c.nom,SUCCES.filter(s=>s.cat===c.cle).length])];
    return `${defs()}<div class="sc-onglet">${bilan()}
      <div class="sc-filtres" role="radiogroup" aria-label="Familles de succès">${puces.map(([cle,nom,n])=>`<button type="button" role="radio" data-sc-filtre="${cle}" aria-checked="${f===cle}">${nom}<small>${n}</small></button>`).join('')}</div>
      ${CATS.filter(c=>f==='tous'||f===c.cle).map(c=>{
        const liste=SUCCES.filter(s=>s.cat===c.cle);
        return `<section class="sc-section"><h3>${c.nom}<small>${c.note}</small><span class="sc-section-compte">${liste.filter(s=>s.etat==='obtenu').length} / ${liste.length}</span></h3><ul class="sc-grille">${liste.map(carte).join('')}</ul></section>`;
      }).join('')}
      <p class="coll-note">Maquette : succès, progrès et dates inventés pour juger le rendu.</p>
    </div>`;
  }
  window.ILYOS_SUCCES_MAQUETTE={html,liste:SUCCES,nouveaux:1};
})();
