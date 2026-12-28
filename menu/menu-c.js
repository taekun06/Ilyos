/* MENU C : accueil, écran Jouer et portes de Campagne / Défis / Apprendre.
   La logique reste celle de frame.js : chaque choix actionne le bouton réel
   (data-mode, data-action, badge de progression) resté dans .home-layout,
   masqué. Rien d'autre n'est envoyé au jeu. */
(function(){
  const home=document.getElementById('home');
  if(!home) return;
  const $=s=>home.querySelector(s);
  const reel=s=>document.querySelector(s);
  const actionner=sel=>{const b=reel(sel);if(b)b.click();return !!b};
  const SVG={
    aide:'<svg class="c-s" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.3 2.4c-.6.3-.9.8-.9 1.5v.5"/><circle cx="12" cy="16.9" r=".6" fill="currentColor"/></svg>',
    eng:'<svg class="c-s" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    ret:'<svg class="c-s" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>'
  };
  const MODES=[
    {mode:'solo',t:'Solo',p:'Contre le CPU',n:1,bs:'300%',bp:'4% 22%'},
    {mode:'duel',t:'Duel local',p:'Deux joueurs, un écran',n:2,duo:1},
    {mode:'team',t:'2 contre 2',p:'Deux équipes',n:4,src:'url(./assets/home-bg.svg)',bs:'330%',bp:'50% 58%'},
    {mode:'online',t:'En ligne',p:'Un salon, un code',n:2,bs:'300%',bp:'98% 22%'}
  ];
  const ROM=['I','II','III','IV'];
  const ECRANS={
    campagne:{t:'Campagne',s:'Deux grands voyages à travers l’archipel.',p:[
      {a:'aventure',num:'Solo',t:'La Grande Traversée',p:'Une aventure continue, île après île.',img:'aventure'},
      {a:'campagne',num:'Coopération',t:'L’Archipel qui s’éteint',p:'Ensemble contre la nuit, en quatre actes.',img:'coop'}]},
    defis:{t:'Défis',s:'Des énigmes et des épreuves pour affûter ton jeu.',p:[
      {a:'puzzle',num:'Puzzles',t:'Énigmes',p:'Une position, un coup gagnant.',img:'enigmes'},
      {a:'boucles',num:'Boucles',t:'Sanctuaires',p:'Ton écho rejoue tes ordres.',img:'sanctuaires'},
      {a:'ascension',num:'Ascension',t:'Première ascension',p:'L’ancien parcours raconté, jusqu’à la couronne.',img:'tour'},
      {a:'table-os',num:'Duel',t:'La Table d’os',p:'Ossian le squelette, règles découvertes en jouant.',img:'os'}]},
    apprendre:{t:'Apprendre',s:'Du premier coup aux combos.',p:[
      {a:'quick',num:'Pour débuter',t:'Tutoriel',p:'Une partie guidée, pas à pas.',img:'quick',badge:'POUR DÉBUTER'},
      {a:'tutorial',num:'Tutoriel complet',t:'Immersion',p:'L’histoire de l’archipel, en jouant.',img:'immersion'},
      {a:'decouverte-libre',num:'À ton rythme',t:'Découverte libre',p:'Essaie chaque action sans pression.',img:'decouverte'},
      {a:'rules',num:'Lecture',t:'Les règles',p:'Tout le jeu, en un coup d’œil.',img:'regles'}]}
  };
  const ENTREES=[['campagne','Campagne'],['defis','Défis'],['rotation','Rotation'],['apprendre','Apprendre'],['collection','Collection']];
  const fond=m=>m.duo?`<span class="c-img c-m1"></span><span class="c-img c-m2"></span><i class="c-fil"></i>`:`<span class="c-img" style="${m.src?`--src:${m.src};`:''}--bs:${m.bs};--bp:${m.bp}"></span>`;
  const pts=n=>`<span class="c-pts">${'<i class="p"></i>'.repeat(n)}${'<i></i>'.repeat(4-n)}</span>`;

  const ui=document.createElement('div');
  ui.className='c-ui';ui.id='cUi';ui.dataset.vue='accueil';
  ui.innerHTML=`<div class="c-toile"></div><div class="c-voile"></div>
  <header class="c-haut">
    <button type="button" class="c-profil" id="cProfil" hidden aria-label="Progression : niveau, quêtes et offrande"><span class="c-anneau"><b>1</b></span><span><span class="c-n">Niveau</span><span class="c-x"></span></span><i class="c-alerte" hidden></i></button>
    <button type="button" class="c-ico" id="cAide" aria-label="Règles">${SVG.aide}</button>
    <div class="c-eng"><button type="button" class="c-ico" id="cEng" aria-label="Réglages" aria-expanded="false" aria-controls="cRegl">${SVG.eng}</button>
      <div class="c-regl" id="cRegl" hidden><h4>Réglages</h4>
        <button type="button" data-c="fullscreen">Plein écran<i class="c-bascule" id="cPlein"></i></button>
        <div class="c-sep"></div>
        <button type="button" data-c="rules">Règles</button>
        <button type="button" data-c="aivsai">IA contre IA</button>
        <button type="button" data-c="retours">Signaler un bug</button>
        <button type="button" data-c="credits">Crédits</button>
        <button type="button" data-c="developpement">Développement</button>
        <button type="button" class="c-tout" data-c="settings">Tous les réglages</button>
      </div></div>
  </header>
  <section class="c-vue on" id="cAccueil">
    <img class="c-logo" src="./assets/ilyos-logo.svg?v=celestes-2" alt="ILYOS, les îles célestes">
    <nav class="c-bande c-e" style="--i:2" aria-label="Menu principal"><span class="c-l2"></span>${ENTREES.slice(0,2).map(([id,t],k)=>`<button type="button" class="c-lc" data-entree="${id}">${t}</button>${k?'':'<span class="c-dia"></span>'}`).join('')}<span class="c-dia"></span><button type="button" class="c-bj" id="cJouer" data-entree="jouer">JOUER</button><span class="c-dia"></span>${ENTREES.slice(2).map(([id,t],k)=>`<button type="button" class="c-lc" data-entree="${id}">${t}</button>${k<2?'<span class="c-dia"></span>':''}`).join('')}</nav>
    <div class="c-bas c-e" style="--i:5"><button type="button" class="c-pastille c-or" data-c="resume" hidden><i></i>Reprendre la partie</button><button type="button" class="c-pastille" data-c="offrande" hidden><i></i>Offrande du jour prête</button></div>
    <div class="c-tel">
      <div class="c-ligne"><button type="button" class="c-pastille c-or" data-c="resume" hidden><i></i>Reprendre la partie</button><button type="button" class="c-pastille" data-c="offrande" hidden><i></i>Offrande du jour</button></div>
      <div class="c-tm4">${MODES.map((m,i)=>`<button type="button" class="c-tm c-e" style="--i:${i+2}" data-mode-c="${m.mode}" data-mode="${m.mode}">${fond(m)}<span class="c-r">${ROM[i]}</span><b>${m.t}</b><small>${m.p}</small>${pts(m.n)}</button>`).join('')}</div>
      <div class="c-tpl">${ENTREES.map(([id,t],k)=>`<button type="button" class="c-tp c-e" style="--i:${k+6}" data-entree="${id}"><span class="c-dia"></span>${t}</button>`).join('')}</div>
    </div>
  </section>
  <section class="c-vue" id="cModes">
    <button type="button" class="c-retour c-e" data-retour>${SVG.ret}Menu</button>
    <div class="c-titre c-e" style="--i:1"><h2>Jouer</h2><p>Choisis comment affronter l’archipel.</p></div>
    <div class="c-portes">${MODES.map((m,i)=>`<button type="button" class="c-porte c-e" style="--dy:30px;--i:${i+2}" data-mode-c="${m.mode}" data-mode="${m.mode}">${fond(m)}<span class="c-big">${ROM[i]}</span><span class="c-cnt"><span class="c-num">0${i+1}</span><h3>${m.t}</h3><p>${m.p}</p>${pts(m.n)}</span></button>`).join('')}</div>
  </section>
  <section class="c-vue" id="cEcran">
    <button type="button" class="c-retour c-e" data-retour>${SVG.ret}Menu</button>
    <div class="c-titre c-e" style="--i:1"><h2></h2><p></p></div>
    <div class="c-portes"></div>
  </section>`;
  home.appendChild(ui);

  /* ── vues ── */
  function vue(nom,id){
    ui.dataset.vue=nom;
    const cible={accueil:'cAccueil',modes:'cModes',ecran:'cEcran'}[nom];
    ui.querySelectorAll('.c-vue').forEach(v=>v.classList.toggle('on',v.id===cible));
    if(nom==='ecran'){
      const e=ECRANS[id];const s=ui.querySelector('#cEcran');
      s.querySelector('h2').textContent=e.t;s.querySelector('.c-titre p').textContent=e.s;
      const pt=s.querySelector('.c-portes');pt.classList.toggle('c-deux',e.p.length===2);
      pt.innerHTML=e.p.map((p,i)=>`<button type="button" class="c-porte c-e" style="--dy:30px;--i:${i+2}" data-action-c="${p.a}"><span class="c-img c-em" style="--src:url(./assets/c/${p.img}.webp)"></span>${p.badge?`<span class="c-badge">${p.badge}</span>`:''}<span class="c-big">${ROM[i]}</span><span class="c-cnt"><span class="c-num">${p.num}</span><h3>${p.t}</h3><p>${p.p}</p></span></button>`).join('');
    }
    const actif=ui.querySelector('.c-vue.on');
    actif.classList.remove('on');void actif.offsetWidth;actif.classList.add('on');
  }
  function entree(id){
    if(id==='jouer') return vue('modes');
    if(ECRANS[id]) return vue('ecran',id);
    if(id==='rotation') return window.ILYOS_ROTATION_MENU?.ouvrir?.();
    if(id==='collection') return ouvrirCollection();
  }
  function ouvrirCollection(){
    if(!actionner('#profilBadge')) return;
    requestAnimationFrame(()=>{const o=document.querySelector('.pp-onglets [data-onglet="collection"]');if(o&&o.getAttribute('aria-selected')!=='true')o.click()});
  }
  ui.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||!ui.contains(b)) return;
    if(b.dataset.entree) return entree(b.dataset.entree);
    if(b.hasAttribute('data-retour')) return vue('accueil');
    if(b.dataset.modeC) return actionner(`.home-layout .card[data-mode="${b.dataset.modeC}"]`);
    if(b.dataset.actionC) return actionner(`.home-layout [data-action="${b.dataset.actionC}"]`);
    const c=b.dataset.c;
    if(!c) return;
    if(b.closest('.c-regl')) fermerRegl();
    if(c==='resume') return actionner('#resumeHomeBtn');
    if(c==='offrande') return actionner('#offrandePill')||actionner('#profilBadge');
    actionner(`.home-layout [data-action="${c}"]`);
  });
  ui.querySelector('#cProfil').addEventListener('click',()=>actionner('#profilBadge'));
  ui.querySelector('#cAide').addEventListener('click',()=>actionner('.home-layout [data-action="help"]'));

  /* ── réglages (engrenage) ── */
  const eng=ui.querySelector('#cEng'),regl=ui.querySelector('#cRegl');
  function fermerRegl(){regl.hidden=true;eng.setAttribute('aria-expanded','false')}
  eng.addEventListener('click',e=>{e.stopPropagation();const o=regl.hidden;regl.hidden=!o;eng.setAttribute('aria-expanded',String(o));syncPlein()});
  document.addEventListener('click',e=>{if(!e.target.closest?.('.c-eng')) fermerRegl()});
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape') return;
    if(!regl.hidden) return fermerRegl();
    if(home.classList.contains('active')&&ui.dataset.vue!=='accueil'&&!document.querySelector('.menu-modal.open')) vue('accueil');
  });
  function docPlein(){try{return parent?.document||document}catch(_){return document}}
  function syncPlein(){ui.querySelector('#cPlein').classList.toggle('on',!!docPlein().fullscreenElement)}
  docPlein().addEventListener('fullscreenchange',syncPlein);

  /* ── miroir des éléments réels : profil, offrande, reprise ── */
  function miroir(){
    const badge=reel('#profilBadge'),p=ui.querySelector('#cProfil');
    if(badge){
      p.hidden=badge.hidden;
      p.querySelector('.c-anneau b').textContent=badge.querySelector('.profil-num')?.textContent||'1';
      p.querySelector('.c-anneau').style.setProperty('--p',badge.querySelector('.profil-anneau')?.style.getPropertyValue('--p')||'0%');
      const mot=(badge.querySelector('.profil-mot')?.textContent||'').trim();
      p.querySelector('.c-n').textContent=(!mot||mot==='NIVEAU')?'Niveau '+(badge.querySelector('.profil-num')?.textContent||'1'):mot;
      p.querySelector('.c-x').textContent=badge.querySelector('.profil-xp')?.textContent||'';
      p.title=badge.title||'';
      const al=badge.querySelector('.profil-alerte');p.querySelector('.c-alerte').hidden=!al||al.hidden;
    }
    const offr=reel('#offrandePill'),rep=reel('#resumeHomeBtn');
    ui.querySelectorAll('[data-c="offrande"]').forEach(b=>b.hidden=!offr||offr.hidden);
    ui.querySelectorAll('[data-c="resume"]').forEach(b=>b.hidden=!rep||rep.hidden);
  }
  const obs=new MutationObserver(miroir);
  ['#profilBadge','#offrandePill','#resumeHomeBtn'].forEach(s=>{const el=reel(s);if(el)obs.observe(el,{attributes:true,childList:true,subtree:true,characterData:true})});
  miroir();
})();
