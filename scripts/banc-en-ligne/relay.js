// Relais Node : serveur de rendez-vous + canaux de données simulés.
class Relay {
  constructor({ latence = [5, 60], log = () => {}, garderIdMs = 0 } = {}) { this.garderIdMs = garderIdMs; this.reserves = new Map(); this.peers = new Map(); this.conns = new Map(); this.latence = latence; this.log = log; this.queues = new Map(); this.coupe = new Set(); }
  delai() { const [a, b] = this.latence; return a + Math.random() * (b - a); }
  envoyer(page, m) {
    if (!page || page.isClosed() || this.coupe.has(page)) return;
    // file ordonnée par page (canal fiable et ordonné)
    const q = this.queues.get(page) || Promise.resolve();
    const d = this.delai();
    const next = q.then(() => new Promise(r => setTimeout(r, d))).then(() => {
      if (page.isClosed() || this.coupe.has(page)) return;
      return page.evaluate(x => window.__relayRecv && window.__relayRecv(x), m).catch(() => {});
    });
    this.queues.set(page, next);
  }
  oublierPage(page, fermerApres = 800) {
    for (const [id, p] of this.peers) if (p === page) { this.peers.delete(id); if (this.garderIdMs) this.reserves.set(id, Date.now() + this.garderIdMs); }
    for (const [id, c] of this.conns) if (c.a === page || c.b === page) {
      this.conns.delete(id); const autre = c.a === page ? c.b : c.a;
      if (fermerApres >= 0) setTimeout(() => this.envoyer(autre, { k: 'close', id }), fermerApres);
    }
  }
  handle(page, m) {
    if (this.coupe.has(page) && m.k !== 'register') return m.k === 'register' ? false : undefined;
    switch (m.k) {
      case 'register': {
        if (this.coupe.has(page)) return new Promise(() => {}); // pas de réponse
        if ((this.reserves.get(m.id) || 0) > Date.now()) return false;
        const cur = this.peers.get(m.id);
        if (cur && cur !== page && !cur.isClosed()) return false;
        this.peers.set(m.id, page); return true;
      }
      case 'unregister': if (this.peers.get(m.id) === page) this.peers.delete(m.id); return;
      case 'connect': {
        const cible = this.peers.get(m.to);
        if (!cible || cible.isClosed() || this.coupe.has(cible)) { setTimeout(() => this.envoyer(page, { k: 'peer-error', to: m.from, type: 'peer-unavailable' }), 200); return; }
        this.conns.set(m.id, { a: page, b: cible });
        this.envoyer(cible, { k: 'incoming', id: m.id, from: m.from, to: m.to, metadata: m.metadata });
        return;
      }
      case 'opened': case 'data': case 'close': {
        const c = this.conns.get(m.id); if (!c) return;
        const autre = c.a === page ? c.b : c.a;
        if (this.coupe.has(autre)) return;
        if (m.k === 'close') this.conns.delete(m.id);
        this.envoyer(autre, m); return;
      }
    }
  }
}
module.exports = { Relay };
