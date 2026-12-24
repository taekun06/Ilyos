/* MOTEUR RAPIDE — les règles du duel classique d'ILYOS, en version compacte.

   Première étape du « nouveau CPU » (décembre 2026). Le CPU actuel copie tout
   l'état du jeu (objets, cartes, îles) à chaque coup qu'il essaie : une
   recherche qui voudrait jouer des milliers de fins de partie (Monte-Carlo)
   n'en a pas les moyens. Ce fichier tient le même jeu dans des tableaux
   typés : une copie coûte quelques microsecondes.

   CE N'EST PAS UNE SECONDE SOURCE DE VÉRITÉ. Les règles du jeu restent
   celles de js/game/ (rules-core.js, regles.js, core.js, ui.js, turns.js) ;
   scripts/verif-moteur-rapide.js joue des parties au hasard dans les deux
   moteurs et exige, coup après coup, le même état et les mêmes coups permis.
   Toute divergence est un défaut de CE fichier.

   Portée : duel à 2 joueurs, plateau classique ou personnalisé sans options
   (pas de Rotation, murs, minion, 2 contre 2, îles payantes, dissolution,
   validation immédiate, énigmes). `depuisEtatJeu` refuse un état hors portée.

   Pas chargé par le jeu (index.html ne le connaît pas). Script classique :
   utilisable dans un Worker, dans la page ou sous Node. */
