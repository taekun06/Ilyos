// Faux PeerJS relié à un relais Node (exposeBinding __relay). Chaque contexte
// Playwright = un appareil (localStorage propre).
(() => {
  const relay = m => window.__relay(m);
  class Em { constructor() { this.h = {}; } on(e, f) { (this.h[e] = this.h[e] || []).push(f); return this; }
    off() { return this; } emit(e, ...a) { (this.h[e] || []).forEach(f => { try { f(...a); } catch (err) { console.error('emit', e, err); } }); } }
  const conns = new Map(); const peers = new Map();
  const rid = () => Math.random().toString(36).slice(2, 10);
  class Conn extends Em {
    constructor(id, peer, metadata, local) { super(); this.connectionId = id; this.peer = peer; this.metadata = metadata || {}; this.open = false; this.local = local; this._closed = false; conns.set(id, this); }
    send(d) { if (!this.open) throw new Error('not open'); relay({ k: 'data', id: this.connectionId, d: JSON.stringify(d) }); }
    close() { if (this._closed) return; this._closed = true; const was = this.open; this.open = false; relay({ k: 'close', id: this.connectionId }); setTimeout(() => this.emit('close'), 0); }
  }
  class Peer extends Em {
    constructor(id) { super(); this.id = id || ('g' + rid()); this.disconnected = false; this.destroyed = false; this.open = false; peers.set(this.id, this); this._reg(); }
    _reg() { relay({ k: 'register', id: this.id }).then(ok => { if (this.destroyed) return; if (ok) { this.open = true; this._everOpen = true; this.disconnected = false; this.emit('open', this.id); } else { this.emit('error', { type: 'unavailable-id' }); if (this._everOpen) { this.disconnected = true; } else { this.destroyed = true; } } }); }
    connect(to, opts = {}) { const c = new Conn(rid(), to, opts.metadata, this.id); relay({ k: 'connect', from: this.id, to, id: c.connectionId, metadata: opts.metadata || {} }); return c; }
    reconnect() { this._reg(); }
    destroy() { this.destroyed = true; relay({ k: 'unregister', id: this.id }); for (const c of conns.values()) if (c.local === this.id && !c._closed) { c._closed = true; c.open = false; relay({ k: 'close', id: c.connectionId }); } }
  }
  window.__relayRecv = m => {
    if (m.k === 'incoming') { const p = peers.get(m.to); if (!p || p.destroyed) return; const c = new Conn(m.id, m.from, m.metadata, m.to); p.emit('connection', c); setTimeout(() => { c.open = true; relay({ k: 'opened', id: m.id }); c.emit('open'); }, 30); }
    else if (m.k === 'opened') { const c = conns.get(m.id); if (c && !c._closed) { c.open = true; c.emit('open'); } }
    else if (m.k === 'data') { const c = conns.get(m.id); if (c && !c._closed && c.open) c.emit('data', JSON.parse(m.d)); }
    else if (m.k === 'close') { const c = conns.get(m.id); if (c && !c._closed) { c._closed = true; c.open = false; c.emit('close'); } }
    else if (m.k === 'peer-error') { const p = peers.get(m.to); if (p && !p.destroyed) p.emit('error', { type: m.type }); }
    else if (m.k === 'peer-disconnected') { const p = peers.get(m.to); if (p && !p.destroyed) { p.disconnected = true; p.emit('disconnected'); } }
  };
  Object.defineProperty(window, 'Peer', { value: Peer, writable: false, configurable: false });
})();