(function (racine) {
  "use strict";

  const TYPES = ["MOVE", "PUSH", "MAGIC"];
  const T_MOVE = 0, T_PUSH = 1, T_MAGIC = 2;
  const FORMES = [
    ["domino", [[0, 0], [1, 1]], false],
    ["line3", [[0, 0], [0, 1], [0, 2]], false],
    ["l3", [[0, 0], [1, 0], [1, 1]], false],
    ["square", [[0, 0], [0, 1], [1, 0], [1, 1]], false],
    ["t4", [[0, 0], [0, 1], [0, 2], [1, 1]], false],
    ["s4", [[0, 1], [0, 2], [1, 0], [1, 1]], true],
    ["cross5", [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]], false],
    ["crossHollow", [[0, 1], [1, 0], [1, 2], [2, 1]], false],
    ["v3", [[0, 0], [1, 1], [0, 2]], false]
  ];
  const NB_FORMES = FORMES.length;
  const INDEX_FORME = new Map(FORMES.map(([nom], i) => [nom, i]));
  const MAX_GARDIENS = 6;
  const RESERVE_MAX = 5;
  const SLOTS = 96;
  const AUCUN = -2;   // vainqueur : partie en cours
  const NUL = -1;     // vainqueur : match nul (MATCH_NUL du jeu)

  const normaliser = cells => {
    const minR = Math.min(...cells.map(c => c[0]));
    const minC = Math.min(...cells.map(c => c[1]));
    return cells.map(([r, c]) => [r - minR, c - minC]);
  };
  const signature = cells => cells.map(([r, c]) => r + "," + c).sort().join("|");

  /* Orientations distinctes de chaque forme, dans l'ordre où la pose du jeu
     les propose (rotations, puis miroir pour une forme retournable). */
  const ORIENTATIONS = FORMES.map(([, cells, retournable]) => {
    const depart = normaliser(cells);
    const bases = retournable ? [depart, normaliser(depart.map(([r, c]) => [r, -c]))] : [depart];
    const vues = new Set();
    const liste = [];
    for (const base of bases) {
      let t = base;
      for (let i = 0; i < 4; i++) {
        const s = signature(t);
        if (!vues.has(s)) {
          vues.add(s);
          liste.push({ cells: t, h: Math.max(...t.map(c => c[0])) + 1, w: Math.max(...t.map(c => c[1])) + 1 });
        }
        t = normaliser(t.map(([r, c]) => [c, -r]));
      }
    }
    return liste;
  });

  /* Données fixes d'un plateau : taille, centre, villages. Partagées par
     toutes les copies d'état. */
  function creerPlateau(N, villagesParJoueur) {
    const centre = ((N - 1) / 2) * N + (N - 1) / 2;
    const cr = (N - 1) / 2;
    const sanctuaire = new Uint8Array(N * N);
    const chateau = new Uint8Array(N * N);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      if (Math.abs(r - cr) + Math.abs(c - cr) <= 1) sanctuaire[r * N + c] = 1;
    }
    // Cases de validation par village (cornerCrownCellsForVillage), dans l'ordre du jeu.
    const villages = villagesParJoueur.map(liste => liste.map(v => {
      chateau[v.r * N + v.c] = 1;
      return [
        v.r * N + v.c,
        (v.r === 0 ? 1 : N - 2) * N + v.c,
        v.r * N + (v.c === 0 ? 1 : N - 2)
      ];
    }));
    // Cases de validation uniques par joueur (crownValidationCellsForPlayer).
    const validation = villages.map(liste => {
      const vues = [];
      liste.forEach(cases => cases.forEach(i => { if (!vues.includes(i)) vues.push(i); }));
      return Int16Array.from(vues);
    });
    // Voisins orthogonaux et arêtes de déplacement (coût 1, diagonale 2), dans l'ordre du jeu.
    const voisins = [];
    const aretes = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const v = [];
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nc >= 0 && nr < N && nc < N) v.push(nr * N + nc);
      }
      voisins.push(Int16Array.from(v));
      const a = v.map(i => [i, 1]);
      for (const dr of [-1, 1]) for (const dc of [-1, 1]) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nc >= 0 && nr < N && nc < N) a.push([nr * N + nc, 2]);
      }
      aretes.push({ cases: Int16Array.from(a.map(x => x[0])), couts: Uint8Array.from(a.map(x => x[1])) });
    }
    return { N, NN: N * N, centre, cr, sanctuaire, chateau, villages, validation, voisins, aretes };
  }

  /* ------------------------------------------------------------------ état */
  const dispositions = new Map();
  function disposition(NN) {
    let d = dispositions.get(NN);
    if (d) return d;
    const tailles = [["terre", NN], ["ileDe", NN], ["occ", NN], ["gId", SLOTS], ["gCase", SLOTS], ["gJoueur", SLOTS],
      ["gVivant", SLOTS], ["cCase", 2], ["cPorteur", 2], ["cActive", 2], ["scores", 2], ["main", 6], ["reserve", 6],
      ["pioche", 6], ["defausse", 6], ["formes", 2 * NB_FORMES]];
    let debut = 0;
    const champs = tailles.map(([nom, n]) => { const c = [nom, debut, n]; debut += n; return c; });
    d = { champs, taille: debut };
    dispositions.set(NN, d);
    return d;
  }

  class Etat {
    constructor(plateau) {
      if (!plateau) return;
      const NN = plateau.NN;
      this.p = plateau;
      // Tout l'état chiffré tient dans UN tampon : copier = une seule copie.
      this.tampon = new Int16Array(disposition(NN).taille);
      this.vues();
      this.ileDe.fill(-1);
      this.occ.fill(-1);
      this.cPorteur.fill(-1);
      this.iles = [];                         // { id, owner, forme, cells: Int16Array, setup }
      this.nG = 0;
      this.attente = [];
      this.limiteFormes = 2;
      this.courant = 0;
      this.tour = 1;
      this.manche = 1;
      this.ilePosee = 0;
      this.centrePris = 0;
      this.vainqueur = AUCUN;
      this.prochaineIle = 1;
      this.prochainGardien = 100;
      this.taillePioche = 5;
    }

    /** Vues nommées sur le tampon : terre, ileDe, occ (case → emplacement de
     *  gardien), gardiens (gId, gCase, gJoueur, gVivant), couronnes, scores,
     *  cartes non jouées par [joueur * 3 + type], formes posées. */
    vues() {
      const d = disposition(this.p.NN), t = this.tampon;
      for (const [nom, debut, n] of d.champs) this[nom] = t.subarray(debut, debut + n);
    }

    copier() {
      const e = new Etat(null);
      e.p = this.p;
      e.tampon = this.tampon.slice();
      e.vues();
      e.iles = this.iles.slice();
      e.nG = this.nG;
      e.attente = this.attente.slice();
      e.taillePioche = this.taillePioche;
      e.limiteFormes = this.limiteFormes;
      e.courant = this.courant;
      e.tour = this.tour;
      e.manche = this.manche;
      e.ilePosee = this.ilePosee;
      e.centrePris = this.centrePris;
      e.vainqueur = this.vainqueur;
      e.prochaineIle = this.prochaineIle;
      e.prochainGardien = this.prochainGardien;
      e.taillePioche = this.taillePioche;
      return e;
    }

    /* ------------------------------------------------------------ lectures */
    dispo(t, j = this.courant) {
      return this.main[j * 3 + t] + Math.min(RESERVE_MAX, this.reserve[j * 3 + t]);
    }
    couronneAuSol(i) {
      for (let k = 0; k < 2; k++) if (this.cActive[k] && this.cPorteur[k] < 0 && this.cCase[k] === i) return k;
      return -1;
    }
    couronneDe(s) {
      for (let k = 0; k < 2; k++) if (this.cActive[k] && this.cPorteur[k] === s) return k;
      return -1;
    }
    nbGardiens(j) {
      let n = 0;
      for (let s = 0; s < this.nG; s++) if (this.gVivant[s] && this.gJoueur[s] === j) n++;
      return n;
    }
    slotParId(id) {
      for (let s = 0; s < this.nG; s++) if (this.gVivant[s] && this.gId[s] === id) return s;
      return -1;
    }
    /** Cases occupées par une pièce poussable : gardien ou couronne au sol. */
    occupee(i) {
      return this.occ[i] >= 0 || this.couronneAuSol(i) >= 0;
    }

    /* -------------------------------------------------------- couronnes */
    differer(k) {
      this.cActive[k] = 0;
      this.cPorteur[k] = -1;
      if (!this.attente.includes(k)) this.attente.push(k);
    }
    activerSecondeSiBesoin() {
      if (this.cActive[1]) return;
      if (this.cPorteur[0] >= 0 && this.cActive[0]) this.differer(1);
    }
    donner(k, s) {
      const avant = this.cPorteur[k];
      if (avant < 0 && this.cCase[k] === this.p.centre) this.centrePris = 1;
      this.cActive[k] = 1;
      this.cPorteur[k] = s;
      this.activerSecondeSiBesoin();
    }
    ramasserSiPossible(s) {
      if (this.couronneDe(s) >= 0) return;
      const k = this.couronneAuSol(this.gCase[s]);
      if (k >= 0) this.donner(k, s);
    }
    caseApparition(exclue) {
      const { NN, N, cr } = this.p;
      let meilleure = -1, cle = Infinity;
      for (let i = 0; i < NN; i++) {
        if (!this.terre[i]) continue;
        let prise = false;
        for (let k = 0; k < 2; k++) {
          if (k !== exclue && this.cActive[k] && this.cPorteur[k] < 0 && this.cCase[k] === i) prise = true;
        }
        if (prise) continue;
        const r = (i / N) | 0, c = i - r * N;
        const v = (this.occ[i] >= 0 ? 1 : 0) * 1e6 + this.p.chateau[i] * 1e4 + Math.abs(r - cr) + Math.abs(c - cr);
        if (v < cle) { cle = v; meilleure = i; }
      }
      return meilleure < 0 ? this.p.centre : meilleure;
    }
    remettre(k) {
      if (this.centrePris) { this.differer(k); return; }
      this.cActive[k] = 1;
      this.cPorteur[k] = -1;
      const i = this.caseApparition(k);
      this.cCase[k] = i;
      const occupant = this.occ[i];
      if (occupant >= 0 && this.couronneDe(occupant) < 0) {
        this.cPorteur[k] = occupant;
        this.activerSecondeSiBesoin();
      }
    }
    retirerGardien(s, lacher) {
      const k = this.couronneDe(s);
      if (k >= 0) {
        this.cPorteur[k] = -1;
        if (lacher >= 0) this.cCase[k] = lacher;
        else this.remettre(k);
      }
      if (this.occ[this.gCase[s]] === s) this.occ[this.gCase[s]] = -1;
      this.gVivant[s] = 0;
    }

    /* ----------------------------------------------------------- cartes */
    consommer(t, n) {
      const j = this.courant;
      let reste = Math.min(n, this.dispo(t));
      const total = reste;
      const deMain = Math.min(reste, this.main[j * 3 + t]);
      this.main[j * 3 + t] -= deMain;
      reste -= deMain;
      this.reserve[j * 3 + t] -= reste;
      this.defausse[j * 3 + t] += total;
      return total;
    }

    /* ------------------------------------------------------- déplacement */
    /** Coûts de déplacement depuis le gardien `s` (Int16Array, -1 = hors de
     *  portée), même propagation que movementRange. */
    portee(s, max) {
      const { NN, aretes } = this.p;
      const dist = new Int16Array(NN).fill(-1);
      const depart = this.gCase[s];
      dist[depart] = 0;
      const files = [[depart]];
      for (let cout = 0; cout < files.length; cout++) {
        const file = files[cout];
        if (!file) continue;
        for (let n = 0; n < file.length; n++) {
          const i = file[n];
          if (dist[i] !== cout) continue;
          const a = aretes[i];
          for (let e = 0; e < a.cases.length; e++) {
            const v = a.cases[e];
            if (!this.terre[v] || this.occ[v] >= 0) continue;
            const nc = cout + a.couts[e];
            if (nc > max) continue;
            if (dist[v] >= 0 && nc >= dist[v]) continue;
            dist[v] = nc;
            (files[nc] || (files[nc] = [])).push(v);
          }
        }
      }
      dist[depart] = -1;
      return dist;
    }

    /* ---------------------------------------------------------- poussée */
    /** Plan d'une poussée (resoudrePousseeBloc), ou null si rien ne bouge. */
    planPoussee(depart, dr, dc, force) {
      const { N } = this.p;
      const dedans = (r, c) => r >= 0 && c >= 0 && r < N && c < N;
      let r = (depart / N) | 0, c = depart - r * N;
      const bloc = [];
      while (dedans(r, c)) {
        const i = r * N + c;
        const s = this.occ[i];
        if (s >= 0) bloc.push({ g: s, k: -1, r, c });
        else {
          const k = this.couronneAuSol(i);
          if (k < 0) break;
          bloc.push({ g: -1, k, r, c });
        }
        r += dr; c += dc;
      }
      if (!bloc.length) return null;
      const demande = Math.max(1, Math.floor(force || 1));
      const tete = bloc[bloc.length - 1];
      let distance = demande;
      for (let pas = 1; pas <= demande; pas++) {
        const rr = tete.r + dr * pas, cc = tete.c + dc * pas;
        if (!dedans(rr, cc)) break;
        if (this.occupee(rr * N + cc)) { distance = pas - 1; break; }
      }
      if (distance <= 0) return null;
      // Occupation locale : le bloc se retire, puis chaque pièce réserve son arrivée.
      const occupees = new Set();
      for (let s = 0; s < this.nG; s++) if (this.gVivant[s]) occupees.add(this.gCase[s]);
      for (let k = 0; k < 2; k++) if (this.cActive[k] && this.cPorteur[k] < 0) occupees.add(this.cCase[k]);
      bloc.forEach(m => occupees.delete(m.r * N + m.c));
      const mouvements = [];
      let plafond = distance;
      for (let n = bloc.length - 1; n >= 0; n--) {
        const m = bloc[n];
        if (plafond <= 0) break;
        if (m.k >= 0) {
          let d = 0;
          for (let pas = plafond; pas >= 1; pas--) {
            const rr = m.r + dr * pas, cc = m.c + dc * pas;
            if (!dedans(rr, cc) || !this.terre[rr * N + cc] || occupees.has(rr * N + cc)) continue;
            d = pas;
            break;
          }
          if (d <= 0) { plafond = 0; break; }
          const vers = (m.r + dr * d) * N + (m.c + dc * d);
          occupees.add(vers);
          mouvements.push({ g: -1, k: m.k, de: m.r * N + m.c, vers, chute: false });
          plafond = d;
          continue;
        }
        let vide = false;
        let d = plafond;
        for (let pas = 1; pas <= plafond; pas++) {
          const rr = m.r + dr * pas, cc = m.c + dc * pas;
          if (!dedans(rr, cc) || !this.terre[rr * N + cc]) { vide = true; d = pas - 1; break; }
        }
        const vers = (m.r + dr * d) * N + (m.c + dc * d);
        if (vide) {
          mouvements.push({ g: m.g, k: -1, de: m.r * N + m.c, vers, chute: true });
          continue;
        }
        occupees.add(vers);
        mouvements.push({ g: m.g, k: -1, de: m.r * N + m.c, vers, chute: false });
        plafond = Math.min(plafond, d);
      }
      if (!mouvements.length) return null;
      if (!mouvements.some(mv => mv.chute || mv.de !== mv.vers)) return null;
      return mouvements;
    }

    appliquerPlanPoussee(mouvements) {
      // Les gardiens qui bougent libèrent leur case avant d'arriver.
      for (const mv of mouvements) if (mv.g >= 0 && this.occ[mv.de] === mv.g) this.occ[mv.de] = -1;
      for (const mv of mouvements) {
        if (mv.k >= 0) { this.cCase[mv.k] = mv.vers; continue; }
        if (mv.chute) { this.retirerGardien(mv.g, mv.vers); continue; }
        this.gCase[mv.g] = mv.vers;
        this.occ[mv.vers] = mv.g;
        this.ramasserSiPossible(mv.g);
      }
    }

    /* ----------------------------------------------------------- magie */
    /** Rotation (calculateIslandRotationAroundPivot) : nouvelles cases, ou null. */
    rotation(ileIndex, pivot, sens, quarts) {
      const { N } = this.p;
      const ile = this.iles[ileIndex];
      const pr = (pivot / N) | 0, pc = pivot - pr * N;
      const n = ile.cells.length;
      const cells = new Int16Array(n);
      for (let x = 0; x < n; x++) {
        let r = (ile.cells[x] / N) | 0, c = ile.cells[x] - r * N;
        for (let t = 0; t < quarts; t++) {
          const dr = r - pr, dc = c - pc;
          if (sens === 1) { r = pr + dc; c = pc - dr; } else { r = pr - dc; c = pc + dr; }
        }
        if (r < 0 || c < 0 || r >= N || c >= N) return null;
        cells[x] = r * N + c;
      }
      for (let x = 0; x < n; x++) {
        const i = cells[x];
        const autre = this.ileDe[i];
        if ((autre >= 0 && autre !== ileIndex) || this.p.chateau[i] || this.p.sanctuaire[i]) return null;
      }
      // Gardiens de l'île : aucune case d'arrivée tenue par un gardien qui reste.
      for (let x = 0; x < n; x++) {
        const s = this.occ[ile.cells[x]];
        if (s < 0) continue;
        const bloqueur = this.occ[cells[x]];
        if (bloqueur >= 0 && this.ileDe[this.gCase[bloqueur]] !== ileIndex) return null;
      }
      return cells;
    }

    appliquerRotation(ileIndex, cells) {
      const ile = this.iles[ileIndex];
      const anciennes = ile.cells;
      const gardiens = [], couronnes = [];
      for (let x = 0; x < anciennes.length; x++) {
        const i = anciennes[x];
        const s = this.occ[i];
        if (s >= 0) gardiens.push([s, cells[x]]);
        // Deux couronnes peuvent partager une case (chute d'un porteur) : toutes suivent l'île.
        for (let k = 0; k < 2; k++) if (this.cActive[k] && this.cPorteur[k] < 0 && this.cCase[k] === i) couronnes.push([k, cells[x]]);
      }
      for (let x = 0; x < anciennes.length; x++) {
        const i = anciennes[x];
        this.terre[i] = 0;
        this.ileDe[i] = -1;
        if (this.occ[i] >= 0) this.occ[i] = -1;
      }
      for (let x = 0; x < cells.length; x++) { this.terre[cells[x]] = 1; this.ileDe[cells[x]] = ileIndex; }
      for (const [s, i] of gardiens) { this.gCase[s] = i; this.occ[i] = s; }
      for (const [k, i] of couronnes) this.cCase[k] = i;
      this.iles[ileIndex] = { ...ile, cells };
    }

    /* ------------------------------------------------------------- pose */
    formeTient(f) {
      const { N } = this.p;
      for (const o of ORIENTATIONS[f]) {
        for (let r = 0; r <= N - o.h; r++) for (let c = 0; c <= N - o.w; c++) {
          let libre = true;
          for (const [dr, dc] of o.cells) if (this.terre[(r + dr) * N + c + dc]) { libre = false; break; }
          if (libre) return true;
        }
      }
      return false;
    }
    plateauSansPlace() {
      for (let f = 0; f < NB_FORMES; f++) if (this.formeTient(f)) return false;
      return true;
    }
    poseImpossible(j) {
      for (let f = 0; f < NB_FORMES; f++) {
        if (this.limiteFormes && this.formes[j * NB_FORMES + f] >= this.limiteFormes) continue;
        if (this.formeTient(f)) return false;
      }
      return true;
    }

    /* ------------------------------------------------------- fin de tour */
    distanceCouronne(j) {
      const { N } = this.p;
      const cases = this.p.validation[j];
      let meilleure = Infinity;
      for (let k = 0; k < 2; k++) {
        if (!this.cActive[k]) continue;
        const i = this.cPorteur[k] >= 0 ? this.gCase[this.cPorteur[k]] : this.cCase[k];
        const r = (i / N) | 0, c = i - r * N;
        for (let x = 0; x < cases.length; x++) {
          const vr = (cases[x] / N) | 0, vc = cases[x] - vr * N;
          const d = Math.abs(r - vr) + Math.abs(c - vc);
          if (d < meilleure) meilleure = d;
        }
      }
      return meilleure;
    }
    vainqueurAuxCouronnes() {
      if (this.scores[0] !== this.scores[1]) return this.scores[0] > this.scores[1] ? 0 : 1;
      const d0 = this.distanceCouronne(0), d1 = this.distanceCouronne(1);
      const m = Math.min(d0, d1);
      if (!Number.isFinite(m) || d0 === d1) return NUL;
      return d0 < d1 ? 0 : 1;
    }
    validationBloquee(j, i) {
      for (const cases of this.p.villages[j]) {
        if (!cases.includes(i)) continue;
        return cases.some(v => this.occ[v] >= 0 && this.gJoueur[this.occ[v]] !== j);
      }
      return false;
    }
    marquerDebutTour(j) {
      const eligibles = [];
      for (let s = 0; s < this.nG; s++) {
        if (!this.gVivant[s] || this.gJoueur[s] !== j || this.couronneDe(s) < 0) continue;
        if (!this.p.validation[j].includes(this.gCase[s]) || this.validationBloquee(j, this.gCase[s])) continue;
        eligibles.push(s);
      }
      for (const s of eligibles) {
        if (this.vainqueur !== AUCUN) return;
        const k = this.couronneDe(s);
        if (k < 0) continue;
        this.scores[j]++;
        this.cPorteur[k] = -1;
        if (this.scores[j] >= 3) { this.vainqueur = j; return; }
        this.remettre(k);
      }
    }

    /** Fin du tour, puis ouverture du suivant. `piocher(etat, joueur)` remplit
     *  la main (défaut : tirage au hasard selon la composition). */
    finDeTour(piocher = null) {
      const j = this.courant;
      for (let t = 0; t < 3; t++) {
        const n = this.main[j * 3 + t];
        const vers = Math.min(n, Math.max(0, RESERVE_MAX - this.reserve[j * 3 + t]));
        this.reserve[j * 3 + t] += vers;
        this.defausse[j * 3 + t] += n - vers;
        this.main[j * 3 + t] = 0;
      }
      this.courant = 1 - j;
      this.tour++;
      if (j === 1) this.manche++;
      const e = this.courant;
      this.marquerDebutTour(e);
      if (this.vainqueur !== AUCUN) return;
      if (this.plateauSansPlace() || this.poseImpossible(e)) {
        this.vainqueur = this.vainqueurAuxCouronnes();
        return;
      }
      (piocher || piocherAuHasard)(this, e);
      this.ilePosee = 0;
      this.centrePris = 0;
      const attente = this.attente;
      this.attente = [];
      for (const k of attente) {
        if (k === 1 && !this.cActive[1]) {
          const i = this.caseApparition(1);
          this.cActive[1] = 1;
          this.cPorteur[1] = -1;
          this.cCase[1] = i;
        } else this.remettre(k);
      }
    }
  }

  function piocherAuHasard(etat, j, hasard = Math.random) {
    let manque = etat.taillePioche;
    while (manque > 0) {
      let total = etat.pioche[j * 3] + etat.pioche[j * 3 + 1] + etat.pioche[j * 3 + 2];
      if (!total) {
        for (let t = 0; t < 3; t++) { etat.pioche[j * 3 + t] = etat.defausse[j * 3 + t]; etat.defausse[j * 3 + t] = 0; }
        total = etat.pioche[j * 3] + etat.pioche[j * 3 + 1] + etat.pioche[j * 3 + 2];
        if (!total) break;
      }
      let x = Math.floor(hasard() * total);
      let t = 0;
      while (x >= etat.pioche[j * 3 + t]) { x -= etat.pioche[j * 3 + t]; t++; }
      etat.pioche[j * 3 + t]--;
      etat.main[j * 3 + t]++;
      manque--;
    }
  }

  /* ============================================================ actions

     Une action est un objet au format du moteur du jeu (ILYOS_REGLES), pour
     qu'on puisse la jouer dans les deux moteurs et comparer. */
  function idGardien(e, s) { return "char-" + e.gId[s]; }
  const ID_COURONNE = ["crown-1", "crown-2"];

  function rc(e, i) { const N = e.p.N; const r = (i / N) | 0; return [r, i - r * N]; }

  /** Tous les coups permis au joueur qui a la main. Les rotations ne sont
   *  données que dans le sens 1 (1 à 3 quarts) : le sens -1 donne les mêmes
   *  positions. Le tour complet (4 quarts) n'est pas proposé. */
  function coupsPermis(e, { poses = true } = {}) {
    const coups = [];
    if (e.vainqueur !== AUCUN) return coups;
    const j = e.courant;
    const { N, voisins } = e.p;
    const move = e.dispo(T_MOVE), push = e.dispo(T_PUSH), magie = e.dispo(T_MAGIC);
    for (let s = 0; s < e.nG; s++) {
      if (!e.gVivant[s] || e.gJoueur[s] !== j) continue;
      const porte = e.couronneDe(s) >= 0;
      if (move > 0) {
        const dist = e.portee(s, move);
        for (let i = 0; i < dist.length; i++) {
          if (dist[i] <= 0) continue;
          if (porte && e.couronneAuSol(i) >= 0) continue;
          const [r, c] = rc(e, i);
          coups.push({ type: "MOVE", charId: idGardien(e, s), r, c, cost: dist[i] });
        }
      }
      if (push > 0) {
        const g = e.gCase[s];
        const v = voisins[g];
        for (let x = 0; x < v.length; x++) {
          const cible = v[x];
          if (!e.occupee(cible)) continue;
          const [r, c] = rc(e, cible);
          const [gr, gc] = rc(e, g);
          for (let f = 1; f <= push; f++) {
            if (e.planPoussee(cible, r - gr, c - gc, f)) coups.push({ type: "PUSH", pusherId: idGardien(e, s), r, c, force: f });
          }
        }
      }
    }
    if (magie > 0) {
      for (let x = 0; x < e.iles.length; x++) {
        const ile = e.iles[x];
        for (let y = 0; y < ile.cells.length; y++) {
          for (let q = 1; q <= 3; q++) {
            if (e.rotation(x, ile.cells[y], 1, q)) {
              coups.push({ type: "MAGIC", islandId: ile.id, pivot: rc(e, ile.cells[y]), direction: 1, turns: q });
            }
          }
        }
      }
    }
    coups.push(...coupsGratuits(e));
    if (poses && !e.ilePosee) coups.push(...posesPermises(e));
    // Sans île posée, le tour ne finit que si plus aucune pose ne tient (le jeu
    // pose alors l'île tout seul s'il le peut : ici, on la pose soi-même).
    if (e.ilePosee || e.poseImpossible(j)) coups.push({ type: "FIN_TOUR" });
    return coups;
  }

  function coupsGratuits(e) {
    const coups = [];
    const j = e.courant;
    const { N, voisins } = e.p;
    const adj = (a, b) => { const [ar, ac] = rc(e, a), [br, bc] = rc(e, b); return Math.abs(ar - br) + Math.abs(ac - bc) === 1; };
    for (let s = 0; s < e.nG; s++) {
      if (!e.gVivant[s] || e.gJoueur[s] !== j) continue;
      const k0 = e.couronneDe(s);
      if (k0 < 0) {
        for (let k = 0; k < 2; k++) {
          if (!e.cActive[k]) continue;
          if (e.cPorteur[k] < 0 && adj(e.gCase[s], e.cCase[k])) coups.push({ type: "RAMASSAGE", charId: idGardien(e, s), artifactId: ID_COURONNE[k] });
          const p = e.cPorteur[k];
          if (p >= 0 && e.gJoueur[p] !== j && adj(e.gCase[s], e.gCase[p])
            && !(e.gCase[p] === e.p.centre && e.centrePris)) {
            coups.push({ type: "VOL", charId: idGardien(e, s), artifactId: ID_COURONNE[k] });
          }
        }
        continue;
      }
      const g = e.gCase[s];
      for (const i of voisins[g]) {
        if (e.terre[i] && e.occ[i] < 0 && e.couronneAuSol(i) < 0) {
          const [r, c] = rc(e, i);
          coups.push({ type: "DEPOT", charId: idGardien(e, s), r, c });
        }
      }
      for (let a = 0; a < e.nG; a++) {
        if (a === s || !e.gVivant[a] || e.gJoueur[a] !== j || e.couronneDe(a) >= 0) continue;
        if (adj(g, e.gCase[a]) || caseRelais(e, s, a) >= 0) coups.push({ type: "TRANSMISSION", deId: idGardien(e, s), versId: idGardien(e, a) });
      }
    }
    return coups;
  }

  function caseRelais(e, s, a) {
    const [pr, pc] = rc(e, e.gCase[s]), [ar, ac] = rc(e, e.gCase[a]);
    if (Math.abs(pr - ar) + Math.abs(pc - ac) !== 2) return -1;
    for (const i of e.p.voisins[e.gCase[s]]) {
      const [r, c] = rc(e, i);
      if (e.terre[i] && e.occ[i] < 0 && e.couronneAuSol(i) < 0 && Math.abs(ar - r) + Math.abs(ac - c) === 1) return i;
    }
    return -1;
  }

  function posesPermises(e) {
    const coups = [];
    const j = e.courant;
    const { N } = e.p;
    const apparait = e.nbGardiens(j) < MAX_GARDIENS;
    for (let f = 0; f < NB_FORMES; f++) {
      if (e.limiteFormes && e.formes[j * NB_FORMES + f] >= e.limiteFormes) continue;
      for (const o of ORIENTATIONS[f]) {
        for (let r = 0; r <= N - o.h; r++) for (let c = 0; c <= N - o.w; c++) {
          let libre = true;
          for (const [dr, dc] of o.cells) if (e.terre[(r + dr) * N + c + dc]) { libre = false; break; }
          if (!libre) continue;
          const cells = o.cells.map(([dr, dc]) => [r + dr, c + dc]);
          if (!apparait) { coups.push({ type: "POSE", shapeKey: FORMES[f][0], cells, owner: j }); continue; }
          for (const sp of cells) coups.push({ type: "POSE", shapeKey: FORMES[f][0], cells, owner: j, spawn: [sp[0], sp[1]] });
        }
      }
    }
    return coups;
  }

  /** Une pose tirée au hasard (essais au hasard, puis liste complète si
   *  rien n'a tenu). null si aucune pose ne tient. */
  function poseAuHasard(e, alea = Math.random) {
    const { N } = e.p;
    const j = e.courant;
    const apparait = e.nbGardiens(j) < MAX_GARDIENS;
    for (let essai = 0; essai < 60; essai++) {
      const f = Math.floor(alea() * NB_FORMES);
      if (e.limiteFormes && e.formes[j * NB_FORMES + f] >= e.limiteFormes) continue;
      const os = ORIENTATIONS[f];
      const o = os[Math.floor(alea() * os.length)];
      const r = Math.floor(alea() * (N - o.h + 1)), c = Math.floor(alea() * (N - o.w + 1));
      let libre = true;
      for (const [dr, dc] of o.cells) if (e.terre[(r + dr) * N + c + dc]) { libre = false; break; }
      if (!libre) continue;
      const cells = o.cells.map(([dr, dc]) => [r + dr, c + dc]);
      const coup = { type: "POSE", shapeKey: FORMES[f][0], cells, owner: j };
      if (apparait) coup.spawn = cells[Math.floor(alea() * cells.length)].slice();
      return coup;
    }
    const toutes = posesPermises(e);
    return toutes.length ? toutes[Math.floor(alea() * toutes.length)] : null;
  }

  /** Coup tiré au hasard pour les parties simulées (Monte-Carlo) : on tire
   *  d'abord une nature de coup et un gardien, puis on ne génère que ce qu'il
   *  faut — bien moins cher que coupsPermis. Toujours un coup permis. */
  function coupAuHasard(e, alea = Math.random, actionsDuTour = 0) {
    const j = e.courant;
    const finPossible = e.ilePosee || e.poseImpossible(j);
    if (!e.ilePosee && !finPossible && alea() < 0.3) { const p = poseAuHasard(e, alea); if (p) return p; }
    if (finPossible && alea() < 0.12 + 0.1 * actionsDuTour) return { type: "FIN_TOUR" };
    const { voisins } = e.p;
    const mien = [];
    for (let s = 0; s < e.nG; s++) if (e.gVivant[s] && e.gJoueur[s] === j) mien.push(s);
    const move = e.dispo(T_MOVE), push = e.dispo(T_PUSH), magie = e.dispo(T_MAGIC);
    for (let essai = 0; essai < 6 && mien.length; essai++) {
      const s = mien[Math.floor(alea() * mien.length)];
      const x = alea();
      if (x < 0.55 && move > 0) {
        const dist = e.portee(s, move);
        const porte = e.couronneDe(s) >= 0;
        const choix = [];
        for (let i = 0; i < dist.length; i++) if (dist[i] > 0 && !(porte && e.couronneAuSol(i) >= 0)) choix.push(i);
        if (!choix.length) continue;
        const i = choix[Math.floor(alea() * choix.length)];
        const [r, c] = rc(e, i);
        return { type: "MOVE", charId: idGardien(e, s), r, c, cost: dist[i] };
      }
      if (x < 0.8 && push > 0) {
        const g = e.gCase[s], v = voisins[g];
        const cible = v[Math.floor(alea() * v.length)];
        if (!e.occupee(cible)) continue;
        const [r, c] = rc(e, cible), [gr, gc] = rc(e, g);
        const f = 1 + Math.floor(alea() * push);
        if (e.planPoussee(cible, r - gr, c - gc, f)) return { type: "PUSH", pusherId: idGardien(e, s), r, c, force: f };
        continue;
      }
      if (x < 0.88 && magie > 0 && e.iles.length) {
        const y = Math.floor(alea() * e.iles.length), ile = e.iles[y];
        const pivot = ile.cells[Math.floor(alea() * ile.cells.length)];
        const q = 1 + Math.floor(alea() * 3);
        if (e.rotation(y, pivot, 1, q)) return { type: "MAGIC", islandId: ile.id, pivot: rc(e, pivot), direction: 1, turns: q };
        continue;
      }
      const gratuits = coupsGratuits(e);
      if (gratuits.length) return gratuits[Math.floor(alea() * gratuits.length)];
    }
    if (!e.ilePosee) { const p = poseAuHasard(e, alea); if (p) return p; }
    if (finPossible) return { type: "FIN_TOUR" };
    const tous = coupsPermis(e);
    return tous.length ? tous[Math.floor(alea() * tous.length)] : null;
  }

  /** Joue une action supposée permise (coupsPermis). Rend false si elle ne
   *  l'est pas. Mute `e`. */
  function jouer(e, a, piocher = null) {
    const { N } = e.p;
    const j = e.courant;
    switch (a.type) {
      case "MOVE": {
        const s = e.slotParId(+String(a.charId).slice(5));
        if (s < 0 || e.gJoueur[s] !== j) return false;
        const i = a.r * N + a.c;
        if (a.cost > e.dispo(T_MOVE)) return false;
        const dist = e.portee(s, e.dispo(T_MOVE));
        if (dist[i] !== a.cost) return false;
        if (e.couronneDe(s) >= 0 && e.couronneAuSol(i) >= 0) return false;
        e.occ[e.gCase[s]] = -1;
        e.gCase[s] = i;
        e.occ[i] = s;
        e.ramasserSiPossible(s);
        e.consommer(T_MOVE, a.cost);
        return true;
      }
      case "PUSH": {
        const s = e.slotParId(+String(a.pusherId).slice(5));
        if (s < 0 || e.gJoueur[s] !== j || a.force < 1 || a.force > e.dispo(T_PUSH)) return false;
        const [gr, gc] = rc(e, e.gCase[s]);
        const dr = a.r - gr, dc = a.c - gc;
        if (Math.abs(dr) + Math.abs(dc) !== 1) return false;
        const plan = e.planPoussee(a.r * N + a.c, dr, dc, a.force);
        if (!plan) return false;
        e.appliquerPlanPoussee(plan);
        e.consommer(T_PUSH, a.force);
        return true;
      }
      case "MAGIC": {
        if (e.dispo(T_MAGIC) < 1) return false;
        const x = e.iles.findIndex(ile => ile.id === a.islandId);
        if (x < 0) return false;
        if (a.turns === 4) { e.consommer(T_MAGIC, 1); return true; }
        const pivot = a.pivot[0] * N + a.pivot[1];
        if (!e.iles[x].cells.includes(pivot)) return false;
        const cells = e.rotation(x, pivot, a.direction, a.turns);
        if (!cells) return false;
        e.appliquerRotation(x, cells);
        e.consommer(T_MAGIC, 1);
        return true;
      }
      case "POSE": {
        const f = INDEX_FORME.get(a.shapeKey);
        if (f === undefined || a.owner !== j || e.ilePosee) return false;
        if (e.limiteFormes && e.formes[j * NB_FORMES + f] >= e.limiteFormes) return false;
        const cells = Int16Array.from(a.cells.map(([r, c]) => r * N + c));
        if (cells.some(i => e.terre[i])) return false;
        const x = e.iles.length;
        e.iles.push({ id: e.prochaineIle++, owner: j, forme: f, cells, setup: false });
        for (const i of cells) { e.terre[i] = 1; e.ileDe[i] = x; }
        e.formes[j * NB_FORMES + f]++;
        e.ilePosee = 1;
        if (e.nbGardiens(j) < MAX_GARDIENS) {
          const i = a.spawn ? a.spawn[0] * N + a.spawn[1] : cells[0];
          const s = e.nG++;
          e.gId[s] = e.prochainGardien++;
          e.gCase[s] = i;
          e.gJoueur[s] = j;
          e.gVivant[s] = 1;
          e.occ[i] = s;
          e.ramasserSiPossible(s);
        }
        return true;
      }
      case "RAMASSAGE": {
        const s = e.slotParId(+String(a.charId).slice(5));
        const k = ID_COURONNE.indexOf(a.artifactId);
        if (s < 0 || k < 0 || e.gJoueur[s] !== j || e.couronneDe(s) >= 0) return false;
        if (!e.cActive[k] || e.cPorteur[k] >= 0) return false;
        if (!e.p.voisins[e.gCase[s]].includes(e.cCase[k])) return false;
        e.donner(k, s);
        return true;
      }
      case "VOL": {
        const s = e.slotParId(+String(a.charId).slice(5));
        const k = ID_COURONNE.indexOf(a.artifactId);
        if (s < 0 || k < 0 || e.gJoueur[s] !== j || e.couronneDe(s) >= 0 || !e.cActive[k]) return false;
        const p = e.cPorteur[k];
        if (p < 0 || e.gJoueur[p] === j) return false;
        if (!e.p.voisins[e.gCase[s]].includes(e.gCase[p])) return false;
        const auCentre = e.gCase[p] === e.p.centre;
        if (auCentre && e.centrePris) return false;
        e.donner(k, s);
        if (auCentre) e.centrePris = 1;
        return true;
      }
      case "TRANSMISSION": {
        const s = e.slotParId(+String(a.deId).slice(5));
        const v = e.slotParId(+String(a.versId).slice(5));
        if (s < 0 || v < 0 || e.gJoueur[s] !== j || e.gJoueur[v] !== j || e.couronneDe(v) >= 0) return false;
        const k = e.couronneDe(s);
        if (k < 0) return false;
        const [pr, pc] = rc(e, e.gCase[s]), [vr, vc] = rc(e, e.gCase[v]);
        const directe = Math.abs(pr - vr) + Math.abs(pc - vc) === 1;
        const relais = directe ? -1 : caseRelais(e, s, v);
        if (!directe && relais < 0) return false;
        e.cPorteur[k] = -1;
        e.cCase[k] = relais >= 0 ? relais : e.gCase[v];
        e.donner(k, v);
        return true;
      }
      case "DEPOT": {
        const s = e.slotParId(+String(a.charId).slice(5));
        if (s < 0 || e.gJoueur[s] !== j) return false;
        const k = e.couronneDe(s);
        const i = a.r * N + a.c;
        if (k < 0 || !e.p.voisins[e.gCase[s]].includes(i) || !e.terre[i] || e.occ[i] >= 0 || e.couronneAuSol(i) >= 0) return false;
        e.cPorteur[k] = -1;
        e.cCase[k] = i;
        return true;
      }
      case "FIN_TOUR":
        if (!e.ilePosee && !e.poseImpossible(j)) return false;
        e.ilePosee = 1; // comme le jeu : l'obligation est réputée remplie
        e.finDeTour(piocher);
        return true;
      default:
        return false;
    }
  }

  /* ======================================================= conversions */

  /** Depuis un état du jeu (snapshotState / JSON). Lève une erreur hors portée. */
  function depuisEtatJeu(source) {
    const s = typeof source === "string" ? JSON.parse(source) : source;
    if (!s || !Array.isArray(s.players) || s.players.length !== 2) throw new Error("duel à 2 joueurs seulement");
    const regles = s.rules || {};
    for (const option of ["ilesPayantes", "validationImmediate", "gardienRetireAuPoint", "allowDissolve", "gardiensPartages", "disableSecondCrown", "islandLimitPerPlayer", "catapulte"]) {
      if (regles[option]) throw new Error("option hors portée : " + option);
    }
    if (s.rotation || (Array.isArray(s.murs) && s.murs.length) || (s.extraArtifacts || []).length) throw new Error("mode hors portée");
    if ((s.characters || []).some(g => g.neutre || g.creature)) throw new Error("pièces neutres hors portée");
    const N = Number(s.boardSize) || 11;
    const plateau = creerPlateau(N, s.players.map(p => (Array.isArray(p.villages) && p.villages.length ? p.villages : [p.village])));
    const e = new Etat(plateau);
    if (Number.isFinite(regles.shapeLimitPerOwner)) e.limiteFormes = regles.shapeLimitPerOwner;
    if (regles.cartesParTour) e.taillePioche = regles.cartesParTour;
    for (const p of s.players) for (const v of (p.villages && p.villages.length ? p.villages : [p.village])) e.terre[v.r * N + v.c] = 1;
    for (let i = 0; i < plateau.NN; i++) if (plateau.sanctuaire[i]) e.terre[i] = 1;
    for (let i = 0; i < plateau.NN; i++) if (e.terre[i]) e.ileDe[i] = -2;
    for (const ile of s.islands) {
      const x = e.iles.length;
      const cells = Int16Array.from(ile.cells.map(([r, c]) => r * N + c));
      e.iles.push({ id: ile.id, owner: ile.owner, forme: INDEX_FORME.get(ile.shapeKey), cells, setup: !!ile.fromSetup });
      for (const i of cells) { e.terre[i] = 1; e.ileDe[i] = x; }
      if (!ile.fromSetup && INDEX_FORME.has(ile.shapeKey)) e.formes[ile.owner * NB_FORMES + INDEX_FORME.get(ile.shapeKey)]++;
    }
    for (const g of s.characters) {
      const slot = e.nG++;
      e.gId[slot] = +String(g.id).slice(5);
      e.gCase[slot] = g.r * N + g.c;
      e.gJoueur[slot] = g.player;
      e.gVivant[slot] = 1;
      e.occ[g.r * N + g.c] = slot;
    }
    [s.artifact, s.secondArtifact].forEach((a, k) => {
      if (!a) return;
      e.cActive[k] = a.active === false ? 0 : 1;
      if (k === 0) e.cActive[0] = (s.couronnesEnAttente || []).includes(a.id) ? 0 : 1; // ensureArtifactState
      e.cCase[k] = a.r * N + a.c;
      e.cPorteur[k] = a.carrierId ? e.slotParId(+String(a.carrierId).slice(5)) : -1;
    });
    e.attente = (s.couronnesEnAttente || []).map(id => ID_COURONNE.indexOf(id)).filter(k => k >= 0);
    s.players.forEach((p, j) => {
      e.scores[j] = p.score || 0;
      const compter = (cartes, champ) => (cartes || []).forEach(c => {
        const t = TYPES.indexOf(c.action);
        if (t >= 0 && !(champ === "main" && c.used)) e[champ][j * 3 + t]++;
      });
      compter(p.hand, "main");
      compter(p.reserveCards, "reserve");
      compter(p.deck, "pioche");
      compter(p.discard, "defausse");
      for (let t = 0; t < 3; t++) e.reserve[j * 3 + t] = Math.min(RESERVE_MAX, e.reserve[j * 3 + t]);
    });
    e.courant = s.currentPlayer;
    e.tour = s.turn || 1;
    e.manche = s.round || 1;
    e.ilePosee = s.islandPlacedThisTurn ? 1 : 0;
    e.centrePris = s.centerCrownTakenThisTurn ? 1 : 0;
    e.vainqueur = s.winner === null || s.winner === undefined ? AUCUN : s.winner;
    e.prochaineIle = s.nextIslandId;
    e.prochainGardien = s.nextCharId;
    return e;
  }

  /** Forme comparable d'un état rapide (voir comparableJeu). */
  function comparable(e) {
    const N = e.p.N;
    const gardiens = [];
    for (let s = 0; s < e.nG; s++) if (e.gVivant[s]) gardiens.push({ id: idGardien(e, s), j: e.gJoueur[s], case: rc(e, e.gCase[s]) });
    gardiens.sort((a, b) => a.id.localeCompare(b.id));
    return {
      iles: e.iles.map(i => ({ id: i.id, owner: i.owner, forme: FORMES[i.forme][0], cases: [...i.cells].map(x => rc(e, x).join(",")).sort() }))
        .sort((a, b) => a.id - b.id),
      gardiens,
      couronnes: [0, 1].map(k => ({
        active: !!e.cActive[k],
        porteur: e.cActive[k] && e.cPorteur[k] >= 0 ? idGardien(e, e.cPorteur[k]) : null,
        case: e.cActive[k] && e.cPorteur[k] < 0 ? rc(e, e.cCase[k]) : null
      })),
      attente: e.attente.map(k => ID_COURONNE[k]),
      joueurs: [0, 1].map(j => ({
        score: e.scores[j],
        main: [0, 1, 2].map(t => e.main[j * 3 + t]),
        reserve: [0, 1, 2].map(t => e.reserve[j * 3 + t]),
        pioche: [0, 1, 2].map(t => e.pioche[j * 3 + t]),
        defausse: [0, 1, 2].map(t => e.defausse[j * 3 + t])
      })),
      courant: e.courant, tour: e.tour, ilePosee: !!e.ilePosee, centrePris: !!e.centrePris,
      vainqueur: e.vainqueur === AUCUN ? null : e.vainqueur,
      prochaineIle: e.prochaineIle, prochainGardien: e.prochainGardien
    };
  }

  /** Même forme, lue dans un état du jeu. */
  function comparableJeu(source) {
    const s = typeof source === "string" ? JSON.parse(source) : source;
    const compter = (cartes, main) => TYPES.map(t => (cartes || []).filter(c => c.action === t && !(main && c.used)).length);
    const enAttente = s.couronnesEnAttente || [];
    return {
      iles: s.islands.map(i => ({ id: i.id, owner: i.owner, forme: i.shapeKey, cases: i.cells.map(c => c.join(",")).sort() }))
        .sort((a, b) => a.id - b.id),
      gardiens: s.characters.map(g => ({ id: g.id, j: g.player, case: [g.r, g.c] })).sort((a, b) => a.id.localeCompare(b.id)),
      couronnes: [s.artifact, s.secondArtifact].map((a, k) => {
        const active = k === 0 ? !enAttente.includes(a.id) : a.active !== false;
        return {
          active,
          porteur: active && a.carrierId ? a.carrierId : null,
          case: active && !a.carrierId ? [a.r, a.c] : null
        };
      }),
      attente: enAttente.slice(),
      joueurs: s.players.map(p => ({
        score: p.score || 0,
        main: compter(p.hand, true),
        reserve: compter(p.reserveCards).map(n => Math.min(RESERVE_MAX, n)),
        pioche: compter(p.deck),
        defausse: compter(p.discard)
      })),
      courant: s.currentPlayer, tour: s.turn, ilePosee: !!s.islandPlacedThisTurn, centrePris: !!s.centerCrownTakenThisTurn,
      vainqueur: s.winner === undefined ? null : s.winner,
      prochaineIle: s.nextIslandId, prochainGardien: s.nextCharId
    };
  }

  const api = {
    Etat, creerPlateau, depuisEtatJeu, coupsPermis, coupsGratuits, posesPermises, poseAuHasard, coupAuHasard, jouer,
    piocherAuHasard, comparable, comparableJeu, FORMES, ORIENTATIONS, TYPES, AUCUN, NUL
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else racine.ILYOS_MOTEUR_RAPIDE = api;
})(typeof self !== "undefined" ? self : this);
